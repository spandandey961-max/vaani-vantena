import {predictIntent,outOfScopeRequest} from './intent-engine.js';
import {INTENT_MODEL} from './intent-model.js';
import {routeEntities,placeName} from './places.js';
import {journeyReply,productReply,noProductReply,nearbyReply} from './task-replies.js';
import {matchCategories,queryBudget} from './catalog.js';
import {buildMapLinks,isMapPoint} from './maps-links.js';
import {buildProviderSearch} from './travel.mjs';
import {VENUES,inferVenue,localLanguageForPlace} from './venues.js';
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const langs = {en:'English',hi:'हिन्दी',te:'తెలుగు'};
const locale = {en:{home:'Welcome',travel:'Plan a journey',talk:'Conversation help',shop:'Supermarket',staff:'Staff workspace',hello:'A familiar voice.\nIn an unfamiliar place.',intro:'Find your way, ask a question, or find what you need. We’ll help you take the next step.',where:'Where would you like to go?',say:'Speak or type your question',send:'Ask',start:'Start journey',listen:'Tap to speak',end:'End session',replay:'Hear again',help:'Ask staff for help',idle:'Ready to listen',processing:'Understanding your request',listening:'Listening · tap to stop',speaking:'Speaking',clarify:'Please clarify',cost:'Lowest fare',wait:'Shortest wait',walk:'Less walking',choose:'Choose this option',find:'Find a product',back:'Back',next:'Continue',confirm:'Confirm destination',question:'What would you like help with?',water:'Water & facilities'},hi:{home:'स्वागत',travel:'यात्रा की योजना',talk:'बातचीत में मदद',shop:'सुपरमार्केट',staff:'कर्मचारी',hello:'नई जगह में\nअपनी भाषा का साथ।',intro:'रास्ता पूछें, अपनी बात कहें या ज़रूरत का सामान खोजें। अगले कदम में हम आपकी मदद करेंगे।',where:'आप कहाँ जाना चाहते हैं?',say:'अपना सवाल बोलें या लिखें',send:'पूछें',start:'यात्रा शुरू करें',listen:'बोलने के लिए दबाएँ',end:'सत्र समाप्त करें',replay:'दोबारा सुनें',help:'कर्मचारी की मदद लें',idle:'सुनने के लिए तैयार',processing:'आपकी बात समझ रहे हैं',listening:'सुन रहे हैं · रोकने के लिए दबाएँ',speaking:'बोल रहे हैं',clarify:'कृपया स्पष्ट करें',cost:'कम किराया',wait:'कम इंतज़ार',walk:'कम पैदल चलना',choose:'यह विकल्प चुनें',find:'सामान खोजें',back:'वापस',next:'आगे बढ़ें',confirm:'गंतव्य की पुष्टि करें',question:'आपको किसमें मदद चाहिए?',water:'पानी और सुविधाएँ'},te:{home:'స్వాగతం',travel:'ప్రయాణం ప్లాన్ చేయండి',talk:'సంభాషణ సహాయం',shop:'సూపర్ మార్కెట్',staff:'సిబ్బంది',hello:'కొత్త ప్రదేశంలో\nమీ భాషలో సహాయం.',intro:'దారి తెలుసుకోండి, ప్రశ్న అడగండి లేదా అవసరమైన వస్తువు కనుగొనండి. తదుపరి అడుగుకు సహాయం చేస్తాం.',where:'మీరు ఎక్కడికి వెళ్ళాలి?',say:'మీ ప్రశ్న చెప్పండి లేదా రాయండి',send:'అడగండి',start:'ప్రయాణం ప్రారంభించండి',listen:'మాట్లాడడానికి నొక్కండి',end:'సెషన్ ముగించండి',replay:'మళ్ళీ వినండి',help:'సిబ్బంది సహాయం',idle:'వినడానికి సిద్ధం',processing:'మీ అభ్యర్థన అర్థం చేసుకుంటున్నాం',listening:'వింటున్నాం · ఆపడానికి నొక్కండి',speaking:'మాట్లాడుతున్నాం',clarify:'దయచేసి వివరించండి',cost:'తక్కువ ధర',wait:'తక్కువ నిరీక్షణ',walk:'తక్కువ నడక',choose:'ఈ ఎంపికను ఎంచుకోండి',find:'వస్తువు కనుగొనండి',back:'వెనక్కి',next:'కొనసాగించండి',confirm:'గమ్యం నిర్ధారించండి',question:'మీకు ఏ సహాయం కావాలి?',water:'నీరు మరియు సదుపాయాలు'}};
const t = key => locale[state.lang][key] || key;
const messages={
 'Please confirm this destination and landmark before comparing options.':['विकल्पों की तुलना से पहले गंतव्य और पहचान की पुष्टि करें।','ఎంపికలను పోల్చే ముందు గమ్యం మరియు గుర్తును నిర్ధారించండి.'],
 'Compare the options below. Choose the one that fits your priorities.':['नीचे दिए विकल्पों में अपनी ज़रूरत के अनुसार चुनें।','క్రింది ఎంపికలలో మీ అవసరాలకు సరిపోయేది ఎంచుకోండి.'],
 'Your boarding instructions are ready. You can print them or continue on your phone.':['चढ़ने की जगह के निर्देश तैयार हैं। इन्हें प्रिंट करें या फोन पर जारी रखें।','ఎక్కే ప్రదేశానికి సూచనలు సిద్ధం. ప్రింట్ తీసుకోండి లేదా ఫోన్‌లో కొనసాగించండి.'],
 'Your selected boarding directions are ready.':['आपके चुने हुए सफर के निर्देश तैयार हैं।','మీరు ఎంచుకున్న ప్రయాణ సూచనలు సిద్ధం.'],
 'Options reordered for your preference.':['आपकी पसंद के अनुसार विकल्पों का क्रम बदला गया है।','మీ ప్రాధాన్యత ప్రకారం ఎంపికల క్రమం మార్చబడింది.'],
 'Choose a matching product to see its aisle. Stock and prices are demo records.':['सही सामान चुनकर उसका गलियारा देखें। उपलब्धता और कीमतें डेमो की हैं।','సరిపోయే వస్తువు ఎంచుకుని దాని నడవ చూడండి. ధరలు, నిల్వ డెమో వివరాలు.'],
 'Which River Hostel did you mean? Please choose the landmark below.':['कौन सा रिवर हॉस्टल? नीचे सही पहचान चुनें।','ఏ రివర్ హాస్టల్? క్రింద సరైన గుర్తును ఎంచుకోండి.'],
 'I could not match the destination. Please choose River Hostel or Guntur, or ask the local help desk.':['गंतव्य नहीं मिला। रिवर हॉस्टल या गुंटूर चुनें, या सहायता केंद्र पर पूछें।','గమ్యం కనబడలేదు. రివర్ హాస్టల్ లేదా గుంటూరు ఎంచుకోండి లేదా సహాయ కేంద్రాన్ని అడగండి.']
};
function localMessage(text){return state.lang==='en'?text:(messages[text]?.[state.lang==='hi'?0:1]||text);}
let state={page:'home',lang:localStorage.getItem('vv-lang')||'en',mode:'kiosk',status:'idle',data:null,destination:null,candidates:[],confirmed:false,priority:'cost',bags:2,option:null,train:false,query:'',shopQuery:'',category:'washing',budget:200,product:null,start:'entrance',context:'driver',from:'en',to:'te',messages:[],agreement:null,staffToken:null,metrics:[],share:null,online:navigator.onLine,simulation:false,consent:false,failed:0,started:Date.now(),lastAction:Date.now(),warned:false,reply:'',facility:null};
if(!langs[state.lang]) state.lang='en';
let utterance=null, speechSeq=0, requestSeq=0, completed=false;
const RELEASE='VV-7.0-trained-intent';
state.shopCategories=['washing'];state.budgetExplicit=false;state.replySpeechText='';state.replySpeechLanguage='en';
state.userLocation=null;state.locationLabel='';state.locationCity='';state.locationError='';state.locationStatus='idle';state.nearby=null;state.nearbyPlace=null;state.walking=null;state.aiTip='';state.routeSummary=null;
state.translationTarget=localStorage.getItem('vv-translation-target')||'te';state.translationDraft='';state.translation=null;state.translationBusy=false;
let positionPromise=null,positionSequence=0;

state.venue=VENUES.find(v=>v.id===localStorage.getItem('vv-venue'))||VENUES[0];
try{const saved=JSON.parse(localStorage.getItem('vv-custom-venue')||'null');if(saved?.place&&saved.id==='custom')state.venue=saved;}catch{}
state.travelMode='all';state.travelResults=null;state.detectedLanguage=null;state.canonicalRequest='';state.travelDate='';state.pickup='';

state.mode=localStorage.getItem('vv-mode-v3')==='kiosk'?'kiosk':'mobile';
state.typing=false;state.externalDestination=null;
locale.en.hello='What do you need help with?';
locale.en.intro='Tell us where you want to go or what you need to find. We will open the right help for you.';
state.heard='';
const output=new VaaniOutput({cloudSpeakEndpoint:'/api/ai/speak',status:(value,message)=>setStatus(value,message),error:message=>{setStatus('idle');toast(message);}});
const voice=new VaaniVoice({
 cloudEndpoint:'/api/ai/speech',
 status:(value,message)=>setStatus(value,message),
 transcript:text=>{const field=$('#'+voiceTarget);if(field)field.value=text;state.heard=text;state.lastAction=Date.now();},
 result:async(text,meta={})=>{
  const field=$('#'+voiceTarget);if(field)field.value=text;state.heard=text;state.lastAction=Date.now();
  state.detectedLanguage=meta.language||detectScript(text);
  state.lang=langs[state.detectedLanguage]?state.detectedLanguage:'en';
  if(voiceTarget==='translation-input'){await translateStandalone({text,from:meta.textLanguage||state.detectedLanguage,language:state.detectedLanguage,english:meta.english});}
  else if(voiceTarget==='conversation'){
   if(voiceSpeaker==='other')state.to=state.detectedLanguage;else{state.from=state.detectedLanguage;if(state.to===state.from)state.to=state.from==='en'?'te':'en';}
   await translateTurn(voiceSpeaker==='other',null,{text,from:meta.textLanguage||state.detectedLanguage});
  }else await ask(voiceTarget,{english:meta.english||text,language:state.detectedLanguage});
 },
 error:code=>voiceError(code)
});
let voiceTarget='query',voiceSpeaker='self';
function voiceError(code){
 const reasons={
  'not-allowed':'Allow microphone access in your browser site settings, then try again. If this page is inside another app, open the site directly in your browser.',
  'service-not-allowed':'Your browser has blocked its speech service. Open this site directly in Chrome, Edge or Safari and allow the microphone.',
  'audio-capture':'No microphone was found. Connect a microphone or check your device input settings.',
  'network':'The browser speech service could not connect. Check your connection and try again in Chrome, Edge or Safari.',
  'unsupported':'This browser does not provide speech recognition. Open the site in Chrome, Edge or Safari to use voice.',
  'insecure':'Microphone access requires the secure HTTPS site or localhost.',
  'no-speech':'I did not hear any words. Tap Try again, wait for Listening, and speak close to the microphone.',
  'embedded-block':'This embedded browser blocks microphone access. Open the site directly in your browser, or use the localhost version on this computer.',
  'model-load':'The backup speech model could not load. Check your connection and retry. The first download can take a few minutes.',
  'auto-unavailable':'This browser cannot run automatic language recognition. Open the localhost version in a recent Chrome, Edge or Safari browser.',
  'start-failed':'The microphone could not start. Close other recording apps and try again.'
 };
 setStatus('clarify');metric('failed');
 modal('<h3>Let’s get your voice working</h3><p>'+esc(reasons[code]||'Speech recognition stopped. Please try again.')+'</p><p>Your request can also be typed below the microphone.</p><div class="row"><button class="primary" data-action="retry-voice">Try again</button><button data-action="type-request">Type instead</button></div><p><a href="'+esc(location.origin)+'" target="_blank" rel="noopener noreferrer">Open site in your browser</a></p><p><a href="http://localhost:4317/?v=7" target="_blank" rel="noopener noreferrer">Open localhost version on this computer</a></p><small>Your speaking language is detected automatically. The browser must allow microphone access. Backup voice runs on your device and downloads its model on first use.</small>');
}
function toast(message){$('#toast').textContent=message;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',6500);}
async function api(path,method='GET',body,staff=false){
 const response=await fetch('/api/'+path,{method,headers:{'content-type':'application/json',...(staff?{authorization:'Bearer '+state.staffToken}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json();if(!response.ok)throw new Error(data.error||'Request failed');return data;
}
function metric(event,task=state.page==='shop'?'shop':(state.page==='talk'||state.page==='translator')?'conversation':'transport'){
 if(!state.online)return;
 api('metrics','POST',{event,task,lang:state.lang,duration:Math.round((Date.now()-state.started)/1000)}).catch(()=>{});
}
function setStatus(value,message){
 state.status=value;
 const node=$('#voice-status');if(node)node.textContent=message||({starting:'Opening your microphone…',loading:'Preparing voice recognition…',processing:'Understanding…'}[value]||t(value));
 const title=$('#mic-title');if(title)title.textContent=value==='listening'?'Listening… tap to finish':value==='loading'?'Preparing voice…':value==='processing'?'One moment…':t('listen');
 document.querySelectorAll('.mic').forEach(n=>{n.classList.toggle('listening',value==='listening');n.setAttribute?.('aria-pressed',String(value==='listening'));});
}

function stopSpeech(){speechSeq++;output.stop();}
function speak(text,lang=state.detectedLanguage||state.lang){return output.speak(String(text),lang);}
const responseTranslations=new Map();
async function respond(){
 const text=state.reply;if(!text)return;
 const language=state.detectedLanguage||state.lang,from=state.replySpeechText===text?state.replySpeechLanguage:detectScript(text),seq=requestSeq,generation=speechSeq;
 try{
  let result=text;
  if(from!==language){const key=from+'|'+language+'|'+text;if(responseTranslations.has(key))result=responseTranslations.get(key);else{const translated=await api('translate','POST',{text:text.slice(0,450),from,to:language});if(typeof translated.text!=='string')throw new Error('Reply translation unavailable.');result=translated.text;responseTranslations.set(key,result);if(responseTranslations.size>80)responseTranslations.delete(responseTranslations.keys().next().value);}}
  if(seq!==requestSeq||generation!==speechSeq)return;
  state.reply=result;state.replySpeechText=result;state.replySpeechLanguage=language;reply(result);speak(result,language);
 }catch{if(seq===requestSeq)toast('The answer is ready, but the spoken-language translation could not load. Please retry Listen.');}
}
async function translate(text,from,to){
 if(from===to)return text;
 if(!state.consent)throw new Error('Enable text translation below to translate between languages.');
 return (await api('translate','POST',{text,from,to})).text;
}
function reply(text){state.reply=localMessage(text);const el=$('#reply');if(el)el.textContent=state.reply;}
function modal(html){$('#overlay').innerHTML='<div class="modalback"><section class="modal" role="dialog" aria-modal="true"><div class="row between"><h2>Vaani Vantena</h2><button data-action="close" aria-label="Close dialog">✕</button></div>'+html+'</section></div>';$('#overlay button')?.focus();}
function close(){ $('#overlay').innerHTML=''; }
function persistSummary(){try{localStorage.setItem('vv-summary',JSON.stringify({lang:state.lang,destination:state.destination,option:state.option,product:state.product,start:state.start,at:new Date().toISOString()}));}catch{}}
function nav(page){
 requestSeq++;stopSpeech();voice.stop();state.translationBusy=false;state.status='idle';state.page=page;state.facility=null;state.heard='';state.typing=false;state.started=Date.now();completed=false;state.reply='';metric('started');render();
}
const names=(d)=>d?.[state.lang]||d?.name||d?.en||'';
function scriptNames(d){const first=names(d),local=d?.te||'';return first===local?esc(first):esc(first)+'<br><small>'+esc(local)+'</small>';}
const icons={bus:'▣',auto:'◈',cab:'▰',train:'▤'};
function shell(body){
 const active=state.page==='shop'?'shop':state.page==='translator'?'translator':'home';
 const tabs='<button data-nav="home" class="'+(active==='home'?'active':'')+'">Home</button><button data-nav="shop" class="'+(active==='shop'?'active':'')+'">Supermarket</button><button data-nav="translator" class="'+(active==='translator'?'active':'')+'">Translator</button>';
 return '<div class="appframe"><header class="appheader"><a href="/" class="wordmark" aria-label="Vaani Vantena"><img src="/logo.png?v=7" alt="Voice bridge emblem"><span>vaani<br><b>vantena.</b></span></a><nav class="desktop-tabs" aria-label="Main navigation">'+tabs+'</nav><div class="header-actions"><span class="auto-label">'+(state.detectedLanguage?esc(languageName(state.detectedLanguage))+' detected':'Your language. Automatically.')+'</span><button class="settings-button" data-action="settings" aria-label="Settings">'+uiIcon('settings')+'</button></div></header><main class="appmain">'+body+'</main><nav class="bottomtabs" aria-label="Mobile navigation">'+tabs+'</nav><footer class="appfooter"><span>A voice bridge, wherever you are.</span><span>'+RELEASE+'</span></footer></div>';
}

function assistant(text){return '<div class="assistant"><div class="row between"><small>VAANI · '+esc(langs[state.lang])+'</small><div><button data-action="replay" aria-label="'+t('replay')+'">◖ '+t('replay')+'</button> <button data-action="stop">Stop</button></div></div><p id="reply" aria-live="polite">'+esc(localMessage(state.reply||text))+'</p></div>';}
function voiceBox(id='query',value=''){
 return '<section class="voice-stage" aria-label="Voice assistant"><button class="voice-main mic" data-action="mic" data-target="'+id+'" aria-label="Tap to speak">'+uiIcon('mic')+'<span><strong id="mic-title">Tap. Speak. Go.</strong><small>Language detected automatically</small></span><span class="voice-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><p class="voice-hint" id="voice-status" role="status" aria-live="polite">'+(state.status==='idle'?'Tell us what you need. We’ll handle the next step.':t(state.status))+'</p><button class="text-toggle" data-action="show-keyboard">'+uiIcon('keyboard')+' Prefer to type?</button><div class="text-entry" id="text-entry" '+(state.typing?'':'hidden')+'><label class="sr-only" for="'+id+'">Your request</label><div class="composer"><input id="'+id+'" value="'+esc(value)+'" placeholder="'+(id==='translation-input'?'Type the words you want translated':id==='shop-query'?'Find detergent under ₹200':'I need a cab to Hyderabad')+'" autocomplete="off"><button class="primary" data-action="'+(id==='translation-input'?'translator-submit':id==='shop-query'?'search-shop':'ask')+'">Go</button></div></div></section>';
}

function consentBox(){return '<label class="row" style="font-weight:400"><input type="checkbox" id="translation-consent" style="width:20px;min-height:20px" '+(state.consent?'checked':'')+'> Enable translation via MyMemory. Your entered text will be sent to that service.</label>';}
function home(withResults=false){
 const hasResult=withResults&&(state.destination||state.candidates.length||state.externalDestination||state.facility||state.nearby);
 return (state.mode==='kiosk'?'<div class="context-row"><span class="section-kicker">AROUND YOU</span><button class="venue-chip" data-action="venues">'+venueSymbol(state.venue.type)+'<span>'+esc(state.venue.place)+'</span><small>Change</small></button></div>':'')+'<section class="hero-editorial '+(hasResult?'has-results':'')+'"><div class="hero-copy"><span class="section-kicker">A NEW PLACE. NO LOST WORDS.</span><h1>'+(hasResult?'YOUR NEXT<br><em>MOVE.</em>':'SAY IT.<br>FIND YOUR<br><em>WAY.</em>')+'</h1><p>'+(hasResult?'Your options are ready. Keep the conversation going.':'Stations. Bus stops. The shop down the road.<br>Speak your language. Get somewhere.')+'</p>'+voiceBox('query',state.query)+'</div><div class="voice-poster" aria-hidden="true"><span class="poster-label">NO LANGUAGE<br>LEFT BEHIND.</span><span class="language-sticker english">Hello.</span><span class="language-sticker hindi">नमस्ते.</span><span class="language-sticker telugu">నమస్కారం.</span><div class="bridge-graphic"><i></i><i></i><i></i></div><span class="poster-caption">Different words.<br>Same way forward.</span></div></section>'+(state.reply?'<section class="answer-card"><span class="answer-label">HERE’S THE NEXT STEP</span><p id="reply">'+esc(state.reply)+'</p>'+(state.aiTip?'<p class="ai-tip-line">'+esc(state.aiTip)+'</p>':'')+'<button data-action="replay" class="text-toggle">'+uiIcon('sound')+' Listen</button></section>':'')+(hasResult?mobileJourney():'<section class="where-strip"><span>BUILT FOR THE REAL WORLD</span><strong>Railway stations</strong><strong>Bus terminals & stops</strong><strong>Supermarkets</strong></section>')+(state.mode==='kiosk'?'<div class="screen-shortcuts"><button data-action="venues">Set screen location</button><button data-nav="talk">Speak with someone</button><button data-nav="shop">Find a product</button></div>':'')+'<p class="quiet-note">Speak naturally in English, Hindi or Telugu. Location helps tailor routes and nearby places. Live transport inventory requires a connected partner.</p>';
}

function uiIcon(name){
 const paths={mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',shop:'<path d="M4 8h16l1 13H3L4 8ZM8 8V6a4 4 0 0 1 8 0v2"/>',settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',keyboard:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h1m3 0h1m3 0h1m3 0h.1M6 12h1m3 0h1m3 0h1m3 0h.1M7 16h10"/>',sound:'<path d="m11 4-6 5H2v6h3l6 5V4ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>'};
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.home)+'</svg>';
}
function providerLinks(destination){
 const query={origin:originValue(),destination,mode:state.travelMode,date:state.travelDate||null};
 const result=state.travelResults?.query?.destination===destination?state.travelResults:buildProviderSearch(query);
 return '<div class="provider-heading"><span class="section-kicker">'+(result.offers?.length?'SUPPLIER OPTIONS':'CHECK WITH A PROVIDER')+'</span><span>'+result.providers.length+' services</span></div>'+(result.offers||[]).map(o=>'<a class="live-offer" href="'+esc(o.url)+'" target="_blank" rel="noopener noreferrer"><strong>'+esc(o.name)+'</strong><span>₹'+o.price+'</span><small>'+(o.departure?esc(o.departure)+' · ':'')+'Check final price before booking</small></a>').join('')+'<div class="provider-links">'+result.providers.map((p,i)=>'<a class="provider-card provider-'+p.id+'" href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer"><span class="provider-monogram" aria-hidden="true">'+esc(p.name.slice(0,1))+'</span><span class="provider-copy"><strong>'+esc(p.name)+'</strong><small>'+esc(p.note)+'</small></span><span class="provider-status">'+(p.prefilled?'Route ready':'Open provider')+'</span></a>').join('')+'</div><div class="route-actions"><a href="'+esc(result.mapsUrl)+'" target="_blank" rel="noopener noreferrer">Open route in Google Maps</a><button data-action="copy-route" class="text-toggle">Copy journey details</button></div><p class="integration-note">'+esc(result.message)+'</p>';
}

function mobileJourney(){
 if(state.nearby)return nearbyPanel();
 if(state.facility){const url='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(state.facility.name+' near '+originValue());return '<section class="journey-panel"><span class="section-kicker">NEAR YOUR LOCATION</span><h2>'+esc(state.facility.name)+'</h2><p>Find this around '+esc(originLabel())+'.</p><a class="primary-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Show nearby locations</a><button class="text-toggle" data-context="helper">Talk to a local helper</button><small>Confirm precise indoor locations with venue staff.</small></section>';}
 if(state.candidates.length)return '<section class="journey-panel"><h2>Two places share that name.</h2>'+state.candidates.map(d=>'<button class="place-choice" data-destination="'+d.id+'">'+esc(names(d))+'<small>'+esc(d.landmark)+'</small></button>').join('')+'</section>';
 const destination=state.externalDestination||state.destination?.en;
 if(!destination)return '';
 if(state.destination&&!state.confirmed)return '<section class="journey-panel"><h2>Did you mean '+scriptNames(state.destination)+'?</h2><p>'+esc(state.destination.landmark)+'</p><button class="primary" data-action="confirm-destination">Yes, show options</button><button data-action="new-request">Try another place</button></section>';
 const routeMeta=state.routeSummary?.connection==='connected'&&Number.isFinite(state.routeSummary.distanceMeters)?((state.routeSummary.distanceMeters/1000).toFixed(1)+' km · approx. '+Math.max(1,Math.round(state.routeSummary.durationSeconds/60))+' min via Google Maps'):'Loading route on Google Maps…';
 return '<section class="journey-panel"><div class="journey-title"><div><span class="section-kicker">YOUR JOURNEY</span><p>'+esc(originLabel())+'</p><h2>'+esc(destination)+'</h2></div><button class="text-toggle" data-context="driver">Need help speaking to a driver?</button></div><div class="gmp-map-card"><div id="vaani-google-map" class="gmp-map-canvas" role="region" aria-label="Interactive route map"></div><div id="vaani-google-map-meta" class="gmp-route-meta">'+esc(routeMeta)+'</div></div><div class="travel-tabs">'+[['all','All options'],['cab','Cab & auto'],['bus','Bus'],['train','Train']].map(([value,label])=>'<button data-travel-mode="'+value+'" class="'+(state.travelMode===value?'active':'')+'">'+label+'</button>').join('')+'</div>'+((state.travelMode==='bus'||state.travelMode==='train')?'<label class="travel-date">Travel date<input id="travel-date" type="date" value="'+esc(state.travelDate||todayISO())+'"></label>':'')+providerLinks(destination)+(state.mode==='kiosk'&&state.destination&&state.option?'<details class="demo-map-details"><summary>Venue-map demonstration</summary><p class="integration-note">These are sample venue instructions, separate from the provider’s real route.</p>'+mapView(state.option.bay)+'<ol class="steps">'+state.option.steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol><div class="row"><button data-action="print">Print demo directions</button><button data-action="share">Continue demo on phone</button>'+(state.share?'<button data-action="delete-share">Delete shared link</button>':'')+'</div></details>':'')+'</section>';
}

function mobileShop(){
 const matching=matchingProducts(),show=state.shopQuery||state.product;
 return '<section class="shop-heading"><span class="welcome-label">Find it without asking around.</span><h1>What are you<br>looking for?</h1><label class="store-label" for="store">Your supermarket</label><select id="store"><option value="green">Green Basket · Vijayawada · Demo</option></select></section>'+voiceBox('shop-query',state.shopQuery)+(state.reply?'<div class="answer-card"><p id="reply">'+esc(state.reply)+'</p><button data-action="replay" class="text-toggle">Hear again</button></div>':'<p class="try-line">“Detergent under two hundred rupees.”</p>')+'<details class="shop-options"><summary>Store starting point and budget</summary><div class="fieldrow topspace"><div><label>Where are you?</label><select id="start"><option value="entrance" '+(state.start==='entrance'?'selected':'')+'>Entrance</option><option value="aisle2" '+(state.start==='aisle2'?'selected':'')+'>Aisle 2</option></select></div><div><label>Budget in rupees</label><input id="budget" type="number" min="1" max="100000" value="'+state.budget+'"></div></div><button class="topspace" data-action="marker">Use a store marker</button></details>'+(state.product?'<section class="journey-panel"><span class="answer-label">YOUR ITEM IS HERE</span><h2>'+esc(state.product[state.lang]||state.product.name)+'</h2><h3>'+esc(state.product.aisle)+' · ₹'+state.product.price+'</h3>'+mapView(state.product.aisle,true)+'<ol class="steps"><li>Start at '+(state.start==='entrance'?'the entrance':'the Aisle 2 marker')+'.</li><li>Follow the main walkway to '+esc(state.product.aisle)+'.</li><li>Match the product name and price on the shelf.</li></ol><div class="row"><button class="primary" data-action="complete">I found it</button><button data-product-help="'+state.product.id+'">Ask shop staff</button><button data-action="print-product">Print directions</button></div></section>':'')+(show?'<section class="shop-results"><h2>Other matching products</h2>'+(!matching.length?'<p>No matches in this demo catalogue. Change the budget or ask staff.</p>':'')+matching.map(p=>'<article class="compact-product"><div class="product-mark" style="background:'+p.color+'"><span>'+ esc(p.category.toUpperCase().slice(0,6))+'</span></div><div><h3>'+esc(p[state.lang]||p.name)+'</h3><p>₹'+p.price+' · '+esc(p.aisle)+' · '+(p.stock?'In demo stock':'Unavailable')+'</p><button data-product="'+p.id+'" '+(!p.stock?'disabled':'')+'>Show directions</button><button class="text-toggle" data-product-help="'+p.id+'">Ask staff</button></div></article>').join('')+'</section>':'')+'<p class="quiet-note">'+state.data.products.length+' products with English, Hindi and Telugu names. Inventory, prices and aisle maps are demo data.</p>';
}
function settings(){
 modal('<h3>One voice.<br>Fewer obstacles.</h3><p>Language is identified from each recording. You don’t need to select one.</p><p class="integration-note">English, Hindi and Telugu are the tested interface languages. Recognition quality varies with language and recording conditions.</p><h3>Display</h3><div class="row"><button data-mode="mobile" class="'+(state.mode==='mobile'?'primary':'')+'">Mobile</button><button data-mode="kiosk" class="'+(state.mode==='kiosk'?'primary':'')+'">Public Screen</button></div>'+(state.mode==='kiosk'?'<button class="topspace" data-action="venues">Set screen location</button>':'<div class="row topspace"><button data-action="use-location">Use my location</button><button data-action="starting-place">Enter starting place</button></div>')+'<div class="row topspace"><button data-action="end">Start fresh</button><button data-nav="staff">Staff workspace</button></div><details class="topspace"><summary>Voice downloads and credits</summary><p>Matching device voices play immediately. If Hindi or Telugu voices are missing, the first reply downloads a local voice model. Recognition and speech can take longer on slower devices.</p><p>Local voices use Meta MMS under CC BY-NC 4.0 for this noncommercial prototype. Hindi conversion: Xenova. Telugu ONNX conversion: naklitechie.</p><a href="https://huggingface.co/facebook/mms-tts-hin" target="_blank" rel="noopener noreferrer">Model and licence</a></details><small>'+RELEASE+'</small>');
}
function languageName(code){return TRANSLATION_LANGUAGES[code]||{en:'English',hi:'Hindi',te:'Telugu',ta:'Tamil',kn:'Kannada',ml:'Malayalam',mr:'Marathi',bn:'Bengali',gu:'Gujarati',ur:'Urdu'}[code]||code;}
function detectScript(text){if(/\b(?:naaku|naku)\b.*\b(?:kavali|kaavali|ekkada)\b/i.test(text))return 'te';if(/\b(?:mujhe|mujhko)\b.*\b(?:chahiye|chahie|jana)\b/i.test(text))return 'hi';return /[\u0c00-\u0c7f]/.test(text)?'te':/[\u0900-\u097f]/.test(text)?'hi':'en';}
function venueSymbol(type){return '<span class="venue-symbol" aria-hidden="true">'+({railway:'▤','bus-terminal':'▥','bus-stop':'◉',supermarket:'▧','public-place':'⌖'}[type]||'⌖')+'</span>';}
function showVenues(){
 if(state.mode!=='kiosk')return;
 modal('<span class="section-kicker">THE SCREEN CAN BE ANYWHERE</span><h3>Where are you<br>starting from?</h3><div class="venue-list">'+VENUES.map(v=>'<button data-venue="'+v.id+'" class="'+(state.venue.id===v.id?'active':'')+'">'+venueSymbol(v.type)+'<span><strong>'+v.name+'</strong><small>'+esc(v.place)+'</small></span></button>').join('')+'</div><details class="topspace"><summary>Another station, stop or public place</summary><label class="topspace" for="custom-venue">Place name or address</label><input id="custom-venue" placeholder="e.g. Secunderabad Railway Station"><label for="venue-type" class="topspace">Type of place</label><select id="venue-type"><option value="railway">Railway station</option><option value="bus-terminal">Bus terminal</option><option value="bus-stop">Bus stop</option><option value="supermarket">Supermarket</option><option value="public-place">Other public place</option></select><button class="primary topspace" data-action="custom-venue">Use this location</button></details>');
}
function setVenue(venue){voice.stop();state.venue=venue;state.pickup='';state.travelResults=null;state.to=venue.localLanguage;localStorage.setItem('vv-venue',venue.id);localStorage.removeItem('vv-custom-venue');if(venue.id==='custom')localStorage.setItem('vv-custom-venue',JSON.stringify(venue));close();state.reply='';render();}
function todayISO(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
async function loadTravelOptions(seq=requestSeq){
 if(state.mode==='mobile'&&!state.pickup&&!state.userLocation)await ensurePosition();if(seq!==requestSeq)return;
 const destination=state.externalDestination||state.destination?.en;if(!destination)return;
 const query={origin:originValue(),destination,mode:state.travelMode,date:state.travelDate||todayISO()};
 state.travelResults=buildProviderSearch(query);render();
 try{const result=await api('travel/search','POST',query);if(seq!==requestSeq)return;if(Array.isArray(result.providers)&&result.query?.destination===destination)state.travelResults=result;render();}catch{if(seq===requestSeq){state.travelResults.message='Provider search could not refresh. You can still open a provider directly.';render();}}
}

const TRANSLATION_LANGUAGES={en:'English',hi:'Hindi',te:'Telugu',ta:'Tamil',kn:'Kannada',ml:'Malayalam',mr:'Marathi',bn:'Bengali',gu:'Gujarati',ur:'Urdu',pa:'Punjabi',or:'Odia',as:'Assamese',ne:'Nepali',si:'Sinhala',es:'Spanish',fr:'French',de:'German',ar:'Arabic',ja:'Japanese',zh:'Chinese',ko:'Korean',pt:'Portuguese',ru:'Russian',it:'Italian',nl:'Dutch',tr:'Turkish',vi:'Vietnamese',id:'Indonesian',th:'Thai'};
function matchingProducts(){const categories=state.shopCategories?.length?state.shopCategories:[state.category];return state.data.products.filter(p=>categories.includes(p.category)&&(!state.budgetExplicit||p.price<=state.budget));}
function originValue(){return state.pickup||(state.mode==='kiosk'?state.venue.place:state.userLocation?state.userLocation.latitude+','+state.userLocation.longitude:'');}
function originLabel(){return state.pickup||(state.mode==='kiosk'?state.venue.place:state.locationLabel||(state.userLocation?'Your current location':'Starting location not set'));}
async function resolveLocationLabel(point){
 if(!point||!state.online)return;
 try{
  const geo=await api('maps/reverse','POST',{point:{latitude:point.latitude,longitude:point.longitude}});
  if(geo?.quotaExceeded)window.VaaniMaps?.triggerQuotaExceeded();
  if(geo?.connection==='connected'&&geo.label){
   state.locationLabel=geo.label;state.locationCity=geo.city||'';
   if(geo.localLanguage)state.to=geo.localLanguage;
   render();
  }
 }catch{}
}
async function ensurePosition(force=false){
 if(!force&&state.userLocation&&Date.now()-state.userLocation.at<60000)return state.userLocation;
 if(positionPromise)return positionPromise;
 if(!navigator.geolocation){state.locationError='Location is unavailable in this browser. Enter a starting place or use Google Maps.';return null;}
 state.locationStatus='loading';const positionId=++positionSequence;
 positionPromise=new Promise(resolve=>navigator.geolocation.getCurrentPosition(position=>{
  if(positionId!==positionSequence){resolve(null);return;}
  state.userLocation={latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy:position.coords.accuracy,at:Date.now()};state.locationError='';state.locationStatus='ready';
  resolveLocationLabel(state.userLocation);
  resolve(state.userLocation);
 },error=>{if(positionId!==positionSequence){resolve(null);return;}state.locationStatus='error';state.locationError=error.code===1?'Location permission was denied. Enter a starting place or let Google Maps use your location.':'Your location could not be found. Try again or enter a starting place.';resolve(null);},{enableHighAccuracy:false,timeout:4500,maximumAge:120000}));
 try{return await positionPromise;}finally{if(positionId===positionSequence)positionPromise=null;}
}
function nearbyCategory(text){if(!/nearby|near me|nearest|around me|close by|पास|आसपास|దగ్గర|సమీపం/i.test(text))return null;return /super\s*market|grocery|groceries|किराना|सुपरमार्केट|సూపర్|కిరాణా/i.test(text)?'supermarket':/pharmacy|chemist|medical shop/i.test(text)?'pharmacy':/hospital/i.test(text)?'hospital':/restaurant|food/i.test(text)?'restaurant':/bus stop|bus station/i.test(text)?'bus':/train|railway/i.test(text)?'railway':null;}
async function findNearby(category,seq=requestSeq){
 state.nearbyPlace=null;state.walking=null;state.reply='Finding nearby places…';state.nearby={category,places:[],links:buildMapLinks({origin:originValue(),query:category+'s'}),message:'Finding your location…'};render();
 if(state.mode==='mobile'&&!state.pickup)await ensurePosition();if(seq!==requestSeq)return;
 const point=state.mode==='mobile'&&state.userLocation&&!state.pickup?{latitude:state.userLocation.latitude,longitude:state.userLocation.longitude}:null;
 const body={point,origin:state.mode==='kiosk'||state.pickup?originValue():'',category};
 state.nearby={...state.nearby,links:buildMapLinks({point,origin:body.origin,query:category+'s'}),message:'Open Google Maps for nearby places.'};render();
 try{const result=await api('maps/nearby','POST',body);if(seq!==requestSeq)return;if(result.quotaExceeded)window.VaaniMaps?.triggerQuotaExceeded();if(result.category===category&&Array.isArray(result.places))state.nearby=result;render();if(state.nearby.places[0])await selectNearby(state.nearby.places[0].id,seq);}catch{if(seq===requestSeq){state.nearby.message='Nearby listings could not load. Open Google Maps to continue.';render();}}
}
async function selectNearby(id,seq=++requestSeq){
 const place=state.nearby?.places.find(p=>p.id===id);if(!place)return;
 state.nearbyPlace=place;state.walking=null;render();
 if(!state.userLocation)return;
 try{const route=await api('maps/walk','POST',{origin:{latitude:state.userLocation.latitude,longitude:state.userLocation.longitude},destination:place.point});if(route.quotaExceeded)window.VaaniMaps?.triggerQuotaExceeded();if(seq!==requestSeq||state.nearbyPlace?.id!==id)return;state.walking=route;render();}catch{if(seq===requestSeq){state.walking={connection:'unavailable'};render();}}
}
function nearbyPanel(){
 const n=state.nearby,p=state.nearbyPlace,links=p?buildMapLinks({point:state.userLocation,origin:originValue(),destinationPoint:p.point}):n.links;
 const walk=state.walking,measured=walk?.connection==='connected'&&Number.isFinite(walk.distanceMeters),minutes=measured?Math.max(1,Math.round(walk.durationSeconds/60)):null;
 return '<section class="journey-panel nearby-panel"><span class="section-kicker">AROUND YOUR LOCATION</span><h2>Nearby '+esc(n.category==='bus'?'bus stops':n.category==='railway'?'railway stations':n.category==='pharmacy'?'pharmacies':n.category+'s')+'</h2><p>'+esc(originLabel())+'</p>'+(state.locationError?'<p class="location-notice">'+esc(state.locationError)+'</p><div class="row"><button data-action="use-location">Try my location</button><button data-action="starting-place">Enter starting place</button></div>':'')+'<div class="gmp-map-card"><div id="vaani-nearby-map" class="gmp-map-canvas" role="region" aria-label="Nearby places map"></div><div id="vaani-nearby-map-meta" class="gmp-route-meta">'+(n.places?.length?esc(n.places.length+' nearby places supplied by Google Maps'):'Loading nearby map…')+'</div></div><a class="primary-link" href="'+esc(n.links.search)+'" target="_blank" rel="noopener noreferrer">Open nearby places in Google Maps</a><p class="integration-note">'+esc(n.message)+'</p>'+(n.places||[]).map(place=>'<button class="nearby-place '+(p?.id===place.id?'active':'')+'" data-nearby-place="'+esc(place.id)+'"><strong>'+esc(place.name)+'</strong><small>'+esc(place.address)+'</small></button>').join('')+(p?'<div class="walking-card"><h3>'+esc(p.name)+'</h3>'+(measured?'<strong class="walking-value">'+minutes+' min walk · '+(walk.distanceMeters/1000).toFixed(1)+' km</strong><p>'+(minutes<=20?'A shorter walking option.':'A longer walk; cab options are also available.')+'</p>':'<p>Open Google Maps for the walking distance and route.</p>')+'<div class="row"><a class="primary-link" href="'+esc(links.walking)+'" target="_blank" rel="noopener noreferrer">Walking directions</a><button data-action="nearby-cabs">Cab options</button></div></div>':'<div class="walking-card"><h3>Walk or take a cab?</h3><p>Choose a place in Google Maps to see its actual walking distance. You can also check a cab provider.</p><button data-action="nearby-cabs">Show cab services</button></div>')+'<p class="integration-note">Location is used for this request and is not saved by Vaani. Inline places and walking estimates require a connected Google Maps API. '+(n.connection==='connected'?'Place data: Google Maps.':'')+'</p></section>';
}
function parseTranslationRequest(text){const match=text.match(/^(?:please )?translate(?: this| it)? (?:to|into|in) (english|hindi|telugu|tamil|kannada|malayalam|marathi|bengali|gujarati|urdu|punjabi|odia|assamese|nepali|sinhala|spanish|french|german|arabic|japanese|chinese|korean|portuguese|russian|italian|dutch|turkish|vietnamese|indonesian|thai)\s*[:,-]?\s*(.*)$/i);if(!match)return null;const target=Object.entries(TRANSLATION_LANGUAGES).find(([,name])=>name.toLowerCase()===match[1].toLowerCase())?.[0];return {target,text:match[2].trim()};}
function translatorPage(){
 const tr=state.translation;
 return '<section class="shop-heading translator-heading"><span class="welcome-label">SAY IT YOUR WAY. BE UNDERSTOOD.</span><h1>Words travel<br>better together.</h1><p>Your spoken language is detected automatically.</p><label class="store-label" for="translation-target">Translate into</label><select id="translation-target">'+Object.entries(TRANSLATION_LANGUAGES).map(([code,name])=>'<option value="'+code+'" '+(state.translationTarget===code?'selected':'')+'>'+name+'</option>').join('')+'</select></section>'+voiceBox('translation-input',state.translationDraft)+(state.translationBusy?'<p role="status">Translating…</p>':'')+(tr?'<section class="translation-result"><span class="section-kicker">'+esc(languageName(tr.source))+' speech · '+esc(TRANSLATION_LANGUAGES[tr.target])+' translation</span><p lang="'+tr.target+'">'+esc(tr.text)+'</p><div class="row"><button class="primary" data-action="translator-listen">Listen</button><button data-action="translator-copy">Copy translation</button></div><details class="topspace"><summary>Check the recognized text</summary><p>'+esc(tr.sourceText)+'</p><small>'+esc(languageName(tr.textLanguage))+' interpretation. You can correct the text using the keyboard.</small></details></section>':'')+'<p class="integration-note">Audio stays on your device. Text translation uses MyMemory when needed and can be limited by its public quota. Confirm names, prices and important details together.</p>';
}
async function translateStandalone(recording=null){
 const draft=recording?.text||$('#translation-input')?.value.trim()||'';if(!draft)return toast('Speak or type the words you want translated.');
 const parsed=parseTranslationRequest(recording?.english||draft);if(parsed){state.translationTarget=parsed.target;if(!parsed.text){render();return;}recording={text:parsed.text,from:'en',language:recording?.language||'en'};}
 const text=recording?.text||draft,from=recording?.from||detectScript(text),source=recording?.language||from,target=state.translationTarget;
 const seq=++requestSeq;state.translationDraft=text;state.translationBusy=true;state.status='processing';render();
 try{const result=from===target?{text}:await api('translate','POST',{text,from,to:target});if(seq!==requestSeq)return;state.translation={text:result.text,source,target,textLanguage:from,sourceText:text};state.translationBusy=false;state.status='idle';render();speak(result.text,target);}catch(e){if(seq===requestSeq){state.translationBusy=false;render();toast(e.message);setStatus('clarify');}}
}
function mapView(end,shop=false){return '<div class="map" role="img" aria-label="Illustrative demo map from '+esc(shop?state.start:'information screen')+' to '+esc(end)+'"><div class="path"></div><div class="pin start">● '+esc(shop?(state.start==='entrance'?'Entrance':'Aisle 2 marker'):'You are here')+'</div><div class="pin landmark">'+(shop?'Main walkway':'Water point')+'</div><div class="pin end">● '+esc(end)+'</div></div><div class="mapcaption">Illustrative demo layout · fixed starting point · no live indoor positioning</div>';}
function facilityBlock(){return '<div class="card"><h3>'+t('water')+'</h3><div class="row">'+state.data.facilities.map(f=>'<button data-facility="'+f.id+'">'+names(f)+'</button>').join('')+'</div>'+(state.facility?'<div class="topspace">'+mapView(names(state.facility))+'<p>'+esc(state.facility.place)+' · '+state.facility.distance+' m in demo</p></div>':'')+'</div>';}
function travel(){
 let results='';
 if(state.confirmed){
 const available=state.data.transport.filter(o=>state.train?o.mode==='Train':o.mode!=='Train').sort((a,b)=>a[state.priority==='cost'?'fare':state.priority]-b[state.priority==='cost'?'fare':state.priority]);
 results='<div class="row between"><h3>Choose what suits your journey</h3><span class="badge">Estimated · Demo</span></div><div class="segmented">'+['cost','wait','walk'].map(p=>'<button data-priority="'+p+'" class="'+(state.priority===p?'active':'')+'">'+t(p)+'</button>').join('')+'</div>'+available.map((o,i)=>'<article class="result '+(state.option?.id===o.id?'selected':'')+'"><div class="row between"><h3>'+icons[o.id]+' '+esc(o.label)+'</h3><span class="price">₹'+o.fare+'</span></div>'+(i===0?'<small class="green">Suggested for '+esc(t(state.priority).toLowerCase())+'</small>':'')+'<div class="stats"><span>◷ '+o.wait+' min wait</span><span>♧ '+o.walk+' m walk</span><span>▣ '+state.bags+' bags</span></div><small>'+esc(o.luggage)+'</small><p>'+esc(o.bay)+'</p><button class="'+(state.option?.id===o.id?'primary':'')+'" data-option="'+o.id+'">'+t('choose')+'</button></article>').join('');
 }
 const selected=state.option;
 return assistant(t('where'))+'<div class="grid2"><section class="stack"><div class="card"><span class="eyebrow">Onward travel</span><h2>'+t('where')+'</h2><div class="fieldrow"><div><label>Starting place</label><select id="place"><option value="terminal">Vijayawada demo terminal</option><option value="station" '+(state.train?'selected':'')+'>Vijayawada demo railway station</option></select></div><div><label>Number of bags</label><input id="bags" type="number" min="0" max="10" value="'+state.bags+'"></div></div>'+voiceBox('query',state.query)+consentBox()+'<div class="row topspace"><button data-destination="river">River Hostel</button><button data-destination="guntur">'+esc(names(state.data.destinations[2]))+'</button><button data-action="paste">Paste address</button></div>'+(state.candidates.length?'<div class="notice topspace">Which place did you mean?</div>'+state.candidates.map(d=>'<button class="topspace" data-destination="'+d.id+'">'+names(d)+' · '+esc(d.landmark)+'</button>').join(''):'')+(state.destination&&!state.confirmed?'<div class="result"><h3>'+scriptNames(state.destination)+'</h3><p>'+esc(state.destination.landmark)+'</p><button class="primary" data-action="confirm-destination">'+t('confirm')+'</button></div>':'')+'</div><div>'+results+'</div></section><aside class="stack">'+(selected?'<div class="card"><span class="eyebrow">Your selected journey</span><h2>'+scriptNames(state.destination)+'</h2><p>'+esc(selected.label)+' · '+esc(selected.bay)+'</p>'+mapView(selected.bay)+'<ol class="steps">'+selected.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol><div class="row"><button class="primary" data-action="share">Continue on phone</button><button data-action="print">Print slip</button></div><div class="row topspace"><button data-action="booking">Booking options</button><button data-context="driver">Speak with driver</button></div><button class="gold topspace" data-action="complete">I found my boarding point</button>'+(state.share?'<p><button data-action="delete-share">Delete shared journey</button></p>':'')+'</div>':'<div class="card"><h3>A journey that works for you</h3><p class="muted">Tell us your destination and luggage. Compare cost, walking and waiting before you decide.</p><p class="notice">All routes are fictional demonstration records. Verify real departures with the operator.</p></div>')+facilityBlock()+'<div class="card"><h3>Local help desk</h3><p>'+esc(state.data.providers[0].service)+'</p><small>'+esc(state.data.providers[0].price)+' · '+esc(state.data.providers[0].available)+'</small><p>'+esc(state.data.providers[0].location)+'</p><button data-action="help">'+t('help')+'</button></div></aside></div>';
}
function shop(){
 const products=matchingProducts();
 return assistant(t('find'))+'<div class="grid2"><section class="stack"><div class="card"><h2>'+t('shop')+'</h2><label>Choose a participating store</label><select><option>Green Basket · Vijayawada · Demo</option></select><div class="fieldrow topspace"><div><label>Starting point</label><select id="start"><option value="">Choose where you are</option><option value="entrance" '+(state.start==='entrance'?'selected':'')+'>Entrance marker</option><option value="aisle2" '+(state.start==='aisle2'?'selected':'')+'>Aisle 2 marker</option></select></div><div><label>Budget · rupees</label><input id="budget" type="number" min="1" max="100000" value="'+state.budget+'"></div></div>'+voiceBox('shop-query',state.shopQuery)+consentBox()+'<div class="row topspace"><button data-category="washing">Washing liquid</button><button data-category="charger">Phone charger</button><button data-action="marker">Scan / enter marker</button></div></div><div class="row between"><h3>Products below ₹'+state.budget+'</h3><small>Demo stock records</small></div>'+(!products.length?'<div class="notice">No matches within this budget. Increase the budget or ask staff.</div>':'')+products.map(p=>'<article class="result product '+(!p.stock?'out':'')+'"><div class="product-mark" style="background:'+p.color+'"><span>'+ esc(p.category.toUpperCase().slice(0,6))+'</span></div><div><h3>'+esc(p[state.lang]||p.name)+'</h3><p>₹'+p.price+' · '+esc(p.aisle)+' · '+(p.stock?p.stock+' in demo stock':'Unavailable')+'</p><div class="row"><button data-product="'+p.id+'" '+(!p.stock?'disabled':'')+'>Show directions</button><button data-product-help="'+p.id+'">Ask shop staff</button></div></div></article>').join('')+'</section><aside class="stack">'+(state.product?'<div class="card"><h3>'+esc(state.product[state.lang]||state.product.name)+'</h3>'+mapView(state.product.aisle,true)+'<ol class="steps"><li>Start at '+esc(state.start==='entrance'?'the entrance marker':'the aisle 2 marker')+'.</li><li>Follow the main walkway to '+esc(state.product.aisle)+'.</li><li>Match the product name and price on the shelf.</li></ol><button class="primary" data-action="complete">I found the product</button><button class="topspace" data-action="print-product">Print directions</button></div>':'<div class="card"><h3>Describe what it does</h3><p class="muted">You can ask for something to wash clothes even if you don’t know the product name. Choose a picture, then follow the aisle directions.</p><small>Stock is illustrative. Real store integration is required for actual availability.</small></div>')+facilityBlock()+'</aside></div>';
}
const phrasebook={
 driver:[['Will you take me to River Hostel for 150 rupees?','क्या आप मुझे 150 रुपये में रिवर हॉस्टल ले जाएंगे?','150 రూపాయలకు రివర్ హాస్టల్‌కు తీసుకువెళ్తారా?'],['Please confirm the destination and total fare.','कृपया गंतव्य और कुल किराये की पुष्टि करें।','దయచేసి గమ్యం మరియు మొత్తం చార్జీ నిర్ధారించండి.']],
 shop:[['Where can I find washing liquid?','कपड़े धोने का लिक्विड कहाँ मिलेगा?','బట్టలు ఉతికే లిక్విడ్ ఎక్కడ దొరుకుతుంది?'],['Is this product in stock?','क्या यह सामान उपलब्ध है?','ఈ వస్తువు అందుబాటులో ఉందా?']],
 helper:[['Where is the drinking water point?','पीने का पानी कहाँ मिलेगा?','తాగునీరు ఎక్కడ దొరుకుతుంది?'],['Could you show me the way?','क्या आप मुझे रास्ता दिखा सकते हैं?','దయచేసి దారి చూపించగలరా?']]
};
const langIndex={en:0,hi:1,te:2};
function talk(){
 return assistant(t('talk'))+'<div class="segmented">'+[['driver','Auto Driver'],['shop','Shop Staff'],['helper','Local Helper']].map(([v,label])=>'<button data-context="'+v+'" class="'+(state.context===v?'active':'')+'">'+label+'</button>').join('')+'</div><div class="grid2"><section class="card"><h2>Understand each other</h2>'+(state.context==='shop'&&state.product?'<p class="notice">Selected item · '+esc(state.product[state.lang]||state.product.name)+' · ₹'+state.product.price+' · '+esc(state.product.aisle)+'</p>':'')+'<div class="language-detection-note">Each speaker’s language is identified automatically.</div><div id="messages" class="topspace" aria-live="polite">'+state.messages.map(m=>'<article class="message '+(m.other?'other':'')+'"><small>'+esc(languageName(m.from))+' → '+esc(languageName(m.to))+'</small><p>'+esc(m.text)+'</p><strong>'+esc(m.translated)+'</strong><p><button data-play-message="'+m.id+'">◖ Hear translation</button></p></article>').join('')+'</div><label class="topspace" for="conversation">What would you like to say?</label><textarea id="conversation" maxlength="450" placeholder="'+t('say')+'"></textarea><div class="row topspace"><button class="primary" data-action="translate">Translate my words</button><button data-action="translate-reply">Translate their reply</button></div><div class="row topspace"><button class="mic" data-action="mic" data-target="conversation" data-speaker="self" aria-label="Speak your words">🎙</button><span>You</span><button class="mic" data-action="mic" data-target="conversation" data-speaker="other" aria-label="Other person speaks">🎙</button><span>Other speaker</span></div><div id="voice-status" class="status" role="status">'+t(state.status)+'</div>'+consentBox()+'<small>Suggested phrases work offline. Free-text translations require a connection and are machine generated. Confirm names and numbers together.</small></section><aside class="stack"><div class="card"><h3>Useful things to say</h3>'+phrasebook[state.context].map((p,i)=>'<button class="topspace" style="text-align:left;width:100%" data-phrase="'+i+'">'+esc(p[langIndex[state.from]??0])+'</button>').join('')+'</div><div class="card"><h3>Confirm what you agreed</h3><p class="muted">Both people should check the destination and fare before recording an agreement.</p><label>Destination</label><input id="agreed-destination" value="'+esc(state.destination?.en||'')+'" placeholder="Destination"><label class="topspace">Agreed fare · rupees</label><input type="number" id="agreed-fare" min="0" max="100000" value="'+(state.agreement?.fare??'')+'"><label class="row topspace"><input id="confirm-self" type="checkbox" style="width:20px;min-height:20px"> I confirm these details</label><label class="row"><input id="confirm-other" type="checkbox" style="width:20px;min-height:20px"> Other speaker confirms these details</label><button data-action="agreement" class="primary">Record agreement</button>'+(state.agreement?'<p class="notice">Agreed · '+esc(state.agreement.destination)+' · ₹'+state.agreement.fare+'</p><button data-action="print-agreement">Print agreement slip</button>':'')+'</div><button data-action="complete">We understood each other</button><button data-action="help">'+t('help')+'</button></aside></div>';
}
function languageOptions(selected){return Object.entries(langs).map(([v,l])=>'<option value="'+v+'" '+(selected===v?'selected':'')+'>'+l+'</option>').join('');}
function staff(){
 if(!state.staffToken)return '<div class="card" style="max-width:480px;margin:40px auto"><span class="eyebrow">Staff access</span><h2>Keep local information useful.</h2><p>Demo PIN protection. Traveller assistance is available without signing in.</p><form id="staff-login"><label for="pin">Demo PIN · 2611</label><input id="pin" type="password" inputmode="numeric" autocomplete="off"><button class="primary topspace">Unlock workspace</button></form><small>Prototype protection. Configure STAFF_PIN for deployment.</small></div>';
 const done=state.metrics.filter(x=>x.event==='completed'),times=done.map(x=>x.duration).sort((a,b)=>a-b),median=times.length?times[Math.floor(times.length/2)]:0;
 return '<div class="row between"><div><span class="eyebrow">Staff workspace</span><h2>Local records & pilot review</h2></div><button data-action="staff-logout">Lock workspace</button></div><p class="notice">Demo records only. Saving updates changes subsequent traveller answers across devices. Metrics are anonymous events, not a claim of real-world impact.</p><div class="cards topspace"><div class="card"><h2>'+done.length+'</h2>Completed tasks</div><div class="card"><h2>'+median+'s</h2>Median completed task time</div><div class="card"><h2>'+state.metrics.filter(x=>x.event==='staff_help').length+'</h2>Staff-help requests</div></div><div class="card topspace"><h3>Transport records</h3>'+state.data.transport.map(o=>'<form class="staff-form result" data-kind="transport" data-id="'+o.id+'"><h3>'+esc(o.label)+'</h3><div class="fieldrow"><div><label>Estimated fare</label><input name="fare" type="number" min="0" value="'+o.fare+'"></div><div><label>Wait · minutes</label><input name="wait" type="number" min="0" value="'+o.wait+'"></div></div><label class="topspace">Boarding point</label><input name="bay" value="'+esc(o.bay)+'"><button class="primary topspace">Save transport</button></form>').join('')+'</div><div class="card topspace"><h3>Supermarket records</h3>'+state.data.products.map(p=>'<form class="staff-form result" data-kind="product" data-id="'+p.id+'"><h3>'+esc(p.name)+'</h3><div class="fieldrow"><div><label>Price</label><input name="price" type="number" min="0" value="'+p.price+'"></div><div><label>Stock</label><input name="stock" type="number" min="0" value="'+p.stock+'"></div></div><label class="topspace">Aisle</label><input name="aisle" value="'+esc(p.aisle)+'"><button class="primary topspace">Save product</button></form>').join('')+'</div><div class="card topspace"><div class="row between"><h3>Pilot event log</h3><button data-action="export">Download metrics CSV</button></div><div class="tablewrap"><table><thead><tr><th>Event</th><th>Task</th><th>Language</th><th>Duration</th><th>Time</th></tr></thead><tbody>'+state.metrics.slice(-30).reverse().map(m=>'<tr><td>'+esc(m.event)+'</td><td>'+esc(m.task)+'</td><td>'+esc(m.lang)+'</td><td>'+m.duration+'s</td><td>'+esc(new Date(m.at).toLocaleString())+'</td></tr>').join('')+'</tbody></table></div></div>';
}
function offline(){
 let s;try{s=JSON.parse(localStorage.getItem('vv-summary')||'null');}catch{}
 return '<div class="card"><h2>You’re offline</h2><p>New searches, translations and bookings are paused. Your last saved directions remain below.</p>'+(s?'<small>Saved '+esc(new Date(s.at).toLocaleString())+'</small><h3 class="topspace">'+scriptNames(s.destination||{en:s.product?.name})+'</h3><p>'+esc(s.option?.bay||s.product?.aisle||'')+'</p><ol class="steps">'+(s.option?.steps||['Follow the saved aisle location from your chosen entrance.']).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'<p>No journey summary has been saved yet.</p>')+'<button data-action="retry-data">Retry connection</button></div>';
}
function syncInteractiveMaps(){
 if(typeof window.VaaniMaps==='undefined')return;
 const destination=state.externalDestination||state.destination?.en||'';
 window.VaaniMaps.sync({
  lang:state.lang,
  origin:originValue()||state.venue?.place||'',
  originPoint:state.mode==='mobile'&&!state.pickup&&state.userLocation?{latitude:state.userLocation.latitude,longitude:state.userLocation.longitude}:null,
  destination,
  travelMode:state.travelMode,
  places:state.nearby?.places||[],
  selectedId:state.nearbyPlace?.id||'',
  onSelect:id=>selectNearby(id)
 });
}
function render(){
 document.documentElement.lang=state.lang;document.body.classList.toggle('mobile',state.mode==='mobile');
 if(!state.data){$('#app').innerHTML='<main class="content"><h1>Vaani Vantena</h1><p>Loading local records…</p></main>';return;}
 $('#app').innerHTML=shell(!state.online?offline():({home,translator:translatorPage,travel:state.mode==='mobile'?()=>home(true):travel,talk,shop:state.mode==='mobile'?mobileShop:shop,staff}[state.page]||home)());
 syncInteractiveMaps();
}
function extractDestination(input){
 const text=input.trim();
 const match=text.match(/(?:\b(?:go|travel|ride)\s+(?:to\s+)?|\b(?:cab|taxi|bus|auto|train)\s+(?:to|for)\s+|\btake me to\s+|\bget to\s+)(.+)/i)
  ||text.match(/\b(?:need|want|book|get)\s+(?:me\s+)?(?:an?\s+)?(?:cab|taxi|auto|bus|train)\s+(?:(?:to|for)\s+)?(.+)/i)
  ||text.match(/^(hyderabad|vijayawada|guntur|bengaluru|chennai|mumbai|delhi|pune|visakhapatnam)(?:\s+please)?[.!?]?$/i)
  ||text.match(/^(?:मुझे|हमें|मेरे को)\s+(.+?)\s+(?:जाना|पहुंचना|पहुँचना)/)
  ||text.match(/^(?:నాకు\s+)?(.+?)\s*(?:కి|కు)\s*(?:వెళ్లాలి|వెళ్ళాలి|వెళ్లాలనుకుంటున్నాను)/)
  ||text.match(/\bmujhe\s+(.+?)\s+jana\b/i);
 if(!match)return null;
 const place=match[1].replace(/[.!?]+$/,'').replace(/\s+(?:with|for|under|by)\s+.*$/i,'').replace(/\s+(?:today|tomorrow|tonight|please).*$/i,'').trim();
 return place.length>1&&place.length<=160?place:null;
}
function normalizeRequest(text){
 const terms={'\u092c\u0938':'bus','\u0915\u0948\u092c':'cab','\u091f\u0948\u0915\u094d\u0938\u0940':'cab','\u0911\u091f\u094b':'auto','\u091f\u094d\u0930\u0947\u0928':'train','\u0c2c\u0c38\u0c4d\u0c38\u0c41':'bus','\u0c15\u0c4d\u0c2f\u0c3e\u0c2c\u0c4d':'cab','\u0c06\u0c1f\u0c4b':'auto','\u0c30\u0c48\u0c32\u0c41':'train'};
 for(const [term,replacement] of Object.entries(terms))text=text.replaceAll(term,replacement);

 const words={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twenty:20,thirty:30,fifty:50,hundred:100};
 return text.toLowerCase().replace(/[\u0966-\u096f\u0c66-\u0c6f]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0xc66?0xc66:0x966)))
 .replace(/\b(one|two|three|four|five) hundred(?: and (ten|twenty|thirty|fifty))?\b/g,(_,a,b)=>String(words[a]*100+(words[b]||0)))
 .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty|hundred)\b/g,w=>String(words[w]));
}
async function ask(id,interpretation={}){
 const input=$('#'+id)?.value.trim()||'';if(!input)return toast('Say what you need, or type a request.');
 const seq=++requestSeq;stopSpeech();state.reply='';state.aiTip='';state.routeSummary=null;state.heard=input;state.canonicalRequest=interpretation.english||input;
 const source=interpretation.language||detectScript(input);state.detectedLanguage=source;state.lang=langs[source]?source:'en';
 if(id==='shop-query')state.shopQuery=input;else state.query=input;
 setStatus('processing');
 const answer=(en,hi,te)=>{state.reply=state.lang==='hi'?hi:state.lang==='te'?te:en;};
 try{
 const text=normalizeRequest(state.canonicalRequest),numbers=text.match(/[0-9]+/g),entities=routeEntities(state.canonicalRequest),intent=predictIntent(state.canonicalRequest,INTENT_MODEL);
 if(/^(stop|cancel|रुको|ఆపు)[.!?]?$/.test(text)){stopSpeech();voice.stop();return;}
 if(/^(home|go home|back|वापस|వెనక్కి)[.!?]?$/.test(text)){nav('home');return;}
 if(/^(start over|new journey|clear)[.!?]?$/.test(text)){await action('new-request');return;}
 if(/^(?:open|show)(?: it)?(?: in)? (?:google )?maps[.!?]?$/i.test(text)){const url=state.nearby?.links?.search||buildMapLinks({point:state.userLocation,origin:originValue(),destination:state.externalDestination||state.destination?.en||''}).driving;location.href=url;return;}
 if(state.online&&id!=='conversation'){
  if(state.mode==='mobile'&&!state.pickup&&!state.userLocation&&!state.locationError&&navigator.geolocation){
   await Promise.race([ensurePosition(),new Promise(r=>setTimeout(r,2200))]);if(seq!==requestSeq)return;
  }
  let aiResult=null;
  try{
   aiResult=await api('ai/assist','POST',{
    text:input,
    spokenLanguage:source,
    location:state.userLocation?{latitude:state.userLocation.latitude,longitude:state.userLocation.longitude}:null,
    locationLabel:state.locationLabel,
    locationCity:state.locationCity,
    mode:state.mode,
    venuePlace:state.venue?.place||'',
    pickup:state.pickup,
    page:state.page,
    localTime:new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}),
    activeDestination:state.externalDestination||state.destination?.en||'',
    activeProduct:state.product?.name||''
   });
  }catch{}
  if(seq!==requestSeq)return;
  if(aiResult?.ai===true){
   if(aiResult.quotaExceeded)window.VaaniMaps?.triggerQuotaExceeded();
   const aiLang=langs[aiResult.language]?aiResult.language:state.lang;
   state.detectedLanguage=aiLang;state.lang=aiLang;
   if(aiResult.locationLabel){state.locationLabel=aiResult.locationLabel;state.locationCity=aiResult.locationCity||state.locationCity;}
   state.aiTip=aiResult.tip||'';
   state.routeSummary=aiResult.routeSummary||null;
   const setAiReply=()=>{state.reply=aiResult.reply;state.replySpeechText=aiResult.reply;state.replySpeechLanguage=aiLang;};
   if(aiResult.action==='travel'&&aiResult.destination){
    state.page='travel';state.facility=null;state.nearby=null;
    if(aiResult.origin)state.pickup=aiResult.origin;
    state.travelMode=aiResult.travelMode||'all';
    const destLower=aiResult.destination.toLowerCase();
    const matched=state.data.destinations.filter(d=>d.id==='guntur'?destLower==='guntur':d.aliases.some(a=>destLower.includes(a.toLowerCase())));
    if(matched.length===1){state.destination=matched[0];state.confirmed=true;state.externalDestination=null;state.candidates=[];state.option=state.data.transport.find(o=>o.id===(state.travelMode==='cab'?'cab':state.travelMode==='train'?'train':'bus'));}
    else{state.externalDestination=aiResult.destination;state.destination=null;state.confirmed=false;state.option=null;state.candidates=[];}
    await loadTravelOptions(seq);if(seq!==requestSeq)return;
    setAiReply();render();return;
   }
   if(aiResult.action==='nearby'&&aiResult.nearbyCategory){
    state.page='travel';state.facility=null;
    if(aiResult.nearbyResult&&Array.isArray(aiResult.nearbyResult.places)){
     state.nearby=aiResult.nearbyResult;state.nearbyPlace=null;state.walking=null;setAiReply();render();
     if(state.nearby.places[0])await selectNearby(state.nearby.places[0].id,seq);
     return;
    }
    await findNearby(aiResult.nearbyCategory,seq);if(seq!==requestSeq)return;
    setAiReply();render();return;
   }
   if(aiResult.action==='shop'){
    state.page='shop';state.shopQuery=input;state.product=null;state.nearby=null;completed=false;
    const cats=matchCategories((aiResult.shopQuery||'')+' '+input);
    if(cats.length){state.shopCategories=cats.slice(0,2);state.category=cats[0];}
    const b=aiResult.budget||queryBudget(text+' '+input);
    state.budgetExplicit=b!==null;if(b!==null)state.budget=b;
    const products=matchingProducts().filter(p=>p.stock>0).sort((x,y)=>x.price-y.price);
    state.product=products[0]||null;
    setAiReply();persistSummary();render();return;
   }
   if(aiResult.action==='facility'&&aiResult.facilityId){
    state.page='travel';state.nearby=null;state.facility=state.data.facilities.find(f=>f.id===aiResult.facilityId)||state.data.facilities[0];
    setAiReply();render();return;
   }
   if(aiResult.action==='talk'){
    state.context=aiResult.talkContext||'helper';nav('talk');setAiReply();render();return;
   }
   if(aiResult.action==='translate'){
    if(aiResult.translateTarget&&TRANSLATION_LANGUAGES[aiResult.translateTarget])state.translationTarget=aiResult.translateTarget;
    nav('translator');
    if(aiResult.translateText){await translateStandalone({text:aiResult.translateText,from:aiLang,language:aiLang});return;}
    setAiReply();render();return;
   }
   if(aiResult.origin){
    if(state.mode==='mobile'){state.pickup=aiResult.origin;state.locationError='';}
    else{const v=inferVenue('I am at '+aiResult.origin);if(v)setVenue(v);}
   }
   if(state.page==='travel'&&!state.destination&&!state.externalDestination&&!state.nearby&&!state.facility)state.page='home';
   setAiReply();render();return;
  }
 }
 const translationCommand=parseTranslationRequest(state.canonicalRequest);
 if(translationCommand){state.translationTarget=translationCommand.target;nav('translator');if(translationCommand.text)await translateStandalone({text:translationCommand.text,from:'en',language:source});return;}
 if(/^(?:open )?translator[.!?]?$/i.test(text)){nav('translator');return;}
 const category=nearbyCategory(text);
 if(category){state.page='travel';await findNearby(category,seq);if(seq===requestSeq){state.reply=nearbyReply({category,result:state.nearby,language:state.lang});render();}return;}
 if(/^(open |go to )?supermarket[.!?]?$/.test(text)){nav('shop');return;}
 const venue=inferVenue(state.canonicalRequest);if(venue&&state.mode==='mobile'){state.pickup=venue.place;state.locationError='';answer('Starting point updated. Tell me where you need to go.','शुरुआत की जगह बदल गई है। कहाँ जाना है?','ప్రారంభ స్థలం మార్చబడింది. ఎక్కడికి వెళ్లాలి?');render();return;}if(venue){setVenue(venue);answer('Starting point updated. Where would you like to go?','शुरुआत की जगह बदल गई है। आपको कहाँ जाना है?','ప్రారంభ స్థలం మార్చబడింది. మీరు ఎక్కడికి వెళ్లాలి?');render();return;}
 if(/(?:talk|speak|translate).*(?:driver|staff|helper)/.test(text)){state.context=/staff/.test(text)?'shop':/driver/.test(text)?'driver':'helper';nav('talk');return;}
 if(outOfScopeRequest(state.canonicalRequest)){answer('I can help with journeys, nearby places, supermarket items and translation. Which of those do you need?','मैं सफर, आसपास की जगहें, दुकान का सामान और अनुवाद में मदद कर सकता हूँ। इनमें से क्या चाहिए?','ప్రయాణాలు, దగ్గరలోని ప్రదేశాలు, దుకాణం వస్తువులు, అనువాదంలో సహాయం చేయగలను. మీకు ఏది కావాలి?');render();return;}
 const categories=matchCategories(state.canonicalRequest+' '+input);
 const facilityRequest=/\b(?:drinking water|toilets?|restrooms?|washrooms?|water point|essentials stall)\b|पीने का पानी|शौचालय|తాగునీరు|మరుగుదొడ్డి/.test(text);
 if(!categories.length&&!facilityRequest&&intent.accepted&&intent.label.startsWith('shop:'))categories.push(intent.label.slice(5));
 const explicitTravel=!!entities.destination&&(/\b(?:go|travel|reach|ride|cab|taxi|bus|train|rickshaw)\b|जाना|जाने|पहुँच|पहुंच|వెళ్ల|వెళ్ళ|చేర/.test(text)||intent.accepted&&intent.label.startsWith('travel:'));
 const shopping=id==='shop-query'||categories.length>0&&!explicitTravel;
 if(shopping){
  state.page='shop';state.shopQuery=input;state.product=null;state.nearby=null;completed=false;
  const budget=queryBudget(text+' '+input);
  if(!categories.length&&budget===null){answer('Describe one item, such as milk, rice, shampoo or detergent. This demo catalogue now has '+state.data.products.length+' products.','दूध, चावल, शैम्पू या डिटर्जेंट जैसी कोई चीज़ बताएँ। डेमो में '+state.data.products.length+' उत्पाद हैं।','పాలు, బియ్యం, షాంపూ లేదా డిటర్జెంట్ వంటి వస్తువు చెప్పండి. డెమోలో '+state.data.products.length+' వస్తువులు ఉన్నాయి.');render();return;}
  if(categories.length){state.shopCategories=/\band\b|और|మరియు/.test(text)?categories:categories.slice(0,1);state.category=state.shopCategories[0];}
  state.budgetExplicit=budget!==null;if(budget!==null)state.budget=budget;
  const products=matchingProducts().filter(p=>p.stock>0).sort((x,y)=>x.price-y.price);
  state.product=products.find(p=>text.includes(p.id))||products[0]||null;
  if(state.product)state.reply=productReply({product:state.product,language:state.lang,otherCount:Math.max(0,products.length-1)});
  else {const requested=state.data.products.find(p=>p.category===state.category);state.reply=noProductReply({query:requested?.[state.lang]||requested?.name||input,budget:state.budgetExplicit?state.budget:null,language:state.lang});}
  persistSummary();render();return;
 }
 state.page='travel';state.facility=null;state.nearby=null;
 const facility=state.data.facilities.find(f=>text.includes(f.id)||text.includes(f.name.toLowerCase()));
 if(facility){state.facility=facility;answer('Nearby locations and local conversation help are below.','आसपास की जगहें और बातचीत की मदद नीचे है।','సమీప ప్రదేశాలు, సంభాషణ సహాయం కింద ఉన్నాయి.');render();return;}
 if(state.destination&&!state.confirmed&&/^(yes|confirm|हाँ|అవును)/.test(text)){state.confirmed=true;await loadTravelOptions(seq);state.reply=journeyReply({destination:state.destination.en,origin:state.pickup,mode:state.travelMode,result:state.travelResults,language:state.lang});render();return;}
 let requestedMode=/\b(?:cab|taxi|uber|rapido|ola)\b|कैब|टैक्सी|క్యాబ్/.test(text)?'cab':/\bbus\b|बस|బస్సు/.test(text)?'bus':/\btrain|railway\b|ट्रेन|రైలు/.test(text)?'train':/\bauto\b|ऑटो|ఆటో/.test(text)?'auto':null;
 if(!requestedMode&&intent.accepted&&intent.label.startsWith('travel:')&&intent.label!=='travel:all')requestedMode=intent.label.slice(7);
 if(requestedMode)state.travelMode=requestedMode;else if(entities.destination)state.travelMode=intent.accepted&&intent.label.startsWith('travel:')?intent.label.slice(7):'all';
 if(/tomorrow/.test(text)){const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);state.travelDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(tomorrow);}
 const route=text.match(/\bfrom\s+(.+?)\s+to\s+(.+)/i);if(entities.origin)state.pickup=entities.origin;else if(route)state.pickup=route[1].trim();
 const destinationText=(entities.destination||text).toLowerCase();
 let matches=state.data.destinations.filter(d=>d.id==='guntur'?destinationText==='guntur':d.aliases.some(alias=>destinationText.includes(alias.toLowerCase())));
 if(/east|पूर्व|తూర్పు/.test(text))matches=matches.filter(d=>d.id==='river-east');
 if(matches.length>1){state.candidates=matches;state.destination=null;state.option=null;state.externalDestination=null;answer('Which landmark is closest to your destination?','आपकी मंज़िल किस निशान के पास है?','మీ గమ్యస్థానం ఏ గుర్తు దగ్గర ఉంది?');render();return;}
 const external=entities.destination||(route?route[2].replace(/\s+by\s+.*$/i,'').trim():extractDestination(state.canonicalRequest));
 if(matches.length===1){state.destination=matches[0];state.confirmed=true;state.externalDestination=null;state.candidates=[];state.option=state.data.transport.find(o=>o.id===(requestedMode==='cab'?'cab':requestedMode==='train'?'train':'bus'));}
 else if(/kontoor|kuntur|gunthur|gunturu/.test(text)){chooseDestination('guntur');answer('Did you mean Guntur?','क्या आपका मतलब गुंटूर है?','మీరు గుంటూరు అని అన్నారా?');render();return;}
 else if(external){state.externalDestination=external;state.destination=null;state.confirmed=false;state.option=null;state.candidates=[];}
 else if(!state.destination&&!state.externalDestination){answer('Where do you need to go? A place name is enough.','कहाँ जाना है? जगह का नाम बता दें।','ఎక్కడికి వెళ్లాలి? ప్రదేశం పేరు చెప్పండి.');render();return;}
 await loadTravelOptions(seq);if(seq!==requestSeq)return;
 state.reply=journeyReply({destination:state.externalDestination||state.destination.en,origin:state.pickup||(state.mode==='kiosk'?state.venue.place:''),mode:state.travelMode,result:state.travelResults,language:state.lang});
 render();
 }catch(e){if(seq===requestSeq){toast(e.message);setStatus('clarify');}}finally{if(seq===requestSeq){if(state.status==='processing')setStatus('idle');if(state.reply){reply(state.reply);await respond();}}}
}
function chooseDestination(id){state.externalDestination=null;state.destination=state.data.destinations.find(d=>d.id===id);state.candidates=[];state.confirmed=false;state.option=null;state.failed=0;state.reply='Please confirm this destination and landmark before comparing options.';render();}
function listen(target,speaker='self'){
 output.unlock();stopSpeech();voiceTarget=target;voiceSpeaker=speaker;
 if(!state.online){toast('Voice needs a connection. Your saved directions remain available.');return;}
 if(state.simulation){modal('<h3>Test a spoken request</h3><p>Enter words to test the same flow without recording.</p><textarea id="sim-text"></textarea><button class="primary topspace" data-sim-target="'+esc(target)+'">Use transcript</button>');return;}
 voice.start('auto',{purpose:target==='translation-input'?'translation':target==='conversation'?'conversation':'command',target:target==='translation-input'?state.translationTarget:speaker==='other'?state.from:state.to});
}

function help(){metric('staff_help');modal('<h3>'+t('help')+'</h3><p>Demo terminal help desk · beside the main entrance.</p><p>Ask a staff member to check your destination, departure or product. No staff member has been contacted automatically.</p><button class="primary" data-context="helper">Open Local Helper conversation</button>');}
async function share(){
 if(!state.destination||!state.option)return toast('Select a journey first.');
 try{const s=await api('journeys','POST',{destination:state.destination.id,option:state.option.id,lang:state.lang,priority:state.priority,bags:state.bags});state.share=s;const qr=qrcode(0,'M');qr.addData(s.url);qr.make();modal('<h3>Continue on your phone</h3><p>Scan to recover this journey. Link expires in 30 minutes.</p><div class="qr">'+qr.createSvgTag(5,12)+'</div><label>Shared journey URL</label><input readonly id="share-url" value="'+esc(s.url)+'"><div class="row topspace"><button class="primary" data-action="copy-share">Copy link</button><button data-action="open-share">Open mobile journey</button></div><small>The link grants access to the saved destination and directions. Share only with the person continuing this journey.</small>');}catch(e){toast(e.message);}
}
function printSlip(kind='journey'){
 const dest=state.destination,o=state.option,p=state.product,a=state.agreement;
 if(kind==='agreement'&&!a||kind==='product'&&!p||kind==='journey'&&(!dest||!o))return toast('Choose the details before printing.');
 let html='<h2>Vaani Vantena</h2><p class="badge">DEMO · INVALID FOR TRAVEL</p>';
 if(kind==='product')html+='<h3>'+esc(p[state.lang]||p.name)+'</h3><p>'+esc(p.te)+'</p><p>'+esc(p.aisle)+' · ₹'+p.price+'</p><p>Start at '+esc(state.start)+'. Follow the main walkway to the aisle.</p>';
 else if(kind==='agreement')html+='<h3>'+esc(a.destination)+'</h3><p>Fare agreed by both speakers · ₹'+a.fare+'</p><p>Conversation record only. This is not a ticket.</p>';
 else html+='<h3>'+scriptNames(dest)+'</h3><p>'+esc(o.label)+'</p><p>'+esc(o.bay)+'</p><p>'+((a&&a.destination.toLowerCase()===dest.en.toLowerCase())?'Agreed ₹'+a.fare:'Estimated ₹'+o.fare)+'</p><ol>'+o.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>';
 html+='<small>'+esc(new Date().toLocaleString())+'<br>Demo records. Verify with staff.</small>';
 document.querySelector('.printonly')?.remove();const sheet=document.createElement('section');sheet.className='printonly';sheet.innerHTML=html;document.body.appendChild(sheet);window.print();
}
function end(){
 positionSequence++;positionPromise=null;
 history.replaceState(null,'',location.pathname);
 requestSeq++;stopSpeech();voice.stop();const keep={data:state.data,mode:state.mode,lang:state.lang,online:state.online,simulation:state.simulation};state={...state,page:'home',shopCategories:['washing'],budgetExplicit:false,replySpeechText:'',replySpeechLanguage:'en',userLocation:null,locationLabel:'',locationCity:'',locationError:'',locationStatus:'idle',nearby:null,nearbyPlace:null,walking:null,aiTip:'',routeSummary:null,translation:null,translationDraft:'',translationBusy:false,externalDestination:null,travelResults:null,travelMode:'all',pickup:'',travelDate:'',detectedLanguage:null,typing:false,heard:'',destination:null,option:null,product:null,share:null,query:'',shopQuery:'',messages:[],agreement:null,candidates:[],confirmed:false,reply:'',staffToken:null,consent:false,failed:0,lastAction:Date.now(),warned:false,started:Date.now(),...keep};localStorage.removeItem('vv-summary');responseTranslations.clear();close();render();toast('Session ended. Shared journey links remain valid until expiry.');
}
async function translateTurn(other=false,phrase=null,recording=null){
 const text=recording?.text||(phrase?phrase[langIndex[state.from]??0]:$('#conversation').value.trim());if(!text)return toast('Enter or speak a message first.');
 const from=recording?.from||(phrase&&langIndex[state.from]===undefined?'en':other?state.to:state.from),to=other?state.from:state.to;setStatus('processing');
 try{
 const translated=phrase?phrase[langIndex[to]]:await translate(text,from,to);
 state.messages.push({id:crypto.randomUUID(),text,translated,from,to,other});render();speak(translated,to);
 }catch(e){toast(e.message);setStatus('clarify');}
}
async function loadData(){state.data=await api('data');localStorage.setItem('vv-records',JSON.stringify(state.data));if(state.option)state.option=state.data.transport.find(o=>o.id===state.option.id);if(state.product)state.product=state.data.products.find(p=>p.id===state.product.id);}
async function action(name,el){
 switch(name){
 case 'close':close();break;
 case 'settings':settings();break;
 case 'venues':showVenues();break;
 case 'use-location':await ensurePosition(true);close();if(state.nearby)await findNearby(state.nearby.category,++requestSeq);else if(state.destination||state.externalDestination)await loadTravelOptions(++requestSeq);render();break;
 case 'starting-place':modal('<h3>Where are you starting?</h3><label for="mobile-origin">Place name or address</label><input id="mobile-origin" value="'+esc(state.pickup)+'" placeholder="Your starting place"><button class="primary topspace" data-action="save-starting-place">Use this place</button>');break;
 case 'save-starting-place':{const value=$('#mobile-origin').value.trim();if(value.length<2||value.length>180)return toast('Enter a place name or address.');state.pickup=value;close();if(state.nearby)await findNearby(state.nearby.category,++requestSeq);else if(state.destination||state.externalDestination)await loadTravelOptions(++requestSeq);render();break;}
 case 'nearby-cabs':state.travelMode='cab';{const place=state.nearbyPlace;state.externalDestination=place?place.name+', '+place.address:'Nearby '+state.nearby.category;state.destination=null;state.option=null;state.nearby=null;state.reply=place?'Cab services for the selected place are below.':'Choose your destination in the cab provider. Nearby places are also available in Maps.';await loadTravelOptions(++requestSeq);}break;
 case 'translator-submit':await translateStandalone();break;
 case 'translator-listen':if(state.translation)speak(state.translation.text,state.translation.target);break;
 case 'translator-copy':if(state.translation){try{await navigator.clipboard.writeText(state.translation.text);toast('Translation copied.');}catch{modal('<h3>Your translation</h3><textarea readonly>'+esc(state.translation.text)+'</textarea>');}}break;

 case 'custom-venue':{if(state.mode!=='kiosk')return;const place=$('#custom-venue').value.trim(),type=$('#venue-type').value;if(place.length<2||place.length>180)return toast('Enter a place name or address.');setVenue({id:'custom',type,name:VENUES.find(v=>v.type===type)?.name||'Public place',place,city:'',localLanguage:localLanguageForPlace(place)});break;}
 case 'copy-route':{const text=originLabel()+' to '+(state.externalDestination||state.destination?.en||'')+' · '+(state.travelDate||todayISO());try{await navigator.clipboard.writeText(text);toast('Journey details copied.');}catch{modal('<h3>Your journey details</h3><textarea readonly>'+esc(text)+'</textarea>');}break;}

 case 'new-request':state.nearby=null;state.nearbyPlace=null;state.walking=null;state.travelResults=null;state.travelMode='all';state.externalDestination=null;state.destination=null;state.option=null;state.candidates=[];state.query='';state.heard='';nav('home');break;
 case 'show-keyboard':state.typing=!state.typing;{const entry=$('#text-entry');if(entry)entry.hidden=!state.typing;$('#'+(state.page==='translator'?'translation-input':state.page==='shop'?'shop-query':'query'))?.focus();}break;
 case 'end':end();break;
 case 'stop':stopSpeech();voice.stop();break;
 case 'welcome-speak':listen('query');break;
 case 'retry-voice':close();listen(voiceTarget,voiceSpeaker);break;
 case 'type-request':close();state.typing=true;{const entry=$('#text-entry');if(entry)entry.hidden=false;}$('#'+voiceTarget)?.focus();break;
 case 'replay':await respond();break;
 case 'mic':listen(el.dataset.target,el.dataset.speaker);break;
 case 'ask':await ask('query');break;
 case 'search-shop':await ask('shop-query');break;
 case 'confirm-destination':state.confirmed=true;state.reply='Your transport services are below.';await loadTravelOptions(++requestSeq);render();break;
 case 'paste':try{$('#query').value=await navigator.clipboard.readText();state.query=$('#query').value;}catch{toast('Paste permission unavailable. Use your keyboard or long-press in the destination field.');$('#query').focus();}break;
 case 'share':await share();break;
 case 'copy-share':try{await navigator.clipboard.writeText($('#share-url').value);toast('Journey link copied.');}catch{$('#share-url').select();toast('Select and copy the link manually.');}break;
 case 'open-share':location.href=state.share.url;break;
 case 'delete-share':if(state.share){await api('journeys/'+state.share.token,'DELETE');state.share=null;toast('Shared journey deleted.');render();}break;
 case 'print':printSlip();break;
 case 'print-product':printSlip('product');break;
 case 'print-agreement':printSlip('agreement');break;
 case 'booking':modal('<h3>Continue with a provider</h3><p>Destination: '+esc(state.destination?.en||state.externalDestination||'')+'</p>'+providerLinks(state.destination?.en||state.externalDestination||'')+'<small>Vaani guides you to the provider. A ticket or cab is booked only after you confirm it there.</small>');break;
 case 'demo-booking':close();toast('Demo selection confirmed. No ticket issued and no payment taken.');break;
 case 'translate':await translateTurn();break;
 case 'translate-reply':await translateTurn(true);break;
 case 'agreement':{const destination=$('#agreed-destination').value.trim(),fare=Number($('#agreed-fare').value);if(!destination||!$('#agreed-fare').value||fare<0||fare>100000||!$('#confirm-self').checked||!$('#confirm-other').checked)return toast('Enter destination and fare, then ask both speakers to confirm.');state.agreement={destination,fare};render();toast('Both-speaker confirmation recorded.');break;}
 case 'marker':modal('<h3>Store location marker</h3><p>Enter a demo marker code. ENTRANCE or AISLE2 selects your fixed starting point. Phone camera scanning can open the printed marker URL below.</p><input id="marker" placeholder="ENTRANCE or AISLE2"><button class="primary topspace" data-action="apply-marker">Use marker</button><button class="topspace" data-action="print-marker">Show entrance QR</button>');break;
 case 'apply-marker':{const code=$('#marker').value.trim().toUpperCase();if(!['ENTRANCE','AISLE2'].includes(code))return toast('Use ENTRANCE or AISLE2 for this demo.');state.start=code==='ENTRANCE'?'entrance':'aisle2';close();render();break;}
 case 'print-marker':{const qr=qrcode(0,'M');qr.addData(location.origin+'/?store=green&marker=entrance');qr.make();modal('<h3>Green Basket · Entrance marker</h3><div class="qr">'+qr.createSvgTag(5,10)+'</div><p>Scan with your phone camera to open the store at its entrance.</p>');break;}
 case 'help':help();break;
 case 'complete':if(completed){toast('This task is already marked complete. Start another journey to record a new task.');break;}completed=true;metric('completed');toast('Task completion recorded. Thank you for testing.');break;
 case 'retry-data':try{await loadData();state.online=true;render();}catch(e){toast(e.message);}break;
 case 'staff-logout':state.staffToken=null;render();break;
 case 'export':{const csv=['event,task,language,duration_seconds,time',...state.metrics.map(m=>[m.event,m.task,m.lang,m.duration,m.at].join(','))].join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='vaani-pilot-metrics.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);break;}
 }
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button,[data-nav]');if(!el)return;state.lastAction=Date.now();
 try{
 if(['mic','ask','search-shop','translator-submit','replay','translator-listen'].includes(el.dataset.action))output.unlock();
 if(el.dataset.nearbyPlace){await selectNearby(el.dataset.nearbyPlace);return;}
 if(el.dataset.venue){if(state.mode!=='kiosk')return;setVenue(VENUES.find(v=>v.id===el.dataset.venue));return;}
 if(el.dataset.travelMode){state.travelMode=el.dataset.travelMode;await loadTravelOptions(++requestSeq);return;}
 if(el.dataset.nav){close();nav(el.dataset.nav);if(state.page==='staff'&&state.staffToken){state.metrics=await api('metrics','GET',null,true);render();}return;}
 if(el.dataset.mode){requestSeq++;stopSpeech();voice.stop();state.translationBusy=false;state.pickup='';state.travelResults=null;state.nearby=null;state.nearbyPlace=null;state.mode=el.dataset.mode;localStorage.setItem('vv-mode-v3',state.mode);close();state.lastAction=Date.now();render();return;}
 if(el.dataset.destination){chooseDestination(el.dataset.destination);state.confirmed=true;state.page='travel';await loadTravelOptions(++requestSeq);return;}
 if(el.dataset.priority){state.priority=el.dataset.priority;render();return;}
 if(el.dataset.option){state.option=state.data.transport.find(o=>o.id===el.dataset.option);persistSummary();state.reply='Your boarding instructions are ready. You can print them or continue on your phone.';render();return;}
 if(el.dataset.facility){state.facility=state.data.facilities.find(f=>f.id===el.dataset.facility);render();return;}
 if(el.dataset.context){state.context=el.dataset.context;close();nav('talk');return;}
 if(el.dataset.category){state.category=el.dataset.category;state.shopCategories=[el.dataset.category];state.product=null;render();return;}
 if(el.dataset.product){if(!state.start)return toast('Choose your starting point first.');state.product=state.data.products.find(p=>p.id===el.dataset.product);persistSummary();render();return;}
 if(el.dataset.productHelp){state.product=state.data.products.find(p=>p.id===el.dataset.productHelp);state.context='shop';nav('talk');return;}
 if(el.dataset.phrase!==undefined){await translateTurn(false,phrasebook[state.context][Number(el.dataset.phrase)]);return;}
 if(el.dataset.playMessage){const m=state.messages.find(m=>m.id===el.dataset.playMessage);speak(m.translated,m.to);return;}
 if(el.dataset.simTarget){const target=el.dataset.simTarget,text=$('#sim-text').value;close();$('#'+target).value=text;if(target!=='conversation')await ask(target);else await translateTurn(voiceSpeaker==='other');return;}
 if(el.dataset.action)await action(el.dataset.action,el);
 }catch(err){toast(err.message);}
});
document.addEventListener('change',e=>{
 state.lastAction=Date.now();const id=e.target.id,v=e.target.value;
 if(id==='language'){voice.stop();close();state.lang=v;state.from=v;localStorage.setItem('vv-lang',v);stopSpeech();render();}
 if(id==='translation-target'){if(!TRANSLATION_LANGUAGES[v])return;requestSeq++;stopSpeech();voice.stop();state.status='idle';state.translationBusy=false;state.translationTarget=v;state.translation=null;localStorage.setItem('vv-translation-target',v);render();}
 if(id==='travel-date'){state.travelDate=v;loadTravelOptions(++requestSeq);}
 if(id==='bags')state.bags=Math.max(0,Math.min(10,Number(v)||0));
 if(id==='budget'){state.budgetExplicit=true;state.budget=Math.max(1,Math.min(100000,Number(v)||200));render();}
 if(id==='place'){state.train=v==='station';state.option=null;render();}
 if(id==='start'){state.start=v;render();}
 if(id==='from'){voice.stop();state.from=v;}
 if(id==='to'){voice.stop();state.to=v;}
 if(id==='simulation')state.simulation=e.target.checked;
 if(id==='translation-consent')state.consent=e.target.checked;
});
document.addEventListener('input',e=>{state.lastAction=Date.now();if(e.target.id==='translation-input')state.translationDraft=e.target.value;if(e.target.id==='query')state.query=e.target.value;if(e.target.id==='shop-query')state.shopQuery=e.target.value;});
document.addEventListener('keydown',e=>{state.lastAction=Date.now();if(e.key==='Escape'){close();stopSpeech();voice.stop();}if(e.key==='Enter'&&['query','shop-query','translation-input'].includes(e.target.id)){e.preventDefault();if(e.target.id==='translation-input')translateStandalone();else ask(e.target.id);}});
document.addEventListener('submit',async e=>{
 e.preventDefault();try{
 if(e.target.id==='staff-login'){state.staffToken=(await api('staff/login','POST',{pin:$('#pin').value})).token;state.metrics=await api('metrics','GET',null,true);render();}
 if(e.target.classList.contains('staff-form')){const form=e.target,kind=form.dataset.kind,body={id:form.dataset.id,kind,version:state.data.updatedAt};for(const [k,v] of new FormData(form))body[k]=['fare','wait','price','stock'].includes(k)?Number(v):v;state.data=await api('staff/records','PUT',body,true);render();toast('Record saved. Traveller results now use this update.');}
 }catch(err){toast(err.message);}
});
window.addEventListener('offline',()=>{state.online=false;voice.stop();stopSpeech();render();});
window.addEventListener('online',async()=>{try{await loadData();state.online=true;render();toast('Connection restored. Records refreshed.');}catch(e){toast(e.message);}});
setInterval(()=>{
 if(state.mode!=='kiosk'||state.page==='home'||state.staffToken)return;
 const elapsed=Date.now()-state.lastAction;
 if(elapsed>120000){end();return;}
 if(elapsed>100000&&!state.warned){state.warned=true;modal('<h3>Still here?</h3><p>The public screen will clear in 20 seconds. Shared links stay active until their expiry.</p><button class="primary" data-action="close">Keep helping me</button>');}
 if(elapsed<100000)state.warned=false;
},1000);
async function init(){
 render();
 try{
 await loadData();state.from=state.lang;
 const params=new URLSearchParams(location.search),token=params.get('journey');
 if(token){try{const j=await api('journeys/'+encodeURIComponent(token));state.lang=j.lang;state.from=j.lang;state.destination=state.data.destinations.find(d=>d.id===j.destination);state.option=state.data.transport.find(o=>o.id===j.option);state.confirmed=true;state.priority=j.priority;state.bags=j.bags;state.page='travel';state.mode='mobile';state.share={token,url:location.href,expires:j.expires};persistSummary();}catch(e){toast(e.message);}}
 if(params.get('store')==='green'){state.page='shop';state.mode='mobile';state.start=params.get('marker')==='aisle2'?'aisle2':'entrance';}
 if(state.mode==='mobile'&&navigator.permissions?.query){
  navigator.permissions.query({name:'geolocation'}).then(status=>{if(status.state==='granted')ensurePosition();}).catch(()=>{});
 }
 render();
 }catch(e){try{state.data=JSON.parse(localStorage.getItem('vv-records')||'null');}catch{}if(state.data){state.online=false;render();}else{$('#app').innerHTML='<main class="content"><h1>Vaani Vantena</h1><p>'+esc(e.message)+'</p><button onclick="location.reload()">Retry</button></main>';}}
}
init();
if('serviceWorker' in navigator){
 let refreshing=false;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!refreshing){refreshing=true;location.reload();}});
 navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{});
}
