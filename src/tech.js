/* 22/12/2026: Technical SEO — gom vấn đề kỹ thuật toàn site (docs/TECHNICAL-SEO.md). Logic thuần, chỉ đọc crawl_pages. */
(function () {
  var GEO = window.GEO = window.GEO || {};
  var GROUPS = { index: "Lập chỉ mục", load: "Tải trang", tags: "Thẻ trang", links: "Liên kết", struct: "Cấu trúc" };
  var LEVEL = { err: "Lỗi", warn: "Cảnh báo", check: "Cần kiểm tra lại", ok: "Đạt", na: "Chưa đủ dữ liệu" };
  var RANK = { err: 0, warn: 1, check: 2, ok: 3, na: 4 };
  /* [mã, nhóm, mức khi có lỗi, ưu tiên, tên, vì sao, cách sửa] */
  var DEFS = [
    ["smbad", "index", "err", "P1", "Sitemap chứa trang không nên có", "Sitemap chỉ nên có trang chính thức, tải được. Trang lỗi, chuyển hướng hoặc noindex trong sitemap làm Google mất lượt quét.", "Bỏ các URL này khỏi sitemap, hoặc sửa để trang trả 200 và được lập chỉ mục."],
    ["canonext", "index", "err", "P1", "Canonical trỏ sang tên miền khác", "Google có thể coi tên miền kia là bản gốc và bỏ trang của bạn khỏi kết quả tìm kiếm.", "Đổi canonical về chính URL của trang, trừ khi bạn cố ý nhường bản gốc cho tên miền kia."],
    ["canon", "index", "warn", "P2", "Canonical trỏ sang trang khác", "Trang đang báo Google rằng một trang khác mới là bản gốc, nên trang này thường không lên kết quả.", "Mở từng trang: nếu trang cần lên Google thì đổi canonical về chính nó; nếu là bản trùng thì giữ nguyên."],
    ["noindex", "index", "warn", "P2", "Trang đang chặn lập chỉ mục (noindex)", "Trang noindex sẽ không xuất hiện trên Google.", "Kiểm tra danh sách: trang cần lên Google thì bỏ noindex; trang giỏ hàng, tài khoản, tìm kiếm thì giữ."],
    ["nocanon", "index", "warn", "P3", "Thiếu canonical", "Khi một trang có nhiều đường dẫn, Google phải tự đoán bản gốc.", "Thêm thẻ canonical trỏ về chính URL của trang, thường bật một lần trong giao diện hoặc plugin SEO."],
    ["broken", "load", "err", "P1", "Trang lỗi 404, 410 hoặc 4xx", "Người dùng và Google không vào được trang.", "Khôi phục trang, hoặc chuyển hướng 301 về trang thay thế gần nhất. Trang đã bỏ hẳn thì gỡ mọi link trỏ tới."],
    ["http", "load", "err", "P1", "Trang chưa dùng HTTPS", "Trình duyệt cảnh báo không an toàn và Google ưu tiên bản HTTPS.", "Bật chứng chỉ SSL và chuyển hướng 301 toàn bộ http sang https."],
    ["unsure", "load", "check", "P3", "Trang chưa tải được lúc quét", "Website có thể chặn máy quét hoặc lỗi tạm thời, nên chưa kết luận là hỏng.", "Mở thử bằng trình duyệt, hoặc quét lại với tốc độ An toàn."],
    ["chain", "load", "warn", "P2", "Chuyển hướng qua nhiều bước", "Mỗi bước làm trang mở chậm hơn và tốn lượt quét của Google.", "Sửa để URL cũ chuyển thẳng một bước tới URL cuối, và sửa link nội bộ trỏ thẳng tới URL cuối."],
    ["slow", "load", "warn", "P3", "Phản hồi chậm lúc quét (từ 3 giây)", "Đây là thời gian đo lúc quét, có thể chậm do mạng; chỉ là dấu hiệu.", "Đo lại vài trang bằng PageSpeed. Nếu vẫn chậm thì kiểm tra máy chủ, bộ nhớ đệm và plugin."],
    ["notitle", "tags", "err", "P1", "Thiếu title", "Google phải tự đặt tiêu đề cho kết quả tìm kiếm.", "Viết title riêng cho từng trang, khoảng 30–60 ký tự, có từ khóa chính."],
    ["noh1", "tags", "err", "P2", "Thiếu H1", "H1 cho người đọc và máy biết trang nói về gì.", "Thêm đúng một H1 nêu chủ đề chính. Nhiều trang cùng thiếu thì sửa một lần trong giao diện."],
    ["duptitle", "tags", "warn", "P2", "Title trùng nhau", "Nhiều trang cùng title khiến Google khó chọn trang phù hợp.", "Viết lại title theo điểm riêng của từng trang."],
    ["dupdesc", "tags", "warn", "P3", "Mô tả trùng nhau", "Mô tả giống nhau làm kết quả tìm kiếm kém hấp dẫn.", "Viết mô tả riêng cho trang quan trọng trước."],
    ["nodesc", "tags", "warn", "P3", "Thiếu mô tả", "Google sẽ tự lấy một đoạn trong trang làm mô tả.", "Viết mô tả 120–160 ký tự cho trang quan trọng trước."],
    ["multih1", "tags", "warn", "P3", "Nhiều H1", "Trang nên có một chủ đề chính rõ ràng.", "Giữ H1 chính, đổi các H1 còn lại thành H2."],
    ["brokenlink", "links", "err", "P1", "Link nội bộ hỏng", "Người đọc bấm vào gặp trang lỗi.", "Sửa hoặc gỡ link trên các trang chứa nó. Link nằm ở nhiều trang thường thuộc menu hoặc chân trang: sửa một chỗ là hết."],
    ["orphan", "links", "warn", "P2", "Trang mồ côi", "Không trang nào liên kết tới, nên Google khó tìm và khó đánh giá.", "Thêm link từ danh mục hoặc bài liên quan tới các trang này."],
    ["deep", "links", "warn", "P3", "Trang sâu hơn 3 lần bấm", "Trang nằm quá sâu thường được quét ít hơn.", "Đưa trang quan trọng lên gần trang chủ hơn bằng menu, danh mục hoặc bài trụ cột."],
    ["ld", "struct", "err", "P2", "Schema JSON-LD lỗi cú pháp", "Google bỏ qua khối schema bị lỗi.", "Dán trang vào công cụ Rich Results Test, sửa khối JSON-LD bị báo lỗi."],
    ["skip", "struct", "warn", "P3", "Nhảy cấp tiêu đề", "Thiếu cấp cha (ví dụ H2 xuống H4) làm dàn ý khó hiểu.", "Đổi lại cấp tiêu đề cho liền mạch."],
    ["thin", "struct", "warn", "P3", "Trang ít chữ (dưới 150 từ)", "Trang quá ít nội dung thường khó xếp hạng, trừ trang liên hệ hoặc trang chức năng.", "Bổ sung nội dung cho trang cần lên Google, hoặc gộp vào trang khác."]
  ];
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { return ""; } }
  function abs(u, base) { try { return new URL(u, base).href; } catch (e) { return ""; } }
  function norm(s) { return String(s || "").replace(/\s+/g, " ").trim().toLowerCase(); }
  function dups(list, field) {
    var by = {}, out = [];
    list.forEach(function (x) { var v = norm(x.p[field]); if (v) (by[v] = by[v] || []).push(x); });
    Object.keys(by).forEach(function (v) { if (by[v].length > 1) by[v].forEach(function (x) { out.push({ url: x.url, note: by[v].length + " trang cùng: " + String(x.p[field]).trim().slice(0, 90) }); }); });
    return out;
  }
  /* rows: crawl_pages đã quét; graph: Explorer.linkGraph; o.full: quét Toàn bộ và đã xong */
  function scan(rows, graph, o) {
    o = o || {}; rows = rows || [];
    var E = GEO.Explorer, hit = {}, html = [], any = { sm: false, links: false, ld: false, heads: false, words: false, ms: false }, bad = {}, seenKey = {}, ok = [];
    DEFS.forEach(function (d) { hit[d[0]] = []; });
    function add(k, url, note) { hit[k].push({ url: url, note: note || "" }); }
    rows.forEach(function (r) {
      var p = r.result || {}, code = p.finalStatus || p.status, fin = p.finalUrl || r.url;
      if (r.inSitemap) any.sm = true;
      if (r.state === "blocked" || p.blocked) return; /* robots.txt chặn là chủ ý, xem ở Crawled Pages */
      if (r.state === "error" || p.error || !code) { add("unsure", r.url, p.error || "Lỗi kết nối"); return; }
      if (code >= 400) {
        if (code >= 500 || [401, 403, 408, 429].indexOf(code) >= 0) { add("unsure", r.url, "Mã " + code); return; }
        add("broken", r.url, "Mã " + code); if (r.inSitemap) add("smbad", r.url, "Mã " + code); return;
      }
      if (p.hops > 1) add("chain", r.url, p.hops + " bước → " + fin);
      if (p.ms != null) { any.ms = true; if (p.ms >= 3000) add("slow", r.url, (p.ms / 1000).toFixed(1) + " giây"); }
      if (/^http:/i.test(fin)) add("http", r.url);
      if (p.title === undefined) { if (r.inSitemap && p.hops > 0) add("smbad", r.url, "Chuyển hướng → " + fin); return; }
      var k = E.key(fin), can = p.canonical ? abs(p.canonical, fin) : "", other = !!can && E.key(can) !== k, ext = !!can && host(can) !== host(fin);
      if (r.inSitemap) { if (p.hops > 0) add("smbad", r.url, "Chuyển hướng → " + fin); else if (p.noindex) add("smbad", r.url, "Noindex"); else if (other) add("smbad", r.url, "Canonical → " + can); }
      if (seenKey[k]) return; seenKey[k] = 1; /* cùng một trang (www, chuyển hướng về) chỉ xét nội dung một lần */
      var x = { url: r.url, p: p }; html.push(x);
      if (p.noindex) add("noindex", r.url);
      if (ext) add("canonext", r.url, "→ " + can);
      else if (other && !/\?/.test(fin)) add("canon", r.url, "→ " + can);
      if (p.canonical !== undefined && !p.canonical) add("nocanon", r.url);
      if (!p.title) add("notitle", r.url);
      if (p.h1 === 0) add("noh1", r.url); else if (p.h1 > 1) add("multih1", r.url, p.h1 + " thẻ H1");
      if (p.ldErrors !== undefined || p.ldTypes) any.ld = true;
      if (p.ldErrors) add("ld", r.url, p.ldErrors + " khối lỗi");
      if (p.heads) { any.heads = true; if (E.outline(p.heads).items.some(function (i) { return /Nhảy cấp/.test(i.why.join(" ")); })) add("skip", r.url); }
      if (p.words !== undefined) { any.words = true; if (p.words < 150 && !p.noindex) add("thin", r.url, p.words + " từ"); }
      if (p.links) any.links = true;
      if (!p.noindex && !other && !ext) { ok.push(x); if (!p.description && p.description !== undefined) add("nodesc", r.url); }
      if (o.full && r.depth > 3) add("deep", r.url, r.depth + " lần bấm");
    });
    hit.duptitle = dups(ok, "title"); hit.dupdesc = dups(ok, "description");
    if (graph && any.links) {
      var g = {}; graph.broken.forEach(function (b) { var y = g[b.to] = g[b.to] || { to: b.to, code: b.code, from: {} }; y.from[b.from] = 1; });
      hit.brokenlink = Object.keys(g).map(function (t) { var f = Object.keys(g[t].from); return { url: t, note: "Mã " + g[t].code + " · " + f.length + " trang chứa link, ví dụ " + f[0], n: f.length, from: f }; }).sort(function (a, b) { return b.n - a.n; });
      if (o.full) hit.orphan = graph.orphans.filter(function (p) { return !p.noindex; }).map(function (p) { return { url: p.url, note: p.inSitemap ? "Có trong sitemap" : "" }; });
    }
    var h = html.length > 0, has = { smbad: any.sm, broken: rows.length > 0, unsure: rows.length > 0, http: rows.length > 0, chain: rows.length > 0, slow: any.ms, brokenlink: any.links && !!graph, orphan: any.links && !!graph && !!o.full, deep: h && !!o.full, ld: any.ld, skip: any.heads, thin: any.words };
    var checks = DEFS.map(function (d) {
      var k = d[0], L = hit[k], can = has[k] === undefined ? h : has[k];
      return { k: k, g: d[1], pri: d[3], name: d[4], why: d[5], fix: d[6], n: L.length, urls: L, lv: L.length ? d[2] : can ? "ok" : "na" };
    }).sort(function (a, b) { return RANK[a.lv] - RANK[b.lv] || (a.pri < b.pri ? -1 : a.pri > b.pri ? 1 : 0) || b.n - a.n; });
    checks.forEach(function (c) { if (c.lv === "err") c.urls.forEach(function (u) { (u.from || [u.url]).forEach(function (x) { bad[x] = 1; }); }); });
    function cnt(l) { return checks.filter(function (c) { return c.lv === l; }).length; }
    return { checks: checks, pages: rows.length, html: html.length, badPages: Object.keys(bad).length, err: cnt("err"), warn: cnt("warn"), check: cnt("check"), ok: cnt("ok"), na: cnt("na") };
  }
  function title(c) { return "Technical SEO: " + c.name; }
  function openTask(c, issues) { return (issues || []).filter(function (i) { return !i.deleted_at && i.status !== "done" && i.title === title(c); })[0] || null; }
  function task(c, total) {
    var share = total ? c.n / total : 0;
    return { title: title(c), priority: c.pri, impact: c.pri === "P1" || share >= 0.3 ? "High" : c.n >= 5 ? "Med" : "Low", source_type: "manual",
      description: c.why + "\n\n" + c.n + " URL:\n" + c.urls.slice(0, 50).map(function (u) { return "- " + u.url + (u.note ? " (" + u.note + ")" : ""); }).join("\n") + (c.n > 50 ? "\n… và " + (c.n - 50) + " URL khác, xem ở Technical SEO" : ""), solution: c.fix + "\nSửa xong thì quét lại website để kiểm tra." };
  }
  GEO.Tech = { scan: scan, GROUPS: GROUPS, LEVEL: LEVEL, task: task, openTask: openTask, title: title };
})();
