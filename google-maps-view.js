/* Interactive Google Maps Platform view + Case A Demo Key Quota Defense */
(function(root){
 const ATTRIBUTION_ID='gmp_mcp_codeassist_v1_aistudio';
 const DEFAULT_CENTER={lat:16.5062,lng:80.6480};
 let configPromise=null;
 let mapsBootstrapPromise=null;
 let activeRenderKey='';
 let activeCleanup=null;

 function triggerQuotaExceeded(){
  const banner=root.document?.getElementById('gmp-quota-banner');
  if(banner)banner.hidden=false;
  try{root.dispatchEvent?.(new CustomEvent('gmp-quota-exceeded'));}catch{}
 }

 // Tier 1 Demo Key Quota Defense: global gm_authFailure + console.error tap
 const prevAuthFailure=root.gm_authFailure;
 root.gm_authFailure=function(){
  triggerQuotaExceeded();
  if(typeof prevAuthFailure==='function')prevAuthFailure.apply(this,arguments);
 };
 if(root.console&&typeof root.console.error==='function'){
  const origError=root.console.error.bind(root.console);
  root.console.error=function(...args){
   try{
    const text=args.map(a=>typeof a==='string'?a:a?.message||String(a||'')).join(' ');
    if(/OverQuotaMapError|QuotaExceededError|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED/i.test(text)){
     triggerQuotaExceeded();
    }
   }catch{}
   return origError(...args);
  };
 }

 function checkRejectionForQuota(err){
  const msg=String(err?.message||err?.code||err?.status||err||'');
  if(/429|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|QUOTA/i.test(msg))triggerQuotaExceeded();
 }

 async function getConfig(){
  if(configPromise)return configPromise;
  configPromise=(async()=>{
   try{
    const res=await fetch('/api/maps/config');
    if(!res.ok)return {enabled:false,apiKey:'',mapId:'DEMO_MAP_ID',attributionId:ATTRIBUTION_ID};
    return await res.json();
   }catch{
    return {enabled:false,apiKey:'',mapId:'DEMO_MAP_ID',attributionId:ATTRIBUTION_ID};
   }
  })();
  return configPromise;
 }

 function ensureGoogleMapsLoader(apiKey,lang='en'){
  if(mapsBootstrapPromise)return mapsBootstrapPromise;
  mapsBootstrapPromise=new Promise((resolve,reject)=>{
   if(root.google?.maps?.importLibrary){resolve(root.google.maps);return;}
   // Official Google Maps JS API dynamic library import bootstrap
   (g=>{var h,a,k,p='The Google Maps JavaScript API',c='google',l='importLibrary',q='__ib__',m=document,b=window;b=b[c]||(b[c]={});var d=b.maps||(b.maps={}),r=new Set,e=new URLSearchParams,u=()=>h||(h=new Promise(async(f,n)=>{await (a=m.createElement('script'));e.set('libraries',[...r]+'');for(k in g)e.set(k.replace(/[A-Z]/g,t=>'_'+t[0].toLowerCase()),g[k]);e.set('callback',c+'.maps.'+q);a.src=`https://maps.${c}apis.com/maps/api/js?`+e;d[q]=f;a.onerror=()=>h=n(Error(p+' could not load.'));a.nonce=m.querySelector('script[nonce]')?.nonce||'';m.head.append(a)}));d[l]?console.warn(p+' only loads once. Ignoring:',g):d[l]=(f,...n)=>r.add(f)&&u().then(()=>d[l](f,...n));})({
    key:apiKey,
    v:'weekly',
    region:'IN',
    language:lang
   });
   if(root.google?.maps?.importLibrary)resolve(root.google.maps);
   else reject(new Error('Google Maps loader unavailable'));
  });
  return mapsBootstrapPromise;
 }

 function formatDuration(ms){
  const mins=Math.max(1,Math.round(ms/60000));
  if(mins<60)return `${mins} min`;
  const h=Math.floor(mins/60),m=mins%60;
  return m?`${h} hr ${m} min`:`${h} hr`;
 }

 function formatDistance(meters){
  if(meters<1000)return `${Math.round(meters)} m`;
  return `${(meters/1000).toFixed(1)} km`;
 }

 function parseLatLngString(value){
  if(typeof value!=='string')return null;
  const m=value.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if(!m)return null;
  const lat=Number(m[1]),lng=Number(m[2]);
  return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null;
 }

 function buildInfoContent(title,subtitle,mapsUri){
  const wrap=document.createElement('div');
  wrap.style.fontFamily="'DM Sans', system-ui, sans-serif";
  wrap.style.color='#111110';
  wrap.style.maxWidth='230px';
  const h=document.createElement('strong');
  h.textContent=title;
  h.style.display='block';
  h.style.fontSize='14px';
  wrap.appendChild(h);
  if(subtitle){
   const p=document.createElement('span');
   p.textContent=subtitle;
   p.style.display='block';
   p.style.fontSize='12px';
   p.style.color='#554b45';
   p.style.marginTop='4px';
   wrap.appendChild(p);
  }
  if(typeof mapsUri==='string'&&mapsUri.startsWith('https://')){
   const a=document.createElement('a');
   a.href=mapsUri;
   a.target='_blank';
   a.rel='noopener noreferrer';
   a.textContent='Open in Google Maps';
   a.style.display='inline-block';
   a.style.marginTop='6px';
   a.style.fontSize='12px';
   a.style.fontWeight='600';
   a.style.color='#ff5400';
   wrap.appendChild(a);
  }
  return wrap;
 }

 async function mountRouteMap(canvas,metaEl,opts){
  const cfg=await getConfig();
  if(!cfg.enabled||!cfg.apiKey){
   if(metaEl)metaEl.textContent='Interactive map ready once Google Maps API key is active.';
   return null;
  }
  try{
   await ensureGoogleMapsLoader(cfg.apiKey,opts.lang||'en');
   const {Map}=await root.google.maps.importLibrary('maps');
   const {Route}=await root.google.maps.importLibrary('routes');
   const {PinElement}=await root.google.maps.importLibrary('marker');

   const map=new Map(canvas,{
    center:opts.originPoint?{lat:opts.originPoint.latitude,lng:opts.originPoint.longitude}:DEFAULT_CENTER,
    zoom:12,
    mapId:cfg.mapId||'DEMO_MAP_ID',
    gestureHandling:'cooperative',
    mapTypeControl:false,
    streetViewControl:false,
    fullscreenControl:true,
    internalUsageAttributionIds:[cfg.attributionId||ATTRIBUTION_ID]
   });

   const originInput=opts.originPoint
    ?{lat:opts.originPoint.latitude,lng:opts.originPoint.longitude}
    :(parseLatLngString(opts.origin)||opts.origin);
   const destInput=opts.destination;
   if(!originInput||!destInput)return ()=>{};

   const travelMode=opts.travelMode==='bus'||opts.travelMode==='train'?'TRANSIT':opts.travelMode==='walk'?'WALKING':'DRIVING';
   let polylines=[];
   let markers=[];

   const compute=async mode=>{
    const {routes}=await Route.computeRoutes({
     origin:originInput,
     destination:destInput,
     travelMode:mode,
     fields:['path','distanceMeters','durationMillis','viewport'],
     internalUsageAttributionIds:[cfg.attributionId||ATTRIBUTION_ID]
    });
    return routes?.[0]||null;
   };

   let route=await compute(travelMode).catch(err=>{
    checkRejectionForQuota(err);
    return null;
   });
   let usedMode=travelMode;
   if(!route&&travelMode==='TRANSIT'){
    route=await compute('DRIVING').catch(err=>{checkRejectionForQuota(err);return null;});
    usedMode='DRIVING';
   }

   if(route){
    polylines=route.createPolylines({
     polylineOptions:{strokeColor:'#ff5400',strokeOpacity:0.95,strokeWeight:5}
    });
    polylines.forEach(p=>p.setMap(map));
    try{
     markers=await route.createWaypointAdvancedMarkers({map});
    }catch{markers=[];}
    if(route.viewport)map.fitBounds(route.viewport,40);
    if(metaEl&&Number.isFinite(route.distanceMeters)&&Number.isFinite(route.durationMillis)){
     const modeLabel=usedMode==='TRANSIT'?'Transit':usedMode==='WALKING'?'Walking':'Driving';
     metaEl.textContent=`${modeLabel} route · ${formatDistance(route.distanceMeters)} · approx. ${formatDuration(route.durationMillis)}`;
    }
   }else if(metaEl){
    metaEl.textContent='Live route preview unavailable for this pair — use Open route in Google Maps below.';
   }

   return ()=>{
    polylines.forEach(p=>p.setMap(null));
    markers.forEach(m=>{m.map=null;});
   };
  }catch(err){
   checkRejectionForQuota(err);
   if(metaEl)metaEl.textContent='Map could not load right now — use Open route in Google Maps below.';
   return null;
  }
 }

 async function mountNearbyMap(canvas,metaEl,opts){
  const cfg=await getConfig();
  if(!cfg.enabled||!cfg.apiKey)return null;
  try{
   await ensureGoogleMapsLoader(cfg.apiKey,opts.lang||'en');
   const {Map,InfoWindow}=await root.google.maps.importLibrary('maps');
   const {AdvancedMarkerElement,PinElement}=await root.google.maps.importLibrary('marker');
   const {LatLngBounds}=await root.google.maps.importLibrary('core');

   const center=opts.originPoint
    ?{lat:opts.originPoint.latitude,lng:opts.originPoint.longitude}
    :(opts.places?.[0]?.point?{lat:opts.places[0].point.latitude,lng:opts.places[0].point.longitude}:DEFAULT_CENTER);

   const map=new Map(canvas,{
    center,
    zoom:14,
    mapId:cfg.mapId||'DEMO_MAP_ID',
    gestureHandling:'cooperative',
    mapTypeControl:false,
    streetViewControl:false,
    fullscreenControl:true,
    internalUsageAttributionIds:[cfg.attributionId||ATTRIBUTION_ID]
   });

   const bounds=new LatLngBounds();
   const infoWindow=new InfoWindow();
   const markers=[];
   let polylines=[];

   if(opts.originPoint){
    const pos={lat:opts.originPoint.latitude,lng:opts.originPoint.longitude};
    bounds.extend(pos);
    const pin=new PinElement({glyphText:'You',background:'#111110',borderColor:'#ffffff',glyphColor:'#ffffff',scale:0.95});
    const m=new AdvancedMarkerElement({map,position:pos,title:'Your location',content:pin});
    markers.push(m);
   }

   const places=Array.isArray(opts.places)?opts.places:[];
   places.forEach((place,index)=>{
    if(!place.point)return;
    const pos={lat:place.point.latitude,lng:place.point.longitude};
    bounds.extend(pos);
    const isSelected=place.id===opts.selectedId;
    const pin=new PinElement({
     glyphText:String(index+1),
     background:isSelected?'#ff5400':'#fdf8f5',
     borderColor:'#111110',
     glyphColor:isSelected?'#ffffff':'#111110',
     scale:isSelected?1.15:1.0
    });
    const marker=new AdvancedMarkerElement({map,position:pos,title:place.name,content:pin});
    marker.addListener('click',()=>{
     infoWindow.setContent(buildInfoContent(place.name,place.address,place.googleMapsUri));
     infoWindow.open({anchor:marker,map});
     opts.onSelect?.(place.id);
    });
    markers.push(marker);
   });

   if(places.length>0||opts.originPoint){
    if(places.length>0&&opts.originPoint)map.fitBounds(bounds,48);
    else map.setCenter(center);
   }

   const selected=places.find(p=>p.id===opts.selectedId);
   if(selected&&opts.originPoint){
    try{
     const {Route}=await root.google.maps.importLibrary('routes');
     const {routes}=await Route.computeRoutes({
      origin:{lat:opts.originPoint.latitude,lng:opts.originPoint.longitude},
      destination:{lat:selected.point.latitude,lng:selected.point.longitude},
      travelMode:'WALKING',
      fields:['path','distanceMeters','durationMillis'],
      internalUsageAttributionIds:[cfg.attributionId||ATTRIBUTION_ID]
     });
     const route=routes?.[0];
     if(route){
      polylines=route.createPolylines({
       polylineOptions:{strokeColor:'#ff5400',strokeOpacity:0.92,strokeWeight:5}
      });
      polylines.forEach(p=>p.setMap(map));
      if(metaEl&&Number.isFinite(route.distanceMeters)&&Number.isFinite(route.durationMillis)){
       metaEl.textContent=`Walking to ${selected.name} · ${formatDistance(route.distanceMeters)} · ${formatDuration(route.durationMillis)}`;
      }
     }
    }catch(err){checkRejectionForQuota(err);}
   }else if(metaEl){
    metaEl.textContent=places.length?`${places.length} nearby places mapped by Google Maps. Tap any pin for details.`:'Share location to see nearby places on the map.';
   }

   return ()=>{
    infoWindow.close();
    polylines.forEach(p=>p.setMap(null));
    markers.forEach(m=>{m.map=null;});
   };
  }catch(err){
   checkRejectionForQuota(err);
   return null;
  }
 }

 function sync(opts){
  const routeCanvas=root.document?.getElementById('vaani-google-map');
  const nearbyCanvas=root.document?.getElementById('vaani-nearby-map');
  if(!routeCanvas&&!nearbyCanvas){
   if(activeCleanup){activeCleanup();activeCleanup=null;}
   activeRenderKey='';
   return;
  }
  if(nearbyCanvas){
   const key=JSON.stringify(['nearby',opts.originPoint?.latitude,opts.originPoint?.longitude,(opts.places||[]).map(p=>p.id),opts.selectedId]);
   if(key===activeRenderKey&&nearbyCanvas.childElementCount>0)return;
   activeRenderKey=key;
   if(activeCleanup){activeCleanup();activeCleanup=null;}
   const metaEl=root.document.getElementById('vaani-nearby-map-meta');
   mountNearbyMap(nearbyCanvas,metaEl,opts).then(cleanup=>{if(activeRenderKey===key)activeCleanup=cleanup;else cleanup?.();});
   return;
  }
  if(routeCanvas){
   const key=JSON.stringify(['route',opts.origin,opts.originPoint?.latitude,opts.originPoint?.longitude,opts.destination,opts.travelMode]);
   if(key===activeRenderKey&&routeCanvas.childElementCount>0)return;
   activeRenderKey=key;
   if(activeCleanup){activeCleanup();activeCleanup=null;}
   const metaEl=root.document.getElementById('vaani-google-map-meta');
   mountRouteMap(routeCanvas,metaEl,opts).then(cleanup=>{if(activeRenderKey===key)activeCleanup=cleanup;else cleanup?.();});
  }
 }

 root.VaaniMaps={sync,triggerQuotaExceeded,getConfig};
})(globalThis);
