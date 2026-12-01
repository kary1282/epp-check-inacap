// Retira el service worker antiguo y sus caches de EPP Check.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys()){if(key.startsWith('epp-check'))await caches.delete(key);}await self.registration.unregister();for(const client of await self.clients.matchAll({type:'window'})){client.navigate(client.url);}})()));
