// 설치용 페이지(겉 화면)만 저장해 두고, 예산 앱 자체는 항상 구글에서 새로 불러옵니다.
var CACHE = 'mhb-shell-v3';
var SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || caches.match('index.html'); });
    })
  );
});

/* 결재 알림: 구글(Firebase)에서 온 알림을 휴대폰에 띄우고, 아이폰은 아이콘 숫자도 바꿉니다 */
self.addEventListener('push', function (e) {
  var p = {};
  try { p = e.data ? e.data.json() : {}; } catch (x) { p = { data: { body: e.data ? e.data.text() : '' } }; }
  var d = p.data || {};
  if (p.notification) { d.title = d.title || p.notification.title; d.body = d.body || p.notification.body; }
  var count = Number(d.count || 0);
  var jobs = [
    self.registration.showNotification(d.title || '매향교회 전자결재', {
      body: d.body || '', icon: 'icons/icon-192.png', tag: d.docNo ? 'doc-' + d.docNo : 'mhb', renotify: true,
      data: { link: d.link || self.registration.scope }
    }),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      list.forEach(function (c) { c.postMessage({ mhb: 'pushed', docNo: d.docNo || '' }); });
    })
  ];
  if (self.navigator && self.navigator.setAppBadge) {
    jobs.push((count > 0 ? self.navigator.setAppBadge(count) : self.navigator.clearAppBadge()).catch(function () {}));
  }
  e.waitUntil(Promise.all(jobs));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var link = (e.notification.data && e.notification.data.link) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if ('focus' in list[i]) { list[i].postMessage({ mhb: 'open', link: link }); return list[i].focus(); }
    }
    return self.clients.openWindow(link);
  }));
});
