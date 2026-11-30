import {test} from 'node:test';import assert from 'node:assert/strict';
import {agentState,providerAgents} from '../apps/dashboard/src/agent-status.ts';import type {Agent} from '../packages/contracts/src/index.ts';
const now=Date.parse('2026-11-30T12:00:00Z');
const agent=(id:string,lastSeen:string|null,provider:'claude'|'codex'):Agent=>({id,name:id,lastSeen,revoked:false,queue:0,status:[{provider,available:true,files:1,events:0,errors:0}]});
test('new notebook is online even when the first PC is stale; providers stay separate',()=>{
 const pc=agent('HONDA-PC','2026-11-29T12:00:00Z','codex'),notebook=agent('NOTEBOOK-CLAUDE','2026-11-30T11:59:50Z','claude');assert.equal(agentState(pc,now),'offline');assert.equal(agentState(notebook,now),'online');assert.equal(providerAgents([pc,notebook],'claude',now)[0].name,'NOTEBOOK-CLAUDE');assert.equal(providerAgents([pc,notebook],'codex',now)[0].name,'HONDA-PC');
});
test('unused keys are waiting, revoked agents are excluded, and heartbeat expires',()=>{
 const a=agent('waiting',null,'claude');assert.equal(agentState(a,now),'waiting');const b=agent('old','2026-11-30T11:58:29Z','claude');assert.equal(agentState(b,now),'offline');assert.equal(providerAgents([{...a,revoked:true}],'claude',now).length,0);
});
