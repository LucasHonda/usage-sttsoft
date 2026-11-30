import {resolve} from 'node:path';import {Store} from '../apps/api/src/store.ts';import {createServer,hashPassword} from '../apps/api/src/server.ts';
const store=new Store(':memory:');const key=store.createAgent('TESTE sintético');store.heartbeat(key.id,{name:'TESTE sintético',queue:0,status:[]});
store.ingest(key.id,[{id:'fixture',provider:'codex',at:new Date().toISOString(),model:'fixture-test',input:100,output:10,cacheRead:50,cacheWrite:0,reasoning:4,total:110,source:'response'}],[]);
const app=await createServer({store,passwordHash:hashPassword('test-password-123'),origin:'http://127.0.0.1:3202',secure:false,loginLimit:100,requestLimit:10000,staticDir:resolve('dist/dashboard')});await app.listen({host:'127.0.0.1',port:3202});
