import { ARABIC_RECORDING_LIMITS } from '../types/arabic-reading.contract';
import type { ArabicAudioRequest } from '../types/arabic-reading.contract';
import type { ArabicRecorderView } from '../components/arabic-reading/presentation';

/** The English hook owns English toasts/base64 and cannot safely localize this mode.
 * This isolated device adapter captures a bounded Blob, releases late streams and
 * never uploads, persists, scores or emits normal engagement events.
 */
export class ArabicBrowserRecorder {
  private finishing=false;private generation=0;private stream:MediaStream|null=null;private recorder:MediaRecorder|null=null;
  private timer:ReturnType<typeof setInterval>|null=null;private startup:ReturnType<typeof setTimeout>|null=null;
  constructor(private readonly current:()=>boolean,private readonly change:(v:ArabicRecorderView)=>void,
    private readonly ready:(blob:Blob,format:ArabicAudioRequest['format'],seconds:number)=>void,private readonly failure:(code:'AR_NO_SPEECH'|'AR_RECORDING_TOO_LARGE')=>void=()=>{}){}
  private release(){
    if(this.timer)clearInterval(this.timer);this.timer=null;
    if(this.startup)clearTimeout(this.startup);this.startup=null;
    const recorder=this.recorder;this.recorder=null;
    if(recorder){recorder.ondataavailable=null;recorder.onstop=null;recorder.onerror=null;if(recorder.state!=='inactive')try{recorder.stop();}catch{/* Browser already closed. */}}
    this.stream?.getTracks().forEach(track=>track.stop());this.stream=null;
  }
  cancel(){this.generation++;this.finishing=false;this.release();if(this.current())this.change({state:'idle',seconds:0});}
  async start(){
    if(this.recorder||this.startup||this.finishing||!this.current())return;
    const epoch=++this.generation,valid=()=>this.current()&&epoch===this.generation;
    this.change({state:'starting',seconds:0});
    const fail=(denied=false)=>{if(!valid())return;this.generation++;this.release();this.change({state:denied?'denied':'unavailable',seconds:0});};
    this.startup=setTimeout(()=>fail(),20000);
    try{
      if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw new Error();
      const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      if(!valid()){stream.getTracks().forEach(track=>track.stop());return;}
      this.stream=stream;
      // Safari/iOS may reject a bitrate or a reported supported codec. Try
      // supported containers without bitrate constraints, then the browser default.
      let recorder:MediaRecorder|undefined;
      for(const mimeType of ['audio/webm;codecs=opus','audio/webm','audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/ogg;codecs=opus','audio/ogg','']){
        try{
          if(mimeType&&typeof MediaRecorder.isTypeSupported==='function'&&!MediaRecorder.isTypeSupported(mimeType))continue;
          recorder=mimeType?new MediaRecorder(stream,{mimeType}):new MediaRecorder(stream);break;
        }catch{/* Continue with the next container or native defaults. */}
      }
      if(!recorder)throw new Error();
      const activeRecorder=recorder;this.recorder=recorder;
      const chunks:Blob[]=[];let size=0;const start=performance.now();
      recorder.ondataavailable=e=>{
        if(!valid()||!e.data?.size)return;size+=e.data.size;
        if(size>ARABIC_RECORDING_LIMITS.maxBytes){this.cancel();this.failure('AR_RECORDING_TOO_LARGE');return;}chunks.push(e.data);
      };
      recorder.onerror=()=>fail();
      recorder.onstop=()=>{void (async()=>{
        if(!valid())return;this.finishing=true;
        const blob=new Blob(chunks,{type:activeRecorder.mimeType||chunks.find(c=>c.type)?.type||''});
        this.release();
        if(!blob.size){this.finishing=false;this.change({state:'idle',seconds:0});this.failure('AR_NO_SPEECH');return;}
        // Use actual container bytes, not the requested MIME: some mobile
        // recorders return MP4 even when a different format was requested.
        const head=new Uint8Array(await blob.slice(0,12).arrayBuffer());
        if(!valid())return;
        const ascii=(start:number,end:number)=>String.fromCharCode(...head.slice(start,end));
        const format:ArabicAudioRequest['format']|null=head[0]===0x1a&&head[1]===0x45&&head[2]===0xdf&&head[3]===0xa3?'webm':
          ascii(4,8)==='ftyp'?'mp4':ascii(0,4)==='OggS'?'ogg':ascii(0,4)==='RIFF'&&ascii(8,12)==='WAVE'?'wav':
          ascii(0,3)==='ID3'||(head[0]===0xff&&(head[1]&0xe0)===0xe0)?'mp3':null;
        if(!format){this.finishing=false;fail();return;}
        this.finishing=false;
        const seconds=Math.min(ARABIC_RECORDING_LIMITS.maxAssessmentSeconds,Math.floor((performance.now()-start)/1000));
        this.change({state:'uploading',seconds});this.ready(blob,format,seconds);
      })().catch(()=>{this.finishing=false;fail();});};
      if(this.startup)clearTimeout(this.startup);this.startup=null;
      recorder.start(250);this.change({state:'recording',seconds:0});
      this.timer=setInterval(()=>{
        if(!valid()){this.cancel();return;}
        const seconds=(performance.now()-start)/1000;this.change({state:'recording',seconds:Math.floor(seconds)});
        if(seconds>=ARABIC_RECORDING_LIMITS.maxAssessmentSeconds-0.25)this.stop();
      },100);
    }catch(error){fail((error as {name?:string})?.name==='NotAllowedError'||(error as {name?:string})?.name==='PermissionDeniedError');}
  }
  stop(){
    if(!this.current()){this.cancel();return;}
    if(this.timer)clearInterval(this.timer);this.timer=null;
    const recorder=this.recorder;if(recorder?.state==='recording')try{this.change({state:'uploading',seconds:0});recorder.stop();}catch{this.cancel();this.failure('AR_NO_SPEECH');}
  }
  dispose(){this.generation++;this.finishing=false;this.release();}
}
