/*! stevenguyen - 23/12/2026 */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var VERSION = { entity: "entity-match-1.0", ai: "ai-answer-1.0", bm25: "prompt-page-1.0", diff: "diff-1.0", priority: "priority-1.0", score: "geo-score-1.0" };

  /* ---------- 1. Chuẩn hóa tiếng Việt ---------- */
  var ABBR = [
    [/\b(tp\.?\s*hcm|tphcm|tp\.?\s*ho chi minh|thanh pho ho chi minh|hcm|sai gon|saigon|sg)\b/g, "ho chi minh"],
    [/\b(tp\.?\s*hn|ha noi|hanoi|hn)\b/g, "ha noi"],
    [/\b(tp\.?\s*dn|da nang|danang)\b/g, "da nang"],
    [/\b(cty|c\.ty|cong ty)\b/g, "cong ty"],
    [/\b(tnhh|trach nhiem huu han)\b/g, "tnhh"],
    [/\b(cp|co phan)\b/g, "co phan"],
    [/\bq\.\s*/g, "quan "], [/\bp\.\s*/g, "phuong "], [/\bx\.\s*/g, "xa "], [/\bh\.\s*/g, "huyen "],
    [/\b(tp|thanh pho)\b/g, "thanh pho"], [/\bq\b/g, "quan"], [/\bp\b/g, "phuong"],
    [/\b(dc|d\/c|dia chi)\b/g, "dia chi"], [/\bkcn\b/g, "khu cong nghiep"], [/\bkdc\b/g, "khu dan cu"]
  ];
  function stripMarks(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D"); }
  function normalizeVN(s) {
    var t = stripMarks(s).toLowerCase().replace(/[“”"'`’]/g, " ").replace(/[,;:!?()\[\]{}|]/g, " ");
    ABBR.forEach(function (r) { t = t.replace(r[0], r[1]); });
    return t.replace(/[^a-z0-9\s\/.-]/g, " ").replace(/\.(\s|$)/g, " ").replace(/\s+/g, " ").trim();
  }
  function tokens(s) { return normalizeVN(s).split(/[\s\/.-]+/).filter(Boolean); }
  function phoneNorm(s) {
    var d = String(s || "").replace(/[^\d+]/g, "");
    if (d.indexOf("+84") === 0) d = "0" + d.slice(3); else if (d.indexOf("84") === 0 && d.length >= 11) d = "0" + d.slice(2);
    return d.replace(/\D/g, "");
  }

  /* ---------- 2. So khớp gần đúng ---------- */
  function jaroWinkler(a, b) {
    if (a === b) return 1; if (!a || !b) return 0;
    var md = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1), am = [], bm = [], m = 0, i, j;
    for (i = 0; i < a.length; i++) for (j = Math.max(0, i - md); j < Math.min(b.length, i + md + 1); j++) if (!bm[j] && a[i] === b[j]) { am[i] = bm[j] = true; m++; break; }
    if (!m) return 0;
    var t = 0, k = 0;
    for (i = 0; i < a.length; i++) if (am[i]) { while (!bm[k]) k++; if (a[i] !== b[k]) t++; k++; }
    var jaro = (m / a.length + m / b.length + (m - t / 2) / m) / 3, p = 0;
    while (p < 4 && a[p] === b[p]) p++;
    return jaro + p * 0.1 * (1 - jaro);
  }
  /* Tỷ lệ trùng tập từ (bỏ thứ tự), kết hợp Jaro-Winkler trên chuỗi đã chuẩn hóa */
  function similarity(a, b) {
    var na = normalizeVN(a), nb = normalizeVN(b);
    if (!na || !nb) return 0; if (na === nb) return 1;
    var ta = {}, tb = {}, inter = 0, ua = 0, ub = 0;
    tokens(a).forEach(function (x) { ta[x] = 1; }); tokens(b).forEach(function (x) { tb[x] = 1; });
    Object.keys(ta).forEach(function (x) { ua++; if (tb[x]) inter++; }); ub = Object.keys(tb).length;
    var ts = inter / Math.max(1, Math.min(ua, ub)) * (2 * inter / Math.max(1, ua + ub) * 0.5 + 0.5);
    return Math.max(jaroWinkler(na, nb) * 0.9, ts);
  }
  /* Phân loại: same (giống sau chuẩn hóa), variant (gần giống: lệch chính tả/viết tắt), different */
  function classify(a, b) {
    if (normalizeVN(a) === normalizeVN(b)) return "same";
    var s = similarity(a, b);
    return s >= 0.85 ? "variant" : "different";
  }

  /* ---------- 3. Đối chiếu thực thể giữa hồ sơ Entity và website ---------- */
  function attr(e, re) { return (e.attributes || []).filter(function (a) { return re.test(stripMarks(a.key).toLowerCase()); }).map(function (a) { return a.value; }).filter(Boolean); }
  function entityConsistency(pages, entities) {
    var out = [], orgs = entities.filter(function (e) { return e.type === "Organization" || e.type === "Brand" || e.type === "LocalBusiness"; });
    if (!orgs.length || !pages.length) return out;
    var html = pages.filter(function (p) { return p.finalStatus === 200 && p.title !== undefined; });
    /* Số điện thoại */
    var profPhones = []; entities.forEach(function (e) { attr(e, /dien thoai|hotline|phone|sdt/).forEach(function (v) { v.split(/[,;\/]| - /).forEach(function (x) { var n = phoneNorm(x); if (n.length >= 9) profPhones.push(n); }); }); });
    profPhones = profPhones.filter(function (n, i) { return profPhones.indexOf(n) === i; }); /* bỏ số trùng trong hồ sơ */
    var sitePhones = {}; html.forEach(function (p) { (p.tels || []).concat(p.schemaPhones || []).forEach(function (t) { var n = phoneNorm(t); if (n.length >= 9) (sitePhones[n] = sitePhones[n] || []).push(p.url); }); });
    var sp = Object.keys(sitePhones);
    if (profPhones.length && sp.length) {
      var unknown = sp.filter(function (n) { return profPhones.indexOf(n) < 0; }), missing = profPhones.filter(function (n) { return !sitePhones[n]; });
      /* 18/11/2026: lệch số điện thoại là "cần xem lại" (có thể là số chi nhánh, tổng đài), không tự Fail */
      out.push({ code: "LOC-01", kind: "phone", result: unknown.length ? "info" : "pass", status: null, src: "entity",
        detail: "Số điện thoại trong hồ sơ: " + profPhones.join(", ") + ". Trên website: " + sp.map(function (n) { return n + " (" + sitePhones[n].length + " trang)"; }).join(", ") + "." +
          (unknown.length ? " Số có trên website nhưng không có trong hồ sơ: " + unknown.join(", ") + " (ví dụ " + sitePhones[unknown[0]][0] + ")." : "") + (missing.length ? " Số trong hồ sơ không thấy trên website: " + missing.join(", ") + "." : "") + (unknown.length || missing.length ? " Cần xem lại: hồ sơ có đúng số đang dùng không." : "") });
    }
    /* Tên doanh nghiệp, thương hiệu trong schema */
    var names = {}; html.forEach(function (p) { (p.orgNames || []).forEach(function (n) { (names[n] = names[n] || []).push(p.url); }); });
    var nk = Object.keys(names).filter(function (n) { return stripMarks(n).replace(/[^a-z0-9]/gi, "").length >= 3; }); /* bỏ tên quá ngắn như “VN” */
    if (nk.length) {
      var res = nk.map(function (n) {
        var best = orgs.map(function (e) { return { e: e, c: classify(n, e.name), s: similarity(n, e.name) }; }).sort(function (a, b) { return b.s - a.s; })[0];
        var c = best.c, a = " " + stripMarks(n).toLowerCase() + " ", b = " " + stripMarks(best.e.name).toLowerCase() + " ";
        if (c !== "same" && (b.indexOf(a) >= 0 || a.indexOf(b) >= 0)) c = "variant"; /* “CeraVe” nằm trong “CeraVe Việt Nam”: cùng thương hiệu, chỉ lệch cách viết */
        return { name: n, pages: names[n].length, match: best.e.name, c: c };
      });
      var bad = res.filter(function (r) { return r.c === "different"; }), vari = res.filter(function (r) { return r.c === "variant"; });
      out.push({ code: "BRD-01", kind: "name", result: bad.length ? "fail" : vari.length ? "partial" : "pass", status: null, src: "entity",
        detail: "Tên trong schema Organization trên website: " + res.map(function (r) { return "“" + r.name + "” (" + r.pages + " trang) " + (r.c === "same" ? "khớp" : r.c === "variant" ? "gần giống “" + r.match + "” (lệch cách viết)" : "khác hồ sơ") ; }).join("; ") + "." });
    }
    /* Địa chỉ */
    var profAddr = []; entities.forEach(function (e) { attr(e, /dia chi|address/).forEach(function (v) { profAddr.push(v); }); });
    var siteAddr = {}; html.forEach(function (p) { (p.addresses || []).forEach(function (a) { (siteAddr[a] = siteAddr[a] || []).push(p.url); }); });
    var sa = Object.keys(siteAddr);
    if (profAddr.length && sa.length) {
      var rows = sa.map(function (a) { var best = profAddr.map(function (x) { return { x: x, c: classify(a, x), s: similarity(a, x) }; }).sort(function (p, q) { return q.s - p.s; })[0]; return { a: a, n: siteAddr[a].length, c: best.c, x: best.x }; });
      var badA = rows.filter(function (r) { return r.c !== "same"; });
      out.push({ code: "LOC-01", kind: "address", result: badA.length ? "fail" : "pass", status: null, src: "entity",
        detail: "Địa chỉ trong schema trên website: " + rows.map(function (r) { return "“" + r.a + "” (" + r.n + " trang) " + (r.c === "same" ? "khớp hồ sơ" : r.c === "variant" ? "gần giống hồ sơ, lệch cách viết" : "khác hồ sơ"); }).join("; ") + "." });
    }
    return out;
  }

  /* ---------- 4. Phân tích câu trả lời AI ---------- */
  /* Vị trí thương hiệu trong danh sách (đánh số hoặc gạch đầu dòng): trả số thứ tự mục đầu tiên có tên */
  function listRank(text, names) {
    var lines = String(text || "").split(/\r?\n/), items = [];
    lines.forEach(function (l) { if (/^\s*(\d{1,2}[.)]|[-*•–])\s+\S/.test(l)) items.push(l); });
    if (items.length < 2) return null;
    var nn = names.map(normalizeVN).filter(function (x) { return x.length > 2; });
    for (var i = 0; i < items.length; i++) { var t = normalizeVN(items[i]); if (nn.some(function (n) { return t.indexOf(n) >= 0; })) return { rank: i + 1, of: items.length }; }
    return { rank: null, of: items.length };
  }
  /* Tìm thương hiệu kể cả khi viết thiếu dấu, viết tắt (so sau chuẩn hóa) */
  function findBrand(text, names) {
    var t = " " + normalizeVN(text) + " ", cnt = 0, first = -1;
    names.map(normalizeVN).filter(function (n) { return n.length > 2; }).forEach(function (n) {
      var i = t.indexOf(n);
      while (i >= 0) { var before = t[i - 1], after = t[i + n.length]; if (!/[a-z0-9]/.test(before || " ") && !/[a-z0-9]/.test(after || " ")) { cnt++; if (first < 0 || i < first) first = i; } i = t.indexOf(n, i + n.length); }
    });
    return { count: cnt, first: first };
  }
  /* Gợi ý thông tin sai: so năm, số điện thoại, tên miền trong câu trả lời với hồ sơ */
  function misconceptionCandidates(text, profile) {
    var out = [], raw = String(text || ""), norm = normalizeVN(raw);
    var year = (profile.founded || "").match(/(18|19|20)\d{2}/);
    if (year) {
      var re = /(thanh lap|ra doi|hoat dong tu|founded|established|since|tu nam)[^0-9]{0,25}((18|19|20)\d{2})/g, m;
      while ((m = re.exec(norm))) if (m[2] !== year[0]) out.push({ claim_text: "Năm thành lập: " + m[2], correct_fact: "Theo hồ sơ: " + year[0], kind: "year" });
    }
    if (profile.phones && profile.phones.length) {
      var phs = raw.match(/(\+?84|0)[\d .-]{8,13}\d/g) || [];
      phs.forEach(function (p) { var n = phoneNorm(p); if (n.length >= 9 && profile.phones.indexOf(n) < 0) out.push({ claim_text: "Số điện thoại: " + p.trim(), correct_fact: "Theo hồ sơ: " + profile.phones.join(", "), kind: "phone" }); });
    }
    if (profile.domains && profile.domains.length && profile.brandMentioned) {
      var doms = raw.match(/\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(vn|com|net|org|com\.vn|info|biz)\b/gi) || [];
      doms.forEach(function (d) {
        var h = d.toLowerCase().replace(/^www\./, "");
        var near = profile.domains.filter(function (x) { return x !== h && jaroWinkler(x, h) >= 0.88; })[0];
        if (near) out.push({ claim_text: "Website: " + d, correct_fact: "Theo hồ sơ: " + near, kind: "domain" });
      });
    }
    var seen = {}; return out.filter(function (x) { var k = x.kind + x.claim_text; if (seen[k]) return false; seen[k] = 1; return true; });
  }

  /* ---------- 5. BM25: ghép prompt với trang ---------- */
  var STOP = "va la cua co cho cac nhung mot nhu thi o tai voi den tu ve trong khi duoc bi de hay hoac nao gi nay do kia thi rang neu ma cung con nhieu it rat qua lam se da dang chua khong nen can the hon nhat ban toi chung ta minh ho no".split(" ");
  function terms(s) { return tokens(s).filter(function (t) { return t.length > 1 && STOP.indexOf(t) < 0; }); }
  /* Ghép 2 từ liền nhau để bắt cụm (ví dụ "may dao", "cho thue") */
  function grams(s) { var t = terms(s), g = t.slice(); for (var i = 0; i + 1 < t.length; i++) g.push(t[i] + "_" + t[i + 1]); return g; }
  function bm25Index(pages) {
    var docs = pages.map(function (p) {
      var bag = {}; function add(txt, w) { grams(txt).forEach(function (g) { bag[g] = (bag[g] || 0) + w; }); }
      add(p.title, 3); add((p.h1text || []).join(" "), 2); add(p.description, 1.5);
      (p.terms || []).forEach(function (x) { bag[x[0]] = (bag[x[0]] || 0) + Math.min(x[1], 5); });
      var len = Object.keys(bag).reduce(function (a, k) { return a + bag[k]; }, 0);
      return { url: p.url, title: p.title, bag: bag, len: len };
    });
    var df = {}; docs.forEach(function (d) { Object.keys(d.bag).forEach(function (k) { df[k] = (df[k] || 0) + 1; }); });
    var avg = docs.reduce(function (a, d) { return a + d.len; }, 0) / Math.max(1, docs.length);
    return { docs: docs, df: df, avg: avg, N: docs.length };
  }
  function bm25Score(ix, d, qt) {
    var s = 0, k1 = 1.2, b = 0.75;
    qt.forEach(function (t) { var f = d.bag[t]; if (!f) return; var idf = Math.log(1 + (ix.N - ix.df[t] + 0.5) / (ix.df[t] + 0.5)); s += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * d.len / ix.avg)); });
    return s;
  }
  function bm25Query(ix, q, k) {
    var qt = grams(q), k1 = 1.2, b = 0.75;
    var res = ix.docs.map(function (d) {
      var s = 0;
      qt.forEach(function (t) { var f = d.bag[t]; if (!f) return; var idf = Math.log(1 + (ix.N - ix.df[t] + 0.5) / (ix.df[t] + 0.5)); s += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * d.len / ix.avg)); });
      var hit = qt.filter(function (t) { return t.indexOf("_") < 0 && d.bag[t]; }).length, total = qt.filter(function (t) { return t.indexOf("_") < 0; }).length;
      return { url: d.url, title: d.title, score: s, coverage: total ? hit / total : 0 };
    }).filter(function (r) { return r.score > 0; }).sort(function (a, b) { return b.score - a.score; });
    return res.slice(0, k || 3);
  }
  /* Kết luận có trang đáp ứng: trang tốt nhất phủ ≥ 60% từ khóa của prompt */
  function promptMatch(ix, prompt) {
    var top = bm25Query(ix, prompt, 3), best = top[0];
    return { top: top, matched: !!best && best.coverage >= 0.6, coverage: best ? best.coverage : 0 };
  }

  /* ---------- 6. So sánh giữa các lần ---------- */
  var RANK = { pass: 3, observed: 2, na: 2, not_observed: 1, partial: 1, unverified: 0, fail: -1, not_checked: null };
  function auditDiff(prev, cur) { /* prev, cur: { code: status } */
    var out = { worse: [], better: [], newlyChecked: [], unchanged: 0 };
    Object.keys(cur).forEach(function (k) {
      var a = prev[k], b = cur[k];
      if (a === undefined) return;
      if (a === b) { out.unchanged++; return; }
      if (a === "not_checked") { out.newlyChecked.push({ code: k, to: b }); return; }
      if (b === "not_checked") return;
      if (RANK[b] < RANK[a]) out.worse.push({ code: k, from: a, to: b }); else if (RANK[b] > RANK[a]) out.better.push({ code: k, from: a, to: b });
    });
    return out;
  }
  function crawlSnapshot(rows) {
    var m = {};
    rows.forEach(function (r) { if (r.state !== "done" || !r.result) return; var p = r.result; m[r.url] = { s: p.finalStatus, t: p.title || "", n: !!p.noindex, c: p.canonical || "", h: p.h1 || 0, l: (p.ldTypes || []).join(","), f: p.finalUrl || "", hp: p.hops || 0 }; });
    return m;
  }
  function crawlDiff(prev, cur) {
    var out = { added: [], removed: [], status: [], title: [], noindex: [], schemaLost: [], h1Lost: [] };
    Object.keys(cur).forEach(function (u) {
      var a = prev[u], b = cur[u];
      if (!a) { out.added.push(u); return; }
      if (a.s !== b.s) out.status.push({ url: u, from: a.s, to: b.s });
      if (a.t !== b.t) out.title.push({ url: u, from: a.t, to: b.t });
      if (!a.n && b.n) out.noindex.push(u);
      if (a.h && !b.h) out.h1Lost.push(u);
      var lost = a.l.split(",").filter(function (x) { return x && b.l.split(",").indexOf(x) < 0; });
      if (lost.length) out.schemaLost.push({ url: u, types: lost });
    });
    Object.keys(prev).forEach(function (u) { if (!cur[u]) out.removed.push(u); });
    return out;
  }

  /* ---------- 7. Gợi ý thứ tự ưu tiên việc (công thức công khai, không phải điểm GEO) ---------- */
  var PW = { P1: 3, P2: 2, P3: 1 }, IW = { High: 3, Med: 2, Low: 1 }, LW = { V: 2, R: 1, H: 0 };
  function issuePriority(i, ctx) {
    var parts = [["Ưu tiên " + (i.priority || "P2"), PW[i.priority] || 2], ["Ảnh hưởng " + (i.impact || "chưa đánh giá"), IW[i.impact] || 1]];
    if (ctx.level) parts.push(["Tiêu chí " + ctx.level, LW[ctx.level] || 0]);
    if (ctx.pages > 1) parts.push(["Ảnh hưởng " + ctx.pages + " trang", ctx.pages >= 20 ? 2 : 1]);
    if (ctx.tier1) parts.push(["Có trang cốt lõi bị ảnh hưởng", 2]);
    if (ctx.overdue) parts.push(["Quá hạn", 1]);
    if (i.status === "in_progress") parts.push(["Đang làm", 1]);
    return { value: parts.reduce(function (a, p) { return a + p[1]; }, 0), parts: parts };
  }

  /* ---------- 8. GEO Score tổng (duyệt 14/11/2026) ----------
     Điểm 0–100 trên các tiêu chí ĐÃ có kết luận Pass/Partial/Fail:
       điểm tiêu chí: Pass 1, Partial 0,5, Fail 0
       trọng số = loại (V 1, R 0,5) × ưu tiên (P1 3, P2 2, P3 1)
     Không tính: Chưa kiểm tra, Unverified (thiếu bằng chứng), N/A, tiêu chí H (giả thuyết).
     Độ phủ = trọng số đã chấm / tổng trọng số của tiêu chí V, R (trừ N/A).
     Độ phủ < 20%: chưa đủ dữ liệu (không hiện số); < 50%: "tạm tính". */
  var SW = { V: 1, R: 0.5 }, PRW = { P1: 3, P2: 2, P3: 1 }, SV = { pass: 1, partial: 0.5, fail: 0 };
  function geoScore(criteria, statusOf) {
    var tot = { w: 0, done: 0, pts: 0 }, groups = {};
    criteria.forEach(function (c) {
      if (!SW[c.level]) return;
      var st = statusOf(c); if (st === "na") return;
      var w = SW[c.level] * (PRW[c.priority] || 2), g = groups[c.group] = groups[c.group] || { w: 0, done: 0, pts: 0 };
      tot.w += w; g.w += w;
      if (SV[st] !== undefined) { tot.done += w; g.done += w; tot.pts += w * SV[st]; g.pts += w * SV[st]; }
    });
    function fin(x) { var cov = x.w ? x.done / x.w : 0; return { score: x.done ? Math.round(x.pts / x.done * 100) : null, coverage: cov, level: cov < 0.2 ? "none" : cov < 0.5 ? "provisional" : "ok" }; }
    var out = fin(tot); out.groups = {}; Object.keys(groups).forEach(function (k) { out.groups[k] = fin(groups[k]); });
    return out;
  }

  /* ---------- 9. Liên kết affiliate/quảng cáo phải gắn rel sponsored hoặc nofollow ---------- */
  function affiliateCheck(pages, domains) {
    var ds = (domains || []).map(function (d) { return String(d).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, ""); }).filter(Boolean);
    if (!ds.length) return null;
    var bad = [], total = 0;
    pages.forEach(function (p) { Object.keys(p.extLinks || {}).forEach(function (h) { if (!ds.some(function (d) { return h === d || h.slice(-(d.length + 1)) === "." + d; })) return; var q = p.extLinks[h]; total += q[0]; if (q[1]) bad.push({ url: p.url, host: h, n: q[1] }); }); });
    return { total: total, bad: bad };
  }
  /* ---------- 11. Cannibalization (keyword cannibalization) ----------
     Nguồn 1 (luôn có): dữ liệu quét: so cụm từ trong title + H1 + đường dẫn.
     Nguồn 2 (nếu nhập CSV Search Console có cột Truy vấn + Trang): cùng một truy vấn có ≥ 2 trang cùng nhận lượt hiển thị đáng kể. */
  function decodeEnt(s) { return String(s || "").replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCodePoint(parseInt(h, 16)); }).replace(/&#(\d+);/g, function (m, d) { return String.fromCodePoint(+d); }).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " "); }
  /* 10/12/2026: IDF có trần (docs 10.1) và Jaccard có trọng số */
  function idf(N, df) { return Math.min(3, Math.log(1 + N / (df || 0.5))); }
  function wJac(a, b, W) { var i = 0, u = 0; Object.keys(a).forEach(function (k) { var w = W[k] || 0; u += w; if (b[k]) i += w; }); Object.keys(b).forEach(function (k) { if (!a[k]) u += W[k] || 0; }); return u ? i / u : 0; }
  function canKey(a, b) { return a < b ? a + " | " + b : b + " | " + a; }
  function canUrl(u) { try { var x = new URL(u); x.hash = ""; return (x.origin + x.pathname).replace(/\/$/, "").toLowerCase(); } catch (e) { return String(u || "").toLowerCase().replace(/\/$/, ""); } }
  function canPath(u) { try { return decodeURIComponent(new URL(u).pathname); } catch (e) { return ""; } }
  /* 01/12/2026 (cannibal-2.0) sửa logic xác định trùng ý định:
     Dữ liệu quét (Nghi trùng):
       - Bỏ đuôi/đầu title lặp trên ≥ 30% số trang (vd "- Máy Xây Dựng Siêu Việt"); bỏ tên thương hiệu theo CẢ CỤM, không xóa từng từ
         (trước đây tên dự án "Máy xây dựng…" làm mất các từ "máy", "xây", "dựng" ở mọi trang).
       - Không ghép trang bán hàng (Core) với bài viết (Outer): khác ý định (mua / tìm hiểu).
       - Mã model (HV60ST, FB18PN…): cả hai trang có mã mà không chung mã nào → sản phẩm khác nhau, bỏ; chung mã → tín hiệu mạnh.
     Search Console (Trùng thật):
       - Gộp URL khác www/http/https; bỏ truy vấn chứa tên thương hiệu (truy vấn điều hướng).
       - Trang chỉ tính khi có lượt hiển thị đáng kể VÀ vị trí trung bình ≤ 30 (trang đứng hạng 60 không tranh với ai).
       - "Trùng thật" khi ≥ 2 truy vấn cùng tranh, hoặc 1 truy vấn ≥ 100 lượt hiển thị, hoặc dữ liệu quét cũng thấy giống; còn lại là "Nghi trùng". */
  var MODEL_RE = /^(?=.*[a-z])(?=.*\d)[a-z0-9]{3,}$/;
  /* số + đơn vị (640kg, 5hp, 220v, 2m3…) là thông số, không phải mã model */
  /* 21/12/2026 (docs 18.1): cỡ đường kính (d16, phi25, 3ly) không phải mã model */
  var SIZE_RE = /^(phi\d+|\d+(ly|li))$/;
  /* 22/12/2026 (docs 21.1): d16, d25 chỉ là cỡ đường kính khi tiêu đề nói về sắt thép, khoan, uốn; ngành khác (Nikon D90) vẫn là mã model */
  var DIA_RE = /^d\d{1,2}$/, DIA_CTX = /(^|[^a-zà-ỹđ])(sắt|thép|uốn|khoan|phi|bu lông|đường kính)(?![a-zà-ỹđ])/i, DIA_CTX0 = /\b(sat|thep|uon|khoan|bu long|duong kinh)\b/i;
  /* 22/12/2026 (docs 21.3): thông số dùng chung nhiều sản phẩm (chống nắng, dung lượng, kích thước, số món) — chỉ áp cho Topical Map; Cannibalization vẫn cần chúng để tách biến thể */
  var SPEC_RE = /^(spf\d+|\d+(gb|tb|mb|mah|gr|ct|pcs|in\d+)|\d+m\d+|\d+(m\d*|cm)?x\d+(m\d*|cm)?)$/;
  var UNIT_RE = /^\d+(kg|g|t|tan|tons?|mm|cm|m|m2|m3|km|w|kw|kva|hp|ps|v|a|ah|l|lit|ml|cc|inch|in|rpm|bar|mpa|psi|kn|hz|d|vnd)$/;
  function canHostRaw(u) { return canHost(u); }
  /* 10/12/2026 (docs 14.1): từ đồng nghĩa theo ngành — thay mọi biến thể bằng từ đầu nhóm trên chuỗi đã chuẩn hóa (" … "); không gộp mã model */
  function synMake(groups) {
    var R = [];
    (groups || []).forEach(function (g) {
      var raw = (Array.isArray(g) ? g : g && g.w || []).map(function (s) { return String(s || "").trim().toLowerCase(); }), w = [], d = [];
      raw.forEach(function (s0) { var s = normalizeVN(s0).trim(); if (s && w.indexOf(s) < 0 && !s.split(" ").some(function (t) { return MODEL_RE.test(t) && !UNIT_RE.test(t); })) { w.push(s); d.push(s0); } });
      if (w.length < 2) return; w.slice(1).forEach(function (v, i) { R.push([v, w[0], d[i + 1], d[0]]); });
    });
    R.sort(function (a, b) { return b[0].length - a[0].length; });
    return {
      n: R.length,
      apply: function (x) { if (!R.length) return x; R.forEach(function (r) { var p = " " + r[0] + " "; while (x.indexOf(p) >= 0) x = x.split(p).join(" " + r[1] + " "); }); return x; },
      /* docs 23.7: bản giữ dấu — bản đồ so chữ có dấu nên trước đây từ đồng nghĩa không tác động tới bản đồ */
      applyK: function (x) { if (!R.length) return x; x = " " + x + " "; R.forEach(function (r) { var p = " " + normVNKeep(r[2]) + " ", q = " " + normVNKeep(r[3]) + " "; if (p === q || q.indexOf(p) >= 0) return; while (x.indexOf(p) >= 0) x = x.split(p).join(q); }); return x.trim(); },
      hits: function (x) { return R.filter(function (r) { return x.indexOf(" " + r[0] + " ") >= 0; }); }
    };
  }
  /* docs 14.2: ứng viên gửi AI — từ hay gặp và cặp từ đứng cùng ngữ cảnh; hiển thị có dấu */
  function synCandidates(pages, gscRows) {
    var orig = {}, df = {}, ctx = {}, pgN = {};
    function origOf(n) { var o = orig[n]; if (!o) return n; return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; })[0]; }
    (pages || []).forEach(function (p) {
      if (!p || p.title === undefined) return;
      var raw = [decodeEnt(p.title), decodeEnt((p.h1text || [])[0] || "")].join(" . ").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      var toks = raw.map(function (r) { var n = normalizeVN(r); (orig[n] = orig[n] || {})[r] = (orig[n][r] || 0) + 1; return n; });
      var seen = {};
      toks.forEach(function (t, i) {
        if (t.length < 2 || STOP.indexOf(t) >= 0 || /^\d+$/.test(t) || MODEL_RE.test(t)) return;
        if (!seen[t]) { seen[t] = 1; df[t] = (df[t] || 0) + 1; }
        if (i > 0 && i + 1 < toks.length) { var c = toks[i - 1] + "|" + toks[i + 1]; (ctx[c] = ctx[c] || {})[t] = 1; }
        var b = toks[i + 1]; if (b && b.length > 1 && STOP.indexOf(b) < 0 && !MODEL_RE.test(b) && !/^\d+$/.test(b)) { var k = t + " " + b; if (!seen[k]) { seen[k] = 1; df[k] = (df[k] || 0) + 1; } }
      });
    });
    var vocab = Object.keys(df).filter(function (k) { return k.indexOf(" ") < 0; });
    var disp = function (k) { return k.split(" ").map(origOf).join(" "); };
    var words = Object.keys(df).filter(function (k) { return df[k] >= 2; }).sort(function (a, b) { return df[b] - df[a]; }).slice(0, 150).map(disp);
    var q = {}; (gscRows || []).forEach(function (r) { if (r && r.query) q[r.query.toLowerCase().trim()] = (q[r.query.toLowerCase().trim()] || 0) + (r.impressions || 0); });
    var queries = Object.keys(q).sort(function (a, b) { return q[b] - q[a]; }).slice(0, 50);
    var pc = {}; Object.keys(ctx).forEach(function (c) { var m = Object.keys(ctx[c]).filter(function (t) { return df[t] >= 2; }); for (var i = 0; i < m.length; i++) for (var j = i + 1; j < m.length; j++) { var k = m[i] < m[j] ? m[i] + "|" + m[j] : m[j] + "|" + m[i]; pc[k] = (pc[k] || 0) + 1; } });
    var pairs = Object.keys(pc).sort(function (a, b) { return pc[b] - pc[a]; }).slice(0, 30).map(function (k) { return k.split("|").map(origOf); });
    return { words: words, queries: queries, pairs: pairs, vocab: vocab };
  }
  function synPrompt(cand, info) {
    info = info || {};
    return "Bạn là chuyên gia SEO cho website " + (info.domain || "") + (info.name ? " (" + info.name + ")" : "") + ".\n" +
      "Dưới đây là các từ và cụm từ hay gặp trên website, cùng các cặp từ nghi là đồng nghĩa. Hãy nhóm những từ CÙNG NGHĨA khi khách tìm mua hoặc tìm hiểu.\n\n" +
      "Quy tắc:\n- Chỉ gộp từ cùng nghĩa thật trong ngành, không gộp từ chỉ gần nghĩa hoặc chỉ liên quan.\n- Không gộp mã model, thương hiệu, kích cỡ, công suất, thông số.\n- Chỉ dùng từ có trong danh sách (từ không có trên website sẽ bị bỏ).\n- Mỗi nhóm ghi một câu lý do ngắn và mức chắc chắn: cao hoặc vừa.\n- Không chắc thì bỏ qua.\n\n" +
      "Cặp nghi đồng nghĩa:\n" + (cand.pairs || []).map(function (p) { return "- " + p.join(" / "); }).join("\n") + "\n\n" +
      "Từ hay gặp:\n" + (cand.words || []).join(", ") + "\n" + ((cand.queries || []).length ? "\nTruy vấn Google hay gặp:\n" + cand.queries.join(", ") + "\n" : "") +
      '\nChỉ trả về JSON, đúng dạng:\n[{"words": ["từ chính", "từ đồng nghĩa"], "reason": "lý do", "confidence": "cao"}]';
  }
  /* docs 14.4: đọc kết quả AI dán vào — không tự áp dụng */
  function synParse(text, vocab, saved) {
    var s = String(text || ""), i = s.indexOf("["), out = { ok: [], bad: [], error: null }, arr = null;
    while (i >= 0 && !arr) { var depth = 0, j = i; for (; j < s.length; j++) { if (s[j] === "[") depth++; else if (s[j] === "]" && !--depth) break; } try { arr = JSON.parse(s.slice(i, j + 1)); if (!Array.isArray(arr)) arr = null; } catch (e) { arr = null; } if (!arr) i = s.indexOf("[", i + 1); }
    if (!arr) { out.error = "Không thấy danh sách JSON trong nội dung dán vào."; return out; }
    var V = {}; (vocab || []).forEach(function (v) { V[v] = 1; });
    var have = {}; (saved || []).forEach(function (g) { (Array.isArray(g) ? g : g.w || []).forEach(function (w) { have[normalizeVN(w)] = 1; }); });
    arr.forEach(function (g) {
      var ws = (g && Array.isArray(g.words) ? g.words : []).map(function (w) { return String(w || "").trim().toLowerCase(); }).filter(Boolean), keep = [], why = [], nk = {};
      ws.forEach(function (w) { var n = normalizeVN(w), t = n.split(" ");
        if (nk[n]) return; nk[n] = 1;
        if (t.some(function (x) { return MODEL_RE.test(x) && !UNIT_RE.test(x); })) { why.push("“" + w + "” là mã model"); return; }
        if (!t.every(function (x) { return V[x]; })) { why.push("“" + w + "” không có trên website"); return; }
        keep.push(w); });
      if (keep.length < 2) { out.bad.push({ words: ws, why: why.join("; ") || "Dưới 2 từ" }); return; }
      out.ok.push({ words: keep, reason: String(g.reason || ""), conf: /vừa|vua|medium/i.test(String(g.confidence || "")) ? "vừa" : "cao", dropped: why, dup: keep.some(function (w) { return have[normalizeVN(w)]; }) });
    });
    return out;
  }
  /* 08/12/2026: trùng khóa so khớp thì giữ bản HTTPS (sắp HTTPS lên trước, giữ nguyên thứ tự còn lại) */
  function httpsFirst(pages) { var h = function (p) { return /^http:/i.test(p.finalUrl || p.url || "") ? 1 : 0; }; return pages.map(function (p, i) { return [p, i]; }).sort(function (a, b) { return h(a[0]) - h(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; }); }
  function canHost(u) { try { var x = new URL(u); x.hash = ""; return (x.hostname.replace(/^www\./, "") + x.pathname).replace(/\/$/, "").toLowerCase(); } catch (e) { return String(u || "").toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""); } }
  function titleAffixes(titles) {
    var cnt = {}, n = titles.length;
    titles.forEach(function (t) { var parts = String(t || "").split(/\s+[-|–—:»]\s+/); if (parts.length < 2) return; var a = parts[parts.length - 1].trim().toLowerCase(), b = parts[0].trim().toLowerCase(); cnt["s:" + a] = (cnt["s:" + a] || 0) + 1; if (b !== a) cnt["p:" + b] = (cnt["p:" + b] || 0) + 1; });
    return Object.keys(cnt).filter(function (k) { return n >= 5 && cnt[k] / n >= 0.3; });
  }
  function stripAffix(t, aff) {
    var parts = String(t || "").split(/\s+[-|–—:»]\s+/); if (parts.length < 2) return t;
    if (aff.indexOf("s:" + parts[parts.length - 1].trim().toLowerCase()) >= 0) parts.pop();
    if (parts.length > 1 && aff.indexOf("p:" + parts[0].trim().toLowerCase()) >= 0) parts.shift();
    return parts.join(" ");
  }
  /* 09/12/2026: ý định tìm kiếm theo quy tắc tiếng Việt/Anh (title + H1 + slug, đã bỏ dấu). So sánh và tìm hiểu xét trước mua
     ("Cách chọn máy xúc giá rẻ" là tìm hiểu). Không khớp quy tắc nào → null (không dùng để loại cặp). */
  var INT_CMP = / (so sanh|review|reviews|danh gia|top \d+|loai nao|nen mua|vs|versus|compare|best) /;
  var INT_INFO = / (cach|la gi|huong dan|tai sao|vi sao|bi quyet|kinh nghiem|meo|nguyen nhan|co nen|how to|what is|why|guide|tips) /;
  /* "gia" bỏ dấu trùng "gia đình / giá trị…" nên loại các từ đi sau đó; không dùng "ban" (bán / bàn) */
  var INT_BUY = / (bang gia|bao gia|gia|mua|thue|cho thue|khuyen mai|giam gia|price|pricing|buy|sale|rent) (?!(dinh|tri|cong|su|lai|han|nhap|toc|vi|chanh|pha|truyen|dung|tang) )/;
  /* 10/12/2026: từ bắt buộc của truy vấn (docs 10.2): địa danh, từ ý định, mã model. Từ còn lại là từ bổ trợ. */
  var REQ_LOC = /(?:^| )(ha noi|tp hcm|hcm|sai gon|da nang|hai phong|can tho|binh duong|dong nai|long an|bac ninh|vung tau|ba ria|khanh hoa|nha trang|quang ninh|thai nguyen|nghe an|thanh hoa|bien hoa|thu duc|hue|quan \d+)(?= |$)/g;
  var REQ_INT = { thue: 1, mua: 1, gia: 1, sanh: 1, review: 1, cach: 1 };
  function reqWords(q) {
    var n = normalizeVN(q), out = {};
    (n.match(REQ_LOC) || []).forEach(function (x) { x.trim().split(" ").forEach(function (w) { if (w.length > 1 && !/^\d+$/.test(w)) out[w] = 1; }); });
    terms(q).forEach(function (w) { if (REQ_INT[w] && !(w === "gia" && !INT_BUY.test(" " + n + " ")) || MODEL_RE.test(w) && !UNIT_RE.test(w)) out[w] = 1; });
    return Object.keys(out);
  }
  function intentOf(s) { var x = " " + normalizeVN(s) + " "; return INT_CMP.test(x) ? "compare" : INT_INFO.test(x) ? "info" : INT_BUY.test(x) ? "buy" : null; }
  function cannibalization(pages, gscRows, opts) {
    opts = opts || {};
    var brandPh = (opts.brandWords || []).map(function (w) { return normalizeVN(decodeEnt(w)).trim(); }).filter(function (w) { return w.length >= 3; });
    var SY = synMake(opts.syn); /* docs 14.1 */
    function noBrand(s) { var x = " " + normalizeVN(s) + " "; brandPh.forEach(function (b) { x = x.split(" " + b + " ").join(" "); }); return SY.apply(x); }
    /* 08/12/2026: thêm ranh giới cho nhóm chính sách/liên hệ — trước đây /chinh-sach-bao-hanh-may-moc, /lien-he-tu-van-ky-thuat bị lọc nhầm */
    var SKIP = /\/(page|trang)\/\d+\/?$|\/(tag|tags|the|author|tac-gia|search|tim-kiem|cart|gio-hang|checkout|thanh-toan|account|tai-khoan|login|dang-nhap|404|500)(\/|$)|\/(privacy|privacy-policy|policy|chinh-sach|chinh-sach-bao-mat|chinh-sach-rieng-tu|dieu-khoan|dieu-khoan-su-dung|terms|terms-of-service|cookie|cookies|lien-he|contact|contact-us)(\/|\.html?$|$)/i;
    /* 08/12/2026: khóa trang giữ tham số chức năng (vd ?id=7 khác ?id=8), bỏ tham số đo lường — cùng quy tắc với Topical Map.
       Trước đây bỏ mọi phần sau "?" nên dữ liệu Search Console của product.php?id=7 và ?id=8 bị cộng chung thành một trang.
       URL biến thể (phân trang số, sắp xếp, lọc) không xét; URL có tham số mà canonical trỏ sang URL khác cũng không xét. */
    var canHost = function (u) { var q = tmQuery(u).q; return canHostRaw(u) + (q ? "?" + q : ""); };
    var seenK = {};
    var pg = denoiseHints(httpsFirst(pages).filter(function (p) {
      var u = p.finalUrl || p.url; if (!(p.finalStatus === 200 && p.title !== undefined && !p.noindex && !SKIP.test(canPath(u)))) return false;
      var tq = tmQuery(u); if (tq.variant) return false;
      var k = canHost(u); if (tq.q && p.canonical) { var ck; try { ck = canHost(new URL(p.canonical, u).href); } catch (e) { ck = k; } if (ck !== k) return false; }
      if (seenK[k]) return false; seenK[k] = 1; return true;
    }));
    var aff = titleAffixes(pg.map(function (p) { return decodeEnt(p.title); }));
    var siteLd = tmTemplateLd(pg); /* 10/12/2026 (can-7, docs 12.5): lọc schema khung như Topical Map */
    var info = {}, out = {};
    /* 10/12/2026 (can-6): mã model là tín hiệu riêng — không nằm trong tập từ tính độ giống (kể cả cụm 2 từ có chứa mã) */
    pg.forEach(function (p) {
      var u = canHost(p.finalUrl || p.url), slug = canPath(p.finalUrl || p.url).split("/").filter(Boolean).slice(-1)[0] || "";
      var raw = [stripAffix(decodeEnt(p.title), aff), decodeEnt((p.h1text || []).join(" ")), slug.replace(/[-_]+/g, " ")].join(" ");
      var t = terms(noBrand(raw)).filter(function (w) { return !/^\d+$/.test(w); });
      var isM = function (w) { return MODEL_RE.test(w) && !UNIT_RE.test(w); };
      var models = {}; t.forEach(function (w) { if (isM(w)) models[w] = 1; });
      var set = {}; t.forEach(function (w) { if (!isM(w)) set[w] = 1; }); for (var i = 0; i + 1 < t.length; i++) if (!isM(t[i]) && !isM(t[i + 1])) set[t[i] + " " + t[i + 1]] = 2;
      info[u] = { intent: intentOf(raw), url: p.finalUrl || p.url, title: decodeEnt(p.title), h1: decodeEnt((p.h1text || [])[0]), words: p.words || 0, canonical: p.canonical ? canHost((function () { try { return new URL(p.canonical, p.finalUrl || p.url).href; } catch (e) { return p.canonical; } })()) : null, set: set, models: Object.keys(models), cls: tmClass(p, siteLd), path: canPath(p.finalUrl || p.url).toLowerCase().replace(/\/$/, "") };
    });
    /* 10/12/2026 (can-6): trọng số IDF tính trên tập URL hợp lệ, có trần (docs mục 10.1) */
    var NU = Object.keys(info).length, dfW = {}, W = {};
    Object.keys(info).forEach(function (u) { Object.keys(info[u].set).forEach(function (k) { dfW[k] = (dfW[k] || 0) + 1; }); });
    Object.keys(dfW).forEach(function (k) { W[k] = idf(NU, dfW[k]); });
    function sameIntent(A, B) { var core = { core: 1 }, out_ = { outer: 1 }; return !((core[A.cls] && out_[B.cls]) || (out_[A.cls] && core[B.cls])); }
    function modelRel(A, B) { if (!A.models.length || !B.models.length) return 0; return A.models.some(function (m) { return B.models.indexOf(m) >= 0; }) ? 1 : -1; }
    var INAME = { buy: "mua", info: "tìm hiểu", compare: "so sánh" };
    var inv = {}; Object.keys(info).forEach(function (u) { Object.keys(info[u].set).forEach(function (w) { if (info[u].set[w] === 2) (inv[w] = inv[w] || []).push(u); }); });
    var seen = {}, cap = Math.max(40, Math.round(Object.keys(info).length * 0.15)), intentSkip = 0, lowN = 0;
    Object.keys(inv).forEach(function (w) {
      var L = inv[w]; if (L.length < 2 || L.length > cap) return; /* cụm có ở quá nhiều trang là cụm chung của website */
      for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++) {
        var k = canKey(L[i], L[j]); if (seen[k]) continue; seen[k] = 1;
        var A = info[L[i]], B = info[L[j]];
        /* lý do cấu trúc: vẫn bỏ qua */
        if (A.canonical === L[j] || B.canonical === L[i]) continue; /* đã khai canonical về nhau */
        if (A.path && B.path && (A.path.indexOf(B.path + "/") === 0 || B.path.indexOf(A.path + "/") === 0)) continue; /* danh mục cha – con */
        if (A.cls === "home" || B.cls === "home") continue;
        var mr = modelRel(A, B), inter = Object.keys(A.set).filter(function (x) { return B.set[x]; });
        var bi = inter.filter(function (x) { return x.indexOf(" ") > 0; }), uni1 = inter.filter(function (x) { return x.indexOf(" ") < 0; });
        var ws = wJac(A.set, B.set, W);
        if (!(mr > 0 && ws >= 0.25 || bi.length >= 3 && ws >= 0.35 || bi.length >= 2 && ws >= 0.45 || bi.length >= 1 && ws >= 0.6)) continue;
        /* 10/12/2026: lý do nội dung: hạ mức, không loại (docs 10.3) */
        var down = [];
        if (mr < 0) down.push("Khác mã model (" + A.models.join(", ") + " / " + B.models.join(", ") + ")");
        if (A.intent && B.intent && A.intent !== B.intent) { down.push("Khác ý định (" + INAME[A.intent] + " / " + INAME[B.intent] + ")"); intentSkip++; }
        if (!sameIntent(A, B)) down.push("Một trang bán (Core), một bài viết (Outer)");
        if (down.length) lowN++;
        var sm = mr > 0 ? A.models.filter(function (m) { return B.models.indexOf(m) >= 0; }) : [];
        /* từ chung xếp theo trọng số: từ đặc trưng đứng trước */
        var byW = function (x, y) { return (W[y] || 0) - (W[x] || 0) || y.length - x.length; };
        var shared = sm.concat(bi.sort(byW).slice(0, 4), uni1.sort(byW).slice(0, 3)).slice(0, 5);
        var reasons = ["Giống " + Math.round(ws * 100) + "% theo từ đặc trưng" + (shared.length ? ": " + shared.join(", ") : "")];
        if (sm.length) reasons.push("Cùng mã model: " + sm.join(", "));
        out[k] = { key: k, a: A.url, b: B.url, aTitle: A.title, bTitle: B.title, aH1: A.h1, bH1: B.h1, aWords: A.words, bWords: B.words, score: Math.round(ws * 100),
          models: sm, shared: shared, sameModel: mr > 0, source: "crawl", queries: [], crawlLevel: down.length ? "low" : "suspect", down: down, reasons: reasons.concat(down.map(function (d) { return d + " — hạ mức"; })) };
      }
    });
    /* Search Console */
    var minImp = opts.gscMinImp > 0 ? opts.gscMinImp : 50;
    var gsc = { queries: 0, pairs: 0, brandSkipped: 0, lowPos: 0, minor: 0, over4: 0, lowData: 0, minImp: minImp };
    function qNorm(q) { return String(q || "").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim(); }
    if (gscRows && gscRows.length) {
      /* 08/12/2026: lọc dòng GSC như dữ liệu quét — bỏ URL biến thể (sắp xếp/lọc/phân trang số); URL đã quét có canonical trỏ sang trang khác thì tính vào trang canonical */
      var canonOf = {}; pages.forEach(function (p) { var u = p.finalUrl || p.url; if (!u || !p.canonical) return; try { var ck = canHost(new URL(p.canonical, u).href), k0 = canHost(u); if (ck !== k0) canonOf[k0] = ck; } catch (e) { } });
      /* theme lỗi đặt canonical mọi trang về một URL (vd trang chủ) → bỏ qua đích đó, không gộp hàng loạt */
      var cTo = {}; Object.keys(canonOf).forEach(function (k) { cTo[canonOf[k]] = (cTo[canonOf[k]] || 0) + 1; }); var cLim = Math.max(3, pages.length * 0.3);
      Object.keys(canonOf).forEach(function (k) { if (cTo[canonOf[k]] > cLim) delete canonOf[k]; });
      /* 10/12/2026: gộp truy vấn đã chuẩn hóa (hoa/thường, dấu câu, khoảng trắng) — một truy vấn không bị tính nhiều lần */
      var byQ = {}, qShow = {}; gscRows.forEach(function (r) { if (!r.query || !r.page || tmQuery(r.page).variant) return; var qk = qNorm(r.query); if (!qk) return; if (!qShow[qk]) qShow[qk] = r.query; (byQ[qk] = byQ[qk] || []).push(r); });
      Object.keys(byQ).forEach(function (qk) {
        var q = qShow[qk], nq = " " + normalizeVN(q) + " "; if (brandPh.some(function (b) { return nq.indexOf(" " + b + " ") >= 0; })) { gsc.brandSkipped++; return; }
        /* gộp cùng trang khác www/http */
        var m = {}; byQ[qk].forEach(function (r) { var k = canHost(r.page); k = canonOf[k] || k; var x = m[k]; if (!x) x = m[k] = { page: r.page, impressions: 0, clicks: 0, pw: 0 }; x.impressions += r.impressions || 0; x.clicks += r.clicks || 0; x.pw += (r.position || 0) * (r.impressions || 0); });
        var rows = Object.keys(m).map(function (k) { var x = m[k]; x.key = k; x.position = x.impressions && x.pw ? x.pw / x.impressions : null; return x; });
        var tot = rows.reduce(function (a, r) { return a + r.impressions; }, 0);
        var sig = rows.filter(function (r) { var ok = r.impressions >= Math.max(10, tot * 0.1); if (ok && r.position != null && r.position > 30) { gsc.lowPos++; return false; } return ok; }).sort(function (x, y) { return y.impressions - x.impressions; });
        if (sig.length < 2) return; gsc.queries++;
        /* 10/12/2026: ngưỡng tổng lượt hiển thị chỉ quyết định dữ liệu đủ tin cậy hay chưa (docs 10.4) */
        var low = tot < minImp; if (low) gsc.lowData++;
        /* 09/12/2026: ghi nhận trang có xuất hiện nhưng dưới ngưỡng, và trang đáng kể ngoài 4 trang đầu */
        gsc.minor += rows.length - sig.length; if (sig.length > 4) gsc.over4 += sig.length - 4;
        for (var i = 0; i < Math.min(sig.length, 4); i++) for (var j = i + 1; j < Math.min(sig.length, 4); j++) {
          var ua = sig[i].key, ub = sig[j].key;
          var k = canKey(ua, ub), o = out[k];
          if (!o) { var A = info[ua] || {}, B = info[ub] || {}; o = out[k] = { key: k, a: sig[i].page, b: sig[j].page, aTitle: A.title || "", bTitle: B.title || "", aH1: A.h1 || "", bH1: B.h1 || "", aWords: A.words || null, bWords: B.words || null, score: null, shared: [], queries: [], models: [], sameModel: false, crawlLevel: null, down: [], reasons: [] }; }
          o.source = o.crawlLevel ? "both" : "gsc";
          var qa = ua === canHost(o.a) ? sig[i] : sig[j], qb = ua === canHost(o.a) ? sig[j] : sig[i];
          o.queries.push({ q: q, total: tot, low: low, a: { imp: qa.impressions, clk: qa.clicks, pos: qa.position == null ? null : Math.round(qa.position * 10) / 10 }, b: { imp: qb.impressions, clk: qb.clicks, pos: qb.position == null ? null : Math.round(qb.position * 10) / 10 } });
        }
      });
    }
    /* 10/12/2026 (can-7, docs 12.3): độ ổn định — trong mỗi kỳ, cặp có mặt khi cả hai URL đều đáng kể cho cùng một truy vấn */
    var per = (opts.gscPeriods || []).filter(Array.isArray), perHit = {};
    if (per.length >= 2) per.forEach(function (rowsP, pi) {
      var bq = {}; rowsP.forEach(function (r) { if (!r || !r.query || !r.page || tmQuery(r.page).variant) return; var qk = qNorm(r.query); if (qk) (bq[qk] = bq[qk] || []).push(r); });
      Object.keys(bq).forEach(function (qk) {
        var m = {}; bq[qk].forEach(function (r) { var k = canHost(r.page); k = (canonOf || {})[k] || k; var x = m[k] = m[k] || { imp: 0, pw: 0 }; x.imp += r.impressions || 0; x.pw += (r.position || 0) * (r.impressions || 0); });
        var ks = Object.keys(m), tot = ks.reduce(function (a, k) { return a + m[k].imp; }, 0);
        var sig = ks.filter(function (k) { var x = m[k]; return x.imp >= Math.max(10, tot * 0.1) && !(x.pw && x.pw / x.imp > 30); });
        for (var i = 0; i < sig.length; i++) for (var j = i + 1; j < sig.length; j++) { var pk = canKey(sig[i], sig[j]); (perHit[pk] = perHit[pk] || {})[pi] = 1; }
      });
    });
    var gDays = opts.gscDays > 0 ? opts.gscDays : null;
    var LV = { real: 3, suspect: 2, low: 1, nodata: 0 };
    var list = Object.keys(out).map(function (k) {
      var o = out[k]; o.queries.sort(function (x, y) { return (x.low - y.low) || y.total - x.total; });
      var strong = o.queries.filter(function (q) { return !q.low; }), weakQ = o.queries.length - strong.length;
      var qImp = strong.reduce(function (a, q) { return a + q.total; }, 0);
      /* 10/12/2026 (docs 10.4): bằng chứng mạnh = nhiều truy vấn đủ dữ liệu cùng có hai URL; dữ liệu quét là tín hiệu hỗ trợ; tổng lượt hiển thị không là bằng chứng */
      var crawlOk = o.crawlLevel === "suspect";
      o.level = strong.length >= 2 || strong.length === 1 && crawlOk ? "real" : strong.length === 1 ? "suspect" : o.crawlLevel || "nodata";
      var stable = strong.length && strong.every(function (q) { return q.a.pos != null && q.b.pos != null && q.a.pos <= 20 && q.b.pos <= 20; });
      o.conf = strong.length >= 3 || strong.length >= 2 && stable ? "high" : o.level === "real" ? "medium" : "low";
      if (strong.length) o.reasons.push(strong.length + " truy vấn đủ dữ liệu cùng có hai URL" + (stable ? ", cả hai đều trong top 20" : ""));
      if (weakQ) o.reasons.push(weakQ + " truy vấn thiếu dữ liệu (tổng dưới " + minImp + " lượt hiển thị)");
      /* 10/12/2026 (can-7, docs 12.1–12.3) */
      o.content = !o.queries.length;
      if (o.content) o.reasons.push("Chỉ giống nội dung, chưa có truy vấn Google nào cho thấy hai trang cùng hiển thị");
      if (!o.content && gDays && gDays < 28 && o.conf === "high") { o.conf = "medium"; o.reasons.push("Dữ liệu Search Console chỉ " + gDays + " ngày (dưới 28): tín hiệu yếu"); }
      o.periods = null; o.nPeriods = per.length >= 2 ? per.length : null; o.stable = null;
      if (o.nPeriods && !o.content) {
        var hp = perHit[canKey(canHost(o.a), canHost(o.b))] || {}; o.periods = Object.keys(hp).length;
        if (o.periods >= 2) { o.stable = true; o.reasons.push("Cùng tranh truy vấn ở " + o.periods + "/" + o.nPeriods + " kỳ 28 ngày: ổn định"); }
        else if (o.periods === 1) { o.stable = false; o.conf = "low"; o.reasons.push("Chỉ tranh nhau ở 1/" + o.nPeriods + " kỳ 28 ngày: có thể chỉ là dao động"); }
      }
      /* 09/12/2026: lượt hiển thị theo log để không lấn át độ giống (0–100) và cùng model */
      o.weight = LV[o.level] * 1000 + 100 * Math.log10(1 + qImp) + (o.score || 0) + (o.sameModel ? 50 : 0) + (o.stable ? 500 : 0);
      var kp = keepOf([{ key: canHost(o.a), url: o.a, w: "a" }, { key: canHost(o.b), url: o.b, w: "b" }], [o]);
      o.keep = kp.sure ? (kp.url === o.a ? "a" : "b") : null; o.keepSure = kp.sure; o.keepWhy = kp.why;
      return o;
    }).sort(function (x, y) { return y.weight - x.weight; });
    gsc.pairs = list.filter(function (o) { return o.source !== "crawl"; }).length;
    /* 10/12/2026 (docs 10.6): URL ưu tiên xem xét — ý định của nhóm truy vấn → click → độ phủ truy vấn → nội dung.
       Không đủ dữ liệu (không có truy vấn đủ tin cậy, hoặc mọi tiêu chí bằng nhau) → không chọn. */
    function keepOf(P, pairs) {
      var gi = {}, anyStrong = false, st = {};
      P.forEach(function (p) { st[p.key] = { url: p.url, clk: 0, cov: {}, words: (info[p.key] || {}).words || 0, intent: (info[p.key] || {}).intent || null }; });
      pairs.forEach(function (o) {
        var ka = canHost(o.a), kb = canHost(o.b);
        o.queries.forEach(function (q) {
          if (q.low) return; anyStrong = true;
          var it = intentOf(q.q); if (it) gi[it] = (gi[it] || 0) + q.total;
          if (st[ka]) st[ka].clk += q.a.clk || 0; if (st[kb]) st[kb].clk += q.b.clk || 0;
          var pa = q.a.pos == null ? 99 : q.a.pos, pb = q.b.pos == null ? 99 : q.b.pos, qk = qNorm(q.q);
          if (pa < pb && st[ka]) st[ka].cov[qk] = 1; else if (pb < pa && st[kb]) st[kb].cov[qk] = 1;
        });
      });
      if (!anyStrong) return { url: null, sure: false, why: "Chưa đủ dữ liệu Search Console để chọn" };
      var g = Object.keys(gi).sort(function (x, y) { return gi[y] - gi[x]; })[0] || null;
      var L = Object.keys(st).map(function (k) { var s = st[k]; return { url: s.url, v: [g && s.intent === g ? 1 : 0, s.clk, Object.keys(s.cov).length, s.words] }; });
      L.sort(function (x, y) { for (var i = 0; i < 4; i++) if (x.v[i] !== y.v[i]) return y.v[i] - x.v[i]; return 0; });
      if (L.length < 2) return { url: L[0] && L[0].url, sure: !!L[0], why: "" };
      var by = -1; for (var i = 0; i < 4; i++) if (L[0].v[i] !== L[1].v[i]) { by = i; break; }
      if (by < 0) return { url: null, sure: false, why: "Các URL ngang nhau, chưa đủ dữ liệu để chọn" };
      return { url: L[0].url, sure: true, why: ["Hợp ý định nhóm truy vấn (" + INAME[g] + ")", "Nhiều click hơn trên truy vấn tranh nhau", "Đứng vị trí tốt hơn ở nhiều truy vấn hơn", "Nội dung dài hơn"][by] };
    }
    /* 02/12/2026: gom cặp thành CỤM (union-find) — 10 trang cùng một sản phẩm là 1 cụm, không phải 45 cặp.
       Chỉ nối khi cùng mã model hoặc trùng thật. 10/12/2026: kết luận vẫn theo từng cặp — không suy A–C từ A–B và B–C (docs 10.5) */
    var par = {}; function fd(x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }
    function chain(o) { return o.sameModel || o.level === "real"; }
    list.forEach(function (o) { if (!chain(o)) return; var a = canHost(o.a), b = canHost(o.b); if (par[a] == null) par[a] = a; if (par[b] == null) par[b] = b; var ra = fd(a), rb = fd(b); if (ra !== rb) par[ra] = rb; });
    var cm = {};
    list.forEach(function (o) {
      var r = chain(o) ? fd(canHost(o.a)) : "pair:" + o.key, c = cm[r]; if (!c) c = cm[r] = { pairs: [], list: [], pages: {}, level: "nodata", conf: "low", weight: 0, models: {}, scores: [], content: true };
      c.pairs.push(o.key); if (!o.content) c.content = false; if (o.stable) c.stable = true; c.list.push(o); if (LV[o.level] > LV[c.level]) c.level = o.level;
      if ({ high: 3, medium: 2, low: 1 }[o.conf] > { high: 3, medium: 2, low: 1 }[c.conf]) c.conf = o.conf;
      c.weight = Math.max(c.weight, o.weight); if (o.score != null) c.scores.push(o.score);
      (o.models || []).forEach(function (m) { c.models[m] = 1; });
      [["a", o.a], ["b", o.b]].forEach(function (s) { var w = s[0], k = canHost(s[1]), pg_ = c.pages[k];
        if (!pg_) pg_ = c.pages[k] = { key: k, url: s[1], title: o[w + "Title"], h1: o[w + "H1"], words: o[w + "Words"] || 0, clk: 0 };
        o.queries.forEach(function (q) { pg_.clk += (!q.low && q[w] && q[w].clk) || 0; }); });
    });
    var clusters = Object.keys(cm).map(function (r) {
      var c = cm[r], pages = Object.keys(c.pages).map(function (k) { return c.pages[k]; });
      var kp = keepOf(pages, c.list);
      pages.sort(function (x, y) { return (y.url === kp.url) - (x.url === kp.url) || (y.clk - x.clk) || (y.words - x.words); });
      var avg = c.scores.length ? Math.round(c.scores.reduce(function (a, b) { return a + b; }, 0) / c.scores.length) : null;
      /* "gần như giống hệt": title/H1/đường dẫn giống ≥ 80% VÀ số chữ nội dung chênh ≤ 15% (cùng model khác thông số thường lệch nội dung) */
      var wd = pages.map(function (p) { return p.words || 0; }).filter(Boolean), wOk = wd.length === pages.length && Math.min.apply(null, wd) / Math.max.apply(null, wd) >= 0.85;
      var n = pages.length;
      return { id: r.indexOf("pair:") === 0 ? r : canHost(pages[0].url), pairs: c.pairs, pages: pages, keep: kp.url, keepSure: kp.sure, keepWhy: kp.why, level: c.level, conf: c.conf, models: Object.keys(c.models), score: avg,
        content: c.content, stable: !!c.stable, unlinked: n * (n - 1) / 2 - c.pairs.length, nearDup: avg != null && avg >= 80 && wOk, weight: c.weight + n * 5 };
    }).sort(function (x, y) { return y.weight - x.weight; });
    return { clusters: clusters, pairs: list, total: list.length, pages: pg.length, gsc: gsc, intentSkip: intentSkip, lowN: lowN, affixes: aff.map(function (a) { return a.slice(2); }) };
  }
  /* 10/12/2026 (docs 12.4): độ chính xác cảnh báo theo mức — từ kết luận người dùng (dec[k] = { st, lv }), pairs để lấy mức hiện tại khi dec chưa lưu mức */
  function canAccuracy(dec, pairs) {
    var cur = {}; (pairs || []).forEach(function (p) { cur[p.key] = p.content ? "content" : p.level; });
    var out = {}; ["real", "suspect", "low", "nodata", "content"].forEach(function (l) { out[l] = { ok: 0, wrong: 0, todo: 0, rate: null, warn: false }; });
    var seen = {};
    Object.keys(dec || {}).forEach(function (k) { var d = dec[k] || {}, l = d.lv || cur[k]; if (!out[l]) return; seen[k] = 1; if (d.st === "issue") out[l].ok++; else if (d.st === "ignored") out[l].wrong++; else out[l].todo++; });
    (pairs || []).forEach(function (p) { if (!seen[p.key] && out[cur[p.key]]) out[cur[p.key]].todo++; });
    Object.keys(out).forEach(function (l) { var s = out[l], n = s.ok + s.wrong; if (n) s.rate = Math.round(s.wrong / n * 100); s.warn = n >= 10 && s.wrong / n >= 0.5; });
    return out;
  }
  /* Đọc CSV Search Console (cần cột truy vấn + trang). Nhận tiêu đề tiếng Việt hoặc tiếng Anh, dấu phẩy hoặc chấm phẩy hoặc tab. */
  function parseGscCsv(text) {
    text = String(text || "").replace(/^﻿/, "");
    var first = text.split(/\r?\n/)[0] || "", sep = (first.match(/\t/g) || []).length > (first.match(/,/g) || []).length ? "\t" : (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : ",";
    var rows = [], row = [], cur = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
      if (c === '"') q = true; else if (c === sep) { row.push(cur); cur = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; } else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    if (rows.length < 2) return { error: "File trống hoặc không đọc được." };
    var H = rows[0].map(function (h) { return normalizeVN(h); });
    function col(re) { for (var k = 0; k < H.length; k++) if (re.test(H[k])) return k; return -1; }
    var cq = col(/^(top )?(queries|query|truy van|tu khoa|keyword)/), cp = col(/^(top )?(pages?|landing page|trang|url|dia chi)/), cc = col(/^(clicks?|luot nhap|so lan nhap)/), ci = col(/^(impressions?|luot hien thi|so lan hien thi)/), cpos = col(/^(position|average position|vi tri)/);
    if (cq < 0 || cp < 0) return { error: "File cần có cả cột Truy vấn (Query) và cột Trang (Page/URL). File xuất mặc định của Search Console tách riêng hai bảng nên không đủ; xem hướng dẫn bên dưới." };
    function num(v) { v = String(v || "").replace(/%/g, "").trim(); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) v = v.replace(/\./g, "").replace(",", "."); else v = v.replace(",", "."); var n = parseFloat(v); return isNaN(n) ? 0 : n; }
    var out = [];
    for (var r = 1; r < rows.length; r++) { var x = rows[r]; if (!x[cq] || !x[cp]) continue; out.push({ query: x[cq].trim(), page: x[cp].trim(), clicks: cc >= 0 ? num(x[cc]) : 0, impressions: ci >= 0 ? num(x[ci]) : 0, position: cpos >= 0 ? num(x[cpos]) : null }); }
    if (!out.length) return { error: "Không có dòng dữ liệu nào có đủ truy vấn và trang." };
    return { rows: out.slice(0, 50000), truncated: out.length > 50000 };
  }
  /* ---------- 12. Topical Map (Core – Outer), mô hình Topical Map của Koray: Khuyến nghị, không phải tài liệu Google ---------- */
  var CORE_RE = /\/(dich-vu|san-pham|service|services|product|products|shop|cua-hang|bang-gia|pricing|bao-gia|cho-thue|collections?|danh-muc|category)(\/|$|-)/i;
  /* 01/12/2026: thêm "blogs" (Shopify dùng /blogs/…); trước đây /blogs/ không khớp nên bài viết bị xếp Core */
  var OUTER_RE = /\/(blogs?|tin-tuc|news|bai-viet|kien-thuc|huong-dan|cam-nang|kinh-nghiem|hoi-dap|faq|guide|wiki|tips?|review|danh-gia)(\/|$|-)/i;
  /* 22/12/2026 (docs 21.2): trang thương hiệu, tour; và trang liệt kê sản phẩm có schema CollectionPage + ItemList (chuyên mục blog thường không có ItemList) */
  var BRAND_RE = /\/(thuong-hieu|nhan-hieu|brands?)\/[^\/]+/i, TOUR_RE = /\/tours?\/[^\/]+/i, NEWS_T = /^(tin tức|blog|kiến thức|cẩm nang|kinh nghiệm|hướng dẫn|bài viết|chuyên mục)(\s|$)/i;
  function tmListing(p) {
    var ld = p.ldTypes || [], path = canPath(p.finalUrl || p.url);
    if (p.articleHint || p.artLd || OUTER_RE.test(path) || ld.some(function (t) { return /Article|BlogPosting/.test(t); })) return "";
    if (BRAND_RE.test(path)) return "cat";
    if (ld.indexOf("CollectionPage") >= 0 && ld.indexOf("ItemList") >= 0 && !NEWS_T.test(String(p.title || "").trim())) return "cat";
    return TOUR_RE.test(path) ? "prod" : "";
  }
  var SVC_RE = /\/(dich-vu|service|services|cho-thue|thue-|bang-gia|bao-gia|pricing|sua-chua|bao-duong|lap-dat|van-chuyen)/i;
  var PILLAR_WORDS = 1500, PILLAR_LINKS = 5; /* Pillar: bài dài (đếm theo âm tiết), ≥ 4 H2, dẫn link tới ≥ 5 bài cùng chủ đề */
  var SKIP_RE =/\/(gioi-thieu|ve-chung-toi|about|lien-he|contact|chinh-sach|privacy|policy|dieu-khoan|terms|cookie|tuyen-dung|careers?|login|dang-nhap|cart|gio-hang|tag|author|search|tim-kiem|page\/\d+|404|500)(\/|$)/i;
  /* noisyHint: dấu hiệu "trang sản phẩm" (nút mua + giá) xuất hiện trên đa số trang → do khung giao diện chung (giỏ hàng, sản phẩm gợi ý), bỏ qua */
  /* 02/12/2026 (tmap-3): siteLd = loại schema có trên > 50% trang (khung chung của theme, vd LocalBusiness/Service ở footer) → không dùng để phân loại.
     Bỏ LocalBusiness khỏi dấu hiệu Core (là schema của doanh nghiệp, không phải của trang).
     Trang nằm trong /blog/, /tin-tuc/… chỉ thành Core khi có bằng chứng SẢN PHẨM thật (og:type=product, schema Product, /products/),
     không chỉ vì có giá + nút mua (thường là khối "sản phẩm liên quan" chèn trong bài). */
  function tmClass(p, siteLd) {
    siteLd = siteLd || {};
    var path = canPath(p.finalUrl || p.url), hint = p.productHint;
    var ld = (p.ldTypes || []).filter(function (t) { return !(typeof siteLd === "function" ? siteLd(p, t) : siteLd[t]); });
    var realProd = p.ogType === "product" || !!p.prod || ld.some(function (t) { return /^(Product|ProductGroup)$/.test(t); }) || /\/products?\//i.test(path);
    if (path === "/" || path === "") return "home";
    if (SKIP_RE.test(path)) return "other";
    if (p.pageType === "product" || p.pageType === "collection") return "core";
    if (p.pageType === "article") return "outer";
    if (p.pageType === "bloglist") return "other";
    /* 21/12/2026 (docs 19.2): trang chính sách nhận theo tiêu đề khi đường dẫn không lộ (vd /pages/chinh-sach-bao-mat, /pages/frontpage) */
    var tt0 = String(p.title || "").split(/\s+[-|\u2013\u2014:\u00bb]\s+/)[0].trim().toLowerCase();
    if (/^(chính sách|điều khoản)(\s|$)/.test(tt0) || /^(giới thiệu|trang chủ|liên hệ|about us|hỏi đáp về thanh toán|hướng dẫn mua hàng|hướng dẫn thanh toán)$/.test(tt0)) return "other";
    /* bài review thường gắn schema Product kèm Review → trong /blog/ chỉ tin og:type=product hoặc đường dẫn /products/ */
    if (OUTER_RE.test(path) && !(p.ogType === "product" || /\/products?\//i.test(path))) return "outer"; /* /blog/, /tin-tuc/… luôn là Outer dù chữ trong slug giống trang dịch vụ */
    /* 09/12/2026: schema Service chỉ tính khi trang không có dấu hiệu bài viết; Offer đứng riêng không đủ để là Core (bài viết hay gắn Offer khi nhắc tới dịch vụ) */
    var svcLd = ld.indexOf("Service") >= 0 && !(p.articleHint || p.artLd || ld.some(function (t) { return /Article|BlogPosting/.test(t); }));
    if (hint || realProd || CORE_RE.test(path) || svcLd || tmListing(p)) return "core";
    if (p.articleHint || p.artLd || p.faqLd || OUTER_RE.test(path) || ld.some(function (t) { return /Article|BlogPosting|FAQPage|HowTo/.test(t); })) return "outer";
    /* 02/12/2026: trang dài nhưng có dấu hiệu sản phẩm (kể cả đã bị khử nhiễu) không coi là bài viết */
    return p.words >= 600 && !p.productHint ? "outer" : "other";
  }
  /* 08/12/2026: tham số URL cho Topical Map.
     TRACK: tham số đo lường, bỏ đi (không đổi nội dung). VARIANT: phân trang/sắp xếp/lọc — trang biến thể, không xét làm chủ đề.
     Tham số còn lại coi là tham số chức năng (vd ?id=12) và giữ trong khóa trang. */
  var TRACK_Q = /^(utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid|yclid|dclid|mc_cid|mc_eid|_ga|_gl|_hs\w+|srsltid|zarsrc|ref|ref_src|igshid|si|spm|fb_action_ids|fb_source)$/i;
  /* chỉ những tham số chắc chắn là biến thể; "page", "pg"… chỉ tính là phân trang khi giá trị là số (?page=about của site PHP là trang thật) */
  var VARIANT_Q = /^(sort|sortby|sort_by|orderby|limit|per_page|perpage|min_price|max_price|filter_\w+|replytocom|add-to-cart|amp|s|search)$/i, PAGE_Q = /^(page|paged|pg|pagenum|p_page)$/i;
  function tmQuery(u) {
    try { var x = new URL(u), keep = [], variant = false; x.searchParams.forEach(function (v, k) { if (TRACK_Q.test(k)) return; if (VARIANT_Q.test(k) || PAGE_Q.test(k) && /^\d+$/.test(v)) { variant = true; return; } keep.push([k, v]); }); keep.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; }); return { q: keep.map(function (p) { return encodeURIComponent(p[0]) + "=" + encodeURIComponent(p[1]); }).join("&"), variant: variant }; } catch (e) { return { q: "", variant: false }; }
  }
  function tmKey(u) { var q = tmQuery(u).q; return canUrl(u) + (q ? "?" + q : ""); }
  /* khóa bỏ qua http/https và www — dùng để so khớp */
  function tmHostKey(u) { var q = tmQuery(u).q; return canHostRaw(u) + (q ? "?" + q : ""); }
  var PAGE_LD =/^(Product|ProductGroup|Article|BlogPosting|NewsArticle|FAQPage|HowTo|Recipe|Event|JobPosting)$/;
  function tmTemplateLd(pg) {
    var hasSig = pg.some(function (p) { return p.ldSig && Object.keys(p.ldSig).length; });
    var old = tmTemplateOld(pg);
    if (hasSig) {
      var byT = {}, nT = {};
      pg.forEach(function (p) { var s = p.ldSig || {}; Object.keys(s).forEach(function (t) { nT[t] = (nT[t] || 0) + 1; var m = byT[t] || (byT[t] = {}); m[s[t]] = (m[s[t]] || 0) + 1; }); });
      var tpl = {}; Object.keys(byT).forEach(function (t) { Object.keys(byT[t]).forEach(function (h) { var c = byT[t][h]; if (c >= 3 && c >= nT[t] * 0.5) tpl[t + "|" + h] = 1; }); });
      /* trang quét bằng bản cũ (chưa có ldSig) trong cùng dữ liệu → dùng quy tắc cũ cho riêng trang đó */
      return function (p, t) { var h = p.ldSig && p.ldSig[t]; if (!h) return !!old[t]; return !!tpl[t + "|" + h]; };
    }
    return old;
  }
  function tmTemplateOld(pg) {
    var siteLd = {}, ldN = {};
    if (pg.length >= 10) { pg.forEach(function (p) { var seen = {}; (p.ldTypes || []).forEach(function (t) { if (!seen[t]) { seen[t] = 1; ldN[t] = (ldN[t] || 0) + 1; } }); }); Object.keys(ldN).forEach(function (t) { if (ldN[t] > pg.length * 0.5 && !PAGE_LD.test(t)) siteLd[t] = 1; }); }
    return siteLd;
  }
  /* 19/12/2026 (v1.1, docs 15.1): từ thương mại — không dùng để ghép cụm (vẫn giữ trong dữ liệu trang). Không có "ban" (bàn), "nhat" (Nhật), "cao", "mua". */
  var TM_COMM = {}; "gia tot re giao nhanh tan noi cong trinh chinh hang bao hanh uy tin mien phi cung cap cho thue khuyen mai doi tra uu dai hotline ngay chat luong dich vu tai".split(" ").forEach(function (w) { TM_COMM[w] = 1; });
  function tmComm(k) { var a = String(k).split(" "); return a.every(function (w) { return !!TM_COMM[w]; }); }
  /* 19/12/2026 (docs 16.1): chuẩn hóa GIỮ DẤU — chỉ dùng cho bước gắn bài vào Core. NFC, chữ thường, đ ≠ d, bỏ ký tự đặc biệt như normalizeVN */
  /* docs 16.1: hai kiểu đặt dấu thanh (thuỷ/thủy, hoà/hòa, khoẻ/khỏe) → kiểu mới: oa/oe/uy cuối âm tiết đặt dấu trên chữ đầu; "quý" giữ nguyên */
  function vnTone(s) { var T = "([\\u0300\\u0301\\u0303\\u0309\\u0323])"; return s.normalize("NFD").replace(new RegExp("(?<!q)o([ae])" + T + "(?![\\p{L}\\p{M}])", "gu"), "o$2$1").replace(new RegExp("(?<!q)uy" + T + "(?![\\p{L}\\p{M}])", "gu"), "u$1y").normalize("NFC"); }
  function normVNKeep(s) { return vnTone(String(s || "").normalize("NFC").toLowerCase()).replace(/[“”"'`’]/g, " ").replace(/[,;:!?()\[\]{}|]/g, " ").replace(/[^\p{L}\p{N}\s\/.-]/gu, " ").replace(/\.(\s|$)/g, " ").replace(/\s+/g, " ").trim(); }
  /* docs 16.2: từ thương mại có dấu — "bàn", "Nhật", "cao", "mua" không cần ngoại lệ nữa vì có dấu đã phân biệt */
  var TM_COMM_K = {}; "mua mẫu giá tốt rẻ giao nhanh tận nơi công trình chính hãng bảo hành uy tín miễn phí cung cấp cho thuê khuyến mãi đổi trả ưu đãi hotline ngày chất lượng dịch vụ tại".split(" ").forEach(function (w) { TM_COMM_K[w] = 1; });
  function tmCommK(k) { var a = String(k).split(" "); return a.every(function (w) { return !!TM_COMM_K[w]; }); }
  /* docs 16.1: từ dừng CÓ DẤU (bản tương ứng của STOP) — so theo bản bỏ dấu làm mất "bàn" vì "ban" = "bạn" */
  var STOP_K = "và là của có cho các những một như thì ở tại với đến từ về trong khi được bị để hay hoặc nào gì này đó kia rằng nếu mà cũng còn nhiều ít rất quá làm sẽ đã đang chưa không nên cần thế hơn nhất bạn tôi chúng ta mình họ nó".split(" ");
  var TM_ACC = ["phụ tùng", "linh kiện", "bo mạch", "phụ kiện"]; /* docs 16.2: mặc định; dự án đổi bằng opts.accWords */
  /* 19/12/2026 (v1.1, docs 15.2): tiêu đề khung giao diện — có trên ≥ 30% (≥ 5) trang VÀ nằm trong khối ≥ 3 tiêu đề lặp khác nhau liền nhau trên ≥ 50% số trang có nó */
  function tmTplHeads(pg) {
    var res = { keys: {}, list: [] }; if (pg.length < 20) return res;
    var nk = function (h) { return normalizeVN(decodeEnt(String(h[1] || ""))).trim(); };
    var df = {}, orig = {}; pg.forEach(function (p) { var s = {}; (p.heads || []).forEach(function (h) { if (h[0] >= 2) { var k = nk(h); if (k && !s[k]) { s[k] = 1; df[k] = (df[k] || 0) + 1; if (!orig[k]) orig[k] = decodeEnt(String(h[1])).trim(); } } }); });
    var lim = Math.max(5, pg.length * 0.3), cand = {}; Object.keys(df).forEach(function (k) { if (df[k] >= lim) cand[k] = 1; });
    var inRun = {};
    pg.forEach(function (p) {
      var run = [], seen = {};
      function flush() { var d = {}; run.forEach(function (k) { d[k] = 1; }); if (Object.keys(d).length >= 3) Object.keys(d).forEach(function (k) { if (!seen[k]) { seen[k] = 1; inRun[k] = (inRun[k] || 0) + 1; } }); run = []; }
      (p.heads || []).forEach(function (h) { var k = h[0] >= 2 ? nk(h) : ""; if (cand[k]) run.push(k); else flush(); }); flush();
    });
    Object.keys(cand).forEach(function (k) { if ((inRun[k] || 0) >= df[k] * 0.5) { res.keys[k] = 1; res.list.push({ key: k, t: orig[k], n: df[k] }); } });
    res.list.sort(function (a, b) { return b.n - a.n; });
    return res;
  }
  function topicMap(pages, opts) {
    opts = opts || {}; var cls = opts.cls || {};
    /* 02/12/2026 (tmap-2): bỏ tên thương hiệu theo CẢ CỤM (không xóa từng từ — "Máy xây dựng…" từng làm mất "máy", "xây", "dựng") */
    var brandPh = (opts.brandWords || []).map(function (w) { return normalizeVN(decodeEnt(w)).trim(); }).filter(function (w) { return w.length >= 3; });
    var SY = synMake(opts.syn); /* docs 14.1 */
    function noBrand(s) { var x = " " + normalizeVN(s) + " "; brandPh.forEach(function (b) { x = x.split(" " + b + " ").join(" "); }); return SY.apply(x); }
    var canUrl = tmKey; /* trong Topical Map: khóa trang giữ tham số chức năng (đã bỏ tham số đo lường) */
    /* 08/12/2026: không loại mọi URL có "?" nữa. Bỏ trang biến thể (phân trang/sắp xếp/lọc); URL có tham số chức năng mà canonical trỏ sang URL khác → bản trùng, bỏ; gộp URL trùng khóa */
    var seenK = {};
    var pg = httpsFirst(pages).filter(function (p) {
      var u = p.finalUrl || p.url; if (!(p.finalStatus === 200 && p.title !== undefined && !p.noindex)) return false;
      var tq = tmQuery(u); if (tq.variant) return false;
      var k = tmKey(u); if (tq.q && p.canonical) { var ck; try { ck = tmKey(new URL(p.canonical, u).href); } catch (e) { ck = k; } var nw = function (s) { return s.replace(/^https?:\/\/(www\.)?/, ""); }; if (nw(ck) !== nw(k)) return false; }
      var hk0 = tmHostKey(u); if (seenK[hk0]) return false; seenK[hk0] = 1; return true;
    });
    /* 08/12/2026: link/breadcrumb trỏ tới trang bằng http/www hoặc URL cũ trước chuyển hướng vẫn khớp với khóa trang (khóa trang giữ nguyên dạng cũ để không mất quyết định đã lưu) */
    var hkMap = {}; pg.forEach(function (p) { var k = tmKey(p.finalUrl || p.url); hkMap[tmHostKey(p.finalUrl || p.url)] = k; if (p.url) { var h0 = tmHostKey(p.url); if (!hkMap[h0]) hkMap[h0] = k; } });
    canUrl = function (u) { return hkMap[tmHostKey(u)] || tmKey(u); };
    pg = denoiseHints(pg); /* khử nhiễu productHint toàn site trước khi phân loại */
    var tplH = tmTplHeads(pg);
    if (tplH.list.length) pg = pg.map(function (p) { return Object.assign({}, p, { heads: (p.heads || []).filter(function (h) { return !(h[0] >= 2 && tplH.keys[normalizeVN(decodeEnt(String(h[1] || ""))).trim()]); }) }); });
    /* 08/12/2026: schema khung = khối schema có NỘI DUNG giống hệt (cùng mã băm) trên ≥ 3 trang và ≥ 50% số trang mang loại đó.
       Chỉ bỏ ở trang có đúng khối lặp đó; Product riêng của từng trang sản phẩm (nội dung khác nhau) vẫn là tín hiệu.
       Dữ liệu quét cũ chưa có mã băm: dùng quy tắc > 50% số trang như trước, nhưng không áp cho loại gắn với từng trang (Product, Article, FAQ, HowTo). */
    var siteLd = tmTemplateLd(pg);
    var aff = titleAffixes(pg.map(function (p) { return decodeEnt(p.title); })); /* bỏ đuôi/đầu title lặp (vd "- Máy Xây Dựng Siêu Việt") */
    /* 19/12/2026 (docs 16.2): từ có dấu từ title + H1 (slug luôn không dấu nên không dùng); bỏ cụm thương hiệu so theo bản bỏ dấu; từ dừng theo danh sách có dấu STOP_K */
    var brandTok = brandPh.map(function (b) { return b.split(" "); });
    /* 22/12/2026 (docs 21.4): "Top 10 …" là dạng bài liệt kê, không phải chủ đề ("Top Handle" không có số thì giữ) */
    function noTop(s) { return String(s).normalize("NFC").replace(/(^|\s)top\s*\d+\+?(?=\s|$)/gi, " ").replace(/(miễn phí|free|mien phi) (vận chuyển|giao hàng|van chuyen|giao hang)/gi, " "); } /* docs 23.3: "miễn phí vận chuyển" là câu bán hàng, không phải chủ đề */
    function kTerms(s) {
      var tk = SY.applyK(normVNKeep(s)).split(/[\s\/.-]+/).filter(Boolean), st = tk.map(function (w) { return stripMarks(w).toLowerCase(); }), drop = {};
      brandTok.forEach(function (b) { for (var i = 0; i + b.length <= st.length; i++) { var ok = true; for (var j = 0; j < b.length; j++) if (st[i + j] !== b[j]) { ok = false; break; } if (ok) for (var j2 = 0; j2 < b.length; j2++) drop[i + j2] = 1; } });
      return tk.filter(function (w, i) { return !drop[i] && w.length > 1 && STOP_K.indexOf(w) < 0 && !/^\d+$/.test(w); });
    }
    var info = pg.map(function (p) {
      var u = canUrl(p.finalUrl || p.url), path = canPath(p.finalUrl || p.url), slug = (path.split("/").filter(Boolean).slice(-1)[0] || "").replace(/[-_]+/g, " ");
      var ktxt = [stripAffix(decodeEnt(p.title), aff), decodeEnt((p.h1text || []).join(" "))].join(" "), dia = DIA_CTX.test(ktxt.normalize("NFC")) || !/[^\x00-\x7f]/.test(ktxt) && DIA_CTX0.test(ktxt);
      var t = terms(noBrand(noTop([ktxt, slug].join(" ")))).filter(function (w) { return !/^\d+$/.test(w); });
      var set = {}; t.forEach(function (w) { set[w] = 1; }); for (var i = 0; i + 1 < t.length; i++) set[t[i] + " " + t[i + 1]] = 2;
      var models = t.filter(function (w) { return MODEL_RE.test(w) && !UNIT_RE.test(w) && !SIZE_RE.test(w) && !SPEC_RE.test(w) && !(DIA_RE.test(w) && dia); });
      var kt = kTerms(noTop(ktxt)), kset = {};
      kt.forEach(function (w) { kset[w] = 1; }); for (var ki = 0; ki + 1 < kt.length; ki++) kset[kt[ki] + " " + kt[ki + 1]] = 2;
      /* docs 16.3: trang không dấu = title + H1 không có chữ nào ngoài ASCII */
      var noMark = !/[^\x00-\x7f]/.test(ktxt);
      var links = {}; (p.links || []).forEach(function (l) { links[canUrl(l)] = 1; });
      /* 09/12/2026: link trong nội dung chính (bỏ menu, thanh bên, chân trang) cho điểm Pillar; dữ liệu quét cũ chưa có thì dùng mọi link */
      var blinks = links; if (Array.isArray(p.bodyLinks)) { blinks = {}; p.bodyLinks.forEach(function (l) { blinks[canUrl(l)] = 1; }); }
      var auto = tmClass(p, siteLd), isCat = p.pageType === "collection" || !p.prod && tmListing(p) === "cat" || /\/(collections?|danh-muc|category|categories)(\/|$)/i.test(path);
      /* 02/12/2026 (tmap-4): loại chi tiết — cat (Core danh mục), prod (Core sản phẩm), svc (Core dịch vụ), pillar, cluster, other, home */
      var h2 = (p.heads || []).filter(function (h) { return h[0] === 2; }).length, h23 = (p.heads || []).filter(function (h) { return h[0] === 2 || h[0] === 3; }).length;
      var kind = auto === "core" ? (isCat ? "cat" : SVC_RE.test(path) && !/\/products?\//i.test(path) && p.pageType !== "product" ? "svc" : "prod") : auto === "outer" ? "cluster" : auto; /* Pillar chọn sau, theo từng chủ đề */
      /* 04/12/2026: quy tắc người dùng tự đặt: đường dẫn chứa chuỗi → loại (đứng trước dự đoán, đứng sau sửa tay từng trang) */
      var lp = path; try { lp = decodeURIComponent(path); } catch (e) { } lp = String(lp).toLowerCase();
      for (var ri = 0; ri < (opts.rules || []).length; ri++) { var ru = opts.rules[ri]; if (ru && ru.p && lp.indexOf(String(ru.p).toLowerCase()) >= 0) { kind = ru.c; break; } }
      var saved = cls[u]; if (saved === "core") saved = /^(cat|prod|svc)$/.test(kind) ? kind : "prod"; else if (saved === "outer") saved = /^(pillar|cluster)$/.test(kind) ? kind : "cluster";
      var k2 = saved || kind;
      return { url: p.finalUrl || p.url, key: u, title: decodeEnt(p.title), short: stripAffix(decodeEnt(p.title), aff) || decodeEnt(p.title), h1: decodeEnt((p.h1text || [])[0]), words: p.words || 0, h2: h2, h23: h23, set: set, kset: kset, noMark: noMark, models: models, links: links, blinks: blinks, crumbs: (p.crumbs || []).map(canUrl), auto: kind, kind: k2, cls: /^(cat|prod|svc)$/.test(k2) ? "core" : /^(pillar|cluster)$/.test(k2) ? "outer" : k2, cat: k2 === "cat", manual: !!saved };
    });
    /* Từ/cụm có trên > 15% số trang là từ chung của website, không dùng để ghép cụm */
    if (info.length >= 20) {
      var df = {}; info.forEach(function (x) { Object.keys(x.set).forEach(function (k) { df[k] = (df[k] || 0) + 1; }); });
      /* giữ lại từ có trong tên trang danh mục (vd "xe lu", "máy đầm cóc") — đó là chủ đề, không phải từ chung */
      var keepW = {}; info.forEach(function (x) { if (x.cat) Object.keys(x.set).forEach(function (k) { keepW[k] = 1; }); });
      var lim = info.length * 0.15; info.forEach(function (x) { Object.keys(x.set).forEach(function (k) { if (df[k] > lim && !keepW[k]) delete x.set[k]; }); });
      /* docs 16.2: lọc như trên cho bộ từ có dấu */
      var kdf = {}, keepK = {}; info.forEach(function (x) { Object.keys(x.kset).forEach(function (k) { kdf[k] = (kdf[k] || 0) + 1; if (x.cat) keepK[k] = 1; }); });
      info.forEach(function (x) { Object.keys(x.kset).forEach(function (k) { if (kdf[k] > lim && !keepK[k]) delete x.kset[k]; }); });
    }
    function sim(a, b) { var sa = Object.keys(a.set), bi = 0, uni = 0; sa.forEach(function (k) { if (b.set[k]) { if (a.set[k] === 2) bi++; else uni++; } }); var inter = bi + uni, all = sa.length + Object.keys(b.set).length - inter; return { j: all ? inter / all : 0, bi: bi, uni: uni }; }
    var core = info.filter(function (x) { return x.cls === "core"; }), outer = info.filter(function (x) { return x.cls === "outer"; });
    var clusters = core.map(function (c) { return { core: c, outer: [] }; });
    var orphan = [];
    /* 02/12/2026 (tmap-2): ưu tiên gắn bài vào trang DANH MỤC; chỉ gắn vào trang sản phẩm lẻ khi cùng mã model hoặc khớp rõ (≥ 4 điểm).
       Nhiều trang bằng điểm cao nhất → không chọn đại, để vào nhóm "chưa rõ thuộc cụm nào". */
    var unclear = [];
    /* 02/12/2026 (tmap-5): điểm gắn bài vào trang Core = độ giống chữ + cùng mã model (+4) + bài đã dẫn link tới Core (+3) + Core dẫn link tới bài (+2) */
    /* 02/12/2026 (tmap-6): từ có trong ≥ 1/3 số trang Core (vd "máy cắt") không đủ để gắn bài; link chỉ cộng điểm khi bài đã giống chữ
       (≥ 2 điểm) và bài không phải loại dẫn link tới hàng loạt trang Core (menu, thanh bên). */
    var cdf = {}; core.forEach(function (c) { Object.keys(c.set).forEach(function (k) { cdf[k] = (cdf[k] || 0) + 1; }); });
    var cMax = Math.max(2, core.length / 3);
    /* 19/12/2026 (v1.1, docs 15.1): từ đặc trưng, từ riêng và điểm chữ bỏ qua từ thương mại */
    core.forEach(function (c) { var m = Infinity; Object.keys(c.set).forEach(function (k) { if (c.set[k] === 1 && !tmComm(k) && cdf[k] < m) m = cdf[k]; }); c.minDf = m; });
    var coreKeys = {}; core.forEach(function (c) { coreKeys[c.key] = 1; });
    /* 19/12/2026 (docs 16.2): bộ đếm Core cho từ có dấu */
    var kcdf = {}; core.forEach(function (c) { Object.keys(c.kset).forEach(function (k) { kcdf[k] = (kcdf[k] || 0) + 1; }); });
    /* docs 15.1 + 16.2: từ riêng, từ đặc trưng, từ chủ đề chính (+ cụm 2 từ) tính trên một bộ từ S với bộ đếm D và danh sách từ thương mại cm */
    function tmPrep(S, D, cm) {
      var ks = Object.keys(S), m = Infinity; ks.forEach(function (k) { if (S[k] === 1 && !cm(k) && D[k] < m) m = D[k]; });
      var cw = ks.filter(function (k) { return S[k] !== 2 && D[k] <= cMax && !cm(k); });
      var sig = ks.filter(function (k) { return S[k] === 1 && D[k] === m && !cm(k); });
      /* từ chủ đề chính = từ riêng đầu tiên theo thứ tự tên trang có ở ≤ 1/3 số Core (website ít Core: "máy" có ở mọi Core không được chọn) */
      var head = cw.filter(function (k) { return D[k] <= Math.max(1, core.length / 3); })[0] || cw[0];
      /* trang phụ kiện: từ chủ đề chính đi liền từ riêng kế tiếp → bắt cả cụm 2 từ */
      var hi = cw.indexOf(head), nx = hi >= 0 ? cw[hi + 1] : null;
      return { S: S, D: D, cm: cm, cw: cw, sig: sig, head: head, head2: nx && S[head + " " + nx] === 2 ? head + " " + nx : null };
    }
    var accW = (opts.accWords || TM_ACC).map(function (w) { return normalizeVN(w); }).filter(Boolean);
    core.forEach(function (c) {
      c._P = tmPrep(c.set, cdf, tmComm); c._K = tmPrep(c.kset, kcdf, tmCommK);
      c._cw = c._P.cw; c._sig = c._P.sig; c._head = c._P.head; c._head2 = c._P.head2;
      /* trang phụ tùng / linh kiện / bo mạch / phụ kiện (docs 16.2: danh sách cấu hình theo dự án) */
      var sn = " " + normalizeVN(c.short || c.title || "") + " "; c._acc = accW.some(function (w) { return sn.indexOf(" " + w + " ") >= 0; });
    });
    /* 22/12/2026 (docs 23.3): trang Core chung — mọi từ riêng của nó thường chỉ đứng PHỤ trong tên Core khác ("máy cắt sắt xây dựng")
       → bài phải có nguyên cụm tên của Core ("máy xây dựng"), không gắn chỉ vì chứa "xây dựng" */
    function phraseOf(P, name, nz) {
      var t = nz(name).split(" ").filter(Boolean), one = P.cw.filter(function (k) { return k.indexOf(" ") < 0; }), i = 0; if (!one.length) return null;
      while (i < t.length && one.indexOf(t[i]) < 0) i++; var j = i; while (j < t.length && one.indexOf(t[j]) >= 0) j++;
      if (i === 0 || i >= t.length || P.cm(t[i - 1])) return null; return t.slice(i - 1, j).join(" ");
    }
    core.forEach(function (c) {
      var P = c._K, one = P.cw.filter(function (k) { return k.indexOf(" ") < 0; }); c._umb = null;
      if (!one.length || one.length > 3 || c._acc) return;
      var oth = core.filter(function (x) { return x !== c && one.every(function (k) { return x.kset[k]; }); }); if (oth.length < 5) return;
      if (oth.filter(function (x) { return one.indexOf(x._K.head) < 0; }).length / oth.length >= 0.6) c._umb = { k: phraseOf(P, c.short || c.title, normVNKeep), p: phraseOf(c._P, c.short || c.title, normalizeVN) };
    });
    var VAR_W = {}; ["ngày", "tuần", "tháng", "220v", "380v", "pha", "nhật", "hàn", "trung", "cũ", "mới", "phi", "16", "25", "32", "điện", "xăng", "dầu", "diesel"].forEach(function (w) { VAR_W[w] = 1; });
    function pick(o, list, minSc) {
      var all = [], best = [], top = 0, second = 0, plainTop = false, nav =Object.keys(o.links).filter(function (k) { return coreKeys[k]; }).length > 5;
      list.forEach(function (cl) {
        var C = cl.core;
        /* docs 16.3: bài hoặc Core viết không dấu → so bằng bộ từ bỏ dấu (cách cũ); cả hai có dấu → chỉ so có dấu */
        var plain = o.noMark || C.noMark, Q = plain ? C._P : C._K, OS = plain ? o.set : o.kset;
        var md = o.models.length && o.models.some(function (m) { return C.models.indexOf(m) >= 0; }) ? 4 : 0;
        /* 10/12/2026 (tmap-11): bài phải có ít nhất một tín hiệu nhận diện của Core: cùng mã model, hoặc chứa từ đặc trưng nhất của Core
           (từ của Core có ở ít trang Core nhất) — từ chung ngành hàng như "máy xúc" không đủ (docs 10.2) */
        if (!md && !Q.sig.some(function (k) { return OS[k]; })) return;
        var um = C._umb && (plain ? C._umb.p : C._umb.k);
        if (!md && um && (" " + (plain ? normalizeVN : normVNKeep)([o.short, o.h1].join(" | ")) + " ").indexOf(" " + um + " ") < 0) return;
        var tx = 0; Object.keys(OS).forEach(function (k) { if (Q.S[k] && Q.D[k] <= cMax && !Q.cm(k)) tx += Q.S[k] === 2 ? 2 : 1; });
        /* bài phải nói tới ≥ một nửa số từ riêng của trang Core (vd thiếu "phụ tùng" thì không thuộc "Phụ tùng máy cắt sắt") */
        var cw = Q.cw;
        /* 09/12/2026: Core có 2–3 từ riêng → bài phải có ít nhất 2 từ (50% của 2 từ chỉ là 1 từ, vd "máy xúc mini" ăn theo "vận hành máy xúc"); từ 4 từ → 50% */
        var cwHit = cw.filter(function (k) { return OS[k]; }).length;
        if (cw.length >= 2 && (cw.length <= 3 ? cwHit < 2 : cwHit / cw.length < 0.5)) tx = 0;
        /* 19/12/2026 (v1.1, docs 15.1): bài phải có từ chủ đề chính của Core = từ riêng đứng đầu tên trang (vd "đầm" của "Máy đầm bàn thủy lực") */
        var hasHead = !!OS[C._acc && Q.head2 || Q.head];
        if (cw.length >= 2 && !hasHead) tx = 0;
        var sc = tx + md + (tx + md >= 2 && !nav ? (o.links[cl.core.key] ? 3 : 0) + (cl.core.links[o.key] ? 2 : 0) : 0);
        if (sc < minSc) return;
        all.push([cl, sc, plain]);
        if (sc > top) { second = Math.max(second, top); top = sc; best = [cl]; plainTop = plain; } else if (sc === top) best.push(cl); else second = Math.max(second, sc);
      });
      /* 21/12/2026 (docs 18.3): ≥ 2 Core sát điểm, cùng từ chủ đề chính, lẫn trang thuê và trang không thuê → bài có "thuê" giữ trang thuê, không có giữ trang không thuê */
      var ct = all.filter(function (x) { return x[1] >= top * 0.85; });
      if (ct.length >= 2 && ct.every(function (x) { return x[0].core._K.head === ct[0][0].core._K.head; })) {
        var isR = function (x) { return !!x[0].core.kset["thuê"] || !!x[0].core.set["thue"]; }, aR = !!o.kset["thuê"] || !!o.set["thue"];
        var keep = ct.filter(function (x) { return isR(x) === aR; });
        if (keep.length && keep.length < ct.length) {
          top = 0; best = []; keep.forEach(function (x) { if (x[1] > top) { top = x[1]; best = [x[0]]; plainTop = x[2]; } else if (x[1] === top) best.push(x[0]); });
          second = 0; all.forEach(function (x) { if (ct.indexOf(x) < 0 || (keep.indexOf(x) >= 0 && best.indexOf(x[0]) < 0)) second = Math.max(second, x[1]); });
        }
      }
      /* 21/12/2026 (docs 20): danh mục biến thể cùng máy (theo tháng, 220V, Nhật…) — bài nói biến thể nào vào biến thể đó, không nói → danh mục chung */
      var cv = all.filter(function (x) { return x[1] >= top * 0.85; });
      if (cv.length >= 2 && cv.every(function (x) { return x[0].core.cat && x[0].core._K.head === cv[0][0].core._K.head; })) {
        var vOf = function (x) { return x[0].core._K.cw.filter(function (k) { return VAR_W[k]; }); };
        var hitV = function (x) { return vOf(x).filter(function (k) { return o.kset[k]; }).length; };
        var mx = Math.max.apply(null, cv.map(hitV)), keepV;
        if (mx > 0) keepV = cv.filter(function (x) { return hitV(x) === mx; });
        else { var mn = Math.min.apply(null, cv.map(function (x) { return vOf(x).length; })); keepV = cv.filter(function (x) { return vOf(x).length === mn; }); }
        if (keepV.length && keepV.length < cv.length) {
          top = 0; best = []; keepV.forEach(function (x) { if (x[1] > top) { top = x[1]; best = [x[0]]; plainTop = x[2]; } else if (x[1] === top) best.push(x[0]); });
          second = 0; all.forEach(function (x) { if (cv.indexOf(x) < 0 || (keepV.indexOf(x) >= 0 && best.indexOf(x[0]) < 0)) second = Math.max(second, x[1]); });
        }
      }
      return { best: best, sc: top, second: second, plain: plainTop, all: all };
    }
    /* 22/12/2026 (docs 23.4): thuê / bán — Core thắng khác loại với bài → tìm Core cùng máy (cùng từ chủ đề chính), đúng loại, điểm ≥ 60% */
    function isRent(x) { return !!x.kset["thuê"] || !!x.set["thue"] || x.cls === "outer" && /\d\s*k?\s*\/\s*(ngày|tháng|ngay|thang)/i.test(x.short); } /* "250K/ngày" = giá thuê */
    function rentFix(o, r) {
      if (r.best.length !== 1 || isRent(r.best[0].core) === isRent(o)) return r;
      if (isRent(o) && /(^| )(mua|bán)( |$)/.test(normVNKeep(o.short))) return r;
      var B = r.best[0].core, hd = B._K.cw[0], ok = function (x) { return isRent(x[0].core) === isRent(o) && x[0].core._K.cw[0] === hd && !x[0].core._acc && x[1] >= r.sc * 0.6 && extra(x) <= 1; };
      /* số từ riêng của Core mà bài không nói tới: "7 tấn" không vào "dắt tay" */
      function extra(x) { return x[0].core._K.cw.filter(function (k) { return k.indexOf(" ") < 0 && !VAR_W[k] && !o.kset[k]; }).length; }
      var L = r.all.filter(ok); if (!L.length) L = pick(o, B.cat ? prods : cats, B.cat ? 4 : 3).all.filter(ok);
      if (!L.length) return r;
      L.sort(function (a, b) { return extra(a) - extra(b) || b[0].core.cat - a[0].core.cat || b[1] - a[1]; });
      if (L.length > 1 && extra(L[0]) === extra(L[1]) && L[0][0].core.cat === L[1][0].core.cat && L[0][1] === L[1][1]) return r; /* nhiều trang ngang nhau → giữ kết quả cũ */
      return { best: [L[0][0]], sc: L[0][1], second: 0, plain: L[0][2], all: L };
    }
    var cats = clusters.filter(function (cl) { return cl.core.cat; }), prods = clusters.filter(function (cl) { return !cl.core.cat; });
    /* 10/12/2026 (tmap-15, docs 13.2): kết luận thủ công về chủ đề đặt bài vào nhánh bạn chọn; máy vẫn chấm riêng (pt.machine) */
    var manual = opts.manual || {}, clByKey = {}; clusters.forEach(function (cl) { clByKey[cl.core.key] = cl; });
    /* 22/12/2026 (docs 23.1): MỘT kết quả máy cho cả app — place[bài] = trang Core trên bản đồ; tmTopics đọc lại, không tự chọn chủ đề nữa */
    var place = {};
    outer.forEach(function (o) {
      var r = pick(o, cats, 3);
      if (!r.best.length) r = pick(o, prods, 4);
      r = rentFix(o, r);
      /* 10/12/2026: Core thứ hai đạt ≥ 85% điểm Core cao nhất → chưa đủ rõ, để bạn xem */
      var st = !r.best.length ? "orphan" : r.best.length > 1 || r.second >= r.sc * 0.85 ? "unclear" : "in";
      place[o.key] = { st: st, core: st === "in" ? r.best[0].core.key : null, sc: r.sc, second: r.second, cand: r.all.slice().sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8).map(function (x) { return x[0].core.key; }) };
      var mt = manual[o.key];
      if (mt && mt.topic === "none") { orphan.push(o); return; }
      if (mt && tmGrp(mt.topic)) return; /* docs 22: nhóm người dùng tự đặt, không có trang Core */
      if (mt && mt.topic && clByKey[mt.topic]) { clByKey[mt.topic].outer.push({ page: o, linked: !!o.links[mt.topic], score: null, manual: true }); return; }
      if (st === "in") r.best[0].outer.push({ page: o, linked: !!o.links[r.best[0].core.key], score: r.sc, plain: !!r.plain }); /* docs 16.3: plain = gắn nhờ so không dấu */
      else (st === "unclear" ? unclear : orphan).push(o);
    });
    /* Cây trong mỗi cụm: Core → Pillar → Cluster.
       02/12/2026 (tmap-5): Pillar chọn THEO CHỦ ĐỀ — mỗi chủ đề tối đa một Pillar tự đoán: bài bao quát nhất (giống trang Core nhất),
       được các bài cùng chủ đề dẫn link tới nhiều nhất, dẫn link tới nhiều bài cùng chủ đề, dài. Từ 19/12/2026 (v1.1): ≥ 1.000 chữ và ≥ 3 tiêu đề H2/H3 nội dung; link chỉ cộng điểm; máy chỉ đề xuất (suggest).
       Điểm = độ giống trang Core×10 + link vào×2 + link ra + min(chữ, 3000)/1000.
       Bạn chọn tay Pillar thì giữ nguyên. Khi chủ đề có một Pillar, mọi bài còn lại là Cluster của Pillar đó. */
    clusters.forEach(function (cl) {
      var core = cl.core, arts = cl.outer.map(function (x) { return x.page; });
      var hasManual = arts.some(function (p) { return p.manual && p.kind === "pillar"; });
      if (!hasManual && arts.length >= 3) {
        var bestP = null, bestS = 0;
        arts.forEach(function (p) {
          if (p.manual) return;
          var sib = arts.filter(function (x) { return x !== p; }), out = sib.filter(function (x) { return p.blinks[x.key]; }).length, inn = sib.filter(function (x) { return x.blinks[p.key]; }).length;
          /* 19/12/2026 (v1.1, docs 15.3): đếm H2 + H3 nội dung (đã bỏ khung); link với bài cùng cụm không còn bắt buộc, chỉ cộng điểm. Máy chỉ đề xuất. */
          if (p.words < 1000 || p.h23 < 3) return;
          /* 10/12/2026 (tmap-11): độ giống Core × 10 → link → số chữ (tối đa 3 điểm, trước đây 8) — số chữ không quyết định (docs 10.2) */
          var sc = sim(p, core).j * 10 + inn * 2 + out + Math.min(p.words, 3000) / 1000;
          if (sc > bestS) { bestS = sc; bestP = p; }
        });
        if (bestP) bestP.kind = bestP.auto = "pillar";
      }
      var pil = cl.outer.filter(function (x) { return x.page.kind === "pillar"; }), kids = cl.outer.filter(function (x) { return x.page.kind !== "pillar"; });
      cl.pillars = pil.map(function (x) { var p = x.page, sibOut = arts.filter(function (y) { return y !== p && p.blinks[y.key]; }).length; p.kids = arts.filter(function (y) { return y !== p && p.blinks[y.key]; }); return { page: p, suggest: !p.manual, toCore: !!p.links[core.key], fromCore: !!core.links[p.key], kids: [], thin: p.words < PILLAR_WORDS || sibOut < PILLAR_LINKS }; });
      cl.direct = [];
      kids.forEach(function (x) {
        var best = null, top = -1;
        cl.pillars.forEach(function (P) { var s = sim(x.page, P.page), sc = s.bi * 2 + s.uni + (P.page.links[x.page.key] ? 3 : 0) + (x.page.links[P.page.key] ? 3 : 0); if (sc > top) { top = sc; best = P; } });
        if (best) best.kids.push({ page: x.page, linked: !!x.page.links[best.page.key], toCore: x.linked, score: x.score });
        else cl.direct.push(x);
      });
      /* việc còn thiếu: [từ, tới, lý do] */
      var todo = [];
      cl.pillars.forEach(function (P) {
        if (!P.toCore) todo.push([P.page.url, core.url, "Pillar → Core"]);
        if (!P.fromCore) todo.push([core.url, P.page.url, "Core → Pillar"]);
        P.kids.forEach(function (k) { if (!k.linked) todo.push([k.page.url, P.page.url, "Cluster → Pillar"]); });
      });
      cl.direct.forEach(function (x) { if (!x.linked) todo.push([x.page.url, core.url, "Bài → Core"]); });
      cl.todo = todo; cl.missing = todo.length;
      cl.needPillar = !cl.pillars.length && cl.direct.length >= 3;
      cl.direct.sort(function (a, b) { return a.linked - b.linked || b.score - a.score; });
      cl.kind = core.kind;
    });
    /* Sản phẩm/dịch vụ lẻ thuộc danh mục nào: danh mục dẫn link tới, hoặc giống nhất; cụm sản phẩm không có bài nào thì chỉ hiện dưới danh mục */
    /* 04/12/2026 (tmap-7): sản phẩm thuộc danh mục nào lấy theo CẤU TRÚC website, không đoán theo chữ:
       1) breadcrumb của trang sản phẩm; 2) đường dẫn nằm trong danh mục (/danh-muc/x/san-pham, /collections/x/products/…);
       3) trang danh mục (kể cả trang 2, 3 …) liệt kê sản phẩm, bỏ link xuất hiện ở nhiều danh mục (thanh bên, "bán chạy");
       4) trang sản phẩm dẫn link về danh mục, bỏ link menu (danh mục được > 50% trang sản phẩm dẫn tới).
       Nhiều danh mục cùng đủ điều kiện thì chọn danh mục có tên giống nhất. Không có bằng chứng nào thì không xếp vào danh mục. */
    var catCl = clusters.filter(function (c) { return c.core.cat; }), catBy = {};
    catCl.forEach(function (c) { c.items = []; catBy[c.core.key] = c; });
    var catLinks = {}, linkedBy = {}, toCat = {};
    pages.forEach(function (p) {
      var b = canUrl(String(p.finalUrl || p.url || "")); if (!catBy[b]) return; /* trang 2, 3… của danh mục (?page=) cũng về khóa danh mục */
      var s = catLinks[b] || (catLinks[b] = {}); (p.links || []).forEach(function (l) { s[canUrl(l)] = 1; });
    });
    Object.keys(catLinks).forEach(function (b) { Object.keys(catLinks[b]).forEach(function (k) { linkedBy[k] = (linkedBy[k] || 0) + 1; }); });
    var prodCl = clusters.filter(function (c) { return !c.core.cat; });
    prodCl.forEach(function (c) { catCl.forEach(function (k) { if (c.core.links[k.core.key]) toCat[k.core.key] = (toCat[k.core.key] || 0) + 1; }); });
    var navLim = Math.max(3, catCl.length * 0.4), menuLim = Math.max(3, prodCl.length * 0.5);
    function catPath(k) { return canPath(k.core.url).toLowerCase().replace(/\/$/, ""); }
    prodCl.forEach(function (c) {
      if (!catCl.length) return;
      var pp = canPath(c.core.url).toLowerCase(), how = "";
      var cand = catCl.filter(function (k) { return c.core.crumbs.indexOf(k.core.key) >= 0; }); if (cand.length) how = "breadcrumb";
      if (!cand.length) { cand = catCl.filter(function (k) { var cp = catPath(k); return cp.length > 1 && pp.indexOf(cp + "/") === 0; }); if (cand.length) how = "url"; }
      if (!cand.length && (linkedBy[c.core.key] || 0) <= navLim) { cand = catCl.filter(function (k) { return catLinks[k.core.key] && catLinks[k.core.key][c.core.key]; }); if (cand.length) how = "listing"; }
      if (!cand.length) { cand = catCl.filter(function (k) { return c.core.links[k.core.key] && (toCat[k.core.key] || 0) <= menuLim; }); if (cand.length) how = "link"; }
      if (!cand.length) return;
      /* danh mục "Tất cả sản phẩm" chứa mọi thứ: chỉ dùng khi không còn danh mục nào khác */
      var specific = cand.filter(function (k) { return !/\/(collections\/)?(all|tat-ca[a-z-]*|san-pham|products|shop|cua-hang)$/.test(catPath(k)); });
      if (specific.length) cand = specific;
      var best = cand[0], top = -1; cand.forEach(function (k) { var s = sim(c.core, k.core), sc = s.bi * 2 + s.uni; if (sc > top) { top = sc; best = k; } });
      best.items.push(c.core); c.parent = best.core.key; c.core.catBy = how; c.core.parent = best.core.key;
    });
    clusters = clusters.filter(function (c) { return c.core.cat || !c.parent || c.outer.length; });
    clusters.sort(function (a, b) { return b.missing - a.missing || b.outer.length - a.outer.length; });
    var tp = tmTopics(info, pg, clusters, orphan, core, cdf, cMax, noBrand, aff, canUrl, manual, tmWOk(opts.weights) ? opts.weights : TM_W, SY, place);
    var ikey = {}; info.forEach(function (x) { ikey[x.key] = x; });
    var manualGone = Object.keys(manual).filter(function (k) { var v = manual[k] || {}; return !ikey[k] || ikey[k].cls !== "outer" || v.topic && !tmNoCore(v.topic) && !clByKey[v.topic]; }).length;
    /* Khoảng trống: truy vấn Search Console hoặc prompt AI chưa có trang đáp ứng */
    var gaps = [];
    if (opts.queries && opts.queries.length && info.length) {
      /* 09/12/2026: bỏ trang giới thiệu, liên hệ, chính sách… khỏi việc tìm trang đáp ứng; trang có nguyên cụm truy vấn trong title/H1 coi như đã đáp ứng */
      var gpg = pg.filter(function (p) { return !SKIP_RE.test(canPath(p.finalUrl || p.url)); });
      var ix = bm25Index(gpg), heads = gpg.map(function (p) { return " " + normalizeVN(decodeEnt(String(p.title || "")) + " | " + decodeEnt((p.h1text || []).join(" | "))) + " "; });
      /* 08/12/2026: gộp truy vấn trùng sau khi chuẩn hóa chữ (NFC, chữ thường, bỏ dấu câu, gộp khoảng trắng) — không gộp theo nghĩa gần giống; cộng impressions */
      /* từ trong H2/H3 của trang (bm25 chỉ có title, H1, mô tả, từ nổi bật thân bài) */
      var dwc = {}; function dWords(i) { if (!dwc[i]) { var o = {}; (gpg[i].heads || []).forEach(function (h) { terms(decodeEnt(String(h[1] || ""))).forEach(function (w) { o[w] = 1; }); }); dwc[i] = o; } return dwc[i]; }
      var qm = {}, ql = [];
      opts.queries.forEach(function (q) {
        var k = String(q.q || "").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim(); if (!k) return;
        var e = qm[k]; if (!e) { e = qm[k] = { q: q.q, key: k, imp: 0, src: q.src }; ql.push(e); }
        e.imp += q.imp || 0; if (q.src === "prompt") e.src = "prompt";
      });
      ql.forEach(function (q) {
        /* độ phủ = tỷ lệ từ của truy vấn có trong trang; xét MỌI trang đủ điều kiện, chọn trang phủ cao nhất (bằng nhau thì điểm BM25 cao hơn) */
        /* duyệt một lượt, không sắp xếp; điểm BM25 chỉ tính khi cần phân định trang bằng độ phủ */
        var nq = " " + normalizeVN(q.q) + " "; if (nq.trim() && heads.some(function (h) { return h.indexOf(nq) >= 0; })) return;
        var qt = grams(q.q), uni = qt.filter(function (t) { return t.indexOf("_") < 0; }), m = null, mHit = 0, mi = -1;
        if (uni.length) ix.docs.forEach(function (d, di) {
          var hit = 0; for (var i = 0; i < uni.length; i++) if (d.bag[uni[i]] || dWords(di)[uni[i]]) hit++;
          if (!hit || hit < mHit) return;
          var sc = bm25Score(ix, d, qt);
          if (hit > mHit || sc > m.score) { mHit = hit; mi = di; m = { url: d.url, title: d.title, score: sc, coverage: hit / uni.length }; }
        });
        var cov = m ? m.coverage : 0;
        /* 10/12/2026 (tmap-11): từ bắt buộc (địa danh, ý định, mã model) phải có trong trang đáp ứng — title, H1, H2, mô tả hoặc thân bài (docs 10.2) */
        var req = reqWords(q.q), miss = m ? req.filter(function (w) { return !(ix.docs[mi].bag[w] || dWords(mi)[w]); }) : req;
        if (cov >= 0.6 && !miss.length) return;
        var status = q.src !== "prompt" && (q.imp || 0) < 10 ? "nodata" : cov >= 0.3 ? "partial" : "unmet";
        /* có trang gần (phủ ≥ 30%) → thêm H2 / nội dung ở trang đó; không có → viết trang mới nếu đủ ngưỡng, còn lại theo dõi thêm */
        var kind = status === "nodata" ? "watch" : cov >= 0.3 && m ? "heading" : (q.imp || 0) >= 100 || q.src === "prompt" ? "page" : "watch";
        gaps.push({ q: q.q, key: q.key, imp: q.imp || 0, src: q.src, near: m && cov >= 0.3 ? m.url : null, nearTitle: m && cov >= 0.3 ? m.title : null, cov: Math.round(cov * 100), kind: kind, status: status, missing: miss });
      });
      gaps.sort(function (a, b) { return (b.kind === "page") - (a.kind === "page") || b.imp - a.imp; });
    }
    var kc = function (k) { return info.filter(function (x) { return x.kind === k; }).length; };
    var counts = { core: core.length, outer: outer.length, cat: kc("cat"), prod: kc("prod"), svc: kc("svc"), pillar: kc("pillar"), cluster: kc("cluster"), needPillar: clusters.filter(function (c) { return c.needPillar; }).length, home: info.filter(function (x) { return x.cls === "home"; }).length, other: info.filter(function (x) { return x.cls === "other"; }).length };
    counts.review = Object.keys(tp.pt).filter(function (k) { return tp.pt[k].review; }).length;
    /* 19/12/2026 (v1.1, docs 15.5): độ gom cụm dạng khoảng */
    var nOut = outer.length, nUnc = unclear.length, nAsg = nOut - nUnc - orphan.length;
    counts.assignLo = nOut ? Math.round(nAsg / nOut * 100) : 0; counts.assignHi = nOut ? Math.round((nAsg + nUnc) / nOut * 100) : 0;
    return { pages: info, clusters: clusters, orphan: orphan, unclear: unclear, gaps: gaps.slice(0, 200), counts: counts, pt: tp.pt, check: tp.check, manualGone: manualGone, tplHeads: tplH.list };
  }
  /* ---------- 10/12/2026 (tmap-13): điểm chủ đề, ý định, độ tin cậy, chủ đề phụ, kiểm tra cấp website (docs mục 11) ----------
     Lớp bổ sung, không đổi cây Core → Pillar → Cluster. info[i] tương ứng pg[i]. */
  /* 22/12/2026 (docs 22): chủ đề "g:Tên" = nhóm người dùng tự đặt; khi so với máy thì coi như không thuộc Core nào */
  function tmGrp(t) { return /^g:./.test(t || ""); }
  function tmNoCore(t) { return t === "none" || tmGrp(t); }
  var TM_W = { sem: 0.30, head: 0.20, ent: 0.20, intent: 0.10, link: 0.20 };
  var TM_TYPE = { cat: "category", prod: "product", svc: "service", pillar: "pillar", cluster: "article", home: "home", other: "other" };
  function tmWOk(w) { return !!w && ["sem", "head", "ent", "intent", "link"].every(function (k) { return typeof w[k] === "number" && w[k] >= 0 && w[k] <= 1; }) && Math.abs(w.sem + w.head + w.ent + w.intent + w.link - 1) < 0.011; }
  function tmWsig(w) { w = tmWOk(w) ? w : TM_W; return ["sem", "head", "ent", "intent", "link"].map(function (k) { return Math.round(w[k] * 100); }).join("-"); }
  /* 10/12/2026 (docs 13.3): độ đúng của máy so với kết luận thủ công — chủ đề và ý định tính riêng, theo kết quả máy LÚC SỬA */
  function tmAccuracy(man) {
    var out = { topic: { ok: 0, wrong: 0, by: { high: { ok: 0, wrong: 0 }, mid: { ok: 0, wrong: 0 }, low: { ok: 0, wrong: 0 } } }, intent: { ok: 0, wrong: 0 } };
    Object.keys(man || {}).forEach(function (k) {
      var r = man[k] || {}, m = r.m || {};
      if (r.topic) { var ok = (tmNoCore(r.topic) ? null : r.topic) === (m.topic || null); out.topic[ok ? "ok" : "wrong"]++; var b = out.topic.by[m.level]; if (b) b[ok ? "ok" : "wrong"]++; }
      if (r.intent && m.intent) out.intent[r.intent === m.intent ? "ok" : "wrong"]++;
    });
    return out;
  }
  /* 10/12/2026 (docs 13.4): gợi ý trọng số — chọn trên 70%, kiểm tra trên 30% còn lại (chia theo mã băm khóa trang) */
  function tmSuggestW(man) {
    var K = ["sem", "head", "ent", "intent", "link"], L = Object.keys(man || {}).filter(function (k) { var r = man[k] || {}; return r.topic && r.m && r.m.feat && Object.keys(r.m.feat).length; });
    var res = { n: L.length, enough: false, def: null, best: null, canApply: false };
    if (L.length < 30) return res;
    function h(s) { var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x; }
    var tr = [], te = []; L.forEach(function (k) { var r = man[k], it = { y: tmNoCore(r.topic) ? null : r.topic, f: r.m.feat }; (h(k) % 10 < 7 ? tr : te).push(it); });
    if (te.length < 8) { res.testN = te.length; return res; }
    res.enough = true;
    function pred(w, f) { var b = null, top = 0; Object.keys(f).forEach(function (k) { var v = f[k], s = 0; for (var i = 0; i < 5; i++) s += w[K[i]] * (v[i] || 0); if (s > top) { top = s; b = k; } }); return top < 0.3 ? null : b; }
    function acc(w, S) { var ok = 0; S.forEach(function (it) { if (pred(w, it.f) === it.y) ok++; }); return S.length ? Math.round(ok / S.length * 100) : null; }
    function dist(w) { return K.reduce(function (a, k) { return a + Math.abs(w[k] - TM_W[k]); }, 0); }
    res.def = { w: TM_W, train: acc(TM_W, tr), test: acc(TM_W, te) };
    var best = null, bA = -1;
    for (var a = 0; a <= 5; a++) for (var b = 0; b <= 5; b++) for (var c = 0; c <= 5; c++) for (var d = 0; d <= 5; d++) { var e = 10 - a - b - c - d; if (e < 0 || e > 5) continue;
      var w = { sem: a / 10, head: b / 10, ent: c / 10, intent: d / 10, link: e / 10 }, s = acc(w, tr);
      if (s > bA || s === bA && dist(w) < dist(best)) { bA = s; best = w; } }
    res.best = { w: best, train: bA, test: acc(best, te) };
    res.trainN = tr.length; res.testN = te.length;
    res.canApply = res.best.test >= res.def.test && tmWsig(best) !== tmWsig(TM_W);
    return res;
  }
  var SUB_STOP = {}; "và cho của từ là với để theo các những một số khi nào gì ở trên trong đến tới có không đi về bằng loại máy hay".split(" ").forEach(function (w) { SUB_STOP[w] = 1; });
  /* câu bán hàng và từ chỉ nơi chốn: chỗ ngắt cụm khi đặt tên chủ đề phụ */
  var SUB_CUT = /(^|[^\p{L}\p{N}])(tại|ở|cho|cung cấp|bàn giao|lắp đặt|cho thuê|thuê|mua|bán|báo giá|giá tốt|giá rẻ|giá|giao ngay|giao nhanh|giao|miễn phí|vận chuyển|tận nơi|công trình|chính hãng|bảo hành|uy tín|chất lượng|dịch vụ|hướng dẫn|dự án)(?=[^\p{L}\p{N}]|$)/giu;
  function toksOf(s) { return normVNKeep(s).split(" ").filter(Boolean); }
  function tmTopics(info, pg, clusters, orphan, core, cdf, cMax, noBrand, aff, canUrl, manual, TW, SY, place) {
    manual = manual || {}; TW = TW || TM_W;
    var N = info.length, byKey = {};
    info.forEach(function (x) { byKey[x.key] = x; });
    function gset(s, o) { var t = terms(noBrand(s)).filter(function (w) { return !/^\d+$/.test(w); }); t.forEach(function (w) { o[w] = o[w] || 1; }); for (var i = 0; i + 1 < t.length; i++) o[t[i] + " " + t[i + 1]] = 2; return o; }
    /* túi từ tiêu đề (title, H1, slug, H2–H3) và túi nội dung (thêm đoạn mở đầu, mô tả, 15 từ nổi bật) */
    info.forEach(function (x, i) {
      var p = pg[i], path = canPath(p.finalUrl || p.url), slug = (path.split("/").filter(Boolean).slice(-1)[0] || "").replace(/[-_]+/g, " ");
      x.txt = [stripAffix(decodeEnt(p.title), aff), decodeEnt((p.h1text || []).join(" ")), slug].join(" ");
      var hb = gset(x.txt, {}); (p.heads || []).forEach(function (h) { if (h[0] === 2 || h[0] === 3) gset(decodeEnt(String(h[1] || "")), hb); });
      var cb = Object.assign({}, hb); gset(decodeEnt(String(p.lead || "")), cb); gset(decodeEnt(String(p.description || "")), cb);
      (p.terms || []).slice(0, 15).forEach(function (t) { var k = String(t[0] || t).replace(/_/g, " "); cb[k] = cb[k] || (k.indexOf(" ") > 0 ? 2 : 1); });
      x.hb = hb; x.cb = cb;
      var ir = intentOf(x.txt); x.intentRaw = ir;
      x.anchors = {}; if (Array.isArray(p.bodyLinks)) (p.linkTexts || []).forEach(function (l) { var k = canUrl(l[0]); if (x.blinks[k]) (x.anchors[k] = x.anchors[k] || []).push(String(l[1] || "")); });
    });
    var df = {}; info.forEach(function (x) { Object.keys(x.cb).forEach(function (k) { df[k] = (df[k] || 0) + 1; }); });
    var W = {}; Object.keys(df).forEach(function (k) { W[k] = idf(N, df[k]); });
    /* 10/12/2026 (tốc độ): khóa và trọng số của từng Core tính một lần; kết quả như trước */
    function rec(T, bag) { if (!T._rk) { T._rk = Object.keys(T.set); T._rw = T._rk.map(function (k) { return W[k] || idf(N, 1); }); T._ra = T._rw.reduce(function (a, b) { return a + b; }, 0); } var s = 0, K = T._rk, Wt = T._rw; for (var i = 0; i < K.length; i++) if (bag[K[i]]) s += Wt[i]; return T._ra ? s / T._ra : 0; }
    function branch(T) { return T.parent || T.key; }
    /* tỷ lệ từ riêng của Core có trong tiêu đề bài; thiếu từ chủ đề chính hoặc là trang phụ tùng thì 0 */
    function cover(T, x) { if (T._acc || !headIn(T, x) || T._umb && (" " + normVNKeep([x.short, x.h1].join(" | ")) + " ").indexOf(" " + T._umb.k + " ") < 0) return 0; var pl = T.noMark || x.noMark, w = (pl ? T._P : T._K).cw.filter(function (k) { return k.indexOf(" ") < 0; }), S = pl ? x.set : x.kset; return w.length ? w.filter(function (k) { return S[k]; }).length / w.length : 0; }
    function isR(x) { return !!x.kset["thuê"] || !!x.set["thue"]; }
    function headIn(T, x) { return T.noMark || x.noMark ? !!x.set[T._P.head] : !!x.kset[T._K.head]; }
    function uniq(T) { return Object.keys(T.set).filter(function (k) { return T.set[k] === 1 && cdf[k] === T.minDf; }); }
    function models(ms) { return ms.map(function (m) { return m.toUpperCase(); }).join(", "); }
    var pt = {};
    /* trang Core: chủ đề là chính nó, hoặc danh mục cha */
    var HOW = { breadcrumb: "breadcrumb", url: "đường dẫn nằm trong danh mục", listing: "danh mục liệt kê sản phẩm", link: "sản phẩm dẫn link về danh mục" };
    info.forEach(function (x) {
      var guess = !x.intentRaw, it = x.intentRaw || (x.cls === "core" ? "buy" : x.cls === "outer" ? "info" : "nav");
      var o = { topic: null, best: null, sec: [], intent: it, intentGuess: guess, type: TM_TYPE[x.kind] || "other", score: null, conf: null, level: null, review: null, ev: [] };
      if (x.cls === "core") { o.topic = branch(x); o.best = x.key; o.score = 1; o.conf = 1; o.level = "high"; o.ev.push(x.parent ? "Sản phẩm/dịch vụ thuộc danh mục (" + (HOW[x.catBy] || "cấu trúc website") + ")" : "Trang Core của chủ đề"); }
      pt[x.key] = o;
    });
    /* bài viết: điểm với từng chủ đề (trang Core), gộp theo nhánh */
    var outer = info.filter(function (x) { return x.cls === "outer"; });
    core.forEach(function (T) { T.uq = uniq(T); T.uni = Object.keys(T.set).filter(function (k) { return T.set[k] === 1; }); });
    /* 10/12/2026 (tốc độ): chỉ mục ngược — chỉ chấm Core có chung từ/mã model hoặc có link với bài (Core khác đằng nào cũng bị bỏ ở dòng "if (!sem && !md.length && !lk)"); duyệt đúng thứ tự cũ */
    var invK = {}, revL = {}, coreIx = {};
    core.forEach(function (T, ti) { coreIx[T.key] = ti; Object.keys(T.set).forEach(function (k) { (invK[k] = invK[k] || []).push(ti); }); T.models.forEach(function (m) { (invK["\u0001" + m] = invK["\u0001" + m] || []).push(ti); }); Object.keys(T.links).forEach(function (k) { (revL[k] = revL[k] || []).push(ti); }); });
    var mark = new Uint8Array(core.length);
    outer.forEach(function (x) {
      var o = pt[x.key], br = {}, brBest = {}, cand = [], csc = [];
      var addC = function (ti) { if (!mark[ti]) { mark[ti] = 1; cand.push(ti); } };
      Object.keys(x.cb).forEach(function (k) { var l = invK[k]; if (l) for (var i = 0; i < l.length; i++) addC(l[i]); });
      x.models.forEach(function (m) { var l = invK["\u0001" + m]; if (l) for (var i = 0; i < l.length; i++) addC(l[i]); });
      Object.keys(x.blinks).forEach(function (k) { if (coreIx[k] != null) addC(coreIx[k]); });
      (revL[x.key] || []).forEach(addC);
      cand.sort(function (a, b) { return a - b; }); cand.forEach(function (ti) { mark[ti] = 0; });
      cand.map(function (ti) { return core[ti]; }).forEach(function (T) {
        var md = x.models.filter(function (m) { return T.models.indexOf(m) >= 0; }), lk = !!x.blinks[T.key] || !!T.links[x.key];
        var sem = rec(T, x.cb); if (!sem && !md.length && !lk) return;
        var head = rec(T, x.hb), hasU = T.uq.some(function (k) { return x.cb[k]; });
        var ent = md.length ? 1 : hasU ? 0.6 : 0;
        var ti = T.intentRaw, it = ti ? (!x.intentRaw ? 0.6 : x.intentRaw === ti ? 1 : 0.2) : 0.6;
        var an = (x.anchors[T.key] || []).filter(function (a) { var s = wordSet(a); return T.uq.some(function (k) { return s[k]; }) || T.uni.length && T.uni.filter(function (k) { return s[k]; }).length / T.uni.length >= 0.5; });
        var link = (x.blinks[T.key] ? 0.5 : 0) + (T.links[x.key] ? 0.3 : 0) + (an.length ? 0.2 : 0);
        var sc = TW.sem * sem + TW.head * head + TW.ent * ent + TW.intent * it + TW.link * Math.min(1, link);
        csc.push([T, sc]); var b = branch(T); if (!br[b] || sc > br[b]) { br[b] = sc; brBest[b] = { T: T, sem: sem, head: head, md: md, hasU: hasU, an: an, sc: sc, f: [sem, head, ent, it, Math.min(1, link)].map(function (v) { return Math.round(v * 1000) / 1000; }) }; }
      });
      var L = Object.keys(br).sort(function (a, b) { return br[b] - br[a]; }), top = L.length ? br[L[0]] : 0, sec = L.length > 1 ? br[L[1]] : 0;
      o.score = Math.round(top * 100) / 100; o.bs = {}; var hs = 0, hb1 = null; csc.forEach(function (c) { var v = c[1] * cover(c[0], x) + (c[0].cat ? 0.05 : 0); if (cover(c[0], x) >= 0.5 && v > hs) { hs = v; hb1 = c[0].key; } }); o.feat = {}; L.slice(0, 3).forEach(function (k) { o.bs[k] = Math.round(br[k] * 100) / 100; o.feat[k] = brBest[k].f; });
      /* 22/12/2026 (docs 23.1): chủ đề = chỗ đứng trên bản đồ; bộ chấm nội dung chỉ dùng cho bằng chứng, gợi ý (hint) và cảnh báo sai nhánh */
      var pl = place[x.key], nm = function (T) { return "“" + (T.short || T.title) + "”"; };
      o.alt = top >= 0.3 ? { key: L[0], best: brBest[L[0]].T.key, conf: top * (1 - 0.5 * sec / top) } : null;
      if (pl.st === "in") {
        var T = byKey[pl.core], bk = branch(T), B = brBest[bk] && brBest[bk].T === T ? brBest[bk] : null;
        o.topic = o.best = T.key; o.conf = Math.round(Math.min(1, pl.sc / 10) * (1 - 0.5 * pl.second / pl.sc) * 100) / 100;
        o.score = Math.round((br[bk] || 0) * 100) / 100; if (brBest[bk]) o.feat[T.key] = brBest[bk].f;
        o.sec = pl.cand.filter(function (k) { return k !== T.key; }).slice(0, 2);
        o.ev.push("Tiêu đề khớp " + Math.round((B ? B.head : rec(T, x.hb)) * 100) + "% từ của " + nm(T));
        if (T.parent && byKey[T.parent]) o.ev.push("Sản phẩm/dịch vụ này thuộc danh mục " + nm(byKey[T.parent]));
        var md = x.models.filter(function (m) { return T.models.indexOf(m) >= 0; }); if (md.length) o.ev.push("Cùng mã model " + models(md));
        var sh = SY ? SY.hits(" " + normalizeVN(x.txt) + " ") : []; if (sh.length) o.ev.push("Có dùng từ đồng nghĩa: " + sh.slice(0, 2).map(function (h) { return h[2] + " = " + h[3]; }).join("; "));
        if (x.blinks[T.key]) o.ev.push("Có link trong nội dung tới trang chủ đề" + (B && B.an.length ? " (chữ neo: “" + B.an[0].slice(0, 50) + "”)" : ""));
        if (T.links[x.key]) o.ev.push("Trang chủ đề có link tới bài");
      } else if (pl.st === "unclear") {
        o.review = "close"; o.conf = 0.2;
        o.hint = pl.cand.slice(0, 3).sort(function (a, c) { return (br[branch(byKey[c])] || 0) - (br[branch(byKey[a])] || 0); })[0] || null; o.sec = pl.cand.slice(0, 3);
        o.ev.push("Khớp ngang nhau với: " + o.sec.map(function (k) { return nm(byKey[k]); }).join(", "));
      } else {
        o.review = "low"; o.conf = top ? 0.1 : 0;
        /* gợi ý chỉ khi tiêu đề có từ chủ đề chính của Core (giữ dấu) — tránh gợi ý "Xe lu" cho bài "Máy cắt uốn thép" */
        o.hint = hb1;
        o.ev.push(o.hint ? "Gần nhất: " + nm(byKey[o.hint]) + ", nhưng thiếu từ đặc trưng của trang này" : "Không có trang Core nào cùng chủ đề chính");
      }
      o.level = o.conf >= 0.55 ? "high" : o.conf >= 0.35 ? "mid" : "low";
    });
    /* 10/12/2026 (tmap-15, docs 13.2): áp kết luận thủ công lên kết quả hiển thị; kết quả máy giữ ở o.machine */
    var coreK = {}; core.forEach(function (c) { coreK[c.key] = 1; });
    outer.forEach(function (x) {
      var mt = manual[x.key], o = pt[x.key]; if (!mt) return;
      o.machine = { topic: o.topic, intent: o.intent, level: o.level };
      if (tmNoCore(mt.topic) || mt.topic && coreK[mt.topic]) { o.topic = tmNoCore(mt.topic) ? null : mt.topic; if (tmGrp(mt.topic)) o.group = mt.topic.slice(2); o.best = o.topic; o.sec = []; o.review = null; o.manualTopic = true; }
      if (mt.intent && /^(info|compare|buy|nav)$/.test(mt.intent)) { o.intent = mt.intent; o.intentGuess = false; o.manualIntent = true; x.itMan = mt.intent; }
    });
    /* chủ đề phụ trong cụm: cùng ý định + từ riêng (bỏ từ của Core, từ chung > 15% số trang) giống nhau ≥ 0,3; bắc cầu trong cụm */
    var sdf = {}; info.forEach(function (x) { Object.keys(x.set).forEach(function (k) { sdf[k] = (sdf[k] || 0) + 1; }); });
    var SW = {}; Object.keys(sdf).forEach(function (k) { SW[k] = idf(N, sdf[k]); });
    function itOf(x) { return x.itMan || x.intentRaw || "info"; }
/* 22/12/2026 (docs 23.2): tên chủ đề phụ = cụm từ dài nhất có trong ≥ 60% tiêu đề, cắt hai đầu các từ của Core, từ bán hàng, từ nối; không có cụm đủ nghĩa → "" (không hiện) */
    function subName(core, xs) {
      var CW = {}; toksOf(String([core.short, core.h1].join(" | ")).normalize("NFC").replace(SUB_CUT, " ")).forEach(function (w) { CW[w] = 1; }); var cnt = {}, need = Math.max(2, Math.ceil(xs.length * 0.6));
      var weak = function (w) { return !!CW[w] || !!SUB_STOP[w] || /^\d+$/.test(w); };
      xs.forEach(function (x) {
        var seen = {}; String(x.short || "").normalize("NFC").replace(SUB_CUT, " | ").split(/[|,.:;()\[\]–—?!\/]+|\s-\s/).forEach(function (seg) { var t = toksOf(seg);
          for (var i = 0; i < t.length; i++) for (var n = 1; n <= 8 && i + n <= t.length; n++) seen[t.slice(i, i + n).join(" ")] = 1; });
        Object.keys(seen).forEach(function (k) { cnt[k] = (cnt[k] || 0) + 1; });
      });
      var K = Object.keys(cnt).filter(function (k) { return cnt[k] >= need; }), best = "", bs = 0;
      /* cụm tối đa: bỏ cụm nằm trọn trong cụm dài hơn có cùng số bài → không bao giờ cắt đôi từ ghép ("cung cấp máy" → "cấp máy") */
      K = K.filter(function (k) { return !K.some(function (q) { return q.length > k.length && cnt[q] === cnt[k] && (" " + q + " ").indexOf(" " + k + " ") >= 0; }); });
      K.forEach(function (k) {
        var t = k.split(" "); while (t.length && weak(t[0])) t.shift(); while (t.length && weak(t[t.length - 1])) t.pop();
        if (!t.length || t.length > 5) return; var one = t.length === 1;
        if (one && !/^[a-z]{3,}$/.test(t[0]) && !MODEL_RE.test(t[0])) return;
        if (t.filter(function (w) { return CW[w]; }).length > 1) return;
        var sc = Math.min(t.length, 4) * 10 + cnt[k]; if (sc > bs) { bs = sc; best = t.join(" "); }
      });
      /* giữ cách viết hoa của tiêu đề gốc ("KCN", "Đồng Nai") */
      if (best) xs.some(function (x) { var t = String(x.short).normalize("NFC"), i = t.toLowerCase().indexOf(best); if (i < 0) return false; best = t.slice(i, i + best.length); return true; });
      return best;
    }
    var dup = [];
    clusters.forEach(function (cl) {
      var arts = cl.outer.map(function (o) { return o.page; }); cl.subs = [];
      if (arts.length < 2) return;
      var res = arts.map(function (a) { var r = {}; Object.keys(a.set).forEach(function (k) { if (!cl.core.set[k] && sdf[k] <= Math.max(2, N * 0.15)) r[k] = a.set[k]; }); return r; });
      var full1 = arts.map(function (a) { var o = {}; Object.keys(a.set).forEach(function (k) { if (k.indexOf(" ") < 0) o[k] = 1; }); return o; });
      var uni1 = res.map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { if (k.indexOf(" ") < 0) o[k] = 1; }); return o; });
      var par = arts.map(function (_, i) { return i; }); function f(i) { return par[i] === i ? i : (par[i] = f(par[i])); }
      for (var i = 0; i < arts.length; i++) for (var j = i + 1; j < arts.length; j++) {
        if (itOf(arts[i]) !== itOf(arts[j])) continue;
        /* so độ giống bằng từ đơn (cụm 2 từ có thể ghép ngang title/slug, vd "ky bao"); cụm 2 từ chỉ dùng đặt tên */
        if (Object.keys(uni1[i]).length && wJac(uni1[i], uni1[j], SW) >= 0.3) par[f(i)] = f(j);
        if (wJac(full1[i], full1[j], SW) >= 0.6) dup.push([arts[i].key, arts[j].key]);
      }
      var G = {}; arts.forEach(function (a, i) { (G[f(i)] = G[f(i)] || []).push(i); });
      Object.keys(G).forEach(function (g) {
        var ix = G[g]; if (ix.length < 2) return;
        var xs = ix.map(function (i) { return arts[i]; });
        cl.subs.push({ name: subName(cl.core, xs), intent: itOf(xs[0]), pages: xs.map(function (x) { return x.key; }) });
      });
      cl.subs.sort(function (a, b) { return b.pages.length - a.pages.length; });
    });
    /* kiểm tra cấp website */
    var inb = {}; info.forEach(function (y) { Object.keys(y.blinks).forEach(function (k) { if (k !== y.key) inb[k] = (inb[k] || 0) + 1; }); });
    var isolated = [], thin = [];
    clusters.forEach(function (cl) { var k = cl.core.kind; if ((k === "cat" || k === "svc") && !cl.outer.length) { if (!inb[cl.core.key]) isolated.push(cl.core.key); else thin.push(cl.core.key); } });
    var wrong = [], from = {};
    clusters.forEach(function (cl) { cl.outer.forEach(function (o) { from[o.page.key] = cl.core.key; }); });
    outer.forEach(function (x) {
      /* docs 23.1: chỉ báo khi trang kia có đủ từ chủ đề chính trong tiêu đề bài và nội dung + link nghiêng hẳn về trang đó */
      var o = pt[x.key], al = o.alt; if (o.manualTopic || !al || al.conf < 0.45) return;
      var A0 = from[x.key], T1 = byKey[al.best]; if (!A0 || !headIn(T1, x) || isR(T1) !== isR(x)) return;
      var a = branch(byKey[A0] || { key: A0 }); if (a === al.key || place[x.key].cand.indexOf(al.best) < 0) return;
      if (((o.bs && o.bs[a]) || 0) < o.bs[al.key] * 0.7) wrong.push({ page: x.key, from: A0, to: al.best });
    });
    info.forEach(function (x) { delete x.hb; delete x.cb; delete x.anchors; delete x.uq; delete x.uni; delete x.itMan; });
    return { pt: pt, check: { wrong: wrong, isolated: isolated, thin: thin, dup: dup } };
  }
  /* 01/12/2026: khử nhiễu dấu hiệu loại trang trên toàn website.
     productHint (nút mua + giá) có trên > 60% số trang → do khung giao diện chung (giỏ hàng, sản phẩm gợi ý ở sidebar/footer),
     chỉ giữ cho trang có og:type=product, schema Product hoặc đường dẫn /product(s)/. articleHint thêm /blogs/ (Shopify) cho dữ liệu quét cũ.
     Trả mảng bản sao nông (không sửa dữ liệu gốc). */
  function denoiseHints(pages) {
    var html = pages.filter(function (p) { return p && p.title !== undefined; });
    var noisy = html.length >= 10 && html.filter(function (p) { return p.productHint; }).length / html.length > 0.6;
    /* 01/12/2026: hồ sơ nền tảng (platform.js) — quy ước đường dẫn chắc chắn của Haravan/Shopify/WordPress… thắng các dấu hiệu đoán */
    var plat = GEO.Platform ? GEO.Platform.ofSite(html) : null;
    return pages.map(function (p) {
      if (!p) return p;
      var path = canPath(p.finalUrl || p.url || ""), q = Object.assign({}, p);
      if (noisy && p.productHint) q.productHint = p.ogType === "product" || !!p.prod || (p.ldTypes || []).some(function (t) { return /^(Product|ProductGroup)$/.test(t); }) || /\/products?\//.test(path);
      if (!q.articleHint && /\/blogs\/[^/]+\/[^/]+/.test(path)) q.articleHint = true;
      var pt = plat ? GEO.Platform.pageType(path, plat) : null;
      q.platform = plat; q.pageType = pt;
      if (pt === "product") q.productHint = true;
      else if (pt === "article") { q.articleHint = true; q.productHint = false; }
      else if (pt === "collection" || pt === "bloglist" || pt === "page") { q.productHint = false; if (pt === "bloglist") q.articleHint = false; }
      return q;
    });
  }
  /* ---------- 10. Schema theo loại trang (ước đoán loại trang, nên chỉ là gợi ý) ---------- */
  function schemaTypeCheck(pages) {
    pages = denoiseHints(pages);
    var prod = pages.filter(function (p) { return p.productHint; }), art = pages.filter(function (p) { return p.articleHint; });
    /* 18/11/2026: trang chính sách, điều khoản, liên hệ, giới thiệu không phải trang sản phẩm */
    var NONPROD = /privacy|policy|chinh-sach|dieu-khoan|terms|cookie|lien-he|contact|gioi-thieu|about|faq|hoi-dap/i;
    prod = prod.filter(function (p) { var u = p.finalUrl || p.url || ""; try { u = new URL(u).pathname; } catch (e) {} return !NONPROD.test(u); });
    var noP = prod.filter(function (p) { return (p.ldTypes || []).indexOf("Product") < 0; });
    var noA = art.filter(function (p) { return !(p.ldTypes || []).some(function (t) { return /^(Article|BlogPosting|NewsArticle)$/.test(t); }); });
    return { prod: prod.length, noP: noP, art: art.length, noA: noA };
  }

  /* Từ khóa nổi bật của trang (để ghép prompt) */
  function topTerms(text, n) {
    var f = {}; terms(text).forEach(function (t) { if (t.length > 2 && !/^\d+$/.test(t)) f[t] = (f[t] || 0) + 1; });
    var t2 = terms(text); for (var i = 0; i + 1 < t2.length; i++) { var g = t2[i] + "_" + t2[i + 1]; f[g] = (f[g] || 0) + 1; }
    return Object.keys(f).map(function (k) { return [k, f[k]]; }).filter(function (x) { return x[1] > 1 || x[0].indexOf("_") < 0; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n || 80);
  }

  /* ---------- 13. Striking distance (08/12/2026) ----------
     Truy vấn đứng vị trí 4–20, từ minImp lượt hiển thị (mặc định 10), bỏ truy vấn chứa tên thương hiệu.
     Điểm trang = Σ lượt hiển thị × (21 − vị trí) / 20 trên các truy vấn đó. Truy vấn chính = truy vấn có điểm riêng cao nhất.
     Kiểm tra on-page từ dữ liệu quét: title / title 60 ký tự đầu / meta / H1 / ~60 chữ đầu có đủ từ của truy vấn chính;
     truy vấn phụ (tối đa 5) chưa có H2/H3 chứa đủ từ; số trang trong site dẫn link tới, số link có chữ neo chứa đủ từ. */
  function wordSet(s) { var o = {}; terms(String(s || "")).forEach(function (w) { o[w] = 1; }); return o; }
  function hasAll(q, s) { var qt = terms(q); if (!qt.length) return null; var S = wordSet(s); return qt.every(function (w) { return S[w]; }); }
  function brandTest(words) {
    var ph = (words || []).map(function (w) { return normalizeVN(decodeEnt(w)).trim(); }).filter(function (w) { return w.length >= 3; });
    return function (q) { var x = " " + normalizeVN(q) + " "; return ph.some(function (b) { return x.indexOf(" " + b + " ") >= 0; }); };
  }
  /* 23/12/2026: trang đang đứng top — docs/PHAN-TICH-GSC-GA4.md */
  /* 23/12/2026: số liệu tạm Search Console — các ngày sau ngày chốt cuối (docs/PHAN-TICH-GSC-GA4.md) */
  function gscFresh(all, dates) {
    var last = (dates || []).reduce(function (m, d) { return d.k > m ? d.k : m; }, ""), seen = {};
    return last ? (all || []).filter(function (d) { if (!(d.k > last) || seen[d.k]) return false; seen[d.k] = 1; return true; }).sort(function (a, b) { return a.k < b.k ? -1 : 1; }) : [];
  }
  function gscLastDay(now) { return new Date(now - 32 * 36e5).toISOString().slice(0, 10); } /* giờ Thái Bình Dương (UTC−8), lùi 1 ngày */
  /* 24/12/2026: kết quả bấm Cập nhật dữ liệu — không bỏ sót nguồn nào mà không báo. st: { gsc, ga } = "ok" | "nogrant" | câu lỗi */
  function syncReport(st) {
    var N = { gsc: "Search Console", ga: "GA4" }, out = [];
    ["gsc", "ga"].forEach(function (k) {
      var v = st[k]; if (!v || v === "ok") return;
      out.push(N[k] + " chưa cập nhật: " + (v === "nogrant" ? "lần đăng nhập Google vừa rồi chưa cho quyền xem " + N[k] + ". Bấm Cập nhật dữ liệu lần nữa và tích ô quyền " + N[k] + "." : v));
    });
    return { ok: !out.length, text: out.join(" ") };
  }
  function gscSiteOf(snaps) { var P = "Search Console API · ", s = (snaps || []).filter(function (x) { return x && x.src === "api" && x.files && String(x.files[0]).indexOf(P) === 0; })[0]; return s ? s.files[0].slice(P.length) : ""; }
  function topPages(rows, opts) {
    opts = opts || {}; var minImp = opts.minImp == null ? 10 : opts.minImp, isBrand = brandTest(opts.brandWords), by = {}, any = false;
    (rows || []).forEach(function (r) {
      if (!r || !r.page || !r.query) return; any = true;
      var i = +r.impressions || 0, p = +r.position; if (!i || !(p >= 1) || tmQuery(r.page).variant) return;
      var k = tmHostKey(r.page), g = by[k] || (by[k] = { key: k, url: r.page, q: {} }), qk = String(r.query).toLowerCase().trim(), x = g.q[qk] || (g.q[qk] = { q: r.query, imp: 0, clicks: 0, w: 0 });
      x.imp += i; x.clicks += +r.clicks || 0; x.w += p * i;
    });
    if (!any) return null;
    var out = { top3: [], top10: [], low: 0, brandOnly: 0, minImp: minImp };
    Object.keys(by).forEach(function (k) {
      var g = by[k], qs = [], low = 0, brand = 0;
      Object.keys(g.q).forEach(function (n) {
        var x = g.q[n], p = x.w / x.imp; if (p >= 10.5 || isGenericQ(x.q)) return;
        if (isBrand(x.q)) { if (x.imp >= minImp) brand++; return; }
        if (x.imp < minImp) { low++; return; }
        qs.push({ q: x.q, pos: Math.round(p * 10) / 10, imp: x.imp, clicks: x.clicks, t: p < 3.5 ? 3 : 10 });
      });
      if (!qs.length) { if (brand) out.brandOnly++; else if (low) out.low++; return; }
      qs.sort(function (a, b) { return a.t - b.t || b.clicks - a.clicks || b.imp - a.imp; });
      var sum = function (f) { return qs.reduce(function (a, x) { return a + x[f]; }, 0); };
      out[qs[0].t === 3 ? "top3" : "top10"].push({ key: k, url: g.url, best: qs[0], qs: qs, n3: qs.filter(function (x) { return x.t === 3; }).length, imp: sum("imp"), clicks: sum("clicks") });
    });
    [out.top3, out.top10].forEach(function (L) { L.sort(function (a, b) { return b.clicks - a.clicks || b.imp - a.imp; }); });
    return out;
  }
  function strikingDistance(rows, pages, opts) {
    opts = opts || {}; var minImp = opts.minImp == null ? 10 : opts.minImp, lim = opts.limit || 50, pMin = opts.posMin || 4, pMax = opts.posMax || 20;
    var isBrand = brandTest(opts.brandWords);
    var info = {}; (pages || []).forEach(function (p) { if (p && p.title !== undefined) { info[tmHostKey(p.finalUrl || p.url)] = p; if (p.url) info[tmHostKey(p.url)] = info[tmHostKey(p.url)] || p; } });
    var inl = {}, anch = {}; (pages || []).forEach(function (p) {
      if (!p || !p.links) return; var me = tmHostKey(p.finalUrl || p.url), seen = {};
      (Array.isArray(p.bodyLinks) ? p.bodyLinks : p.links).forEach(function (l) { var k = tmHostKey(l); if (k === me || seen[k]) return; seen[k] = 1; inl[k] = (inl[k] || 0) + 1; });
      (p.linkTexts || []).forEach(function (x) { var k = tmHostKey(x[0]); if (k === me) return; (anch[k] = anch[k] || []).push(x[1]); });
    });
    /* 23/12/2026: dự đoán lượt nhấp có thể thêm — CTR theo bậc vị trí của chính website (docs mục 4) */
    var tier = function (p) { return p < 3.5 ? 0 : p < 6.5 ? 1 : p < 10.5 ? 2 : 3; }, TR = [0, 1, 2, 3].map(function () { return { i: 0, c: 0 }; });
    (rows || []).forEach(function (r) {
      if (!r || !r.page || !r.query) return; var p = +r.position, i = +r.impressions || 0; if (!(p >= 1 && p <= 20) || !i || tmQuery(r.page).variant || isBrand(r.query) || isGenericQ(r.query)) return;
      var x = TR[tier(p)]; x.i += i; x.c += +r.clicks || 0;
    });
    var tctr = TR.map(function (x) { return x.i >= 200 && x.c >= 5 ? x.c / x.i : null; });
    var gainOf = function (q) { var up = tctr[Math.max(0, tier(q.pos0) - 1)], top = tctr[0]; if (up == null || top == null) return null; var lo = Math.max(0, q.imp * (up - q.ctr)), hi = Math.max(0, q.imp * (top - q.ctr)); return { lo: Math.min(lo, hi), hi: Math.max(lo, hi) }; };
    var sumGain = function (L) { var o = null; L.forEach(function (x) { if (x) { o = o || { lo: 0, hi: 0 }; o.lo += x.lo; o.hi += x.hi; } }); return o; };
    var rnd = function (x) { return x && { lo: Math.round(x.lo), hi: Math.round(x.hi) }; };
    var by = {}, brandN = 0;
    (rows || []).forEach(function (r) {
      if (!r || !r.page || !r.query) return; var pos = +r.position, imp = +r.impressions || 0;
      if (!(pos >= pMin && pos <= pMax) || imp < minImp || tmQuery(r.page).variant) return;
      if (isBrand(r.query)) { brandN++; return; }
      if (isGenericQ(r.query)) return; /* 10/12/2026: bỏ truy vấn chung chung */
      var k = tmHostKey(r.page), g = by[k] || (by[k] = { key: k, url: r.page, queries: [], score: 0, imp: 0, clicks: 0 });
      var sc = imp * (21 - pos) / 20; g.queries.push({ q: r.query, imp: imp, clicks: +r.clicks || 0, pos: Math.round(pos * 10) / 10, pos0: pos, ctr: imp ? (+r.clicks || 0) / imp : 0, score: sc });
      g.score += sc; g.imp += imp; g.clicks += +r.clicks || 0;
    });
    var list = Object.keys(by).map(function (k) {
      var g = by[k], p = info[k]; g.queries.sort(function (a, b) { return b.score - a.score || b.imp - a.imp; });
      var main = g.queries[0], sec = g.queries.slice(1, 6);
      g.main = main; g.crawled = !!p; g.score = Math.round(g.score * 10) / 10; g.gain0 = sumGain(g.queries.map(gainOf)); g.gain = rnd(g.gain0);
      if (p) {
        var heads = (p.heads || []).filter(function (h) { return h[0] === 2 || h[0] === 3; }).map(function (h) { return h[1]; });
        var t = String(p.title || "");
        g.check = {
          title: hasAll(main.q, t), titleStart: hasAll(main.q, t.slice(0, 60)), titleLen: t.length,
          meta: p.description ? hasAll(main.q, p.description) : false,
          h1: hasAll(main.q, (p.h1text || []).join(" ")),
          lead: p.lead == null ? null : hasAll(main.q, p.lead),
          missingH2: sec.filter(function (s) { return !heads.some(function (h) { return hasAll(s.q, h); }); }).map(function (s) { return s.q; }),
          inlinks: inl[k] || 0, anchorHits: (anch[k] || []).filter(function (a) { return hasAll(main.q, a); }).length
        };
        var c = g.check; g.todo = (c.titleStart ? 0 : 1) + (c.meta ? 0 : 1) + (c.h1 ? 0 : 1) + (c.lead === false ? 1 : 0) + c.missingH2.length + (c.anchorHits ? 0 : 1);
      }
      return g;
    }).sort(function (a, b) { return b.score - a.score || (a.key < b.key ? -1 : 1); });
    return { pages: list.slice(0, lim), gain: rnd(sumGain(list.map(function (g) { return g.gain0; }))), total: list.length, queries: list.reduce(function (a, g) { return a + g.queries.length; }, 0), imp: list.reduce(function (a, g) { return a + g.imp; }, 0), brandSkipped: brandN, minImp: minImp, posMin: pMin, posMax: pMax };
  }
  /* ---------- 14. Bài đang tụt (08/12/2026) ----------
     So 90 ngày gần nhất với 90 ngày liền trước theo trang (Search Console). Chỉ xét trang có ≥ minClicks click ở kỳ trước (mặc định 10) và mất ≥ minLost click (mặc định 5, tránh dao động nhỏ).
     Giảm ≥ 50% click → Nặng; 30–49% → Vừa. Sắp theo số click mất.
     Gợi ý nguyên nhân (chỉ từ dữ liệu có sẵn): kỹ thuật (quét: lỗi HTTP, noindex, canonical sang trang khác); bị trang khác tranh (Cannibalization);
     tụt hạng (vị trí xấu đi ≥ 3); hiển thị giảm mà vị trí giữ (nhu cầu giảm / theo mùa); CTR giảm mà vị trí giữ (kết quả tìm kiếm thay đổi hoặc snippet kém hấp dẫn). */
  function contentDecay(now, prev, pages, opts) {
    opts = opts || {}; var minC = opts.minClicks == null ? 10 : opts.minClicks, minLost = opts.minLost == null ? 5 : opts.minLost, canSet = opts.cannibal || {};
    var agg = function (rows) { var m = {}; (rows || []).forEach(function (r) { if (!r || !r.k || tmQuery(r.k).variant) return; var k = tmHostKey(r.k), x = m[k] || (m[k] = { url: r.k, c: 0, i: 0, pw: 0 }); x.c += +r.c || 0; x.i += +r.i || 0; x.pw += (+r.p || 0) * (+r.i || 0); }); Object.keys(m).forEach(function (k) { var x = m[k]; x.p = x.i ? x.pw / x.i : null; }); return m; };
    var A = agg(now), B = agg(prev), info = {};
    (pages || []).forEach(function (p) { if (p) { info[tmHostKey(p.finalUrl || p.url)] = p; if (p.url) info[tmHostKey(p.url)] = info[tmHostKey(p.url)] || p; } });
    var list = [];
    Object.keys(B).forEach(function (k) {
      var b = B[k], a = A[k] || { url: b.url, c: 0, i: 0, p: null }; if (b.c < minC) return;
      var drop = (b.c - a.c) / b.c; if (drop < 0.3 || b.c - a.c < minLost) return;
      var impDrop = b.i ? (b.i - a.i) / b.i : 0, ctrA = a.i ? a.c / a.i : 0, ctrB = b.i ? b.c / b.i : 0;
      var p = info[k], why = [];
      if (p) {
        var cu = null; try { cu = p.canonical ? tmHostKey(new URL(p.canonical, p.finalUrl || p.url).href) : null; } catch (e) { }
        if ((p.finalStatus && p.finalStatus !== 200) || p.noindex || (cu && cu !== k)) why.push("tech");
      }
      if (canSet[k]) why.push("cannibal");
      if (a.p != null && b.p != null && a.p - b.p >= 3) why.push("rank");
      else if (impDrop >= 0.3) why.push("demand");
      else if (ctrB && (ctrB - ctrA) / ctrB >= 0.3) why.push("ctr");
      list.push({ key: k, url: a.url || b.url, status: drop >= 0.5 ? "critical" : "moderate", clicksNow: a.c, clicksPrev: b.c, lost: b.c - a.c, dropPct: Math.round(drop * 100), impNow: a.i, impPrev: b.i, impDropPct: Math.round(impDrop * 100),
        posNow: a.p == null ? null : Math.round(a.p * 10) / 10, posPrev: b.p == null ? null : Math.round(b.p * 10) / 10, ctrNow: ctrA, ctrPrev: ctrB, why: why, crawled: !!p, title: p ? decodeEnt(p.title || "") : "" });
    });
    list.sort(function (x, y) { return y.lost - x.lost || (x.key < y.key ? -1 : 1); });
    return { pages: list, critical: list.filter(function (x) { return x.status === "critical"; }).length, lost: list.reduce(function (s, x) { return s + x.lost; }, 0), minClicks: minC };
  }
  /* ---------- 15. Ưu tiên sửa trang (08/12/2026, theo ý tưởng Post_Score của Wriai SEO Turbo) ----------
     Từ khóa của trang = H1 (không có thì title). Độ trùng = max trên 10 truy vấn đầu (sắp theo click rồi hiển thị) của tỷ lệ từ trùng, xét cả hai chiều.
     ≥ 75%: khớp. Dưới 30 hiển thị: chưa đủ dữ liệu. 40–74%: khớp một phần. < 40%: lệch.
     URL chưa khớp tiêu đề: slug (đoạn cuối, bỏ số) có ≥ 2 từ mà dưới 40% số từ có trong title + H1.
     Điểm on-page 0–100: title 30–65 ký tự 8, có meta 6, meta 120–160 ký tự 5, có H1 7, từ 600 chữ (âm tiết) 8, từ 2 link nội bộ đi ra 4,
     slug khớp 4, từ khóa khớp truy vấn 10 (khớp một phần 5) — tổng 52, quy về thang 100.
     Cơ hội = min(80, log10(hiển thị + 1) × 20) + 20 nếu vị trí trung bình 4–20. Ưu tiên = Cơ hội × 0,6 + (100 − điểm) × 0,4 + 5 nếu lệch. Bỏ trang noindex / lỗi HTTP. */
  function shareIn(a, b) { var at = terms(a), B = wordSet(b); if (!at.length) return 0; return at.filter(function (w) { return B[w]; }).length / at.length; }
  function queryMatches(kw, q) { return shareIn(q, kw) >= 0.75 || shareIn(kw, q) >= 0.75; }
  function slugCheck(url, topic) {
    var seg = ""; try { seg = decodeURIComponent(new URL(url).pathname.replace(/\/+$/, "").split("/").pop() || ""); } catch (e) { return null; }
    seg = seg.replace(/\.(html?|php|aspx?)$/i, "").replace(/[-_.+]/g, " ");
    var ws = {}; terms(seg).forEach(function (w) { if (!/^\d+$/.test(w)) ws[w] = 1; }); var k = Object.keys(ws); if (k.length < 2) return null;
    var T = wordSet(topic); if (!Object.keys(T).length) return null;
    return k.filter(function (w) { return T[w]; }).length / k.length >= 0.4;
  }
  var GENERIC_Q = "cai gi day la sao nao bao nhieu lieu".split(" ");
  function isGenericQ(q) { var t = tokens(q); return t.length > 0 && t.every(function (w) { return GENERIC_Q.indexOf(w) >= 0; }); }
  function pagePriority(rows, pages, opts) {
    opts = opts || {}; var minImp = opts.minImp == null ? 30 : opts.minImp;
    var by = {}; (rows || []).forEach(function (r) { if (!r || !r.page || !r.query || tmQuery(r.page).variant) return; (by[tmHostKey(r.page)] = by[tmHostKey(r.page)] || []).push(r); });
    var seen = {}, list = [];
    (pages || []).forEach(function (p) {
      if (!p || p.title === undefined) return; var url = p.finalUrl || p.url, k = tmHostKey(url); if (seen[k]) return; seen[k] = 1;
      if (p.noindex || (p.finalStatus && p.finalStatus !== 200)) return;
      var title = decodeEnt(String(p.title || "")).trim(), h1 = decodeEnt((p.h1text || []).join(" ")).trim(), meta = decodeEnt(String(p.description || "")).trim(), kw = h1 || title;
      var q = (by[k] || []).slice().sort(function (a, b) { return (+b.clicks || 0) - (+a.clicks || 0) || (+b.impressions || 0) - (+a.impressions || 0); });
      var imp = 0, clicks = 0, pw = 0; q.forEach(function (r) { var i = +r.impressions || 0; imp += i; clicks += +r.clicks || 0; pw += (+r.position || 0) * i; });
      var pos = imp ? Math.round(pw / imp * 10) / 10 : null, top = q.slice(0, 10);
      /* 09/12/2026: 4 trạng thái — khớp (≥ 75% từ), khớp một phần (40–74%), lệch (< 40%, đủ ≥ minImp hiển thị), chưa đủ dữ liệu */
      /* 10/12/2026: truy vấn là mã model/quy cách → khớp nếu trang có mã đó (title, H1, URL, H2, mô tả); truy vấn chung chung ("cái gì đây") bỏ qua; bỏ hết thì Chưa đủ dữ liệu */
      var pageTxt = normalizeVN([title, h1, meta, url.replace(/[-_\/.]/g, " "), (p.heads || []).map(function (h) { return h.t || h.text || h; }).join(" ")].join(" "));
      var codeHit = function (qq) { var c = tokens(qq).filter(function (w) { return MODEL_RE.test(w) && !UNIT_RE.test(w); }); return c.length ? c.every(function (w) { return pageTxt.replace(/\s+/g, "").indexOf(w) >= 0; }) : null; };
      var meaningful = function (qq) { return !isGenericQ(qq); };
      var useQ = top.filter(function (r) { return meaningful(r.query); });
      var best = kw ? useQ.reduce(function (m, r) { var ch = codeHit(r.query); if (ch === true) return 1; return Math.max(m, shareIn(r.query, kw), shareIn(kw, r.query)); }, 0) : 0;
      var kst = !q.length || !useQ.length ? "nodata" : best >= 0.75 ? "match" : imp < minImp ? "nodata" : best >= 0.4 ? "partial" : "mismatch";
      var slug = slugCheck(url, title + " " + h1), tl = title.length, ml = meta.length, sc = 0, iss = [];
      var chk = function (ok, pts, code) { if (ok) sc += pts; else if (code) iss.push(code); };
      chk(tl >= 30 && tl <= 65, 8, title ? "titleLen" : "noTitle"); chk(!!meta, 6, "noMeta"); chk(ml >= 120 && ml <= 160, 5, meta ? "metaLen" : null);
      chk(!!h1, 7, "noH1"); chk((p.words || 0) >= 600, 8, "thin"); chk((Array.isArray(p.bodyLinks) ? p.bodyLinks : p.links || []).filter(function (l) { return tmHostKey(l) !== k; }).length >= 2, 4, "fewLinks");
      chk(slug !== false, 4, "slug"); chk(kst !== "mismatch" && kst !== "partial", 10, kst === "partial" ? "partial" : "mismatch");
      if (kst === "partial") sc += 5;
      sc = Math.round(sc / 52 * 100); /* tổng trọng số = 52 (meta 6), quy về thang 100 */
      /* 09/12/2026: hai trục — Cơ hội (Search Console) và Cần sửa (100 − điểm on-page); trang không có hiển thị tối đa 40 điểm ưu tiên */
      var opp = Math.round(Math.min(80, Math.log10(imp + 1) * 20) + (pos != null && pos >= 4 && pos <= 20 ? 20 : 0));
      var pri = Math.max(1, Math.min(100, Math.round(opp * 0.6 + (100 - sc) * 0.4 + (kst === "mismatch" ? 5 : 0))));
      list.push({ key: k, url: url, title: title, kw: kw, score: sc, opp: opp, issues: iss, priority: pri, imp: imp, clicks: clicks, pos: pos, kwStatus: kst, topQueries: top.slice(0, 3).map(function (r) { return r.query; }), slugOk: slug, words: p.words || 0 });
    });
    list.sort(function (a, b) { return b.priority - a.priority || b.imp - a.imp || (a.key < b.key ? -1 : 1); });
    return { pages: list, mismatch: list.filter(function (x) { return x.kwStatus === "mismatch"; }).length, partial: list.filter(function (x) { return x.kwStatus === "partial"; }).length, slugBad: list.filter(function (x) { return x.slugOk === false; }).length, minImp: minImp };
  }
  /* ---------- 16. Nghiên cứu từ khóa (09/12/2026), không dùng AI ----------
     Nguồn: truy vấn Search Console (gộp theo truy vấn), gợi ý tìm kiếm Google (Autocomplete), từ khóa nhập tay.
     Lọc: bỏ truy vấn chứa tên thương hiệu; có từ khóa gốc thì gợi ý Google phải có ≥ 1 từ chung với từ khóa gốc (truy vấn GSC và từ nhập tay luôn giữ).
     Ý định: so sánh → tìm hiểu → địa phương → mua (quy tắc như Cannibalization, thêm địa phương).
     Gom cụm: sắp theo nhu cầu, mỗi từ vào cụm đầu tiên có Jaccard từ đơn ≥ 0,6 với từ đầu cụm, hoặc chứa trọn từ đầu cụm và dài hơn tối đa 1 từ.
     Ghép trang: trang có nguyên cụm trong title/H1, hoặc độ phủ từ đơn cao nhất (bằng nhau thì BM25), bỏ trang giới thiệu/liên hệ/chính sách.
       Phủ ≥ 60% → tối ưu trang có sẵn; 30–59% → thêm mục vào trang gần; dưới 30% → trang mới (tìm hiểu: bài Cluster; mua/địa phương: trang Core; so sánh: bài so sánh).
       Từ 2 trang cùng nhận ≥ 10% lượt hiển thị của các truy vấn trong cụm → cảnh báo tranh từ khóa.
     Ưu tiên (0–100): nhu cầu = 60 × log10(1 + hiển thị) / log10(1 + hiển thị cụm lớn nhất) + 10 nếu có trong gợi ý Google + min(10, 2 × số từ trong cụm), nhân hệ số ý định
       (mua, địa phương 1,2; so sánh 1,1; còn lại 1), cộng 15 nếu trang ghép đang ở vị trí trung bình 4–20, cộng 5 nếu đã có trang phủ ≥ 30%; chia 116 (tối đa lý thuyết) quy về 100. */
  var INT_LOCAL = / (o dau|gan day|gan nhat|quan \d+|q\d+|ha noi|hn|tp ?hcm|hcm|sai gon|da nang|hai phong|can tho|binh duong|dong nai|near me) /;
  function kwIntent(q) { var x = " " + normalizeVN(q) + " ", i = intentOf(q); if (i === "compare" || i === "info") return i; return INT_LOCAL.test(x) ? "local" : i; }
  function keywordResearch(o) {
    o = o || {};
    var brandPh = (o.brandWords || []).map(function (w) { return normalizeVN(decodeEnt(w)).trim(); }).filter(function (w) { return w.length >= 3; });
    var isBrand = function (q) { var x = " " + normalizeVN(q) + " "; return brandPh.some(function (b) { return x.indexOf(" " + b + " ") >= 0; }); };
    var seedT = {}; (o.seeds || []).forEach(function (s) { terms(s).forEach(function (w) { seedT[w] = 1; }); }); var hasSeed = Object.keys(seedT).length > 0;
    var E = {}, brandN = 0, offN = 0;
    function add(q, src, imp, clk, pw, page) {
      q = String(q || "").replace(/\s+/g, " ").trim(); var k = normalizeVN(q); if (k.length < 2) return;
      if (isBrand(q)) { brandN++; return; }
      var e = E[k]; if (!e) e = E[k] = { q: q, key: k, src: {}, imp: 0, clicks: 0, pw: 0, pages: {} };
      e.src[src] = 1; e.imp += imp || 0; e.clicks += clk || 0; e.pw += pw || 0;
      if (page && imp) { var pk = tmHostKey(page); e.pages[pk] = e.pages[pk] || { url: page, imp: 0, pw: 0 }; e.pages[pk].imp += imp; e.pages[pk].pw += pw || 0; }
    }
    (o.gscRows || []).forEach(function (r) { if (!r || !r.query) return; var i = +r.impressions || 0; add(r.query, "gsc", i, +r.clicks || 0, (+r.position || 0) * i, r.page && !tmQuery(r.page).variant ? r.page : null); });
    var sg = o.suggestions || {}; Object.keys(sg).forEach(function (s) { (sg[s] || []).forEach(function (q) { add(q, "suggest"); }); });
    (o.manual || []).concat(o.seeds || []).forEach(function (q) { add(q, "manual"); });
    var list = Object.keys(E).map(function (k) { return E[k]; }).filter(function (e) {
      if (!hasSeed || e.src.gsc || e.src.manual) return true; var ok = terms(e.q).some(function (w) { return seedT[w]; }); if (!ok) offN++; return ok;
    });
    list.forEach(function (e) { e.t = terms(e.q); e.intent = kwIntent(e.q); e.pos = e.imp ? e.pw / e.imp : null; });
    list.sort(function (a, b) { return b.imp - a.imp || (b.src.suggest ? 1 : 0) - (a.src.suggest ? 1 : 0) || a.q.length - b.q.length || (a.key < b.key ? -1 : 1); });
    /* gom cụm */
    var CL = [];
    list.forEach(function (e) {
      var S = {}; e.t.forEach(function (w) { S[w] = 1; });
      var hit = null;
      for (var i = 0; i < CL.length && !hit; i++) {
        var h = CL[i].head, inter = h.t.filter(function (w) { return S[w]; }).length, uni = h.t.length + e.t.length - inter;
        if (!uni) continue;
        if (inter / uni >= 0.6 || (inter === h.t.length && h.t.length >= 2 && e.t.length - h.t.length <= 1)) hit = CL[i];
      }
      if (hit) hit.items.push(e); else CL.push({ head: e, items: [e] });
    });
    /* ghép trang */
    var gpg = (o.pages || []).filter(function (p) { return p && p.title !== undefined && p.finalStatus === 200 && !p.noindex && !SKIP_RE.test(canPath(p.finalUrl || p.url)) && !tmQuery(p.finalUrl || p.url).variant; });
    var ix = gpg.length ? bm25Index(gpg) : null, heads = gpg.map(function (p) { return { url: p.finalUrl || p.url, title: decodeEnt(String(p.title || "")), h: " " + normalizeVN(decodeEnt(String(p.title || "")) + " | " + decodeEnt((p.h1text || []).join(" | "))) + " " }; });
    function match(q, pref) {
      if (!ix) return null; var nq = " " + normalizeVN(q) + " ";
      /* trang Google đang hiển thị nhiều nhất được ưu tiên khi có nguyên cụm trong title/H1; không thì trang có cụm đầu tiên */
      var ph = heads.filter(function (h) { return h.h.indexOf(nq) >= 0; }); if (ph.length) { var pk = pref ? tmHostKey(pref) : null, hp = pk && ph.filter(function (h) { return tmHostKey(h.url) === pk; })[0] || ph[0]; return { url: hp.url, title: hp.title, cov: 1, phrase: true }; }
      var qt = grams(q), uni = qt.filter(function (t) { return t.indexOf("_") < 0; }), m = null, mHit = 0; if (!uni.length) return null;
      ix.docs.forEach(function (d) { var hit = 0; uni.forEach(function (w) { if (d.bag[w]) hit++; }); if (!hit || hit < mHit) return; var sc = bm25Score(ix, d, qt); if (hit > mHit || sc > m.score) { mHit = hit; m = { url: d.url, title: d.title, score: sc, cov: hit / uni.length }; } });
      return m;
    }
    var IW = { buy: 1.2, local: 1.2, compare: 1.1 };
    /* 09/12/2026: nhu cầu tương đối so với cụm nhiều hiển thị nhất (trước đây log tuyệt đối làm mọi cụm lớn đều 100) */
    var maxImp = CL.reduce(function (a, c) { return Math.max(a, c.items.reduce(function (s, e) { return s + e.imp; }, 0)); }, 0), lmax = Math.log10(1 + maxImp) || 1;
    var info = {}; gpg.forEach(function (p) { info[tmHostKey(p.finalUrl || p.url)] = p; });
    var out = CL.map(function (c) {
      var imp = 0, clk = 0, pw = 0, sug = false, cnt = {}, pages = {};
      c.items.forEach(function (e) { imp += e.imp; clk += e.clicks; pw += e.pw; if (e.src.suggest) sug = true; if (e.intent) cnt[e.intent] = (cnt[e.intent] || 0) + 1;
        Object.keys(e.pages).forEach(function (k) { var x = pages[k] = pages[k] || { url: e.pages[k].url, imp: 0, pw: 0 }; x.imp += e.pages[k].imp; x.pw += e.pages[k].pw; }); });
      var intent = c.head.intent || Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0] || null;
      var comp = Object.keys(pages).map(function (k) { return pages[k]; }).filter(function (x) { return imp && x.imp >= imp * 0.1; }).sort(function (a, b) { return b.imp - a.imp; });
      var top = comp[0], pos = top && top.imp ? top.pw / top.imp : null;
      var m = match(c.head.q, top && top.url), cov = m ? m.cov : 0;
      var action = cov >= 0.6 ? "optimize" : cov >= 0.3 ? "section" : intent === "info" ? "cluster" : intent === "compare" ? "compare" : intent === "buy" || intent === "local" ? "core" : "page";
      var dem = 60 * Math.log10(1 + imp) / lmax + (sug ? 10 : 0) + Math.min(10, c.items.length * 2);
      var raw = dem * (IW[intent] || 1) + (pos != null && pos >= 4 && pos <= 20 ? 15 : 0) + (cov >= 0.3 ? 5 : 0);
      var pri = Math.max(1, Math.round(Math.min(100, raw / 116 * 100))); /* tối đa lý thuyết 80 × 1,2 + 20 = 116 */
      /* trang Google đang hiển thị nhiều nhất cho cụm (nếu có số liệu và trang thuộc dữ liệu quét) */
      var gp = top ? { url: top.url, title: (info[tmHostKey(top.url)] || {}).title ? decodeEnt(String(info[tmHostKey(top.url)].title)) : "", share: Math.round(top.imp / imp * 100) } : null;
      return { name: c.head.q, key: c.head.key, intent: intent, imp: imp, clicks: clk, pos: pos == null ? null : Math.round(pos * 10) / 10, suggest: sug, gpage: gp,
        queries: c.items.map(function (e) { return { q: e.q, imp: e.imp, intent: e.intent, src: Object.keys(e.src) }; }),
        page: m && cov >= 0.3 ? { url: m.url, title: m.title, cov: Math.round(cov * 100) } : null, competing: comp.length >= 2 ? comp.map(function (x) { return x.url; }) : [], action: action, priority: pri };
    }).sort(function (a, b) { return b.priority - a.priority || b.imp - a.imp || (a.key < b.key ? -1 : 1); });
    return { clusters: out, keywords: list.length, brandSkipped: brandN, offTopic: offN, pages: gpg.length };
  }
  /* ---------- 11/12/2026: tự động hóa đợt 1 (docs/TU-DONG-DOT-1.md) ----------
     d1Vis: giá trị khai trong schema có hiện trong chữ trên trang không — true khớp, false lệch, null không xét được (vd giá do JavaScript vẽ). */
  var D1_OOS = /\b(het hang|tam het|ngung kinh doanh|out of stock|sold out)\b/;
  function d1Vis(text, ent) {
    ent = ent || {}; var raw = String(text || ""), nt = " " + normalizeVN(raw).replace(/\s+/g, " ") + " ", out = {};
    if (ent.name) { var ws = normalizeVN(String(ent.name)).split(/\s+/).filter(function (w) { return w.length > 1; }); if (ws.length) out.name = ws.filter(function (w) { return nt.indexOf(" " + w + " ") >= 0; }).length / ws.length >= 0.8; }
    if (ent.price != null && ent.price !== "") {
      var pv = Math.round(parseFloat(String(ent.price).replace(/\s/g, "").replace(/,(?=\d{3}\b)/g, "")));
      if (!isNaN(pv) && pv > 0) {
        /* số tiền trên trang: số có ≥ 4 chữ số (có thể có dấu chấm/phẩy ngăn nghìn); coi là giá khi đứng trước đ/₫/VND/$ hoặc sau chữ "giá" */
        var re = /\d{1,3}(?:[.,]\d{3})+|\d{4,}/g, m, toks = [], money = 0;
        while ((m = re.exec(raw))) {
          var v = m[0].replace(/[.,]/g, ""); toks.push(v);
          if (/^\s*(đ|₫|vn|đồng|\$|usd)/i.test(raw.slice(re.lastIndex, re.lastIndex + 6)) || /gia/i.test(stripMarks(raw.slice(Math.max(0, m.index - 25), m.index)))) money++;
        }
        out.price = toks.indexOf(String(pv)) >= 0 ? true : money ? false : null;
      }
    }
    if (ent.avail) { var oos = D1_OOS.test(nt); out.avail = /InStock|LimitedAvailability|PreOrder|OnlineOnly/i.test(ent.avail) ? !oos : /OutOfStock|SoldOut|Discontinued/i.test(ent.avail) ? (oos ? true : null) : null; }
    if (ent.author) { var an = normalizeVN(String(ent.author)).replace(/\s+/g, " ").trim(); if (an) out.author = nt.indexOf(" " + an + " ") >= 0; }
    return out;
  }
  /* d1Eval: chấm SD-02, PRD-02, SVC-03, AUT-02, INT-03, SVC-01 (gợi ý) từ các trang đã quét; o.complete = quét Toàn bộ đã quét hết */
  function d1Eval(pages, o) {
    o = o || {}; var res = [], L = function (a) { return a.slice(0, 10).map(function (x) { return x.url; }).join("; ") + (a.length > 10 ? "; … và " + (a.length - 10) + " URL khác" : ""); };
    function rule(code, P, val, minOk, minBad, ratio, what) {
      var ev = P.map(function (p) { return [p, val(p)]; }).filter(function (x) { return x[1] === true || x[1] === false; }), bad = ev.filter(function (x) { return !x[1]; }).map(function (x) { return x[0]; });
      if (!ev.length || (!bad.length && ev.length < minOk)) { res.push({ code: code, result: "info", status: null, detail: "Chưa đủ dữ liệu: " + ev.length + " trang xét được " + what + " (cần ít nhất " + minOk + ")." }); return; }
      var st = !bad.length ? "pass" : bad.length >= minBad && bad.length / ev.length > ratio ? "fail" : "partial";
      res.push({ code: code, result: st, status: st, detail: (bad.length ? bad.length + "/" + ev.length + " trang lệch " + what + ": " + L(bad) + "." : "Cả " + ev.length + " trang khớp " + what + ".") + (st === "partial" ? " Số lệch ít, cần bạn xem lại." : "") });
    }
    var V = function (p, k) { return p.ldVis && p.ldVis[k]; };
    rule("SD-02", pages.filter(function (p) { return V(p, "prod") || V(p, "svc") || V(p, "art"); }), function (p) {
      var xs = []; ["prod", "svc", "art"].forEach(function (k) { var v = V(p, k); if (v) { xs.push(v.name); if (k === "prod") xs.push(v.price); } });
      return xs.indexOf(false) >= 0 ? false : xs.indexOf(true) >= 0 ? true : null;
    }, 10, 5, 0.2, "giữa schema và nội dung hiển thị (tên, giá)");
    rule("PRD-02", pages.filter(function (p) { return V(p, "prod"); }), function (p) { var v = V(p, "prod"); return v.price === false || v.avail === false ? false : v.price === true ? true : null; }, 5, 3, 0.2, "giá, tồn kho giữa schema và trang");
    rule("SVC-03", pages.filter(function (p) { return V(p, "svc"); }), function (p) { var n = V(p, "svc").name; return n === undefined ? null : n; }, 3, 3, 0.3, "tên dịch vụ giữa schema và trang");
    var arts = pages.filter(function (p) { return V(p, "art") && V(p, "art").author !== undefined; });
    if (arts.length) rule("AUT-02", arts, function (p) { return V(p, "art").author; }, 5, 3, 0.2, "tên tác giả giữa schema và dòng tác giả trên bài");
    else res.push({ code: "AUT-02", result: "info", status: null, detail: "Không thấy bài viết có schema tác giả trong các trang đã quét: nếu website không có bài viết, tiêu chí này có thể Không áp dụng (bạn xác nhận)." });
    /* INT-03: trang so sánh / hướng dẫn chọn mua có bảng hoặc danh sách */
    var CMP = /\b(so sanh|vs|khac nhau|nen chon|nen mua|chon mua|huong dan chon|cach chon)\b/;
    var sig = pages.filter(function (p) { return CMP.test(normalizeVN([p.title || ""].concat(p.h1text || [], (p.heads || []).map(function (h) { return h[1]; })).join(" | "))); });
    var hit = sig.filter(function (p) { return p.tables || p.lists; });
    if (hit.length) res.push({ code: "INT-03", result: "pass", status: "pass", detail: hit.length + " trang so sánh / hướng dẫn chọn mua có bảng hoặc danh sách: " + L(hit) + "." });
    else if (sig.length) res.push({ code: "INT-03", result: "partial", status: "partial", detail: sig.length + " trang có tiêu đề so sánh / chọn mua nhưng chưa có bảng hay danh sách: " + L(sig) + ". Cần bạn xem lại." });
    else if (o.complete) res.push({ code: "INT-03", result: "fail", status: "fail", detail: "Đã quét hết website, không thấy trang so sánh hay hướng dẫn chọn mua nào." });
    else res.push({ code: "INT-03", result: "partial", status: "partial", detail: "Chưa thấy trang so sánh / chọn mua trong phần đã quét; quét chế độ Toàn bộ để kết luận." });
    /* SVC-01: chỉ gợi ý */
    var svc = pages.filter(function (p) { return V(p, "svc") || /\/(dich-vu|services?)\//i.test(p.finalUrl || p.url || ""); });
    if (svc.length) res.push({ code: "SVC-01", result: "info", status: null, detail: svc.length + " trang dịch vụ: " + L(svc) + ". Bạn kiểm tra mỗi dịch vụ chính có trang riêng, không gộp nhiều dịch vụ vào một trang." });
    return res;
  }
  /* d1Aim: AIM-01 — runs: [{ ok: đã xác nhận và hợp lệ, own: có nhắc thương hiệu, at, platform }] */
  function d1Aim(runs) {
    var ok = (runs || []).filter(function (r) { return r.ok; }), hit = ok.filter(function (r) { return r.own; });
    if (hit.length) { var last = hit.map(function (r) { return r.at || ""; }).sort().pop(); return { code: "AIM-01", result: "pass", status: "pass", detail: hit.length + " câu trả lời AI đã xác nhận có nhắc thương hiệu (" + Array.from(new Set(hit.map(function (r) { return r.platform; }).filter(Boolean))).join(", ") + "), gần nhất " + last + ". Xem chi tiết cách AI mô tả ở AI Visibility." }; }
    return { code: "AIM-01", result: "info", status: null, detail: ok.length ? ok.length + " câu trả lời AI đã xác nhận nhưng chưa câu nào nhắc thương hiệu." : "Chưa đủ dữ liệu: chưa có câu trả lời AI nào được xác nhận ở AI Visibility." };
  }
  /* ---------- 12/12/2026: tự động hóa đợt 2 (docs/TU-DONG-DOT-2.md) ---------- */
  function d2Rate(text, r) {
    r = r || {}; var raw = String(text || ""), nt = " " + normalizeVN(raw).replace(/\s+/g, " ") + " ";
    var nums = []; if (r.count != null && +r.count > 0) nums.push(String(Math.round(+r.count)));
    if (r.value != null && !isNaN(+r.value)) { var v = String(+r.value); nums.push(v, v.replace(".", ",")); }
    var hit = nums.some(function (n) { return new RegExp("(^|[^\\d.,])" + n.replace(/[.]/g, "\\.") + "([^\\d]|$)").test(raw); });
    var word = /\b(danh gia|review|nhan xet|binh chon|sao|rating)\b/.test(nt) || /★/.test(raw);
    return hit && word ? true : word ? null : false;
  }
  function d2Eval(pages, o) {
    o = o || {}; var res = [], D = function (p) { return p.d2 || {}; }, U = function (p) { return p.finalUrl || p.url; };
    var L = function (a) { return a.slice(0, 10).join("; ") + (a.length > 10 ? "; … và " + (a.length - 10) + " URL khác" : ""); };
    var nv = function (s) { return normalizeVN(String(s || "")).replace(/\s+/g, " ").trim(); };
    var info = function (code, detail) { res.push({ code: code, result: "info", status: null, detail: detail }); };
    /* PRD-04 */
    var rp = pages.filter(function (p) { return D(p).rate === true || D(p).rate === false; }), rb = rp.filter(function (p) { return D(p).rate === false; });
    if (!pages.some(function (p) { return D(p).rate !== undefined; })) info("PRD-04", "Không thấy schema đánh giá (AggregateRating/Review) trong các trang đã quét: tiêu chí có thể Không áp dụng (bạn xác nhận).");
    else if (!rb.length && rp.length < 3) info("PRD-04", "Chưa đủ dữ liệu: " + rp.length + " trang xét được đánh giá (cần ít nhất 3).");
    else { var s4 = !rb.length ? "pass" : rb.length >= 2 && rb.length / rp.length > 0.2 ? "fail" : "partial";
      res.push({ code: "PRD-04", result: s4, status: s4, detail: rb.length ? rb.length + "/" + rp.length + " trang khai đánh giá trong schema nhưng trang không hiện đánh giá: " + L(rb.map(U)) + "." + (s4 === "partial" ? " Số lệch ít, cần bạn xem lại." : "") : "Cả " + rp.length + " trang khai đánh giá đều hiện số đánh giá trên trang." }); }
    /* BRD-03 */
    var orgs = [], brands = {}; pages.forEach(function (p) { (D(p).org || []).forEach(function (x) { orgs.push({ p: p, x: x }); }); (D(p).brands || []).forEach(function (b) { if (nv(b)) brands[nv(b)] = b; }); });
    var lk = orgs.filter(function (r) { return r.x.link; }), onames = orgs.map(function (r) { return nv(r.x.name); }).filter(Boolean);
    var other = Object.keys(brands).filter(function (b) { return !onames.some(function (n) { return n.indexOf(b) >= 0 || b.indexOf(n) >= 0; }); });
    if (lk.length) res.push({ code: "BRD-03", result: "pass", status: "pass", detail: lk.length + " khối Organization có liên kết brand / owns / parentOrganization / subOrganization, ví dụ " + L(Array.from(new Set(lk.map(function (r) { return U(r.p); })))) + "." });
    else if (!Object.keys(brands).length) info("BRD-03", "Không thấy khối Brand nào: nếu thương hiệu trùng tên tổ chức, tiêu chí có thể Không áp dụng (bạn xác nhận).");
    else if (!orgs.length) info("BRD-03", "Chưa đủ dữ liệu: có Brand (" + Object.keys(brands).slice(0, 5).map(function (k) { return brands[k]; }).join(", ") + ") nhưng không thấy schema Organization.");
    else if (!other.length) info("BRD-03", "Brand trùng tên tổ chức, chưa khai liên kết: có thể Không áp dụng (bạn xác nhận).");
    else if (o.complete) res.push({ code: "BRD-03", result: "fail", status: "fail", detail: "Đã quét hết website: có Brand " + other.slice(0, 5).map(function (k) { return brands[k]; }).join(", ") + " nhưng Organization không khai brand / owns / parentOrganization." });
    else res.push({ code: "BRD-03", result: "partial", status: "partial", detail: "Chưa thấy liên kết Brand–Organization trong phần đã quét (Brand: " + other.slice(0, 5).map(function (k) { return brands[k]; }).join(", ") + "); quét chế độ Toàn bộ để kết luận." });
    /* REL-02 */
    var rel = {}; orgs.forEach(function (r) { ["founder", "parentOrganization"].forEach(function (f) { var v = nv(r.x[f]); if (!v) return; var k = (nv(r.x.name) || "?") + "|" + f; (rel[k] = rel[k] || {})[v] = (rel[k][v] || []).concat(U(r.p)); }); });
    var rk = Object.keys(rel), bad = rk.filter(function (k) { return Object.keys(rel[k]).length > 1; });
    var nDecl = 0; rk.forEach(function (k) { Object.keys(rel[k]).forEach(function (v) { nDecl += rel[k][v].length; }); });
    if (bad.length) res.push({ code: "REL-02", result: "fail", status: "fail", detail: bad.map(function (k) { var f = k.split("|")[1]; return f + " khai khác nhau: " + Object.keys(rel[k]).map(function (v) { return "“" + v + "” (" + rel[k][v].slice(0, 3).join(", ") + ")"; }).join(" và "); }).join("; ") + "." });
    else if (nDecl >= 2) res.push({ code: "REL-02", result: "pass", status: "pass", detail: nDecl + " lần khai founder / parentOrganization, các trang thống nhất." });
    else info("REL-02", "Chưa đủ dữ liệu: " + (nDecl ? "chỉ 1 trang" : "không trang nào") + " khai founder / parentOrganization.");
    /* gợi ý: ORG-05 */
    var lg = Array.from(new Set(orgs.map(function (r) { return r.x.legalName; }).filter(Boolean))), tax = Array.from(new Set(orgs.map(function (r) { return r.x.taxID; }).filter(Boolean)));
    var tx = {}; pages.forEach(function (p) { (D(p).legalTx || []).forEach(function (s) { tx[s] = (tx[s] || 0) + 1; }); });
    var txs = Object.keys(tx).sort(function (a, b) { return tx[b] - tx[a]; }).slice(0, 5);
    if (lg.length || tax.length || txs.length) info("ORG-05", "Schema: legalName " + (lg.length ? lg.map(function (x) { return "“" + x + "”"; }).join(", ") : "chưa khai") + (tax.length ? ", taxID " + tax.join(", ") : "") + ". Trên trang: " + (txs.length ? txs.join("; ") : "không thấy tên công ty / mã số thuế") + "." +
      (lg.length && txs.length && !txs.some(function (s) { return lg.some(function (l) { return nv(s).indexOf(nv(l)) >= 0 || nv(l).indexOf(nv(s)) >= 0; }); }) ? " Tên trong schema và trên trang khác nhau — cần xem." : "") + " Bạn đối chiếu với giấy đăng ký kinh doanh.");
    /* PER-01, PER-03 */
    var per = {}; pages.forEach(function (p) { (D(p).per || []).forEach(function (x) { var k = nv(x.name); if (!k) return; var e = per[k] || (per[k] = { name: x.name, job: x.job, urls: [], same: [] }); if (!e.job && x.job) e.job = x.job; e.urls.push(U(p)); e.same = e.same.concat(x.same || []); }); });
    var pk = Object.keys(per), pj = pk.filter(function (k) { return per[k].job; });
    var team = pages.filter(function (p) { return /\/(gioi-thieu|ve-chung-toi|about|team|doi-ngu|nhan-su|tac-gia|author)s?(\/|$|-)/i.test(U(p) || ""); }).map(U);
    if (pj.length) info("PER-01", pj.length + " người có tên và chức danh trong schema: " + pj.slice(0, 8).map(function (k) { return per[k].name + " (" + per[k].job + ") — " + per[k].urls[0]; }).join("; ") + ". Bạn kiểm tra trang có ảnh thật và đúng vai trò.");
    else info("PER-01", (pk.length ? pk.length + " khối Person nhưng chưa có chức danh (jobTitle). " : "Không thấy schema Person. ") + (team.length ? "Trang có thể là hồ sơ / giới thiệu: " + L(team) + "." : "Không thấy trang Giới thiệu / Đội ngũ trong phần đã quét."));
    var SOC = /(^|\.)(facebook|fb|linkedin|youtube|youtu|tiktok|instagram|twitter|x|threads|zalo|pinterest|github|wikipedia|wikidata|crunchbase|google|medium|behance|dribbble|orcid|scholar\.google|researchgate|shopee|lazada|tiki)\.(com|me|be|net|org|vn|co)$/i;
    var sm = {}; pages.forEach(function (p) { [].concat(D(p).same || []).concat((D(p).per || []).reduce(function (a, x) { return a.concat(x.same || []); }, [])).forEach(function (u) { sm[u] = 1; }); });
    var su = Object.keys(sm), odd = su.filter(function (u) { try { return !SOC.test(new URL(u).hostname.replace(/^www\.|^m\./, "")); } catch (e) { return true; } });
    if (su.length) info("PER-03", su.length + " link sameAs." + (odd.length ? " Không phải nền tảng hồ sơ quen thuộc — cần xem: " + L(odd) + "." : "") + " Bạn mở từng link, kiểm tra đúng hồ sơ chính chủ: " + L(su.filter(function (u) { return odd.indexOf(u) < 0; })) + ".");
    else info("PER-03", "Không thấy sameAs trong schema các trang đã quét.");
    /* SVC-02 */
    var sv = pages.filter(function (p) { return D(p).svc; });
    if (sv.length) { var miss = sv.filter(function (p) { return !D(p).area; }); info("SVC-02", sv.length + " trang dịch vụ" + (miss.length ? ", " + miss.length + " trang chưa thấy khu vực phục vụ (areaServed hoặc chữ “khu vực / phục vụ tại”): " + L(miss.map(U)) + "." : ", đều có khu vực phục vụ.") + " Bạn kiểm tra trang nêu rõ phạm vi và đối tượng."); }
    /* EEA-03 */
    var ym = pages.filter(function (p) { return D(p).ymyl; });
    if (ym.length) { var na = ym.filter(function (p) { return !p.authorLd; }); info("EEA-03", ym.length + " trang chủ đề YMYL (sức khỏe, tài chính, pháp lý, an toàn)" + (na.length ? ", " + na.length + " trang không có tác giả trong schema: " + L(na.map(U)) + "." : ", đều có tác giả trong schema.") + " Bạn kiểm tra người viết / duyệt có chuyên môn."); }
    /* ACC-02 */
    var wl = pages.filter(function (p) { return D(p).wall; }), pp = pages.filter(function (p) { return D(p).pop; });
    if (wl.length || pp.length) info("ACC-02", (wl.length ? wl.length + " trang có ô mật khẩu và rất ít nội dung (có thể nằm sau đăng nhập): " + L(wl.map(U)) + ". " : "") + (pp.length ? pp.length + " trang có lớp phủ cố định toàn màn hình: " + L(pp.map(U)) + ". " : "") + "Bạn mở trên điện thoại để kiểm tra.");
    else if (pages.some(function (p) { return p.d2; })) info("ACC-02", "Không thấy dấu hiệu popup toàn màn hình hay trang cần đăng nhập trong HTML đã quét. Popup bật bằng JavaScript có thể không thấy — bạn mở thử trên điện thoại.");
    return res;
  }
  /* 11/12/2026: số URL bị ảnh hưởng đọc từ câu bằng chứng — bỏ số chỉ TỔNG ("Sitemap có 2354 URL", "đã kiểm tra 2349 URL", "Đã quét 2755/2759 URL", "trên 120 trang")
     trước đây lấy số đầu tiên nên CRW-03 báo cả sitemap bị ảnh hưởng (100% lưu lượng) */
  function affCount(text) {
    var s = String(text || ""), re = /(\d[\d.]*)(\/\d+)? (trang|URL)/g, m;
    while ((m = re.exec(s))) { if (/(có|kiểm tra|quét|trên|tổng|tổng cộng|gồm|trong số)\s*$/i.test(s.slice(Math.max(0, m.index - 20), m.index))) continue; return +m[1].replace(/\./g, ""); }
    return 0;
  }
  /* ---------- 11/12/2026: Xu hướng từ khóa từ Search Console (docs/XU-HUONG-TU-KHOA.md) ----------
     Chuỗi một từ khóa: { chỉ số tuần: [lượt hiển thị, tổng vị trí × lượt hiển thị] }. Tuần bắt đầu thứ Hai; tuần 0 = 05/01/1970. */
  function trDay(s) { var p = String(s).slice(0, 10).split("-"); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5); }
  function trWeek(s) { return Math.floor((trDay(s) - 4) / 7); }
  function trMon(w) { return new Date((w * 7 + 4) * 864e5).toISOString().slice(0, 10); }
  function trMonth(w) { return new Date((w * 7 + 4) * 864e5).getUTCMonth() + 1; }
  /* tuần cuối đã đủ 7 ngày tính tới ngày cuối GSC đã chốt */
  function trLast(end) { var d = trDay(end), w = Math.floor((d - 4) / 7); return (d - 4) - w * 7 === 6 ? w : w - 1; }
  function trNorm(q) { return String(q || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase().replace(/\s+/g, " ").trim(); }
  /* gộp dòng GSC [query, date] vào kho theo tuần; brand: RegExp truy vấn thương hiệu (trên dạng đã chuẩn hóa) */
  function trAgg(store, rows, brand) {
    (rows || []).forEach(function (r) {
      var q = trNorm(r.keys[0]); if (!q || (brand && brand.test(q))) return;
      var w = trWeek(r.keys[1]), s = store[q] || (store[q] = {}), x = s[w] || (s[w] = [0, 0]);
      x[0] += r.impressions || 0; x[1] += (r.position || 0) * (r.impressions || 0);
    });
    return store;
  }
  function trSum(s, a, b) { var i = 0, p = 0; for (var w = a; w <= b; w++) { var x = s[w]; if (x) { i += x[0]; p += x[1]; } } return { i: i, pos: i ? p / i : null }; }
  function trEval(s, o) {
    /* 12/12/2026: tính từ tuần đầu tiên từ khóa có dữ liệu (thiếu dữ liệu ≠ 0) */
    var own = Infinity; Object.keys(s).forEach(function (w) { if (+w < own && s[w][0] > 0) own = +w; });
    var L = o.last, F = Math.max(o.first, own === Infinity ? o.first : own), tot = trSum(s, F, L).i, out = { tot: tot, trend: "na", chg: null, cause: "na", season: null, rising: false };
    if (tot < 100) return out;
    if (F <= L - 59) {
      var n = trSum(s, L - 7, L), p = trSum(s, L - 59, L - 52);
      if (p.i > 0) {
        out.chg = n.i / p.i - 1; out.trend = out.chg >= 0.2 ? "up" : out.chg <= -0.2 ? "down" : "flat";
        if (n.pos != null && p.pos != null) { var d = p.pos - n.pos; /* > 0: thứ hạng tốt lên */
          out.cause = Math.abs(d) <= 2 ? "demand" : (out.trend === "up" && d > 2) || (out.trend === "down" && d < -2) ? "rank" : "na"; }
      }
    }
    if (L - F >= 51) {
      var mi = [], mc = []; for (var k = 0; k < 12; k++) { mi.push(0); mc.push(0); }
      for (var w = F; w <= L; w++) { var m = trMonth(w) - 1; mc[m]++; mi[m] += s[w] ? s[w][0] : 0; }
      var mon = mi.map(function (v, i) { return mc[i] ? v / mc[i] : 0; }), avg = mon.reduce(function (a, b) { return a + b; }, 0) / 12;
      out.season = { mon: mon, avg: avg, peak: [], low: [] };
      mon.forEach(function (v, i) { if (avg > 0 && v >= 1.3 * avg) out.season.peak.push(i + 1); else if (avg > 0 && v <= 0.7 * avg) out.season.low.push(i + 1); });
    }
    var a = trSum(s, L - 3, L), b = trSum(s, L - 7, L - 4);
    out.rising = a.i >= 50 && b.i > 0 && a.i / b.i - 1 >= 0.5 && a.pos != null && b.pos != null && Math.abs(b.pos - a.pos) <= 2;
    return out;
  }
  /* gộp tháng cao điểm liền nhau (vòng 12 → 1) */
  function trRuns(ms) {
    var has = {}, out = []; ms.forEach(function (m) { has[m] = 1; });
    if (ms.length >= 12) return [[1, 12]];
    for (var m = 1; m <= 12; m++) { if (!has[m] || has[m === 1 ? 12 : m - 1]) continue; var r = [m], x = m; while (has[x === 12 ? 1 : x + 1]) { x = x === 12 ? 1 : x + 1; r.push(x); } out.push([m, x]); }
    return out;
  }
  /* mốc nên đăng hoặc cập nhật bài: 7 tuần trước ngày 1 của tháng cao điểm */
  function trLead(month, year) { var d = new Date(Date.UTC(year, month - 1, 1) - 49 * 864e5); return ("0" + d.getUTCDate()).slice(-2) + "/" + ("0" + (d.getUTCMonth() + 1)).slice(-2); }
  /* 12/12/2026: Render JavaScript thông minh (docs/QUET-NHANH.md) — so bản render với HTML gốc, học theo nhóm trang */
  /* 12/12/2026 (bản sửa): so thêm số khối Schema (sch); bản render có nhiều Schema hơn → khác (Schema chèn bằng JavaScript) */
  function rdSame(raw, ren) { if (!raw || !ren) return false; var a = raw.words || 0, b = ren.words || 0, d = Math.abs(a - b); return (raw.h1 || 0) === (ren.h1 || 0) && (ren.sch || 0) <= (raw.sch || 0) && (d <= 30 || d <= 0.2 * Math.max(a, b)); }
  function rdLearn(s, g, same) { var x = s[g] || (s[g] = { same: 0, diff: 0 }); if (same) x.same++; else x.diff++; return x; }
  function rdSkip(s, g) { var x = s && s[g]; return !!x && !x.diff && x.same >= 5; }
  /* nhóm đã bỏ render: cứ 20 trang render kiểm tra lại 1 trang ("check"); chưa đủ điều kiện → "render" */
  function rdNext(s, g) { if (!rdSkip(s, g)) return "render"; var x = s[g]; x.n = (x.n || 0) + 1; return x.n % 20 === 0 ? "check" : "skip"; }
  function trLeadISO(month, year) { return new Date(Date.UTC(year, month - 1, 1) - 49 * 864e5).toISOString().slice(0, 10); }
  /* nhắc chuẩn bị: "soon" mốc đăng trong 56 ngày tới; "late" mốc đã qua nhưng chưa vào mùa; null còn lâu hoặc đã vào mùa */
  function trPrep(lead, peak, today) { if (today >= peak) return null; if (lead <= today) return "late"; return (trDay(lead) - trDay(today)) <= 56 ? "soon" : null; }
  /* 12/12/2026: quét lại trang lỗi (docs/QUET-LAI-TRANG-LOI.md) */
  function rcKey(u) { return String(u || "").trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, ""); }
  function rcUrls(ev) {
    var out = [], seen = {}, add = function (u) { u = String(u || "").replace(/[.:;,]+$/, ""); var k = rcKey(u); if (k && !seen[k]) { seen[k] = 1; out.push(u); } };
    var A = ev && ev.result && ev.result.affected_urls;
    if (A && A.length) A.forEach(function (a) { add(a && a.url || a); });
    else (String(ev && ev.content || "").match(/https?:\/\/[^\s;,()"“”<>]+/g) || []).forEach(add);
    return out;
  }
  function rcDiff(before, after, checked) {
    var ck = {}, res = {}; (checked || []).forEach(function (u) { ck[rcKey(u)] = 1; });
    Object.keys(before || {}).forEach(function (code) {
      var af = {}; ((after || {})[code] || []).forEach(function (u) { af[rcKey(u)] = 1; });
      var r = { fixed: [], still: [] }; (before[code] || []).forEach(function (u) { var k = rcKey(u); if (!ck[k]) return; (af[k] ? r.still : r.fixed).push(u); });
      r.n = r.fixed.length + r.still.length; if (r.n) res[code] = r;
    });
    return res;
  }
  /* 12/12/2026: lịch sử đổi trạng thái tiêu chí từ activity_logs (docs/LICH-SU-AUDIT.md) */
  /* 29/12/2026 (docs/GOP-QUET.md): kết luận người dùng tự chấm phải được giữ khi máy ghi */
  function isManual(f) { return !!f && f.assessed_by === "user" && !!f.status && f.status !== "not_checked" && f.status !== "unverified"; }
  function manualKept(cur, patch) { return !!patch && patch.assessed_by === "system" && isManual(cur); }
  /* Audit lại: { code: { from, evidence: [{id, stance}] } } — lần gần nhất người dùng chấm từng tiêu chí */
  function carryManual(ad) {
    var out = {}, seen = {}, code = {}, ev = {}, by = {}, alive = function (x) { return x && !x.deleted_at; };
    (ad.criteria || []).filter(alive).forEach(function (c) { code[c.id] = c.code; });
    (ad.evidence || []).filter(alive).forEach(function (e) { ev[e.id] = e; });
    (ad.evidence_links || []).filter(alive).forEach(function (l) { if (l.finding_id && ev[l.evidence_id]) (by[l.finding_id] = by[l.finding_id] || []).push(l); });
    (ad.audits || []).filter(alive).sort(function (a, b) { return a.started_at < b.started_at ? 1 : -1; }).forEach(function (a) {
      (ad.findings || []).forEach(function (f) {
        var k = code[f.criterion_id];
        if (!alive(f) || f.audit_id !== a.id || !k || seen[k] || f.assessed_by !== "user") return;
        seen[k] = 1; if (!isManual(f)) return;
        var all = by[f.id] || [], own = all.filter(function (l) { return ev[l.evidence_id].source_type !== "tool"; });
        out[k] = { from: f, evidence: (own.length ? own : all).map(function (l) { return { id: l.evidence_id, stance: l.stance }; }) };
      });
    });
    return out;
  }
  function hxRows(logs, idToCode) {
    return (logs || []).filter(function (l) { return l.table_name === "findings" && idToCode[l.record_id] && l.before && l.after && l.after.status !== undefined && l.before.status !== l.after.status; })
      .map(function (l) {
        var sys = l.after.assessed_by === "system", ev = !sys && l.after.assessed_by === undefined && l.after.status === "unverified" && "confidence" in l.after;
        return { at: l.at, code: idToCode[l.record_id], from: l.before.status, to: l.after.status, who: sys ? "system" : "user",
          why: sys ? "Máy chấm" + (l.after.algorithm ? " (" + l.after.algorithm + ")" : "") : ev ? "Xóa bằng chứng → hạ về Chưa xác minh" : "Bạn chấm" };
      }).sort(function (a, b) { return a.at < b.at ? 1 : -1; });
  }
  /* 14/12/2026: phân tích GSC + GA4 — kiểm tra dữ liệu, điểm bất thường, so cùng kỳ (docs/PHAN-TICH-GSC-GA4.md) */
  var WA_NONCONV = /^(send|begin_checkout|view_search_results|file_download|page_view|scroll|click|session_start|first_visit|user_engagement|form_start|view_item|add_to_cart)$/;
  function waEvents(ev) {
    return (ev || []).filter(function (x) { return x.e > 0; }).map(function (x) { return { k: x.k, c: x.c, u: x.u, e: x.e, per: x.u ? x.c / x.u : null, lead: x.u }; })
      .sort(function (a, b) { return b.c - a.c; });
  }
  function waCheck(ga) {
    ga = ga || {}; var out = [], ev = ga.events || [], add = function (lvl, code, text) { out.push({ lvl: lvl, code: code, text: text }); };
    ev.forEach(function (x) { if (x.e > 0 && x.u >= 5 && x.c / x.u > 4) add("warn", "dup", "Sự kiện “" + x.k + "”: " + (x.c / x.u).toFixed(1).replace(".", ",") + " lượt/người dùng — nghi bắn trùng."); });
    for (var i = 0; i < ev.length; i++) for (var j = i + 1; j < ev.length; j++) { var a = ev[i], b = ev[j]; if (a.c >= 10 && a.c === b.c && a.u === b.u) add("warn", "same", "“" + a.k + "” và “" + b.k + "” cùng " + a.c + " lượt, " + a.u + " người dùng — nghi cùng một trigger."); }
    ev.forEach(function (x) { if (x.e > 0 && WA_NONCONV.test(x.k)) add("warn", "nonconv", "“" + x.k + "” đang là sự kiện chính nhưng là sự kiện tự động/bước trung gian — không nên tính là chuyển đổi."); });
    var ts = ga.tot && ga.tot.s, vs = ev.filter(function (x) { return x.k === "view_search_results"; })[0];
    if (vs && ts && vs.c / ts > 0.2) add("info", "search", "view_search_results bằng " + Math.round(vs.c / ts * 100) + "% số phiên — nghi URL tham số hoặc bot.");
    var ch = ga.channels || [];
    ch.forEach(function (c) {
      if (!/^(direct|unassigned)$/i.test(c.k) || c.s < 30 || c.e < 5) return;
      var os = 0, oe = 0; ch.forEach(function (o) { if (o !== c) { os += o.s; oe += o.e || 0; } });
      var r = c.e / c.s, ro = os ? oe / os : 0;
      if (ro > 0 && r >= 2 * ro) add("warn", "lost", "Kênh " + c.k + ": tỷ lệ sự kiện chính " + (r * 100).toFixed(1) + "% so với " + (ro * 100).toFixed(1) + "% kênh khác — nghi mất nguồn (vd. qua trang thanh toán).");
    });
    ch.forEach(function (c) { if (c.s >= 100 && c.g != null && c.g / c.s < 0.4) add("info", "low", "Kênh " + c.k + ": tỷ lệ tương tác " + Math.round(c.g / c.s * 100) + "% (< 40%) — traffic kém chất lượng."); });
    var D = ga.dates || [];
    for (var k = 7; k < D.length; k++) { var m = 0; for (var q = k - 7; q < k; q++) m += D[q].s || 0; m /= 7; if (!D[k].s && m >= 20) add("warn", "zero", "Ngày " + String(D[k].k).slice(0, 10).split("-").reverse().join("/") + " có 0 phiên (7 ngày trước trung bình " + Math.round(m) + ") — nghi lỗi tracking."); }
    if (D.length > 1) { var d0 = Date.parse(D[0].k), d1 = Date.parse(D[D.length - 1].k), miss = Math.round((d1 - d0) / 864e5) + 1 - D.length; if (miss > 0) add("info", "gap", "Bảng Ngày thiếu " + miss + " ngày."); }
    return out;
  }
  function waPath(u) { var p = String(u || "").replace(/^https?:\/\/[^/]+/i, "").split(/[?#]/)[0].replace(/\/+$/, ""); return p || "/"; }
  function waLandOrg(rows, lim) {
    var M = {};
    (rows || []).forEach(function (r) { if (r.ch !== "Organic Search") return; var k = waPath(r.p), a = M[k] || (M[k] = { k: k, s: 0, e: 0 }); a.s += r.s || 0; a.e += r.e || 0; });
    return Object.keys(M).map(function (k) { return M[k]; }).filter(function (a) { return a.s >= 30 && !a.e; }).sort(function (a, b) { return b.s - a.s; }).slice(0, lim || 20);
  }
  function waAnom(S, key, win) {
    var out = []; S = S || []; win = win || 7;
    for (var i = win; i < S.length; i++) {
      var w = S.slice(i - win, i).map(function (x) { return x[key] || 0; }), m = w.reduce(function (a, v) { return a + v; }, 0) / win;
      /* sàn độ lệch chuẩn = √trung bình (dao động tự nhiên của số đếm): chuỗi trơn không bị báo hàng loạt */
      var sd = Math.max(Math.sqrt(w.reduce(function (a, v) { return a + (v - m) * (v - m); }, 0) / win), Math.sqrt(m)), v = S[i][key] || 0;
      if (sd > 0 && m >= 5 && Math.abs(v - m) > 2 * sd) out.push({ i: i, k: S[i].k, v: v, m: m, dir: v > m ? "up" : "down" });
    }
    return out;
  }
  function waYoY(all, cur, key) {
    if (!all || !cur || !cur.length) return null;
    var idx = {}; all.forEach(function (d) { idx[String(d.k).slice(0, 10)] = d; });
    var back = function (k) { var y = +k.slice(0, 4) - 1, md = k.slice(5, 10); if (md === "02-29") md = "02-28"; return y + "-" + md; };
    var c = 0, p = 0;
    for (var i = 0; i < cur.length; i++) { var o = idx[back(String(cur[i].k).slice(0, 10))]; if (!o) return null; c += cur[i][key] || 0; p += o[key] || 0; }
    return { cur: c, prev: p, d: c - p, pct: p ? (c - p) / p : null };
  }
  /* 14/12/2026: đợt 3 — dự đoán theo tháng: xu hướng tuyến tính, mùa vụ khi ≥ 13 tháng, kiểm thử quá khứ (MAPE) */
  function waMonths(D, key) {
    var M = {}; (D || []).forEach(function (d) { var k = String(d.k).slice(0, 7); if (!/^\d{4}-\d{2}$/.test(k)) return; var a = M[k] || (M[k] = { k: k, n: 0, v: 0 }); a.n++; a.v += d[key] || 0; });
    return Object.keys(M).sort().map(function (k) { var a = M[k], dim = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate(); return a.n >= dim ? { k: k, t: +k.slice(0, 4) * 12 + +k.slice(5, 7) - 1, y: a.v / dim } : null; }).filter(Boolean);
  }
  function waFit(ms, ts) {
    var n = ms.length, mt = 0, my = 0; ms.forEach(function (m) { mt += m.t; my += m.y; }); mt /= n; my /= n;
    var sxy = 0, sxx = 0; ms.forEach(function (m) { sxy += (m.t - mt) * (m.y - my); sxx += (m.t - mt) * (m.t - mt); });
    var b = sxx ? sxy / sxx : 0, tr = function (t) { return my + b * (t - mt); }, idx = {}, seas = n >= 13;
    if (seas) { var acc = {}; ms.forEach(function (m) { var c = m.t % 12, v = tr(m.t); if (v > 0) (acc[c] = acc[c] || []).push(m.y / v); }); Object.keys(acc).forEach(function (c) { idx[c] = acc[c].reduce(function (a, x) { return a + x; }, 0) / acc[c].length; }); }
    var f = function (t) { return Math.max(0, tr(t) * (seas && idx[t % 12] != null ? idx[t % 12] : 1)); };
    var ss = 0; ms.forEach(function (m) { ss += Math.pow(m.y - f(m.t), 2); });
    return { f: f, seas: seas, sd: Math.sqrt(ss / Math.max(n - 2, 1)), pred: ts.map(f) };
  }
  function waForecast(D, key) {
    var ms = waMonths(D, key), n = ms.length; if (n < 3) return null;
    var h = n >= 6 ? 3 : 1, k = n >= 5 ? 2 : n === 4 ? 1 : 0, mape = null;
    if (k) { var tr = ms.slice(0, n - k), te = ms.slice(n - k), p = waFit(tr, te.map(function (m) { return m.t; })).pred, e = [], i;
      for (i = 0; i < te.length; i++) if (te[i].y > 0) e.push(Math.abs(te[i].y - p[i]) / te[i].y);
      mape = e.length ? Math.round(e.reduce(function (a, x) { return a + x; }, 0) / e.length * 1000) / 1000 : null; }
    var last = ms[n - 1].t, ts = []; for (var j = 1; j <= h; j++) ts.push(last + j);
    var F = waFit(ms, ts);
    return { n: n, seasonal: F.seas, mape: mape, reliable: mape == null ? null : mape <= 0.25,
      fc: ts.map(function (t, ix) { var y = Math.floor(t / 12), mo = t % 12 + 1, dim = new Date(Date.UTC(y, mo, 0)).getUTCDate(), base = F.pred[ix], w = Math.max(F.sd, base * (mape || 0));
        return { k: y + "-" + (mo < 10 ? "0" : "") + mo, lo: Math.round(Math.max(0, base - w) * dim), base: Math.round(base * dim), hi: Math.round((base + w) * dim) }; }) };
  }
  /* 18/12/2026: So sánh năm (docs/PHAN-TICH-GSC-GA4.md mục "So sánh năm") */
  function yoMerge(lists) {
    var M = {}; (lists || []).forEach(function (L) { (L || []).forEach(function (d) { var k = d && String(d.k).slice(0, 10); if (k && /^\d{4}-\d{2}-\d{2}$/.test(k) && !M[k]) M[k] = d; }); });
    return Object.keys(M).sort().map(function (k) { return M[k]; });
  }
  /* 19/12/2026: GA4 Organic Sessions (google / organic) cho So sánh năm — không bao giờ thay bằng Sessions tổng */
  function yoGaOrg(gaList, hist) { return yoMerge((gaList || []).map(function (g) { return g && g.gooDates; }).concat([hist && hist.gaGoo])); }
  function yoBack(k) { var y = +k.slice(0, 4) - 1, md = k.slice(5, 10); if (md === "02-29") md = "02-28"; return y + "-" + md; }
  function yoTable(D, key, n) {
    D = D || []; n = n || 12; if (!D.length) return [];
    var idx = {}, M = {}, B = {};
    D.forEach(function (d) { var k = String(d.k).slice(0, 10), m = k.slice(0, 7); idx[k] = d; var a = M[m] || (M[m] = { n: 0, v: 0 }); a.n++; a.v += +d[key] || 0; (B[m] = B[m] || []).push(d); });
    var dim = function (m) { return new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate(); };
    var avg = function (m) { var a = M[m]; return a && a.n >= dim(m) ? a.v / a.n : null; };
    var last = String(D[D.length - 1].k).slice(0, 7), out = [];
    for (var j = n - 1; j >= 0; j--) {
      var ym = waShift(last, -j), days = B[ym] || [];
      if (!days.length) { out.push({ k: ym, days: 0, full: false, cur: null, prev: null, pct: null, mom: null, lmom: null, tag: null }); continue; }
      var cur = 0, prev = 0, okp = true;
      days.forEach(function (d) { cur += +d[key] || 0; var o = idx[yoBack(String(d.k).slice(0, 10))]; if (!o) okp = false; else prev += +o[key] || 0; });
      if (!okp) prev = null;
      var pm = waShift(ym, -1), pa = avg(pm), lpa = avg(waShift(pm, -12));
      var mom = pa ? Math.round((cur / days.length / pa - 1) * 1e4) / 1e4 : null, lmom = prev != null && lpa ? Math.round((prev / days.length / lpa - 1) * 1e4) / 1e4 : null, tag = null;
      if (mom != null && lmom != null && prev >= 30) { var gap = mom - lmom; tag = Math.abs(gap) <= 0.1 + 1e-9 ? "season" : gap < 0 ? "below" : "above"; }
      out.push({ k: ym, days: days.length, full: days.length >= dim(ym), cur: cur, prev: prev, pct: prev ? Math.round((cur - prev) / prev * 1e4) / 1e4 : null, mom: mom, lmom: lmom, tag: tag });
    }
    return out;
  }
  /* 19/12/2026: Diagnostic Engine giai đoạn 1 — nền dữ liệu (docs/DIAGNOSTIC-ENGINE.md mục 2) */
  var LP_KEEP = /^[\p{L}\p{N}\-._~]$/u;
  function lpPct(s) { /* chỉ giải mã chữ, số, dấu tiếng Việt, -._~; giữ %2F %3F...; % lỗi giữ nguyên */
    return s.replace(/(?:%[0-9A-Fa-f]{2})+/g, function (run) {
      var d; try { d = decodeURIComponent(run); } catch (e) { return run; }
      return Array.from(d).map(function (ch) { return LP_KEEP.test(ch) ? ch : encodeURIComponent(ch).toUpperCase(); }).join("");
    });
  }
  function lpHost(h) { h = h.replace(/^www\./, ""); return h; }
  function lpKey(u, home) {
    var raw = String(u == null ? "" : u), s = raw.trim(), host = null, rest, m;
    var bad = { k: "invalid:" + raw, out: false, invalid: true };
    if (!s) return bad;
    if (s.charAt(0) === "/" && s.charAt(1) !== "/") rest = s;
    else {
      m = /^([a-z][a-z0-9+.\-]*):\/\/([^\/?#]*)(.*)$/i.exec(s);
      if (!m || !/^https?$/i.test(m[1]) || m[2].indexOf("@") >= 0) return bad;
      var hp = /^(\[[0-9a-f:.]+\]|[^:\[\]]+)(?::(\d+))?$/i.exec(m[2]);
      if (!hp) return bad;
      host = hp[1].toLowerCase();
      if (host.charAt(0) !== "[" && !/^[\p{L}\p{N}](?:[\p{L}\p{N}\-]*[\p{L}\p{N}])?(?:\.[\p{L}\p{N}](?:[\p{L}\p{N}\-]*[\p{L}\p{N}])?)*$/u.test(host)) return bad;
      var port = hp[2], def = /^https$/i.test(m[1]) ? "443" : "80";
      host = lpHost(host) + (port && port !== def ? ":" + port : "");
      rest = m[3] || "/";
    }
    rest = rest.split("#")[0];
    var qi = rest.indexOf("?"), path = qi >= 0 ? rest.slice(0, qi) : rest, qs = qi >= 0 ? rest.slice(qi + 1) : "";
    path = lpPct(path || "/").replace(/\/index\.(html?|php)$/i, "/");
    if (path.length > 1) path = path.replace(/\/+$/, "") || "/";
    if (path.charAt(0) !== "/") path = "/" + path;
    var ps = qs ? qs.split("&").filter(Boolean).map(function (x) { var i = x.indexOf("="); return [i >= 0 ? x.slice(0, i) : x, i >= 0 ? x.slice(i + 1) : ""]; })
      .filter(function (p) { var n; try { n = decodeURIComponent(p[0]); } catch (e) { n = p[0]; } return !TRACK_Q.test(n); })
      .sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0; }) : [];
    var k = path + (ps.length ? "?" + ps.map(function (p) { return p[1] === "" ? p[0] : p[0] + "=" + p[1]; }).join("&") : "");
    var hm = home ? lpHost(String(home).trim().toLowerCase().replace(/^https?:\/\//, "").split(/[\/?#]/)[0]) : null;
    if (host == null || !hm || host === hm) return { k: k, out: false, invalid: false };
    return { k: host + ":" + k, out: true, invalid: false };
  }
  /* Kỳ 28 ngày kết thúc tại ngày GSC đã chốt, cùng kỳ lùi 364 ngày (cùng thứ) */
  function yoyWindow(lastFinal) {
    var e = Date.parse(lastFinal + "T00:00:00Z"), d = function (n) { return new Date(e - n * 864e5).toISOString().slice(0, 10); };
    return { now: [d(27), d(0)], prev: [d(391), d(364)] };
  }
  /* Độ đầy đủ của một tập kết quả API. src "gsc" | "ga"; md: { failed, agg, meta (ResponseMetaData GA4 | null), rowCount }.
     GA4 trả JSON proto3: trường boolean false bị bỏ, nên chỉ coi "thiếu metadata" khi không có cả khối metadata. */
  function srcMeta(src, rows, limit, md) {
    md = md || {}; rows = rows || [];
    var o = { src: src, rows: rows.length, limit: limit, state: "", agg: md.agg || null, floor: null };
    if (md.failed) { o.state = "failed"; return o; }
    if (src === "gsc") {
      o.state = rows.length >= limit ? "truncated" : "not_truncated";
      if (rows.length) o.floor = rows.reduce(function (a, r) { var c = +r.c || 0; return a == null || c < a ? c : a; }, null);
      return o;
    }
    var M = md.meta, other = rows.some(function (r) { return r.k === "(other)" || r.p === "(other)"; });
    /* lưu nguyên các trường gốc: trường API lược bỏ thì không có trong raw (không tự điền false) */
    o.raw = M ? ["subjectToThresholding", "dataLossFromOtherRow", "samplingMetadatas", "dataTruncationReasons"].reduce(function (a, f) { if (Object.prototype.hasOwnProperty.call(M, f)) a[f] = M[f]; return a; }, {}) : null;
    if (rows.length >= limit || (md.rowCount != null && +md.rowCount > rows.length) || other || (M && M.dataLossFromOtherRow) || (M && M.dataTruncationReasons && M.dataTruncationReasons.length)) o.state = "truncated";
    else if (!M) o.state = "incomplete";
    else if (M.subjectToThresholding) o.state = "thresholded";
    else if (M.samplingMetadatas && M.samplingMetadatas.length) o.state = "incomplete";
    else o.state = "complete";
    return o;
  }
  /* Trạng thái một giá trị: có trong kết quả hay không, theo độ đầy đủ của tập */
  function valState(meta, has) {
    if (has) return "observed";
    if (!meta || meta.state === "failed") return "missing";
    if (meta.state === "truncated") return "truncated";
    if (meta.src === "ga" && meta.state === "complete") return "confirmed_zero";
    return "not_reported";
  }
  /* Độ bao phủ truy vấn: Σ clicks dòng truy vấn ÷ tổng clicks property (số ước lượng) */
  function qCoverage(rows, total) {
    if (!(+total > 0)) return { v: null, state: "undefined_ratio", band: null };
    var s = (rows || []).reduce(function (a, r) { return a + (+r.c || 0); }, 0), v = Math.round(s / total * 1e4) / 1e4;
    return { v: v, state: "ok", band: v >= 0.7 ? "high" : v >= 0.5 ? "mid" : "low" };
  }
  /* Thương hiệu: chỉ từ đã xác nhận; gợi ý chỉ vào danh sách chờ, không tự xác nhận */
  function brandTerms(list) { var seen = {}; return (list || []).filter(function (x) { var n = x && x.confirmed && normalizeVN(x.term || ""); if (!n || seen[n]) return false; seen[n] = 1; return true; }).map(function (x) { return String(x.term).trim(); }); }
  function brandSuggest(list, cands) {
    var out = (list || []).map(function (x) { return Object.assign({}, x); }), seen = {};
    out.forEach(function (x) { seen[normalizeVN(x.term || "")] = 1; });
    (cands || []).forEach(function (c) { var t = String((c && c.term) || "").trim(), n = normalizeVN(t); if (t && n && !seen[n]) { seen[n] = 1; out.push({ term: t, confirmed: false, src: c.src || "entity" }); } });
    return out;
  }
  /* 19/12/2026: Diagnostic Engine giai đoạn 2 — ghép GSC (yoyPages) với GA4 (yoyLand) theo lpKey (docs mục 4.2).
     Mỗi dòng đầu vào thuộc đúng 1 dòng đầu ra (bảo toàn tổng). Ô không hợp lệ là null, không phải 0 (trừ GA4 confirmed_zero). */
  function lpJoin(gsc, ga, home, cfg) {
    var trk = (cfg && cfg.trk) || 0.25, M = {}, order = [];
    var mg = gsc && !gsc.failed ? gsc.meta || {} : {}, ma = ga && !ga.failed ? ga.meta || {} : {};
    var tot = { gsc: { now: 0, prev: 0 }, ga: { now: 0, prev: 0 } };
    var get = function (k, type) { if (!M[k]) { M[k] = { k: k, type0: type, g: { now: 0, prev: 0, hn: false, hp: false }, a: { now: 0, prev: 0, hn: false, hp: false, gN: 0, gP: 0, eN: 0, eP: 0, sN: 0, sP: 0 } }; order.push(k); } return M[k]; };
    ["now", "prev"].forEach(function (f) {
      var h = f === "now" ? "hn" : "hp";
      ((gsc && !gsc.failed && gsc[f]) || []).forEach(function (r) { var x = lpKey(r.k, home), o = get(x.k, x.invalid ? "invalid" : x.out ? "out" : null), c = +r.c || 0; o.g[f] += c; o.g[h] = true; tot.gsc[f] += c; });
      ((ga && !ga.failed && ga[f]) || []).forEach(function (r) {
        var p = String(r.p == null ? "" : r.p), oth = p === "(other)" || p === "(not set)" || p === "", x = oth ? { k: "ga:other", out: false, invalid: false } : lpKey(p, home);
        var o = get(x.k, oth ? "other" : x.invalid ? "invalid" : x.out ? "out" : null), s = +r.s || 0, a = o.a, F = f === "now" ? "N" : "P";
        a[f] += s; a[h] = true; a["g" + F] += +r.g || 0; a["e" + F] += +r.e || 0; a["s" + F] += (+r.ser || 0) * s; tot.ga[f] += s;
      });
    });
    var ok = function (st) { return st === "observed" || st === "confirmed_zero"; };
    var val = function (st, v) { return st === "observed" ? v : st === "confirmed_zero" ? 0 : null; };
    var pct = function (n, p) { return p ? (n - p) / p : null; };
    var rows = order.map(function (k) {
      var o = M[k], g = o.g, a = o.a;
      var s = { gN: valState(mg.now, g.hn), gP: valState(mg.prev, g.hp), aN: valState(ma.now, a.hn), aP: valState(ma.prev, a.hp) };
      var gObs = g.hn || g.hp, aObs = a.hn || a.hp, type = o.type0;
      if (!type) {
        if (gObs && aObs) type = s.gN === "observed" && s.gP === "observed" && ok(s.aN) && ok(s.aP) ? "comparable" : "joinable";
        else if (gObs && s.aN === "confirmed_zero" && s.aP === "confirmed_zero") type = "gsc_only";
        else if (aObs && s.gN === "not_reported" && s.gP === "not_reported") type = "ga_reported_only";
        else type = "unknown";
      }
      var gv = { now: val(s.gN, g.now), prev: val(s.gP, g.prev) }, av = { now: val(s.aN, a.now), prev: val(s.aP, a.prev) };
      if (type === "other" || type === "out" || type === "invalid") { gv = { now: g.hn ? g.now : null, prev: g.hp ? g.prev : null }; av = { now: a.hn ? a.now : null, prev: a.hp ? a.prev : null }; }
      var dv = false;
      if (type === "comparable" && gv.prev >= 50 && av.prev >= 50) { var dg = pct(gv.now, gv.prev), da = pct(av.now, av.prev); dv = dg != null && da != null && Math.abs(dg - da) >= trk; }
      return {
        k: k, type: type, diverge: dv,
        gsc: { now: gv.now, prev: gv.prev, sNow: s.gN, sPrev: s.gP },
        ga: { now: av.now, prev: av.prev, sNow: s.aN, sPrev: s.aP, gNow: a.hn ? a.gN : null, gPrev: a.hp ? a.gP : null, eNow: a.hn ? a.eN : null, ePrev: a.hp ? a.eP : null, serSNow: a.hn ? a.sN : null, serSPrev: a.hp ? a.sP : null }
      };
    });
    rows.sort(function (x, y) { var d = function (r) { return r.gsc.now != null && r.gsc.prev != null ? Math.abs(r.gsc.now - r.gsc.prev) : -1; }; return d(y) - d(x); });
    return { rows: rows, tot: tot, meta: { gsc: { now: mg.now || null, prev: mg.prev || null }, ga: { now: ma.now || null, prev: ma.prev || null } } };
  }
  /* Tỷ lệ tính trên tổng (docs 4.4): rows {s, g, e, ser}; trả { v, state }, không làm tròn (làm tròn khi hiển thị) */
  function lpRates(rows) {
    var S = 0, Gs = 0, E = 0, K = 0;
    (rows || []).forEach(function (r) { var s = +r.s || 0; S += s; Gs += +r.g || 0; E += +r.e || 0; K += (+r.ser || 0) * s; });
    var q = function (n) { return S > 0 ? { v: n / S, state: "ok" } : { v: null, state: "undefined_ratio" }; };
    return { s: S, eng: q(Gs), kps: q(E), ser: q(K) };
  }
  function yoPath(u) { var x = lpKey(u, null); return x.invalid ? String(u || "") : x.k; }
  function yoSeg(u) { var s = yoPath(u).split(/[?#]/)[0].split("/").filter(Boolean); return !s.length ? "Trang chủ" : s.length === 1 ? "Trang cấp 1" : "/" + s[0] + "/"; }
  function yoGroups(now, prev, minC) {
    minC = minC || 50; var G = {}, P = {}, T = { now: 0, prev: 0 };
    var add = function (rows, f) { (rows || []).forEach(function (r) { var c = +r.c || 0, g = yoSeg(r.k), pk = yoPath(r.k), a = G[g] || (G[g] = { k: g, now: 0, prev: 0 }), b = P[pk] || (P[pk] = { k: pk, g: g, now: 0, prev: 0 }); a[f] += c; b[f] += c; T[f] += c; }); };
    add(now, "now"); add(prev, "prev");
    var site = T.prev ? Math.round((T.now - T.prev) / T.prev * 1e4) / 1e4 : null, PL = Object.keys(P).map(function (x) { return P[x]; });
    var rows = Object.keys(G).map(function (k) {
      var a = G[k]; a.pct = a.prev ? Math.round((a.now - a.prev) / a.prev * 1e4) / 1e4 : null;
      a.tag = site == null || a.pct == null || Math.max(a.now, a.prev) < minC ? null : a.pct < site - 0.15 ? "content" : a.pct > site + 0.15 ? "gain" : "site";
      a.drop = PL.filter(function (b) { return b.g === k && b.prev > b.now; }).sort(function (x, y) { return (y.prev - y.now) - (x.prev - x.now); }).slice(0, 3).map(function (b) { return { k: b.k, now: b.now, prev: b.prev }; });
      return a;
    }).sort(function (x, y) { return y.prev - x.prev || y.now - x.now; });
    return { site: site, now: T.now, prev: T.prev, rows: rows };
  }
  /* 14/12/2026: đợt 4 — ý định truy vấn (ước lượng theo từ khóa) */
  var WA_CMP = / (tot nhat|tot khong|hang nao|nen chon) /;
  var WA_TRANS = / (thue|cho thue|mua|bao gia|dat hang|dat mua|dia chi|o dau|gan day|gan nhat|lien he|hotline|so dien thoai|sdt|giao hang|ship|buy|rent|order|near me) /;
  var WA_PRICE = / (bang gia|gia bao nhieu|khuyen mai|giam gia|price|pricing|gia (?!(dinh|tri|cong|su|lai|han|nhap|toc|vi|chanh|pha|truyen|dung|tang|ca) )|gia$)/;
  var WA_INFO = / (nhu the nao|the nao|cau tao|nguyen ly|thong so|y nghia|khi nao) /;
  function waIntent(q, brandWords) {
    var x = " " + normalizeVN(q) + " ", bp = (brandWords || []).map(function (w) { return normalizeVN(decodeEnt(w)).trim(); }).filter(function (w) { return w.length >= 3; });
    if (bp.some(function (b) { return x.indexOf(" " + b + " ") >= 0; })) return "brand";
    if (INT_CMP.test(x) || WA_CMP.test(x)) return "comm";
    if (WA_TRANS.test(x) || INT_LOCAL.test(x)) return "trans";
    if (WA_PRICE.test(x)) return "comm";
    if (INT_INFO.test(x) || WA_INFO.test(x)) return "info";
    return "other";
  }
  function waIntentSum(rows, brandWords) {
    var G = {}; ["brand", "trans", "comm", "info", "other"].forEach(function (g) { G[g] = { g: g, n: 0, c: 0, i: 0, pw: 0 }; });
    (rows || []).forEach(function (r) { var a = G[waIntent(r.k, brandWords)]; a.n++; a.c += r.c || 0; a.i += r.i || 0; if (r.p) a.pw += r.p * (r.i || 0); });
    return Object.keys(G).map(function (k) { var a = G[k]; return { g: a.g, n: a.n, c: a.c, i: a.i, ctr: a.i ? Math.round(a.c / a.i * 1e4) / 1e4 : null, p: a.i && a.pw ? a.pw / a.i : null }; });
  }
  /* 14/12/2026: báo cáo tổng quan theo tháng (docs/PHAN-TICH-GSC-GA4.md) */
  function waN(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function waP(x) { return (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1).replace(".", ",") + "%"; }
  function waYm(k) { return "Tháng " + (+k.slice(5, 7)) + "/" + k.slice(0, 4); }
  function waShift(ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12 + 1; return y + "-" + (m < 10 ? "0" : "") + m; }
  function waMon(D, ym) {
    var L = (D || []).filter(function (d) { return String(d.k).slice(0, 7) === ym; }); if (!L.length) return null;
    var o = { days: L.length, c: 0, i: 0, pw: 0, s: 0, e: 0 }; L.forEach(function (d) { o.c += d.c || 0; o.i += d.i || 0; if (d.p) o.pw += d.p * (d.i || 0); o.s += d.s || 0; o.e += d.e || 0; });
    o.ctr = o.i ? o.c / o.i : null; o.p = o.i && o.pw ? o.pw / o.i : null; return o;
  }
  function waReportMonths(g, a) {
    var M = {}; [g, a].forEach(function (D) { (D || []).forEach(function (d) { var k = String(d.k).slice(0, 7); if (/^\d{4}-\d{2}$/.test(k)) M[k] = (M[k] || {}), M[k][d.k] = 1; }); });
    var list = Object.keys(M).sort().reverse(), full = list.filter(function (k) { return Object.keys(M[k]).length >= new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate(); });
    var days = {}; list.forEach(function (k) { if (full.indexOf(k) < 0) days[k] = Object.keys(M[k]).length; }); /* tháng chưa đủ ngày → số ngày đang có */
    return { list: list, def: full[0] || list[0] || null, days: days };
  }
  function waReport(o) {
    var ym = o.ym, pm = waShift(ym, -1), ly = waShift(ym, -12);
    var G = [waMon(o.gsc, ym), waMon(o.gsc, pm), waMon(o.gsc, ly)], A2 = [waMon(o.ga, ym), waMon(o.ga, pm), waMon(o.ga, ly)], O = [waMon(o.org, ym), waMon(o.org, pm), waMon(o.org, ly)];
    var val = function (S, k) { return S.map(function (x) { return x ? x[k] : null; }); };
    var orgr = O.map(function (x, i) { return x && A2[i] && A2[i].s ? x.s / A2[i].s : null; });
    var DEF = [["c", "Clicks", val(G, "c")], ["i", "Impressions", val(G, "i")], ["ctr", "CTR", val(G, "ctr")], ["p", "Vị trí TB", val(G, "p")], ["s", "Phiên", val(A2, "s")], ["org", "Phiên organic", val(O, "s")], ["orgr", "Tỷ trọng SEO", orgr], ["e", "Sự kiện chính", val(A2, "e")]];
    var ch = function (a, b) { return a != null && b ? (a - b) / b : null; }, sm = [];
    /* 14/12/2026: số đếm so theo trung bình/ngày — tháng 28/31 ngày và tháng đang chạy dở so được công bằng */
    var pc = function (X, Y, k) { return X && Y && X[k] != null && Y[k] != null ? ch(X[k] / X.days, Y[k] / Y.days) : null; };
    var SRC = { c: G, i: G, s: A2, org: O, e: A2 }, KK = { org: "s" };
    var dOf = function (key, j) { if (SRC[key]) return pc(SRC[key][0], SRC[key][j], KK[key] || key); if (key === "orgr") return ch(orgr[0], orgr[j]); var v = key === "ctr" ? val(G, "ctr") : val(G, "p"); return ch(v[0], v[j]); };
    var rows = DEF.filter(function (x) { return x[2][0] != null; }).map(function (x) { return { key: x[0], label: x[1], cur: x[2][0], prev: x[2][1], ly: x[2][2], dPrev: dOf(x[0], 1), dLy: dOf(x[0], 2) }; });
    var full = function (k) { return new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate(); }, cd = Math.max(G[0] ? G[0].days : 0, A2[0] ? A2[0].days : 0, O[0] ? O[0].days : 0);
    var partial = cd && cd < full(ym) ? cd : null;
    if (G[0]) { var cp = pc(G[0], G[1], "c"), cl = pc(G[0], G[2], "c"), bits = [];
      if (cp != null) bits.push(waP(cp) + " so với tháng trước"); if (cl != null) bits.push(waP(cl) + " so với cùng kỳ năm trước");
      sm.push(waYm(ym) + ": " + waN(G[0].c) + " lượt nhấp từ Google" + (bits.length ? " (" + bits.join(", ") + ")" : "") + "."); }
    else sm.push(waYm(ym) + ": chưa đủ dữ liệu Search Console.");
    if (A2[0]) { var e0 = A2[0].e, ep = pc(A2[0], A2[1], "e"), op = pc(O[0], O[1], "s");
      sm.push((O[0] ? "Phiên organic " + waN(O[0].s) + (op != null ? " (" + waP(op) + ")" : "") + (orgr[0] != null ? ", chiếm " + (orgr[0] * 100).toFixed(1).replace(".", ",") + "% tổng phiên" : "") + "; " : "Phiên " + waN(A2[0].s) + "; ") +
        "sự kiện chính toàn website " + waN(e0) + (e0 < 5 ? " (mẫu nhỏ, chưa đủ kết luận)" : ep != null ? " (" + waP(ep) + ")" : "") + "."); }
    else sm.push("Chưa đủ dữ liệu Google Analytics cho tháng này.");
    var L = o.lists || {}, act = [];
    if (o.qaWarn) act.push("Kiểm tra tracking: " + o.qaWarn + " cảnh báo trong dữ liệu GA4 (xem thẻ Kiểm tra dữ liệu) trước khi kết luận.");
    if (L.lo && L.lo.n) act.push("Thêm nút gọi / Zalo / link sản phẩm cho " + L.lo.n + " trang organic chưa có chuyển đổi (nhiều phiên nhất: " + L.lo.first + ").");
    if (L.sd && L.sd.n) act.push("Tối ưu title, H1, mô tả cho " + L.sd.n + " trang có truy vấn vị trí " + L.sd.range + " (điểm cao nhất: " + L.sd.first + ").");
    if (L.dc && L.dc.n) act.push("Rà " + L.dc.n + " trang đang mất lượt nhấp (mất nhiều nhất: " + L.dc.first + ").");
    if (G[0] && G[1] && G[0].ctr != null && G[1].ctr && (G[1].ctr - G[0].ctr) / G[1].ctr >= 0.1 && G[0].i / G[0].days >= G[1].i / G[1].days) act.push("CTR giảm từ " + (G[1].ctr * 100).toFixed(1).replace(".", ",") + "% xuống " + (G[0].ctr * 100).toFixed(1).replace(".", ",") + "% dù lượt hiển thị không giảm: viết lại title / mô tả các trang nhiều hiển thị.");
    sm.push(act.length ? "Việc quan trọng nhất: " + act[0].charAt(0).toLowerCase() + act[0].slice(1) : "Không có việc cần xử lý gấp từ số liệu hiện có.");
    var closing = "";
    if (O[0] || G[0]) {
      closing = waYm(ym) + ", SEO mang về " + (O[0] ? waN(O[0].s) + " phiên" : waN(G[0].c) + " lượt nhấp") + (O[0] && O[1] && O[1].s ? " (" + waP(pc(O[0], O[1], "s")) + " so với tháng trước)" : G[0] && G[1] && G[1].c && !O[0] ? " (" + waP(pc(G[0], G[1], "c")) + " so với tháng trước)" : "") +
        (A2[0] ? "; toàn website có " + waN(A2[0].e) + " sự kiện chính" + (A2[1] && A2[1].e && A2[0].e >= 5 ? " (" + waP(pc(A2[0], A2[1], "e")) + ")" : "") : "") + ".";
      var up = pc(G[0], G[1], "c") > 0, edown = pc(A2[0], A2[1], "e") < 0;
      if (up && edown) closing += " Lượt nhấp tăng nhưng chuyển đổi giảm, cần xem lại trang đích.";
    }
    /* 14/12/2026: kết luận một dòng + lịch sử 12 tháng cho đường xu hướng (docs/PHAN-TICH-GSC-GA4.md) */
    var useO = O[0] && O[1] && O[1].s, useG = !useO && G[1] && G[1].c, useS = !useO && !useG && A2[0] && A2[1] && A2[1].s;
    var d = useO ? pc(O[0], O[1], "s") : useG ? pc(G[0], G[1], "c") : useS ? pc(A2[0], A2[1], "s") : null;
    var de = A2[0] && A2[1] && A2[1].e && A2[0].e >= 5 ? pc(A2[0], A2[1], "e") : null, verdict = { lvl: null, label: "", why: "" };
    if (d != null) {
      verdict.lvl = d <= -0.1 || (de != null && de <= -0.2) ? "bad" : d >= 0.05 && (de == null || de > -0.1) ? "good" : "flat";
      verdict.label = { good: "Tăng trưởng", flat: "Ổn định", bad: "Cần chú ý" }[verdict.lvl];
      verdict.why = (useO ? "Phiên organic " : useG ? "Lượt nhấp " : "Tổng phiên ") + waP(d) + " so với tháng trước" + (de != null ? ", sự kiện chính " + waP(de) : "") + ".";
    }
    var H12 = []; for (var hk = 11; hk >= 0; hk--) H12.push(waShift(ym, -hk));
    /* đường xu hướng: số đếm theo trung bình/ngày để tháng đang chạy dở không tụt giả */
    var HS = { c: function (k) { var x = waMon(o.gsc, k); return x && x.c / x.days; }, i: function (k) { var x = waMon(o.gsc, k); return x && x.i / x.days; }, s: function (k) { var x = waMon(o.ga, k); return x && x.s / x.days; }, e: function (k) { var x = waMon(o.ga, k); return x && x.e / x.days; }, org: function (k) { var x = waMon(o.org, k); return x && x.s / x.days; },
      orgr: function (k) { var x = waMon(o.org, k), y = waMon(o.ga, k); return x && y && y.s ? x.s / y.s : null; } };
    rows.forEach(function (r) { if (HS[r.key]) r.hist = H12.map(function (k) { var v = HS[r.key](k); return v == null ? null : v; }); });
    return { ym: ym, prevYm: pm, lyYm: ly, rows: rows, summary: sm, actions: act.slice(0, 5), closing: closing, verdict: verdict, partial: partial };
  }
  GEO.Algo = { VERSION: VERSION, manualKept: manualKept, carryManual: carryManual, topPages: topPages, syncReport: syncReport, gscSiteOf: gscSiteOf, gscFresh: gscFresh, gscLastDay: gscLastDay, waReport: waReport, waReportMonths: waReportMonths, waIntent: waIntent, waIntentSum: waIntentSum, waForecast: waForecast, waEvents: waEvents, waCheck: waCheck, waLandOrg: waLandOrg, waAnom: waAnom, waYoY: waYoY, yoMerge: yoMerge, yoGaOrg: yoGaOrg, yoTable: yoTable, yoGroups: yoGroups, lpKey: lpKey, yoyWindow: yoyWindow, srcMeta: srcMeta, valState: valState, qCoverage: qCoverage, brandTerms: brandTerms, brandSuggest: brandSuggest, lpJoin: lpJoin, lpRates: lpRates, affCount: affCount, hxRows: hxRows, rcUrls: rcUrls, rcDiff: rcDiff, rcKey: rcKey, d2Rate: d2Rate, d2Eval: d2Eval, trLeadISO: trLeadISO, trPrep: trPrep, rdSame: rdSame, rdLearn: rdLearn, rdSkip: rdSkip, rdNext: rdNext, trWeek: trWeek, trMon: trMon, trMonth: trMonth, trLast: trLast, trNorm: trNorm, trAgg: trAgg, trSum: trSum, trEval: trEval, trRuns: trRuns, trLead: trLead, d1Vis: d1Vis, d1Eval: d1Eval, d1Aim: d1Aim, urlKey: tmHostKey /* SEO A–Z: khóa URL chung */, keywordResearch: keywordResearch, strikingDistance: strikingDistance, pagePriority: pagePriority, contentDecay: contentDecay, normalizeVN: normalizeVN, stripMarks: stripMarks, phoneNorm: phoneNorm, jaroWinkler: jaroWinkler, similarity: similarity, classify: classify,
    entityConsistency: entityConsistency, listRank: listRank, findBrand: findBrand, misconceptionCandidates: misconceptionCandidates,
    bm25Index: bm25Index, bm25Query: bm25Query, promptMatch: promptMatch, auditDiff: auditDiff, crawlSnapshot: crawlSnapshot, crawlDiff: crawlDiff, issuePriority: issuePriority, topTerms: topTerms, geoScore: geoScore, affiliateCheck: affiliateCheck, schemaTypeCheck: schemaTypeCheck, denoiseHints: denoiseHints, cannibalization: cannibalization, synCandidates: synCandidates, synPrompt: synPrompt, synParse: synParse, canAccuracy: canAccuracy, tmAccuracy: tmAccuracy, tmSuggestW: tmSuggestW, tmWsig: tmWsig, TM_W: TM_W, parseGscCsv: parseGscCsv, topicMap: topicMap, decodeEnt: decodeEnt,
    /* chỉ để kiểm thử (tests/edge-cases.html) */
    _t: { idf: function (N, df) { return Math.round(idf(N, df) * 100) / 100; }, intentOf: intentOf, kwIntent: kwIntent, tmQuery: tmQuery, tmComm: tmComm, tmCommK: tmCommK, normVNKeep: normVNKeep, tmKey: tmKey, tmHostKey: tmHostKey, tmTemplateLd: tmTemplateLd, titleAffixes: titleAffixes, isModel: function (w) { return MODEL_RE.test(w) && !UNIT_RE.test(w); } } };
})();