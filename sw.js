const CACHE_NAME = 'life-os-v2';
const SHARE_CACHE = 'life-os-share-v2';
const ASSETS = ['./', './index.html', './manifest.json', './icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(ASSETS);
      // کش اختیاری فونت آفلاین در صورت وجود در مخزن
      try { await cache.add('./Vazirmatn.woff2'); } catch (_) {}
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== SHARE_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // دریافت عکس اشتراک‌گذاری‌شده از اندروید (Share Target)
  if (e.request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith(
      (async () => {
        try {
          const formData = await e.request.formData();
          const file = formData.get('media');
          const title = formData.get('title') || formData.get('text') || '';
          if (file) {
            const cache = await caches.open(SHARE_CACHE);
            const headers = new Headers({
              'Content-Type': file.type || 'image/jpeg',
              'X-Share-Title': encodeURIComponent(String(title))
            });
            await cache.put('shared-image', new Response(file, { headers }));
            return Response.redirect('./index.html?shared=1', 303);
          }
        } catch (_) {}
        return Response.redirect('./index.html?tab=vault', 303);
      })()
    );
    return;
  }

  // درخواست‌های API گیت‌هاب هرگز کش نشوند
  if (url.hostname.includes('api.github.com') || e.request.method !== 'GET') return;

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
