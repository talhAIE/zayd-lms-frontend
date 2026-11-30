import type { ArabicActivityId, ArabicAudioRecovery, ArabicAudioRecoveryRequest, ArabicErrorCode, ArabicMediaRequest, ArabicSessionView } from '../../types/arabic-reading.contract';
import type { ArabicPlayback, ArabicRecorderView, ArabicReadingScreen } from '../../components/arabic-reading/presentation';
import { ArabicReadingApi, ArabicClientError, arabicClientError, type ArabicClientCode } from '../../services/arabicReadingService';
import { ArabicIndexedPending, arabicBlobDigest, arabicPendingKey, type ArabicPending, type ArabicPendingStore } from '../../utils/arabicReadingPending';
import { ArabicBrowserRecorder } from '../../utils/arabicReadingRecorder';
import type { ArabicOwner } from '../../utils/arabicReadingIdentity';
import { ArabicMutationStore, arabicMutationKey, type ArabicQuizMutation } from '../../utils/arabicReadingMutations';

export interface ArabicLiveState {screen:ArabicReadingScreen;playback:ArabicPlayback;recorder:ArabicRecorderView;busy:boolean;mutationPending:boolean;notice:ArabicClientCode|null}
export const arabicInitialState=():ArabicLiveState=>({screen:{kind:'loading'},playback:{target:null,state:'idle',position:0,duration:0,passageEnded:false},recorder:{state:'idle',seconds:0},busy:false,mutationPending:false,notice:null});
export type ArabicApiPort=Pick<ArabicReadingApi,'discovery'|'overview'|'start'|'session'|'listen'|'upload'|'recover'|'media'|'history'|'check'|'finish'|'retake'>;
export class ArabicReadingController {
  state=arabicInitialState();private listeners=new Set<()=>void>();private disposed=false;private requests=new Set<AbortController>();
  private pending:ArabicPending|null=null;private session:ArabicSessionView|null=null;private listenRequest:{requestId:string;expectedRevision:number}|null=null;
  private media:HTMLAudioElement|null=null;private mediaUrl:string|null=null;private mediaEpoch=0;
  private device:ArabicBrowserRecorder;private recordTarget:ArabicSessionView|null=null;private watching:ReturnType<typeof setInterval>|null=null;
  readonly api:ArabicApiPort;
  private mutation:ArabicQuizMutation|null=null;private readonly mutations=new ArabicMutationStore();
  constructor(readonly owner:ArabicOwner,readonly activityId:ArabicActivityId|undefined,private readonly ownerCurrent:()=>boolean,
    private readonly navigate:(url:string)=>void,private readonly store:ArabicPendingStore=new ArabicIndexedPending(),
    api?:(current:()=>boolean)=>ArabicApiPort,private readonly audioFactory:()=>HTMLAudioElement=()=>new Audio()){
    this.api=api?.(()=>this.current())??new ArabicReadingApi(()=>this.current());
    this.device=new ArabicBrowserRecorder(()=>this.current(),recorder=>this.patch({recorder}),
      (blob,format,seconds)=>{void this.capture(blob,format,seconds);},notice=>this.patch({notice}));
  }
  current=()=>!this.disposed&&this.ownerCurrent();
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>this.listeners.delete(listener);};
  private patch(change:Partial<ArabicLiveState>){if(!this.current())return;this.state={...this.state,...change};this.listeners.forEach(fn=>fn());}
  private async request<T>(work:(signal:AbortSignal)=>Promise<T>):Promise<T>{
    if(!this.current())throw new ArabicClientError('AR_UNAUTHORIZED');const abort=new AbortController();this.requests.add(abort);
    try{const result=await work(abort.signal);if(!this.current())throw new ArabicClientError('AR_UNAUTHORIZED');return result;}finally{this.requests.delete(abort);}
  }
  private fatal(code:ArabicClientCode):code is ArabicErrorCode{return ['AR_DISABLED','AR_UNAUTHORIZED','AR_NOT_FOUND','AR_UNAVAILABLE'].includes(code);}
  private error(error:unknown){
    if(!this.current())return;const {code}=arabicClientError(error);
    if(this.fatal(code)){this.device.cancel();this.stopAudio();this.session=null;this.patch({screen:{kind:'error',code},notice:null});}
    else this.patch({notice:code,recorder:this.pending?{state:'saved',seconds:0}:this.state.recorder});
  }
  private async job(work:()=>Promise<void>){
    if(!this.current()||this.state.busy)return;this.patch({busy:true,notice:null});
    try{await work();}catch(error){this.error(error);}finally{this.patch({busy:false});}
  }
  private adopt(row:ArabicSessionView){
    if(this.activityId&&row.activityId!==this.activityId)throw new ArabicClientError('AR_SESSION_CHANGED');
    if(this.session?.id===row.id&&this.session.versionId!==row.versionId)throw new ArabicClientError('AR_SESSION_CHANGED');
    if(this.session?.id===row.id&&this.session.revision>row.revision)return;
    const runChanged=this.session?.id!==row.id;
    const changed=runChanged||this.session?.versionId!==row.versionId||
      (this.session?.phase==='reading'?this.session.currentChunk.id:null)!==(row.phase==='reading'?row.currentChunk.id:null);
    if(changed){this.stopAudio();if(this.recordTarget)this.device.cancel();this.recordTarget=null;}
    if(runChanged)this.listenRequest=null;
    this.session=row;this.patch({screen:{kind:'session',session:row},playback:{...this.state.playback,passageEnded:row.hasListened||(!runChanged&&this.state.playback.passageEnded)}});
  }
  private async recoverLocal(){
    if(!this.activityId)return;this.pending=await this.store.load(this.owner.key,this.activityId);
    if(this.pending){this.patch({recorder:{state:'reconciling',seconds:0}});await this.reconcile(false,false);}
    else this.patch({recorder:{state:'idle',seconds:0}});
  }
  activate(){
    this.watching=setInterval(()=>{if(!this.current()&&!this.disposed){this.stopAudio();this.device.dispose();this.requests.forEach(r=>r.abort());
      this.state={...arabicInitialState(),screen:{kind:'error',code:'AR_UNAUTHORIZED'}};this.listeners.forEach(fn=>fn());}},500);
    window.addEventListener('online',this.refresh);window.addEventListener('focus',this.refresh);
    window.addEventListener('offline',this.offline);document.addEventListener('visibilitychange',this.visibility);
    void this.load();
  }
  private offline=()=>{this.media?.pause();this.patch({notice:'AR_OFFLINE',playback:{...this.state.playback,state:this.media?'paused':'idle'}});};
  private visibility=()=>{
    if(document.visibilityState!=='hidden')return;
    this.media?.pause();
    if(this.state.recorder.state==='recording')this.device.stop();
    // Permission dialogs can background a mobile page. Let the pending request
    // resolve; explicit cancel, account changes and disposal still release it.
  };
  load=()=>this.job(async()=>{
    if(!this.activityId){const data=await this.request(s=>this.api.discovery(s));this.patch({screen:{kind:'chooser',activities:data.activities}});return;}
    const result=await this.request(s=>this.api.overview(this.activityId!,s));
    if(result.activity.id!==this.activityId)throw new ArabicClientError('AR_SESSION_CHANGED');
    if(result.activity.sessionId){this.adopt(await this.request(s=>this.api.session(result.activity.sessionId!,s)));await this.recoverLocal();await this.recoverMutation(false);}
    else this.patch({screen:{kind:'overview',overview:result}});
  });
  start=()=>this.job(async()=>{
    if(!this.activityId)return;const row=await this.request(s=>this.api.start(this.activityId!,crypto.randomUUID(),s));this.adopt(row);await this.recoverLocal();await this.recoverMutation(false);
  });
  choose=(id:ArabicActivityId)=>this.navigate(`/student/arabic-reading/${id}`);
  back=()=>this.navigate('/student/arabic-reading');
  refresh=()=>{
    if(!this.current()||this.state.busy||['starting','recording','uploading'].includes(this.state.recorder.state))return;
    if(!this.session)return void this.load();
    void this.job(async()=>{
      const active=await this.request(s=>this.api.overview(this.activityId!,s));
      if(active.activity.sessionId)this.adopt(await this.request(s=>this.api.session(active.activity.sessionId!,s)));
      if(this.pending)await this.reconcile(false,false);else await this.recoverLocal();await this.recoverMutation(false);
    });
  };
  listen=()=>this.job(async()=>{
    const row=this.session;if(!row||row.phase!=='listen'||!this.state.playback.passageEnded)return;
    this.listenRequest??={requestId:crypto.randomUUID(),expectedRevision:row.revision};
    try{await this.request(s=>this.api.listen(row.id,this.listenRequest!.requestId,this.listenRequest!.expectedRevision,s));}
    catch(error){const latest=await this.request(s=>this.api.session(row.id,s));this.adopt(latest);if(latest.phase==='listen')throw error;}
    this.adopt(await this.request(s=>this.api.session(row.id,s)));this.listenRequest=null;
  });
  private stopAudio(){
    this.mediaEpoch++;if(this.media){this.media.pause();this.media.removeAttribute('src');this.media.load();this.media=null;}
    if(this.mediaUrl)URL.revokeObjectURL(this.mediaUrl);this.mediaUrl=null;
    this.patch({playback:{target:null,state:'idle',position:0,duration:0,passageEnded:this.state.playback.passageEnded}});
  }
  play=async(target:ArabicMediaRequest)=>{
    if(!this.current()||!this.session||this.state.busy||['starting','recording','uploading'].includes(this.state.recorder.state))return;
    const row=this.session;
    const same=JSON.stringify(this.state.playback.target)===JSON.stringify(target);
    const resume=same&&this.state.playback.position<this.state.playback.duration-0.05?this.state.playback.position:0;
    if(JSON.stringify(this.state.playback.target)===JSON.stringify(target)&&this.media&&this.state.playback.state==='playing'){
      this.media.pause();this.patch({playback:{...this.state.playback,state:'paused'}});return;
    }
    if(same&&this.media&&this.state.playback.state==='paused'){
      // Reuse the authorized audio element on the tap itself. A mobile browser
      // may block the initial play after an async download; refetching on every
      // retry would lose user activation again and make playback impossible.
      const audio=this.media,epoch=this.mediaEpoch;
      if(audio.ended)audio.currentTime=0;
      try{await audio.play();if(this.current()&&epoch===this.mediaEpoch)this.patch({notice:null,playback:{...this.state.playback,state:'playing'}});}
      catch{if(this.current()&&epoch===this.mediaEpoch)this.patch({notice:'AR_MEDIA_UNAVAILABLE'});}
      return;
    }
    this.stopAudio();const epoch=this.mediaEpoch;this.patch({playback:{...this.state.playback,target,state:'loading'}});
    try{
      const blob=await this.request(s=>this.api.media(row.id,target,s));if(epoch!==this.mediaEpoch||!this.current())return;
      const audio=this.audioFactory(),url=URL.createObjectURL(blob);this.media=audio;this.mediaUrl=url;audio.preload='metadata';
      const valid=()=>this.current()&&epoch===this.mediaEpoch&&this.session?.id===row.id;
      const update=()=>{if(!valid())return;this.patch({playback:{...this.state.playback,position:audio.currentTime,duration:Number.isFinite(audio.duration)?audio.duration:0}});};
      audio.onloadedmetadata=()=>{if(valid()&&resume>0)audio.currentTime=Math.min(resume,Number.isFinite(audio.duration)?audio.duration:resume);update();};audio.ontimeupdate=update;
      audio.onended=()=>{if(!valid())return;this.patch({playback:{...this.state.playback,state:'paused',passageEnded:this.state.playback.passageEnded||target.kind==='passage'}});};
      audio.onerror=()=>{if(valid()){this.stopAudio();this.patch({playback:{...this.state.playback,target,state:'unavailable'},notice:'AR_MEDIA_UNAVAILABLE'});}};
      audio.src=url;await audio.play();if(valid())this.patch({playback:{...this.state.playback,target,state:'playing'}});else audio.pause();
    }catch(error){if(epoch!==this.mediaEpoch||!this.current())return;
      if((error as {name?:string})?.name==='NotAllowedError'&&this.media){this.patch({playback:{...this.state.playback,state:'paused'},notice:'AR_MEDIA_UNAVAILABLE'});return;}
      this.stopAudio();const e=error instanceof ArabicClientError?error:new ArabicClientError('AR_MEDIA_UNAVAILABLE');
      if(this.fatal(e.code))this.error(e);else this.patch({playback:{...this.state.playback,target,state:'unavailable'},notice:'AR_MEDIA_UNAVAILABLE'});}
  };
  seek=(position:number)=>{if(this.media&&this.current()&&Number.isFinite(position))this.media.currentTime=Math.max(0,Math.min(position,this.media.duration||0));};
  record=()=>{
    if(!this.current()||this.state.busy||!this.session||this.session.phase!=='reading'||
      !['idle','denied','unavailable'].includes(this.state.recorder.state))return;
    if(this.pending){this.patch({recorder:{state:'saved',seconds:0},notice:'AR_PENDING_RECORDING'});return;}
    // Request permission directly in the tap handler. Awaiting HTTP/IndexedDB here
    // loses user activation on mobile. Capture/upload still bind to this exact
    // revision and the server rechecks ownership, phase and pending receipts.
    this.stopAudio();this.recordTarget=this.session;this.patch({notice:null});void this.device.start();
  };
  stop=()=>this.device.stop();cancel=()=>{this.recordTarget=null;this.device.cancel();};
  private async capture(blob:Blob,format:ArabicPending['format'],seconds:number){
    if(!this.current())return;const target=this.recordTarget;this.recordTarget=null;
    if(!target||target.phase!=='reading')return;
    this.patch({busy:true});
    try{
      const audioSha256=await arabicBlobDigest(blob);if(!this.current())return;
      if(this.session?.id!==target.id||this.session.versionId!==target.versionId||this.session.revision!==target.revision)throw new ArabicClientError('AR_SESSION_CHANGED');
      const pending:ArabicPending={key:arabicPendingKey(this.owner.key,target.activityId),ownerKey:this.owner.key,activityId:target.activityId,
        sessionId:target.id,versionId:target.versionId,requestId:crypto.randomUUID(),expectedRevision:target.revision,chunkId:target.currentChunk.id,format,blob,audioSha256,createdAt:new Date().toISOString()};
      await this.store.save(pending);if(!this.current())return;this.pending=pending;this.patch({recorder:{state:'ready',seconds}});
    }catch(error){this.patch({recorder:{state:'idle',seconds:0}});this.error(error);}finally{this.patch({busy:false});}
  }
  private recoveryRequest(p:ArabicPending):ArabicAudioRecoveryRequest{return {requestId:p.requestId,expectedRevision:p.expectedRevision,chunkId:p.chunkId,format:p.format,audioSha256:p.audioSha256};}
  private matches(p:ArabicPending,row:ArabicSessionView|null){return row?.id===p.sessionId&&row.versionId===p.versionId&&row.phase==='reading'&&row.currentChunk.id===p.chunkId&&row.revision===p.expectedRevision;}
  private async resolved(p:ArabicPending,result:ArabicAudioRecovery){
    if(result.session.id!==p.sessionId||result.session.versionId!==p.versionId)throw new ArabicClientError('AR_SESSION_CHANGED');
    if(this.session?.id===result.session.id)this.adopt(result.session);
    if(result.disposition==='unconfirmed')return false;
    await this.store.remove(p);if(!this.current())return true;
    this.pending=await this.store.load(this.owner.key,p.activityId);this.patch({recorder:{state:this.pending?'saved':'idle',seconds:0}});return true;
  }
  private async reconcile(send:boolean,discard:boolean){
    const p=this.pending;if(!p)return;
    if(p.ownerKey!==this.owner.key||p.activityId!==this.activityId)throw new ArabicClientError('AR_UNAUTHORIZED');
    if(!discard&&await arabicBlobDigest(p.blob)!==p.audioSha256)throw new ArabicClientError('AR_LOCAL_STORAGE');
    this.patch({recorder:{state:'reconciling',seconds:0}});
    const status=await this.request(s=>this.api.recover(p.sessionId,this.recoveryRequest(p),s));
    if(await this.resolved(p,status))return;
    if(discard){await this.resolved(p,await this.request(s=>this.api.recover(p.sessionId,this.recoveryRequest(p),s,true)));return;}
    if(!send){this.patch({recorder:{state:'saved',seconds:0},notice:this.matches(p,this.session)?null:'AR_SESSION_CHANGED'});return;}
    if(!this.matches(p,this.session))throw new ArabicClientError('AR_SESSION_CHANGED');
    this.patch({recorder:{state:'uploading',seconds:0}});
    try{await this.request(s=>this.api.upload(p.sessionId,this.recoveryRequest(p),p.blob,s));}
    catch(error){
      const e=arabicClientError(error);
      if(['AR_NO_SPEECH','AR_UNCLEAR_SPEECH','AR_RECORDING_TOO_LARGE','AR_RECORDING_TOO_LONG','AR_INVALID_REQUEST'].includes(e.code)){
        await this.resolved(p,await this.request(s=>this.api.recover(p.sessionId,this.recoveryRequest(p),s,true)));throw e;
      }
      // Even a timeout/409 is an unknown outcome until the server receipt is checked.
      const after=await this.request(s=>this.api.recover(p.sessionId,this.recoveryRequest(p),s));
      if(await this.resolved(p,after))return;throw e;
    }
    const after=await this.request(s=>this.api.recover(p.sessionId,this.recoveryRequest(p),s));
    if(!await this.resolved(p,after))throw new ArabicClientError('AR_OFFLINE');
  }
  private recoveryJob(send:boolean,discard:boolean){return this.job(async()=>{
    const work=()=>this.reconcile(send,discard);
    if(navigator.locks)await navigator.locks.request(`arabic-reading:${this.owner.key}:${this.activityId}`,{ifAvailable:true},async lock=>{if(!lock)throw new ArabicClientError('AR_RATE_LIMITED');await work();});
    else await work();
  });}
  send=()=>this.recoveryJob(true,false);discard=()=>this.recoveryJob(false,true);
  private async closeMutation(m:ArabicQuizMutation){
    await this.mutations.remove(m);if(!this.current())return;
    this.mutation=await this.mutations.load(this.owner.key,m.activityId);this.patch({mutationPending:!!this.mutation});
  }
  private async mutationState(m:ArabicQuizMutation){
    const overview=await this.request(s=>this.api.overview(m.activityId,s)),old=await this.request(s=>this.api.session(m.sessionId,s));
    if(old.id!==m.sessionId||old.versionId!==m.versionId)throw new ArabicClientError('AR_SESSION_CHANGED');
    const active=overview.activity.sessionId&&overview.activity.sessionId!==old.id?await this.request(s=>this.api.session(overview.activity.sessionId!,s)):old;
    this.adopt(active);
    const committed=m.operation==='check'?old.phase==='quiz'&&old.checkedAnswers.some(a=>a.questionId===m.request.questionId&&a.selectedOptionId===m.request.optionId&&(a.responseId===m.request.requestId||a.isCorrect))
      :m.operation==='finish'?old.phase==='completed':active.id!==old.id;
    const stale=m.operation==='retake'?(old.phase!=='completed'||old.revision!==m.request.expectedRevision)
      :(old.phase!=='quiz'||old.revision!==m.request.expectedRevision);
    if(committed||stale){await this.closeMutation(m);if(stale&&!committed)this.patch({notice:'AR_REVISION_CONFLICT'});return true;}
    return false;
  }
  private async recoverMutation(send:boolean):Promise<void>{
    if(!this.activityId)return;
    this.mutation??=await this.mutations.load(this.owner.key,this.activityId);const m=this.mutation;
    if(!m){this.patch({mutationPending:false});return;}
    if(m.ownerKey!==this.owner.key||m.activityId!==this.activityId)throw new ArabicClientError('AR_UNAUTHORIZED');
    this.patch({mutationPending:true});if(await this.mutationState(m))return;
    if(!send){this.patch({notice:'AR_PENDING_MUTATION'});return;}
    try{
      if(m.operation==='check')await this.request(s=>this.api.check(m.sessionId,m.request,s));
      else if(m.operation==='finish')await this.request(s=>this.api.finish(m.sessionId,m.request,s));
      else await this.request(s=>this.api.retake(m.sessionId,m.request,s));
    }catch(error){
      if(await this.mutationState(m))return;
      const e=arabicClientError(error);
      if(['AR_INVALID_REQUEST','AR_PHASE_CONFLICT','AR_REQUEST_CONFLICT'].includes(e.code))await this.closeMutation(m);
      throw error;
    }
    await this.mutationState(m);
    if(this.mutation)this.patch({notice:'AR_PENDING_MUTATION'});
  }
  retryMutation=()=>this.job(()=>this.recoverMutation(true));
  private quizMutation(operation:'check'|'finish'|'retake',questionId?:string,optionId?:string){return this.job(async()=>{
    if(!this.session||!this.activityId)return;
    this.mutation=await this.mutations.load(this.owner.key,this.activityId);
    if(this.mutation){await this.recoverMutation(false);return;}
    const previous=this.session,row=await this.request(s=>this.api.session(previous.id,s));this.adopt(row);
    if(row.id!==previous.id||row.versionId!==previous.versionId||row.revision!==previous.revision)throw new ArabicClientError('AR_REVISION_CONFLICT');
    const base={key:arabicMutationKey(this.owner.key,this.activityId),ownerKey:this.owner.key,activityId:this.activityId,sessionId:row.id,versionId:row.versionId,createdAt:new Date().toISOString()};
    const request={requestId:crypto.randomUUID(),expectedRevision:row.revision};let m:ArabicQuizMutation;
    if(operation==='check'){
      if(row.phase!=='quiz'||!questionId||!optionId)throw new ArabicClientError('AR_PHASE_CONFLICT');
      m={...base,operation,request:{...request,questionId,optionId}};
    }else if(operation==='finish'){
      if(row.phase!=='quiz'||!row.questions.every(q=>row.checkedAnswers.some(a=>a.questionId===q.id&&(a.isCorrect===true||(q.ungraded&&a.isCorrect===null)))))throw new ArabicClientError('AR_PHASE_CONFLICT');
      m={...base,operation,request:{...request,answers:row.questions.map(q=>{const a=row.checkedAnswers.find(a=>a.questionId===q.id)!;return {questionId:q.id,optionId:a.selectedOptionId,responseId:a.responseId};})}};
    }else{
      if(row.phase!=='completed')throw new ArabicClientError('AR_PHASE_CONFLICT');m={...base,operation,request};
    }
    await this.mutations.save(m);if(!this.current())return;this.mutation=m;this.patch({mutationPending:true});await this.recoverMutation(true);
  });}
  check=(questionId:string,optionId:string)=>this.quizMutation('check',questionId,optionId);
  finish=()=>this.quizMutation('finish');retake=()=>this.quizMutation('retake');
  dispose(){this.disposed=true;this.device.dispose();this.stopAudio();this.requests.forEach(r=>r.abort());this.requests.clear();
    if(this.watching)clearInterval(this.watching);window.removeEventListener('online',this.refresh);window.removeEventListener('focus',this.refresh);
    window.removeEventListener('offline',this.offline);document.removeEventListener('visibilitychange',this.visibility);this.listeners.clear();}
}
