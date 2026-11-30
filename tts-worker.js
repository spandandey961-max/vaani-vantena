import * as lib from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
import {createLocalVoice,LOCAL_VOICES} from './tts-engine.js';
import {normalizeSpeechText} from './speech-numbers.js';
lib.env.allowLocalModels=false;lib.env.backends.onnx.wasm.numThreads=1;lib.env.backends.onnx.wasm.proxy=false;
let voice=null,language=null,queue=Promise.resolve();
self.onmessage=event=>{queue=queue.then(()=>synthesize(event.data)).catch(()=>{});};
async function synthesize({id,text,lang}){
 try{
  if(!voice||language!==lang){await voice?.dispose();voice=null;language=lang;self.postMessage({id,type:'progress',message:'Preparing the '+LOCAL_VOICES[lang]?.name+' voice. First use downloads voice files.'});voice=await createLocalVoice(lib,lang,p=>{if(p.status==='progress')self.postMessage({id,type:'progress',message:'Preparing '+LOCAL_VOICES[lang].name+' voice: '+Math.round(p.progress||0)+'%'});});}
  const result=await voice.synthesize(normalizeSpeechText(text,lang));self.postMessage({id,type:'audio',audio:result.audio,sampleRate:result.sampling_rate},[result.audio.buffer]);
 }catch{self.postMessage({id,type:'error'});}
}
