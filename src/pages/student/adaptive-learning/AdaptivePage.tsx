import {useEffect,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {useAppSelector} from '@/redux/hooks';
import {AdaptiveShell} from '@/components/adaptive-learning/AdaptiveShell';
import {AdaptiveView} from '@/components/adaptive-learning/AdaptiveView';
import {adaptiveRouteGate,type AdaptivePresentation} from '@/components/adaptive-learning/presentation';
import {adaptiveLearningEnabled} from '@/services/adaptiveLearningGate';
import {adaptiveBrowserOwner,discoverAdaptive} from '@/services/adaptiveLearningDiscovery';
/** Production entry has no synthetic imports, scoring, session creation or assessment submission. */
export default function AdaptivePage(){
 const auth=useAppSelector(s=>s.auth),location=useLocation();const [,pulse]=useState(0),[retry,setRetry]=useState(0);
 useEffect(()=>{const update=()=>pulse(n=>n+1);window.addEventListener('storage',update);window.addEventListener('focus',update);const timer=setInterval(update,1000);return()=>{clearInterval(timer);window.removeEventListener('storage',update);window.removeEventListener('focus',update);};},[]);
 const enabled=adaptiveLearningEnabled(),owner=enabled?adaptiveBrowserOwner():null,gate=adaptiveRouteGate(enabled,auth.isAuthenticated,auth.user?.role,!!owner);
 const [loaded,setLoaded]=useState<{owner:string;route:string;model:AdaptivePresentation}|null>(null);
 useEffect(()=>{if(gate!=='ready'||!owner)return;const abort=new AbortController();void discoverAdaptive(owner,abort.signal).then(programs=>{if(!abort.signal.aborted&&adaptiveBrowserOwner()===owner)setLoaded({owner,route:location.pathname,model:{scene:programs.length?'insufficient':'empty',title:'Adaptive Learning'}});}).catch(()=>{if(!abort.signal.aborted&&adaptiveBrowserOwner()===owner)setLoaded({owner,route:location.pathname,model:{scene:navigator.onLine?'error':'offline',title:'Adaptive Learning'}});});return()=>abort.abort();},[gate,owner,location.pathname,retry]);
 const scene=gate==='disabled'?'disabled':gate==='login'||gate==='denied'?'denied':null;
 const model:AdaptivePresentation=scene?{scene,title:'Adaptive Learning'}:loaded?.owner===owner&&loaded.route===location.pathname?loaded.model:{scene:'loading',title:'Adaptive Learning'};
 return <AdaptiveShell><AdaptiveView model={model} actions={{retry:()=>setRetry(n=>n+1)}}/>{gate==='login'&&<p className="ad-panel"><Link to="/login">Sign in</Link></p>}</AdaptiveShell>;
}
