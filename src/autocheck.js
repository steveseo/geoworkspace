/* Kiểm tra tự động bằng Google PageSpeed Insights (Lighthouse + dữ liệu thực tế CrUX).
   Chạy thẳng trong trình duyệt, không cần máy chủ. Kết quả chỉ là GỢI Ý kèm bằng chứng;
   người dùng chọn mục nào áp dụng. Không tự đổi kết luận khi chưa được người dùng đồng ý. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

  /* Ánh xạ audit Lighthouse -> tiêu chí. scope ghi rõ kiểm tra cho 1 URL. */
  var LH = [
    { code: "CRW-01", ids: ["robots-txt"], what: "robots.txt hợp lệ (Lighthouse chỉ kiểm tra cú pháp, chưa kiểm tra có chặn nhầm trang quan trọng không)", partialPass: true },
    { code: "CRW-02", ids: ["is-crawlable"], what: "Trang không bị chặn lập chỉ mục (noindex, X-Robots-Tag, robots.txt)" },
    { code: "CRW-04", ids: ["http-status-code"], what: "Trang trả mã trạng thái thành công" },
    { code: "CRW-07", ids: ["canonical"], what: "Thẻ canonical hợp lệ" },
    { code: "ACC-03", ids: ["image-alt"], what: "Ảnh có thuộc tính alt (chưa kiểm tra thông tin nằm trong ảnh hay PDF)", partialPass: true },
    { code: "ACC-04", ids: ["viewport"], what: "Có thẻ viewport cho di động (chưa so sánh nội dung di động và máy tính)", partialPass: true },
    { code: "ACC-05", ids: ["is-on-https"], what: "Trang dùng HTTPS, không lẫn tài nguyên HTTP" },
    { code: "STR-02", ids: ["document-title", "meta-description"], what: "Có thẻ title và meta description (chưa kiểm tra trùng lặp giữa các trang)", partialPass: true },
    { code: "LNK-02", ids: ["link-text"], what: "Văn bản liên kết có mô tả" },
    { code: "LNK-03", ids: ["crawlable-anchors"], what: "Liên kết thu thập được (thẻ a có href)" }
  ];
  /* Core Web Vitals, dữ liệu thực tế phân vị 75 */
  var CWV = [
    { code: "PRF-01", key: "LARGEST_CONTENTFUL_PAINT_MS", name: "LCP", fmt: function (v) { return (v / 1000).toFixed(1).replace(".", ",") + " giây"; }, good: function (v) { return v <= 2500; } },
    { code: "PRF-02", key: "INTERACTION_TO_NEXT_PAINT", name: "INP", fmt: function (v) { return v + " ms"; }, good: function (v) { return v <= 200; } },
    { code: "PRF-03", key: "CUMULATIVE_LAYOUT_SHIFT_SCORE", name: "CLS", fmt: function (v) { return (v / 100).toFixed(2).replace(".", ","); }, good: function (v) { return v / 100 <= 0.1; } }
  ];

  function run(url, strategy, key) {
    var q = ENDPOINT + "?url=" + encodeURIComponent(url) + "&strategy=" + strategy + "&category=PERFORMANCE&category=SEO&category=BEST_PRACTICES&category=ACCESSIBILITY&locale=vi" + (key ? "&key=" + encodeURIComponent(key) : "");
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 120000) : null;
    if (window.GEO.hostBlocked && window.GEO.hostBlocked(url)) return new Promise(function (ok, no) { setTimeout(function () { clearTimeout(timer); no(Object.assign(new Error("NETWORK"), { userMessage: "PageSpeed Insights không phản hồi. Thử lại sau." })); }, 4000); });
    return fetch(q, ctrl ? { signal: ctrl.signal } : {}).then(function (r) {
      clearTimeout(timer);
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || j.error) {
          var msg = (j.error && j.error.message) || ("HTTP " + r.status);
          var e = new Error(msg); e.status = r.status; e.userMessage = explain(r.status, msg); throw e;
        }
        return j;
      });
    }, function (e) {
      clearTimeout(timer);
      var er = new Error("NETWORK"); er.userMessage = e && e.name === "AbortError" ? "Quá 2 phút chưa có kết quả. Thử lại sau." : "Không kết nối được tới Google PageSpeed Insights. Kiểm tra mạng rồi thử lại."; throw er;
    });
  }
  function explain(status, msg) {
    if (status === 429 || /quota/i.test(msg)) return "Đã hết lượt gọi. Hãy nhập API key của bạn rồi thử lại.";
    if (status === 400 && /key/i.test(msg)) return "API key không hợp lệ. Kiểm tra lại key.";
    if (status === 403) return "API key chưa bật PageSpeed Insights API hoặc bị giới hạn. Kiểm tra cài đặt key.";
    if (status === 400 || status === 500) return "Google không tải được trang này (" + msg + "). Kiểm tra URL có mở được công khai không.";
    return "Lỗi từ PageSpeed Insights: " + msg;
  }

  /* Chuyển kết quả thành gợi ý cho từng tiêu chí */
  function suggest(j, url, strategy) {
    var a = (j.lighthouseResult && j.lighthouseResult.audits) || {}, at = (j.analysisUTCTimestamp || new Date().toISOString()).slice(0, 10);
    var report = "https://pagespeed.web.dev/analysis?url=" + encodeURIComponent(url) + "&form_factor=" + strategy;
    var device = strategy === "mobile" ? "di động" : "máy tính";
    var out = [];
    LH.forEach(function (m) {
      var parts = m.ids.map(function (id) { return a[id]; }).filter(Boolean);
      if (!parts.length) return;
      var na = parts.every(function (x) { return x.scoreDisplayMode === "notApplicable" || x.score === null; });
      var fail = parts.some(function (x) { return x.score === 0; });
      var detail = parts.map(function (x) { return (x.score === 1 ? "Đạt: " : x.score === 0 ? "Không đạt: " : "Không áp dụng: ") + x.title; }).join(" | ");
      /* Lighthouse chỉ kiểm tra một phần tiêu chí: không gợi ý Pass, để người dùng tự kết luận; Fail thì vẫn là Fail */
      var status = na ? null : fail ? "fail" : (m.partialPass ? null : "pass");
      out.push({ code: m.code, src: "psi", result: na ? "na" : fail ? "fail" : "pass", status: status, what: m.what, detail: detail,
        evidence: { title: "PageSpeed Insights (Lighthouse, " + device + "): " + m.ids.join(", "), source_type: "tool", url: report, reference: "", observed_at: at,
          content: "URL kiểm tra: " + url + ". " + detail + ". Phạm vi: 1 URL." + (m.partialPass && !fail ? " Lighthouse chỉ kiểm tra một phần tiêu chí này." : ""), evidence_class: "direct", verification_status: "verified", scope: "single_url", valid_until: null } });
    });
    var le = j.loadingExperience || {}, ol = j.originLoadingExperience || {};
    var src = le.metrics && !le.origin_fallback ? le : ol.metrics ? ol : null;
    var scopeTxt = src === le ? "URL này" : "toàn bộ tên miền (origin)";
    CWV.forEach(function (m) {
      var met = src && src.metrics && src.metrics[m.key];
      if (!met || met.percentile == null) {
        out.push({ code: m.code, result: "nodata", status: null, what: m.name + " ở mức Tốt (dữ liệu thực tế)", detail: "Chưa có dữ liệu thực tế từ người dùng Chrome (CrUX) cho trang này. Số đo phòng thí nghiệm không thay cho dữ liệu thực tế.", evidence: null });
        return;
      }
      var g = m.good(met.percentile);
      out.push({ code: m.code, src: "psi", result: g ? "pass" : "fail", status: g ? "pass" : "fail", what: m.name + " ở mức Tốt (dữ liệu thực tế p75)", detail: m.name + " p75 = " + m.fmt(met.percentile) + " (" + scopeTxt + ", " + device + ")",
        evidence: { title: "PageSpeed Insights (CrUX, " + device + "): " + m.name, source_type: "tool", url: report, reference: "", observed_at: at,
          content: m.name + " phân vị 75 = " + m.fmt(met.percentile) + ", dữ liệu thực tế 28 ngày của " + scopeTxt + ". URL: " + url + ".", evidence_class: src === le ? "direct" : "indirect", verification_status: "verified", scope: src === le ? "single_url" : "origin", valid_until: null } });
    });
    return out;
  }
  /* ---------- Gợi ý từ kết quả phân tích trang chủ (dữ liệu do analyzer.js tạo; /scan của máy quét đã bỏ ở bản 1.3) ---------- */
  function scannerSuggest(j) {
    var c = j.checks || {}, at = (j.scannedAt || new Date().toISOString()).slice(0, 10), out = [];
    function add(code, result, status, detail, scope, cls) {
      out.push({ code: code, result: result, status: status, detail: detail, src: "scanner",
        evidence: { title: "Máy quét GEO: " + code, source_type: "tool", url: j.url, reference: "", observed_at: at, content: detail + " (URL quét: " + j.url + ")", evidence_class: cls || "direct", verification_status: "verified", scope: scope || "single_url", valid_until: null } });
    }
    if (j.blocked) return [{ code: "CRW-01", result: "info", status: null, detail: j.error, evidence: null }];
    var rb = c.robots;
    if (rb) {
      var star = rb.bots.filter(function (b) { return b.bot === "Googlebot"; })[0];
      if (!rb.found) add("CRW-01", "info", null, "Không có robots.txt (HTTP " + rb.status + "): mọi bot được phép thu thập.", "site");
      else if (star && !star.rootAllowed) add("CRW-01", "fail", "fail", "robots.txt chặn Googlebot ở trang chủ (Disallow: /).", "site");
      else add("CRW-01", "pass", null, "robots.txt truy cập được (HTTP 200), không chặn trang chủ với Googlebot. Chưa kiểm tra từng trang quan trọng.", "site");
      var sb = rb.bots.filter(function (b) { return b.type === "search"; }), blocked = sb.filter(function (b) { return !b.rootAllowed; });
      add("CRW-05", blocked.length ? "fail" : "pass", blocked.length ? "fail" : "pass", blocked.length ? "robots.txt chặn bot tìm kiếm: " + blocked.map(function (b) { return b.bot; }).join(", ") + "." : "Không chặn " + sb.map(function (b) { return b.bot; }).join(", ") + " ở trang chủ.", "site");
      var tb = rb.bots.filter(function (b) { return b.type === "training"; });
      add("CRW-06", "info", null, "Bot huấn luyện: " + tb.map(function (b) { return b.bot + (b.rootAllowed ? " được phép" : " bị chặn"); }).join("; ") + ". Cần đối chiếu với chính sách bạn đã chọn.", "site");
    }
    var sm = c.sitemap;
    if (sm) {
      if (!sm.xml || !sm.urls) add("CRW-03", "fail", "fail", "Không tìm thấy sitemap XML hợp lệ tại " + sm.url + (sm.declared ? "" : " (robots.txt không khai báo sitemap)") + ".", "site");
      else {
        var bad = sm.sample.filter(function (x) { return x.status !== 200; });
        add("CRW-03", bad.length ? "fail" : "pass", bad.length ? "partial" : (sm.declared ? "pass" : "partial"), "Sitemap " + sm.url + (sm.isIndex ? " (sitemap index)" : "") + ": " + sm.urls + " URL; " + (sm.declared ? "đã khai trong robots.txt" : "chưa khai trong robots.txt") + (sm.sample.length ? "; kiểm tra " + sm.sample.length + " URL đầu: " + (bad.length ? bad.map(function (x) { return x.url + " → " + x.status; }).join(", ") : "đều trả 200") : "") + ".", "site");
      }
    }
    var rd = c.redirects;
    if (rd) add("CRW-04", rd.finalStatus === 200 && rd.hops <= 1 ? "pass" : "fail", rd.finalStatus === 200 && rd.hops <= 1 ? "pass" : "fail", "Chuỗi: " + rd.chain.map(function (x) { return x.status || "lỗi"; }).join(" → ") + " (" + rd.hops + " bước chuyển hướng).");
    var pg = c.page;
    if (pg) {
      var noidx = /noindex/i.test((pg.robotsMeta || "") + " " + (pg.xRobots || ""));
      add("CRW-02", noidx ? "fail" : "pass", noidx ? "fail" : "pass", noidx ? "Trang có noindex (" + [pg.robotsMeta, pg.xRobots].filter(Boolean).join("; ") + ")." : "Không có noindex trong thẻ meta robots và header X-Robots-Tag.");
      add("CRW-07", "info", null, pg.canonical ? "Canonical: " + pg.canonical : "Trang không có thẻ canonical.");
      add("ACC-05", pg.https ? "pass" : "fail", pg.https ? "pass" : "fail", pg.https ? "Trang tải qua HTTPS." : "Trang tải qua HTTP, không có HTTPS.");
      add("ACC-01", "info", null, "HTML trả về có khoảng " + pg.words + " từ hiển thị, " + pg.h1 + " thẻ H1 (trước khi chạy JavaScript). Hãy so với trang bạn thấy trên trình duyệt.");
      add("STR-01", pg.h1 ? "info" : "fail", pg.h1 ? null : "fail", pg.h1 ? "Có " + pg.h1 + " thẻ H1." : "Trang không có thẻ H1.");
      add("STR-02", pg.title && pg.description ? "info" : "fail", pg.title && pg.description ? null : "fail", "Title: " + (pg.title || "(thiếu)") + " | Meta description: " + (pg.description || "(thiếu)") + ". Chưa kiểm tra trùng giữa các trang.");
      if (pg.ldErrors.length) add("SD-01", "fail", "fail", pg.ldErrors.join("; ") + ".");
      else add("SD-01", "info", null, pg.ldCount ? pg.ldCount + " khối JSON-LD đúng cú pháp (" + pg.ldTypes.join(", ") + "). Chưa kiểm tra theo quy tắc của Google; dùng Rich Results Test." : "Trang không có JSON-LD.");
      add("LNK-03", pg.jsLinks.length ? "fail" : "pass", pg.jsLinks.length ? "fail" : "pass", pg.jsLinks.length ? "Có liên kết chỉ chạy bằng JavaScript: " + pg.jsLinks.join(", ") + "." : "Không thấy liên kết chỉ chạy bằng JavaScript.");
    }
    var lk = c.links;
    if (lk) {
      add("LNK-04", lk.broken.length ? "fail" : "info", lk.broken.length ? "fail" : null, lk.broken.length ? "Liên kết nội bộ hỏng: " + lk.broken.map(function (x) { return x.url + " (" + (x.status || "lỗi") + ")"; }).join(", ") + "." : "Kiểm tra " + lk.checked + "/" + lk.internal + " liên kết nội bộ ở trang chủ: không thấy liên kết hỏng.");
      if (lk.vagueAnchors) add("LNK-02", "info", null, lk.vagueAnchors + " liên kết có chữ chung chung (“xem thêm”, “tại đây”…).");
    }
    var og = c.organization;
    if (og) {
      if (!og.found) add("ORG-01", "fail", "fail", "Không tìm thấy schema Organization (hoặc kiểu con) trên trang.");
      else {
        add("ORG-01", "pass", "pass", "Có schema " + og.type + " đúng cú pháp" + (og.name ? ", name: " + og.name : "") + ". Chưa kiểm tra theo Rich Results Test.");
        var miss = [!og.name && "name", !og.url && "url", !og.logo && "logo"].filter(Boolean);
        add("ORG-02", miss.length || og.nameVisible === false ? "fail" : "info", miss.length || og.nameVisible === false ? "fail" : null, (miss.length ? "Thiếu: " + miss.join(", ") + ". " : "") + (og.nameVisible === false ? "Tên trong schema không thấy trong nội dung trang. " : og.name ? "Tên trong schema có trong nội dung trang. " : "") + (og.telLinks.length && og.telMatch === false ? "Số điện thoại schema (" + og.telephone + ") khác số tel: trên trang (" + og.telLinks.join(", ") + ")." : ""));
        add("ORG-03", og.id ? "info" : "fail", og.id ? null : "fail", og.id ? "@id: " + og.id + " (chưa kiểm tra các trang khác dùng cùng @id)." : "Organization không có @id.");
        if (og.sameAs.length) { var dead = og.sameAs.filter(function (x) { return !x.status || x.status >= 400; }); add("SOC-01", dead.length ? "fail" : "info", dead.length ? "fail" : null, dead.length ? "sameAs không mở được: " + dead.map(function (x) { return x.url + " (" + (x.status || x.note || "lỗi") + ")"; }).join(", ") + "." : og.sameAs.length + " link sameAs đều mở được; cần tự xác nhận là tài khoản chính chủ."); }
      }
    }
    return out;
  }
  /* ---------- CrUX API: tốc độ thực tế, trả kết quả ngay ---------- */
  function crux(key, url, device) {
    var ff = device === "desktop" ? "DESKTOP" : "PHONE";
    function q(body) {
      if (window.GEO.hostBlocked && window.GEO.hostBlocked(body.url || body.origin || "")) return Promise.resolve(null);
      return fetch("https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=" + encodeURIComponent(key), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.assign({ formFactor: ff }, body)) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 404) return null; if (!r.ok) { var e = new Error((j.error && j.error.message) || "HTTP " + r.status); e.userMessage = explain(r.status, e.message).replace("PageSpeed Insights API", "Chrome UX Report API").replace("PageSpeed Insights", "Chrome UX Report"); throw e; } return j.record; }); },
          function () { var e = new Error("NETWORK"); e.userMessage = "Không kết nối được Chrome UX Report API."; throw e; });
    }
    if (!key) return Promise.reject(Object.assign(new Error("NOKEY"), { userMessage: "Hãy nhập API key (cùng key với PageSpeed; cần bật thêm “Chrome UX Report API” trong Google Cloud)." }));
    var origin = new URL(url).origin;
    return Promise.all([q({ url: url }), q({ origin: origin })]).then(function (r) {
      var rec = r[0] || r[1], lvl = r[0] ? "URL này" : "toàn bộ tên miền (origin)", at = new Date().toISOString().slice(0, 10);
      var M = [["PRF-01", "largest_contentful_paint", "LCP", function (v) { return v <= 2500; }, function (v) { return (v / 1000).toFixed(1).replace(".", ",") + " giây"; }],
        ["PRF-02", "interaction_to_next_paint", "INP", function (v) { return v <= 200; }, function (v) { return v + " ms"; }],
        ["PRF-03", "cumulative_layout_shift", "CLS", function (v) { return v <= 0.1; }, function (v) { return String(v).replace(".", ","); }]];
      return M.map(function (m) {
        var met = rec && rec.metrics && rec.metrics[m[1]], v = met && met.percentiles ? Number(met.percentiles.p75) : null;
        if (v == null || isNaN(v)) return { code: m[0], result: "nodata", status: null, detail: "Chưa có dữ liệu thực tế (CrUX) cho trang hay tên miền này; website có thể chưa đủ lượt truy cập từ Chrome.", evidence: null, src: "crux" };
        var g = m[3](v);
        return { code: m[0], result: g ? "pass" : "fail", status: g ? "pass" : "fail", src: "crux", detail: m[2] + " p75 = " + m[4](v) + " (" + lvl + ", " + (ff === "PHONE" ? "di động" : "máy tính") + ", 28 ngày)",
          evidence: { title: "Chrome UX Report: " + m[2], source_type: "tool", url: "https://pagespeed.web.dev/analysis?url=" + encodeURIComponent(url), reference: "", observed_at: at,
            content: m[2] + " phân vị 75 = " + m[4](v) + ", dữ liệu thực tế 28 ngày của " + lvl + ".", evidence_class: r[0] ? "direct" : "indirect", verification_status: "verified", scope: r[0] ? "single_url" : "origin", valid_until: null } };
      });
    });
  }
  /* Kiểm tra "chắc chắn": kết quả xác định bằng quy tắc rõ ràng, không cần người phán đoán.
     Fail chắc chắn khi lỗi đo được trực tiếp; Pass chắc chắn chỉ khi phạm vi kiểm tra bằng phạm vi tiêu chí
     (robots.txt cho cả site, số đo tốc độ thực tế, hoặc quét Toàn bộ đã quét hết). */
  var DET_FAIL = ["CRW-01", "CRW-02", "CRW-04", "CRW-05", "CRW-07", "ACC-05", "STR-01", "STR-02", "SD-01", "LNK-04", "ORG-03", "PRF-01", "PRF-02", "PRF-03"];
  /* 11/12/2026: ORG-01 Pass tự ghi — tiêu chí là "trang chủ HOẶC trang Giới thiệu", thấy schema ở trang chủ là đủ (độ tin cậy theo bằng chứng 1 URL).
     ORG-01 Fail vẫn chờ duyệt vì schema có thể nằm ở trang Giới thiệu. */
  var DET_PASS = ["CRW-05", "PRF-01", "PRF-02", "PRF-03", "ORG-01",
    /* 11/12/2026 (đợt 1): d1Eval chỉ trả pass khi đủ số trang tối thiểu; INT-03, AIM-01 là bằng chứng có mặt */
    "SD-02", "PRD-02", "SVC-03", "AUT-02", "INT-03", "AIM-01"];
  DET_PASS.push("PRD-04", "BRD-03", "REL-02"); DET_FAIL.push("PRD-04", "BRD-03", "REL-02"); /* 12/12/2026 đợt 2: d2Eval chỉ trả pass/fail khi đủ ngưỡng */
  DET_FAIL.push("SD-02", "PRD-02", "SVC-03", "AUT-02", "INT-03"); /* d1Eval chỉ trả fail khi đủ ngưỡng lệch; INT-03 fail chỉ khi đã quét hết */
  function deterministic(it) {
    if (!it || !it.status || !it.evidence || it.src === "ai") return false; /* nhận định AI không bao giờ tự áp dụng */
    /* judge-1.0: bộ nhận định mức 2 tự quyết (đủ trang, tín hiệu đồng thuận, không bị hạ cấp); status là đề xuất, judge.auto mới cho tự ghi */
    if (it.src === "judge") return !!(it.judge && it.judge.auto && (it.status === "pass" || it.status === "fail"));
    if (it.status === "fail") return DET_FAIL.indexOf(it.code) >= 0;
    if (it.status === "pass") return DET_PASS.indexOf(it.code) >= 0 || it.evidence.scope === "site";
    return false;
  }
  var ALGO = { psi: "psi-1.0", crux: "crux-1.0", scanner: "scan-1.2", crawl: "crawl-1.2", lh: "lh-import-1.0", ai: "ai-prompt-1.0", judge: "judge-1.1" };
  GEO.AutoCheck = { deterministic: deterministic, ALGO: ALGO, crux: crux, run: run, suggest: suggest, scannerSuggest: scannerSuggest, codes: LH.map(function (m) { return m.code; }).concat(CWV.map(function (m) { return m.code; })), scannerCodes: ["CRW-01", "CRW-02", "CRW-03", "CRW-04", "CRW-05", "CRW-06", "CRW-07", "ACC-01", "ACC-05", "STR-01", "STR-02", "SD-01", "LNK-02", "LNK-03", "LNK-04", "ORG-01", "ORG-02", "ORG-03", "SOC-01"] };
})();
