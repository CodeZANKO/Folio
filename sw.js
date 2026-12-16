const key='folio-reader-21a';
const files=['./','index.html','reading-room.webp','kit.js','config.js','books.js?v=r20','books.css?v=r20','plus.js?v=21','plus.css?v=21','reader.js','translate.js','pdf.min.mjs','pdf.worker.min.mjs','folio.png','site.webmanifest','pdf.html','style.css','app.js','about.html','books.css?v=lib2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('folio-reader-')&&name!==key)await caches.delete(name);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope)||!files.some(x=>new URL(x,self.registration.scope).pathname===u.pathname))return;
 e.respondWith((async()=>{
 const cache=await caches.open(key);
 try{const resp=await fetch(e.request);if(resp.ok)return resp}catch{}
 return await cache.match(e.request,{ignoreSearch:true})||Response.error();
 })());
});
