import {z} from 'zod';
import {DiagnosticApi} from './adaptiveDiagnosticService';
const id=z.string().uuid(),text=z.string().max(256),count=z.number().int().min(0).max(2147483647);
const skill=z.object({id,parentId:id.nullable(),branch:id.nullable(),code:text,title:text,isLeaf:z.boolean(),eligible:z.boolean(),contentReady:z.boolean(),readiness:z.enum(['unknown','weak','ready','locked']),status:z.enum(['not_started','in_progress','proficient','mastered','teacher_placed']),practiceScore:count.max(100),verifiedMastery:z.boolean(),diagnosedStrength:z.boolean(),evidence:z.object({source:z.enum(['unknown','diagnostic','practice','independent_check','teacher']),observations:count,assisted:count,independent:count}),assignment:z.enum(['queued','active','completed','blocked','bypassed','excluded']),reason:text,hardPrerequisites:z.array(id).max(2000),softPrerequisites:z.array(id).max(2000)});
export const pathSchema=z.object({id,owner:z.object({userId:text,programId:id,region:z.literal('ROW')}),revision:count,version:z.object({contentVersionId:id,taxonomyVersionId:id,policyVersionId:id}),diagnosticSessionId:id,updatedAt:z.string().datetime(),state:z.enum(['active','complete','exhausted','empty']),coverage:z.enum(['sufficient','insufficient']),currentSkillId:id.nullable(),order:z.array(id).max(2000),skills:z.array(skill).max(2000),branches:z.array(z.object({skillId:id,title:text,eligible:count,verifiedMastered:count,inProgress:count,weak:count,unknown:count,locked:count,diagnosedStrength:count,teacherPlaced:count,assessed:count,progress:count.max(100)})).max(2000)});
export type PathSnapshot=z.infer<typeof pathSchema>;
const mutation={requestId:id,expectedRevision:count},base={owner:z.string(),program:id};
const intentSchema=z.discriminatedUnion('kind',[z.object({...base,kind:z.literal('rebuild'),request:z.object({...mutation,pathId:id.nullable()})}),z.object({...base,kind:z.literal('select'),request:z.object({...mutation,pathId:id,skillId:id})})]);
export type PathIntent=z.infer<typeof intentSchema>;
const key=(owner:string,program:string)=>'zayd-adaptive-path:'+JSON.stringify([owner,program]);
export function readPathIntent(owner:string,program:string):PathIntent|null {const raw=localStorage.getItem(key(owner,program));if(!raw)return null;const i=intentSchema.parse(JSON.parse(raw));if(i.owner!==owner||i.program!==program)throw Error('Saved request belongs to a different account');return i;}
export function savePathIntent(i:PathIntent){if(readPathIntent(i.owner,i.program))throw Error('Load the previous request first');localStorage.setItem(key(i.owner,i.program),JSON.stringify(intentSchema.parse(i)));}
export function clearPathIntent(i:PathIntent){if(readPathIntent(i.owner,i.program)?.request.requestId===i.request.requestId)localStorage.removeItem(key(i.owner,i.program));}
export class PathApi extends DiagnosticApi {
 private parsePath(value:unknown,program:string){const p=z.object({path:pathSchema.nullable()}).parse(value).path;if(p&&(p.owner.programId!==program||p.owner.userId!==JSON.parse(this.owner)[0]))throw Error('Account changed');return p;}
 async getPath(program:string,signal:AbortSignal){return this.parsePath(await this.request('GET',`/programs/${program}/path`,undefined,signal),program);}
 async mutate(i:PathIntent,signal:AbortSignal){return this.parsePath(await this.request('POST',`/programs/${i.program}/path/${i.kind==='rebuild'?'rebuild':'current-task'}`,i.request,signal),i.program);}
}
