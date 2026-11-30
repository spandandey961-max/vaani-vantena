import {searchTravel} from './travel.mjs';
import {nearbyPlaces,walkingRoute,computeRouteSummary,reverseGeocode,getMapsApiKey} from './maps.mjs';
import {transcribeSpeech,assistUser,synthesizeSpeech} from './ai.mjs';
import {EXTRA_PRODUCTS,mergeCatalog} from './catalog.js';
export const seed = {
  updatedAt: new Date().toISOString(), source: 'Vaani Vantena demonstration records',
  destinations: [
    {id:'river', en:'River Hostel', hi:'रिवर हॉस्टल', te:'రివర్ హాస్టల్', landmark:'Near Market Road', aliases:['river','hostel','रिवर','రివర్']},
    {id:'river-east', en:'River Hostel East', hi:'रिवर हॉस्टल ईस्ट', te:'రివర్ హాస్టల్ ఈస్ట్', landmark:'East Gate Road', aliases:['river','hostel','रिवर','రివర్','east','ईस्ट','ఈస్ట్']},
    {id:'guntur', en:'Guntur', hi:'गुंटूर', te:'గుంటూరు', landmark:'Central bus station', aliases:['guntur','guntoor','गुंटूर','గుంటూరు']},
  ],
  transport: [
    {id:'bus', mode:'Bus', label:'City bus 24', fare:30, wait:10, walk:400, luggage:'Limited luggage space', bay:'Bay 4', steps:['Face the enquiry desk.','Follow the blue bay signs for 300 metres.','Turn left at drinking water. Bay 4 is 100 metres ahead.']},
    {id:'auto', mode:'Auto', label:'Terminal auto stand', fare:150, wait:5, walk:100, luggage:'Ask driver to confirm space', bay:'Exit A · Auto stand', steps:['Walk towards Exit A.','The auto queue is 100 metres outside.','Confirm destination and fare with the driver.']},
    {id:'cab', mode:'Cab', label:'Cab pickup', fare:220, wait:8, walk:50, luggage:'Two bags fit in demo vehicle', bay:'Exit B · Pickup zone', steps:['Walk 50 metres to Exit B.','Wait in the marked pickup zone.','Match vehicle and driver details in the provider app.']},
    {id:'train', mode:'Train', label:'Demo passenger 07024', fare:40, wait:20, walk:250, luggage:'Carry-on space subject to availability', bay:'Platform 2 · Demo assignment', steps:['Follow the footbridge signs.','Use the lift or footbridge to Platform 2.','Verify the actual platform on the station display.']}
  ],
  products: [
    {id:'fresh',name:'Fresh Wash Liquid · 1 litre',hi:'फ्रेश वॉश लिक्विड',te:'ఫ్రెష్ వాష్ లిక్విడ్',price:145,stock:12,aisle:'Aisle 6',color:'#4eaf9b',category:'washing'},
    {id:'gentle',name:'Gentle Wash Liquid · 500 ml',hi:'जेंटल वॉश लिक्विड',te:'జెంటిల్ వాష్ లిక్విడ్',price:180,stock:5,aisle:'Aisle 6',color:'#d6aa5b',category:'washing'},
    {id:'bright',name:'Bright Wash Liquid · 1 litre',hi:'ब्राइट वॉश लिक्विड',te:'బ్రైట్ వాష్ లిక్విడ్',price:190,stock:0,aisle:'Aisle 7',color:'#8297c4',category:'washing'},
    {id:'charger',name:'USB charging cable',hi:'यूएसबी चार्जिंग केबल',te:'యూఎస్బీ ఛార్జింగ్ కేబుల్',price:199,stock:4,aisle:'Aisle 2',color:'#b5a2b8',category:'charger'}
  ],
  facilities:[
    {id:'water',name:'Drinking water',hi:'पीने का पानी',te:'తాగునీరు',place:'Beside Bay 4 / supermarket entrance',distance:60},
    {id:'toilet',name:'Accessible toilets',hi:'शौचालय',te:'మరుగుదొడ్లు',place:'Beside the information desk',distance:90},
    {id:'stall',name:'Essentials stall',hi:'ज़रूरी सामान की दुकान',te:'అవసరాల దుకాణం',place:'Terminal entrance · chargers and bottled water',distance:30}
  ],
  providers:[{id:'helpdesk',name:'Visitor help desk',service:'Local directions and supported service enquiries',price:'No fee in demo',location:'Terminal entrance',available:'Demo hours 08:00–20:00'}]
};
seed.products.push(...EXTRA_PRODUCTS);seed.catalogVersion=2;
const json=(value,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}});
const fail=(message,status=400)=>json({error:message},status);
const keyOK=s=>/^[a-zA-Z0-9-]{16,80}$/.test(s);
async function read(env,key){const v=await env.BUCKET.get(key);return v?JSON.parse(await v.text()):null;}
async function write(env,key,value){await env.BUCKET.put(key,JSON.stringify(value));}
function allowedNumber(v,min,max){return typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;}
async function staff(request,env){
 const token=request.headers.get('authorization')?.replace('Bearer ','')||'';
 if(!keyOK(token))return false;
 const session=await read(env,'staff/'+token);
 return session&&session.expires>Date.now();
}
export async function api(request,env){
 const url=new URL(request.url), path=url.pathname;
 if(path==='/api/health'&&request.method==='GET')return json({app:'Vaani Vantena',release:'VV-7.0-trained-intent'});
 if(path==='/api/maps/config'&&request.method==='GET'){
  const key=getMapsApiKey(env);
  return json({enabled:Boolean(key),apiKey:key,mapId:'DEMO_MAP_ID',attributionId:'gmp_mcp_codeassist_v1_aistudio'});
 }
 if(!env.BUCKET)return fail('Shared storage is not configured.',503);
 const maxBytes=path==='/api/ai/speech'?4000000:16000;
 if(request.method!=='GET'){
   const origin=request.headers.get('origin');
   if(origin){
    let allowed=origin===url.origin;
    if(!allowed){
     try{
      const parsed=new URL(origin);
      const fwdHost=String(request.headers.get('x-forwarded-host')||'').split(',')[0].trim().toLowerCase();
      const targetHosts=new Set([url.host.toLowerCase(),fwdHost].filter(Boolean));
      allowed=targetHosts.has(parsed.host.toLowerCase())&&(parsed.protocol===url.protocol||(parsed.protocol==='https:'&&url.protocol==='http:'));
     }catch{allowed=false;}
    }
    if(!allowed)return fail('Origin not permitted.',403);
   }
   if(Number(request.headers.get('content-length'))>maxBytes)return fail('Request too large.',413);
 }
 let body={};
 if(['POST','PUT','DELETE'].includes(request.method)){
  try {const raw=await request.text();if(raw.length>maxBytes)return fail('Request too large.',413);body=raw?JSON.parse(raw):{};}catch{return fail('Invalid JSON.');}
 }
 if(path==='/api/data'&&request.method==='GET')return json(mergeCatalog(await read(env,'records'),seed));
 if(path==='/api/travel/search'&&request.method==='POST'){
  try{return json(await searchTravel(body,env));}catch(e){return fail(e.message);}
 }
 if(path==='/api/maps/nearby'&&request.method==='POST'){
  try{return json(await nearbyPlaces(body,env));}catch(e){return fail(e.message);}
 }
 if(path==='/api/maps/walk'&&request.method==='POST'){
  try{return json(await walkingRoute(body,env));}catch(e){return fail(e.message);}
 }
 if(path==='/api/maps/route'&&request.method==='POST'){
  try{return json(await computeRouteSummary(body,env));}catch(e){return fail(e.message);}
 }
 if(path==='/api/maps/reverse'&&request.method==='POST'){
  try{return json(await reverseGeocode(body,env));}catch(e){return fail(e.message);}
 }
 if(path==='/api/ai/speech'&&request.method==='POST'){
  try{return json(await transcribeSpeech(body,env));}catch(e){return fail(e.message,e.status||400);}
 }
 if(path==='/api/ai/assist'&&request.method==='POST'){
  try{const records=mergeCatalog(await read(env,'records'),seed);return json(await assistUser(body,env,records));}catch(e){return fail(e.message,e.status||400);}
 }
 if(path==='/api/ai/speak'&&request.method==='POST'){
  try{return json(await synthesizeSpeech(body,env));}catch(e){return fail(e.message,e.status||400);}
 }
 if(path==='/api/staff/login'&&request.method==='POST'){
   const address=request.headers.get('cf-connecting-ip')||'local';
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(address)))).map(b=>b.toString(16).padStart(2,'0')).join('');
   const lock=await read(env,'attempt/'+digest);
   if(lock&&lock.until>Date.now()&&lock.count>=5)return fail('Too many attempts. Try again in ten minutes.',429);
   if(body.pin!==(env.STAFF_PIN||'2611')){
      await write(env,'attempt/'+digest,{count:(lock?.until>Date.now()?lock.count:0)+1,until:Date.now()+600000});
      return fail('Incorrect staff PIN.',401);
   }
   const token=crypto.randomUUID();await write(env,'staff/'+token,{expires:Date.now()+3600000});
   return json({token,prototypeProtection:true});
 }
 if(path==='/api/staff/records'&&request.method==='PUT'){
  if(!await staff(request,env))return fail('Staff sign-in required.',401);
  const saved=await env.BUCKET.get('records');
   const records=saved?mergeCatalog(JSON.parse(await saved.text()),structuredClone(seed)):structuredClone(seed);
  if(body.version!==records.updatedAt)return fail('Records changed in another session. Refresh before saving.',409);
  if(body.kind==='transport'){
    const row=records.transport.find(x=>x.id===body.id);
    if(!row||!allowedNumber(body.fare,0,100000)||!allowedNumber(body.wait,0,1440)||typeof body.bay!=='string'||body.bay.length>100)return fail('Check fare, wait and boarding point.');
    Object.assign(row,{fare:body.fare,wait:body.wait,bay:body.bay});
  }else if(body.kind==='product'){
    const row=records.products.find(x=>x.id===body.id);
    if(!row||!allowedNumber(body.price,0,100000)||!Number.isInteger(body.stock)||body.stock<0||body.stock>10000||typeof body.aisle!=='string'||body.aisle.length>60)return fail('Check price, stock and aisle.');
    Object.assign(row,{price:body.price,stock:body.stock,aisle:body.aisle});
  }else return fail('Unknown record.');
  records.updatedAt=new Date().toISOString();
  const result=await env.BUCKET.put('records',JSON.stringify(records),{onlyIf:saved?.etag?{etagMatches:saved.etag}:{etagDoesNotMatch:'*'}});
  if(result===null)return fail('Another update arrived first. Refresh before saving.',409);
  return json(records);
 }
 if(path==='/api/journeys'&&request.method==='POST'){
   const data=await read(env,'records')||seed;
   if(!data.destinations.some(x=>x.id===body.destination)||!data.transport.some(x=>x.id===body.option)||!['en','hi','te'].includes(body.lang))return fail('Choose a destination and transport first.');
   const token=crypto.randomUUID(),expires=Date.now()+1800000;
   await write(env,'journey/'+token,{destination:body.destination,option:body.option,lang:body.lang,priority:['cost','wait','walk'].includes(body.priority)?body.priority:'cost',bags:Math.max(0,Math.min(10,Number(body.bags)||0)),expires});
   return json({token,expires,url:url.origin+'/?journey='+token},201);
 }
 if(path.startsWith('/api/journeys/')){
   const token=path.split('/').pop();if(!keyOK(token))return fail('Invalid journey link.',404);
   const k='journey/'+token,j=await read(env,k);
   if(!j)return fail('Journey was deleted or does not exist.',404);
   if(j.expires<Date.now()){await env.BUCKET.delete(k);return fail('This journey link has expired. Start a new journey.',410);}
   if(request.method==='GET')return json(j);
   if(request.method==='DELETE'){await env.BUCKET.delete(k);return json({deleted:true});}
 }
 if(path==='/api/metrics'&&request.method==='POST'){
   if(!['completed','correction','staff_help','started','failed'].includes(body.event))return fail('Unknown metric.');
   await write(env,'metric/'+crypto.randomUUID(),{event:body.event,task:['transport','shop','conversation'].includes(body.task)?body.task:'transport',lang:['en','hi','te'].includes(body.lang)?body.lang:'en',duration:Math.min(7200,Math.max(0,Number(body.duration)||0)),at:new Date().toISOString()});
   return json({saved:true});
 }
 if(path==='/api/metrics'&&request.method==='GET'){
   if(!await staff(request,env))return fail('Staff sign-in required.',401);
   const events=[];let cursor;
   do{const page=await env.BUCKET.list({prefix:'metric/',limit:500,cursor});for(const o of page.objects){const v=await read(env,o.key);if(v)events.push(v);}cursor=page.truncated?page.cursor:undefined;}while(cursor&&events.length<5000);
   return json(events);
 }
 if(path==='/api/translate'&&request.method==='POST'){
   const {text,from,to}=body;
   const supported=['en','hi','te','ta','kn','ml','mr','bn','gu','ur','pa','or','as','ne','si','es','fr','de','ar','ja','zh','ko','pt','ru','it','nl','tr','vi','id','th'];
   if(typeof text!=='string'||text.length>450||!supported.includes(from)||!supported.includes(to))return fail('Enter up to 450 characters in supported translation languages.');
   if(from===to)return json({text,provider:'Same language'});
   try{
    const endpoint=new URL('https://api.mymemory.translated.net/get');endpoint.searchParams.set('q',text);endpoint.searchParams.set('langpair',from+'|'+to);
    const response=await fetch(endpoint,{signal:AbortSignal.timeout(12000)});const data=await response.json();
    if(data.responseStatus!==200||!data.responseData?.translatedText)return fail('Translation service unavailable or quota reached. Please use staff help.',503);
    return json({text:data.responseData.translatedText,provider:'MyMemory',warning:'Machine translation. Confirm names and amounts with both speakers.'});
   }catch{return fail('Translation unavailable. Retry or ask staff for help.',503);}
 }
 return fail('Not found.',404);
}
