/* Ca biên cho Topical Map và Cannibalization (theo docs/LOGIC-TOPICAL-MAP-CANNIBALIZATION.md).
   Mỗi ca: [mục, mô tả, kỳ vọng, hàm trả về giá trị thực tế]. So sánh bằng JSON. */
(function () {
  var A = GEO.Algo, T = A._t, D = "https://ex.vn";
  function pg(path, o) {
    o = o || {};
    return Object.assign({ url: D + path, finalUrl: D + path, finalStatus: 200, title: o.t || "Trang " + path, h1text: [o.h1 || o.t || "Trang " + path], words: o.w || 300,
      heads: Array.from({ length: o.h2 || 0 }, function () { return [2, "x"]; }), links: o.l || [], ldTypes: o.ld || [] }, o.sig ? { ldSig: o.sig } : {}, o.x || {});
  }
  function kinds(r) { var m = {}; r.pages.forEach(function (p) { m[p.key.replace(D.toLowerCase(), "").replace(D, "")] = p.kind; }); return m; }
  function keys(pages, fn) { return (fn || A.topicMap)(pages, {}).pages.map(function (p) { return p.key.replace(D, ""); }); }
  function canPages(r) { return r.clusters.map(function (c) { return c.pages.map(function (p) { return p.url.replace(D, ""); }).sort(); }); }
  function many(n, f) { var a = []; for (var i = 1; i <= n; i++) a.push(f(i)); return a; }

  var C = [];
  function t(sec, name, exp, fn) { C.push([sec, name, exp, fn]); }

  /* ---------- 1. Chuẩn hóa URL & chọn trang ---------- */
  t("0.2", "?page=2 là biến thể", true, function () { return T.tmQuery(D + "/dm?page=2").variant; });
  t("0.2", "?page=about là tham số chức năng", { q: "page=about", variant: false }, function () { return T.tmQuery(D + "/x?page=about"); });
  t("0.2", "?page=2&utm_source=x: vẫn là biến thể", true, function () { return T.tmQuery(D + "/dm?page=2&utm_source=x").variant; });
  t("0.2", "?page=about&fbclid=y: bỏ fbclid, giữ page", "page=about", function () { return T.tmQuery(D + "/x?page=about&fbclid=y").q; });
  t("0.2", "Thứ tự tham số không đổi khóa (?b=1&a=2 = ?a=2&b=1)", true, function () { return T.tmKey(D + "/p?b=1&a=2") === T.tmKey(D + "/p?a=2&b=1"); });
  t("0.2", "Khóa so khớp bỏ http/www, giữ tham số", true, function () { return T.tmHostKey("http://www.ex.vn/p?b=1&a=2") === T.tmHostKey("https://ex.vn/p?a=2&b=1"); });
  t("0.2", "Không tham số: tmKey giữ dạng cũ origin+path", "https://ex.vn/blog/a", function () { return T.tmKey("https://ex.vn/blog/a/#x"); });
  t("0.3", "Canonical về chính nó (khác utm, khác www) → giữ", ["/p?id=1"], function () { return keys([pg("/p?id=1", { x: { canonical: "https://www.ex.vn/p?id=1&utm_source=a" } })]); });
  t("0.3", "Canonical trỏ URL khác → bỏ", [], function () { return keys([pg("/p?id=1&c=red", { x: { canonical: D + "/p?id=1" } })]); });
  t("0.3", "Trùng khóa so khớp (http vs https, có / cuối) → còn 1 trang", 1, function () {
    return keys([pg("/a", { t: "Bài A" }), Object.assign(pg("/a/", { t: "Bài A" }), { url: "http://ex.vn/a/", finalUrl: "http://ex.vn/a/" })]).length;
  });
  t("0.3", "Trùng khóa: ưu tiên bản HTTPS dù HTTP đứng trước", "https://ex.vn/a", function () {
    var r = A.topicMap([Object.assign(pg("/a", { t: "Bài A" }), { url: "http://ex.vn/a", finalUrl: "http://ex.vn/a" }), pg("/a", { t: "Bài A" })], {});
    return r.pages[0] && r.pages[0].url;
  });
  t("2.x", "Cannibalization không lọc nhầm /chinh-sach-bao-hanh-may-moc và /lien-he-tu-van-ky-thuat", 2, function () {
    return A.cannibalization([pg("/chinh-sach-bao-hanh-may-moc"), pg("/lien-he-tu-van-ky-thuat")], [], {}).pages;
  });
  t("2.x", "Cannibalization vẫn lọc /lien-he và /chinh-sach/bao-mat", 0, function () {
    return A.cannibalization([pg("/lien-he"), pg("/chinh-sach/bao-mat")], [], {}).pages;
  });

  /* ---------- 2. Tách từ khóa & schema khung ---------- */
  t("0.4", "Đuôi title lặp: 4 trang (n<5) → không cắt", [], function () { return T.titleAffixes(many(4, function (i) { return "Bài " + i + " - Công ty X"; })); });
  t("0.4", "Đuôi title lặp: 5 trang → cắt", ["s:công ty x"], function () { return T.titleAffixes(many(5, function (i) { return "Bài " + i + " - Công ty X"; })); });
  t("0.4", "Đuôi lặp 3/10 trang (30%) → cắt", ["s:công ty x"], function () { return T.titleAffixes(many(10, function (i) { return i <= 3 ? "Bài " + i + " - Công ty X" : "Bài riêng " + i; })); });
  t("0.4", "Đuôi lặp 2/10 trang (20%) → không cắt", [], function () { return T.titleAffixes(many(10, function (i) { return i <= 2 ? "Bài " + i + " - Công ty X" : "Bài riêng " + i; })); });
  t("0.4", "Mã model: x10, a2b, 1a2, ab12 đúng; a1, 220v, 5hp, 640kg sai", [true, true, true, true, false, false, false, false], function () { return ["x10", "a2b", "1a2", "ab12", "a1", "220v", "5hp", "640kg"].map(T.isModel); });
  t("1.1", "ldSig: chỉ 2 trang giống hệt → không phải khung", false, function () {
    var P = [pg("/a", { sig: { Service: "H" } }), pg("/b", { sig: { Service: "H" } })], f = T.tmTemplateLd(P); return f(P[0], "Service");
  });
  t("1.1", "ldSig: 3 trang giống hệt (≥50%) → khung", true, function () {
    var P = [pg("/a", { sig: { Service: "H" } }), pg("/b", { sig: { Service: "H" } }), pg("/c", { sig: { Service: "H" } })], f = T.tmTemplateLd(P); return f(P[0], "Service");
  });
  t("1.1", "Không ldSig: 9 trang (dưới 10) → không áp quy tắc 50%", false, function () {
    var P = many(9, function (i) { return pg("/p" + i, { ld: ["Service"] }); }); return !!T.tmTemplateLd(P).Service;
  });
  t("1.1", "Không ldSig: 10 trang, đúng 50% → chưa phải khung", false, function () {
    var P = many(10, function (i) { return pg("/p" + i, { ld: i <= 5 ? ["Service"] : [] }); }); return !!T.tmTemplateLd(P).Service;
  });
  t("1.1", "Không ldSig: 10 trang, 60% → khung", true, function () {
    var P = many(10, function (i) { return pg("/p" + i, { ld: i <= 6 ? ["Service"] : [] }); }); return !!T.tmTemplateLd(P).Service;
  });
  t("1.1", "Không ldSig: Product 100% → vẫn không phải khung", false, function () {
    var P = many(10, function (i) { return pg("/p" + i, { ld: ["Product"] }); }); return !!T.tmTemplateLd(P).Product;
  });
  t("0.4", "Tên thương hiệu trùng toàn bộ title → trang không bị rỗng gây lỗi", "ok", function () {
    A.topicMap([pg("/a", { t: "Máy xây dựng" }), pg("/b", { t: "Máy xây dựng" })], { brandWords: ["máy xây dựng"] }); return "ok";
  });

  /* ---------- 3. Phân loại, gắn bài, Pillar ---------- */
  t("1.2", "Quy tắc đường dẫn thắng trang chủ", "cat", function () { return kinds(A.topicMap([pg("/")], { rules: [{ p: "/", c: "cat" }] }))[""]; });
  t("1.2", "Sửa tay thắng quy tắc đường dẫn", "svc", function () { return kinds(A.topicMap([pg("/tin-tuc/a")], { rules: [{ p: "/tin-tuc/", c: "cluster" }], cls: { "https://ex.vn/tin-tuc/a": "svc" } }))["/tin-tuc/a"]; });
  t("1.2", "Bài /huong-dan có giá + nút mua + schema Product → vẫn Outer", "cluster", function () {
    return kinds(A.topicMap([pg("/huong-dan/chon-may", { ld: ["Product"], x: { productHint: true } })], {}))["/huong-dan/chon-may"];
  });
  t("1.2", "Bài /tin-tuc/ có og:type=product → không xếp Outer ở bước đường dẫn", "prod", function () {
    return kinds(A.topicMap([pg("/tin-tuc/may-a", { x: { ogType: "product" } })], {}))["/tin-tuc/may-a"];
  });
  t("1.3", "Danh mục ≥3 điểm được ưu tiên dù sản phẩm lẻ điểm cao hơn", "/danh-muc/may-cat-sat", function () {
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }), pg("/san-pham/may-cat-sat-gq40", { t: "Máy cắt sắt GQ40 chính hãng" }),
      pg("/blog/may-cat-sat-gq40", { t: "Kinh nghiệm dùng máy cắt sắt GQ40 chính hãng" })], {});
    var c = r.clusters.filter(function (c) { return c.outer.length; })[0]; return c ? c.core.url.replace(D, "") : null;
  });
  t("1.3", "Hai danh mục hòa điểm cao nhất → Chưa rõ", 1, function () {
    var r = A.topicMap([pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/collections/may-han", { t: "Máy hàn" }), pg("/blog/chon-may-han", { t: "Cách chọn máy hàn" })], {});
    return r.unclear.length;
  });
  t("1.4", "Cụm đúng 3 bài, Pillar link 1 chiều tới 2 bài → chọn được Pillar", 1, function () {
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }),
      pg("/blog/huong-dan-may-cat-sat", { t: "Hướng dẫn máy cắt sắt", w: 1200, h2: 3, l: [D + "/blog/bao-duong-may-cat-sat", D + "/blog/loi-may-cat-sat"] }),
      pg("/blog/bao-duong-may-cat-sat", { t: "Bảo dưỡng máy cắt sắt" }), pg("/blog/loi-may-cat-sat", { t: "Lỗi máy cắt sắt" })], {});
    return r.clusters[0].pillars.length;
  });
  t("1.4", "Pillar 1.200 chữ dẫn 2 bài → bị đánh dấu mỏng", true, function () {
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }),
      pg("/blog/huong-dan-may-cat-sat", { t: "Hướng dẫn máy cắt sắt", w: 1200, h2: 3, l: [D + "/blog/bao-duong-may-cat-sat", D + "/blog/loi-may-cat-sat"] }),
      pg("/blog/bao-duong-may-cat-sat", { t: "Bảo dưỡng máy cắt sắt" }), pg("/blog/loi-may-cat-sat", { t: "Lỗi máy cắt sắt" })], {});
    return r.clusters[0].pillars[0].thin;
  });
  t("1.4", "Bài 999 chữ → không đủ làm Pillar", 0, function () {
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }),
      pg("/blog/huong-dan-may-cat-sat", { t: "Hướng dẫn máy cắt sắt", w: 999, h2: 3, l: [D + "/blog/bao-duong-may-cat-sat", D + "/blog/loi-may-cat-sat"] }),
      pg("/blog/bao-duong-may-cat-sat", { t: "Bảo dưỡng máy cắt sắt" }), pg("/blog/loi-may-cat-sat", { t: "Lỗi máy cắt sắt" })], {});
    return r.clusters[0].pillars.length;
  });
  t("1.4", "Cụm 3 bài không Pillar → cần Pillar", true, function () {
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }), pg("/blog/a-may-cat-sat", { t: "Chọn máy cắt sắt" }), pg("/blog/b-may-cat-sat", { t: "Bảo dưỡng máy cắt sắt" }), pg("/blog/c-may-cat-sat", { t: "Lỗi máy cắt sắt" })], {});
    return r.clusters[0].needPillar;
  });

  /* ---------- 4. Danh mục cho sản phẩm & Khoảng trống ---------- */
  t("1.6", "Trang 2 của danh mục (?page=2) cũng tính là danh mục liệt kê sản phẩm", "/danh-muc/may-han", function () {
    /* loại trang do platform.js tự nhận, nên dùng dấu hiệu thật: og:type=product */
    var P = [pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/danh-muc/may-han?page=2", { t: "Máy hàn trang 2", l: [D + "/sp/abc"] }), pg("/sp/abc", { t: "Thiết bị ABC", x: { ogType: "product" } })];
    var r = A.topicMap(P, {}), c = r.clusters.filter(function (c) { return c.core.cat; })[0]; return c && c.items.length ? c.core.url.replace(D, "") : null;
  });
  t("1.6", "Có danh mục cụ thể → bỏ danh mục Tất cả sản phẩm", "/danh-muc/may-han", function () {
    var P = [pg("/danh-muc/may-han", { t: "Máy hàn", l: [D + "/sp/abc"] }), pg("/collections/all", { t: "Tất cả sản phẩm", l: [D + "/sp/abc"] }), pg("/sp/abc", { t: "Máy hàn ABC", x: { ogType: "product" } })];
    var r = A.topicMap(P, {}), c = r.clusters.filter(function (c) { return c.core.cat && c.items.length; })[0]; return c ? c.core.url.replace(D, "") : null;
  });
  t("1.7", "Gộp truy vấn khác hoa/thường, dấu câu; có prompt → bản gộp là prompt", [{ key: "giàn giáo nêm", imp: 30, src: "prompt" }], function () {
    var r = A.topicMap([pg("/a", { t: "Xe lu" })], { queries: [{ q: "Giàn giáo nêm!", imp: 30, src: "gsc" }, { q: "giàn  giáo nêm", imp: 0, src: "prompt" }] });
    return r.gaps.map(function (g) { return { key: g.key, imp: g.imp, src: g.src }; });
  });
  t("1.7", "Trang phủ cao (BM25 thấp) thắng trang phủ thấp (BM25 cao)", "/b", function () {
    var P = [pg("/a", { t: "Thuê cẩu thuê cẩu thuê cẩu", x: { description: "thuê cẩu" } }), pg("/b", { t: "Bảng giá thuê cẩu tháp mini" })];
    var r = A.topicMap(P, { queries: [{ q: "giá thuê cẩu tháp mini nhỏ gọn rẻ nhất hà nội", imp: 500 }] }); /* /b phủ 5/10, /a phủ 2/10 nhưng BM25 cao */ return r.gaps[0] && r.gaps[0].near ? r.gaps[0].near.replace(D, "") : null;
  });

  /* ---------- 5. Cannibalization ---------- */
  function cp(a, b, rows) { return A.cannibalization([pg(a[0], { t: a[1] }), pg(b[0], { t: b[1] })], rows || [], {}); }
  t("2.1", "Một trang có mã model, trang kia không → vẫn xét được (không bị loại vì khác mã)", 1, function () {
    return cp(["/san-pham/may-cat-sat-mini-cam-tay-gq40", "Máy cắt sắt mini cầm tay GQ40"], ["/san-pham/may-cat-sat-mini-cam-tay", "Máy cắt sắt mini cầm tay"]).total;
  });
  t("10.3", "Hai trang khác mã model, chữ giống hệt → hạ mức Nghi trùng thấp (không loại)", "low", function () {
    var r = cp(["/san-pham/may-cat-sat-gq40", "Máy cắt sắt GQ40"], ["/san-pham/may-cat-sat-gq50", "Máy cắt sắt GQ50"]); return r.pairs[0] && r.pairs[0].level;
  });
  t("2.1", "Danh mục cha – con → bỏ", 0, function () { return cp(["/may-han", "Máy hàn que"], ["/may-han/que", "Máy hàn que"]).total; });
  t("2.2", "GSC: 1 truy vấn, tổng 99 lượt hiển thị, quét không thấy giống → Nghi trùng", "suspect", function () {
    var r = cp(["/a", "Xe lu"], ["/b", "Máy đầm"], [{ query: "thiết bị x", page: D + "/a", impressions: 50, clicks: 1, position: 5 }, { query: "thiết bị x", page: D + "/b", impressions: 49, clicks: 1, position: 6 }]);
    return r.pairs[0] && r.pairs[0].level;
  });
  t("10.4", "GSC: 1 truy vấn tổng 100 lượt hiển thị, quét không giống → vẫn Nghi trùng (lượt hiển thị không là bằng chứng)", "suspect", function () {
    var r = cp(["/a", "Xe lu"], ["/b", "Máy đầm"], [{ query: "thiết bị x", page: D + "/a", impressions: 50, clicks: 1, position: 5 }, { query: "thiết bị x", page: D + "/b", impressions: 50, clicks: 1, position: 6 }]);
    return r.pairs[0] && r.pairs[0].level;
  });
  t("2.2", "GSC: trang vị trí 31 không tính", 0, function () {
    return cp(["/a", "Xe lu"], ["/b", "Máy đầm"], [{ query: "q", page: D + "/a", impressions: 500, clicks: 1, position: 5 }, { query: "q", page: D + "/b", impressions: 500, clicks: 1, position: 31 }]).total;
  });
  t("2.2", "GSC: đích canonical bị trỏ hàng loạt (theme lỗi) → không gộp", 1, function () {
    var TT = ["Xe lu rung", "Máy đầm cóc", "Giàn giáo nêm", "Cẩu tháp", "Máy trộn bê tông", "Vận thăng"];
    var P = many(6, function (i) { return pg("/p" + i, { t: TT[i - 1], x: { canonical: D + "/" } }); });
    var rows = [{ query: "q", page: D + "/p1", impressions: 300, clicks: 3, position: 4 }, { query: "q", page: D + "/p2", impressions: 300, clicks: 2, position: 5 }];
    return A.cannibalization(P, rows, {}).total;
  });
  t("2.4", "Chuỗi chỉ trùng cụm từ A~B, B~C không nối thành 1 cụm", true, function () {
    var r = A.cannibalization([pg("/a", { t: "Máy cắt sắt mini cầm tay" }), pg("/b", { t: "Máy cắt sắt mini cầm tay giá rẻ" }), pg("/c", { t: "Cầm tay giá rẻ máy mài" })], [], {});
    return r.clusters.every(function (c) { return c.pages.length <= 2; });
  });

  /* ---------- 6. Striking distance ---------- */
  function sdr(q, page, imp, pos, clk) { return { query: q, page: D + page, impressions: imp, position: pos, clicks: clk || 0 }; }
  /* Số liệu tạm của Search Console (docs/PHAN-TICH-GSC-GA4.md) */
  t("FR", "Số tạm: chỉ giữ ngày sau ngày chốt cuối, xếp theo ngày, bỏ trùng", ["2026-12-20", "2026-12-21", "2026-12-22"], function () { return A.gscFresh([{ k: "2026-12-22", c: 1 }, { k: "2026-12-19", c: 5 }, { k: "2026-12-20", c: 2 }, { k: "2026-12-21", c: 3 }, { k: "2026-12-21", c: 3 }], [{ k: "2026-12-18" }, { k: "2026-12-19" }]).map(function (x) { return x.k; }); });
  t("FR", "Số tạm: chưa có ngày chốt nào hoặc không có dữ liệu → rỗng", [0, 0, 0], function () { return [A.gscFresh([{ k: "2026-12-22" }], []).length, A.gscFresh(null, [{ k: "2026-12-19" }]).length, A.gscFresh([{ k: "2026-12-19" }], [{ k: "2026-12-19" }]).length]; });
  t("FR", "Ngày cuối của Search Console: hôm qua theo giờ Thái Bình Dương", ["2026-12-22", "2026-12-21"], function () { return [A.gscLastDay(Date.parse("2026-12-24T03:00:00Z")), A.gscLastDay(Date.parse("2026-12-23T03:00:00Z"))]; });
  t("FR", "Báo kết quả cập nhật: đủ cả hai → ok; thiếu quyền Search Console → không ok, nêu đúng nguồn", [true, false, true, false], function () {
    var a = A.syncReport({ gsc: "ok", ga: "ok" }), b = A.syncReport({ gsc: "nogrant", ga: "ok" }); return [a.ok, b.ok, /Search Console chưa cập nhật/.test(b.text) && /quyền/.test(b.text), /GA4 chưa/.test(b.text)];
  });
  t("FR", "Báo kết quả cập nhật: lỗi của Google được ghi lại; nguồn không dùng thì bỏ qua", [false, true, true], function () { var a = A.syncReport({ gsc: "Quota exceeded", ga: "ok" }); return [a.ok, /Quota exceeded/.test(a.text), A.syncReport({ ga: "ok" }).ok]; });
  t("FR", "Lấy lại site từ lần lấy gần nhất qua API; file nhập tay thì không", ["sc-domain:x.vn", ""], function () { return [A.gscSiteOf([{ src: "file", files: ["a.csv"] }, { src: "api", files: ["Search Console API · sc-domain:x.vn"] }]), A.gscSiteOf([{ files: ["a.csv"] }])]; });
  /* Trang đang đứng top (docs/PHAN-TICH-GSC-GA4.md) */
  t("TP", "Mốc bậc: 3.4 → Top 3; 3.5 và 10.4 → Top 4–10; 10.5 bị loại", [["/a"], ["/b", "/c"]], function () {
    var r = A.topPages([sdr("may han", "/a", 100, 3.4), sdr("may cat", "/b", 90, 3.5), sdr("may mai", "/c", 80, 10.4), sdr("may khoan", "/d", 100, 10.5)], {}), u = function (x) { return x.url.replace(D, ""); }; return [r.top3.map(u), r.top10.map(u)];
  });
  t("TP", "Trang có cả hai bậc chỉ nằm ở Top 3; từ khóa chính thuộc bậc tốt nhất dù ít click hơn", [1, 0, "may han que", 1, 2], function () {
    var r = A.topPages([sdr("may han que", "/a", 100, 2, 5), sdr("may han mig", "/a", 900, 6, 50)], {}), p = r.top3[0]; return [r.top3.length, r.top10.length, p.best.q, p.n3, p.qs.length];
  });
  t("TP", "Dưới 10 hiển thị → không vào danh sách, đếm chưa đủ dữ liệu", [0, 1], function () { var r = A.topPages([sdr("may han", "/a", 9, 1)], {}); return [r.top3.length, r.low]; });
  t("TP", "Chỉ đứng top nhờ thương hiệu → đếm riêng, không vào danh sách", [1, 1, 0], function () { var r = A.topPages([sdr("siêu việt", "/a", 500, 1, 200), sdr("máy hàn", "/b", 100, 2)], { brandWords: ["Siêu Việt"] }); return [r.top3.length, r.brandOnly, r.low]; });
  t("TP", "Gộp http/www và utm; cùng từ khóa cộng click, vị trí trung bình theo hiển thị", [1, 1, 200, 12, 3], function () {
    var r = A.topPages([sdr("may han", "/x", 100, 2, 8), { query: "may han", page: "http://www.ex.vn/x/?utm_source=z", impressions: 100, clicks: 4, position: 4 }], {}), p = r.top3[0]; return [r.top3.length, p.qs.length, p.imp, p.clicks, p.best.pos];
  });
  t("TP", "Không có dữ liệu theo trang → null, không phải 0", null, function () { return A.topPages([{ query: "may han", impressions: 100, position: 1 }], {}); });
  t("SD", "Chỉ lấy vị trí 4–20 và ≥10 hiển thị (3.9, 20.1, 9 hiển thị bị loại)", 2, function () {
    return A.strikingDistance([sdr("a b", "/x", 100, 3.9), sdr("c d", "/x", 100, 4), sdr("e f", "/x", 100, 20), sdr("g h", "/x", 100, 20.1), sdr("i k", "/x", 9, 8)], [], {}).queries;
  });
  t("SD", "Điểm = Σ hiển thị × (21 − vị trí)/20 (100×16/20 + 20×10/20)", 90, function () { return A.strikingDistance([sdr("a b", "/x", 100, 5), sdr("c d", "/x", 20, 11)], [], {}).pages[0].score; });
  /* Dự đoán: CTR bậc 1–3 = 10%, 4–6 = 5%, 7–10 = 2% */
  var SDG = function () { return [sdr("top mot", "/t", 1000, 2, 100), sdr("bon sau", "/b", 1000, 5, 50), sdr("bay muoi", "/c", 1000, 8, 20)]; };
  t("SD", "Dự đoán: vị trí 8 lên bậc 4–6 (+30) đến top 3 (+80); vị trí 5 lên top 3 (+50); tổng 80–130", [[30, 80], [50, 50], [80, 130]], function () {
    var r = A.strikingDistance(SDG(), [], {}), g = function (u) { var x = r.pages.filter(function (p) { return p.url === D + u; })[0].gain; return [x.lo, x.hi]; }; return [g("/c"), g("/b"), [r.gain.lo, r.gain.hi]];
  });
  t("SD", "Dự đoán: bậc 1–3 thiếu dữ liệu → chưa đủ dữ liệu, không ghi 0", [null, null], function () { var r = A.strikingDistance(SDG().slice(1), [], {}); return [r.gain, r.pages[0].gain]; });
  t("SD", "Dự đoán: truy vấn thương hiệu ở top 1 không làm tăng CTR chuẩn", null, function () { return A.strikingDistance([sdr("siêu việt", "/t", 1000, 1, 600)].concat(SDG().slice(1)), [], { brandWords: ["Siêu Việt"] }).gain; });
  t("SD", "Dự đoán: CTR đang cao hơn bậc trên → 0, không âm", [0, 0], function () { var r = A.strikingDistance([sdr("top mot", "/t", 1000, 2, 100), sdr("bon sau", "/b", 1000, 5, 200)], [], {}).gain; return [r.lo, r.hi]; });
  t("SD", "Bỏ truy vấn chứa tên thương hiệu", 1, function () { return A.strikingDistance([sdr("siêu việt máy hàn", "/x", 100, 5), sdr("máy hàn", "/x", 100, 5)], [], { brandWords: ["Siêu Việt"] }).brandSkipped; });
  t("SD", "Gộp http/www và utm về một trang", 1, function () { return A.strikingDistance([sdr("a b", "/x", 100, 5), { query: "c d", page: "http://www.ex.vn/x?utm_source=z", impressions: 50, position: 6 }], [], {}).total; });
  t("SD", "Kiểm tra on-page: title có, H1 thiếu, thiếu H2 cho truy vấn phụ", { titleStart: true, h1: false, missingH2: ["máy hàn mig"] }, function () {
    var P = [pg("/x", { t: "Máy hàn que giá tốt", h1: "Sản phẩm", x: { heads: [[2, "Bảng giá"]] } })];
    var c = A.strikingDistance([sdr("máy hàn que", "/x", 200, 6), sdr("máy hàn mig", "/x", 50, 12)], P, {}).pages[0].check;
    return { titleStart: c.titleStart, h1: c.h1, missingH2: c.missingH2 };
  });
  t("SD", "Đếm trang dẫn link tới và chữ neo chứa truy vấn", { inlinks: 2, anchorHits: 1 }, function () {
    var P = [pg("/x", { t: "Máy hàn que" }), pg("/a", { l: ["http://www.ex.vn/x"], x: { linkTexts: [[D + "/x", "máy hàn que tốt"]] } }), pg("/b", { l: [D + "/x/"], x: { linkTexts: [[D + "/x", "xem thêm"]] } })];
    var c = A.strikingDistance([sdr("máy hàn que", "/x", 200, 6)], P, {}).pages[0].check; return { inlinks: c.inlinks, anchorHits: c.anchorHits };
  });
  /* ---------- 7. Bài đang tụt ---------- */
  function dr(k, c, i, p) { return { k: D + k, c: c, i: i, p: p }; }
  t("DC", "Mất 30% click → Vừa; mất 29% → không báo", ["moderate"], function () {
    return A.contentDecay([dr("/a", 70, 1000, 5), dr("/b", 71, 1000, 5)], [dr("/a", 100, 1000, 5), dr("/b", 100, 1000, 5)], [], {}).pages.map(function (x) { return x.status; });
  });
  t("DC", "Mất 50% → Nặng; trang biến mất ở kỳ này cũng tính", ["critical", "critical"], function () {
    return A.contentDecay([dr("/a", 50, 1000, 5)], [dr("/a", 100, 1000, 5), dr("/b", 40, 500, 6)], [], {}).pages.map(function (x) { return x.status; });
  });
  t("DC", "Kỳ trước dưới 10 click → bỏ", 0, function () { return A.contentDecay([dr("/a", 0, 10, 5)], [dr("/a", 9, 100, 5)], [], {}).pages.length; });
  t("DC", "Nguyên nhân: tụt hạng ≥3 bậc", ["rank"], function () { return A.contentDecay([dr("/a", 40, 1000, 9)], [dr("/a", 100, 1000, 5)], [], {}).pages[0].why; });
  t("DC", "Nguyên nhân: hiển thị giảm, giữ hạng", ["demand"], function () { return A.contentDecay([dr("/a", 40, 400, 5)], [dr("/a", 100, 1000, 5)], [], {}).pages[0].why; });
  t("DC", "Nguyên nhân: CTR giảm, giữ hạng và hiển thị", ["ctr"], function () { return A.contentDecay([dr("/a", 40, 1000, 5)], [dr("/a", 100, 1000, 5)], [], {}).pages[0].why; });
  t("DC", "Nguyên nhân: noindex + nằm trong cụm Cannibalization", ["tech", "cannibal", "ctr"], function () {
    return A.contentDecay([dr("/a", 40, 1000, 5)], [dr("/a", 100, 1000, 5)], [pg("/a", { x: { noindex: true } })], { cannibal: { "ex.vn/a": 1 } }).pages[0].why;
  });

  /* ---------- 09/12/2026: bản sửa theo nhận xét (B1–B8, C2, C3) ---------- */
  function gr(path, q, imp, pos) { return { page: D + path, query: q, clicks: 1, impressions: imp, position: pos || 8 }; }
  var good = function (path, h1) { return pg(path, { t: h1 + " chính hãng giá tốt nhất 2026", h1: h1, w: 900, l: ["a", "b"], x: { description: "x".repeat(130) } }); };
  t("PP", "Trang đủ on-page, truy vấn khớp → 100 điểm", 100, function () { return A.pagePriority([gr("/may-xuc-mini", "máy xúc mini", 200)], [good("/may-xuc-mini", "Máy xúc mini")]).pages[0].score; });
  t("PP", "Trùng 40–74% → khớp một phần", "partial", function () { return A.pagePriority([gr("/may-xuc-mini", "giá máy xúc cũ hitachi", 200)], [good("/may-xuc-mini", "Máy xúc mini")]).pages[0].kwStatus; });
  t("PP", "Trùng dưới 40% và đủ 30 hiển thị → lệch", "mismatch", function () { return A.pagePriority([gr("/thay-loi-loc-nuoc", "máy hút bụi xiaomi", 200)], [good("/thay-loi-loc-nuoc", "Thay lõi lọc nước")]).pages[0].kwStatus; });
  t("PP", "Lệch nhưng dưới 30 hiển thị → chưa đủ dữ liệu", "nodata", function () { return A.pagePriority([gr("/thay-loi-loc-nuoc", "máy lọc không khí", 20)], [good("/thay-loi-loc-nuoc", "Thay lõi lọc nước")]).pages[0].kwStatus; });
  t("PP", "Trang chưa có hiển thị: ưu tiên tối đa 40 dù on-page kém", true, function () { return A.pagePriority([], [pg("/x", { t: "" , h1: "" })]).pages[0].priority <= 40; });
  t("PP", "Trang on-page tốt nhiều hiển thị ở vị trí 8 xếp trên trang on-page kém không hiển thị", "/may-xuc-mini", function () {
    return A.pagePriority([gr("/may-xuc-mini", "máy xúc mini", 5000)], [good("/may-xuc-mini", "Máy xúc mini"), pg("/blog/123", { t: "", h1: "" })]).pages[0].url.replace(D, "");
  });
  t("PP", "10/12: truy vấn mã quy cách có trong trang → khớp", "match", function () { return A.pagePriority([gr("/vong-bi-22mmr22", "22mmr22", 200)], [good("/vong-bi-22mmr22", "Vòng bi 22MMR22")]).pages[0].kwStatus; });
  t("PP", "10/12: mã không có trong trang → vẫn lệch", "mismatch", function () { return A.pagePriority([gr("/vong-bi-22mmr22", "380x22", 200)], [good("/vong-bi-22mmr22", "Vòng bi 22MMR22")]).pages[0].kwStatus; });
  t("PP", "10/12: chỉ có truy vấn chung chung → chưa đủ dữ liệu", "nodata", function () { return A.pagePriority([gr("/thay-loi-loc-nuoc", "cái gì đây", 200)], [good("/thay-loi-loc-nuoc", "Thay lõi lọc nước")]).pages[0].kwStatus; });
  t("SD", "10/12: Striking distance bỏ truy vấn chung chung", 0, function () { return A.strikingDistance([gr("/thay-loi-loc-nuoc", "cái gì đây", 200)], [good("/thay-loi-loc-nuoc", "Thay lõi lọc nước")]).pages.length; });
  t("PP", "URL /blog/123 (toàn số) → không đánh giá slug", null, function () { return A.pagePriority([], [pg("/blog/123", { t: "Cách vệ sinh bình nóng lạnh" })]).pages[0].slugOk; });
  t("INT", "Ý định: Cách chọn máy xúc giá rẻ → tìm hiểu", "info", function () { return T.intentOf("Cách chọn máy xúc giá rẻ"); });
  t("INT", "Ý định: Giá thuê máy xúc mini → mua", "buy", function () { return T.intentOf("Giá thuê máy xúc mini"); });
  t("INT", "Ý định: Máy lọc nước gia đình → không xác định (gia đình ≠ giá)", null, function () { return T.intentOf("Máy lọc nước gia đình"); });
  t("INT", "Ý định: So sánh máy xúc Kubota và Hitachi → so sánh", "compare", function () { return T.intentOf("So sánh máy xúc Kubota và Hitachi"); });
  t("10.3", "Hai bài khác ý định (vận hành / giá thuê) → hạ mức Nghi trùng thấp, ghi lý do", { level: "low", skip: true }, function () {
    var r = A.cannibalization([pg("/blog/cach-van-hanh-may-xuc-mini-kubota", { t: "Cách vận hành máy xúc mini Kubota an toàn" }), pg("/blog/gia-thue-may-xuc-mini-kubota", { t: "Giá thuê máy xúc mini Kubota an toàn" })], []);
    return { level: r.pairs[0] && r.pairs[0].level, skip: r.intentSkip > 0 };
  });
  t("2.2", "Ghi nhận trang dưới ngưỡng hiển thị của truy vấn", 1, function () {
    var P = [pg("/a", { t: "Máy xúc A" }), pg("/b", { t: "Máy xúc B" }), pg("/c", { t: "Máy xúc C" })];
    return A.cannibalization(P, [gr("/a", "máy xúc", 900), gr("/b", "máy xúc", 300), gr("/c", "máy xúc", 5)]).gsc.minor;
  });
  t("1.3", "Core 2 từ riêng: bài chỉ chứa 1 từ → không gắn vào Core", 0, function () {
    /* "máy" có ở nhiều trang Core nên không là từ riêng → từ riêng của Core là "xúc", "mini"; bài chỉ có "xúc" */
    var r = A.topicMap([pg("/danh-muc/may-xuc-mini", { t: "Máy xúc mini" }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/danh-muc/may-cat", { t: "Máy cắt" }), pg("/danh-muc/may-khoan", { t: "Máy khoan" }), pg("/danh-muc/may-mai", { t: "Máy mài" }), pg("/danh-muc/xe-lu", { t: "Xe lu" }), pg("/blog/van-hanh-may-xuc", { t: "Hướng dẫn vận hành máy xúc" })], {});
    return r.clusters.filter(function (c) { return c.core.url.indexOf("may-xuc-mini") > 0; }).reduce(function (a, c) { return a + c.outer.length; }, 0);
  });
  t("1.1", "Bài có schema Offer đứng riêng → không thành Core", "other", function () { return kinds(A.topicMap([pg("/may-xuc-cu", { ld: ["Offer"] })], {}))["/may-xuc-cu"]; });
  t("1.7", "Truy vấn có nguyên cụm trong title → không là khoảng trống", 0, function () {
    return A.topicMap([pg("/bang-gia-thue-cau-thap", { t: "Bảng giá thuê cẩu tháp 2026" })], { queries: [{ q: "giá thuê cẩu tháp", imp: 500 }] }).gaps.length;
  });
  t("1.7", "Trang liên hệ không được chọn làm trang gần", null, function () {
    var r = A.topicMap([pg("/lien-he", { t: "Liên hệ thuê cẩu tháp" }), pg("/xe-lu", { t: "Xe lu" })], { queries: [{ q: "thuê cẩu tháp mini hà nội", imp: 500 }] });
    return r.gaps[0] ? r.gaps[0].near : "không có khoảng trống";
  });

  /* ---------- 09/12/2026: C1 (link nội dung cho Pillar) và Nghiên cứu từ khóa ---------- */
  /* 19/12/2026 (v1.1, docs 15.3): link không còn là điều kiện Pillar → vẫn đề xuất, nhưng link menu không tính là link tới bài con */
  t("1.4", "Link chỉ nằm ở menu (không có trong bodyLinks) → chỉ là Pillar đề xuất, 0 bài con được link", [1, true, 0], function () {
    var L = [D + "/blog/bao-duong-may-cat-sat", D + "/blog/loi-may-cat-sat"];
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }),
      pg("/blog/huong-dan-may-cat-sat", { t: "Hướng dẫn máy cắt sắt", w: 1200, h2: 3, l: L, x: { bodyLinks: [] } }),
      pg("/blog/bao-duong-may-cat-sat", { t: "Bảo dưỡng máy cắt sắt", x: { bodyLinks: [] } }), pg("/blog/loi-may-cat-sat", { t: "Lỗi máy cắt sắt", x: { bodyLinks: [] } })], {});
    var P = r.clusters[0].pillars; return [P.length, !!(P[0] && P[0].suggest), P[0] ? P[0].page.kids.length : -1];
  });
  t("1.4", "Link nằm trong nội dung (bodyLinks) → chọn được Pillar", 1, function () {
    var L = [D + "/blog/bao-duong-may-cat-sat", D + "/blog/loi-may-cat-sat"];
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }),
      pg("/blog/huong-dan-may-cat-sat", { t: "Hướng dẫn máy cắt sắt", w: 1200, h2: 3, l: L, x: { bodyLinks: L } }),
      pg("/blog/bao-duong-may-cat-sat", { t: "Bảo dưỡng máy cắt sắt", x: { bodyLinks: [] } }), pg("/blog/loi-may-cat-sat", { t: "Lỗi máy cắt sắt", x: { bodyLinks: [] } })], {});
    return r.clusters[0].pillars.length;
  });
  t("KW", "Ý định địa phương: thuê máy xúc ở đâu hà nội", "local", function () { return T.kwIntent("thuê máy xúc ở đâu hà nội"); });
  t("KW", "Xe tải không bị coi là địa phương", "buy", function () { return T.kwIntent("giá xe tải mini"); });
  t("KW", "Gom cụm: chứa trọn từ đầu cụm và dài hơn 1 từ → cùng cụm", 1, function () {
    return A.keywordResearch({ manual: ["máy xúc mini", "máy xúc mini kubota"] }).clusters.length;
  });
  t("KW", "Bỏ từ không chung từ nào với hạt giống; giữ truy vấn GSC", ["máy xúc mini", "xe lu"], function () {
    var r = A.keywordResearch({ seeds: ["máy xúc mini"], suggestions: { "máy xúc mini": ["bánh trung thu"] }, gscRows: [{ query: "xe lu", impressions: 50, clicks: 1, position: 9, page: D + "/xe-lu" }] });
    return r.clusters.map(function (c) { return c.name; }).sort();
  });
  t("KW", "Từ nhập tay luôn giữ dù không chung từ với từ khóa gốc", ["máy xúc mini", "thuê cẩu"], function () {
    return A.keywordResearch({ seeds: ["máy xúc mini"], manual: ["thuê cẩu"] }).clusters.map(function (c) { return c.name; }).sort();
  });
  t("SD", "Link trỏ vào chỉ đếm link trong nội dung (bodyLinks), bỏ menu", 1, function () {
    var P = [pg("/x", { t: "Máy hàn que" }), pg("/a", { l: [D + "/x"], x: { bodyLinks: [D + "/x"] } }), pg("/b", { l: [D + "/x"], x: { bodyLinks: [] } })];
    return A.strikingDistance([sdr("máy hàn que", "/x", 200, 6)], P, {}).pages[0].check.inlinks;
  });
  t("PP", "Ít link nội bộ: chỉ link menu → báo fewLinks", true, function () {
    var p = pg("/a", { l: [D + "/b", D + "/c", D + "/d"], x: { bodyLinks: [D + "/b"] } });
    return A.pagePriority([], [p], {}).pages[0].issues.indexOf("fewLinks") >= 0;
  });
  t("DC", "Mất dưới 5 click → bỏ (10→7); mất 5 → giữ (12→7)", ["ex.vn/b"], function () {
    return A.contentDecay([dr("/a", 7, 1000, 5), dr("/b", 7, 1000, 5)], [dr("/a", 10, 1000, 5), dr("/b", 12, 1000, 5)], [], {}).pages.map(function (x) { return x.key; });
  });
  t("KW", "Bỏ từ chứa tên thương hiệu", 1, function () { return A.keywordResearch({ manual: ["abcmart máy xúc", "máy xúc mini"], brandWords: ["ABCMart"] }).brandSkipped; });
  t("KW", "Trang có nguyên cụm trong title → tối ưu trang có sẵn", "optimize", function () {
    return A.keywordResearch({ manual: ["giá thuê máy xúc"], pages: [pg("/bang-gia", { t: "Bảng giá thuê máy xúc 2026" })] }).clusters[0].action;
  });
  t("KW", "Không có trang, ý định tìm hiểu → viết bài Cluster", "cluster", function () {
    return A.keywordResearch({ manual: ["cách vận hành máy xúc"], pages: [pg("/xe-lu", { t: "Xe lu" })] }).clusters[0].action;
  });
  t("KW", "Hai trang cùng nhận ≥ 10% hiển thị → cảnh báo tranh từ khóa", 2, function () {
    return A.keywordResearch({ gscRows: [{ query: "máy xúc mini", impressions: 600, clicks: 5, position: 7, page: D + "/a" }, { query: "máy xúc mini", impressions: 300, clicks: 2, position: 12, page: D + "/b" }] }).clusters[0].competing.length;
  });

  /* ---------- 10/12/2026: bản sửa 10 điểm + 5 quy tắc (docs mục 10) ---------- */
  function q2(q, a, b, ia, ib, pa, pb, ca, cb) { return [{ query: q, page: D + a, impressions: ia, clicks: ca || 1, position: pa || 5 }, { query: q, page: D + b, impressions: ib, clicks: cb || 1, position: pb || 6 }]; }
  t("10.1", "IDF có trần 3; từ có ở mọi trang = ln 2", [3, 0.69], function () { return [T.idf(1000, 1), T.idf(10, 10)]; });
  t("10.3", "Kubota U30 / Komatsu PC30: không thành Nghi trùng hay Trùng thật chỉ vì cùng máy xúc mini", 0, function () {
    var r = cp(["/san-pham/may-xuc-mini-kubota-u30", "Máy xúc mini Kubota U30"], ["/san-pham/may-xuc-mini-komatsu-pc30", "Máy xúc mini Komatsu PC30"]);
    return r.pairs.filter(function (p) { return p.level === "real" || p.level === "suspect"; }).length;
  });
  t("10.4", "Khác model nhưng Google cùng hiển thị cho 2 truy vấn chung → Trùng thật (GSC không loại khác model)", "real", function () {
    var rows = q2("máy xúc mini cũ", "/san-pham/may-xuc-mini-kubota-u30", "/san-pham/may-xuc-mini-komatsu-pc30", 300, 200).concat(q2("mua máy xúc mini", "/san-pham/may-xuc-mini-kubota-u30", "/san-pham/may-xuc-mini-komatsu-pc30", 200, 150));
    var r = cp(["/san-pham/may-xuc-mini-kubota-u30", "Máy xúc mini Kubota U30"], ["/san-pham/may-xuc-mini-komatsu-pc30", "Máy xúc mini Komatsu PC30"], rows); return r.pairs[0] && r.pairs[0].level;
  });
  t("10.4", "Mỗi URL 10 lượt, tổng 20 (ngưỡng 50) → Chưa đủ dữ liệu", "nodata", function () {
    var r = cp(["/a", "Xe lu"], ["/b", "Máy đầm"], q2("thiết bị x", "/a", "/b", 10, 10)); return r.pairs[0] && r.pairs[0].level;
  });
  t("10.4", "Ngưỡng tin cậy chỉnh được: gscMinImp = 20 → đủ dữ liệu (Nghi trùng)", "suspect", function () {
    var r = A.cannibalization([pg("/a", { t: "Xe lu" }), pg("/b", { t: "Máy đầm" })], q2("thiết bị x", "/a", "/b", 10, 10), { gscMinImp: 20 }); return r.pairs[0] && r.pairs[0].level;
  });
  t("10.4", "Hai URL cùng xuất hiện trên 3 truy vấn → Trùng thật, tin cậy cao; 1 truy vấn → Nghi trùng, tin cậy thấp", [["real", "high"], ["suspect", "low"]], function () {
    var P = [pg("/a", { t: "Xe lu" }), pg("/b", { t: "Máy đầm" }), pg("/c", { t: "Giàn giáo" }), pg("/d", { t: "Cẩu tháp" })];
    var rows = q2("q1", "/a", "/b", 100, 100).concat(q2("q2", "/a", "/b", 100, 100), q2("q3", "/a", "/b", 100, 100), q2("q4", "/c", "/d", 100, 100));
    return A.cannibalization(P, rows, {}).pairs.map(function (p) { return [p.level, p.conf]; });
  });
  t("10.4", "Truy vấn khác hoa/thường, dấu câu được gộp → tính 1 truy vấn", 1, function () {
    var r = cp(["/a", "Xe lu"], ["/b", "Máy đầm"], q2("Máy Xúc!", "/a", "/b", 60, 60).concat(q2("máy  xúc", "/a", "/b", 60, 60))); return r.pairs[0] && r.pairs[0].queries.length;
  });
  t("10.5", "A–B và B–C trùng thật, A–C không có bằng chứng → không có cặp A–C, cụm ghi 1 cặp chưa có bằng chứng", { ac: false, pages: 3, unlinked: 1 }, function () {
    var P = [pg("/a", { t: "Xe lu" }), pg("/b", { t: "Máy đầm" }), pg("/c", { t: "Giàn giáo" })];
    var rows = q2("q1", "/a", "/b", 100, 100).concat(q2("q2", "/a", "/b", 100, 100), q2("q3", "/b", "/c", 100, 100), q2("q4", "/b", "/c", 100, 100));
    var r = A.cannibalization(P, rows, {}), c = r.clusters[0];
    return { ac: r.pairs.some(function (p) { return /\/a$/.test(p.a) && /\/c$/.test(p.b) || /\/c$/.test(p.a) && /\/a$/.test(p.b); }), pages: c.pages.length, unlinked: c.unlinked };
  });
  t("10.6", "URL ưu tiên xem xét: hợp ý định nhóm truy vấn (giá) thắng trang nhiều click hơn", "/bang-gia-may-xuc-mini", function () {
    var P = [pg("/blog/cach-chon-may-xuc-mini", { t: "Cách chọn máy xúc mini" }), pg("/bang-gia-may-xuc-mini", { t: "Bảng giá máy xúc mini" })];
    var rows = q2("giá máy xúc mini", "/blog/cach-chon-may-xuc-mini", "/bang-gia-may-xuc-mini", 500, 400, 5, 6, 60, 40).concat(q2("bảng giá máy xúc mini", "/blog/cach-chon-may-xuc-mini", "/bang-gia-may-xuc-mini", 300, 300, 6, 5, 40, 30));
    var r = A.cannibalization(P, rows, {}); return r.clusters[0].keep && r.clusters[0].keep.replace(D, "");
  });
  t("10.6", "Chỉ có dữ liệu quét → chưa đủ dữ liệu để chọn URL", { keep: null, sure: false }, function () {
    var r = cp(["/a", "Máy cắt sắt mini cầm tay"], ["/b", "Máy cắt sắt mini cầm tay giá rẻ"]); return { keep: r.clusters[0].keep, sure: r.clusters[0].keepSure };
  });
  t("10.3", "Mỗi cặp có lý do", true, function () { var r = cp(["/san-pham/may-cat-sat-gq40", "Máy cắt sắt GQ40"], ["/san-pham/may-cat-sat-gq50", "Máy cắt sắt GQ50"]); return r.pairs[0].reasons.length > 0; });
  var cats6 = function () { return [pg("/danh-muc/may-xuc-mini", { t: "Máy xúc mini" }), pg("/danh-muc/may-xuc-banh-lop", { t: "Máy xúc bánh lốp" }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/danh-muc/may-cat", { t: "Máy cắt" })]; };
  t("10.2", "Bài chỉ có từ chung (máy xúc), không có từ nhận diện Core → không gắn", 0, function () {
    var r = A.topicMap(cats6().concat([pg("/blog/kinh-nghiem-may-xuc", { t: "Kinh nghiệm chọn máy xúc" })]), {});
    return r.clusters.reduce(function (a, c) { return a + c.outer.length; }, 0);
  });
  t("10.2", "Bài có từ nhận diện (mini) → gắn vào Máy xúc mini", "/danh-muc/may-xuc-mini", function () {
    var r = A.topicMap(cats6().concat([pg("/blog/bao-duong-may-xuc-mini", { t: "Bảo dưỡng máy xúc mini" })]), {});
    var c = r.clusters.filter(function (c) { return c.outer.length; })[0]; return c ? c.core.url.replace(D, "") : null;
  });
  t("10.2", "Pillar: bài sát chủ đề 1.100 chữ thắng bài 3.000 chữ ít liên quan", "/blog/huong-dan-may-cat-sat", function () {
    var all = ["/blog/huong-dan-may-cat-sat", "/blog/may-cat-sat-kinh-nghiem-thuc-te-tong-hop-tu-tho-lau-nam", "/blog/bao-duong-may-cat-sat", "/blog/loi-may-cat-sat"].map(function (p) { return D + p; });
    function others(i) { return all.filter(function (_, j) { return j !== i; }); }
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }),
      pg("/blog/huong-dan-may-cat-sat", { t: "Hướng dẫn máy cắt sắt", w: 1100, h2: 3, l: others(0) }),
      pg("/blog/may-cat-sat-kinh-nghiem-thuc-te-tong-hop-tu-tho-lau-nam", { t: "Máy cắt sắt kinh nghiệm thực tế tổng hợp từ thợ lâu năm", w: 3000, h2: 6, l: others(1) }),
      pg("/blog/bao-duong-may-cat-sat", { t: "Bảo dưỡng máy cắt sắt" }), pg("/blog/loi-may-cat-sat", { t: "Lỗi máy cắt sắt" })], {});
    var p = r.clusters[0].pillars[0]; return p ? p.page.url.replace(D, "") : null;
  });
  t("10.2", "Hai Core sát điểm nhau (Core 2 đạt ≥ 85% Core 1) → Chưa rõ thuộc cụm nào", 1, function () {
    return A.topicMap([pg("/danh-muc/may-khoan-go-cam-tay-pin", { t: "Máy khoan gỗ cầm tay pin" }), pg("/danh-muc/may-khoan-sat-cam-tay", { t: "Máy khoan sắt cầm tay" }), pg("/danh-muc/may-han", { t: "Máy hàn" }),
      pg("/blog/khoan-go-va-khoan-sat", { t: "Máy khoan gỗ cầm tay và máy khoan sắt cầm tay dùng pin" })], {}).unclear.length;
  });
  var bd = function (x) { return pg("/cho-thue-may-xuc-mini", { t: "Cho thuê máy xúc mini giá rẻ", h1: "Dịch vụ cho thuê máy xúc mini", x: x }); };
  t("10.2", "Khoảng trống: thiếu địa danh Bình Dương → Đáp ứng một phần, gợi ý trang gần", { status: "partial", near: "/cho-thue-may-xuc-mini" }, function () {
    var g = A.topicMap([bd()], { queries: [{ q: "thuê máy xúc mini tại Bình Dương", imp: 200, src: "gsc" }] }).gaps[0];
    return g ? { status: g.status, near: g.near && g.near.replace(D, "") } : null;
  });
  t("10.2", "Khoảng trống: Bình Dương có trong nội dung thân bài → Đáp ứng", 0, function () {
    return A.topicMap([bd({ terms: [["binh", 3], ["duong", 3], ["binh_duong", 3]] })], { queries: [{ q: "thuê máy xúc mini tại Bình Dương", imp: 200, src: "gsc" }] }).gaps.length;
  });
  t("10.2", "Khoảng trống: Bình Dương nằm trong H2 → Đáp ứng", 0, function () {
    return A.topicMap([bd({ heads: [[2, "Cho thuê máy xúc mini ở Bình Dương"]] })], { queries: [{ q: "thuê máy xúc mini tại Bình Dương", imp: 200, src: "gsc" }] }).gaps.length;
  });
  t("10.2", "Khoảng trống: truy vấn GSC dưới 10 lượt → Chưa đủ dữ liệu", "nodata", function () {
    var g = A.topicMap([pg("/xe-lu", { t: "Xe lu" })], { queries: [{ q: "giàn giáo nêm", imp: 5, src: "gsc" }] }).gaps[0]; return g && g.status;
  });

  /* ---------- 12. Cannibalization: giống nội dung, độ dài dữ liệu, độ ổn định (10/12/2026) ---------- */
  var xy = function () { return [pg("/a", { t: "Xe lu" }), pg("/b", { t: "Máy đầm" })]; };
  var q3 = function () { return q2("q1", "/a", "/b", 100, 100).concat(q2("q2", "/a", "/b", 100, 100), q2("q3", "/a", "/b", 100, 100)); };
  t("12.1", "Chỉ dữ liệu quét → Chỉ giống nội dung (content), cụm cũng content", [true, true], function () {
    var r = cp(["/a", "Máy cắt sắt mini cầm tay"], ["/b", "Máy cắt sắt mini cầm tay giá rẻ"]); return [r.pairs[0].content, r.clusters[0].content];
  });
  t("12.1", "Có truy vấn GSC chung → không phải content", false, function () { return A.cannibalization(xy(), q3(), {}).pairs[0].content; });
  t("12.2", "Dữ liệu 14 ngày → 3 truy vấn vẫn chỉ tin cậy trung bình", "medium", function () { return A.cannibalization(xy(), q3(), { gscDays: 14 }).pairs[0].conf; });
  t("12.2", "Dữ liệu 28 ngày → giữ tin cậy cao", "high", function () { return A.cannibalization(xy(), q3(), { gscDays: 28 }).pairs[0].conf; });
  t("12.3", "Tranh nhau ở 2/3 kỳ → ổn định", [2, 3, true], function () {
    var p = A.cannibalization(xy(), q3(), { gscPeriods: [q2("q1", "/a", "/b", 50, 50), q2("q1", "/a", "/b", 50, 50), []] }).pairs[0]; return [p.periods, p.nPeriods, p.stable];
  });
  t("12.3", "Chỉ 1/3 kỳ → tin cậy thấp, không ổn định", ["low", false], function () {
    var p = A.cannibalization(xy(), q3(), { gscPeriods: [q2("q1", "/a", "/b", 50, 50), [], []] }).pairs[0]; return [p.conf, p.stable];
  });
  t("12.3", "Chỉ 1 kỳ dữ liệu → không xét ổn định, giữ tin cậy cao", ["high", null], function () {
    var p = A.cannibalization(xy(), q3(), { gscPeriods: [q2("q1", "/a", "/b", 50, 50)] }).pairs[0]; return [p.conf, p.stable];
  });
  t("12.3", "Cặp ổn định xếp trước cặp không ổn định", "/c", function () {
    var P = xy().concat([pg("/c", { t: "Giàn giáo" }), pg("/d", { t: "Cẩu tháp" })]);
    var rows = q3().concat(q2("q4", "/c", "/d", 100, 100), q2("q5", "/c", "/d", 100, 100), q2("q6", "/c", "/d", 100, 100));
    var per = [q2("q4", "/c", "/d", 50, 50), q2("q4", "/c", "/d", 50, 50).concat(q2("q1", "/a", "/b", 50, 50))];
    var r = A.cannibalization(P, rows, { gscPeriods: per }); return r.pairs[0].a.replace(D, "");
  });
  t("12.4", "Độ chính xác: 6 sai / 4 đúng ở mức Tranh truy vấn → gợi ý xem lại ngưỡng", { wrong: 6, ok: 4, rate: 60, warn: true }, function () {
    var dec = {}; for (var i = 0; i < 10; i++) dec["k" + i] = { st: i < 6 ? "ignored" : "issue", lv: "real" };
    var s = A.canAccuracy(dec, []).real; return { wrong: s.wrong, ok: s.ok, rate: s.rate, warn: s.warn };
  });
  t("12.4", "Dưới 10 kết luận → chưa gợi ý", false, function () { var s = A.canAccuracy({ a: { st: "ignored", lv: "suspect" } }, []).suspect; return s.warn; });

  /* ---------- 11. Điểm chủ đề, ý định, độ tin cậy, kiểm tra cấp website (10/12/2026) ---------- */
  function ptOf(r, path) { return r.pt[(D + path).toLowerCase()] || r.pt[D + path]; }
  function rel(k) { return k ? k.replace(D.toLowerCase(), "").replace(D, "") : k; }
  t("11.2", "Ý định: bài 'Cách chọn…' = Thông tin; danh mục không có từ ý định = Giao dịch (đoán theo loại)", ["info", false, "buy", true], function () {
    var r = A.topicMap(cats6().concat([pg("/blog/cach-chon-may-xuc-mini", { t: "Cách chọn máy xúc mini" })]), {});
    var a = ptOf(r, "/blog/cach-chon-may-xuc-mini"), c = ptOf(r, "/danh-muc/may-xuc-mini"); return [a.intent, a.intentGuess, c.intent, c.intentGuess];
  });
  t("11.3", "Bài có từ nhận diện (mini) → chủ đề chính Máy xúc mini, không cần xem xét", ["/danh-muc/may-xuc-mini", null], function () {
    var r = A.topicMap(cats6().concat([pg("/blog/bao-duong-may-xuc-mini", { t: "Bảo dưỡng máy xúc mini", x: { lead: "Bảo dưỡng máy xúc mini đúng cách giúp máy bền" } })]), {});
    var a = ptOf(r, "/blog/bao-duong-may-xuc-mini"); return [rel(a.topic), a.review];
  });
  t("11.3", "Bài chỉ có từ chung (máy xúc) → chưa rõ chủ đề, cần xem xét", [null, "low"], function () {
    var a = ptOf(A.topicMap(cats6().concat([pg("/blog/kinh-nghiem-may-xuc", { t: "Kinh nghiệm chọn máy xúc" })]), {}), "/blog/kinh-nghiem-may-xuc"); return [rel(a.topic), a.review];
  });
  t("11.3", "Hai danh mục sát điểm → cần xem xét (hai chủ đề sát điểm)", "close", function () {
    var a = ptOf(A.topicMap([pg("/danh-muc/may-khoan-go-cam-tay-pin", { t: "Máy khoan gỗ cầm tay pin" }), pg("/danh-muc/may-khoan-sat-cam-tay", { t: "Máy khoan sắt cầm tay" }), pg("/danh-muc/may-han", { t: "Máy hàn" }),
      pg("/blog/khoan-go-va-khoan-sat", { t: "Máy khoan gỗ cầm tay và máy khoan sắt cầm tay dùng pin" })], {}), "/blog/khoan-go-va-khoan-sat"); return a.review;
  });
  t("11.3", "Cùng mã model với sản phẩm → chủ đề là sản phẩm đó, giống bản đồ (docs 23.1)", ["/san-pham/may-xuc-mini-kubota-u30", "/san-pham/may-xuc-mini-kubota-u30"], function () {
    var r = A.topicMap(cats6().concat([pg("/san-pham/may-xuc-mini-kubota-u30", { t: "Máy xúc mini Kubota U30", x: { crumbs: [D + "/danh-muc/may-xuc-mini"] } }), pg("/blog/review-u30", { t: "Đánh giá Kubota U30 sau 1 năm" })]), {});
    var a = ptOf(r, "/blog/review-u30"); return [rel(a.topic), rel(a.best)];
  });
  t("11.3", "Link trong nội dung tới chủ đề làm tăng điểm", true, function () {
    var base = function (x) { return ptOf(A.topicMap(cats6().concat([pg("/blog/bao-duong-may-xuc-mini", Object.assign({ t: "Bảo dưỡng máy xúc mini" }, x))]), {}), "/blog/bao-duong-may-xuc-mini").score; };
    return base({ x: { bodyLinks: [D + "/danh-muc/may-xuc-mini"], linkTexts: [[D + "/danh-muc/may-xuc-mini", "máy xúc mini"]] }, l: [D + "/danh-muc/may-xuc-mini"] }) > base({});
  });
  t("11.3", "Có bằng chứng kèm theo", true, function () {
    var a = ptOf(A.topicMap(cats6().concat([pg("/blog/bao-duong-may-xuc-mini", { t: "Bảo dưỡng máy xúc mini" })]), {}), "/blog/bao-duong-may-xuc-mini"); return a.ev.length > 0;
  });
  t("11.3", "Sản phẩm có danh mục cha → chủ đề chính là danh mục, tin cậy Cao", ["/danh-muc/may-xuc-mini", "high"], function () {
    var a = ptOf(A.topicMap(cats6().concat([pg("/san-pham/may-xuc-mini-kubota-u30", { t: "Máy xúc mini Kubota U30", x: { crumbs: [D + "/danh-muc/may-xuc-mini"] } })]), {}), "/san-pham/may-xuc-mini-kubota-u30"); return [rel(a.topic), a.level];
  });
  /* ---------- 13. Kết luận thủ công, gợi ý trọng số (10/12/2026) ---------- */
  var csM = function (manual) { return A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/blog/bao-duong-may-cat-sat", { t: "Bảo dưỡng máy cắt sắt" })], { manual: manual }); };
  var KC = (D + "/danh-muc/may-cat-sat"), KH = (D + "/danh-muc/may-han"), KB = (D + "/blog/bao-duong-may-cat-sat");
  function inCl(r, core, page) { var c = r.clusters.filter(function (c) { return c.core.key === core; })[0]; return !!c && c.outer.some(function (o) { return o.page.key === page; }); }
  t("13.2", "Bạn đổi chủ đề sang Máy hàn → hiển thị Máy hàn, máy vẫn ghi Máy cắt sắt, bài nằm trong cụm Máy hàn", [true, true, true, null], function () {
    var m = {}; m[KB] = { topic: KH }; var r = csM(m), o = r.pt[KB];
    return [o.topic === KH, o.machine.topic === KC, inCl(r, KH, KB), o.review];
  });
  t("13.2", "Chọn “không thuộc chủ đề nào” → mồ côi, chủ đề rỗng, không báo sai nhánh", [null, true, 0], function () {
    var m = {}; m[KB] = { topic: "none" }; var r = csM(m); return [r.pt[KB].topic, r.orphan.some(function (x) { return x.key === KB; }), r.check.wrong.length];
  });
  t("13.1", "Chỉ sửa ý định → chủ đề giữ của máy, ý định của bạn", [true, "buy", false, true], function () {
    var m = {}; m[KB] = { intent: "buy" }; var o = csM(m).pt[KB]; return [o.topic === KC, o.intent, !!o.manualTopic, !!o.manualIntent];
  });
  t("13.2", "Kết luận của URL không còn → giữ, không dùng, đếm 1", 1, function () { var m = {}; m[D + "/blog/da-xoa"] = { topic: KH }; return csM(m).manualGone; });
  t("13.1", "Máy lưu điểm thành phần 5 tiêu chí cho nhánh", 5, function () { var f = csM({}).pt[KB].feat; return f && f[KC] && f[KC].length; });
  t("13.3", "Đổi ý định không làm chủ đề tính sai", { tOk: 1, tWrong: 0, iOk: 0, iWrong: 1 }, function () {
    var a = A.tmAccuracy({ x: { topic: "T1", m: { topic: "T1", intent: "info", level: "high" } }, y: { intent: "buy", m: { topic: "T2", intent: "info", level: "mid" } } });
    return { tOk: a.topic.ok, tWrong: a.topic.wrong, iOk: a.intent.ok, iWrong: a.intent.wrong };
  });
  function recs(n) { var o = {}; for (var i = 0; i < n; i++) o["k" + i] = { topic: "B", m: { topic: "A", level: "mid", feat: { A: [0.9, 0.9, 0, 0.6, 0], B: [0.2, 0.2, 0, 0.6, 1] } } }; return o; }
  t("13.4", "Dưới 30 kết luận → chưa gợi ý", false, function () { return A.tmSuggestW(recs(20)).enough; });
  t("13.4", "40 kết luận đều nghiêng về link → gợi ý tăng trọng số link, kiểm tra trên phần không dùng để chọn, cho Áp dụng", [true, true, true, 0], function () {
    var s = A.tmSuggestW(recs(40)); return [s.enough, s.best.w.link > 0.2, s.canApply, s.def.test];
  });

  /* ---------- 14. Từ đồng nghĩa theo ngành (10/12/2026) ---------- */
  var bt = function (o) { return A.cannibalization([pg("/blog/bao-tri-may-xuc-mini-kubota", { t: "Bảo trì máy xúc mini Kubota" }), pg("/blog/bao-duong-may-xuc-mini-kubota", { t: "Bảo dưỡng máy xúc mini Kubota" })], [], o); };
  t("14.1", "Bảo trì = bảo dưỡng → hai bài giống nhau hơn", true, function () {
    var a = bt({}).pairs[0], b = bt({ syn: [["bảo dưỡng", "bảo trì"]] }).pairs[0]; return !!b && (!a || b.score > a.score);
  });
  t("14.1", "Nhóm chứa mã model (GQ40, GQ50) không gộp → vẫn khác model, Nghi trùng thấp", "low", function () {
    var r = A.cannibalization([pg("/san-pham/may-cat-sat-gq40", { t: "Máy cắt sắt GQ40" }), pg("/san-pham/may-cat-sat-gq50", { t: "Máy cắt sắt GQ50" })], [], { syn: [["gq40", "gq50"]] }); return r.pairs[0] && r.pairs[0].level;
  });
  t("14.1", "Topical Map: bài “Bảo trì máy đào mini” gắn vào danh mục Máy xúc mini khi máy đào = máy xúc, có bằng chứng đồng nghĩa", [true, true], function () {
    var r = A.topicMap([pg("/danh-muc/may-xuc-mini", { t: "Máy xúc mini" }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/blog/bao-tri-may-dao-mini", { t: "Bảo trì máy đào mini" })], { syn: [["máy xúc", "máy đào"]] });
    var o = r.pt[D + "/blog/bao-tri-may-dao-mini"]; return [!!o && o.topic === D + "/danh-muc/may-xuc-mini", !!o && o.ev.some(function (e) { return /đồng nghĩa/.test(e); })];
  });
  t("14.2", "Ứng viên: bảo dưỡng / bảo trì đứng cùng ngữ cảnh → thành cặp nghi đồng nghĩa, hiển thị có dấu", true, function () {
    var P = [["/a", "Bảo dưỡng máy xúc"], ["/b", "Bảo trì máy xúc"], ["/c", "Bảo dưỡng máy cắt"], ["/d", "Bảo trì máy cắt"]].map(function (x) { return pg(x[0], { t: x[1] }); });
    return A.synCandidates(P, []).pairs.some(function (p) { return p.indexOf("dưỡng") >= 0 && p.indexOf("trì") >= 0; });
  });
  t("14.4", "Đọc kết quả AI: bỏ khối ```, bỏ từ không có trên web, bỏ mã model, nhóm < 2 từ bị loại, nhóm chồng nhóm đã lưu báo đã có", { ok: [["bảo dưỡng", "bảo trì"]], bad: 2, dup: 1 }, function () {
    var txt = "Đây là kết quả:\n```json\n[{\"words\":[\"bảo dưỡng\",\"bảo trì\",\"tu sửa\"],\"reason\":\"cùng nghĩa\",\"confidence\":\"cao\"},{\"words\":[\"GQ40\",\"GQ50\"],\"reason\":\"x\"},{\"words\":[\"máy xúc\",\"máy đào\"]},{\"words\":[\"giá\",\"chi phí\"]}]\n```";
    var r = A.synParse(txt, ["bao", "duong", "tri", "may", "xuc", "dao", "gia"], [["máy đào", "máy cuốc"]]);
    return { ok: r.ok.filter(function (g) { return !g.dup; }).map(function (g) { return g.words; }).slice(0, 1), bad: r.bad.length, dup: r.ok.filter(function (g) { return g.dup; }).length };
  });
  t("14.3", "Prompt có danh sách ứng viên và yêu cầu JSON", true, function () { var s = A.synPrompt({ words: ["bảo dưỡng"], pairs: [["bảo dưỡng", "bảo trì"]] }, { name: "X", domain: "ex.vn" }); return /bảo dưỡng/.test(s) && /"words"/.test(s); });

  /* ---------- 15. v1.1 (19/12/2026) ---------- */
  t("15.1", "Từ thương mại: từ đơn và cặp toàn từ thương mại bị loại; cặp lẫn từ chủ đề, 'ban', 'nhat' giữ", [true, true, false, false, false, false], function () {
    return ["nhanh", "cong trinh", "thue may", "sat 380v", "ban", "nhat"].map(T.tmComm);
  });
  t("15.1", "Bài chỉ chung đuôi quảng cáo (giao nhanh tận nơi) với Core → mồ côi, không gộp nhầm", [0, 1], function () {
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt giao nhanh tận nơi" }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/blog/giao-nhanh-tan-noi", { t: "Giao nhanh tận nơi trong ngày" })], {});
    var c = r.clusters.filter(function (c) { return /may-cat-sat/.test(c.core.key); })[0]; return [c.outer.length, r.orphan.length];
  });
  t("15.1", "Máy đầm bàn: 'bàn' là từ chủ đề → bài vẫn gắn đúng", 1, function () {
    var r = A.topicMap([pg("/danh-muc/may-dam-ban", { t: "Máy đầm bàn" }), pg("/danh-muc/may-dam-coc", { t: "Máy đầm cóc" }), pg("/blog/cach-dung-may-dam-ban", { t: "Cách dùng máy đầm bàn" })], {});
    return r.clusters.filter(function (c) { return /dam-ban/.test(c.core.key); })[0].outer.length;
  });
  var tplPages = function (extra) { return many(24, function (i) { return pg("/blog/bai-" + i, { t: "Bài số " + i + " chủ đề " + i, x: { heads: [[1, "Bài " + i]].concat(i <= 10 ? [[2, "Câu hỏi thường gặp"]] : []).concat([[2, "Phần riêng " + i]]).concat([[3, "Hotline 0348"], [3, "Đổi trả miễn phí"], [3, "Chính sách hậu mãi"]]) } }); }).concat(extra || []); };
  t("15.2", "Khối 3 tiêu đề lặp liền nhau trên mọi trang → tiêu đề khung; tiêu đề phổ biến đứng riêng (Câu hỏi thường gặp, 10/24 trang) → giữ", ["chinh sach hau mai", "doi tra mien phi", "hotline 0348"], function () {
    return A.topicMap(tplPages(), {}).tplHeads.map(function (h) { return h.key; }).sort();
  });
  t("15.2", "Tiêu đề giống nhau lặp ('x','x','x') không tính là khối khung", 0, function () {
    return A.topicMap(many(24, function (i) { return pg("/blog/b-" + i, { t: "Bài " + i, h2: 3 }); }), {}).tplHeads.length;
  });
  t("15.3", "Pillar không có link qua lại với bài cùng cụm vẫn được ĐỀ XUẤT (suggest) khi đủ chữ + 3 tiêu đề H2/H3", [1, true], function () {
    var h = { heads: [[3, "Cấu tạo"], [3, "Cách chọn"], [3, "Bảo dưỡng"]] };
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }), pg("/danh-muc/may-han", { t: "Máy hàn" }),
      pg("/blog/tong-quan-may-cat-sat", { t: "Tổng quan máy cắt sắt", w: 1500, x: h }), pg("/blog/loi-may-cat-sat", { t: "Lỗi máy cắt sắt" }), pg("/blog/gia-may-cat-sat", { t: "Giá máy cắt sắt" })], {});
    var c = r.clusters.filter(function (c) { return /may-cat-sat/.test(c.core.key); })[0]; return [c.pillars.length, !!(c.pillars[0] && c.pillars[0].suggest)];
  });
  t("15.3", "Pillar chọn tay → không phải đề xuất", false, function () {
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/blog/tong-quan-may-cat-sat", { t: "Tổng quan máy cắt sắt" }), pg("/blog/loi-may-cat-sat", { t: "Lỗi máy cắt sắt" })], { cls: { "https://ex.vn/blog/tong-quan-may-cat-sat": "pillar" } });
    var c = r.clusters.filter(function (c) { return /may-cat-sat/.test(c.core.key); })[0]; return c.pillars[0].suggest;
  });
  t("15.1", "Từ chủ đề chính theo tên trang, bỏ từ có ở mọi Core ('máy'): Core 'Máy đầm bàn thủy lực' → bài 'Máy uốn sắt thủy lực bàn giao' không gắn", 0, function () {
    var r = A.topicMap([pg("/danh-muc/may-dam-ban", { t: "Máy đầm bàn thủy lực", h1: "Thủy lực đầm bàn" }), pg("/danh-muc/may-uon", { t: "Máy uốn" }), pg("/blog/may-uon-sat-thuy-luc", { t: "Máy uốn sắt thủy lực bàn giao" })], {});
    return r.clusters.filter(function (c) { return /dam-ban/.test(c.core.key); })[0].outer.length;
  });
  t("15.1", "Cụm hỗn hợp 'giá máy xúc': bài vẫn gắn vào Máy xúc", 1, function () {
    var r = A.topicMap([pg("/danh-muc/may-xuc", { t: "Máy xúc giá tốt" }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/blog/gia-may-xuc", { t: "Giá máy xúc mới nhất" })], {});
    return r.clusters.filter(function (c) { return /may-xuc/.test(c.core.key); })[0].outer.length;
  });
  t("15.2", "H1 xen giữa ngắt khối: 3 tiêu đề lặp bị H1 chia đôi → không phải khung", 0, function () {
    return A.topicMap(many(24, function (i) { return pg("/blog/c-" + i, { t: "Bài " + i, x: { heads: [[3, "Hotline"], [3, "Đổi trả"], [1, "Bài " + i], [3, "Hậu mãi"]] } }); }), {}).tplHeads.length;
  });
  t("15.3", "Pillar chọn tay ở Phân loại trang: page.manual = true, máy không đề xuất Pillar khác", [1, false], function () {
    var h = { heads: [[3, "A"], [3, "B"], [3, "C"]] };
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/blog/tong-quan-may-cat-sat", { t: "Tổng quan máy cắt sắt", w: 2000, x: h }), pg("/blog/loi-may-cat-sat", { t: "Lỗi máy cắt sắt" }), pg("/blog/gia-may-cat-sat", { t: "Giá máy cắt sắt" })], { cls: { "https://ex.vn/blog/loi-may-cat-sat": "pillar" } });
    var c = r.clusters.filter(function (c) { return /may-cat-sat/.test(c.core.key); })[0]; return [c.pillars.length, c.pillars[0].suggest];
  });
  t("15.5", "Ba nhóm đã gắn / chưa rõ / mồ côi không trùng và đủ toàn bộ bài viết", true, function () {
    var r = A.topicMap([pg("/danh-muc/may-cat", { t: "Máy cắt" }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/blog/a", { t: "Lỗi máy cắt" }), pg("/blog/b", { t: "Máy cắt máy hàn" }), pg("/blog/c", { t: "Du lịch" })], {});
    var k = []; r.clusters.forEach(function (c) { c.outer.forEach(function (x) { k.push(x.page.key); }); }); r.unclear.concat(r.orphan).forEach(function (p) { k.push(p.key); });
    return k.length === r.counts.outer && new Set(k).size === k.length;
  });
  var gt = function (extra, art) { var r = A.topicMap([pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/danh-muc/may-xuc", { t: "Máy xúc" })].concat(extra.map(function (e) { return pg(e[0], { t: e[1] }); }), [pg("/blog/bai", { t: art })]), {});
    var w = r.clusters.filter(function (c) { return c.outer.some(function (o) { return /\/blog\/bai$/.test(o.page.key); }); })[0]; return w ? w.core.key.replace(D, "") : r.unclear.length ? "chưa rõ" : "mồ côi"; };
  /* 19/12/2026: bỏ quy tắc "ưu tiên trang máy chính" (không đổi gì trên 2.393 trang, suy luận chưa đủ căn cứ) → không đủ bằng chứng thì chưa rõ */
  t("15.1", "GT412, chỉ trùng model, có trang máy + trang phụ tùng ngang điểm → chưa rõ (không tự suy đoán)", "chưa rõ", function () {
    return gt([["/san-pham/may-duoi-sat-gt412", "Máy duỗi sắt GT412"], ["/san-pham/phu-tung-gt412", "Phụ tùng máy duỗi sắt GT412"]], "Thuê máy GT412 tại Bình Dương");
  });
  t("15.1", "GT412, bài có 'phụ tùng' → vẫn vào trang phụ tùng", "/san-pham/phu-tung-gt412", function () {
    return gt([["/san-pham/may-duoi-sat-gt412", "Máy duỗi sắt GT412"], ["/san-pham/phu-tung-gt412", "Phụ tùng máy duỗi sắt GT412"]], "Thay phụ tùng máy GT412");
  });
  t("15.1", "GT412, chỉ có trang phụ tùng → giữ cách chấm cũ (vào trang phụ tùng)", "/san-pham/phu-tung-gt412", function () {
    return gt([["/san-pham/phu-tung-gt412", "Phụ tùng máy duỗi sắt GT412"]], "Thuê máy GT412 tại Bình Dương");
  });
  t("15.1", "Hai trang máy chính cùng model → giữ cách chấm cũ (ngang điểm → chưa rõ)", "chưa rõ", function () {
    return gt([["/san-pham/may-duoi-sat-gt412", "Máy duỗi sắt GT412"], ["/san-pham/may-cat-sat-gt412", "Máy cắt sắt GT412"]], "Thuê máy GT412 tại Bình Dương");
  });
  t("15.1", "Không trùng model → không ảnh hưởng: bài máy duỗi sắt vào trang máy duỗi sắt", "/san-pham/may-duoi-sat-gt412", function () {
    return gt([["/san-pham/may-duoi-sat-gt412", "Máy duỗi sắt GT412"], ["/san-pham/phu-tung-gt412", "Phụ tùng máy duỗi sắt GT412"]], "Cách dùng máy duỗi sắt an toàn");
  });
  t("15.1", "Trang phụ tùng: 'phù hợp' (bỏ dấu = 'phu') không thay cho cụm 'phụ tùng'", "mồ côi", function () {
    return gt([["/danh-muc/phu-tung-xe-lu", "Phụ tùng xe lu"]], "Xe lu phù hợp công trình nhỏ");
  });
  /* ---------- 16. So khớp có dấu cho ghép cụm (19/12/2026) ---------- */
  t("16.1", "normVNKeep: dấu tổ hợp = dựng sẵn, Đ→đ, gộp khoảng trắng, bỏ ký tự đặc biệt", ["máy", "đầm", "máy đầm", true], function () {
    return [T.normVNKeep("Ma\u0301y"), T.normVNKeep("ĐẦM"), T.normVNKeep("  Máy | đầm!! "), T.normVNKeep("đá") !== T.normVNKeep("da")];
  });
  t("16.1", "normVNKeep: hai kiểu dấu thanh về một (thuỷ=thủy, hoà=hòa, khoẻ=khỏe, Thuỷ lực); 'quý', 'hoàng', 'thuyền' giữ nguyên", ["thủy", "hòa", "khỏe", "thủy lực", "quý", "hoàng", "thuyền"], function () {
    return ["thuỷ", "hoà", "khoẻ", "Thuỷ lực", "quý", "hoàng", "thuyền"].map(T.normVNKeep);
  });
  var one = function (cores, art, l) { var r = A.topicMap(cores.map(function (c) { return pg(c[0], { t: c[1] }); }).concat([pg("/blog/bai", { t: art, l: l || [] })]), {});
    var w = r.clusters.filter(function (c) { return c.outer.some(function (o) { return /\/blog\/bai$/.test(o.page.key); }); })[0]; return w ? w.core.key.replace(D, "") : r.unclear.length ? "chưa rõ" : "mồ côi"; };
  t("16.2", "bán ≠ bàn: 'Bán gỗ thông' không vào danh mục 'Bàn gỗ'", "mồ côi", function () { return one([["/danh-muc/ban-go", "Bàn gỗ"], ["/danh-muc/ghe-nhua", "Ghế nhựa"]], "Bán gỗ thông giá sỉ"); });
  t("16.2", "tổng ≠ tông: 'Tổng hợp cắt mini' không vào 'Cắt bê tông' (bỏ dấu thì khớp 'cat' + 'tong' + link → thuật toán cũ gắn nhầm)", "mồ côi", function () { return one([["/danh-muc/cat-be-tong", "Cắt bê tông"], ["/danh-muc/han-thep", "Hàn thép"]], "Tổng hợp cắt mini", [D + "/danh-muc/cat-be-tong"]); });
  t("16.2", "Giữ nghĩa: 'Cách dùng bàn gỗ' vào 'Bàn gỗ'", "/danh-muc/ban-go", function () { return one([["/danh-muc/ban-go", "Bàn gỗ"], ["/danh-muc/ghe-nhua", "Ghế nhựa"]], "Cách lau bàn gỗ"); });
  t("16.3", "Bài viết không dấu vẫn vào Core có dấu (so theo cách cũ), có ghi 'so không dấu'", ["/danh-muc/may-dam-ban", true], function () {
    var r = A.topicMap([pg("/danh-muc/may-dam-ban", { t: "Máy đầm bàn" }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/blog/cach-dung", { t: "Cach dung may dam ban" })], {});
    var c = r.clusters.filter(function (c) { return c.outer.length; })[0]; return [c ? c.core.key.replace(D, "") : null, !!(c && c.outer[0].plain)];
  });
  t("16.3", "Core không dấu – bài có dấu vẫn gắn được", "/danh-muc/may-dam-ban", function () { return one([["/danh-muc/may-dam-ban", "May dam ban"], ["/danh-muc/may-han", "May han"]], "Cách dùng máy đầm bàn"); });
  t("16.3", "Website tiếng Anh (không dấu): ghép như cũ", "/category/mini-excavator", function () { return one([["/category/mini-excavator", "Mini excavator"], ["/category/welder", "Welding machine"]], "Mini excavator maintenance tips"); });
  t("16.2", "Từ thương mại có dấu: giá tốt, cho thuê bị loại; bàn, thuê máy không", [true, true, false, false], function () { return ["giá tốt", "cho thuê", "bàn", "thuê máy"].map(T.tmCommK); });
  t("16.4", "Dữ liệu cũ: từ nổi bật thân bài (p.terms không dấu) không làm bài vào Core", "mồ côi", function () {
    var r = A.topicMap([pg("/danh-muc/ban-go", { t: "Bàn gỗ" }), pg("/danh-muc/ghe-nhua", { t: "Ghế nhựa" }), pg("/blog/bai", { t: "Mẹo trang trí phòng", x: { terms: [["ban_go", 9], ["ban", 9], ["go", 9]] } })], {});
    return r.clusters.some(function (c) { return c.outer.length; }) ? "vào" : r.unclear.length ? "chưa rõ" : "mồ côi";
  });
  /* docs 16.7: kiểm thử đối kháng (ChatGPT 19/12/2026) — yêu cầu chung: không gắn nhầm; mồ côi/chưa rõ được chấp nhận */
  var oneH = function (cores, ti, h1) { var mk = function (p, t, h) { return { url: D + p, finalUrl: D + p, finalStatus: 200, title: t, h1text: [h || t], words: 300, heads: [], links: [], ldTypes: [] }; };
    var r = A.topicMap(cores.map(function (c) { return mk(c[0], c[1]); }).concat([mk("/blog/bai", ti, h1)]), {});
    if (r.unclear.length) return "chưa rõ"; var c = r.clusters.filter(function (c) { return c.outer.length; })[0]; return c ? c.core.key.replace(D, "") : "mồ côi"; };
  var BG = [["/danh-muc/ban-go", "Bàn gỗ"], ["/danh-muc/ghe-nhua", "Ghế nhựa"]];
  /* docs 23: một kết quả cho cả app, tên chủ đề phụ, Core chung, thuê/bán */
  var T23 = function (L) { return A.topicMap(L.map(function (x) { return pg(x[0], { t: x[1] }); }), {}); };
  var in23 = function (r, page) { var c = r.clusters.filter(function (c) { return c.outer.some(function (o) { return rel(o.page.key) === page; }); })[0]; return c ? rel(c.core.key) : null; };
  t("23.1", "Chủ đề ở Phân loại trang = chỗ đứng trên bản đồ, với mọi bài", 0, function () {
    var r = T23([["/danh-muc/may-cat-sat", "Máy cắt sắt"], ["/danh-muc/xe-lu", "Xe lu rung"], ["/danh-muc/may-han", "Máy hàn"], ["/blog/a", "Sửa máy cắt sắt tại Đồng Nai"], ["/blog/b", "Kinh nghiệm chọn xe lu rung"], ["/blog/c", "Tiệc tất niên công ty"]]), bad = 0;
    r.clusters.forEach(function (c) { c.outer.forEach(function (o) { if (r.pt[o.page.key].topic !== c.core.key) bad++; }); }); r.orphan.concat(r.unclear).forEach(function (p) { if (r.pt[p.key].topic) bad++; }); return bad;
  });
  t("23.1", "Bài khớp ngang nhiều chủ đề: chưa có chủ đề, có gợi ý trong số chủ đề đó", [null, "close", true], function () {
    var r = T23([["/danh-muc/may-khoan-go", "Máy khoan gỗ"], ["/danh-muc/may-khoan-sat", "Máy khoan sắt"], ["/danh-muc/may-han", "Máy hàn"], ["/blog/x", "Máy khoan gỗ và máy khoan sắt"]]), o = ptOf(r, "/blog/x"); return [o.topic, o.review, /may-khoan/.test(o.hint)];
  });
  t("23.2", "Tên chủ đề phụ không cắt đôi từ ghép: bỏ 'Cung cấp máy…', giữ 'nhà máy điện gió'", "nhà máy điện gió", function () {
    var r = T23([["/danh-muc/may-cat-sat", "Máy cắt sắt"], ["/danh-muc/may-han", "Máy hàn"], ["/blog/1", "Cung cấp máy cắt sắt tại nhà máy điện gió Bến Tre"], ["/blog/2", "Cung cấp máy cắt sắt tại nhà máy điện gió Gia Lai"]]); return r.clusters.filter(function (c) { return c.outer.length; })[0].subs[0].name;
  });
  var U23 = [["/danh-muc/may-xay-dung", "Cho thuê máy xây dựng"], ["/danh-muc/cat", "Máy cắt sắt xây dựng"], ["/danh-muc/uon", "Máy uốn sắt xây dựng"], ["/danh-muc/han", "Máy hàn xây dựng"], ["/danh-muc/dam", "Máy đầm xây dựng"], ["/danh-muc/tron", "Máy trộn xây dựng"], ["/danh-muc/khoan", "Máy khoan xây dựng"]];
  t("23.3", "Core chung: chữ 'xây dựng' đứng phụ không đủ; có nguyên cụm 'máy xây dựng' thì gắn", [null, "/danh-muc/may-xay-dung"], function () {
    var r = T23(U23.concat([["/blog/luat", "Tổng hợp luật xây dựng mới nhất"], ["/blog/vt", "Cho thuê máy xây dựng tại Vũng Tàu"]])); return [in23(r, "/blog/luat"), in23(r, "/blog/vt")];
  });
  t("23.4", "Thuê/bán: bài không nói thuê → trang bán cùng máy; bài thuê → trang thuê", ["/danh-muc/xe-lu-rung", "/danh-muc/cho-thue-xe-lu-rung"], function () {
    var r = T23([["/danh-muc/xe-lu-rung", "Xe lu rung"], ["/danh-muc/cho-thue-xe-lu-rung", "Cho thuê xe lu rung mini"], ["/danh-muc/may-han", "Máy hàn"], ["/blog/m", "Đánh giá xe lu rung mini"], ["/blog/t", "Thuê xe lu rung mini giá bao nhiêu"]]); return [in23(r, "/blog/m"), in23(r, "/blog/t")];
  });
  t("23.4", "Không có trang bán cùng máy → giữ trang thuê", "/danh-muc/cho-thue-xe-lu", function () { return in23(T23([["/danh-muc/cho-thue-xe-lu", "Cho thuê xe lu"], ["/danh-muc/may-han", "Máy hàn"], ["/blog/m", "Đánh giá xe lu Sakai"]]), "/blog/m"); });
  t("23.5", "Đối thủ dùng phân nhóm của bạn: chủ đề rỗng của bạn có 1 bài sau khi bạn xếp", true, function () {
    return /manual: opt\.manual/.test(String(GEO.Rival.compare));
  });
  /* docs 22: tích chọn, tự phân nhóm */
  var O22 = [["https://x/a", "Xe lu"], ["https://x/b", "Máy hàn"]];
  t("22", "Gõ đúng tên chủ đề (khác hoa thường) → chủ đề đó", ["https://x/a", "core"], function () { var r = GEO.Content.tmTarget(" xe LU ", O22, []); return [r.topic, r.kind]; });
  t("22", "Tên nhóm đã có, khác hoa thường → không tạo nhóm trùng", ["g:Phun vữa", "group"], function () { var r = GEO.Content.tmTarget("phun VỮA", O22, ["Phun vữa"]); return [r.topic, r.kind]; });
  t("22", "Tên mới → nhóm mới, bỏ ký tự HTML; ô trống → không làm gì", ["g:b Tin b", "new", null], function () { var r = GEO.Content.tmTarget("<b> Tin </b>".replace("/", ""), O22, []); return [r.topic, r.kind, GEO.Content.tmTarget("  ", O22, [])]; });
  t("22", "Xếp nhiều bài: lưu kết quả máy lúc sửa, giữ ý định đã chọn; bài không có dữ liệu bị bỏ qua", [2, "g:N", "buy", "https://x/a", false], function () { var T = { p1: { intent: "buy" } }, n = GEO.Content.tmAssign(T, ["p1", "p2", "p9"], "g:N", { p1: { topic: "https://x/a", intent: "info" }, p2: {} }, "s", "t"); return [n, T.p1.topic, T.p1.intent, T.p1.m.topic, "p9" in T]; });
  t("22", "Trả về máy: xóa kết luận, còn ý định thì giữ ý định", ["p1", "buy", false], function () { var T = { p1: { topic: "none", intent: "buy" }, p2: { topic: "g:N" } }; GEO.Content.tmAssign(T, ["p1", "p2"], "", { p1: {}, p2: {} }, "s", "t"); return [Object.keys(T).join(), T.p1.intent, !!T.p1.topic]; });
  var R22 = function (tp) { var k = D + "/blog/phun-vua", m = {}; if (tp) m[k] = { topic: tp }; return [A.topicMap([pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/danh-muc/xe-lu", { t: "Xe lu" }), pg("/blog/phun-vua", { t: "Máy phun vữa trát tường" })], { manual: m }), k]; };
  t("22", "Bài trong nhóm tự đặt không còn mồ côi, không vào Core nào, nhóm ghi ở pt", [1, 0, 0, "Phun vữa", 0], function () { var a = R22()[0], r = R22("g:Phun vữa"); return [a.orphan.length, r[0].orphan.length, r[0].clusters.reduce(function (s, c) { return s + c.outer.length; }, 0), r[0].pt[r[1]].group, r[0].manualGone]; });
  t("22", "Nhóm tự đặt không tính là trang Core đã mất; độ đúng coi như 'không thuộc Core'", [1, 0], function () { var a = A.tmAccuracy({ x: { topic: "g:N", m: { topic: null, level: "low" } } }); return [a.topic.ok, a.topic.wrong]; });
  /* docs 21: sửa cho ngành khác */
  var NG = [["/san-pham/tu-lanh", "Tủ lạnh"], ["/san-pham/quat-tran", "Quạt trần"], ["/san-pham/noi-com", "Nồi cơm"], ["/san-pham/ban-ui", "Bàn ủi"], ["/san-pham/loa-keo", "Loa kéo"], ["/san-pham/may-giat", "Máy giặt"]];
  t("21", "Nikon D90: d90 là mã model khi tiêu đề không nói sắt thép", "/san-pham/nikon-d90", function () { return oneH([["/san-pham/nikon-d90", "Máy ảnh Nikon D90"], ["/san-pham/nikon-d80", "Máy ảnh Nikon D80"]].concat(NG), "Đánh giá Nikon D90 sau 1 năm sử dụng"); });
  t("21", "SPF50 không phải mã model: sữa dưỡng thể không vào kem chống nắng", "mồ côi", function () { return oneH([["/san-pham/kcn", "Kem chống nắng Anessa SPF50"], ["/san-pham/pn", "Phấn nước Clio"]].concat(NG), "Sữa dưỡng thể SPF50 có tốt không"); });
  t("21", "'Top 10 mẫu' không phải chủ đề: chăn lụa không vào nệm gấp", "mồ côi", function () { return oneH([["/danh-muc/nem-gap", "Top 10 mẫu nệm gấp 3"], ["/danh-muc/ghe-nhua", "Ghế nhựa"], ["/danh-muc/ban-go", "Bàn gỗ"]].concat(NG), "Top 10 mẫu chăn lụa cho bé"); });
  t("21", "Túi 'Top Handle' (không có số) vẫn là chủ đề", "/san-pham/top-handle", function () { return oneH([["/san-pham/top-handle", "Túi Top Handle"], ["/san-pham/tui-tote", "Túi Tote"]].concat(NG), "Túi Top Handle phối đồ đi làm"); });
  var k21 = function (path, o) { var r = A.topicMap([pg(path, Object.assign({ w: 900 }, o)), pg("/san-pham/may-han", { t: "Máy hàn" })], {}); return r.pages.filter(function (p) { return p.key.indexOf(path) >= 0; })[0].kind; };
  t("21", "Trang CollectionPage + ItemList ở gốc → danh mục", "cat", function () { return k21("/den-chup-godox", { t: "Đèn chụp Godox", ld: ["CollectionPage", "ItemList"] }); });
  t("21", "CollectionPage không có ItemList (chuyên mục blog) → không phải danh mục bán hàng", "cluster", function () { return k21("/lam-dep", { t: "Làm đẹp", ld: ["CollectionPage"] }); });
  t("21", "CollectionPage + ItemList tên 'Tin tức…' → không phải danh mục bán hàng", "cluster", function () { return k21("/tin", { t: "Tin tức công nghệ", ld: ["CollectionPage", "ItemList"] }); });
  t("21", "/thuong-hieu/x → danh mục; /tour/x → sản phẩm", "cat,prod", function () { return k21("/thuong-hieu/gummi", { t: "Nệm Gummi" }) + "," + k21("/tour/da-nang", { t: "Tour Đà Nẵng 3 ngày" }); });
  t("21", "Bài viết có schema Article trong /tour/ vẫn là bài viết", "cluster", function () { return k21("/tour/kinh-nghiem-da-nang", { t: "Kinh nghiệm đi Đà Nẵng", ld: ["Article"] }); });
  /* docs 20: gom danh mục biến thể */
  t("20", "Bài thuê đầm cóc không nói thời hạn → danh mục chung, không vào 'theo tháng'", "/danh-muc/cho-thue-may-dam-coc", function () { return oneH([["/danh-muc/cho-thue-may-dam-coc", "Cho thuê máy đầm cóc"], ["/danh-muc/cho-thue-may-dam-coc-theo-thang", "Cho thuê máy đầm cóc theo tháng"], ["/danh-muc/may-han", "Máy hàn"]], "Thuê máy đầm cóc tại Long An giao nhanh"); });
  t("20", "Bài nói 'theo tháng' → danh mục 'theo tháng'", "/danh-muc/cho-thue-may-dam-coc-theo-thang", function () { return oneH([["/danh-muc/cho-thue-may-dam-coc", "Cho thuê máy đầm cóc"], ["/danh-muc/cho-thue-may-dam-coc-theo-thang", "Cho thuê máy đầm cóc theo tháng"], ["/danh-muc/may-han", "Máy hàn"]], "Thuê máy đầm cóc theo tháng giá rẻ"); });
  t("20", "Chỉ có 220V và 380V, bài không nói điện áp → không tự chọn bên nào (mồ côi, vì từ đặc trưng là 220v/380v)", "mồ côi", function () { return oneH([["/danh-muc/may-uon-sat-220v", "Máy uốn sắt 220V"], ["/danh-muc/may-uon-sat-380v", "Máy uốn sắt 380V"], ["/danh-muc/may-han", "Máy hàn"]], "Kinh nghiệm chọn máy uốn sắt cho công trình"); });
  /* docs 19: bài mồ côi — cổng danh mục, trang chính sách */
  t("19", "Trang 'Chính sách bảo mật' là loại Khác, không phải bài viết", "other", function () { var r = A.topicMap([pg("/pages/ps-01", { t: "Chính sách bảo mật" }), pg("/danh-muc/may-han", { t: "Máy hàn" })], {}); return r.pages.filter(function (p) { return /ps-01/.test(p.key); })[0].cls; });
  t("19", "Bài 'Giới thiệu máy uốn sắt mới' (không phải nguyên cụm 'Giới thiệu') vẫn là bài viết", "outer", function () { var r = A.topicMap([pg("/blog/gioi-thieu-may-uon-moi", { t: "Giới thiệu máy uốn sắt mới" }), pg("/danh-muc/may-han", { t: "Máy hàn" })], {}); return r.pages.filter(function (p) { return /may-uon-moi/.test(p.key); })[0].cls; });
  t("19", "Bài 'Hướng dẫn chọn máy hàn' không bị nhận là trang chính sách", "outer", function () { var r = A.topicMap([pg("/blog/huong-dan-chon-may-han", { t: "Hướng dẫn chọn máy hàn" }), pg("/danh-muc/may-han", { t: "Máy hàn" })], {}); return r.pages.filter(function (p) { return /huong-dan/.test(p.key); })[0].cls; });
  /* docs 18: Core gần trùng — (C) cỡ đường kính, (A) trang linh kiện, (B) thuê/bán */
  t("18", "(C) d16 không phải mã model: bài máy uốn sắt D16 không vào máy cắt sắt D16", "/danh-muc/may-uon-sat", function () { return oneH([["/danh-muc/may-uon-sat", "Máy uốn sắt"], ["/san-pham/may-cat-sat-d16", "Máy cắt sắt thủy lực D16"]], "Kinh nghiệm dùng máy uốn sắt D16"); });
  t("18", "(C) mã model thật vẫn nhận: GQ40", "/san-pham/may-cat-sat-gq40", function () { return oneH([["/san-pham/may-cat-sat-gq40", "Máy cắt sắt GQ40"], ["/danh-muc/may-han", "Máy hàn điện tử"]], "Hướng dẫn bảo dưỡng GQ40"); });
  t("18", "(A) Web khác: bài iPhone 15 không vào 'Ốp lưng iPhone 15'", "/san-pham/iphone-15", function () { return oneH([["/san-pham/iphone-15", "iPhone 15 Pro"], ["/san-pham/op-lung-iphone-15", "Ốp lưng iPhone 15 Pro"], ["/san-pham/sac-du-phong", "Sạc dự phòng"]], "Đánh giá iPhone 15 Pro sau 1 năm"); });
  t("18", "(B) Bài có 'thuê' → trang thuê", "/san-pham/cho-thue-may-uon-b16", function () { return oneH([["/san-pham/may-uon-b16", "Máy uốn sắt B16 Nhật Bản"], ["/san-pham/cho-thue-may-uon-b16", "Cho thuê máy uốn sắt B16 Nhật Bản"]], "Cho thuê máy uốn sắt B16 tại Bình Dương"); });
  t("18", "(B) Bài không có 'thuê' → trang bán", "/san-pham/may-uon-b16", function () { return oneH([["/san-pham/may-uon-b16", "Máy uốn sắt B16 Nhật Bản"], ["/san-pham/cho-thue-may-uon-b16", "Cho thuê máy uốn sắt B16 Nhật Bản"]], "Cách vận hành máy uốn sắt B16 Nhật Bản"); });
  t("18", "(B) Khác máy (khác từ chủ đề chính) → không phân xử, vẫn chưa rõ", "chưa rõ", function () { return oneH([["/san-pham/may-cat-b16", "Máy cắt sắt B16"], ["/san-pham/cho-thue-may-uon-b16", "Cho thuê máy uốn sắt B16"]], "Máy B16 dùng cho công trình"); });
  /* docs 17: bỏ câu quảng cáo sau dấu ngăn và cụm địa danh sau "tại" khi ghép cụm */
  var BD = [["/danh-muc/cho-thue-may-be-dai-sat", "Cho thuê máy bẻ đai sắt theo ngày - Thủ tục đơn giản, giao máy nhanh"], ["/danh-muc/may-han", "Máy hàn điện tử"], ["/danh-muc/long-den", "Long đền vuông máy cắt uốn sắt"]];
  t("17", "'Long Thành' không khớp 'Long đền' (vào Máy hàn)", "/danh-muc/may-han", function () { return oneH([["/danh-muc/long-den", "Long đền vuông máy cắt uốn sắt"], ["/danh-muc/may-han", "Máy hàn điện tử"]], "Cung cấp máy hàn tại Long Thành, Đồng Nai"); });
  t("17", "Web du lịch: Core có địa danh → bài giữ địa danh, vào đúng tour", "/danh-muc/tour-da-lat", function () { return oneH([["/danh-muc/tour-da-lat", "Tour Đà Lạt"], ["/danh-muc/tour-phu-quoc", "Tour Phú Quốc"]], "Kinh nghiệm du lịch tại Đà Lạt"); });
  t("17", "Web du lịch: bài Phú Quốc không vào tour Đà Lạt", "/danh-muc/tour-phu-quoc", function () { return oneH([["/danh-muc/tour-da-lat", "Tour Đà Lạt"], ["/danh-muc/tour-phu-quoc", "Tour Phú Quốc"]], "Ăn gì khi đi tour tại Phú Quốc"); });
  t("17", "Đoạn đầu chỉ có từ thương mại → ghép thêm đoạn sau", "/danh-muc/may-cat-sat", function () { return oneH([["/danh-muc/may-cat-sat", "Giá tốt - Máy cắt sắt"], ["/danh-muc/may-han", "Máy hàn"]], "Cách bảo dưỡng máy cắt sắt"); });
  t("17", "Không có dấu ngăn, không có 'tại' → như cũ", "/danh-muc/may-cat-sat", function () { return oneH([["/danh-muc/may-cat-sat", "Máy cắt sắt"], ["/danh-muc/may-han", "Máy hàn"]], "Cách dùng máy cắt sắt"); });
  t("16.7", "Khác nghĩa khi bỏ dấu: 'Máy bán hàng tự động' không vào 'Máy bàn'", "mồ côi", function () { return oneH([["/dm/may-ban", "Máy bàn"], ["/dm/may-han", "Máy hàn"]], "Máy bán hàng tự động"); });
  t("16.7", "Nhiều từ giống khi bỏ dấu: 'Bán gỗ thông' không vào 'Bàn gỗ thông'", "mồ côi", function () { return oneH([["/dm/ban-go-thong", "Bàn gỗ thông"], ["/dm/ghe-nhua", "Ghế nhựa"]], "Bán gỗ thông giá tốt"); });
  t("16.7", "Title có dấu, H1 không dấu → vẫn vào đúng Core (title đủ tín hiệu)", "/danh-muc/ban-go", function () { return oneH(BG, "Cách lau bàn gỗ", "Cach lau ban go"); });
  t("16.7", "Title không dấu, H1 có dấu → vẫn vào đúng Core", "/danh-muc/ban-go", function () { return oneH(BG, "Cach lau ban go", "Cách lau bàn gỗ"); });
  t("16.7", "Core có dấu, bài không dấu → so cũ; 'ban' là từ dừng cũ → mồ côi (giới hạn cũ, không gắn nhầm)", "mồ côi", function () { return oneH(BG, "Cach lau ban go"); });
  t("16.7", "Core không dấu, bài có dấu → so cũ → mồ côi như thuật toán cũ", "mồ côi", function () { return oneH([["/danh-muc/ban-go", "Ban go"], ["/danh-muc/ghe-nhua", "Ghe nhua"]], "Cách lau bàn gỗ"); });
  t("16.7", "Core không dấu 'May ban', bài 'Máy bán hàng' → không gắn nhầm", "mồ côi", function () { return oneH([["/dm/may-ban", "May ban"], ["/dm/may-han", "May han"]], "Máy bán hàng tự động"); });
  t("15.5", "Không có bài viết → 0–0; toàn bộ mồ côi → 0–0 (không chia cho 0)", [[0, 0], [0, 0]], function () {
    var a = A.topicMap([pg("/danh-muc/may-cat", { t: "Máy cắt" })], {}), b = A.topicMap([pg("/danh-muc/may-cat", { t: "Máy cắt" }), pg("/blog/du-lich", { t: "Du lịch Đà Lạt" })], {});
    return [[a.counts.assignLo, a.counts.assignHi], [b.counts.assignLo, b.counts.assignHi]];
  });
  t("15.5", "Độ gom cụm dạng khoảng: thấp = đã gắn/tổng, cao = (đã gắn + chưa rõ)/tổng", [50, 75], function () {
    var r = A.topicMap([pg("/danh-muc/may-cat", { t: "Máy cắt" }), pg("/danh-muc/may-han", { t: "Máy hàn" }),
      pg("/blog/loi-may-cat", { t: "Lỗi máy cắt" }), pg("/blog/meo-may-han", { t: "Mẹo máy hàn" }), pg("/blog/so-sanh", { t: "Máy cắt máy hàn" }), pg("/blog/du-lich", { t: "Du lịch Đà Lạt" })], {});
    return [r.counts.assignLo, r.counts.assignHi];
  });

  var cs = function (arts) { return A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt" }), pg("/danh-muc/may-han", { t: "Máy hàn" })].concat(arts.map(function (a) { return pg(a[0], { t: a[1] }); })), {}); };
  t("11.4", "Hai bài cùng ý định, chung từ riêng (bảo dưỡng) → một chủ đề phụ 2 bài; bài lẻ không thành chủ đề phụ", [1, 2], function () {
    var r = cs([["/blog/bao-duong-may-cat-sat-dinh-ky", "Bảo dưỡng máy cắt sắt định kỳ"], ["/blog/lich-bao-duong-may-cat-sat", "Lịch bảo dưỡng máy cắt sắt"], ["/blog/loi-may-cat-sat", "Lỗi máy cắt sắt"]]);
    var c = r.clusters.filter(function (c) { return /may-cat-sat/.test(c.core.key); })[0]; return [c.subs.length, c.subs[0] ? c.subs[0].pages.length : 0];
  });
  t("11.4", "Khác ý định (giá vs cách) → không chung chủ đề phụ", 0, function () {
    var r = cs([["/blog/gia-thay-luoi-may-cat-sat", "Giá thay lưỡi máy cắt sắt"], ["/blog/cach-thay-luoi-may-cat-sat", "Cách thay lưỡi máy cắt sắt"]]);
    return r.clusters.filter(function (c) { return /may-cat-sat/.test(c.core.key); })[0].subs.length;
  });
  t("11.5", "Danh mục không bài, không ai link tới trong nội dung → cô lập (không báo trùng ở thiếu bài)", [["/danh-muc/may-han"], []], function () {
    var r = cs([["/blog/loi-may-cat-sat", "Lỗi máy cắt sắt"]]); return [r.check.isolated.map(rel), r.check.thin.map(rel).filter(function (k) { return /may-han/.test(k); })];
  });
  t("11.5", "Danh mục không bài nhưng có link trong nội dung từ trang khác → thiếu bài chuyên sâu", [[], ["/danh-muc/may-han"]], function () {
    var r = A.topicMap([pg("/danh-muc/may-cat-sat", { t: "Máy cắt sắt", x: { bodyLinks: [D + "/danh-muc/may-han"] }, l: [D + "/danh-muc/may-han"] }), pg("/danh-muc/may-han", { t: "Máy hàn" }), pg("/blog/loi-may-cat-sat", { t: "Lỗi máy cắt sắt" })], {});
    return [r.check.isolated.map(rel), r.check.thin.map(rel)];
  });
  t("11.5", "Hai bài cùng cụm, cùng ý định, gần như cùng tiêu đề → nhiều URL cùng nhu cầu", 1, function () {
    return cs([["/blog/cach-chon-may-cat-sat-mini", "Cách chọn máy cắt sắt mini"], ["/blog/cach-chon-may-cat-sat-mini-tot", "Cách chọn máy cắt sắt mini tốt"]]).check.dup.length;
  });
  t("11.5", "Bài gắn đúng nhánh → không báo sai nhánh", 0, function () {
    return A.topicMap(cats6().concat([pg("/blog/bao-duong-may-xuc-mini", { t: "Bảo dưỡng máy xúc mini" })]), {}).check.wrong.length;
  });

  /* ---------- 15. Tự động hóa đợt 1 (11/12/2026, docs/TU-DONG-DOT-1.md) ---------- */
  t("15.3", "Giá “1.500.000₫” trên trang, schema 1500000 → khớp", true, function () { return A.d1Vis("Máy cắt giá chỉ 1.500.000₫ còn hàng", { price: "1500000" }).price; });
  t("15.3", "Giá chỉ do JavaScript vẽ (HTML không có số tiền) → null", null, function () { return A.d1Vis("Máy cắt sắt chính hãng, liên hệ để biết thêm", { price: 1500000 }).price; });
  t("15.3", "Giá trên trang khác schema → lệch", false, function () { return A.d1Vis("Giá: 1.200.000 đ", { price: 1500000 }).price; });
  t("15.3", "InStock nhưng trang ghi “Hết hàng” → lệch", false, function () { return A.d1Vis("Máy cắt — Tạm hết hàng", { avail: "https://schema.org/InStock" }).avail; });
  t("15.3", "Tên tác giả có dấu / chữ hoa khác → khớp", true, function () { return A.d1Vis("Bài viết bởi NGUYỄN VĂN AN, 10/12/2026", { author: "Nguyễn Văn An" }).author; });
  t("15.3", "Tên sản phẩm: ≥ 80% số từ có trên trang → khớp", true, function () { return A.d1Vis("Máy cắt sắt Makita LC1230 chính hãng", { name: "Máy cắt sắt Makita LC1230" }).name; });
  var dp = function (n, bad, k) { var a = []; for (var i = 0; i < n; i++) { var v = {}; v[k || "prod"] = { name: i >= bad, price: i >= bad }; a.push({ url: D + "/p" + i, title: "P" + i, ldVis: v }); } return a; };
  var codeOf = function (r, c) { var x = r.filter(function (i) { return i.code === c; })[0]; return x ? x.status : "none"; };
  t("15.4", "SD-02: 10 trang khớp, 0 lệch → tự ghi Đạt", "pass", function () { return codeOf(A.d1Eval(dp(10, 0), { complete: true }), "SD-02"); });
  t("15.4", "SD-02: 2/20 trang lệch → Cần xem (partial, không tự ghi)", "partial", function () { return codeOf(A.d1Eval(dp(20, 2), { complete: true }), "SD-02"); });
  t("15.4", "SD-02: 6/20 trang lệch → Chưa đạt", "fail", function () { return codeOf(A.d1Eval(dp(20, 6), { complete: true }), "SD-02"); });
  t("15.4", "PRD-02: giá không có trong HTML ở mọi trang → Chưa đủ dữ liệu (không status)", null, function () {
    var p = dp(8, 0); p.forEach(function (x) { x.ldVis.prod.price = null; }); return codeOf(A.d1Eval(p, {}), "PRD-02");
  });
  t("15.4", "AUT-02: 6 bài, 0 lệch → Đạt", "pass", function () { var p = []; for (var i = 0; i < 6; i++) p.push({ url: D + "/b" + i, ldVis: { art: { name: true, author: true } } }); return codeOf(A.d1Eval(p, {}), "AUT-02"); });
  t("15.4", "INT-03: có trang “So sánh máy A và máy B” kèm bảng → Đạt", "pass", function () { return codeOf(A.d1Eval([{ url: D + "/a", title: "So sánh máy A và máy B", tables: 1, heads: [] }], {}), "INT-03"); });
  t("15.4", "INT-03: quét một phần, không thấy trang so sánh → Cần xem, không ghi Chưa đạt", "partial", function () { return codeOf(A.d1Eval([{ url: D + "/a", title: "Máy A", heads: [] }], { complete: false }), "INT-03"); });
  t("15.4", "INT-03: quét hết, không có trang so sánh → Chưa đạt", "fail", function () { return codeOf(A.d1Eval([{ url: D + "/a", title: "Máy A", heads: [] }], { complete: true }), "INT-03"); });
  t("15.4", "AIM-01: có 1 câu trả lời AI đã xác nhận nhắc thương hiệu → Đạt", "pass", function () { return A.d1Aim([{ ok: true, own: true, at: "2026-12-01", platform: "ChatGPT" }]).status; });
  t("15.4", "AIM-01: chưa có lần chạy → Chưa đủ dữ liệu (không status)", null, function () { return A.d1Aim([]).status; });

  t("15.5", "Số URL bị ảnh hưởng: bỏ số tổng của sitemap, lấy 17", 17, function () { return A.affCount("Sitemap có 2354 URL; đã kiểm tra 2349 URL: 17 URL không phải trang chính tắc trả 200. Đã quét 2755/2759 URL đã biết."); });
  t("15.5", "Số URL bị ảnh hưởng: “74 trang có noindex” → 74", 74, function () { return A.affCount("74 trang có noindex, trong đó 3 trang nằm trong sitemap."); });
  t("15.5", "Chỉ có số tổng → 0 (không đoán)", 0, function () { return A.affCount("Sitemap có 2354 URL. Đã quét 2755/2759 URL."); });

  /* ---------- 16. Xu hướng từ khóa từ Search Console (docs/XU-HUONG-TU-KHOA.md) ---------- */
  var TL = 3000; /* tuần cuối đã đủ 7 ngày (chỉ số tuần) */
  function tser(from, fn) { var s = {}; for (var w = from; w <= TL; w++) { var x = fn(w); if (x) s[w] = [x[0], x[0] * x[1]]; } return s; }
  t("16.1", "8 tuần +30% so cùng kỳ, vị trí không đổi → Tăng, nhu cầu thật", "up/demand", function () { var r = A.trEval(tser(TL - 69, function (w) { return [w > TL - 8 ? 130 : 100, 5]; }), { first: TL - 69, last: TL }); return r.trend + "/" + r.cause; });
  t("16.1", "Hiển thị +40%, vị trí 15 → 6 → Tăng do thứ hạng", "up/rank", function () { var r = A.trEval(tser(TL - 69, function (w) { return w > TL - 8 ? [140, 6] : [100, 15]; }), { first: TL - 69, last: TL }); return r.trend + "/" + r.cause; });
  t("16.1", "Giảm 25%, vị trí không đổi → Giảm, nhu cầu thật", "down/demand", function () { var r = A.trEval(tser(TL - 69, function (w) { return [w > TL - 8 ? 75 : 100, 4]; }), { first: TL - 69, last: TL }); return r.trend + "/" + r.cause; });
  t("16.1", "Chưa có cùng kỳ năm trước → Chưa đủ dữ liệu", "na", function () { return A.trEval(tser(TL - 30, function () { return [100, 5]; }), { first: TL - 30, last: TL }).trend; });
  t("16.2", "Chỉ 9 tháng dữ liệu → mùa vụ Chưa đủ dữ liệu", null, function () { return A.trEval(tser(TL - 38, function () { return [100, 5]; }), { first: TL - 38, last: TL }).season; });
  t("16.2", "Tháng 3 = 1,5 × các tháng khác → cao điểm tháng 3, không có thấp điểm", "[3]|[]", function () { var r = A.trEval(tser(TL - 69, function (w) { return [A.trMonth(w) === 3 ? 150 : 100, 5]; }), { first: TL - 69, last: TL }); return JSON.stringify(r.season.peak) + "|" + JSON.stringify(r.season.low); });
  t("16.2", "Cao điểm tháng 3 → nên đăng trước 11/01 (7 tuần)", "11/01", function () { return A.trLead(3, 2027); });
  t("16.2", "Gộp tháng cao điểm liền nhau (12, 1, 3, 4) → [3–4], [12–1]", "[[3,4],[12,1]]", function () { return JSON.stringify(A.trRuns([1, 3, 4, 12])); });
  t("16.3", "Tổng 40 lượt hiển thị trong 16 tháng → Chưa đủ dữ liệu", "na", function () { return A.trEval(tser(TL - 39, function () { return [1, 5]; }), { first: TL - 69, last: TL }).trend; });
  t("16.3", "Đang lên: 4 tuần +60%, vị trí không đổi, ≥ 50 lượt", true, function () { return A.trEval(tser(TL - 69, function (w) { return [w > TL - 4 ? 32 : 20, 5]; }), { first: TL - 69, last: TL }).rising; });
  t("16.3", "Đang lên nhưng dưới 50 lượt → không tính", false, function () { return A.trEval(tser(TL - 69, function (w) { return [w > TL - 4 ? 8 : 5, 5]; }), { first: TL - 69, last: TL }).rising; });
  t("16.4", "Gộp dòng GSC theo tuần, bỏ từ khóa thương hiệu", "{\"may xuc mini\":{\"2918\":[30,150]}}", function () { var st = {}; A.trAgg(st, [{ keys: ["Máy xúc mini", "2025-12-08"], impressions: 10, position: 5 }, { keys: ["máy xúc mini", "2025-12-10"], impressions: 20, position: 5 }, { keys: ["thanhdat máy xúc", "2025-12-10"], impressions: 99, position: 1 }], /thanhdat/); return JSON.stringify(st); });
  t("16.4", "Ngày cuối GSC là thứ Tư → tuần cuối đủ 7 ngày là tuần trước", "2026-11-30", function () { return A.trMon(A.trLast("2026-12-09")); });
  t("16.4", "Ngày cuối GSC là Chủ nhật → lấy luôn tuần đó", "2026-12-07", function () { return A.trMon(A.trLast("2026-12-13")); });

  t("16.5", "Từ khóa mới có dữ liệu 31 tuần (dù kho có 70 tuần) → mùa vụ Chưa đủ dữ liệu (thiếu ≠ 0)", null, function () { return A.trEval(tser(TL - 30, function () { return [100, 5]; }), { first: TL - 69, last: TL }).season; });
  t("16.5", "Mốc đăng dạng ngày: cao điểm T3/2027 → 2027-01-11", "2027-01-11", function () { return A.trLeadISO(3, 2027); });
  t("16.5", "Hôm nay 12/12, mốc 11/01, cao điểm 01/03 → sắp tới (soon)", "soon", function () { return A.trPrep("2027-01-11", "2027-03-01", "2026-12-12"); });
  t("16.5", "Mốc 13/03 (còn 91 ngày) → chưa cần", null, function () { return A.trPrep("2027-03-13", "2027-05-01", "2026-12-12"); });
  t("16.5", "Mốc đã qua nhưng chưa tới mùa → đã tới lúc (late)", "late", function () { return A.trPrep("2026-11-12", "2027-01-01", "2026-12-12"); });
  t("16.5", "Đã vào mùa → không nhắc", null, function () { return A.trPrep("2026-10-12", "2026-12-01", "2026-12-12"); });

  /* ---------- 17. Render JavaScript thông minh (docs/QUET-NHANH.md) ---------- */
  t("17.1", "H1 1 = 1, 400 vs 380 chữ → như nhau", true, function () { return A.rdSame({ h1: 1, words: 400 }, { h1: 1, words: 380 }); });
  t("17.1", "H1 0 vs 1 → khác", false, function () { return A.rdSame({ h1: 0, words: 400 }, { h1: 1, words: 400 }); });
  t("17.1", "100 vs 400 chữ → khác", false, function () { return A.rdSame({ h1: 1, words: 100 }, { h1: 1, words: 400 }); });
  t("17.1", "10 vs 35 chữ (chênh 25 ≤ 30) → như nhau", true, function () { return A.rdSame({ h1: 1, words: 10 }, { h1: 1, words: 35 }); });
  t("17.2", "5 lần như nhau trong nhóm → bỏ render", true, function () { var s = {}; for (var i = 0; i < 5; i++) A.rdLearn(s, "sp", true); return A.rdSkip(s, "sp"); });
  t("17.2", "4 lần như nhau → còn render", false, function () { var s = {}; for (var i = 0; i < 4; i++) A.rdLearn(s, "sp", true); return A.rdSkip(s, "sp"); });
  t("17.2", "5 như nhau rồi 1 khác → render lại, không bỏ nữa", false, function () { var s = {}; for (var i = 0; i < 5; i++) A.rdLearn(s, "sp", true); A.rdLearn(s, "sp", false); for (i = 0; i < 9; i++) A.rdLearn(s, "sp", true); return A.rdSkip(s, "sp"); });
  t("17.1", "Schema: HTML gốc 0, bản render 2 (chèn bằng JavaScript) → khác", false, function () { return A.rdSame({ h1: 1, words: 400, sch: 0 }, { h1: 1, words: 400, sch: 2 }); });
  t("17.1", "Schema bằng nhau (1 = 1) → như nhau", true, function () { return A.rdSame({ h1: 1, words: 400, sch: 1 }, { h1: 1, words: 400, sch: 1 }); });
  t("17.3", "Nhóm đã bỏ render: 20 trang tiếp theo → 19 bỏ, trang thứ 20 render kiểm tra", "19/check", function () { var s = {}; for (var i = 0; i < 5; i++) A.rdLearn(s, "sp", true); var r = []; for (i = 0; i < 20; i++) r.push(A.rdNext(s, "sp")); return r.filter(function (x) { return x === "skip"; }).length + "/" + r[19]; });
  t("17.3", "Nhóm chưa học xong → render", "render", function () { var s = {}; A.rdLearn(s, "sp", true); return A.rdNext(s, "sp"); });
  t("17.3", "Trang kiểm tra lại thấy khác → nhóm quay lại render", "render", function () { var s = {}; for (var i = 0; i < 5; i++) A.rdLearn(s, "sp", true); A.rdLearn(s, "sp", false); return A.rdNext(s, "sp"); });
  t("17.2", "Nhóm khác không bị ảnh hưởng", false, function () { var s = {}; for (var i = 0; i < 5; i++) A.rdLearn(s, "sp", true); return A.rdSkip(s, "blog"); });

  /* ---------- 18. Tự động hóa đợt 2 (docs/TU-DONG-DOT-2.md) ---------- */
  var E2 = function (code, pages, o) { var r = A.d2Eval(pages, o || {}).filter(function (x) { return x.code === code; })[0]; return r ? r.status : "none"; };
  var d2pg = function (d2, i) { return { url: "https://ex.vn/p" + (i || 0), d2: d2 }; };
  t("18.1", "Schema 25 đánh giá, trang ghi \"25 đánh giá\" → hiện", true, function () { return A.d2Rate("Máy A — 25 đánh giá, 4,8/5", { count: 25, value: 4.8 }); });
  t("18.1", "Schema có đánh giá, trang không nhắc đánh giá → lệch", false, function () { return A.d2Rate("Máy A giá 1.500.000đ", { count: 25, value: 4.8 }); });
  t("18.1", "Có chữ đánh giá nhưng không số → chưa xét được", null, function () { return A.d2Rate("Viết đánh giá đầu tiên", { count: 25, value: 4.8 }); });
  t("18.2", "3 trang đánh giá đều hiện → PRD-04 Đạt", "pass", function () { return E2("PRD-04", [0, 1, 2].map(function (i) { return d2pg({ rate: true }, i); })); });
  t("18.2", "4 trang, 2 trang không hiện → PRD-04 Chưa đạt", "fail", function () { return E2("PRD-04", [true, true, false, false].map(function (v, i) { return d2pg({ rate: v }, i); })); });
  t("18.3", "Có liên kết Brand–Organization → BRD-03 Đạt", "pass", function () { return E2("BRD-03", [d2pg({ org: [{ name: "ABC", link: true }] })]); });
  t("18.3", "Quét hết, Brand khác tên tổ chức, không liên kết → BRD-03 Chưa đạt", "fail", function () { return E2("BRD-03", [d2pg({ org: [{ name: "Công ty ABC" }], brands: ["Zeta"] })], { complete: true }); });
  t("18.3", "Chưa quét hết → BRD-03 vào Cần xem (partial), không tự ghi", "partial", function () { return E2("BRD-03", [d2pg({ org: [{ name: "Công ty ABC" }], brands: ["Zeta"] })]); });
  t("18.4", "founder giống nhau trên 2 trang → REL-02 Đạt", "pass", function () { return E2("REL-02", [0, 1].map(function (i) { return d2pg({ org: [{ name: "ABC", founder: "Nguyễn Văn A" }] }, i); })); });
  t("18.4", "founder khác nhau → REL-02 Chưa đạt", "fail", function () { return E2("REL-02", [d2pg({ org: [{ name: "ABC", founder: "Nguyễn Văn A" }] }, 0), d2pg({ org: [{ name: "ABC", founder: "Trần B" }] }, 1)]); });

  /* ---------- 19. Quét lại trang lỗi (docs/QUET-LAI-TRANG-LOI.md) ---------- */
  t("19.1", "Có affected_urls → lấy đúng, bỏ trùng", "https://x.vn/a|https://x.vn/b", function () { return A.rcUrls({ result: { affected_urls: [{ url: "https://x.vn/a" }, { url: "https://x.vn/b" }, { url: "https://x.vn/a" }] } }).join("|"); });
  t("19.1", "Không có affected_urls → đọc URL trong câu, bỏ dấu cuối", "https://x.vn/a|https://x.vn/b", function () { return A.rcUrls({ content: "2/10 trang lệch: https://x.vn/a; https://x.vn/b." }).join("|"); });
  t("19.2", "Trước a,b,c; quét a,b; sau b → a hết lỗi, b còn", "1/1", function () { var r = A.rcDiff({ X: ["https://x.vn/a", "https://x.vn/b", "https://x.vn/c"] }, { X: ["https://x.vn/b"] }, ["https://x.vn/a", "https://x.vn/b"]).X; return r.fixed.length + "/" + r.still.length; });
  t("19.2", "http://www.x/a/ và https://x/a là một trang", "1/0", function () { var r = A.rcDiff({ X: ["http://www.x.vn/a/"] }, { X: [] }, ["https://x.vn/a"]).X; return r.fixed.length + "/" + r.still.length; });

  /* ---------- 20. Trang tiện ích nên chặn (giỏ hàng, thanh toán, tìm kiếm, tài khoản) ---------- */
  t("20.1", "/cart, /checkout, /search, /account/login là trang tiện ích", "true,true,true,true", function () { return ["https://x.vn/cart", "https://x.vn/checkout", "https://x.vn/search?q=a", "https://x.vn/account/login"].map(GEO.CRW.utilPage).join(); });
  t("20.1", "/products/may-xuc, /pages/huong-dan-mua-may không phải trang tiện ích", "false,false", function () { return ["https://x.vn/products/may-xuc", "https://x.vn/pages/huong-dan-mua-may"].map(GEO.CRW.utilPage).join(); });
  t("20.2", "robots.txt chặn /cart, /checkout → CRW-01 Pass (chặn đúng)", "PASS", function () {
    var rows = ["https://x.vn/", "https://x.vn/cart", "https://x.vn/checkout"].map(function (u) { return { url: u, tier: 1, state: "done", result: { finalStatus: 200 } }; });
    var rb = GEO.Analyzer.parseRobots("User-agent: *\nDisallow: /cart\nDisallow: /checkout");
    return GEO.CRW.evaluate(rows, { robots: { status: 200, chain: [200], text: "x", robots: rb }, sitemap: {} }, {})["CRW-01"].result_status; });

  /* ---------- 21. Lịch sử thay đổi Audit (docs/LICH-SU-AUDIT.md) ---------- */
  var HXL = [
    { table_name: "findings", record_id: "f1", at: "2026-12-12T10:00:00Z", before: { status: "not_checked" }, after: { status: "fail", assessed_by: "system", algorithm: "crw-1.4" } },
    { table_name: "findings", record_id: "f1", at: "2026-12-12T11:00:00Z", before: { status: "fail" }, after: { status: "pass", assessed_by: "user" } },
    { table_name: "findings", record_id: "f2", at: "2026-12-12T12:00:00Z", before: { status: "pass", method_note: "a" }, after: { status: "pass", method_note: "b" } },
    { table_name: "findings", record_id: "zz", at: "2026-12-12T13:00:00Z", before: { status: "pass" }, after: { status: "fail" } },
    { table_name: "findings", record_id: "f2", at: "2026-12-12T09:00:00Z", before: { status: "pass", confidence: "High" }, after: { status: "unverified", confidence: null } }];
  var HXM = { f1: "CRW-01", f2: "SD-02" };
  t("21.1", "Máy và bạn: nhận đúng ai đổi, mới nhất trước", "CRW-01 user,CRW-01 system,SD-02 user", function () { return A.hxRows(HXL, HXM).map(function (r) { return r.code + " " + r.who; }).join(); });
  t("21.1", "Máy: lý do ghi thuật toán", "Máy chấm (crw-1.4)", function () { return A.hxRows(HXL, HXM).filter(function (r) { return r.who === "system"; })[0].why; });
  t("21.2", "Xóa bằng chứng hạ về Chưa xác minh → lý do riêng", "Xóa bằng chứng → hạ về Chưa xác minh", function () { return A.hxRows(HXL, HXM).filter(function (r) { return r.code === "SD-02"; })[0].why; });

  /* ---------- 22. Phân tích GSC + GA4 (docs/PHAN-TICH-GSC-GA4.md) ---------- */
  var waD = function (n, f) { var a = []; for (var i = 0; i < n; i++) { var dt = new Date(Date.UTC(2025, 0, 1 + i)); a.push(Object.assign({ k: dt.toISOString().slice(0, 10) }, f(i))); } return a; };
  var waCodes = function (ga) { return A.waCheck(ga).map(function (x) { return x.code; }).sort().join(); };
  t("22.1", "Sự kiện chính > 4 lượt/người → nghi bắn trùng", "dup", function () { return waCodes({ events: [{ k: "click_zalo", c: 60, u: 10, e: 60 }] }); });
  t("22.1", "Dưới 5 người dùng → không báo (mẫu nhỏ)", "", function () { return waCodes({ events: [{ k: "click_zalo", c: 40, u: 4, e: 40 }] }); });
  t("22.1", "Hai sự kiện cùng lượt và cùng người → nghi cùng trigger", "same", function () { return waCodes({ events: [{ k: "click_hotline", c: 20, u: 10, e: 20 }, { k: "click_messenger", c: 20, u: 10, e: 20 }] }); });
  t("22.1", "Cùng lượt khác người → không báo", "", function () { return waCodes({ events: [{ k: "a", c: 20, u: 10, e: 20 }, { k: "b", c: 20, u: 9, e: 0 }] }); });
  t("22.1", "send được đánh dấu sự kiện chính → không nên tính", "nonconv", function () { return waCodes({ events: [{ k: "send", c: 8, u: 8, e: 8 }] }); });
  t("22.1", "view_search_results > 20% phiên → nghi bot", "search", function () { return waCodes({ tot: { s: 100 }, events: [{ k: "view_search_results", c: 30, u: 20, e: 0 }] }); });
  t("22.2", "Direct chuyển đổi gấp ≥ 2 lần kênh khác → nghi mất nguồn", "lost", function () { return waCodes({ channels: [{ k: "Organic Search", s: 1000, e: 10 }, { k: "Direct", s: 100, e: 10 }] }); });
  t("22.2", "Direct ít sự kiện chính (< 5) → không báo", "", function () { return waCodes({ channels: [{ k: "Organic Search", s: 1000, e: 1 }, { k: "Direct", s: 100, e: 4 }] }); });
  t("22.2", "Kênh ≥ 100 phiên, tỷ lệ tương tác < 40% → kém chất lượng", "low", function () { return waCodes({ channels: [{ k: "Paid Social", s: 200, e: 0, g: 60 }] }); });
  t("22.2", "Không có số phiên tương tác → không đoán", "", function () { return waCodes({ channels: [{ k: "Paid Social", s: 200, e: 0 }] }); });
  t("22.3", "Ngày 0 phiên sau 7 ngày ≥ 20 → nghi lỗi tracking", "zero", function () { return waCodes({ dates: waD(9, function (i) { return { s: i === 8 ? 0 : 30 }; }) }); });
  t("22.3", "Thiếu ngày giữa bảng → báo thiếu", "gap", function () { var d = waD(10, function () { return { s: 5 }; }); d.splice(4, 2); return waCodes({ dates: d }); });
  t("22.3", "Không có bảng nào → danh sách rỗng (không tính 0)", 0, function () { return A.waCheck({}).length; });
  t("22.4", "Bảng sự kiện chính: chỉ sự kiện có keyEvents, lead = người dùng", [["purchase", 3], ["click_zalo", 9]], function () { return A.waEvents([{ k: "page_view", c: 900, u: 300, e: 0 }, { k: "click_zalo", c: 12, u: 9, e: 12 }, { k: "purchase", c: 30, u: 3, e: 30 }]).map(function (x) { return [x.k, x.lead]; }); });
  t("22.4", "Trang đích organic ≥ 30 phiên, 0 chuyển đổi; gộp URL có tham số", [["/collections/may-cat", 40]], function () {
    return A.waLandOrg([{ p: "/collections/may-cat?page=2", ch: "Organic Search", s: 15, e: 0 }, { p: "https://ex.vn/collections/may-cat/", ch: "Organic Search", s: 25, e: 0 }, { p: "/blogs/a", ch: "Organic Search", s: 50, e: 1 }, { p: "/b", ch: "Direct", s: 99, e: 0 }, { p: "/c", ch: "Organic Search", s: 29, e: 0 }]).map(function (x) { return [x.k, x.s]; });
  });
  t("22.5", "Điểm vượt 2 độ lệch chuẩn so với 7 điểm trước → bất thường tăng", [[8, "up"]], function () { var s = [10, 12, 11, 9, 10, 12, 11, 10, 40]; return A.waAnom(s.map(function (v) { return { c: v }; }), "c", 7).map(function (x) { return [x.i, x.dir]; }); });
  t("22.5", "Dao động trong 2 độ lệch chuẩn → không bất thường", 0, function () { var s = [10, 12, 11, 9, 10, 12, 11, 10, 12]; return A.waAnom(s.map(function (v) { return { c: v }; }), "c", 7).length; });
  t("22.5", "Chuỗi trơn tăng dần đều (ít nhiễu) → không báo hàng loạt", 0, function () { var a = []; for (var i = 0; i < 60; i++) a.push({ c: Math.round(60 + 15 * Math.sin(i / 11)) }); return A.waAnom(a, "c", 7).length; });
  t("22.5", "Trung bình < 5 → bỏ qua (mẫu nhỏ)", 0, function () { var s = [1, 2, 1, 2, 1, 2, 1, 1, 9]; return A.waAnom(s.map(function (v) { return { c: v }; }), "c", 7).length; });
  t("22.5", "Chưa đủ win điểm trước → không đánh dấu", 0, function () { return A.waAnom([{ c: 10 }, { c: 11 }, { c: 50 }], "c", 7).length; });
  t("22.6", "Cùng kỳ năm trước đủ ngày → % thay đổi", { cur: 140, prev: 70, d: 70, pct: 1 }, function () {
    var all = waD(400, function (i) { return { c: i < 365 ? 10 : 20 }; }); return A.waYoY(all, all.slice(-7), "c");
  });
  t("22.6", "Năm trước thiếu ngày → null", null, function () { var all = waD(400, function () { return { c: 1 }; }); var cur = all.slice(-7); all.splice(30, 1); return A.waYoY(all, cur, "c"); });
  t("22.6", "Dữ liệu chưa tới 1 năm → null", null, function () { var all = waD(60, function () { return { c: 1 }; }); return A.waYoY(all, all.slice(-7), "c"); });

  /* ---------- 23. Dự đoán (waForecast) ---------- */
  var waM = function (months, fn, extraDays) { var a = []; for (var dt = new Date(Date.UTC(2025, 0, 1)); dt < new Date(Date.UTC(2025, months, 1 + (extraDays || 0))); dt.setUTCDate(dt.getUTCDate() + 1)) { var mi = (dt.getUTCFullYear() - 2025) * 12 + dt.getUTCMonth(); a.push({ k: dt.toISOString().slice(0, 10), c: fn(mi) }); } return a; };
  t("23.1", "Dưới 3 tháng đủ → không dự đoán", null, function () { return A.waForecast(waM(2, function () { return 10; }), "c"); });
  t("23.1", "3 tháng → dự đoán 1 tháng, không kiểm được MAPE", { k: "2025-04", base: 300, n: 1, mape: null }, function () { var r = A.waForecast(waM(3, function () { return 10; }), "c"); return { k: r.fc[0].k, base: r.fc[0].base, n: r.fc.length, mape: r.mape }; });
  t("23.1", "Tháng cuối thiếu ngày bị bỏ", "2025-04", function () { return A.waForecast(waM(3, function () { return 10; }, 10), "c").fc[0].k; });
  t("23.2", "6 tháng tăng đều → 3 tháng, theo xu hướng, MAPE 0", { ks: "2025-07,2025-08,2025-09", base: 496, mape: 0, reliable: true }, function () { var r = A.waForecast(waM(6, function (m) { return 10 + m; }), "c"); return { ks: r.fc.map(function (x) { return x.k; }).join(), base: r.fc[0].base, mape: r.mape, reliable: r.reliable }; });
  t("23.2", "Khoảng: thấp ≤ cơ sở ≤ cao, thấp không âm", true, function () { var r = A.waForecast(waM(8, function (m) { return m % 2 ? 40 : 10; }), "c"); return r.fc.every(function (x) { return x.lo >= 0 && x.lo <= x.base && x.base <= x.hi; }); });
  t("23.2", "Dao động mạnh → MAPE > 25%, kém tin cậy", false, function () { return A.waForecast(waM(8, function (m) { return m % 2 ? 40 : 10; }), "c").reliable; });
  t("23.3", "Dưới 13 tháng → không tính mùa vụ", false, function () { return A.waForecast(waM(12, function () { return 10; }), "c").seasonal; });
  t("23.3", "≥ 13 tháng, tháng 12 cao gấp đôi → dự đoán tháng 12 theo mùa", { seasonal: true, k: "2026-12", high: true }, function () { var r = A.waForecast(waM(23, function (m) { return m % 12 === 11 ? 20 : 10; }), "c"); return { seasonal: r.seasonal, k: r.fc[0].k, high: r.fc[0].base > 500 }; });

  /* ---------- 24. Ý định truy vấn + khoảng vị trí cơ hội ---------- */
  var waI = function (q) { return A.waIntent(q, ["Siêu Việt"]); };
  t("24.1", "Thông tin: là gì / cách / hướng dẫn", "info,info,info", function () { return [waI("máy cắt sắt là gì"), waI("cách sử dụng đầm cóc"), waI("hướng dẫn vận hành xe lu")].join(); });
  t("24.1", "Thương mại: giá / so sánh / loại nào / nên mua", "comm,comm,comm,comm", function () { return [waI("giá máy cắt sắt"), waI("so sánh đầm cóc mikasa và honda"), waI("đầm bàn loại nào tốt"), waI("nên mua máy cắt sắt nào")].join(); });
  t("24.1", "Giao dịch: thuê / báo giá / gần đây", "trans,trans,trans", function () { return [waI("thuê xe lu"), waI("báo giá máy uốn sắt"), waI("cho thuê đầm cóc gần đây")].join(); });
  t("24.1", "Thương hiệu đứng trước mọi nhóm", "brand", function () { return waI("siêu việt cho thuê máy"); });
  t("24.1", "Không đủ tín hiệu → Chưa rõ; 'gia đình' không phải giá", "other,other", function () { return [waI("máy cắt sắt"), waI("máy khoan dùng cho gia đình")].join(); });
  t("24.2", "Tổng theo nhóm: CTR = tổng nhấp/tổng hiển thị, vị trí theo trọng số hiển thị", { n: 2, c: 30, i: 1000, ctr: 0.03, p: 5.8 }, function () {
    var g = A.waIntentSum([{ k: "thuê xe lu", c: 10, i: 100, p: 4 }, { k: "thuê đầm cóc", c: 20, i: 900, p: 6 }, { k: "máy cắt sắt là gì", c: 5, i: 50, p: 3 }], []).filter(function (x) { return x.g === "trans"; })[0];
    return { n: g.n, c: g.c, i: g.i, ctr: g.ctr, p: Math.round(g.p * 10) / 10 };
  });
  t("24.3", "Khoảng vị trí 5–15: bỏ vị trí 4 và 18", ["/b"], function () {
    var R = [{ query: "may cat sat", page: D + "/a", position: 4, impressions: 100 }, { query: "may uon sat", page: D + "/b", position: 9, impressions: 100 }, { query: "dam coc", page: D + "/c", position: 18, impressions: 100 }];
    return A.strikingDistance(R, [], { posMin: 5, posMax: 15 }).pages.map(function (p) { return p.url.replace(D, ""); });
  });
  t("24.3", "Mặc định vẫn 4–20", 3, function () {
    var R = [{ query: "may cat sat", page: D + "/a", position: 4, impressions: 100 }, { query: "may uon sat", page: D + "/b", position: 9, impressions: 100 }, { query: "dam coc", page: D + "/c", position: 18, impressions: 100 }];
    return A.strikingDistance(R, []).pages.length;
  });

  /* ---------- 25. Báo cáo tổng quan (waReport) ---------- */
  var rpD = function (days, fn) { var a = []; for (var i = 0; i < days; i++) { var dt = new Date(Date.UTC(2025, 0, 1 + i)), m = dt.getUTCMonth(); a.push(Object.assign({ k: dt.toISOString().slice(0, 10) }, fn(m))); } return a; };
  var rpG = rpD(69, function (m) { return { c: m ? 12 : 10, i: 100, p: m ? 5 : 6 }; });
  var rpA = rpD(59, function (m) { return { s: m ? 40 : 50, e: m ? 1 : 2 }; });
  var rpO = rpD(59, function (m) { return { s: m ? 35 : 30 }; });
  var rpBase = function (x) { return Object.assign({ ym: "2025-02", gsc: rpG, ga: rpA, org: rpO, qaWarn: 0, lists: {} }, x || {}); };
  t("25.1", "Danh sách tháng mới nhất trước; mặc định = tháng đủ ngày gần nhất", { list: "2025-03,2025-02,2025-01", def: "2025-02" }, function () { var r = A.waReportMonths(rpG, rpA); return { list: r.list.join(), def: r.def }; });
  t("25.1", "Bảng chỉ số: lượt nhấp tháng này / tháng trước, CTR = tổng/tổng", { cur: 336, prev: 310, ctr: 0.12 }, function () { var r = A.waReport(rpBase()), c = r.rows.filter(function (x) { return x.key === "c"; })[0], t2 = r.rows.filter(function (x) { return x.key === "ctr"; })[0]; return { cur: c.cur, prev: c.prev, ctr: Math.round(t2.cur * 100) / 100 }; });
  t("25.1", "Không có năm trước → cùng kỳ null", null, function () { return A.waReport(rpBase()).rows[0].ly; });
  t("25.2", "Tóm tắt dòng 1", "Tháng 2/2025: 336 lượt nhấp từ Google (+20,0% so với tháng trước).", function () { return A.waReport(rpBase()).summary[0]; });
  t("25.2", "Tóm tắt dòng 2: phiên organic, tỷ trọng, sự kiện chính", "Phiên organic 980 (+16,7%), chiếm 87,5% tổng phiên; sự kiện chính toàn website 28 (−50,0%).", function () { return A.waReport(rpBase()).summary[1]; });
  t("25.2", "Sự kiện chính dưới 5 → ghi mẫu nhỏ", true, function () { var g = rpD(59, function () { return { s: 10, e: 0 }; }); return /mẫu nhỏ/.test(A.waReport(rpBase({ ga: g })).summary[1]); });
  t("25.3", "Lượt nhấp tăng nhưng sự kiện chính giảm → câu chốt nói rõ", true, function () { return /nhưng chuyển đổi giảm/.test(A.waReport(rpBase()).closing); });
  t("25.3", "Việc nên làm: tracking đứng đầu", "Kiểm tra tracking", function () { return A.waReport(rpBase({ qaWarn: 2, lists: { lo: { n: 3, first: "/a" } } })).actions[0].slice(0, 17); });
  t("25.3", "Không có số liệu chứng minh → không có việc", 0, function () { return A.waReport(rpBase()).actions.length; });
  t("25.3", "Tối đa 5 việc", 5, function () { var g = rpD(59, function (m) { return { c: m ? 5 : 10, i: 100, p: 5 }; }); return A.waReport(rpBase({ gsc: g, qaWarn: 1, lists: { lo: { n: 2, first: "/a" }, sd: { n: 4, first: "/b", range: "4–20" }, dc: { n: 1, first: "/c" } } })).actions.length; });
  t("25.4", "Kết luận: phiên organic tăng nhưng sự kiện chính giảm ≥20% → Cần chú ý", { lvl: "bad", why: "Phiên organic +16,7% so với tháng trước, sự kiện chính −50,0%." }, function () { var v = A.waReport(rpBase()).verdict; return { lvl: v.lvl, why: v.why }; });
  t("25.4", "Kết luận: thiếu GA4 → theo lượt nhấp, +20,0%/ngày → Tăng trưởng", { lvl: "good", label: "Tăng trưởng", why: "Lượt nhấp +20,0% so với tháng trước." }, function () { var v = A.waReport(rpBase({ ga: null, org: null })).verdict; return { lvl: v.lvl, label: v.label, why: v.why }; });
  t("25.4", "Kết luận: sự kiện chính dưới 5 → không xét chuyển đổi", "good", function () { var g = rpD(59, function () { return { s: 10, e: 0 }; }); return A.waReport(rpBase({ ga: g })).verdict.lvl; });
  t("25.4", "Kết luận: lượt nhấp giảm 50% → Cần chú ý", "bad", function () { var g = rpD(59, function (m) { return { c: m ? 5 : 10, i: 100, p: 5 }; }); return A.waReport(rpBase({ gsc: g, ga: null, org: null })).verdict.lvl; });
  t("25.4", "Kết luận: không có tháng trước → không kết luận", null, function () { return A.waReport(rpBase({ ym: "2025-01" })).verdict.lvl; });
  t("25.4", "Lịch sử 12 tháng cho đường xu hướng: đủ 12 ô, ô cuối = trung bình/ngày tháng này (336/28), tháng thiếu = null", [12, 12, null], function () { var h = A.waReport(rpBase()).rows[0].hist; return [h.length, h[11], h[0]]; });
  t("25.5", "Tháng 28 ngày so tháng 31 ngày, số mỗi ngày bằng nhau → 0%, Ổn định", { lvl: "flat", d: 0 }, function () { var g = rpD(59, function () { return { c: 10, i: 100, p: 5 }; }), r = A.waReport({ ym: "2025-02", gsc: g }); return { lvl: r.verdict.lvl, d: r.rows[0].dPrev }; });
  t("25.5", "Tháng đang chạy dở (10 ngày) → so theo ngày, ghi số ngày", { lvl: "flat", partial: 10 }, function () { var r = A.waReport(rpBase({ ym: "2025-03", ga: null, org: null })); return { lvl: r.verdict.lvl, partial: r.partial }; });
  t("25.5", "Danh sách tháng ghi số ngày của tháng chưa đủ", "{\"2025-03\":10}", function () { return JSON.stringify(A.waReportMonths(rpG, rpA).days); });
  t("25.5", "Chỉ có GA4 → kết luận theo tổng phiên", { lvl: "bad", why: "Tổng phiên −20,0% so với tháng trước, sự kiện chính −50,0%." }, function () { var v = A.waReport(rpBase({ gsc: null, org: null })).verdict; return { lvl: v.lvl, why: v.why }; });
  t("25.5", "Tỷ trọng SEO: thay đổi tính bằng % (87,5% so với 60% = +45,8%)", 0.458, function () { var r = A.waReport(rpBase()).rows.filter(function (x) { return x.key === "orgr"; })[0]; return Math.round(r.dPrev * 1000) / 1000; });
  t("25.3", "Thiếu GA4 → vẫn có báo cáo GSC, dòng 2 ghi chưa đủ dữ liệu", "Chưa đủ dữ liệu Google Analytics cho tháng này.", function () { return A.waReport(rpBase({ ga: null, org: null })).summary[1]; });

  /* ---------- 26. Hai không gian Audit · Operations và Việc làm hôm nay (docs/DESIGN-SYSTEM.md) ---------- */
  var M = GEO.Modes;
  t("26.1", "Không gian của mục: audit, ai, opp → audit; action → ops; overview dùng chung", ["audit", "audit", "ops", "audit", "both"], function () { return [M.areaMode("audit"), M.areaMode("ai"), M.areaMode("action"), M.areaMode("opp"), M.areaMode("overview")]; });
  t("26.1", "Menu Operations: Tổng quan, Web Analytics, Action Plan, Báo cáo", ["overview", "webm", "action", "reports"], function () { return M.areasFor("ops"); });
  t("26.1", "Nhóm menu Audit theo thứ tự", ["", "Đo lường", "Kiểm tra", "Nội dung", "Thương hiệu"], function () { var g = []; M.areasFor("audit").forEach(function (a) { var x = M.group(a); if (g.indexOf(x) < 0) g.push(x); }); return g; });
  t("26.10", "Thanh bên theo quy trình (DESIGN-SYSTEM 10.2)", "overview webm ai audit techseo pages links keywords topicmap cannibal opp entity rival action reports", function () { return M.MAP.map(function (r) { return r[0]; }).join(" "); });
  t("26.10", "Nhóm thanh bên theo quy trình", ["", "Đo lường", "Kiểm tra", "Nội dung", "Thương hiệu", "Thực thi"], function () { var g = []; M.MAP.forEach(function (r) { if (g.indexOf(r[2]) < 0) g.push(r[2]); }); return g; });
  t("26.2", "Mở mục Operations khi đang Audit → tự chuyển", { mode: "ops", area: "action", switched: true }, function () { return M.resolve("action", "audit"); });
  t("26.2", "Mở Tổng quan → giữ không gian", { mode: "ops", area: "overview", switched: false }, function () { return M.resolve("overview", "ops"); });
  t("26.2", "Bấm chuyển sang Operations khi đang ở audit → về Tổng quan", "overview", function () { return M.afterSwitch("audit", "ops"); });
  t("26.2", "Bấm chuyển khi mục có ở không gian mới → giữ", "overview", function () { return M.afterSwitch("overview", "ops"); });
  t("26.2", "Giá trị cũ seo, geo, lạ → audit; ops giữ", ["audit", "audit", "audit", "ops"], function () { return [M.norm("seo"), M.norm("geo"), M.norm("xyz"), M.norm("ops")]; });
  t("26.2", "Tên hiển thị hai không gian", ["Audit Workspace", "Operations Workspace"], function () { return [M.NAME.audit, M.NAME.ops]; });
  var JB = [
    { id: 1, title: "B", priority: "P2", impact: "High", status: "open", due_date: "" },
    { id: 2, title: "A", priority: "P1", impact: "Low", status: "open", due_date: "2026-12-20" },
    { id: 3, title: "C", priority: "P1", impact: "High", status: "open", due_date: "2026-12-30" },
    { id: 4, title: "D", priority: "P1", impact: "High", status: "open", due_date: "2026-12-18" },
    { id: 5, title: "E", priority: "P1", impact: "High", status: "done", due_date: "2026-12-01" },
    { id: 6, title: "F", priority: "P1", impact: "High", status: "open", due_date: "", mode: "ops" },
    { id: 7, title: "G", priority: "P3", impact: "Low", status: "open", due_date: "", mode: "geo" }];
  t("26.3", "Việc làm hôm nay (Audit): bỏ việc xong và việc Operations, xếp P1 → ảnh hưởng → hạn, tối đa 3", [4, 3, 2], function () { return M.todayJobs(JB, "audit").map(function (j) { return j.id; }); });
  t("26.3", "Việc làm hôm nay (Operations): việc không có mode hiện ở cả hai, không hạn xếp sau", [4, 3, 6], function () { return M.todayJobs(JB, "ops").map(function (j) { return j.id; }); });
  t("26.3", "Đọc được cả trường due (dữ liệu trong app) và due_date; hạn hiển thị dd/mm", [[2, 1], "18/12"], function () { return [M.todayJobs([{ id: 1, priority: "P1", due: "2026-12-30" }, { id: 2, priority: "P1", due_date: "2026-12-18" }], "audit").map(function (j) { return j.id; }), M.dueText({ due: "2026-12-18" })]; });
  t("26.3", "Một không gian (all): lấy mọi việc chưa xong, kể cả việc gắn ops", [4, 3, 6], function () { return M.todayJobs(JB, "all").map(function (j) { return j.id; }); });
  t("26.3", "Không có việc → mảng rỗng", [], function () { return M.todayJobs([], "audit"); });
  t("26.3", "Việc mang mode cũ (geo) hiện ở cả hai không gian", [true, true], function () { var x = [JB[6]]; return [M.todayJobs(x, "audit").length === 1, M.todayJobs(x, "ops").length === 1]; });
  t("26.3", "Nhãn mức: High → Cao, Med → Trung bình, thiếu → —", ["Cao", "Trung bình", "—"], function () { return [M.level("High"), M.level("Med"), M.level("")]; });

  /* ---------- chạy ---------- */
  var out = document.getElementById("out"), ok = 0;
  /* ---------- 27. So sánh năm (yoMerge, yoTable, yoGroups) ---------- */
  var yoD = function (from, to, f) { var a = []; for (var dt = new Date(from + "T00:00:00Z"); dt <= new Date(to + "T00:00:00Z"); dt.setUTCDate(dt.getUTCDate() + 1)) { var k = dt.toISOString().slice(0, 10); a.push({ k: k, c: f(k) }); } return a; };
  var yoRow = function (T, k) { return T.filter(function (r) { return r.k === k; })[0]; };
  t("27.1", "Gộp: trùng ngày lấy bản mới, sắp theo ngày", [["2026-01-01", 9], ["2026-01-02", 2], ["2026-01-03", 3]], function () { return A.yoMerge([[{ k: "2026-01-03", c: 3 }, { k: "2026-01-01", c: 9 }], [{ k: "2026-01-01", c: 1 }, { k: "2026-01-02", c: 2 }], null]).map(function (d) { return [d.k, d.c]; }); });
  t("27.2", "Tháng 11 hai năm cùng tăng gấp đôi → Theo mùa vụ, chênh 0%", { pct: 0, mom: 1, lmom: 1, tag: "season" }, function () { var r = yoRow(A.yoTable(yoD("2025-01-01", "2026-11-30", function (k) { return k.slice(5, 7) === "11" ? 20 : 10; }), "c"), "2026-11"); return { pct: r.pct, mom: r.mom, lmom: r.lmom, tag: r.tag }; });
  t("27.2", "Năm trước tháng 11 tăng, năm nay không → Thấp hơn mùa vụ, −50%", { pct: -0.5, tag: "below" }, function () { var r = yoRow(A.yoTable(yoD("2025-01-01", "2026-11-30", function (k) { return k === k && k.slice(0, 7) === "2025-11" ? 20 : 10; }), "c"), "2026-11"); return { pct: r.pct, tag: r.tag }; });
  t("27.2", "Năm nay tăng mạnh hơn năm trước → Cao hơn mùa vụ", "above", function () { return yoRow(A.yoTable(yoD("2025-01-01", "2026-11-30", function (k) { return k.slice(0, 7) === "2026-11" ? 30 : 10; }), "c"), "2026-11").tag; });
  t("27.3", "Năm trước thiếu 1 ngày → không so (prev null, tag null)", { prev: null, tag: null }, function () { var D = yoD("2025-01-01", "2026-11-30", function () { return 10; }); D = D.filter(function (d) { return d.k !== "2025-11-05"; }); var r = yoRow(A.yoTable(D, "c"), "2026-11"); return { prev: r.prev, tag: r.tag }; });
  t("27.3", "Năm trước dưới 30 → không đọc mùa vụ (mẫu nhỏ)", null, function () { return yoRow(A.yoTable(yoD("2025-01-01", "2026-11-30", function () { return 0.5; }), "c"), "2026-11").tag; });
  t("27.3", "Tháng cuối 10 ngày → so đúng 10 ngày năm trước", { days: 10, full: false, cur: 100, prev: 50 }, function () { var r = yoRow(A.yoTable(yoD("2025-01-01", "2026-11-10", function (k) { return k < "2026-01-01" ? 5 : 10; }), "c"), "2026-11"); return { days: r.days, full: r.full, cur: r.cur, prev: r.prev }; });
  t("27.3", "Trả đúng 12 tháng, tháng không có số → cur null", { n: 12, first: "2025-12", firstCur: null }, function () { var T = A.yoTable(yoD("2026-03-01", "2026-11-30", function () { return 1; }), "c"); return { n: T.length, first: T[0].k, firstCur: T[0].cur }; });
  t("27.4", "Nhóm trang: thư mục đầu, trang cấp 1, trang chủ", ["/blog/", "Trang chủ", "Trang cấp 1"], function () { return A.yoGroups([{ k: "https://ex.vn/blog/a?x=1", c: 1 }, { k: "https://ex.vn/gioi-thieu", c: 1 }, { k: "https://ex.vn/", c: 1 }], []).rows.map(function (r) { return r.k; }).sort(); });
  t("27.4", "Site +24%: /blog/ −50% → Do nội dung; /san-pham/ +40% → tăng hơn site; nhóm nhỏ → null", [["/blog/", "content"], ["/san-pham/", "gain"], ["/tin/", null]], function () {
    var now = [{ k: "/blog/a", c: 40 }, { k: "/blog/b", c: 10 }, { k: "/san-pham/x", c: 700 }, { k: "/tin/1", c: 5 }], prev = [{ k: "/blog/a", c: 80 }, { k: "/blog/b", c: 20 }, { k: "/san-pham/x", c: 500 }, { k: "/tin/1", c: 10 }];
    return A.yoGroups(now, prev).rows.map(function (r) { return [r.k, r.tag]; }).sort();
  });
  t("27.4", "Trang giảm nhiều nhất của nhóm, tối đa 3, giảm nhiều đứng trước", ["/blog/a", "/blog/b"], function () { return A.yoGroups([{ k: "/blog/a", c: 40 }, { k: "/blog/b", c: 10 }, { k: "/blog/c", c: 30 }], [{ k: "/blog/a", c: 80 }, { k: "/blog/b", c: 20 }, { k: "/blog/c", c: 20 }]).rows[0].drop.map(function (d) { return d.k; }); });
  t("27.4", "Mức chung toàn site", { site: -0.25, now: 60, prev: 80 }, function () { var g = A.yoGroups([{ k: "/a/1", c: 60 }], [{ k: "/a/1", c: 80 }]); return { site: g.site, now: g.now, prev: g.prev }; });

  /* ---------- 28. So sánh năm — GA4 chỉ google / organic (yoGaOrg) ---------- */
  t("28.1", "Lần lấy chỉ có Sessions tổng, không có gooDates → rỗng (không dùng tổng thay thế)", 0, function () { return A.yoGaOrg([{ dates: [{ k: "2026-01-01", s: 99 }] }], {}).length; });
  t("28.1", "Gộp gooDates các lần lấy + kho, bản mới thắng", [["2026-01-01", 5], ["2026-01-02", 7]], function () { return A.yoGaOrg([{ dates: [{ k: "2026-01-01", s: 99 }], gooDates: [{ k: "2026-01-01", s: 5 }] }, { gooDates: [{ k: "2026-01-01", s: 1 }] }], { gaGoo: [{ k: "2026-01-02", s: 7 }], ga: [{ k: "2026-01-03", s: 50 }] }).map(function (d) { return [d.k, d.s]; }); });
  t("28.1", "Không có dữ liệu → rỗng", 0, function () { return A.yoGaOrg(null, null).length; });

  /* ---------- 29–56. Diagnostic Engine giai đoạn 1 — nền dữ liệu (docs/DIAGNOSTIC-ENGINE.md mục 8) ---------- */
  var LK = function (u, h) { return A.lpKey(u, h === undefined ? "ex.vn" : h); };
  t("29", "lpKey: bỏ www, / cuối", { k: "/blog/a", out: false, invalid: false }, function () { return LK("https://www.ex.vn/blog/a/"); });
  t("29", "lpKey: bỏ utm, sắp tham số còn lại", "/blog/a?a=1&b=2", function () { return LK("/blog/a?utm_source=x&b=2&a=1").k; });
  t("29", "lpKey: trang chủ URL đầy đủ và / cùng khóa", ["/", "/"], function () { return [LK("https://ex.vn/").k, LK("/").k]; });
  t("29", "lpKey: giải mã chữ tiếng Việt", "/máy-xuc", function () { return LK("/m%C3%A1y-xuc/").k; });
  t("29", "lpKey: giữ %2F, đổi hex chữ hoa", ["/a%2Fb", "/a%2Fb"], function () { return [LK("/a%2Fb").k, LK("/a%2fb").k]; });
  t("29", "lpKey: bỏ /index.html", "/tin", function () { return LK("/tin/index.html").k; });
  t("29", "lpKey: giữ chữ hoa đường dẫn", false, function () { return LK("/Blog/A").k === LK("/blog/a").k; });
  t("29", "lpKey: subdomain khác → out", { k: "shop.ex.vn:/a", out: true, invalid: false }, function () { return LK("https://shop.ex.vn/a"); });
  t("29", "lpKey: host chữ hoa, cổng mặc định", "/a", function () { return LK("https://EX.VN:443/a").k; });
  t("29", "lpKey: home khai báo có www", "/a", function () { return A.lpKey("https://ex.vn/a", "www.ex.vn").k; });
  t("30", "yoyWindow 2026-12-15", { now: ["2026-11-18", "2026-12-15"], prev: ["2025-11-19", "2025-12-16"] }, function () { return A.yoyWindow("2026-12-15"); });
  var yoChk = function (e) { var w = A.yoyWindow(e), d = function (s) { return Date.parse(s + "T00:00:00Z") / 864e5; }; return [d(w.now[1]) - d(w.now[0]) + 1, d(w.prev[1]) - d(w.prev[0]) + 1, d(w.now[1]) - d(w.prev[1]), new Date(w.now[1] + "T00:00:00Z").getUTCDay() === new Date(w.prev[1] + "T00:00:00Z").getUTCDay(), w.now[1] === e]; };
  t("54", "yoyWindow năm nhuận, giao năm, cuối tháng: đủ 28 ngày, lùi 364, cùng thứ", [[28, 28, 364, true, true], [28, 28, 364, true, true], [28, 28, 364, true, true], [28, 28, 364, true, true]], function () { return ["2028-03-01", "2027-01-10", "2026-12-31", "2026-02-28"].map(yoChk); });
  t("54", "yoyWindow 2028-03-01 (qua 29/2)", { now: ["2028-02-03", "2028-03-01"], prev: ["2027-02-04", "2027-03-03"] }, function () { return A.yoyWindow("2028-03-01"); });
  var MG = function (rows, md) { return A.srcMeta("gsc", rows, 25000, md || {}); }, MA = function (rows, md) { return A.srcMeta("ga", rows, 10000, md || {}); };
  var NR = function (n, f) { var a = []; for (var i = 0; i < n; i++) a.push({ k: "/p" + i, c: f ? f(i) : 1 }); return a; };
  t("32", "Coverage: 6.800 / 10.000 = 68%, mức giữa", { v: 0.68, state: "ok", band: "mid" }, function () { return A.qCoverage([{ c: 6000 }, { c: 800 }], 10000); });
  t("32", "Coverage: 4.000 / 10.000 = 40%, mức thấp", { v: 0.4, state: "ok", band: "low" }, function () { return A.qCoverage([{ c: 4000 }], 10000); });
  t("55", "Coverage: tổng = 0 → null, undefined_ratio", { v: null, state: "undefined_ratio", band: null }, function () { return A.qCoverage([{ c: 0 }], 0); });
  t("38", "GSC 800 dòng (< 25.000) thiếu /x → not_reported, không confirmed_zero", ["not_truncated", "not_reported"], function () { var m = MG(NR(800)); return [m.state, A.valState(m, false)]; });
  t("38b", "GSC 0 dòng → floor null, khóa nào cũng not_reported", [null, "not_reported"], function () { var m = MG([]); return [m.floor, A.valState(m, false)]; });
  t("38b", "GSC có dòng → floor = clicks nhỏ nhất (chỉ tham khảo)", 3, function () { return MG([{ k: "/a", c: 9 }, { k: "/b", c: 3 }]).floor; });
  t("46", "yoyPages ghi phạm vi tổng hợp page, không có pageCover", ["page", false], function () { var m = MG(NR(5), { agg: "page" }); return [m.agg, "pageCover" in m]; });
  t("47", "Trang có kỳ trước, vắng kỳ này (GSC chưa cắt) → not_reported, không thành 0", "not_reported", function () { return A.valState(MG(NR(300)), false); });
  t("56", "GA4 bị ngưỡng (subjectToThresholding) → thresholded; khóa vắng → not_reported, không confirmed_zero", ["thresholded", "not_reported"], function () { var m = MA(NR(1200), { meta: { subjectToThresholding: true } }); return [m.state, A.valState(m, false)]; });
  t("56b", "GA4 có dataTruncationReasons → truncated", "truncated", function () { return MA(NR(1200), { meta: { dataTruncationReasons: ["ROW_LIMIT"] } }).state; });
  t("56c", "GA4 không có khối metadata → incomplete, không confirmed_zero", ["incomplete", "not_reported"], function () { var m = MA(NR(1200), { meta: null }); return [m.state, A.valState(m, false)]; });
  t("56c", "GA4 có lấy mẫu → incomplete", "incomplete", function () { return MA(NR(1200), { meta: { samplingMetadatas: [{ samplesReadCount: "1" }] } }).state; });
  t("56d", "GA4 đạt đủ 7 điều kiện → complete; khóa vắng → confirmed_zero", ["complete", "confirmed_zero"], function () { var m = MA(NR(1200), { meta: { currencyCode: "VND" } }); return [m.state, A.valState(m, false)]; });
  t("56d", "Metadata gốc: trường bị lược bỏ không tự điền false; trường có thì giữ nguyên", [{}, { subjectToThresholding: true }, null], function () { return [MA(NR(5), { meta: { currencyCode: "VND" } }).raw, MA(NR(5), { meta: { subjectToThresholding: true, timeZone: "x" } }).raw, MA(NR(5), { meta: null }).raw]; });
  t("56d", "GA4 rowCount lớn hơn số dòng trả về → truncated", "truncated", function () { return MA(NR(1200), { meta: {}, rowCount: 1500 }).state; });
  t("56e", "Trạng thái từng tình huống ca 31 trước Join", ["truncated", "truncated", "missing", "truncated", "not_reported"], function () {
    var other = NR(5); other.push({ k: "(other)", c: 1 });
    return [A.valState(MA(NR(10000), { meta: {} }), false), A.valState(MA(other, { meta: {} }), false), A.valState(MA([], { failed: true }), false), A.valState(MG(NR(25000)), false), A.valState(MG(NR(800)), false)];
  });
  t("56e", "Có khóa trong kết quả → observed; chưa lấy (không có meta) → missing", ["observed", "missing"], function () { return [A.valState(MG(NR(3)), true), A.valState(null, false)]; });
  t("52", "Thương hiệu: entity chỉ vào danh sách chờ, chưa xác nhận thì brandTerms rỗng", [[], ["ABC Máy Xúc", "XYZ Machinery"]], function () { var L = A.brandSuggest([], [{ term: "ABC Máy Xúc", src: "entity" }, { term: "XYZ Machinery", src: "entity" }]); return [A.brandTerms(L), L.filter(function (x) { return !x.confirmed; }).map(function (x) { return x.term; })]; });
  t("52", "Chỉ từ đã xác nhận vào brandTerms; gợi ý lại không bỏ xác nhận cũ", ["ABC Máy Xúc"], function () { var L = A.brandSuggest([{ term: "ABC Máy Xúc", confirmed: true, src: "user" }], [{ term: "abc máy xúc", src: "project" }, { term: "XYZ Machinery", src: "entity" }]); return A.brandTerms(L); });
  t("53", "lpKey: tham số trùng tên cùng khóa", ["/a?x=1&x=2", "/a?x=1&x=2"], function () { return [LK("/a?x=1&x=2").k, LK("/a?x=2&x=1").k]; });
  t("53", "lpKey: % lỗi giữ nguyên", "/a%E0%A4", function () { return LK("/a%E0%A4").k; });
  t("53", "lpKey: hostname sai → invalid, khóa giữ chuỗi gốc", { k: "invalid:https://ex..vn/a", out: false, invalid: true }, function () { return LK("https://ex..vn/a"); });
  t("53", "lpKey: hai URL lỗi khác nhau → 2 khóa", false, function () { return LK("https://ex..vn/a").k === LK("https://ex..vn/b").k; });
  t("53", "lpKey: IPv6 hợp lệ nhưng khác dự án → out", { out: true, invalid: false }, function () { var x = LK("http://[::1]/a"); return { out: x.out, invalid: x.invalid }; });
  t("53", "lpKey: giao thức khác http/https, chuỗi rỗng → invalid", [true, true], function () { return [LK("ftp://ex.vn/a").invalid, LK("").invalid]; });
  /* ---------- 31, 40, 44. Diagnostic Engine giai đoạn 2 — ghép Search → Website (lpJoin, lpRates) ---------- */
  var JG = function (now, prev, mdN, mdP) { return { now: now, prev: prev, meta: { now: A.srcMeta("gsc", now, 25000, mdN || {}), prev: A.srcMeta("gsc", prev, 25000, mdP || {}) } }; };
  var JA = function (now, prev, mdN, mdP) { return { now: now, prev: prev, meta: { now: A.srcMeta("ga", now, 10000, mdN || { meta: {} }), prev: A.srcMeta("ga", prev, 10000, mdP || { meta: {} }) } }; };
  var GP = function (n, f) { var a = []; for (var i = 0; i < n; i++) a.push({ p: "/x" + i, s: f ? f(i) : 1, g: 0, e: 0, ser: 0 }); return a; };
  var SP = function (n) { var a = []; for (var i = 0; i < n; i++) a.push({ k: "https://ex.vn/y" + i, c: 1 }); return a; };
  var JR = function (J, k) { return J.rows.filter(function (r) { return r.k === k; })[0]; };
  t("31", "GA4 10.000 dòng (= limit) không có /a → /a unknown, không gsc_only", "unknown", function () { return JR(A.lpJoin(JG([{ k: "https://ex.vn/a", c: 10 }], [{ k: "https://ex.vn/a", c: 8 }]), JA(GP(10000), GP(10000)), "ex.vn"), "/a").type; });
  t("31", "GA4 có dòng (other) → loại other, tập truncated", ["other", "truncated"], function () { var n = GP(5); n.push({ p: "(other)", s: 7, g: 0, e: 0, ser: 0 }); var J = A.lpJoin(JG([], []), JA(n, GP(5)), "ex.vn"); return [JR(J, "(other)") ? "lỗi: có trang (other)" : J.rows.filter(function (r) { return r.type === "other"; })[0].type, J.meta.ga.now.state]; });
  t("31", "GA4 1.200 dòng đủ 7 điều kiện không có /a, GSC có /a → gsc_only", "gsc_only", function () { return JR(A.lpJoin(JG([{ k: "https://ex.vn/a", c: 10 }], [{ k: "https://ex.vn/a", c: 8 }]), JA(GP(1200), GP(1200)), "ex.vn"), "/a").type; });
  t("31", "GA4 lỗi → GA4 missing, dòng có GSC → unknown", ["unknown", "missing"], function () { var r = JR(A.lpJoin(JG([{ k: "https://ex.vn/a", c: 10 }], [{ k: "https://ex.vn/a", c: 8 }]), { failed: true, err: "x" }, "ex.vn"), "/a"); return [r.type, r.ga.sNow]; });
  t("31", "GSC trang 25.000 dòng (= limit), GA4 có /b → unknown", "unknown", function () { return JR(A.lpJoin(JG(SP(25000), SP(25000)), JA([{ p: "/b", s: 9, g: 0, e: 0, ser: 0 }], [{ p: "/b", s: 9, g: 0, e: 0, ser: 0 }]), "ex.vn"), "/b").type; });
  t("31", "GSC trang 800 dòng thiếu /b, GA4 có /b → ga_reported_only, ô GSC là null (không phải 0)", ["ga_reported_only", null, "not_reported"], function () { var r = JR(A.lpJoin(JG(SP(800), SP(800)), JA([{ p: "/b", s: 9, g: 0, e: 0, ser: 0 }], [{ p: "/b", s: 9, g: 0, e: 0, ser: 0 }]), "ex.vn"), "/b"); return [r.type, r.gsc.now, r.gsc.sNow]; });
  t("31", "GSC https://ex.vn/c/ và GA4 /c, đủ 4 ô → 1 dòng comparable", [1, "comparable"], function () { var J = A.lpJoin(JG([{ k: "https://ex.vn/c/", c: 10 }], [{ k: "https://ex.vn/c", c: 8 }]), JA([{ p: "/c", s: 9, g: 0, e: 0, ser: 0 }], [{ p: "/c/", s: 7, g: 0, e: 0, ser: 0 }]), "ex.vn"); return [J.rows.filter(function (r) { return r.k === "/c"; }).length, JR(J, "/c").type]; });
  t("31", "/d: GSC 200→120, GA4 150→165 → comparable, diverge", ["comparable", true], function () { var r = JR(A.lpJoin(JG([{ k: "https://ex.vn/d", c: 120 }], [{ k: "https://ex.vn/d", c: 200 }]), JA([{ p: "/d", s: 165, g: 0, e: 0, ser: 0 }], [{ p: "/d", s: 150, g: 0, e: 0, ser: 0 }]), "ex.vn"), "/d"); return [r.type, r.diverge]; });
  t("31", "/d: GSC 40→20, GA4 30→33 → comparable, không diverge (mẫu nhỏ)", ["comparable", false], function () { var r = JR(A.lpJoin(JG([{ k: "https://ex.vn/d", c: 20 }], [{ k: "https://ex.vn/d", c: 40 }]), JA([{ p: "/d", s: 33, g: 0, e: 0, ser: 0 }], [{ p: "/d", s: 30, g: 0, e: 0, ser: 0 }]), "ex.vn"), "/d"); return [r.type, r.diverge]; });
  t("31", "Tỷ lệ tương tác trên tổng: A 80/100, B 450/900 → 53,0%", 0.53, function () { return Math.round(A.lpRates([{ s: 100, g: 80, e: 0, ser: 0 }, { s: 900, g: 450, e: 0, ser: 0 }]).eng.v * 1e4) / 1e4; });
  t("31", "Key Events / phiên 0,12; tỷ lệ phiên có Key Event 8,0%", [0.12, 0.08], function () { var x = A.lpRates([{ s: 1000, g: 0, e: 120, ser: 0.08 }]); return [Math.round(x.kps.v * 1e4) / 1e4, Math.round(x.ser.v * 1e4) / 1e4]; });
  t("31", "Tỷ lệ khi tổng phiên = 0 → undefined_ratio, không chia 0", [null, "undefined_ratio"], function () { var x = A.lpRates([{ s: 0, g: 0, e: 0, ser: 0 }]); return [x.eng.v, x.eng.state]; });
  t("31", "Bảo toàn: Σ clicks GSC và Σ phiên GA4 (gồm other, out, invalid) mọi loại dòng = đầu vào", [[33, 33], [116, 116]], function () {
    var g = [{ k: "https://ex.vn/a", c: 10 }, { k: "https://shop.ex.vn/z", c: 5 }, { k: "https://ex..vn/q", c: 3 }, { k: "https://ex.vn/a/", c: 15 }], a = [{ p: "/a", s: 50, g: 0, e: 0, ser: 0 }, { p: "/k", s: 40, g: 0, e: 0, ser: 0 }, { p: "(other)", s: 20, g: 0, e: 0, ser: 0 }, { p: "(not set)", s: 6, g: 0, e: 0, ser: 0 }];
    var J = A.lpJoin(JG(g, []), JA(a, []), "ex.vn"), sg = 0, sa = 0; J.rows.forEach(function (r) { sg += r.gsc.now || 0; sa += r.ga.now || 0; });
    return [[sg, J.tot.gsc.now], [sa, J.tot.ga.now]];
  });
  t("31", "Ngoài domain và URL lỗi thành loại out / invalid", ["out", "invalid"], function () { var J = A.lpJoin(JG([{ k: "https://shop.ex.vn/z", c: 5 }, { k: "https://ex..vn/q", c: 3 }], []), JA([], []), "ex.vn"); return [JR(J, "shop.ex.vn:/z").type, JR(J, "invalid:https://ex..vn/q").type]; });
  t("40", "/e: GSC 2 kỳ, GA4 có kỳ này, GA4 kỳ trước truncated → joinable, không comparable, không diverge", ["joinable", false], function () { var r = JR(A.lpJoin(JG([{ k: "https://ex.vn/e", c: 300 }], [{ k: "https://ex.vn/e", c: 100 }]), JA([{ p: "/e", s: 200, g: 0, e: 0, ser: 0 }], GP(10000)), "ex.vn"), "/e"); return [r.type, r.diverge]; });
  t("44", "GA4 /a 600, /b 300, (other) 100 → không có trang (other), loại other 100, tổng 1.000", [false, 100, 1000], function () { var J = A.lpJoin(JG([], []), JA([{ p: "/a", s: 600, g: 0, e: 0, ser: 0 }, { p: "/b", s: 300, g: 0, e: 0, ser: 0 }, { p: "(other)", s: 100, g: 0, e: 0, ser: 0 }], []), "ex.vn"); var o = J.rows.filter(function (r) { return r.type === "other"; }); return [!!JR(J, "(other)"), o.reduce(function (x, r) { return x + r.ga.now; }, 0), J.tot.ga.now]; });
  /* ---------- Diagnostic Engine giai đoạn 3 (docs mục 8: 32, 33, 34, 34.R, 35, 36, 39, 41–58c) ---------- */
  var R1 = function (x) { return Math.round(x * 10) / 10; }, R2v = function (x) { return x == null ? null : Math.round(x * 1000) / 1000; };
  var QR = function (k, c, i, p) { return { k: k, c: c, i: i, p: p }; };
  t("32", "Coverage 68% → tối đa suspected, mức Có thể", ["suspected", "cothe"], function () { var x = A.dxCap(0.68); return [x.max, x.conf]; });
  t("32", "Coverage 40% → tối đa unverified; #2 suspected bị hạ thành unverified", ["unverified", "unverified"], function () { return [A.dxCap(0.4).max, A.dxR2({ share: 0.6, impact: -500, dpos: 0.2, cov: 0.4 }).status]; });
  t("33", "I 10.000→8.000, C 500→320, CTRe = CTR₀ = 5% → hiển thị −100, vị trí 0, CTR −80, tổng −180", [-100, 0, -80, -180], function () { var d = A.clkDecomp(A.qPairs([QR("q", 320, 8000, 5)], [QR("q", 500, 10000, 5)]).pairs); return [Math.round(d.vis), Math.round(d.pos), Math.round(d.ctr), d.dCq]; });
  t("33", "50 truy vấn ngẫu nhiên: tổng 3 hiệu ứng = C₁ − C₀ (±1)", true, function () { var s = 7, rnd = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }, n = [], p = []; for (var i = 0; i < 50; i++) { var i0 = 50 + Math.floor(rnd() * 5000), i1 = 50 + Math.floor(rnd() * 5000); p.push(QR("q" + i, Math.floor(i0 * rnd() * 0.3), i0, 1 + rnd() * 30)); n.push(QR("q" + i, Math.floor(i1 * rnd() * 0.3), i1, 1 + rnd() * 30)); } var d = A.clkDecomp(A.qPairs(n, p).pairs, function (r) { return /[02468]$/.test(r.k) ? "brand" : "nonbrand"; }); return Math.abs(d.vis + d.pos + d.ctr - d.dCq) <= 1; });
  t("34", "q1 3→5 (i 1.000), q2 8→8, q3 chỉ kỳ trước → Δ +1,0; q3 loại; hiển thị khớp < 100%", [1, 2, true], function () { var x = A.posMatched([QR("q1", 10, 1000, 5), QR("q2", 10, 1000, 8)], [QR("q1", 10, 1000, 3), QR("q2", 10, 1000, 8), QR("q3", 5, 500, 4)]); return [R1(x.v), x.n, x.impShare < 1]; });
  t("34", "Nhóm A lên 2 bậc, nhóm B tụt 2 bậc (yoyPQ), hiển thị bằng nhau → site 0; #3 lens cho B", [0, true], function () {
    var site = A.posMatched([QR("qa", 10, 1000, 3), QR("qb", 10, 1000, 7)], [QR("qa", 10, 1000, 5), QR("qb", 10, 1000, 5)]);
    var L = A.dxR3g({ pq: true, groups: [{ g: "/a/", dpos: -2, share: 0.5, impact: 300 }, { g: "/b/", dpos: 2, share: 0.5, impact: -300 }] });
    return [R1(site.v), L.some(function (f) { return f.scope === "group:/b/" && f.status === "suspected"; })];
  });
  t("34", "Không có yoyPQ → không có #3 theo nhóm trang", 0, function () { return A.dxR3g({ pq: false, groups: [{ g: "/b/", dpos: 2, share: 0.5, impact: -300 }] }).length; });
  t("34", "yoyPQ bị cắt → #3 nhóm trang unverified “dữ liệu trang × truy vấn bị cắt”", ["unverified", true], function () { var f = A.dxR3g({ pq: true, truncated: true, groups: [] })[0]; return [f.status, /bị cắt/.test(f.unverified[0])]; });
  t("34", "CTR₀ 1–3 = 20%, 4–10 = 5%; kỳ này mỗi khoảng 1.000 hiển thị → CTRe 12,5% (250 clicks)", [0.125, 250], function () { var x = A.ctrExpected([QR("a", 200, 1000, 2), QR("b", 50, 1000, 6)], [QR("a", 0, 1000, 2), QR("b", 0, 1000, 6)]); return [x.v, x.exp]; });
  t("34", "Thực tế 200 / 220 clicks → −20% vượt ctr; −12% không vượt", [-0.2, true, -0.12, false], function () { var a = A.ctrDev(200, 250).v, b = A.ctrDev(220, 250).v; return [R2v(a), Math.abs(a) >= A.DXC.ctr, R2v(b), Math.abs(b) >= A.DXC.ctr]; });
  t("34.R", "unexplained_q = −1.000 − (−500 − 300) = −200; component unverified và lens không bị trừ", -200, function () { return A.dxResid({ dC: -1300, dCq: -1000, churn: 0, gComp: 1000, comps: [{ kind: "component", status: "suspected", impact: -500 }, { kind: "component", status: "suspected", impact: -300 }, { kind: "component", status: "unverified", impact: -200 }, { kind: "lens", status: "suspected", impact: -700 }, { kind: "lens", status: "suspected", impact: -400 }] }).uq; });
  t("34.R", "ΔC −1.300, ΔC_q −1.000 → hidden −300", -300, function () { return A.dxResid({ dC: -1300, dCq: -1000, churn: 0, gComp: 1000, comps: [] }).hidden; });
  t("34.R", "uq −200, hidden −300, G_comp 1.000, ΔC −1.300 → D 1.300, 38% → không #10", [1300, 0.385, false], function () { var x = A.dxResid({ dC: -1300, dCq: -1000, uq: -200, churn: 0, hidden: -300, gComp: 1000 }); return [x.D.v, R2v(x.ratio), x.r10]; });
  t("34.R", "uq −500 → 62% > 50% → #10 unexplained", [0.615, true], function () { var x = A.dxResid({ dC: -1300, dCq: -1000, uq: -500, churn: 0, hidden: -300, gComp: 1000 }); return [R2v(x.ratio), x.r10]; });
  var MO = function (o) { return Object.assign({ k: "2026-11", full: true, prev: 900, mom: -0.20, lmom: -0.17, cPrevMonth: 1000, monQ: { pos: 0.3, cov: 0.75 } }, o); };
  t("35", "#1 nhịp giống, posMatched tháng +0,3, coverage 75% → suspected, period month", ["suspected", "month:2026-11", "context"], function () { var f = A.dxR1(MO()); return [f.status, f.period, f.kind]; });
  t("35", "#1 posMatched tháng +1,5 → detected “nhịp khác, thứ hạng truy vấn khớp thay đổi”", ["detected", true], function () { var f = A.dxR1(MO({ monQ: { pos: 1.5, cov: 0.75 } })); return [f.status, /thứ hạng truy vấn khớp thay đổi/.test(f.finding)]; });
  t("35", "#1 impact tháng không vào ΔC 28 ngày (period khác w28)", true, function () { return A.dxR1(MO()).period !== "w28"; });
  t("35", "#2 share 60%, Δvị trí +0,2 → suspected + unverified thị trường", ["suspected", true], function () { var f = A.dxR2({ share: 0.6, impact: -600, dpos: 0.2, cov: 0.8 }); return [f.status, /dữ liệu thị trường/.test(f.unverified.join())]; });
  t("35", "#3 site share 30%, posMatched +1,2 → component suspected “Thứ hạng thay đổi”", ["suspected", "component", "Thứ hạng thay đổi"], function () { var f = A.dxR3({ share: 0.3, impact: -300, posM: { v: 1.2, impShare: 0.8 }, cov: 0.8 }); return [f.status, f.kind, f.finding]; });
  var CELL = function (I0) { return { band: "1-3", seg: "nonbrand", I0: I0, C0: 600, I1: I0, C1: 468, ctr: -132, ctre: 0.2, dev: { v: -0.22, state: "ok" }, dpos: 0.1 }; };
  t("35", "#4 ô 1–3 không thương hiệu lệch −22%, Δvị trí 0,1, I₀ 3.000 → suspected + unverified AI Overview", [1, "suspected", true], function () { var L = A.dxR4([CELL(3000)], 0.8); return [L.length, L[0].status, /AI Overview/.test(L[0].unverified.join())]; });
  t("35", "#4 như trên nhưng I₀ 300 → không #4", 0, function () { return A.dxR4([CELL(300)], 0.8).length; });
  var PG = function (now, prev) { return { now: now, prev: prev, meta: { now: A.srcMeta("gsc", now, 25000, { agg: "page" }), prev: A.srcMeta("gsc", prev, 25000, { agg: "page" }) } }; };
  var PR = function (k, c) { return { k: "https://ex.vn" + k, c: c }; };
  t("35", "#5 site −10%, /blog/ −50% (−400), /tin/ −80% (−8) → #5 /blog/; /tin/ không hiện", [["group:/blog/"], "suspected"], function () {
    var G = A.dxGroups(PG([PR("/blog/a", 400), PR("/tin/x", 2), PR("/sp/a", 8040)], [PR("/blog/a", 800), PR("/tin/x", 10), PR("/sp/a", 8300)]), "ex.vn"), L = A.dxR5(G);
    return [L.map(function (f) { return f.scope; }), L[0] && L[0].status];
  });
  t("35", "Thứ tự lens theo share: P2 (−5.000) trước P1 (−5)", ["P2", "P1"], function () { return A.dxOrder([{ rule: 5, kind: "lens", status: "suspected", scope: "P1", share: 0.001, impact: -5 }, { rule: 5, kind: "lens", status: "suspected", scope: "P2", share: 0.9, impact: -5000 }]).map(function (f) { return f.scope; }); });
  var WIN = { now: ["2026-11-18", "2026-12-15"], prev: ["2025-11-19", "2025-12-16"] }, PG6 = { k: "/a", impact: -400, share: 0.3 };
  var SN = function (at, s, x) { return { at: at, sig: Object.assign({ s: s }, x || {}) }; };
  t("35", "#6 chỉ 1 ảnh trong kỳ thấy 404, không có ảnh trước → unverified “không biết lỗi có từ trước kỳ”", ["unverified", true], function () { var f = A.dxR6(PG6, [SN("2026-12-01", 404)], WIN); return [f.status, /từ trước kỳ không/.test(f.unverified[0])]; });
  t("35", "#6 ảnh trước kỳ 200 (trong crawlAge), ảnh trong kỳ 404 → suspected + giới hạn ngày lỗi", ["suspected", true], function () { var f = A.dxR6(PG6, [SN("2026-11-05", 200), SN("2026-12-01", 404)], WIN); return [f.status, /từ ngày nào trong kỳ/.test(f.limits.join())]; });
  t("35", "#6 ảnh trước kỳ đã 404 / chưa quét / quét 200 → lỗi có từ trước kỳ / cần quét lại / không #6", [true, true, null], function () { var a = A.dxR6(PG6, [SN("2026-11-05", 404), SN("2026-12-01", 404)], WIN), b = A.dxR6(PG6, [], WIN), c = A.dxR6(PG6, [SN("2026-11-05", 200), SN("2026-12-01", 200)], WIN); return [/có từ trước kỳ/.test(a.unverified[0]), /quét lại/.test(b.unverified[0]), c]; });
  t("35", "#7 đã xác nhận thương hiệu; share 40%, Δvị trí 0,2, coverage 75% → suspected", "suspected", function () { return A.dxR7({ terms: ["abc"], share: 0.4, impact: -400, dpos: 0.2, cov: 0.75 }).status; });
  t("35", "#8 GSC 1.000→980, GA4 800→500 → “Hai nguồn lệch biến động” suspected, giới hạn tracking", ["suspected", "Hai nguồn lệch biến động", true], function () { var f = A.dxR8({ g0: 1000, g1: 980, a0: 800, a1: 500 }).f; return [f.status, f.title, /không chứng minh lỗi tracking/.test(f.limits[0])]; });
  t("35", "#8 GSC 1.000→600, GA4 800→480 → không #8", null, function () { return A.dxR8({ g0: 1000, g1: 600, a0: 800, a1: 480 }).f; });
  t("35", "#9 phiên 1.000→980, Key Events 50→30 → suspected, tên Key Events / phiên, giới hạn", ["suspected", "Key Events / phiên", true, "cothe"], function () { var f = A.dxR9({ s0: 1000, s1: 980, e0: 50, e1: 30 }).f; return [f.status, f.title, /Không phải tỷ lệ chuyển đổi/.test(f.limits[0]), f.confidence]; });
  t("35", "#9 thêm phiên có Key Event 40→24 → mức Rõ", "ro", function () { return A.dxR9({ s0: 1000, s1: 980, e0: 50, e1: 30, k0: 40, k1: 24 }).f.confidence; });
  t("35", "#9 Key Events 10→5 → unverified", "unverified", function () { return A.dxR9({ s0: 1000, s1: 980, e0: 10, e1: 5 }).f.status; });
  t("35", "#9 phiên 1.000→500, Key Events 50→25 → không #9 suspected; detected cùng chiều", ["detected", true], function () { var f = A.dxR9({ s0: 1000, s1: 500, e0: 50, e1: 25 }).f; return [f.status, /cùng chiều/.test(f.finding)]; });
  t("35", "Mọi nhận định suspected có ít nhất 1 dòng limits", true, function () { return [A.dxR1(MO()), A.dxR2({ share: 0.6, impact: -600, dpos: 0.2, cov: 0.8 }), A.dxR3({ share: 0.3, impact: -300, posM: { v: 1.2, impShare: 0.8 }, cov: 0.8 }), A.dxR4([CELL(3000)], 0.8)[0], A.dxR6(PG6, [SN("2026-11-05", 200), SN("2026-12-01", 404)], WIN), A.dxR7({ terms: ["abc"], share: 0.4, impact: -400, dpos: 0.2, cov: 0.75 }), A.dxR8({ g0: 1000, g1: 980, a0: 800, a1: 500 }).f, A.dxR9({ s0: 1000, s1: 980, e0: 50, e1: 30 }).f].every(function (f) { return f.status === "suspected" && f.limits.length > 0; }); });
  t("35", "Thứ tự: detected → component → lens → unverified → #10", ["d", "c", "l", "u", "10"], function () { return A.dxOrder([{ rule: 10, status: "unverified", n: "10" }, { status: "unverified", kind: "lens", n: "u" }, { status: "suspected", kind: "lens", share: 0.2, n: "l" }, { status: "suspected", kind: "component", impact: -5, n: "c" }, { status: "detected", kind: "total", n: "d" }]).map(function (f) { return f.n; }); });
  t("35", "Dữ liệu truncated ở phần dùng → không vượt suspected (#5 nhóm có tập trang bị cắt → unverified)", "unverified", function () { var now = [PR("/blog/a", 100), PR("/sp/a", 1000)], prev = [PR("/blog/a", 300), PR("/sp/a", 1000)]; var P = { now: now, prev: prev, meta: { now: Object.assign(A.srcMeta("gsc", now, 25000, { agg: "page" }), { state: "truncated" }), prev: A.srcMeta("gsc", prev, 25000, { agg: "page" }) } }; return A.dxR5(A.dxGroups(P, "ex.vn"))[0].status; });
  t("36", "Nhóm A +2.000, nhóm B −2.000, ΔC = 0 → G 4.000, share 50%, có dịch chuyển giữa nhóm", [4000, 0.5, 0.5, true], function () { var G = A.dxGroups(PG([PR("/a/x", 3000), PR("/b/x", 1000)], [PR("/a/x", 1000), PR("/b/x", 3000)]), "ex.vn"); return [G.gSite, G.groups[0].share, G.groups[1].share, A.dxStable({ ok: true, gSite: G.gSite, dC: 0, prevPage: 4000, prevProp: 4000 }).shift]; });
  t("36", "G_site 30, |ΔC| 20, đủ dữ liệu → stable", [true, false], function () { var s = A.dxStable({ ok: true, gSite: 30, dC: 20, prevPage: 400, prevProp: 400 }); return [s.stable, s.shift]; });
  t("36", "evWindow sự kiện 10/11–24/11: trước 100, trong 80, sau 82", [100, 80, 82], function () { var s = []; for (var d = Date.UTC(2026, 9, 20); d <= Date.UTC(2026, 11, 15); d += 864e5) { var k = new Date(d).toISOString().slice(0, 10); s.push({ k: k, c: k < "2026-11-10" ? 100 : k <= "2026-11-24" ? 80 : 82 }); } var w = A.evWindow(s, { start: "2026-11-10", end: "2026-11-24" }); return [w.before, w.during, w.after]; });
  t("36", "Sự kiện chưa có end → đoạn sau = null", null, function () { return A.evWindow([{ k: "2026-11-12", c: 5 }], { start: "2026-11-10" }).after; });
  t("39", "q1 120 clicks kỳ trước, không có kỳ này → không vào clkDecomp; churn −120; ΔC = ΔC_q + churn + hidden", [1, -120, true], function () { var Q = A.qPairs([QR("q2", 80, 1000, 4)], [QR("q1", 120, 900, 3), QR("q2", 100, 1000, 4)]), churn = Q.nowOnly.c - Q.prevOnly.c, d = A.clkDecomp(Q.pairs), r = A.dxResid({ dC: -200, dCq: d.dCq, churn: churn, gComp: d.gComp }); return [Q.pairs.length, churn, Math.abs(d.dCq + churn + r.hidden - (-200)) <= 1]; });
  t("41", "A +2.000, B −2.000, ΔC 0; G_comp 4.000, uq −300, hidden −200 → D 4.200, 11,9%, không #10", [4200, 0.119, false], function () { var x = A.dxResid({ dC: 0, dCq: 0, uq: -300, churn: 0, hidden: -200, gComp: 4000 }); return [x.D.v, R2v(x.ratio), x.r10]; });
  t("41b", "Đủ dữ liệu, G_site 30, |ΔC| 20 (N 50) → stable", true, function () { return A.dxStable({ ok: true, gSite: 30, dC: -20, prevPage: 300, prevProp: 300 }).stable; });
  t("41c", "G_site 30 nhưng |ΔC| 400 → không stable", false, function () { return A.dxStable({ ok: true, gSite: 30, dC: -400, prevPage: 300, prevProp: 3000 }).stable; });
  t("41d", "D = 0 → undefined_ratio, không #10", ["undefined_ratio", false], function () { var x = A.dxResid({ dC: 0, dCq: 0, churn: 0, hidden: 0, gComp: 0 }); return [x.D.state, x.r10]; });
  t("42", "Hiệu ứng hiển thị −500 (G_comp 1.000) share 50%; /blog/ −700 (G_site 2.800) share 25%", [0.5, 0.25], function () { return [A.dxR2({ share: 500 / 1000, impact: -500, dpos: 0.1, cov: 0.8 }).share, A.dxRat(700, 2800).v]; });
  t("43", "Vị trí không đổi; 4–10 tăng hiển thị gấp đôi → hiệu ứng cơ cấu ≠ 0, posMatched 0 → detected “cơ cấu hiển thị”", [true, 0, "detected", true], function () {
    var p = [QR("a", 200, 1000, 2), QR("b", 50, 1000, 6)], n = [QR("a", 200, 1000, 2), QR("b", 100, 2000, 6)];
    var Q = A.qPairs(n, p), d = A.clkDecomp(Q.pairs), pm = A.posMatched(n, p), d2 = A.clkDecomp(Q.pairs.map(function (x) { return Object.assign({}, x, { p1: x.k === "b" ? 2 : x.p1 }); }));
    var f = A.dxR3({ share: 0.4, impact: -100, posM: { v: pm.v, impShare: 1 }, cov: 0.8 });
    return [Math.abs(d2.pos) > 0, pm.v, f.status, /Cơ cấu hiển thị/.test(f.finding)];
  });
  t("43b", "q1 3→6, q2 2→5 (hiển thị bằng nhau) → posMatched +3 → #3 Thứ hạng thay đổi suspected", [3, "suspected"], function () { var pm = A.posMatched([QR("q1", 5, 1000, 6), QR("q2", 5, 1000, 5)], [QR("q1", 20, 1000, 3), QR("q2", 30, 1000, 2)]); return [pm.v, A.dxR3({ share: 0.5, impact: -40, posM: pm, cov: 0.8 }).status]; });
  var SG = function (s, x) { return Object.assign({ s: s }, x || {}); };
  t("45", "/old redirect → /new (200, cùng thư mục), lần quét trước đã như vậy → không #6, ghi chú chuyển sang /new", [null, "note", "/new"], function () { var f = A.dxR6({ k: "/b/old", impact: -400 }, [SN("2026-11-05", 200, { to: "/b/new", toSig: SG(200), same: true }), SN("2026-12-01", 200, { to: "/b/new", toSig: SG(200), same: true })], WIN); return [f.rule, f.kind, f.to.replace("/b", "")]; });
  t("45b", "/old redirect → trang chủ → #6 suspected (đích không liên quan)", "suspected", function () { return A.dxR6({ k: "/b/old", impact: -400 }, [SN("2026-11-05", 200), SN("2026-12-01", 200, { to: "/", toSig: SG(200) })], WIN).status; });
  t("45c", "canonical → URL khác, không có dữ liệu quét đích → unverified “cần kiểm tra URL đích”", ["unverified", true], function () { var f = A.dxR6({ k: "/b/old", impact: -400 }, [SN("2026-12-01", 200, { to: "/b/x" })], WIN); return [f.status, /URL đích/.test(f.unverified[0])]; });
  t("46", "ΔC site dùng property, #5 dùng page; không có phép chia page ÷ property", true, function () { var G = A.dxGroups(PG([PR("/a/x", 9200)], [PR("/a/x", 9000)]), "ex.vn"); return G.site.now === 9200 && !("pageCover" in G); });
  var B47 = function (now, prev) { return A.dxGroups(PG(now.concat([PR("/tin/x", 1000)]), prev.concat([PR("/tin/x", 1000)])), "ex.vn"); };
  t("47", "/b1 300→200, /b2 100 chỉ kỳ trước → Δ −100, /b2 ngoài G_site, rPrev 25%, suspected có limits", [-100, 100, "suspected", true], function () { var G = B47([PR("/blog/b1", 200)], [PR("/blog/b1", 300), PR("/blog/b2", 100)]), g = G.groups.filter(function (x) { return x.g === "/blog/"; })[0], f = A.dxR5(G)[0]; return [g.d, G.gSite, f.status, /1 kỳ: \+0 \(kỳ này\) \/ −100/.test(f.limits.join())]; });
  t("47b", "/b2 200 kỳ trước → rPrev 40% → #5 unverified (kỳ trước)", ["unverified", true], function () { var f = A.dxR5(B47([PR("/blog/b1", 200)], [PR("/blog/b1", 300), PR("/blog/b2", 200)]))[0]; return [f.status, /kỳ trước/.test(f.unverified.join())]; });
  t("47c", "/b3 150 chỉ kỳ này → rNow 42,9% → unverified (kỳ này); /b3 ngoài Δ", ["unverified", true, -100], function () { var G = B47([PR("/blog/b1", 200), PR("/blog/b3", 150)], [PR("/blog/b1", 300)]), f = A.dxR5(G)[0]; return [f.status, /kỳ này/.test(f.unverified.join()), G.groups.filter(function (x) { return x.g === "/blog/"; })[0].d]; });
  t("47d", "Nhóm chỉ có /b4 80 kỳ này → basePrev 0 → unverified “không có dữ liệu trang ở kỳ trước”", ["unverified", true], function () { var f = A.dxR5(B47([PR("/blog/b4", 80)], []))[0]; return [f.status, /kỳ trước/.test(f.unverified[0])]; });
  t("48", "#8 GA4 kỳ trước 0 (r₀ = 0) → undefined_ratio, không #8", ["undefined_ratio", null], function () { var x = A.dxR8({ g0: 1000, g1: 900, a0: 0, a1: 300 }); return [x.rr.state, x.f]; });
  t("48b", "#8 GSC kỳ trước 0 → undefined_ratio", "undefined_ratio", function () { return A.dxR8({ g0: 0, g1: 900, a0: 100, a1: 300 }).r0.state; });
  t("49", "#9 Key Events kỳ trước 0 → unverified “mẫu nhỏ (Key Events kỳ trước 0)”, không Infinity", ["unverified", true, null], function () { var x = A.dxR9({ s0: 1000, s1: 980, e0: 0, e1: 5 }); return [x.f.status, /kỳ trước 0/.test(x.f.unverified[0]), x.rr.v]; });
  t("49b", "#9 phiên kỳ này 0 → d₁ undefined_ratio", "undefined_ratio", function () { return A.dxR9({ s0: 1000, s1: 0, e0: 50, e1: 0 }).d1.state; });
  t("50", "#1 nhịp giống, vị trí TB toàn site 5→7, posMatched tháng +0,2 → suspected, không câu “thứ hạng thay đổi”", ["suspected", false], function () { var f = A.dxR1(MO({ monQ: { pos: 0.2, cov: 0.8 }, sitePos: [5, 7] })); return [f.status, /thứ hạng.*thay đổi/.test(f.finding + f.hypothesis)]; });
  t("50b", "Không có monQ cho tháng → #1 unverified “chưa đủ điều kiện xác minh thứ hạng”", ["unverified", true], function () { var f = A.dxR1(MO({ monQ: null })); return [f.status, /chưa đủ điều kiện xác minh thứ hạng/.test(f.finding)]; });
  t("51", "Ảnh trước 05/11 200; ảnh 20/12 (sau kỳ) 404 → unverified “lỗi thấy sau kỳ”", true, function () { return /sau kỳ/.test(A.dxR6(PG6, [SN("2026-11-05", 200), SN("2026-12-20", 404)], WIN).unverified[0]); });
  t("51b", "Ảnh 05/11 200 (13 ngày trước kỳ), ảnh 01/12 404 → suspected", "suspected", function () { return A.dxR6(PG6, [SN("2026-11-05", 200), SN("2026-12-01", 404)], WIN).status; });
  t("51c", "Ảnh 01/09 200 (78 ngày > 30), ảnh 01/12 404 → unverified “ảnh quét nền quá cũ”", true, function () { return /quá cũ/.test(A.dxR6(PG6, [SN("2026-09-01", 200), SN("2026-12-01", 404)], WIN).unverified[0]); });
  t("51d", "Ảnh 19/10 200 (đúng 30 ngày), ảnh 01/12 404 → suspected", "suspected", function () { return A.dxR6(PG6, [SN("2026-10-19", 200), SN("2026-12-01", 404)], WIN).status; });
  t("51e", "Ảnh 18/11 (ngày đầu kỳ) 200, ảnh 01/12 404 → không có ảnh nền → unverified", "unverified", function () { return A.dxR6(PG6, [SN("2026-11-18", 200), SN("2026-12-01", 404)], WIN).status; });
  t("52b", "Chưa có từ thương hiệu nào được xác nhận → #7 unverified", ["unverified", true], function () { var f = A.dxR7({ terms: A.brandTerms([{ term: "abc", confirmed: false }]) }); return [f.status, /Chưa xác nhận danh sách thương hiệu/.test(f.unverified[0])]; });
  t("57", "Kỳ 28 ngày phủ 28/30 ngày tháng 11, không có monQ → #1 tháng 11 unverified", "unverified", function () { return A.dxR1(MO({ monQ: null })).status; });
  t("57b", "monQ tháng 11 coverage 40% → #1 unverified", "unverified", function () { return A.dxR1(MO({ monQ: { pos: 0.1, cov: 0.4 } })).status; });
  /* điều phối diagnose trên dữ liệu đã lưu */
  var DD = function (o) {
    var days = []; for (var d = Date.UTC(2025, 9, 1); d <= Date.UTC(2026, 11, 15); d += 864e5) { var k = new Date(d).toISOString().slice(0, 10); days.push({ k: k, c: o.c(k), i: 0 }); }
    var QM = function (n, p) { return { now: n, prev: p, meta: { now: A.srcMeta("gsc", n, 25000, { agg: "query" }), prev: A.srcMeta("gsc", p, 25000, { agg: "query" }) } }; };
    var pg = PG(o.pn, o.pp); pg.rNow = "2026-11-18 → 2026-12-15"; pg.rPrev = "2025-11-19 → 2025-12-16";
    return { pages: pg, queries: o.noQprev ? { now: o.qn, prev: null } : QM(o.qn, o.qp), pq: QM([], []), land: null, dates: days, brand: [], home: "ex.vn" };
  };
  t("58", "Thiếu yoyQueries.prev và G_site 20 → #10 insufficient, không stable", [false, 10, "insufficient"], function () { var r = A.diagnose(DD({ c: function () { return 10; }, pn: [PR("/a/x", 290)], pp: [PR("/a/x", 270)], qn: [QR("q", 200, 1000, 3)], noQprev: true })); var f10 = r.list.filter(function (f) { return f.rule === 10; })[0]; return [r.status.stable, f10.rule, f10.reason]; });
  t("58b", "Đủ dữ liệu 2.5, G_site 20, |ΔC| 15 → stable, không #10", [true, 0], function () { var r = A.diagnose(DD({ c: function (k) { return k === "2026-12-01" ? 25 : 10; }, pn: [PR("/a/x", 290)], pp: [PR("/a/x", 270)], qn: [QR("q", 250, 1000, 3)], qp: [QR("q", 250, 1000, 3)] })); return [r.status.stable, r.list.filter(function (f) { return f.rule === 10; }).length]; });
  t("58c", "Đủ dữ liệu, ΔC −1.300, phần chưa giải thích 62% → #10 unexplained", "unexplained", function () {
    var r = A.diagnose(DD({ c: function (k) { return k >= "2026-11-18" ? 100 : k >= "2025-11-19" && k <= "2025-12-16" ? 100 + 1300 / 28 : 100; }, pn: [PR("/a/x", 2000), PR("/b/x", 800)], pp: [PR("/a/x", 2600), PR("/b/x", 1500)], qn: [QR("q1", 2000, 40000, 3)], qp: [QR("q1", 2500, 50000, 3), QR("q2", 300, 9000, 5)] }));
    return (r.list.filter(function (f) { return f.rule === 10; })[0] || {}).reason;
  });
  var D6 = function (tu) { var d = DD({ c: function (k) { return k >= "2026-11-18" ? 60 : 100; }, pn: [PR("/a/x", 100), PR("/b/y", 900)], pp: [PR("/a/x", 900), PR("/b/y", 900)], qn: [QR("q", 800, 9000, 3)], qp: [QR("q", 1500, 9000, 3)] }); d.crawl = { snapsOf: function () { return []; } }; d.techUser = tu; return A.diagnose(d).list.filter(function (f) { return f.rule === 6; }); };
  t("6u", "Trang giảm chưa có ảnh quét → từng URL một dòng #6 unverified “Cần quét lại”", ["/a/x", "unverified"], function () { var L = D6({}); return [L[0].page, L[0].status]; });
  t("6u", "Người dùng xác nhận “Không lỗi” → bỏ khỏi #6; “Có lỗi” → suspected, nguồn user, có limits", [0, "suspected", "user", true], function () { var a = D6({ "/a/x": { v: "ok" } }), b = D6({ "/a/x": { v: "bad", at: "2026-12-18" } })[0]; return [a.length, b.status, b.evidence[b.evidence.length - 1].src, b.limits.length > 0]; });
  t("37", "Dữ liệu cũ không có trường mới → #10 insufficient, không stable, không lỗi", [false, "insufficient"], function () { var r = A.diagnose({ pages: { now: [PR("/a", 10)], prev: [PR("/a", 9)] }, dates: [], home: "ex.vn" }); return [r.status.stable, r.list[0].reason]; });
  t("37", "Nhóm trang So sánh năm dùng lpKey (S1): /blog/a và /blog/a/ là 1 trang", [["/blog/a", 30, 50]], function () { return A.yoGroups([{ k: "https://ex.vn/blog/a", c: 10 }, { k: "https://ex.vn/blog/a/", c: 20 }], [{ k: "/blog/a", c: 50 }]).rows[0].drop.map(function (d) { return [d.k, d.now, d.prev]; }); });

  /* ---------- PWA: đọc số phiên bản (docs/PWA-TU-CAP-NHAT.md) ---------- */
  t("PWA", "Đọc số phiên bản từ app.js?v=", "20261219r", function () { return GEO.Pwa.verOf('<script src="src/db.js?v=1"></script><script src="src/app.js?v=20261219r"></script>'); });
  t("PWA", "Không có app.js?v= → null (không báo bản mới)", null, function () { return GEO.Pwa.verOf("<html></html>"); });
  t("PWA", "Bản mới khác bản đang chạy → báo; giống hoặc thiếu → không", [true, false, false], function () { var P = GEO.Pwa; return [P.isNewer("a", "b"), P.isNewer("a", "a"), P.isNewer("a", null)]; });

  var CL = [{ v: "c" }, { v: "b" }, { v: "a" }];
  t("PWA", "Có gì mới: đã xem bản a → hiện c, b", ["c", "b"], function () { return GEO.Pwa.unseen(CL, "a").map(function (e) { return e.v; }); });
  t("PWA", "Có gì mới: đã xem bản mới nhất → không hiện", 0, function () { return GEO.Pwa.unseen(CL, "c").length; });
  t("PWA", "Có gì mới: bản đã xem không có trong danh sách → chỉ bản mới nhất", ["c"], function () { return GEO.Pwa.unseen(CL, "zz").map(function (e) { return e.v; }); });
  t("PWA", "Có gì mới: người mới (chưa xem bản nào) → không hiện", 0, function () { return GEO.Pwa.unseen(CL, null).length; });
  var CL3 = [{ v: "c" }, { v: "b" }, { v: "a" }];
  t("PWA", "readInit: chưa xem bản nào → mọi bản đã đọc", ["c", "b", "a"], function () { return GEO.Pwa.readInit(CL3, null); });
  t("PWA", "readInit: đã xem b → b, a đã đọc", ["b", "a"], function () { return GEO.Pwa.readInit(CL3, "b"); });
  t("PWA", "readInit: seenver lạ → mọi bản trừ mới nhất", ["b", "a"], function () { return GEO.Pwa.readInit(CL3, "zz"); });
  t("PWA", "unread: đã đọc b, a → còn c", ["c"], function () { return GEO.Pwa.unread(CL3, ["b", "a"]).map(function (x) { return x.v; }); });
  t("PWA", "unread: danh sách rỗng/null → []", 0, function () { return GEO.Pwa.unread(null, null).length; });
  t("PWA", "nextGxs: GXS1.01 → GXS1.02", "GXS1.02", function () { return GEO.Pwa.nextGxs("GXS1.01"); });
  t("PWA", "nextGxs: GXS1.99 → GXS2.00", "GXS2.00", function () { return GEO.Pwa.nextGxs("GXS1.99"); });
  t("PWA", "nextGxs: thay đổi lớn GXS1.05 → GXS2.00", "GXS2.00", function () { return GEO.Pwa.nextGxs("GXS1.05", true); });
  t("PWA", "nextGxs: rỗng/sai → GXS1.00", ["GXS1.00", "GXS1.00"], function () { return [GEO.Pwa.nextGxs(""), GEO.Pwa.nextGxs("abc")]; });
  t("PWA", "gxsNum: GXS1.05 → 105, sai → 0", [105, 0], function () { return [GEO.Pwa.gxsNum("GXS1.05"), GEO.Pwa.gxsNum(null)]; });
  t("PWA", "isDev: localhost/127.0.0.1 có, github.io không", [true, true, false], function () { return [GEO.Pwa.isDev("localhost"), GEO.Pwa.isDev("127.0.0.1"), GEO.Pwa.isDev("steveseo.github.io")]; });
  t("PWA", "Sắp mục: Mới → Cải thiện → Loại bỏ → Sửa lỗi, cùng loại giữ thứ tự, loại lạ cuối", ["a", "c", "e", "d", "b", "f"], function () {
    return GEO.Pwa.sortItems([{ k: "Mới", t: "a" }, { k: "Sửa lỗi", t: "b" }, { k: "Mới", t: "c" }, { k: "Khác", t: "f" }, { k: "Cải thiện", t: "e" }, { k: "Loại bỏ", t: "d" }]).map(function (x) { return x.t; });
  });

  /* ---------- Đăng nhập (docs/APP-DANG-NHAP-DONG-BO.md, Đợt 1) ---------- */
  var AU = GEO.Auth;
  t("AU", "Đọc cấu hình dán nguyên đoạn JS của Firebase", { apiKey: "AIzaX", authDomain: "p.firebaseapp.com", projectId: "p", appId: "1:2:web:3" }, function () {
    var c = AU.parseConfig('// Import\nconst firebaseConfig = {\n  apiKey: "AIzaX",\n  authDomain: "p.firebaseapp.com",\n  projectId: \'p\',\n  storageBucket: "p.appspot.com",\n  appId: "1:2:web:3",\n};');
    return c && { apiKey: c.apiKey, authDomain: c.authDomain, projectId: c.projectId, appId: c.appId };
  });
  t("AU", "Đọc cấu hình dạng JSON", "p", function () { return AU.parseConfig('{"apiKey":"AIzaX","authDomain":"p.firebaseapp.com","projectId":"p","appId":"1"}').projectId; });
  t("AU", "Thiếu apiKey → không nhận", null, function () { return AU.parseConfig('{ authDomain: "p.firebaseapp.com", projectId: "p" }'); });
  t("AU", "Chữ rác → không nhận", null, function () { return AU.parseConfig("xin chào"); });
  t("AU", "Không chạy mã lạ trong đoạn dán", null, function () { window.__auPwn = 0; var c = AU.parseConfig('{ apiKey: (window.__auPwn=1), projectId: "p", authDomain: "p" }'); return window.__auPwn ? "ĐÃ CHẠY" : c; });
  t("AU", "Email hợp lệ", [true, false, false], function () { return ["a.b@ex.vn", "a@b", " @ex.vn"].map(AU.validEmail); });
  t("AU", "Đổi mật khẩu: thiếu mật khẩu cũ, quá ngắn, nhập lại sai, trùng mật khẩu cũ, hợp lệ", ["Nhập mật khẩu hiện tại.", "Mật khẩu mới cần ít nhất 6 ký tự.", "Hai lần nhập mật khẩu mới chưa giống nhau.", "Mật khẩu mới phải khác mật khẩu hiện tại.", ""], function () { return [["", "abcdef", "abcdef"], ["cu1234", "abc", "abc"], ["cu1234", "abcdef", "abcdeg"], ["cu1234", "cu1234", "cu1234"], ["cu1234", "abcdef", "abcdef"]].map(function (x) { return AU.pwCheck(x[0], x[1], x[2]); }); });
  t("AU", "Mật khẩu tối thiểu 6 ký tự", [false, true], function () { return ["12345", "123456"].map(AU.pwOk); });
  t("AU", "Lỗi Firebase → tiếng Việt", ["Sai tên đăng nhập/email hoặc mật khẩu.", "Email này đã có tài khoản. Hãy đăng nhập.", "Đã đóng cửa sổ đăng nhập."], function () { return ["auth/invalid-credential", "auth/email-already-in-use", "auth/popup-closed-by-user"].map(AU.errMsg); });
  t("AU", "Lỗi tên miền chưa khai báo nêu đúng tên miền", true, function () { return AU.errMsg("auth/unauthorized-domain", "steveseo.github.io").indexOf("steveseo.github.io") >= 0; });
  t("AU", "Có cấu hình mặc định của nhóm, đọc lại được", "geo-workspace-412de", function () { return AU.parseConfig(JSON.stringify(AU.DEF)).projectId; });
  t("AU", "Tên đăng nhập → email ảo; email giữ nguyên; sai → null", ["ketsat01@geo.invalid", "a.b@ex.vn", "an_b-1@geo.invalid", null, null, null], function () { return ["KetSat01", "a.b@ex.vn", " an_b-1 ", "ab", "có dấu", "-abc"].map(AU.toLogin); });
  t("AU", "Nhận biết tài khoản tên đăng nhập, hiện tên không đuôi", [true, false, "ketsat01", "a@b.vn"], function () { return [AU.isAlias("ketsat01@geo.invalid"), AU.isAlias("a@b.vn"), AU.shown("ketsat01@geo.invalid"), AU.shown("a@b.vn")]; });
  t("AU", "Lỗi lạ: giữ mã để tra", "Đăng nhập không thành công (auth/xyz).", function () { return AU.errMsg("auth/xyz"); });

  /* ---------- Đồng bộ (docs/APP-DANG-NHAP-DONG-BO.md, Đợt 2) ---------- */
  var SY = GEO.Sync._t;
  /* ---------- Geno ở trang đăng nhập (docs/APP-DANG-NHAP-DONG-BO.md mục 18) ---------- */
  t("LG", "Lời chào theo giờ: sáng, trưa, chiều, tối", ["wave", "sáng", "trưa", "chiều", "tối"], function () {
    var M = GEO.Auth.genoMood; return [M({ hour: 9 }).pose, /sáng/.test(M({ hour: 9 }).say) && "sáng", /trưa/.test(M({ hour: 12 }).say) && "trưa", /chiều/.test(M({ hour: 15 }).say) && "chiều", /tối/.test(M({ hour: 21 }).say) && "tối"];
  });
  t("LG", "Lời chào thay phiên bé phi công, cùng câu chào; đang nhập thì không thay", ["24-pilot", true, "cover"], function () {
    var M = GEO.Auth.genoMood; return [M({ alt: true, hour: 9 }).pose, M({ alt: true, hour: 9 }).say === M({ hour: 9 }).say, M({ alt: true, ev: "pw" }).pose];
  });
  t("LG", "Ô tên đăng nhập → thám tử; ô mật khẩu → che mắt", ["14-detective", "cover"], function () {
    var M = GEO.Auth.genoMood; return [M({ ev: "user", hour: 9 }).pose, M({ ev: "pw", hour: 9 }).pose];
  });
  t("LG", "Ưu tiên: thành công > lỗi > đang bận > sự kiện", ["12-celebration", "01-original", "24-pilot", "03-techbot", "cover"], function () {
    var M = GEO.Auth.genoMood;
    return [M({ ev: "ok", err: "x", busy: "email" }).pose, M({ ev: "pw", err: "x", busy: "email" }).pose, M({ ev: "pw", busy: "google" }).pose, M({ ev: "pw", busy: "email" }).pose, M({ ev: "pw", mode: "up" }).pose];
  });
  t("LG", "Lỗi thì rung, chế độ tạo tài khoản → thợ xây, bỏ qua → cắm trại", [true, undefined, "17-builder", "32-camping", "39-sherlock"], function () {
    var M = GEO.Auth.genoMood; return [!!M({ err: "Sai" }).shake, M({ err: "Sai" }).name, M({ mode: "up", hour: 9 }).pose, M({ ev: "skip" }).pose, M({ note: "Đã gửi thư" }).pose];
  });
  t("LG", "Tạo dự án: mở form → thợ xây, tên → thám tử, website → ngắm sao, lỗi → rung, đang tạo → robot", ["17-builder", "14-detective", "34-astronomer", "01-original", true, "03-techbot"], function () {
    var M = GEO.Auth.projMood; return [M("").pose, M("name").pose, M("web").pose, M("err").pose, M("err").shake, M("busy").pose];
  });
  t("LG", "Nền sóng cột trái: 2 dải × 14 đường + 24 chấm sao, không bắt chuột", [28, 24, true, true], function () {
    var h = GEO.Auth.waveSvg(); return [(h.match(/<path /g) || []).length, (h.match(/<circle /g) || []).length, /aria-hidden="true"/.test(h), /pointer-events:none|pointer-events="none"/.test(h)];
  });
  t("LG", "Cột trái dùng chung: cổng đăng nhập có id au-gbox, màn chọn dự án không gắn id", [true, false, true], function () {
    var a = GEO.Auth.sideHtml("au-gbox"), b = GEO.Auth.sideHtml(); return [/id="au-gbox"/.test(a), /id="au-gbox"/.test(b), /au-side/.test(b) && /au-tag/.test(b)];
  });
  t("LG", "Lời chào màn chọn dự án theo giờ, có tên khi đăng nhập", ["Chào buổi sáng", "Chào buổi trưa, Lan", "Chào buổi chiều, steve", "Chào buổi tối"], function () {
    var H = GEO.Auth.hello; return [H(7, null), H(12, { name: "Lan", email: "lan@x.vn" }), H(15, { name: "", email: "steve@x.vn" }), H(23, null)];
  });
  t("LG", "Chữ cái đầu trên thẻ dự án", ["K", "Đ", "?"], function () {
    var I = GEO.Auth.initial; return [I("két sắt việt"), I("  đồ gỗ"), I("")];
  });
  t("LG", "Nền dải lụa: 22 sợi + 4 sợi sáng, 36 hạt, cố định, không bắt chuột", [26, 36, true, true, true], function () {
    var h = GEO.Auth.ribbonSvg(); return [(h.match(/<path /g) || []).length, (h.match(/<circle /g) || []).length, /aria-hidden="true"/.test(h), /pointer-events="none"/.test(h), (function () { var k = GEO.Auth.ribbonSvg(), z = function (s) { return s.replace(/r\d+(aur[gf])/g, "$1"); }; return k !== h && z(k) === z(h); })()];
  });
  t("LG", "Dải lụa khung dọc cho cột đăng nhập; cột trái dùng dải lụa", [true, true, true], function () {
    var h = GEO.Auth.ribbonSvg(430, 580); return [/viewBox="0 0 430 580"/.test(h), /viewBox="0 0 960 120"/.test(GEO.Auth.ribbonSvg()), GEO.Auth.sideHtml().indexOf('viewBox="0 0 430 580"') > 0];
  });
  t("UI", "tmTree: Core, Pillar, Cluster, +N, nhánh chưa Pillar, ô Nên có Pillar", [1, 1, 5, "+2 bài", 1, 1, 1], function () {
    var pg = function (n) { return { key: n, url: "https://a.vn/" + n, title: n }; };
    var c = { core: pg("core"), needPillar: true, pillars: [{ page: pg("p1"), toCore: true, fromCore: true, kids: [1, 2, 3, 4, 5, 6].map(function (i) { return { page: pg("k" + i), linked: i !== 2 }; }) }], direct: [{ page: pg("d1"), linked: true }] };
    var h = GEO.Content.tmTree(c, function (p) { return p.title; }), n = function (re) { return (h.match(re) || []).length; };
    return [n(/tmn core/g), n(/tmn pil"/g), n(/tmn clu"/g), (h.match(/\+\d+ bài/) || [""])[0], n(/Chưa link/g), n(/Bài chưa có Pillar/g), n(/tmn miss/g)];
  });
  t("UI", "Ngày hạn rút gọn: cùng năm → dd/mm, khác năm → dd/mm/yyyy, sai → giữ nguyên", ["30/11", "05/01/2025", "", "abc"], function () {
    var D = GEO.Content.dueShort, y = new Date().getFullYear(); return [D(y + "-11-30"), D("2025-01-05"), D(""), D("abc")];
  });
  /* ---------- Báo cập nhật tiện ích (docs/APP-DANG-NHAP-DONG-BO.md mục 17) ---------- */
  t("EX", "So phiên bản tiện ích theo từng số (1.10 mới hơn 1.9)", [true, true, false, false, false], function () {
    var L = GEO.Fetcher.verLess; return [L("1.8", "1.9"), L("1.9", "1.10"), L("1.10", "1.9"), L("1.9", "1.9"), L("2.0", "1.9")];
  });
  t("EX", "Phiên bản lạ hoặc thiếu thì không báo cập nhật", [false, false, false], function () {
    var L = GEO.Fetcher.verLess; return [L("?", "1.9"), L(null, "1.9"), L("", "1.9")];
  });
  t("EX", "Không còn nhận diện app .exe (đã bỏ): có __TAURI__ vẫn không coi là có tiện ích", false, function () {
    window.__TAURI__ = { core: { invoke: function () { return Promise.resolve({}); } } };
    try { return GEO.Fetcher.ext() === "app"; } finally { delete window.__TAURI__; }
  });
  t("SY", "Mã tài liệu trên mây riêng theo tài khoản (2 tài khoản cùng dự án không đụng nhau)", ["abc123_p1", "xyz_p1"], function () { return [GEO.Sync._t.docId("ABC-123", "p1"), GEO.Sync._t.docId("xyz", "p1")]; });
  /* Màn chọn dự án (docs/DESIGN-SYSTEM.md) */
  t("RP", "Dòng cuối báo cáo: tên dự án, người thực thi tùy chọn, bản quyền", ["Dự án A · Lan · Bản quyền thuộc về GEOXSPACE", "Dự án A · Bản quyền thuộc về GEOXSPACE", "Dự án A · Bản quyền thuộc về GEOXSPACE"], function () { var f = GEO.Excel.brandLine; return [f("Dự án A", " Lan "), f("Dự án A"), f("Dự án A", "  ")]; });
  t("PJ", "Dự án mở gần nhất đứng đầu; chưa mở lần nào xếp cuối theo tên", ["b", "a", "An", "Bình"], function () { return GEO.Projects.sort([{ name: "Bình" }, { name: "a", at: 1 }, { name: "b", at: 2 }, { name: "An" }]).map(function (x) { return x.name; }); });
  /* docs 17: xóa, tạo, đổi dự án khi đã đăng nhập */
  var mg = function (o) { return SY.merge(Object.assign({ rem: { p1: { name: "A" } }, map: {}, slots: [], gone: {}, info: function () { return {}; }, cur: "", curPid: null, mk: function (i) { return "n" + i; } }, o)); };
  t("SY", "17: dự án trên mây chưa có ở máy → thêm vào danh sách", [["n0", "p1"]], function () { return mg({}).add.map(function (x) { return [x.slot, x.pid]; }); });
  t("SY", "17: dự án đã xóa khỏi máy → không tự thêm lại", 0, function () { return mg({ gone: { p1: { name: "A" } } }).add.length; });
  t("SY", "17: dự án đã có ở máy → không nhân đôi", [0, 0], function () { var r = mg({ map: { p1: "" }, slots: [""], curPid: "p1" }); return [r.add.length, r.drop.length]; });
  t("SY", "17: mục nhân đôi chưa tải dữ liệu → gỡ khỏi danh sách", ["b"], function () { return mg({ map: { p1: "" }, slots: ["", "b"], curPid: "p1", info: function (s) { return s === "b" ? { pid: "p1", hash: null, dirty: false } : { pid: "p1", hash: "h" }; } }).drop; });
  t("SY", "17: mục nhân đôi có dữ liệu hoặc có thay đổi → giữ nguyên", [], function () { return mg({ map: { p1: "" }, slots: ["", "b", "c"], curPid: "p1", info: function (s) { return s === "b" ? { pid: "p1", hash: "h" } : s === "c" ? { pid: "p1", hash: null, dirty: true } : {}; } }).drop; });
  t("SY", "17: kho đang mở chứa dự án khác → dự án trên mây nhận kho mới", ["n0"], function () { return mg({ map: { p1: "x" }, slots: ["x"], cur: "x", curPid: "p9" }).add.map(function (x) { return x.slot; }); });
  t("SY", "Mã tài khoản ngắn: chữ thường + số, 12 ký tự", "abcdef123456", function () { return SY.acctId("AbC-dEf_123456XYZ"); });
  t("SY", "Chia mảnh rồi ghép lại đúng nguyên văn", true, function () { var s = new Array(2501).join("xy"); var p = SY.split(s, 700); return p.length === 8 && p.join("") === s; });
  t("SY", "Chuỗi rỗng → 1 mảnh rỗng", [""], function () { return SY.split("", 700); });
  t("SY", "base64 hai chiều giữ nguyên byte", [0, 1, 127, 128, 255], function () { return Array.from(SY.unb64(SY.b64(new Uint8Array([0, 1, 127, 128, 255])))); });
  t("SY", "Chưa có trên mây, có dữ liệu trên máy → đẩy lên", "push", function () { return SY.decide({ hasLocal: true, remoteHash: null, info: {} }); });
  t("SY", "Máy trống, mây có → tải về", "pull", function () { return SY.decide({ hasLocal: false, remoteHash: "h2", info: { hash: "h1" } }); });
  t("SY", "Mây đổi, máy không đổi → tải về", "pull", function () { return SY.decide({ hasLocal: true, remoteHash: "h2", info: { hash: "h1", dirty: false } }); });
  t("SY", "Mây đổi, máy cũng đổi → hỏi người dùng", "ask", function () { return SY.decide({ hasLocal: true, remoteHash: "h2", info: { hash: "h1", dirty: true } }); });
  t("SY", "Mây không đổi, máy đổi → đẩy lên", "push", function () { return SY.decide({ hasLocal: true, remoteHash: "h1", info: { hash: "h1", dirty: true } }); });
  t("SY", "Không ai đổi → không làm gì", "none", function () { return SY.decide({ hasLocal: true, remoteHash: "h1", info: { hash: "h1", dirty: false } }); });
  t("SY", "Máy trống, mây trống → không làm gì", "none", function () { return SY.decide({ hasLocal: false, remoteHash: null, info: {} }); });
  t("SY", "Ghi cài đặt dự án → đánh dấu cần đồng bộ; ghi API key → không", [true, false, false], function () { return [SY.dirtyCall("setMeta", ["webm", {}]), SY.dirtyCall("setMeta", ["psi_api_key", "x"]), SY.dirtyCall("crawlPut", [[]])]; });
  t("SY", "Ghi dữ liệu dự án → cần đồng bộ; đọc → không", [true, true, false, false], function () { return [SY.dirtyCall("updateFinding", []), SY.dirtyCall("createIssue", []), SY.dirtyCall("getProject", []), SY.dirtyCall("dumpAll", [])]; });

  /* 22/12/2026: Technical SEO và sao lưu Drive */
  var TQ = GEO.Tech, tr1 = function (path, x, o) { return Object.assign({ url: D + path, state: "done", depth: 1, result: Object.assign({ url: D + path, finalUrl: D + path, status: 200, finalStatus: 200, hops: 0, title: "T " + path, description: "M " + path, canonical: D + path, h1: 1, words: 300, links: [] }, x) }, o); };
  function tq(rows, o) { var r = TQ.scan(rows, o), m = {}; r.checks.forEach(function (c) { m[c.k] = c; }); m.r = r; return m; }
  function lvn(c) { return c.lv + c.n; }
  var GI = GEO.GIndex, KY = GEO.Explorer.key, gj = function (c, x) { return { inspectionResult: { indexStatusResult: Object.assign({ verdict: "NEUTRAL", coverageState: c }, x) } }; }, gRsn = function (c, x) { var y = GI.parse(gj(c, x), 1); return y && y.r; };
  t("TS", "404 là Lỗi; 403, 500, lỗi kết nối chỉ là Cần kiểm tra lại", ["err1", "check3"], function () { var m = tq([tr1("/a", { finalStatus: 404 }), tr1("/b", { finalStatus: 403 }), tr1("/c", { finalStatus: 500 }), { url: D + "/d", state: "error", result: { error: "x" } }]); return [lvn(m.broken), lvn(m.unsure)]; });
  t("TS", "Không có dữ liệu → mọi mục Chưa đủ dữ liệu, không mục nào đạt", [0, true], function () { var r = TQ.scan([], null); return [r.ok, r.na === r.checks.length]; });
  t("TS", "Không còn mục on-page trong Technical SEO", 0, function () { return TQ.scan([], {}).checks.filter(function (c) { return /title|h1$|desc|thin|skip|orphan|brokenlink/.test(c.k) && c.g !== "js"; }).length; });
  t("TS", "Sitemap chứa 404, noindex, chuyển hướng, canonical khác, bị robots chặn → 5", "err5", function () { var s = { inSitemap: true }; return lvn(tq([tr1("/a", { finalStatus: 404 }, s), tr1("/b", { noindex: true }, s), tr1("/c", { hops: 1, finalUrl: D + "/c2" }, s), tr1("/d", { canonical: D + "/e" }, s), { url: D + "/z", state: "blocked", inSitemap: true, result: { blocked: true } }, tr1("/ok", {}, s)]).smbad); });
  t("TS", "Canonical: tương đối, www, dấu / cuối, quy ước collections, URL có tham số → không báo", ["ok0", "ok0"], function () { var m = tq([tr1("/a", { canonical: "/a/" }), tr1("/b", { canonical: "https://www.ex.vn/b" }), tr1("/collections/x/products/y", { canonical: D + "/products/y" }), tr1("/c?color=1", { canonical: D + "/c" })]); return [lvn(m.canon), lvn(m.canonext)]; });
  t("TS", "Canonical sang tên miền khác là Lỗi, không đếm thêm ở Cảnh báo", ["err1", "ok0"], function () { var m = tq([tr1("/a", { canonical: "https://khac.vn/a" })]); return [lvn(m.canonext), lvn(m.canon)]; });
  t("TS", "robots.txt chặn là chủ ý → không báo lỗi", ["ok0", "ok0"], function () { var m = tq([{ url: D + "/a", state: "blocked", result: { blocked: true } }, tr1("/b")]); return [lvn(m.broken), lvn(m.unsure)]; });
  t("TS", "Việc còn mở cùng tên → không tạo trùng; đã xong hoặc đã xóa → tạo được", [true, false, false], function () { var c = { name: "Thiếu canonical" }, n = TQ.title(c); return [!!TQ.openTask(c, [{ title: n, status: "open" }]), !!TQ.openTask(c, [{ title: n, status: "done" }]), !!TQ.openTask(c, [{ title: n, status: "open", deleted_at: "x" }])]; });
  t("TS", "4 bước: quét được, cho phép index, đã index trên số đã hỏi, có click; www và không www là một trang", [5, 4, 3, 2, 1, 1], function () { var gm = {}; gm[KY(D + "/a")] = { r: "in", at: 5 }; gm[KY(D + "/b")] = { r: "crawled", at: 5 }; var s = tq([tr1("/a"), tr1("/b"), tr1("/c"), tr1("/n", { noindex: true }), Object.assign(tr1("/a"), { url: "https://www.ex.vn/a/" })], { gidx: { map: gm }, gsc: [{ k: "https://www.ex.vn/a/", c: 3, i: 9 }, { k: D + "/b", c: 0, i: 9 }] }).r.step; return [s.urls, s.html, s.open, s.asked, s.inN, s.click]; });
  t("TS", "Chưa hỏi Google, chưa có GSC → Chưa đủ dữ liệu, không coi là 0", ["na0", 0, null], function () { var m = tq([tr1("/a")]); return [lvn(m.g_crawled), m.r.step.asked, m.r.step.click]; });
  t("TS", "Mới hỏi một phần → mục Google không có lỗi vẫn là Chưa đủ dữ liệu; hỏi đủ mới là Đạt", ["na0", "ok0"], function () { var gm = {}; gm[KY(D + "/a")] = { r: "in", at: 5 }; var a = tq([tr1("/a"), tr1("/b")], { gidx: { map: gm } }); gm[KY(D + "/b")] = { r: "in", at: 5 }; return [lvn(a.g_crawled), lvn(tq([tr1("/a"), tr1("/b")], { gidx: { map: gm } }).g_crawled)]; });
  t("TS", "Sitemap không đọc được → Lỗi; chưa biết → Chưa đủ dữ liệu; robots.txt 503 → Lỗi, 404 → Đạt", ["err1", "na0", "err1", "ok0"], function () { var R0 = [tr1("/a")]; return [lvn(tq(R0, { sitemap: { count: 0 } }).smfile), lvn(tq(R0).smfile), lvn(tq(R0, { robots: { status: 503 } }).robots5), lvn(tq(R0, { robots: { status: 404 } }).robots5)]; });
  t("TS", "Tốc độ: lấy lần đo mới nhất, ưu tiên di động; chỉ số không đo được → Chưa đủ dữ liệu", ["warn1", "na0", "di động"], function () { var mk = function (d, at, r) { return { url: D + "/a", device: d, at: at, metrics: [{ id: "largest-contentful-paint", value: 1, text: "x", rate: r }, { id: "cumulative-layout-shift", value: null, text: "—", rate: "na" }] }; }; var m = tq([tr1("/a")], { lh: { x: [mk("mobile", "1", "good"), mk("mobile", "2", "poor")], y: [mk("desktop", "3", "good")] } }); return [lvn(m.sp_lcp), lvn(m.sp_cls), m.sp_lcp.urls[0].note.split(" · ")[2]]; });
  t("TS", "JavaScript: chữ gốc dưới một nửa và schema chỉ có sau JS → Cảnh báo; quét không chạy JS → Chưa đủ dữ liệu", ["warn1", "warn1", "na0"], function () { var m = tq([tr1("/a", { rdRaw: { h1: 1, words: 40, sch: 0 }, rdRen: { h1: 1, words: 400, sch: 2 } })]); return [lvn(m.js_text), lvn(m.js_sch), lvn(tq([tr1("/a")]).js_text)]; });
  t("TS", "Trang sản phẩm thiếu Product → Cảnh báo; không nhận ra sản phẩm → Chưa đủ dữ liệu", ["warn1", "na0"], function () { var R0 = [tr1("/products/a", { ldTypes: ["WebPage"] })]; return [lvn(tq(R0, { typeOf: function () { return "product"; } }).sch_prod), lvn(tq(R0).sch_prod)]; });
  t("TS", "Crawled Pages: title trùng bỏ qua noindex, canonical khác và cùng một trang", ["duptitle", "duptitle", "", "", ""], function () { var x = { title: "Giống" }; return TQ.onpage([tr1("/a", x), tr1("/b", { title: " giống " }), tr1("/c", Object.assign({ noindex: true }, x)), tr1("/d", Object.assign({ canonical: D + "/a" }, x)), Object.assign(tr1("/a", x), { url: "https://www.ex.vn/a/" })]).map(function (l) { return l.map(function (i) { return i.k; }).join(); }); });
  t("TS", "Đọc lý do của Google", ["in", "crawled", "disc", "unknown", "dup", "soft404", "old", "old", "fetch", "fetch", "robots", "other"], function () { return [gRsn("Submitted and indexed", { verdict: "PASS" }), gRsn("Crawled - currently not indexed"), gRsn("Discovered - currently not indexed"), gRsn("URL is unknown to Google"), gRsn("Duplicate, Google chose different canonical than user"), gRsn("Soft 404"), gRsn("Excluded by ‘noindex’ tag"), gRsn("Page with redirect"), gRsn("Redirect error"), gRsn("Not found (404)"), gRsn("Blocked by robots.txt"), gRsn("Something new")]; });
  t("TS", "Google trả rỗng → không ghi là chưa index", [null, null], function () { return [GI.parse({}, 1), GI.parse({ inspectionResult: { indexStatusResult: { verdict: "VERDICT_UNSPECIFIED" } } }, 1)]; });
  t("TS", "Site GSC: sc-domain gồm tên miền con, không nhận tên miền gần giống; https khác http", [true, true, false, true, false], function () { return [GI.belongs("sc-domain:ex.vn", "https://www.ex.vn/a"), GI.belongs("sc-domain:ex.vn", "https://ex.vn/a"), GI.belongs("sc-domain:ex.vn", "https://notex.vn/a"), GI.belongs("https://ex.vn/", "https://ex.vn/a"), GI.belongs("https://ex.vn/", "http://ex.vn/a")]; });
  t("TS", "Thứ tự hỏi: chưa có hiển thị → chưa hỏi → cũ nhất; mới dưới 7 ngày thì bỏ, bấm Hỏi lại thì vẫn hỏi", ["c,b,d", "a,d"], function () { var now = 100 * 864e5, P = ["a", "b", "c", "d"].map(function (k) { return { key: k, url: "https://ex.vn/" + k, seen: k !== "c" }; }), M = { a: { at: now - 864e5 }, d: { at: now - 9 * 864e5 } }, f = function (l) { return l.map(function (p) { return p.key; }).join(); }; return [f(GI.pick(P, M, "sc-domain:ex.vn", 9, now)), f(GI.pick([P[0], P[3]], M, "sc-domain:ex.vn", 9, now, true).sort(function (x, y) { return x.key < y.key ? -1 : 1; }))]; });
  t("TS", "Lượt mỗi ngày: trừ dần, sang ngày hoặc đổi site thì đủ 2.000", [1500, 2000, 2000], function () { var now = Date.UTC(2026, 11, 22, 20), g = { site: "s", day: { d: GI.day(now), n: 500 } }; return [GI.left(g, "s", now), GI.left(g, "s", now + 2 * 864e5), GI.left(g, "k", now)]; });
  t("TS", "Tình trạng index không vào sao lưu, không đánh dấu đồng bộ", false, function () { return SY.dirtyCall("setMeta", ["gidx", {}]); });
  t("GD", "Đến hạn tự sao lưu Drive", [false, true, false, true, false], function () { var d = GEO.Drive.due, now = Date.parse("2026-12-22T00:00:00Z"), at = "2026-12-10T00:00:00Z"; return [d({}, 9, now), d({ on: true }, 0, now), d({ on: true, days: 7, at: at }, 0, now), d({ on: true, days: 7, at: at }, 3, now), d({ on: true, days: 30, at: at }, 3, now)]; });
  t("GD", "Tên dự án dài được cắt theo byte, không vỡ chữ", true, function () { var s = GEO.Drive.cut(new Array(80).join("ưở"), 110); return new TextEncoder().encode(s).length <= 110 && s.indexOf("\ufffd") < 0 && s.length > 20; });
  t("GD", "Nội dung gửi Drive giữ nguyên file sao lưu", '{"a":"ưở"}', function () { return GEO.Drive.form({ name: "x", text: '{"a":"ưở"}', manifest: { project_name: "P" } }, "d", "SEP").split("\r\n\r\n")[2].split("\r\n--SEP--")[0]; });
  t("GD", "Drive API chưa bật → câu hướng dẫn dễ hiểu", true, function () { return /chưa bật Google Drive API/.test(GEO.Drive.why(new Error("Google Drive API has not been used in project 1 before or it is disabled"))); });

  t("KT", "Máy ghi đè: giữ Pass/Fail/N/A bạn chấm; Chưa kiểm tra, Chưa xác minh hoặc máy chấm thì được ghi", [true, true, true, false, false, false], function () { var s = { status: "fail", assessed_by: "system" }; return [["pass", "user"], ["fail", "user"], ["na", "user"], ["not_checked", "user"], ["unverified", "user"], ["pass", "system"]].map(function (x) { return A.manualKept({ status: x[0], assessed_by: x[1] }, s); }); });
  t("KT", "Bạn tự sửa kết luận của mình thì luôn được", false, function () { return A.manualKept({ status: "pass", assessed_by: "user" }, { status: "fail", assessed_by: "user" }); });
  var ktAd = function (F, ev, ln) { return { audits: [{ id: "a1", started_at: "2026-12-01" }, { id: "a2", started_at: "2026-12-20" }], criteria: [{ id: "c1", code: "X-01" }, { id: "c2", code: "X-01" }], findings: F, evidence: ev || [], evidence_links: ln || [] }; };
  var ktF = function (n, st, by) { return { id: "f" + n, audit_id: "a" + n, criterion_id: "c" + n, status: st, assessed_by: by }; };
  t("KT", "Audit lại: lấy lần bạn chấm gần nhất, kể cả khi lần sau là máy chấm", ["fail", "pass"], function () { return [A.carryManual(ktAd([ktF(1, "pass", "user"), ktF(2, "fail", "user")]))["X-01"].from.status, A.carryManual(ktAd([ktF(1, "pass", "user"), ktF(2, "fail", "system")]))["X-01"].from.status]; });
  t("KT", "Audit lại: máy chấm, hoặc bạn đã đưa về Chưa kiểm tra → không mang theo", [0, 0], function () { return [Object.keys(A.carryManual(ktAd([ktF(1, "pass", "system")]))).length, Object.keys(A.carryManual(ktAd([ktF(1, "pass", "user"), ktF(2, "not_checked", "user")]))).length]; });
  t("KT", "Audit lại: chỉ mang bằng chứng bạn nhập, bỏ bằng chứng máy và bằng chứng đã xóa", ["e1"], function () { return A.carryManual(ktAd([ktF(2, "pass", "user")], [{ id: "e1", source_type: "manual" }, { id: "e2", source_type: "tool" }, { id: "e3", source_type: "manual", deleted_at: "x" }], ["e1", "e2", "e3"].map(function (e) { return { finding_id: "f2", evidence_id: e, stance: "supports" }; })))["X-01"].evidence.map(function (e) { return e.id; }); });

  C.forEach(function (c, i) {
    var act, pass;
    try { act = c[3](); pass = JSON.stringify(act) === JSON.stringify(c[2]); } catch (e) { act = "LỖI: " + e.message; pass = false; }
    if (pass) ok++;
    var tr = document.createElement("tr");
    tr.innerHTML = "<td>" + (i + 1) + "</td><td>" + c[0] + "</td><td>" + c[1] + "</td><td><code></code></td><td><code></code></td><td class='" + (pass ? "ok'>Đạt" : "no'>Không đạt") + "</td>";
    tr.children[3].firstChild.textContent = JSON.stringify(c[2]); tr.children[4].firstChild.textContent = JSON.stringify(act);
    out.appendChild(tr);
  });
  document.getElementById("sum").textContent = ok + "/" + C.length + " ca đạt";
  window.EDGE_RESULT = { ok: ok, total: C.length, fail: C.map(function (c, i) { var a; try { a = c[3](); } catch (e) { a = "ERR " + e.message; } return JSON.stringify(a) === JSON.stringify(c[2]) ? null : (i + 1) + ". " + c[1] + " | kỳ vọng " + JSON.stringify(c[2]) + " | thực tế " + JSON.stringify(a); }).filter(Boolean) };
})();
