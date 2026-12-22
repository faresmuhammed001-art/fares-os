const CACHE = 'fares-__VERSION__', FILES = __FILES__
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
