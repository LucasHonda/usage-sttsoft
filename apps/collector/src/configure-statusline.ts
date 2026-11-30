import {existsSync,readFileSync,writeFileSync,mkdirSync,copyFileSync,renameSync,unlinkSync,constants} from 'node:fs';
import {dirname,join,resolve} from 'node:path';import {homedir} from 'node:os';import {fileURLToPath,pathToFileURL} from 'node:url';import {randomUUID} from 'node:crypto';import {createInterface} from 'node:readline/promises';

export function statuslineCommand(script:string){
 const path=script.replaceAll('\\','/');if(/["$`\r\n]/.test(path))throw new Error('Caminho contém caracteres não suportados pelo shell.');return `node "${path}"`;
}
export function configureStatusline(settingsFile:string,script:string,remove=false):{changed:boolean;backup?:string}{
 const command=statuslineCommand(script);let settings:any={};
 if(existsSync(settingsFile)){settings=JSON.parse(readFileSync(settingsFile,'utf8').replace(/^\uFEFF/,''));if(!settings||Array.isArray(settings)||typeof settings!=='object')throw new Error('Settings inválidas; nada alterado.');}
 const current=settings.statusLine;
 if(remove){if(current?.type!=='command'||current.command!==command)return {changed:false};delete settings.statusLine;}
 else{
  if(current?.type==='command'&&current.command===command)return {changed:false};
  if(current!==undefined&&current!==null)throw new Error('Status line existente: nenhuma configuração foi alterada.');
  settings.statusLine={type:'command',command};
 }
 mkdirSync(dirname(settingsFile),{recursive:true});const backup=existsSync(settingsFile)?settingsFile+'.stt-backup-'+Date.now()+'-'+randomUUID():undefined;
 if(backup)copyFileSync(settingsFile,backup,constants.COPYFILE_EXCL);
 const temp=settingsFile+'.stt-'+randomUUID()+'.tmp';try{writeFileSync(temp,JSON.stringify(settings,null,2)+'\n',{flag:'wx',mode:0o600});renameSync(temp,settingsFile);}finally{try{unlinkSync(temp);}catch{}}
 return {changed:true,backup};
}
async function main(){
 const own=dirname(fileURLToPath(import.meta.url)),script=join(own,'statusline.mjs');
 const file=join(process.env.CLAUDE_CONFIG_DIR??join(homedir(),'.claude'),'settings.json');const remove=process.argv.includes('--desativar');
 console.log('STT AI Usage — '+(remove?'desativar':'ativar')+' limites oficiais pela status line.');
 console.log('Arquivo do seu perfil: '+file);console.log('Comando: '+statuslineCommand(script));
 console.log('Configurações existentes serão preservadas; um backup será criado antes da alteração.');
 if(process.argv.includes('--preview'))return;
 if(!existsSync(script))throw new Error('Extraia todos os arquivos do pacote antes de ativar.');
 const rl=createInterface({input:process.stdin,output:process.stdout});let confirmed=false;try{confirmed=(await rl.question('Digite SIM para continuar: ')).trim().toUpperCase()==='SIM';}finally{rl.close();}
 if(!confirmed){console.log('Cancelado. Nenhuma alteração.');return;}
 const result=configureStatusline(file,script,remove);console.log(result.changed?'Configuração alterada. Reinicie o Claude Code para aplicar.':'Nenhuma alteração necessária.');if(result.backup)console.log('Backup: '+result.backup);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e instanceof SyntaxError?'O settings.json não é um JSON válido; nenhuma alteração.':e.message);process.exitCode=1;});
