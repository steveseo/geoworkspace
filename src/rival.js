/* Phân tích đối thủ (02/12/2026): content gap + điểm mạnh + danh sách việc ưu tiên.
   - scan(): đọc sitemap đối thủ, quét có giới hạn (danh mục, dịch vụ, bài viết; trang sản phẩm chỉ đếm theo sitemap), tôn trọng robots.txt, đi chậm.
   - compare(): chạy Topical Map cho từng site, so chủ đề và chỉ số, sinh việc cần làm kèm bằng chứng.
   Chỉ so cấu trúc và nội dung đọc được; không có traffic hay thứ hạng. Logic thuần, chạy được trong worker. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var ART = /\/(blogs?|tin-tuc|bai-viet|news|kinh-nghiem|huong-dan|kien-thuc|cam-nang|tu-van|chia-se|post|posts|article|articles)\//i;
  var CAT = /\/(collections?|danh-muc|category|categories|product-category|chuyen-muc|san-pham\/?$|dich-vu\/?$)(\/|$)/i;
  var SVC = /\/(dich-vu|services?)\//i;
  var PROD = /\/(products?|san-pham|sp)\//i;
  var SKIP = /\.(jpe?g|png|gif|webp|svg|pdf|zip|xml)(\?|$)|\/(tag|tags|author|page|search|cart|account|login|wp-json|feed)\//i;
  function typeOf(u) { try { var p = new URL(u).pathname; if (p === "/" || p === "") return "home"; if (SKIP.test(p)) return "skip"; if (ART.test(p)) return "art"; if (CAT.test(p)) return "cat"; if (SVC.test(p)) return "svc"; if (PROD.test(p)) return "prod"; return "other"; } catch (e) { return "skip"; } }
  function rootOf(d) { d = String(d || "").trim(); if (!d) return null; if (!/^https?:\/\//i.test(d)) d = "https://" + d; try { var u = new URL(d); return u.origin + "/"; } catch (e) { return null; } }
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { return ""; } }
  /* Giữ phần cần cho so sánh, bỏ phần nặng */
  function compact(r, u) {
    var h = hostOf(u);
    return { url: r.url || u, finalUrl: r.finalUrl || u, status: r.status, finalStatus: r.finalStatus, title: r.title || "", h1: r.h1, h1text: r.h1text || [], words: r.words || 0,
      heads: (r.heads || []).filter(function (x) { return x[0] <= 3; }).slice(0, 40), h2: r.h2 || 0, qHeads: r.qHeads || 0, ldTypes: r.ldTypes || [], prod: r.prod ? { n: 1 } : null,
      productHint: !!r.productHint, articleHint: !!r.articleHint, ogType: r.ogType || null, noindex: !!r.noindex,
      links: (r.links || []).filter(function (l) { return hostOf(l) === h; }).slice(0, 150),
      org: r.org || undefined, navLinks: r.navLinks ? r.navLinks.slice(0, 60) : undefined, platform: r.platform || undefined };
  }
  /* Chọn trang để quét: mọi danh mục/dịch vụ (≤ 150), bài viết (≤ 250), thêm vài trang sản phẩm làm mẫu (≤ 30) */
  function choose(urls, limit) {
    var g = { cat: [], svc: [], art: [], prod: [], other: [] }, seen = {};
    urls.forEach(function (u) { var k = u.split("#")[0]; if (seen[k]) return; seen[k] = 1; var t = typeOf(k); if (g[t]) g[t].push(k); });
    var pick = [].concat(g.cat.slice(0, 150), g.svc.slice(0, 60), g.art.slice(0, 250), g.prod.slice(0, 30), g.other.slice(0, 30)).slice(0, limit || 450);
    return { pick: pick, total: { cat: g.cat.length, svc: g.svc.length, art: g.art.length, prod: g.prod.length, other: g.other.length } };
  }
  /* job: { stop:false } — đặt job.stop = true để dừng; onProgress(info) */
  function scan(domain, loader, job, onProgress) {
    var root = rootOf(domain); if (!root) return Promise.reject(new Error("Tên miền không hợp lệ"));
    var A = GEO.Analyzer.make(loader.load), out = { domain: hostOf(root), root: root, at: new Date().toISOString(), pages: [], total: null, sitemap: 0, blocked: 0, errors: 0, done: false };
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    return A.sitemap(root).then(function (sm) {
      var urls = (sm && sm.urls) || [], delay = Math.max(800, ((sm && sm.crawlDelay) || 0) * 1000);
      out.sitemap = urls.length;
      /* trang chủ luôn quét trước: lấy menu, khối Organization (thương hiệu), nền tảng */
      var first = A.page(root, { links: true }).then(function (h) { if (h && !h.error && !h.blocked && h.title !== undefined) out.pages.push(compact(h, root)); return urls.length ? urls : (h && h.links) || []; }, function () { return urls; });
      return first.then(function (list) {
        var c = choose(list, 450); out.total = c.total; out.planned = c.pick.length;
        var i = 0;
        function next() {
          if (job.stop || i >= c.pick.length) { out.done = !job.stop; return out; }
          var u = c.pick[i++];
          return A.page(u, {}).then(function (r) {
            if (r && r.blocked) out.blocked++; else if (!r || r.error || (r.finalStatus || r.status) >= 400) out.errors++; else if (r.title !== undefined) out.pages.push(compact(r, u));
          }, function (e) { if (e && (e.fatal || e.limit)) { job.stop = true; out.message = e.userMessage || String(e.message || e); } else out.errors++; })
            .then(function () { if (onProgress) onProgress({ i: i, n: c.pick.length, ok: out.pages.length }); return wait(delay); }).then(next);
        }
        return next();
      });
    });
  }

  /* ---------- So sánh ---------- */
  function uni(set) { return Object.keys(set || {}).filter(function (k) { return set[k] !== 2; }); }
  function stats(pages, tm) {
    var arts = tm.pages.filter(function (p) { return p.kind === "pillar" || p.kind === "cluster"; });
    var prods = tm.pages.filter(function (p) { return p.kind === "prod"; });
    var byUrl = {}; pages.forEach(function (p) { byUrl[p.url] = p; });
    function pct(list, f) { return list.length ? Math.round(100 * list.filter(f).length / list.length) : null; }
    function raw(p) { return byUrl[p.url] || p; }
    var linked = 0, inCl = 0; tm.clusters.forEach(function (c) { c.outer.forEach(function (o) { inCl++; if (o.linked) linked++; }); });
    var wl = arts.map(function (p) { return raw(p).words || 0; }).sort(function (a, b) { return a - b; });
    return {
      cat: tm.counts.cat + tm.counts.svc, prod: tm.counts.prod, art: arts.length, pillar: tm.counts.pillar,
      words: wl.length ? wl[Math.floor(wl.length / 2)] : null,
      h2: pct(arts, function (p) { return (raw(p).h2 || 0) >= 3; }),
      faq: pct(arts.concat(tm.pages.filter(function (p) { return p.kind === "cat" || p.kind === "svc"; })), function (p) { var r = raw(p); return (r.ldTypes || []).indexOf("FAQPage") >= 0 || (r.qHeads || 0) >= 2; }),
      prodLd: pct(prods, function (p) { var r = raw(p); return !!r.prod || (r.ldTypes || []).indexOf("Product") >= 0; }),
      artLd: pct(arts, function (p) { return (raw(p).ldTypes || []).some(function (t) { return /Article|BlogPosting|NewsArticle/.test(t); }); }),
      catWords: (function () { var l = tm.pages.filter(function (p) { return p.kind === "cat" || p.kind === "svc"; }).map(function (p) { return raw(p).words || 0; }).sort(function (a, b) { return a - b; }); return l.length ? l[Math.floor(l.length / 2)] : null; })(),
      linkPct: inCl ? Math.round(100 * linked / inCl) : null,
      qPct: pct(arts, function (p) { return (raw(p).qHeads || 0) >= 1; }),
      crumb: pct(tm.pages.filter(function (p) { return p.cls !== "home"; }), function (p) { return (raw(p).ldTypes || []).indexOf("BreadcrumbList") >= 0; }),
      rating: pct(prods.concat(tm.pages.filter(function (p) { return p.kind === "svc"; })), function (p) { return (raw(p).ldTypes || []).some(function (t) { return /AggregateRating|Review/.test(t); }); })
    };
  }
  /* Thông tin thương hiệu từ trang chủ (khối Organization) */
  function brandOf(pages) {
    var h = pages.filter(function (p) { return p.org; })[0]; if (!h) return null; var o = h.org;
    return { found: !!o.found, type: o.type || "", sameAs: (o.sameAs || []).length, tel: !!(o.telephone || (o.telLinks || []).length), logo: !!o.logo, name: o.name || "", nav: (h.navLinks || []).length };
  }
  var METRICS = [
    ["cat", "Danh mục / dịch vụ", "", 0], ["art", "Bài viết", "", 0], ["pillar", "Bài Pillar", "", 0],
    ["words", "Số chữ bài viết (trung vị)", " chữ", 1], ["catWords", "Số chữ trang danh mục (trung vị)", " chữ", 1],
    ["h2", "Bài có từ 3 H2", "%", 1], ["faq", "Trang có FAQ / câu hỏi", "%", 1], ["linkPct", "Bài có link về trang bán hàng", "%", 1],
    ["prodLd", "Sản phẩm có schema Product", "%", 1], ["artLd", "Bài có schema Article", "%", 1],
    ["qPct", "Bài có tiêu đề dạng câu hỏi", "%", 1], ["crumb", "Trang có schema Breadcrumb", "%", 1], ["rating", "Sản phẩm/dịch vụ có đánh giá sao", "%", 1]
  ];
  /* mine: trang của bạn (dạng kết quả quét), rivals: [{domain, pages}] */
  function compare(mine, rivals, opt) {
    opt = opt || {};
    var me = GEO.Algo.topicMap(mine, { cls: opt.cls || {}, rules: opt.rules || [], manual: opt.manual || {}, weights: opt.weights || null, syn: opt.syn, brandWords: opt.brandWords || [], queries: [] });
    var R = rivals.filter(function (r) { return r.pages && r.pages.length; }).map(function (r) { var by = {}; r.pages.forEach(function (p) { by[p.url] = p; }); return { domain: r.domain, pages: r.pages, by: by, tm:GEO.Algo.topicMap(r.pages, { cls: {}, brandWords: [], queries: [] }) }; });
    /* từ quá phổ biến trong tên chủ đề của mọi site → không dùng để so */
    var df = {}, nCore = 0;
    [me].concat(R.map(function (r) { return r.tm; })).forEach(function (t) { t.clusters.forEach(function (c) { nCore++; uni(c.core.set).forEach(function (k) { df[k] = (df[k] || 0) + 1; }); }); });
    var cMax = Math.max(3, nCore / 4);
    function sig(set) { return uni(set).filter(function (k) { return (df[k] || 0) <= cMax; }); }
    function cover(a, bset) { var w = sig(a.set); if (!w.length) return 0; return w.filter(function (k) { return bset[k]; }).length / w.length; }
    var myCores = me.clusters.filter(function (c) { return c.core.cat || c.kind === "svc" || c.kind === "cat"; });
    var myArts = me.pages.filter(function (p) { return p.kind === "pillar" || p.kind === "cluster"; });
    var myAll = me.pages.filter(function (p) { return p.cls !== "home"; });
    var topics = {}; /* gom theo chủ đề của đối thủ, khóa = chủ đề của mình (nếu có) hoặc tên chủ đề đối thủ */
    R.forEach(function (r) {
      r.tm.clusters.forEach(function (c) {
        if (!(c.core.cat || c.kind === "svc" || c.kind === "cat")) return;
        var best = null, bs = 0;
        myCores.forEach(function (mc) { var s = Math.min(cover(c.core, mc.core.set), 1) * 0.6 + cover(mc.core, c.core.set) * 0.4; if (s > bs) { bs = s; best = mc; } });
        if (bs < 0.5) best = null;
        var arts = c.outer.map(function (o) { return o.page; });
        /* bài của đối thủ mà mình chưa có bài tương tự */
        var miss = arts.filter(function (a) { return !myAll.some(function (p) { return cover(a, p.set) >= 0.6; }); });
        var key = best ? "m|" + best.core.key : "r|" + sig(c.core.set).sort().join(" ");
        var T = topics[key] = topics[key] || { key: key, mine: best, name: best ? (best.core.short || best.core.title) : (c.core.short || c.core.title), rivals: [] };
        T.rivals.push({ domain: r.domain, core: { url: c.core.url, title: c.core.short || c.core.title, words: c.core.words || 0, h2: ((r.by[c.core.url] || {}).heads || []).filter(function (h) { return h[0] === 2 && String(h[1] || "").trim(); }).slice(0, 12).map(function (h) { return String(h[1]).trim().slice(0, 120); }) }, arts: arts.length, pillar: (c.pillars || []).length, miss: miss.slice(0, 12).map(function (a) { var rp = r.by[a.url] || {}; return { url: a.url, title: a.short || a.title, h2: (rp.heads || []).filter(function (h) { return h[0] === 2 && String(h[1] || "").trim(); }).slice(0, 10).map(function (h) { return String(h[1]).trim().slice(0, 120); }) }; }), missN: miss.length });
      });
    });
    var acts = [];
    Object.keys(topics).forEach(function (k) {
      var T = topics[k], nR = T.rivals.length, maxArts = Math.max.apply(null, T.rivals.map(function (x) { return x.arts; })), anyPillar = T.rivals.some(function (x) { return x.pillar; });
      var missAll = []; T.rivals.forEach(function (x) { x.miss.forEach(function (m) { if (!missAll.some(function (y) { return y.url === m.url || (cover({ set: tok(y.title) }, tok(m.title)) >= 0.9 && cover({ set: tok(m.title) }, tok(y.title)) >= 0.9); })) missAll.push(m); }); });
      var ev = T.rivals.map(function (x) { return x.domain + ": " + (x.pillar ? "có Pillar, " : "") + x.arts + " bài (" + x.core.title + ")"; });
      if (!T.mine) {
        if (maxArts < 1 && nR < 2) return;
        acts.push({ id: "topic|" + k, kind: "topic", money: false, rivals: nR, effort: 3, title: "Thiếu chủ đề “" + T.name + "”",
          why: nR + " đối thủ có trang danh mục/dịch vụ này" + (maxArts ? ", kèm tới " + maxArts + " bài viết" : "") + ". Bạn chưa có trang tương ứng.",
          todo: "Nếu bạn có bán hoặc làm sản phẩm/dịch vụ này: tạo trang danh mục hoặc dịch vụ riêng, rồi viết " + (anyPillar ? "1 Pillar và " : "") + "3–5 bài quanh chủ đề, link về trang đó. Nếu không kinh doanh thì bỏ qua.",
          ev: ev, list: missAll.slice(0, 10) });
        return;
      }
      var mine = T.mine, myN = mine.outer.length, myPil = (mine.pillars || []).length;
      if (missAll.length >= 2) {
        acts.push({ id: "depth|" + k, kind: "depth", money: true, rivals: nR, effort: 2, title: "Chủ đề “" + T.name + "” mỏng hơn đối thủ",
          why: "Bạn có " + myN + " bài" + (myPil ? " (có Pillar)" : "") + "; đối thủ có tới " + maxArts + " bài" + (anyPillar ? ", có Pillar" : "") + ". " + missAll.length + " ý đối thủ đã viết mà bạn chưa có.",
          todo: (anyPillar && !myPil ? "Viết 1 Pillar tổng quan cho chủ đề, link tới các bài con và về trang " + mine.core.url + ". " : "") + "Viết thêm bài cho các ý còn thiếu bên dưới (viết theo cách của bạn, không chép), link về Pillar/trang danh mục.",
          ev: ev, list: missAll.slice(0, 10), page: mine.core.url });
      }
      var cw = mine.core.words || 0, rw = Math.max.apply(null, T.rivals.map(function (x) { return x.core.words; }));
      if (rw >= 400 && cw < rw * 0.5) {
        acts.push({ id: "thin|" + k, kind: "thin", money: true, rivals: nR, effort: 1, title: "Trang “" + T.name + "” ít nội dung hơn đối thủ",
          why: "Trang của bạn " + cw + " chữ, trang đối thủ tới " + rw + " chữ.", todo: "Thêm đoạn giới thiệu, bảng so sánh/thông số, hướng dẫn chọn và vài câu hỏi thường gặp (FAQ) vào trang " + mine.core.url + ".",
          ev: T.rivals.map(function (x) { return x.domain + ": " + x.core.words + " chữ · " + x.core.url; }), page: mine.core.url, outline: T.rivals.map(function (x) { return { domain: x.domain, h2: x.core.h2 }; }) });
      }
    });
    /* chỉ số toàn site */
    var S = { me: stats(mine, me), rivals: R.map(function (r) { return { domain: r.domain, s: stats(r.pages, r.tm) }; }) };
    var TIP = { words: "Viết bài sâu hơn: mỗi bài trả lời trọn một ý, có ví dụ và số liệu.", catWords: "Thêm nội dung cho trang danh mục: giới thiệu, bảng so sánh, hướng dẫn chọn, FAQ.", h2: "Chia bài thành các phần rõ ràng bằng H2 (mỗi phần một câu hỏi hoặc một ý).",
      faq: "Thêm mục câu hỏi thường gặp ở trang danh mục và bài viết, kèm schema FAQPage.", linkPct: "Thêm link từ bài viết về trang danh mục/sản phẩm cùng chủ đề (xem Topical Map).", prodLd: "Bật schema Product (tên, giá, tình trạng hàng) trong theme: sửa một lần cho mọi sản phẩm.",
      artLd: "Bật schema Article/BlogPosting cho bài viết (tác giả, ngày đăng) trong theme.", pillar: "Viết bài Pillar tổng quan cho các chủ đề chính.",
      qPct: "Đặt một số H2 dạng câu hỏi người dùng hay hỏi (là gì, giá bao nhiêu, loại nào tốt) và trả lời ngay 1–2 câu bên dưới: AI dễ trích dẫn.",
      crumb: "Bật schema BreadcrumbList (đường dẫn Trang chủ › Danh mục › Trang) trong theme.", rating: "Hiển thị đánh giá của khách và khai báo AggregateRating trong schema Product/Service (chỉ dùng đánh giá thật)." };
    METRICS.forEach(function (m) {
      if (!m[3] && m[0] !== "pillar") return;
      var mv = S.me[m[0]], best = null;
      S.rivals.forEach(function (x) { var v = x.s[m[0]]; if (v != null && (!best || v > best.v)) best = { v: v, d: x.domain }; });
      if (!best || mv == null) return;
      var gap = m[2] === "%" ? best.v - mv >= 25 : best.v >= Math.max(1, mv) * 1.6 && best.v - mv >= (m[2] ? 200 : 2);
      if (!gap) return;
      acts.push({ id: "metric|" + m[0], kind: "metric", money: m[0] === "prodLd" || m[0] === "catWords" || m[0] === "linkPct", rivals: S.rivals.filter(function (x) { var v = x.s[m[0]]; return v != null && (m[2] === "%" ? v - mv >= 25 : v >= Math.max(1, mv) * 1.6); }).length,
        effort: m[0] === "prodLd" || m[0] === "artLd" ? 1 : 2, title: m[1] + ": đối thủ hơn rõ", why: "Bạn: " + mv + m[2] + " · " + best.d + ": " + best.v + m[2] + ".", todo: TIP[m[0]] || "", ev: S.rivals.map(function (x) { return x.domain + ": " + (x.s[m[0]] == null ? "—" : x.s[m[0]] + m[2]); }) });
    });
    /* thương hiệu (khối Organization ở trang chủ) */
    var B = { me: brandOf(mine), rivals: R.map(function (r) { return { domain: r.domain, b: brandOf(r.pages) }; }) };
    var bR = B.rivals.filter(function (x) { return x.b && x.b.found; });
    if (bR.length && (!B.me || !B.me.found)) acts.push({ id: "brand|org", kind: "metric", money: false, rivals: bR.length, effort: 1, title: "Thiếu schema Organization ở trang chủ", why: bR.length + " đối thủ khai báo thương hiệu (tên, logo, liên hệ, mạng xã hội) bằng schema; trang chủ của bạn chưa có" + (B.me ? "." : " hoặc chưa quét được trang chủ."), todo: "Thêm khối JSON-LD Organization (hoặc LocalBusiness) ở trang chủ: tên, logo, url, số điện thoại, địa chỉ, sameAs (Facebook, YouTube, Zalo OA…). Xem thêm mục Entity & Brand.", ev: B.rivals.map(function (x) { return x.domain + ": " + (x.b && x.b.found ? (x.b.type || "Organization") + ", " + x.b.sameAs + " liên kết sameAs" : "không có"); }) });
    else if (B.me && B.me.found) { var mx = Math.max.apply(null, bR.map(function (x) { return x.b.sameAs; }).concat([0])); if (mx >= 3 && B.me.sameAs < mx - 1) acts.push({ id: "brand|sameas", kind: "metric", money: false, rivals: bR.filter(function (x) { return x.b.sameAs > B.me.sameAs + 1; }).length, effort: 1, title: "Ít liên kết thương hiệu (sameAs) hơn đối thủ", why: "Bạn khai báo " + B.me.sameAs + " trang mạng xã hội/hồ sơ; đối thủ tới " + mx + ".", todo: "Bổ sung sameAs trong schema Organization: Facebook, YouTube, TikTok, Zalo OA, Google Maps, trang danh bạ ngành… (chỉ các trang chính chủ).", ev: B.rivals.map(function (x) { return x.domain + ": " + (x.b && x.b.found ? x.b.sameAs + " sameAs" : "không có"); }) }); }

    /* bảng theo chủ đề: mọi chủ đề của bạn và của đối thủ, đặt cạnh nhau */
    var rows = [], used = {};
    Object.keys(topics).forEach(function (k) {
      var T = topics[k], cells = {};
      T.rivals.forEach(function (x) { var c0 = cells[x.domain]; if (!c0 || x.arts > c0.arts) cells[x.domain] = { arts: x.arts, pillar: x.pillar, words: x.core.words, url: x.core.url }; });
      var my = T.mine ? { arts: T.mine.outer.length, pillar: (T.mine.pillars || []).length, words: T.mine.core.words || 0, url: T.mine.core.url } : null;
      if (T.mine) used[T.mine.core.key] = 1;
      var mx = Math.max.apply(null, Object.keys(cells).map(function (d) { return cells[d].arts; }));
      var st = !my ? "miss" : my.arts + 2 < mx ? "behind" : my.arts > mx + 2 ? "ahead" : "even";
      rows.push({ name: T.name, mine: my, cells: cells, st: st, nR: Object.keys(cells).length });
    });
    myCores.forEach(function (c) { if (!used[c.core.key]) rows.push({ name: c.core.short || c.core.title, mine: { arts: c.outer.length, pillar: (c.pillars || []).length, words: c.core.words || 0, url: c.core.url }, cells: {}, st: "only", nR: 0 }); });
    var ORD = { miss: 0, behind: 1, even: 2, ahead: 3, only: 4 };
    rows.sort(function (a, b) { return ORD[a.st] - ORD[b.st] || b.nR - a.nR || (b.mine ? b.mine.arts : 0) - (a.mine ? a.mine.arts : 0); });

    /* tổng quan từng đối thủ: quy mô, nền tảng, chủ đề mạnh, hơn/kém bạn ở đâu */
    var OV = R.map(function (r, i) {
      var s = S.rivals[i].s, strong = [], weak = [];
      METRICS.forEach(function (m) {
        var v = s[m[0]], mv = S.me[m[0]]; if (v == null || mv == null || !m[3]) return; /* số lượng trang: đối thủ chỉ quét giới hạn nên không so ở đây */
        var d = m[2] === "%" ? v - mv : (v - mv) / Math.max(1, mv) * 100;
        var line = m[1] + ": " + v + m[2] + " (bạn " + mv + m[2] + ")";
        if (d >= 20) strong.push([d, line]); else if (d <= -20) weak.push([-d, line]);
      });
      var top = r.tm.clusters.filter(function (c) { return c.outer.length; }).sort(function (a, b) { return b.outer.length - a.outer.length; }).slice(0, 5).map(function (c) { return { name: c.core.short || c.core.title, arts: c.outer.length, pillar: (c.pillars || []).length, url: c.core.url }; });
      var miss = rows.filter(function (x) { return x.st === "miss" && x.cells[r.domain]; }).length, behind = rows.filter(function (x) { return x.st === "behind" && x.cells[r.domain]; }).length;
      var plat = null; try { plat = GEO.Platform ? GEO.Platform.name(GEO.Platform.ofSite(r.pages, "https://" + r.domain + "/")) : null; } catch (e) { }
      return { domain: r.domain, scanned: r.pages.length, counts: r.tm.counts, platform: plat, brand: B.rivals[i].b, top: top, miss: miss, behind: behind,
        strong: strong.sort(function (a, b) { return b[0] - a[0]; }).slice(0, 5).map(function (x) { return x[1]; }), weak: weak.sort(function (a, b) { return b[0] - a[0]; }).slice(0, 5).map(function (x) { return x[1]; }) };
    });
    /* ưu tiên: gần tiền (+3), số đối thủ cùng có (+2 mỗi site), ít công (+3 − công sức) */
    acts.forEach(function (a) { a.score = (a.money ? 3 : 0) + a.rivals * 2 + (3 - a.effort) + (a.kind === "depth" || a.kind === "topic" ? Math.min(3, (a.list || []).length / 2) : 0); a.tier = a.score >= 7 ? "now" : a.score >= 4 ? "next" : "later"; });
    acts.sort(function (a, b) { return b.score - a.score; });
    return { acts: acts, stats: S, metrics: METRICS, rows: rows, overview: OV, brand: B, rivals: R.map(function (r) { return { domain: r.domain, pages: r.pages.length, counts: r.tm.counts }; }), mine: { pages: mine.length, counts: me.counts } };
  }
  function tok(s) { var o = {}; String(s || "").toLowerCase().normalize("NFC").split(/[^\p{L}\p{N}]+/u).forEach(function (w) { if (w.length > 1) o[w] = 1; }); return o; }
  GEO.Rival = { scan: scan, compare: compare, rootOf: rootOf, hostOf: hostOf, choose: choose, typeOf: typeOf };
})();
