// Change VERSION seulement si un fichier de FIXES change.
const VERSION='poptrack-6';
const FIXES=['fonts/fonts.css','fonts/shrikhand-latin-400-normal.woff2','fonts/figtree-latin-400-normal.woff2','fonts/figtree-latin-600-normal.woff2','fonts/figtree-latin-800-normal.woff2','lib/d3.min.js','data/base.json','data/gares.json','data/roads.json','icons/logo-512.png'];
const FRAIS=['./','manifest.webmanifest','data/events.json','data/ajouts.json','data/meta.json','data/trips.json','data/transit.json','data/sync.json'];
const fixes=new Set(FIXES.map(f=>new URL(f,self.registration.scope).href));

self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION)
  .then(c=>c.addAll([...FIXES,...FRAIS].map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys()
  .then(ks=>Promise.all(ks.filter(k=>k.startsWith('poptrack-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));

// Le réseau d'abord ; la copie enregistrée si rien n'arrive en 4 secondes.
async function reseau(e,key){
  const cache=await caches.open(VERSION);
  const net=fetch(key,{cache:'no-cache'}).then(async r=>{if(r.ok)await cache.put(key,r.clone());return r});
  e.waitUntil(net.catch(()=>{}));
  const old=await cache.match(key);
  if(!old)return net;
  const wait=new Promise(ok=>setTimeout(ok,4000,old));
  return Promise.race([net.then(r=>r.ok?r:old,()=>old),wait]);
}
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url),scope=self.registration.scope;
  if(e.request.method!=='GET'||!url.href.startsWith(scope))return;
  if(fixes.has(url.href)){e.respondWith(caches.match(url.href).then(r=>r||fetch(e.request)));return}
  const page=e.request.mode==='navigate'&&(url.pathname===new URL(scope).pathname||url.pathname.endsWith('/index.html'));
  e.respondWith(reseau(e,page?scope:url.origin+url.pathname));
});

// Notifications. iOS 18.4 et plus affiche le message sans passer par ici.
self.addEventListener('push',e=>{let n={};try{n=e.data.json().notification}catch(_){}
  e.waitUntil(self.registration.showNotification(n.title||"Pop'Track",{body:n.body||'',lang:'fr',icon:'icons/logo-512.png',data:n.navigate}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const scope=self.registration.scope,to=String(e.notification.data||'').startsWith(scope)?e.notification.data:scope;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async l=>{const w=l.find(c=>c.url.startsWith(scope));if(!w)return self.clients.openWindow(to);await w.focus();return w.navigate(to).catch(()=>{})}))});
