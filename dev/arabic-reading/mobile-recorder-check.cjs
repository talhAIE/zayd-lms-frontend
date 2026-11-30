const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root=path.resolve(__dirname,'../..');
const source=ts.transpileModule(fs.readFileSync(path.join(root,'src/utils/arabicReadingRecorder.ts'),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const limits={maxBytes:8*1024*1024,maxAssessmentSeconds:180};
let checks=0;const check=(value,message)=>{assert(value,message);checks++;};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(options={}) {
  let clock=0,interval,permissionResolve,stopped=0,asked=0,current=true;
  const changes=[],ready=[],errors=[],constructions=[];
  const stream={getTracks:()=>[{stop:()=>stopped++}]};
  const bytes=options.mp4?Uint8Array.from([0,0,0,24,102,116,121,112,105,115,111,109,1,2,3]):Uint8Array.from([0x1a,0x45,0xdf,0xa3,1,2,3]);
  class Recorder {
    static isTypeSupported(type){return options.mp4?type.startsWith('audio/mp4'):type.startsWith('audio/webm');}
    state='inactive';mimeType=options.mp4?'audio/mp4;codecs=mp4a.40.2':'audio/webm;codecs=opus';
    constructor(_stream,config){
      constructions.push(config);
      if(options.defaultsOnly&&config)throw new DOMException('Use native defaults','NotSupportedError');
      if(config?.audioBitsPerSecond)throw new DOMException('Bitrate rejected','NotSupportedError');
    }
    start(){this.state='recording';}
    stop(){this.state='inactive';queueMicrotask(()=>{this.ondataavailable?.({data:new Blob([options.oversize?new Uint8Array(limits.maxBytes+1):bytes],{type:this.mimeType})});this.onstop?.();});}
  }
  if(options.noSupportMethod)Recorder.isTypeSupported=undefined;
  const exports={};
  vm.runInNewContext(source,{exports,require:()=>({ARABIC_RECORDING_LIMITS:limits}),Blob,Uint8Array,performance:{now:()=>clock},
    navigator:{mediaDevices:{getUserMedia:()=>{asked++;if(options.denied)return Promise.reject(new DOMException('Denied','NotAllowedError'));if(options.deferred)return new Promise(resolve=>permissionResolve=resolve);return Promise.resolve(stream);}}},
    MediaRecorder:Recorder,setTimeout,clearTimeout,setInterval:fn=>{interval=fn;return 1;},clearInterval:()=>{interval=undefined;}});
  const recorder=new exports.ArabicBrowserRecorder(()=>current,v=>changes.push(v),(blob,format,seconds)=>ready.push({blob,format,seconds}),code=>errors.push(code));
  return {recorder,changes,ready,errors,constructions,asked:()=>asked,stopped:()=>stopped,
    advance:ms=>{clock=ms;interval?.();},resolve:()=>permissionResolve(stream),invalidate:()=>{current=false;}};
}
(async()=>{
  for(const options of [{},{mp4:true},{mp4:true,defaultsOnly:true},{defaultsOnly:true,noSupportMethod:true}]){
    const f=fixture(options),start=f.recorder.start();check(f.asked()===1,'Microphone requested before any awaited work');await start;
    check(f.changes.at(-1).state==='recording','Starts desktop/mobile/default recorder');f.advance(45000);
    check(f.changes.at(-1).state==='recording','No obsolete 30 second cut-off');f.recorder.stop();await tick();
    check(f.ready.length===1&&f.ready[0].blob.size>0,'Final data captured before ready');
    check(f.ready[0].format===(options.mp4?'mp4':'webm'),'Actual bytes select upload format');
    check(f.ready[0].seconds===45,'Correct elapsed duration');check(f.stopped()===1,'Releases mic after stopping');f.recorder.dispose();
  }
  const capped=fixture();await capped.recorder.start();capped.advance(180000);await tick();
  check(capped.ready.length===1&&capped.ready[0].seconds===180,'Automatically stops at three minutes');
  const late=fixture({deferred:true}),start=late.recorder.start();late.recorder.cancel();late.resolve();await start;
  check(late.stopped()===1&&late.ready.length===0,'Releases late permission after cancellation');
  const denied=fixture({denied:true});await denied.recorder.start();check(denied.changes.at(-1).state==='denied','Permission denial is retryable');
  const oversized=fixture({oversize:true});await oversized.recorder.start();oversized.recorder.stop();await tick();
  check(oversized.errors.includes('AR_RECORDING_TOO_LARGE')&&oversized.ready.length===0,'Oversize capture cannot be sent');
  const canceled=fixture();await canceled.recorder.start();canceled.recorder.stop();canceled.recorder.cancel();await tick();
  check(canceled.ready.length===0,'Canceled stop cannot deliver a late recording');
  console.log(JSON.stringify({passed:true,checks,scope:'Arabic device adapter; synthetic desktop, iOS MP4 and native defaults; no network'}));
})().catch(error=>{console.error(error);process.exitCode=1;});
