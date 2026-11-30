import {predictIntent,outOfScopeRequest} from './intent-engine.js';
import {INTENT_MODEL} from './intent-model.js';
import {routeEntities,placeName} from './places.js';
import {journeyReply,productReply,noProductReply,nearbyReply} from './task-replies.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {api,seed} from './api.mjs';
import {buildProviderSearch,searchTravel} from './travel.mjs';
import {VENUES,inferVenue,localLanguageForPlace} from './venues.js';
import {buildMapLinks,isMapPoint} from './maps-links.js';
import {nearbyPlaces,walkingRoute,reverseGeocode,computeRouteSummary,isQuotaExceededResponse} from './maps.mjs';
import {detectThreeLanguage,transcribeSpeech,assistUser,synthesizeSpeech} from './ai.mjs';
import {matchCategories,queryBudget,EXTRA_PRODUCTS,mergeCatalog} from './catalog.js';
import {runSpeech} from './speech-runtime.js';
import {normalizeSpeechText,numberWords} from './speech-numbers.js';
import {identifyLanguage} from './speech-language.js';
class Bucket {
 constructor(){this.rows=new Map();}
 async get(key){const value=this.rows.get(key);return value?{text:async()=>value,etag:value}:null;}
 async put(key,value,options={}){
  const current=this.rows.get(key),c=options.onlyIf;
  if(c?.etagMatches&&current!==c.etagMatches||c?.etagDoesNotMatch==='*'&&current)return null;
  this.rows.set(key,value);return {etag:value};
 }
 async delete(key){this.rows.delete(key);}
 async list({prefix=''}){return {objects:[...this.rows.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key})),truncated:false};}
}
function setup(){
 const env={BUCKET:new Bucket(),STAFF_PIN:'testing-pin'};
 const call=(path,method='GET',body,token,origin)=>api(new Request('https://vaani.example/api/'+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{}),...(origin?{origin}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
 return {env,call};
}
test('travellers can read demo records without logging in',async()=>{
 const {call}=setup();const r=await call('data');assert.equal(r.status,200);const d=await r.json();assert.ok(d.products.length>=40);assert.ok(d.destinations.every(x=>x.en&&x.hi&&x.te));
});
test('staff editing and pilot metrics require server authorization',async()=>{
 const {call}=setup();assert.equal((await call('staff/records','PUT',{kind:'product'})).status,401);assert.equal((await call('metrics')).status,401);
});
test('PIN failures are rate limited',async()=>{
 const {call}=setup();for(let i=0;i<5;i++)assert.equal((await call('staff/login','POST',{pin:'bad'})).status,401);
 assert.equal((await call('staff/login','POST',{pin:'testing-pin'})).status,429);
});
test('staff update persists and stale updates are rejected',async()=>{
 const {call}=setup();const {token}=await (await call('staff/login','POST',{pin:'testing-pin'})).json();
 const body={kind:'product',id:'fresh',price:160,stock:0,aisle:'Aisle 9',version:seed.updatedAt};
 assert.equal((await call('staff/records','PUT',body,token)).status,200);
 const d=await (await call('data')).json();assert.equal(d.products[0].stock,0);assert.equal(d.products[0].aisle,'Aisle 9');
 assert.equal((await call('staff/records','PUT',body,token)).status,409);
});
test('invalid stock values cannot corrupt records',async()=>{
 const {call}=setup();const {token}=await (await call('staff/login','POST',{pin:'testing-pin'})).json();
 assert.equal((await call('staff/records','PUT',{kind:'product',id:'fresh',price:160,stock:-1,aisle:'Aisle 9',version:seed.updatedAt},token)).status,400);
});
test('cross-device journey contains only allowlisted state',async()=>{
 const {call}=setup();const r=await call('journeys','POST',{destination:'river',option:'auto',lang:'hi',bags:2,priority:'walk',audio:'secret',transcript:'private'});
 assert.equal(r.status,201);const shared=await r.json();const secondDevice=await (await call('journeys/'+shared.token)).json();
 assert.equal(secondDevice.lang,'hi');assert.equal(secondDevice.option,'auto');assert.equal(secondDevice.audio,undefined);assert.equal(secondDevice.transcript,undefined);
 assert.ok(shared.url.startsWith('https://vaani.example/?journey='));
 await call('journeys/'+shared.token,'DELETE');assert.equal((await call('journeys/'+shared.token)).status,404);
});
test('expired journeys are rejected and removed',async()=>{
 const {call,env}=setup();const token=crypto.randomUUID();await env.BUCKET.put('journey/'+token,JSON.stringify({expires:Date.now()-1000}));
 assert.equal((await call('journeys/'+token)).status,410);assert.equal(await env.BUCKET.get('journey/'+token),null);
});
test('invalid destinations and cross-origin mutations are rejected',async()=>{
 const {call}=setup();assert.equal((await call('journeys','POST',{destination:'unknown',option:'bus',lang:'en'})).status,400);
 assert.equal((await call('journeys','POST',{},null,'https://untrusted.example')).status,403);
});
test('anonymous metrics reject unknown events and remove free text',async()=>{
 const {call}=setup();assert.equal((await call('metrics','POST',{event:'unknown'})).status,400);
 await call('metrics','POST',{event:'completed',task:'shop',lang:'te',duration:26,text:'private words'});
 const {token}=await (await call('staff/login','POST',{pin:'testing-pin'})).json();
 const metrics=await (await call('metrics','GET',undefined,token)).json();assert.equal(metrics[0].text,undefined);assert.equal(metrics[0].duration,26);
});
test('same-language translation works without an external service',async()=>{
 const {call}=setup();const r=await call('translate','POST',{text:'Hello',from:'en',to:'en'});assert.equal((await r.json()).text,'Hello');
 assert.equal((await call('translate','POST',{text:'x'.repeat(451),from:'hi',to:'en'})).status,400);
});
async function client(overrides={}){
 const handlers={};
 const nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,{value:'',innerHTML:'',textContent:'',style:{},hidden:false,classList:{toggle(){}},focus(){}});return nodes.get(id);};
 const document={querySelector:node,querySelectorAll:()=>[],addEventListener:(name,handler)=>{handlers[name]=handler;},documentElement:{},body:{classList:{toggle(){}},appendChild(){}},createElement:()=>({}),};
 const local=new Map();
 const context=vm.createContext({console,document,predictIntent,outOfScopeRequest,INTENT_MODEL,routeEntities,placeName,journeyReply,productReply,noProductReply,nearbyReply,buildProviderSearch,VENUES,inferVenue,localLanguageForPlace,buildMapLinks,isMapPoint,matchCategories,queryBudget,navigator:{onLine:true},window:{},localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},location:{search:'',pathname:'/',origin:'https://vaani.example'},history:{replaceState(){}},setTimeout:()=>0,clearTimeout(){},setInterval(){},URLSearchParams,URL,crypto,Date,structuredClone,fetch:async()=>({ok:true,json:async()=>structuredClone(seed)}),...overrides});
 context.window=context;context.addEventListener=()=>{};
 const source=(await readFile('app.js','utf8')).replace(/\ninit\(\);/,'\n').replace(/^import .*;\r?\n/gm,'');
 vm.runInContext(await readFile('voice.js','utf8'),context);vm.runInContext(await readFile('voice-output.js','utf8'),context);vm.runInContext(source,context);vm.runInContext('state.data='+JSON.stringify(seed),context);
 return {context,node,run:code=>vm.runInContext(code,context),click:dataset=>handlers.click({target:{closest:()=>({dataset})}}),change:(id,value)=>handlers.change({target:{id,value}})};
}
test('all major screens render with escaped external text',async()=>{
 const c=await client();for(const screen of ['home','travel','talk','shop','staff']){c.run('state.page="'+screen+'";render()');assert.ok(c.node('#app').innerHTML.includes('Vaani Vantena'));}
 assert.equal(c.run('esc("<script>")'),'&lt;script&gt;');
});
test('transport ambiguity preserves candidates, selection and confirmation',async()=>{
 const c=await client();c.run('state.page="travel"');c.node('#query').value='River Hostel with two bags';await c.run('ask("query")');
 assert.equal(c.run('state.candidates.length'),2);c.run('chooseDestination("river")');assert.equal(c.run('state.confirmed'),false);
 await c.run('action("confirm-destination")');assert.equal(c.run('state.confirmed'),true);assert.match(c.node('#app').innerHTML,/CHECK WITH A PROVIDER/);
});
test('Hindi and Telugu requests resolve the supported catalogue',async()=>{
 const c=await client();c.run('state.page="shop";state.lang="hi"');c.node('#shop-query').value='कपड़े धोने का लिक्विड 180 रुपये';await c.run('ask("shop-query")');
 assert.equal(c.run('state.category'),'washing');assert.equal(c.run('state.budget'),180);
 c.run('state.lang="te"');c.node('#shop-query').value='ఛార్జింగ్ కేబుల్ 200';await c.run('ask("shop-query")');assert.equal(c.run('state.category'),'charger');
});
test('conversation contexts and unavailable stock are represented',async()=>{
 const c=await client();c.run('state.page="talk";render()');const talk=c.node('#app').innerHTML;assert.match(talk,/Auto Driver/);assert.match(talk,/Shop Staff/);assert.match(talk,/Local Helper/);
 c.run('state.page="shop";state.shopQuery="washing liquid";render()');assert.match(c.node('#app').innerHTML,/Unavailable/);
});
test('staff view renders protected record forms and metrics export',async()=>{
 const c=await client();c.run('state.page="staff";state.staffToken="example";render()');assert.match(c.node('#app').innerHTML,/Save product/);assert.match(c.node('#app').innerHTML,/Download metrics CSV/);
});

test('home speech button starts recognition instead of reading an introduction',async()=>{
 const c=await client();let started=0;
 c.run("voice.start=()=>{state.testAuto=true;}");
 await c.run('action("welcome-speak")');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(c.run("state.testAuto"),true);
});

test('home request opens cab details without navigating pages manually',async()=>{
 const c=await client();c.node('#query').value='I want a cab to Guntur';await c.run('ask("query")');
 assert.equal(c.run('state.page'),'travel');assert.equal(c.run('state.confirmed'),true);assert.equal(c.run('state.option.id'),'cab');assert.match(c.node('#app').innerHTML,/Uber/);assert.doesNotMatch(c.node('#app').innerHTML,/Exit B/);
});

test('spoken supermarket request shows affordable in-stock aisle directions',async()=>{
 const c=await client();c.node('#query').value='I need detergent under two hundred rupees';await c.run('ask("query")');
 assert.equal(c.run('state.page'),'shop');assert.equal(c.run('state.budget'),200);assert.equal(c.run('state.product.id'),'fresh');assert.match(c.node('#app').innerHTML,/Follow the main walkway/);
});

test('uncertain Kontoor pronunciation asks for confirmation',async()=>{
 const c=await client();c.node('#query').value='I want to go to Kontoor';await c.run('ask("query")');
 assert.equal(c.run('state.destination.id'),'guntur');assert.equal(c.run('state.confirmed'),false);assert.equal(c.run('state.option'),null);assert.match(c.node('#app').innerHTML,/Did you mean Guntur/);
});

test('an unknown new destination clears previous boarding directions',async()=>{
 const c=await client();c.node('#query').value='cab to Guntur';await c.run('ask("query")');
 c.node('#query').value='cab to Hyderabad';await c.run('ask("query")');
 assert.equal(c.run('state.option'),null);assert.equal(c.run('state.destination'),null);
});

test('spoken facilities request opens the matching location',async()=>{
 const c=await client();c.node('#query').value='Where is drinking water?';await c.run('ask("query")');
 assert.equal(c.run('state.facility.id'),'water');assert.equal(c.run('state.page'),'travel');
});

async function speechClient(overrides={}){
 const calls=[],timers=[];let engine;
 class Speech{constructor(){engine=this;}start(){this.onstart?.();}abort(){this.onend?.();}}
 const context=vm.createContext({SpeechRecognition:Speech,isSecureContext:true,navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){calls.push('track-stopped');}}]})}},setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},...overrides});
 vm.runInContext(await readFile('voice.js','utf8'),context);
 const voice=new context.VaaniVoice({status:s=>calls.push(s),result:t=>calls.push(['result',t]),error:e=>calls.push(['error',e]),transcript:t=>calls.push(['heard',t])});
 return {voice,calls,get engine(){return engine;}};
}

test('speech requests mic access, submits low-confidence final text once and releases input',async()=>{
 const c=await speechClient();await c.voice.start('hi');assert.equal(c.engine.lang,'hi-IN');assert.ok(c.calls.includes('track-stopped'));
 const result=[{transcript:'cab to Guntur',confidence:.1}];result.isFinal=true;
 c.engine.onresult({results:[result]});c.engine.onend();
 assert.equal(c.calls.filter(x=>Array.isArray(x)&&x[0]==='result').length,1);assert.equal(c.voice.engine,null);
});

test('speech permission denial produces an actionable error',async()=>{
 const c=await speechClient({navigator:{mediaDevices:{getUserMedia:async()=>{throw Object.assign(new Error(),{name:'NotAllowedError'});}}}});
 await c.voice.start('en');assert.ok(c.calls.some(x=>Array.isArray(x)&&x[1]==='not-allowed'));
});

test('cancelled speech cannot submit delayed results',async()=>{
 const c=await speechClient();await c.voice.start('te');const old=c.engine;c.voice.stop();
 const result=[{transcript:'stale words'}];result.isFinal=true;old.onresult({results:[result]});
 assert.equal(c.calls.filter(x=>Array.isArray(x)&&x[0]==='result').length,0);
});

test('unsupported speech service has an explicit fallback',async()=>{
 const c=await speechClient({SpeechRecognition:undefined});await c.voice.start('en');
 assert.ok(c.calls.some(x=>Array.isArray(x)&&x[1]==='unsupported'));
});

test('mobile has Home, Supermarket and Translator navigation without the fixed venue selector',async()=>{
 const c=await client();c.run('render()');const html=c.node('#app').innerHTML;
 const nav=html.match(/<nav class="bottomtabs"[\s\S]*?<\/nav>/)[0];
 assert.equal((nav.match(/<button /g)||[]).length,3);
 assert.match(nav,/data-nav="home"/);assert.match(nav,/data-nav="shop"/);
 assert.doesNotMatch(html,/data-mode=|<select|data-nav="travel"|class="sidebar"|Kiosk|Voice testing/);
 assert.match(html,/VV-7.0-trained-intent/);
});

test('keyboard toggle, supermarket tab and Settings actions have working event handlers',async()=>{
 const c=await client();c.run('render()');await c.click({action:'show-keyboard'});assert.equal(c.node('#text-entry').hidden,false);
 await c.click({action:'show-keyboard'});assert.equal(c.node('#text-entry').hidden,true);
 await c.click({nav:'shop'});assert.equal(c.run('state.page'),'shop');assert.match(c.node('#app').innerHTML,/Your supermarket/);
 await c.click({action:'settings'});assert.match(c.node('#overlay').innerHTML,/Public Screen/);
 await c.click({mode:'kiosk'});assert.equal(c.run('state.mode'),'kiosk');assert.equal(c.node('#overlay').innerHTML,'');
 await c.click({nav:'home'});assert.match(c.node('#app').innerHTML,/Set screen location/);
});

test('provider handoff accepts new destinations and safely encodes them',async()=>{
 const c=await client();c.node('#query').value='I want to go to Hyderabad';await c.run('ask("query")');
 assert.equal(c.run('state.externalDestination'),'Hyderabad');assert.match(c.node('#app').innerHTML,/destination=Hyderabad/);
 assert.match(c.node('#app').innerHTML,/https:\/\/m.uber.com\//);
 assert.doesNotMatch(c.node('#app').innerHTML,/City bus 24/);
 const html=c.run('providerLinks("A & B <script>")');assert.match(html,/A(?:%20|\+)%26(?:%20|\+)B(?:%20|\+)%3Cscript%3E/);assert.doesNotMatch(html,/<script>/);
});

test('fresh session clears external directions, voice transcript and typed entry',async()=>{
 const c=await client();c.run('state.externalDestination="Hyderabad";state.heard="private words";state.typing=true');await c.run('action("end")');
 assert.equal(c.run('state.externalDestination'),null);assert.equal(c.run('state.heard'),'');assert.equal(c.run('state.typing'),false);
});

function recordingEnvironment(){
 class AudioContext{
  constructor(){this.sampleRate=48000;this.audioWorklet={addModule:async()=>{}};}
  createMediaStreamSource(){return {connect(){},disconnect(){}};}resume(){return Promise.resolve();}close(){return Promise.resolve();}
 }
 class AudioWorkletNode{constructor(){this.port={onmessage:null};}connect(){}disconnect(){}}
 class Worker{
  postMessage(message){queueMicrotask(()=>this.onmessage?.({data:{id:message.id,type:message.type==='load'?'ready':'result',text:'cab to Guntur'}}));}
  terminate(){}
 }
 return {AudioContext,AudioWorkletNode,Worker};
}

test('browser without native speech records PCM and transcribes through backup worker',async()=>{
 const c=await speechClient({...recordingEnvironment(),SpeechRecognition:undefined});await c.voice.start('en');
 assert.equal(c.voice.phase,'listening');assert.ok(c.voice.recording);
 c.voice.recording.node.port.onmessage({data:new Float32Array(16000).fill(.05)});
 await c.voice.start('en'); // second microphone tap finishes the recording
 assert.ok(c.calls.some(x=>Array.isArray(x)&&x[0]==='result'&&x[1]==='cab to Guntur'));
 assert.equal(c.voice.recording,null);assert.equal(c.voice.phase,'idle');
});

test('native speech network failure starts backup recording rather than typing-only recovery',async()=>{
 const c=await speechClient(recordingEnvironment());await c.voice.start('en');
 c.engine.onerror({error:'network'});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(c.voice.preferLocal,true);assert.equal(c.voice.phase,'listening');assert.ok(c.voice.recording);c.voice.stop();
});

test('backup recording discards silence and releases the microphone',async()=>{
 const c=await speechClient({...recordingEnvironment(),SpeechRecognition:undefined});await c.voice.start('en');
 c.voice.recording.node.port.onmessage({data:new Float32Array(16000)});await c.voice.finishRecording();
 assert.ok(c.calls.some(x=>Array.isArray(x)&&x[1]==='no-speech'));assert.equal(c.voice.recording,null);
});

test('embedded permission policy reports the actual microphone block',async()=>{
 const c=await speechClient({document:{permissionsPolicy:{allowsFeature:()=>false}}});await c.voice.start('en');
 assert.ok(c.calls.some(x=>Array.isArray(x)&&x[1]==='embedded-block'));
});

test('PCM resampling preserves duration and a constant signal',async()=>{
 const c=await speechClient();const audio=c.voice.constructor; // context owns the resampling helper
 const source=await readFile('voice.js','utf8'),context=vm.createContext({});vm.runInContext(source,context);
 const result=context.vaaniResampleAudio(new Float32Array(48000).fill(.25),48000);
 assert.equal(result.length,16000);assert.ok(Math.abs(result[123]-.25)<1e-6);
});

test('audio worklet captures blocks without playing microphone audio through speakers',async()=>{
 let Capture;const context=vm.createContext({AudioWorkletProcessor:class{constructor(){this.port={postMessage:message=>{context.captured=message;}};}},registerProcessor:(name,cls)=>{Capture=cls;},Float32Array});
 vm.runInContext(await readFile('audio-capture.js','utf8'),context);const worklet=new Capture();
 const output=new Float32Array(128).fill(1);for(let i=0;i<16;i++)worklet.process([[new Float32Array(128).fill(.1)]],[[output]]);
 assert.equal(context.captured.length,2048);assert.ok(output.every(x=>x===0));
});

test('release assets use versioned URLs and the service worker immediately activates updates',async()=>{
 const html=await readFile('index.html','utf8'),sw=await readFile('sw.js','utf8');
 assert.match(html,/app\.js\?v=8/);assert.match(html,/studio\.css\?v=8/);assert.match(sw,/self.skipWaiting/);assert.match(sw,/client.navigate/);
});

test('health endpoint identifies the actual running release',async()=>{
 const {call}=setup();const r=await call('health');assert.equal(r.status,200);assert.equal((await r.json()).release,'VV-7.0-trained-intent');
});

test('Hindi and Telugu requests can hand off new destinations without inventing a route',async()=>{
 const c=await client();
 assert.equal(c.run('extractDestination("मुझे हैदराबाद जाना है")'),'हैदराबाद');
 assert.equal(c.run('extractDestination("నాకు హైదరాబాద్ కి వెళ్లాలి")'),'హైదరాబాద్');
 c.node('#query').value='मुझे हैदराबाद जाना है';await c.run('ask("query")');
 assert.equal(c.run('state.externalDestination'),'Hyderabad');assert.equal(c.run('state.option'),null);assert.match(c.run('state.reply'),/हैदराबाद/);
});

test('unsupported store request produces visible feedback and clears stale product directions',async()=>{
 const c=await client();c.run('state.page="shop";state.product=state.data.products[0]');c.node('#shop-query').value='garden hose';await c.run('ask("shop-query")');
 assert.equal(c.run('state.product'),null);assert.match(c.node('#app').innerHTML,/Describe one item/);
});

test('voice navigation opens the supermarket without needing another tap',async()=>{
 const c=await client();c.node('#query').value='Open supermarket';await c.run('ask("query")');assert.equal(c.run('state.page'),'shop');
});

test('location picker offers stations, bus terminals, bus stops and supermarkets',async()=>{
 const c=await client();c.run('state.mode="kiosk"');await c.click({action:'venues'});const html=c.node('#overlay').innerHTML;
 for(const name of ['Railway station','Bus terminal','Bus stop','Supermarket','Another station'])assert.ok(html.includes(name));
 await c.click({venue:'bus-stop'});assert.equal(c.run('state.venue.type'),'bus-stop');assert.match(c.node('#app').innerHTML,/Benz Circle/);
 c.node('#custom-venue').value='Secunderabad Railway Station';c.node('#venue-type').value='railway';await c.click({action:'custom-venue'});assert.equal(c.run('state.venue.place'),'Secunderabad Railway Station');
});

test('screen location can be updated by speaking and becomes the journey origin',async()=>{
 const c=await client();c.node('#query').value='I am at Hyderabad Railway Station';await c.run('ask("query")');
 assert.equal(c.run('state.venue.type'),'railway');c.node('#query').value='I need a bus to Guntur';await c.run('ask("query")');
 assert.equal(c.run('state.travelResults.query.origin'),'Hyderabad Railway Station');assert.equal(c.run('state.travelMode'),'bus');
});

test('cab requests show Uber, Rapido and Ola without fabricated prices',async()=>{
 const {call}=setup();const r=await call('travel/search','POST',{origin:'Vijayawada Railway Station',destination:'Hyderabad',mode:'cab'});assert.equal(r.status,200);
 const result=await r.json();assert.deepEqual(result.providers.map(p=>p.id),['uber','rapido','ola']);assert.equal(result.connection,'handoff');assert.equal(result.offers.length,0);assert.ok(result.providers.every(p=>p.price===null&&p.available===null));
});

test('bus requests offer route pages for redBus and MakeMyTrip',async()=>{
 const {call}=setup();const r=await call('travel/search','POST',{origin:'Vijayawada Railway Station',destination:'Hyderabad',mode:'bus',date:'2026-11-28'});const result=await r.json();
 assert.deepEqual(result.providers.map(p=>p.id),['redbus','makemytrip','apsrtc']);assert.match(result.providers[0].url,/vijayawada-to-hyderabad/);assert.match(result.providers[1].url,/vijayawada-hyderabad/);assert.equal(result.query.date,'2026-11-28');
});

test('provider mode buttons update services using the same destination',async()=>{
 const c=await client();c.node('#query').value='I need a cab to Hyderabad';await c.run('ask("query")');await c.click({travelMode:'bus'});
 assert.equal(c.run('state.externalDestination'),'Hyderabad');assert.equal(c.run('state.travelResults.providers[0].id'),'redbus');assert.match(c.node('#app').innerHTML,/MakeMyTrip/);
});

test('recognized Hindi uses the local English interpretation to act without repeating the destination question',async()=>{
 const c=await client();await c.run('voice.callbacks.result("मुझे हैदराबाद के लिए कैब चाहिए",{language:"hi",english:"I need a cab to Hyderabad",confidence:.9})');
 assert.equal(c.run('state.lang'),'hi');assert.equal(c.run('state.externalDestination'),'Hyderabad');assert.equal(c.run('state.travelMode'),'cab');assert.match(c.node('#app').innerHTML,/Rapido/);assert.doesNotMatch(c.node('#app').innerHTML,/Where do you need to go/);
});

test('Settings and conversation do not require language selection',async()=>{
 const c=await client();await c.click({action:'settings'});assert.doesNotMatch(c.node('#overlay').innerHTML,/id="language"|<select/);assert.match(c.node('#overlay').innerHTML,/identified from each recording/);
 c.run('state.page="talk";render()');assert.doesNotMatch(c.node('#app').innerHTML,/id="from"|id="to"/);assert.match(c.node('#app').innerHTML,/automatically/);
});

test('automatic speech mode uses the multilingual local engine even if native speech exists',async()=>{
 const c=await speechClient(recordingEnvironment());await c.voice.start('auto');assert.equal(c.engine,undefined);assert.ok(c.voice.recording);c.voice.stop();
});

test('language detection selects among model language tokens rather than assuming English',async()=>{
 class Tensor{constructor(type,data,dims){Object.assign(this,{type,data,dims});}dispose(){}}
 const logits=new Float32Array(20).fill(-20);logits[4]=-1;logits[7]=4;logits[9]=0;
 const model=async()=>({logits:{data:logits,dims:[1,1,20],dispose(){}}});model.generation_config={decoder_start_token_id:1,lang_to_id:{'<|en|>':4,'<|hi|>':7,'<|te|>':9}};
 const result=await identifyLanguage({processor:async()=>({input_features:new Tensor('float32',new Float32Array(2),[1,2])}),model},new Float32Array(100),Tensor);
 assert.equal(result.language,'hi');assert.ok(result.confidence>.95);
});

test('travel search rejects malformed requests and cross-origin mutation',async()=>{
 const {call}=setup();assert.equal((await call('travel/search','POST',{origin:'x',destination:'Hyderabad'})).status,400);
 assert.equal((await call('travel/search','POST',{origin:'Vijayawada',destination:'Hyderabad',mode:'spaceship'})).status,400);
 assert.equal((await call('travel/search','POST',{origin:'Vijayawada',destination:'Hyderabad'},null,'https://bad.example')).status,403);
});

test('supplier feed keeps only valid unexpired offers and does not expose its key',async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>new Response(JSON.stringify({offers:[{provider:'redbus',name:'Approved bus',price:499,currency:'INR',validUntil:new Date(Date.now()+60000).toISOString(),url:'https://www.redbus.in/bus-tickets/vijayawada-to-hyderabad'},{provider:'redbus',price:1,currency:'INR',validUntil:new Date(Date.now()-1).toISOString(),url:'https://www.redbus.in/'},{provider:'redbus',price:1,currency:'INR',validUntil:new Date(Date.now()+60000).toISOString(),url:'https://bad.example/'}]}),{headers:{'content-type':'application/json'}});
  const result=await searchTravel({origin:'Vijayawada',destination:'Hyderabad',mode:'bus'},{TRAVEL_FEED_URL:'https://supplier.example/search',TRAVEL_FEED_KEY:'private-test-key'});
  assert.equal(result.connection,'connected');assert.equal(result.offers.length,1);assert.equal(result.offers[0].price,499);assert.ok(!JSON.stringify(result).includes('private-test-key'));
 }finally{globalThis.fetch=original;}
});

test('Hindi and Telugu voice tasks automatically speak a matching-language answer and replay',async()=>{
 for(const [lang,text] of [['hi','मुझे चावल चाहिए'],['te','నాకు బియ్యం కావాలి']]){
  const c=await client();c.run('state.spoken=[];output.speak=(text,lang)=>state.spoken.push({text,lang})');
  await c.run('voice.callbacks.result('+JSON.stringify(text)+','+JSON.stringify({language:lang,english:'I need rice'})+')');
  assert.equal(c.run('state.product.category'),'rice');assert.equal(c.run('state.spoken.at(-1).lang'),lang);
  assert.match(c.run('state.spoken.at(-1).text'),lang==='hi'?/[\u0900-\u097f]/:/[\u0c00-\u0c7f]/);
  await c.run('action("replay")');assert.equal(c.run('state.spoken.at(-1).lang'),lang);
 }
});

test('supermarket phrase corpus matches supported categories across English, Hindi and Telugu',async()=>{
 const cases=JSON.parse(await readFile('intent-cases.json','utf8'));assert.ok(cases.length>=70);
 for(const item of cases)assert.equal(matchCategories(item.query)[0],item.category,item.query);
 assert.deepEqual(matchCategories('What is the price?'),[]);
});

test('a product pack size is not a budget and expensive products remain discoverable',async()=>{
 const c=await client();c.node('#query').value='I need ghee';await c.run('ask("query")');
 assert.equal(c.run('state.product.category'),'ghee');assert.equal(c.run('state.budgetExplicit'),false);assert.ok(c.run('state.product.price')>200);
 assert.equal(queryBudget('milk 500 ml'),null);assert.equal(queryBudget('rice under ₹200 for 5 kg'),200);assert.equal(queryBudget('दूध १०० रुपये से कम'),100);
 c.node('#query').value='milk and bread';await c.run('ask("query")');assert.equal(c.run('state.shopCategories.length'),2);
});

test('catalogue migration keeps staff changes while making new products editable',async()=>{
 const saved={products:[{...seed.products[0],price:123,stock:2}],updatedAt:'old'};
 const merged=mergeCatalog(saved,seed);assert.equal(merged.products.length,47);assert.equal(merged.products[0].price,123);
 const {call,env}=setup();await env.BUCKET.put('records',JSON.stringify(saved));
 // Normal old records retain all required fields; only the product list is old.
 await env.BUCKET.put('records',JSON.stringify({...seed,products:seed.products.slice(0,4)}));
 const {token}=await (await call('staff/login','POST',{pin:'testing-pin'})).json();
 const record=await (await call('data')).json(),fresh=record.products.find(p=>p.category==='rice');
 const updated=await call('staff/records','PUT',{kind:'product',id:fresh.id,price:65,stock:8,aisle:'Aisle 3',version:record.updatedAt},token);
 assert.equal(updated.status,200);assert.equal((await (await call('data')).json()).products.find(p=>p.id===fresh.id).price,65);
});

test('Mobile uses device location and Public Screen alone exposes the venue picker',async()=>{
 const c=await client({navigator:{onLine:true,geolocation:{getCurrentPosition:resolve=>resolve({coords:{latitude:16.5,longitude:80.6,accuracy:15}})}}});
 c.run('render()');assert.doesNotMatch(c.node('#app').innerHTML,/data-action="venues"/);
 const previous=c.run('state.venue.id');await c.click({venue:'bus-stop'});assert.equal(c.run('state.venue.id'),previous);
 await c.run('ensurePosition()');assert.equal(c.run('originValue()'),'16.5,80.6');
 await c.click({mode:'kiosk'});assert.match(c.node('#app').innerHTML,/data-action="venues"/);
 assert.equal(c.run('originValue()'),c.run('state.venue.place'));
 await c.click({mode:'mobile'});assert.equal(c.run('originValue()'),'16.5,80.6');
});

test('denied or cancelled location requests never invent a station or restore an ended session',async()=>{
 const denied=await client({navigator:{onLine:true,geolocation:{getCurrentPosition:(ok,fail)=>fail({code:1})}}});
 await denied.run('ensurePosition()');assert.equal(denied.run('originValue()'),'');assert.match(denied.run('state.locationError'),/denied/);
 let resolve;const c=await client({navigator:{onLine:true,geolocation:{getCurrentPosition:ok=>{resolve=ok;}}}});
 const pending=c.run('ensurePosition()');c.run('end()');resolve({coords:{latitude:16.5,longitude:80.6}});await pending;
 assert.equal(c.run('state.userLocation'),null);
});

test('nearby supermarket request preserves the Maps handoff for a follow-up spoken command',async()=>{
 const c=await client({navigator:{onLine:true,geolocation:{getCurrentPosition:ok=>ok({coords:{latitude:16.5,longitude:80.6,accuracy:20}})}},fetch:async(url,options)=>{
  const data=url.endsWith('/maps/nearby')?await nearbyPlaces(JSON.parse(options.body)):{};
  return {ok:true,json:async()=>data};
 }});
 c.node('#query').value='Find a supermarket nearby';await c.run('ask("query")');
 const url=c.run('state.nearby.links.search');assert.match(url,/16.5/);assert.match(c.node('#app').innerHTML,/Walking|walking/);
 c.node('#query').value='Open Google Maps';await c.run('ask("query")');assert.equal(c.context.location.href,url);
});

test('Maps without credentials offers real handoffs without made-up distances or places',async()=>{
 const point={latitude:16.5,longitude:80.6};const result=await nearbyPlaces({point,category:'supermarket'});
 assert.equal(result.connection,'maps-handoff');assert.deepEqual(result.places,[]);assert.ok(result.links.search.includes('16.5'));
 const route=await walkingRoute({origin:point,destination:{latitude:16.51,longitude:80.61}});
 assert.equal(route.distanceMeters,null);assert.equal(route.durationSeconds,null);assert.match(route.links.walking,/travelmode=walking/);
 const {call}=setup();assert.equal((await call('maps/nearby','POST',{point:{latitude:999,longitude:80},category:'supermarket'})).status,400);
});

test('connected Maps adapters request nearby places and walking routes without exposing credentials',async()=>{
 const original=globalThis.fetch,requests=[];
 try{
  globalThis.fetch=async(url,options)=>{requests.push({url,options});return new Response(JSON.stringify(url.includes('places:')?{places:[{id:'one',displayName:{text:'Real store'},formattedAddress:'Address',location:{latitude:16.51,longitude:80.61}}]}:{routes:[{distanceMeters:650,duration:'480s'}]}));};
  const env={GOOGLE_MAPS_API_KEY:'secret-test-key'},origin={latitude:16.5,longitude:80.6};
  const places=await nearbyPlaces({point:{...origin,accuracy:10},category:'supermarket'},env);
  assert.equal(places.places[0].name,'Real store');assert.deepEqual(JSON.parse(requests[0].options.body).locationRestriction.circle.center,origin);
  const route=await walkingRoute({origin,destination:places.places[0].point},env);
  assert.equal(route.distanceMeters,650);assert.equal(route.durationSeconds,480);assert.equal(JSON.parse(requests[1].options.body).travelMode,'WALK');
  assert.ok(!JSON.stringify({places,route}).includes('secret-test-key'));
 }finally{globalThis.fetch=original;}
});

test('Translator detects source independently of the target and speaks the translation',async()=>{
 let request;const c=await client({fetch:async(url,options)=>{request=JSON.parse(options.body);return {ok:true,json:async()=>({text:'దుకాణం ఎక్కడ ఉంది?'})};}});
 c.run('state.page="translator";state.translationTarget="te";state.spoken=[];output.speak=(text,lang)=>state.spoken.push({text,lang})');
 await c.run('translateStandalone({text:"Where is the shop?",from:"en",language:"hi"})');
 assert.equal(request.from,'en');assert.equal(request.to,'te');assert.equal(c.run('state.translation.source'),'hi');assert.equal(c.run('state.spoken.at(-1).lang'),'te');
 for(const page of ['home','shop','talk','staff','translator']){c.run('state.page="'+page+'";render()');assert.match(c.node('#app').innerHTML,/data-nav="translator"/);}
 assert.equal(c.run('parseTranslationRequest("Translate to French: Hello").target'),'fr');
});

test('leaving Translator cancels stale translations and clears its busy indicator',async()=>{
 let resolve;const c=await client({fetch:url=>url.endsWith('/translate')?new Promise(ok=>{resolve=ok;}):Promise.resolve({ok:true,json:async()=>({})})});
 c.run('state.page="translator"');const pending=c.run('translateStandalone({text:"Hello",from:"en",language:"en"})');
 assert.equal(c.run('state.translationBusy'),true);c.run('nav("home")');
 resolve({ok:true,json:async()=>({text:'नमस्ते'})});await pending;assert.equal(c.run('state.translationBusy'),false);assert.equal(c.run('state.translation'),null);
});

test('speech inference preprocesses once and uses one decode while retaining source-language metadata',async()=>{
 let processed=0,generated=0,disposed=0,task;
 class Tensor{constructor(type,data,dims){Object.assign(this,{type,data,dims});}dispose(){}}
 const logits=new Float32Array(10).fill(-20);logits[7]=8;
 const model=async()=>({logits:{data:logits,dims:[1,1,10],dispose(){}}});model.generation_config={decoder_start_token_id:1,lang_to_id:{'<|en|>':4,'<|hi|>':7,'<|te|>':9}};
 model.generate=async options=>{generated++;task=options.task;return {dispose(){disposed++;}};};
 const recognizer={processor:async()=>{processed++;return {input_features:{dispose(){disposed++;}}};},model,tokenizer:{batch_decode:()=>['I need rice']}};
 const result=await runSpeech(recognizer,new Float32Array(100),Tensor);
 assert.equal(processed,1);assert.equal(generated,1);assert.equal(disposed,2);assert.equal(task,'translate');assert.equal(result.language,'hi');assert.equal(result.textLanguage,'en');
});

test('a second recording keeps the warmed model and avoids the first-use permission probe',async()=>{
 let permissions=0;const c=await speechClient({...recordingEnvironment(),navigator:{mediaDevices:{getUserMedia:async()=>{permissions++;return {getTracks:()=>[{stop(){}}]};}}}});
 await c.voice.start('auto');const worker=c.voice.worker;c.voice.stop();await c.voice.start('auto');
 assert.equal(c.voice.worker,worker);assert.equal(c.voice.workerReady,true);assert.equal(permissions,3);c.voice.stop();
});

test('spoken Hindi and Telugu prices, decimals and aisle numbers survive local synthesis normalization',()=>{
 assert.equal(numberWords(145,'hi'),'एक सौ पैंतालीस');assert.equal(numberWords(145,'te'),'నూట నలభై ఐదు');
 for(const language of ['hi','te']){const result=normalizeSpeechText('₹145, Aisle 6, 2.5',language);assert.doesNotMatch(result,/[0-9₹]/);assert.ok(result.includes(numberWords(145,language)));assert.ok(result.includes(numberWords(6,language)));}
});

test('speech output selects a matching native voice instead of reading Hindi in an English voice',async()=>{
 const spoken=[],voice={lang:'hi-IN',name:'Hindi'};
 const context=vm.createContext({setTimeout,clearTimeout,SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},speechSynthesis:{cancel(){},getVoices:()=>[{lang:'en-US'},voice],speak:u=>{spoken.push(u);u.onend();}}});
 vm.runInContext(await readFile('voice-output.js','utf8'),context);const output=new context.VaaniOutput();await output.speak('नमस्ते','hi');
 assert.equal(spoken[0].voice,voice);assert.equal(spoken[0].lang,'hi-IN');
});

test('missing Telugu device voice triggers local synthesis and stop discards pending audio',async()=>{
 let worker,terminated=false;const errors=[];
 const context=vm.createContext({setTimeout,clearTimeout,Worker:class{constructor(){worker=this;}postMessage(m){this.message=m;}terminate(){terminated=true;}},speechSynthesis:{cancel(){},getVoices:()=>[{lang:'en-US'}]}});
 vm.runInContext(await readFile('voice-output.js','utf8'),context);const output=new context.VaaniOutput({error:e=>errors.push(e)});
 const pending=output.speak('నమస్కారం','te');await new Promise(resolve=>setImmediate(resolve));assert.equal(worker.message.lang,'te');output.stop();
 worker.onmessage({data:{id:worker.message.id,type:'audio',audio:new Float32Array(10),sampleRate:16000}});await pending;
 assert.equal(terminated,true);assert.equal(output.pending,null);assert.deepEqual(errors,[]);
});

test('English, Hindi and Telugu journey answers name the city and speak in the same language',async()=>{
 for(const [language,text,city] of [['en','I want to go to Guntur','Guntur'],['hi','मुझे गुंटूर जाना है','गुंटूर'],['te','నాకు గుంటూరు వెళ్లాలి','గుంటూరు']]){
  const c=await client();c.run('state.spoken=[];output.speak=(text,language)=>state.spoken.push({text,language})');c.node('#query').value=text;await c.run('ask("query")');
  assert.equal(c.run('state.destination.id'),'guntur');assert.ok(c.run('state.reply').includes(city));assert.equal(c.run('state.spoken.at(-1).language'),language);assert.equal(c.run('state.travelMode'),'all');assert.match(c.run('state.reply'),/redBus/);
 }
});

test('different requests produce different route, mode and provider answers',async()=>{
 const c=await client();c.node('#query').value='मुझे हैदराबाद की कैब चाहिए';await c.run('ask("query")');
 const cab=c.run('state.reply');assert.match(cab,/हैदराबाद/);assert.match(cab,/Uber/);assert.doesNotMatch(cab,/redBus/);
 c.node('#query').value='मुझे चेन्नई की बस चाहिए';await c.run('ask("query")');
 const bus=c.run('state.reply');assert.match(bus,/चेन्नई/);assert.match(bus,/redBus/);assert.doesNotMatch(bus,/Uber/);assert.notEqual(bus,cab);
 c.node('#query').value='నాకు గుంటూరు రైలు కావాలి';await c.run('ask("query")');assert.match(c.run('state.reply'),/గుంటూరు/);assert.match(c.run('state.reply'),/IRCTC/);
});

test('an explicit origin does not override a different known destination',async()=>{
 for(const input of ['Bus from Guntur to Hyderabad','गुंटूर से हैदराबाद जाना है','గుంటూరు నుంచి హైదరాబాద్ కి వెళ్లాలి']){
  const c=await client();c.node('#query').value=input;await c.run('ask("query")');assert.equal(c.run('state.externalDestination'),'Hyderabad',input);assert.equal(c.run('state.pickup'),'Guntur',input);assert.equal(c.run('state.destination'),null,input);
 }
});

test('city labels keep native script while provider queries use canonical names',()=>{
 assert.equal(placeName('Hyderabad','te'),'హైదరాబాద్');assert.equal(placeName('Guntur','hi'),'गुंटूर');
 assert.equal(routeEntities('मुझे विजयवाड़ा जाना है').destination,'Vijayawada');assert.equal(routeEntities('నాకు తెనాలి వెళ్లాలి').destination,'Tenali');assert.equal(placeName('Unknown Hostel','hi'),'Unknown Hostel');
});

test('a destination containing a product name still opens travel',async()=>{
 const c=await client();c.node('#query').value='I need a cab to Milk Market Hyderabad';await c.run('ask("query")');assert.equal(c.run('state.page'),'travel');assert.equal(c.run('state.product'),null);assert.equal(c.run('state.externalDestination'),'Milk Market Hyderabad');
 assert.equal(routeEntities('Bus from Guntur Railway Station to Hyderabad Central Bus Station').origin,'Guntur Railway Station');
 assert.equal(routeEntities('Take me to Guntur Market Road').destination,'Guntur Market Road');
});

test('trained intent matching resolves descriptions beyond literal product names',async()=>{
 for(const [text,category] of [['Please find something to clean my dirty clothes','washing'],['A spread for my toast please','butter'],['Can you find something to wash my hair','shampoo']]){
  const c=await client();c.node('#query').value=text;await c.run('ask("query")');assert.equal(c.run('state.product.category'),category,text);assert.ok(c.run('state.reply').includes(c.run('state.product.name')));
 }
});

test('unsupported questions cannot become invented products through classification',async()=>{
 const c=await client();c.node('#query').value='Write a story about the moon';await c.run('ask("query")');assert.equal(c.run('state.product'),null);assert.equal(c.run('state.destination'),null);assert.match(c.run('state.reply'),/translation/);assert.equal(outOfScopeRequest('चाँद के बारे में कहानी लिख दो'),true);
});

test('product answers use actual price, aisle and requested-language labels',async()=>{
 const c=await client();c.node('#query').value='मुझे चावल चाहिए';await c.run('ask("query")');assert.match(c.run('state.reply'),/चावल/);assert.match(c.run('state.reply'),/68/);assert.match(c.run('state.reply'),/गलियारे 1/);
 c.node('#query').value='నాకు బియ్యం 10 రూపాయల లోపు కావాలి';await c.run('ask("query")');assert.equal(c.run('state.product'),null);assert.match(c.run('state.reply'),/10/);assert.match(c.run('state.reply'),/బియ్యం/);
});

test('specific offer replies preserve the difference between a connected price and a handoff',()=>{
 const connected=journeyReply({destination:'Guntur',language:'hi',result:{connection:'connected',offers:[{provider:'redbus',name:'Express',price:250}]}});assert.match(connected,/गुंटूर/);assert.match(connected,/250/);
 const handoff=journeyReply({destination:'Hyderabad',mode:'cab',language:'te',result:{connection:'handoff',providers:[{name:'Uber'}],offers:[]}});assert.match(handoff,/హైదరాబాద్/);assert.match(handoff,/Uber/);assert.doesNotMatch(handoff,/₹\d/);
});

test('model provenance is reproducible and evaluation texts are excluded from training',async()=>{
 const corpus=await readFile('training/corpus.jsonl','utf8'),rows=corpus.trim().split('\n').map(line=>JSON.parse(line)),report=JSON.parse(await readFile('training/report.json','utf8')),heldout=JSON.parse(await readFile('training/heldout.json','utf8'));
 assert.equal(createHash('sha256').update(corpus).digest('hex'),report.corpusSha256);assert.equal(rows.length,INTENT_MODEL.documents);assert.ok(rows.length>4000);assert.equal(INTENT_MODEL.classes.length,42);
 const texts=new Set(rows.map(r=>r.text.normalize('NFKC').toLowerCase()));for(const row of heldout)assert.equal(texts.has(row.text.normalize('NFKC').toLowerCase()),false,row.text);assert.ok(report.heldoutCorrect>=50);assert.match(report.scope,/not speech recognition/);
});

test('trained discriminative model has finite fitted weights and decreasing training loss',()=>{
 const m=INTENT_MODEL.linear;assert.equal(m.weights.length,42*m.dimensions);assert.ok(m.weights.every(Number.isFinite));assert.equal(m.epochs,24);assert.ok(m.trainingLoss.at(-1)<m.trainingLoss[0]);
});

test('cancelling a native voice settles playback instead of leaving a hanging promise',async()=>{
 const context=vm.createContext({setTimeout,clearTimeout,SpeechSynthesisUtterance:class{},speechSynthesis:{getVoices:()=>[{lang:'hi-IN'}],cancel(){},speak(){}}});
 vm.runInContext(await readFile('voice-output.js','utf8'),context);const out=new context.VaaniOutput();const playing=out.speak('नमस्ते','hi');await new Promise(r=>setImmediate(r));assert.ok(out.nativePending);out.stop();await playing;assert.equal(out.nativePending,null);
});

test('Maps config endpoint exposes attribution ID and quota helper detects 429 and RESOURCE_EXHAUSTED',async()=>{
 const {call,env}=setup();env.VITE_GOOGLE_MAPS_API_KEY='demo-maps-key';
 const r=await call('maps/config');assert.equal(r.status,200);const cfg=await r.json();
 assert.equal(cfg.enabled,true);assert.equal(cfg.mapId,'DEMO_MAP_ID');assert.equal(cfg.attributionId,'gmp_mcp_codeassist_v1_aistudio');
 assert.equal(isQuotaExceededResponse(429,{}),true);
 assert.equal(isQuotaExceededResponse(403,{error:{status:'RESOURCE_EXHAUSTED'}}),true);
 assert.equal(isQuotaExceededResponse(404,{error:{status:'NOT_FOUND'}}),false);
});

test('reverseGeocode resolves human-readable area, city and local language via Google Maps',async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>new Response(JSON.stringify({status:'OK',results:[{formatted_address:'Benz Circle, Vijayawada, Andhra Pradesh 520010, India',address_components:[{long_name:'Benz Circle',types:['sublocality_level_1']},{long_name:'Vijayawada',types:['locality']}]}]}));
  const geo=await reverseGeocode({point:{latitude:16.501,longitude:80.653}},{VITE_GOOGLE_MAPS_API_KEY:'demo-key'});
  assert.equal(geo.connection,'connected');assert.equal(geo.label,'Benz Circle, Vijayawada');assert.equal(geo.city,'Vijayawada');assert.equal(geo.localLanguage,'te');
 }finally{globalThis.fetch=original;}
});

test('three-language detector identifies English, Hindi (Devanagari & Hinglish), and Telugu (script & Tenglish)',()=>{
 assert.equal(detectThreeLanguage('Where is the nearest hospital?'),'en');
 assert.equal(detectThreeLanguage('मुझे पास का अस्पताल चाहिए'),'hi');
 assert.equal(detectThreeLanguage('Mujhe yahan se railway station jaana hai'),'hi');
 assert.equal(detectThreeLanguage('నాకు దగ్గరలో ఉన్న ఆసుపత్రి చూపించు'),'te');
 assert.equal(detectThreeLanguage('Naaku ikkada daggara hospital kavali'),'te');
});

test('AI speech transcription, situational location-aware assistant, and TTS use server Gemini client cleanly',async()=>{
 const fakeAi={
  models:{
   async generateContent(req){
    const parts=Array.isArray(req.contents)?req.contents[0]?.parts:req.contents?.parts;
    if(parts?.some(p=>p.inlineData))return {text:JSON.stringify({transcript:'मुझे हैदराबाद के लिए कैब चाहिए',language:'hi',english:'I need a cab to Hyderabad'})};
    if(req.model==='gemini-3.8-flash-lite-tts')return {candidates:[{content:{parts:[{inlineData:{data:'UklGRg=='}}]}}]};
    return {text:JSON.stringify({language:'hi',englishInterpretation:'Need a cab to Hyderabad from current location',action:'travel',origin:'',destination:'Hyderabad',travelMode:'cab',nearbyCategory:'',shopQuery:'',budget:0,facilityId:'',talkContext:'',translateTarget:'',translateText:'',reply:'विजयवाड़ा से हैदराबाद के लिए कैब विकल्प नीचे दिए गए हैं।',tip:'बुक करने से पहले कुल किराया ज़रूर जांच लें।'})};
   }
  }
 };
 const tr=await transcribeSpeech({audioBase64:'AAAA',mimeType:'audio/webm;codecs=opus'},{AI_CLIENT:fakeAi});
 assert.equal(tr.ai,true);assert.equal(tr.language,'hi');assert.match(tr.transcript,/हैदराबाद/);
 const assisted=await assistUser({text:'मुझे हैदराबाद के लिए कैब चाहिए',mode:'mobile',locationLabel:'Benz Circle, Vijayawada',locationCity:'Vijayawada'},{AI_CLIENT:fakeAi},seed);
 assert.equal(assisted.ai,true);assert.equal(assisted.language,'hi');assert.equal(assisted.action,'travel');assert.equal(assisted.destination,'Hyderabad');assert.match(assisted.reply,/विजयवाड़ा/);
 const tts=await synthesizeSpeech({text:'नमस्ते',lang:'hi'},{AI_CLIENT:fakeAi});
 assert.equal(tts.ai,true);assert.equal(tts.mimeType,'audio/wav');assert.equal(tts.audioBase64,'UklGRg==');
});

test('client ask() routes live AI situational response in same language and renders interactive Google Map container',async()=>{
 const c=await client({
  navigator:{onLine:true,geolocation:{getCurrentPosition:ok=>ok({coords:{latitude:16.501,longitude:80.653,accuracy:15}})}},
  fetch:async(url)=>{
   if(url.endsWith('/ai/assist'))return {ok:true,json:async()=>({ai:true,language:'te',action:'travel',origin:'',destination:'Hyderabad',travelMode:'cab',reply:'బెంజ్ సర్కిల్ నుండి హైదరాబాద్‌కు క్యాబ్ ఎంపికలు క్రింద ఉన్నాయి.',tip:'రైడ్ ప్రారంభించే ముందు ఛార్జీని నిర్ధారించండి.',locationLabel:'Benz Circle, Vijayawada',locationCity:'Vijayawada',routeSummary:{connection:'connected',distanceMeters:275000,durationSeconds:16200}})};
   if(url.endsWith('/maps/reverse'))return {ok:true,json:async()=>({connection:'connected',label:'Benz Circle, Vijayawada',city:'Vijayawada',localLanguage:'te'})};
   return {ok:true,json:async()=>structuredClone(seed)};
  }
 });
 c.node('#query').value='నాకు హైదరాబాద్ కి క్యాబ్ కావాలి';
 await c.run('ask("query")');
 assert.equal(c.run('state.lang'),'te');
 assert.equal(c.run('state.externalDestination'),'Hyderabad');
 assert.match(c.node('#app').innerHTML,/vaani-google-map/);
 assert.match(c.node('#app').innerHTML,/275\.0 km/);
 assert.match(c.node('#app').innerHTML,/బెంజ్ సర్కిల్/);
});

test('POST APIs allow same-host HTTPS Origin behind TLS proxy while rejecting cross-origin requests',async()=>{
 const {env}=setup();
 const sameHostHttps=await api(new Request('http://vaani.run.app/api/travel/search',{method:'POST',headers:{'content-type':'application/json',origin:'https://vaani.run.app'},body:JSON.stringify({origin:'Vijayawada',destination:'Hyderabad'})}),env);
 assert.equal(sameHostHttps.status,200);
 const crossHost=await api(new Request('http://vaani.run.app/api/travel/search',{method:'POST',headers:{'content-type':'application/json',origin:'https://evil.example'},body:JSON.stringify({origin:'Vijayawada',destination:'Hyderabad'})}),env);
 assert.equal(crossHost.status,403);
});


