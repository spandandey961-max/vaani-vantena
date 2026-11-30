// Whisper's first decoder step identifies the spoken language before transcription.
// This avoids the pinned pipeline's English fallback when language is unspecified.
export async function identifyLanguage(recognizer,audio,Tensor,preparedFeatures=null){
 const features=preparedFeatures||await recognizer.processor(audio);
 const config=recognizer.model.generation_config;
 if(!config?.lang_to_id)throw new Error('Language identification is unavailable for this model.');
 const decoder=new Tensor('int64',BigInt64Array.from([BigInt(config.decoder_start_token_id)]),[1,1]);
 let outputs;
 try{
  outputs=await recognizer.model({...features,decoder_input_ids:decoder});
  const logits=outputs.logits,offset=logits.data.length-logits.dims.at(-1);
  const languages=Object.entries(config.lang_to_id).map(([token,id])=>({language:token.replace(/^<\||\|>$/g,''),score:Number(logits.data[offset+id])})).filter(x=>Number.isFinite(x.score)).sort((a,b)=>b.score-a.score);
  if(!languages.length)throw new Error('No language predictions were returned.');
  const best=languages[0],total=languages.reduce((sum,x)=>sum+Math.exp(x.score-best.score),0);
  return {language:best.language,confidence:1/total};
 }finally{
  const tensors=new Set([decoder,...(preparedFeatures?[]:Object.values(features)),...Object.values(outputs||{})]);
  for(const tensor of tensors)tensor?.dispose?.();
 }
}
