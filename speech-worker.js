import {pipeline,env,Tensor,InterruptableStoppingCriteria} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
import {runSpeech} from './speech-runtime.js';
env.allowLocalModels=false;
env.backends.onnx.wasm.numThreads=1;
env.backends.onnx.wasm.proxy=false;
let transcriber=null;
let queue=Promise.resolve(),activeId=null;
const interrupted=new InterruptableStoppingCriteria(),cancelled=new Set();
self.onmessage=event=>{
 const message=event.data;
 if(message.type==='cancel'){cancelled.add(message.id);if(activeId===message.id)interrupted.interrupt();return;}
 queue=queue.then(()=>handle(message)).catch(()=>{});
};
async function handle(message){
 const {id,type,audio,purpose,target}=message;
 if(cancelled.has(id)){cancelled.delete(id);return;}
 activeId=id;interrupted.reset();
 try{
  if(!transcriber)transcriber=await pipeline('automatic-speech-recognition','Xenova/whisper-base',{
   device:'wasm',dtype:'q8',progress_callback:p=>{if(p.status==='progress')self.postMessage({type:'progress',message:'Preparing voice recognition: '+Math.round(p.progress||0)+'% of '+p.file});}
  });
  if(type==='load'){self.postMessage({id,type:'ready'});return;}
  if(cancelled.has(id))return;
  const result=await runSpeech(transcriber,audio,Tensor,{purpose,target,stoppingCriteria:[interrupted]});
  if(!cancelled.has(id))self.postMessage({id,type:'result',...result});
 }catch(error){self.postMessage({id,type:'error'});}finally{activeId=null;cancelled.delete(id);}
}
