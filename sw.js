const CACHE='edubella-catalog-v9';
const FILES=['./','./vendas.html','./vendas.js?v=9','./index.html','./styles.css?v=9','./app.js?v=9','./backend-config.js','./online-catalog.js?v=8','./manifest.webmanifest','./assets/logo.png','./assets/logo-completo.png','./assets/icon-192.png','./assets/icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(async cache=>{await cache.addAll(FILES);try{await cache.add('./assets/banner.webp')}catch{}}).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('edubella-catalog-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==location.origin||!url.href.startsWith(self.registration.scope))return;
 const file=[...FILES,'./assets/banner.webp'].find(path=>new URL(path,self.registration.scope).href===url.href);
 const page=req.mode==='navigate'&&['./','./index.html','./vendas.html'].find(path=>new URL(path,self.registration.scope).pathname===url.pathname);
 if(!file&&!page)return;
 event.respondWith(fetch(req).catch(async()=>await caches.match(file||page,{cacheName:CACHE})||Response.error()))
});
