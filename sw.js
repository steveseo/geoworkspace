/* Service worker GEO Workspace (docs/PWA-TU-CAP-NHAT.md).
   Chỉ GET cùng tên miền: lấy mạng trước (luôn có bản mới nhất), lưu bản sao để mở khi mất mạng. */
var CACHE = "geo-app-1";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(fetch(r).then(function (res) {
    if (res.ok && res.type === "basic") { var c = res.clone(); caches.open(CACHE).then(function (k) { k.put(r, c); }); }
    return res;
  }).catch(function () {
    return caches.match(r).then(function (m) { return m || (r.mode === "navigate" ? caches.match("index.html") : Response.error()); });
  }));
});
