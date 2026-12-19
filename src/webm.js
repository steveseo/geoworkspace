/* 04/12/2026: Web Analytics: đọc file xuất từ Search Console (Excel/CSV) và Looker Studio (CSV truy vấn + trang).
   Không gọi API: người dùng tải file về rồi kéo vào. Mỗi bảng được nhận theo tên cột (tiếng Việt hoặc tiếng Anh). */
(function () {
  "use strict";
  window.GEO = window.GEO || {};
  function nz(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase().replace(/\s+/g, " ").trim(); }
  function num(v) {
    if (typeof v === "number") return v;
    v = String(v == null ? "" : v).replace(/%/g, "").replace(/\s/g, "").trim();
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) v = v.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)) v = v.replace(/,/g, "");
    else v = v.replace(",", ".");
    var n = parseFloat(v); return isNaN(n) ? 0 : n;
  }
  function csvRows(text) {
    text = String(text || "").replace(/^﻿/, "");
    var first = text.split(/\r?\n/)[0] || "", cnt = function (re) { return (first.match(re) || []).length; };
    var sep = cnt(/\t/g) > cnt(/,/g) ? "\t" : cnt(/;/g) > cnt(/,/g) ? ";" : ",";
    var rows = [], row = [], cur = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
      if (c === '"') q = true; else if (c === sep) { row.push(cur); cur = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; } else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim(); }); });
  }
  /* Cột chiều (dimension) và cột số liệu */
  var DIM = [
    ["query", /^(top )?(queries|query|search query|truy van( hang dau)?|tu khoa|keyword)$/],
    ["page", /^(top )?(pages?|landing page|trang( hang dau)?|trang dich|url|dia chi)$/],
    ["country", /^(countr(y|ies)|quoc gia)$/],
    ["device", /^(devices?|thiet bi)$/],
    ["date", /^(dates?|ngay)$/],
    ["appearance", /^(search appearance|giao dien tim kiem)$/]];
  var MET = { c: /^(clicks?|url clicks|luot nhap|so lan nhap( chuot)?)$/, i: /^(impressions?|luot hien thi|so lan hien thi)$/, r: /^(ctr|url ctr|site ctr|ty le nhap( chuot)?)$/, p: /^(position|average position|vi tri( trung binh)?)$/ };
  function dateStr(v) {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    var s = String(v || "").trim(), m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2);
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return m[1] + "-" + m[2] + "-" + m[3];
    return s;
  }
  /* Một bảng (mảng hàng, hàng đầu là tiêu đề) → { kind, rows } hoặc null */
  function readTable(rows, name) {
    if (!rows || rows.length < 2) return null;
    var hi = 0; /* GA4/Looker đôi khi có dòng chú thích trước tiêu đề */
    for (var t = 0; t < Math.min(rows.length, 12); t++) { var hs = rows[t].map(nz); if (hs.some(function (h) { return MET.c.test(h) || MET.i.test(h); })) { hi = t; break; } }
    var H = rows[hi].map(nz), col = function (re) { for (var k = 0; k < H.length; k++) if (re.test(H[k])) return k; return -1; };
    var d = {}; DIM.forEach(function (x) { d[x[0]] = col(x[1]); });
    var m = { c: col(MET.c), i: col(MET.i), r: col(MET.r), p: col(MET.p) };
    if (m.c < 0 && m.i < 0) return null;
    var kind = d.query >= 0 && d.page >= 0 ? "pairs" : d.query >= 0 ? "queries" : d.page >= 0 ? "pages" : d.date >= 0 ? "dates" : d.device >= 0 ? "devices" : d.country >= 0 ? "countries" : d.appearance >= 0 ? "appearance" : null;
    if (!kind) return null;
    var key = { queries: "query", pages: "page", dates: "date", devices: "device", countries: "country", appearance: "appearance" }[kind];
    var out = [];
    for (var r = hi + 1; r < rows.length; r++) {
      var x = rows[r], cell = function (k) { var v = x[k]; return v && v.text ? v.text : v && v.hyperlink ? v.hyperlink : v; };
      var o = { c: m.c >= 0 ? num(cell(m.c)) : 0, i: m.i >= 0 ? num(cell(m.i)) : 0, p: m.p >= 0 ? num(cell(m.p)) : null };
      if (kind === "pairs") { o.q = String(cell(d.query) || "").trim(); o.u = String(cell(d.page) || "").trim(); if (!o.q || !o.u) continue; }
      else { o.k = kind === "dates" ? dateStr(cell(d[key])) : String(cell(d[key]) == null ? "" : cell(d[key])).trim(); if (!o.k || /^(total|tong|grand total|tong cong)/.test(nz(o.k))) continue; }
      out.push(o);
    }
    if (!out.length) return null;
    return { kind: kind, rows: out.slice(0, 50000), name: name };
  }
  function readXlsx(buf) {
    var wb = new ExcelJS.Workbook();
    return wb.xlsx.load(buf).then(function () {
      var tables = [], range = "";
      wb.eachSheet(function (ws) {
        var rows = [];
        ws.eachRow({ includeEmpty: false }, function (row) { var a = []; row.eachCell({ includeEmpty: true }, function (c, n) { a[n - 1] = c.value && c.value.richText ? c.value.richText.map(function (t) { return t.text; }).join("") : c.value && c.value.result !== undefined ? c.value.result : c.value; }); rows.push(a); });
        /* Trang "Bộ lọc"/"Filters": lấy khoảng ngày */
        if (/^(filters|bo loc)$/.test(nz(ws.name))) { rows.forEach(function (r) { if (/^(date|ngay)/.test(nz(r[0])) && r[1]) range = String(r[1]); }); return; }
        var tb = readTable(rows, ws.name); if (tb) tables.push(tb);
      });
      return { tables: tables, range: range };
    });
  }
  /* ---------- GA4: CSV từ Báo cáo › Chia sẻ › Tải tệp xuống. Có các dòng "#" chú thích, có thể nhiều bảng trong một file ---------- */
  var GA_DIM = [
    ["pages", /^(landing page|trang dich|page path|duong dan trang|page title|tieu de trang|page path and screen class|duong dan trang va lop man hinh)/],
    ["sources", /(source ?\/ ?medium|nguon ?\/ ?phuong tien|^session source$|^nguon cua phien$|^source$|^nguon$|^first user source)/],
    ["channels", /(channel group|nhom kenh)/],
    ["dates", /^(date|ngay)$/],
    ["devices", /^(device category|danh muc thiet bi|thiet bi)$/],
    ["countries", /^(country|quoc gia)$/]];
  var GA_MET = { s: /^(sessions|phien)$/, u: /^(active users|users|total users|nguoi dung( dang)? hoat dong|so nguoi dung( dang)? hoat dong|nguoi dung|tong so nguoi dung)$/, v: /^(views|luot xem)$/, e: /^(key events|conversions|su kien chinh|luot chuyen doi|chuyen doi)$/, n: /^(new users|nguoi dung moi|so nguoi dung moi)$/ };
  var AI_RE = /(chatgpt|openai|perplexity|gemini\.google|bard\.google|copilot|bing\.com\/chat|claude\.ai|anthropic|deepseek|you\.com|grok|meta\.ai|phind|poe\.com|mistral)/i;
  function readGa(text) {
    var lines = String(text || "").replace(/^﻿/, "").split(/\r?\n/), range = "", blocks = [], cur = [];
    lines.forEach(function (l) {
      if (/^#/.test(l)) { var m = nz(l).match(/(start date|ngay bat dau|end date|ngay ket thuc)\s*:\s*(\d{8})/); if (m) range += (range ? " → " : "") + dateStr(m[2]); if (cur.length) { blocks.push(cur); cur = []; } return; }
      if (!l.trim()) { if (cur.length) { blocks.push(cur); cur = []; } return; }
      cur.push(l);
    });
    if (cur.length) blocks.push(cur);
    var tables = [];
    blocks.forEach(function (b) {
      var rows = csvRows(b.join("\n")); if (rows.length < 2) return;
      var H = rows[0].map(nz), col = function (re) { for (var k = 0; k < H.length; k++) if (re.test(H[k])) return k; return -1; };
      var m = {}; Object.keys(GA_MET).forEach(function (k) { m[k] = col(GA_MET[k]); });
      /* 14/12/2026: bảng Sự kiện (Tên sự kiện | Số lượng sự kiện | Tổng số người dùng | Sự kiện chính) */
      var en = col(/^(event name|ten su kien)$/), ec = col(/^(event count|so luong su kien)$/);
      if (en >= 0 && ec >= 0) {
        var evs = [];
        for (var q = 1; q < rows.length; q++) { var y = rows[q], nm = String(y[en] || "").trim(); if (!nm || /^(total|tong)/.test(nz(nm))) continue; evs.push({ k: nm, c: num(y[ec]), u: m.u >= 0 ? num(y[m.u]) : 0, e: m.e >= 0 ? num(y[m.e]) : 0 }); }
        if (evs.length) tables.push({ kind: "events", rows: evs });
        return;
      }
      if (m.s < 0 && m.u < 0 && m.v < 0) return;
      var kind = null, dc = -1; for (var g = 0; g < GA_DIM.length && !kind; g++) { var c = col(GA_DIM[g][1]); if (c >= 0) { kind = GA_DIM[g][0]; dc = c; } }
      if (!kind) return;
      var out = [];
      for (var r = 1; r < rows.length; r++) {
        var x = rows[r], k = String(x[dc] || "").trim(); if (!k || /^(total|tong|grand total)/.test(nz(k))) continue;
        out.push({ k: kind === "dates" ? dateStr(k) : k, s: m.s >= 0 ? num(x[m.s]) : 0, u: m.u >= 0 ? num(x[m.u]) : 0, v: m.v >= 0 ? num(x[m.v]) : 0, e: m.e >= 0 ? num(x[m.e]) : 0, n: m.n >= 0 ? num(x[m.n]) : 0 });
      }
      if (out.length) tables.push({ kind: kind, rows: out.slice(0, 5000) });
    });
    return { tables: tables, range: range };
  }
  function readFile(file) {
    var isX = /\.xlsx$/i.test(file.name);
    if (isX) return GEO.needExcel().then(function () { return file.arrayBuffer(); }).then(readXlsx);
    return file.text().then(function (txt) {
      var tb = readTable(csvRows(txt), file.name.replace(/\.[^.]+$/, ""));
      if (tb) return { tables: [tb], range: "" };
      var ga = readGa(txt); return { tables: [], range: "", ga: ga.tables, gaRange: ga.range };
    });
  }
  function totals(snap) {
    var src = snap.dates && snap.dates.length ? snap.dates : null, from = "dates";
    if (!src) { src = snap.devices && snap.devices.length ? snap.devices : snap.countries && snap.countries.length ? snap.countries : snap.queries || snap.pages || []; from = snap.devices && snap.devices.length ? "devices" : snap.countries && snap.countries.length ? "countries" : snap.queries ? "queries" : "pages"; }
    var c = 0, i = 0, pw = 0;
    src.forEach(function (r) { c += r.c; i += r.i; if (r.p != null) pw += r.p * r.i; });
    return { c: c, i: i, ctr: i ? c / i : 0, p: i && pw ? pw / i : null, from: from };
  }
  /* Tổng, sắp xếp, nguồn AI cho bản chụp GA4 (dùng chung cho file và API) */
  function gaFinish(ga) {
      if (ga.dates) ga.dates.sort(function (a, b) { return a.k < b.k ? -1 : 1; });
      ["pages", "sources", "channels", "devices", "countries"].forEach(function (k) { if (ga[k]) ga[k].sort(function (a, b) { return b.s - a.s || b.u - a.u || b.v - a.v; }); });
      var base = ga.dates || ga.channels || ga.devices || ga.countries || ga.sources || ga.pages || [];
      ga.tot = base.reduce(function (a, r) { a.s += r.s; a.u += r.u; a.v += r.v; a.e += r.e; return a; }, { s: 0, u: 0, v: 0, e: 0 });
      ["v", "e"].forEach(function (k) { if (ga.tot[k]) return; [ga.channels, ga.sources, ga.devices, ga.countries, ga.pages].forEach(function (L) { if (!L) return; var x = L.reduce(function (a, r) { return a + (r[k] || 0); }, 0); if (x > ga.tot[k]) ga.tot[k] = x; }); });
      if (ga.sources) ga.srcS = ga.sources.reduce(function (a, r) { return a + r.s; }, 0);
      ga.tot.from = ga.dates ? "dates" : ga.channels ? "channels" : ga.devices ? "devices" : ga.countries ? "countries" : ga.sources ? "sources" : "pages";
      if (ga.sources) { var ai = {}; ga.sources.forEach(function (r) { if (!AI_RE.test(r.k)) return; var n = r.k.split("/")[0].trim(); var a = ai[n] || (ai[n] = { k: n, s: 0, u: 0, v: 0, e: 0 }); a.s += r.s; a.u += r.u; a.v += r.v; a.e += r.e; }); ga.ai = Object.keys(ai).map(function (k) { return ai[k]; }).sort(function (a, b) { return b.s - a.s; }); }
    return ga;
  }
  /* Nhiều file một lần → một bản chụp số liệu */
  function parse(files) {
    return Promise.all([].map.call(files, function (f) { return readFile(f).catch(function (e) { return { tables: [], range: "", err: f.name + ": " + (e.message || e) }; }); })).then(function (res) {
      var snap = { at: new Date().toISOString(), files: [].map.call(files, function (f) { return f.name; }), range: "" }, pairs = null, errs = [], got = [];
      var ga = { at: snap.at, files: [], range: "" }, gaGot = [];
      res.forEach(function (r, fi) {
        if (r.ga && r.ga.length) { ga.files.push(snap.files[fi]); if (r.gaRange) ga.range = r.gaRange; r.ga.forEach(function (tb) { ga[tb.kind] = tb.rows; gaGot.push("ga_" + tb.kind); }); }
      });
      if (gaGot.length) {
        gaFinish(ga);
      }
      res.forEach(function (r) {
        if (r.err) errs.push(r.err); if (r.range) snap.range = r.range;
        r.tables.forEach(function (tb) { if (tb.kind === "pairs") pairs = (pairs || []).concat(tb.rows); else { snap[tb.kind] = tb.rows; } got.push(tb.kind); });
      });
      if (snap.dates) { snap.dates.sort(function (a, b) { return a.k < b.k ? -1 : 1; }); if (!snap.range && snap.dates.length) snap.range = snap.dates[0].k + " → " + snap.dates[snap.dates.length - 1].k; }
      ["queries", "pages", "devices", "countries", "appearance"].forEach(function (k) { if (snap[k]) snap[k].sort(function (a, b) { return b.c - a.c || b.i - a.i; }); });
      if (!got.length && !gaGot.length) return { error: errs[0] || "Không nhận ra bảng nào. File Search Console cần cột Lượt nhấp hoặc Lượt hiển thị; file GA4 cần cột Phiên, Người dùng hoặc Lượt xem, kèm một cột như Trang, Nguồn, Ngày, Thiết bị, Quốc gia." };
      if (!got.length) return { ga: ga, got: gaGot, errs: errs };
      snap.files = snap.files.filter(function (f) { return ga.files.indexOf(f) < 0; });
      if (pairs && !snap.queries) { var aq = {}; pairs.forEach(function (x) { var a = aq[x.q] || (aq[x.q] = { k: x.q, c: 0, i: 0, pw: 0 }); a.c += x.c; a.i += x.i; if (x.p != null) a.pw += x.p * x.i; }); snap.queries = Object.keys(aq).map(function (k) { var a = aq[k]; return { k: k, c: a.c, i: a.i, p: a.i && a.pw ? a.pw / a.i : null }; }).sort(function (a, b) { return b.c - a.c || b.i - a.i; }); }
      if (pairs && !snap.pages) { var ap = {}; pairs.forEach(function (x) { var a = ap[x.u] || (ap[x.u] = { k: x.u, c: 0, i: 0, pw: 0 }); a.c += x.c; a.i += x.i; if (x.p != null) a.pw += x.p * x.i; }); snap.pages = Object.keys(ap).map(function (k) { var a = ap[k]; return { k: k, c: a.c, i: a.i, p: a.i && a.pw ? a.pw / a.i : null }; }).sort(function (a, b) { return b.c - a.c || b.i - a.i; }); }
      ["queries", "pages"].forEach(function (k) { if (snap[k]) snap[k] = snap[k].slice(0, 5000); });
      snap.tot = totals(snap);
      return { snap: snap, ga: gaGot.length ? ga : null, got: got.concat(gaGot), pairs: pairs && pairs.map(function (x) { return { query: x.q, page: x.u, clicks: x.c, impressions: x.i, position: x.p }; }), errs: errs };
    });
  }
  GEO.WebM = { parse: parse, totals: totals, gaFinish: gaFinish, csvRows: csvRows, readTable: readTable };
})();
