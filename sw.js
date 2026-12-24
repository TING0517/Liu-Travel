const CACHE_NAME = 'travel-v4.38'; // 每次更新程式碼後，請修改此版本號

const ASSETS = [
  './',
  'index.html',
  'wallet.html',
  'ledger.html',
  'weather.html',
  'history.html',
  'history_index.html',
  'history_ledger.html',
  'history_pdf.html',
  'expenses_2026_kobe.html',
  'style.css',
  'index.js',
  'ledger.js',
  'wallet.js',
  'weather.js',
  'firebase-config.js',
  'history_index.js',
  'history_ledger.js',
  'manifest.json',
  'icon.png',
  'data/config.js',
  'data/theme-manager.js',
  'data/busy.js',
  'data/push.js',
  'img/2027_china.svg',
];

// 安裝：立刻接管；預快取一律繞過 HTTP 快取抓最新版，
// 單一檔案失敗不讓整個安裝失敗（舊版 cache.addAll 任一 404 就全滅、舊 SW 繼續卡著）
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' }))
        )
      )
    )
  );
});

// 激活：清掉所有舊快取並立即接管所有頁面
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((cache) => cache !== CACHE_NAME)
            .map((cache) => caches.delete(cache))
        )
      )
      .then(() => self.clients.claim())
  );
});

// 抓取策略：
// - 只攔截同源 GET；跨源（CDN、Firebase、匯率/天氣 API）直接放行，不進快取
// - HTML / JS / CSS：network-first 且繞過 HTTP 快取（GitHub Pages 有 10 分鐘
//   HTTP 快取，一般 fetch 會拿到舊檔，這是 iPhone 卡舊版的主因之一），
//   連網失敗才用快取
// - 圖片等靜態檔：cache-first，背景更新
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isCode =
    request.mode === 'navigate' ||
    /\.(html|js|css|json)$/.test(url.pathname) ||
    url.pathname.endsWith('/');

  if (isCode) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() =>
          caches.match(request, { ignoreSearch: true }).then(
            (cached) => cached || caches.match('index.html')
          )
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
