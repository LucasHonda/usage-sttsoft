import { createHash } from 'node:crypto';
import { UsageSchema, LimitSchema, type Provider, type UsageEvent, type LimitSnapshot } from '../../contracts/src/index.ts';
export type ParserState={session:string;model:string;mode:'records'|'cumulative';cumulative:Record<string,number>};
export const initialState=():ParserState=>({session:'unknown',model:'unknown',mode:'cumulative',cumulative:{}});
export const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const n=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:0;
export function parseRecord(provider:Provider,r:any,s:ParserState):{events:UsageEvent[];limits:LimitSnapshot[]}{
 const events:UsageEvent[]=[],limits:LimitSnapshot[]=[];
 if(!r||typeof r!=='object')return {events,limits};
 const p=r.payload??{};const at=typeof r.timestamp==='string'?r.timestamp:'';
 const push=(candidate:any)=>{const v=UsageSchema.safeParse(candidate);if(v.success)events.push(v.data);};
 if(provider==='codex'){
  if(r.type==='session_meta'&&typeof p.id==='string')s.session=p.id;
  if(r.type==='turn_context'&&typeof p.model==='string')s.model=p.model;
  if(r.type==='event_msg'&&p.type==='token_count'&&p.rate_limits){
   for(const kind of ['primary','secondary'] as const){
    const w=p.rate_limits[kind];if(!w)continue;
    const resetsAt=typeof w.resets_at==='number'&&w.resets_at>0&&w.resets_at<1e11?new Date(w.resets_at*1000).toISOString():null;
    const v=LimitSchema.safeParse({provider,kind,at,percent:w.used_percent,windowMinutes:w.window_minutes??null,resetsAt,source:'local-log'});if(v.success)limits.push(v.data);
   }
  }
  const record=r.type==='token_usage_record';
  const u=record?p.usage:r.type==='event_msg'&&p.type==='token_count'&&s.mode!=='records'?p.info?.total_token_usage:null;
  if(u&&typeof u.input_tokens==='number'&&typeof u.output_tokens==='number'&&u.input_tokens>=0&&u.output_tokens>=0){
   const keys=['input_tokens','output_tokens','cached_input_tokens','cache_write_input_tokens','reasoning_output_tokens'];
   const values:Record<string,number>={};let changed=false;
   for(const k of keys){values[k]=record?n(u[k]):Math.max(0,n(u[k])-n(s.cumulative[k]));if(values[k])changed=true;}
   if(!record){for(const k of keys)s.cumulative[k]=Math.max(n(s.cumulative[k]),n(u[k]));}
   if(changed&&(record?typeof p.response_id==='string':true)){
    const input=values.input_tokens,output=values.output_tokens;
    push({id:hash(record?'codex:'+p.response_id:'codex:'+s.session+':'+JSON.stringify(s.cumulative)),provider,at,model:s.model,input,output,cacheRead:values.cached_input_tokens,cacheWrite:values.cache_write_input_tokens,reasoning:typeof u.reasoning_output_tokens==='number'?values.reasoning_output_tokens:null,total:input+output,source:record?'response':'cumulative'});
   }
  }
 }else if(r.type==='assistant'){
  const m=r.message,u=m?.usage;
  if(u&&typeof m.id==='string'&&typeof u.input_tokens==='number'&&typeof u.output_tokens==='number'&&u.input_tokens>=0&&u.output_tokens>=0){
   const cacheRead=n(u.cache_read_input_tokens),cacheWrite=n(u.cache_creation_input_tokens),input=n(u.input_tokens)+cacheRead+cacheWrite,output=n(u.output_tokens);
   push({id:hash('claude:'+m.id+':'+(r.requestId??'')),provider,at,model:typeof m.model==='string'?m.model:'unknown',input,output,cacheRead,cacheWrite,reasoning:typeof u.output_tokens_details?.thinking_tokens==='number'?n(u.output_tokens_details.thinking_tokens):null,total:input+output,source:'message'});
  }
 }
 return {events,limits};
}
