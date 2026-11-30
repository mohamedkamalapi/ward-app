const V='ward-v78';
const SHELL=['./','index.html','style.css','app.js','pages.js','manifest.webmanifest','icon-192-v3.png','icon-512-v3.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=='ward-fonts').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method==='GET'&&/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){e.respondWith(caches.open('ward-fonts').then(c=>c.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}))));return}
  if(e.request.method!=='GET'||u.origin!==location.origin)return; // never cache Supabase
  e.respondWith(caches.open(V).then(c=>c.match(e.request).then(m=>{const n=fetch(e.request).then(r=>{if(r&&r.ok)c.put(e.request,r.clone());return r}).catch(()=>m||c.match('index.html'));return m||n})));
});

self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(_){d={title:'مُتَرَبِّي',body:e.data?e.data.text():''}}e.waitUntil(self.registration.showNotification(d.title||'مُتَرَبِّي',{body:d.body||'',icon:'icon-192-v3.png',badge:'icon-192-v3.png',dir:'rtl',lang:'ar',data:{url:d.url||'./'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if('focus' in c){c.navigate(u);return c.focus()}}return clients.openWindow(u)}))});
