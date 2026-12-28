const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript');
const records=new Map(),values=new Map();
let afterRead=null;
const indexedDB={open(){const req={};setImmediate(()=>{req.result={close(){},transaction(){
 const tx={};const request=(fn)=>{const r={};setImmediate(()=>{r.result=fn();r.onsuccess?.();if(afterRead){const fn=afterRead;afterRead=null;fn();}setImmediate(()=>tx.oncomplete?.());});return r;};
 tx.objectStore=()=>({put:v=>request(()=>records.set(v.lessonModeId,v)),get:k=>request(()=>records.get(k)),delete:k=>request(()=>records.delete(k))});return tx;}};req.onsuccess();});return req;}};
const moduleValue={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/pendingReadingAudio.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module:moduleValue,exports:moduleValue.exports,localStorage:{getItem:k=>values.get(k)||null},indexedDB,Date,Uint8Array,atob,Blob,URL,JSON,Promise,Error});
const api=moduleValue.exports;
const login=(id,region='ROW')=>{values.set('accessToken','header.'+Buffer.from(JSON.stringify({sub:id,region})).toString('base64url')+'.signature');values.set('AiTutorUser',JSON.stringify({id,region}));};
const draft=(id='attempt')=>({lessonModeId:'lesson',sessionId:'session',id,base64:'YQ==',format:'wav',createdAt:new Date().toISOString()});
(async()=>{
 login('A');await api.savePendingReadingAudio(draft());assert.equal((await api.loadPendingReadingAudio('lesson')).id,'attempt');
 login('B');assert.equal(await api.loadPendingReadingAudio('lesson'),null);await api.savePendingReadingAudio(draft('B-attempt'));
 login('A');await api.removePendingReadingAudio('lesson','B-attempt');assert.equal((await api.loadPendingReadingAudio('lesson')).id,'attempt');
 login('B');assert.equal((await api.loadPendingReadingAudio('lesson')).id,'B-attempt');
 login('A','SAUDI');assert.equal(await api.loadPendingReadingAudio('lesson'),null);
 login('A');afterRead=()=>login('B');assert.equal(await api.loadPendingReadingAudio('lesson'),null,'late read must not cross accounts');
 values.clear();assert.equal(await api.loadPendingReadingAudio('lesson'),null);
 login('A');values.set('AiTutorUser',JSON.stringify({id:'B',region:'ROW'}));assert.equal(await api.loadPendingReadingAudio('lesson'),null,'token/user mismatch must not expose saved recordings');
 records.set('lesson',draft('legacy'));login('C');assert.equal(await api.loadPendingReadingAudio('lesson'),null,'unowned legacy drafts cannot be restored');
 await api.savePendingReadingAudio({...draft(),createdAt:'invalid'});assert.equal(await api.loadPendingReadingAudio('lesson'),null);
 await api.savePendingReadingAudio({...draft(),createdAt:new Date(Date.now()-8*86400000).toISOString()});assert.equal(await api.loadPendingReadingAudio('lesson'),null);
 console.log('PASS: owner/region isolation, current-owner recovery, safe removal, late reads, logout, legacy and expiry checks');
})().catch(e=>{console.error(e);process.exitCode=1;});
