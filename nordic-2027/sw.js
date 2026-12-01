// 离线缓存：页面本身网络优先、断网用缓存；图片缓存优先；Google 地图不缓存
const VERSION = '0fd996a4e8';
const PAGE = 'trip-page-' + VERSION;
const IMG = 'trip-img-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(PAGE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('trip-page-') && k !== PAGE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/google(apis)?\.com|gstatic\.com/.test(url.hostname)) return;

  if (url.origin === location.origin && (req.mode === 'navigate' || CORE.some(p => url.pathname.endsWith(p.slice(1))))) {
    e.respondWith(
      withTimeout(fetch(req), 5000)
        .then(res => { if (res.ok) caches.open(PAGE).then(c => c.put(req.mode === 'navigate' ? './index.html' : req, res.clone())); return res; })
        .catch(() => caches.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: true }))
    );
    return;
  }
  if (req.destination === 'image') {
    e.respondWith(caches.open(IMG).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }))));
  }
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'precache') {
    caches.open(IMG).then(c => Promise.all(e.data.urls.map(u => c.match(u).then(hit => hit || fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)).catch(() => {})))));
  }
});
