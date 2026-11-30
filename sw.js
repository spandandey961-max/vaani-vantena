const CACHE='vaani-shell-v8';
const SHELL=["/linear-intent.js","/intent-engine.js","/intent-model.js","/places.js","/task-replies.js",'/','/app.js','/style.css','/studio.css','/logo.png','/venues.js','/travel.mjs','/speech-language.js','/speech-runtime.js','/maps-links.js','/google-maps-view.js','/catalog.js','/qr.js','/voice.js','/voice-output.js','/tts-worker.js','/tts-engine.js','/speech-numbers.js','/speech-worker.js','/audio-capture.js'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys(),legacy=keys.some(k=>k.startsWith('vaani-shell-')&&k!==CACHE);
 await Promise.all(keys.filter(k=>k.startsWith('vaani-shell-')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
 if(legacy){const windows=await self.clients.matchAll({type:'window'});await Promise.all(windows.map(client=>{const url=new URL(client.url);if(url.searchParams.get('v')!=='8'){url.searchParams.set('v','8');return client.navigate(url.href);}return null;}));}
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/'))return;
 event.respondWith(fetch(event.request).then(response=>{
  if(response.ok&&SHELL.includes(url.pathname))caches.open(CACHE).then(c=>c.put(url.pathname,response.clone()));
  return response;
 }).catch(()=>caches.match(url.pathname)));
});
