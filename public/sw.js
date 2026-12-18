const CACHE_NAME = 'anara-app-shell-v3';
const STATIC_ASSETS = [
  './',
  './manifest.webmanifest',
  './logo/wordmark-hitam.svg',
  './logo/wordmark-putih.svg',
  './logo/ikon-a-gradien.svg',
  './logo/favicon-192.png',
  './logo/favicon-512.png',
  './logo/app-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Background Web Push Notification Listener (Android Chrome & iOS 16.4+ PWA)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'ANARA — Pesanan Baru Masuk!',
    body: 'Ada pembaruan pesanan baru di aplikasi ANARA. Ketuk untuk membuka dasbor.',
    url: './',
    tag: 'anara-order',
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: './logo/app-icon.png',
    badge: './logo/favicon-192.png',
    vibrate: [200, 100, 200, 100, 250],
    tag: payload.tag || 'anara-order',
    renotify: true,
    requireInteraction: true,
    data: {
      url: payload.url || './',
      orderNumber: payload.orderNumber || null,
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

// Open / Focus ANARA App when notification is tapped from lock screen
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          if (targetUrl && targetUrl !== './' && 'navigate' in client) {
            client.navigate(targetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/')) {
    return;
  }
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./')))
  );
});
