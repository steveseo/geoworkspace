/* SEO A–Z — hàm dùng chung và khung bộ máy tự động (đợt 0).
   Hợp đồng dữ liệu: docs/seo-flow/du-lieu-chung.md · Luồng tự động: docs/seo-flow/tu-dong-hoa.md.
   Đợt 0 chỉ có hàm thuần (không đọc/ghi kho, không đổi giao diện). Luồng F1… thêm ở các đợt sau. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var VERSION = "seo-0.1";

  /* Từ khóa: chữ thường, chuẩn Unicode NFC, gộp khoảng trắng, giữ dấu tiếng Việt. Rỗng → null */
  function normKw(s) {
    if (s == null) return null;
    var x = String(s).normalize ? String(s).normalize("NFC") : String(s);
    x = x.toLowerCase().replace(/\s+/g, " ").trim();
    return x || null;
  }
  /* URL: dùng đúng cách chuẩn hóa của GEO (bỏ http/www, / cuối, tham số theo dõi; giữ tham số chức năng) */
  function urlKey(u) {
    if (!u) return null;
    return GEO.Algo.urlKey(String(u));
  }

  /* Băm 128 bit không mật mã (4 × FNV-1a 32 bit, hạt khác nhau) → dạng UUID để qua kiểm tra sao lưu */
  function fnv(str, seed) {
    var h = seed >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8);
  }
  function hashId(str) {
    var hx = fnv(str, 2166136261) + fnv(str, 0x9e3779b9) + fnv(str, 0x85ebca6b) + fnv(str, 0xc2b2ae35);
    var v = ((parseInt(hx.charAt(16), 16) & 3) | 8).toString(16);
    return hx.slice(0, 8) + "-" + hx.slice(8, 12) + "-5" + hx.slice(13, 16) + "-" + v + hx.slice(17, 20) + "-" + hx.slice(20, 32);
  }
  /* Khóa tự nhiên seo_rank (dimension_hash) — du-lieu-chung mục 3.4 */
  function rankKey(r) {
    function f(v) { return v == null ? "\u0000" : String(v); } /* null khác chuỗi "null" */
    return [r.source, r.grain, r.period_start, r.period_end, f(r.kw_norm), f(r.url_norm),
      r.country || "all", r.device || "all", r.search_type || "web"].join("|");
  }
  function rankId(r) { return hashId(rankKey(r)); }

  /* Độ mới dữ liệu — du-lieu-chung mục 6 (số ngày tối đa còn Fresh, tính theo period_end) */
  var FRESH_DAYS = { gsc: 4, ga4: 2, semrush: 35, ahrefs: 35, csv: 35 };
  function freshStatus(group, info, now) {
    if (!info || !info.period_end) return "Missing";
    if (info.sync_status === "error") return "Error";
    var lim = group === "crawl" ? info.max_days : FRESH_DAYS[group];
    if (!lim) return "Unverified";
    var end = Date.parse(String(info.period_end).slice(0, 10) + "T00:00:00Z");
    if (isNaN(end)) return "Unverified";
    var today = Date.parse(new Date(now || Date.now()).toISOString().slice(0, 10) + "T00:00:00Z");
    return (today - end) / 864e5 <= lim ? "Fresh" : "Stale";
  }

  /* ---------- Đợt 1a: GSC → seo_rank (docs/seo-flow/dot-1.md mục 2a) ---------- */
  var DAY = 864e5, ANCHOR = Date.parse("2024-01-01T00:00:00Z"), MIN_IMP = 10, GRID_N = 17;
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function dayOf(s) { return Date.parse(String(s).slice(0, 10) + "T00:00:00Z"); }
  /* n kỳ 28 ngày của lưới cố định, kết thúc ≤ endISO; mới trước cũ sau */
  function gridPeriods(endISO, n) {
    var d = Math.round((dayOf(endISO) - ANCHOR) / DAY), k = Math.floor((d + 1) / 28) - 1, out = [];
    for (var i = 0; i < (n || GRID_N) && k - i >= 0; i++) { var s = ANCHOR + (k - i) * 28 * DAY; out.push({ start: iso(s), end: iso(s + 27 * DAY) }); }
    return out;
  }
  /* "2026-11-01 → 2026-11-28" → {start, end}; không rõ → null */
  function parseRange(s) {
    var m = String(s || "").match(/(\d{4}-\d{2}-\d{2})\D+(\d{4}-\d{2}-\d{2})/);
    if (!m || isNaN(dayOf(m[1])) || isNaN(dayOf(m[2])) || m[1] > m[2]) return null;
    return { start: m[1], end: m[2] };
  }
  function grainOf(start, end) {
    var a = dayOf(start), len = Math.round((dayOf(end) - a) / DAY) + 1, off = Math.round((a - ANCHOR) / DAY);
    return len === 28 && ((off % 28) + 28) % 28 === 0 ? "28d" : "custom";
  }
  /* Danh sách {k,c,i,p} (bảng truy vấn hoặc trang) → dòng seo_rank. kind "kw" | "url". meta: source, grain, period_start, period_end, sync_id, synced_at */
  function rankRows(list, kind, meta, pid) {
    var acc = {}, order = [];
    (list || []).forEach(function (r) {
      var key = kind === "kw" ? normKw(r.k) : urlKey(r.k); if (!key) return;
      var a = acc[key]; if (!a) { a = acc[key] = { c: null, i: null, pw: 0, pi: 0 }; order.push(key); }
      if (r.c != null) a.c = (a.c || 0) + r.c;
      if (r.i != null) a.i = (a.i || 0) + r.i;
      if (r.p != null && r.i) { a.pw += r.p * r.i; a.pi += r.i; }
    });
    return order.filter(function (k) { return kind !== "kw" || (acc[k].i != null && acc[k].i >= MIN_IMP); }).map(function (k) {
      var a = acc[k], row = { project_id: pid, source: meta.source, grain: meta.grain, period_start: meta.period_start, period_end: meta.period_end,
        kw_norm: kind === "kw" ? k : null, url_norm: kind === "url" ? k : null, keyword_id: null, page_id: null, country: "all", device: "all", search_type: "web",
        clicks: a.c, impressions: a.i, ctr: a.c != null && a.i ? a.c / a.i : null, position: a.pi ? Math.round(a.pw / a.pi * 100) / 100 : null,
        volume: null, kd: null, sync_id: meta.sync_id, synced_at: meta.synced_at, created_at: meta.synced_at, updated_at: meta.synced_at, deleted_at: null, row_version: 1 };
      row.id = rankId(row);
      return row;
    });
  }
  /* Kỳ trong danh sách chưa có lần đồng bộ GSC thành công */
  function missingPeriods(periods, syncRows, job) {
    var jb = job || "gsc", ok = {}; (syncRows || []).forEach(function (s) { if (s.job === jb && s.status === "ok" && !s.deleted_at) ok[s.period_start + "|" + s.period_end] = true; });
    return periods.filter(function (p) { return !ok[p.start + "|" + p.end]; });
  }

  /* ---------- Đợt 1b: F4 tự tạo từ khóa và trang (docs/seo-flow/dot-1.md mục 2b) ---------- */
  function fold(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function brandTest(list) {
    var ph = (list || []).map(fold).filter(function (b) { return b.length >= 3; });
    return function (kw) { var x = " " + fold(kw) + " "; return ph.some(function (b) { return x.indexOf(" " + b + " ") >= 0; }); };
  }
  function pageType(u) {
    var p = String(u || "").replace(/^[^/]*/, "").split(/[?#]/)[0].toLowerCase();
    if (p === "" || p === "/") return "home";
    if (/^\/(products?|san-pham)\//.test(p)) return "product";
    if (/^\/(collections|danh-muc|category)\//.test(p)) return "category";
    if (/^\/(blogs?|tin-tuc|news)\//.test(p)) return "post";
    return null;
  }
  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return hashId(Date.now() + ":" + Math.random() + ":" + Math.random());
  }
  /* rows: dòng seo_rank sắp ghi; kws/pages: bản ghi hiện có của dự án (kể cả đã xóa mềm). opts: {pid, at, seen: "gsc"|"csv", brand: [cụm]}.
     Trả về {kw: bản ghi cần ghi, pages: bản ghi cần ghi, rows: dòng đã gắn keyword_id/page_id}. Không đụng trường do người dùng đặt. */
  function entityPlan(rows, kws, pages, opts) {
    var o = opts || {}, isBrand = brandTest(o.brand), seen = o.seen || "gsc", at = o.at, kwOut = {}, pgOut = {}, kwBy = {}, pgBy = {};
    (kws || []).forEach(function (k) { if (k.kw_norm) kwBy[k.kw_norm] = k; });
    (pages || []).forEach(function (g) { if (g.url_norm) pgBy[g.url_norm] = g; });
    function touch(rec, out, ps, pe, extra) {
      var cur = out[rec.id] || rec, n = Object.assign({}, cur), ch = false;
      if (!n.first_seen_at || ps < n.first_seen_at) { n.first_seen_at = ps; ch = true; }
      if (!n.last_seen_at || pe > n.last_seen_at) { n.last_seen_at = pe; ch = true; }
      if (extra(n)) ch = true;
      if (!ch) return cur;
      if (!out[rec.id]) { n.row_version = (rec.row_version || 1) + 1; n.updated_at = at; }
      out[rec.id] = n; return n;
    }
    /* 1d: dòng cặp (truy vấn × trang) chỉ giữ cho từ khóa Đang theo dõi, không thương hiệu; không tạo từ khóa từ dòng cặp */
    var outRows = (rows || []).filter(function (r) {
      if (!(r.kw_norm && r.url_norm)) return true;
      var k = kwBy[r.kw_norm]; return !!(k && !k.deleted_at && k.status === "tracking" && !k.is_brand);
    }).map(function (r0) {
      var r = Object.assign({}, r0), ps = r.period_start, pe = r.period_end;
      if (r.kw_norm) {
        var k = kwBy[r.kw_norm];
        if (!k) {
          k = kwBy[r.kw_norm] = { id: newId(), project_id: o.pid, keyword: r.kw_norm, kw_norm: r.kw_norm, topic_group: null, topic_source: null, search_intent: null, intent_source: null,
            priority: null, is_brand: isBrand(r.kw_norm), status: "candidate", origin: seen === "csv" ? "csv" : "gsc", first_seen_at: ps, last_seen_at: pe,
            created_at: at, updated_at: at, deleted_at: null, row_version: 1 };
          kwOut[k.id] = k;
        } else if (!k.deleted_at) {
          k = kwBy[r.kw_norm] = touch(k, kwOut, ps, pe, function (n) { var b = isBrand(n.kw_norm); if (n.is_brand !== b) { n.is_brand = b; return true; } return false; });
        }
        r.keyword_id = k.deleted_at ? null : k.id;
      }
      if (r.url_norm) {
        var g = pgBy[r.url_norm];
        if (!g) {
          var ty = pageType(r.url_norm);
          g = pgBy[r.url_norm] = { id: newId(), project_id: o.pid, url: r.url_norm, url_norm: r.url_norm, canonical_norm: null, page_type: ty, type_source: ty ? "rule" : null,
            page_status: "unknown", seen_in: [seen], first_seen_at: ps, last_seen_at: pe, created_at: at, updated_at: at, deleted_at: null, row_version: 1 };
          pgOut[g.id] = g;
        } else if (!g.deleted_at) {
          g = pgBy[r.url_norm] = touch(g, pgOut, ps, pe, function (n) {
            var ch = false, s = n.seen_in || [];
            if (s.indexOf(seen) < 0) { n.seen_in = s.concat([seen]); ch = true; }
            if (n.type_source !== "manual" && !n.page_type) { var t2 = pageType(n.url_norm); if (t2) { n.page_type = t2; n.type_source = "rule"; ch = true; } }
            return ch;
          });
        }
        r.page_id = g.deleted_at ? null : g.id;
      }
      return r;
    });
    function vals(m) { return Object.keys(m).map(function (x) { return m[x]; }); }
    return { kw: vals(kwOut), pages: vals(pgOut), rows: outRows };
  }

  /* ---------- Đợt 1c: số liệu kỳ gần nhất / kỳ trước, gợi ý theo dõi (dot-1.md mục 2c) ---------- */
  /* kind "kw": dòng theo từ khóa (url_norm null); "url": dòng theo trang. Trả về {cur, prev, m: {norm: {cur: {c,i,p}|null, prev}}} */
  function periodStats(rows, kind) {
    var key = kind === "url" ? "url_norm" : "kw_norm", other = kind === "url" ? "kw_norm" : "url_norm", ps = {};
    var list = (rows || []).filter(function (r) { return r[key] && r[other] == null && !r.deleted_at; });
    list.forEach(function (r) { ps[r.period_start + "|" + r.period_end] = { start: r.period_start, end: r.period_end }; });
    var all = Object.keys(ps).map(function (k) { return ps[k]; }).sort(function (a, b) { return a.end !== b.end ? (a.end < b.end ? 1 : -1) : (a.start < b.start ? -1 : 1); });
    var cur = all[0] || null, prev = cur ? all.filter(function (p) { return p.end < cur.start; })[0] || null : null, m = {};
    function same(r, p) { return p && r.period_start === p.start && r.period_end === p.end; }
    list.forEach(function (r) {
      var slot = same(r, cur) ? "cur" : same(r, prev) ? "prev" : null; if (!slot) return;
      var o = m[r[key]] || (m[r[key]] = { cur: null, prev: null });
      o[slot] = { c: r.clicks, i: r.impressions, p: r.position };
    });
    return { cur: cur, prev: prev, m: m };
  }
  function suggestTrack(kws, stats, n) {
    var m = (stats && stats.m) || {};
    return (kws || []).filter(function (k) { var s = m[k.kw_norm]; return k.status === "candidate" && !k.is_brand && !k.deleted_at && s && s.cur && s.cur.i > 0; })
      .sort(function (a, b) { var x = m[a.kw_norm].cur, y = m[b.kw_norm].cur; return ((y.c || 0) - (x.c || 0)) || ((y.i || 0) - (x.i || 0)); })
      .slice(0, n == null ? 50 : n).map(function (k) { return k.id; });
  }

  /* ---------- Đợt 1d: trang mục tiêu — F5 (dot-1.md mục 2d) ---------- */
  var ALGO_MAP = "map-1d.1", CLOSE_GAP = 0.8;
  /* Danh sách {q, u, c, i, p} → dòng seo_rank cặp (gộp trùng sau chuẩn hóa) */
  function pairRows(list, meta, pid) {
    var acc = {}, order = [];
    (list || []).forEach(function (r) {
      var k = normKw(r.q), u = urlKey(r.u); if (!k || !u) return;
      var key = k + "\u0001" + u, a = acc[key]; if (!a) { a = acc[key] = { k: k, u: u, c: null, i: null, pw: 0, pi: 0 }; order.push(key); }
      if (r.c != null) a.c = (a.c || 0) + r.c;
      if (r.i != null) a.i = (a.i || 0) + r.i;
      if (r.p != null && r.i) { a.pw += r.p * r.i; a.pi += r.i; }
    });
    return order.filter(function (key) { return acc[key].i > 0; }).map(function (key) {
      var a = acc[key], row = { project_id: pid, source: meta.source || "gsc", grain: meta.grain, period_start: meta.period_start, period_end: meta.period_end,
        kw_norm: a.k, url_norm: a.u, keyword_id: null, page_id: null, country: "all", device: "all", search_type: "web",
        clicks: a.c, impressions: a.i, ctr: a.c != null && a.i ? a.c / a.i : null, position: a.pi ? Math.round(a.pw / a.pi * 100) / 100 : null,
        volume: null, kd: null, sync_id: null, synced_at: null, created_at: null, updated_at: null, deleted_at: null, row_version: 1 };
      row.id = rankId(row);
      return row;
    });
  }
  function closeRow(r, at, reason) { return Object.assign({}, r, { valid_to: at, is_current: false, change_reason: reason == null ? r.change_reason || null : reason, updated_at: at, row_version: (r.row_version || 1) + 1 }); }
  function openRow(o, kwId, pageId, role, dec, extra) {
    return Object.assign({ id: (o.newId || newId)(), project_id: o.pid, keyword_id: kwId, page_id: pageId, target_role: role, decision: dec, priority: null,
      valid_from: o.at, valid_to: null, is_current: true, change_reason: null, evidence: [], algo_version: null, created_at: o.at, updated_at: o.at, deleted_at: null, row_version: 1 }, extra);
  }
  /* Xét một từ khóa: {state: suggest|nodata|close|unstable|noclick|manual, page_id, evidence, observed: [page_id]} */
  function mapJudge(rows) {
    var ps = {};
    rows.forEach(function (r) { if (r.page_id) ps[r.period_start + "|" + r.period_end] = { start: r.period_start, end: r.period_end }; });
    var all = Object.keys(ps).map(function (k) { return ps[k]; }).sort(function (a, b) { return a.end !== b.end ? (a.end < b.end ? 1 : -1) : (a.start < b.start ? -1 : 1); });
    var cur = all[0], prev = cur ? all.filter(function (p) { return p.end < cur.start; })[0] : null;
    var inP = function (p) { return rows.filter(function (r) { return r.page_id && r.period_start === p.start && r.period_end === p.end; }).sort(function (a, b) { return (b.clicks || 0) - (a.clicks || 0) || (b.impressions || 0) - (a.impressions || 0); }); };
    var obs = cur ? inP(cur).filter(function (r) { return r.impressions > 0; }).map(function (r) { return r.page_id; }) : [];
    if (!cur || !prev || Math.round((dayOf(cur.start) - dayOf(prev.end)) / DAY) !== 1) return { state: "nodata", observed: obs };
    var top = [], ev = [];
    for (var i = 0, P = [prev, cur]; i < 2; i++) {
      var L = inP(P[i]), a = L[0], b = L[1];
      if (!a || !a.clicks) return { state: "noclick", observed: obs };
      if (b && (b.clicks || 0) >= a.clicks * CLOSE_GAP) return { state: "close", observed: obs };
      top.push(a.page_id); ev.push({ type: "rank", id: a.id });
    }
    if (top[0] !== top[1]) return { state: "unstable", observed: obs };
    return { state: "suggest", page_id: top[1], evidence: ev, observed: obs };
  }
  /* kws: seo_kw; kp: seo_kw_page (mọi dòng, kể cả đã đóng); rows: seo_rank. opts {pid, at, newId}. Trả {put: dòng seo_kw_page cần ghi, info: {keyword_id: kết quả}} */
  function mapPlan(kws, kp, rows, opts) {
    var o = opts || {}, put = [], info = {}, byKw = {};
    (rows || []).forEach(function (r) { if (r.kw_norm && r.url_norm && !r.deleted_at) (byKw[r.kw_norm] = byKw[r.kw_norm] || []).push(r); });
    (kws || []).forEach(function (k) {
      if (k.deleted_at || k.status !== "tracking" || k.is_brand) return;
      var mine = (kp || []).filter(function (x) { return x.keyword_id === k.id && !x.deleted_at; }), cur = mine.filter(function (x) { return x.is_current; });
      var j = mapJudge(byKw[k.kw_norm] || []), obsSet = {};
      j.observed.forEach(function (pid) { obsSet[pid] = 1; });
      cur.filter(function (x) { return x.decision === "auto_observed"; }).forEach(function (x) { if (!obsSet[x.page_id]) put.push(closeRow(x, o.at)); else delete obsSet[x.page_id]; });
      Object.keys(obsSet).forEach(function (pid) { put.push(openRow(o, k.id, pid, "observed", "auto_observed")); });
      var man = cur.filter(function (x) { return x.decision === "manual" && x.target_role === "primary"; })[0], sug = cur.filter(function (x) { return x.decision === "suggested"; });
      if (man) { j = { state: "manual", page_id: man.page_id }; sug.forEach(function (x) { put.push(closeRow(x, o.at, "has_manual")); }); info[k.id] = j; return; }
      if (j.state === "suggest") {
        var keep = sug.filter(function (x) { return x.page_id === j.page_id; })[0];
        var dism = mine.some(function (x) { return x.decision === "suggested" && x.page_id === j.page_id && x.change_reason === "user_dismissed"; });
        sug.forEach(function (x) { if (x !== keep) put.push(closeRow(x, o.at, "outdated")); });
        if (dism && !keep) j = { state: "dismissed", page_id: j.page_id };
        else if (!keep) put.push(openRow(o, k.id, j.page_id, "primary", "suggested", { evidence: j.evidence, algo_version: ALGO_MAP }));
      } else sug.forEach(function (x) { put.push(closeRow(x, o.at, "outdated")); });
      info[k.id] = j;
    });
    return { put: put, info: info };
  }
  /* Thao tác của người dùng: approve | dismiss | set (pageId, reason bắt buộc). Trả {put} hoặc ném lỗi {code} */
  function targetPlan(kp, kwId, action, pageId, reason, opts) {
    var o = opts || {}, cur = (kp || []).filter(function (x) { return x.keyword_id === kwId && x.is_current && !x.deleted_at; }), put = [];
    var sug = cur.filter(function (x) { return x.decision === "suggested"; }), man = cur.filter(function (x) { return x.decision === "manual" && x.target_role === "primary"; });
    function fail(c) { var e = new Error(c); e.code = c; throw e; }
    if (action === "approve") {
      if (!sug.length) fail("NO_SUGGESTION");
      sug.forEach(function (x) { put.push(closeRow(x, o.at, "approved")); });
      man.forEach(function (x) { put.push(closeRow(x, o.at, "replaced")); });
      put.push(openRow(o, kwId, sug[0].page_id, "primary", "manual", { evidence: sug[0].evidence || [], change_reason: "approved" }));
    } else if (action === "dismiss") {
      if (!sug.length) fail("NO_SUGGESTION");
      sug.forEach(function (x) { put.push(closeRow(x, o.at, "user_dismissed")); });
    } else if (action === "set") {
      if (!pageId) fail("NO_PAGE");
      if (!reason || !String(reason).trim()) fail("REASON");
      sug.forEach(function (x) { put.push(closeRow(x, o.at, x.page_id === pageId ? "approved" : "user_dismissed")); });
      man.forEach(function (x) { put.push(closeRow(x, o.at, "replaced")); });
      put.push(openRow(o, kwId, pageId, "primary", "manual", { change_reason: String(reason).trim() }));
    } else fail("ACTION");
    return { put: put };
  }

  /* ---------- Đợt 1e: GA4 → seo_ga4, chỉ mục nhiều dự án (dot-1.md mục 2e) ---------- */
  /* list: bảng trang GA4 {k: đường dẫn hoặc URL, s: sessions, g: engaged, e: key events}; domain: tên miền dự án; meta {grain, period_start, period_end, channel} */
  function ga4Rows(list, domain, meta, pid) {
    var host = String(domain || "").replace(/^https?:\/\//, "").replace(/\/+$/, ""), acc = {}, order = [];
    function add(a, b) { return b == null ? a : (a || 0) + b; }
    (list || []).forEach(function (r) {
      var k = String(r.k || "").trim(); if (!k || k === "(not set)") return;
      var u = urlKey(/^https?:\/\//.test(k) ? k : "https://" + host + (k.charAt(0) === "/" ? k : "/" + k)); if (!u) return;
      var a = acc[u]; if (!a) { a = acc[u] = { s: null, g: null, e: null }; order.push(u); }
      a.s = add(a.s, r.s); a.g = add(a.g, r.g); a.e = add(a.e, r.e);
    });
    return order.map(function (u) {
      var a = acc[u], row = { project_id: pid, source: "ga4", grain: meta.grain, period_start: meta.period_start, period_end: meta.period_end, url_norm: u, page_id: null,
        channel: meta.channel || "organic", sessions: a.s, engaged: a.g, key_events: a.e, sync_id: null, synced_at: null, created_at: null, updated_at: null, deleted_at: null, row_version: 1 };
      row.id = hashId(["ga4", row.grain, row.period_start, row.period_end, u, row.channel].join("|"));
      return row;
    });
  }
  /* Một mục localStorage geo-index (không token, email) */
  function indexEntry(project, statsKw, issues, fresh, now) {
    var c = null, p = null, m = (statsKw && statsKw.m) || {};
    Object.keys(m).forEach(function (k) { var o = m[k]; if (o.cur && o.cur.c != null) c = (c || 0) + o.cur.c; if (o.prev && o.prev.c != null) p = (p || 0) + o.prev.c; });
    var f = fresh || {}, fr = {};
    ["gsc", "ga4", "crawl"].forEach(function (g) { fr[g] = freshStatus(g, f[g], now); });
    return { name: project.name, website: project.domain, updated_at: new Date(now || Date.now()).toISOString(), gsc_last: (f.gsc && f.gsc.period_end) || null,
      clicks_28d: c, clicks_prev_28d: p, open_actions: (issues || []).filter(function (i) { return !i.deleted_at && i.status !== "done"; }).length, pending_approvals: null, fresh: fr };
  }

  GEO.SEO = { ga4Rows: ga4Rows, indexEntry: indexEntry, pairRows: pairRows, mapPlan: mapPlan, mapJudge: mapJudge, targetPlan: targetPlan, ALGO_MAP: ALGO_MAP,
    periodStats: periodStats, suggestTrack: suggestTrack, VERSION: VERSION, normKw: normKw, urlKey: urlKey, hashId: hashId, rankKey: rankKey, rankId: rankId, FRESH_DAYS: FRESH_DAYS, freshStatus: freshStatus,
    MIN_IMP: MIN_IMP, GRID_N: GRID_N, gridPeriods: gridPeriods, parseRange: parseRange, grainOf: grainOf, rankRows: rankRows, missingPeriods: missingPeriods,
    entityPlan: entityPlan, brandTest: brandTest, pageType: pageType };
})();
