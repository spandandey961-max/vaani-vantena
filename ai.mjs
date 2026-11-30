import {GoogleGenAI,Type,ThinkingLevel} from '@google/genai';
import {isMapPoint} from './maps-links.js';
import {reverseGeocode,nearbyPlaces,computeRouteSummary} from './maps.mjs';
import {findDemoBuses,findDemoTrains,extractTrainNumber,DEMO_TRAINS} from './transit-demo.js';

const ALLOWED_AUDIO_MIMES=new Set(['audio/webm','audio/ogg','audio/mp4','audio/wav','audio/mpeg','audio/mp3','audio/x-wav','audio/aac']);
const SUPPORTED_LANGS=new Set(['en','hi','te']);
const LANG_NAMES={en:'English',hi:'Hindi',te:'Telugu'};

let cachedKey='';
let cachedClient=null;

function getAiClient(env={}){
 const apiKey=env.GEMINI_API_KEY||'';
 if(!apiKey)return null;
 if(cachedClient&&cachedKey===apiKey)return cachedClient;
 cachedKey=apiKey;
 cachedClient=new GoogleGenAI({
  apiKey,
  httpOptions:{headers:{'User-Agent':'aistudio-build'}}
 });
 return cachedClient;
}

export function detectThreeLanguage(text=''){
 const s=String(text||'').trim();
 if(!s)return 'en';
 if(/[\u0c00-\u0c7f]/.test(s))return 'te';
 if(/[\u0900-\u097f]/.test(s))return 'hi';
 if(/\b(?:naaku|naku|nenu|ikkada|akkada|ekkada|kavali|kaavali|vellali|velali|daggara|daggaralo|chupinchu|cheppandi|namaskaram|bussu|railu|dhara|entha|undi|unnayi)\b/i.test(s))return 'te';
 if(/\b(?:mujhe|mujhko|mera|meri|yahan|wahan|kahan|chahiye|chahie|jana|jaana|paas|nazdeek|dikhaiye|dikhao|batao|bataiye|namaste|kitna|rupaye|kiraya|madad|ki\s+bus|ki\s+buses|kaha\s+hai|chammach|paani)\b/i.test(s))return 'hi';
 return 'en';
}

function normalizeMimeType(raw=''){
 const base=String(raw||'').split(';')[0].trim().toLowerCase();
 if(!ALLOWED_AUDIO_MIMES.has(base))return '';
 return base==='audio/x-wav'?'audio/wav':base;
}

function mapGeminiError(error){
 const msg=String(error?.message||'AI service temporarily unavailable.');
 const status=Number(error?.status)||(/429|RESOURCE_EXHAUSTED/i.test(msg)?429:/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)?403:/400|INVALID_ARGUMENT/i.test(msg)?400:503);
 console.error('[Vaani AI]',status,msg.slice(0,220));
 return {status,message:status===429?'AI service is busy right now. Please try again in a moment.':status===403?'AI service configuration error. Please check the API key.':'AI service could not respond right now. Please retry.'};
}

async function withRetry(fn,retries=2){
 let lastError;
 for(let attempt=0;attempt<=retries;attempt++){
  try{return await fn();}catch(err){
   lastError=err;
   const status=Number(err?.status)||0;
   const retryable=!status||status===429||status>=500||/fetch|timeout|unavailable|overloaded/i.test(String(err?.message||''));
   if(!retryable||attempt===retries)throw err;
   await new Promise(r=>setTimeout(r,300*(attempt+1)));
  }
 }
 throw lastError;
}

function parseJsonSafely(raw=''){
 const trimmed=String(raw||'').trim();
 const cleaned=trimmed.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();
 return JSON.parse(cleaned||'{}');
}

async function generateWithFallback(ai,buildParams){
 const models=['gemini-4-hydrogen','gemini-3.1-flash-lite'];
 let lastErr;
 for(const model of models){
  try{
   return await withRetry(()=>ai.models.generateContent(buildParams(model)),1);
  }catch(err){
   lastErr=err;
   const status=Number(err?.status)||0;
   if(status===403)throw err;
  }
 }
 throw lastErr;
}

export async function transcribeSpeech(body,env={}){
 const ai=env.AI_CLIENT||getAiClient(env);
 if(!ai)return {ai:false,error:'AI speech service is not configured.'};
 const audioBase64=typeof body?.audioBase64==='string'?body.audioBase64.trim():'';
 const mimeType=normalizeMimeType(body?.mimeType);
 if(!audioBase64||audioBase64.length>3500000||!mimeType){
  throw new Error('Provide a valid audio clip (WebM, WAV, OGG, MP4, or MP3).');
 }
 const clientHint=typeof body?.clientTranscript==='string'&&body.clientTranscript.trim()
  ?` (Browser preview heard "${body.clientTranscript.trim().slice(0,120)}" with low confidence ${Number(body.clientConfidence||0).toFixed(2)} — trust ONLY the actual audio, especially if the speaker spoke Hindi or Telugu!)`:'';
 try{
  const response=await generateWithFallback(ai,(model)=>({
   model,
   contents:[
    {
     role:'user',
     parts:[
      {inlineData:{mimeType,data:audioBase64}},
      {text:'Listen to this audio carefully and transcribe the human voice accurately. The speaker is in India and may speak Hindi, Telugu, or English (including regional accents, Hinglish like "Guntur ki buses dikhaiye", Tenglish like "Naaku Hyderabad bus kavali", Indian city names like Hyderabad, Vijayawada, Guntur, Tirupati, train numbers like 01725, and supermarket items like shampoo, chips, biscuits, spoon, water).'+clientHint+' If there is ONLY silence, static, a pure beep/tone, or background noise with no intelligible human words, return empty strings for all fields. Otherwise return JSON: "transcript" (exact spoken words: Hindi in natural Devanagari script, Telugu in natural Telugu script, English in Latin script), "language" ("hi", "te", or "en"), and "english" (clear English meaning).'}
     ]
    }
   ],
   config:{
    ...(model==='gemini-4-hydrogen'?{thinkingConfig:{thinkingLevel:ThinkingLevel.LOW}}:{}),
    responseMimeType:'application/json',
    responseSchema:{
     type:Type.OBJECT,
     properties:{
      transcript:{type:Type.STRING,description:'Exact spoken words in native script (Devanagari for hi, Telugu for te, Latin for en), or empty string if silence'},
      language:{type:Type.STRING,description:'Detected spoken language: hi, te, or en'},
      english:{type:Type.STRING,description:'Clear English translation/meaning of what was said'}
     },
     required:['transcript','language','english']
    }
   }
  }));
  const parsed=parseJsonSafely(response.text);
  const transcript=String(parsed.transcript||'').trim().replace(/^["'`]+|["'`]+$/g,'').trim();
  if(!transcript)return {ai:true,transcript:'',language:'en',english:''};
  const language=SUPPORTED_LANGS.has(parsed.language)?parsed.language:detectThreeLanguage(transcript);
  const english=String(parsed.english||transcript).trim().slice(0,400);
  return {ai:true,transcript,language,textLanguage:language,english,confidence:0.96};
 }catch(error){
  const mapped=mapGeminiError(error);
  const err=new Error(mapped.message);err.status=mapped.status;throw err;
 }
}

function compactCatalog(records){
 const products=Array.isArray(records?.products)?records.products:[];
 return products.map(p=>`${p.id}|${p.category}|${p.name}|₹${p.price}|${p.aisle}|${p.stock>0?'in':'out'}`).join('\n');
}

function compactTrainsSummary(){
 return DEMO_TRAINS.map(t=>`${t.number}: ${t.name} (${t.from} -> ${t.to}, ${t.platform}, ${t.status}, loc: ${t.currentLocation})`).join('\n');
}

export async function assistUser(body,env={},records=null){
 const ai=env.AI_CLIENT||getAiClient(env);
 const text=typeof body?.text==='string'?body.text.trim().slice(0,600):'';
 if(!text)throw new Error('Enter or speak a request first.');
 if(!ai)return {ai:false};

 const point=isMapPoint(body?.location)?{latitude:body.location.latitude,longitude:body.location.longitude}:null;
 let locationLabel=typeof body?.locationLabel==='string'?body.locationLabel.trim().slice(0,140):'';
 let locationCity=typeof body?.locationCity==='string'?body.locationCity.trim().slice(0,80):'';
 let quotaExceeded=false;

 if(point&&!locationLabel){
  const geo=await reverseGeocode({point},env).catch(()=>null);
  if(geo?.quotaExceeded)quotaExceeded=true;
  if(geo?.connection==='connected'){locationLabel=geo.label;locationCity=geo.city||locationCity;}
 }

 const mode=body?.mode==='kiosk'?'kiosk':'mobile';
 const venuePlace=typeof body?.venuePlace==='string'?body.venuePlace.trim().slice(0,140):'';
 const venueType=typeof body?.venueType==='string'?body.venueType.trim().slice(0,40):'';
 const pickup=typeof body?.pickup==='string'?body.pickup.trim().slice(0,140):'';
 const effectiveOrigin=pickup||(mode==='kiosk'?venuePlace:locationLabel||(point?`${point.latitude.toFixed(4)}, ${point.longitude.toFixed(4)}`:''));
 const page=typeof body?.page==='string'?body.page.slice(0,30):'home';
 const localTime=typeof body?.localTime==='string'?body.localTime.slice(0,60):new Date().toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'});
 const hintedLang=SUPPORTED_LANGS.has(body?.spokenLanguage)?body.spokenLanguage:detectThreeLanguage(text);
 const explicitTrainNum=extractTrainNumber(text);

 const catalogSummary=compactCatalog(records);
 const trainSummary=compactTrainsSummary();

 const systemInstruction=[
  'You are Vaani Vantena, a super-responsive, compassionate AI travel, public-screen transit, supermarket, and multilingual communication assistant in India across Hindi, Telugu, and English.',
  'STRICT LANGUAGE RULE (TOP PRIORITY): Detect whether the user spoke/wrote Hindi ("hi", including Hinglish like "Guntur ki buses dikhaiye" or "Mujhe Hyderabad jana hai"), Telugu ("te", including Tenglish like "Naaku Guntur bus kavali"), or English ("en"). Write "reply" and "tip" STRICTLY in that EXACT same language ONLY: Hindi in pure natural Devanagari script, Telugu in pure natural Telugu script, English in clear simple English. NEVER reply in English if the user spoke Hindi or Telugu!',
  'SITUATIONAL & LOCATION AWARENESS: Always factor in the user\'s actual location/position, mode (mobile vs public screen), venueType (bus-terminal, bus-stop, railway, supermarket), time of day, and urgency.',
  'TRUTHFULNESS & DEMO DATA: Mention clearly when bus schedules, train updates, or supermarket stock are demo records. For supermarket items, ONLY reference products, prices, aisles, and stock from the provided Store Catalogue. Match any everyday item (shampoo, chips, biscuits, spoon, water, snacks, kitchenware, first-aid, groceries, etc.) to exact product IDs in matchedProductIds!',
  'ACTION ROUTING:',
  '- "train_status": user asks about a specific train number (like "01725", "12727", "where is train 01725") OR asks for live train status/platform updates. Set trainNumber (e.g. "01725") and destination if mentioned. Answer with the demo train status, platform, and current location in the user\'s exact language.',
  '- "travel": user wants buses, trains, cabs, autos, or to travel to a place (e.g. "I want to see buses", "Guntur ki buses dikhaiye", "मुझे हैदराबाद जाना है"). Set destination to a clean English city/place name (or empty string if they just said "show me buses" without a destination). Set travelMode strictly: "bus" if they asked for buses, "train" if trains, "cab" if cab/taxi, "auto" if auto, else "all". Set focusedMode=true whenever they asked for a specific mode (like ONLY buses or ONLY trains)!',
  '- "shop": user wants ANY supermarket item (shampoo, chips, biscuits, spoon, water, snacks, detergent, milk, balm, etc.) or describes what they need. Set shopQuery (English search term), matchedProductIds (array of up to 4 exact matching product IDs from the Store Catalogue), and budget (number or 0).',
  '- "nearby": user asks for a nearby supermarket, pharmacy, hospital, restaurant, bus stop, or railway station. Set nearbyCategory ("supermarket"|"pharmacy"|"hospital"|"restaurant"|"bus"|"railway").',
  '- "facility": user asks for drinking water, toilets/restrooms, or essentials stall inside a terminal/store. Set facilityId ("water"|"toilet"|"stall").',
  '- "talk": user wants help speaking with an auto driver, shop staff, or local helper. Set talkContext ("driver"|"shop"|"helper").',
  '- "translate": user explicitly asks to translate words/phrases into another language. Set translateTarget and translateText.',
  '- "location_info": user asks where they are or wants to set their starting place.',
  '- "advice": any other situational travel/safety/practical question.'
 ].join('\n');

 const contextBlock=[
  `User message: ${text}`,
  `Detected language hint: ${LANG_NAMES[hintedLang]||'English'} (${hintedLang})`,
  explicitTrainNum?`Detected train number in query: ${explicitTrainNum}`:'',
  `Mode: ${mode}`,
  venueType&&mode==='kiosk'?`Public screen venue type: ${venueType}`:'',
  `Current screen: ${page}`,
  `Local time: ${localTime}`,
  `Current position: ${effectiveOrigin||'Not shared yet'}${locationCity?` (City: ${locationCity})`:''}${point?` [GPS: ${point.latitude.toFixed(4)}, ${point.longitude.toFixed(4)}]`:''}`,
  venuePlace&&mode==='kiosk'?`Public screen location: ${venuePlace}`:'',
  body?.activeDestination?`Active destination: ${String(body.activeDestination).slice(0,120)}`:'',
  body?.activeProduct?`Active supermarket item: ${String(body.activeProduct).slice(0,120)}`:'',
  `Demo Trains Schedule:\n${trainSummary}`,
  `Demo Store Catalogue (id|cat|name|price|aisle|stock):\n${catalogSummary}`
 ].filter(Boolean).join('\n');

 try{
  const response=await generateWithFallback(ai,(model)=>({
   model,
   contents:contextBlock,
   config:{
    systemInstruction,
    ...(model==='gemini-4-hydrogen'?{thinkingConfig:{thinkingLevel:ThinkingLevel.LOW}}:{}),
    responseMimeType:'application/json',
    responseSchema:{
     type:Type.OBJECT,
     properties:{
      language:{type:Type.STRING,description:'Detected user language: hi, te, or en'},
      englishInterpretation:{type:Type.STRING,description:'Concise English meaning of the user request'},
      action:{type:Type.STRING,description:'One of: travel, train_status, nearby, shop, facility, talk, translate, location_info, advice'},
      origin:{type:Type.STRING,description:'Explicitly stated starting place, else empty string'},
      destination:{type:Type.STRING,description:'Canonical destination name in English if mentioned, else empty string'},
      travelMode:{type:Type.STRING,description:'all, cab, bus, train, or auto'},
      focusedMode:{type:Type.BOOLEAN,description:'True when user specifically asked for only one mode like buses only or trains only'},
      trainNumber:{type:Type.STRING,description:'Train number like 01725 if mentioned, else empty string'},
      nearbyCategory:{type:Type.STRING,description:'supermarket, pharmacy, hospital, restaurant, bus, railway, or empty string'},
      shopQuery:{type:Type.STRING,description:'English item name or description if action is shop, else empty string'},
      matchedProductIds:{type:Type.ARRAY,items:{type:Type.STRING},description:'Up to 4 exact product IDs from the Store Catalogue when action is shop'},
      budget:{type:Type.NUMBER,description:'Maximum price in rupees if stated, else 0'},
      facilityId:{type:Type.STRING,description:'water, toilet, stall, or empty string'},
      talkContext:{type:Type.STRING,description:'driver, shop, helper, or empty string'},
      translateTarget:{type:Type.STRING,description:'Target language ISO code if action is translate, else empty string'},
      translateText:{type:Type.STRING,description:'Text to translate if action is translate, else empty string'},
      reply:{type:Type.STRING,description:'Natural, concise spoken reply STRICTLY in the detected language (hi/te/en)'},
      tip:{type:Type.STRING,description:'Optional short helpful tip strictly in the same detected language, or empty string'}
     },
     required:['language','englishInterpretation','action','reply']
    }
   }
  }));

  const parsed=parseJsonSafely(response.text);
  const language=SUPPORTED_LANGS.has(parsed.language)?parsed.language:hintedLang;
  const validActions=['travel','train_status','nearby','shop','facility','talk','translate','location_info','advice'];
  let action=validActions.includes(parsed.action)?parsed.action:'advice';
  const trainNumber=String(parsed.trainNumber||explicitTrainNum||'').trim().slice(0,10);
  if(trainNumber&&action==='advice')action='train_status';

  const validProductIds=new Set((records?.products||[]).map(p=>p.id));
  const matchedProductIds=Array.isArray(parsed.matchedProductIds)?parsed.matchedProductIds.filter(id=>validProductIds.has(id)).slice(0,4):[];

  const travelMode=['all','cab','bus','train','auto'].includes(parsed.travelMode)?parsed.travelMode:(action==='train_status'?'train':'all');
  const focusedMode=Boolean(parsed.focusedMode)||travelMode==='bus'||travelMode==='train';

  const result={
   ai:true,
   language,
   englishInterpretation:String(parsed.englishInterpretation||text).slice(0,300),
   action,
   origin:String(parsed.origin||'').trim().slice(0,140),
   destination:String(parsed.destination||'').trim().slice(0,160),
   travelMode,
   focusedMode,
   trainNumber,
   nearbyCategory:['supermarket','pharmacy','hospital','restaurant','bus','railway'].includes(parsed.nearbyCategory)?parsed.nearbyCategory:'',
   shopQuery:String(parsed.shopQuery||'').trim().slice(0,160),
   matchedProductIds,
   budget:Number.isFinite(Number(parsed.budget))&&Number(parsed.budget)>0?Math.min(100000,Math.round(Number(parsed.budget))):null,
   facilityId:['water','toilet','stall'].includes(parsed.facilityId)?parsed.facilityId:'',
   talkContext:['driver','shop','helper'].includes(parsed.talkContext)?parsed.talkContext:'',
   translateTarget:String(parsed.translateTarget||'').trim().slice(0,10),
   translateText:String(parsed.translateText||'').trim().slice(0,450),
   reply:String(parsed.reply||'').trim().slice(0,500),
   tip:String(parsed.tip||'').trim().slice(0,220),
   locationLabel,
   locationCity,
   quotaExceeded,
   routeSummary:null,
   nearbyResult:null,
   demoBuses:[],
   demoTrains:[],
   trainStatus:null
  };

  if(action==='train_status'||travelMode==='train'||(mode==='kiosk'&&action==='travel'&&result.destination)){
   const trainData=findDemoTrains(trainNumber||result.destination);
   result.trainStatus=trainData.exact||null;
   result.demoTrains=trainData.list||[];
  }

  if(action==='travel'&&(travelMode==='bus'||travelMode==='all')){
   result.demoBuses=findDemoBuses(result.destination,effectiveOrigin);
  }

  if(action==='travel'&&result.destination&&(result.origin||effectiveOrigin||point)){
   const routeOrigin=result.origin||(point&&mode==='mobile'&&!pickup?point:effectiveOrigin);
   if(routeOrigin){
    const routeMode=result.travelMode==='bus'||result.travelMode==='train'?'TRANSIT':'DRIVE';
    const summary=await computeRouteSummary({origin:routeOrigin,destination:result.destination,mode:routeMode},env).catch(()=>null);
    if(summary?.quotaExceeded)result.quotaExceeded=true;
    if(summary?.connection==='connected')result.routeSummary=summary;
   }
  }

  if(action==='nearby'&&result.nearbyCategory&&point){
   const nearby=await nearbyPlaces({point,origin:effectiveOrigin,category:result.nearbyCategory},env).catch(()=>null);
   if(nearby?.quotaExceeded)result.quotaExceeded=true;
   if(nearby)result.nearbyResult=nearby;
  }

  return result;
 }catch(error){
  const mapped=mapGeminiError(error);
  const err=new Error(mapped.message);err.status=mapped.status;throw err;
 }
}

export async function synthesizeSpeech(body,env={}){
 const ai=env.AI_CLIENT||getAiClient(env);
 if(!ai)return {ai:false,error:'AI voice synthesis is not configured.'};
 const text=typeof body?.text==='string'?body.text.trim().slice(0,450):'';
 const lang=SUPPORTED_LANGS.has(body?.lang)?body.lang:'en';
 if(!text)throw new Error('Text is required for speech playback.');
 try{
  const response=await withRetry(()=>ai.models.generateContent({
   model:'gemini-3.8-flash-lite-tts',
   contents:[
    {
     role:'user',
     parts:[{text}]
    }
   ],
   config:{
    responseModalities:['AUDIO'],
    speechConfig:{
     voiceConfig:{
      prebuiltVoiceConfig:{voiceName:'Kore'}
     }
    }
   }
  }));
  const base64Audio=response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if(!base64Audio)return {ai:false,fallback:true};
  return {ai:true,audioBase64:base64Audio,mimeType:'audio/wav',lang};
 }catch(error){
  const mapped=mapGeminiError(error);
  return {ai:false,fallback:true,reason:mapped.message};
 }
}
