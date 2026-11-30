import {existsSync,readFileSync,writeFileSync,mkdirSync,unlinkSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Writable} from 'node:stream';
import {createInterface} from 'node:readline/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {z} from 'zod';
import {Collector} from './engine.ts';
import {readClaudeLimits} from './claude-statusline.ts';

const Config=z.object({key:z.string().trim().min(16).max(256),name:z.string().min(1).max(64).regex(/^[\w .-]+$/)}).strict();
export const parsePortableConfig=(value:unknown)=>Config.parse(value);
export function isSupportedNode(version:string){const [major,minor]=version.split('.').map(Number);return major>22||(major===22&&minor>=19);}
export function portableOptions(config:z.infer<typeof Config>,stateDir:string,claudeHome:string){
 return {stateFile:join(stateDir,'collector.sqlite'),url:'https://usage.sttsoft.com.br',key:config.key,name:config.name,roots:[{provider:'claude' as const,path:join(claudeHome,'projects')}]};
}
export function portableTransport(key:string,signal:AbortSignal){
 return (url:string,body:unknown)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body),signal:AbortSignal.any([signal,AbortSignal.timeout(20000)])});
}

async function askForKey(){
 if(!process.stdin.isTTY)throw new Error('Abra um terminal interativo para informar a chave.');
 // readline handles terminal editing; its output is suppressed so the key is not echoed.
 const silent=new Writable({write(_chunk,_encoding,callback){callback();}});
 const rl=createInterface({input:process.stdin,output:silent,terminal:true});
 process.stdout.write('Cole a chave do coletor (entrada oculta) e pressione Enter: ');
 try{return await rl.question('');}finally{rl.close();process.stdout.write('\n');}
}

async function main(){
 if(!isSupportedNode(process.versions.node))throw new Error('Este pacote requer Node 22.19 ou superior; não altera o Node instalado.');
 const ownDir=dirname(fileURLToPath(import.meta.url));
 const claudeHome=process.env.CLAUDE_CONFIG_DIR??join(homedir(),'.claude');
 if(process.argv.includes('--check')){
  console.log(JSON.stringify({node:process.versions.node,compatible:true,claudeLogsAvailable:existsSync(join(claudeHome,'projects')),limitSnapshots:readClaudeLimits(join(ownDir,'dados-locais','claude-limits.json')).length,automaticStartup:false,serviceInstalled:false}));return;
 }
 console.log('STT AI Usage — coletor portátil Claude Code');
 console.log('Execução manual. Envia somente metadados de consumo para https://usage.sttsoft.com.br.');
 console.log('Não instala serviço, tarefa, pacote global ou configuração do Claude. Ctrl+C encerra.');
 const stateDir=join(ownDir,'dados-locais'),configFile=join(stateDir,'config.json');
 let config:z.infer<typeof Config>;
 if(existsSync(configFile))config=parsePortableConfig(JSON.parse(readFileSync(configFile,'utf8')));
 else{
  console.log('No painel: Configurações → Nome do novo coletor → NOTEBOOK-CLAUDE → Gerar chave.');
  config=parsePortableConfig({key:await askForKey(),name:'NOTEBOOK-CLAUDE'});
  mkdirSync(stateDir,{recursive:true});writeFileSync(configFile,JSON.stringify(config,null,2),{mode:0o600});
 }
 const lock=join(stateDir,'collector.lock');
 if(existsSync(lock)){
  const pid=Number(readFileSync(lock,'utf8'));let alive=false;try{if(pid>0){process.kill(pid,0);alive=true;}}catch{}
  if(alive)throw new Error('Este coletor portátil já está em execução.');unlinkSync(lock);
 }
 writeFileSync(lock,String(process.pid),{flag:'wx'});
 const stop=new AbortController();const cancel=()=>stop.abort();process.on('SIGINT',cancel);process.on('SIGTERM',cancel);
 let collector:Collector|undefined;
 try{
  collector=new Collector({...portableOptions(config,stateDir,claudeHome),send:portableTransport(config.key,stop.signal)});
  let wait=15000,lastSnapshot='';
  while(!stop.signal.aborted){
   try{
    await collector.scan();if(stop.signal.aborted)break;let online=true;
    const limits=readClaudeLimits(join(stateDir,'claude-limits.json')),snapshot=JSON.stringify(limits);if(snapshot!==lastSnapshot){collector.queueLimits(limits);lastSnapshot=snapshot;}
    for(let i=0;i<50&&collector.queued()&&!stop.signal.aborted;i++)if(!await collector.flush()){online=false;break;}
    if(stop.signal.aborted)break;const heartbeat=await collector.heartbeat();online=online&&heartbeat;
    console.log(JSON.stringify({at:new Date().toISOString(),connected:online,queue:collector.queued(),providers:collector.status}));
    wait=online?15000:Math.min(wait*2,300000);
   }catch{console.log('Não foi possível concluir a leitura. A fila local foi preservada.');wait=Math.min(wait*2,300000);}
   try{await delay(wait,undefined,{signal:stop.signal});}catch{break;}
  }
 }finally{collector?.close();process.off('SIGINT',cancel);process.off('SIGTERM',cancel);unlinkSync(lock);}
 console.log('Coletor encerrado.');
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 main().catch(()=>{console.error('Não foi possível iniciar. Confira a versão do Node, a chave do painel e a permissão de escrita nesta pasta.');process.exitCode=1;});
}
