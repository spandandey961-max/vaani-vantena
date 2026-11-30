import {identifyLanguage} from './speech-language.js';
// Reuse preprocessing and produce only the interpretation needed for this task.
export async function runSpeech(recognizer,audio,Tensor,{purpose='command',target='en',stoppingCriteria=null}={}){
 const started=performance.now(),features=await recognizer.processor(audio);
 try{
  const detected=await identifyLanguage(recognizer,audio,Tensor,features);
  const native=(purpose==='translation'||purpose==='conversation')&&target===detected.language;
  const task=detected.language==='en'||native?'transcribe':'translate';
  const tokens=await recognizer.model.generate({...features,language:detected.language,task,return_timestamps:false,max_new_tokens:96,...(stoppingCriteria?{stopping_criteria:stoppingCriteria}:{})});
  try{
   const text=recognizer.tokenizer.batch_decode(tokens,{skip_special_tokens:true})[0]?.trim()||'';
   return {text,english:task==='translate'||detected.language==='en'?text:null,language:detected.language,textLanguage:task==='translate'?'en':detected.language,confidence:detected.confidence,processingMs:Math.round(performance.now()-started),decodePasses:1};
  }finally{tokens?.dispose?.();}
 }finally{for(const tensor of Object.values(features))tensor?.dispose?.();}
}
