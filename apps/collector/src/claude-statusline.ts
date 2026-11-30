import {mkdirSync,readFileSync,writeFileSync,renameSync,unlinkSync,statSync} from 'node:fs';
import {dirname} from 'node:path';import {randomUUID} from 'node:crypto';
import {z} from 'zod';import {LimitSchema,type LimitSnapshot} from '../../../packages/contracts/src/index.ts';

export function normalizeClaudeLimits(input:any,now=new Date()):LimitSnapshot[]{
 const result:LimitSnapshot[]=[];
 for(const [key,kind,minutes] of [['five_hour','primary',300],['seven_day','secondary',10080]] as const){
  const w=input?.rate_limits?.[key];if(!w||typeof w.used_percentage!=='number'||!Number.isFinite(w.used_percentage)||w.used_percentage<0||w.used_percentage>100)continue;
  const reset=typeof w.resets_at==='number'&&Number.isSafeInteger(w.resets_at)&&w.resets_at>0&&w.resets_at<1e11?new Date(w.resets_at*1000).toISOString():null;
  result.push({provider:'claude',kind,at:now.toISOString(),percent:w.used_percentage,windowMinutes:minutes,resetsAt:reset,source:'claude-statusline'});
 }
 return result;
}
const Snapshot=z.object({version:z.literal(1),limits:z.array(LimitSchema.refine(l=>l.provider==='claude'&&l.source==='claude-statusline')).max(2)}).strict();
export function writeClaudeLimits(file:string,limits:LimitSnapshot[]){
 const payload=Snapshot.parse({version:1,limits});mkdirSync(dirname(file),{recursive:true});const temp=file+'.'+randomUUID()+'.tmp';
 try{writeFileSync(temp,JSON.stringify(payload),{flag:'wx',mode:0o600});renameSync(temp,file);}finally{try{unlinkSync(temp);}catch{}}
}
export function readClaudeLimits(file:string):LimitSnapshot[]{
 try{if(statSync(file).size>16384)return [];return Snapshot.parse(JSON.parse(readFileSync(file,'utf8'))).limits;}catch{return [];}
}
