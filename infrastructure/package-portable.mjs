import {build} from 'esbuild';
import {mkdir,copyFile,writeFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const names=['iniciar.mjs','statusline.mjs','ativar-limites.mjs','LEIA-ME.txt','LICENCA-ZOD.txt','package.json'];
const destination=resolve('data/portable-claude-windows');await mkdir(destination,{recursive:true});
if((await readdir(destination)).some(name=>!names.includes(name)))throw new Error('Staging contém arquivos não previstos; use uma pasta vazia sem dados locais.');
await build({entryPoints:['apps/collector/src/portable.ts'],outfile:resolve(destination,'iniciar.mjs'),bundle:true,platform:'node',format:'esm',target:'node22',legalComments:'inline'});
await build({entryPoints:['apps/collector/src/statusline-main.ts'],outfile:resolve(destination,'statusline.mjs'),bundle:true,platform:'node',format:'esm',target:'node22',legalComments:'inline'});
await build({entryPoints:['apps/collector/src/configure-statusline.ts'],outfile:resolve(destination,'ativar-limites.mjs'),bundle:true,platform:'node',format:'esm',target:'node22',legalComments:'inline'});
await copyFile('infrastructure/portable/LEIA-ME.txt',resolve(destination,'LEIA-ME.txt'));
await copyFile('node_modules/zod/LICENSE',resolve(destination,'LICENCA-ZOD.txt'));
await writeFile(resolve(destination,'package.json'),JSON.stringify({name:'stt-ai-usage-claude-portable',version:'1.1.0',private:true,type:'module',engines:{node:'>=22.19.0'}}));
const archive=resolve('data/stt-ai-usage-claude-portatil-windows.zip');
execFileSync('python',['-c',`import json,sys,pathlib,zipfile
p=json.load(sys.stdin)
with zipfile.ZipFile(p['archive'],'w',compression=zipfile.ZIP_DEFLATED) as z:
 for name in p['names']:z.write(pathlib.Path(p['directory'])/name,name)
with zipfile.ZipFile(p['archive']) as z:
 assert set(z.namelist())==set(p['names']) and z.testzip() is None
`],{input:JSON.stringify({archive,names,directory:destination}),stdio:['pipe','inherit','inherit']});
console.log(archive);
