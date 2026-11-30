export const LOCAL_VOICES={hi:{model:'Xenova/mms-tts-hin',name:'Hindi'},te:{model:'naklitechie/mms-tts-te-ONNX',name:'Telugu'}};
export function vitsTokenizerData(vocab,config){
 const chars=Object.keys(vocab).filter(c=>c!==config.unk_token),escaped=chars.join('').replace(/[\\\]\-^]/g,'\\$&');
 return {version:'1.0',truncation:null,padding:null,added_tokens:[{id:vocab[config.unk_token],content:config.unk_token,single_word:false,lstrip:false,rstrip:false,normalized:false,special:true}],normalizer:{type:'Sequence',normalizers:[{type:'Lowercase'},{type:'Replace',pattern:{Regex:'[^'+escaped+']'},content:''},{type:'Strip',strip_left:true,strip_right:true},{type:'Replace',pattern:{Regex:'(?=.)|(?<!^)$'},content:config.pad_token}]},pre_tokenizer:{type:'Split',pattern:{Regex:''},behavior:'Isolated',invert:false},post_processor:null,decoder:null,model:{vocab}};
}
export async function createLocalVoice(lib,language,progress){
 const spec=LOCAL_VOICES[language];if(!spec)throw new Error('No local voice for this language.');
 if(language==='hi'){
  const pipeline=await lib.pipeline('text-to-speech',spec.model,{device:'wasm',dtype:'q8',progress_callback:progress});
  return {synthesize:async text=>pipeline(text),dispose:()=>pipeline.dispose()};
 }
 const base='https://huggingface.co/'+spec.model+'/resolve/main/';
 const [config,vocab]=await Promise.all(['tokenizer_config.json','vocab.json'].map(async file=>{const r=await fetch(base+file);if(!r.ok)throw new Error('Voice metadata unavailable.');return r.json();}));
 const tokenizer=new lib.VitsTokenizer(vitsTokenizerData(vocab,config),config);
 const model=await lib.VitsModel.from_pretrained(spec.model,{subfolder:'.',device:'wasm',dtype:'fp32',progress_callback:progress});
 return {synthesize:async text=>{const inputs=tokenizer(text);try{const output=await model(inputs);const tensor=output.waveform;const audio=new Float32Array(tensor.data);for(const value of Object.values(output))value?.dispose?.();return {audio,sampling_rate:model.config.sampling_rate||16000};}finally{for(const value of Object.values(inputs))value?.dispose?.();}},dispose:()=>model.dispose()};
}
