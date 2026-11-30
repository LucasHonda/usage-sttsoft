import { z } from 'zod';
export const ProviderSchema=z.enum(['codex','claude']);
export type Provider=z.infer<typeof ProviderSchema>;
const count=z.number().int().nonnegative().max(1e12);
const identifier=z.string().min(1).max(128).regex(/^[a-zA-Z0-9_.:-]+$/);
export const UsageSchema=z.object({id:identifier,provider:ProviderSchema,at:z.string().datetime(),model:z.string().max(100).regex(/^[a-zA-Z0-9_.:/-]+$/),input:count,output:count,cacheRead:count,cacheWrite:count,reasoning:count.nullable(),total:count,source:z.enum(['response','cumulative','message'])}).strict().refine(v=>v.total===v.input+v.output&&v.cacheRead+v.cacheWrite<=v.input&&(v.reasoning===null||v.reasoning<=v.output),'Invalid token relationships');
export type UsageEvent=z.infer<typeof UsageSchema>;
// Keep a complete observation; independent field maxima can invent invalid cache totals.
export function reconcileUsage(a:UsageEvent,b:UsageEvent):UsageEvent{
 const ranked=b.total>a.total||(b.total===a.total&&(b.output>a.output||(b.output===a.output&&JSON.stringify(b)>JSON.stringify(a))));
 const next={...(ranked?b:a)};next.at=a.at<b.at?a.at:b.at;if(next.model==='unknown')next.model=a.model==='unknown'?b.model:a.model;return next;
}
export const LimitSchema=z.object({provider:ProviderSchema,kind:z.enum(['primary','secondary']),at:z.string().datetime(),percent:z.number().min(0).max(10000),windowMinutes:z.number().int().positive().nullable(),resetsAt:z.string().datetime().nullable(),source:z.enum(['local-log','claude-statusline'])}).strict();
export type LimitSnapshot=z.infer<typeof LimitSchema>;
export const BatchSchema=z.object({events:z.array(UsageSchema).max(500),limits:z.array(LimitSchema).max(100)}).strict();
export const StatusSchema=z.object({provider:ProviderSchema,files:count,events:count,errors:count,available:z.boolean()}).strict();
export const HeartbeatSchema=z.object({name:z.string().min(1).max(64).regex(/^[\w .-]+$/),version:z.string().max(30),queue:count,status:z.array(StatusSchema).max(2)}).strict();
export const SettingsSchema=z.object({goals:z.object({codex:count,claude:count}).strict(),refreshSeconds:z.number().int().min(10).max(300),ambient:z.boolean(),restStart:z.number().int().min(0).max(23),restEnd:z.number().int().min(0).max(23),restEnabled:z.boolean(),shift:z.boolean(),retentionDays:z.number().int().min(7).max(3650)}).strict();
export type Settings=z.infer<typeof SettingsSchema>;
export const defaultSettings:Settings={goals:{codex:0,claude:0},refreshSeconds:30,ambient:true,restStart:23,restEnd:7,restEnabled:true,shift:true,retentionDays:365};
export type Totals={input:number;output:number;cacheRead:number;cacheWrite:number;reasoning:number;total:number;events:number};
export const zero=():Totals=>({input:0,output:0,cacheRead:0,cacheWrite:0,reasoning:0,total:0,events:0});
export type Period='today'|'24h'|'7d'|'30d';
export type Agent={id:string;name:string;lastSeen:string|null;queue:number;status:z.infer<typeof StatusSchema>[];revoked:boolean};
export type Snapshot={generatedAt:string;period:Period;today:Totals;yesterday:Totals;previousDayCovered:boolean;selected:Totals;providers:Record<Provider,Totals>;models:({model:string;provider:Provider}&Totals)[];timeline:{at:string;codex:number;claude:number}[];limits:LimitSnapshot[];agents:Agent[];recent:UsageEvent[];settings:Settings;coverage:{first:string|null;last:string|null};cost:{available:false;reason:string}};
