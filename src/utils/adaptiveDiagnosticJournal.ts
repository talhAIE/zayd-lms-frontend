import {z} from 'zod';
const base={owner:z.string(),program:z.string().uuid(),createdAt:z.string().datetime()};
const schema=z.discriminatedUnion('kind',[
 z.object({...base,kind:z.literal('start'),request:z.object({requestId:z.string().uuid(),versionId:z.string().uuid()})}),
 z.object({...base,kind:z.literal('answer'),session:z.string().uuid(),contentVersion:z.string().uuid(),request:z.object({requestId:z.string().uuid(),expectedRevision:z.number().int().nonnegative(),servedItemId:z.string().uuid(),optionId:z.string().min(1).max(128)})})]);
export type DiagnosticIntent=z.infer<typeof schema>;
const key=(owner:string,program:string)=>'zayd-adaptive-diagnostic:'+JSON.stringify([owner,program]);
export function readDiagnosticIntent(owner:string,program:string):DiagnosticIntent|null {const raw=localStorage.getItem(key(owner,program));if(!raw)return null;const intent=schema.parse(JSON.parse(raw));if(intent.owner!==owner||intent.program!==program)throw Error('Saved request belongs to a different account');return intent;}
export function saveDiagnosticIntent(intent:DiagnosticIntent){const k=key(intent.owner,intent.program);if(localStorage.getItem(k))throw Error('Load the previous request before continuing');localStorage.setItem(k,JSON.stringify(schema.parse(intent)));}
export function clearDiagnosticIntent(intent:DiagnosticIntent){const current=readDiagnosticIntent(intent.owner,intent.program);if(current?.request.requestId===intent.request.requestId)localStorage.removeItem(key(intent.owner,intent.program));}
