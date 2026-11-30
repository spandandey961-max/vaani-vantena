const PROVIDERS={
 uber:{name:'Uber',kind:'cab',url:'https://m.uber.com/',note:'Enter or confirm pickup and destination in Uber.'},
 rapido:{name:'Rapido',kind:'cab',url:'https://www.rapido.bike/',note:'Open Rapido to check local bike, auto and cab services.'},
 ola:{name:'Ola',kind:'cab',url:'https://book.olacabs.com/',note:'Confirm route, service area and fares with Ola.'},
 redbus:{name:'redBus',kind:'bus',url:'https://www.redbus.in/',note:'Choose your travel date and check available seats.'},
 makemytrip:{name:'MakeMyTrip',kind:'bus',url:'https://www.makemytrip.com/bus-tickets/',note:'Confirm the travel date, boarding point and seats.'},
 apsrtc:{name:'APSRTC',kind:'bus',url:'https://www.apsrtconline.in/',note:'Search RTC schedules and confirm your boarding point.'},
 irctc:{name:'IRCTC',kind:'train',url:'https://www.irctc.co.in/nget/train-search',note:'Verify train, date, class and availability with IRCTC.'},
 redrail:{name:'redRail',kind:'train',url:'https://www.redbus.in/railways',note:'Check train services on redRail.'}
};
function knownCity(value){
 const cities=['vijayawada','hyderabad','guntur','bengaluru','chennai','delhi','mumbai','visakhapatnam','tirupati'];
 return cities.find(city=>new RegExp('\\b'+city+'\\b','i').test(value));
}
export function buildProviderSearch(query){
 const {origin,destination,mode='all'}=query,from=knownCity(origin),to=knownCity(destination);
 const providers=Object.entries(PROVIDERS).filter(([,p])=>mode==='all'||p.kind===mode||(mode==='auto'&&p.kind==='cab')).map(([id,p])=>{
  let url=p.url,prefilled=false;
  if(from&&to&&from!==to&&id==='redbus'){url='https://www.redbus.in/bus-tickets/'+from+'-to-'+to;prefilled=true;}
  if(from&&to&&from!==to&&id==='makemytrip'){url='https://www.makemytrip.com/bus-tickets/'+from+'-'+to+'-bus-ticket-booking.html';prefilled=true;}
  return {id,...p,url,prefilled,status:'check-on-provider',price:null,eta:null,available:null};
 });
 const maps=new URL('https://www.google.com/maps/dir/');maps.searchParams.set('api','1');if(origin)maps.searchParams.set('origin',origin);maps.searchParams.set('destination',destination);if(mode==='bus'||mode==='train')maps.searchParams.set('travelmode','transit');
 return {query:{...query,mode},providers,mapsUrl:maps.href,offers:[],connection:'handoff',message:'Live fares and availability are checked with each provider. Partner inventory is not connected.'};
}
export async function searchTravel(body,env={}){
 const {origin,destination,mode='all',date}=body;
 if(typeof origin!=='string'||origin.length===1||origin.length>180||typeof destination!=='string'||destination.length<2||destination.length>180||!['all','cab','auto','bus','train'].includes(mode))throw new Error('Provide a valid destination and supported transport mode.');
 if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))throw new Error('Use a valid travel date.');
 const result=buildProviderSearch({origin,destination,mode,date:date||null});
 if(!env.TRAVEL_FEED_URL||!origin)return result;
 // An owner-configured approved supplier feed, never an arbitrary URL from a traveller.
 try{
  const endpoint=new URL(env.TRAVEL_FEED_URL);if(endpoint.protocol!=='https:')throw new Error('HTTPS required');
  const response=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json',...(env.TRAVEL_FEED_KEY?{authorization:'Bearer '+env.TRAVEL_FEED_KEY}:{})},body:JSON.stringify(result.query),signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error('Supplier unavailable');const data=await response.json();
  result.offers=(Array.isArray(data.offers)?data.offers:[]).filter(o=>{
   const source=PROVIDERS[o.provider],valid=Date.parse(o.validUntil);
   if(!source||!result.providers.some(p=>p.id===o.provider)||typeof o.price!=='number'||!Number.isFinite(o.price)||o.price<0||o.currency!=='INR'||!Number.isFinite(valid)||valid<=Date.now()||valid>Date.now()+1800000)return false;
   try{const link=new URL(o.url);return link.protocol==='https:'&&link.hostname===new URL(source.url).hostname;}catch{return false;}
  }).slice(0,30).map(o=>({provider:o.provider,name:String(o.name||PROVIDERS[o.provider].name).slice(0,100),price:o.price,currency:'INR',departure:typeof o.departure==='string'?o.departure.slice(0,40):null,seats:Number.isInteger(o.seats)&&o.seats>=0?o.seats:null,url:o.url,validUntil:o.validUntil})).sort((a,b)=>a.price-b.price);
  result.connection='connected';result.checkedAt=new Date().toISOString();result.message=result.offers.length?'Options returned by the connected supplier. Confirm before booking.':'The connected supplier returned no valid offers for this request.';
 }catch{result.connection='unavailable';result.message='The connected supplier is unavailable. Check the provider directly.';}
 return result;
}
