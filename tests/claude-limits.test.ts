import {test} from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {normalizeClaudeLimits,readClaudeLimits,writeClaudeLimits} from '../apps/collector/src/claude-statusline.ts';
import {configureStatusline,statuslineCommand} from '../apps/collector/src/configure-statusline.ts';
import {Collector} from '../apps/collector/src/engine.ts';
const now=new Date('2026-11-30T12:00:00.000Z');
const payload={rate_limits:{five_hour:{used_percentage:0,resets_at:1796047200},seven_day:{used_percentage:34.5,resets_at:1796500000}},cwd:'PRIVATE',credentials:'PRIVATE',model:{id:'PRIVATE'}};
test('official statusline windows normalize with provenance, including zero percent, without private fields',()=>{
 const limits=normalizeClaudeLimits(payload,now);assert.equal(limits.length,2);assert.equal(limits[0].percent,0);assert.equal(limits[0].windowMinutes,300);assert.equal(limits[1].windowMinutes,10080);assert.equal(limits[1].percent,34.5);assert.equal(limits[0].source,'claude-statusline');assert.equal(JSON.stringify(limits).includes('PRIVATE'),false);
});
test('missing or invalid subscription windows remain unavailable',()=>{
 assert.deepEqual(normalizeClaudeLimits({},now),[]);assert.deepEqual(normalizeClaudeLimits({rate_limits:{five_hour:{used_percentage:-1},seven_day:{used_percentage:'35'}}},now),[]);assert.equal(normalizeClaudeLimits({rate_limits:{five_hour:{used_percentage:20}}},now)[0].resetsAt,null);
});
test('sidecar contains only strict metrics and queues them through authenticated telemetry',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'claude-limits-'));try{const path=join(dir,'limits.json');writeClaudeLimits(path,normalizeClaudeLimits(payload,now));const limits=readClaudeLimits(path);assert.equal(limits.length,2);assert.equal(readFileSync(path,'utf8').includes('PRIVATE'),false);const batches:any[]=[];const c=new Collector({stateFile:join(dir,'queue.sqlite'),roots:[],url:'http://localhost',key:'test-key',name:'test',send:async(url,body)=>{batches.push(body);return {ok:true,status:200};}});c.queueLimits(limits);assert.equal(c.queued(),2);await c.flush();assert.equal(batches[0].limits[0].provider,'claude');assert.equal(c.queued(),0);c.close();}finally{rmSync(dir,{recursive:true});}
});
test('activation backs up settings, preserves other preferences, and will not replace an existing status line',()=>{
 const dir=mkdtempSync(join(tmpdir(),'claude-config-'));try{const file=join(dir,'settings.json');const original='{"theme":"dark","env":{"EXAMPLE":"unchanged"}}';writeFileSync(file,original);const r=configureStatusline(file,'C:/Users/Notebook/STT Usage/statusline.mjs');assert.equal(r.changed,true);assert.equal(readFileSync(r.backup!,'utf8'),original);const s=JSON.parse(readFileSync(file,'utf8'));assert.equal(s.theme,'dark');assert.equal(s.env.EXAMPLE,'unchanged');assert.equal(s.statusLine.command,'node "C:/Users/Notebook/STT Usage/statusline.mjs"');assert.equal(configureStatusline(file,'C:/Users/Notebook/STT Usage/statusline.mjs').changed,false);writeFileSync(file,'{"statusLine":{"type":"command","command":"existing-command"}}');assert.throws(()=>configureStatusline(file,'C:/other.mjs'),/existente/);assert.equal(JSON.parse(readFileSync(file,'utf8')).statusLine.command,'existing-command');assert.throws(()=>statuslineCommand('C:/unsafe$path/file.mjs'));}finally{rmSync(dir,{recursive:true});}
});
