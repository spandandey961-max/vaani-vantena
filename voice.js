/* Instant AI voice recognition (Hindi, English, Telugu) with native Web Speech and local Whisper fallback. */
(function(root){
 function resampleAudio(samples,rate,target=16000){
  if(rate===target)return samples;
  const out=new Float32Array(Math.floor(samples.length*target/rate));
  for(let i=0;i<out.length;i++){const a=Math.floor(i*rate/target),b=Math.max(a+1,Math.floor((i+1)*rate/target));let sum=0;for(let j=a;j<b&&j<samples.length;j++)sum+=samples[j];out[i]=sum/(b-a);}return out;
 }
 function blobToBase64(blob){
  return new Promise((resolve,reject)=>{
   const reader=new root.FileReader();
   reader.onloadend=()=>{
    const dataUrl=String(reader.result||'');
    const idx=dataUrl.indexOf(',');
    resolve(idx>=0?dataUrl.slice(idx+1):'');
   };
   reader.onerror=()=>reject(new Error('audio-encode'));
   reader.readAsDataURL(blob);
  });
 }
 function pickRecorderMime(){
  if(typeof root.MediaRecorder!=='function'||typeof root.MediaRecorder.isTypeSupported!=='function')return '';
  const candidates=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'];
  return candidates.find(t=>{try{return root.MediaRecorder.isTypeSupported(t);}catch{return false;}})||'';
 }
 class VaaniVoice {
  constructor(callbacks={}){Object.assign(this,{callbacks,engine:null,generation:0,timer:null,phase:'idle',worker:null,workerReady:false,preferLocal:false,recording:null,cloudRec:null,pending:null,abortCtrl:null});}
  status(value,message){this.phase=value;this.callbacks.status?.(value,message);}
  get active(){return this.phase!=='idle';}
  canRecord(){return !!(root.navigator?.mediaDevices?.getUserMedia&&(root.AudioContext||root.webkitAudioContext)&&root.AudioWorkletNode&&root.Worker);}
  canCloudRecord(){return !!(this.callbacks.cloudEndpoint&&typeof root.fetch==='function'&&root.navigator?.mediaDevices?.getUserMedia&&typeof root.MediaRecorder==='function'&&typeof root.FileReader==='function');}
  release(){const r=this.recording;this.recording=null;if(!r)return;r.stream?.getTracks().forEach(t=>t.stop());r.source?.disconnect();r.node?.disconnect();r.context?.close().catch(()=>{});}
  releaseCloud(){
   const c=this.cloudRec;this.cloudRec=null;if(!c)return;
   if(c.vadTimer)clearInterval(c.vadTimer);
   try{if(c.recorder&&c.recorder.state!=='inactive')c.recorder.stop();}catch{}
   c.stream?.getTracks().forEach(t=>t.stop());
   c.source?.disconnect();
   c.context?.close().catch(()=>{});
  }
  stop(){
   this.generation++;clearTimeout(this.timer);
   const engine=this.engine;this.engine=null;try{engine?.abort();}catch{}
   if(this.abortCtrl){try{this.abortCtrl.abort();}catch{}this.abortCtrl=null;}
   this.releaseCloud();
   this.release();
   if(this.pending){this.worker?.postMessage({type:'cancel',id:this.pending.id});this.pending.reject(new Error('cancelled'));this.pending=null;}
   this.status('idle');
  }
  async start(lang='auto',options={}){
   if(this.cloudRec){await this.finishCloudRecording();return;}
   if(this.recording){await this.finishRecording();return;}
   if(this.engine){this.engine.stop();return;}
   if(this.active){this.stop();return;}
   if(root.isSecureContext===false){this.callbacks.error?.('insecure');return;}
   const generation=++this.generation;this.lang=lang;this.options=options;
   const policy=root.document?.permissionsPolicy||root.document?.featurePolicy;
   if(policy?.allowsFeature&&!policy.allowsFeature('microphone')){this.callbacks.error?.('embedded-block');return;}
   this.status('starting');
   try{
    if(this.canCloudRecord()){
     await this.startCloud(lang,generation);
     return;
    }
    const Speech=root.SpeechRecognition||root.webkitSpeechRecognition;
    if((lang==='auto'||!Speech||this.preferLocal)&&this.canRecord()){await this.startLocal(lang,generation);return;}
    if(lang==='auto'){this.status('idle');this.callbacks.error?.('auto-unavailable');return;}
    if(!Speech){this.status('idle');this.callbacks.error?.('unsupported');return;}
    if(root.navigator?.mediaDevices?.getUserMedia){const stream=await root.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});stream.getTracks().forEach(track=>track.stop());}
    if(generation!==this.generation)return;
    const engine=new Speech();this.engine=engine;
    engine.lang={en:'en-IN',hi:'hi-IN',te:'te-IN'}[lang]||'en-IN';engine.interimResults=true;engine.continuous=false;engine.maxAlternatives=3;
    let transcript='',submitted=false,failed=false;
    const finish=()=>{
     if(generation!==this.generation||submitted||failed)return;
     submitted=true;clearTimeout(this.timer);this.engine=null;try{engine.abort();}catch{}this.status('idle');
     if(transcript.trim())this.callbacks.result?.(transcript.trim());else this.callbacks.error?.('no-speech');
    };
    engine.onstart=()=>{if(generation===this.generation)this.status('listening');};
    engine.onresult=event=>{
     if(generation!==this.generation||submitted)return;
     transcript=Array.from(event.results).map(result=>result[0].transcript).join(' ');this.callbacks.transcript?.(transcript);
     if(Array.from(event.results).every(result=>result.isFinal))finish();
    };
    engine.onerror=event=>{
     if(generation!==this.generation||submitted)return;
     failed=true;clearTimeout(this.timer);this.engine=null;try{engine.abort();}catch{}
     if(['network','service-not-allowed','not-allowed','language-not-supported'].includes(event.error)&&this.canRecord()){
      this.preferLocal=true;this.startLocal(lang,generation).catch(error=>this.fail(error,generation));
     }else{this.status('idle');if(event.error!=='aborted')this.callbacks.error?.(event.error);}
    };
    engine.onend=finish;
    this.timer=setTimeout(()=>{if(generation!==this.generation)return;if(transcript)finish();else{this.stop();this.callbacks.error?.('no-speech');}},20000);engine.start();
   }catch(error){this.fail(error,generation);}
  }
  async startCloud(lang,generation){
   const stream=await root.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
   if(generation!==this.generation){stream.getTracks().forEach(t=>t.stop());return;}
   const mimeType=pickRecorderMime();
   const recorder=mimeType?new root.MediaRecorder(stream,{mimeType}):new root.MediaRecorder(stream);
   const chunks=[];
   recorder.ondataavailable=e=>{if(e.data&&e.data.size>0)chunks.push(e.data);};
   const rec={stream,recorder,chunks,mimeType:recorder.mimeType||mimeType||'audio/webm',generation,lang,startedAt:Date.now(),heard:false,lastSoundAt:Date.now(),stopping:false,context:null,source:null,vadTimer:null};
   this.cloudRec=rec;
   const Context=root.AudioContext||root.webkitAudioContext;
   if(Context){
    try{
     const context=new Context();
     context.resume?.().catch(()=>{});
     const source=context.createMediaStreamSource(stream);
     const analyser=context.createAnalyser();
     analyser.fftSize=512;
     source.connect(analyser);
     const buf=new Float32Array(analyser.fftSize);
     rec.context=context;rec.source=source;
     rec.vadTimer=setInterval(()=>{
      if(this.cloudRec!==rec||rec.stopping)return;
      analyser.getFloatTimeDomainData(buf);
      let sum=0;for(let i=0;i<buf.length;i++)sum+=buf[i]*buf[i];
      const rms=Math.sqrt(sum/buf.length);
      const now=Date.now();
      if(rms>0.008){rec.heard=true;rec.lastSoundAt=now;}
      const elapsed=now-rec.startedAt;
      if((rec.heard&&elapsed>1100&&(now-rec.lastSoundAt)>1150)||elapsed>=15000){
       this.finishCloudRecording();
      }
     },100);
    }catch{}
   }
   recorder.start(250);
   this.status('listening','Listening in English, Hindi or Telugu — speak now, or tap again to finish.');
   this.timer=setTimeout(()=>this.finishCloudRecording(),15500);
  }
  async finishCloudRecording(){
   const rec=this.cloudRec;if(!rec||rec.stopping)return;
   rec.stopping=true;clearTimeout(this.timer);
   if(rec.vadTimer){clearInterval(rec.vadTimer);rec.vadTimer=null;}
   const generation=rec.generation;
   try{
    const stopped=new Promise(resolve=>{
     if(rec.recorder.state==='inactive'){resolve();return;}
     rec.recorder.onstop=()=>resolve();
     try{rec.recorder.requestData?.();}catch{}
     try{rec.recorder.stop();}catch{resolve();}
    });
    await stopped;
    rec.stream?.getTracks().forEach(t=>t.stop());
    rec.source?.disconnect();
    rec.context?.close().catch(()=>{});
    if(this.cloudRec===rec)this.cloudRec=null;
    if(generation!==this.generation)return;
    const elapsed=Date.now()-rec.startedAt;
    const blob=new root.Blob(rec.chunks,{type:rec.mimeType});
    if(elapsed<250||blob.size<250){throw new Error('no-speech');}
    this.status('processing','Understanding your voice…');
    const audioBase64=await blobToBase64(blob);
    if(generation!==this.generation)return;
    const ctrl=typeof root.AbortController==='function'?new root.AbortController():null;
    this.abortCtrl=ctrl;
    const response=await root.fetch(this.callbacks.cloudEndpoint,{
     method:'POST',
     headers:{'content-type':'application/json'},
     body:JSON.stringify({audioBase64,mimeType:rec.mimeType,langHint:rec.lang}),
     ...(ctrl?{signal:ctrl.signal}:{})
    });
    this.abortCtrl=null;
    if(generation!==this.generation)return;
    const data=await response.json().catch(()=>({}));
    if(!response.ok||data.ai===false){
     throw new Error(response.status>=500||response.status===429?'network':(data.error||'network'));
    }
    this.status('idle');
    const text=String(data.transcript||'').trim();
    if(!text)throw new Error('no-speech');
    this.callbacks.transcript?.(text);
    this.callbacks.result?.(text,{language:data.language||'en',textLanguage:data.textLanguage||data.language||'en',confidence:data.confidence||0.95,english:data.english||text});
   }catch(error){
    if(this.cloudRec===rec)this.releaseCloud();
    this.fail(error,generation);
   }
  }
  fail(error,generation){
   if(generation!==this.generation||error.message==='cancelled'||error.name==='AbortError')return;
   clearTimeout(this.timer);this.releaseCloud();this.release();this.engine=null;this.status('idle');
   this.callbacks.error?.(error.name==='NotAllowedError'?'not-allowed':error.name==='NotFoundError'?'audio-capture':['model-load','no-speech','network'].includes(error.message)?error.message:'start-failed');
  }
  ensureWorker(){
   if(this.worker)return;this.worker=new root.Worker('/speech-worker.js',{type:'module'});
   this.worker.onmessage=event=>{
    const m=event.data;if(m.type==='progress'){if(this.phase==='loading')this.callbacks.status?.('loading',m.message);return;}
    if(!this.pending||m.id!==this.pending.id)return;
    const p=this.pending;this.pending=null;if(m.type==='error')p.reject(new Error('model-load'));else p.resolve(m);
   };
   this.worker.onerror=()=>{this.pending?.reject(new Error('model-load'));this.pending=null;this.worker?.terminate();this.worker=null;this.workerReady=false;};
  }
  requestWorker(type,payload={},transfer=[]){
   this.ensureWorker();return new Promise((resolve,reject)=>{
    const id=String(Date.now())+'-'+Math.random();const timeout=setTimeout(()=>{if(this.pending?.id===id){this.pending=null;this.worker?.terminate();this.worker=null;this.workerReady=false;reject(new Error('model-load'));}},180000);
    this.pending={id,resolve:v=>{clearTimeout(timeout);resolve(v);},reject:e=>{clearTimeout(timeout);reject(e);}};this.worker.postMessage({id,type,...payload},transfer);
   });
  }
  async startLocal(lang,generation){
   this.status('loading','Preparing private voice recognition. First use downloads the speech model; later uses are faster.');
   if(!this.workerReady){
    const stream=await root.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}});
    stream.getTracks().forEach(t=>t.stop());if(generation!==this.generation)return;
    await this.requestWorker('load');this.workerReady=true;
   }
   if(generation!==this.generation)return;
   const recordingStream=await root.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}});
   if(generation!==this.generation){recordingStream.getTracks().forEach(t=>t.stop());return;}
   const Context=root.AudioContext||root.webkitAudioContext,context=new Context();
   const r={stream:recordingStream,context,chunks:[],samples:0,heard:false,firstSound:0,lastSound:0,lang,generation,options:this.options||{}};this.recording=r;
   await context.audioWorklet.addModule('/audio-capture.js');if(generation!==this.generation)return;
   const node=new root.AudioWorkletNode(context,'vaani-capture');r.node=node;r.source=context.createMediaStreamSource(recordingStream);
   node.port.onmessage=event=>{
    if(this.recording!==r)return;const data=event.data;r.chunks.push(data);r.samples+=data.length;let power=0;for(const value of data)power+=value*value;
    const seconds=r.samples/context.sampleRate;if(Math.sqrt(power/data.length)>.012){if(!r.heard)r.firstSound=seconds;r.heard=true;r.lastSound=seconds;}
    if((r.heard&&seconds-r.lastSound>1.2&&seconds>1.5)||seconds>=18)this.finishRecording();
   };
   r.source.connect(node);node.connect(context.destination);await context.resume();if(generation!==this.generation)return;
   this.status('listening','Listening — speak now. Tap the microphone again when finished.');this.timer=setTimeout(()=>this.finishRecording(),20000);
  }
  async finishRecording(){
   const r=this.recording;if(!r)return;clearTimeout(this.timer);this.release();const generation=r.generation;
   try{
    if(!r.heard||r.samples<r.context.sampleRate*.3)throw new Error('no-speech');
    const pcm=new Float32Array(r.samples);let offset=0;for(const chunk of r.chunks){pcm.set(chunk,offset);offset+=chunk.length;}
    const start=Math.max(0,Math.floor((r.firstSound-.2)*r.context.sampleRate)),end=Math.min(pcm.length,Math.ceil((r.lastSound+.25)*r.context.sampleRate));
    const audio=resampleAudio(pcm.subarray(start,end),r.context.sampleRate);this.status('processing','Understanding your recording…');
    const result=await this.requestWorker('transcribe',{audio,lang:r.lang,...r.options},[audio.buffer]);if(generation!==this.generation)return;
    this.status('idle');const text=result.text.trim();if(!text)throw new Error('no-speech');this.callbacks.transcript?.(text);this.callbacks.result?.(text,{language:result.language,textLanguage:result.textLanguage||result.language,confidence:result.confidence,english:result.english||text,processingMs:result.processingMs});
   }catch(error){this.fail(error,generation);}
  }
 }
 root.VaaniVoice=VaaniVoice;root.vaaniResampleAudio=resampleAudio;
})(globalThis);
