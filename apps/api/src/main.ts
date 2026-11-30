import {mkdirSync} from 'node:fs';import {resolve} from 'node:path';import {Store} from './store.ts';import {createServer} from './server.ts';
const dir=process.env.DATA_DIR??'data';mkdirSync(dir,{recursive:true});
if(!process.env.DASHBOARD_PASSWORD_HASH)throw new Error('DASHBOARD_PASSWORD_HASH obrigatório');
const store=new Store(resolve(dir,'usage.sqlite'));store.prune();
const app=await createServer({store,passwordHash:process.env.DASHBOARD_PASSWORD_HASH,origin:process.env.APP_ORIGIN??'http://localhost:3201',secure:process.env.COOKIE_SECURE!=='false',staticDir:resolve('dist/dashboard')});
await app.listen({host:process.env.HOST??'127.0.0.1',port:Number(process.env.PORT??3201)});
console.log('STT AI Usage listening');
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{app.close().then(()=>{store.close();process.exit(0);});});
