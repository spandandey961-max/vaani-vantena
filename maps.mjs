import {buildMapLinks,isMapPoint} from './maps-links.js';
import {localLanguageForPlace} from './venues.js';
const MAP_TYPES={supermarket:'supermarket',pharmacy:'pharmacy',hospital:'hospital',restaurant:'restaurant',bus:'bus_station',railway:'train_station'};
export function getMapsApiKey(env={}){return env.GOOGLE_MAPS_API_KEY||env.VITE_GOOGLE_MAPS_API_KEY||'';}
export function isQuotaExceededResponse(status,data){
 if(status===429)return true;
 const errStatus=data?.error?.status||data?.status||'';
 return errStatus==='RESOURCE_EXHAUSTED'||errStatus==='OVER_QUERY_LIMIT'||errStatus==='OVER_DAILY_LIMIT';
}
export async function nearbyPlaces(body,env={}){
 const {point=null,origin='',category='supermarket'}=body;
 if(!MAP_TYPES[category]||point!==null&&!isMapPoint(point)||typeof origin!=='string'||origin.length>180)throw new Error('Use a valid location and supported nearby category.');
 const labels={bus:'bus stops',railway:'railway stations',pharmacy:'pharmacies'};
 const links=buildMapLinks({point,origin,query:labels[category]||category+'s'});
 const base={category,links,places:[],connection:'maps-handoff',quotaExceeded:false,message:'Open Google Maps to choose a nearby place and see directions.'};
 const apiKey=getMapsApiKey(env);
 if(!apiKey||!isMapPoint(point))return base;
 try{
  const response=await fetch('https://places.googleapis.com/v1/places:searchNearby',{method:'POST',headers:{'content-type':'application/json','X-Goog-Api-Key':apiKey,'X-Goog-FieldMask':'places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri,places.attributions'},body:JSON.stringify({includedTypes:[MAP_TYPES[category]],maxResultCount:6,rankPreference:'DISTANCE',locationRestriction:{circle:{center:{latitude:point.latitude,longitude:point.longitude},radius:2500}}}),signal:AbortSignal.timeout(12000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){
   if(isQuotaExceededResponse(response.status,data))base.quotaExceeded=true;
   throw new Error('Places unavailable');
  }
  base.places=(Array.isArray(data.places)?data.places:[]).filter(p=>isMapPoint(p.location)&&p.id&&p.displayName?.text).map(p=>({id:String(p.id).slice(0,160),name:String(p.displayName.text).slice(0,150),address:String(p.formattedAddress||'').slice(0,300),point:{latitude:p.location.latitude,longitude:p.location.longitude},googleMapsUri:typeof p.googleMapsUri==='string'&&p.googleMapsUri.startsWith('https://')?p.googleMapsUri:'',attributions:(p.attributions||[]).map(a=>String(a.provider||'')).filter(Boolean)}));
  base.connection='connected';base.message=base.places.length?'Places supplied by Google Maps.':'Google Maps returned no matches in this search area.';
 }catch{base.connection='unavailable';base.message=base.quotaExceeded?'Google Maps quota reached. You can still open Google Maps directly.':'Nearby listings could not load. You can still search in Google Maps.';}
 return base;
}
export async function walkingRoute(body,env={}){
 const {origin,destination}=body;if(!isMapPoint(origin)||!isMapPoint(destination))throw new Error('Walking directions need valid start and destination coordinates.');
 const links=buildMapLinks({point:origin,destinationPoint:destination});
 const base={connection:'maps-handoff',quotaExceeded:false,distanceMeters:null,durationSeconds:null,links};
 const apiKey=getMapsApiKey(env);
 if(!apiKey)return base;
 try{
  const response=await fetch('https://routes.googleapis.com/directions/v2:computeRoutes',{method:'POST',headers:{'content-type':'application/json','X-Goog-Api-Key':apiKey,'X-Goog-FieldMask':'routes.distanceMeters,routes.duration'},body:JSON.stringify({origin:{location:{latLng:origin}},destination:{location:{latLng:destination}},travelMode:'WALK',units:'METRIC'}),signal:AbortSignal.timeout(12000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){
   if(isQuotaExceededResponse(response.status,data))base.quotaExceeded=true;
   throw new Error('Route unavailable');
  }
  const route=data.routes?.[0],duration=Number(String(route?.duration||'').replace(/s$/,''));
  if(!route||!Number.isFinite(route.distanceMeters)||route.distanceMeters<0||!Number.isFinite(duration)||duration<0)throw new Error('No walking route');
  return {...base,connection:'connected',distanceMeters:route.distanceMeters,durationSeconds:duration};
 }catch{return {...base,connection:'unavailable'};}
}
export async function computeRouteSummary(body,env={}){
 const {origin,destination,mode='DRIVE'}=body||{};
 const travelMode=['DRIVE','WALK','TRANSIT'].includes(mode)?mode:'DRIVE';
 const apiKey=getMapsApiKey(env);
 if(!apiKey)return {connection:'maps-handoff',quotaExceeded:false,distanceMeters:null,durationSeconds:null};
 const waypoint=v=>{
  if(isMapPoint(v))return {location:{latLng:{latitude:v.latitude,longitude:v.longitude}}};
  if(typeof v==='string'&&v.trim().length>=2&&v.trim().length<=180)return {address:v.trim()};
  return null;
 };
 const from=waypoint(origin),to=waypoint(destination);
 if(!from||!to)throw new Error('Valid origin and destination are required.');
 try{
  const response=await fetch('https://routes.googleapis.com/directions/v2:computeRoutes',{method:'POST',headers:{'content-type':'application/json','X-Goog-Api-Key':apiKey,'X-Goog-FieldMask':'routes.distanceMeters,routes.duration,routes.description'},body:JSON.stringify({origin:from,destination:to,travelMode,units:'METRIC'}),signal:AbortSignal.timeout(10000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){
   const quotaExceeded=isQuotaExceededResponse(response.status,data);
   return {connection:'unavailable',quotaExceeded,distanceMeters:null,durationSeconds:null};
  }
  const route=data.routes?.[0],duration=Number(String(route?.duration||'').replace(/s$/,''));
  if(!route||!Number.isFinite(route.distanceMeters)||!Number.isFinite(duration))return {connection:'unavailable',quotaExceeded:false,distanceMeters:null,durationSeconds:null};
  return {connection:'connected',quotaExceeded:false,distanceMeters:route.distanceMeters,durationSeconds:duration,description:String(route.description||'').slice(0,120),travelMode};
 }catch{return {connection:'unavailable',quotaExceeded:false,distanceMeters:null,durationSeconds:null};}
}
export async function reverseGeocode(body,env={}){
 const point=body?.point||body;
 if(!isMapPoint(point))throw new Error('Valid latitude and longitude coordinates are required.');
 const apiKey=getMapsApiKey(env);
 const fallback={connection:'maps-handoff',quotaExceeded:false,label:`${point.latitude.toFixed(4)}, ${point.longitude.toFixed(4)}`,area:'',city:'',localLanguage:'en'};
 if(!apiKey)return fallback;
 try{
  const geoUrl=new URL('https://maps.googleapis.com/maps/api/geocode/json');
  geoUrl.searchParams.set('latlng',`${point.latitude},${point.longitude}`);
  geoUrl.searchParams.set('key',apiKey);
  const res=await fetch(geoUrl,{signal:AbortSignal.timeout(8000)});
  const data=await res.json().catch(()=>({}));
  if(isQuotaExceededResponse(res.status,data))return {...fallback,connection:'unavailable',quotaExceeded:true};
  if(res.ok&&data.status==='OK'&&Array.isArray(data.results)&&data.results[0]){
   const first=data.results[0];
   const comp=type=>first.address_components?.find(c=>c.types?.includes(type))?.long_name||'';
   const area=comp('sublocality_level_1')||comp('sublocality')||comp('neighborhood')||comp('route')||'';
   const city=comp('locality')||comp('administrative_area_level_2')||comp('administrative_area_level_1')||'';
   const shortLabel=[area,city].filter(Boolean).join(', ')||String(first.formatted_address||'').split(',').slice(0,2).join(',').trim()||fallback.label;
   return {connection:'connected',quotaExceeded:false,label:shortLabel.slice(0,140),formattedAddress:String(first.formatted_address||'').slice(0,240),area:area.slice(0,80),city:city.slice(0,80),localLanguage:localLanguageForPlace(first.formatted_address||city)};
  }
 }catch{}
 try{
  const res=await fetch('https://places.googleapis.com/v1/places:searchNearby',{method:'POST',headers:{'content-type':'application/json','X-Goog-Api-Key':apiKey,'X-Goog-FieldMask':'places.displayName,places.formattedAddress'},body:JSON.stringify({maxResultCount:1,rankPreference:'DISTANCE',locationRestriction:{circle:{center:{latitude:point.latitude,longitude:point.longitude},radius:1200}}}),signal:AbortSignal.timeout(8000)});
  const data=await res.json().catch(()=>({}));
  if(isQuotaExceededResponse(res.status,data))return {...fallback,connection:'unavailable',quotaExceeded:true};
  const place=data?.places?.[0];
  if(res.ok&&place){
   const addr=String(place.formattedAddress||'');
   const parts=addr.split(',').map(s=>s.trim()).filter(Boolean);
   const name=String(place.displayName?.text||'').trim();
   const area=parts.length>=3?parts[parts.length-3]:parts[0]||name;
   const city=parts.length>=2?parts[parts.length-2].replace(/\s*\d{6}\s*/,'').trim():'';
   const label=[name||area,city].filter(Boolean).join(', ').slice(0,140)||fallback.label;
   return {connection:'connected',quotaExceeded:false,label,formattedAddress:addr.slice(0,240),area:area.slice(0,80),city:city.slice(0,80),localLanguage:localLanguageForPlace(addr||label)};
  }
 }catch{}
 return {...fallback,connection:'unavailable'};
}
