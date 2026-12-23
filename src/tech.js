/* 22/12/2026: Technical SEO bản 2 (docs/TECHNICAL-SEO.md). Logic thuần, chỉ đọc dữ liệu có sẵn. */
(function () {
  var GEO = window.GEO = window.GEO || {};
  var GROUPS = { crawl: "Thu thập", index: "Lập chỉ mục", speed: "Tốc độ", js: "JavaScript", secure: "Bảo mật, ngôn ngữ", schema: "Schema" };
  var LEVEL = { err: "Lỗi", warn: "Cảnh báo", check: "Cần kiểm tra lại", ok: "Đạt", na: "Chưa đủ dữ liệu" };
  var RANK = { err: 0, warn: 1, check: 2, ok: 3, na: 4 };
  var NG = "Hỏi Google";
  /* [mã, nhóm, mức khi có lỗi, ưu tiên, tên, vì sao, cách sửa, cần gì khi chưa có dữ liệu] */
  var DEFS = [
    ["robots5", "crawl", "err", "P1", "robots.txt lỗi máy chủ", "Khi robots.txt trả mã 5xx, Google có thể ngừng quét cả website.", "Kiểm tra máy chủ và tường lửa để /robots.txt trả mã 200 (hoặc 404 nếu không dùng).", "Chạy kiểm tra Crawlability ở Audit"],
    ["smfile", "crawl", "err", "P1", "Sitemap hỏng hoặc không có", "Google khó tìm đủ trang, nhất là trang mới.", "Bật sitemap trong nền tảng website, khai báo đúng địa chỉ trong robots.txt rồi gửi ở Search Console.", "Quét toàn site"],
    ["smbad", "crawl", "err", "P1", "Sitemap chứa trang không nên có", "Sitemap chỉ nên có trang chính thức, tải được và được phép index.", "Bỏ các URL này khỏi sitemap, hoặc sửa để trang trả 200 và được index.", "Lần quét không đọc được sitemap"],
    ["broken", "crawl", "err", "P1", "Trang lỗi 404, 410 hoặc 4xx", "Người dùng và Google không vào được trang.", "Khôi phục trang, hoặc chuyển hướng 301 về trang thay thế gần nhất. Trang đã bỏ hẳn thì gỡ mọi link trỏ tới.", "Quét toàn site"],
    ["loop", "crawl", "err", "P1", "Vòng lặp chuyển hướng", "Trang chuyển qua lại mãi, không ai mở được.", "Sửa quy tắc chuyển hướng để URL đi thẳng tới một địa chỉ trả mã 200.", "Quét toàn site"],
    ["chain", "crawl", "warn", "P2", "Chuyển hướng qua nhiều bước", "Mỗi bước làm trang mở chậm hơn và tốn lượt quét của Google.", "Chuyển thẳng một bước tới URL cuối, và sửa link nội bộ trỏ thẳng tới đó.", "Quét toàn site"],
    ["unsure", "crawl", "check", "P3", "Trang chưa tải được lúc quét", "Website có thể chặn máy quét hoặc lỗi tạm thời, nên chưa kết luận là hỏng.", "Mở thử bằng trình duyệt, hoặc quét lại với tốc độ An toàn.", "Quét toàn site"],
    ["g_fetch", "index", "err", "P1", "Google gặp lỗi khi mở trang", "Lần gần nhất Google vào, trang trả lỗi nên không được index.", "Mở trang bằng trình duyệt. Nếu vào được thì có thể tường lửa chặn Google; sửa xong thì Yêu cầu lập chỉ mục trong Search Console.", NG],
    ["g_robots", "index", "err", "P1", "Google bị robots.txt chặn", "Google không được phép đọc nội dung trang.", "Gỡ dòng Disallow đang chặn trang trong robots.txt nếu trang cần lên Google.", NG],
    ["g_soft404", "index", "err", "P1", "Google coi là trang trống (soft 404)", "Trang trả mã 200 nhưng Google thấy như không có nội dung.", "Bổ sung nội dung, hoặc trả đúng mã 404/301 nếu trang đã bỏ hoặc hết hàng vĩnh viễn.", NG],
    ["g_crawled", "index", "warn", "P1", "Google đã quét nhưng chưa index", "Google đã đọc nhưng thấy trang chưa đáng đưa vào kết quả, thường do nội dung mỏng hoặc giống trang khác.", "Bổ sung nội dung riêng, thêm link nội bộ từ trang mạnh; trang gần giống nhau thì gộp lại.", NG],
    ["g_disc", "index", "warn", "P1", "Google biết nhưng chưa quét", "Google đã thấy URL nhưng chưa vào đọc.", "Thêm link nội bộ từ trang mạnh, kiểm tra tốc độ máy chủ, bớt URL thừa trong sitemap.", NG],
    ["g_unknown", "index", "warn", "P1", "Google chưa biết trang này", "Google chưa từng thấy URL.", "Đưa trang vào sitemap và thêm link nội bộ. Trang quan trọng thì Yêu cầu lập chỉ mục trong Search Console.", NG],
    ["g_dup", "index", "warn", "P1", "Google chọn trang khác làm bản gốc", "Google coi trang này là bản trùng nên chỉ hiện trang kia.", "Nếu hai trang khác nhau: viết lại phần giống nhau. Nếu trùng thật: giữ một trang và chuyển hướng trang còn lại.", NG],
    ["g_old", "index", "warn", "P2", "Google còn thấy noindex hoặc chuyển hướng", "Lần quét của app thấy trang bình thường, nhưng Google đang giữ bản cũ hoặc nhận nội dung khác.", "Xem ngày Google quét lần cuối. Nếu bạn vừa sửa thì Yêu cầu lập chỉ mục; nếu không, kiểm tra máy chủ có trả bản khác cho Google không.", NG],
    ["g_other", "index", "warn", "P2", "Chưa index vì lý do khác", "Google trả một lý do app chưa phân loại.", "Mở URL trong Search Console để xem chi tiết.", NG],
    ["canonext", "index", "err", "P1", "Canonical trỏ sang tên miền khác", "Google có thể coi tên miền kia là bản gốc và bỏ trang của bạn khỏi kết quả tìm kiếm.", "Đổi canonical về chính URL của trang, trừ khi bạn cố ý nhường bản gốc.", "Quét toàn site"],
    ["canon", "index", "warn", "P2", "Canonical trỏ sang trang khác", "Trang đang báo Google rằng một trang khác mới là bản gốc.", "Trang cần lên Google thì đổi canonical về chính nó; bản trùng thì giữ nguyên.", "Quét toàn site"],
    ["noindex", "index", "warn", "P2", "Trang đang chặn index (noindex)", "Trang noindex sẽ không xuất hiện trên Google.", "Trang cần lên Google thì bỏ noindex; trang giỏ hàng, tài khoản, tìm kiếm thì giữ.", "Quét toàn site"],
    ["nocanon", "index", "warn", "P3", "Thiếu canonical", "Khi một trang có nhiều đường dẫn, Google phải tự đoán bản gốc.", "Thêm canonical trỏ về chính URL, thường bật một lần trong giao diện hoặc plugin SEO.", "Quét toàn site"],
    ["sp_lcp", "speed", "warn", "P2", "Nội dung chính hiện chậm (LCP)", "Người dùng phải chờ lâu mới thấy phần chính của trang. Số đo thử của PageSpeed, chưa phải số thực tế.", "Nén và ưu tiên tải ảnh đầu trang, giảm CSS/JS chặn hiển thị, dùng bộ nhớ đệm.", "Chạy PageSpeed ở Audit"],
    ["sp_cls", "speed", "warn", "P2", "Bố cục bị nhảy khi tải (CLS)", "Nội dung xê dịch khiến người dùng bấm nhầm.", "Khai báo chiều rộng, cao cho ảnh; đặt chỗ trước cho banner và khung nhúng.", "Chạy PageSpeed ở Audit"],
    ["sp_tbt", "speed", "warn", "P3", "Trang bị đơ khi tải (TBT)", "JavaScript nặng làm trang chậm phản hồi khi bấm.", "Bỏ hoặc hoãn script không cần ngay, như chat, pixel, slider.", "Chạy PageSpeed ở Audit"],
    ["sp_ttfb", "speed", "warn", "P2", "Máy chủ phản hồi chậm", "Mọi thứ khác đều phải chờ máy chủ.", "Bật bộ nhớ đệm trang, dùng CDN hoặc nâng hosting.", "Chạy PageSpeed ở Audit"],
    ["slow", "speed", "check", "P3", "Phản hồi chậm lúc quét (từ 3 giây)", "Đo lúc quét nên có thể chậm do mạng; chỉ là dấu hiệu.", "Đo lại vài trang bằng PageSpeed trước khi kết luận.", "Quét toàn site"],
    ["js_h1", "js", "warn", "P2", "H1 chỉ có sau khi chạy JavaScript", "Google xử lý JavaScript chậm hơn, còn nhiều AI không chạy JavaScript nên không thấy H1.", "Đưa H1 vào HTML trả về từ máy chủ.", "Quét Deep bằng tiện ích GEO Helper"],
    ["js_text", "js", "warn", "P1", "Phần lớn nội dung chỉ có sau JavaScript", "Máy không chạy JavaScript sẽ thấy trang gần như trống.", "Dùng kết xuất phía máy chủ (SSR) hoặc tạo sẵn HTML cho các trang này.", "Quét Deep bằng tiện ích GEO Helper"],
    ["js_sch", "js", "warn", "P3", "Schema chỉ có sau JavaScript", "Schema chèn bằng JavaScript được đọc chậm và dễ bị bỏ sót.", "Đặt schema thẳng trong HTML trả về từ máy chủ.", "Quét Deep bằng tiện ích GEO Helper"],
    ["http", "secure", "err", "P1", "Trang chưa dùng HTTPS", "Trình duyệt cảnh báo không an toàn.", "Bật chứng chỉ SSL và chuyển hướng 301 toàn bộ http sang https.", "Quét toàn site"],
    ["mixed", "secure", "warn", "P2", "Trang HTTPS còn tải tài nguyên HTTP", "Trình duyệt có thể chặn ảnh, CSS hoặc script đó làm trang hiển thị thiếu.", "Đổi các đường dẫn http:// trong trang sang https://.", "Quét kiểu Deep"],
    ["lang", "secure", "warn", "P3", "Chưa khai báo ngôn ngữ trang", "Trình duyệt, công cụ dịch và trình đọc màn hình phải tự đoán ngôn ngữ.", "Thêm lang=\"vi\" vào thẻ html, sửa một lần trong giao diện.", "Quét toàn site"],
    ["hreflang", "secure", "warn", "P3", "hreflang thiếu x-default", "Người dùng ở ngôn ngữ khác có thể bị đưa tới bản không phù hợp.", "Thêm một dòng hreflang=\"x-default\" trỏ tới bản mặc định.", "Chỉ xét khi website có nhiều ngôn ngữ"],
    ["ld", "schema", "err", "P2", "Schema JSON-LD lỗi cú pháp", "Google bỏ qua khối schema bị lỗi.", "Dán trang vào công cụ Rich Results Test và sửa khối bị báo lỗi.", "Quét toàn site"],
    ["sch_prod", "schema", "warn", "P2", "Trang sản phẩm thiếu schema Product", "Thiếu Product thì giá, tình trạng hàng khó hiện trên kết quả tìm kiếm.", "Bật schema Product trong giao diện hoặc plugin, có tên, ảnh, giá và tình trạng hàng.", "Chưa nhận ra trang sản phẩm nào"],
    ["sch_none", "schema", "warn", "P3", "Trang không có schema", "Google và AI phải tự đoán trang nói về gì.", "Thêm loại phù hợp: Article cho bài viết, Service cho dịch vụ, BreadcrumbList cho mọi trang.", "Quét toàn site"]
  ];
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { return ""; } }
  function abs(u, base) { try { return new URL(u, base).href; } catch (e) { return ""; } }
  function norm(s) { return String(s || "").replace(/\s+/g, " ").trim().toLowerCase(); }
  function info(p, url) {
    var fin = p.finalUrl || url, E = GEO.Explorer, k = E.key(fin), can = p.canonical ? abs(p.canonical, fin) : "", other = !!can && E.key(can) !== k;
    return { fin: fin, key: k, can: can, other: other, ext: !!can && host(can) !== host(fin), open: !p.noindex && !other };
  }
  function dmy(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; }
  /* rows: crawl_pages. o: {sitemap, robots:{status}, lh: lh_hist, gidx: {map}, gsc: [{k,c,i}], typeOf(url)} */
  function scan(rows, o) {
    o = o || {}; rows = rows || [];
    var E = GEO.Explorer, hit = {}, any = {}, seen = {}, open = [], html = 0, G = (o.gidx && o.gidx.map) || {};
    DEFS.forEach(function (d) { hit[d[0]] = []; });
    function add(k, url, note, x) { hit[k].push(Object.assign({ url: url, note: note || "" }, x)); }
    rows.forEach(function (r) {
      var p = r.result || {}, code = p.finalStatus || p.status, fin = p.finalUrl || r.url;
      if (r.inSitemap) any.sm = true;
      if (r.state === "blocked" || p.blocked) { if (r.inSitemap) add("smbad", r.url, "Bị robots.txt chặn"); return; }
      if (p.loop) { add("loop", r.url, (p.urls || []).slice(0, 3).join(" → ")); return; }
      if (r.state === "error" || p.error || !code) { add("unsure", r.url, p.error || "Lỗi kết nối"); return; }
      if (code >= 400) {
        if (code >= 500 || [401, 403, 408, 429].indexOf(code) >= 0) { add("unsure", r.url, "Mã " + code); return; }
        add("broken", r.url, "Mã " + code); if (r.inSitemap) add("smbad", r.url, "Mã " + code); return;
      }
      if (p.hops > 1) add("chain", r.url, p.hops + " bước → " + fin);
      if (p.ms != null) { any.ms = true; if (p.ms >= 3000) add("slow", r.url, (p.ms / 1000).toFixed(1).replace(".", ",") + " giây"); }
      if (p.title === undefined) { if (r.inSitemap && p.hops > 0) add("smbad", r.url, "Chuyển hướng → " + fin); return; }
      var x = info(p, r.url);
      if (r.inSitemap) { if (p.hops > 0) add("smbad", r.url, "Chuyển hướng → " + fin); else if (p.noindex) add("smbad", r.url, "Noindex"); else if (x.other) add("smbad", r.url, "Canonical → " + x.can); }
      if (seen[x.key]) return; seen[x.key] = 1; html++; /* cùng một trang (www, chuyển hướng về) chỉ xét một lần */
      if (/^http:/i.test(fin)) add("http", r.url);
      if (p.noindex) add("noindex", r.url);
      if (x.ext) add("canonext", r.url, "→ " + x.can); else if (x.other && !/\?/.test(fin)) add("canon", r.url, "→ " + x.can);
      if (p.canonical !== undefined && !p.canonical) add("nocanon", r.url);
      if (p.h1JsOnly !== undefined || p.rdRen) { any.js = true; if (p.h1JsOnly) add("js_h1", r.url); }
      if (p.rdRaw && p.rdRen) {
        if (p.rdRen.words >= 100 && p.rdRaw.words < p.rdRen.words * 0.5) add("js_text", r.url, "HTML gốc " + p.rdRaw.words + " từ, sau JavaScript " + p.rdRen.words + " từ");
        if (p.rdRen.sch > p.rdRaw.sch) add("js_sch", r.url, (p.rdRen.sch - p.rdRaw.sch) + " khối");
      }
      if (p.mixed !== undefined) { any.mixed = true; if (p.mixed && /^https:/i.test(fin)) add("mixed", r.url, p.mixed > 1 ? p.mixed + " tài nguyên" : ""); }
      if (p.lang !== undefined) { any.lang = true; if (!p.lang) add("lang", r.url); }
      if (p.hreflang) { any.hl = true; if (!p.hreflang.xdef) add("hreflang", r.url, p.hreflang.n + " ngôn ngữ"); }
      if (p.ldTypes) {
        any.ld = true; if (p.ldErrors) add("ld", r.url, p.ldErrors + " khối lỗi");
        var prod = o.typeOf && o.typeOf(fin) === "product"; if (prod) any.prod = true;
        if (x.open) { if (prod && !p.ldTypes.some(function (t) { return /^Product(Group)?$/.test(t); })) add("sch_prod", r.url); if (!p.ldTypes.length && !p.ldErrors) add("sch_none", r.url); }
      }
      if (x.open) open.push({ url: fin, key: x.key, depth: r.depth });
    });
    /* Google */
    var asked = 0, inN = 0, last = 0;
    open.forEach(function (p) { var g = G[p.key]; if (!g) return; asked++; if (g.at > last) last = g.at; if (g.r === "in") { inN++; return; }
      add("g_" + g.r, p.url, [g.gc ? "Google chọn " + g.gc : g.r === "fetch" || g.r === "other" || g.r === "old" ? g.c : "", g.crawl ? "Google quét lần cuối " + dmy(g.crawl) : ""].filter(Boolean).join(" · "), { key: p.key }); });
    /* PageSpeed: lần mới nhất của từng URL, ưu tiên di động */
    var L = {}, M = { "largest-contentful-paint": "sp_lcp", "cumulative-layout-shift": "sp_cls", "total-blocking-time": "sp_tbt", "server-response-time": "sp_ttfb" };
    Object.keys(o.lh || {}).forEach(function (k) { var a = o.lh[k] || [], s = a[a.length - 1]; if (!s || s.warn) return; var u = E.key(s.url); if (!L[u] || s.device === "mobile" && L[u].device !== "mobile" || s.device === L[u].device && s.at > L[u].at) L[u] = s; });
    Object.keys(L).forEach(function (u) { var s = L[u]; (s.metrics || []).forEach(function (m) { var k = M[m.id]; if (!k || m.rate === "na" || m.value == null) return; any[k] = true; if (m.rate !== "good") add(k, s.url, m.text + (m.rate === "poor" ? " · kém" : " · trung bình") + " · " + (s.device === "desktop" ? "máy tính" : "di động")); }); });
    var sm = o.sitemap, rb = o.robots;
    if (sm && (sm.declaredBroken || !sm.count)) add("smfile", (sm.declaredUrls || [])[0] || (o.root || ""), sm.count ? "Địa chỉ khai báo trong robots.txt không đọc được, app dùng sitemap ở vị trí khác" : "Không đọc được sitemap nào");
    if (rb && rb.status >= 500) add("robots5", (o.root || "").replace(/\/?$/, "/robots.txt"), "Mã " + rb.status);
    /* Có click */
    var gsc = null; if (o.gsc && o.gsc.length) { gsc = {}; o.gsc.forEach(function (g) { var k = E.key(g.k), y = gsc[k] = gsc[k] || { c: 0, i: 0 }; y.c += g.c || 0; y.i += g.i || 0; }); }
    var click = gsc ? open.filter(function (p) { return gsc[p.key] && gsc[p.key].c > 0; }).length : null;
    open.forEach(function (p) { p.seen = !!(gsc && gsc[p.key] && gsc[p.key].i > 0); });
    var R = rows.length > 0, H = html > 0, has = { robots5: !!(rb && rb.status), smfile: !!sm, smbad: any.sm, broken: R, loop: R, chain: R, unsure: R, slow: any.ms, js_h1: any.js, js_text: any.js, js_sch: any.js, mixed: any.mixed, lang: any.lang, hreflang: any.hl, ld: any.ld, sch_prod: any.prod, sch_none: any.ld };
    var checks = DEFS.map(function (d) {
      var k = d[0], U = hit[k], can = d[1] === "speed" && k !== "slow" ? any[k] : /^g_/.test(k) ? asked > 0 && asked === open.length : k in has ? !!has[k] : H;
      return { k: k, g: d[1], pri: d[3], name: d[4], why: d[5], fix: d[6], need: d[7], n: U.length, urls: U, lv: U.length ? d[2] : can ? "ok" : "na", google: /^g_/.test(k) };
    }).sort(function (a, b) { return RANK[a.lv] - RANK[b.lv] || (a.pri < b.pri ? -1 : a.pri > b.pri ? 1 : 0) || b.n - a.n; });
    function cnt(l) { return checks.filter(function (c) { return c.lv === l; }).length; }
    return { checks: checks, open: open, step: { urls: rows.length, html: html, open: open.length, asked: asked, inN: inN, click: click, last: last }, err: cnt("err"), warn: cnt("warn"), ok: cnt("ok"), na: cnt("na") };
  }
  /* On-page cần so nhiều trang, cho Crawled Pages: trả mảng cùng thứ tự rows, mỗi phần tử là danh sách {k, lv, text} */
  function onpage(rows) {
    var out = rows.map(function () { return []; }), T = {}, D = {}, seen = {};
    rows.forEach(function (r, i) {
      var p = r.result || {}; if (r.state !== "done" || (p.finalStatus || p.status) !== 200 || p.title === undefined) return;
      var x = info(p, r.url); if (seen[x.key]) return; seen[x.key] = 1; if (!x.open) return;
      if (p.description !== undefined && !p.description) out[i].push({ k: "nodesc", lv: "warn", text: "Thiếu mô tả" });
      var t = norm(p.title), d = norm(p.description); if (t) (T[t] = T[t] || []).push(i); if (d) (D[d] = D[d] || []).push(i);
    });
    [[T, "duptitle", "Title trùng"], [D, "dupdesc", "Mô tả trùng"]].forEach(function (z) { Object.keys(z[0]).forEach(function (v) { var a = z[0][v]; if (a.length > 1) a.forEach(function (i) { out[i].push({ k: z[1], lv: "warn", text: z[2] + " với " + (a.length - 1) + " trang khác" }); }); }); });
    return out;
  }
  function title(c) { return "Technical SEO: " + c.name; }
  function openTask(c, issues) { return (issues || []).filter(function (i) { return !i.deleted_at && i.status !== "done" && i.title === title(c); })[0] || null; }
  function task(c, total) {
    var share = total ? c.n / total : 0;
    return { title: title(c), priority: c.pri, impact: c.pri === "P1" || share >= 0.3 ? "High" : c.n >= 5 ? "Med" : "Low", source_type: "manual",
      description: c.why + "\n\n" + c.n + " URL:\n" + c.urls.slice(0, 50).map(function (u) { return "- " + u.url + (u.note ? " (" + u.note + ")" : ""); }).join("\n") + (c.n > 50 ? "\n… và " + (c.n - 50) + " URL khác, xem ở Technical SEO" : ""), solution: c.fix + "\nSửa xong thì " + (c.google ? "bấm Hỏi lại Google" : c.g === "speed" ? "chạy lại PageSpeed" : "quét lại website") + " để kiểm tra." };
  }
  GEO.Tech = { scan: scan, onpage: onpage, GROUPS: GROUPS, LEVEL: LEVEL, task: task, openTask: openTask, title: title };
})();
