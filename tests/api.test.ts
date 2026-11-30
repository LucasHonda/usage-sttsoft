import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {Store,dayKey,dayStart} from '../apps/api/src/store.ts';
import {createServer,hashPassword} from '../apps/api/src/server.ts';
const event={id:'event',provider:'codex' as const,at:'2026-11-29T03:01:00.000Z',model:'gpt-test',input:100,output:10,cacheRead:50,cacheWrite:0,reasoning:4,total:110,source:'response' as const};
test('Claude official statusline snapshots pass ingestion and appear in authenticated limits',async()=>{
 const store=new Store(':memory:'),app=await createServer({store,passwordHash:hashPassword('test-password-123'),origin:'http://localhost',secure:false});const agent=store.createAgent('NOTEBOOK');const limit={provider:'claude',kind:'primary',at:new Date().toISOString(),percent:38,windowMinutes:300,resetsAt:new Date(Date.now()+7200000).toISOString(),source:'claude-statusline'};const r=await app.inject({method:'POST',url:'/v1/telemetry/batch',headers:{authorization:'Bearer '+agent.key},payload:{events:[],limits:[limit]}});assert.equal(r.statusCode,200);const cookie='usage_session='+store.createSession();const received=await app.inject({url:'/v1/usage/limits',headers:{cookie}});assert.equal(received.json()[0].source,'claude-statusline');assert.equal(received.json()[0].percent,38);await app.close();store.close();
});
test('UTC timestamps aggregate by Sao Paulo day and API cache is a subset',()=>{
 const store=new Store(':memory:');store.ingest('agent',[event,{...event,id:'yesterday',at:'2026-11-29T02:59:59.000Z'}],[]);
 const s=store.snapshot('today',new Date('2026-11-29T12:00:00Z'));
 assert.equal(s.today.total,110);assert.equal(s.yesterday.total,110);assert.equal(s.today.cacheRead,50);assert.equal(dayKey('2026-11-29T02:00:00Z'),'2026-11-28');assert.equal(new Date(dayStart('2026-11-29')).toISOString(),'2026-11-29T03:00:00.000Z');store.close();
});
test('idempotent ingestion survives restart and retention cannot resurrect events',()=>{
 const dir=mkdtempSync(join(tmpdir(),'usage-'));const file=join(dir,'db.sqlite');let s=new Store(file);s.ingest('agent',[event],[]);s.close();s=new Store(file);s.ingest('agent',[event,event],[]);
 assert.equal(s.snapshot('30d',new Date('2026-11-29T12:00:00Z')).today.total,110);
 s.prune(new Date('2027-12-01T00:00:00Z'));s.ingest('agent',[event],[]);assert.equal(s.snapshot('30d',new Date('2026-11-29T12:00:00Z')).today.total,0);s.close();rmSync(dir,{recursive:true});
});
test('Claude evolving snapshots update one record to the maximum observed values',()=>{
 const s=new Store(':memory:');s.ingest('a',[{...event,provider:'claude',source:'message'}],[]);s.ingest('a',[{...event,provider:'claude',source:'message',output:20,total:120}],[]);s.ingest('a',[{...event,provider:'claude',source:'message'}],[]);
 assert.equal(s.snapshot('today',new Date('2026-11-29T12:00:00Z')).today.total,120);s.close();
});
test('changing an agent key or importing copied history does not duplicate provider response IDs',()=>{
 const s=new Store(':memory:');s.ingest('old-agent',[event],[]);s.ingest('replacement-agent',[event],[]);assert.equal(s.snapshot('today',new Date('2026-11-29T12:00:00Z')).today.total,110);s.close();
});
test('snapshot reconciliation never combines incompatible cache components',()=>{
 const s=new Store(':memory:');s.ingest('a',[{...event,cacheRead:100,cacheWrite:0}],[]);s.ingest('a',[{...event,cacheRead:0,cacheWrite:100}],[]);const e=s.snapshot('today',new Date('2026-11-29T12:00:00Z')).recent[0];assert.ok(e.cacheRead+e.cacheWrite<=e.input);s.close();
});
test('SSE requires a session, emits ingestion changes and closes on session revocation',async()=>{
 const store=new Store(':memory:');const app=await createServer({store,passwordHash:hashPassword('test-password-123'),origin:'http://localhost',secure:false});const address=await app.listen({host:'127.0.0.1',port:0});const token=store.createSession(),controller=new AbortController();
 const response=await fetch(address+'/v1/events',{headers:{cookie:'usage_session='+token},signal:controller.signal});assert.match(response.headers.get('content-type')??'',/text\/event-stream/);const reader=response.body!.getReader();assert.match(new TextDecoder().decode((await reader.read()).value),/event: update/);
 const agent=store.createAgent('test');await app.inject({method:'POST',url:'/v1/telemetry/batch',headers:{authorization:'Bearer '+agent.key},payload:{events:[event],limits:[]}});assert.match(new TextDecoder().decode((await reader.read()).value),/event: update/);
 await app.inject({method:'POST',url:'/v1/auth/logout',headers:{cookie:'usage_session='+token,origin:'http://localhost'}});assert.match(new TextDecoder().decode((await reader.read()).value),/event: expired/);controller.abort();await app.close();store.close();
});
test('dashboard sessions, agent keys, schema privacy, CSRF and revocation are enforced',async()=>{
 const store=new Store(':memory:');const app=await createServer({store,passwordHash:hashPassword('test-password-123'),origin:'http://localhost',secure:false});
 assert.equal((await app.inject('/v1/usage/summary')).statusCode,401);
 assert.equal((await app.inject({method:'POST',url:'/v1/auth/login',payload:{password:'bad'},headers:{origin:'http://localhost'}})).statusCode,401);
 const login=await app.inject({method:'POST',url:'/v1/auth/login',payload:{password:'test-password-123'},headers:{origin:'http://localhost'}});
 const cookie=login.headers['set-cookie']!.toString().split(';')[0];assert.match(login.headers['set-cookie']!.toString(),/HttpOnly/);
 const key=store.createAgent('HONDA-PC');
 assert.equal((await app.inject({method:'POST',url:'/v1/telemetry/batch',headers:{cookie},payload:{events:[event],limits:[]}})).statusCode,401);
 const headers={authorization:'Bearer '+key.key};
 assert.equal((await app.inject({method:'POST',url:'/v1/telemetry/batch',headers,payload:{events:[{...event,prompt:'PRIVATE'}],limits:[]}})).statusCode,400);
 assert.equal((await app.inject({method:'POST',url:'/v1/telemetry/batch',headers,payload:{events:[event],limits:[]}})).statusCode,200);
 assert.equal((await app.inject({url:'/v1/usage/summary',headers})).statusCode,401);
 assert.equal((await app.inject({method:'PUT',url:'/v1/settings',headers:{cookie,origin:'https://evil.test'},payload:store.settings()})).statusCode,403);
 store.revokeAgent(key.id);
 assert.equal((await app.inject({method:'POST',url:'/v1/telemetry/batch',headers,payload:{events:[event],limits:[]}})).statusCode,401);
 assert.equal((await app.inject({method:'POST',url:'/v1/auth/logout',headers:{cookie,origin:'http://localhost'}})).statusCode,200);
 assert.equal((await app.inject({url:'/v1/usage/summary',headers:{cookie}})).statusCode,401);await app.close();store.close();
});
