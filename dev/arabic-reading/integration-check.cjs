// Real frontend + real Arabic/JWT HTTP routes, synthetic SQL/speech/device only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const base=process.env.ARABIC_INTEGRATION_QA_URL||'http://127.0.0.1:5196';assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const report={checks:0,scenarios:[],errors:[],forbidden:[]},check=(v,m)=>{assert(v,m);report.checks++;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const scenarioFilter=process.argv.find(arg=>arg.startsWith('--scenario='))?.slice('--scenario='.length);
const phase=process.argv.includes('--pilot')?9:process.argv.includes('--phase8')?8:process.argv.includes('--phase7')?7:6;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  async function scenario(name,work,pilot=false){
    if(scenarioFilter&&!name.includes(scenarioFilter))return;
    const viewport=phase>=8&&report.scenarios.length%2?{width:1280,height:800}:{width:390,height:844};
    const context=await browser.newContext({locale:'ar-SA',viewport});
    if(phase>=8)(report.viewportRuns??=[]).push({name,...viewport});
    await context.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
    await context.request.post(base+'/__arabic-test/reset',{data:{pilot}});const bootstrap=await(await context.request.get(base+'/__arabic-test/bootstrap')).json();
    await context.addInitScript(data=>{
      if(!localStorage.getItem('accessToken')){localStorage.setItem('AiTutorUser',JSON.stringify(data.user));localStorage.setItem('accessToken',data.accessToken);localStorage.setItem('refreshToken',data.refreshToken);}
      window.__micMode='ok';window.__tracksStopped=0;window.__micCalls=0;
      window.__urls=new Set();const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
      URL.createObjectURL=blob=>{const url=create(blob);window.__urls.add(url);return url;};URL.revokeObjectURL=url=>{window.__urls.delete(url);revoke(url);};
      const stream=()=>({getTracks:()=>[{stop:()=>{window.__tracksStopped++;}}]});
      Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{window.__micCalls++;if(window.__micMode==='denied')throw new DOMException('synthetic','NotAllowedError');if(window.__micMode==='deferred')return new Promise(resolve=>{window.__releaseMic=()=>resolve(stream());});return stream();}}});
      window.MediaRecorder=class{
        static isTypeSupported(type){return type.startsWith('audio/webm');}state='inactive';mimeType='audio/webm;codecs=opus';
        constructor(_stream,options){window.__recorderOptions=options;}
        start(){this.state='recording';}
        stop(){if(this.state==='inactive')return;this.state='inactive';queueMicrotask(()=>{const bytes=new Uint8Array(512);bytes.set([0x1a,0x45,0xdf,0xa3]);this.ondataavailable?.({data:new Blob([bytes],{type:this.mimeType})});this.onstop?.();});}
      };
    },bootstrap);
    const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));page.on('request',r=>{const p=new URL(r.url()).pathname;
      if((p.startsWith('/api/v1/')&&!p.startsWith('/api/v1/arabic-reading/')&&p!=='/api/v1/auth/refresh')||p.startsWith('/socket.io/'))report.forbidden.push(r.url());});
    const control=async data=>context.request.post(base+'/__arabic-test/configure',{data});
    const state=async()=> (await context.request.get(base+'/__arabic-test/state')).json();
    const pending=()=>page.evaluate(()=>new Promise((resolve,reject)=>{const r=indexedDB.open('zayd-arabic-reading-recordings',1);r.onsuccess=()=>{const db=r.result;if(!db.objectStoreNames.contains('pending')){db.close();resolve([]);return;}const tx=db.transaction('pending'),get=tx.objectStore('pending').getAll();get.onsuccess=()=>{const values=get.result.map(p=>({ownerKey:p.ownerKey,requestId:p.requestId,sessionId:p.sessionId,versionId:p.versionId,chunkId:p.chunkId,digest:p.audioSha256,size:p.blob.size}));tx.oncomplete=()=>{db.close();resolve(values);};};r.onerror=reject;};}));
    const open=async(activity=0)=>{await page.goto(base+'/student/arabic-reading');await page.locator('.ar-topic').nth(activity).getByRole('button',{name:'ابدأ القراءة'}).click();await page.getByRole('button',{name:'الاستماع إلى النص',exact:true}).click();};
    const listen=async()=>{await page.getByRole('button',{name:'تشغيل الاستماع إلى النص',exact:true}).click();await page.getByRole('button',{name:'التالي: القراءة بصوت عالٍ'}).click();await page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true}).waitFor();};
    const capture=async()=>{await page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true}).click();await page.getByRole('button',{name:'إيقاف التسجيل',exact:true}).click();await page.getByRole('button',{name:'إرسال التسجيل',exact:true}).waitFor();};
    const send=async()=>{await page.getByRole('button',{name:'إرسال التسجيل',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.ar-view')?.getAttribute('aria-busy')?.includes('true'));};
    const quiz=async(activity=0)=>{await open(activity);await listen();for(let i=0;i<3;i++){await capture();await send();if(i===0)await page.getByText('بلغت النسبة ١٢٪.',{exact:true}).waitFor();if(i===1)await page.getByText('قرأ الطفل النص بوضوح.',{exact:true}).waitFor();}await page.locator('.ar-quiz').waitFor();};
    const correctAll=async(total)=>{for(let i=0;i<total;i++){await page.getByRole('radio').first().check();await page.getByRole('button',{name:'تحقّق من الإجابة',exact:true}).click();await page.getByText('إجابة صحيحة. يمكنك المتابعة.',{exact:true}).waitFor();if(i<total-1)await page.getByRole('button',{name:'السؤال التالي',exact:true}).click();}};
    const journal=()=>page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('zayd-arabic-reading-mutations',1);r.onsuccess=()=>{const db=r.result;if(!db.objectStoreNames.contains('pending')){db.close();resolve([]);return;}const tx=db.transaction('pending'),get=tx.objectStore('pending').getAll();get.onsuccess=()=>{const result=get.result;tx.oncomplete=()=>{db.close();resolve(result);};};};}));
    try{await work({page,context,control,state,pending,open,listen,capture,send,bootstrap,quiz,correctAll,journal});report.scenarios.push(name);console.log('PASS '+name);}finally{await context.close();}
  }
  try{
    await scenario('owned chooser/listen/recording and server sentence/feedback resume',async t=>{
      await t.open();check(await t.page.getByRole('button',{name:'استمع إلى النص للمتابعة'}).isDisabled(),'Listen initially gated');await t.listen();
      check((await t.state()).sessions[0].phase==='reading','Listen acknowledgement persisted');await t.capture();check((await t.pending()).length===1,'Persisted before dispatch');
      await t.send();await t.page.getByText('بلغت النسبة ١٢٪.',{exact:true}).waitFor();check((await t.pending()).length===0,'Receipt-confirmed upload removes pending');
      check((await t.state()).evaluations===1,'One validated upload');await t.page.reload();await t.page.getByText('بلغت النسبة ١٢٪.',{exact:true}).waitFor();
      check(await t.page.getByRole('button',{name:'عرض الملاحظات'}).count()===1,'Feedback restored');
      await t.capture();await t.send();await t.page.getByText('قرأ الطفل النص بوضوح.',{exact:true}).waitFor();await t.capture();await t.send();await t.page.locator('.ar-quiz').waitFor();
      check((await t.state()).evaluations===3,'Three chunks graded exactly once');check(await t.page.getByRole('button',{name:'تحقّق من الإجابة'}).isDisabled(),'Unchecked quiz selection cannot submit');
      check(JSON.stringify((await t.state()).legacy)===JSON.stringify({progress:117,usage:31,nafs:53,step:29}),'No LMS effects');
    });
    await scenario('refresh recovers exact pending bytes and deliberate resend',async t=>{
      await t.open();await t.listen();await t.capture();const before=(await t.pending())[0];await t.page.reload();
      await t.page.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).waitFor();const after=(await t.pending())[0];check(JSON.stringify(before)===JSON.stringify(after),'Stable bound pending ID/digest/bytes');
      check((await t.state()).evaluations===0,'Refresh does not auto-grade');await t.page.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).click();await t.page.getByText('بلغت النسبة ١٢٪.',{exact:true}).waitFor();
      check((await t.state()).evaluations===1,'Recovered attempt graded once');
    });
    await scenario('lost upload response reconciles receipt without a second grade',async t=>{
      await t.open();await t.listen();await t.capture();await t.control({drop:1});await t.send();await t.page.getByText('بلغت النسبة ١٢٪.',{exact:true}).waitFor();
      check((await t.state()).evaluations===1,'Lost response did not regrade');check((await t.pending()).length===0,'Unknown outcome cleared only after receipt');
    });
    await scenario('discard after reload cancels an upload still in flight',async t=>{
      await t.open();await t.listen();await t.capture();await t.control({hold:true});await t.page.getByRole('button',{name:'إرسال التسجيل',exact:true}).click();
      for(let i=0;i<100&&(await t.state()).waiting===0;i++)await sleep(25);check((await t.state()).waiting===1,'External work in flight');
      await t.page.reload();await t.page.getByRole('button',{name:'حذف التسجيل والمحاولة مجدداً',exact:true}).click();
      await t.page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true}).waitFor();check((await t.pending()).length===0,'Discard receipt confirmed before local deletion');
      await t.control({release:true});await sleep(100);const s=await t.state();check(s.sessions[0].revision===1,'Late cloud completion cannot grade discarded attempt');check(s.receipts.some(r=>r.discarded),'Sealed discard receipt');
    });
    for(const mode of ['silence','unclear'])await scenario(mode+' permits a fresh recording without a validated attempt',async t=>{
      await t.open();await t.listen();await t.capture();await t.control({mode});await t.send();await t.page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true}).waitFor();
      check((await t.state()).sessions[0].revision===1,'No validated attempt consumed');check((await t.pending()).length===0,'Rejected attempt safely closed');
      check(await t.page.getByRole('alert').innerText().then(text=>!/[A-Za-z]/.test(text)),'Arabic rejection');
    });
    await scenario('speech unavailable retains pending; reconnect never auto-resends',async t=>{
      await t.open();await t.listen();await t.capture();await t.control({mode:'unavailable'});await t.send();await t.page.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).waitFor();
      check((await t.pending()).length===1,'Provider failure retains recording');await t.control({mode:'correct'});await t.page.evaluate(()=>window.dispatchEvent(new Event('online')));await sleep(150);
      check((await t.state()).evaluations===1,'Reconnect reconciles without auto-grading');await t.page.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).click();await t.page.getByText('بلغت النسبة ١٢٪.',{exact:true}).waitFor();
    });
    await scenario('accelerated upload timeout retains the exact attempt until atomic discard',async t=>{
      await t.open();await t.listen();await t.capture();const before=(await t.pending())[0];await t.control({hold:true});
      await t.page.evaluate(()=>{
        window.__timeouts=[];const proto=XMLHttpRequest.prototype,open=proto.open,timeout=Object.getOwnPropertyDescriptor(proto,'timeout');
        proto.open=function(method,url,...args){this.__arabicUrl=String(url);return open.call(this,method,url,...args);};
        Object.defineProperty(proto,'timeout',{get:timeout.get,set(value){if(this.__arabicUrl?.endsWith('/audio')){window.__timeouts.push(value);timeout.set.call(this,350);}else timeout.set.call(this,value);}});
      });
      await t.page.getByRole('button',{name:'إرسال التسجيل',exact:true}).click();await t.page.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).waitFor();
      check(await t.page.evaluate(()=>window.__timeouts.includes(420000)),'Upload timeout accommodates two full-length speech passes');
      check(JSON.stringify((await t.pending())[0])===JSON.stringify(before),'Timeout never creates a fresh attempt ID or bytes');
      await t.page.getByRole('button',{name:'حذف التسجيل والمحاولة مجدداً',exact:true}).click();await t.page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true}).waitFor();
      await t.control({release:true});await sleep(100);check((await t.state()).sessions[0].revision===1,'Timed-out work cannot grade after discard');
    });
    await scenario('storage failure prevents upload and reports Arabic fallback',async t=>{
      await t.open();await t.listen();await t.page.evaluate(()=>{IDBObjectStore.prototype.add=function(){throw new DOMException('synthetic quota','QuotaExceededError');};});
      await t.page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true}).click();await t.page.getByRole('button',{name:'إيقاف التسجيل',exact:true}).click();
      await t.page.getByText(/تعذر حفظ التسجيل على هذا الجهاز/).waitFor();check((await t.state()).evaluations===0,'No dispatch before successful IndexedDB commit');
      check((await t.pending()).length===0,'Failed save leaves no fabricated pending state');
    });
    await scenario('offline pending recording survives reconnect without auto-upload',async t=>{
      await t.open();await t.listen();await t.capture();const before=(await t.pending())[0];await t.context.setOffline(true);await t.page.getByRole('button',{name:'إرسال التسجيل',exact:true}).click();
      await t.page.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).waitFor();check(JSON.stringify((await t.pending())[0])===JSON.stringify(before),'Offline exact-byte retention');
      await t.context.setOffline(false);await sleep(150);check((await t.state()).evaluations===0,'Online event reconciles only');
      await t.page.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).click();await t.page.getByText('بلغت النسبة ١٢٪.',{exact:true}).waitFor();
    });
    await scenario('narration errors remain Arabic and retry uses authenticated binary media',async t=>{
      await t.open();await t.page.route('**/api/v1/arabic-reading/sessions/*/media',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({status:false,error:{code:'AR_MEDIA_UNAVAILABLE',message:'provider detail must not surface'}})}));
      await t.page.getByRole('button',{name:'تشغيل الاستماع إلى النص',exact:true}).click();await t.page.getByText('تعذر تشغيل الصوت. حاول مجدداً.',{exact:true}).waitFor();
      check(await t.page.getByRole('button',{name:'استمع إلى النص للمتابعة'}).isDisabled(),'Failed media cannot unlock listen');
      check(!/provider detail/.test(await t.page.locator('.arabic-reading').innerText()),'Raw provider messages never displayed');
      await t.page.unroute('**/api/v1/arabic-reading/sessions/*/media');await t.page.getByRole('button',{name:'إعادة تحميل الاستماع إلى النص',exact:true}).click();
      await t.page.getByRole('button',{name:'التالي: القراءة بصوت عالٍ'}).waitFor();
      check(await t.page.locator('audio[src*="token"],audio[src^="http"]').count()===0,'Narration never exposes bearer or public media URL');
    });
    await scenario('browser playback rejection can retry without losing the owned session',async t=>{
      await t.open();await t.page.evaluate(()=>{window.__originalPlay=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=()=>Promise.reject(new DOMException('synthetic autoplay','NotAllowedError'));});
      await t.page.getByRole('button',{name:'تشغيل الاستماع إلى النص',exact:true}).click();await t.page.getByText('تعذر تشغيل الصوت. يرجى المحاولة مجدداً.',{exact:true}).waitFor();
      check(await t.page.locator('.ar-passage').isVisible(),'Native play failure does not become an authorization failure');
      check(await t.page.evaluate(()=>window.__urls.size)===1,'Blocked autoplay retains one owned blob for a direct tap');const mediaBefore=(await t.state()).mediaCalls;await t.page.evaluate(()=>{HTMLMediaElement.prototype.play=window.__originalPlay;});
      await t.page.getByRole('button',{name:'تشغيل الاستماع إلى النص',exact:true}).click();check((await t.state()).mediaCalls===mediaBefore,'Direct playback retry does not refetch and lose user activation');await t.page.getByRole('button',{name:'التالي: القراءة بصوت عالٍ'}).click();await t.page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true}).waitFor();
      check(await t.page.evaluate(()=>window.__urls.size)===0,'Phase transition revokes narration URL');
    });
    await scenario('two tabs share one exact pending attempt without duplicate grading',async t=>{
      await t.open();await t.listen();await t.capture();const second=await t.context.newPage();second.on('pageerror',e=>report.errors.push(e.message));
      await second.goto(base+'/student/arabic-reading/ar-reading-01');await second.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).waitFor();
      await Promise.all([t.page.getByRole('button',{name:'إرسال التسجيل',exact:true}).click(),second.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).click()]);
      for(let i=0;i<100&&(await t.state()).sessions[0].revision<2;i++)await sleep(25);
      check((await t.state()).evaluations===1,'Cross-tab lock/idempotency prevent a duplicate assessment');check((await t.state()).sessions[0].revision===2,'Single state transition across tabs');
    });
    await scenario('a different server revision never receives an old pending recording',async t=>{
      await t.open();await t.listen();await t.capture();const p=(await t.pending())[0],bytes=Buffer.alloc(512);bytes.set([0x1a,0x45,0xdf,0xa3]);
      const result=await t.context.request.post(base+`/api/v1/arabic-reading/sessions/${p.sessionId}/audio`,{headers:{Authorization:'Bearer '+t.bootstrap.accessToken},multipart:{
        audio:{name:'synthetic.webm',mimeType:'audio/webm',buffer:bytes},requestId:crypto.randomUUID(),expectedRevision:'1',chunkId:'chunk0',format:'webm'}});
      check(result.ok(),'Other tab synthetic grade accepted');await t.page.getByRole('button',{name:'إرسال التسجيل',exact:true}).click();await t.page.getByText(/لا يمكن إرسال التسجيل إلى جملة/).waitFor();
      check((await t.state()).evaluations===1,'Old revision cannot create another grade');check((await t.pending()).length===1,'Mismatched recording retained for explicit discard');
      await t.page.getByRole('button',{name:'حذف التسجيل والمحاولة مجدداً',exact:true}).click();await t.page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true}).waitFor();
      check((await t.state()).sessions[0].revision===2,'Discard cannot roll back newer state');
    });
    await scenario('pending cleanup remains available after another client reaches quiz',async t=>{
      await t.open();await t.listen();await t.capture();const p=(await t.pending())[0],bytes=Buffer.alloc(512);bytes.set([0x1a,0x45,0xdf,0xa3]);
      for(let i=0;i<3;i++){const r=await t.context.request.post(base+`/api/v1/arabic-reading/sessions/${p.sessionId}/audio`,{headers:{Authorization:'Bearer '+t.bootstrap.accessToken},multipart:{
        audio:{name:'synthetic.webm',mimeType:'audio/webm',buffer:bytes},requestId:crypto.randomUUID(),expectedRevision:String(i+1),chunkId:'chunk'+i,format:'webm'}});check(r.ok(),'Synthetic competing chunk grade');}
      await t.page.reload();await t.page.locator('.ar-quiz').waitFor();await t.page.getByRole('button',{name:'حذف التسجيل والمحاولة مجدداً',exact:true}).click();
      await t.page.waitForFunction(()=>!document.querySelector('.ar-recorder'));check((await t.pending()).length===0,'Outdated pending can be discarded from quiz');
      check((await t.state()).sessions[0].phase==='quiz','Cleanup does not regress the authoritative phase');
    });
    await scenario('permission denial and cancelled late stream are localized and released',async t=>{
      await t.open();await t.listen();await t.page.evaluate(()=>{window.__micMode='denied';});await t.page.getByRole('button',{name:'تسجيل قراءة الجملة'}).click();
      await t.page.getByText(/لم يُسمح باستخدام الميكروفون/).waitFor();check((await t.pending()).length===0,'Denied microphone never persisted or sent');
      await t.page.evaluate(()=>{window.__micMode='deferred';});await t.page.getByRole('button',{name:'تسجيل قراءة الجملة'}).click();await t.page.getByRole('button',{name:'إلغاء طلب الميكروفون'}).click();
      await t.page.evaluate(()=>window.__releaseMic());await sleep(50);check(await t.page.evaluate(()=>window.__tracksStopped)===1,'Late permission stream stopped');check((await t.state()).evaluations===0,'No mic failure upload');
    });
    await scenario('three-minute client limit auto-stops and releases the synthetic microphone',async t=>{
      await t.open();await t.listen();await t.page.evaluate(()=>{window.__clock=0;performance.now=()=>window.__clock;});await t.page.getByRole('button',{name:'تسجيل قراءة الجملة'}).click();await t.page.getByRole('button',{name:'إيقاف التسجيل',exact:true}).waitFor();
      await t.page.evaluate(()=>{window.__clock=30010;});await sleep(150);check(await t.page.getByRole('button',{name:'إيقاف التسجيل',exact:true}).isVisible(),'Recording continues after thirty seconds');
      await t.page.evaluate(()=>{window.__clock=180010;});await t.page.getByRole('button',{name:'إرسال التسجيل',exact:true}).waitFor();
      check(await t.page.evaluate(()=>window.__tracksStopped)===1,'Client timer released microphone tracks');check((await t.state()).evaluations===0,'Auto-stop persists only, no automatic grade');
    });
    await scenario('corrupted local bytes are never uploaded and can be safely discarded',async t=>{
      await t.open();await t.listen();await t.capture();await t.page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('zayd-arabic-reading-recordings',1);r.onsuccess=()=>{
        const db=r.result,tx=db.transaction('pending','readwrite'),s=tx.objectStore('pending'),get=s.getAll();get.onsuccess=()=>{const p=get.result[0];p.blob=new Blob([new Uint8Array([1,2,3,4])]);s.put(p);};tx.oncomplete=()=>{db.close();resolve();};};}));
      await t.page.reload();await t.page.getByText(/تعذر حفظ التسجيل على هذا الجهاز/).waitFor();check((await t.state()).evaluations===0,'Digest mismatch blocked upload');
      await t.page.getByRole('button',{name:'حذف التسجيل والمحاولة مجدداً',exact:true}).click();await t.page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true}).waitFor();
      check((await t.pending()).length===0,'Stored original digest cancels corrupt pending safely');
    });
    await scenario('account replacement cannot recover or send the previous account recording',async t=>{
      await t.open();await t.listen();await t.capture();const old=(await t.pending())[0];const second=await(await t.context.request.get(base+'/__arabic-test/bootstrap?user=2')).json();
      await t.page.evaluate(data=>{localStorage.setItem('AiTutorUser',JSON.stringify(data.user));localStorage.setItem('accessToken',data.accessToken);window.dispatchEvent(new StorageEvent('storage',{key:'accessToken',newValue:data.accessToken}));},second);
      await t.page.getByRole('button',{name:'الاستماع إلى النص',exact:true}).waitFor();check(await t.page.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).count()===0,'Other owner cannot see resend');
      check((await t.state()).evaluations===0,'Other owner cannot replay upload');check((await t.pending())[0].requestId===old.requestId,'Original recording remains scoped privately');
    });
    await scenario('late old-account response cannot update or replay as the replacement account',async t=>{
      await t.open();await t.listen();await t.capture();await t.control({hold:true});await t.page.getByRole('button',{name:'إرسال التسجيل',exact:true}).click();
      for(let i=0;i<100&&(await t.state()).waiting===0;i++)await sleep(25);const second=await(await t.context.request.get(base+'/__arabic-test/bootstrap?user=2')).json();
      await t.page.evaluate(data=>{localStorage.setItem('AiTutorUser',JSON.stringify(data.user));localStorage.setItem('accessToken',data.accessToken);window.dispatchEvent(new StorageEvent('storage',{key:'accessToken',newValue:data.accessToken}));},second);
      await t.page.getByRole('button',{name:'الاستماع إلى النص',exact:true}).waitFor();await t.control({release:true});await sleep(100);
      check(await t.page.locator('.ar-current-sentence').count()===0,'Old response cannot display old content as replacement user');
      check((await t.state()).sessions.every(s=>s.userId===t.bootstrap.user.id),'No old upload created a replacement-account session');
      check((await t.pending()).length===1,'Old owner recording remains bound for later reconciliation');
    });
    await scenario('revoked access hides session and keeps private pending unsent',async t=>{
      await t.open();await t.listen();await t.capture();await t.control({revoked:true});await t.send();await t.page.getByText('هذا النشاط غير متاح لهذا الحساب.',{exact:true}).waitFor();
      check((await t.state()).evaluations===0,'Revoked grant rejected before cloud');check((await t.pending()).length===1,'Revoked pending not erased/rebound');check(await t.page.locator('.ar-current-sentence').count()===0,'Revoked content hidden');
    });
    if(phase>=7){
      for(const [activity,total]of [[0,10],[1,6],[2,9]])await scenario(`full ${total}-question server quiz, completion and immutable retake`,async t=>{
        await t.quiz(activity);await t.page.getByRole('radio').nth(1).check();await t.page.getByRole('button',{name:'تحقّق من الإجابة',exact:true}).click();await t.page.getByText(/الإجابة غير صحيحة/).waitFor();
        check(await t.page.getByRole('button',{name:'السؤال التالي',exact:true}).count()===0,'Wrong answer cannot advance');await t.correctAll(total);
        await t.page.getByRole('button',{name:'إنهاء النشاط',exact:true}).click();await t.page.getByText('أحسنت! أكملت نشاط القراءة.',{exact:true}).waitFor();
        const completed=(await t.state()).sessions[0];check(completed.state.result.correctCount===total,'Server all-correct completion count');
        check((await t.journal()).length===0,'Completed request journal reconciled');await t.page.reload();await t.page.getByText('أحسنت! أكملت نشاط القراءة.',{exact:true}).waitFor();
        await t.page.getByRole('button',{name:'إعادة النشاط',exact:true}).click();await t.page.getByRole('button',{name:'إلغاء',exact:true}).click();check((await t.state()).sessions.length===1,'Retake cancellation has no mutation');
        await t.page.getByRole('button',{name:'إعادة النشاط',exact:true}).click();await t.page.getByRole('button',{name:'بدء محاولة جديدة',exact:true}).click();await t.page.getByRole('button',{name:'استمع إلى النص للمتابعة'}).waitFor();
        const after=await t.state();check(after.sessions.length===2&&after.sessions[1].revision===0,'Fresh isolated run');check(JSON.stringify(after.sessions[0])===JSON.stringify(completed),'Previous run retained unchanged');
        check(JSON.stringify(after.legacy)===JSON.stringify({progress:117,usage:31,nafs:53,step:29}),'Completion has no LMS progress/usage effects');
      });
      await scenario('checked quiz state resumes on the next unchecked question',async t=>{
        await t.quiz(1);await t.page.getByRole('radio').first().check();await t.page.getByRole('button',{name:'تحقّق من الإجابة'}).click();await t.page.getByText('إجابة صحيحة. يمكنك المتابعة.',{exact:true}).waitFor();await t.page.reload();
        await t.page.getByRole('heading',{name:/السؤال ١٢:/}).waitFor();check((await t.state()).sessions[0].state.checkedAnswers.length===1,'Checked state restored from server');
        await t.page.getByRole('button',{name:'السابق',exact:true}).click();check(await t.page.getByRole('radio').first().isChecked(),'Accepted choice preserved');check(await t.page.getByRole('radio').first().isDisabled(),'Accepted choice locked');
      });
      for(const operation of ['check','finish','retake']){
        await scenario(`lost ${operation} response reconciles without duplicate mutation`,async t=>{
          await t.quiz(1);if(operation!=='check'){await t.correctAll(6);if(operation==='retake'){await t.page.getByRole('button',{name:'إنهاء النشاط'}).click();await t.page.getByText('أحسنت! أكملت نشاط القراءة.',{exact:true}).waitFor();}}
          await t.control({dropMutation:operation});
          if(operation==='check'){await t.page.getByRole('radio').first().check();await t.page.getByRole('button',{name:'تحقّق من الإجابة'}).click();await t.page.getByText('إجابة صحيحة. يمكنك المتابعة.',{exact:true}).waitFor();}
          else if(operation==='finish'){await t.page.getByRole('button',{name:'إنهاء النشاط'}).click();await t.page.getByText('أحسنت! أكملت نشاط القراءة.',{exact:true}).waitFor();}
          else{await t.page.getByRole('button',{name:'إعادة النشاط',exact:true}).click();await t.page.getByRole('button',{name:'بدء محاولة جديدة'}).click();await t.page.getByRole('button',{name:'استمع إلى النص للمتابعة'}).waitFor();}
          const op=operation==='check'?'quiz-check':operation;check((await t.state()).receipts.filter(r=>r.operation===op).length===(operation==='check'?1:1),'Single durable mutation receipt');check((await t.journal()).length===0,'Unknown outcome cleared after authoritative read');
        });
        await scenario(`unconfirmed ${operation} survives refresh and uses its original request on deliberate retry`,async t=>{
          await t.quiz(1);if(operation!=='check'){await t.correctAll(6);if(operation==='retake'){await t.page.getByRole('button',{name:'إنهاء النشاط'}).click();await t.page.getByText('أحسنت! أكملت نشاط القراءة.',{exact:true}).waitFor();}}
          const pattern=operation==='check'?'**/sessions/*/quiz/check':`**/sessions/*/${operation}`;await t.page.route(pattern,route=>route.abort('failed'));
          if(operation==='check'){await t.page.getByRole('radio').first().check();await t.page.getByRole('button',{name:'تحقّق من الإجابة'}).click();}
          else if(operation==='finish')await t.page.getByRole('button',{name:'إنهاء النشاط'}).click();else{await t.page.getByRole('button',{name:'إعادة النشاط',exact:true}).click();await t.page.getByRole('button',{name:'بدء محاولة جديدة'}).click();}
          const retry=t.page.getByRole('button',{name:'إعادة إرسال الطلب السابق',exact:true});await retry.waitFor();await t.page.waitForFunction(()=>Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='إعادة إرسال الطلب السابق'&&!b.disabled));
          const original=(await t.journal())[0];await t.page.unroute(pattern);await t.page.reload();await retry.waitFor();check((await t.journal())[0].request.requestId===original.request.requestId,'Stable mutation UUID after refresh');
          const before=(await t.state()).receipts.length;await retry.click();await t.page.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='إعادة إرسال الطلب السابق'));
          check((await t.state()).receipts.length===before+1,'No automatic mutation on refresh; one explicit replay');check((await t.journal()).length===0,'Journal cleared after confirmed outcome');
        });
      }
      await scenario('mutation storage failure cannot send a check',async t=>{
        await t.quiz();await t.page.evaluate(()=>{const add=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(value){if(this.transaction.db.name==='zayd-arabic-reading-mutations')throw new DOMException('synthetic','QuotaExceededError');return add.call(this,value);};});
        await t.page.getByRole('radio').first().check();await t.page.getByRole('button',{name:'تحقّق من الإجابة'}).click();await t.page.getByText(/تعذر حفظ الطلب على هذا الجهاز/).waitFor();check((await t.state()).receipts.filter(r=>r.operation==='quiz-check').length===0,'No dispatch before durable metadata save');
      });
      await scenario('replacement identity cannot resume another owner finish intent',async t=>{
        await t.quiz(1);await t.correctAll(6);await t.page.route('**/sessions/*/finish',route=>route.abort('failed'));await t.page.getByRole('button',{name:'إنهاء النشاط'}).click();await t.page.getByRole('button',{name:'إعادة إرسال الطلب السابق'}).waitFor();
        const second=await(await t.context.request.get(base+'/__arabic-test/bootstrap?user=2')).json();await t.page.evaluate(data=>{localStorage.setItem('AiTutorUser',JSON.stringify(data.user));localStorage.setItem('accessToken',data.accessToken);window.dispatchEvent(new StorageEvent('storage',{key:'accessToken',newValue:data.accessToken}));},second);
        await t.page.getByRole('button',{name:'الاستماع إلى النص',exact:true}).waitFor();check(await t.page.getByRole('button',{name:'إعادة إرسال الطلب السابق'}).count()===0,'Other owner cannot access pending finish');check((await t.state()).sessions[0].phase==='quiz','Old finish was not replayed by replacement owner');
      });
    }
    if(phase===9)for(const [activity,total]of [[0,10],[1,6],[2,9]])await scenario('tester pilot passage '+(activity+1)+' reading, quiz, completion and retake',async t=>{
      await t.quiz(activity);
      for(let i=0;i<total;i++){
        const numeral=String(i+1).replace(/[0-9]/g,n=>'٠١٢٣٤٥٦٧٨٩'[Number(n)]);
        await t.page.locator('.ar-quiz .ar-badge').filter({hasText:new RegExp('^السؤال '+numeral+' من ')}).waitFor();
        await t.page.getByRole('radio').first().check();await t.page.getByRole('button',{name:'تحقّق من الإجابة'}).click();
        await t.page.waitForFunction(()=>document.querySelector('.ar-view')?.getAttribute('aria-busy')==='false');
        if(activity===0&&i===5){await t.page.getByRole('status').filter({hasText:'هذا السؤال للمراجعة فقط ولا يُحتسب في النتيجة.'}).waitFor();check(await t.page.locator('.ar-option-correct,.ar-option-wrong').count()===0,'Q6 has no false verdict styling');}
        else await t.page.getByText('إجابة صحيحة. يمكنك المتابعة.',{exact:true}).waitFor();
        if(i<total-1)await t.page.getByRole('button',{name:'السؤال التالي'}).click();
      }
      await t.page.getByRole('button',{name:'إنهاء النشاط'}).click();await t.page.getByText('أحسنت! أكملت نشاط القراءة.',{exact:true}).waitFor();
      const current=(await t.state()).sessions[0];check(current.state.result.totalQuestions===(activity===0?9:total),'Only graded questions count');
      if(activity===0)check(current.state.checkedAnswers.find(a=>a.isCorrect===null)!==undefined,'Q6 is stored as ungraded');
      await t.page.getByRole('button',{name:'إعادة النشاط',exact:true}).click();await t.page.getByRole('button',{name:'بدء محاولة جديدة'}).click();await t.page.getByRole('button',{name:'تشغيل الاستماع إلى النص',exact:true}).waitFor();
      check((await t.state()).sessions.length===2,'Pilot retake preserves original run');
    },true);
    await scenario('mobile MP4 native defaults records and sends through real Arabic HTTP',async t=>{
      await t.open();await t.listen();
      await t.page.evaluate(()=>{
        window.MediaRecorder=class {
          static isTypeSupported(type){return type.startsWith('audio/mp4');}
          state='inactive';mimeType='audio/mp4;codecs=mp4a.40.2';
          constructor(_stream,options){if(options)throw new DOMException('Native defaults only','NotSupportedError');}
          start(){this.state='recording';}
          stop(){this.state='inactive';queueMicrotask(()=>{const bytes=new Uint8Array(512);bytes.set([0,0,0,24,102,116,121,112,105,115,111,109]);this.ondataavailable?.({data:new Blob([bytes],{type:this.mimeType})});this.onstop?.();});}
        };
      });
      await t.capture();check((await t.pending())[0].size===512,'MP4 blob saved before dispatch');
      const upload=t.page.waitForRequest(r=>r.url().endsWith('/audio')&&r.method()==='POST');
      await t.send();const sent=await upload;
      check(sent.headers()['content-type'].startsWith('multipart/form-data; boundary='),'Browser supplies multipart boundary');
      check(sent.postDataBuffer().includes(Buffer.from('reading.mp4')),'Actual MP4 container uploaded as MP4');
      check((await t.state()).evaluations===1,'Mobile recording assessed exactly once');check((await t.pending()).length===0,'Confirmed mobile recording cleared');
    });
    await scenario('mobile permission backgrounding does not cancel the microphone request',async t=>{
      await t.open();await t.listen();await t.page.evaluate(()=>window.__micMode='deferred');
      await t.page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true}).click();
      await t.page.evaluate(()=>{
        Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));
        Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});window.__releaseMic();
      });
      await t.page.getByRole('button',{name:'إيقاف التسجيل',exact:true}).waitFor();
      check(await t.page.evaluate(()=>window.__micCalls)===1,'Same permission request survives mobile dialog');
      await t.page.getByRole('button',{name:'إيقاف التسجيل',exact:true}).click();await t.page.getByRole('button',{name:'إرسال التسجيل',exact:true}).waitFor();await t.send();
      check((await t.state()).evaluations===1,'Recording after permission dialog can be sent');
    });
    await scenario('proxy service failure preserves recording and retry request identity',async t=>{
      await t.open();await t.listen();await t.capture();const original=(await t.pending())[0];
      await t.page.route('**/sessions/*/audio',route=>route.fulfill({status:503,contentType:'text/html',body:'Synthetic gateway unavailable'}));
      await t.send();await t.page.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).waitFor();
      check((await t.pending())[0].requestId===original.requestId,'Gateway failure preserves original recording UUID');
      check(await t.page.getByText('اقرأ الجملة التالية',{exact:true}).isVisible(),'Gateway error keeps reading screen open');
      await t.page.unroute('**/sessions/*/audio');await t.page.getByRole('button',{name:'إعادة إرسال التسجيل',exact:true}).click();
      await t.page.waitForFunction(()=>Array.from(document.querySelectorAll('.ar-sentence')).some(n=>n.textContent==='بلغت النسبة ١٢٪.'));
      check((await t.state()).evaluations===1,'Explicit retry grades once after gateway recovery');
    });
    check(report.errors.length===0,'No browser exceptions');check(report.forbidden.length===0,'No normal LMS endpoints/heartbeat/socket');
    await fs.mkdir(path.join(__dirname,'test-results'),{recursive:true});await fs.writeFile(path.join(__dirname,`test-results/phase${phase}-integration.json`),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({passed:true,checks:report.checks,scenarios:report.scenarios.length}));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
