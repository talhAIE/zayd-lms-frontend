const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
const git=(...a)=>cp.execFileSync('git',a,{cwd:root,encoding:'utf8',windowsHide:true}).trim();
const role=JSON.parse(read('docs/adaptive-learning/BASELINE.json')).role;
const base=role==='frontend'?'b9713fb':'66102dc';assert.equal(git('branch','--show-current'),'feat/adaptive-learning');
const exact=['ZAYD Adaptive Exam & Learning Path Engine.md','docs/adaptive-learning/PHASE3_STATUS.md','docs/adaptive-learning/PHASE3_VERIFICATION.json','scripts/adaptive-learning/phase3-check.cjs'];
const prefixes=role==='frontend'?['src/components/adaptive-learning/','src/pages/student/adaptive-learning/','dev/adaptive-learning/phase3/']:[];
if(role==='frontend')exact.push('src/routes/index.tsx','src/pages/student/courses.tsx','src/services/adaptiveLearningDiscovery.ts');else exact.push('src/modules/adaptive-learning/adaptive-learning.presentation.spec.ts');
for(const f of [...git('diff','--name-only',base).split('\n'),...git('ls-files','--others','--exclude-standard').split('\n')].filter(Boolean))assert(exact.includes(f)||prefixes.some(p=>f.startsWith(p)),'Out of scope: '+f);
const original=f=>cp.execFileSync('git',['show',base+':'+f],{cwd:root,encoding:'utf8',windowsHide:true}).replace(/\r\n/g,'\n');
if(role==='frontend'){
 const stripped=read('src/routes/index.tsx').split('\n').filter(l=>!l.includes('AdaptivePage')&&!l.includes('Adaptive shell deliberately')).join('\n');assert.equal(stripped,original('src/routes/index.tsx'));
 assert.equal(read('src/pages/student/courses.tsx').split('\n').filter(l=>!l.includes('AdaptiveCourseEntry')).join('\n'),original('src/pages/student/courses.tsx'));
 const walk=dir=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]);
 for(const f of [...walk('src/components/adaptive-learning'),...walk('src/pages/student/adaptive-learning')]){const s=read(f);assert(!/from ['"][^'"]*(?:dev\/|StepSession|stepService|useModeSession|student-layout|nafsService)/.test(s),'Unsafe state/fixture import');assert(!/\/engagement\/|sendBeacon|localStorage\.setItem/.test(s),'Unexpected side effect');}
 const gate=read('src/services/adaptiveLearningGate.ts');assert(gate.includes("=== 'true'"));
}
for(const f of ['package.json','prisma','src/config/ApiConfig.tsx'].filter(f=>role==='backend'?f!=='src/config/ApiConfig.tsx':f!=='prisma'))assert.equal(git('diff',base,'--',f),'','Protected file changed: '+f);
const sibling=path.join(path.dirname(root),role==='frontend'?'zayd-lms-backend':'zayd-ai-frontend');for(const f of ['docs/adaptive-learning/PHASE3_STATUS.md','docs/adaptive-learning/PHASE3_VERIFICATION.json','ZAYD Adaptive Exam & Learning Path Engine.md'])assert.equal(read(f),fs.readFileSync(path.join(sibling,f),'utf8').replace(/\r\n/g,'\n'));
console.log(JSON.stringify({passed:true,phase:3,role,existingModeSourcesUnchanged:true,additiveRoutesOnly:true,productionOperations:0}));
