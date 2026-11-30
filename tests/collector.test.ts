import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,mkdirSync,writeFileSync,appendFileSync,renameSync,rmSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {Collector} from '../apps/collector/src/engine.ts';
const rec=(id:string)=>JSON.stringify({type:'assistant',timestamp:'2026-11-29T12:00:00.000Z',requestId:id,message:{id,model:'claude-test',content:[{text:'PRIVATE'}],usage:{input_tokens:5,output_tokens:2,cache_read_input_tokens:8,cache_creation_input_tokens:0}}});
test('copied partial snapshots cannot overwrite larger queued observations',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'collector-'));writeFileSync(join(dir,'a.jsonl'),rec('a').replace('"output_tokens":2','"output_tokens":100')+'\n');writeFileSync(join(dir,'z.jsonl'),rec('a')+'\n');const c=new Collector({stateFile:join(dir,'state.sqlite'),roots:[{provider:'claude',path:dir}],url:'http://localhost',key:'key',name:'test'});await c.scan();assert.equal(JSON.parse((c.db.prepare('SELECT body FROM queue').get() as any).body).output,100);c.close();rmSync(dir,{recursive:true});
});
test('oversized non-telemetry lines do not block later usage events',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'collector-'));writeFileSync(join(dir,'a.jsonl'),'x'.repeat(9*1024*1024)+'\n'+rec('a')+'\n');const c=new Collector({stateFile:join(dir,'state.sqlite'),roots:[{provider:'claude',path:dir}],url:'http://localhost',key:'key',name:'test'});await c.scan();assert.equal(c.queued(),1);assert.ok(c.status[0].errors>=1);c.close();rmSync(dir,{recursive:true});
});
test('incremental reader waits for newline; rotation, truncation and restart preserve exactly-once totals',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'collector-')),logs=join(dir,'logs');mkdirSync(logs);const f=join(logs,'a.jsonl');writeFileSync(f,rec('a'));
 const opts={stateFile:join(dir,'state.sqlite'),roots:[{provider:'claude' as const,path:logs}],url:'http://localhost',key:'key',name:'test'};
 let c=new Collector(opts);await c.scan();assert.equal(c.queued(),0);appendFileSync(f,'\n');await c.scan();assert.equal(c.queued(),1);c.close();c=new Collector(opts);await c.scan();assert.equal(c.queued(),1);
 renameSync(f,join(logs,'rotated.jsonl'));writeFileSync(f,rec('b')+'\n');await c.scan();assert.equal(c.queued(),2);
 writeFileSync(f,rec('c')+'\n');await c.scan();assert.equal(c.queued(),3);assert.equal(c.queuePayload().includes('PRIVATE'),false);c.close();rmSync(dir,{recursive:true});
});
test('offline durable queue retries; lost acknowledgement resends identical event ids',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'collector-'));writeFileSync(join(dir,'a.jsonl'),rec('a')+'\n');let attempts=0;const sent:any[]=[];
 const c=new Collector({stateFile:join(dir,'queue.sqlite'),roots:[{provider:'claude',path:dir}],url:'http://localhost',key:'key',name:'test',send:async(url,body)=>{attempts++;sent.push(body);if(attempts===1)throw new Error('lost response');return {ok:true,status:200};}});
 await c.scan();assert.equal(await c.flush(),false);assert.equal(c.queued(),1);assert.equal(await c.flush(),true);assert.equal(c.queued(),0);assert.deepEqual(sent[0],sent[1]);c.close();rmSync(dir,{recursive:true});
});
