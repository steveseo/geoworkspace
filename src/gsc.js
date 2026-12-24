/* 05/12/2026: Kết nối Google Search Console API và GA4 Data API (chỉ đọc).
   Đăng nhập bằng Google Identity Services (OAuth, mô hình token, chạy trong trình duyệt).
   Token chỉ giữ trong bộ nhớ, hết hạn ~1 giờ; không ghi xuống ổ đĩa, không vào file sao lưu.
   Cần chạy qua http://localhost hoặc tên miền đã khai báo trong Client ID. */
(function () {
  var G = window.GEO = window.GEO || {};
  var SCOPES = { gsc: "https://www.googleapis.com/auth/webmasters.readonly", ga: "https://www.googleapis.com/auth/analytics.readonly", drive: "https://www.googleapis.com/auth/drive.file" /* 22/12/2026: chỉ file do app tạo */ };
  var toks = {};
  function load() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = function () { ok(); };
      s.onerror = function () { no(new Error("Không tải được thư viện đăng nhập Google. Cần kết nối mạng.")); };
      document.head.appendChild(s);
    });
  }
  /* kind: "gsc", "ga" hoặc mảng ["gsc","ga"] — xin chung một lần đăng nhập để chỉ mở một cửa sổ */
  function connect(cid, kind) {
    var kinds = [].concat(kind || "gsc"), scope = kinds.map(function (k) { return SCOPES[k]; }).join(" ");
    if (location.protocol === "file:") return Promise.reject(new Error("Google không cho đăng nhập khi mở file trực tiếp. Hãy chạy tool qua http://localhost."));
    return load().then(function () {
      return new Promise(function (ok, no) {
        var tc = google.accounts.oauth2.initTokenClient({
          client_id: cid, scope: scope,
          callback: function (r) {
            if (r.error) { no(new Error(r.error_description || r.error)); return; }
            var tk = { t: r.access_token, exp: Date.now() + ((+r.expires_in || 3600) - 60) * 1000 }, okK = kinds.filter(function (k) { return !google.accounts.oauth2.hasGrantedAllScopes || google.accounts.oauth2.hasGrantedAllScopes(r, SCOPES[k]); });
            okK.forEach(function (k) { toks[k] = tk; });
            if (!okK.length) { no(new Error("Chưa cho phép quyền xem dữ liệu (insufficient scope). Kết nối lại và đánh dấu ô cho phép.")); return; }
            ok(okK);
          },
          error_callback: function (e) { no(new Error(e && e.type === "popup_closed" ? "Đã đóng cửa sổ đăng nhập." : (e && (e.message || e.type)) || "Đăng nhập không thành công.")); }
        });
        tc.requestAccessToken();
      });
    });
  }
  function ready(kind) { var x = toks[kind || "gsc"]; return !!x && Date.now() < x.exp; }
  function call(kind, url, body) {
    if (!ready(kind)) return Promise.reject(new Error("Phiên kết nối đã hết hạn. Bấm Kết nối lại."));
    var h = { Authorization: "Bearer " + toks[kind].t }; if (body) h["Content-Type"] = "application/json";
    return fetch(url, { method: body ? "POST" : "GET", headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error((j.error && j.error.message) || ("HTTP " + r.status)); e.status = r.status; throw e; } return j; }); });
  }
  /* 22/12/2026: gọi API trả Response (Drive cần gửi multipart và đọc văn bản) */
  function raw(kind, url, o) {
    if (!ready(kind)) return Promise.reject(new Error("Phiên kết nối đã hết hạn. Bấm lại để đăng nhập."));
    o = Object.assign({}, o); o.headers = Object.assign({ Authorization: "Bearer " + toks[kind].t }, o.headers);
    return fetch(url, o).then(function (r) { if (r.ok) return r; return r.json().catch(function () { return {}; }).then(function (j) { var e = new Error((j.error && j.error.message) || ("HTTP " + r.status)); e.status = r.status; throw e; }); });
  }
  function ymd(d) { return d.toISOString().slice(0, 10); }
  function span(days) { var end = new Date(Date.now() - 2 * 864e5), st = new Date(end.getTime() - (days - 1) * 864e5); return [ymd(st), ymd(end)]; }
  function seq(jobs, run) { var chain = Promise.resolve(); jobs.forEach(function (j) { chain = chain.then(function () { return run(j); }); }); return chain; }

  /* ---------- Search Console ---------- */
  var WM = "https://www.googleapis.com/webmasters/v3/";
  function sites() {
    return call("gsc", WM + "sites").then(function (j) {
      var all = j.siteEntry || []; G.GSC.hidden = all.filter(function (s) { return s.permissionLevel === "siteUnverifiedUser"; }).map(function (s) { return s.siteUrl; });
      return all.filter(function (s) { return s.permissionLevel !== "siteUnverifiedUser"; }).map(function (s) { return s.siteUrl; }).sort();
    });
  }
  function query(site, a, b, dims, limit) {
    var rows = [], at = 0;
    function page() {
      return call("gsc", WM + "sites/" + encodeURIComponent(site) + "/searchAnalytics/query", { startDate: a, endDate: b, dimensions: dims, rowLimit: Math.min(25000, limit), startRow: at })
        .then(function (j) { var r = j.rows || []; rows = rows.concat(r); at += r.length; return r.length === 25000 && rows.length < limit ? page() : rows; });
    }
    return page();
  }
  /* Kéo số liệu `days` ngày gần nhất (trừ 2 ngày cuối vì GSC chưa chốt) → cùng dạng với file nhập */
  function pull(site, days, step) {
    var d = span(days), a = d[0], b = d[1];
    var row = function (r) { return { k: r.keys[0], c: r.clicks, i: r.impressions, p: r.position }; };
    var snap = { at: new Date().toISOString(), files: ["Search Console API · " + site], range: a + " → " + b, src: "api" }, got = [], pairs = null;
    return seq([["dates", ["date"], 1000], ["queries", ["query"], 5000], ["pages", ["page"], 5000], ["devices", ["device"], 50], ["countries", ["country"], 300], ["appearance", ["searchAppearance"], 100]], function (j) {
      if (step) step(j[0]);
      return query(site, a, b, j[1], j[2]).then(function (r) {
        var out = r.map(row);
        if (j[0] === "devices") out.forEach(function (x) { x.k = x.k.charAt(0) + x.k.slice(1).toLowerCase(); });
        if (j[0] === "countries") out.forEach(function (x) { x.k = x.k.toUpperCase(); });
        snap[j[0]] = out; got.push(j[0]);
      });
    }).then(function () {
      /* 23/12/2026: những ngày Google chưa chốt, chỉ để vẽ biểu đồ */
      var z = G.Algo.gscLastDay(Date.now()), z0 = ymd(new Date(Date.parse(z + "T00:00:00Z") - 9 * 864e5));
      return call("gsc", WM + "sites/" + encodeURIComponent(site) + "/searchAnalytics/query", { startDate: z0, endDate: z, dimensions: ["date"], rowLimit: 50, dataState: "all" }).then(function (j2) { snap.fresh = G.Algo.gscFresh((j2.rows || []).map(row), snap.dates); }).catch(function (er) { snap.freshErr = (er && er.message) || String(er); });
    }).then(function () { if (step) step("pairs"); return query(site, a, b, ["query", "page"], 25000); }).then(function (r) {
      pairs = r.map(function (x) { return { query: x.keys[0], page: x.keys[1], clicks: x.clicks, impressions: x.impressions, position: x.position }; }); got.push("pairs");
      if (snap.dates) snap.dates.sort(function (x, y) { return x.k < y.k ? -1 : 1; });
      ["queries", "pages", "devices", "countries"].forEach(function (k) { if (snap[k]) snap[k].sort(function (x, y) { return y.c - x.c || y.i - x.i; }); });
      snap.tot = G.WebM.totals(snap);
      /* 08/12/2026: Bài đang tụt — số liệu theo trang của 3 tháng gần nhất và 3 tháng liền trước (cùng 90 ngày), không phụ thuộc khoảng đã chọn */
      if (step) step("decay");
      /* 09/12/2026: lùi thêm 1 ngày (hôm nay − 3) để ngày cuối chắc chắn đã đủ dữ liệu */
      var e = new Date(new Date(b + "T00:00:00Z").getTime() - 864e5), b1 = ymd(e), a1 = ymd(new Date(e.getTime() - 89 * 864e5)), b0 = ymd(new Date(e.getTime() - 90 * 864e5)), a0 = ymd(new Date(e.getTime() - 179 * 864e5));
      return query(site, a1, b1, ["page"], 25000).then(function (now) {
        return query(site, a0, b0, ["page"], 25000).then(function (prev) {
          snap.decay = { now: now.map(row), prev: prev.map(row), rNow: a1 + " → " + b1, rPrev: a0 + " → " + b0 }; got.push("decay");
        });
      }).catch(function () { }).then(function () {
        /* 18/12/2026: So sánh năm — clicks theo trang 28 ngày gần nhất và cùng 28 ngày năm trước (lùi 364 ngày, cùng thứ) */
        if (step) step("yoy");
        var W = G.Algo.yoyWindow(ymd(e)), aN = W.now[0], bN = W.now[1], aP = W.prev[0], bP = W.prev[1];
        return query(site, aN, bN, ["page"], 25000).then(function (now) {
          return query(site, aP, bP, ["page"], 25000).then(function (prev) { var A = G.Algo, n = now.map(row), p = prev.map(row); snap.yoyPages = { now: n, prev: p, rNow: aN + " → " + bN, rPrev: aP + " → " + bP, meta: { now: A.srcMeta("gsc", n, 25000, { agg: "page" }), prev: A.srcMeta("gsc", p, 25000, { agg: "page" }) } }; got.push("yoy"); });
        }).catch(function () { }).then(function () { return dxPull(site, e); });
      }).then(function () {
        /* 10/12/2026: Cannibalization — 3 kỳ 28 ngày liền nhau (truy vấn × trang) để xét độ ổn định (docs 12.3) */
        if (step) step("periods");
        var P = [0, 1, 2].map(function (i) { var b2 = new Date(e.getTime() - i * 28 * 864e5); return [ymd(new Date(b2.getTime() - 27 * 864e5)), ymd(b2)]; }), periods = [];
        return seq(P, function (d) { return query(site, d[0], d[1], ["query", "page"], 10000).then(function (r) { periods.push({ range: d[0] + " → " + d[1], rows: r.map(function (x) { return { query: x.keys[0], page: x.keys[1], clicks: x.clicks, impressions: x.impressions, position: x.position }; }) }); }); })
          .then(function () { got.push("periods"); }, function () { periods = null; })
          .then(function () { return { snap: snap, got: got, pairs: pairs, periods: periods, days: days, errs: [] }; });
      });
    });
    /* 19/12/2026: Diagnostic Engine giai đoạn 1 (docs/DIAGNOSTIC-ENGINE.md 1.4) — truy vấn và trang × truy vấn của 2 kỳ 28 ngày,
       truy vấn của tháng gần nhất đã hoàn tất và cùng tháng năm trước. Mỗi truy vấn 1 lần gọi (rowLimit 25.000), lưu kèm metadata.
       Lỗi: ghi { failed, err, at }; app.js giữ lại bản hợp lệ trước đó. */
    function dxPull(site, e) {
      var A = G.Algo, W = A.yoyWindow(ymd(e)), at = new Date().toISOString();
      var qRow = function (r) { return { k: r.keys[0], c: r.clicks, i: r.impressions, p: r.position }; };
      var pqRow = function (r) { return { page: r.keys[0], q: r.keys[1], c: r.clicks, i: r.impressions, p: r.position }; };
      var two = function (key, dims, map, agg, rN, rP, extra) {
        if (step) step(key);
        return query(site, rN[0], rN[1], dims, 25000).then(function (now) {
          return query(site, rP[0], rP[1], dims, 25000).then(function (prev) {
            var n = now.map(map), p = prev.map(map);
            snap[key] = Object.assign({ now: n, prev: p, rNow: rN[0] + " → " + rN[1], rPrev: rP[0] + " → " + rP[1], at: at, meta: { now: A.srcMeta("gsc", n, 25000, { agg: agg }), prev: A.srcMeta("gsc", p, 25000, { agg: agg }) } }, extra || {});
            got.push(key);
          });
        }).catch(function (er) { snap[key] = { failed: true, err: (er && er.message) || String(er), at: at }; });
      };
      /* tháng gần nhất đã hoàn tất: ngày cuối tháng ≤ e */
      var y = e.getUTCFullYear(), mo = e.getUTCMonth(), last = new Date(Date.UTC(y, mo + 1, 0));
      if (last.getTime() > e.getTime()) { mo -= 1; if (mo < 0) { mo = 11; y -= 1; } }
      var mStr = function (yy) { return [ymd(new Date(Date.UTC(yy, mo, 1))), ymd(new Date(Date.UTC(yy, mo + 1, 0)))]; }, month = ymd(new Date(Date.UTC(y, mo, 1))).slice(0, 7);
      return two("yoyQueries", ["query"], qRow, "query", W.now, W.prev)
        .then(function () { return two("yoyPQ", ["page", "query"], pqRow, "page_query", W.now, W.prev); })
        .then(function () { return two("monQ", ["query"], qRow, "query", mStr(y), mStr(y - 1), { month: month }); });
    }
  }

  /* 11/12/2026: Xu hướng từ khóa (docs/XU-HUONG-TU-KHOA.md) — kéo truy vấn × ngày theo từng khối 4 tuần, lật trang tới hết.
     st: kho đã có (kéo tiếp từ st.to). onChunk(st, xong, tổng) được gọi sau mỗi khối để lưu → đóng tab thì lần sau kéo tiếp. */
  var trStop = false;
  function trendPull(site, st, brand, onChunk) {
    var A = G.Algo, L = A.trLast(ymd(new Date(Date.now() - 3 * 864e5))), F = L - 68;
    if (!st || st.site !== site || !st.kw) st = { site: site, kw: {}, first: F, to: F - 1 };
    if (st.to < F - 1) { st.to = F - 1; st.first = F; }
    var all = Math.max(1, Math.ceil((L - st.first + 1) / 4)); trStop = false;
    function next() {
      if (trStop) return Promise.resolve(st);
      if (st.to >= L) { /* bỏ tuần quá 72 tuần để kho không phình */
        var cut = L - 71; Object.keys(st.kw).forEach(function (q) { var s = st.kw[q]; Object.keys(s).forEach(function (w) { if (+w < cut) delete s[w]; }); if (!Object.keys(s).length) delete st.kw[q]; });
        if (st.first < cut) st.first = cut; st.at = new Date().toISOString(); return Promise.resolve(onChunk(st, all, all)).then(function () { return st; });
      }
      var a = st.to + 1, b = Math.min(a + 3, L), e = new Date((b * 7 + 10) * 864e5);
      return query(site, A.trMon(a), ymd(e), ["query", "date"], 1e7).then(function (rows) {
        A.trAgg(st.kw, rows, brand); st.to = b;
        return onChunk(st, Math.ceil((b - st.first + 1) / 4), all);
      }).then(next);
    }
    return next();
  }

  /* ---------- GA4 ---------- */
  function gaProps() {
    var out = [];
    function page(tok) {
      return call("ga", "https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200" + (tok ? "&pageToken=" + encodeURIComponent(tok) : "")).then(function (j) {
        (j.accountSummaries || []).forEach(function (a) { (a.propertySummaries || []).forEach(function (p) { out.push({ id: p.property, name: p.displayName + " · " + (a.displayName || "") + " (" + p.property.replace("properties/", "") + ")" }); }); });
        return j.nextPageToken ? page(j.nextPageToken) : out;
      });
    }
    return page("");
  }
  var AI_SRC = "chatgpt|openai|perplexity|gemini|bard|copilot|claude|anthropic|deepseek|you\\.com|grok|meta\\.ai|phind|poe\\.com|mistral";
  var GA_JOBS = [["dates", "date", 1000], ["pages", "landingPage", 5000], ["sources", "sessionSourceMedium", 1000], ["channels", "sessionDefaultChannelGroup", 50], ["devices", "deviceCategory", 20], ["countries", "country", 300]];
  function gaPull(prop, days, step) {
    var d = span(days), ga = { at: new Date().toISOString(), files: ["GA4 Data API · " + prop.name], range: d[0] + " → " + d[1], src: "api" }, got = [];
    return seq(GA_JOBS, function (j) {
      if (step) step(j[0]);
      return call("ga", "https://analyticsdata.googleapis.com/v1beta/" + prop.id + ":runReport", {
        dateRanges: [{ startDate: d[0], endDate: d[1] }], dimensions: [{ name: j[1] }],
        metrics: [{ name: "sessions" }, { name: "activeUsers" }, { name: "screenPageViews" }, { name: "keyEvents" }, { name: "newUsers" }, { name: "engagedSessions" }], limit: j[2]
      }).then(function (r) {
        ga[j[0]] = (r.rows || []).map(function (x) {
          var k = x.dimensionValues[0].value, m = x.metricValues.map(function (v) { return +v.value || 0; });
          if (j[0] === "dates" && /^\d{8}$/.test(k)) k = k.slice(0, 4) + "-" + k.slice(4, 6) + "-" + k.slice(6);
          return { k: k, s: m[0], u: m[1], v: m[2], e: m[3], n: m[4], g: m[5] };
        }).filter(function (x) { return x.k && x.k !== "(not set)" || j[0] !== "pages"; });
        got.push("ga_" + j[0]);
      });
    }).then(function () {
      /* Phiên từ trợ lý AI theo ngày (nguồn khớp danh sách AI) — dùng cho thẻ AI Visibility */
      if (step) step("ai");
      return call("ga", "https://analyticsdata.googleapis.com/v1beta/" + prop.id + ":runReport", {
        dateRanges: [{ startDate: d[0], endDate: d[1] }], dimensions: [{ name: "date" }], metrics: [{ name: "sessions" }, { name: "activeUsers" }], limit: 1000,
        dimensionFilter: { filter: { fieldName: "sessionSource", stringFilter: { matchType: "PARTIAL_REGEXP", value: AI_SRC, caseSensitive: false } } }
      }).then(function (r) {
        ga.aiDates = (r.rows || []).map(function (x) { var k = x.dimensionValues[0].value; return { k: k.slice(0, 4) + "-" + k.slice(4, 6) + "-" + k.slice(6), s: +x.metricValues[0].value || 0, u: +x.metricValues[1].value || 0, v: 0, e: 0, n: 0 }; }).sort(function (a, b) { return a.k < b.k ? -1 : 1; });
        got.push("ga_ai");
      }).catch(function () { });
    }).then(function () {
      /* 09/12/2026: phiên AI theo ngày × nguồn × trang đích — để thẻ, biểu đồ, nền tảng, trang được AI dẫn tới cùng một khoảng thời gian */
      return call("ga", "https://analyticsdata.googleapis.com/v1beta/" + prop.id + ":runReport", {
        dateRanges: [{ startDate: d[0], endDate: d[1] }], dimensions: [{ name: "date" }, { name: "sessionSource" }, { name: "landingPage" }], metrics: [{ name: "sessions" }, { name: "keyEvents" }], limit: 10000,
        dimensionFilter: { filter: { fieldName: "sessionSource", stringFilter: { matchType: "PARTIAL_REGEXP", value: AI_SRC, caseSensitive: false } } }
      }).then(function (r) {
        ga.aiRows = (r.rows || []).map(function (x) { var v = x.dimensionValues, k = v[0].value; return { k: k.slice(0, 4) + "-" + k.slice(4, 6) + "-" + k.slice(6), src: v[1].value, p: v[2].value, s: +x.metricValues[0].value || 0, e: +x.metricValues[1].value || 0 }; });
        got.push("ga_ai_detail");
      }).catch(function () { });
    }).then(function () {
      /* Phiên Organic Search theo ngày — dùng cho ô Organic Search trên Tổng quan */
      if (step) step("organic");
      return call("ga", "https://analyticsdata.googleapis.com/v1beta/" + prop.id + ":runReport", {
        dateRanges: [{ startDate: d[0], endDate: d[1] }], dimensions: [{ name: "date" }], metrics: [{ name: "sessions" }, { name: "activeUsers" }], limit: 1000,
        dimensionFilter: { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { matchType: "EXACT", value: "Organic Search" } } }
      }).then(function (r) {
        ga.orgDates = (r.rows || []).map(function (x) { var k = x.dimensionValues[0].value; return { k: k.slice(0, 4) + "-" + k.slice(4, 6) + "-" + k.slice(6), s: +x.metricValues[0].value || 0, u: +x.metricValues[1].value || 0, v: 0, e: 0, n: 0 }; }).sort(function (a, b) { return a.k < b.k ? -1 : 1; });
        got.push("ga_organic");
      }).catch(function () { });
    }).then(function () {
      /* 19/12/2026: So sánh năm — phiên google / organic theo ngày (đối chiếu với GSC); không thay orgDates của Tổng quan */
      return call("ga", "https://analyticsdata.googleapis.com/v1beta/" + prop.id + ":runReport", {
        dateRanges: [{ startDate: d[0], endDate: d[1] }], dimensions: [{ name: "date" }], metrics: [{ name: "sessions" }], limit: 1000,
        dimensionFilter: { filter: { fieldName: "sessionSourceMedium", stringFilter: { matchType: "EXACT", value: "google / organic" } } }
      }).then(function (r) {
        ga.gooDates = (r.rows || []).map(function (x) { var k = x.dimensionValues[0].value; return { k: k.slice(0, 4) + "-" + k.slice(4, 6) + "-" + k.slice(6), s: +x.metricValues[0].value || 0 }; }).sort(function (a, b) { return a.k < b.k ? -1 : 1; });
        got.push("ga_goo");
      }).catch(function () { });
    }).then(function () {
      /* 19/12/2026: Diagnostic Engine giai đoạn 1 — trang đích google / organic, cùng 2 kỳ 28 ngày với GSC (yoyWindow), lưu kèm metadata */
      if (step) step("yoyland");
      var A = G.Algo, W = A.yoyWindow(ymd(new Date(Date.now() - 3 * 864e5))), at = new Date().toISOString();
      var one = function (r2) {
        return call("ga", "https://analyticsdata.googleapis.com/v1beta/" + prop.id + ":runReport", {
          dateRanges: [{ startDate: r2[0], endDate: r2[1] }], dimensions: [{ name: "landingPage" }],
          metrics: [{ name: "sessions" }, { name: "engagedSessions" }, { name: "keyEvents" }, { name: "sessionKeyEventRate" }], limit: 10000,
          dimensionFilter: { filter: { fieldName: "sessionSourceMedium", stringFilter: { matchType: "EXACT", value: "google / organic" } } }
        }).then(function (r) {
          var rows = (r.rows || []).map(function (x) { var m = x.metricValues; return { p: x.dimensionValues[0].value, s: +m[0].value || 0, g: +m[1].value || 0, e: +m[2].value || 0, ser: +m[3].value || 0 }; });
          return { rows: rows, meta: A.srcMeta("ga", rows, 10000, { agg: "landing_page", meta: r.metadata || null, rowCount: r.rowCount }) };
        });
      };
      return one(W.now).then(function (n) {
        return one(W.prev).then(function (p) {
          ga.yoyLand = { now: n.rows, prev: p.rows, rNow: W.now[0] + " → " + W.now[1], rPrev: W.prev[0] + " → " + W.prev[1], at: at, meta: { now: n.meta, prev: p.meta } };
          got.push("ga_yoyland");
        });
      }).catch(function (er) { ga.yoyLand = { failed: true, err: (er && er.message) || String(er), at: at }; });
    }).then(function () {
      /* 14/12/2026: sự kiện theo tên (kiểm tra tracking, lead = số người dùng) — docs/PHAN-TICH-GSC-GA4.md */
      if (step) step("events");
      return call("ga", "https://analyticsdata.googleapis.com/v1beta/" + prop.id + ":runReport", {
        dateRanges: [{ startDate: d[0], endDate: d[1] }], dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }, { name: "totalUsers" }, { name: "keyEvents" }], limit: 500
      }).then(function (r) {
        ga.events = (r.rows || []).map(function (x) { var m = x.metricValues; return { k: x.dimensionValues[0].value, c: +m[0].value || 0, u: +m[1].value || 0, e: +m[2].value || 0 }; });
        got.push("ga_events");
      }).catch(function () { });
    }).then(function () {
      /* 14/12/2026: trang đích × kênh — trang organic nhiều phiên chưa có chuyển đổi */
      return call("ga", "https://analyticsdata.googleapis.com/v1beta/" + prop.id + ":runReport", {
        dateRanges: [{ startDate: d[0], endDate: d[1] }], dimensions: [{ name: "landingPage" }, { name: "sessionDefaultChannelGroup" }], metrics: [{ name: "sessions" }, { name: "keyEvents" }, { name: "engagedSessions" }], limit: 10000
      }).then(function (r) {
        ga.landCh = (r.rows || []).map(function (x) { var v = x.dimensionValues, m = x.metricValues; return { p: v[0].value, ch: v[1].value, s: +m[0].value || 0, e: +m[1].value || 0, g: +m[2].value || 0 }; });
        got.push("ga_landch");
      }).catch(function () { });
    }).then(function () { return { ga: G.WebM.gaFinish(ga), got: got, errs: [] }; });
  }

  function revoke(kind) {
    var x = toks[kind || "gsc"];
    if (x && window.google && google.accounts && google.accounts.oauth2) try { google.accounts.oauth2.revoke(x.t, function () { }); } catch (e) { }
    delete toks[kind || "gsc"];
  }
  function preload() { return load().catch(function () { }); }
  /* 14/12/2026: SEO A–Z đợt 1a — kéo từng kỳ (lưới 28 ngày) theo truy vấn và theo trang; onPeriod(kỳ, kết quả | null, lỗi) lưu ngay sau mỗi kỳ.
     Lỗi một kỳ thì sang kỳ sau; hết phiên / 401 / 403 thì dừng. */
  var ROW_CAP = 25000;
  function rankPull(site, periods, onPeriod) {
    var row = function (r) { return { k: r.keys[0], c: r.clicks, i: r.impressions, p: r.position }; }, stop = false;
    return seq(periods, function (p) {
      if (stop) return;
      var out = { start: p.start, end: p.end };
      return query(site, p.start, p.end, ["query"], ROW_CAP).then(function (q) { out.queries = q.map(row); out.truncated = q.length >= ROW_CAP; return query(site, p.start, p.end, ["page"], ROW_CAP); })
        .then(function (pg) { out.pages = pg.map(row); out.truncated = out.truncated || pg.length >= ROW_CAP; return onPeriod(p, out, null); },
          function (e) { if (!ready("gsc") || e.status === 401 || e.status === 403) stop = true; return onPeriod(p, null, e); });
    });
  }
  /* 14/12/2026: SEO A–Z 1d — truy vấn × trang theo kỳ (cho gợi ý trang mục tiêu); app chỉ giữ dòng của từ khóa Đang theo dõi */
  function pairPull(site, periods, onPeriod) {
    var stop = false;
    return seq(periods, function (p) {
      if (stop) return;
      return query(site, p.start, p.end, ["query", "page"], ROW_CAP).then(function (r) {
        return onPeriod(p, { start: p.start, end: p.end, truncated: r.length >= ROW_CAP, pairs: r.map(function (x) { return { q: x.keys[0], u: x.keys[1], c: x.clicks, i: x.impressions, p: x.position }; }) }, null);
      }, function (e) { if (!ready("gsc") || e.status === 401 || e.status === 403) stop = true; return onPeriod(p, null, e); });
    });
  }
  /* 14/12/2026: SEO A–Z 1e — GA4 trang đích × kênh Organic Search theo kỳ lưới 28 ngày → kho seo_ga4 */
  function ga4Pull(propId, periods, onPeriod) {
    var stop = false;
    return seq(periods, function (p) {
      if (stop) return;
      return call("ga", "https://analyticsdata.googleapis.com/v1beta/" + propId + ":runReport", {
        dateRanges: [{ startDate: p.start, endDate: p.end }], dimensions: [{ name: "landingPage" }], metrics: [{ name: "sessions" }, { name: "engagedSessions" }, { name: "keyEvents" }], limit: ROW_CAP,
        dimensionFilter: { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { matchType: "EXACT", value: "Organic Search" } } }
      }).then(function (r) {
        var rows = (r.rows || []).map(function (x) { var m = x.metricValues.map(function (v) { return +v.value || 0; }); return { k: x.dimensionValues[0].value, s: m[0], g: m[1], e: m[2] }; });
        return onPeriod(p, { start: p.start, end: p.end, truncated: rows.length >= ROW_CAP, pages: rows }, null);
      }, function (e) { if (!ready("ga") || e.status === 401 || e.status === 403) stop = true; return onPeriod(p, null, e); });
    });
  }
  G.GSC = { raw: raw, ga4Pull: ga4Pull, pairPull: pairPull, preload: preload, connect: connect, ready: ready, sites: sites, pull: pull, rankPull: rankPull, ROW_CAP: ROW_CAP, gaProps: gaProps, gaPull: gaPull, revoke: revoke, trendPull: trendPull, trendStop: function () { trStop = true; } };
})();
