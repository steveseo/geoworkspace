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
  GEO.Pwa = { verOf: verOf, isNewer: isNewer, unseen: unseen };

  if (!document.querySelector('meta[name="geo-workspace"]') || !/^https?:$/.test(location.protocol)) return;
  /* Đọc số phiên bản lúc kiểm tra: khi pwa.js chạy, thẻ app.js phía sau chưa được đọc */
  var cur = null, shown = false, last = 0;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }

  function bar(v) {
    if (shown) return; shown = true;
    var d = document.createElement("div");
    d.className = "updbar";
    d.innerHTML = '<span>Có phiên bản mới. Dữ liệu của bạn được giữ nguyên.</span><button class="btn sm pri" type="button">Tải lại</button><button class="btn sm" type="button">Để sau</button>';
    d.children[1].onclick = function () { location.reload(); };
    d.children[2].onclick = function () { d.remove(); shown = false; last = Date.now(); };
    document.body.appendChild(d);
  }
  function check() {
    if (shown || Date.now() - last < 60000) return;
    last = Date.now();
    cur = cur || verOf(document.documentElement.outerHTML);
    fetch("index.html", { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (h) { var v = verOf(h); if (isNewer(cur, v)) bar(v); }).catch(function () {});
  }
  setInterval(check, 30 * 60000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
})();
