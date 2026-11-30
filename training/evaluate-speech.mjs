import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const folder=path.resolve('.data');
await mkdir(path.join(folder,'evaluation6'),{recursive:true});
for(const file of ['transformers.min.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm']){
 const local=path.join(folder,file==='transformers.min.js'?'transformers-bundle.mjs':file);
 try{await readFile(local);}catch{const r=await fetch('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/'+file);if(!r.ok)throw Error('Runtime download: '+r.status);await writeFile(local,new Uint8Array(await r.arrayBuffer()));}
}

const clips=[];
for(const config of ['en_us','hi_in','te_in']){
 const r=await fetch('https://datasets-server.huggingface.co/rows?dataset=google%2Ffleurs&config='+config+'&split=validation&offset=1&length=3');
 if(!r.ok)throw Error('Dataset metadata: '+r.status);const data=await r.json();
 for(const {row,row_idx} of data.rows){const file=path.join(folder,'evaluation6',config+'-'+row_idx+'.wav');try{await readFile(file);}catch{const audio=await fetch(row.audio[0].src);if(!audio.ok)throw Error('Audio download: '+audio.status);await writeFile(file,new Uint8Array(await audio.arrayBuffer()));}clips.push({language:config.slice(0,2),file,reference:row.transcription,id:config+':validation:'+row_idx,gender:row.gender});}
}
console.log('Downloaded nine public validation recordings; these are evaluation-only.');
const savedProcess=globalThis.process;globalThis.process=undefined;globalThis.self=globalThis;
Object.defineProperty(globalThis,'constructor',{value:{name:'DedicatedWorkerGlobalScope'}});
const lib=await import(pathToFileURL(path.join(folder,'transformers-bundle.mjs')));
const {env,pipeline,Tensor}=lib;env.allowLocalModels=false;env.useFSCache=false;env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;
env.backends.onnx.wasm.wasmBinary=new Uint8Array(await readFile(path.join(folder,'ort-wasm-simd-threaded.jsep.wasm')));env.backends.onnx.wasm.wasmPaths=pathToFileURL(folder+path.sep).href;
const {runSpeech}=await import(pathToFileURL(path.resolve('speech-runtime.js')));
function decode(wav){const b=wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength),v=new DataView(b);let p=12,bits=0,format=0,channels=0,rate=0;while(p+8<v.byteLength){const name=String.fromCharCode(...new Uint8Array(b,p,4)),size=v.getUint32(p+4,true);if(name==='fmt '){format=v.getUint16(p+8,true);channels=v.getUint16(p+10,true);rate=v.getUint32(p+12,true);bits=v.getUint16(p+22,true);}if(name==='data'){const audio=new Float32Array(size/(bits/8)/channels);for(let i=0;i<audio.length;i++)audio[i]=format===3?v.getFloat32(p+8+i*4*channels,true):v.getInt16(p+8+i*2*channels,true)/32768;if(rate!==16000)throw Error('Sample rate');return audio;}p+=8+size+(size%2);}}
const model=await pipeline('automatic-speech-recognition','Xenova/whisper-base',{device:'wasm',dtype:'q8'}),results=[];
for(const clip of clips){const result=await runSpeech(model,decode(await readFile(clip.file)),Tensor,{stoppingCriteria:[new lib.InterruptableStoppingCriteria()]});const row={source:clip.id,expectedLanguage:clip.language,detectedLanguage:result.language,languageCorrect:result.language===clip.language,gender:clip.gender,processingMs:result.processingMs,interpretation:result.text,reference:clip.reference};results.push(row);console.log(JSON.stringify({source:row.source,detected:row.detectedLanguage,languageCorrect:row.languageCorrect,characters:row.interpretation.length,ms:row.processingMs}));}
await model.dispose();globalThis.process=savedProcess;
await writeFile('training/speech-evaluation-rerun.json',JSON.stringify({source:'Google FLEURS validation, CC-BY-4.0',weightsFineTuned:false,results},null,2));
console.log('Evaluation saved. Language identification is not word accuracy.');
