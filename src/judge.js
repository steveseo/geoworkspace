/* Bộ tự nhận định mức 2 (judge-1.0, 27/11/2026).
   Mục đích: các tiêu chí mà "Quét toàn site" trước đây chỉ ghi gợi ý (không có trạng thái) nay được máy tự kết luận
   khi NHIỀU TÍN HIỆU CÙNG ĐỒNG Ý và có ĐỦ SỐ TRANG để kết luận.

   Nguyên tắc (giữ phương pháp GEO đã duyệt):
   - Chỉ dùng dữ liệu đo được trong HTML (không AI). Tiêu chí Giả thuyết (H) không chấm.
   - Mỗi quy tắc gồm nhiều tín hiệu có trọng số. score = tổng trọng số tín hiệu tốt / tổng trọng số.
     score ≥ PASS_AT → pass; score ≤ FAIL_AT → fail; ở giữa → partial.
   - Độ chắc chắn conf = mức đồng thuận của các tín hiệu với kết luận × độ phủ (số trang liên quan / số trang cần).
   - Tự áp dụng (auto) chỉ khi: kết luận pass/fail, conf ≥ AUTO_AT, đủ số trang tối thiểu, và
     quy tắc không bị hạ cấp do người dùng từng chấm khác máy (xem calibrate).
   - Quy tắc có phần máy KHÔNG nhìn thấy được (ví dụ "khớp nội dung hiển thị", "câu hỏi thật của khách")
     thì kết luận Pass không bao giờ tự áp dụng (passNeedsHuman) → vào danh sách "Cần xem". Fail vẫn tự áp dụng
     vì thiếu hẳn tín hiệu là đo được.
   - Không ghi đè kết luận người dùng (phần áp dụng ở app.js đã đảm bảo).
   Kết quả có cùng dạng với mục gợi ý của crawler.js: { code, src:"judge", result, status, detail, evidence, judge:{...} }. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var VERSION = "judge-1.3"; /* 1.3 (10/12/2026): tín hiệu bắt buộc (crit) cho STR-01 một H1, ACC-01 nội dung trong HTML gốc, PRD-01 giá */ /* 1.2 (04/12/2026): LNK-05 không kết luận khi không nhận ra menu */ /* 1.1 (30/11/2026): thêm PRD-01, PRD-03, REL-01, AUT-03, SOC-03, LOC-02, INT-04, LNK-05 */
  var PASS_AT = 0.8, FAIL_AT = 0.35, AUTO_AT = 0.8;

  function pathOf(u) { try { return new URL(u).pathname; } catch (e) { return ""; } }
  function ratio(a, b) { return b ? a / b : 0; }
  function pct(x) { return Math.round(x * 100) + "%"; }
  function sample(arr, f) { return arr.slice(0, 5).map(f).join("; ") + (arr.length > 5 ? "; … +" + (arr.length - 5) : ""); }
  function normVN(s) { return GEO.Algo && GEO.Algo.normalizeVN ? GEO.Algo.normalizeVN(String(s || "")) : String(s || "").toLowerCase(); }
  /* 02/12/2026: chỉ xét liên kết NỘI BỘ; khớp theo đoạn đường dẫn (giữa các dấu /, -) và theo chữ liên kết;
     bỏ đường dẫn sản phẩm/danh mục/bài viết (slug "ao-khoac-return…" không phải trang chính sách) */
  function hasLink(pages, re) {
    var hit = null, wb = new RegExp("(^|[\\s/_-])(?:" + re.source + ")($|[\\s/_.-])", "i");
    pages.some(function (p) {
      var h0 = ""; try { h0 = new URL(p.finalUrl || p.url).hostname.replace(/^www\./, ""); } catch (e) { /* bỏ qua */ }
      return (p.linkTexts || []).some(function (l) {
        var u = null; try { u = new URL(l[0], p.finalUrl || p.url); } catch (e) { return false; }
        if (u.hostname.replace(/^www\./, "") !== h0) return false;
        var path = u.pathname.toLowerCase();
        if (/^\/(products?|collections?|blogs?|tin-tuc|san-pham|danh-muc)\//.test(path)) return false;
        if (wb.test(path) || wb.test(" " + normVN(l[1]) + " ")) { hit = l; return true; } return false;
      });
    });
    return hit;
  }

  /* Tỉnh/thành (tên cũ + tên thường dùng trong URL) → tên chuẩn; dùng cho INT-04 */
  var PROV = [["Hà Nội", "ha noi|hanoi"], ["TP.HCM", "ho chi minh|hcm|tphcm|sai gon|saigon|thu duc"], ["Đà Nẵng", "da nang|danang"], ["Hải Phòng", "hai phong"], ["Cần Thơ", "can tho"], ["Huế", "hue|thua thien"],
    ["Bình Dương", "binh duong"], ["Đồng Nai", "dong nai|bien hoa"], ["Bà Rịa - Vũng Tàu", "ba ria|vung tau"], ["Long An", "long an"], ["Bắc Ninh", "bac ninh"], ["Quảng Ninh", "quang ninh|ha long"], ["Khánh Hòa", "khanh hoa|nha trang"],
    ["Lâm Đồng", "lam dong|da lat|dalat"], ["Nghệ An", "nghe an"], ["Thanh Hóa", "thanh hoa"], ["Hải Dương", "hai duong"], ["Hưng Yên", "hung yen"], ["Vĩnh Phúc", "vinh phuc"], ["Thái Nguyên", "thai nguyen"], ["Bắc Giang", "bac giang"],
    ["Nam Định", "nam dinh"], ["Ninh Bình", "ninh binh"], ["Thái Bình", "thai binh"], ["Hà Nam", "ha nam"], ["Phú Thọ", "phu tho|viet tri"], ["Quảng Nam", "quang nam|hoi an"], ["Quảng Ngãi", "quang ngai"], ["Bình Định", "binh dinh|quy nhon"],
    ["Phú Yên", "phu yen"], ["Gia Lai", "gia lai|pleiku"], ["Đắk Lắk", "dak lak|daklak|buon ma thuot"], ["Kon Tum", "kon tum"], ["Đắk Nông", "dak nong"], ["Bình Phước", "binh phuoc"], ["Tây Ninh", "tay ninh"], ["Tiền Giang", "tien giang|my tho"],
    ["Bến Tre", "ben tre"], ["Vĩnh Long", "vinh long"], ["Trà Vinh", "tra vinh"], ["Đồng Tháp", "dong thap"], ["An Giang", "an giang|long xuyen"], ["Kiên Giang", "kien giang|phu quoc|rach gia"], ["Hậu Giang", "hau giang"], ["Sóc Trăng", "soc trang"],
    ["Bạc Liêu", "bac lieu"], ["Cà Mau", "ca mau"], ["Bình Thuận", "binh thuan|phan thiet"], ["Ninh Thuận", "ninh thuan|phan rang"], ["Quảng Bình", "quang binh|dong hoi"], ["Quảng Trị", "quang tri"], ["Hà Tĩnh", "ha tinh"], ["Lào Cai", "lao cai|sa pa|sapa"],
    ["Yên Bái", "yen bai"], ["Sơn La", "son la"], ["Điện Biên", "dien bien"], ["Lai Châu", "lai chau"], ["Hà Giang", "ha giang"], ["Tuyên Quang", "tuyen quang"], ["Cao Bằng", "cao bang"], ["Bắc Kạn", "bac kan|bac can"], ["Lạng Sơn", "lang son"], ["Hòa Bình", "hoa binh"]
  ].map(function (p) { return [p[0], new RegExp(" (" + p[1] + ") ")]; });
  function provOf(s) { var t = " " + normVN(s).replace(/[^a-z0-9]+/g, " ").trim() + " "; for (var i = 0; i < PROV.length; i++) if (PROV[i][1].test(t)) return PROV[i][0]; return null; }

  /* Tín hiệu: { name, ok: 0..1, w, why } */
  function sig(name, ok, w, why) { return { name: name, ok: Math.max(0, Math.min(1, ok)), w: w, why: why }; }
  /* 10/12/2026: tín hiệu bắt buộc (Critical Gate) — dưới 0,5 thì kết luận tối đa là "Đạt một phần", tín hiệu khác không bù được */
  function crit(s) { s.crit = true; return s; }
  /* Ngưỡng tuyến tính: giá trị v ≥ good → 1, ≤ bad → 0, ở giữa nội suy (dùng cho "càng cao càng tốt") */
  function lin(v, bad, good) { if (good === bad) return v >= good ? 1 : 0; return Math.max(0, Math.min(1, (v - bad) / (good - bad))); }

  /* ---------- Các quy tắc ---------- */
  var RULES = [
    { code: "STR-01", need: 10, title: "Tiêu đề H1 và phân cấp",
      run: function (P) {
        var pg = P.html; if (!pg.length) return null;
        var one = pg.filter(function (p) { return p.h1 === 1; }).length;
        var longP = P.deep.filter(function (p) { return p.words >= 300; }), longH2 = longP.filter(function (p) { return p.h2 > 0; }).length;
        var s = [crit(sig("Trang có đúng 1 H1", lin(ratio(one, pg.length), 0.6, 0.95), 2, one + "/" + pg.length + " trang (" + pct(ratio(one, pg.length)) + ")"))];
        if (longP.length >= 3) s.push(sig("Trang dài có H2", lin(ratio(longH2, longP.length), 0.4, 0.85), 1.5, longH2 + "/" + longP.length + " trang từ 300 từ"));
        /* Chỉ xét trang có H1 và đã được so với HTML gốc (h1JsOnly có giá trị) — trang không có H1 không được tính là "tốt" */
        var raw = P.deep.filter(function (p) { return p.h1 && p.h1JsOnly !== undefined; }), js = raw.filter(function (p) { return p.h1JsOnly; }).length;
        if (raw.length >= 3) s.push(sig("H1 có sẵn trong HTML gốc", lin(1 - ratio(js, raw.length), 0.8, 1), 1, js + "/" + raw.length + " trang chỉ có H1 sau JavaScript"));
        return { n: pg.length, signals: s };
      } },
    { code: "STR-04", need: 5, deep: true, title: "Bảng, danh sách cho nội dung dài",
      run: function (P) {
        var longP = P.deep.filter(function (p) { return p.words >= 500; }); if (!longP.length) return null;
        /* 02/12/2026: chỉ đếm bảng/danh sách trong phần nội dung (bỏ menu, header, footer, aside) — trước đây danh sách menu làm luôn Đạt */
        function hasL(p) { return (p.mainLists != null ? p.mainLists : p.lists) || (p.mainTables != null ? p.mainTables : p.tables); }
        var ok = longP.filter(hasL).length;
        var prod = P.deep.filter(function (p) { return p.productHint; }), prodT = prod.filter(hasL).length;
        var s = [sig("Trang dài có bảng hoặc danh sách", lin(ratio(ok, longP.length), 0.3, 0.8), 2, ok + "/" + longP.length + " trang từ 500 từ")];
        if (prod.length >= 3) s.push(sig("Trang sản phẩm có bảng thông số hoặc danh sách", lin(ratio(prodT, prod.length), 0.3, 0.8), 1, prodT + "/" + prod.length + " trang sản phẩm"));
        return { n: longP.length, signals: s };
      } },
    { code: "STR-05", need: 10, title: "URL dễ đọc, một chủ đề mỗi trang",
      run: function (P) {
        var pg = P.html; if (!pg.length) return null;
        var ugly = pg.filter(function (p) { var u = p.finalUrl || p.url, pa = pathOf(u); return /\?(.*&)?(p|id|page_id|product_id|cat)=\d/i.test(u) || /%[0-9A-F]{2}/i.test(pa) || pa.length > 115 || /\/\d{5,}(\/|$)/.test(pa); });
        var s = [sig("URL dễ đọc", lin(1 - ratio(ugly.length, pg.length), 0.8, 0.97), 2, ugly.length + "/" + pg.length + " URL khó đọc" + (ugly.length ? " (" + sample(ugly, function (p) { return p.finalUrl || p.url; }) + ")" : ""))];
        /* Một chủ đề: tiêu đề và H1 cùng nói về một chuyện (chung từ khóa) */
        var both = P.deep.filter(function (p) { return p.title && p.h1text && p.h1text.length; });
        if (both.length >= 5) {
          var agree = both.filter(function (p) {
            var a = normVN(p.title).split(/\s+/).filter(function (w) { return w.length > 2; }), b = normVN(p.h1text[0]).split(/\s+/).filter(function (w) { return w.length > 2; });
            if (!a.length || !b.length) return false; var hit = b.filter(function (w) { return a.indexOf(w) >= 0; }).length; return hit / b.length >= 0.4;
          }).length;
          s.push(sig("Title và H1 cùng chủ đề", lin(ratio(agree, both.length), 0.5, 0.85), 1, agree + "/" + both.length + " trang"));
        }
        return { n: pg.length, signals: s };
      } },
    { code: "ACC-01", need: 10, title: "Nội dung có trong HTML trả về",
      run: function (P) {
        var pg = P.html; if (!pg.length) return null;
        var s = [];
        if (!P.isDeep) { var thin = pg.filter(function (p) { return p.words < 80; }).length; s.push(crit(sig("Trang có từ 80 từ trong HTML gốc", lin(1 - ratio(thin, pg.length), 0.7, 0.95), 2, (pg.length - thin) + "/" + pg.length + " trang"))); }
        var withRaw = P.deep.filter(function (p) { return p.h1JsOnly !== undefined; });
        if (withRaw.length) { var js = withRaw.filter(function (p) { return p.h1JsOnly; }).length; s.push(sig("H1 có sẵn trong HTML gốc", lin(1 - ratio(js, withRaw.length), 0.8, 1), 2, js + "/" + withRaw.length + " trang chỉ có H1 sau JavaScript")); }
        if (!s.length) return null;
        return { n: pg.length, signals: s };
      } },
    { code: "ACC-03", need: 10, title: "Ảnh có alt",
      run: function (P) {
        var pg = P.html, imgs = pg.reduce(function (a, p) { return a + (p.imgs || 0); }, 0), no = pg.reduce(function (a, p) { return a + (p.imgNoAlt || 0); }, 0);
        if (imgs < 10) return null;
        var bad = pg.filter(function (p) { return p.imgs && p.imgNoAlt / p.imgs > 0.5; }).length;
        return { n: pg.length, passNeedsHuman: true /* máy không biết ảnh nào chứa thông tin quan trọng */, signals: [
          sig("Ảnh có alt", lin(1 - ratio(no, imgs), 0.8, 0.97), 2, (imgs - no) + "/" + imgs + " ảnh có alt"),
          sig("Không có trang thiếu alt hàng loạt", lin(1 - ratio(bad, pg.length), 0.85, 1), 1, bad + " trang thiếu alt trên một nửa số ảnh")] };
      } },
    { code: "SD-03", need: 3, deep: true, title: "Schema đúng loại trang",
      run: function (P) {
        var prod = P.deep.filter(function (p) { return p.productHint; }), art = P.deep.filter(function (p) { return p.articleHint || p.artLd; });
        var home = P.home, s = [], n = 0;
        if (prod.length) { var pOk = prod.filter(function (p) { return (p.ldTypes || []).some(function (t) { return /^(Product|ProductGroup|Offer)$/.test(t); }); }).length; s.push(sig("Trang sản phẩm có Product", lin(ratio(pOk, prod.length), 0.3, 0.9), 2, pOk + "/" + prod.length + " trang sản phẩm")); n += prod.length; }
        if (art.length) { var aOk = art.filter(function (p) { return p.artLd; }).length; s.push(sig("Bài viết có Article/BlogPosting", lin(ratio(aOk, art.length), 0.3, 0.9), 2, aOk + "/" + art.length + " bài viết")); n += art.length; }
        if (home) { var hOk = (home.ldTypes || []).some(function (t) { return /Organization|Business|Store|Corporation|Restaurant|Hotel|Service$/.test(t); }); s.push(sig("Trang chủ có Organization/LocalBusiness", hOk ? 1 : 0, 1.5, hOk ? "có" : "không có")); n += 1; }
        if (s.length < 2) return null;
        return { n: n, signals: s };
      } },
    { code: "SD-04", need: 5, deep: true, title: "BreadcrumbList cho trang có cấp bậc",
      run: function (P) {
        var d = P.deep.filter(function (p) { return pathOf(p.finalUrl || p.url).split("/").filter(Boolean).length >= 2; }); if (!d.length) return null;
        var ok = d.filter(function (p) { return p.hasBreadcrumbLd; }).length;
        return { n: d.length, passNeedsHuman: true /* chưa so với breadcrumb hiển thị */, signals: [sig("Trang cấp 2 trở xuống có BreadcrumbList", lin(ratio(ok, d.length), 0.2, 0.9), 1, ok + "/" + d.length + " trang")] };
      } },
    { code: "ORG-04", need: 5, deep: true, title: "Trang Giới thiệu và Liên hệ",
      run: function (P) {
        if (!P.deep.length) return null;
        var ab = hasLink(P.deep, /gioi-thieu|ve-chung-toi|about|gioi thieu|ve chung toi/i), ct = hasLink(P.deep, /lien-he|contact|lien he/i);
        var tel = P.deep.some(function (p) { return (p.tels || []).length; }), addr = P.deep.some(function (p) { return (p.addresses || []).length; });
        return { n: P.deep.length, passNeedsHuman: true /* "đầy đủ" cần người xem */, signals: [
          sig("Có liên kết tới trang Giới thiệu", ab ? 1 : 0, 2, ab ? "“" + ab[1] + "”" : "không thấy"),
          sig("Có liên kết tới trang Liên hệ", ct ? 1 : 0, 2, ct ? "“" + ct[1] + "”" : "không thấy"),
          sig("Có số điện thoại bấm gọi (tel:)", tel ? 1 : 0, 0.5, tel ? "có" : "không"),
          sig("Có địa chỉ trong schema", addr ? 1 : 0, 0.5, addr ? "có" : "không")] };
      } },
    { code: "EEA-01", need: 5, deep: true, title: "Chính sách công khai, dễ tìm",
      run: function (P) {
        if (!P.deep.length) return null;
        var shop = P.deep.filter(function (p) { return p.productHint; }).length >= 2;
        var POL = shop ? [["bảo hành", /bao-hanh|warranty|bao hanh/i], ["đổi trả", /doi-tra|hoan-tien|return|refund|doi tra|hoan tien/i], ["giao hàng", /giao-hang|van-chuyen|shipping|delivery|giao hang|van chuyen/i], ["bảo mật", /bao-mat|privacy|quyen-rieng-tu|bao mat|quyen rieng tu/i]]
          : [["bảo mật", /bao-mat|privacy|quyen-rieng-tu|bao mat|quyen rieng tu/i], ["điều khoản", /dieu-khoan|terms|dieu khoan/i]];
        var s = POL.map(function (k) { var h = hasLink(P.deep, k[1]); return sig("Có trang chính sách " + k[0], h ? 1 : 0, 1, h ? "“" + h[1] + "”" : "không thấy"); });
        return { n: P.deep.length, passNeedsHuman: true /* nội dung chính sách đầy đủ cần người xem */, note: shop ? "Website có bán hàng: xét 4 chính sách." : "Website không thấy bán hàng: xét chính sách bảo mật và điều khoản.", signals: s };
      } },
    { code: "INT-02", need: 10, deep: true, title: "Trả lời câu hỏi thường gặp",
      run: function (P) {
        if (!P.deep.length) return null;
        var faq = P.deep.filter(function (p) { return p.faqLd || /faq|hoi-dap|cau-hoi/i.test(pathOf(p.finalUrl || p.url)); }).length;
        var qA = P.deep.reduce(function (a, p) { return a + (p.qAnswered || 0); }, 0), qH = P.deep.reduce(function (a, p) { return a + (p.qHeads || 0); }, 0);
        return { n: P.deep.length, passNeedsHuman: true /* "câu hỏi thật của khách" cần người xem */, failNeedsSite: true /* trang hỏi đáp có thể nằm ngoài phần đã quét */, signals: [
          sig("Có trang hoặc khối hỏi đáp", faq ? 1 : 0, 1.5, faq + " trang"),
          /* 02/12/2026: theo tỉ lệ câu hỏi được trả lời ngay (trước đây chỉ cần 5 tiêu đề trên cả website là đủ điểm) */
          sig("Có tiêu đề dạng câu hỏi được trả lời ngay", qH >= 3 ? lin(ratio(qA, qH), 0.2, 0.7) : 0, 1.5, qA + "/" + qH + " tiêu đề câu hỏi có đoạn trả lời ngắn")] };
      } },
    { code: "AUT-01", need: 5, deep: true, title: "Bài viết có tác giả",
      run: function (P) {
        var art = P.deep.filter(function (p) { return p.artLd || p.articleHint; }); if (art.length < 3) return null;
        var au = art.filter(function (p) { return p.authorLd; }).length;
        return { n: art.length, passNeedsHuman: true /* byline hiển thị và tác giả thật cần người xem */, signals: [sig("Bài viết khai báo author", lin(ratio(au, art.length), 0.2, 0.9), 1, au + "/" + art.length + " bài viết")] };
      } },
    { code: "LOC-01", need: 5, deep: true, title: "Địa chỉ, điện thoại nhất quán",
      run: function (P, ctx) {
        if (ctx && ctx.branches > 0) return null; /* nhiều chi nhánh: nhiều địa chỉ là bình thường, để người dùng xét */
        var ad = {}, tl = {};
        P.deep.forEach(function (p) { (p.addresses || []).forEach(function (a) { ad[normVN(a).replace(/[^a-z0-9]/g, "")] = a; }); (p.tels || []).forEach(function (t) { tl[String(t).replace(/\D/g, "").slice(-9)] = t; }); });
        var na = Object.keys(ad).length, nt = Object.keys(tl).length; if (!na && !nt) return null;
        var s = [];
        if (na) s.push(sig("Một địa chỉ thống nhất trong schema", na === 1 ? 1 : 0, 2, na + " cách viết địa chỉ" + (na > 1 ? ": " + Object.keys(ad).slice(0, 3).map(function (k) { return "“" + ad[k] + "”"; }).join("; ") : "")));
        if (nt) s.push(sig("Một số điện thoại chính", nt === 1 ? 1 : nt === 2 ? 0.5 : 0, 1, nt + " số khác nhau"));
        return { n: P.deep.length, signals: s };
      } },
    { code: "QLT-01", need: 10, deep: true, title: "Nội dung nguyên bản (dấu hiệu trùng, mỏng)",
      run: function (P) {
        var hs = P.deep.filter(function (p) { return p.textHash && p.words >= 150; }); if (hs.length < 5) return null;
        function ham(a, b) { var d = 0; for (var i = 0; i < 16; i += 8) { var x = (parseInt(a.substr(i, 8), 16) ^ parseInt(b.substr(i, 8), 16)) >>> 0; while (x) { d += x & 1; x >>>= 1; } } return d; }
        var dupPages = {};
        for (var i = 0; i < hs.length; i++) for (var j = i + 1; j < hs.length; j++) if (ham(hs[i].textHash, hs[j].textHash) <= 3) { dupPages[hs[i].url] = 1; dupPages[hs[j].url] = 1; }
        var nd = Object.keys(dupPages).length, thin = P.deep.filter(function (p) { return p.words < 150; }).length;
        return { n: hs.length, passNeedsHuman: true /* "hữu ích" cần người đọc */, signals: [
          sig("Ít trang gần trùng nội dung", lin(1 - ratio(nd, hs.length), 0.7, 0.95), 2, nd + "/" + hs.length + " trang gần trùng (SimHash)"),
          sig("Ít trang mỏng", lin(1 - ratio(thin, P.deep.length), 0.6, 0.9), 1, thin + "/" + P.deep.length + " trang dưới 150 từ")] };
      } },
    { code: "LNK-02", need: 10, title: "Anchor mô tả trang đích",
      run: function (P) {
        /* 02/12/2026: tử và mẫu cùng một tập — liên kết nội bộ không trùng (vagueU do analyzer đếm); dữ liệu cũ thì chặn tử ≤ mẫu */
        var pg = P.html, links = pg.reduce(function (a, p) { return a + ((p.links || []).length); }, 0), vague = pg.reduce(function (a, p) { return a + Math.min((p.links || []).length, p.vagueU != null ? p.vagueU : (p.vague || 0)); }, 0);
        if (links < 30) return null;
        return { n: pg.length, signals: [sig("Ít liên kết chữ chung chung", lin(1 - ratio(vague, links), 0.9, 0.98), 1, vague + "/" + links + " liên kết là “xem thêm”, “tại đây”…")] };
      } },
    /* ---------- judge-1.1 (30/11/2026): 8 quy tắc mới cho nhóm Entity, Search Intent, Internal Linking ---------- */
    { code: "PRD-01", need: 5, deep: true, av: 2, title: "Trang sản phẩm có Product + Offer hợp lệ",
      run: function (P) {
        /* 02/12/2026: bỏ trang danh mục khỏi tổng số trang sản phẩm */
        var prod = P.deep.filter(function (p) { return (p.productHint || p.prod) && p.pageType !== "collection" && p.pageType !== "bloglist" && !/\/(collections?|danh-muc|category|categories)(\/|$)/i.test(pathOf(p.finalUrl || p.url)); }); if (prod.length < 2) return null;
        var has = prod.filter(function (p) { return p.prod; }), core = has.filter(function (p) { return p.prod.name && p.prod.image && p.prod.offer; }).length;
        var price = has.filter(function (p) { return p.prod.price && p.prod.currency; }).length, av = has.filter(function (p) { return p.prod.avail; }).length;
        var s = [sig("Trang sản phẩm có schema Product", lin(ratio(has.length, prod.length), 0.3, 0.9), 2, has.length + "/" + prod.length + " trang sản phẩm")];
        if (has.length) {
          s.push(sig("Product có name, image, offers", lin(ratio(core, has.length), 0.5, 0.95), 1, core + "/" + has.length + " trang"));
          s.push(crit(sig("Offer có price và priceCurrency", lin(ratio(price, has.length), 0.5, 0.95), 1.5, price + "/" + has.length + " trang")));
          s.push(sig("Offer có availability", lin(ratio(av, has.length), 0.3, 0.9), 0.5, av + "/" + has.length + " trang"));
        }
        return { n: prod.length, passNeedsHuman: true /* giá, tồn kho phải khớp nội dung hiển thị */, signals: s };
      } },
    { code: "PRD-03", need: 5, deep: true, av: 2, semi: true /* Pass và Fail đều cần người xác nhận */, title: "Có brand và mã định danh sản phẩm",
      run: function (P) {
        var has = P.deep.filter(function (p) { return p.prod; }); if (has.length < 2) return null;
        var br = has.filter(function (p) { return p.prod.brand; }).length, id = has.filter(function (p) { return p.prod.ident; }).length;
        return { n: has.length, passNeedsHuman: true /* mã phải khớp hiển thị */, failNeedsHuman: true /* tiêu chí ghi "khi có": có sản phẩm không có mã thật */, signals: [
          sig("Product có brand", lin(ratio(br, has.length), 0.3, 0.9), 1.5, br + "/" + has.length + " trang có schema Product"),
          sig("Product có sku, gtin hoặc mpn", lin(ratio(id, has.length), 0.3, 0.9), 1, id + "/" + has.length + " trang")] };
      } },
    { code: "REL-01", need: 5, deep: true, title: "Tham chiếu thực thể bằng @id",
      run: function (P) {
        var pg = P.deep.filter(function (p) { return p.ldNodes !== undefined && p.ldNodes >= 2; }); if (pg.length < 2) return null;
        var withRef = pg.filter(function (p) { return p.idRefs > 0; }).length;
        var s = [sig("Trang nhiều khối schema có tham chiếu @id", lin(ratio(withRef, pg.length), 0.2, 0.8), 1.5, withRef + "/" + pg.length + " trang có từ 2 thực thể chính")];
        var ids = {}; P.deep.forEach(function (p) { (p.orgIds || []).forEach(function (x) { ids[x] = 1; }); });
        var nId = Object.keys(ids).length;
        if (nId) s.push(sig("Doanh nghiệp dùng một @id cố định", nId === 1 ? 1 : nId === 2 ? 0.4 : 0, 1.5, nId + " @id khác nhau" + (nId > 1 ? ": " + Object.keys(ids).slice(0, 3).join("; ") : "")));
        var orgP = P.deep.filter(function (p) { return p.orgNoId !== undefined && (p.orgNames || []).length; }), copies = orgP.filter(function (p) { return p.orgNoId > 0; }).length;
        if (orgP.length >= 2) s.push(sig("Không lặp khối Organization thiếu @id", lin(1 - ratio(copies, orgP.length), 0.5, 0.95), 1, copies + "/" + orgP.length + " trang có Organization không có @id"));
        return { n: pg.length, signals: s };
      } },
    { code: "AUT-03", need: 5, deep: true, title: "Có trang tác giả, liên kết từ bài viết",
      run: function (P) {
        var art = P.deep.filter(function (p) { return p.artLd || p.articleHint; }); if (art.length < 3) return null;
        var AU = /\/(tac-gia|author|authors|chuyen-gia|nguoi-viet|bien-tap-vien)(\/|$)/i;
        var lk = art.filter(function (p) { return (p.linkTexts || []).some(function (l) { return AU.test(pathOf(l[0])); }); }).length;
        var url = art.filter(function (p) { return p.authorUrl; }).length;
        var pages = P.html.filter(function (p) { return AU.test(pathOf(p.finalUrl || p.url)); }).length;
        return { n: art.length, passNeedsHuman: true /* trang tác giả phải nêu chuyên môn thật */, signals: [
          sig("Bài viết có liên kết tới trang tác giả", lin(ratio(lk, art.length), 0.2, 0.8), 1.5, lk + "/" + art.length + " bài viết"),
          sig("Schema author có url hoặc @id", lin(ratio(url, art.length), 0.2, 0.8), 1, url + "/" + art.length + " bài viết"),
          sig("Đã quét được trang tác giả", pages ? 1 : 0, 1, pages + " trang")] };
      } },
    { code: "SOC-03", need: 5, deep: true, title: "Liên kết website ↔ mạng xã hội",
      run: function (P) {
        if (!P.deep.length) return null;
        var NET = [["Facebook", /(^|\.)(facebook|fb)\.com$/], ["YouTube", /(^|\.)youtube\.com$|^youtu\.be$/], ["Zalo", /(^|\.)zalo\.me$/], ["TikTok", /(^|\.)tiktok\.com$/], ["Instagram", /(^|\.)instagram\.com$/], ["LinkedIn", /(^|\.)linkedin\.com$/], ["X", /(^|\.)(twitter|x)\.com$/]];
        function nets(hosts) { return NET.filter(function (n) { return hosts.some(function (h) { return n[1].test(h); }); }).map(function (n) { return n[0]; }); }
        var hosts = {}; P.deep.forEach(function (p) { Object.keys(p.extLinks || {}).forEach(function (h) { hosts[h] = 1; }); });
        var onSite = nets(Object.keys(hosts));
        var s = [sig("Website có liên kết tới mạng xã hội", onSite.length ? 1 : 0, 2, onSite.length ? onSite.join(", ") : "không thấy")];
        var org = P.home && P.home.org;
        if (org && org.found) {
          var sa = nets((org.sameAs || []).map(function (u) { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { return ""; } }));
          s.push(sig("sameAs khai các mạng xã hội đang liên kết", onSite.length ? lin(ratio(onSite.filter(function (x) { return sa.indexOf(x) >= 0; }).length, onSite.length), 0.3, 0.9) : sa.length ? 1 : 0, 1, sa.length ? sa.join(", ") : "sameAs trống"));
        }
        return { n: P.deep.length, passNeedsHuman: true /* chiều mạng xã hội → website phải xem trên từng trang mạng xã hội */, note: "Máy chỉ thấy chiều website → mạng xã hội.", signals: s };
      } },
    { code: "LOC-02", need: 5, deep: true, title: "Tách địa chỉ trụ sở và khu vực phục vụ",
      run: function (P) {
        var addr = {}, area = {};
        P.deep.forEach(function (p) { (p.addresses || []).forEach(function (a) { addr[a] = 1; }); (p.areaServed || []).forEach(function (a) { area[a] = 1; }); });
        var na = Object.keys(addr), nr = Object.keys(area); if (!na.length && !nr.length) return null;
        var s = [sig("Schema có địa chỉ trụ sở", na.length ? 1 : 0, 1, na.length ? "“" + na[0] + "”" : "không có"), sig("Schema khai areaServed", nr.length ? 1 : 0, 1.5, nr.length ? nr.slice(0, 5).join(", ") : "không có")];
        if (na.length && nr.length) { var same = nr.filter(function (r) { return na.some(function (a) { return normVN(a) === normVN(r); }); }).length; s.push(sig("areaServed không chép lại địa chỉ", same ? 0 : 1, 1, same ? same + " giá trị trùng địa chỉ" : "khác nhau")); }
        return { n: P.deep.length, passNeedsHuman: true /* khu vực phải đúng thực tế */, signals: s };
      } },
    { code: "INT-04", need: 10, deep: true, title: "Có trang theo khu vực",
      run: function (P, ctx) {
        var areas = {}; P.deep.forEach(function (p) { (p.areaServed || []).forEach(function (a) { var k = provOf(a); if (k) areas[k] = 1; }); });
        var served = Object.keys(areas).length, br = ctx && ctx.branches > 0 ? ctx.branches + 1 : 0;
        var need = Math.max(served, br); if (need < 2) return null; /* chỉ xét khi doanh nghiệp khai phục vụ từ 2 khu vực trở lên */
        var got = {};
        P.deep.forEach(function (p) { var u = p.finalUrl || p.url; if (P.home && u === (P.home.finalUrl || P.home.url)) return; var k = provOf(pathOf(u).replace(/[-_/]/g, " ")) || provOf((p.h1text || [])[0] || ""); if (k) (got[k] = got[k] || []).push(u); });
        var hit = served ? Object.keys(areas).filter(function (k) { return got[k]; }).length : Object.keys(got).length;
        return { n: P.deep.length, passNeedsHuman: true /* trang khu vực phải có cơ sở/phục vụ thật, không phải trang nhân bản */, failNeedsSite: true, signals: [
          sig("Khu vực phục vụ có trang riêng", lin(ratio(hit, need), 0.2, 0.8), 1, hit + "/" + need + " khu vực" + (Object.keys(got).length ? " (" + Object.keys(got).slice(0, 5).join(", ") + ")" : ""))] };
      } },
    { code: "LNK-05", need: 10, deep: true, title: "Menu phản ánh cấu trúc chủ đề",
      run: function (P) {
        var home = P.home; if (!home || !home.navLinks) return null;
        var hostOf = function (u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
        var h = hostOf(home.finalUrl || home.url), nav = home.navLinks.filter(function (l) { return hostOf(l.url) === h && pathOf(l.url) !== "/"; });
        /* 04/12/2026: không nhận ra liên kết nào trong menu → thường do máy không nhận diện được menu (div, JavaScript), không kết luận */
        if (!nav.length) return null;
        var seg = function (u) { return pathOf(u).split("/").filter(Boolean)[0] || ""; };
        var cnt = {}; P.deep.forEach(function (p) { var sp = pathOf(p.finalUrl || p.url).split("/").filter(Boolean); if (sp.length >= 2) cnt[sp[0]] = (cnt[sp[0]] || 0) + 1; });
        var secs = Object.keys(cnt).filter(function (k) { return cnt[k] >= 3; }), navSeg = nav.map(function (l) { return seg(l.url); });
        var s = [sig("Menu có liên kết tới các trang chính", lin(nav.length, 2, 5), 1, nav.length + " liên kết nội bộ trong menu")];
        if (secs.length >= 2) { var inNav = secs.filter(function (k) { return navSeg.indexOf(k) >= 0; }); s.push(sig("Các mục lớn có trong menu", lin(ratio(inNav.length, secs.length), 0.4, 0.8), 2, inNav.length + "/" + secs.length + " mục (" + secs.slice(0, 6).map(function (k) { return "/" + k + "/" + (navSeg.indexOf(k) >= 0 ? " ✓" : " ✗"); }).join(", ") + ")")); }
        var d2 = P.deep.filter(function (p) { return pathOf(p.finalUrl || p.url).split("/").filter(Boolean).length >= 2; });
        if (d2.length >= 5) { var bc = d2.filter(function (p) { return p.hasBreadcrumbLd; }).length; s.push(sig("Trang cấp 2 có breadcrumb", lin(ratio(bc, d2.length), 0.2, 0.8), 0.5, bc + "/" + d2.length + " trang")); }
        return { n: P.deep.length, passNeedsHuman: true /* "phản ánh chủ đề" cần người xem */, signals: s };
      } },
    /* PRF-04: người dùng đã quyết định 17/11/2026 không tự áp dụng (một lần quét chỉ là một thời điểm) → noAuto */
    { code: "PRF-04", need: 30, noAuto: true, title: "Máy chủ ổn định khi bot truy cập",
      run: function (P) {
        var all = P.all; if (!all.length) return null;
        var hard = all.filter(function (p) { return [500, 502, 504].indexOf(p.finalStatus) >= 0; }).length;
        var s = [sig("Không có lỗi 500/502/504", hard === 0 ? 1 : hard === 1 ? 0.5 : 0, 2, hard + " URL lỗi máy chủ")];
        /* Thời gian chỉ có nghĩa khi tải HTML thô (Deep Crawl có thêm thời gian chạy JavaScript trong tab) */
        var timed = all.filter(function (p) { return p.ms && !p.rendered; });
        if (timed.length >= 10) { var slow = timed.filter(function (p) { return p.ms > 6000; }).length; s.push(sig("Ít trang phản hồi chậm (> 6 giây)", lin(1 - ratio(slow, timed.length), 0.9, 0.99), 1, slow + "/" + timed.length + " trang")); }
        return { n: all.length, signals: s };
      } }
  ];

  /* ---------- Chạy ---------- */
  function prepare(rows, ctx) {
    var done = rows.filter(function (r) { return r.state === "done" && r.result; });
    var all = done.map(function (r) { return r.result; });
    if (GEO.Algo && GEO.Algo.denoiseHints) all = GEO.Algo.denoiseHints(all); /* 01/12/2026: bỏ dấu hiệu "trang sản phẩm" do khung giao diện chung */
    /* 02/12/2026: mỗi trang thật chỉ tính một lần — gộp theo URL cuối (bỏ www, http/https, dấu / cuối, /collections/x/products/y);
       bỏ trang có canonical trỏ sang trang khác (bản sao). Trước đây URL cũ 301 và URL mới bị đếm hai lần, còn bị coi là "gần trùng" nhau. */
    function ck(u) { try { var x = new URL(u); return x.hostname.replace(/^www\./, "").toLowerCase() + (x.pathname.replace(/\/collections\/[^\/]+\/products\//i, "/products/").replace(/\/+$/, "") || "/") + x.search; } catch (e) { return String(u || ""); } }
    var seenK = {};
    var html = all.filter(function (p) {
      if (!(p.finalStatus === 200 && p.title !== undefined && !p.noindex)) return false;
      var k = ck(p.finalUrl || p.url); if (seenK[k]) return false;
      if (p.canonical) { var c = null; try { c = ck(new URL(p.canonical, p.finalUrl || p.url).href); } catch (e) { /* bỏ qua */ } if (c && c !== k) return false; }
      seenK[k] = 1; return true;
    });
    var deep = html.filter(function (p) { return p.h2 !== undefined; });
    var root = ctx && ctx.root ? ck(String(ctx.root)) : null;
    var home = html.filter(function (p) { return root && ck(p.finalUrl || p.url) === root; })[0] || null;
    return { all: all, html: html, deep: deep, home: home, isDeep: !!(ctx && ctx.isDeep) };
  }
  /* 04/12/2026: quá nửa số trang được quét bằng bản cũ hơn mức quy tắc cần (rule.av) → dữ liệu cũ */
  function isStale(P, rule) {
    if (!rule.av) return false; var list = P.deep.length ? P.deep : P.html; if (!list.length) return false;
    return list.filter(function (p) { return (p.av || 1) < rule.av; }).length > list.length / 2;
  }
  /* Mã tiêu chí mà dữ liệu quét hiện có quá cũ để máy kết luận (dùng ở app.js để gỡ kết luận máy cũ) */
  function staleCodes(rows, ctx) { var P = prepare(rows, ctx || {}); return RULES.filter(function (r) { return isStale(P, r); }).map(function (r) { return r.code; }); }
  function decide(r, rule, cal, scope) {
    var tw = r.signals.reduce(function (a, s) { return a + s.w; }, 0); if (!tw) return null;
    var score = r.signals.reduce(function (a, s) { return a + s.ok * s.w; }, 0) / tw;
    var verdict = score >= PASS_AT ? "pass" : score <= FAIL_AT ? "fail" : "partial";
    var gate = r.signals.filter(function (s) { return s.crit && s.ok < 0.5; })[0]; if (gate && verdict === "pass") verdict = "partial";
    /* Đồng thuận: tín hiệu nghiêng cùng phía với kết luận (pass: ok ≥ 0,5; fail: ok < 0,5) */
    var agree = verdict === "partial" ? 0.5 : r.signals.reduce(function (a, s) { return a + ((verdict === "pass" ? s.ok >= 0.5 : s.ok < 0.5) ? s.w : 0); }, 0) / tw;
    var cover = Math.min(1, r.n / rule.need);
    var conf = Math.round(agree * cover * 100) / 100;
    var demoted = !!(cal && cal.demoted);
    var siteMiss = verdict === "fail" && r.failNeedsSite && scope !== "site";
    var failHuman = verdict === "fail" && r.failNeedsHuman;
    var auto = !rule.noAuto && verdict !== "partial" && conf >= AUTO_AT && r.n >= rule.need && !demoted && !(verdict === "pass" && r.passNeedsHuman) && !siteMiss && !failHuman;
    var whyNot = auto ? "" : gate && verdict === "partial" ? "tín hiệu bắt buộc chưa đạt: " + gate.name + " (" + gate.why + ")" : failHuman ? "tiêu chí chỉ áp dụng “khi có”, cần bạn xác nhận là thật sự thiếu" : siteMiss ? "chưa quét hết website (phạm vi Toàn bộ) nên chưa chắc là thiếu" : rule.noAuto ?"tiêu chí này bạn đã chọn không tự áp dụng (một lần quét chỉ là một thời điểm)" : verdict === "partial" ? "kết quả lưng chừng" : r.n < rule.need ? "mới có " + r.n + "/" + rule.need + " trang liên quan" : conf < AUTO_AT ? "tín hiệu chưa đồng thuận (độ chắc " + pct(conf) + ")" : demoted ? "quy tắc bị hạ cấp vì bạn từng chấm khác máy" : "phần cần mắt người (nội dung, hiển thị) máy không kiểm tra được";
    return { score: Math.round(score * 100) / 100, verdict: verdict, conf: conf, auto: auto, whyNot: whyNot };
  }

  /* rows: crawl_pages; ctx: { root, isDeep, levels:{code:"V"|"R"|"H"}, branches, calib:{code:{agree,disagree,demoted}}, scope, at, coverText } */
  function evaluate(rows, ctx) {
    ctx = ctx || {};
    var P = prepare(rows, ctx), out = [];
    RULES.forEach(function (rule) {
      if (ctx.levels && ctx.levels[rule.code] === "H") return;
      if (ctx.levels && !ctx.levels[rule.code]) return; /* bộ tiêu chí của lần audit không có mã này */
      if (rule.deep && !ctx.isDeep) return;
      if (isStale(P, rule)) return; /* dữ liệu quét tạo bằng bản cũ, chưa đo được thứ quy tắc cần → không kết luận */
      var r; try { r = rule.run(P, ctx); } catch (e) { r = null; }
      if (!r || !r.signals || !r.signals.length) return;
      var d = decide(r, rule, (ctx.calib || {})[rule.code], ctx.scope); if (!d) return;
      var lines = r.signals.map(function (s) { return (s.ok >= 0.5 ? "✓ " : "✗ ") + s.name + ": " + s.why; });
      var detail = "Máy tự nhận định (" + VERSION + "): " + (d.verdict === "pass" ? "Pass" : d.verdict === "fail" ? "Fail" : "Partial") + ", độ chắc " + pct(d.conf) + " trên " + r.n + " trang. " + lines.join(". ") + "." + (r.note ? " " + r.note : "") + (d.auto ? "" : " Chưa tự áp dụng: " + d.whyNot + ".") + (ctx.coverText ? " " + ctx.coverText : "");
      /* status luôn là kết luận đề xuất (để người dùng bấm áp dụng ở "Cần xem"); có tự áp dụng hay không do judge.auto quyết định (AutoCheck.deterministic) */
      out.push({ code: rule.code, src: "judge", result: d.verdict, status: d.verdict, suggest: d.verdict, detail: detail,
        judge: { version: VERSION, score: d.score, conf: d.conf, auto: d.auto, whyNot: d.whyNot, n: r.n, need: rule.need, signals: r.signals, passNeedsHuman: !!r.passNeedsHuman },
        evidence: { title: "Máy tự nhận định: " + rule.code + " (" + rule.title + ")", source_type: "tool", url: ctx.root || "", reference: "", observed_at: ctx.at || new Date().toISOString().slice(0, 10), content: detail, evidence_class: "direct", verification_status: "verified", scope: ctx.scope || "sample", valid_until: null, algorithm: VERSION } });
    });
    return out;
  }

  /* Ghép kết quả nhận định vào danh sách gợi ý của crawler: mục crawler đã có kết luận chắc chắn thì giữ nguyên;
     mục crawler chỉ là gợi ý (không trạng thái) cùng mã thì thay bằng mục nhận định (gộp phần mô tả). */
  function merge(items, judged) {
    var certain = {}; items.forEach(function (it) { if (it.status && it.src !== "judge") certain[it.code] = true; });
    var out = items.slice();
    judged.forEach(function (j) {
      if (certain[j.code]) return;
      var olds = out.filter(function (it) { return it.code === j.code && !it.status; });
      if (olds.length) {
        var extra = olds.map(function (o) { return o.detail; }).join(" | ");
        j.detail += " | Chi tiết quét: " + extra; j.evidence.content = j.detail;
        out = out.filter(function (it) { return olds.indexOf(it) < 0; });
      }
      out.push(j);
    });
    return out;
  }

  /* Học từ người dùng: so kết luận người dùng tự chấm với kết luận máy. Bất đồng ≥ 2 lần và > 20% → hạ cấp quy tắc (không tự áp dụng nữa).
     findings: { code: {status, assessed_by} }; judged: kết quả evaluate; calib cũ → calib mới */
  function calibrate(calib, judged, findings) {
    var c = JSON.parse(JSON.stringify(calib || {}));
    judged.forEach(function (j) {
      var f = findings[j.code]; if (!f || f.assessed_by === "system" || ["pass", "fail", "partial"].indexOf(f.status) < 0) return;
      var x = c[j.code] = c[j.code] || { agree: 0, disagree: 0, demoted: false };
      if (f.status === j.suggest) x.agree++; else x.disagree++;
      x.demoted = x.disagree >= 2 && x.disagree / (x.agree + x.disagree) > 0.2;
      x.at = new Date().toISOString();
    });
    return c;
  }

  GEO.Judge = { VERSION: VERSION, RULES: RULES.map(function (r) { return { code: r.code, title: r.title, need: r.need, deep: !!r.deep, semi: !!(r.semi || r.noAuto) }; }), evaluate: evaluate, staleCodes: staleCodes, merge: merge, calibrate: calibrate, _decide: decide, AUTO_AT: AUTO_AT };
})();
