/* Cài như app + báo bản mới (docs/PWA-TU-CAP-NHAT.md).
   verOf(html): số phiên bản = giá trị ?v= của src/app.js; isNewer(cur, got): có bản khác để tải lại. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  function verOf(html) { var m = /src\/app\.js\?v=([\w.-]+)/.exec(String(html || "")); return m ? m[1] : null; }
  function isNewer(cur, got) { return !!(cur && got && cur !== got); }
  /* Có gì mới: list mới nhất ở đầu; seen rỗng (người mới) → không hiện */
  function unseen(list, seen) {
    if (!seen || !Array.isArray(list) || !list.length) return [];
    var out = [];
    for (var i = 0; i < list.length; i++) { if (list[i].v === seen) return out; out.push(list[i]); }
    return list.slice(0, 1);
  }
  var KORD = { "Mới": 0, "Cải thiện": 1, "Loại bỏ": 2, "Sửa lỗi": 3 };
  function sortItems(items) {
    return (items || []).map(function (x, i) { return [x, i]; }).sort(function (a, b) {
      var ka = a[0].k in KORD ? KORD[a[0].k] : 9, kb = b[0].k in KORD ? KORD[b[0].k] : 9;
      return ka - kb || a[1] - b[1];
    }).map(function (p) { return p[0]; });
  }
  function gxsNum(s) { var m = /^GXS(\d+)\.(\d{2})$/.exec(String(s || "")); return m ? +m[1] * 100 + +m[2] : 0; }
  function nextGxs(s, big) {
    var n = gxsNum(s); if (!n) return "GXS1.00";
    n = big ? (Math.floor(n / 100) + 1) * 100 : n + 1;
    var d = n % 100; return "GXS" + Math.floor(n / 100) + "." + (d < 10 ? "0" : "") + d;
  }
  function isDev(h) { return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(String(h || "")); }
  function readInit(list, seen) {
    var L = (list || []).map(function (x) { return x.v; });
    if (!seen) return L;
    var i = L.indexOf(seen);
    return i < 0 ? L.slice(1) : L.slice(i);
  }
  function unread(list, read) { read = read || []; return (list || []).filter(function (x) { return read.indexOf(x.v) < 0; }); }
  GEO.Pwa = { verOf: verOf, isNewer: isNewer, unseen: unseen, sortItems: sortItems, gxsNum: gxsNum, nextGxs: nextGxs, isDev: isDev, readInit: readInit, unread: unread };

  if (!document.querySelector('meta[name="geo-workspace"]') || !/^https?:$/.test(location.protocol)) return;
  /* Đọc số phiên bản lúc kiểm tra: khi pwa.js chạy, thẻ app.js phía sau chưa được đọc */
  var cur = null, shown = false, last = 0;

  /* Bản .exe (Tauri): file nằm sẵn trong app, không dùng bộ nhớ đệm offline — gỡ cái cũ để không giữ code cũ sau khi cài bản mới */
  if (window.__TAURI__) { if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); if (rs.length && window.caches) caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }).then(function () { location.reload(); }); }).catch(function () {}); }
  else if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }

  /* Thanh báo bản mới (kiểu Thư của Geno): Geno · Phiên bản GXS · Xem thay đổi · Tải lại · × */
  function bar(log) {
    if (shown) return; shown = true;
    var top = log && log[0], gxs = top && (top.gxs || top.date);
    var d = document.createElement("div");
    d.className = "updbar";
    d.setAttribute("role", "status");
    d.innerHTML = '<img src="assets/geno/12-celebration.webp?v=12" alt="" width="40" height="40">' +
      '<div class="ubx">' + (gxs ? '<div class="ubv"></div>' : "") + '<div class="ubt">GEOXSPACE có bản cập nhật mới!</div></div>' +
      (top ? '<button class="btn sm" type="button" data-ub="see">Xem thay đổi</button>' : "") +
      '<button class="btn sm pri" type="button" data-ub="go">Tải lại</button>' +
      '<button class="ubclose" type="button" data-ub="x" aria-label="Đóng">×</button>';
    if (gxs) d.querySelector(".ubv").textContent = "Phiên bản " + gxs;
    d.onclick = function (e) {
      var a = e.target.closest("[data-ub]"); if (!a) return;
      if (a.dataset.ub === "go") location.reload();
      else if (a.dataset.ub === "see") document.dispatchEvent(new CustomEvent("geo-whatsnew", { detail: [top] }));
      else { d.remove(); shown = false; last = Date.now(); }
    };
    document.body.appendChild(d);
  }
  function check() {
    if (shown || Date.now() - last < 60000) return;
    last = Date.now();
    cur = cur || verOf(document.documentElement.outerHTML);
    fetch("index.html", { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (h) {
        if (!isNewer(cur, verOf(h))) return;
        return fetch("changelog.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; })
          .catch(function () { return null; }).then(function (log) { bar(Array.isArray(log) ? log : null); });
      }).catch(function () {});
  }
  setInterval(check, 30 * 60000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
})();
