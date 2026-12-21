/* Nguồn tải trang cho bộ phân tích.
   - Tiện ích mở rộng "GEO Workspace Helper" (Chrome/Edge): không giới hạn, đọc được trang dùng JavaScript.
   - Máy quét Cloudflare (/fetch): dự phòng khi chưa cài tiện ích.
   Cả hai trả cùng một dạng: { url, finalUrl, urls, chain, status, contentType, xRobots, text, truncated, error, blocked, rendered } */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var ext = { ready: false, version: null, trusted: null }, pending = {}, seq = 0;
  window.addEventListener("message", function (e) {
    if (e.source !== window || !e.data) return;
    if (e.data.type === "geo-ext-ready") { ext.ready = true; ext.version = e.data.version || "?"; ext.trusted = e.data.trusted === undefined ? null : !!e.data.trusted; if (F.onExtension) F.onExtension(ext); }
    if (e.data.type === "geo-ext-res" && pending[e.data.id]) { var p = pending[e.data.id]; delete pending[e.data.id]; clearTimeout(p.t); p.resolve(e.data.res || { error: "Tiện ích không trả kết quả" }); }
  });
  /* Báo cập nhật tiện ích (docs APP-DANG-NHAP-DONG-BO mục 17). Đổi version trong extension/manifest.json thì đổi cả số này. */
  var EXT_LATEST = "1.9";
  function verLess(a, b) {
    if (!a || !/^\d+(\.\d+)*$/.test(a) || !/^\d+(\.\d+)*$/.test(b)) return false;
    var x = a.split(".").map(Number), y = b.split(".").map(Number);
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var p = x[i] || 0, q = y[i] || 0; if (p !== q) return p < q; }
    return false;
  }
  function hasExt() { return ext.ready || !!document.documentElement.dataset.geoExt; }
  /* Tiện ích 1.8+: trang phải được người dùng "Kết nối" trong bảng tiện ích. Tiện ích cũ (≤ 1.7) không báo trường này → coi như đã kết nối. */
  function untrusted() { return ext.trusted === false || (ext.trusted === null && document.documentElement.dataset.geoExtTrusted === "0"); }
  var UNTRUSTED_MSG = "Tiện ích chưa được kết nối với trang ứng dụng này. Bấm biểu tượng GEO Workspace Helper trên thanh công cụ Chrome › “Kết nối với trang này”, rồi thử lại.";
  var NOEXT_MSG = "Chưa thấy tiện ích GEO Workspace Helper. Hãy tải lại trang (F5). Nếu vẫn báo: mở chrome://extensions, bật tiện ích và bấm nút Tải lại (↻) trên thẻ của nó.";
  /* Hỏi lại tiện ích và chờ tối đa ms (tiện ích có thể đang “ngủ” sau một đêm hoặc vừa được cập nhật) */
  function waitExt(ms) {
    return new Promise(function (resolve) {
      if (ext.ready) return resolve(true);
      var t0 = Date.now();
      (function tick() {
        window.postMessage({ type: "geo-ext-ping" }, "*");
        setTimeout(function () { if (ext.ready) resolve(true); else if (Date.now() - t0 >= ms) resolve(false); else tick(); }, 400);
      })();
    });
  }
  /* Khi máy thức dậy hoặc quay lại tab: hỏi lại tiện ích */
  function reping() { if (!document.hidden) window.postMessage({ type: "geo-ext-ping" }, "*"); }
  document.addEventListener("visibilitychange", reping);
  window.addEventListener("focus", reping);
  function cut(url) { return new Promise(function (ok) { setTimeout(function () { ok({ url: url, status: 0, error: "Không tải được trang (hết thời gian chờ)." }); }, 1500 + Math.random() * 2500); }); }
  function viaExt(url, opt) {
    return new Promise(function (resolve, reject) {
      var id = "r" + (++seq);
      pending[id] = { resolve: function (res) {
        /* Chưa kết nối: dừng hẳn (không ghi thành lỗi của từng trang, tránh kết luận sai) */
        if (res && res.untrusted) { ext.trusted = false; var e = new Error("UNTRUSTED"); e.fatal = true; e.userMessage = res.error || UNTRUSTED_MSG; return reject(e); }
        resolve(res);
      }, t: setTimeout(function () { delete pending[id]; resolve({ url: url, status: 0, error: "Tiện ích không phản hồi (quá 60 giây). Hãy tải lại trang (F5) rồi thử lại." }); }, 60000) };
      window.postMessage({ type: "geo-ext-req", id: id, op: "load", url: url, head: !!(opt && opt.head), render: !!(opt && opt.render) }, "*");
    });
  }
  function viaWorker(base, key, url, opt) {
    var ctrl = window.AbortController ? new AbortController() : null, t = ctrl ? setTimeout(function () { ctrl.abort(); }, 60000) : null;
    var h = { "content-type": "application/json" }; if (key) h["x-geo-key"] = key;
    return fetch(String(base).replace(/\/+$/, "") + "/fetch", { method: "POST", headers: h, body: JSON.stringify({ url: url, head: !!(opt && opt.head) }), signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      clearTimeout(t);
      if (r.status === 429 || r.status === 503) { var e = new Error("LIMIT"); e.limit = true; e.userMessage = "Máy quét báo hết hạn mức hoặc quá tải. Hãy tiếp tục sau."; throw e; }
      if (r.status === 401) return r.json().catch(function () { return {}; }).then(function (j) { var e2 = new Error("KEY"); e2.fatal = true; e2.userMessage = j.error || "Máy quét yêu cầu khóa truy cập. Kiểm tra ô “Khóa truy cập máy quét”."; throw e2; });
      if (r.status === 404) { var e3 = new Error("OLD"); e3.fatal = true; e3.userMessage = "Máy quét đang là bản cũ. Hãy dán lại code scanner/worker.js mới rồi Deploy."; throw e3; }
      return r.json();
    }, function (e) { clearTimeout(t); var er = new Error("NETWORK"); er.network = true; er.userMessage = "Không kết nối được máy quét. Kiểm tra địa chỉ máy quét và mạng."; throw er; });
  }
  var F = {
    EXT_LATEST: EXT_LATEST,
    verLess: verLess,
    extOutdated: function () { var v = this.ext(); return !!v && verLess(v, EXT_LATEST); },
    ext: function () { return hasExt() ? (ext.version || document.documentElement.dataset.geoExt) : null; },
    /* true khi tiện ích có mặt nhưng trang này chưa được kết nối (tiện ích 1.8+) */
    extUntrusted: function () { return hasExt() && untrusted(); },
    UNTRUSTED_MSG: UNTRUSTED_MSG,
    /* opts: { provider: "auto" | "extension" | "worker", base, key } */
    loader: function (opts) {
      var useExt = opts.provider === "extension" || (opts.provider !== "worker" && hasExt());
      if (useExt && hasExt() && untrusted()) throw Object.assign(new Error("UNTRUSTED"), { fatal: true, userMessage: UNTRUSTED_MSG });
      if (useExt) { if (!hasExt()) return { name: "extension", load: function (u, o) { return waitExt(4000).then(function (ok) { return ok ? viaExt(u, o) : { url: u, status: 0, error: NOEXT_MSG }; }); } }; return { name: "extension", load: viaExt }; }
      if (!opts.base) throw Object.assign(new Error("NOBASE"), { userMessage: "Hãy cài tiện ích GEO Workspace Helper (khuyên dùng) hoặc nhập địa chỉ máy quét Cloudflare." });
      return { name: "worker", load: function (u, o) { return viaWorker(opts.base, opts.key, u, o); } };
    },
    /* 09/12/2026: gợi ý tìm kiếm Google qua máy quét bản 1.4 (POST /suggest), tối đa 30 cụm mỗi lần gọi */
    suggest: function (base, key, list, hl, gl) {
      if (!base) return Promise.reject(Object.assign(new Error("NOBASE"), { userMessage: "Cần địa chỉ máy quét Cloudflare (Cài đặt › Nguồn tải trang)." }));
      var h = { "content-type": "application/json" }; if (key) h["x-geo-key"] = key;
      return fetch(String(base).replace(/\/+$/, "") + "/suggest", { method: "POST", headers: h, body: JSON.stringify({ q: list, hl: hl || "vi", gl: gl || "vn" }) }).then(function (r) {
        if (r.status === 404) throw Object.assign(new Error("OLD"), { userMessage: "Máy quét chưa có chức năng gợi ý (cần bản 1.4). Dán lại code scanner/worker.js mới lên Cloudflare rồi Deploy." });
        if (r.status === 401) return r.json().catch(function () { return {}; }).then(function (j) { throw Object.assign(new Error("KEY"), { userMessage: j.error || "Sai khóa truy cập máy quét." }); });
        return r.json();
      }, function () { throw Object.assign(new Error("NETWORK"), { userMessage: "Không kết nối được máy quét. Kiểm tra địa chỉ máy quét và mạng." }); });
    },
    ping: function () { window.postMessage({ type: "geo-ext-ping" }, "*"); },
    waitExt: waitExt,
    /* Đóng cửa sổ quét thu nhỏ của tiện ích (sau khi đọc JavaScript xong) */
    done: function () { if (hasExt()) window.postMessage({ type: "geo-ext-req", id: "done" + (++seq), op: "done" }, "*"); },
    onExtension: null
  };
  GEO.Fetcher = F;
})();
