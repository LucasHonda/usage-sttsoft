import {join,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
import {normalizeClaudeLimits,writeClaudeLimits} from './claude-statusline.ts';
async function main(){
 try{
  process.stdin.setEncoding('utf8');let input='';for await(const chunk of process.stdin){input+=chunk;if(input.length>1024*1024)throw new Error('Input too large');}
  const limits=normalizeClaudeLimits(JSON.parse(input));const file=join(dirname(fileURLToPath(import.meta.url)),'dados-locais','claude-limits.json');writeClaudeLimits(file,limits);
  console.log(limits.length?limits.map(l=>(l.kind==='primary'?'Claude 5h: ':'semana: ')+l.percent.toFixed(0)+'%').join(' | '):'Claude: limites ainda indisponíveis');
 }catch{console.log('Claude: limites indisponíveis');}
}
void main();
