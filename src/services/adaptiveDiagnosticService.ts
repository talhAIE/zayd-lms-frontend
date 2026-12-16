import {z} from 'zod';
import apiClient from '@/config/ApiConfig';
import {adaptiveBrowserOwner} from './adaptiveLearningDiscovery';
import {adaptiveLearningEnabled} from './adaptiveLearningGate';
const id=z.string().uuid(),text=z.string().min(1).max(20000),count=z.number().int().min(0).max(2147483646);
const question=z.object({id:text,skillId:text,prompt:text,instruction:text.optional(),options:z.array(z.object({id:text,label:text,text})).min(2).max(4),stimulusId:text.nullable(),servedItemId:id});
const version=z.object({contentVersionId:id,taxonomyVersionId:id,policyVersionId:id});
export const diagnosticSchema=z.object({id,owner:z.object({userId:text,region:z.literal('ROW'),programId:id}),version,mode:z.literal('diagnostic'),phase:z.enum(['active','submitted','completed','expired','abandoned']),revision:count,currentQuestion:question.nullable(),stimulus:z.object({id:text,kind:z.enum(['text','image','audio']),text:text.optional(),assetId:id.optional()}).nullable(),answeredCount:count.max(50),maximumQuestions:z.literal(50),deadline:z.string().datetime().nullable(),lastSavedAt:z.string().datetime(),stopReason:z.enum(['stable','maximum','deadline','exhausted']).nullable().optional(),result:z.object({coverage:z.enum(['sufficient','insufficient']),branches:z.array(z.object({skillId:text,theta:z.number().min(100).max(300).nullable(),answered:count})).max(3),skills:z.array(z.object({skillId:text,branch:text,answered:count,readiness:z.enum(['unknown','weak','ready']),diagnosedStrength:z.boolean(),verifiedMastery:z.literal(false)})).max(2000)}).optional()});
export type DiagnosticView=z.infer<typeof diagnosticSchema>;
export class DiagnosticApi {
 constructor(readonly owner:string){}
 current=()=>adaptiveLearningEnabled()&&adaptiveBrowserOwner()===this.owner;
 async request(method:'GET'|'POST',url:string,body:unknown,signal:AbortSignal,binary=false){
  if(!this.current()||signal.aborted)throw Error('Account changed');
  try{const response=await apiClient.request({method,url:'/adaptive-learning'+url,data:body,signal,timeout:30000,responseType:binary?'blob':'json',scienceSession:this.current} as Parameters<typeof apiClient.request>[0]);if(!this.current()||signal.aborted)throw Error('Account changed');if(binary)return response.data as Blob;if(response.data?.status!==true)throw Error('Invalid response');return response.data.data as unknown;}
  catch(e){const code=(e as {response?:{data?:{error?:{code?:string}}}}).response?.data?.error?.code;throw Error(code??'Connection interrupted. Load saved progress before retrying.');}
 }
 async overview(program:string,signal:AbortSignal){return z.object({available:z.boolean(),version:version.nullable(),sessionId:id.nullable()}).parse(await this.request('GET',`/programs/${program}`,undefined,signal));}
 private parse(value:unknown,program:string,session?:string){const parsed=diagnosticSchema.parse(value);if(session&&parsed.id!==session)throw Error('Session changed');if(parsed.owner.programId!==program||JSON.parse(this.owner)[0]!==parsed.owner.userId)throw Error('Account changed');return parsed;}
 async start(program:string,body:{requestId:string;versionId:string},signal:AbortSignal){return this.parse(await this.request('POST',`/programs/${program}/diagnostics`,body,signal),program);}
 async session(program:string,session:string,signal:AbortSignal){return this.parse(await this.request('GET',`/programs/${program}/diagnostics/${session}`,undefined,signal),program,session);}
 async answer(program:string,session:string,body:{requestId:string;expectedRevision:number;servedItemId:string;optionId:string},signal:AbortSignal){return this.parse(await this.request('POST',`/programs/${program}/diagnostics/${session}/answers`,body,signal),program,session);}
 async media(program:string,session:string,assetId:string,signal:AbortSignal){const blob=await this.request('POST',`/programs/${program}/diagnostics/${session}/media`,{assetId},signal,true);if(!(blob instanceof Blob)||blob.size>8*1024*1024||!['audio/mpeg','audio/mp4','audio/wav','image/png','image/jpeg','image/webp'].includes(blob.type))throw Error('Media unavailable');return blob;}
}
