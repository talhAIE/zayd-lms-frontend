'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),git=(...a)=>cp.execFileSync('git',a,{cwd:root,encoding:'utf8',windowsHide:true}).trim();
const norm=s=>s.replace(/\r\n/g,'\n'),read=p=>norm(fs.readFileSync(path.join(root,p),'utf8'));
const role=JSON.parse(read('docs/adaptive-learning/BASELINE.json')).role;
const base=role==='frontend'?'56676a6c5d2d70d1ef1d27c6bbb9791a903d5545':'d942cd75c2a1a7990904171f13f055bb2e143bb6';
const sibling=path.join(path.dirname(root),role==='frontend'?'zayd-lms-backend':'zayd-ai-frontend');
assert.equal(git('branch','--show-current'),'feat/adaptive-learning');
const exact=['.env.example','ZAYD Adaptive Exam & Learning Path Engine.md','scripts/adaptive-learning/phase2-check.cjs','docs/adaptive-learning/api.contract.ts','docs/adaptive-learning/PHASE2_STATUS.md','docs/adaptive-learning/PHASE2_CONTRACT.md','docs/adaptive-learning/PHASE2_VERIFICATION.json'];
const prefixes=role==='backend'?['src/modules/adaptive-learning/','prisma/adaptive-learning/phase2/']:[];
if(role==='backend')exact.push('.gitattributes','src/config/lms-feature-flags.service.ts','scripts/adaptive-learning/schema-preview.cjs','test/adaptive-learning/phase2-sqlserver.cjs');
else exact.push('src/types/adaptive-learning.contract.ts','src/services/adaptiveLearningGate.ts');
const changed=[...git('diff','--name-only',base).split('\n'),...git('ls-files','--others','--exclude-standard').split('\n')].filter(Boolean);
for(const f of changed)assert(exact.includes(f)||prefixes.some(p=>f.startsWith(p)),'Unexpected Phase2 file: '+f);
const original=f=>norm(cp.execFileSync('git',['show',base+':'+f],{cwd:root,encoding:'utf8',windowsHide:true}));
assert(read('.env.example').startsWith(original('.env.example').trimEnd()+'\n\n# Separate adaptive mode;'),'Existing example config changed');
if(role==='backend'){
 const flag='src/config/lms-feature-flags.service.ts';assert.equal(read(flag).replace("  ADAPTIVE_LEARNING: 'ADAPTIVE_LEARNING',\n",'').replace("  [LMS_FEATURE_FLAGS.ADAPTIVE_LEARNING]: 'LMS_ENABLE_ADAPTIVE_LEARNING',\n",''),original(flag));
 assert.equal(read('.gitattributes'),original('.gitattributes').trimEnd()+'\n\n# Adaptive migration hashes pin exact reviewed bytes.\nprisma/adaptive-learning/phase2/** -text\n');
 cp.execFileSync(process.execPath,['scripts/adaptive-learning/schema-preview.cjs'],{cwd:root,stdio:'pipe'});
 const sql=read('prisma/adaptive-learning/phase2/001_sqlserver.sql');assert.equal([...sql.matchAll(/CREATE TABLE \[dbo\]\.\[(\w+)\]/g)].length,29);assert(!/CREATE DATABASE|DROP TABLE|TRUNCATE/i.test(sql));
}
for(const file of ['docs/adaptive-learning/api.contract.ts','docs/adaptive-learning/PHASE2_STATUS.md','docs/adaptive-learning/PHASE2_CONTRACT.md','docs/adaptive-learning/PHASE2_VERIFICATION.json','ZAYD Adaptive Exam & Learning Path Engine.md'])assert.equal(read(file),norm(fs.readFileSync(path.join(sibling,file),'utf8')),'Paired drift: '+file);
const contract=read(role==='frontend'?'src/types/adaptive-learning.contract.ts':'src/modules/adaptive-learning/adaptive-learning.contract.ts');assert.equal(contract,read('docs/adaptive-learning/api.contract.ts'));
assert(!/answerKey|privateSnapshot|correctOption|storageKey/.test(contract),'Private field in learner contract');
const e=JSON.parse(read('docs/adaptive-learning/PHASE2_VERIFICATION.json'));assert.equal(e.disposableSqlServer,'blocked-not-executed');
console.log(JSON.stringify({passed:true,phase:2,role,changedFiles:changed.length,existingModeLogicUnchanged:true,pairedContracts:true,productionOperations:0,disposableSqlServer:'blocked-not-executed'}));
