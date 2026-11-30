import http from 'node:http';
import {readFile,writeFile,mkdir,unlink,readdir,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {api} from './api.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const dataDir=path.join(root,'.data');
await mkdir(dataDir,{recursive:true});
const file=key=>path.join(dataDir,encodeURIComponent(key)+'.json');
let writes=Promise.resolve();
const hash=value=>createHash('sha256').update(value).digest('hex');
const bucket={
 async get(key){try{const value=await readFile(file(key),'utf8');return {text:async()=>value,etag:hash(value)};}catch(e){if(e.code==='ENOENT')return null;throw e;}},
 async put(key,value,options={}){
   const operation=writes.then(async()=>{
    const current=await bucket.get(key),condition=options.onlyIf;
    if(condition?.etagMatches&&current?.etag!==condition.etagMatches)return null;
    if(condition?.etagDoesNotMatch==='*'&&current)return null;
    const temp=file(key)+'.tmp';await writeFile(temp,value);await rename(temp,file(key));return {etag:hash(value)};
   });
   writes=operation.catch(()=>{});return operation;
 },
 async delete(key){await unlink(file(key)).catch(e=>{if(e.code!=='ENOENT')throw e;});},
 async list({prefix='',limit=1000,cursor}={}){const names=(await readdir(dataDir)).map(f=>decodeURIComponent(f.replace(/\.json$/,''))).filter(f=>f.startsWith(prefix)).sort();const start=cursor?Number(cursor):0;return {objects:names.slice(start,start+limit).map(key=>({key})),truncated:start+limit<names.length,cursor:String(start+limit)};}
};
const files={"/linear-intent.js":["linear-intent.js","text/javascript; charset=utf-8"],"/intent-engine.js":["intent-engine.js","text/javascript; charset=utf-8"],"/intent-model.js":["intent-model.js","text/javascript; charset=utf-8"],"/places.js":["places.js","text/javascript; charset=utf-8"],"/task-replies.js":["task-replies.js","text/javascript; charset=utf-8"],'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/logo.png':['logo.png','image/png'],'/venues.js':['venues.js','text/javascript; charset=utf-8'],'/travel.mjs':['travel.mjs','text/javascript; charset=utf-8'],'/catalog.js':['catalog.js','text/javascript; charset=utf-8'],'/maps-links.js':['maps-links.js','text/javascript; charset=utf-8'],'/google-maps-view.js':['google-maps-view.js','text/javascript; charset=utf-8'],'/speech-runtime.js':['speech-runtime.js','text/javascript; charset=utf-8'],'/speech-language.js':['speech-language.js','text/javascript; charset=utf-8'],'/studio.css':['studio.css','text/css; charset=utf-8'],'/experience.css':['experience.css','text/css; charset=utf-8'],'/speech-worker.js':['speech-worker.js','text/javascript; charset=utf-8'],'/audio-capture.js':['audio-capture.js','text/javascript; charset=utf-8'],'/voice-output.js':['voice-output.js','text/javascript; charset=utf-8'],'/tts-worker.js':['tts-worker.js','text/javascript; charset=utf-8'],'/tts-engine.js':['tts-engine.js','text/javascript; charset=utf-8'],'/speech-numbers.js':['speech-numbers.js','text/javascript; charset=utf-8'],'/voice.js':['voice.js','text/javascript; charset=utf-8'],'/qr.js':['qr.js','text/javascript; charset=utf-8'],'/sw.js':['sw.js','text/javascript; charset=utf-8']};
const port=Number(process.env.PORT)||4317;
const server=http.createServer(async(req,res)=>{
 try{
 const protoHeader=String(req.headers['x-forwarded-proto']||'').split(',')[0].trim().toLowerCase();
 const proto=protoHeader==='https'?'https':'http';
 const host=String(req.headers['x-forwarded-host']||req.headers.host||'localhost:'+port).split(',')[0].trim();
 const url=new URL(req.url,`${proto}://${host}`);let response;
 if(url.pathname.startsWith('/api/')){
  const maxBytes=url.pathname==='/api/ai/speech'?4000000:16000;
  const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>maxBytes){res.writeHead(413);res.end('Request too large');return;}chunks.push(chunk);}
  const request=new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
  response=await api(request,{BUCKET:bucket,STAFF_PIN:process.env.STAFF_PIN,TRAVEL_FEED_URL:process.env.TRAVEL_FEED_URL,TRAVEL_FEED_KEY:process.env.TRAVEL_FEED_KEY,GOOGLE_MAPS_API_KEY:process.env.GOOGLE_MAPS_API_KEY||process.env.VITE_GOOGLE_MAPS_API_KEY,GEMINI_API_KEY:process.env.GEMINI_API_KEY});
 }else{
  const asset=files[url.pathname];
  response=asset?new Response(await readFile(path.join(root,asset[0])),{headers:{'content-type':asset[1],'cache-control':'no-cache'}}):new Response('Not found',{status:404});
 }
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){console.error('Request failed:',e.message);res.writeHead(500,{'content-type':'application/json'});res.end(JSON.stringify({error:'Server request failed. Please retry.'}));}
});
server.listen(port,()=>{
 console.log('Vaani Vantena is running at http://localhost:'+port);
 for(const values of Object.values(os.networkInterfaces()))for(const v of values||[])if(v.family==='IPv4'&&!v.internal)console.log('Phone on same Wi-Fi: http://'+v.address+':'+port);
});
