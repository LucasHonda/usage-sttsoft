import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes} from 'node:crypto';
import {defaultSettings,SettingsSchema,zero,reconcileUsage,type UsageEvent,type LimitSnapshot,type Period,type Snapshot,type Totals,type Agent} from '../../../packages/contracts/src/index.ts';
export const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
export const dayKey=(date:string|number|Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(date));
export function dayStart(day:string){
 const guess=Date.parse(day+'T12:00:00Z');const offset=new Intl.DateTimeFormat('en',{timeZone:'America/Sao_Paulo',timeZoneName:'longOffset'}).formatToParts(guess).find(x=>x.type==='timeZoneName')!.value;
 const match=offset.match(/GMT([+-])(\d+):(\d+)/);const minutes=match?(+match[2]*60+ +match[3])*(match[1]==='-'?-1:1):0;
 return Date.parse(day+'T00:00:00Z')-minutes*60000;
}
const iso=(n:number)=>new Date(n).toISOString();
const add=(t:Totals,e:UsageEvent)=>{for(const k of ['input','output','cacheRead','cacheWrite','reasoning','total'] as const)t[k]+=e[k]??0;t.events++;};
export class Store{
 db:DatabaseSync;
 constructor(file:string){
  this.db=new DatabaseSync(file);this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
   CREATE TABLE IF NOT EXISTS events(agent TEXT,id TEXT,at TEXT,body TEXT,PRIMARY KEY(agent,id));
   CREATE INDEX IF NOT EXISTS events_time ON events(at);
   CREATE UNIQUE INDEX IF NOT EXISTS events_identity ON events(id);
   CREATE TABLE IF NOT EXISTS seen(agent TEXT,id TEXT,PRIMARY KEY(agent,id));
   CREATE UNIQUE INDEX IF NOT EXISTS seen_identity ON seen(id);
   CREATE TABLE IF NOT EXISTS limits(agent TEXT,provider TEXT,kind TEXT,at TEXT,body TEXT,PRIMARY KEY(agent,provider,kind));
   CREATE TABLE IF NOT EXISTS agents(id TEXT PRIMARY KEY,name TEXT,keyHash TEXT UNIQUE,revoked INTEGER DEFAULT 0,lastSeen TEXT,body TEXT);
   CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,expires INTEGER);
   CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY,body TEXT);
  `);
 }
 close(){this.db.close();}
 settings(){const r=this.db.prepare('SELECT body FROM config WHERE id=1').get() as any;return r?SettingsSchema.parse(JSON.parse(r.body)):{...defaultSettings,goals:{...defaultSettings.goals}};}
 setSettings(value:unknown){const s=SettingsSchema.parse(value);this.db.prepare('INSERT OR REPLACE INTO config VALUES(1,?)').run(JSON.stringify(s));return s;}
 createAgent(name:string){const id=randomBytes(12).toString('hex'),key=randomBytes(32).toString('base64url');this.db.prepare('INSERT INTO agents(id,name,keyHash) VALUES(?,?,?)').run(id,name,digest(key));return {id,key};}
 agentForKey(key:string){return this.db.prepare('SELECT id FROM agents WHERE keyHash=? AND revoked=0').get(digest(key)) as {id:string}|undefined;}
 revokeAgent(id:string){this.db.prepare('UPDATE agents SET revoked=1 WHERE id=?').run(id);}
 heartbeat(id:string,body:any){this.db.prepare('UPDATE agents SET name=?,lastSeen=?,body=? WHERE id=? AND revoked=0').run(body.name,new Date().toISOString(),JSON.stringify(body),id);}
 agents():Agent[]{return (this.db.prepare('SELECT id,name,revoked,lastSeen,body FROM agents').all() as any[]).map(a=>({id:a.id,name:a.name,lastSeen:a.lastSeen,revoked:!!a.revoked,queue:a.body?JSON.parse(a.body).queue:0,status:a.body?JSON.parse(a.body).status:[]}));}
 createSession(){const token=randomBytes(32).toString('base64url');this.db.prepare('INSERT INTO sessions VALUES(?,?)').run(digest(token),Date.now()+30*86400000);this.db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());return token;}
 validSession(token:string){return !!this.db.prepare('SELECT hash FROM sessions WHERE hash=? AND expires>?').get(digest(token),Date.now());}
 sessionExpiry(token:string){return (this.db.prepare('SELECT expires FROM sessions WHERE hash=? AND expires>?').get(digest(token),Date.now()) as {expires:number}|undefined)?.expires??null;}
 revokeSession(token:string){this.db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(token));}
 ingest(agent:string,events:UsageEvent[],limits:LimitSnapshot[]){
  let changed=0;this.db.exec('BEGIN IMMEDIATE');
  try{
   const lookup=this.db.prepare('SELECT agent,body FROM events WHERE id=?'),seen=this.db.prepare('INSERT OR IGNORE INTO seen VALUES(?,?)'),save=this.db.prepare('INSERT OR REPLACE INTO events VALUES(?,?,?,?)');
   for(const e of events){
    const old=lookup.get(e.id) as any;const fresh=seen.run(agent,e.id).changes;
    if(!old&&!fresh)continue;
    let next={...e};
    if(old){next=reconcileUsage(JSON.parse(old.body),e);if(JSON.stringify(next)===old.body)continue;}
    save.run(old?.agent??agent,e.id,next.at,JSON.stringify(next));changed++;
   }
   for(const l of limits){const r=this.db.prepare('SELECT at FROM limits WHERE agent=? AND provider=? AND kind=?').get(agent,l.provider,l.kind) as any;if(!r||l.at>=r.at)this.db.prepare('INSERT OR REPLACE INTO limits VALUES(?,?,?,?,?)').run(agent,l.provider,l.kind,l.at,JSON.stringify(l));}
   this.db.exec('COMMIT');return changed;
  }catch(e){this.db.exec('ROLLBACK');throw e;}
 }
 prune(now=new Date()){const before=iso(now.getTime()-this.settings().retentionDays*86400000);this.db.prepare('DELETE FROM events WHERE at<?').run(before);this.db.prepare('DELETE FROM sessions WHERE expires<?').run(now.getTime());}
 snapshot(period:Period='today',now=new Date()):Snapshot{
  const end=now.getTime(),todayStart=dayStart(dayKey(now)),yesterdayStart=dayStart(dayKey(todayStart-3600000));
  const start=period==='today'?todayStart:period==='24h'?end-86400000:dayStart(dayKey(todayStart-(period==='7d'?6:29)*86400000));
  const today=zero(),yesterday=zero(),selected=zero(),providers={codex:zero(),claude:zero()},modelMap=new Map<string,any>(),timeline:Snapshot['timeline']=[];
  const hourly=period==='today'||period==='24h';const bucket=(t:number)=>hourly?Math.floor(t/3600000)*3600000:dayStart(dayKey(t));
  for(let t=bucket(start);t<=end;t+=hourly?3600000:86400000)timeline.push({at:iso(t),codex:0,claude:0});
  const byBucket=new Map(timeline.map(t=>[t.at,t]));
  const rows=this.db.prepare('SELECT body FROM events WHERE at>=? AND at<=? ORDER BY at').all(iso(Math.min(start,yesterdayStart)),iso(end)) as any[];
  for(const row of rows){const e:UsageEvent=JSON.parse(row.body),t=Date.parse(e.at);if(t>=todayStart){add(today,e);add(providers[e.provider],e);}else if(t>=yesterdayStart)add(yesterday,e);
   if(t>=start){add(selected,e);const key=e.provider+':'+e.model;if(!modelMap.has(key))modelMap.set(key,{model:e.model,provider:e.provider,...zero()});add(modelMap.get(key),e);const b=byBucket.get(iso(bucket(t)));if(b)b[e.provider]+=e.total;}
  }
  const coverage=this.db.prepare('SELECT MIN(at) first,MAX(at) last FROM events').get() as {first:string|null;last:string|null};
  const latest=new Map<string,LimitSnapshot>();for(const r of this.db.prepare('SELECT body FROM limits ORDER BY at').all() as any[]){const l:LimitSnapshot=JSON.parse(r.body);latest.set(l.provider+':'+l.kind,l);}
  const recent=(this.db.prepare('SELECT body FROM events ORDER BY at DESC LIMIT 8').all() as any[]).map(r=>JSON.parse(r.body));
  return {generatedAt:now.toISOString(),period,today,yesterday,previousDayCovered:!!coverage.first&&Date.parse(coverage.first)<=yesterdayStart,selected,providers,models:[...modelMap.values()].sort((a,b)=>b.total-a.total),timeline,limits:[...latest.values()],agents:this.agents(),recent,settings:this.settings(),coverage,cost:{available:false,reason:'Preço verificado indisponível para os modelos locais; tokens não representam cobrança da assinatura.'}};
 }
}
