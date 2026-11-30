const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:5196';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
  let checks=0;const check=(value,message)=>{assert(value,message);checks++;};
  try {
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,permissions:['microphone'],locale:'ar-SA'});
    await context.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
    await context.request.post(base+'/__arabic-test/reset',{data:{}});
    const data=await(await context.request.get(base+'/__arabic-test/bootstrap')).json();
    await context.addInitScript(data=>{localStorage.setItem('AiTutorUser',JSON.stringify(data.user));localStorage.setItem('accessToken',data.accessToken);localStorage.setItem('refreshToken',data.refreshToken);},data);
    const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(base+'/student/arabic-reading');
    await page.locator('.ar-topic').first().getByRole('button',{name:'ابدأ القراءة'}).click();
    await page.getByRole('button',{name:'الاستماع إلى النص',exact:true}).click();
    await page.getByRole('button',{name:'تشغيل الاستماع إلى النص',exact:true}).click();
    await page.getByRole('button',{name:'التالي: القراءة بصوت عالٍ'}).click();
    const mic=page.getByRole('button',{name:'تسجيل قراءة الجملة',exact:true});await mic.waitFor();await page.waitForTimeout(100);
    check(await mic.evaluate(node=>{const r=node.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),'Mobile prompt transition brings microphone into viewport');
    await mic.click();
    await page.getByRole('button',{name:'إيقاف التسجيل',exact:true}).waitFor();
    await page.waitForTimeout(1600);
    await page.getByRole('button',{name:'إيقاف التسجيل',exact:true}).click();
    await page.getByRole('button',{name:'إرسال التسجيل',exact:true}).waitFor();
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile recording UI has no horizontal overflow');
    const request=page.waitForRequest(r=>r.url().endsWith('/audio')&&r.method()==='POST');
    await page.getByRole('button',{name:'إرسال التسجيل',exact:true}).click();
    const upload=await request;check(upload.postDataBuffer().includes(Buffer.from('reading.webm')),'Native Chrome recording sent as WebM multipart');
    await page.locator('.ar-sentence').filter({hasText:'بلغت النسبة ١٢٪.'}).waitFor();
    const state=await(await context.request.get(base+'/__arabic-test/state')).json();
    check(state.evaluations===1,'Native browser capture reaches server assessment once');
    check(state.sessions[0].revision===2,'Native capture advances the owned session');
    check(errors.length===0,'No browser exceptions');
    await page.screenshot({path:require('node:path').join(__dirname,'test-results/native-mobile-recording.png'),fullPage:true});
    console.log(JSON.stringify({passed:true,checks,device:'Chrome real MediaRecorder with generated microphone input and mobile viewport; synthetic SQL/speech'}));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
