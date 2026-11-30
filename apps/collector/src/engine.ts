import {DatabaseSync} from 'node:sqlite';import {readdir,stat,open} from 'node:fs/promises';import {createReadStream} from 'node:fs';import {join} from 'node:path';
import {parseRecord,initialState,hash,type ParserState} from '../../../packages/providers/src/index.ts';import {HeartbeatSchema,LimitSchema,reconcileUsage,type LimitSnapshot,type Provider} from '../../../packages/contracts/src/index.ts';
type Root={provider:Provider;path:string};
type Send=(url:string,body:unknown)=>Promise<{ok:boolean;status:number}>;
type Options={stateFile:string;roots:Root[];url:string;key:string;name:string;send?:Send};
type Cursor={offset:number;signature:string;prefixLength:number;identity:string;state:ParserState;discard?:boolean};
async function files(root:string):Promise<string[]>{try{const entries=await readdir(root,{withFileTypes:true});const nested=await Promise.all(entries.filter(e=>!e.isSymbolicLink()).map(e=>e.isDirectory()?files(join(root,e.name)):e.name.endsWith('.jsonl')?[join(root,e.name)]:[]));return nested.flat().sort();}catch(e:any){if(e.code==='ENOENT')return [];throw e;}}
export class Collector{
 db:DatabaseSync;opts:Options;send:Send;status:ReturnType<typeof HeartbeatSchema.parse>['status']=[];
 constructor(opts:Options){
  this.opts=opts;const parsed=new URL(opts.url);if(parsed.protocol!=='https:'&&!(parsed.protocol==='http:'&&['127.0.0.1','localhost'].includes(parsed.hostname)))throw new Error('HTTPS obrigatório fora do loopback');
  this.db=new DatabaseSync(opts.stateFile);this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS cursors(path TEXT PRIMARY KEY,body TEXT);CREATE TABLE IF NOT EXISTS queue(id TEXT PRIMARY KEY,kind TEXT,body TEXT);');
  this.send=opts.send??(async(url,body)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+opts.key},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)}));
 }
 close(){this.db.close();}
 queued(){return (this.db.prepare('SELECT COUNT(*) n FROM queue').get() as any).n as number;}
 queuePayload(){return JSON.stringify(this.db.prepare('SELECT kind,body FROM queue').all());}
 queueLimits(limits:LimitSnapshot[]){
  this.db.exec('BEGIN IMMEDIATE');try{for(const candidate of limits){const limit=LimitSchema.parse(candidate),id='limit:'+limit.provider+':'+limit.kind;const previous=this.db.prepare('SELECT body FROM queue WHERE id=?').get(id) as any;if(!previous||limit.at>=JSON.parse(previous.body).at)this.db.prepare('INSERT OR REPLACE INTO queue VALUES(?,?,?)').run(id,'limit',JSON.stringify(limit));}this.db.exec('COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}
 }
 async scan(){
  this.status=[];
  for(const root of this.opts.roots){const list=await files(root.path);let events=0,errors=0;for(const file of list){try{const r=await this.scanFile(root.provider,file);events+=r.events;errors+=r.errors;}catch{errors++;}}
   const prev=this.status.find(s=>s.provider===root.provider);if(prev){prev.files+=list.length;prev.events+=events;prev.errors+=errors;prev.available=prev.available||list.length>0;}else this.status.push({provider:root.provider,files:list.length,events,errors,available:list.length>0});
  }
 }
 async scanFile(provider:Provider,file:string){
  const info=await stat(file);const identity=String(info.ino)+':'+info.birthtimeMs;const row=this.db.prepare('SELECT body FROM cursors WHERE path=?').get(file) as any;let cursor:Cursor|undefined=row?JSON.parse(row.body):undefined;
  const fd=await open(file,'r');let events=0,errors=0;
  try{
   const len=cursor?.prefixLength??Math.min(256,info.size);const prefix=Buffer.alloc(len);await fd.read(prefix,0,len,0);const signature=hash(prefix.toString('hex'));
   if(!cursor||cursor.identity!==identity||cursor.offset>info.size||cursor.signature!==signature){
    const state=initialState();state.session=hash(file);if(provider==='codex'){
     // Detect the authoritative per-response format before counting any legacy snapshots.
     let tail='';for await(const chunk of createReadStream(file,{encoding:'utf8',highWaterMark:65536})){const text=tail+chunk;if(/"type"\s*:\s*"token_usage_record"/.test(text)){state.mode='records';break;}tail=text.slice(-128);}
    }
    const prefixLength=Math.min(256,info.size),p=Buffer.alloc(prefixLength);await fd.read(p,0,prefixLength,0);cursor={offset:0,prefixLength,signature:hash(p.toString('hex')),identity,state};
   }
   let loops=0;
   while(cursor.offset<info.size&&loops++<100){
    const buffer=Buffer.alloc(Math.min(8*1024*1024,info.size-cursor.offset));const {bytesRead}=await fd.read(buffer,0,buffer.length,cursor.offset);const end=buffer.lastIndexOf(10,bytesRead-1);
    if(end<0){if(bytesRead<8*1024*1024&&!cursor.discard)break;cursor.offset+=bytesRead;cursor.discard=true;errors++;this.db.prepare('INSERT OR REPLACE INTO cursors VALUES(?,?)').run(file,JSON.stringify(cursor));continue;}
    const begin=cursor.discard?buffer.indexOf(10)+1:0;const chunk=buffer.subarray(begin,end+1).toString('utf8');const next:Cursor=JSON.parse(JSON.stringify(cursor));next.offset+=end+1;next.discard=false;
    this.db.exec('BEGIN IMMEDIATE');try{
     const put=this.db.prepare('INSERT OR REPLACE INTO queue VALUES(?,?,?)');
     for(const line of chunk.split('\n')){if(!line.trim())continue;let record:any;try{record=JSON.parse(line);}catch{errors++;continue;}
      const parsed=parseRecord(provider,record,next.state);for(const event of parsed.events){const id='event:'+event.id,prev=this.db.prepare('SELECT body FROM queue WHERE id=?').get(id) as any;put.run(id,'event',JSON.stringify(prev?reconcileUsage(JSON.parse(prev.body),event):event));events++;}
      for(const limit of parsed.limits){const id='limit:'+provider+':'+limit.kind;const prev=this.db.prepare('SELECT body FROM queue WHERE id=?').get(id) as any;if(!prev||limit.at>=JSON.parse(prev.body).at)put.run(id,'limit',JSON.stringify(limit));}
     }
     this.db.prepare('INSERT OR REPLACE INTO cursors VALUES(?,?)').run(file,JSON.stringify(next));this.db.exec('COMMIT');cursor=next;
    }catch(e){this.db.exec('ROLLBACK');throw e;}
   }
   // Empty files also need an identity checkpoint.
   if(!row)this.db.prepare('INSERT OR REPLACE INTO cursors VALUES(?,?)').run(file,JSON.stringify(cursor));
   return {events,errors};
  }finally{await fd.close();}
 }
 async flush(){
  const rows=this.db.prepare("SELECT id,kind,body FROM queue ORDER BY kind LIMIT 400").all() as {id:string;kind:string;body:string}[];
  if(!rows.length)return true;const events=rows.filter(r=>r.kind==='event').map(r=>JSON.parse(r.body)),limits=rows.filter(r=>r.kind==='limit').map(r=>JSON.parse(r.body));
  try{const response=await this.send(this.opts.url+'/v1/telemetry/batch',{events,limits});if(!response.ok)return false;
   this.db.exec('BEGIN IMMEDIATE');try{const del=this.db.prepare('DELETE FROM queue WHERE id=? AND body=?');for(const r of rows)del.run(r.id,r.body);this.db.exec('COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}return true;
  }catch{return false;}
 }
 async heartbeat(){try{return (await this.send(this.opts.url+'/v1/agents/heartbeat',HeartbeatSchema.parse({name:this.opts.name,version:'1.0.0',queue:this.queued(),status:this.status}))).ok;}catch{return false;}}
}
