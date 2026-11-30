import {readFileSync,writeFileSync,mkdirSync,openSync,closeSync,unlinkSync} from 'node:fs';import {homedir,hostname} from 'node:os';import {resolve,dirname,join} from 'node:path';import {z} from 'zod';import {Collector} from './engine.ts';
const file=process.argv[2]??join(process.env.LOCALAPPDATA??homedir(),'STT AI Usage','collector.json');
const config=z.object({url:z.string().url(),key:z.string().min(16),name:z.string().default(hostname()),stateDir:z.string().optional(),intervalSeconds:z.number().min(5).max(300).default(15),codexHome:z.string().optional(),claudeHome:z.string().optional()}).parse(JSON.parse(readFileSync(file,'utf8')));
const dir=config.stateDir??dirname(file);mkdirSync(dir,{recursive:true});const lock=join(dir,'collector.lock');
try{const fd=openSync(lock,'wx');writeFileSync(fd,String(process.pid));closeSync(fd);}catch{
 let running=false;try{const pid=Number(readFileSync(lock,'utf8'));if(pid>0){process.kill(pid,0);running=true;}}catch{}if(running)throw new Error('Coletor já está em execução');unlinkSync(lock);const fd=openSync(lock,'wx');closeSync(fd);
}
// Local PID is operational state only, never sent to the API.
writeFileSync(lock,String(process.pid));
const c=new Collector({stateFile:resolve(dir,'collector.sqlite'),url:config.url.replace(/\/$/,''),key:config.key,name:config.name,roots:[{provider:'codex',path:join(config.codexHome??process.env.CODEX_HOME??join(homedir(),'.codex'),'sessions')},{provider:'codex',path:join(config.codexHome??process.env.CODEX_HOME??join(homedir(),'.codex'),'archived_sessions')},{provider:'claude',path:join(config.claudeHome??process.env.CLAUDE_CONFIG_DIR??join(homedir(),'.claude'),'projects')}]});
let stopping=false;for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{stopping=true;});
let delay=config.intervalSeconds*1000;
try{do{try{await c.scan();let healthy=true;for(let i=0;i<50&&c.queued();i++){if(!await c.flush()){healthy=false;break;}}await c.heartbeat();delay=healthy?config.intervalSeconds*1000:Math.min(delay*2,300000);console.log(JSON.stringify({at:new Date().toISOString(),queue:c.queued(),connected:healthy,providers:c.status}));}catch{console.log(JSON.stringify({at:new Date().toISOString(),error:'scan-failed'}));delay=Math.min(delay*2,300000);}if(process.env.COLLECTOR_ONCE==='true')break;await new Promise(r=>setTimeout(r,delay));}while(!stopping);}finally{c.close();try{unlinkSync(lock);}catch{}}
