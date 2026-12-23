/* 21/12/2026: Đợt 1 — Cổng đăng nhập Firebase Auth (docs/APP-DANG-NHAP-DONG-BO.md).
   Google + email/mật khẩu. Chưa đồng bộ dữ liệu (Đợt 2).
   Cấu hình Firebase (apiKey là mã công khai) lưu localStorage "geo-fb-config"; mật khẩu do Firebase giữ, app không lưu.
   Chưa có cấu hình → app chạy như cũ, không hiện cổng. */
(function () {
  var G = window.GEO = window.GEO || {};
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  var KEY = "geo-fb-config", SKIP = "geo-auth-skip";
  /* 21/12/2026: cấu hình mặc định của nhóm (mã công khai, không phải bí mật). Dán cấu hình khác ở Tài khoản sẽ ghi đè trên máy đó. */
  var DEF = { apiKey: "AIzaSyA3JLDaToIBeDXW-V0I87W58v-T5pMqikQ", authDomain: "geo-workspace-412de.firebaseapp.com", projectId: "geo-workspace-412de", storageBucket: "geo-workspace-412de.firebasestorage.app", messagingSenderId: "637235770153", appId: "1:637235770153:web:b041ce2f3c66af19767d38" };
  var st = { user: null, ready: false, busy: "", err: "", mode: "in" }, auth = null, loading = null, onChange = null;

  /* ---------- hàm thuần (có ca kiểm thử) ---------- */
  /* Đọc đoạn cấu hình dán vào: nhận JSON hoặc nguyên đoạn JS của Firebase. Chỉ lấy chuỗi, không chạy mã. */
  function parseConfig(txt) {
    var s = String(txt || ""), out = {}, re = /["']?(apiKey|authDomain|projectId|storageBucket|messagingSenderId|appId|measurementId)["']?\s*:\s*(["'])([^"'\\]*)\2/g, m;
    while ((m = re.exec(s))) out[m[1]] = m[3].trim();
    return out.apiKey && out.authDomain && out.projectId ? out : null;
  }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || "")); }
  /* Tên đăng nhập không cần email (docs mục 12): đổi thành email ảo đuôi .invalid */
  var ALIAS = "@geo.invalid";
  function toLogin(v) { v = String(v || "").trim().toLowerCase(); if (v.indexOf("@") >= 0) return validEmail(v) ? v : null; return /^[a-z0-9][a-z0-9._-]{2,29}$/.test(v) ? v + ALIAS : null; }
  function isAlias(e) { return String(e || "").slice(-ALIAS.length) === ALIAS; }
  function shown(e) { return isAlias(e) ? String(e).slice(0, -ALIAS.length) : String(e || ""); }
  function pwOk(p) { return String(p || "").length >= 6; }
  /* Đổi mật khẩu (docs/CAI-DAT.md): "" = hợp lệ */
  function pwCheck(cur, nw, again) {
    return !cur ? "Nhập mật khẩu hiện tại." : !pwOk(nw) ? "Mật khẩu mới cần ít nhất 6 ký tự." : nw !== again ? "Hai lần nhập mật khẩu mới chưa giống nhau." : nw === cur ? "Mật khẩu mới phải khác mật khẩu hiện tại." : "";
  }
  var MSG = {
    "auth/invalid-credential": "Sai tên đăng nhập/email hoặc mật khẩu.", "auth/wrong-password": "Sai tên đăng nhập/email hoặc mật khẩu.", "auth/user-not-found": "Sai tên đăng nhập/email hoặc mật khẩu.",
    "auth/invalid-email": "Email không hợp lệ.", "auth/email-already-in-use": "Email này đã có tài khoản. Hãy đăng nhập.",
    "auth/weak-password": "Mật khẩu cần ít nhất 6 ký tự.", "auth/too-many-requests": "Thử sai quá nhiều lần. Chờ vài phút rồi thử lại.",
    "auth/popup-closed-by-user": "Đã đóng cửa sổ đăng nhập.", "auth/cancelled-popup-request": "Đã đóng cửa sổ đăng nhập.",
    "auth/popup-blocked": "Trình duyệt đã chặn cửa sổ Google. Bấm lại nút Google; nếu vẫn bị chặn, bấm biểu tượng chặn ở cuối thanh địa chỉ và chọn Luôn cho phép.",
    "auth/network-request-failed": "Mất kết nối mạng.", "auth/operation-not-allowed": "Cách đăng nhập này chưa bật trong Firebase (Authentication → Sign-in method).",
    "auth/account-exists-with-different-credential": "Email này đã đăng ký bằng cách khác. Hãy đăng nhập bằng cách cũ."
  };
  function errMsg(code, host) {
    if (code === "auth/unauthorized-domain") return "Tên miền " + (host || location.hostname) + " chưa được cho phép. Vào Firebase → Authentication → Settings → Authorized domains, thêm tên miền này.";
    return MSG[code] || "Đăng nhập không thành công (" + code + ").";
  }

  /* ---------- trạng thái ---------- */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function custom() { var c = lsGet(KEY); try { return c ? JSON.parse(c) : null; } catch (e) { return null; } }
  function config() { return custom() || DEF; }
  function emit() { gate(); if (onChange) onChange(st); }
  function fail(e) { st.busy = ""; st.err = e && e.code ? errMsg(e.code) : (e && e.message) || String(e); emit(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function script(src) {
    return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { no(new Error("Không tải được thư viện Firebase. Cần kết nối mạng.")); }; document.head.appendChild(s); });
  }
  function start() {
    var c = config(); if (!c) { st.ready = true; emit(); return Promise.resolve(); }
    if (loading) return loading;
    loading = (window.firebase && firebase.auth ? Promise.resolve() : script(SDK + "firebase-app-compat.js").then(function () { return script(SDK + "firebase-auth-compat.js"); }))
      .then(function () {
        var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(c);
        auth = app.auth(); auth.languageCode = "vi";
        auth.onAuthStateChanged(function (u) { st.user = u ? { uid: u.uid, email: u.email || "", name: u.displayName || "", photo: u.photoURL || "", provider: (u.providerData[0] || {}).providerId || "", verified: !!u.emailVerified, pw: (u.providerData || []).some(function (p) { return p && p.providerId === "password"; }) } : null; st.ready = true; st.busy = ""; if (u) lsSet(SKIP, null); route(u); });
      }).catch(function (e) { st.ready = true; loading = null; fail(e); });
    return loading;
  }
  /* Đợt 2: đổi kho theo tài khoản (projects.js đọc "geo-acct"), hỏi chuyển dự án cũ, báo cho sync.js */
  function route(u) {
    var S = G.Sync, cur = lsGet("geo-acct") || "", mig = lsGet("geo-mig");
    if (!S) { emit(); return; }
    if (u) {
      var a = S.acctId(u.uid);
      if (mig) { S.onUser(u); emit(); return; }
      if (cur !== a) {
        var l = !cur && G.Projects && G.Projects.all ? G.Projects.all() : [];
        if (l.length && lsGet("geo-mig-asked-" + a) !== "1") { st.askMig = { acct: a, list: l }; S.setUser(u); emit(); return; }
        lsSet("geo-acct", a); location.reload(); return;
      }
      S.onUser(u);
    } else {
      if (cur && !mig) { lsSet("geo-acct", null); location.reload(); return; }
      S.onUser(null);
    }
    emit();
  }
  function run(label, p) { st.busy = label; st.err = ""; emit(); return p.then(function () { st.busy = ""; emit(); }, fail); }

  /* ---------- thao tác ---------- */
  /* 22/12/2026: tải sẵn phần cửa sổ Google khi cổng hiện ra. Không tải sẵn thì lần bấm đầu phải chờ mạng rồi mới mở cửa sổ; chờ lâu là trình duyệt chặn (auth/popup-blocked).
     Dùng hàm nội bộ của SDK 10.14.1: đổi phiên bản SDK thì thử lại; hỏng cũng chỉ quay về cách cũ. */
  var warmed = false;
  function warm() {
    if (warmed || !auth) return; warmed = true; genoPre();
    try { var d = auth._delegate, r = d && d._popupRedirectResolver, p = r && r._initialize && r._initialize(d); if (p && p.catch) p.catch(function () { warmed = false; }); } catch (e) { /* bỏ qua */ }
  }
  function google() { if (!auth) return; var pv = new firebase.auth.GoogleAuthProvider(); pv.setCustomParameters({ prompt: "select_account" }); st.busy = "google"; st.err = ""; var p = auth.signInWithPopup(pv); emit(); /* gọi mở cửa sổ trước, vẽ lại sau */
    return p.then(function () { st.busy = ""; emit(); }, function (e) { if (e && e.code === "auth/cancelled-popup-request") return; fail(e); }); /* bấm lần nữa: lượt cũ tự hủy, không báo lỗi */ }
  function emailIn(email, pw) {
    email = toLogin(email); if (!email) { st.err = "Email hoặc tên đăng nhập không hợp lệ. Tên đăng nhập: 3–30 ký tự, chữ không dấu, số, . _ -"; emit(); return; }
    if (!pwOk(pw)) { st.err = "Mật khẩu cần ít nhất 6 ký tự."; emit(); return; }
    return run("email", st.mode === "up" ? auth.createUserWithEmailAndPassword(email, pw).then(function (r) { return isAlias(email) ? null : r.user.sendEmailVerification().catch(function () {}); }) : auth.signInWithEmailAndPassword(email, pw));
  }
  function reset(email) {
    email = toLogin(email); if (email && isAlias(email)) { st.err = "Tài khoản tên đăng nhập không lấy lại mật khẩu qua thư. Liên hệ quản trị nhóm để đặt lại."; emit(); return; }
    if (!email) { st.err = "Nhập email ở ô trên rồi bấm Quên mật khẩu."; emit(); return; }
    return run("reset", auth.sendPasswordResetEmail(email)).then(function () { if (!st.err) { st.err = ""; st.note = "Đã gửi thư đặt lại mật khẩu tới " + email + ". Kiểm tra cả thư rác."; emit(); } });
  }
  /* Màn Cài đặt: trả về Promise, lỗi là câu tiếng Việt */
  function setErr(e) { var c = e && e.code; throw new Error(c === "auth/wrong-password" || c === "auth/invalid-credential" ? "Mật khẩu hiện tại chưa đúng." : /^auth\/(weak-password|too-many-requests|network-request-failed)$/.test(c) ? MSG[c] : "Chưa lưu được" + (c ? " (" + c + ")" : "") + ". Thử lại sau."); }
  function rename(n) { return auth.currentUser.updateProfile({ displayName: n }).then(function () { if (st.user) st.user.name = n; emit(); }, setErr); }
  function changePw(cur, nw) { var u = auth.currentUser; return u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, cur)).then(function () { return u.updatePassword(nw); }).catch(setErr); }
  function resend() { return auth.currentUser.sendEmailVerification().catch(setErr); }
  function signOut() { if (auth) return auth.signOut(); }
  function skip() { lsSet(SKIP, "1"); emit(); }
  function saveConfig(txt) {
    var c = parseConfig(txt); if (!c) return false;
    lsSet(KEY, JSON.stringify(c)); lsSet(SKIP, null);
    if (window.firebase && firebase.apps.length) { location.reload(); return true; } /* đổi project: nạp lại sạch */
    start(); return true;
  }
  function clearConfig() { lsSet(KEY, null); location.reload(); }

  /* ---------- giao diện: dùng lại .card .fld .btn .note có sẵn ---------- */
  function form(inGate) {
    var u = st.user, b = st.busy, up = st.mode === "up";
    if (u) return '<div class="au-me"><div class="av" aria-hidden="true">' + esc((u.name || shown(u.email) || "?").charAt(0).toUpperCase()) + '</div><div><div class="au-n">' + esc(u.name || shown(u.email)) + '</div><div class="xs muted">' + esc(shown(u.email)) + " · " + (u.provider === "google.com" ? "Google" : isAlias(u.email) ? "Tên đăng nhập" : "Email") + (u.provider === "password" && !u.verified && !isAlias(u.email) ? ' · ! Chưa xác minh email' : "") + '</div></div><button class="btn sm" type="button" data-auout>Đăng xuất</button></div>' +
      syncHtml();
    if (inGate) return '<button class="btn au-g au-gw" type="button" data-augoogle' + (b && b !== "google" ? " disabled" : "") + '><svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>' + (b === "google" ? "Đang chờ cửa sổ Google… Bấm để mở lại" : "Đăng nhập bằng Google") + "</button>" +
      '<div class="au-or xs muted"><span>hoặc dùng email / tên đăng nhập</span></div>' +
      '<div class="fld"><label for="au-email">Email hoặc tên đăng nhập</label><input id="au-email" type="text" autocomplete="username" autocapitalize="off" spellcheck="false"></div>' +
      '<div class="fld"><div class="au-lrow"><label for="au-pw">Mật khẩu</label>' + (up ? "" : '<a href="#" class="xs" data-aureset>Quên mật khẩu?</a>') + '</div><input id="au-pw" type="password" autocomplete="' + (up ? "new-password" : "current-password") + '" placeholder="' + (up ? "Ít nhất 6 ký tự" : "") + '"></div>' +
      '<button class="btn pri au-g" type="button" data-auemail' + (b ? " disabled" : "") + ">" + (b === "email" ? "Đang xử lý…" : up ? "Tạo tài khoản" : "Đăng nhập") + "</button>" + msgs() +
      '<p class="xs muted au-c">' + (up ? 'Đã có tài khoản? <a href="#" data-aumode="in">Đăng nhập</a>' : 'Chưa có tài khoản? <a href="#" data-aumode="up">Tạo tài khoản</a>') + "</p>" +
      '<p class="xs au-c au-skip"><a href="#" data-auskip>Dùng không đăng nhập</a> <span class="muted">· dữ liệu chỉ lưu trên máy này</span></p>' +
      '<p class="xs muted au-c au-law">' + (up ? "Tạo tài khoản" : "Đăng nhập") + ' là bạn đồng ý với <a href="dieu-khoan.html" target="_blank" rel="noopener">Điều khoản</a> và <a href="chinh-sach.html" target="_blank" rel="noopener">Chính sách</a></p>';
    return "";
  }
  function msgs() { return (st.err ? '<div class="note warn mt">' + esc(st.err) + "</div>" : "") + (st.note ? '<div class="note mt">' + esc(st.note) + "</div>" : ""); }
  /* Ngăn "Tài khoản và dự án" (app.js, openHub): phần tài khoản ở trên, cấu hình Firebase ở cuối */
  function acctHtml() {
    if (st.user) return form(false) + msgs();
    if (!auth) return (st.err ? '<div class="au-act"><button class="btn" type="button" data-auretry>Thử lại</button></div>' : '<p class="muted">Đang tải…</p>') + msgs();
    return '<div class="hb-out"><div><div class="au-n">Đang dùng không đăng nhập</div><div class="xs muted">Dự án chỉ nằm trong trình duyệt này. Đăng nhập để mở được trên máy khác.</div></div><button class="btn pri" type="button" data-augate>Đăng nhập</button></div>';
  }
  function cfgHtml() {
    var c = config();
    return '<details class="mt"' + "" + '><summary class="xs"><b>Cấu hình Firebase</b> <span class="muted">' + "· project " + esc(c.projectId) + (custom() ? " (tự dán)" : " (mặc định)") + '</span></summary>' +
      '<p class="xs muted mt">Firebase Console → Project settings → Your apps → Web app → dán nguyên đoạn <code>firebaseConfig</code>. Đây là mã công khai, không phải mật khẩu.</p>' +
      '<div class="fld"><label for="au-cfg">Đoạn cấu hình</label><textarea id="au-cfg" rows="6" spellcheck="false" placeholder="const firebaseConfig = { apiKey: &quot;…&quot;, authDomain: &quot;…&quot;, projectId: &quot;…&quot;, … };"></textarea></div>' +
      '<div class="au-act"><button class="btn" type="button" data-aucfg>Lưu cấu hình</button>' + (custom() ? '<button class="btn ghost" type="button" data-aucfgoff>Về cấu hình mặc định</button>' : "") + "</div></details>";
  }
  /* Khung đặc biệt trên cổng: hỏi chuyển dự án cũ, đang chuyển, hai nơi cùng sửa */
  function special() {
    var S = G.Sync, ss = S ? S.state() : {}, mig = lsGet("geo-mig");
    if (st.askMig) return '<h2 id="au-t">Đưa dự án trên máy này vào tài khoản?</h2><p class="xs muted">Máy này có ' + st.askMig.list.length + ' dự án đang dùng không đăng nhập. Đưa vào tài khoản ' + esc(st.user ? shown(st.user.email) : "") + ' để mở được trên máy khác.</p>' +
      '<ul class="au-list xs">' + st.askMig.list.slice(0, 8).map(function (x) { return "<li>" + esc(x.name || "Dự án") + ' <span class="muted">' + esc(x.domain || "") + "</span></li>"; }).join("") + (st.askMig.list.length > 8 ? '<li class="muted">… và ' + (st.askMig.list.length - 8) + " dự án khác</li>" : "") + "</ul>" +
      '<div class="au-act mt"><button class="btn pri" type="button" data-aumig="yes">Đưa vào tài khoản</button><button class="btn" type="button" data-aumig="no">Để riêng trên máy</button></div><p class="xs muted mt">Bản trên máy vẫn được giữ. Chọn "Để riêng" thì các dự án này chỉ thấy khi dùng không đăng nhập.</p>';
    if (mig) { try { mig = JSON.parse(mig); } catch (e) { mig = null; } }
    if (mig) return '<h2 id="au-t">Đang đưa dự án vào tài khoản…</h2><p class="xs muted">' + Math.min((mig.done || 0) + 1, mig.total) + " / " + mig.total + ' dự án. Đừng đóng trang.</p>' +
      (ss.mig && ss.mig.err ? '<div class="note warn mt">' + esc(ss.mig.err) + '</div><div class="au-act mt"><button class="btn" type="button" data-aumigretry>Thử lại</button><button class="btn ghost" type="button" data-aumigstop>Dừng</button></div>' : "");
    if (ss.status === "ask") return '<h2 id="au-t">Dự án được sửa ở cả hai nơi</h2><p class="xs muted">Bản trên mây được lưu lúc ' + esc(when(ss.remote && ss.remote.at)) + (ss.remote && ss.remote.by ? " từ " + esc(ss.remote.by) : "") + '. Máy này cũng có thay đổi chưa đồng bộ. Chọn bản muốn giữ; bản còn lại sẽ bị thay.</p>' +
      '<div class="au-act mt"><button class="btn pri" type="button" data-ausync="local">Giữ bản trên máy này</button><button class="btn" type="button" data-ausync="cloud">Dùng bản trên mây</button></div><p class="xs muted mt">Chưa chắc thì tải file sao lưu trước (Dự án → Sao lưu) rồi mới chọn.</p>';
    return "";
  }
  function when(t) { var d = t && t.toDate ? t.toDate() : t ? new Date(t) : null; return d ? d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "?"; }
  /* Trạng thái đồng bộ cho khung Tài khoản */
  function syncHtml() {
    var S = G.Sync; if (!S || !st.user) return "";
    var ss = S.state(), t = ss.status === "busy" ? "Đang đồng bộ…" : ss.status === "wait" ? "! Có thay đổi, sẽ đồng bộ sau ít giây" : ss.status === "err" ? "✕ Chưa đồng bộ được" : ss.status === "ok" ? "Đã đồng bộ " + when(ss.at) : "Chưa đồng bộ";
    return '<div class="mt"><div class="xs"><b>Đồng bộ</b> · <span class="' + (ss.status === "err" ? "au-bad" : ss.status === "ok" ? "au-ok" : "muted") + '">' + esc(t) + "</span></div>" + (ss.err ? '<div class="note warn mt">' + esc(ss.err) + "</div>" : "") +
      (ss.remoteNewer ? '<div class="note mt">Có bản mới hơn từ ' + esc((ss.remote && ss.remote.by) || "máy khác") + '.</div>' : "") +
      '<div class="au-act mt"><button class="btn" type="button" data-ausync="now"' + (ss.status === "busy" ? " disabled" : "") + '>Đồng bộ ngay</button>' + (ss.remoteNewer ? '<button class="btn" type="button" data-ausync="cloud">Tải bản mới</button>' : "") + "</div></div>";
  }
  /* Geno ở trang đăng nhập (docs APP-DANG-NHAP-DONG-BO mục 18). Hàm thuần: ưu tiên thành công > lỗi > bận > sự kiện > chế độ > lời chào */
  function genoMood(c) {
    c = c || {}; var h = c.hour == null ? new Date().getHours() : c.hour, r = function (pose, say, shake) { return { pose: pose, say: say, shake: !!shake }; };
    if (c.ev === "ok") return r("12-celebration", "Chào mừng trở lại! Vào việc thôi!");
    if (c.ev === "skip") return r("32-camping", "Ok, dữ liệu chỉ ở máy này thôi nha.");
    if (c.err) return r("01-original", "Hình như có gì chưa đúng, bạn xem dòng báo bên cạnh nhé.", true);
    if (c.busy === "google") return r("24-pilot", "Mở cửa sổ Google rồi, bạn chọn tài khoản nhé.");
    if (c.busy) return r("03-techbot", "Đợi Geno một chút…");
    if (c.note) return r("39-sherlock", "Geno gửi thư rồi, bạn kiểm tra hộp thư nhé.");
    if (c.ev === "user") return r("14-detective", "Geno đang nhớ tên bạn…");
    if (c.ev === "pw") return r("cover", "Geno che mắt rồi, không nhìn đâu!");
    if (c.ev === "reset") return r("39-sherlock", "Geno giúp bạn tìm lại mật khẩu.");
    if (c.mode === "up") return r("17-builder", "Cùng Geno tạo tài khoản mới nào!");
    return r(c.alt ? "24-pilot" : "wave", "Chào buổi " + (h < 11 ? "sáng" : h < 13 ? "trưa" : h < 18 ? "chiều" : "tối") + "! Geno chờ bạn nãy giờ đó.");
  }
  /* Geno ở màn Tạo dự án (mục 21) */
  function projMood(ev) {
    return { pose: { name: "14-detective", web: "34-astronomer", err: "01-original", busy: "03-techbot" }[ev] || "17-builder", shake: ev === "err",
      say: { name: "Đặt tên sao cho dễ nhớ nha.", web: "Website của bạn ở đâu trong vũ trụ này nhỉ?", err: "Còn ô chưa đúng, bạn xem dòng báo bên cạnh nhé.", busy: "Đợi Geno dựng xong nha…" }[ev] || "Cùng Geno dựng dự án mới nào!" };
  }
  var genoEv = "";
  var genoAlt = false; /* lời chào: bé vẫy tay và bé phi công thay phiên */
  function genoNow() { return genoMood({ alt: genoAlt, ev: genoEv, busy: st.busy, err: st.err, note: st.note, mode: st.mode }); }
  function genoInner(m) {
    /* wave, cover: hình nhiều lớp (login-*.webp) để tay vẫy, mắt chớp, sao lấp lánh; bé khác là một ảnh, nhún nhẹ */
    var ly = GLAYER[m.pose], im = function (f, c) { return '<img class="' + c + '" src="assets/geno/' + f + '.webp?v=13" alt="">'; };
    return '<div class="au-geno g-' + (ly ? m.pose : m.pose === "24-pilot" ? "fly" : "one") + (m.shake ? " au-shake" : "") + '" aria-hidden="true"><div class="g-bob">' + (ly ? ly.map(function (x) { return im("login-" + x, "g-ly g-" + x); }).join("") : im(m.pose, "g-ly")) + "</div></div>" +
      '<div class="au-say" aria-live="polite">' + esc(m.say) + "</div>";
  }
  var GLAYER = { wave: ["body", "eyes", "arm"], cover: ["cover-stars", "cover"] };
  function genoPre() { Object.keys(GLAYER).forEach(function (k) { GLAYER[k].forEach(function (x) { new Image().src = "assets/geno/login-" + x + ".webp?v=13"; }); }); } /* tải trước để đổi dáng không chớp */
  /* Nền sóng ánh sáng (mục 18): 2 dải, mỗi dải 14 đường sin mảnh lệch pha; tự vẽ, không dùng ảnh */
  function waveSvg() {
    var out = "", W = 440, H = 520;
    [[300, 46, 0.9, 0], [390, 34, 1.2, 2.1]].forEach(function (b, k) {
      for (var i = 0; i < 14; i++) {
        var ph = b[3] + i * 0.16, amp = b[1] * (0.6 + i / 22), d = "";
        for (var x = -20; x <= W + 20; x += 20) { var y = b[0] + Math.sin(x / 70 * b[2] + ph) * amp + Math.sin(x / 31 + ph * 2) * 8; d += (x === -20 ? "M" : " L") + x + " " + y.toFixed(1); }
        out += '<path d="' + d + '" stroke="url(#auwg' + k + ')" stroke-width="' + (i % 4 ? 0.7 : 1.3) + '" fill="none" opacity="' + (0.25 + (i % 5) * 0.12).toFixed(2) + '"/>';
      }
    });
    for (var j = 0; j < 24; j++) { var sx = (j * 97 + 23) % W, sy = 20 + (j * 53 % 220), sr = j % 5 ? 0.9 : 1.6; out += '<circle cx="' + sx + '" cy="' + sy + '" r="' + sr + '" fill="' + (j % 3 ? "#B9C6E4" : "#12C0F5") + '" opacity="' + (0.35 + (j % 4) * 0.15).toFixed(2) + '"/>'; }
    return '<svg class="au-wave" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="pointer-events:none">' +
      '<defs><linearGradient id="auwg0" x1="0" x2="1"><stop offset="0" stop-color="#12C0F5"/><stop offset=".55" stop-color="#1F6BFF"/><stop offset="1" stop-color="#A855F7"/></linearGradient>' +
      '<linearGradient id="auwg1" x1="0" x2="1"><stop offset="0" stop-color="#1F6BFF"/><stop offset=".5" stop-color="#A855F7"/><stop offset="1" stop-color="#12C0F5"/></linearGradient>' +
      '<filter id="auwf"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g filter="url(#auwf)">' + out + "</g></svg>";
  }
  var ribN = 0;
  function ribbonSvg(w0, h0) {
    var W = w0 || 960, H = h0 || 120, S = Math.sqrt(H / 120), Y0 = H > W ? 1.0 : 1.25, Y1 = H > W ? 0.5 : 1.5, out = [], i, x, k, d, f = function (n) { return Math.round(n * 10) / 10; };
    function line(i, amp, ph) {
      d = "";
      for (x = -40; x <= W + 40; x += Math.max(12, W / 40)) {
        var t = x / W, y = H * Y0 - t * H * Y1 + Math.sin(t * 5.2 + ph) * amp * S + Math.sin(t * 11 + i * 0.7) * 4 * S;
        d += (x === -40 ? "M" : "L") + f(x) + " " + f(y);
      }
      return d;
    }
    for (i = 0; i < 22; i++) out.push('<path d="' + line(i, 14 + i * 0.9, i * 0.22) + '" stroke="url(#aurg' + (i % 2) + ')" stroke-width="' + (i % 5 === 0 ? 1.2 : 0.6) + '" opacity="' + f(0.35 + (i % 4) * 0.12) + '"/>');
    for (i = 0; i < 4; i++) out.push('<path d="' + line(i * 5 + 2, 18 + i * 4, i * 0.6 + 0.4) + '" stroke="url(#aurg' + (i % 2) + ')" stroke-width="2" filter="url(#aurf)"/>');
    for (i = 0; i < 36; i++) {
      k = (i * 0.6180339) % 1; x = W * (0.3 + k * 0.7);
      var t2 = x / W, y2 = H * Y0 - t2 * H * Y1 + Math.sin(i * 2.3) * 22 * S;
      out.push('<circle cx="' + f(x) + '" cy="' + f(y2) + '" r="' + (i % 6 === 0 ? 1.4 : 0.8) + '" fill="#CFE6FF" opacity="' + f(0.3 + (i % 5) * 0.12) + '"/>');
    }
    var id = "r" + (++ribN); /* mỗi dải một mã riêng: dải trùng mã nằm trong màn đang ẩn thì dải này mất màu */
    return ('<svg class="au-wave" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" pointer-events="none" style="pointer-events:none">' +
      '<defs><linearGradient id="aurg0" x1="0" x2="1"><stop offset="0" stop-color="#1F6BFF" stop-opacity="0"/><stop offset=".45" stop-color="#1F6BFF"/><stop offset=".75" stop-color="#12C0F5"/><stop offset="1" stop-color="#A855F7"/></linearGradient>' +
      '<linearGradient id="aurg1" x1="0" x2="1"><stop offset="0" stop-color="#A855F7" stop-opacity="0"/><stop offset=".5" stop-color="#A855F7"/><stop offset="1" stop-color="#1F6BFF"/></linearGradient>' +
      '<filter id="aurf" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
      '<g fill="none">' + out.join("") + "</g></svg>").replace(/\b(aurg|aurf)/g, id + "$1");
  }
  function hello(h, u) {
    var t = h >= 5 && h < 11 ? "Chào buổi sáng" : h >= 11 && h < 13 ? "Chào buổi trưa" : h >= 13 && h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
    var n = u ? (u.name || shown(u.email).split("@")[0]) : "";
    return n ? t + ", " + n : t;
  }
  function initial(n) { var c = String(n || "").trim().charAt(0); return c ? c.toUpperCase() : "?"; }
  function sideHtml(gid, m) {
    return '<aside class="au-side">' + ribbonSvg(430, 580) + '<div class="au-brand"><img src="assets/logo-geoxspace-icon.png" alt="" width="96" height="65"><span>GEO<b>X</b>SPACE</span></div>' +
      '<p class="au-head">Work with ease, grow with peace.</p><ul class="au-tag"><li>Optimize your workspace</li><li>Save your time</li><li>Get every task done with ease</li></ul><div class="au-gbox"' + (gid ? ' id="' + gid + '"' : "") + '>' + genoInner(m || genoNow()) + "</div></aside>";
  }
  /* Đang chào thì đổi bé mỗi 7 giây; chỉ thay hình, giữ bong bóng để trình đọc màn hình không đọc lại. Rời lời chào thì lần sau bắt đầu lại từ vẫy tay */
  setInterval(function () {
    var b = document.getElementById("au-gbox"), g = b && b.querySelector(".au-geno"); if (!g || document.hidden || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    if (genoEv || st.busy || st.err || st.note || st.mode === "up") { genoAlt = false; return; }
    genoAlt = !genoAlt; var t = document.createElement("div"); t.innerHTML = genoInner(genoNow()); b.replaceChild(t.firstChild, g);
  }, 7000);
  function genoSet(ev) { if (ev === genoEv && ev !== "ok" && ev !== "skip") return; genoEv = ev; genoAlt = false; var b = document.getElementById("au-gbox"); if (b) b.innerHTML = genoInner(genoNow()); }
  /* Cổng đăng nhập: chỉ hiện khi đã có cấu hình, chưa đăng nhập, chưa chọn "Dùng không đăng nhập" */
  function gate() {
    var el = document.getElementById("authgate"), extra = special(), show = !!extra || (!!config() && st.ready && !!auth && !st.user && lsGet(SKIP) !== "1");
    if (!show) {
      if (!el || el.dataset.bye) return;
      var bye = st.user ? "ok" : lsGet(SKIP) === "1" ? "skip" : "";
      if (!bye || !document.getElementById("au-gbox")) { el.remove(); return; }
      el.dataset.bye = "1"; genoSet(bye); setTimeout(function () { el.remove(); genoEv = ""; }, bye === "ok" ? 1200 : 900); return;
    }
    if (!extra) warm();
    if (!el) { el = document.createElement("div"); el.id = "authgate"; el.className = "authgate"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "au-t"); document.body.appendChild(el); }
    var keep = el.querySelector("#au-email"), ev = keep ? keep.value : "";
    delete el.dataset.bye;
    el.innerHTML = extra ? '<div class="card au-card">' + extra + "</div>" :
      '<div class="card au-card au-split">' + sideHtml("au-gbox") + '<div class="au-main"><h2 id="au-t">' + (st.mode === "up" ? "Tạo tài khoản" : "Đăng nhập GEO Workspace") + '</h2><p class="xs muted">Dùng chung dữ liệu trên nhiều máy và với nhóm.</p>' + form(true) + "</div></div>";
    if (ev && el.querySelector("#au-email")) el.querySelector("#au-email").value = ev;
  }
  function val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ""; }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-aumig],[data-aumigretry],[data-aumigstop],[data-ausync],[data-auretry],[data-augoogle],[data-auemail],[data-aureset],[data-auout],[data-auskip],[data-augate],[data-aumode],[data-aucfg],[data-aucfgoff]"); if (!t) return;
    e.preventDefault(); st.note = ""; genoEv = "";
    if (t.hasAttribute("data-augoogle")) google();
    else if (t.hasAttribute("data-auemail")) emailIn(val("au-email"), (document.getElementById("au-pw") || {}).value || "");
    else if (t.hasAttribute("data-aureset")) { genoEv = "reset"; reset(val("au-email")); }
    else if (t.hasAttribute("data-auout")) signOut();
    else if (t.hasAttribute("data-auskip")) skip();
    else if (t.hasAttribute("data-augate")) { lsSet(SKIP, null); st.err = ""; emit(); }
    else if (t.hasAttribute("data-aumig")) { var am = st.askMig; st.askMig = null; if (t.getAttribute("data-aumig") === "yes") G.Sync.migStart(am.acct); else { lsSet("geo-mig-asked-" + am.acct, "1"); lsSet("geo-acct", am.acct); location.reload(); } }
    else if (t.hasAttribute("data-aumigretry")) location.reload();
    else if (t.hasAttribute("data-aumigstop")) G.Sync.migCancel();
    else if (t.hasAttribute("data-ausync")) { var w = t.getAttribute("data-ausync"); if (w === "cloud") G.Sync.pull(); else G.Sync.push(); }
    else if (t.hasAttribute("data-auretry")) { st.err = ""; emit(); start(); }
    else if (t.hasAttribute("data-aumode")) { st.mode = t.getAttribute("data-aumode"); st.err = ""; emit(); }
    else if (t.hasAttribute("data-aucfg")) { if (!saveConfig(val("au-cfg"))) { st.err = "Không đọc được cấu hình. Cần có apiKey, authDomain và projectId."; emit(); } }
    else if (t.hasAttribute("data-aucfgoff")) clearConfig();
  });
  document.addEventListener("focusin", function (e) { var id = e.target && e.target.id; if (id === "au-email") genoSet("user"); else if (id === "au-pw") genoSet("pw"); });
  document.addEventListener("focusout", function (e) { var id = e.target && e.target.id; if (id === "au-email" || id === "au-pw") setTimeout(function () { var a = document.activeElement; if (!a || (a.id !== "au-email" && a.id !== "au-pw")) genoSet(""); }, 0); });
  document.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target && (e.target.id === "au-pw" || e.target.id === "au-email")) { var b = document.querySelector("[data-auemail]"); if (b) b.click(); } });

  if (G.Sync) G.Sync.on(function () { emit(); });
  G.Auth = { DEF: DEF, genoMood: genoMood, projMood: projMood, genoInner: genoInner, waveSvg: waveSvg, sideHtml: sideHtml, ribbonSvg: ribbonSvg, hello: hello, initial: initial, parseConfig: parseConfig, validEmail: validEmail, toLogin: toLogin, isAlias: isAlias, shown: shown, pwOk: pwOk, pwCheck: pwCheck, rename: rename, changePw: changePw, resend: resend, syncHtml: syncHtml, msgs: msgs, errMsg: errMsg, start: start, acctHtml: acctHtml, cfgHtml: cfgHtml, state: function () { return st; }, configured: function () { return !!config(); }, onChange: function (f) { onChange = f; } };
})();
