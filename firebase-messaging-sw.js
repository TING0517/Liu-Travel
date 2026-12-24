// Firebase Cloud Messaging 背景推播處理
// 放在網站根目錄（repo 根目錄）。以獨立 scope 註冊，與 sw.js（快取）並存。
// 注意：這裡的 firebaseConfig 與 firebase-config.js 相同（公開的網頁設定，非密鑰）；
// 改 firebase-config.js 時這裡也要同步。
importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyBMf2NA7LVlo6XpnhLnJAR513Q0LRFol5g",
  authDomain: "busan-2026travel.firebaseapp.com",
  projectId: "busan-2026travel",
  storageBucket: "busan-2026travel.firebasestorage.app",
  messagingSenderId: "5300942345",
  appId: "1:5300942345:web:7cfff4d1abbf176dd02ad8"
});

const messaging = firebase.messaging();

// App 在背景/關閉時收到推播：顯示通知
messaging.onBackgroundMessage((payload) => {
  const title = (payload.notification && payload.notification.title) || (payload.data && payload.data.title) || 'Liu Family 旅行';
  const body = (payload.notification && payload.notification.body) || (payload.data && payload.data.body) || '';
  self.registration.showNotification(title, {
    body,
    icon: './icon.png',
    badge: './icon.png',
    data: { url: (payload.data && payload.data.url) || './index.html' },
  });
});

// 點通知開啟網站
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || './index.html';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      return clients.openWindow(url);
    })
  );
});
