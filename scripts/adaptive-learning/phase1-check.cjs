'use strict';
// Phase 1 offline artifacts and source isolation; no application import or network call.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8',windowsHide:true}).trim();
const norm=s=>s.replace(/\r\n/g,'\n');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const json=p=>JSON.parse(read(p));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const baseline=json('docs/adaptive-learning/BASELINE.json'),scope=json('docs/adaptive-learning/PHASE1_SCOPE.json');
const sibling=process.argv[2]||path.join(path.dirname(root),baseline.role==='frontend'?'zayd-lms-backend':'zayd-ai-frontend');
assert.equal(git('branch','--show-current'),'feat/adaptive-learning');
assert.equal(git('merge-base',scope.base,'HEAD'),scope.base);
const changed=[...git('diff','--name-only',scope.base,'--').split('\n'),...git('ls-files','--others','--exclude-standard').split('\n')].filter(Boolean);
for(const file of changed){
 assert(scope.allowedExact.includes(file)||scope.allowedPrefixes.some(p=>file.startsWith(p)),'Outside Phase1 scope: '+file);
 assert(!scope.phase0HistoricalFilesImmutable.includes(file),'Historical evidence modified: '+file);
 assert(!/(__pycache__|\.pyc$|\.env$|node_modules|source\/original)/.test(file),'Generated/private environment artifact: '+file);
}
for(const [file,expected]of Object.entries(baseline.protectedGitObjects)){
 assert.equal(git('rev-parse','HEAD:'+file),expected,'Protected committed path changed: '+file);
 assert.equal(git('diff',baseline.commit,'--',file),'','Protected working path changed: '+file);
}
const shared=['ZAYD Adaptive Exam & Learning Path Engine.md','docs/adaptive-learning/policy-v1.json',
 'docs/adaptive-learning/DECISIONS_V1.md','docs/adaptive-learning/RULEBOOK_V1.md','docs/adaptive-learning/PACKAGE_FORMAT_V1.md',
 'docs/adaptive-learning/CONTENT_GAPS.md','docs/adaptive-learning/PHASE1_STATUS.md','docs/adaptive-learning/PHASE1_VERIFICATION.json',
 'docs/adaptive-learning/STEP_CONTENT_SUMMARY.json','docs/adaptive-learning/STEP_CONTENT_COVERAGE.json',
 'docs/adaptive-learning/PREREQUISITE_PROPOSALS.json','docs/adaptive-learning/ACCEPTANCE_JOURNEYS_V1.json'];
for(const file of shared)assert.equal(norm(read(file)),norm(fs.readFileSync(path.join(sibling,file),'utf8')),'Paired artifact drift: '+file);
const summary=json('docs/adaptive-learning/STEP_CONTENT_SUMMARY.json'),policy=json('docs/adaptive-learning/policy-v1.json');
assert.equal(summary.sourceQuestionCandidates,778);assert.equal(summary.publicationReady,false);
assert.equal(policy.mastery.assessmentQuestions,5);assert.equal(policy.mastery.minimumCorrect,4);
assert.equal(policy.scope.sameExistingProductionDatabase,true);assert.equal(policy.scope.productionEnabled,false);
if(baseline.role==='backend'){
 const original=cp.execFileSync('git',['show',scope.base+':.gitattributes'],{cwd:root,encoding:'utf8',windowsHide:true});
 assert.equal(norm(read('.gitattributes')),norm(original).trimEnd()+'\n\n# Adaptive source inventory seals exact private draft bytes.\ncontent/adaptive-learning/** -text whitespace=cr-at-eol\n','Only the adaptive byte-preservation rule may be added');
 const directory=path.join(root,'content/adaptive-learning/step-draft/v1');
 const checksums=JSON.parse(fs.readFileSync(path.join(directory,'checksums.json'),'utf8'));
 for(const[file,expected]of Object.entries(checksums)){
  const resolved=path.resolve(directory,file);assert(!path.relative(directory,resolved).startsWith('..'),'Unsafe artifact path');
  assert.equal(sha(fs.readFileSync(resolved)),expected,'Draft artifact digest mismatch: '+file);
 }
 const draft=JSON.parse(fs.readFileSync(path.join(directory,'private/package.json'),'utf8'));
 assert.equal(draft.status,'draft');assert.equal(draft.academicApproval,false);
 assert(draft.questions.every(q=>q.poolType===null&&!q.reviewApproved&&!q.keyReviewApproved));
}else{
 const preview=json('dev/adaptive-learning/phase1/learner-preview.json');assert.equal(preview.synthetic,true);
 assert.equal(preview.questions.length,210);
 const forbidden=new Set(['answerKey','sourceMarkedAnswer','sourceMarked','solutionRaw','explanationRaw','rawSource','sourceRef']);
 const walk=value=>{if(!value||typeof value!=='object')return;for(const[key,child]of Object.entries(value)){assert(!forbidden.has(key),'Private field in learner preview: '+key);walk(child);}};
 walk(preview);
 assert(!fs.existsSync(path.join(root,'content/adaptive-learning')),'Real source bank must remain backend-only');
}
const evidence=json('docs/adaptive-learning/PHASE1_VERIFICATION.json');assert.equal(evidence.phase,1);assert.equal(evidence.productionDatabaseConnections,0);
console.log(JSON.stringify({passed:true,phase:1,role:baseline.role,branch:'feat/adaptive-learning',base:scope.base,
 protectedPaths:Object.keys(baseline.protectedGitObjects).length,changedFiles:changed.length,
 sharedArtifacts:shared.length,sourceQuestionCandidates:778,sourceUnpublished:true,runtimeChanges:0,schemaChanges:0,productionDatabaseConnections:0},null,2));
