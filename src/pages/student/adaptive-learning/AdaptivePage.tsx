import {MasteryWorkspace} from '@/components/adaptive-learning/MasteryWorkspace';
import {LearningWorkspace} from '@/components/adaptive-learning/LearningWorkspace';
import {PracticeWorkspace} from '@/components/adaptive-learning/PracticeWorkspace';
import {PathWorkspace} from '@/components/adaptive-learning/PathWorkspace';
import {useEffect,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {useAppSelector} from '@/redux/hooks';
import {AdaptiveShell} from '@/components/adaptive-learning/AdaptiveShell';
import {AdaptiveView} from '@/components/adaptive-learning/AdaptiveView';
import {DiagnosticWorkspace} from '@/components/adaptive-learning/DiagnosticWorkspace';
import {adaptiveRouteGate} from '@/components/adaptive-learning/presentation';
import {adaptiveLearningEnabled} from '@/services/adaptiveLearningGate';
import {adaptiveBrowserOwner,discoverAdaptive} from '@/services/adaptiveLearningDiscovery';
import type {AdaptiveProgram} from '@/types/adaptive-learning.contract';
export default function AdaptivePage(){
 const auth=useAppSelector(s=>s.auth),location=useLocation(),[,pulse]=useState(0),[programs,setPrograms]=useState<{owner:string;items:AdaptiveProgram[]}|null>(null),[error,setError]=useState(false);
 useEffect(()=>{const update=()=>pulse(n=>n+1);window.addEventListener('storage',update);window.addEventListener('focus',update);const timer=setInterval(update,1000);return()=>{clearInterval(timer);window.removeEventListener('storage',update);window.removeEventListener('focus',update);};},[]);
 const enabled=adaptiveLearningEnabled(),owner=enabled?adaptiveBrowserOwner():null,gate=adaptiveRouteGate(enabled,auth.isAuthenticated,auth.user?.role,!!owner);
 const match=location.pathname.match(/^\/student\/adaptive-learning\/programs\/([0-9a-f-]{36})(\/path|\/skills\/([0-9a-f-]{36})\/(practice|learn|mastery))?$/i),program=match?.[1],isPath=match?.[2]==='/path',practiceSkill=match?.[3],learning=match?.[4]==='learn';
 useEffect(()=>{if(gate!=='ready'||!owner||program)return;const abort=new AbortController();setError(false);void discoverAdaptive(owner,abort.signal).then(items=>{if(!abort.signal.aborted&&adaptiveBrowserOwner()===owner)setPrograms({owner,items});}).catch(()=>{if(!abort.signal.aborted&&adaptiveBrowserOwner()===owner)setError(true);});return()=>abort.abort();},[gate,owner,program]);
 return <AdaptiveShell>{gate==='ready'&&owner?program?<><nav className="ad-panel" aria-label="Adaptive activities"><Link to={`/student/adaptive-learning/programs/${program}`}>Diagnostic</Link> Â· <Link to={`/student/adaptive-learning/programs/${program}/path`}>Learning path</Link></nav>{practiceSkill&&match?.[4]==='mastery'?<MasteryWorkspace key={owner+program+practiceSkill+'mastery'} owner={owner} program={program} skill={practiceSkill}/>:practiceSkill&&learning?<LearningWorkspace key={owner+program+practiceSkill+'learn'} owner={owner} program={program} skill={practiceSkill}/>:practiceSkill?<PracticeWorkspace key={owner+program+practiceSkill} owner={owner} program={program} skill={practiceSkill}/>:isPath?<PathWorkspace key={owner+program+'path'} owner={owner} program={program}/>:<DiagnosticWorkspace key={owner+program} owner={owner} program={program}/>}</>:location.pathname!=='/student/adaptive-learning'?<AdaptiveView model={{scene:'denied',title:'Unavailable activity'}}/>:programs?.owner===owner&&programs.items.length?<section className="ad-panel"><h1>Adaptive Learning â€” STEP</h1>{programs.items.map(p=><article className="ad-card" key={p.id}><h2>{p.title}</h2><Link className="ad-primary" to={`/student/adaptive-learning/programs/${p.id}/path`}>Open adaptive mode</Link></article>)}</section>:<AdaptiveView model={{scene:error?'error':programs?.owner===owner?'empty':'loading',title:'Adaptive Learning'}}/>:<AdaptiveView model={{scene:gate==='disabled'?'disabled':'denied',title:'Adaptive Learning'}}/>}{gate==='login'&&<p className="ad-panel"><Link to="/login">Sign in</Link></p>}</AdaptiveShell>;
}
