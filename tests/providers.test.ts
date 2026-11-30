import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRecord, initialState } from '../packages/providers/src/index.ts';
const ts='2026-11-29T13:00:00.000Z';
const usage=(n:number)=>({input_tokens:n,cached_input_tokens:n/2,output_tokens:10,reasoning_output_tokens:4,total_tokens:n+10});
test('Codex cumulative counters only count growth; repeated limits do not repeat usage',()=>{
 const s=initialState();s.session='session';
 const r=(n:number)=>({type:'event_msg',timestamp:ts,payload:{type:'token_count',info:{total_token_usage:usage(n),last_token_usage:usage(n)}}});
 assert.equal(parseRecord('codex',r(100),s).events[0].total,110);
 assert.equal(parseRecord('codex',r(100),s).events.length,0);
 assert.equal(parseRecord('codex',r(150),s).events[0].total,50);
});
test('Codex response events are preferred and include cache/reasoning as subsets',()=>{
 const s=initialState();s.mode='records';
 const r={type:'token_usage_record',timestamp:ts,payload:{response_id:'response',usage:usage(100)}};
 const a=parseRecord('codex',r,s).events[0];
 assert.equal(a.total,110); assert.equal(a.input,100);assert.equal(a.cacheRead,50);assert.equal(a.reasoning,4);
 assert.equal(parseRecord('codex',{type:'event_msg',timestamp:ts,payload:{type:'token_count',info:{total_token_usage:usage(100)}}},s).events.length,0);
 assert.equal(parseRecord('codex',r,initialState()).events[0].id,a.id);
});
test('Claude message snapshots replace earlier partial usage without duplicate billing',()=>{
 const r=(n:number)=>({type:'assistant',timestamp:ts,sessionId:'s',requestId:'request',uuid:'x',message:{id:'message',model:'claude-opus-5-5',content:[{text:'PRIVATE'}],usage:{input_tokens:10,output_tokens:n,cache_creation_input_tokens:20,cache_read_input_tokens:100}}});
 const a=parseRecord('claude',r(3),initialState()).events[0], b=parseRecord('claude',r(8),initialState()).events[0];
 assert.equal(a.id,b.id); assert.equal(b.total,138); assert.equal(b.input,130); assert.equal(JSON.stringify(b).includes('PRIVATE'),false);
});
test('missing, malformed and incomplete metrics are ignored; rate limits carry actual provenance',()=>{
 const s=initialState(); assert.deepEqual(parseRecord('claude',{type:'assistant',message:{}},s).events,[]);
 assert.equal(parseRecord('codex',{type:'token_usage_record',timestamp:ts,payload:{response_id:'bad',usage:{input_tokens:-10}}},s).events.length,0);
 const r=parseRecord('codex',{type:'event_msg',timestamp:ts,payload:{type:'token_count',rate_limits:{primary:{used_percent:12,window_minutes:300,resets_at:1796000000}}}},s);
 assert.equal(r.limits[0].percent,12);assert.equal(r.limits[0].source,'local-log');assert.equal(r.limits[0].windowMinutes,300);
});
