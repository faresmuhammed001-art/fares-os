const CACHE = 'fares-1797977519231', FILES = ["./","./apple-touch-icon.png","./badge.png","./config.json","./icon-192.png","./icon-512.png","./icon-maskable.png","./icon.svg","./index.html","./manifest.webmanifest","./assets/alexandria-arabic-wght-normal-BMWQQIfH.woff2","./assets/alexandria-latin-ext-wght-normal-CJ9LaFMc.woff2","./assets/alexandria-latin-wght-normal-9GNYQ01K.woff2","./assets/alexandria-vietnamese-wght-normal-DvU6pLYV.woff2","./assets/amiri-quran-arabic-400-normal-wRcqfVJx.woff2","./assets/dist-CxbayDaX.js","./assets/ibm-plex-sans-arabic-arabic-400-normal-CyU-ddYS.woff2","./assets/ibm-plex-sans-arabic-arabic-500-normal-C4MQITzh.woff2","./assets/ibm-plex-sans-arabic-arabic-600-normal-0pRdybE_.woff2","./assets/ibm-plex-sans-arabic-latin-400-normal-Bo5KPYvw.woff2","./assets/ibm-plex-sans-arabic-latin-600-normal-KrqB56Mw.woff2","./assets/index-BuO-JJkn.js","./assets/index-D5gBmLez.css","./data/quran.json"]
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('fares-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  // The page and its settings come fresh when there is a network; everything else has a hashed name.
  if (e.request.mode === 'navigate' || u.pathname.endsWith('config.json'))
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request.mode === 'navigate' ? './' : e.request, c)) } return r }).catch(() => caches.match(e.request.mode === 'navigate' ? './' : e.request)))
  else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)))
})
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'FARES OS', { body: d.body, tag: d.tag, icon: './icon-192.png', badge: './badge.png', dir: 'rtl', lang: 'ar', data: { url: d.url || '#today' } }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = new URL('./' + (e.notification.data?.url || ''), self.registration.scope).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => { const c = l[0]; if (!c) return self.clients.openWindow(url); await c.focus(); c.postMessage({ go: new URL(url).hash }) }))
})
