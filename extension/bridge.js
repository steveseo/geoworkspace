/* Cầu nối giữa trang ứng dụng và tiện ích. Chỉ hoạt động trên trang có thẻ meta geo-workspace.
   Thẻ meta chỉ để nhận diện; quyền dùng tiện ích do bộ chạy nền quyết định theo danh sách trang người dùng đã "Kết nối". */
(function () {
  /* Mỗi lần gắn cầu nối có một mã riêng; chỉ cầu nối mới nhất trả lời (tránh gửi trùng khi tiện ích tự gắn lại vào tab đang mở) */
  var GEN = Math.random().toString(36).slice(2);
  window.__geoBridgeGen = GEN;
  function alive() { try { return !!(chrome.runtime && chrome.runtime.id); } catch (e) { return false; } }
  function isApp() { var m = document.querySelector('meta[name="geo-workspace"]'); return !!m; }
  var VERSION = chrome.runtime.getManifest().version;
  /* Bản 1.8: báo kèm trạng thái "đã kết nối" (người dùng đã cho phép trang này trong bảng tiện ích) */
  function announce() {
    if (!isApp() || !alive()) return;
    try {
      chrome.runtime.sendMessage({ op: "ping" }, function (r) {
        void chrome.runtime.lastError;
        var tr = !!(r && r.trusted);
        document.documentElement.dataset.geoExt = VERSION;
        document.documentElement.dataset.geoExtTrusted = tr ? "1" : "0";
        window.postMessage({ type: "geo-ext-ready", version: VERSION, trusted: tr }, "*");
      });
    } catch (x) { /* tiện ích vừa được tải lại */ }
  }
  window.addEventListener("message", function (e) {
    if (!alive() || window.__geoBridgeGen !== GEN) return; /* cầu nối cũ sau khi tiện ích được tải lại: im lặng để cầu nối mới trả lời */
    if (e.source === window && e.data && e.data.type === "geo-ext-ping") { announce(); return; }
    if (e.source !== window || !e.data || e.data.type !== "geo-ext-req" || !isApp()) return;
    var req = e.data;
    try {
      chrome.runtime.sendMessage({ op: req.op, url: req.url, head: req.head, render: req.render }, function (res) {
        var err = chrome.runtime.lastError;
        window.postMessage({ type: "geo-ext-res", id: req.id, res: res || { url: req.url, status: 0, error: err ? err.message : "Tiện ích không trả kết quả" } }, "*");
      });
    } catch (x) { window.postMessage({ type: "geo-ext-res", id: req.id, res: { url: req.url, status: 0, error: "Tiện ích vừa được cập nhật, hãy tải lại trang" } }, "*"); }
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", announce); else announce();
})();
