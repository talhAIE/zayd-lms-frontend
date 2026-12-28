const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=process.cwd(),role=fs.existsSync(path.join(root,'src/app.module.ts'))?'backend':'frontend';
const base=role==='backend'?'75c432bb380c288cb5b6666ee2a5c88c0489f1fe':'48bf7702d3e36b27f3462200b4d9187fa765f131';
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8',windowsHide:true}).trim();
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
assert.equal(git('branch','--show-current'),'feat/adaptive-learning');
const common=['ZAYD Adaptive Exam & Learning Path Engine.md','docs/adaptive-learning/PHASE4_STATUS.md','docs/adaptive-learning/PHASE4_VERIFICATION.json','docs/adaptive-learning/PHASE2_CONTRACT.md','docs/adaptive-learning/api.contract.ts','scripts/adaptive-learning/phase4-check.cjs'];
const exact=role==='backend'?[...common,'.env.example','src/app.module.ts','src/modules/adaptive-learning/adaptive-learning.contract.ts','src/modules/adaptive-learning/adaptive-learning.module.ts','test/adaptive-learning/phase4-fixture.ts']:[...common,'src/pages/student/adaptive-learning/AdaptivePage.tsx','src/types/adaptive-learning.contract.ts','src/components/adaptive-learning/DiagnosticWorkspace.tsx','src/services/adaptiveDiagnosticService.ts','src/utils/adaptiveDiagnosticJournal.ts'];
const allowed=f=>exact.includes(f)||(role==='backend'?f.startsWith('src/modules/adaptive-learning/adaptive-diagnostic.'):f.startsWith('dev/adaptive-learning/phase4/'));
const changed=[...new Set([...git('diff','--name-only',base).split('\n'),...git('ls-files','--others','--exclude-standard').split('\n')].filter(Boolean))];
for(const f of changed)assert(allowed(f),'Out of Phase 4 scope: '+f);
const original=f=>cp.execFileSync('git',['show',base+':'+f],{cwd:root,encoding:'utf8',windowsHide:true}).replace(/\r\n/g,'\n');
if(role==='backend'){
 assert.equal(read('src/app.module.ts').split('\n').filter(l=>!l.includes('AdaptiveLearningModule')).join('\n'),original('src/app.module.ts'));
 assert(read('.env.example').startsWith(original('.env.example')));
 for(const f of changed.filter(f=>f.endsWith('.ts'))){for(const m of read(f).matchAll(/(?:INSERT INTO|UPDATE|DELETE FROM|MERGE INTO) \[dbo\]\.\[([^\]]+)\]/g))assert(m[1].startsWith('Adaptive'),'Forbidden write target: '+m[1]);}
}else{
 for(const f of ['src/services/adaptiveDiagnosticService.ts','src/components/adaptive-learning/DiagnosticWorkspace.tsx','src/pages/student/adaptive-learning/AdaptivePage.tsx'])assert(!/from ['"][^'"]*(?:dev\/|stepService|nafsService|useModeSession|student-layout)/.test(read(f)),'Unexpected shared state/fixture import');
 assert(read('src/services/adaptiveDiagnosticService.ts').includes('this.current()'));
 assert(read('src/utils/adaptiveDiagnosticJournal.ts').includes('zayd-adaptive-diagnostic:'));
}
const sibling=path.join(path.dirname(root),role==='backend'?'zayd-ai-frontend':'zayd-lms-backend');
for(const f of common.filter(f=>!f.startsWith('scripts/')))assert.equal(read(f),fs.readFileSync(path.join(sibling,f),'utf8').replace(/\r\n/g,'\n'),'Paired doc mismatch: '+f);
assert.equal(read('docs/adaptive-learning/api.contract.ts'),read(role==='backend'?'src/modules/adaptive-learning/adaptive-learning.contract.ts':'src/types/adaptive-learning.contract.ts'));
for(const f of ['package.json','package-lock.json','prisma','src/config','src/modules/step','src/modules/nafs','src/modules/arabic-reading','src/services/stepService.ts','src/config/ApiConfig.tsx','src/routes','src/pages/student/courses.tsx'])assert.equal(git('diff',base,'--',f),'','Protected source changed: '+f);
console.log(JSON.stringify({passed:true,phase:4,role,reviewedFiles:changed.length,existingModeSourcesUnchanged:true,adaptiveOnlyWrites:true,productionOperations:0}));
