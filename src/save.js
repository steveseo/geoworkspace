/* Tự động lưu và nhiều tab.
   - SaveQueue gom thay đổi, ghi qua Repo; "Đã lưu" chỉ hiện khi transaction hoàn tất.
   - Gõ chữ: ghi sau 600 ms; chọn, rời ô, chuyển tab, đóng trang: ghi ngay.
   - Lỗi: thử lại sau 1, 3, 10 giây; sau đó báo "Lưu thất bại" và chờ người dùng.
   - Nhiều tab: chỉ một tab giữ quyền ghi (Web Locks); tab khác chỉ xem. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var R = GEO.Repo;
  var listeners = [];
  var state = { status: "idle", savedAt: null, error: null }; // idle | saving | saved | failed | readonly
  function emit() { listeners.forEach(function (f) { f(state); }); }
  function set(s) { Object.assign(state, s); emit(); }

  var pending = {};        // field -> value đang chờ ghi
  var timer = null, retryTimer = null, retries = 0, inflight = null;
  var ctx = { pid: null, version: null, onSaved: null };
  var DELAYS = [1000, 3000, 10000];

  function hasPending() { return Object.keys(pending).length > 0 || !!inflight || running > 0; }
  function friendly(e) {
    var n = (e && (e.name || e.code)) || "";
    if (/Quota/i.test(n)) return "Bộ nhớ trình duyệt đã đầy. Hãy giải phóng dung lượng rồi bấm Thử lại.";
    if (n === "CONFLICT") return "Dữ liệu đã được sửa ở nơi khác. Ứng dụng đã tải lại bản mới nhất.";
    if (n === "NOT_FOUND") return "Không tìm thấy dự án trong trình duyệt.";
    if (n === "NO_IDB") return "Trình duyệt này không cho lưu dữ liệu (có thể đang ở chế độ ẩn danh).";
    return "Không ghi được vào bộ nhớ trình duyệt. Bấm Thử lại; nếu vẫn lỗi, hãy giữ trang mở và báo lại.";
  }

  function flush() {
    clearTimeout(timer); timer = null;
    if (inflight || state.status === "readonly" || !ctx.pid) return inflight || Promise.resolve();
    var keys = Object.keys(pending);
    if (!keys.length) return Promise.resolve();
    var patch = {}; keys.forEach(function (k) { patch[k] = pending[k]; });
    set({ status: "saving", error: null });
    inflight = R.updateProject(ctx.pid, patch, ctx.version).then(function (p) {
      inflight = null; retries = 0;
      keys.forEach(function (k) { if (pending[k] === patch[k]) delete pending[k]; });
      ctx.version = p.row_version;
      if (ctx.onSaved) ctx.onSaved(p);
      if (GEO.Tabs) GEO.Tabs.broadcast();
      if (Object.keys(pending).length) return flush();
      set({ status: "saved", savedAt: new Date(), error: null });
    }, function (e) {
      inflight = null;
      if (e && e.code === "CONFLICT") { pending = {}; set({ status: "failed", error: friendly(e) }); if (ctx.onConflict) ctx.onConflict(); return; }
      if (retries < DELAYS.length) {
        var d = DELAYS[retries++];
        set({ status: "saving", error: null });
        clearTimeout(retryTimer); retryTimer = setTimeout(flush, d);
      } else {
        set({ status: "failed", error: friendly(e) });
      }
    });
    return inflight;
  }

  /* Ghi tổng quát (kết luận, bằng chứng…): chạy tuần tự, thử lại 1, 3, 10 giây, rồi báo thất bại */
  var chain = Promise.resolve(), running = 0, lastFailed = null;
  /* Lỗi nghiệp vụ (do dữ liệu nhập), không phải lỗi lưu: không thử lại, không báo Lưu thất bại */
  var BUSINESS = ["NEED_SOURCE", "DUP_DOMAIN", "PRIMARY_DOMAIN", "SELF_RELATION", "DUP_SUBJECT", "ISSUE_EXISTS"];
  function runTask(fn) {
    running++;
    set({ status: "saving", error: null });
    var p = chain.then(function () {
      var attempt = 0;
      function go() {
        return fn().then(function (r) {
          running--; lastFailed = null;
          if (GEO.Tabs) GEO.Tabs.broadcast();
          if (!running && !inflight && !Object.keys(pending).length) set({ status: "saved", savedAt: new Date(), error: null });
          return r;
        }, function (e) {
          if (e && BUSINESS.indexOf(e.code) >= 0) {
            running--; if (!running) set({ status: state.savedAt ? "saved" : "idle", error: null }); throw e;
          }
          if (e && (e.code === "CONFLICT" || e.code === "NOT_FOUND") || attempt >= DELAYS.length) {
            running--; lastFailed = fn; set({ status: "failed", error: friendly(e) }); throw e;
          }
          var d = DELAYS[attempt++];
          return new Promise(function (r) { setTimeout(r, d); }).then(go);
        });
      }
      return go();
    });
    chain = p.catch(function () {});
    return p;
  }

  var Save = {
    state: state,
    run: runTask,
    onChange: function (f) { listeners.push(f); f(state); },
    bind: function (pid, version, onSaved, onConflict) { ctx.pid = pid; ctx.version = version; ctx.onSaved = onSaved; ctx.onConflict = onConflict; },
    setVersion: function (v) { ctx.version = v; },
    /* immediate = true cho chọn/rời ô; false cho gõ chữ */
    queue: function (field, value, immediate) {
      if (state.status === "readonly") return;
      pending[field] = value;
      set({ status: "saving", error: null });
      clearTimeout(timer);
      if (immediate) flush(); else timer = setTimeout(flush, 600);
    },
    flush: flush,
    retry: function () { retries = 0; var f = lastFailed; lastFailed = null; if (f) runTask(f).catch(function () {}); return flush(); },
    hasPending: hasPending,
    markSaved: function (at) { set({ status: "saved", savedAt: at ? new Date(at) : new Date(), error: null }); },
    setReadonly: function (ro) { set({ status: ro ? "readonly" : (state.savedAt ? "saved" : "idle") }); },
    friendly: friendly
  };
  GEO.Save = Save;

  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") flush(); });
  window.addEventListener("pagehide", function () { flush(); });
  window.addEventListener("beforeunload", function (e) { if (hasPending()) { flush(); e.preventDefault(); e.returnValue = ""; } });

  /* ---------- Nhiều tab ---------- */
  var ch = ("BroadcastChannel" in window) ? new BroadcastChannel("geo-workspace" + GEO.Projects.suffix) : null;
  var Tabs = {
    writer: false,
    onData: null,
    /* Xin quyền ghi; trả về true nếu tab này được ghi */
    acquire: function () {
      if (navigator.locks && navigator.locks.request) {
        return new Promise(function (resolve) {
          navigator.locks.request("geo-workspace-writer" + GEO.Projects.suffix, { ifAvailable: true }, function (lock) {
            if (!lock) { Tabs.writer = false; resolve(false); return; }
            Tabs.writer = true; resolve(true);
            return new Promise(function () { /* giữ quyền ghi tới khi tab đóng */ });
          });
        });
      }
      /* Dự phòng: hỏi qua BroadcastChannel xem có tab nào đang ghi không */
      return new Promise(function (resolve) {
        if (!ch) { Tabs.writer = true; resolve(true); return; }
        var answered = false;
        var h = function (ev) { if (ev.data && ev.data.type === "writer-here") { answered = true; } };
        ch.addEventListener("message", h);
        ch.postMessage({ type: "who-writes" });
        setTimeout(function () { ch.removeEventListener("message", h); Tabs.writer = !answered; resolve(!answered); }, 300);
      });
    },
    broadcast: function () { if (ch) ch.postMessage({ type: "data-changed" }); }
  };
  if (ch) ch.onmessage = function (ev) {
    var t = ev.data && ev.data.type;
    if (t === "who-writes" && Tabs.writer) ch.postMessage({ type: "writer-here" });
    if (t === "data-changed" && Tabs.onData) Tabs.onData();
  };
  GEO.Tabs = Tabs;
})();
