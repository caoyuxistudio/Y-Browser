// 瓦片持久缓存：同一张瓦片无论来自哪个分流域名，都只下载一次，之后直接读本地。
const CACHE = 'y-tiles-v1', MAX_ENTRIES = 8000;
let puts = 0;
const canon = url => {
  let m = url.match(/elevation-tiles-prod.*?\/terrarium\/(\d+\/\d+\/\d+)\.png/);
  if (m) return 'https://cache.local/dem/' + m[1];
  m = url.match(/arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\/(\d+\/\d+\/\d+)/);
  if (m) return 'https://cache.local/sat/' + m[1];
  return null;
};
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const key = canon(e.request.url);
  if (!key) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(key);
    if (hit) return hit;
    const res = await fetch(e.request);
    if (res.ok && res.type !== 'opaque') {
      cache.put(key, res.clone()).catch(() => {});
      if (++puts % 400 === 0) trim(cache);
    }
    return res;
  })());
});
async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_ENTRIES; i++) cache.delete(keys[i]);   // 先进先出
}
