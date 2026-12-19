/* Service worker GEO Workspace (docs/PWA-TU-CAP-NHAT.md, mục "Tốc độ mở app").
   Chỉ GET cùng tên miền.
   - Địa chỉ có ?v= (đã đánh số phiên bản): lấy từ máy trước, chưa có mới tải mạng.
   - Còn lại (index.html, changelog.json…): lấy mạng trước, mất mạng dùng bản lưu. */
var CACHE = "geo-app-2";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function save(r, res) {
  if (!res.ok || res.type !== "basic") return;
  var c = res.clone(), u = new URL(r.url);
  caches.open(CACHE).then(function (k) {
    if (!u.searchParams.has("v")) return k.put(r, c);
    /* Xóa bản cũ cùng file (khác ?v=) rồi lưu bản mới */
    return k.keys().then(function (ks) {
      return Promise.all(ks.filter(function (q) { var x = new URL(q.url); return x.pathname === u.pathname && x.search !== u.search; })
        .map(function (q) { return k.delete(q); }));
    }).then(function () { return k.put(r, c); });
  });
}
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  /* Trên máy (localhost) đang sửa code mà chưa đổi ?v= → luôn lấy mạng trước để thấy bản vừa sửa */
  var dev = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname);
  if (u.searchParams.has("v") && !dev) {
    e.respondWith(caches.match(r).then(function (m) {
      return m || fetch(r).then(function (res) { save(r, res); return res; });
    }));
    return;
  }
  e.respondWith(fetch(r).then(function (res) { save(r, res); return res; }).catch(function () {
    return caches.match(r).then(function (m) { return m || (r.mode === "navigate" ? caches.match("index.html") : Response.error()); });
  }));
});
