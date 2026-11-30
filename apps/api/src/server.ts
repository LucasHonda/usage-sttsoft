import Fastify from 'fastify';import cookie from '@fastify/cookie';import rateLimit from '@fastify/rate-limit';import fastifyStatic from '@fastify/static';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';import {existsSync} from 'node:fs';import {EventEmitter} from 'node:events';
import {z} from 'zod';import {BatchSchema,HeartbeatSchema,SettingsSchema,type Period} from '../../../packages/contracts/src/index.ts';import {Store} from './store.ts';
export function hashPassword(password:string){const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(password,salt,64).toString('hex');}
function verify(password:string,encoded:string){try{const [salt,hex]=encoded.split(':');const expected=Buffer.from(hex,'hex'),actual=scryptSync(password,salt,64);return expected.length===actual.length&&timingSafeEqual(expected,actual);}catch{return false;}}
export async function createServer(opts:{store:Store;passwordHash:string;origin:string;secure?:boolean;staticDir?:string;loginLimit?:number;requestLimit?:number}){
 const {store}=opts;const app=Fastify({logger:false,bodyLimit:1024*1024,trustProxy:false});const updates=new EventEmitter();updates.setMaxListeners(100);
 await app.register(cookie);await app.register(rateLimit,{max:opts.requestLimit??600,timeWindow:'1 minute'});
 const session=(req:any)=>store.validSession(req.cookies?.usage_session??'');
 app.addHook('onRequest',async(req,reply)=>{
  reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff').header('Referrer-Policy','no-referrer').header('X-Frame-Options','DENY');
  reply.header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  const path=req.url.split('?')[0];
  if(path.startsWith('/v1/telemetry/')||path==='/v1/agents/heartbeat'){
   const header=req.headers.authorization??'';const agent=header.startsWith('Bearer ')?store.agentForKey(header.slice(7)):undefined;
   if(!agent)return reply.code(401).send({error:'Agente não autorizado'});(req as any).agentId=agent.id;return;
  }
  if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.headers.origin!==opts.origin)return reply.code(403).send({error:'Origem inválida'});
  if(path.startsWith('/v1/')&&path!=='/v1/auth/login'&&!session(req))return reply.code(401).send({error:'Autenticação necessária'});
 });
 app.setErrorHandler((error,req,reply)=>{const status=error instanceof z.ZodError?400:(error as {statusCode?:number}).statusCode??500;reply.code(status).send({error:status<500?'Requisição inválida':'Falha interna'});});
 app.get('/health',async()=>({ok:true,service:'stt-ai-usage'}));
 app.post('/v1/auth/login',{config:{rateLimit:{max:opts.loginLimit??10,timeWindow:'15 minutes'}}},async(req,reply)=>{
  const body=z.object({password:z.string().max(256)}).strict().parse(req.body);if(!verify(body.password,opts.passwordHash))return reply.code(401).send({error:'Senha inválida'});
  const token=store.createSession();reply.setCookie('usage_session',token,{httpOnly:true,secure:opts.secure!==false,sameSite:'strict',path:'/',maxAge:30*86400});return {ok:true,expiresAt:store.sessionExpiry(token)};
 });
 app.get('/v1/auth/session',async req=>({ok:true,expiresAt:store.sessionExpiry(req.cookies.usage_session??'')}));
 app.post('/v1/auth/logout',async(req,reply)=>{store.revokeSession(req.cookies.usage_session??'');updates.emit('change');reply.clearCookie('usage_session',{path:'/'});return {ok:true};});
 app.post('/v1/telemetry/batch',async req=>{const body=BatchSchema.parse(req.body);const changed=store.ingest((req as any).agentId,body.events,body.limits);if(changed||body.limits.length)updates.emit('change');return {accepted:body.events.length,changed};});
 app.post('/v1/agents/heartbeat',async req=>{store.heartbeat((req as any).agentId,HeartbeatSchema.parse(req.body));updates.emit('change');return {ok:true};});
 const period=(q:any):Period=>z.enum(['today','24h','7d','30d']).default('today').parse(q?.period);
 for(const key of ['summary','timeline','providers','models','limits'])app.get('/v1/usage/'+key,async req=>{const s=store.snapshot(period(req.query));return key==='summary'?s:s[key as keyof typeof s];});
 app.get('/v1/agents',async()=>store.agents());
 app.post('/v1/agents',async req=>{const {name}=z.object({name:z.string().min(1).max(64).regex(/^[\w .-]+$/)}).strict().parse(req.body);return store.createAgent(name);});
 app.delete('/v1/agents/:id',async req=>{const {id}=z.object({id:z.string().regex(/^[a-f0-9]{24}$/)}).parse(req.params);store.revokeAgent(id);updates.emit('change');return {ok:true};});
 app.get('/v1/settings',async()=>store.settings());
 app.put('/v1/settings',async req=>{const s=store.setSettings(SettingsSchema.parse(req.body));store.prune();updates.emit('change');return s;});
 app.get('/v1/events',async(req,reply)=>{
  reply.hijack();reply.raw.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive','X-Accel-Buffering':'no'});
  const send=()=>{if(!session(req)){reply.raw.write('event: expired\ndata: {}\n\n');reply.raw.end();return;}if(reply.raw.writableLength>65536){reply.raw.end();return;}reply.raw.write('event: update\ndata: {}\n\n');};
  send();updates.on('change',send);const timer=setInterval(send,15000);reply.raw.on('close',()=>{clearInterval(timer);updates.off('change',send);});
 });
 const cleanup=setInterval(()=>store.prune(),3600000);cleanup.unref();app.addHook('onClose',async()=>{clearInterval(cleanup);updates.removeAllListeners();});
 if(opts.staticDir&&existsSync(opts.staticDir)){
  await app.register(fastifyStatic,{root:opts.staticDir,cacheControl:false});
  app.setNotFoundHandler((req,reply)=>req.url.startsWith('/v1/')?reply.code(404).send({error:'Não encontrado'}):reply.sendFile('index.html'));
 }
 return app;
}
