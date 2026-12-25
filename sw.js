// Nur die App-Dateien werden offline vorgehalten, nie Anfragen an die Datenquelle.
const C='immo-finder-v18',F=['./','index.html','app.js','rechnen.js','kfw.js','kfw.json','melden.js','design.js','manifest.webmanifest','icon-180.png','icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('immo-finder-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))))});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(self.registration.showNotification(d.titel||'Immo Finder',{body:d.text||'',icon:'icon-192.png',tag:'immo'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(c=>{if(c[0]){c[0].postMessage('neu');return c[0].focus()}return self.clients.openWindow('./?neu=1')}))});
