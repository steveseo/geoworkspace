/* 23/12/2026: Content Premium — mã mở khóa gắn với tài khoản (docs/CONTENT-PREMIUM.md).
   codes/<mã> {on, exp?, uid?, at?} do chủ web tạo; premium/<uid> {code, at} do app ghi khi nhập mã. Không lưu mã trên máy. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var G = GEO, DAY = 864e5, GRACE = 7 * DAY, KEY = "geo-prem|";
  var st = { status: "", err: "", busy: false }, subs = [], uid = "", last = null, token = 0;

  /* ---------- hàm thuần (có ca kiểm thử) ---------- */
  /* Nhận chữ thường, thiếu gạch, thừa dấu cách → GEOX-XXXX-XXXX-XXXX; sai độ dài → "" */
  function norm(s) {
    var t = String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); if (t.indexOf("GEOX") === 0) t = t.slice(4);
    return t.length === 12 ? "GEOX-" + t.match(/.{4}/g).join("-") : "";
  }
  function ms(x) { return x == null ? null : typeof x === "number" ? x : x.toMillis ? x.toMillis() : +new Date(x); }
  /* Tình trạng một mã với một tài khoản: ok | free | none | off | expired | taken */
  function judge(c, me, now) {
    if (!c) return "none";
    if (c.uid && c.uid !== me) return "taken";
    if (c.on !== true) return "off";
    var e = ms(c.exp); if (e != null && !(e > now)) return "expired";
    return c.uid === me ? "ok" : "free";
  }
  function fresh(c, now) { return !!(c && c.ok === true && c.at <= now + DAY && now - c.at < GRACE && (c.exp == null || c.exp > now)); }
  var TXT = { none: "Mã không đúng. Kiểm tra lại từng ký tự.", taken: "Mã này đã dùng cho tài khoản khác.", off: "Mã này đã bị tắt.", expired: "Mã này đã hết hạn.", bad: "Mã gồm GEOX và 12 ký tự, ví dụ GEOX-XXXX-XXXX-XXXX." };

  /* ---------- lưu trên máy ---------- */
  function acct() { try { return localStorage.getItem("geo-acct") || ""; } catch (e) { return ""; } }
  function load() { try { return JSON.parse(localStorage.getItem(KEY + acct()) || "null"); } catch (e) { return null; } }
  function store(o) { try { if (o) localStorage.setItem(KEY + acct(), JSON.stringify(o)); else localStorage.removeItem(KEY + acct()); } catch (e) { /* bỏ qua */ } }
  function open() { return !!acct() && fresh(load(), Date.now()); }
  function emit() { var o = open(), flip = last !== null && o !== last; last = o; subs.forEach(function (f) { try { f(flip); } catch (e) { /* bỏ qua */ } }); }

  /* ---------- Firestore ---------- */
  function netMsg(e) { return e && e.code === "permission-denied" ? "Máy chủ chưa bật ACCESS KEY. Báo người quản trị cập nhật quy tắc Firebase." : "Chưa kiểm tra được mã. Kiểm tra kết nối mạng rồi thử lại."; }
  function snap(d) { return d.exists ? d.data() : null; }
  function readCode(db, code) { return db.collection("codes").doc(code).get().then(snap, function (e) { if (e && e.code === "permission-denied") return { uid: "?" }; throw e; }); }
  /* → {state, exp} */
  function status(db, me, now) {
    return db.collection("premium").doc(me).get().then(snap).then(function (p) {
      if (!p || !p.code) return { state: "none", had: false };
      return readCode(db, p.code).then(function (c) { return { state: judge(c, me, now), exp: c ? ms(c.exp) : null, had: true }; });
    });
  }
  function claim(db, me, code, now, stamp) {
    return db.collection("premium").doc(me).get().then(function () { return readCode(db, code); }).then(function (c) {
      var s = judge(c, me, now); if (s !== "ok" && s !== "free") return { state: s };
      var b = db.batch(); if (s === "free") b.update(db.collection("codes").doc(code), { uid: me, at: stamp });
      b.set(db.collection("premium").doc(me), { code: code, at: stamp });
      return b.commit().then(function () { return { state: "ok", exp: ms(c.exp) }; }, function (e) { if (e && e.code === "permission-denied") return { state: "taken" }; throw e; });
    });
  }
  function check() {
    var me = uid, k = ++token; if (!me) return Promise.resolve();
    st.status = "check"; st.err = ""; emit();
    return G.Sync.fs().then(function (db) { return status(db, me, Date.now()); }).then(function (r) {
      if (k !== token) return;
      if (r.state === "ok") { store({ ok: true, exp: r.exp, at: Date.now() }); st.status = "ok"; }
      else { store(null); st.status = "locked"; st.err = r.had && TXT[r.state] ? TXT[r.state] : ""; }
      emit();
    }).catch(function (e) { if (k !== token) return; st.status = "err"; st.err = netMsg(e); emit(); });
  }
  function redeem(raw) {
    var code = norm(raw), me = uid; if (st.busy || !me) return Promise.resolve();
    if (!code) { st.err = TXT.bad; emit(); return Promise.resolve(); }
    var k = ++token; st.busy = true; st.err = ""; emit();
    return G.Sync.fs().then(function (db) { return claim(db, me, code, Date.now(), firebase.firestore.FieldValue.serverTimestamp()); }).then(function (r) {
      st.busy = false; if (k !== token) return;
      if (r.state === "ok") { store({ ok: true, exp: r.exp == null ? null : r.exp, at: Date.now() }); st.status = "ok"; } else { st.status = "locked"; st.err = TXT[r.state]; }
      emit();
    }).catch(function (e) { st.busy = false; if (k !== token) return; st.err = netMsg(e); emit(); });
  }

  /* ---------- màn khóa (app.js đặt vào khung) ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function user() { var a = G.Auth && G.Auth.state(); return a && a.user; }
  function formHtml() {
    var a = G.Auth && G.Auth.state(), er = st.err ? '<p class="pmerr" role="alert">' + esc(st.err) + "</p>" : "";
    if (!user()) return a && !a.ready ? '<h3>Đang kiểm tra tài khoản…</h3><p class="muted">Chờ một chút nhé.</p>' :
      '<h3>Đăng nhập để mở khóa</h3><p class="muted">ACCESS KEY gắn với tài khoản của bạn, dùng được trên mọi máy.</p><button class="btn pri" type="button" data-augate>Đăng nhập</button>';
    if (st.status === "check" || !st.status) return '<h3>Đang kiểm tra mã…</h3><p class="muted">Chờ một chút nhé.</p>';
    if (st.status === "err") return "<h3>Chưa kiểm tra được mã</h3>" + er + '<button class="btn" type="button" data-pmretry>Thử lại</button>';
    return '<h3>Nhập mã mở khóa</h3><p class="muted">Mỗi mã dùng cho một tài khoản.</p><form data-pmform><label for="pm-code">ACCESS KEY</label><input id="pm-code" type="text" autocomplete="off" spellcheck="false" maxlength="40" placeholder="GEOX-XXXX-XXXX-XXXX" value="' + esc(st.typed || "") + '">' + er +
      '<button class="btn pri" type="submit"' + (st.busy ? " disabled" : "") + ">" + (st.busy ? "Đang mở khóa…" : "Mở khóa") + "</button></form>";
  }
  document.addEventListener("submit", function (e) { if (!e.target.matches || !e.target.matches("[data-pmform]")) return; e.preventDefault(); st.typed = document.getElementById("pm-code").value; redeem(st.typed); });
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-pmretry]")) check(); });

  /* Theo dõi đăng nhập qua Sync; đổi tài khoản → kiểm tra lại */
  function sync() { var u = user(), id = u ? u.uid : ""; if (id === uid) { if (!id) emit(); return; } uid = id; token++; st.status = ""; st.err = ""; st.typed = ""; st.busy = false; if (id) check(); else emit(); }
  if (G.Sync) G.Sync.on(function () { setTimeout(sync, 0); });
  setInterval(function () { if (last && !open()) emit(); if (uid && !document.hidden) { var c = load(); if (c && Date.now() - c.at > DAY / 2) check(); } }, 6e5);
  last = open();
  /* Mục cần mã (docs/CONTENT-PREMIUM.md) */
  function gated(id) { return /^cs_/.test(id) || id === "opp" || id === "rival"; }
  G.Premium = { open: open, gated: gated, exp: function () { var c = load(); return c && c.exp != null ? c.exp : null; }, on: function (f) { subs.push(f); }, formHtml: formHtml, check: check, _t: { norm: norm, judge: judge, fresh: fresh, status: status, claim: claim } };
})();
