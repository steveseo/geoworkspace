/* Bộ máy kiểm tra CRW-01 → CRW-07 (quyết định ngày 15/11/2026, HANDOFF mục 10).
   1. Phát hiện trang quan trọng: trang chủ + menu chính + chân trang + toàn bộ sitemap + URL đang được AI trích dẫn.
   2. Phân 3 mức quan trọng (chỉ để sắp thứ tự, không đổi cách chấm).
   3. Quét danh sách (dùng GEO.Crawler chế độ "important"), rồi chạy 7 quy tắc.
   4. Mỗi quy tắc trả kết quả chuẩn: criterion_id, execution_status, result_status (PASS / FAIL / INCONCLUSIVE / ERROR),
      measured_value, expected_condition, affected_urls, confidence, algorithm_version, checked_at, error_detail.
   Kết quả chưa được đo độ chính xác trên website thật: luôn gắn verified_in_benchmark = false. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var VERSION = "crw-1.4"; /* tăng mỗi khi đổi logic chấm: app sẽ tự chấm lại trên dữ liệu đã quét */
  var SEARCH_BOTS = ["Googlebot", "Bingbot", "OAI-SearchBot", "PerplexityBot"];
  var TRAIN_BOTS = ["GPTBot", "Google-Extended", "CCBot"];
  var TIER_LABEL = { 1: "Cốt lõi", 2: "Quan trọng", 3: "Phạm vi" };
  var ABOUT = /(gioi[- ]?thieu|ve[- ]chung[- ]toi|about|lien[- ]he|contact)/;
  var POLICY = /(chinh[- ]sach|bao[- ]hanh|doi[- ]tra|hoan[- ]tien|bao[- ]mat|dieu[- ]khoan|privacy|policy|terms|warranty|refund|return)/;

  function norm(u) { try { var x = new URL(u); x.hash = ""; return x.href; } catch (e) { return null; } }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { return ""; } }
  function key(u) { /* khóa so sánh: bỏ www, bỏ dấu / cuối */ try { var x = new URL(u); return x.protocol + "//" + x.hostname.replace(/^www\./, "") + (x.pathname.replace(/\/+$/, "") || "/") + x.search; } catch (e) { return u; } }
  function plain(s) { return GEO.Algo ? GEO.Algo.normalizeVN(s) : String(s || "").toLowerCase(); }

  /* ---------- 1. Phát hiện trang quan trọng ---------- */
  function discover(A, homeUrl, ctx) {
    var out = { home: null, robots: null, sitemap: null, seeds: [], errors: [] };
    var homeN = norm(homeUrl), site = host(homeN), origin = new URL(homeN).origin;
    return A.robotsFor(origin).then(function (R) {
      out.robots = R;
      return A.page(homeN, { links: true });
    }).then(function (hp) {
      out.home = hp;
      /* Biến thể http/https, có/không www của trang chủ: phải về cùng một địa chỉ bằng 301/308 trong 1 bước */
      var bare = new URL(homeN).hostname.replace(/^www\./, ""), vars = ["http://" + bare + "/", "http://www." + bare + "/", "https://" + bare + "/", "https://www." + bare + "/"], vres = [], c = Promise.resolve();
      vars.forEach(function (v) { c = c.then(function () { return A.page(v).then(function (p) { vres.push({ url: v, chain: p.chain || [], finalUrl: p.finalUrl, finalStatus: p.finalStatus, error: p.error || null }); }, function () { vres.push({ url: v, error: "lỗi tải" }); }); }); });
      return c.then(function () { out.variants = vres; return A.sitemap(homeN, { extra: GEO.smExtraOf ? GEO.smExtraOf() : [] }); });
    }).then(function (sm) {
      out.sitemap = sm;
      var map = {};
      function add(u, src, tier, text) {
        var n = norm(u); if (!n || host(n) !== site) return;
        if (/\.(jpe?g|png|gif|webp|svg|pdf|zip|mp4|css|js|xml)(\?|$)/i.test(n)) return;
        var k = key(n), r = map[k];
        if (!r) r = map[k] = { url: n, sources: [], tier: 3, why: [] };
        if (r.sources.indexOf(src) < 0) r.sources.push(src);
        if (src === "sitemap") r.smUrl = n; /* 01/12/2026: đúng cách viết trong sitemap (menu có thể ghi /a/ còn sitemap ghi /a) */
        var t = tier, p = plain((text || "") + " " + decodeURIComponent(new URL(n).pathname));
        if (ABOUT.test(p)) { t = 1; r.why.push("Giới thiệu/Liên hệ"); }
        else if (POLICY.test(p) && t > 2) { t = 2; r.why.push("Trang chính sách"); }
        if (t < r.tier) r.tier = t;
      }
      add(homeN, "home", 1, "trang chủ");
      if (out.home && out.home.finalUrl && out.home.finalUrl !== homeN) add(out.home.finalUrl, "home", 1);
      ((out.home && out.home.navLinks) || []).forEach(function (l) { add(l.url, "menu", 1, l.text); });
      ((out.home && out.home.footerLinks) || []).forEach(function (l) { add(l.url, "footer", 3, l.text); });
      (sm.urls || []).forEach(function (u) { add(u, "sitemap", 3); });
      (ctx.aiCited || []).forEach(function (u) { add(u, "ai", 1); var r = map[key(norm(u) || u)]; if (r) r.why.push("AI đang trích dẫn"); });
      /* Danh sách do người dùng chỉnh (B2): thêm URL, đổi mức, bỏ khỏi phạm vi (bắt buộc có lý do) */
      var ov = ctx.overrides || {}; out.excluded = [];
      (ov.add || []).forEach(function (x) { add(x.url, "manual", x.tier || 1, x.note); var r = map[key(norm(x.url) || x.url)]; if (r) r.tier = x.tier || r.tier; });
      Object.keys(ov.tier || {}).forEach(function (k) { if (map[k]) { map[k].tier = ov.tier[k]; map[k].why.push("Mức do bạn chọn"); } });
      Object.keys(ov.exclude || {}).forEach(function (k) { if (map[k]) { out.excluded.push({ url: map[k].url, reason: ov.exclude[k] }); delete map[k]; } });
      out.seeds = Object.keys(map).map(function (k) { return map[k]; });
      return out;
    });
  }
  /* Mức 2 cho trang đáp ứng prompt (sau khi đã có nội dung trang) */
  function promoteByPrompts(rows, prompts) {
    if (!GEO.Algo || !prompts || !prompts.length) return 0;
    var pages = rows.filter(function (r) { return r.state === "done" && r.result && r.result.title !== undefined; }).map(function (r) { return r.result; });
    if (!pages.length) return 0;
    var ix = GEO.Algo.bm25Index(pages), n = 0, byUrl = {};
    rows.forEach(function (r) { byUrl[r.url] = r; });
    prompts.forEach(function (p) { var m = GEO.Algo.promptMatch(ix, p.text); if (m.matched && m.top[0]) { var r = byUrl[m.top[0].url]; if (r && (r.tier || 3) > 2) { r.tier = 2; (r.why = r.why || []).push("Đáp ứng prompt “" + p.text + "”"); n++; } } });
    return n;
  }

  /* ---------- 2. Bảy quy tắc ---------- */
  function base(id, expected) {
    return { criterion_id: id, execution_status: "completed", result_status: "INCONCLUSIVE", measured_value: "", expected_condition: expected, evidence: [], affected_urls: [], confidence: null,
      algorithm_version: VERSION, checked_at: new Date().toISOString(), error_detail: null, verified_in_benchmark: false, notes: [] };
  }
  /* 12/12/2026: trang tiện ích (giỏ hàng, thanh toán, tìm kiếm nội bộ, tài khoản) — chặn bằng robots.txt / noindex là cách làm khuyến nghị, không phải lỗi */
  var UTIL = /^\/(cart|checkout|checkouts|gio-hang|thanh-toan|search|tim-kiem|account|accounts|tai-khoan|login|dang-nhap|register|dang-ky|my-account|wishlist|compare|so-sanh-san-pham|admin|wp-admin|orders?)(\/|$)/i;
  function utilPage(u) { try { return UTIL.test(new URL(u).pathname); } catch (e) { return false; } }
  function aff(list, r, reason) { list.push({ url: r.url, tier: r.tier || 3, sources: r.sources || [], reason: reason }); }
  function tierCount(list) { var c = { 1: 0, 2: 0, 3: 0 }; list.forEach(function (x) { c[x.tier || 3]++; }); return c; }
  function isTemp(p) { return !p || p.finalStatus === 0 || p.status === 0 || (p.finalStatus >= 500 && p.finalStatus < 600) || /thời gian|timeout|abort/i.test(p.error || ""); }

  function evaluate(rows, disc, extra) {
    var res = {}, R = disc.robots, sm = disc.sitemap || {}, pathAllowed = GEO.Analyzer.pathAllowed;
    var imp = rows.filter(function (r) { return r.tier; }), byKey = {};
    /* 02/12/2026: tra URL đích theo đúng địa chỉ trước (/a và /a/ có thể là hai trang khác trạng thái), không có mới dùng khóa gộp */
    var byUrl = {}; rows.forEach(function (r) { byKey[key(r.url)] = r; try { var x0 = new URL(r.url); x0.hash = ""; byUrl[x0.href] = r; } catch (e) { byUrl[r.url] = r; } });
    function look(u) { try { var x1 = new URL(u); x1.hash = ""; if (byUrl[x1.href]) return byUrl[x1.href]; } catch (e) { /* bỏ qua */ } return byKey[key(u)]; }
    function pg(r) { return r.result || {}; }
    function robGroup(bot) { var rb = R.robots; var a = bot.toLowerCase(), ex = rb.groups.filter(function (g) { return g.agents.some(function (x) { return x !== "*" && a.indexOf(x) >= 0; }); });
      if (ex.length) return { rules: ex.reduce(function (z, g) { return z.concat(g.rules); }, []), group: ex[0].agents.join(", ") };
      var st = rb.groups.filter(function (g) { return g.agents.indexOf("*") >= 0; }); return { rules: st.reduce(function (z, g) { return z.concat(g.rules); }, []), group: st.length ? "*" : null }; }
    /* robots.txt theo RFC 9309 (duyệt 16/11/2026): đi theo tối đa 5 lần chuyển hướng, đánh giá file ở điểm cuối;
       quá 5 lần hoặc vòng lặp = không truy cập được (như 4xx); 5xx, timeout = chưa kết luận */
    function robotsState() {
      var chain = R.chain || [R.status], hops = Math.max(0, chain.length - 1), urls = R.urls || [], seen = {}, loop = false;
      urls.forEach(function (u) { if (seen[u]) loop = true; seen[u] = 1; });
      if (loop || hops > 5) return "toomany";
      if (R.status === 0 || (R.status >= 500 && R.status < 600)) return "temp";
      if (R.status === 200) return hops ? "redirected" : "ok";
      return "missing"; /* 4xx */
    }
    var rs = robotsState();

    /* CRW-01 */
    var c1 = res["CRW-01"] = base("CRW-01", "robots.txt trả HTTP 200 (đi theo tối đa 5 lần chuyển hướng theo RFC 9309) và không chặn trang quan trọng với Googlebot");
    c1.measured_value = "robots.txt: HTTP " + (R.chain || [R.status]).join(" → ") + (R.error ? " (" + R.error + ")" : "");
    c1.evidence.push({ label: "robots.txt", status: R.status, chain: R.chain, excerpt: R.text ? R.text.slice(0, 1500) : null });
    if (rs === "temp") { c1.result_status = "INCONCLUSIVE"; c1.notes.push("Lỗi máy chủ hoặc hết thời gian khi đọc robots.txt: chạy lại sau."); }
    else if (rs === "toomany") { c1.result_status = "FAIL"; c1.notes.push("robots.txt chuyển hướng quá 5 lần hoặc vòng lặp: theo RFC 9309 coi như không truy cập được."); }
    else if (rs === "missing") { c1.result_status = "FAIL"; c1.notes.push("robots.txt trả HTTP " + R.status + ", không đạt điều kiện “truy cập được (mã 200)”. (Google coi 4xx là cho phép tất cả, nhưng tiêu chí yêu cầu 200.)"); }
    else {
      if (rs === "redirected") c1.notes.push("robots.txt chuyển hướng " + ((R.chain || []).length - 1) + " lần tới " + (R.finalUrl || "?") + "; theo RFC 9309 (cách Google xử lý) đánh giá file ở điểm cuối, trả 200.");
      var g = robGroup("Googlebot"), blk = [], okBlk = [];
      imp.forEach(function (r) { try { if (!pathAllowed(g.rules, (function (x) { return x.pathname + x.search; })(new URL(r.url)))) { if (utilPage(r.url)) okBlk.push(r.url); else aff(blk, r, "Googlebot bị chặn (nhóm " + (g.group || "không có") + ")"); } } catch (e) { /* bỏ qua */ } });
      if (okBlk.length) c1.notes.push(okBlk.length + " trang tiện ích bị chặn đúng cách (giỏ hàng, thanh toán, tìm kiếm, tài khoản), không tính lỗi: " + okBlk.slice(0, 5).join(", ") + (okBlk.length > 5 ? ", …" : "") + ".");
      c1.affected_urls = blk; c1.result_status = blk.length ? "FAIL" : "PASS";
      c1.measured_value += "; " + blk.length + "/" + imp.length + " trang quan trọng bị chặn với Googlebot";
    }

    /* CRW-02 */
    var c2 = res["CRW-02"] = base("CRW-02", "Trang quan trọng đọc được không có noindex trong meta robots/googlebot hoặc X-Robots-Tag");
    var noidx = [], unread = [], blocked = [];
    imp.forEach(function (r) {
      var p = pg(r);
      if (r.state === "blocked" || p.blocked) { aff(blocked, r, "robots.txt chặn máy quét đọc trang"); return; }
      if (r.state === "error" || isTemp(p)) { aff(unread, r, "Chưa đọc được: " + (p.error || "HTTP " + (p.finalStatus || 0))); return; }
      if (p.finalStatus !== 200) return; /* trang lỗi xét ở CRW-04 */
      if (p.noindex && !utilPage(r.url)) aff(noidx, r, "noindex trong " + [(/noindex/i.test(p.metaRobots || "") ? "meta robots" : null), (/noindex/i.test(p.xRobots || "") ? "X-Robots-Tag" : null)].filter(Boolean).join(" và "));
    });
    c2.affected_urls = noidx.concat(unread, blocked);
    c2.measured_value = noidx.length + " trang có noindex; " + unread.length + " trang chưa đọc được; " + blocked.length + " trang bị robots.txt chặn đọc";
    if (blocked.length) c2.notes.push("Giới hạn: " + blocked.length + " trang bị robots.txt chặn máy quét nên không đọc được nội dung.");
    c2.result_status = noidx.length ? "FAIL" : (unread.length || blocked.length) ? "INCONCLUSIVE" : "PASS";

    /* CRW-03 */
    var c3 = res["CRW-03"] = base("CRW-03", "Có sitemap XML hợp lệ, được khai báo, chỉ gồm URL chính tắc trả HTTP 200");
    var files = sm.files || [], xmlErr = files.filter(function (f) { return f.xmlError; }), found = files.filter(function (f) { return f.count > 0; });
    c3.evidence.push({ label: "Sitemap", files: files.map(function (f) { return f.url + " (HTTP " + f.status + (f.isIndex ? ", index" : "") + (f.xmlError ? ", XML lỗi" : "") + ", " + f.count + " URL)"; }) });
    var smRows = rows.filter(function (r) { return r.sources && r.sources.indexOf("sitemap") >= 0; }), bad3 = [], unr3 = [];
    var tg3 = (extra || {}).canonTargets || {};
    smRows.forEach(function (r0) {
      /* 01/12/2026: chấm đúng URL sitemap ghi. Trang quét được từ menu là /a/ (chuyển hướng) còn sitemap ghi /a (200) → không phải lỗi sitemap */
      var r = r0, p = pg(r0);
      if (r0.smUrl && r0.smUrl !== r0.url) {
        var ex = tg3["=" + r0.smUrl];
        r = { url: r0.smUrl, tier: r0.tier, sources: r0.sources, state: ex ? (ex.blocked ? "blocked" : ex.error && !ex.finalStatus ? "error" : "done") : r0.state };
        if (ex) p = ex;
        else if (p.hops > 0 && p.finalUrl && norm(p.finalUrl) === norm(r0.smUrl)) p = { finalStatus: 200, hops: 0, finalUrl: r0.smUrl, noindex: p.noindex, canonical: p.canonical }; /* cách viết khác chuyển hướng về đúng URL sitemap */
      }
      if (r.state === "blocked") { aff(unr3, r, "robots.txt chặn máy quét"); return; }
      if (r.state === "error" || isTemp(p)) { aff(unr3, r, "Chưa đọc được"); return; }
      /* 01/12/2026: lý do cụ thể hơn — sitemap vẫn liệt kê URL cũ; chỉ lệch dấu "/" cuối thường do cách sinh sitemap của plugin/nền tảng */
      if (p.hops > 0) {
        var fin = p.finalUrl || "", slashOnly = fin && r.url.replace(/\/+$/, "") === fin.replace(/\/+$/, "");
        aff(bad3, r, (slashOnly ? "Sitemap ghi URL " + (/\/$/.test(r.url) ? "có" : "không có") + " dấu “/” cuối nhưng website chuyển sang bản " + (/\/$/.test(fin) ? "có" : "không có") + " “/” (" + (p.chain || []).join(" → ") + "): sửa cách sinh sitemap hoặc cài đặt đường dẫn cho thống nhất"
          : "Sitemap vẫn liệt kê URL cũ đã chuyển hướng (" + (p.chain || []).join(" → ") + ") tới " + fin + ": thay bằng URL đích trong sitemap"));
        return;
      }
      if (p.finalStatus !== 200) { aff(bad3, r, p.finalStatus === 404 || p.finalStatus === 410 ? "Sitemap vẫn liệt kê trang đã xóa (HTTP " + p.finalStatus + "): bỏ URL này khỏi sitemap" : "URL trong sitemap trả HTTP " + p.finalStatus); return; }
      if (p.noindex) { aff(bad3, r, "URL trong sitemap có noindex"); return; }
      if (p.canonical) { var cn = norm(new URL(p.canonical, p.finalUrl || r.url).href); if (cn && key(cn) !== key(p.finalUrl || r.url)) aff(bad3, r, "Canonical trỏ sang " + cn); }
    });
    c3.affected_urls = bad3.concat(unr3);
    c3.measured_value = (found.length ? found.length + " file sitemap có URL, " + (sm.urlCount != null ? sm.urlCount : (sm.urls || []).length) + " URL" : "Không tìm thấy sitemap có URL") + (sm.declared ? ", đã khai báo trong robots.txt" : ", chưa khai báo trong robots.txt") + (xmlErr.length ? ", " + xmlErr.length + " file XML lỗi" : "") + (sm.duplicates ? ", " + sm.duplicates + " URL trùng" : "") + "; " + bad3.length + " URL không đạt";
    if (sm.duplicates) c3.notes.push(sm.duplicates + " URL xuất hiện nhiều lần trong sitemap (đã gộp khi kiểm tra).");
    if (!found.length) { c3.result_status = files.some(function (f) { return f.status === 0 || f.status >= 500; }) ? "INCONCLUSIVE" : "FAIL"; c3.notes.push("Đã thử: " + (files.map(function (f) { return f.url; }).join(", ") || "không có")); }
    else if (xmlErr.length || bad3.length) c3.result_status = "FAIL";
    else if (!sm.declared) { c3.result_status = "INCONCLUSIVE"; c3.notes.push("Sitemap hợp lệ nhưng chưa khai báo trong robots.txt; có thể đã gửi qua Search Console (ứng dụng không kiểm tra được). Xác nhận rồi chấm tay."); }
    else if (unr3.length) c3.result_status = "INCONCLUSIVE";
    else c3.result_status = "PASS";

    /* CRW-04 */
    var c4 = res["CRW-04"] = base("CRW-04", "Trang quan trọng trả 200 trực tiếp hoặc sau đúng 1 bước chuyển hướng; từ 2 bước, vòng lặp, chuyển hướng tới URL lỗi là không đạt");
    var bad4 = [], tmp4 = [], ok4 = 0;
    imp.forEach(function (r) {
      var p = pg(r);
      if (r.state === "blocked") return;
      if (p.loop) { aff(bad4, r, "Vòng lặp chuyển hướng: " + (p.urls || []).join(" → ")); return; }
      if (r.state === "error" || isTemp(p)) { aff(tmp4, r, "Hết thời gian hoặc lỗi máy chủ tạm thời" + (p.error ? ": " + p.error : "")); return; }
      if (p.hops >= 2) { aff(bad4, r, p.hops + " bước chuyển hướng: " + (p.chain || []).join(" → ")); return; }
      if (p.finalStatus !== 200) { aff(bad4, r, (p.hops ? "Chuyển hướng tới URL lỗi" : "Trả") + " HTTP " + p.finalStatus + (p.hops ? " (" + (p.chain || []).join(" → ") + ")" : "")); return; }
      ok4++;
    });
    /* Chuyển hướng tạm thời (302/307) ở trang quan trọng: không tính lỗi theo ngưỡng đã duyệt, chỉ ghi để xem */
    var tempR = imp.filter(function (r) { var p = pg(r); return p.hops === 1 && [302, 303, 307].indexOf((p.chain || [])[0]) >= 0; });
    if (tempR.length) c4.notes.push(tempR.length + " trang quan trọng dùng chuyển hướng tạm thời (302/307), nên đổi sang 301 nếu là chuyển vĩnh viễn: " + tempR.slice(0, 5).map(function (r) { return r.url; }).join(", ") + (tempR.length > 5 ? "…" : ""));
    /* Biến thể tên miền */
    var V = disc.variants || [], canonHome = null, badV = [];
    /* 02/12/2026: ưu tiên biến thể https làm địa chỉ chính (trước đây lấy biến thể đầu tiên trả 200, có thể là http) */
    V.slice().sort(function (a, b) { return (/^https:/.test(b.url) ? 1 : 0) - (/^https:/.test(a.url) ? 1 : 0); }).forEach(function (v) { if (v.finalStatus === 200 && (v.chain || []).length === 1) canonHome = canonHome || key(v.url); });
    if (V.length) {
      V.forEach(function (v) {
        if (v.error && !v.finalStatus) return;
        var hops = Math.max(0, (v.chain || []).length - 1), first = (v.chain || [])[0];
        if (canonHome && key(v.finalUrl || v.url) !== canonHome) badV.push(v.url + " → " + (v.finalUrl || "?") + " (không về địa chỉ chính)");
        else if (hops > 1) badV.push(v.url + " → " + hops + " bước (" + v.chain.join("→") + ")");
        else if (hops === 1 && [301, 308].indexOf(first) < 0) badV.push(v.url + " → chuyển hướng tạm thời " + first);
      });
      if (badV.length) { c4.notes.push("Biến thể tên miền chưa hợp nhất đúng: " + badV.join("; ") + "."); badV.forEach(function (b) { c4.affected_urls.push({ url: b.split(" → ")[0], tier: 1, sources: ["variant"], reason: "Biến thể tên miền: " + b }); }); if (c4.result_status === "PASS") c4.result_status = "FAIL"; }
      else c4.notes.push("4 biến thể http/https, có/không www đều về " + (canonHome || "cùng địa chỉ") + " bằng 301/308 một bước.");
      var httpV = V.filter(function (v) { return /^http:/.test(v.url) && !(v.error && !v.finalStatus); });
      var a5 = httpV.length ? (res["ACC-05"] = base("ACC-05", "Toàn site dùng HTTPS; bản http:// chuyển 301 về https")) : { affected_urls: [], notes: [] };
      var httpBad = httpV.filter(function (v) { return !/^https:/.test(v.finalUrl || "") || [301, 308].indexOf((v.chain || [])[0]) < 0; });
      var httpPages = imp.filter(function (r) { var p = pg(r); return p.finalStatus === 200 && p.https === false; });
      httpBad.forEach(function (v) { aff(a5.affected_urls, { url: v.url, tier: 1, sources: ["variant"] }, (/^https:/.test(v.finalUrl || "") ? "Chuyển về https nhưng không dùng 301/308 (" + (v.chain || [])[0] + ")" : "Không chuyển về https")); });
      httpPages.forEach(function (r) { aff(a5.affected_urls, r, "Trang tải qua http"); });
      a5.measured_value = httpV.length + " biến thể http đã thử; " + httpBad.length + " không chuyển 301 về https; " + httpPages.length + " trang quan trọng tải qua http";
      a5.result_status = httpBad.length || httpPages.length ? "FAIL" : "PASS";
    }
    c4.affected_urls = c4.affected_urls.concat(bad4, tmp4);
    c4.measured_value = ok4 + " đạt, " + bad4.length + " không đạt, " + tmp4.length + " chưa kết luận (tạm thời) trên " + imp.length + " trang quan trọng";
    c4.result_status = bad4.length ? "FAIL" : tmp4.length ? "INCONCLUSIVE" : "PASS";
    if (badV.length) c4.result_status = "FAIL";

    /* CRW-05 */
    var c5 = res["CRW-05"] = base("CRW-05", "robots.txt không chặn OAI-SearchBot, PerplexityBot, Googlebot, Bingbot ở các trang quan trọng");
    c5.notes.push("Chỉ đo quyền khai báo trong robots.txt, không đo bot có thật sự truy cập được không (tường lửa, CDN có thể chặn riêng).");
    if (rs === "temp") { c5.result_status = "INCONCLUSIVE"; c5.measured_value = "Không đọc chắc chắn được robots.txt (lỗi máy chủ hoặc hết thời gian)"; }
    else if (rs === "missing" || rs === "toomany") { c5.result_status = "PASS"; c5.measured_value = "Không có robots.txt (HTTP " + R.status + "): theo quy ước, mọi bot được phép"; }
    else {
      var lines = [], bad5 = [];
      SEARCH_BOTS.forEach(function (b) {
        var g5 = robGroup(b), n = 0;
        imp.forEach(function (r) { try { if (!pathAllowed(g5.rules, (function (x) { return x.pathname + x.search; })(new URL(r.url)))) { n++; aff(bad5, r, b + " bị chặn (nhóm " + (g5.group || "không có") + ")"); } } catch (e) { /* bỏ qua */ } });
        lines.push(b + ": " + (n ? "bị chặn ở " + n + " trang" : "được phép") + " (nhóm áp dụng: " + (g5.group || "không có nhóm nào") + ")");
      });
      /* 18/11/2026: bot do người dùng kích hoạt (ChatGPT-User, Claude-User, Perplexity-User) và Claude-SearchBot: chỉ ghi chú, không đổi kết luận */
      var UB = ["ChatGPT-User", "Claude-User", "Perplexity-User", "Claude-SearchBot"].filter(function (b) { var g = robGroup(b); return !pathAllowed(g.rules, "/"); });
      c5.notes.push(UB.length ? "Bot đọc trang theo yêu cầu người dùng hoặc tìm kiếm khác đang bị chặn ở trang chủ: " + UB.join(", ") + ". AI sẽ không đọc được trang khi người dùng dán link hoặc hỏi trực tiếp." : "ChatGPT-User, Claude-User, Perplexity-User, Claude-SearchBot đều được phép ở trang chủ.");
      c5.affected_urls = bad5; c5.measured_value = lines.join("; "); c5.result_status = bad5.length ? "FAIL" : "PASS";
    }

    /* CRW-06: chỉ báo cáo chính sách, không chấm Pass/Fail */
    var c6 = res["CRW-06"] = base("CRW-06", "Chính sách với bot huấn luyện (GPTBot, Google-Extended, CCBot) được khai báo có chủ đích, tách với bot tìm kiếm");
    c6.result_status = "REPORT";
    if (rs !== "ok" && rs !== "redirected") c6.measured_value = "Không có robots.txt đọc được: chưa có chính sách cho bot huấn luyện";
    else c6.measured_value = TRAIN_BOTS.map(function (b) { var g6 = robGroup(b); var own = g6.group && g6.group !== "*"; var allowedRoot = pathAllowed(g6.rules, "/"); return b + ": " + (own ? (allowedRoot ? "có nhóm riêng, cho phép" : "có nhóm riêng, chặn") : "chưa có chính sách riêng (theo nhóm " + (g6.group || "mặc định") + ", " + (allowedRoot ? "cho phép" : "chặn") + ")"); }).join("; ");
    c6.notes.push("Không tự quyết định nên cho phép hay chặn; chặn bot huấn luyện không phải lỗi. Hãy xác nhận đây là quyết định có chủ đích.");

    /* CRW-07 */
    var c7 = res["CRW-07"] = base("CRW-07", "Canonical nhất quán: trỏ tới URL trả 200 không chuyển hướng, khớp sitemap, không mâu thuẫn giữa các trang");
    var bad7 = [], none7 = [], withC = 0, tg = extra.canonTargets || {}, canonOf = {};
    imp.forEach(function (r) {
      var p = pg(r); if (p.finalStatus !== 200 || p.title === undefined) return;
      if (!p.canonical) { aff(none7, r, "Không có thẻ canonical"); return; }
      withC++;
      var cn = norm(new URL(p.canonical, p.finalUrl || r.url).href); if (!cn) { aff(bad7, r, "Canonical không phải URL hợp lệ: " + p.canonical); return; }
      canonOf[key(p.finalUrl || r.url)] = key(cn);
      if (host(cn) !== host(r.url)) { aff(bad7, r, "Canonical trỏ sang tên miền khác: " + cn); return; }
      var self = key(cn) === key(p.finalUrl || r.url);
      var t = self ? null : (look(cn) ? pg(look(cn)) : tg[key(cn)]);
      if (t && !isTemp(t)) {
        if (t.hops > 0) aff(bad7, r, "Canonical trỏ tới URL chuyển hướng: " + cn + " (" + (t.chain || []).join(" → ") + ")");
        else if (t.finalStatus !== 200) aff(bad7, r, "Canonical trỏ tới URL lỗi HTTP " + t.finalStatus + ": " + cn);
        else if (t.noindex) aff(bad7, r, "Canonical trỏ tới URL có noindex: " + cn);
      }
      if (r.sources && r.sources.indexOf("sitemap") >= 0 && key(cn) !== key(p.finalUrl || r.url)) aff(bad7, r, "Có trong sitemap nhưng canonical trỏ sang " + cn);
    });
    /* Mâu thuẫn giữa các trang: A → B nhưng B → C (chuỗi) hoặc B → A (vòng) */
    Object.keys(canonOf).forEach(function (a) { var b = canonOf[a]; if (b !== a && canonOf[b] && canonOf[b] !== b) { var r = byKey[a]; if (r) aff(bad7, r, "Canonical không nhất quán: trỏ tới " + b + " nhưng trang đó lại khai canonical " + canonOf[b]); } });
    c7.affected_urls = bad7.concat(none7);
    var u7 = {}; bad7.forEach(function (x) { u7[x.url] = 1; });
    c7.measured_value = withC + " trang có canonical, " + none7.length + " trang không có; " + Object.keys(u7).length + " trang có vấn đề canonical";
    c7.notes.push("Chỉ dựa trên khai báo của website; không khẳng định Google đã chọn canonical nào.");
    /* Dấu / cuối URL: đếm trên trang quan trọng (bỏ trang chủ và file) */
    var withS = 0, noS = 0; imp.forEach(function (r) { try { var pth = new URL(pg(r).finalUrl || r.url).pathname; if (pth === "/" || /\.[a-z0-9]{2,5}$/i.test(pth)) return; if (/\/$/.test(pth)) withS++; else noS++; } catch (e) { /* bỏ qua */ } });
    if (withS && noS) c7.notes.push("Dấu / cuối URL chưa nhất quán: " + withS + " trang có, " + noS + " trang không có. Nên chọn một kiểu và chuyển 301 kiểu còn lại.");
    c7.result_status = bad7.length ? "FAIL" : withC ? "PASS" : "INCONCLUSIVE";
    if (!withC && imp.length) c7.notes.push("Không trang quan trọng nào có canonical: không đủ dữ liệu để đánh giá tính nhất quán.");

    /* LNK-04: liên kết nội bộ (trên trang quan trọng) trỏ tới URL lỗi hoặc URL chuyển hướng */
    var l4 = res["LNK-04"] = base("LNK-04", "Liên kết nội bộ không trỏ tới URL lỗi (≥ 400) hoặc URL chuyển hướng");
    /* 04/12/2026: chấm theo mức độ. Lỗi 4xx/5xx ở trang Cốt lõi/Quan trọng, vượt ngưỡng 1% hoặc vòng lặp → Fail;
       lỗi lẻ tẻ ở trang thường hoặc chuyển hướng ở trang Cốt lõi/Quan trọng → Partial; chuyển hướng ở trang thường → Pass + ghi chú;
       chuỗi chuyển hướng ≥ 2 bước → hạ một bậc. */
    var badL = {}, nLinks = 0, nErr = 0, nRed = 0, errImp = 0, errLow = 0, redImp = 0, chain2 = 0, loop = 0;
    imp.forEach(function (r) { (pg(r).links || []).forEach(function (h) {
      var t = look(h); if (!t || !t.result) return; nLinks++; var tp = t.result, hi = (t.tier || 3) <= 2;
      var isLoop = /vòng|loop|too many redirect/i.test(tp.error || ""), isErr = !isLoop && tp.finalStatus >= 400, isRed = !isErr && !isLoop && tp.hops > 0;
      if (isErr) nErr++; else if (isRed || isLoop) nRed++;
      var why = isLoop ? "chuyển hướng vòng lặp" : isErr ? "lỗi " + tp.finalStatus : isRed ? "chuyển hướng (" + (tp.chain || []).join("→") + ")" : null;
      if (!why || badL[key(h) + why]) return; badL[key(h) + why] = 1;
      if (isLoop) loop++; else if (isErr) { if (hi) errImp++; else errLow++; } else { if (hi) redImp++; if (tp.hops >= 2) chain2++; }
      aff(l4.affected_urls, t, "Được liên kết từ " + r.url + " nhưng " + why);
    }); });
    var errRate = nLinks ? nErr / nLinks : 0, lv;
    if (loop || errImp || errRate > 0.01) lv = 2; else if (errLow || redImp) lv = 1; else lv = 0;
    if (chain2 && lv < 2) lv++;
    l4.measured_value = nLinks + " liên kết nội bộ tới trang đã kiểm tra · Link lỗi (4xx/5xx): " + nErr + " (" + (errRate * 100).toFixed(2) + "%) · Link chuyển hướng (301/302): " + nRed + " · URL bị ảnh hưởng: " + l4.affected_urls.length + (chain2 ? " · Chuỗi chuyển hướng ≥ 2 bước: " + chain2 : "") + (loop ? " · Vòng lặp: " + loop : "");
    l4.result_status = !nLinks ? "INCONCLUSIVE" : ["PASS", "PARTIAL", "FAIL"][lv];
    if (lv === 0 && nRed) l4.notes.push("Có " + nRed + " liên kết trỏ qua chuyển hướng ở trang thông thường: nên cập nhật link thẳng tới URL đích để tiết kiệm lượt thu thập.");
    l4.notes.push("Ngưỡng: Fail khi có lỗi 4xx/5xx ở trang Cốt lõi/Quan trọng, tỷ lệ lỗi trên 1% hoặc có vòng lặp; Partial khi lỗi lẻ tẻ ở trang thường hoặc chuyển hướng ở trang Cốt lõi/Quan trọng; chuỗi chuyển hướng từ 2 bước trở lên hạ một bậc.");
    l4.notes.push("Chỉ xét liên kết tới các trang nằm trong danh sách trang quan trọng.");

    /* ---------- Nguồn bổ sung (người dùng chọn hoặc nhập) ---------- */
    var X = extra || {};
    /* LNK-06: liên kết tới đối tác quảng cáo/affiliate (tên miền do người dùng khai) phải gắn rel sponsored/nofollow */
    var afc = GEO.Algo ? GEO.Algo.affiliateCheck(imp.map(function (r) { return Object.assign({ url: r.url }, pg(r)); }), X.affiliates) : null;
    if (afc) {
      var l6 = res["LNK-06"] = base("LNK-06", "Liên kết tới tên miền đối tác quảng cáo/affiliate gắn rel=\"sponsored\" hoặc rel=\"nofollow\"");
      afc.bad.forEach(function (b) { var rr = byKey[key(b.url)]; if (rr) aff(l6.affected_urls, rr, b.n + " liên kết tới " + b.host + " thiếu rel sponsored/nofollow"); });
      l6.measured_value = afc.total + " liên kết tới tên miền đối tác trên trang quan trọng; " + afc.bad.length + " trang có liên kết thiếu rel";
      l6.result_status = afc.bad.length ? "FAIL" : afc.total ? "PASS" : "INCONCLUSIVE";
      if (!afc.total) l6.notes.push("Không thấy liên kết nào tới các tên miền đối tác đã khai trên trang quan trọng.");
    }
    /* A1. So HTML gốc với bản đã chạy JavaScript (trang Cốt lõi) */
    if (X.js) {
      Object.keys(X.js).forEach(function (k) {
        var d = X.js[k], r = byKey[k]; if (!r || !d) return;
        if (d.error) { c2.notes.push("Không đọc được bản JavaScript của " + r.url + ": " + d.error); return; }
        if (d.noindex && !pg(r).noindex) { aff(c2.affected_urls, r, "noindex chỉ xuất hiện sau khi JavaScript chạy"); c2.result_status = "FAIL"; }
        var rc = pg(r).canonical ? key(new URL(pg(r).canonical, r.url).href) : null, jc = d.canonical ? key(new URL(d.canonical, r.url).href) : null;
        if (rc !== jc) { aff(c7.affected_urls, r, "Canonical khác nhau trước và sau JavaScript: " + (pg(r).canonical || "không có") + " → " + (d.canonical || "không có")); c7.result_status = "FAIL"; }
      });
      c2.notes.push("Đã đọc thêm bản JavaScript của " + Object.keys(X.js).length + " trang Cốt lõi.");
    } else c2.notes.push("Chưa đọc nội dung do JavaScript tạo ra: noindex hoặc canonical do JavaScript chèn có thể bị bỏ sót.");
    /* A2. Đối chiếu hai nguồn tải (máy bạn và máy quét Cloudflare) */
    if (X.dual) {
      var diffs = [], blockedSrc = 0;
      Object.keys(X.dual).forEach(function (k) {
        var w = X.dual[k], r = byKey[k]; if (!r || !w) return; var p = pg(r);
        if (w.finalStatus === 403 || w.finalStatus === 429 || w.finalStatus === 503) { blockedSrc++; return; }
        var f = []; if (w.finalStatus !== p.finalStatus) f.push("mã " + p.finalStatus + " / " + w.finalStatus); if (!!w.noindex !== !!p.noindex) f.push("noindex");
        /* 02/12/2026: so canonical sau khi quy về URL tuyệt đối + khóa chuẩn (tương đối / tuyệt đối, http / https là một) */
        var cka = function (c) { if (!c) return ""; try { return key(new URL(c, r.url).href).replace(/^https?:/, ""); } catch (e) { return c; } };
        if (cka(w.canonical) !== cka(p.canonical)) f.push("canonical"); if ((w.hops || 0) !== (p.hops || 0)) f.push("số bước chuyển hướng");
        if (f.length) diffs.push({ r: r, f: f });
      });
      if (blockedSrc) [c2, c4, c7].forEach(function (c) { c.notes.push("Máy quét Cloudflare bị website chặn ở " + blockedSrc + " trang (403/429/503): không dùng để đối chiếu, không coi là lỗi website."); });
      diffs.forEach(function (x) {
        var why = "Kết quả khác nhau theo nơi truy cập (máy bạn / máy quét): " + x.f.join(", ");
        [c2, c4, c7].forEach(function (c) { aff(c.affected_urls, x.r, why); if (c.result_status === "PASS") c.result_status = "INCONCLUSIVE"; });
      });
      if (!diffs.length) c4.notes.push("Đối chiếu " + Object.keys(X.dual).length + " trang Cốt lõi qua hai nguồn: kết quả giống nhau.");
    }
    /* B1. Search Console (người dùng nhập file xuất) */
    if (X.gsc) {
      var G = X.gsc, src = "Search Console (" + (G.importedAt || "").slice(0, 10) + ")";
      function gscList(kind) { return (G.reasons && G.reasons[kind]) || []; }
      gscList("canonical_google_chose").forEach(function (u) { var r = byKey[key(u)]; if (r && r.tier) { aff(c7.affected_urls, r, "Google chọn canonical khác với trang khai báo — " + src); c7.result_status = "FAIL"; } });
      gscList("noindex").forEach(function (u) { var r = byKey[key(u)]; if (r && r.tier && !pg(r).noindex) { aff(c2.affected_urls, r, "Search Console báo noindex nhưng lần quét này không thấy (có thể đã sửa, hoặc noindex theo điều kiện) — " + src); if (c2.result_status === "PASS") c2.result_status = "INCONCLUSIVE"; } });
      gscList("not_found").concat(gscList("redirect")).forEach(function (u) { var r = byKey[key(u)]; if (r && r.sources && r.sources.indexOf("sitemap") >= 0 && c3.affected_urls.every(function (a) { return a.url !== r.url; })) c3.notes.push("Search Console từng báo " + u + " lỗi hoặc chuyển hướng; lần quét này không thấy."); });
      if (G.sitemaps && G.sitemaps.length && c3.result_status === "INCONCLUSIVE" && !sm.declared && !c3.affected_urls.length) {
        var okSm = G.sitemaps.some(function (x) { return /thanh cong|success/i.test(plain(x.status)); });
        if (okSm) { c3.result_status = "PASS"; c3.notes.push("Sitemap đã gửi qua Search Console, trạng thái thành công (" + src + ")."); }
      }
      var cni = gscList("crawled_not_indexed").concat(gscList("discovered_not_indexed")).map(function (u) { return byKey[key(u)]; }).filter(function (r) { return r && r.tier && r.tier <= 2; });
      if (cni.length) c2.notes.push(cni.length + " trang Cốt lõi/Quan trọng Google chưa lập chỉ mục (Search Console: đã phát hiện hoặc đã thu thập nhưng chưa lập chỉ mục): " + cni.slice(0, 5).map(function (r) { return r.url; }).join(", ") + (cni.length > 5 ? "…" : "") + ". Thường do nội dung mỏng, trùng hoặc ít liên kết nội bộ.");
      if (G.limitNote) [c2, c7].forEach(function (c) { c.notes.push("Dữ liệu Search Console có thể không đầy đủ (mỗi lý do xuất tối đa khoảng 1.000 URL)."); });
    }
    /* B3 + Hướng 1 + Hướng 2: bằng chứng truy cập thực tế của bot */
    if (X.cf) {
      var cf = X.cf;
      if (cf.blockAi === "yes") c5.notes.push("Theo khai báo của bạn (" + (cf.at || "").slice(0, 10) + "): Cloudflare đang chặn bot AI. Bot AI có thể không vào được dù robots.txt cho phép.");
      if (cf.botFight === "yes") c5.notes.push("Theo khai báo của bạn: Bot Fight Mode đang bật, có thể chặn cả bot hợp lệ.");
      if (cf.wafUa === "yes") c5.notes.push("Theo khai báo của bạn: có luật WAF chặn theo User-agent.");
    }
    if (X.stats && X.stats.length) X.stats.forEach(function (st) { c5.notes.push("Số liệu " + st.source + " (" + (st.at || "").slice(0, 10) + "): " + st.summary); });
    if (X.bots) {
      var bt = X.bots;
      c5.notes.push("Nhật ký truy cập (chế độ an toàn, " + (bt.range || "") + "): " + Object.keys(bt.byBot).map(function (b) { var x = bt.byBot[b]; return b + " " + x.verified + " lượt đã xác minh" + (x.blocked ? ", " + x.blocked + " lượt bị chặn (403/429)" : ""); }).join("; ") + (bt.unverified ? "; " + bt.unverified + " lượt tự xưng là bot nhưng IP không khớp danh sách chính thức (bỏ qua)" : "") + ".");
      Object.keys(bt.byBot).forEach(function (b) { var x = bt.byBot[b]; if (x.verified && x.blocked / x.verified > 0.5 && SEARCH_BOTS.indexOf(b) >= 0) c5.notes.push("Cảnh báo: phần lớn lượt truy cập của " + b + " bị chặn ở máy chủ dù robots.txt " + (c5.result_status === "PASS" ? "cho phép" : "có thể chặn") + "."); });
    }

    if (X.excluded && X.excluded.length) Object.keys(res).forEach(function (k) { res[k].notes.push("Đã bỏ khỏi phạm vi theo lựa chọn của bạn: " + X.excluded.map(function (e) { return e.url + " (" + e.reason + ")"; }).join("; ") + "."); });
    /* Độ tin cậy và số trang theo mức */
    Object.keys(res).forEach(function (k) {
      var x = res[k]; x.tier_counts = tierCount(x.affected_urls);
      x.confidence = x.result_status === "PASS" || x.result_status === "FAIL" ? (extra.complete ? "High" : "Medium") : null;
      x.affected_urls.sort(function (a, b) { return a.tier - b.tier; });
    });
    return res;
  }

  /* Canonical trỏ tới URL chưa có trong danh sách: tải thêm để biết mã trạng thái */
  function canonTargets(A, rows, limit) {
    var have = {}, need = [];
    rows.forEach(function (r) { have[key(r.url)] = 1; });
    rows.forEach(function (r) { var p = r.result || {}; if (!r.tier || !p.canonical || p.finalStatus !== 200) return; var cn = norm(new URL(p.canonical, p.finalUrl || r.url).href); if (cn && !have[key(cn)] && host(cn) === host(r.url) && need.indexOf(cn) < 0) need.push(cn); });
    var out = {}, chain = Promise.resolve();
    need.slice(0, limit || 200).forEach(function (u) { chain = chain.then(function () { return A.page(u).then(function (p) { out[key(u)] = p; }, function () {}); }); });
    /* 01/12/2026: URL đúng như sitemap ghi, khi khác cách viết của trang đã quét (khóa "=" + URL chính xác, vì key() bỏ dấu / cuối) */
    var exact = []; rows.forEach(function (r) { if (r.tier && r.smUrl && r.smUrl !== r.url && exact.indexOf(r.smUrl) < 0) exact.push(r.smUrl); });
    exact.slice(0, 300).forEach(function (u) { chain = chain.then(function () { return A.page(u).then(function (p) { out["=" + u] = p; }, function () {}); }); });
    return chain.then(function () { return out; });
  }

  var MAP = { PASS: "pass", PARTIAL: "partial", FAIL: "fail", INCONCLUSIVE: "unverified" };
  GEO.CRW = { VERSION: VERSION, utilPage: utilPage, TIER_LABEL: TIER_LABEL, discover: discover, promoteByPrompts: promoteByPrompts, evaluate: evaluate, canonTargets: canonTargets, statusFor: function (r) { return MAP[r.result_status] || null; }, key: key };
})();
