const CACHE='cz-trainer-20261211-compact-audio688-v2-susanna';
const PAGE='./index.html';
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.add(new Request(PAGE,{cache:'reload'}))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(self.clients.claim());});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;if(e.request.mode==='navigate'||new URL(e.request.url).pathname.endsWith('/Tschechisch_Trainer.html')){e.respondWith(fetch(e.request,{cache:'no-store'}).then(async r=>{if(r.ok){const c=await caches.open(CACHE);await c.put(PAGE,r.clone());}return r;}).catch(()=>caches.open(CACHE).then(c=>c.match(PAGE))));}});
