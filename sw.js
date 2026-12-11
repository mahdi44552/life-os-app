const CACHE_NAME = 'life-os-v3';
const SHARE_CACHE = 'life-os-share-v2';
const ASSETS = ['./', './index.html', './manifest.json', './icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        ASSETS.map(async (asset) => {
          const res = await fetch(new Request(asset, { cache: 'reload' }));
          if (res.ok) await cache.put(asset, res);
        })
      );
      // کش اختیاری فونت آفلاین در صورت وجود در مخزن
      try {
        const fontRes = await fetch(new Request('./Vazirmatn.woff2', { cache: 'reload' }));
        if (fontRes.ok) await cache.put('./Vazirmatn.woff2', fontRes);
      } catch (_) {}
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

  // درخواست‌های API گیت‌هاب، متدهای غیر GET و خارج از دامنه اپلیکیشن هرگز کش نشوند
  if (
    e.request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.hostname.includes('api.github.com')
  ) {
    return;
  }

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
