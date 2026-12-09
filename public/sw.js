// ─────────────────────────────────────────────────────────────
// Service Worker — Pocket Bank (Offline App Shell + Push Notifications)
// หมายเหตุสำคัญ:
//   1. รักษา Push Notification และ notificationclick เดิมไว้ครบ 100%
//   2. ห้ามแคช Google Sheets CSV, Google Apps Script และ /api/* เด็ดขาด
//   3. เลขเวอร์ชันและรายการไฟล์ Precache จะถูกแทนที่อัตโนมัติทุกครั้งที่สั่ง vite build
// ─────────────────────────────────────────────────────────────

const RAW_VERSION = '__SW_VERSION__';
const IS_PROD_BUILD = !RAW_VERSION.includes('SW_VERSION');
const CACHE_NAME = IS_PROD_BUILD ? `pocketbank-shell-${RAW_VERSION}` : 'pocketbank-dev';
const FONT_CACHE_NAME = 'pocketbank-fonts-v1';

const PRECACHE_ASSETS = /* __PRECACHE_MANIFEST__ */ [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon.png',
];

// ── 1. Handle Push Events จาก Vercel API (คงพฤติกรรมเดิม 100%) ──
self.addEventListener('push', (event) => {
  let data = { title: 'LoanTrack', body: 'มีการแจ้งเตือนใหม่', icon: '/icon.png' };

  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/icon.png',
    badge: '/icon.png',
    vibrate: [200, 100, 200],
    data: { url: data.url || '/' },
    actions: [
      { action: 'open', title: 'เปิดแอป' },
      { action: 'close', title: 'ปิด' },
    ],
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

// ── 2. Handle Notification Click (คงพฤติกรรมเดิม 100%) ──
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') return;

  const url = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(url);
      }
    })
  );
});

// ── 3. รับคำสั่งอัปเดตเวอร์ชันใหม่จากหน้าแอปโดยไม่ค้างของเก่า ──
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// ── 4. Install: Precache App Shell + Built Assets ทั้งหมด ──
self.addEventListener('install', (event) => {
  if (!IS_PROD_BUILD) {
    self.skipWaiting();
    return;
  }

  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // ดึงไฟล์ใหม่โดยข้าม HTTP disk cache ของเบราว์เซอร์เพื่อให้ได้ไฟล์ build ล่าสุดเสมอ
      await Promise.all(
        PRECACHE_ASSETS.map(async (assetUrl) => {
          try {
            const req = new Request(assetUrl, { cache: 'reload' });
            const res = await fetch(req);
            if (res.ok) {
              await cache.put(assetUrl, res);
            }
          } catch (err) {
            // ข้ามเฉพาะไฟล์ที่ไม่สำเร็จเพื่อไม่ให้ SW พังทั้งชุดหากเน็ตสะดุดชั่วคราว
            console.warn('[SW] Precache skipped:', assetUrl, err);
          }
        })
      );

      // หากยังไม่มีหน้าต่างแอปที่เปิดค้างอยู่ ให้เปิดใช้งาน SW เวอร์ชันใหม่ทันที
      const openWindows = await clients.matchAll({ type: 'window' });
      if (openWindows.length === 0) {
        await self.skipWaiting();
      }
    })()
  );
});

// ── 5. Activate: ล้างแคชเวอร์ชันเก่าทั้งหมด + Claim Clients ──
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (
            key !== CACHE_NAME &&
            key !== FONT_CACHE_NAME &&
            (key.startsWith('pocketbank-') || key.startsWith('loantrack-'))
          ) {
            return caches.delete(key);
          }
          return Promise.resolve(false);
        })
      );
      await self.clients.claim();
    })()
  );
});

// ── 6. Fetch: เสิร์ฟ App Shell & Assets ทันที + ห้ามแคช CSV / GAS / API เด็ดขาด ──
function shouldBypassCache(url, request) {
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  // ห้ามแคชข้อมูลการเงินสดจาก Google Sheets CSV และ Google Apps Script เด็ดขาด
  const host = url.hostname;
  if (
    host.includes('docs.google.com') ||
    host.includes('script.google.com') ||
    host.includes('googleusercontent.com')
  ) {
    return true;
  }

  // ห้ามแคช Vercel Serverless APIs (/api/capital, /api/reminder, /api/subscribe, /api/notify)
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') {
      return true;
    }
  }

  return false;
}

self.addEventListener('fetch', (event) => {
  if (!IS_PROD_BUILD) return;

  const { request } = event;
  const url = new URL(request.url);

  if (shouldBypassCache(url, request)) {
    return;
  }

  // 6.1 Google Fonts Binary (.woff2) — Cache-First (ไฟล์ไม่เปลี่ยนชื่อ โหลดไว <2ms และใช้ตอนออฟไลน์ได้)
  if (url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response && (response.ok || response.type === 'opaque')) {
          cache.put(request, response.clone());
        }
        return response;
      })
    );
    return;
  }

  // 6.2 Google Fonts CSS — Stale-While-Revalidate
  if (url.hostname === 'fonts.googleapis.com') {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
    return;
  }

  // เฉพาะไฟล์ของเว็บแอปเอง (Same-Origin)
  if (url.origin !== self.location.origin) return;

  // 6.3 Navigation (เปิดแอปจากไอคอนหน้าจอโฮม iPhone) — เสิร์ฟ App Shell จากแคชทันที (<20ms) รองรับออฟไลน์ 100%
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedShell =
          (await cache.match('/index.html')) || (await cache.match('/'));
        if (cachedShell) {
          return cachedShell;
        }
        try {
          const networkRes = await fetch(request);
          if (networkRes && networkRes.ok) {
            cache.put('/index.html', networkRes.clone());
          }
          return networkRes;
        } catch {
          return new Response('ออฟไลน์: กรุณาเปิดแอปขณะมีอินเทอร์เน็ตอย่างน้อย 1 ครั้งแรก', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })()
    );
    return;
  }

  // 6.4 Hashed Static Assets (/assets/*, icons, manifest) — Cache-First
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;

      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        cache.put(request, response.clone());
      }
      return response;
    })()
  );
});
