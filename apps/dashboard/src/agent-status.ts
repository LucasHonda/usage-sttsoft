import type {Agent,Provider} from '../../../packages/contracts/src/index';
export function agentState(agent:Agent,now:number):'online'|'offline'|'waiting'|'revoked'{
 if(agent.revoked)return 'revoked';if(!agent.lastSeen)return 'waiting';return now-Date.parse(agent.lastSeen)<90000?'online':'offline';
}
export function providerAgents(agents:Agent[],provider:Provider,now:number){
 return agents.filter(a=>!a.revoked&&a.status.some(s=>s.provider===provider&&s.available)).sort((a,b)=>Number(agentState(b,now)==='online')-Number(agentState(a,now)==='online')+(Number(agentState(a,now)==='online')===Number(agentState(b,now)==='online')?Date.parse(b.lastSeen??'1970-01-01')-Date.parse(a.lastSeen??'1970-01-01'):0));
}
