/* Offline shell. The build fills in the file list and version. */
const VERSION = '__VERSION__'
const FILES = __FILES__
const PREFIX = 'rung-'
const CACHE = PREFIX + VERSION

const fill = (missingOnly) => caches.open(CACHE).then((cache) => Promise.all(FILES.map(async (file) => {
  if (missingOnly && (await cache.match(file))) return
  const res = await fetch(file, { cache: 'reload' })
  if (!res.ok) throw new Error(`${file}: ${res.status}`)
  await cache.put(file, res)
})))

// No skipWaiting here: a new version waits until "Update ready" is tapped.
self.addEventListener('install', (e) => e.waitUntil(fill(false)))

self.addEventListener('activate', (e) => e.waitUntil(
  // Only our own caches. Other apps can live on the same domain.
  caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()),
))

self.addEventListener('message', (e) => {
  if (e.data === 'update') self.skipWaiting()
  // The browser, or another app on this domain, may have cleared the cache.
  if (e.data === 'heal') e.waitUntil(fill(true).catch(() => {}))
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true })
    return hit || fetch(request)
  }))
})
