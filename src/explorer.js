/* Crawled Pages + Liên kết nội bộ (01/12/2026) — logic thuần, không giao diện.
   Dữ liệu vào: các dòng crawl_pages (GEO.Crawler.rows()). Chỉ đọc, không ghi, không đổi kết quả audit.
   - outline(heads): kiểm tra dàn ý H1–H4 (thiếu H1, nhiều H1, H1 lặp y hệt, nhảy cấp, tiêu đề trống, quá dài).
   - pageIssues(row): danh sách vấn đề của một trang (lỗi tải, chuyển hướng, noindex, title, H1, dàn ý, schema).
   - linkGraph(rows, root): số link vào/ra từng trang, trang mồ côi, link hỏng, anchor chung chung. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var LONG = 70;
  var VAGUE = /^(xem thêm|tại đây|click here|here|read more|chi tiết|xem chi tiết|xem ngay|bấm vào đây|link)$/i;

  /* 02/12/2026: cùng quy tắc với crawler dupKey — /collections/x/products/y → /products/y, bỏ tham số theo dõi và ?variant, sắp xếp tham số */
  var TRACK = /^(utm_[a-z]+|fbclid|gclid|gbraid|wbraid|msclkid|zarsrc|_ga|ref|mc_[a-z]+|variant)$/i;
  function key(u) { try { var x = new URL(u), path = x.pathname.replace(/\/collections\/[^\/]+\/products\//i, "/products/").replace(/\/+$/, "") || "/", ps = [];
    x.searchParams.forEach(function (v, k) { if (!TRACK.test(k)) ps.push(k + "=" + v); }); ps.sort();
    return x.hostname.replace(/^www\./, "").toLowerCase() + path + (ps.length ? "?" + ps.join("&") : ""); } catch (e) { return String(u || ""); } }
  function words(s) { return String(s || "").trim().split(/\s+/).filter(Boolean).length; }

  /* heads: [[cấp, chữ], …] → { items:[{lv,text,chars,words,res:"ok"|"warn"|"err",why:[]}], counts:{1..4}, warns:[{lv:"warn"|"err",text}] } */
  function outline(heads) {
    heads = heads || [];
    var items = [], counts = { 1: 0, 2: 0, 3: 0, 4: 0 }, warns = [], prev = 1, skips = 0, empty = 0, long = 0;
    heads.forEach(function (h) {
      var lv = h[0], t = String(h[1] || "").trim(), it = { lv: lv, text: t, chars: t.length, words: words(t), res: "ok", why: [] };
      counts[lv] = (counts[lv] || 0) + 1;
      if (!t) { it.res = "err"; it.why.push("Tiêu đề trống"); empty++; }
      if (lv > prev + 1) { it.res = "err"; it.why.push("Nhảy cấp: H" + prev + " → H" + lv + " (thiếu H" + (prev + 1) + ")"); skips++; }
      if (t.length > LONG) { if (it.res === "ok") it.res = "warn"; it.why.push("Dài " + t.length + " ký tự (nên ≤ " + LONG + ")"); long++; }
      prev = lv; items.push(it);
    });
    var h1 = items.filter(function (i) { return i.lv === 1; });
    if (!h1.length && items.length) warns.push({ lv: "err", text: "Không có H1 — mỗi trang nên có đúng một H1." });
    if (h1.length > 1) {
      var same = h1.every(function (i) { return i.text.toLowerCase() === h1[0].text.toLowerCase(); });
      warns.push({ lv: "warn", text: h1.length + " thẻ H1 — trang nên có đúng một." + (same ? " Các H1 giống hệt nhau: thường do giao diện (theme) lặp tiêu đề cho bản điện thoại và máy tính, sửa một lần trong theme." : " Các H1 khác nhau: giữ H1 chính, đổi các H1 còn lại thành H2.") });
      h1.forEach(function (i) { if (i.res === "ok") i.res = "warn"; i.why.push("Trang có " + h1.length + " H1"); });
    }
    if (skips) warns.push({ lv: "err", text: skips + " chỗ nhảy cấp tiêu đề — tiêu đề con nằm sâu hơn mà thiếu cấp cha (ví dụ H2 → H4)." });
    if (empty) warns.push({ lv: "err", text: empty + " tiêu đề trống." });
    if (long) warns.push({ lv: "warn", text: long + " tiêu đề dài hơn " + LONG + " ký tự." });
    return { items: items, counts: counts, warns: warns };
  }

  /* Vấn đề của một trang: [{k, lv:"err"|"warn", text}] */
  var ISSUE = { load: "Lỗi tải", redirect: "Chuyển hướng", noindex: "Noindex", notitle: "Thiếu title", noh1: "Thiếu H1", multih1: "Nhiều H1", skip: "Nhảy cấp tiêu đề", ld: "Schema lỗi", thin: "Ít chữ", nodesc: "Thiếu mô tả", duptitle: "Title trùng", dupdesc: "Mô tả trùng" };
  function pageIssues(r) {
    var p = r.result || {}, out = [];
    function add(k, lv, t) { out.push({ k: k, lv: lv, text: t || ISSUE[k] }); }
    if (r.state === "blocked" || p.blocked) { add("load", "warn", "Bị robots.txt chặn"); return out; }
    if (r.state === "error" || p.error) { add("load", "warn", "Không tải được lúc quét (" + (p.error || "lỗi kết nối") + ") — cần quét lại để chắc"); return out; }
    var code = p.finalStatus || p.status;
    if (code >= 400) { var soft = code >= 500 || [401, 403, 408, 429].indexOf(code) >= 0; add("load", soft ? "warn" : "err", "Mã " + code + (soft ? " — có thể do website chặn hoặc lỗi tạm lúc quét, cần kiểm tra lại" : "")); return out; }
    if (p.hops > 0) add("redirect", "warn", "Chuyển hướng " + p.hops + " bước → " + (p.finalUrl || ""));
    if (p.title === undefined) return out; /* không phải HTML */
    if (p.noindex) add("noindex", "warn");
    if (!p.title) add("notitle", "err");
    if (p.h1 === 0) add("noh1", "err"); else if (p.h1 > 1) add("multih1", "warn", p.h1 + " thẻ H1");
    if (p.heads) { var o = outline(p.heads); if (o.items.some(function (i) { return /Nhảy cấp/.test(i.why.join(" ")); })) add("skip", "err"); }
    if (p.ldErrors) add("ld", "err", p.ldErrors + " khối JSON-LD lỗi cú pháp");
    if (p.words !== undefined && p.words < 150 && !p.noindex) add("thin", "warn", p.words + " từ");
    return out;
  }

  /* Đồ thị liên kết nội bộ giữa các trang đã quét */
  function linkGraph(rows, root) {
    var byKey = {}, pages = [], rk = key(root || "");
    rows.forEach(function (r) { var k = key(r.url); byKey[k] = r; if (r.result && r.result.finalUrl) byKey[key(r.result.finalUrl)] = r; });
    /* 01/12/2026 sửa: chỉ 404, 410 và 4xx rõ ràng là link hỏng. 401/403/408/429 (website chặn hoặc giới hạn máy quét),
       5xx (lỗi tạm) và lỗi kết nối của công cụ quét → "Cần kiểm tra lại", không tính là hỏng. */
    var inl = {}, broken = [], unsure = [], vague = [];
    function verdict(t) {
      var p = t.result || {}, c = p.finalStatus || p.status;
      if (t.state === "blocked" || p.blocked) return null;
      if (c >= 400 && c < 500 && [401, 403, 408, 429].indexOf(c) < 0) return { k: "broken", code: c };
      if (c >= 400) return { k: "unsure", code: c, why: c >= 500 ? "Máy chủ lỗi lúc quét (có thể tạm thời)" : c === 429 ? "Website giới hạn tốc độ máy quét" : c === 408 ? "Hết thời gian chờ" : "Website chặn máy quét hoặc cần đăng nhập" };
      if (t.state === "error" || p.error) return { k: "unsure", code: "lỗi", why: "Không tải được lúc quét: " + (p.error || "lỗi kết nối") };
      return null;
    }
    rows.forEach(function (r) {
      var p = r.result; if (r.state !== "done" || !p || p.title === undefined) return;
      var src = key(p.finalUrl || r.url), seen = {};
      (p.links || []).forEach(function (u) {
        var k = key(u); if (k === src || seen[k]) return; seen[k] = 1;
        (inl[k] = inl[k] || []).push(r.url);
        var t = byKey[k], v = t ? verdict(t) : null;
        if (v) (v.k === "broken" ? broken : unsure).push({ from: r.url, to: t.url, code: v.code, why: v.why || "" });
      });
      (p.linkTexts || []).forEach(function (l) { if (VAGUE.test(String(l[1] || "").trim())) vague.push({ from: r.url, to: l[0], text: l[1] }); });
    });
    rows.forEach(function (r) {
      var p = r.result; if (r.state !== "done" || !p || p.title === undefined || (p.finalStatus || p.status) !== 200) return;
      var k = key(p.finalUrl || r.url), ins = (inl[k] || []).concat(k !== key(r.url) ? inl[key(r.url)] || [] : []);
      var uniq = Array.from(new Set(ins)); /* 02/12/2026: bỏ indexOf lồng nhau (chậm với trang có nhiều link vào) */
      pages.push({ url: r.url, title: p.title || "", inN: uniq.length, from: uniq.slice(0, 50), outN: (p.links || []).length, depth: r.depth, inSitemap: !!r.inSitemap, isRoot: k === rk, noindex: !!p.noindex });
    });
    var orphans = pages.filter(function (p) { return !p.isRoot && p.inN === 0; });
    var weak = pages.filter(function (p) { return !p.isRoot && p.inN > 0 && p.inN <= 2; });
    return { pages: pages, orphans: orphans, weak: weak, broken: broken, unsure: unsure, vague: vague, hasAnchors: rows.some(function (r) { return r.result && r.result.linkTexts; }) };
  }

  GEO.Explorer = { outline: outline, pageIssues: pageIssues, linkGraph: linkGraph, ISSUE: ISSUE, key: key, LONG: LONG };
})();
