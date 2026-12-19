/* 04/12/2026: Tìm nguồn ngoài (miễn phí, nửa tự động).
   Máy soạn truy vấn Google từ hồ sơ chuẩn -> người dùng tự mở và dán link tìm được -> máy mở từng link,
   so tên, số điện thoại, địa chỉ, link về website -> người dùng xác nhận "Đúng là mình" thì mới lưu làm nguồn.
   Không tự chấm Pass/Fail: dễ trùng tên (nhất là doanh nghiệp địa phương). */
(function () {
  var GEO = window.GEO = window.GEO || {};
  function trim(s) { return String(s == null ? "" : s).trim(); }
  function norm(s) { return GEO.Algo && GEO.Algo.normalizeVN ? GEO.Algo.normalizeVN(trim(s)) : trim(s).toLowerCase(); }
  function digits(s) { return String(s || "").replace(/\D/g, "").replace(/^84/, "0"); }
  function phones(o) { return (trim(o.phones) + "," + trim(o.hotline)).split(/[,;\/]| - /).map(digits).filter(function (p) { return p.length >= 9; }); }
  function names(o) {
    /* o.aliases: tên thường gọi do người dùng tự nhập (cách nhau dấu phẩy hoặc xuống dòng), ưu tiên trước tên trong hồ sơ */
    var out = [], seen = {};
    String(o.aliases || "").split(/[,;\n]/).concat([o.brandName, o.legalName]).forEach(function (n) { n = trim(n); var k = norm(n); if (n && !seen[k]) { seen[k] = 1; out.push(n); } });
    return out;
  }
  function orQ(list) { list = list.map(function (n) { return '"' + n + '"'; }); return list.length > 1 ? "(" + list.join(" OR ") + ")" : list[0] || ""; }
  function g(q) { return "https://www.google.com/search?q=" + encodeURIComponent(q); }
  /* Truy vấn soạn sẵn; mỗi dòng: [mục đích, truy vấn] */
  function queries(o, domain) {
    var all = names(o), legal = trim(o.legalName), n = all.filter(function (x) { return norm(x) !== norm(legal); }), out = [];
    if (!n.length) n = all;
    if (!n.length) return out;
    var main = orQ(n.slice(0, 4)), not = domain ? " -site:" + domain : "";
    out.push(["Trang ngoài nhắc tên thường gọi", main + not]);
    if (legal && n.indexOf(legal) < 0) out.push(["Theo tên pháp lý", '"' + legal + '"' + not]);
    /* giữ cách viết người dùng nhập (vd. 0965 123 456) và thêm dạng viết liền */
    (trim(o.phones) + "," + trim(o.hotline)).split(/[,;\/]| - /).map(trim).filter(function (p) { return digits(p).length >= 9; }).slice(0, 2).forEach(function (p) {
      var q = digits(p) === p ? '"' + p + '"' : '("' + p + '" OR "' + digits(p) + '")';
      out.push(["Nơi đăng số " + p + " (danh bạ, sàn, mạng xã hội)", q + not]);
    });
    if (trim(o.taxId)) out.push(["Mã số thuế (cổng đăng ký, masothue)", '"' + trim(o.taxId) + '"']);
    out.push(["Mạng xã hội", main + " (site:facebook.com OR site:youtube.com OR site:tiktok.com OR site:zalo.me OR site:linkedin.com)"]);
    out.push(["Báo chí, đánh giá", main + ' (báo OR review OR "đánh giá")' + not]);
    if (domain) out.push(["Trang ngoài có link về website", '"' + domain + '"' + not]);
    return out.map(function (x) { return { why: x[0], q: x[1], url: g(x[1]) }; });
  }
  function textOf(html) {
    return String(html || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(+d); }).replace(/\s+/g, " ");
  }
  /* So một trang với hồ sơ chuẩn. name/phone/addr/back: true | false; addr = null nếu hồ sơ không có địa chỉ */
  function analyze(html, o, domain) {
    var raw = String(html || ""), t = norm(textOf(raw)), d = raw.replace(/\D/g, " ").replace(/\s+/g, ""), dd = digits(raw);
    var nm = names(o).some(function (n) { return t.indexOf(norm(n)) >= 0; });
    var ph = phones(o), phone = ph.length ? ph.some(function (p) { return dd.indexOf(p) >= 0 || d.indexOf(p.slice(1)) >= 0; }) : null;
    var addr = null, a = norm(o.address);
    if (a) { var w = a.split(/[\s,]+/).filter(function (x) { return x.length > 1; }); addr = w.length ? w.filter(function (x) { return t.indexOf(x) >= 0; }).length / w.length >= 0.7 : null; }
    var back = domain ? raw.toLowerCase().indexOf(String(domain).toLowerCase().replace(/^www\./, "")) >= 0 : null;
    var title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(raw) || [])[1] || "";
    return { name: nm, phone: phone, addr: addr, back: back, title: trim(textOf(title)).slice(0, 140) };
  }
  /* Tách link từ ô dán: mỗi dòng/khoảng trắng một link, bỏ trùng, bỏ link Google */
  function parseUrls(s, domain) {
    var out = [];
    String(s || "").split(/[\s,]+/).forEach(function (u) {
      u = trim(u); if (!u) return; if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      try { var x = new URL(u); } catch (e) { return; }
      var gq = /(^|\.)google\.[a-z.]+$/.test(x.hostname) && x.pathname === "/url" ? x.searchParams.get("q") || x.searchParams.get("url") : null;
      if (gq) { try { x = new URL(gq); } catch (e) { return; } }
      if (/(^|\.)google\.[a-z.]+$/.test(x.hostname) && /^\/search/.test(x.pathname)) return;
      if (domain && x.hostname.replace(/^www\./, "") === String(domain).replace(/^www\./, "")) return;
      x.hash = ""; var h = x.href; if (out.indexOf(h) < 0) out.push(h);
    });
    return out;
  }
  /* Wikidata: tra thực thể theo tên (API cho phép gọi từ trình duyệt với origin=*) */
  function wikidata(name, lang) {
    var u = "https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&origin=*&limit=5&language=" + (lang || "vi") + "&uselang=" + (lang || "vi") + "&search=" + encodeURIComponent(trim(name));
    return fetch(u).then(function (r) { return r.json(); }).then(function (j) {
      return (j.search || []).map(function (x) { return { id: x.id, label: x.label || "", desc: x.description || "", url: "https://www.wikidata.org/wiki/" + x.id }; });
    });
  }
  GEO.ExtSrc = { queries: queries, analyze: analyze, parseUrls: parseUrls, wikidata: wikidata, names: names };
})();
