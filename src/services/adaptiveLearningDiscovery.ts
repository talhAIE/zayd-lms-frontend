import apiClient from '@/config/ApiConfig';
import {adaptiveLearningEnabled} from './adaptiveLearningGate';
import type {AdaptiveProgram} from '@/types/adaptive-learning.contract';
export function adaptiveBrowserOwner():string|null {
 try{const u=JSON.parse(localStorage.getItem('AiTutorUser')??'null'),token=localStorage.getItem('accessToken');if(!u||!token)return null;const c=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));if(c.sub!==u.id||c.username!==u.username||c.role!=='STUDENT'||c.region!=='ROW'||u.role?.toLowerCase()!=='student'||(u.region!==undefined&&u.region!=='ROW'))return null;return JSON.stringify([u.id,u.username,'ROW',c.authVersion]);}catch{return null;}
}
export async function discoverAdaptive(owner:string,signal:AbortSignal):Promise<AdaptiveProgram[]>{
 const current=()=>!signal.aborted&&adaptiveBrowserOwner()===owner;
 if(!adaptiveLearningEnabled()||!current())return [];
 const response=await apiClient.request({method:'GET',url:'/adaptive-learning/programs',signal,timeout:15000,scienceSession:current} as Parameters<typeof apiClient.request>[0]);
 if(!current())return [];
 const programs=response.data?.data?.items;
 if(response.data?.status!==true||!Array.isArray(programs))throw new Error('Invalid adaptive discovery');
 return programs.filter((p:AdaptiveProgram)=>typeof p?.id==='string'&&p.code==='STEP'&&typeof p.title==='string'&&p.available===true);
}
