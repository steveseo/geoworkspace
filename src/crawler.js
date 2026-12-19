/* Quét toàn site: trình duyệt điều phối hàng đợi, máy quét Cloudflare tải và phân tích từng trang.
   Kết quả từng trang lưu trong kho kỹ thuật crawl_pages (không vào file sao lưu; quét lại được).
   Ba chế độ: quick (tối đa N trang), group (N trang mỗi nhóm URL), full (không giới hạn).
   Tiến độ lưu liên tục: đóng tab thì lần sau quét tiếp từ chỗ dừng. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var R = GEO.Repo;
  var SKIP_EXT = /\.(jpe?g|png|gif|webp|svg|ico|pdf|zip|rar|7z|mp4|mp3|avi|mov|css|js|json|xml|txt|docx?|xlsx?|pptx?|woff2?|ttf|eot)(\?|$)/i;
  var MODE_LABEL = { quick: "Nhanh", group: "Theo nhóm trang", full: "Toàn bộ", important: "Trang quan trọng (CRW)" };
  /* Kiểu quét (19/11/2026):
     - Fast Crawl: chỉ đọc HTML gốc; tổng hợp SEO kỹ thuật, liên kết, khả năng lập chỉ mục (Indexability).
     - Deep Crawl: render JavaScript (tiện ích mở trang trong tab ẩn); tổng hợp thêm nội dung, Schema, cấu trúc trang.
     Lần quét cũ (chưa có trường depth) được coi là Deep để giữ nguyên kết quả như trước. */
  var DEPTH_LABEL = { fast: "Fast Crawl", deep: "Deep Crawl" };
  var DEPTH_DESC = { fast: "Quét HTML, SEO Technical, liên kết, Indexability", deep: "Render JavaScript, phân tích nội dung, Schema và cấu trúc trang" };
  /* Tiêu chí chỉ tổng hợp ở Deep Crawl (nội dung, Schema, cấu trúc trang, thực thể) */
  var DEEP_CODES = { "ACC-01": 1, "SD-01": 1, "SD-03": 1, "SD-04": 1, "SD-05": 1, "ORG-03": 1, "QLT-01": 1, "QLT-03": 1, "STR-03": 1, "STR-04": 1, "EEA-01": 1, "INT-01": 1, "INT-02": 1, "LOC-01": 1 };
  function depthOf(s) { return s && s.depth === "fast" ? "fast" : "deep"; }
  var st = null, known = null, running = false, listeners = [], stopFlag = false;

  function emit() { listeners.forEach(function (f) { f(st); }); }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { return ""; } }
  function norm(u) { try { var x = new URL(u); x.hash = ""; return x.href; } catch (e) { return null; } }
  /* Khóa so sánh URL: bỏ www, bỏ dấu / cuối (giống bộ CRW) để không báo nhầm canonical khác chỉ vì cách viết */
  function ckey(u, base) { try { var x = new URL(u, base); return x.protocol + "//" + x.hostname.replace(/^www\./, "") + (x.pathname.replace(/\/+$/, "") || "/") + x.search; } catch (e) { return u; } }
  function groupOf(u) { try { var p = new URL(u).pathname.split("/").filter(Boolean); return p.length > 1 ? "/" + p[0] + "/" : "/"; } catch (e) { return "/"; } }
  function pathAllowed(rules, path) {
    var best = null;
    (rules || []).forEach(function (r) {
      if (r.path === "") return;
      var re = new RegExp("^" + r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
      if (re.test(path)) { var len = r.path.length; if (!best || len > best.len || (len === best.len && r.allow)) best = { len: len, allow: r.allow }; }
    });
    return best ? best.allow : true;
  }
  var A = null, loaderName = null;
  var rawLoad = null, rWait = {}; /* thời gian chờ tới lượt render của từng URL */
  /* 12/12/2026 (docs/QUET-NHANH.md): lượt render JavaScript (tab ẩn) đi lần lượt qua hàng đợi riêng; lượt tải HTML gốc được chạy song song */
  function useLoader(l) {
    var q = Promise.resolve();
    var load2 = function (u, o) { if (!(o && o.render)) return l.load(u, o); var tq = Date.now(); var p = q.then(function () { rWait[u] = Date.now() - tq; return l.load(u, o); }); q = p.catch(function () { }); return p; };
    rWait = {};
    A = GEO.Analyzer.make(load2); rawLoad = l.load; loaderName = l.name;
  }
  function saveState() { return R.setMeta("crawl_state", st); }

  /* Khóa chống trùng (17/11/2026): bỏ www, dấu / cuối, tham số theo dõi (utm_, fbclid, gclid…), sắp xếp tham số;
     /collections/x/products/y (Shopify, Haravan) quy về /products/y. Chỉ gom khi chắc chắn là cùng một trang. */
  /* 02/12/2026: thêm "variant" — /products/x?variant=123 (Shopify, Haravan) là cùng một trang sản phẩm */
  var TRACK = /^(utm_[a-z]+|fbclid|gclid|gbraid|wbraid|msclkid|zarsrc|_ga|ref|mc_[a-z]+|variant)$/i;
  function dupKey(u) {
    try {
      var x = new URL(u), path = x.pathname.replace(/\/collections\/[^\/]+\/products\//i, "/products/").replace(/\/+$/, "") || "/";
      var ps = []; x.searchParams.forEach(function (v, k) { if (!TRACK.test(k)) ps.push(k + "=" + v); }); ps.sort();
      return x.hostname.replace(/^www\./, "").toLowerCase() + path + (ps.length ? "?" + ps.join("&") : "");
    } catch (e) { return u; }
  }
  var dupIdx = null;
  /* Quyết định một URL mới được quét hay chỉ ghi nhận (skipped) theo chế độ */
  function decide(url, source, depth) {
    if (known[url]) return null;
    if (!dupIdx) { dupIdx = {}; Object.keys(known).forEach(function (k) { dupIdx[dupKey(k)] = k; }); }
    var dk = dupKey(url);
    if (dupIdx[dk] && dupIdx[dk] !== url) { st.dups = (st.dups || 0) + 1; if ((st.dupList = st.dupList || []).length < 50) st.dupList.push([url, dupIdx[dk]]); return null; }
    dupIdx[dk] = url;
    var rec = { url: url, source: source, depth: depth, group: groupOf(url), state: "queued", seq: st.seq++, discovered_at: new Date().toISOString() };
    if (host(url) !== st.host) return null;
    if (SKIP_EXT.test(url)) return null;
    if (st.mode === "important" && source === "link") return null; /* chế độ CRW: chỉ quét danh sách trang quan trọng */
    if (source !== "sitemap" && source !== "root" && source !== "seed" && /\?/.test(url) && st.mode !== "full") rec.state = "skipped";
    else if (!pathAllowed(st.robotsRules, (function (x) { return x.pathname + x.search; })(new URL(url)))) rec.state = "blocked";
    else if (st.mode === "quick" && st.selected >= st.limit) rec.state = "skipped";
    else if (st.mode === "group") { var n = st.groupCount[rec.group] || 0; if (n >= st.perGroup) rec.state = "skipped"; else st.groupCount[rec.group] = n + 1; }
    if (rec.state === "queued") st.selected++;
    known[url] = rec; st.known++;
    return rec;
  }

  var C = {
    MODE_LABEL: MODE_LABEL,
    DEPTH_LABEL: DEPTH_LABEL,
    DEPTH_DESC: DEPTH_DESC,
    DEEP_CODES: DEEP_CODES,
    depthOf: depthOf,
    state: function () { return st; },
    onChange: function (f) { listeners.push(f); },
    isRunning: function () { return running; },
    load: function () {
      return R.getMeta().then(function (m) { st = m.crawl_state || null; if (st && st.status === "running") st.status = "paused"; emit(); return st; });
    },
    /* Bắt đầu lần quét mới: xóa kết quả cũ, đọc sitemap, xếp hàng đợi */
    start: function (opts) {
      if (running) return Promise.resolve();
      var root = norm(opts.url);
      useLoader(opts.loader);
      st = { mode: opts.mode, depth: opts.depth === "fast" ? "fast" : "deep", renderMissing: opts.depth === "deep" && !opts.render, limit: opts.limit || 500, perGroup: opts.perGroup || 30, render: !!opts.render, provider: loaderName, root: root, host: host(root), startedAt: new Date().toISOString(), finishedAt: null,
        status: "preparing", seq: 0, selected: 0, known: 0, done: 0, errors: 0, blocked: 0, groupCount: {}, sitemap: null, robotsRules: [], crawlDelay: null, message: "",
        pace: opts.pace === "fast" ? "fast" : opts.pace === "balanced" ? "balanced" : "safe", dups: 0, dupList: [], avgMs: null, live: { noH1: 0, noTitle: 0, noindex: 0, e4: 0, e5: 0, slow: 0, ok: 0 } };
      if (opts.seeds && opts.mode === "full") st.crw = true; /* 11/12/2026: lần quét gộp CRW + toàn site (docs/GOP-QUET.md) */
      known = {}; dupIdx = {}; emit();
      /* Giữ ảnh chụp gọn của lần quét trước để so sánh (thuật toán 6) */
      return R.crawlGetAll().then(function (old) {
        var snap = GEO.Algo ? GEO.Algo.crawlSnapshot(old) : {};
        var prevAt = (opts.prevState && (opts.prevState.finishedAt || opts.prevState.startedAt)) || null;
        return Object.keys(snap).length ? R.setMeta("crawl_prev", { at: prevAt, mode: opts.prevState && opts.prevState.mode, snap: snap }) : null;
      }).then(function () { return R.crawlClear(); }).then(function () {
        /* llms.txt: chỉ ghi nhận có hay không (Giả thuyết, không tính điểm) */
        try { Promise.resolve(rawLoad(root.replace(/\/$/, "") + "/llms.txt", {})).then(function (r) { if (!st) return; var ok = r && r.status === 200 && r.text && !/<html/i.test(r.text.slice(0, 500)); st.llms = { found: !!ok, at: new Date().toISOString() }; saveState(); }).catch(function () {}); } catch (e) { /* bỏ qua */ }
        if (opts.seeds) {
          /* Danh sách trang quan trọng đã xác định sẵn (bộ CRW): không đọc lại sitemap */
          st.robotsRules = opts.robotsRules || []; st.crawlDelay = opts.crawlDelay || null; st.sitemap = opts.sitemapInfo || null; st.status = "paused";
          var recs = [];
          opts.seeds.forEach(function (sd) { var n = norm(sd.url); if (!n) return; var r = decide(n, "seed", sd.tier || 3); if (r) { r.tier = sd.tier; r.sources = sd.sources; r.inSitemap = sd.sources.indexOf("sitemap") >= 0; if (sd.smUrl) r.smUrl = sd.smUrl; recs.push(r); } });
          return R.crawlPut(recs).then(saveState).then(function () { emit(); return C.resume(); }).then(function () { return null; });
        }
        return A.sitemap(root, { extra: GEO.smExtraOf ? GEO.smExtraOf() : [] }); /* 11/12/2026: sitemap riêng của dự án */
      }).then(function (sm) {
        if (sm === null) return;
        if (sm.error) throw Object.assign(new Error(sm.error), { userMessage: sm.error });
        st.robotsRules = sm.robotsRules || []; st.crawlDelay = sm.crawlDelay;
        st.sitemap = { declared: sm.declared, declaredUrls: sm.declaredUrls || [], declaredBroken: !!sm.declaredBroken, fallbackUsed: !!sm.fallbackUsed, files: sm.files, count: (sm.urls || []).length, truncated: sm.truncated, urls: null };
        var recs = [];
        var r0 = decide(root, "root", 0); if (r0) recs.push(r0);
        /* 04/12/2026: quét trang danh mục và trang tĩnh trước, sản phẩm sau (sitemap Haravan/Shopify liệt kê sản phẩm trước, danh mục cuối;
           quét dừng giữa chừng thì thiếu hết danh mục). Trong cùng nhóm giữ thứ tự sitemap. */
        function smRank(u) { var p = String(u).toLowerCase(); return /\/(collections?|danh-muc|danh-muc-san-pham|product-category|categor(y|ies))(\/|$)/.test(p) && !/\/products?\//.test(p) ? 0 : /\/(products?|san-pham)\/[^/]+/.test(p) ? 2 : 1; }
        var smList = (sm.urls || []).map(function (u, i) { return { u: u, i: i, k: smRank(u) }; }).sort(function (a, b) { return a.k - b.k || a.i - b.i; }).map(function (x) { return x.u; });
        smList.forEach(function (u) { var n = norm(u); if (!n) return; var r = decide(n, "sitemap", 9); if (r) { r.inSitemap = true; recs.push(r); } else if (known[n]) known[n].inSitemap = true; });
        if (r0 && (sm.urls || []).some(function (u) { return norm(u) === root; })) r0.inSitemap = true;
        st.status = "paused";
        return R.crawlPut(recs).then(saveState).then(function () { emit(); return C.resume(); });
      }).catch(function (e) { st.status = "error"; st.message = e.userMessage || (e.network ? "Không kết nối được máy quét." : String(e.message || e)); emit(); saveState(); throw e; });
    },
    resume: function (loader) {
      if (running || !st || st.status === "done") return Promise.resolve();
      if (loader) useLoader(loader);
      if (!A) { st.message = "Chưa có nguồn tải trang."; emit(); return Promise.resolve(); }
      st.provider = loaderName;
      stopFlag = false; running = true; st.status = "running"; st.message = ""; emit();
      var ready = known ? Promise.resolve() : R.crawlGetAll().then(function (rows) { known = {}; dupIdx = null; rows.forEach(function (r) { known[r.url] = r; }); });
      /* Nhịp quét (cập nhật 19/11/2026, bản 0.29.0):
         - An toàn: 1 trang mỗi lần, cách nhau tối thiểu 0,7 giây.  Cân bằng: 1 trang, 0,4 giây.
         - Nhanh: tối đa 2 trang cùng lúc, mỗi lượt gửi cách nhau tối thiểu 0,35 giây (≤ khoảng 3 trang/giây).
           Tự về 1 trang khi: robots.txt có Crawl-delay, đang render JavaScript (Deep Crawl qua tiện ích),
           máy chủ chậm (> 6 giây) hoặc trả 403/429/503.
         Luôn tôn trọng robots.txt và Crawl-delay; 3 lần 403/429/503 liên tiếp thì tự tạm dừng. */
      var cd = (st.crawlDelay || 0) * 1000;
      var base = Math.max(window.GEO_TEST_DELAY != null ? window.GEO_TEST_DELAY : (st.pace === "fast" ? 350 : st.pace === "balanced" ? 400 : 700), cd);
      var delay = base, consecutiveErr = 0, blockStreak = 0, lastStart = 0, active = 0;
      /* 02/12/2026: Nhanh — bắt đầu 2 trang cùng lúc, tự tăng tới 4 khi máy chủ phản hồi nhanh (TB < 1,5 giây) và không có lỗi;
         Cân bằng — tới 2. Có render JavaScript (tab ẩn) vẫn 1 trang/lần. Mọi tín hiệu chậm/chặn đưa về 1 như cũ. */
      var maxPar = cd ? 1 : /* 12/12/2026: render đã đi hàng đợi riêng nên không còn ép 1 trang */ st.pace === "fast" ? 4 : st.pace === "balanced" ? 2 : 1, par = st.pace === "fast" ? Math.min(maxPar, 2) : 1, calmStreak = 0;
      st.live = st.live || { noH1: 0, noTitle: 0, noindex: 0, e4: 0, e5: 0, slow: 0, ok: 0 };
      /* Hàng đợi theo độ sâu (thay cho việc lọc và sắp xếp lại toàn bộ danh sách sau mỗi trang) */
      var buckets = {}, depths = [];
      function enqueue(r) { var d = r.depth || 0; if (!buckets[d]) { buckets[d] = []; depths.push(d); depths.sort(function (x, y) { return x - y; }); } buckets[d].push(r); }
      function take() {
        for (var i = 0; i < depths.length; i++) { var b = buckets[depths[i]]; while (b.length) { var r = b.shift(); if (r.state === "queued" && !r._taken) { r._taken = true; return r; } } }
        return null;
      }
      function hasQueued() { for (var i = 0; i < depths.length; i++) if (buckets[depths[i]].some(function (r) { return r.state === "queued" && !r._taken; })) return true; return false; }
      function clean(r) { var c = {}; Object.keys(r).forEach(function (k) { if (k !== "_taken") c[k] = r[k]; }); return c; }
      function crawlOne(rec) {
        var t0 = Date.now(); lastStart = t0;
        /* judge-1.1: trang chủ lấy thêm liên kết menu/chân trang (LNK-05) */
        var isRoot = ckey(rec.url) === ckey(st.root);
        /* 02/12/2026: Deep thông minh — chỉ render khi cần; trang chủ và trang Cốt lõi (tier 1) luôn render */
        var smartOn = st.render && st.smartRender !== false; st.rd = st.rd || {};
        var rdN = smartOn && !(isRoot || rec.tier === 1) ? GEO.Algo.rdNext(st.rd, rec.group || "") : "render"; /* "check": trang kiểm tra lại của nhóm đã bỏ render */
        return A.page(rec.url, { render: st.render, smart: smartOn, force: isRoot || rec.tier === 1 || rdN === "check", links: isRoot, skipGroup: rdN === "skip" }).then(function (res) {
          if (st.render && res) { if (res.renderSkipped) st.renderSkipped = (st.renderSkipped || 0) + 1; else if (res.rendered) st.renderedN = (st.renderedN || 0) + 1; }
          if (smartOn && res && res.rdRaw && res.rdRen && !(isRoot || rec.tier === 1)) GEO.Algo.rdLearn(st.rd, rec.group || "", GEO.Algo.rdSame(res.rdRaw, res.rdRen));
          consecutiveErr = 0;
          rec.result = res; rec.crawled_at = new Date().toISOString();
          /* bản sửa 12/12/2026: chỉ tính thời gian tải HTML gốc (không tính chờ tới lượt render) */
          var ms = res && res.rawMs != null ? res.rawMs : Math.max(0, Date.now() - t0 - (rWait[rec.url] || 0)); delete rWait[rec.url]; st.avgMs = st.avgMs == null ? ms : Math.round(st.avgMs * 0.8 + ms * 0.2);
          if (res && typeof res === "object") res.ms = ms; /* judge-1.0 (PRF-04): thời gian phản hồi từng trang */
          var code = res.finalStatus || res.status, L = st.live;
          if ([403, 429, 503].indexOf(code) >= 0) { blockStreak++; par = 1; calmStreak = 0; delay = Math.min(delay * 2, 15000); }
          else {
            blockStreak = 0;
            if (ms > 6000) { par = 1; calmStreak = 0; delay = Math.min(Math.max(delay, base) * 1.5, 8000); }
            else { delay = Math.max(base, Math.round(delay * 0.85)); if (++calmStreak >= 15 && par < maxPar && delay === base && (st.avgMs || 0) < 1500) { par++; calmStreak = 0; } }
          }
          if (blockStreak >= 3) { stopFlag = true; st.message = "Website trả 403/429/503 liên tiếp (có thể đang chặn công cụ hoặc quá tải). Đã tạm dừng để an toàn: chờ 15–30 phút rồi bấm Tiếp tục, hoặc mở thử website bằng trình duyệt."; }
          if (code >= 500) L.e5++; else if (code >= 400) L.e4++;
          else if (code === 200 && res.title !== undefined) { L.ok++; if (!res.h1) L.noH1++; if (!res.title) L.noTitle++; if (res.noindex) L.noindex++; }
          if (ms > 5000) L.slow++;
          if (res.blocked) { rec.state = "blocked"; st.blocked++; } else if (res.error) { rec.state = "error"; st.errors++; } else { rec.state = "done"; st.done++; }
          var adds = [clean(rec)];
          (res.links || []).forEach(function (l) { var n = norm(l); if (!n) return; var r = decide(n, "link", rec.depth + 1 > 8 ? 8 : rec.depth + 1); if (r) { adds.push(r); if (r.state === "queued") enqueue(r); } });
          return R.crawlPut(adds).then(function () { if ((st.done + st.errors) % 10 === 0) return saveState(); });
        }, function (e) {
          if (e.limit || e.fatal) { stopFlag = true; st.message = (e.userMessage || "Máy quét báo hết hạn mức hoặc quá tải.") + " Đã tạm dừng."; rec._taken = false; return; }
          consecutiveErr++; par = 1;
          if (consecutiveErr >= 5) { stopFlag = true; st.message = "Không kết nối được máy quét 5 lần liên tiếp. Đã tạm dừng."; rec._taken = false; return; }
          rec.state = "error"; rec.result = { url: rec.url, error: "Không kết nối được máy quét" }; st.errors++;
          return R.crawlPut([clean(rec)]);
        }).then(function () { emit(); });
      }
      var finish;
      var allDone = new Promise(function (r) { finish = r; });
      function pump() {
        if (stopFlag) { if (!active) { running = false; st.status = "paused"; emit(); saveState().then(finish, finish); } return; }
        while (active < par) {
          var wait = Math.max(0, lastStart + (active ? Math.max(base, Math.round(delay / maxPar)) : delay) - Date.now());
          if (wait > 0) { setTimeout(pump, wait); return; }
          var rec = take();
          if (!rec) {
            if (!active) { running = false; st.status = "done"; st.finishedAt = new Date().toISOString(); emit(); saveState().then(finish, finish); }
            return;
          }
          active++;
          crawlOne(rec).catch(function (e) { stopFlag = true; st.message = "Lỗi khi quét: " + (e.message || e); }).then(function () { active--; pump(); });
        }
      }
      function next() {
        Object.keys(known).map(function (k) { return known[k]; }).filter(function (r) { return r.state === "queued"; }).sort(function (a, b) { return a.depth - b.depth || a.seq - b.seq; }).forEach(enqueue);
        pump();
        return allDone;
      }
      return ready.then(next).catch(function (e) { running = false; st.status = "paused"; st.message = "Lỗi khi quét: " + (e.message || e); emit(); saveState(); });
    },
    pause: function () { stopFlag = true; },
    clear: function () { stopFlag = true; st = null; known = null; return R.crawlClear().then(function () { return R.setMeta("crawl_state", null); }).then(emit); },
    rows: function () { return R.crawlGetAll(); },

    /* Tổng hợp kết quả thành gợi ý cho từng tiêu chí */
    aggregate: function (rows) {
      var s = st || {}, at = (s.finishedAt || new Date().toISOString()).slice(0, 10); /* 10/12/2026: chưa có trạng thái quét (dữ liệu nhập/khôi phục) thì không lỗi */
      var done = rows.filter(function (r) { return r.state === "done"; }), pages = done.map(function (r) { return r.result; });
      var knownN = rows.length, complete = s.status === "done" && s.mode === "full" && !rows.some(function (r) { return r.state === "skipped" || r.state === "queued"; });
      var scope = complete ? "site" : "sample";
      var dep = depthOf(s), deepZone = false;
      var cov = "Đã quét " + done.length + "/" + knownN + " URL đã biết (" + DEPTH_LABEL[dep] + ", " + MODE_LABEL[s.mode] + (s.mode === "quick" ? ", tối đa " + s.limit : s.mode === "group" ? ", " + s.perGroup + " trang/nhóm" : "") + (complete ? ", đã quét hết" : "") + ").";
      var out = [];
      function list(arr, f) { return arr.slice(0, 15).map(f).join("; ") + (arr.length > 15 ? "; … và " + (arr.length - 15) + " URL khác (xem sheet Data – Crawl Pages)" : ""); }
      function add(code, result, status, detail) {
        /* Fast Crawl: bỏ phần nội dung, Schema, cấu trúc trang (kể cả phân cấp tiêu đề của STR-01) */
        if (dep === "fast" && (DEEP_CODES[code] || (deepZone && code === "STR-01"))) return;
        out.push({ code: code, result: result, status: status, detail: detail + " " + cov, src: "crawl",
          evidence: { title: "Quét toàn site: " + code, source_type: "tool", url: s.root, reference: "", observed_at: at, content: detail + " " + cov, evidence_class: "direct", verification_status: "verified", scope: scope, valid_until: null } });
      }
      if (!pages.length) return out;
      var html = pages.filter(function (p) { return p.finalStatus === 200 && p.title !== undefined; });
      var sm = rows.filter(function (r) { return r.inSitemap; });
      // CRW-02
      var noidx = html.filter(function (p) { return p.noindex; }), noidxSm = noidx.filter(function (p) { var r = rows.filter(function (x) { return x.url === p.url; })[0]; return r && r.inSitemap; });
      /* 18/11/2026 (bảng kiểm độ chính xác): 1–2 trang noindex trong sitemap thường là trang chiến dịch theo mùa: chỉ "cần xem lại", không tự Fail */
      var smN = sm.length || 1, noidxMany = noidxSm.length >= 3 || noidxSm.length / smN > 0.02;
      add("CRW-02", noidxMany ? "fail" : noidx.length ? "info" : "pass", noidxMany ? "fail" : noidx.length ? null : "pass", noidx.length ? noidx.length + " trang có noindex" + (noidxSm.length ? ", trong đó " + noidxSm.length + " trang nằm trong sitemap: " + list(noidxSm, function (p) { return p.url; }) : " (không nằm trong sitemap, hãy xác nhận là chủ đích)") + "." + (noidx.length && !noidxMany ? " Số lượng ít, có thể là trang chiến dịch/khuyến mãi: cần xem lại, chưa kết luận Fail." : "") : "Không trang nào đã quét có noindex.");
      // CRW-03
      /* 02/12/2026: URL lỗi do máy quét (hết giờ, mất kết nối) không phải lỗi của trang — không tính vào CRW-03 */
      var smDone = sm.filter(function (r) { return r.state === "done" && r.result && !r.result.error; }).map(function (r) { return r.result; });
      function why3(p) {
        if (p.finalStatus !== 200) return "trả " + (p.finalStatus || p.status || "lỗi");
        if (p.hops > 0) return "chuyển hướng " + (p.chain || []).join("→");
        if (p.noindex) return "có noindex";
        if (p.canonical && ckey(p.canonical, p.finalUrl || p.url) !== ckey(p.finalUrl || p.url)) return "canonical trỏ sang " + p.canonical;
        return null;
      }
      var smBad = smDone.filter(function (p) { return !!why3(p); });
      if (s.sitemap && s.sitemap.count) add("CRW-03", smBad.length ? "fail" : "pass", smBad.length ? "partial" : (s.sitemap.declared ? "pass" : "partial"), "Sitemap có " + s.sitemap.count + " URL" + (s.sitemap.declared ? "" : " (chưa khai trong robots.txt)") + "; đã kiểm tra " + smDone.length + " URL: " + (smBad.length ? smBad.length + " URL không phải trang chính tắc trả 200 (lỗi, chuyển hướng, noindex hoặc canonical khác): " + list(smBad, function (p) { return p.url + " (" + why3(p) + ")"; }) : "đều là URL chính tắc trả 200") + ".");
      else add("CRW-03", "fail", "fail", "Không tìm thấy sitemap XML có URL.");
      // CRW-04 + LNK-04
      /* 02/12/2026: khóa liên kết dùng dupKey (bỏ www, dấu / cuối, ?variant, /collections/x/products/y → /products/y)
         — trước đây so nguyên văn nên gần hết trang sản phẩm Haravan/Shopify bị coi là mồ côi */
      var inl = {}; html.forEach(function (p) { var me = dupKey(p.url); (p.links || []).forEach(function (l) { var n = norm(l); if (!n) return; var k = dupKey(n); if (k !== me) (inl[k] = inl[k] || []).push(p.url); }); });
      function inOf(u) { return u ? inl[dupKey(u)] : null; }
      /* 17/11/2026: 403/429/503 thường là tường lửa hoặc chống bot chặn công cụ, không chắc là lỗi trang: tách riêng, không tự kết luận */
      var BLOCKISH = [403, 429, 503];
      /* 02/12/2026: CRW-04 là "trang QUAN TRỌNG trả 200" — chỉ tự kết luận trên URL trong sitemap, menu, trang chủ, hạt giống;
         URL lỗi chỉ gặp qua liên kết lẻ được báo riêng (LNK-04), không kéo CRW-04 thành Fail */
      var rowOf = {}; rows.forEach(function (r) { rowOf[r.url] = r; });
      function important(p) { var r = rowOf[p.url] || {}; return !!r.inSitemap || /^(seed|root|sitemap)$/.test(r.source || "") || r.depth === 0; }
      var blockedLike = pages.filter(function (p) { return BLOCKISH.indexOf(p.finalStatus) >= 0; });
      var badAll = pages.filter(function (p) { return p.finalStatus && p.finalStatus !== 200 && BLOCKISH.indexOf(p.finalStatus) < 0; });
      var badStatus = badAll.filter(important), badOther = badAll.filter(function (p) { return !important(p); }), longChain = pages.filter(function (p) { return p.hops > 1 && important(p); });
      add("CRW-04", badStatus.length || longChain.length ? "fail" : blockedLike.length || badOther.length ? "info" : "pass", badStatus.length || longChain.length ? "fail" : blockedLike.length || badOther.length ? null : "pass", (badOther.length ? badOther.length + " URL khác (chỉ gặp qua liên kết, không phải trang quan trọng) không trả 200 — xem LNK-04. " : "") + (badStatus.length ? badStatus.length + " trang quan trọng không trả 200: " + list(badStatus, function (p) { return p.url + " (" + p.finalStatus + ")"; }) + ". " : "") + (longChain.length ? longChain.length + " URL chuyển hướng nhiều bước: " + list(longChain, function (p) { return p.url + " (" + p.chain.join("→") + ")"; }) + ". " : "") + (!badStatus.length && !longChain.length ? "Mọi URL đã quét trả 200, không có chuỗi chuyển hướng nhiều bước." : "") + (blockedLike.length ? " " + blockedLike.length + " URL trả 403/429/503 (có thể do tường lửa chặn công cụ, cần mở thử bằng trình duyệt): " + list(blockedLike, function (p) { return p.url + " (" + p.finalStatus + ")"; }) + "." : ""));
      var broken = badAll.filter(function (p) { return p.finalStatus >= 400 && inOf(p.url); });
      add("LNK-04", broken.length ? "fail" : "pass", broken.length ? "fail" : "pass", broken.length ? broken.length + " URL lỗi đang được liên kết nội bộ: " + list(broken, function (p) { return p.url + " (" + p.finalStatus + ", từ " + inOf(p.url)[0] + ")"; }) + "." : "Không thấy liên kết nội bộ tới URL lỗi trong phần đã quét.");
      // CRW-07
      var noCanon = html.filter(function (p) { return !p.canonical; }), canonOther = html.filter(function (p) { return p.canonical && norm(p.canonical) && host(p.canonical) !== s.host; });
      add("CRW-07", canonOther.length ? "fail" : "info", canonOther.length ? "fail" : null, (canonOther.length ? canonOther.length + " trang có canonical trỏ sang tên miền khác: " + list(canonOther, function (p) { return p.url + " → " + p.canonical; }) + ". " : "") + noCanon.length + "/" + html.length + " trang không có thẻ canonical" + (noCanon.length ? ": " + list(noCanon, function (p) { return p.url; }) + ". Cần xem lại, đối chiếu thực tế." : ".") );
      // ACC-01, ACC-03, ACC-05
      var thin = html.filter(function (p) { return p.words < 80; });
      add("ACC-01", "info", null, thin.length + "/" + html.length + " trang có dưới 80 từ trong HTML trả về (có thể nội dung do JavaScript tạo ra hoặc trang mỏng)" + (thin.length ? ": " + list(thin, function (p) { return p.url + " (" + p.words + " từ)"; }) : "") + ".");
      var imgs = html.reduce(function (a, p) { return a + (p.imgs || 0); }, 0), noAlt = html.reduce(function (a, p) { return a + (p.imgNoAlt || 0); }, 0);
      /* 18/11/2026: dưới 10% ảnh thiếu alt chỉ là "cần xem lại" */
      add("ACC-03", noAlt && imgs && noAlt / imgs > 0.1 ? "fail" : "info", null, imgs ? noAlt + "/" + imgs + " ảnh thiếu thuộc tính alt" + (noAlt ? " (trang nhiều nhất: " + list(html.filter(function (p) { return p.imgNoAlt; }).sort(function (a, b) { return b.imgNoAlt - a.imgNoAlt; }), function (p) { return p.url + " (" + p.imgNoAlt + ")"; }) + ")" : "") + "." + (noAlt && noAlt / imgs <= 0.1 ? " Tỉ lệ " + (noAlt / imgs * 100).toFixed(1).replace(".", ",") + "%: cần xem lại, chưa đến mức Fail." : "") + " Bạn tự đánh giá ảnh nào chứa thông tin quan trọng." : "Không thấy thẻ img trong các trang đã quét.");
      var httpPages = html.filter(function (p) { return !p.https; }), mixed = html.filter(function (p) { return p.mixed; });
      add("ACC-05", httpPages.length || mixed.length ? "fail" : "pass", httpPages.length || mixed.length ? "fail" : "pass", (httpPages.length ? httpPages.length + " trang tải qua HTTP: " + list(httpPages, function (p) { return p.url; }) + ". " : "") + (mixed.length ? mixed.length + " trang dùng tài nguyên HTTP: " + list(mixed, function (p) { return p.url; }) + ". " : "") + (!httpPages.length && !mixed.length ? "Mọi trang đã quét dùng HTTPS, không thấy tài nguyên HTTP." : ""));
      // STR-01, STR-02
      var noH1 = html.filter(function (p) { return !p.h1; });
      /* 18/11/2026: thiếu H1 là cảnh báo cần xem lại; chỉ tự Fail khi trên 20% trang thiếu */
      var h1Many = noH1.length / (html.length || 1) > 0.2;
      add("STR-01", noH1.length ? (h1Many ? "fail" : "info") : "info", noH1.length && h1Many ? "fail" : null, noH1.length ? noH1.length + "/" + html.length + " trang không có H1: " + list(noH1, function (p) { return p.url; }) + "." + (h1Many ? "" : " Cảnh báo, cần xem lại.") : "Mọi trang đã quét có H1; bạn tự đánh giá phân cấp tiêu đề.");
      var noT = html.filter(function (p) { return !p.title; }), noD = html.filter(function (p) { return !p.description; });
      /* Trang phân trang / lọc (có ?query hoặc /page/N) thường trùng title hợp lệ: không tính khi xét trùng */
      var dupBase = html.filter(function (p) { var u = p.finalUrl || p.url; return !/\?/.test(u) && !/\/page\/\d+\/?$/i.test(u); });
      function dups(key) { var m = {}; dupBase.forEach(function (p) { var o = (p[key] || "").trim(), v = o.toLowerCase(); if (v) (m[v] = m[v] || { o: o, urls: [] }).urls.push(p.url); }); return Object.keys(m).filter(function (k) { return m[k].urls.length > 1; }).map(function (k) { return { v: m[k].o, urls: m[k].urls }; }); }
      var dT = dups("title"), dD = dups("description");
      /* 02/12/2026: theo tỉ lệ — chỉ tự Fail khi > 10% trang thiếu/trùng (hoặc thiếu title); lẻ tẻ thì "cần xem lại" */
      var dupN = dT.concat(dD).reduce(function (a, x) { return a + x.urls.length; }, 0), base2 = html.length || 1;
      var bad2 = noT.length || noD.length || dT.length || dD.length, many2 = noT.length / base2 > 0.02 || (noD.length + dupN) / base2 > 0.1;
      add("STR-02", bad2 ? (many2 ? "fail" : "info") : "pass", bad2 ? (many2 ? "fail" : null) : "pass", (bad2 && !many2 ? "Số lượng ít so với " + html.length + " trang: cần xem lại, chưa đến mức Fail. " : "") + "Thiếu title: " + noT.length + "; thiếu meta description: " + noD.length + "; title trùng: " + dT.length + " nhóm" + (dT.length ? " (" + list(dT, function (x) { return "“" + x.v + "” ×" + x.urls.length; }) + ")" : "") + "; description trùng: " + dD.length + " nhóm.");
      // SD-01
      var ldErr = html.filter(function (p) { return p.ldErrors; }), withLd = html.filter(function (p) { return p.ldCount; });
      add("SD-01", ldErr.length ? "fail" : "info", ldErr.length ? "fail" : null, ldErr.length ? ldErr.length + " trang có JSON-LD lỗi cú pháp: " + list(ldErr, function (p) { return p.url + ((p.ldErrMsgs || []).length ? " [" + p.ldErrMsgs.join(" | ") + "]" : Array.isArray(p.ldErrors) && p.ldErrors.length ? " [" + p.ldErrors.join(" | ") + "]" : ""); }) + ". Dán URL vào validator.schema.org để xem đúng vị trí lỗi." : withLd.length + "/" + html.length + " trang có JSON-LD, đều đúng cú pháp. Chưa kiểm tra theo quy tắc của Google; dùng Rich Results Test cho mỗi loại trang.");
      // LNK-01 (chỉ khi quét hết)
      var orphans = sm.filter(function (r) { return r.state === "done" && r.url !== norm(s.root) && !inOf(r.url) && !inOf((r.result || {}).finalUrl); });
      if (complete) add("LNK-01", orphans.length ? "fail" : "pass", orphans.length ? "fail" : "pass", orphans.length ? orphans.length + " trang trong sitemap không có liên kết nội bộ nào trỏ tới: " + list(orphans, function (r) { return r.url; }) + "." : "Mọi trang trong sitemap đều có liên kết nội bộ trỏ tới.");
      else add("LNK-01", "info", null, "Chỉ kết luận được trang mồ côi khi quét chế độ Toàn bộ và đã quét hết. Trong phần đã quét, " + orphans.length + " trang sitemap chưa thấy liên kết trỏ tới.");
      // Nội dung gần trùng (SimHash, khác nhau ≤ 3 bit trên 64)
      function ham(a, b) { var d = 0; for (var i = 0; i < 16; i += 8) { var x = (parseInt(a.substr(i, 8), 16) ^ parseInt(b.substr(i, 8), 16)) >>> 0; while (x) { d += x & 1; x >>>= 1; } } return d; }
      /* 18/11/2026: bỏ trang chủ và trang lỗi (404, 500, không tìm thấy) khỏi so trùng: chúng giống nhau theo bản chất (menu, chân trang) */
      var ERRP = /\/(404|500|error|loi-hien-thi|not-found|khong-tim-thay)\/?$/i, ERRT = /(^|\D)(404|500)(\D|$)|không tìm thấy|not found|page not found/i;
      var hs = html.filter(function (p) { var u = p.finalUrl || p.url; return p.textHash && norm(u) !== norm(s.root) && !ERRP.test(pathOf(u)) && !ERRT.test(p.title || ""); }), pairs = [];
      for (var i = 0; i < hs.length && pairs.length < 200; i++) for (var j = i + 1; j < hs.length; j++) if (ham(hs[i].textHash, hs[j].textHash) <= 3) pairs.push([hs[i].url, hs[j].url]);
      if (hs.length > 1) add("QLT-01", "info", null, pairs.length ? pairs.length + " cặp trang có nội dung gần như trùng nhau (so bằng SimHash): " + list(pairs, function (x) { return x[0] + " ≈ " + x[1]; }) + ". Bạn tự đánh giá có phải nội dung sao chép hoặc trang mỏng không." : "Không thấy cặp trang nào có nội dung gần trùng trong " + hs.length + " trang đủ dài.");
      // LNK-02, LNK-03
      var vague = html.reduce(function (a, p) { return a + (p.vague || 0); }, 0), js = html.filter(function (p) { return p.jsLinks; });
      if (vague) add("LNK-02", "info", null, vague + " liên kết có chữ chung chung (“xem thêm”, “tại đây”…) trên " + html.filter(function (p) { return p.vague; }).length + " trang.");
      add("LNK-03", js.length ? "fail" : "pass", js.length ? "fail" : "pass", js.length ? js.length + " trang có liên kết chỉ chạy bằng JavaScript: " + list(js, function (p) { return p.url; }) + "." : "Không thấy liên kết chỉ chạy bằng JavaScript.");
      // ORG-03
      var ids = {}; html.forEach(function (p) { (p.orgIds || []).forEach(function (i) { (ids[i] = ids[i] || []).push(p.url); }); });
      var idk = Object.keys(ids);
      if (idk.length) add("ORG-03", idk.length > 1 ? "fail" : "pass", idk.length > 1 ? "fail" : "pass", idk.length > 1 ? "Organization dùng " + idk.length + " @id khác nhau: " + idk.map(function (i) { return i + " (" + ids[i].length + " trang)"; }).join("; ") + "." : "Mọi trang có Organization dùng cùng @id " + idk[0] + " (" + ids[idk[0]].length + " trang).");
      // Số điện thoại (LOC-01 liên quan NAP)
      var tels = {}; html.forEach(function (p) { (p.tels || []).forEach(function (t) { var k = t.slice(-9); (tels[k] = tels[k] || []).push(p.url); }); });
      var tk = Object.keys(tels);
      if (tk.length > 1) add("LOC-01", "info", null, "Có " + tk.length + " số điện thoại khác nhau trong liên kết tel: " + tk.map(function (k) { return "…" + k + " (" + tels[k].length + " trang)"; }).join("; ") + ". Hãy xác nhận là có chủ đích (nhiều chi nhánh) hay không nhất quán.");
      /* ===== crawl-1.2 (17/11/2026): mở rộng tự chấm sang Content Structure, Structured Data, Content Quality, E-E-A-T, Search Intent, Website Performance =====
         Chỉ dùng dữ liệu có trong HTML. Kết quả “chắc chắn” mới có status; còn lại là gợi ý (info) để người dùng tự chấm. Trang quét bằng bản cũ (thiếu trường mới) bị bỏ qua. */
      var nw = html.filter(function (p) { return p.h2 !== undefined; });
      function pathOf(u) { try { return new URL(u).pathname; } catch (e) { return ""; } }
      if (nw.length) {
        deepZone = true;
        // STR-01: thêm phân cấp tiêu đề
        var manyH1 = nw.filter(function (p) { return p.h1 > 1; }), flat = nw.filter(function (p) { return p.words >= 300 && !p.h2; });
        if (manyH1.length || flat.length) add("STR-01", "info", null, (manyH1.length ? manyH1.length + " trang có nhiều hơn 1 H1: " + list(manyH1, function (p) { return p.url + " (" + p.h1 + ")"; }) + ". " : "") + (flat.length ? flat.length + " trang dài từ 300 từ nhưng không có H2 (khó đọc lướt, khó trích đoạn): " + list(flat, function (p) { return p.url + " (" + p.words + " từ)"; }) + "." : ""));
        // STR-04: bảng, danh sách
        var longNoStruct = nw.filter(function (p) { return p.words >= 500 && !p.lists && !p.tables; }), withTbl = nw.filter(function (p) { return p.tables; }).length;
        add("STR-04", "info", null, withTbl + "/" + nw.length + " trang có bảng; " + nw.filter(function (p) { return p.lists; }).length + "/" + nw.length + " trang có danh sách." + (longNoStruct.length ? " " + longNoStruct.length + " trang dài từ 500 từ không có bảng hay danh sách nào: " + list(longNoStruct, function (p) { return p.url; }) + "." : "") + " Bạn tự đánh giá thông số, so sánh, các bước đã được trình bày dạng bảng hoặc danh sách chưa.");
        // STR-05: URL dễ đọc
        var uglyU = nw.filter(function (p) { var u = p.finalUrl || p.url, pa = pathOf(u); return /\?(.*&)?(p|id|page_id|product_id|cat)=\d/i.test(u) || /%[0-9A-F]{2}/i.test(pa) || pa.length > 115 || /\/\d{5,}(\/|$)/.test(pa); });
        add("STR-05", uglyU.length ? "fail" : "info", uglyU.length ? "fail" : null, uglyU.length ? uglyU.length + "/" + nw.length + " trang có URL khó đọc (tham số ?id=, ký tự mã hóa %, số dài hoặc quá 115 ký tự): " + list(uglyU, function (p) { return p.finalUrl || p.url; }) + "." : "URL các trang đã quét đều dễ đọc (không tham số id, không ký tự mã hóa). Bạn tự đánh giá mỗi trang tập trung một chủ đề.");
        // SD-04: BreadcrumbList cho trang có cấp bậc
        var deep = nw.filter(function (p) { return pathOf(p.finalUrl || p.url).split("/").filter(Boolean).length >= 2; }), deepNoBc = deep.filter(function (p) { return !p.hasBreadcrumbLd; });
        if (deep.length) add("SD-04", deepNoBc.length === deep.length ? "fail" : deepNoBc.length ? "partial" : "info", null, (deep.length - deepNoBc.length) + "/" + deep.length + " trang cấp 2 trở xuống có BreadcrumbList." + (deepNoBc.length ? " Thiếu: " + list(deepNoBc, function (p) { return p.url; }) + "." : "") + " Bạn tự kiểm tra breadcrumb hiển thị khớp với schema.");
        // QLT-03: bài viết thiếu ngày trong schema (chắc chắn)
        var arts = nw.filter(function (p) { return p.artLd; }), noDate = arts.filter(function (p) { return p.artNoDate; });
        if (arts.length) add("QLT-03", noDate.length ? "info" : "pass", noDate.length ? null : "pass", noDate.length ? noDate.length + "/" + arts.length + " trang có schema Article/BlogPosting chưa khai datePublished/dateModified (Google khuyến nghị, không bắt buộc): " + list(noDate, function (p) { return p.url; }) + ". Bạn tự kiểm tra ngày hiển thị trên trang có đúng không." : "Mọi trang có schema bài viết (" + arts.length + ") đều khai báo ngày. Bạn tự kiểm tra ngày hiển thị trên trang khớp với schema.");
        // EEA-01: trang chính sách
        var POL = [["bảo hành", /bao-hanh|warranty|bảo hành/i], ["đổi trả", /doi-tra|hoan-tien|return|refund|đổi trả|hoàn tiền/i], ["giao hàng", /giao-hang|van-chuyen|shipping|delivery|giao hàng|vận chuyển/i], ["bảo mật", /bao-mat|privacy|quyen-rieng-tu|bảo mật|quyền riêng tư/i]];
        var polFound = POL.map(function (k) { var hit = null; nw.some(function (p) { return (p.linkTexts || []).some(function (l) { if (k[1].test(l[0]) || k[1].test(l[1])) { hit = l[0]; return true; } return false; }); }); return [k[0], hit]; });
        var polHave = polFound.filter(function (x) { return x[1]; });
        /* 18/11/2026: kiểm tra bổ sung (tham khảo báo cáo AITDK); chỉ gợi ý trừ snippet là tín hiệu chính thức */
        var SB = nw.filter(function (p) { return p.snip !== undefined; });
        if (s.llms) add("SD-05", "info", null, "llms.txt: " + (s.llms.found ? "có tệp /llms.txt." : "chưa có tệp /llms.txt.") + " Đây là đề xuất mới, ít nền tảng AI dùng, chưa có xác nhận hiệu quả (Giả thuyết): chỉ ghi nhận, không tính điểm.");
        if (SB.length) {
          var snipBad = SB.filter(function (p) { return p.snip.nosnippet || p.snip.maxSnippet === 0; }), snipLim = SB.filter(function (p) { return p.snip.maxSnippet > 0 && p.snip.maxSnippet < 50; }), dataNo = SB.filter(function (p) { return p.snip.dataNo; });
          add("CRW-02", snipBad.length ? "fail" : snipLim.length || dataNo.length ? "info" : "pass", snipBad.length ? "fail" : null, "Giới hạn trích đoạn (snippet): " + (snipBad.length ? snipBad.length + " trang có nosnippet hoặc max-snippet:0, AI và Google không được trích nội dung: " + list(snipBad, function (p) { return p.url; }) + ". " : "không trang nào chặn trích đoạn. ") + (snipLim.length ? snipLim.length + " trang giới hạn max-snippet dưới 50 ký tự. " : "") + (dataNo.length ? dataNo.length + " trang có vùng data-nosnippet (xác nhận đó là chủ đích). " : ""));
          var hrefl = SB.filter(function (p) { return p.hreflang; }), noXd = hrefl.filter(function (p) { return !p.hreflang.xdef; });
          if (hrefl.length) add("CRW-07", noXd.length ? "info" : "pass", null, hrefl.length + " trang có hreflang; " + (noXd.length ? noXd.length + " trang thiếu x-default (nên thêm để tránh trích dẫn sai ngôn ngữ, khu vực): " + list(noXd, function (p) { return p.url; }) + "." : "đều có x-default."));
          var jsH1 = SB.filter(function (p) { return p.h1JsOnly; });
          if (jsH1.length) add("ACC-01", "info", null, jsH1.length + " trang chỉ có H1 sau khi chạy JavaScript (HTML gốc không có H1, bot AI không chạy JavaScript sẽ không thấy): " + list(jsH1, function (p) { return p.url; }) + ".");
          var ABT = [["giới thiệu", /gioi-thieu|ve-chung-toi|about|giới thiệu|về chúng tôi/i], ["liên hệ", /lien-he|contact|liên hệ/i], ["điều khoản", /dieu-khoan|terms|conditions|điều khoản/i]];
          var abtF = ABT.map(function (k) { var hit = null; SB.some(function (p) { return (p.linkTexts || []).some(function (l) { if (k[1].test(l[0]) || k[1].test(l[1])) { hit = l[0]; return true; } return false; }); }); return [k[0], hit]; });
          add("EEA-01", "info", null, "Trang nhận diện doanh nghiệp: " + abtF.map(function (x) { return x[0] + (x[1] ? " có (" + x[1] + ")" : " chưa thấy"); }).join("; ") + ". Thiếu trang giới thiệu, liên hệ thì AI khó xác minh danh tính; cần xem lại, không tự Fail.");
          var ogBad = SB.filter(function (p) { return (p.og || []).length; });
          add("SD-05", "info", null, "Thẻ chia sẻ (Open Graph, Twitter Card): " + (ogBad.length ? ogBad.length + "/" + SB.length + " trang thiếu ít nhất một thẻ (og:title, og:description, og:image, twitter:card), ví dụ " + list(ogBad.slice(0, 5), function (p) { return p.url + " (thiếu " + p.og.join(", ") + ")"; }) + "." : "mọi trang đủ 4 thẻ chính."));
          var withQ = SB.filter(function (p) { return p.qHeads; }), qTot = SB.reduce(function (a, p) { return a + (p.qHeads || 0); }, 0), qAns = SB.reduce(function (a, p) { return a + (p.qAnswered || 0); }, 0);
          var longSec = SB.filter(function (p) { return p.words >= 300 && p.secWords > 300; });
          add("STR-03", "info", null, "Tiêu đề dạng câu hỏi: " + qTot + " tiêu đề trên " + withQ.length + "/" + SB.length + " trang; " + qAns + " tiêu đề có đoạn trả lời ngắn (8–80 chữ) ngay bên dưới." + (longSec.length ? " " + longSec.length + " trang có đoạn giữa hai tiêu đề dài trên 300 chữ (khó trích đoạn): " + list(longSec.slice(0, 10), function (p) { return p.url + " (~" + p.secWords + " chữ/đoạn)"; }) + "." : "") + " Gợi ý: đặt câu hỏi khách hay hỏi làm H2, trả lời thẳng 1–2 câu ngay dưới.");
          var artNoAuthor = SB.filter(function (p) { return p.artLd && !p.authorLd; });
          if (SB.some(function (p) { return p.artLd; })) add("QLT-03", artNoAuthor.length ? "info" : "pass", null, (artNoAuthor.length ? artNoAuthor.length + " trang có schema bài viết nhưng thiếu author: " + list(artNoAuthor, function (p) { return p.url; }) + "." : "Mọi trang có schema bài viết đều khai báo author.") + " Tác giả và ngày giúp AI đánh giá nguồn.");
        }
        add("EEA-01", "info", null, "Tìm thấy liên kết tới trang chính sách: " + (polHave.length ? polHave.map(function (x) { return x[0] + " (" + x[1] + ")"; }).join("; ") : "không có") + "." + (polHave.length < POL.length ? " Chưa thấy: " + polFound.filter(function (x) { return !x[1]; }).map(function (x) { return x[0]; }).join(", ") + " (bỏ qua nếu doanh nghiệp không có hoạt động đó)." : "") + " Bạn tự kiểm tra nội dung chính sách đầy đủ, dễ tìm.");
        // INT-02: câu hỏi thường gặp
        var faq = nw.filter(function (p) { return p.faqLd || /faq|hoi-dap|cau-hoi/i.test(pathOf(p.finalUrl || p.url)); });
        add("INT-02", "info", null, faq.length ? faq.length + " trang có phần hỏi đáp (schema FAQPage hoặc URL hỏi đáp): " + list(faq, function (p) { return p.url; }) + ". Bạn tự đánh giá câu hỏi có phải câu hỏi thật của khách không." : "Chưa thấy trang hỏi đáp nào (không có schema FAQPage, không có URL chứa faq, hoi-dap, cau-hoi). Câu hỏi thường gặp cũng có thể nằm trong nội dung trang khác; bạn tự kiểm tra.");
      }
      // PRF-04: lỗi máy chủ 5xx khi quét (chắc chắn khi có lỗi)
      var s5 = pages.filter(function (p) { return p.finalStatus >= 500; });
      add("PRF-04", s5.length ? "fail" : "info", null, s5.length ? s5.length + " URL trả lỗi máy chủ 5xx khi quét (lỗi 503 có thể do chống bot; mở lại thử trước khi kết luận): " + list(s5, function (p) { return p.url + " (" + p.finalStatus + ")"; }) + "." : "Không URL nào trả lỗi 5xx trong " + pages.length + " URL đã quét. Lần quét chỉ là một thời điểm; xem thêm báo cáo Thống kê thu thập dữ liệu trong Search Console.");
      return out;
    }
  };
  /* Chỉ dùng cho kiểm thử */
  C._dupKey = dupKey;
  C._aggTest = function (rows) { var keep = st; st = { status: "paused", mode: "quick", limit: 500, root: "https://site.vn/", host: "site.vn", sitemap: null }; try { return C.aggregate(rows); } finally { st = keep; } };
  GEO.Crawler = C;
})();
