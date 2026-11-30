/* Prefer a matching system voice; use fast server-side AI speech for missing Hindi/Telugu voices with local fallback. */
(function(root){
 class VaaniOutput {
  constructor(callbacks={}){this.callbacks=callbacks;this.sequence=0;this.worker=null;this.pending=null;this.context=null;this.source=null;this.audioEl=null;this.abortCtrl=null;}
  unlock(){const Context=root.AudioContext||root.webkitAudioContext;try{if(Context&&!this.context)this.context=new Context();this.context?.resume().catch(()=>{});}catch{}}
  stop(){
   this.sequence++;root.speechSynthesis?.cancel();
   if(this.abortCtrl){try{this.abortCtrl.abort();}catch{}this.abortCtrl=null;}
   if(this.audioEl){try{this.audioEl.pause();this.audioEl.currentTime=0;}catch{}this.audioEl=null;}
   if(this.nativePending){clearTimeout(this.nativePending.timer);this.nativePending.resolve();this.nativePending=null;}
   try{this.source?.stop();}catch{}this.source=null;
   if(this.pending){clearTimeout(this.pending.timer);this.pending.resolve(null);this.pending=null;this.worker?.terminate();this.worker=null;}
   this.callbacks.status?.('idle');
  }
  async voices(){
   let voices=root.speechSynthesis?.getVoices()||[];if(voices.length||!root.speechSynthesis?.addEventListener)return voices;
   await new Promise(resolve=>{const done=()=>{clearTimeout(timer);root.speechSynthesis.removeEventListener('voiceschanged',done);resolve();};const timer=setTimeout(done,600);root.speechSynthesis.addEventListener('voiceschanged',done);});
   return root.speechSynthesis.getVoices();
  }
  async cloudSpeak(text,lang,seq){
   if(!this.callbacks.cloudSpeakEndpoint||typeof root.fetch!=='function'||!['en','hi','te'].includes(lang))return false;
   const ctrl=typeof root.AbortController==='function'?new root.AbortController():null;
   this.abortCtrl=ctrl;
   try{
    const res=await root.fetch(this.callbacks.cloudSpeakEndpoint,{
     method:'POST',
     headers:{'content-type':'application/json'},
     body:JSON.stringify({text:String(text).slice(0,450),lang}),
     ...(ctrl?{signal:ctrl.signal}:{})
    });
    this.abortCtrl=null;
    if(seq!==this.sequence||!res.ok)return false;
    const data=await res.json().catch(()=>({}));
    if(!data.ai||!data.audioBase64||seq!==this.sequence)return false;
    if(typeof root.Audio==='function'){
     const audio=new root.Audio('data:'+(data.mimeType||'audio/wav')+';base64,'+data.audioBase64);
     this.audioEl=audio;
     await new Promise((resolve,reject)=>{
      audio.onended=()=>{if(this.audioEl===audio)this.audioEl=null;resolve();};
      audio.onerror=()=>reject(new Error('audio-playback'));
      this.callbacks.status?.('speaking');
      const p=audio.play();
      if(p&&typeof p.catch==='function')p.catch(reject);
     });
     if(seq===this.sequence)this.callbacks.status?.('idle');
     return true;
    }
    return false;
   }catch{
    this.abortCtrl=null;
    return false;
   }
  }
  async speak(text,lang='en'){
   this.stop();const seq=this.sequence;
   const voices=await this.voices();if(seq!==this.sequence)return;
   const match=voices.find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang.toLowerCase());
   try{
    if(root.speechSynthesis&&root.SpeechSynthesisUtterance&&(match||lang==='en')){
     await new Promise((resolve,reject)=>{
      const utterance=new root.SpeechSynthesisUtterance(text);utterance.lang=(match?.lang||{en:'en-IN',hi:'hi-IN',te:'te-IN'}[lang]||lang);if(match)utterance.voice=match;utterance.rate=1;
      const finish=(error)=>{if(this.nativePending?.utterance!==utterance)return;clearTimeout(this.nativePending.timer);this.nativePending=null;error?reject(error):resolve();};
      const timer=setTimeout(()=>{if(seq!==this.sequence)return;finish(new Error('Device voice timed out'));root.speechSynthesis.cancel();},Math.max(30000,Math.min(90000,text.length*140)));
      this.nativePending={utterance,timer,resolve};utterance.onend=()=>finish();utterance.onerror=event=>finish(event);this.callbacks.status?.('speaking');root.speechSynthesis.speak(utterance);
     });
     if(seq===this.sequence)this.callbacks.status?.('idle');return;
    }
   }catch{if(this.nativePending){clearTimeout(this.nativePending.timer);this.nativePending=null;}if(seq!==this.sequence)return;}
   if(await this.cloudSpeak(text,lang,seq))return;
   if(seq!==this.sequence)return;
   if(!['hi','te'].includes(lang)||!root.Worker){if(seq===this.sequence)this.callbacks.error?.('A '+lang+' voice is not available on this device. The answer remains visible.');return;}
   try{
    const result=await this.localAudio(text,lang,seq);if(!result||seq!==this.sequence)return;
    this.unlock();const context=this.context;if(!context)throw new Error('Audio playback unavailable.');
    await context.resume();if(seq!==this.sequence)return;
    const buffer=context.createBuffer(1,result.audio.length,result.sampleRate);buffer.copyToChannel(result.audio,0);
    const source=context.createBufferSource();source.buffer=buffer;source.connect(context.destination);this.source=source;
    source.onended=()=>{if(seq===this.sequence){this.source=null;this.callbacks.status?.('idle');context.suspend?.().catch(()=>{});}};
    this.callbacks.status?.('speaking');source.start();
   }catch{if(seq===this.sequence){this.callbacks.status?.('idle');this.callbacks.error?.('The '+lang+' voice could not play. Check your connection for the first voice download.');}}
  }
  localAudio(text,lang,id){
   if(!this.worker){this.worker=new root.Worker('/tts-worker.js',{type:'module'});this.worker.onmessage=event=>{const m=event.data;if(!this.pending||m.id!==this.pending.id)return;if(m.type==='progress'){this.callbacks.status?.('preparing-voice',m.message);return;}const p=this.pending;this.pending=null;clearTimeout(p.timer);m.type==='audio'?p.resolve(m):p.reject(new Error('Voice unavailable.'));};this.worker.onerror=()=>{if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(new Error('Voice unavailable.'));}this.pending=null;this.worker?.terminate();this.worker=null;};}
   return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{if(this.pending?.id===id){this.pending=null;this.worker?.terminate();this.worker=null;reject(new Error('Voice timeout.'));}},180000);this.pending={id,resolve,reject,timer};this.worker.postMessage({id,text:String(text).slice(0,450),lang});});
  }
 }
 root.VaaniOutput=VaaniOutput;
})(globalThis);
