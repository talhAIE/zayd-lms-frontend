import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {useAppSelector} from '@/redux/hooks';
import {adaptiveLearningEnabled} from '@/services/adaptiveLearningGate';
import {adaptiveBrowserOwner,discoverAdaptive} from '@/services/adaptiveLearningDiscovery';
import type {AdaptiveProgram} from '@/types/adaptive-learning.contract';
/** Independent discovery: never contributes to Courses loading/counts or another program's errors. */
export function AdaptiveCourseEntry(){
 const {user,isAuthenticated}=useAppSelector(s=>s.auth),owner=isAuthenticated&&user?.role==='student'&&adaptiveLearningEnabled()?adaptiveBrowserOwner():null;
 const [state,setState]=useState<{owner:string;programs:AdaptiveProgram[]}|null>(null);
 useEffect(()=>{if(!owner)return;const abort=new AbortController();void discoverAdaptive(owner,abort.signal).then(programs=>{if(!abort.signal.aborted&&adaptiveBrowserOwner()===owner)setState({owner,programs});}).catch(()=>{/* Optional unmounted/unavailable backend leaves existing courses alone. */});return()=>abort.abort();},[owner]);
 if(!owner||state?.owner!==owner)return null;
 return <>{state.programs.map(p=><article key={p.id} className="rounded-3xl border border-slate-200 bg-white overflow-hidden"><div className="bg-[#EFF5FF] h-[168px] flex items-center justify-center text-[#4F8DFB] text-3xl" aria-hidden="true">◎</div><div className="p-5 space-y-4"><span className="text-xs font-bold text-[#4F8DFB]">ADAPTIVE LEARNING · STEP</span><h3 className="text-lg font-bold">{p.title}</h3><p className="text-sm text-slate-600">Your level, your learning path, your next skill.</p><Link className="inline-flex min-h-11 items-center rounded-lg bg-[#232E43] text-white px-5 font-semibold" to={`/student/adaptive-learning/programs/${encodeURIComponent(p.id)}`}>Open adaptive learning</Link></div></article>)}</>;
}
