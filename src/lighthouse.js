/* Nhập kết quả Lighthouse (17/11/2026, lh-import-1.0)
   Nhận: file .json lưu từ Lighthouse (DevTools › ⋮ › Save as JSON), nội dung copy(__LIGHTHOUSE_MOBILE_JSON__)
   trên pagespeed.web.dev, hoặc phản hồi PageSpeed Insights API (có lighthouseResult).
   Chỉ đọc trên máy, không gửi đi đâu. Số đo là ĐO THỬ (lab), không thay dữ liệu thực tế CrUX. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var CATS = [["performance", "Hiệu suất"], ["accessibility", "Hỗ trợ tiếp cận"], ["best-practices", "Thực hành tốt"], ["seo", "SEO"]];
  var METRICS = [
    ["largest-contentful-paint", "LCP", "ms"], ["first-contentful-paint", "FCP", "ms"], ["total-blocking-time", "TBT", "ms"],
    ["cumulative-layout-shift", "CLS", "cls"], ["speed-index", "Speed Index", "ms"], ["server-response-time", "Phản hồi máy chủ", "ms"]
  ];
  /* Tên tiếng Việt cho các mục hay gặp; mục khác giữ tiêu đề gốc của Lighthouse */
  var VI = {
    "render-blocking-resources": ["Bỏ tài nguyên chặn hiển thị", "Hoãn hoặc gộp CSS/JS nằm ở đầu trang để nội dung hiện sớm hơn."],
    "unused-javascript": ["Giảm JavaScript không dùng", "Bỏ thư viện, plugin không cần; chỉ tải mã ở trang cần dùng."],
    "unused-css-rules": ["Giảm CSS không dùng", "Bỏ CSS thừa của theme hoặc plugin."],
    "unminified-javascript": ["Nén (minify) JavaScript", "Bật nén JS trong plugin tối ưu hoặc khi build."],
    "unminified-css": ["Nén (minify) CSS", "Bật nén CSS trong plugin tối ưu."],
    "modern-image-formats": ["Dùng định dạng ảnh mới (WebP, AVIF)", "Chuyển ảnh JPG/PNG sang WebP hoặc AVIF."],
    "uses-optimized-images": ["Nén ảnh hiệu quả hơn", "Giảm dung lượng ảnh, giữ chất lượng chấp nhận được."],
    "uses-responsive-images": ["Dùng ảnh đúng kích thước", "Không tải ảnh lớn hơn khung hiển thị; dùng srcset."],
    "offscreen-images": ["Tải chậm ảnh ngoài màn hình", "Thêm loading=\"lazy\" cho ảnh phía dưới trang."],
    "efficient-animated-content": ["Dùng video thay ảnh GIF động", "Chuyển GIF sang MP4/WebM."],
    "uses-text-compression": ["Bật nén văn bản (gzip, brotli)", "Bật nén trên máy chủ hoặc CDN."],
    "uses-long-cache-ttl": ["Lưu bộ nhớ đệm lâu hơn cho tài nguyên tĩnh", "Đặt Cache-Control dài cho ảnh, CSS, JS."],
    "server-response-time": ["Giảm thời gian phản hồi máy chủ (TTFB)", "Dùng bộ nhớ đệm trang, nâng hosting, dùng CDN."],
    "redirects": ["Tránh chuyển hướng nhiều lần", "Liên kết thẳng tới địa chỉ cuối cùng."],
    "uses-rel-preconnect": ["Kết nối sớm tới tên miền cần thiết", "Thêm preconnect cho font, CDN quan trọng."],
    "prioritize-lcp-image": ["Ưu tiên tải ảnh LCP", "Thêm fetchpriority=\"high\", không lazy-load ảnh đầu trang."],
    "lcp-lazy-loaded": ["Ảnh LCP không được lazy-load", "Bỏ loading=\"lazy\" ở ảnh lớn đầu trang."],
    "third-party-summary": ["Giảm mã của bên thứ ba", "Xem lại chat, pixel, widget nhúng; tải sau khi trang hiện."],
    "mainthread-work-breakdown": ["Giảm công việc trên luồng chính", "Bớt JS nặng, chia nhỏ tác vụ."],
    "bootup-time": ["Giảm thời gian chạy JavaScript", "Bớt hoặc hoãn script không cần ngay."],
    "dom-size": ["Giảm số phần tử trang (DOM)", "Bớt khối lồng nhau, menu, slider quá lớn."],
    "font-display": ["Chữ hiện ngay khi font đang tải", "Đặt font-display: swap."],
    "total-byte-weight": ["Giảm tổng dung lượng trang", "Nén ảnh, bỏ tài nguyên thừa."],
    "legacy-javascript": ["Bỏ mã JavaScript kiểu cũ", "Không cần polyfill cho trình duyệt cũ."],
    "duplicated-javascript": ["Bỏ JavaScript bị trùng", "Gộp thư viện tải nhiều lần."],
    "unsized-images": ["Ghi rõ kích thước ảnh", "Thêm width và height để trang không bị nhảy (CLS)."],
    "layout-shifts": ["Tránh bố cục bị dịch chuyển", "Đặt chỗ trước cho ảnh, quảng cáo, banner."],
    "largest-contentful-paint-element": ["Phần tử LCP", "Xem phần tử lớn nhất đầu trang để tối ưu."],
    "long-tasks": ["Tránh tác vụ dài trên luồng chính", "Chia nhỏ JavaScript nặng."]
  };
  function fail(msg) { var e = new Error(msg); e.userMessage = msg; return e; }
  /* Đọc chuỗi dán hoặc nội dung file → lhr */
  function toLhr(text) {
    var s = String(text || "").trim();
    if (!s) throw fail("Chưa có nội dung. Hãy chọn file .json hoặc dán kết quả.");
    s = s.replace(/^\uFEFF/, "");
    var j; try { j = JSON.parse(s); } catch (e) { throw fail("Nội dung không phải JSON hợp lệ. Hãy dán đủ toàn bộ (từ dấu { đầu tiên tới dấu } cuối cùng)."); }
    if (j && j.lighthouseResult) j = j.lighthouseResult;
    if (!j || !j.audits || !j.categories || !j.lighthouseVersion) throw fail("Đây không phải kết quả Lighthouse (thiếu audits/categories). Hãy lưu bằng “Save as JSON” hoặc lệnh copy(__LIGHTHOUSE_MOBILE_JSON__).");
    return j;
  }
  function rate(a) { if (!a || a.score == null) return "na"; return a.score >= 0.9 ? "good" : a.score >= 0.5 ? "avg" : "poor"; }
  function fmtMetric(a, unit) {
    if (!a || a.numericValue == null) return "—";
    if (unit === "cls") return a.numericValue.toFixed(3).replace(".", ",");
    var v = a.numericValue;
    return v >= 1000 ? (v / 1000).toFixed(1).replace(".", ",") + " giây" : Math.round(v) + " ms";
  }
  function summarize(lhr) {
    var A = lhr.audits, cs = lhr.configSettings || {};
    var url = lhr.finalDisplayedUrl || lhr.finalUrl || lhr.mainDocumentUrl || lhr.requestedUrl || "";
    var scores = {}; CATS.forEach(function (c) { var x = lhr.categories[c[0]]; scores[c[0]] = x && x.score != null ? Math.round(x.score * 100) : null; });
    var metrics = METRICS.map(function (m) { var a = A[m[0]]; return { id: m[0], name: m[1], value: a && a.numericValue != null ? a.numericValue : null, text: fmtMetric(a, m[2]), rate: rate(a) }; });
    var opps = Object.keys(A).map(function (k) { return A[k]; }).filter(function (a) {
      if (!a || a.score == null || a.score >= 0.9 || a.scoreDisplayMode === "notApplicable" || a.scoreDisplayMode === "informative" || a.scoreDisplayMode === "manual") return false;
      var d = a.details || {}; return d.type === "opportunity" || (d.overallSavingsMs > 0) || (a.metricSavings && Object.keys(a.metricSavings).some(function (k) { return a.metricSavings[k] > 0; })) || !!VI[a.id];
    }).map(function (a) {
      var d = a.details || {}, ms = d.overallSavingsMs || (a.metricSavings && (a.metricSavings.LCP || a.metricSavings.FCP || a.metricSavings.TBT)) || 0, kb = d.overallSavingsBytes ? Math.round(d.overallSavingsBytes / 1024) : 0, vi = VI[a.id];
      return { id: a.id, title: vi ? vi[0] : a.title, fix: vi ? vi[1] : "", saveMs: Math.round(ms || 0), saveKb: kb, display: a.displayValue || "", rate: rate(a) };
    }).sort(function (x, y) { return (y.saveMs - x.saveMs) || (y.saveKb - x.saveKb); }).slice(0, 15);
    /* Chế độ đo: chỉ "navigation" (Điều hướng / Tải trang) mới có điểm và chỉ số tải trang đúng nghĩa.
       timespan (Khoảng thời gian) và snapshot (Bản tổng quan nhanh) chấm trên ít mục, điểm 100 không có ý nghĩa. */
    var mode = lhr.gatherMode || "navigation", warn = "";
    if (mode !== "navigation") {
      warn = (mode === "timespan" ? "File đo ở chế độ “Khoảng thời gian” (Timespan)" : "File đo ở chế độ “Bản tổng quan nhanh” (Snapshot)") +
        ": không đo tải trang nên không có LCP, FCP, Speed Index và điểm không phản ánh tốc độ. Hãy đo lại: tab Lighthouse › Chế độ chọn “Điều hướng” (Navigation) › Analyze page load.";
      Object.keys(scores).forEach(function (k) { scores[k] = null; });
      metrics.forEach(function (m) { m.value = null; m.text = "—"; m.rate = "na"; });
    }
    return { url: url, at: lhr.fetchTime || new Date().toISOString(), device: cs.formFactor === "desktop" || cs.emulatedFormFactor === "desktop" ? "desktop" : "mobile",
      version: lhr.lighthouseVersion, mode: mode, warn: warn, scores: scores, metrics: metrics, opps: opps };
  }
  function parse(text) { var lhr = toLhr(text); return { lhr: lhr, sum: summarize(lhr) }; }
  /* Khóa so sánh: cùng trang (bỏ dấu / cuối, #) và cùng thiết bị */
  function key(sum) { return String(sum.url || "").replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase() + "|" + sum.device; }
  GEO.LH = { parse: parse, toLhr: toLhr, summarize: summarize, key: key, CATS: CATS, ALGO: "lh-import-1.0" };
})();
