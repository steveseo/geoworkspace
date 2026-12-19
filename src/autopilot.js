/* Trợ lý vận hành (autopilot-1.0, 27/11/2026) — phần logic thuần (không đụng giao diện, không ghi dữ liệu).
   app.js gọi: GEO.Autopilot.cfg(meta) → cấu hình; due(cfg, state, ctx) → danh sách việc đến hạn;
   planIssues(...) → việc Action Plan cần tạo, đóng, mở lại.
   Nguyên tắc: chỉ chạy khi ứng dụng đang mở; mọi giới hạn an toàn của quét (robots.txt, tự giảm tốc, tự dừng) giữ nguyên;
   không ghi đè kết luận người dùng; việc người dùng tự tạo không bị xóa; mọi thứ máy làm ghi nhật ký. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var VERSION = "autopilot-1.0";
  var DEF = {
    on: false,
    crw: true,              /* kiểm tra Crawlability (theo số ngày ở crw_auto_days) */
    crawlDays: 7,           /* quét toàn site mỗi N ngày (0 = tắt) */
    crawlDepth: "fast",     /* fast | deep (deep cần tiện ích, mở cửa sổ quét thu nhỏ) */
    crawlLimit: 300,        /* số trang tối đa mỗi lần quét tự động */
    psiDays: 7,             /* PageSpeed mỗi N ngày (0 = tắt; cần API key) */
    psiMax: 5,              /* số trang tối đa mỗi lần PageSpeed */
    issues: true,           /* tự tạo việc từ tiêu chí Fail/Partial */
    closeIssues: true,      /* tự đóng việc khi kiểm tra lại ra Pass; tự mở lại khi lỗi quay lại */
    gemini: false,          /* tự chạy nhóm prompt đến hạn (Gemini) */
    gemWeekly: 20,          /* tối đa số lượt Gemini mỗi 7 ngày */
    gscDays: 7,             /* SEO A–Z 1e: lấy Search Console mỗi N ngày (0 = tắt); chỉ khi đã đăng nhập trong phiên */
    ga4Days: 7,             /* SEO A–Z 1e: lấy GA4 mỗi N ngày (0 = tắt) */
    /* 15/12/2026: lịch chạy. cycle = theo số ngày của từng việc (như cũ);
       weekday = chỉ chạy vào các thứ đã chọn (0 = Chủ nhật … 6 = Thứ Bảy);
       monthday = chỉ chạy vào các ngày đã chọn trong tháng (ngày lớn hơn số ngày của tháng → chạy ngày cuối tháng).
       Theo lịch: việc đang bật chạy một lần trong ngày đã chọn; Tắt vẫn là tắt. Đồng bộ Action Plan không theo lịch. */
    seoWatch: true,         /* 15/12/2026: tạo việc khi truy vấn tụt hạng (docs/TU-DONG-SEO-TUAN.md) */
    strikeQueue: true,      /* 15/12/2026: tạo việc cho 5 truy vấn sắp lên top */
    when: "cycle",
    wdays: [1],
    mdays: [1]
  };
  function uniq(a, lo, hi) { var o = []; (Array.isArray(a) ? a : []).forEach(function (v) { v = +v; if (Number.isInteger(v) && v >= lo && v <= hi && o.indexOf(v) < 0) o.push(v); }); return o.sort(function (x, y) { return x - y; }); }
  function dayKey(t) { var d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function onSchedule(c, now) {
    var d = new Date(now);
    if (c.when === "weekday") return c.wdays.indexOf(d.getDay()) >= 0;
    if (c.when === "monthday") { var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return c.mdays.some(function (m) { return Math.min(m, last) === d.getDate(); }); }
    return true;
  }
  function ranToday(iso, now) { if (!iso) return false; var t = Date.parse(iso); return !isNaN(t) && dayKey(t) === dayKey(now); }
  function cfg(meta) {
    var c = Object.assign({}, DEF, (meta && meta.autopilot) || {});
    c.crawlDays = Math.max(0, +c.crawlDays || 0); c.psiDays = Math.max(0, +c.psiDays || 0);
    c.crawlLimit = Math.min(2000, Math.max(20, +c.crawlLimit || DEF.crawlLimit)); c.psiMax = Math.min(10, Math.max(1, +c.psiMax || DEF.psiMax));
    c.gemWeekly = Math.min(200, Math.max(0, +c.gemWeekly || 0));
    c.gscDays = Math.max(0, c.gscDays == null ? 7 : +c.gscDays || 0); c.ga4Days = Math.max(0, c.ga4Days == null ? 7 : +c.ga4Days || 0);
    if (c.crawlDepth !== "deep") c.crawlDepth = "fast";
    if (["cycle", "weekday", "monthday"].indexOf(c.when) < 0) c.when = "cycle";
    c.wdays = uniq(c.wdays, 0, 6); if (!c.wdays.length) c.wdays = [1];
    c.mdays = uniq(c.mdays, 1, 31); if (!c.mdays.length) c.mdays = [1];
    return c;
  }
  function olderThan(iso, days, now) { if (!days) return false; if (!iso) return true; var t = Date.parse(iso); return isNaN(t) || (now - t) >= days * 864e5; }

  /* state = app_meta.autopilot_state { lastCrawl, lastPsi, gemUsed:[{at,n}], log:[...] }
     ctx = { now, crwLast, crwDays, hasLoader, hasPsiKey, hasGemKey, dueGroups, crawlRunning, readonly } */
  function due(c, state, ctx) {
    var s = state || {}, now = ctx.now || Date.now(), out = [];
    if (!c.on || ctx.readonly) return out;
    if (c.when !== "cycle") { /* theo lịch: chỉ ngày đã chọn, mỗi việc một lần trong ngày */
      if (onSchedule(c, now)) {
        if (c.gscDays && ctx.gscReady && !ranToday(s.lastGsc, now)) out.push("gsc");
        if (c.ga4Days && ctx.ga4Ready && !ranToday(s.lastGa4, now)) out.push("ga4");
        if (c.crw && ctx.hasLoader && ctx.crwDays && !ranToday(ctx.crwLast, now)) out.push("crw");
        if (c.crawlDays && ctx.hasLoader && !ranToday(s.lastCrawl, now)) out.push("crawl");
        if (c.psiDays && ctx.hasPsiKey && !ranToday(s.lastPsi, now)) out.push("psi");
        if (c.gemini && ctx.hasGemKey && (ctx.dueGroups || 0) > 0 && gemLeft(c, s, now) > 0) out.push("gemini");
      }
      if (c.issues || c.closeIssues) out.push("issues");
      return out;
    }
    /* 1e: nguồn số liệu trước (F1, F2), rồi quét. Đến hạn khi quá số ngày hoặc còn kỳ lưới chưa lấy (bù kỳ lỡ) */
    if (c.gscDays && ctx.gscReady && (olderThan(s.lastGsc, c.gscDays, now) || ctx.gscMissing > 0)) out.push("gsc");
    if (c.ga4Days && ctx.ga4Ready && (olderThan(s.lastGa4, c.ga4Days, now) || ctx.ga4Missing > 0)) out.push("ga4");
    if (c.crw && ctx.hasLoader && ctx.crwDays && olderThan(ctx.crwLast, ctx.crwDays, now)) out.push("crw");
    if (c.crawlDays && ctx.hasLoader && olderThan(s.lastCrawl, c.crawlDays, now)) out.push("crawl");
    if (c.psiDays && ctx.hasPsiKey && olderThan(s.lastPsi, c.psiDays, now)) out.push("psi");
    if (c.gemini && ctx.hasGemKey && (ctx.dueGroups || 0) > 0 && gemLeft(c, s, now) > 0) out.push("gemini");
    if (c.issues || c.closeIssues) out.push("issues");
    return out;
  }
  function gemLeft(c, s, now) {
    var used = ((s && s.gemUsed) || []).filter(function (x) { return (now - Date.parse(x.at)) < 7 * 864e5; }).reduce(function (a, x) { return a + (x.n || 0); }, 0);
    return Math.max(0, c.gemWeekly - used);
  }

  /* Kế hoạch Action Plan.
     criteria: [{code,title,level,priority,fix}]; fmap: {code: finding}; issues: tất cả việc (cả đã xóa);
     opts: { issues, closeIssues, capPriority(level, priority) }
     → { create:[data], close:[{id, patch}], reopen:[{id, patch}] } */
  function planIssues(criteria, fmap, issues, opts) {
    var live = (issues || []).filter(function (i) { return !i.deleted_at; });
    var byF = {}; live.forEach(function (i) { if (i.finding_id) (byF[i.finding_id] = byF[i.finding_id] || []).push(i); });
    var create = [], close = [], reopen = [], at = new Date().toISOString();
    (criteria || []).forEach(function (c) {
      var f = fmap[c.code]; if (!f) return;
      var has = byF[f.id] || [];
      var bad = f.status === "fail" || f.status === "partial";
      if (bad && c.level !== "H") {
        if (!has.length) {
          if (opts.issues) create.push({ title: c.code + " · " + c.title, finding_id: f.id, source_type: "finding", solution: c.fix || "", priority: opts.capPriority ? opts.capPriority(c.level, c.priority) : c.priority,
            impact: f.impact || "", description: (f.status === "fail" ? "Fail" : "Partial") + (f.assessed_by === "system" ? " (hệ thống đánh giá" + (f.algorithm ? ", " + f.algorithm : "") + ")" : " (bạn chấm)") + ". " + (f.note || ""), created_by: "system" });
        } else if (opts.closeIssues) {
          has.forEach(function (i) { if (i.status === "done" && i.closed_by === "system") reopen.push({ id: i.id, patch: { status: "open", closed_by: null, recheck_result: "Lỗi xuất hiện lại (" + f.status + ")", recheck_at: at } }); });
        }
      }
      if (f.status === "pass" && opts.closeIssues) {
        has.forEach(function (i) { if (i.status !== "done") close.push({ id: i.id, patch: { status: "done", closed_by: "system", recheck_result: "Pass khi kiểm tra lại" + (f.assessed_by === "system" ? " (hệ thống" + (f.algorithm ? ", " + f.algorithm : "") + ")" : " (bạn chấm)"), recheck_at: at } }); });
      }
    });
    return { create: create, close: close, reopen: reopen };
  }

  /* 15/12/2026: bản tin tuần, tụt hạng, hàng đợi sắp lên top (docs/TU-DONG-SEO-TUAN.md).
     snaps = app_meta.webm.snaps (mới nhất đầu tiên), mỗi lần lấy { at, tot:{c,i}, queries:[{k,c,i,p}] } */
  function totOf(s) { var t = s && s.tot || {}; if (t.c != null || t.i != null) return [+t.c || 0, +t.i || 0]; var q = (s && s.queries) || []; return [q.reduce(function (a, r) { return a + (r.c || 0); }, 0), q.reduce(function (a, r) { return a + (r.i || 0); }, 0)]; }
  function seoDigest(snaps) {
    var list = (snaps || []).filter(function (s) { return s && s.at; }), cur = list[0];
    var out = { at: cur ? cur.at : null, prevAt: null, clicks: null, impr: null, newTop10: [], drops: [], queue: [] };
    if (!cur) return out;
    var cq = cur.queries || [];
    out.queue = cq.filter(function (r) { return r.p >= 4 && r.p <= 15; }).sort(function (a, b) { return (b.i || 0) - (a.i || 0); }).slice(0, 5).map(function (r) { return { k: r.k, p: r.p, i: r.i || 0, c: r.c || 0 }; });
    var prev = list.filter(function (s) { return cur.at - s.at >= 6 * 864e5; })[0];
    if (!prev) return out;
    var a = totOf(cur), b = totOf(prev); out.prevAt = prev.at; out.clicks = [a[0], b[0]]; out.impr = [a[1], b[1]];
    var pm = {}; (prev.queries || []).forEach(function (r) { pm[r.k] = r; });
    out.newTop10 = cq.filter(function (r) { var o = pm[r.k]; return r.p && r.p <= 10 && (!o || !o.p || o.p > 10); }).map(function (r) { return { k: r.k, p: r.p, from: pm[r.k] ? pm[r.k].p : null }; });
    var cm = {}; cq.forEach(function (r) { cm[r.k] = r; });
    out.drops = (prev.queries || []).filter(function (o) { return (o.c || 0) >= 10; }).map(function (o) {
      var n = cm[o.k] || { c: 0, p: null };
      if ((n.c || 0) <= o.c * 0.7) return { k: o.k, kind: "clicks", from: o.c, to: n.c || 0, lost: o.c - (n.c || 0) };
      if (o.p && o.p <= 20 && n.p && n.p - o.p >= 3) return { k: o.k, kind: "pos", from: o.p, to: n.p, lost: o.c - (n.c || 0) };
      return null;
    }).filter(Boolean).sort(function (x, y) { return y.lost - x.lost; }).slice(0, 10);
    return out;
  }
  function planSeoIssues(d, issues, c) {
    var open = {}; (issues || []).forEach(function (i) { if (!i.deleted_at && i.status !== "done") open[i.title] = 1; });
    var out = [], add = function (x) { if (!open[x.title]) { open[x.title] = 1; out.push(x); } };
    if (c.seoWatch !== false) (d.drops || []).slice(0, 5).forEach(function (x) {
      add({ title: "Tụt hạng: " + x.k, priority: "High", impact: "High", source_type: "autopilot", created_by: "system",
        description: x.kind === "clicks" ? "Clicks giảm từ " + x.from + " xuống " + x.to + " so với lần lấy Search Console trước." : "Vị trí trung bình tụt từ " + x.from + " xuống " + x.to + ".",
        solution: "Mở Search Console xem trang nào đang xếp hạng cho truy vấn này; kiểm tra nội dung đối thủ mới lên, title/H1, trang có bị đổi hay lỗi không." });
    });
    if (c.strikeQueue !== false) (d.queue || []).forEach(function (x) {
      add({ title: "Sắp lên top: " + x.k, priority: "Med", impact: "Med", source_type: "autopilot", created_by: "system",
        description: "Vị trí " + (+x.p).toFixed(1) + ", " + x.i + " lượt hiển thị. Đẩy vào top 3 sẽ tăng clicks rõ rệt.",
        solution: "Đưa truy vấn vào title và H1 của trang đang xếp hạng, bổ sung đoạn trả lời trực tiếp, thêm 2–3 liên kết nội bộ từ trang liên quan." });
    });
    return out;
  }
  /* Nhật ký: giữ 30 lần chạy gần nhất */
  function pushLog(state, entry) {
    var s = Object.assign({}, state || {}); s.log = [entry].concat(s.log || []).slice(0, 30); return s;
  }

  GEO.Autopilot = { VERSION: VERSION, DEF: DEF, cfg: cfg, due: due, gemLeft: gemLeft, planIssues: planIssues, seoDigest: seoDigest, planSeoIssues: planSeoIssues, pushLog: pushLog, _olderThan: olderThan };
})();
