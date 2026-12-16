import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {AdaptiveShell} from '@/components/adaptive-learning/AdaptiveShell';
import {AdaptiveView} from '@/components/adaptive-learning/AdaptiveView';
import type {AdaptiveScene,AdaptivePresentation} from '@/components/adaptive-learning/presentation';
import '../../../src/index.css';
const scenes:AdaptiveScene[]=['overview','diagnostic','path','lesson','practice','mastery','result','teacher','disabled','denied','loading','error','empty','insufficient','offline','resume'];
function Harness(){
 const [scene,setScene]=useState<AdaptiveScene>((new URLSearchParams(location.search).get('scene') as AdaptiveScene)||'overview');
 const [feedback,setFeedback]=useState<AdaptivePresentation['feedback']>();
 const navigate=(s:AdaptiveScene)=>{setFeedback(undefined);setScene(s);};
 const q={id:'synthetic-q',skillId:'synthetic-past-simple',prompt:'Yesterday, Lina ___ her friend.',instruction:'Choose the verb form.',stimulusId:'synthetic-passage',options:[{id:'a',label:'A',text:'visited'},{id:'b',label:'B',text:'visits'},{id:'c',label:'C',text:'visiting'},{id:'d',label:'D',text:'visit'}]};
 const model:AdaptivePresentation={scene,title:scene==='path'?'Your personal learning path':scene==='practice'?'Past simple':scene==='teacher'?'Adaptive student progress':scene==='mastery'?'Demonstrate your mastery':scene==='diagnostic'?'Discover your starting level':'Your next step starts here',synthetic:true,question:q,passage:'Lina visited her friend yesterday. They talked about their plans.\n\n'+('Learning grows through thoughtful practice. '.repeat(25)),score:94,tier:5,masteryEligible:true,feedback,skills:[{id:'past-simple',parentId:'tenses',title:'Past simple',isLeaf:true,readiness:'weak',status:'in_progress',practiceScore:44,verifiedMastery:false,reason:'Assigned because this foundation needs practice before Past Perfect.'},{id:'past-perfect',parentId:'tenses',title:'Past perfect',isLeaf:true,readiness:'locked',status:'not_started',practiceScore:0,verifiedMastery:false,reason:'Unlock after demonstrating the Past Simple foundation.'}],students:[{studentId:'Synthetic learner A',diagnosticAt:null,verifiedMastered:0,eligibleLeaves:6,currentSkillId:null,needsHelp:false},{studentId:'Synthetic learner B',diagnosticAt:'2026-12-16',verifiedMastered:2,eligibleLeaves:6,currentSkillId:'Past simple',needsHelp:true}],result:scene==='result'?{correct:4,total:5}:undefined,lastSavedAt:'Synthetic snapshot — no server write'};
 return <BrowserRouter><nav aria-label="Preview scenes" style={{padding:12,display:'flex',flexWrap:'wrap',gap:8}}>{scenes.map(s=><button style={{padding:8,border:'1px solid #ccc'}} key={s} onClick={()=>navigate(s)}>{s}</button>)}</nav><AdaptiveShell><AdaptiveView model={model} actions={{navigate,answer:id=>setFeedback({isCorrect:id==='a',text:id==='a'?'Visited describes the completed action yesterday.':'Use the past form for a completed action.',arabic:'تأمل الفعل الذي يصف حدثًا انتهى في الماضي.'}),retry:()=>navigate('overview'),resume:()=>navigate('practice')}}/></AdaptiveShell></BrowserRouter>;
}
createRoot(document.getElementById('root')!).render(<Harness/>);
