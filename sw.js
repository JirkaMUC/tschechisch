const PAGE_CACHE='cz-trainer-20270101-de-grundwort-ohne-artikel-v17';
const OLD_PAGE_CACHE='cz-trainer-20270101-wortliste-wertampel-blass-v16';
const AUDIO_CACHE='cz-trainer-recorded-audio-v1';
const pageURL=new URL('index.html',self.registration.scope).href;
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(PAGE_CACHE);const r=await fetch(pageURL,{cache:'reload'});if(!r.ok)throw Error('Trainer konnte nicht geladen werden');await c.put(pageURL,r);await self.skipWaiting()})())});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
async function audioRange(r,range){
 const b=await r.blob();const size=b.size;const h=new Headers(r.headers);h.delete('Content-Encoding');h.set('Accept-Ranges','bytes');
 const m=/^bytes=(\d*)-(\d*)$/.exec(range||'');let start,end;
 if(m&&(m[1]||m[2])){if(m[1]){start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),size-1):size-1}else{start=Math.max(0,size-Number(m[2]));end=size-1}}
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start){h.set('Content-Range','bytes */'+size);h.set('Content-Length','0');return new Response(null,{status:416,headers:h})}
 h.set('Content-Range','bytes '+start+'-'+end+'/'+size);h.set('Content-Length',String(end-start+1));return new Response(b.slice(start,end+1),{status:206,headers:h});
}
async function audioRequest(request){
 const cache=await caches.open(AUDIO_CACHE),saved=await cache.match(request.url),range=request.headers.get('Range');
 if(saved){if(range)return audioRange(saved,range);return saved}
 try{const r=await fetch(request);if(r.status===200)try{await cache.put(request.url,r.clone())}catch{}return r}catch{return new Response(null,{status:503,statusText:'Audio nicht offline gespeichert'})}
}
async function navigation(request){
 const c=await caches.open(PAGE_CACHE);try{const r=await fetch(request,{cache:'no-store'});if(r.ok){await c.put(pageURL,r.clone());return r}if(r.status<500)return r;throw Error('Netz nicht erreichbar')}catch{return (await c.match(pageURL))||(await (await caches.open(OLD_PAGE_CACHE)).match(pageURL))||new Response('Trainer noch nicht offline gespeichert.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
}
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin)return;
 if(/\/(?:audio|audio-de-viktor)\/[0-9a-f]{64}\.m4a$/.test(u.pathname)){e.respondWith(audioRequest(r));return}
 if(r.mode==='navigate'||u.pathname.endsWith('/Tschechisch_Trainer.html'))e.respondWith(navigation(r));
});
