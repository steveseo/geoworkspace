/* 21/12/2026: Đợt 2 — đồng bộ dự án lên Firestore theo tài khoản (docs/APP-DANG-NHAP-DONG-BO.md).
   Một dự án = 1 tài liệu projects/{project_id} {owner, name, domain, hash, n, size, at, by} + n mảnh projects/{id}/chunks/{i}.
   Nội dung = đúng file sao lưu (GEO.Backup.build: có mã kiểm tra SHA-256), nén gzip, base64, chia mảnh < 700 KB.
   Không đưa lên: API key, Client ID, kết quả quét tạm (giống file sao lưu).
   Thông tin đồng bộ của từng kho lưu ở localStorage "geo-sync" + ed + slot: {pid, hash, dirty, at}. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var G = GEO, SDK = "https://www.gstatic.com/firebasejs/10.14.1/", CHUNK = 700000, WAIT = 30000;
  var st = { status: "off", at: null, err: "", remoteNewer: false, mig: null }, subs = [], db = null, user = null, timer = null, busy = false, quiet = false, unlisten = null;

  /* ---------- hàm thuần (có ca kiểm thử) ---------- */
  function acctId(uid) { return String(uid || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12); }
  /* docs mục 13: tài liệu trên mây riêng theo tài khoản; docOf giữ tài liệu cũ (mã = mã dự án) */
  function docId(uid, pid) { return acctId(uid) + "_" + pid; }
  var docOf = {};
  function pref(pid) { return db.collection("projects").doc(docOf[pid] || docId(user.uid, pid)); }
  function split(s, n) { var out = []; for (var i = 0; i < s.length; i += n) out.push(s.slice(i, i + n)); return out.length ? out : [""]; }
  function b64(u8) { var s = "", k = 0x8000; for (var i = 0; i < u8.length; i += k) s += String.fromCharCode.apply(null, u8.subarray(i, i + k)); return btoa(s); }
  function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  /* Quyết định khi mở app: push | pull | ask | none */
  function decide(o) {
    var info = o.info || {}, rh = o.remoteHash || null;
    if (!o.hasLocal) return rh ? "pull" : "none";
    if (!rh) return "push";
    if (rh !== info.hash) return info.dirty ? "ask" : "pull";
    return info.dirty ? "push" : "none";
  }
  /* docs 17: đối chiếu dự án trên mây với danh sách ở máy → map mới, mục cần thêm, mục nhân đôi rỗng cần gỡ */
  function merge(o) {
    var m = Object.assign({}, o.map), known = {}, add = [], drop = [];
    o.slots.forEach(function (s) { known[s] = 1; });
    Object.keys(o.rem).forEach(function (pid, i) {
      if (o.gone[pid]) return;
      var s = m[pid], taken = s === o.cur && o.curPid && o.curPid !== pid;
      if (pid in m && known[s] && !taken) return;
      if (o.curPid === pid) { m[pid] = o.cur; return; }
      s = s && !known[s] && !taken ? s : o.mk(i);
      m[pid] = s; known[s] = 1; add.push({ slot: s, pid: pid });
    });
    o.slots.forEach(function (s) { var f = o.info(s) || {}; if (s !== o.cur && f.pid && f.hash === null && !f.dirty && f.pid in m && m[f.pid] !== s && known[m[f.pid]]) drop.push(s); });
    return { map: m, add: add, drop: drop };
  }
  var WRITE = /^(create|update|delete|add|remove|upsert|softDelete|saveRun|deleteRun|seoRankWrite|seoMapRun|seoTarget|seoUpdate|replaceAll|clearAll)/;
  function dirtyCall(name, args) {
    if (name === "setMeta") return !!(G.Backup && G.Backup.SETTINGS_KEYS.indexOf(args && args[0]) >= 0);
    return WRITE.test(name);
  }

  /* ---------- trạng thái máy ---------- */
  var P = G.Projects || { slot: "", ed: "", acct: "" };
  var KEY = "geo-sync" + P.ed + "|" + P.slot, MAPK = "geo-sync-map" + P.ed, GONE = "geo-sync-gone" + P.ed;
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function info(patch) { var i = ls(KEY) || {}; if (patch) { Object.assign(i, patch); ls(KEY, i); } return i; }
  function emit() { subs.forEach(function (f) { try { f(st); } catch (e) { /* bỏ qua */ } }); }
  function set(o) { Object.assign(st, o); emit(); }

  /* Bắt mọi thao tác ghi của Repo → đánh dấu cần đồng bộ, gom 30 giây rồi đẩy */
  if (G.Repo) Object.keys(G.Repo).forEach(function (k) {
    var f = G.Repo[k]; if (typeof f !== "function") return;
    G.Repo[k] = function () {
      var args = arguments, r = f.apply(this, args);
      if (!quiet && dirtyCall(k, args) && r && r.then) r.then(function () { info({ dirty: true }); later(); }, function () {});
      return r;
    };
  });
  function later() { if (!user || st.mig) return; clearTimeout(timer); set({ status: "wait" }); timer = setTimeout(function () { push(false); }, WAIT); }

  /* ---------- Firestore ---------- */
  function script(src) { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { no(new Error("Không tải được thư viện đồng bộ. Cần kết nối mạng.")); }; document.head.appendChild(s); }); }
  function fs() {
    if (db) return Promise.resolve(db);
    return (firebase.firestore ? Promise.resolve() : script(SDK + "firebase-firestore-compat.js")).then(function () { db = firebase.firestore(); return db; });
  }
  function gz(text) { return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function gunz(u8) { return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).text(); }
  function device() { var u = navigator.userAgent; return (/Windows/.test(u) ? "Windows" : /Mac/.test(u) ? "Mac" : "Máy khác") + " · " + (/Edg\//.test(u) ? "Edge" : /Chrome/.test(u) ? "Chrome" : /Firefox/.test(u) ? "Firefox" : "Trình duyệt"); }
  function msg(e) {
    var c = e && e.code;
    if (c === "permission-denied") return "Firebase từ chối quyền. Kiểm tra Security Rules (xem hướng dẫn) hoặc dự án này thuộc tài khoản khác.";
    if (c === "unavailable" || !navigator.onLine) return "Mất kết nối mạng. Sẽ đồng bộ lại khi có mạng.";
    if (c === "resource-exhausted") return "Đã hết hạn mức miễn phí hôm nay. Dữ liệu vẫn an toàn trên máy, ngày mai sẽ đồng bộ lại.";
    if (c === "failed-precondition" || c === "not-found") return "Chưa tạo Firestore trong Firebase (Build → Firestore Database).";
    return (e && (e.userMessage || e.message)) || String(e);
  }

  /* Đẩy dự án đang mở lên mây. force: bỏ qua so sánh hash */
  function push(force) {
    if (!user || busy || !G.Backup) return Promise.resolve(false);
    busy = true; clearTimeout(timer); set({ status: "busy", err: "" });
    var pid, hash, ref;
    return G.Repo.getProject().then(function (p) {
      if (!p) return false;
      return G.Backup.build().then(function (b) {
        pid = b.manifest.project_id; hash = b.manifest.data_sha256 + ":" + b.manifest.settings_sha256;
        var i = info();
        if (!force && i.hash === hash && i.pid === pid) { info({ dirty: false }); return false; }
        return Promise.all([fs(), gz(b.text)]).then(function (x) {
          var parts = split(b64(x[1]), CHUNK); ref = pref(pid);
          return ref.get().then(function (d) {
            var old = d.exists ? (d.data().n || 0) : 0;
            var head = { owner: user.uid, pid: pid, email: user.email || "", name: b.manifest.project_name || "", domain: b.manifest.project_domain || "", v: 1 };
            /* Tạo tài liệu chính trước để luật bảo mật của mảnh kiểm tra được chủ sở hữu */
            return (d.exists ? Promise.resolve() : ref.set(Object.assign({ hash: "", n: 0 }, head))).then(function () {
              var jobs = [], k = 0;
              while (k < parts.length) { var bt = db.batch(); for (var j = 0; j < 8 && k < parts.length; j++, k++) bt.set(ref.collection("chunks").doc(String(k)), { d: parts[k] }); jobs.push(bt); }
              return jobs.reduce(function (c, bt) { return c.then(function () { return bt.commit(); }); }, Promise.resolve());
            }).then(function () {
              var bt = db.batch();
              for (var z = parts.length; z < old; z++) bt.delete(ref.collection("chunks").doc(String(z)));
              bt.set(ref, Object.assign(head, { hash: hash, n: parts.length, size: x[1].length, at: firebase.firestore.FieldValue.serverTimestamp(), by: device() }), { merge: true });
              return bt.commit();
            });
          });
        }).then(function () {
          info({ pid: pid, hash: hash, dirty: false, at: Date.now() });
          var m = ls(MAPK) || {}; m[pid] = P.slot; ls(MAPK, m);
          return true;
        });
      });
    }).then(function (r) { busy = false; set({ status: "ok", at: Date.now(), remoteNewer: false }); return r; },
      function (e) { busy = false; set({ status: "err", err: msg(e) }); return false; });
  }
  /* Tải bản trên mây về kho đang mở (thay toàn bộ), rồi nạp lại trang */
  function pull(pid) {
    if (!user || busy) return Promise.resolve(false);
    busy = true; set({ status: "busy", err: "" });
    var ref, head;
    return fs().then(function () { ref = pref(pid); return ref.get(); }).then(function (d) {
      if (!d.exists) throw new Error("Không còn dự án này trên mây.");
      head = d.data();
      var gets = []; for (var i = 0; i < head.n; i++) gets.push(ref.collection("chunks").doc(String(i)).get());
      return Promise.all(gets);
    }).then(function (cs) {
      return gunz(unb64(cs.map(function (c) { return c.exists ? c.data().d : ""; }).join("")));
    }).then(function (text) { return G.Backup.inspect(text); }).then(function (ins) {
      if (ins.project.id !== pid) throw new Error("Dữ liệu trên mây không khớp dự án.");
      quiet = true;
      return G.Backup.restore(ins).then(function () { quiet = false; }, function (e) { quiet = false; throw e; });
    }).then(function () {
      info({ pid: pid, hash: head.hash, dirty: false, at: Date.now() });
      var m = ls(MAPK) || {}; m[pid] = P.slot; ls(MAPK, m);
      busy = false; set({ status: "ok", at: Date.now(), remoteNewer: false });
      location.reload(); return true;
    }, function (e) { busy = false; set({ status: "err", err: msg(e) }); return false; });
  }

  /* Khi mở app (đã đăng nhập): thêm dự án trên mây vào danh sách, đối chiếu dự án đang mở */
  function startUp() {
    set({ status: "busy", err: "" });
    return fs().then(function () { return db.collection("projects").where("owner", "==", user.uid).get(); }).then(function (q) {
      var rem = {}, gone = ls(GONE) || {};
      q.forEach(function (d) { var k = d.data().pid || d.id; rem[k] = d.data(); docOf[k] = d.id; });
      return G.Repo.getProject().then(function (p) {
        /* đang mở đúng dự án từng xóa (phục hồi bản sao lưu) hoặc trên mây không còn → bỏ đánh dấu đã xóa */
        Object.keys(gone).forEach(function (k) { if (!rem[k] || p && p.id === k) delete gone[k]; });
        ls(GONE, gone);
        var g = merge({ rem: rem, map: ls(MAPK) || {}, slots: (G.Projects.all ? G.Projects.all() : []).map(function (x) { return x.slot; }), gone: gone, info: function (s) { return ls("geo-sync" + P.ed + "|" + s); }, cur: P.slot, curPid: p ? p.id : null, mk: function (i) { return (Date.now() + i).toString(36); } }), m = g.map;
        g.add.forEach(function (x) { G.Projects.add(x.slot, rem[x.pid].name || "Dự án", rem[x.pid].domain || ""); if (x.slot !== P.slot || !p) ls("geo-sync" + P.ed + "|" + x.slot, { pid: x.pid, hash: null, dirty: false }); });
        g.drop.forEach(function (s) { G.Projects.drop(s); ls("geo-sync" + P.ed + "|" + s, null); });
        ls(MAPK, m);
        var i = info(), pid = p ? p.id : gone[i.pid] ? null : i.pid, r = pid ? rem[pid] : null;
        /* Kho đang mở trống (máy mới / vừa chuyển xong) mà trên mây có dự án → mở dự án đầu tiên; đã từng chọn dự án (tạo mới, vừa xóa) thì ở lại */
        var first = Object.keys(rem).filter(function (k) { return !gone[k]; })[0];
        if (!p && !pid && P.fresh && first && m[first] !== P.slot) { G.Projects.open(m[first]); return; }
        var act = decide({ hasLocal: !!p, remoteHash: r ? r.hash : null, info: i });
        if (act === "pull") return pull(pid);
        if (act === "push") return push(true);
        if (act === "ask") { set({ status: "ask", remote: r, pid: pid }); return; }
        set({ status: "ok", at: Date.now() });
        if (p) listen(p.id);
      });
    }).catch(function (e) { set({ status: "err", err: msg(e) }); });
  }
  /* docs 17: gọi sau khi xóa dự án khỏi máy. Bản trên tài khoản giữ nguyên, chỉ nhớ để không tự tải lại */
  function removed(p) {
    clearTimeout(timer); if (unlisten) unlisten(); unlisten = null;
    if (P.acct && p) { var g = ls(GONE) || {}, m = ls(MAPK) || {}; var twin = G.Projects.all().filter(function (x) { return x.slot !== P.slot && (ls("geo-sync" + P.ed + "|" + x.slot) || {}).pid === p.id; })[0];
      if (twin) m[p.id] = twin.slot; /* còn bản trùng ở kho khác: vẫn đồng bộ với bản đó */
      else { g[p.id] = { name: p.name, domain: p.domain, at: Date.now() }; delete m[p.id]; }
      ls(GONE, g); ls(MAPK, m); }
    ls(KEY, null); set({ status: user ? "ok" : "off", err: "", remoteNewer: false });
  }
  /* Tình trạng đồng bộ của một dự án trong danh sách: "" (không đăng nhập) | cloud | wait | ok | local */
  function slotState(s) { if (!P.acct) return ""; var i = ls("geo-sync" + P.ed + "|" + s) || {}; return i.pid && !i.hash && !i.dirty ? "cloud" : i.dirty ? "wait" : i.hash ? "ok" : "local"; }
  function goneList() { var g = P.acct ? ls(GONE) || {} : {}; return Object.keys(g).map(function (k) { return { pid: k, name: g[k].name, domain: g[k].domain }; }); }
  function goneBack(pid) {
    var g = ls(GONE) || {}, x = g[pid], m = ls(MAPK) || {}, s = Date.now().toString(36); if (!x) return;
    delete g[pid]; ls(GONE, g); m[pid] = s; ls(MAPK, m);
    G.Projects.add(s, x.name, x.domain); ls("geo-sync" + P.ed + "|" + s, { pid: pid, hash: null, dirty: false }); G.Projects.open(s);
  }
  /* Kho đang mở là dự án trên tài khoản nhưng máy chưa có dữ liệu */
  function waiting() { var i = info(), g = ls(GONE) || {}; return P.acct && i.pid && !g[i.pid] ? i.pid : null; }
  function listen(pid) {
    if (unlisten) unlisten();
    unlisten = pref(pid).onSnapshot(function (d) {
      if (!d.exists || d.metadata.hasPendingWrites) return;
      var h = d.data().hash, i = info();
      if (h && i.hash && h !== i.hash) set({ remoteNewer: true, remote: d.data() });
    }, function () {});
  }

  /* ---------- chuyển dự án cũ (kho không đăng nhập) lên tài khoản ---------- */
  function migStep() {
    var mg = ls("geo-mig"); if (!mg || !user || mg.uid !== user.uid) return false;
    set({ mig: mg });
    var go = function () {
      mg.done = (mg.done || 0) + 1; mg.slots.shift();
      if (mg.slots.length) { ls("geo-mig", mg); try { localStorage.setItem("geo-current" + P.ed, mg.slots[0]); } catch (e) { /* bỏ qua */ } location.reload(); return; }
      ls("geo-mig", null); try { localStorage.setItem("geo-acct", mg.acct); } catch (e) { /* bỏ qua */ } location.reload();
    };
    if (mg.slots[0] !== P.slot) { try { localStorage.setItem("geo-current" + P.ed, mg.slots[0]); } catch (e) { /* bỏ qua */ } location.reload(); return true; }
    G.Repo.getProject().then(function (p) { return p ? push(true) : true; }).then(function (ok) {
      if (ok === false && st.status === "err") { mg.err = st.err; ls("geo-mig", mg); set({ mig: mg }); return; }
      go();
    });
    return true;
  }
  function migStart(acct) {
    var l = (G.Projects.all ? G.Projects.all() : []).map(function (x) { return x.slot; });
    ls("geo-mig", { uid: user.uid, acct: acct, slots: l, total: l.length, done: 0 });
    location.reload();
  }
  function migCancel() { var mg = ls("geo-mig"); ls("geo-mig", null); if (mg) try { localStorage.setItem("geo-acct", mg.acct); } catch (e) { /* bỏ qua */ } location.reload(); }

  /* auth.js gọi khi có/không có người dùng */
  function onUser(u) {
    user = u;
    if (!u) { if (unlisten) unlisten(); unlisten = null; set({ status: "off" }); return; }
    if (migStep()) return;
    startUp();
  }
  window.addEventListener("online", function () { if (user && info().dirty) later(); });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && user && info().dirty && !busy) push(false); });

  G.Sync = { state: function () { return st; }, on: function (f) { subs.push(f); }, onUser: onUser, push: function () { return push(true); }, pull: function () { var id = st.pid || info().pid; return id ? pull(id) : Promise.resolve(false); },
    slotState: slotState, removed: removed, goneList: goneList, goneBack: goneBack, waiting: waiting, retry: function () { if (user) startUp(); else location.reload(); },
    setUser: function (u) { user = u; }, fs: fs,
    keepLocal: function () { return push(true); }, migStart: migStart, migCancel: migCancel, acctId: acctId,
    _t: { acctId: acctId, docId: docId, split: split, b64: b64, unb64: unb64, decide: decide, merge: merge, dirtyCall: dirtyCall } };
})();
