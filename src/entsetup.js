/* Trình thiết lập hồ sơ Entity & Brand (duyệt 16/11/2026).
   Phần này là LOGIC thuần (dựng kế hoạch tạo/cập nhật), giao diện nằm trong app.js.
   Nguyên tắc: mỗi loại thực thể hỏi câu riêng; thông tin chung nhập một lần rồi thừa hưởng; tự tạo quan hệ;
   chạy lại thì CẬP NHẬT (theo mã đã lưu hoặc theo tên + loại), không tạo trùng; không tự đánh dấu "Đã xác minh". */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var SOCIAL = [
    ["facebook", "Facebook (fanpage)", /(^|\.)facebook\.com$|(^|\.)fb\.com$/],
    ["maps", "Google Maps / Google Business Profile", /(^|\.)google\.[a-z.]+$|(^|\.)goo\.gl$|maps\.app\.goo\.gl$|g\.page$/],
    ["youtube", "YouTube", /(^|\.)youtube\.com$|(^|\.)youtu\.be$/],
    ["zalo", "Zalo OA", /(^|\.)zalo\.me$|(^|\.)zalo\.vn$/],
    ["tiktok", "TikTok", /(^|\.)tiktok\.com$/],
    ["linkedin", "LinkedIn", /(^|\.)linkedin\.com$/]
  ];
  /* Thuộc tính gợi ý theo từng loại (không rập khuôn) */
  var ATTRS = {
    Organization: ["Điện thoại", "Hotline", "Email", "Địa chỉ", "Năm thành lập", "Mã số thuế", "Người đại diện", "Lĩnh vực", "Khu vực phục vụ", "Tên khác"],
    LocalBusiness: ["Điện thoại", "Hotline", "Địa chỉ", "Giờ mở cửa", "Khu vực phục vụ", "Email", "Năm thành lập", "Mã số thuế", "Tên khác"],
    Brand: ["Tên khác", "Khẩu hiệu", "Năm ra mắt"],
    Service: ["Khu vực phục vụ", "Giá tham khảo", "Thời gian thực hiện", "Bảo hành"],
    Product: ["Hãng sản xuất", "Xuất xứ", "Giá tham khảo", "Bảo hành", "Model tiêu biểu"],
    Person: ["Chức vụ", "Chuyên môn", "Số năm kinh nghiệm", "Chứng chỉ"],
    Place: ["Địa chỉ", "Khu vực"], ContactPoint: ["Điện thoại", "Email", "Giờ hỗ trợ"], Other: []
  };
  var SERVICE_WORDS = /(cho thue|thue|sua chua|sua|bao duong|bao tri|dich vu|van chuyen|lap dat|thi cong|tu van|kiem dinh|cuu ho|service|repair|rental)/;
  var SKIP_NAV = /(trang chu|home|gioi thieu|about|lien he|contact|tin tuc|blog|news|tuyen dung|chinh sach|policy|dang nhap|dang ky|login|gio hang|cart|checkout|thanh toan|tai khoan|tim kiem|search|faq|hoi dap|video|du an|khach hang|kinh nghiem|meo vat|meo|cam nang|kien thuc|bai viet|thu vien|tai lieu|catalog|bang gia|khuyen mai|sitemap|so do)/;

  function plain(s) { return GEO.Algo ? GEO.Algo.normalizeVN(s) : String(s || "").toLowerCase(); }
  function trim(s) { return String(s || "").trim(); }
  function phones(s) { return trim(s).split(/[,;\/]| - /).map(trim).filter(Boolean); }
  function host(u) { try { return new URL(/^https?:/i.test(u) ? u : "https://" + u).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { return ""; } }
  function url(u) { u = trim(u); if (!u) return ""; return /^https?:\/\//i.test(u) ? u : "https://" + u; }

  /* Kiểm tra nhập liệu; trả danh sách lỗi theo ô */
  function validate(w, projectDomain) {
    var e = {}, o = w.org;
    if (!trim(o.legalName)) e["org.legalName"] = "Cần tên theo giấy phép kinh doanh";
    if (!phones(o.phones).length) e["org.phones"] = "Cần ít nhất một số điện thoại";
    phones(o.phones).concat(phones(o.hotline)).forEach(function (p) { if (GEO.Algo && GEO.Algo.phoneNorm(p).length < 9) e["org.phones"] = "Số “" + p + "” có vẻ thiếu số"; });
    if (o.kind === "store" && !trim(o.address)) e["org.address"] = "Có cửa hàng/văn phòng tiếp khách thì cần địa chỉ";
    if (o.founded && !/^(18|19|20)\d{2}$/.test(trim(o.founded))) e["org.founded"] = "Ghi năm 4 chữ số, ví dụ 2012";
    if (o.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trim(o.email))) e["org.email"] = "Email chưa đúng dạng";
    SOCIAL.forEach(function (s) { var v = trim((o.links || {})[s[0]]); if (v && !s[2].test(host(v))) e["org.links." + s[0]] = "Link này không phải " + s[1]; });
    if (o.aboutUrl && projectDomain && host(o.aboutUrl) !== projectDomain.replace(/^www\./, "")) e["org.aboutUrl"] = "Trang giới thiệu phải thuộc tên miền " + projectDomain;
    (w.multi ? w.branches : []).forEach(function (b, i) {
      if (!trim(b.name)) e["branch." + i + ".name"] = "Cần tên chi nhánh";
      if (!trim(b.address)) e["branch." + i + ".address"] = "Cần địa chỉ chi nhánh";
      if (!b.sharePhone && !phones(b.phone).length) e["branch." + i + ".phone"] = "Cần số điện thoại hoặc chọn dùng số chung";
    });
    w.items.forEach(function (it, i) { if (it.type !== "skip" && !trim(it.name)) e["item." + i + ".name"] = "Cần tên"; if (it.url && projectDomain && host(it.url) !== projectDomain.replace(/^www\./, "")) e["item." + i + ".url"] = "URL nên thuộc website của bạn"; });
    w.people.forEach(function (p, i) { if (!trim(p.name) && (p.role || p.url)) e["person." + i + ".name"] = "Cần họ tên"; });
    return e;
  }
  /* Gợi ý mô tả từ các ô đã nhập (người dùng sửa lại được) */
  function suggestDesc(o) {
    var name = trim(o.brandName) || trim(o.legalName), f = trim(o.field), a = trim(o.area), y = trim(o.founded);
    if (!name) return "";
    return name + (f ? " chuyên " + f.charAt(0).toLowerCase() + f.slice(1) : "") + (a ? " tại " + a : "") + (y ? " từ năm " + y : "") + ".";
  }
  /* Gợi ý dịch vụ / dòng sản phẩm từ menu website (kết quả quét CRW hoặc quét toàn site) */
  function suggestItems(rows, homeUrl) {
    var seen = {}, out = [], hk = host(homeUrl);
    (rows || []).forEach(function (r) {
      if (!r.sources || r.sources.indexOf("menu") < 0) return;
      var p = r.result || {}, title = (p.h1text && p.h1text[0]) || p.title || "", u = r.url;
      try { var path = new URL(u).pathname; if (path === "/" || host(u) !== hk) return; } catch (e) { return; }
      var path0 = decodeURIComponent(new URL(u).pathname), t = plain(title + " " + path0.replace(/[-_\/.]+/g, " "));
      if (SKIP_NAV.test(t) || seen[u] || /\.(html?|php)$/i.test(path0) && /(gio|cart|login|dang)/i.test(path0)) return; seen[u] = 1;
      var depth = path0.split("/").filter(Boolean).length;
      var name = trim(title.split(/\s[|\-–]\s/)[0]) || decodeURIComponent(new URL(u).pathname).replace(/[\/-]+/g, " ").trim();
      /* Mục con trong menu (ví dụ “Dụng cụ cầm tay Bosch”) mặc định Bỏ qua: chỉ nên giữ dịch vụ, dòng sản phẩm chính */
      out.push({ name: name.slice(0, 80), url: u, type: depth > 1 ? "skip" : SERVICE_WORDS.test(t) ? "Service" : "Product", depth: depth, pick: true, fromMenu: true });
    });
    /* Ưu tiên mục cấp 1; mục con nhiều thì chỉ giữ cấp 1 */
    var top = out.filter(function (x) { return x.depth <= 1; });
    return (top.length >= 3 ? top : out).slice(0, 20);
  }
  /* 15/12/2026: tự điền hồ sơ doanh nghiệp từ dữ liệu app đã có (docs/ENTITY-TU-DONG.md).
     src = { home: schema Organization trang chủ (crw_disc.homeOrg), pages: dòng Crawled Pages, queries: [{ k, c }] Search Console }
     Trả [{ path, label, value, src }]; không tự lưu, người dùng chọn rồi mới điền vào bản nháp. */
  var GENERIC = /^(cong|ty|tnhh|co|phan|cp|thuong|mai|tm|dich|vu|dv|cua|hang|shop|store|may|xay|dung|thiet|bi|vat|tu|tap|doan|group|vn|viet nam|the|and|cho|thue)$/;
  function fmtPhone(p) { var d = String(p || "").replace(/[^\d+]/g, "").replace(/^\+?84/, "0"); return d.length === 10 ? d.slice(0, 4) + " " + d.slice(4, 7) + " " + d.slice(7) : d; }
  function autoOrg(src) {
    src = src || {}; var out = [], home = src.home || {}, pages = src.pages || [];
    function put(path, label, value, from) { value = trim(value); if (value) out.push({ path: path, label: label, value: value, src: from }); }
    var d2s = pages.map(function (p) { return (p.result || {}).d2 || {}; });
    var orgs = [].concat.apply([], d2s.map(function (d) { return d.org || []; }));
    var texts = [].concat.apply([], d2s.map(function (d) { return d.legalTx || []; }));
    var ln = orgs.filter(function (o) { return trim(o.legalName); })[0];
    if (ln) put("org.legalName", "Tên theo giấy phép", ln.legalName, "Schema");
    else { var lt = texts.filter(function (x) { return /^(công ty|cong ty)/i.test(trim(x)); })[0]; if (lt) put("org.legalName", "Tên theo giấy phép", lt.replace(/\s+/g, " "), "Chữ trên trang"); }
    if (trim(home.name)) put("org.brandName", "Tên thương hiệu", home.name, "Schema trang chủ");
    else { var on = orgs.filter(function (o) { return trim(o.name); })[0]; if (on) put("org.brandName", "Tên thương hiệu", on.name, "Schema"); }
    var ph = [], seenP = {}; [home.telephone].concat(home.telLinks || []).forEach(function (p) { var d = String(p || "").replace(/\D/g, ""); if (d.length < 9) return; var k = d.slice(-9); if (seenP[k] || ph.length >= 3) return; seenP[k] = 1; ph.push(fmtPhone(p)); });
    if (ph.length) put("org.phones", "Điện thoại", ph.join(", "), "Schema / link gọi trang chủ");
    var tx = orgs.filter(function (o) { return trim(o.taxID); })[0];
    if (tx) put("org.taxId", "Mã số thuế", tx.taxID, "Schema");
    else { var mt = texts.map(function (x) { var m = /(mst|mã số thuế|ma so thue|mã số doanh nghiệp)\s*:?\s*(\d{10}(-\d{3})?)/i.exec(x); return m && m[2]; }).filter(Boolean)[0]; if (mt) put("org.taxId", "Mã số thuế", mt, "Chữ trên trang"); }
    var links = {}; [].concat(home.sameAs || [], [].concat.apply([], d2s.map(function (d) { return d.same || []; }))).forEach(function (u) {
      u = typeof u === "string" ? u : u && u.url; var h = host(u || ""); if (!h) return;
      var s = SOCIAL.filter(function (x) { return x[2].test(h); })[0]; if (s && !links[s[0]]) links[s[0]] = u; });
    SOCIAL.forEach(function (s) { if (links[s[0]]) put("org.links." + s[0], s[1], links[s[0]], "sameAs"); });
    var bn = (out.filter(function (x) { return x.path === "org.brandName"; })[0] || {}).value || "";
    var words = plain(bn).split(/\s+/).filter(function (w) { return w.length >= 3 && !GENERIC.test(w); });
    if (words.length) {
      var names = (src.queries || []).filter(function (q) { var n = plain(q.k); return (q.c || 0) > 0 && n !== plain(bn) && words.every(function (w) { return (" " + n + " ").indexOf(" " + w + " ") >= 0; }); })
        .sort(function (a, b) { return (b.c || 0) - (a.c || 0); }).map(function (q) { return trim(q.k); }).filter(function (k, i, a) { return a.map(plain).indexOf(plain(k)) === i; }).slice(0, 3);
      if (names.length) put("org.otherNames", "Tên khác", names.join(", "), "Search Console");
    }
    var ab = pages.filter(function (p) { return /\/(gioi-thieu|about)(-|\/|\.|$)/i.test(p.url || ""); })[0];
    if (ab) put("org.aboutUrl", "Trang giới thiệu", ab.url, "Trang đã quét");
    return out;
  }
  /* Tách danh sách dán vào: mỗi dòng "Tên | URL" hoặc "Tên | Địa chỉ | Điện thoại" */
  function parseLines(text, cols) {
    return String(text || "").split(/\r?\n/).map(function (l) { return l.split("|").map(trim); }).filter(function (a) { return a[0]; }).map(function (a) { var o = {}; cols.forEach(function (c, i) { o[c] = a[i] || ""; }); return o; });
  }

  /* Dựng kế hoạch: danh sách thực thể cần tạo hoặc cập nhật + quan hệ */
  function plan(w, existing, ids, projectDomain) {
    var o = w.org, home = "https://" + projectDomain.replace(/^https?:\/\//, "").replace(/\/+$/, "") + "/";
    var out = { entities: [], relations: [] };
    function find(key, type, name) {
      var id = ids && ids[key];
      var e = id && existing.filter(function (x) { return x.id === id; })[0];
      if (!e) e = existing.filter(function (x) { return x.type === type && plain(x.name) === plain(name); })[0];
      return e || null;
    }
    function attrs(list) { return list.filter(function (a) { return trim(a[1]); }).map(function (a) { return { key: a[0], value: trim(a[1]) }; }); }
    function add(key, type, name, data, managedKeys) {
      var ex = find(key, type, name);
      out.entities.push({ key: key, type: type, name: trim(name), existingId: ex ? ex.id : null, data: data, managedKeys: managedKeys || [], existing: ex });
      return key;
    }
    var brandDiff = trim(o.brandName) && plain(o.brandName) !== plain(o.legalName);
    var otherNames = [brandDiff ? trim(o.brandName) : ""].concat(trim(o.otherNames).split(/[,;]/).map(trim)).filter(Boolean).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var sameAs = SOCIAL.map(function (s) { return url((o.links || {})[s[0]]); }).concat(trim(o.links && o.links.other).split(/\s+/).map(url)).filter(Boolean);
    var orgType = o.kind === "store" ? "LocalBusiness" : "Organization";
    var oKeys = ["Điện thoại", "Hotline", "Email", "Địa chỉ", "Năm thành lập", "Mã số thuế", "Giờ mở cửa", "Khu vực phục vụ", "Lĩnh vực", "Tên khác"];
    add("org", orgType, o.legalName, { canonical_url: url(o.aboutUrl) || home, same_as: sameAs, description: trim(o.desc),
      attributes: attrs([["Điện thoại", phones(o.phones).join(", ")], ["Hotline", phones(o.hotline).join(", ")], ["Email", o.email], ["Địa chỉ", o.address], ["Năm thành lập", o.founded], ["Mã số thuế", o.taxId],
        ["Giờ mở cửa", o.kind === "store" ? o.hours : ""], ["Khu vực phục vụ", o.area], ["Lĩnh vực", o.field], ["Tên khác", otherNames.join(", ")]]) }, oKeys);
    if (brandDiff) { add("brand", "Brand", o.brandName, { canonical_url: home, same_as: [], description: "", attributes: [] }, []); out.relations.push(["brand", "brand_of", "org"]); }
    if (w.multi) w.branches.forEach(function (b, i) {
      var k = "branch:" + (b.key || i);
      add(k, "LocalBusiness", b.name, { canonical_url: url(b.url) || "", same_as: [url(b.maps)].filter(Boolean), description: "",
        attributes: attrs([["Điện thoại", b.sharePhone ? phones(o.phones).join(", ") : phones(b.phone).join(", ")], ["Địa chỉ", b.address], ["Giờ mở cửa", b.sameHours ? o.hours : b.hours]]) }, ["Điện thoại", "Địa chỉ", "Giờ mở cửa"]);
      out.relations.push([k, "branch_of", "org"]);
    });
    w.items.forEach(function (it, i) {
      if (it.type === "skip" || !trim(it.name)) return;
      var k = "item:" + (it.key || plain(it.name));
      add(k, it.type, it.name, { canonical_url: url(it.url), same_as: [], description: trim(it.desc), attributes: [] }, []);
      out.relations.push([k, it.type === "Service" ? "service_of" : "product_of", "org"]);
    });
    w.people.forEach(function (p, i) {
      if (!trim(p.name)) return;
      var k = "person:" + (p.key || plain(p.name));
      add(k, "Person", p.name, { canonical_url: url(p.url), same_as: [url(p.link)].filter(Boolean), description: "", attributes: attrs([["Chức vụ", p.role]]) }, ["Chức vụ"]);
      out.relations.push([k, "works_for", "org"]);
    });
    /* Nguồn xác minh gợi ý cho doanh nghiệp: link tra cứu MST, Google Maps (người dùng tự xác nhận sau) */
    out.sources = [];
    if (trim(o.taxUrl)) out.sources.push({ title: "Tra cứu mã số thuế", url: url(o.taxUrl) });
    if (trim(o.links && o.links.maps)) out.sources.push({ title: "Google Maps / Google Business Profile", url: url(o.links.maps) });
    return out;
  }
  /* Gộp thuộc tính: thay các khóa do trình thiết lập quản lý, giữ thuộc tính người dùng tự thêm */
  function mergeAttrs(oldA, newA, managed) {
    var keep = (oldA || []).filter(function (a) { return managed.indexOf(a.key) < 0 && !newA.some(function (n) { return plain(n.key) === plain(a.key); }); });
    return newA.concat(keep);
  }
  /* Nguồn xác minh có giá trị thật (không phải "NA", "-", trống) */
  function meaningfulSource(ev) {
    var u = trim(ev.url), r = trim(ev.reference);
    if (/^https?:\/\/\S+\.\S+/.test(u)) return true;
    return r.length >= 6 && !/^(n\/?a|na|không|khong|-+|chưa có|chua co)$/i.test(r);
  }
  GEO.EntSetup = { SOCIAL: SOCIAL, ATTRS: ATTRS, validate: validate, suggestDesc: suggestDesc, suggestItems: suggestItems, autoOrg: autoOrg, parseLines: parseLines, plan: plan, mergeAttrs: mergeAttrs, meaningfulSource: meaningfulSource };
})();
