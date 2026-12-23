/* 15/12/2026: Không gian Nội dung — mẫu lệnh AI, ghép biến, chia lệnh dài, bảng kiểm bài viết (docs/KHONG-GIAN-NOI-DUNG.md). Chỉ quy tắc, không đụng giao diện. */
(function () {
  var GEO = window.GEO = window.GEO || {};
  var STATUS = [["idea", "Ý tưởng"], ["writing", "Đang viết"], ["review", "Chờ duyệt"], ["done", "Đã đăng"]];
  var TASKS = [["write", "Viết bài mới"], ["outline", "Dàn ý"], ["review", "AI chấm bài"], ["meta", "Title & mô tả"], ["refresh", "Làm mới bài"], ["backlink", "Backlink"]];
  /* 15/12/2026: loại trang — yêu cầu riêng đưa thẳng vào lệnh để AI tự làm đúng */
  var TYPES = [
    ["blog", "Bài viết / hướng dẫn", "- Mở bài trả lời ngay ý chính trong 2–3 câu.\n- Bài trên 1.200 chữ thì có mục lục ngắn sau mở bài.\n- Mỗi mục H2 có ít nhất một ví dụ, số liệu hoặc tình huống thực tế.\n- Kết bài tóm tắt và gợi bước tiếp theo; có FAQ 3–5 câu.\n- Ghi \"Cập nhật: [ngày]\" ở đầu bài."],
    ["product", "Trang sản phẩm", "- Đoạn đầu: sản phẩm là gì, dành cho ai, lợi ích chính (tối đa 60 chữ).\n- Bảng thông số kỹ thuật dạng bảng Markdown (giá trị chưa biết ghi [CẦN BỔ SUNG]).\n- Mục Ưu điểm / Lưu ý khi dùng; mục Ứng dụng thực tế.\n- Giá: ghi giá thật nếu có, không thì \"Liên hệ báo giá\"; nêu bảo hành, giao hàng, đổi trả.\n- Gợi ý ảnh cần có kèm alt (dạng: [ẢNH: mô tả – alt: ...]).\n- Lời kêu gọi rõ (gọi, nhắn, nhận báo giá) ở giữa và cuối trang.\n- FAQ 3–5 câu về chọn mua, vận hành, bảo trì.\n- Cuối bài kèm khối JSON-LD Product (name, description, brand, offers nếu có giá)."],
    ["category", "Trang danh mục", "- Đoạn giới thiệu 150–300 chữ: danh mục gồm gì, chọn loại nào cho nhu cầu nào.\n- Bảng so sánh nhanh các dòng sản phẩm con (tên, dùng cho, điểm khác).\n- Liên kết tới từng sản phẩm/danh mục con, không chép lại nội dung trang con.\n- Mục \"Cách chọn\" ngắn và FAQ 3 câu.\n- Không nhồi từ khóa; mỗi H2 phục vụ một nhu cầu chọn mua."],
    ["service", "Trang dịch vụ / địa phương", "- Nêu khu vực phục vụ cụ thể (tỉnh, quận) ngay đoạn đầu.\n- Quy trình làm việc dạng các bước đánh số.\n- Bảng giá hoặc khung giá (chưa có thì [CẦN BỔ SUNG]); yếu tố ảnh hưởng giá.\n- Dự án/khách hàng tiêu biểu (để chỗ [CẦN BỔ SUNG: tên dự án, năm, kết quả]).\n- Thông tin liên hệ NAP đúng: {{thuong_hieu}}, địa chỉ, điện thoại — ghi [CẦN BỔ SUNG] nếu chưa có, không tự bịa.\n- Cam kết, bảo hành; FAQ 3–5 câu; lời kêu gọi đặt lịch/nhận tư vấn."]
  ];
  var EEAT = "- Experience: viết từ góc nhìn đơn vị đã làm thật; để chỗ [KINH NGHIỆM: ...] cho người dùng điền trải nghiệm, ảnh, số liệu riêng — không tự bịa câu chuyện.\n- Expertise: giải thích \"vì sao\" và \"khi nào không nên\", dùng thuật ngữ đúng; cuối bài có khối \"Tác giả / người duyệt: [CẦN BỔ SUNG: tên, chức danh, kinh nghiệm]\"; không bịa tên, ảnh hay bằng cấp tác giả.\n- Authoritativeness: dẫn tiêu chuẩn, quy định hoặc nguồn đáng tin khi nêu dữ kiện (ghi tên nguồn); chỉ nhắc chứng nhận, đối tác có thật.\n- Trust: không dùng cam kết tuyệt đối (tốt nhất, 100%, số 1) nếu không có bằng chứng; ghi ngày cập nhật; nêu rõ cách liên hệ.";
  /* Cấu trúc khối: mỗi H2 là một khối tự đủ nghĩa */
  var BLOCK = "- Mỗi mục H2 là một khối tự đủ nghĩa: câu đầu trả lời thẳng ý của tiêu đề mục, sau đó mới giải thích.\n- Mỗi khối 120–300 chữ, phục vụ ít nhất một truy vấn ở trên; không có hai khối trùng ý.\n- Tiêu đề H2/H3 viết như câu hỏi hoặc cụm người dùng hay tìm, không dùng tiêu đề chung chung (\"Giới thiệu\", \"Kết luận\").";
  var TPL = {
    write: "Bạn là người viết nội dung SEO tiếng Việt cho thương hiệu {{thuong_hieu}} ({{website}}).\n\nNhiệm vụ: viết một bài hoàn chỉnh.\n- Tiêu đề gợi ý: {{tieu_de}}\n- Từ khóa chính: {{tu_khoa}}\n- Từ khóa phụ: {{tu_khoa_phu}}\n- Truy vấn người dùng hay tìm (trả lời được càng nhiều càng tốt): {{truy_van}}\n- Dàn ý (nếu có, bám theo): {{dan_y}}\n- Độ dài tối thiểu: {{do_dai}} chữ\n\nGiọng văn: {{giong_van}}\n\nYêu cầu:\n1. Định dạng trả về: {{dinh_dang}}\n2. Từ khóa chính xuất hiện trong 100 chữ đầu, tự nhiên, không nhồi.\n3. Chèn các liên kết nội bộ sau, đúng cú pháp liên kết của định dạng trả về: {{lien_ket}}\n4. Có đoạn FAQ 3–5 câu hỏi ở cuối.\n5. Không bịa số liệu, giá, chứng nhận; chỗ cần số liệu thật thì ghi [CẦN BỔ SUNG].\n\nLoại trang: {{loai_trang}}. Yêu cầu riêng:\n{{yeu_cau_loai}}\n\nCấu trúc từng khối:\n{{yeu_cau_khoi}}\n\nE-E-A-T:\n{{eeat}}\n\nTránh lỗi văn AI (bắt buộc):\n{{chong_loi_ai}}",
    outline: "Bạn là chuyên gia SEO tiếng Việt. Lập dàn ý chi tiết cho bài viết của {{thuong_hieu}} ({{website}}).\n\n- Từ khóa chính: {{tu_khoa}}\n- Từ khóa phụ: {{tu_khoa_phu}}\n- Truy vấn cùng nhóm: {{truy_van}}\n- Độ dài dự kiến: {{do_dai}} chữ\n\nYêu cầu: đề xuất 3 tiêu đề (30–60 ký tự), một H1, 5–8 mục H2, mỗi H2 có 2–4 H3 và một dòng ghi chú nội dung. Gắn mỗi truy vấn ở trên vào mục trả lời nó. Kết thúc bằng 3–5 câu hỏi FAQ. Trả về Markdown.\n\nLoại trang: {{loai_trang}}. Dàn ý phải có đủ các phần sau:\n{{yeu_cau_loai}}\n\nMỗi H2 là một khối:\n{{yeu_cau_khoi}}\n\nGhi rõ ở mục nào cần chèn kinh nghiệm thật, nguồn dẫn, khối tác giả (E-E-A-T).",
    review: "Bạn là biên tập viên SEO. Chấm bài dưới đây của {{thuong_hieu}} ({{website}}).\n\n- Loại trang: {{loai_trang}}\n- Từ khóa chính: {{tu_khoa}}\n- Từ khóa phụ: {{tu_khoa_phu}}\n- Truy vấn cần trả lời: {{truy_van}}\n\nTrả về đúng 5 phần, dạng bảng Markdown:\n1. Chấm từng khối (mỗi H2 một dòng): Khối | Số chữ | Truy vấn trả lời được | Điểm /10 | Cần sửa gì.\n2. Yêu cầu riêng của loại trang (mỗi yêu cầu một dòng): Yêu cầu | Đạt / Chưa | Ghi chú. Danh sách yêu cầu:\n{{yeu_cau_loai}}\n3. E-E-A-T (4 dòng Trust, Experience, Expertise, Authoritativeness): Điểm /10 | Dấu hiệu đã có | Cần thêm gì. Trust quan trọng nhất: nếu Trust dưới 5 thì kết luận bài chưa đáng tin, dù ba dòng kia cao. Tiêu chí:\n{{eeat}}\n4. Dấu hiệu chất lượng thấp (mỗi dấu hiệu một dòng): Dấu hiệu | Có / Không / Không rõ | Câu trích trong bài | Cách sửa. Kiểm tra đủ 6 dấu hiệu:\n- Mở bài hoặc đoạn thừa che mất câu trả lời; ý hữu ích nhất không nằm gần đầu.\n- Tiêu đề phóng đại, gây sốc hoặc hứa điều bài không có.\n- Tác giả, bằng cấp, trải nghiệm hoặc lời khen có vẻ bịa, không kiểm chứng được.\n- Thông tin đã cũ nhưng viết như hiện tại, hoặc ghi ngày cập nhật mà không có nội dung mới.\n- Chỉ viết lại điều nơi khác đã có, không thêm số liệu, ví dụ hay góc nhìn riêng.\n- Truy vấn có nhiều điều kiện nhưng bài chỉ trả lời một phần.\nKhông đủ căn cứ thì ghi Không rõ, không đoán.\n5. 5 việc sửa quan trọng nhất, xếp theo mức ảnh hưởng; với khối yếu nhất, viết lại luôn khối đó.\n\nChỉ ra chỗ có số liệu, giá, chứng nhận chưa kiểm chứng. Không khen chung chung.\n\nBÀI VIẾT:\n{{bai_viet}}",
    meta: "Viết lại title và meta description cho trang của {{thuong_hieu}}.\n\n- Từ khóa chính: {{tu_khoa}}\n- Title hiện tại: {{title_cu}}\n- Mô tả hiện tại: {{mo_ta_cu}}\n- CTR hiện tại: {{ctr}}\n- Giọng văn: {{giong_van}}\n\nĐưa 5 phương án, mỗi phương án gồm Title (30–60 ký tự, có từ khóa, gợi lý do bấm) và Description (120–160 ký tự, có lời kêu gọi). Ghi số ký tự sau mỗi dòng. Trả về dạng bảng Markdown.",
    refresh: "Bạn là biên tập viên SEO tiếng Việt. Làm mới bài đã đăng của {{thuong_hieu}} ({{website}}) đang giảm lượt truy cập từ Google.\n\n- Từ khóa chính: {{tu_khoa}}\n- Diễn biến Search Console: {{xu_huong}}\n- Truy vấn đang đưa người đọc tới bài (giữ và trả lời tốt hơn): {{truy_van_bai}}\n- Truy vấn liên quan nên bổ sung: {{truy_van}}\n\nYêu cầu:\n1. Giữ nguyên URL, H1 và các ý đang xếp hạng; không xóa khối đang có truy vấn ở trên.\n2. Cập nhật thông tin cũ, thêm khối H2 còn thiếu cho truy vấn liên quan, rút gọn đoạn lan man.\n3. Đầu kết quả: bảng Thay đổi | Lý do (tối đa 10 dòng). Sau đó là bài hoàn chỉnh.\n4. Định dạng trả về: {{dinh_dang}}\n5. Không bịa số liệu; chỗ cần số liệu thật ghi [CẦN BỔ SUNG].\n\nCấu trúc từng khối:\n{{yeu_cau_khoi}}\n\nTránh lỗi văn AI (bắt buộc):\n{{chong_loi_ai}}\n\nBÀI HIỆN TẠI:\n{{bai_viet}}",
    backlink: "Viết một bài đăng để đặt backlink cho {{thuong_hieu}} ({{website}}).\n\n- Nơi đăng: {{noi_dang}}\n- Chủ đề / từ khóa: {{tu_khoa}}\n- Trang đích: {{url_dich}}\n- Anchor text: {{anchor}}\n- Độ dài: {{do_dai}} chữ\n\nYêu cầu: nội dung hữu ích, đúng văn phong của nơi đăng, không quảng cáo lộ liễu. Chèn liên kết [{{anchor}}]({{url_dich}}) đúng một lần ở thân bài, đặt tự nhiên. Không nhồi từ khóa, không chèn link khác của {{thuong_hieu}}. Có tiêu đề.\n\nĐịnh dạng trả về: {{dinh_dang}}\n\nTránh lỗi văn AI (bắt buộc):\n{{chong_loi_ai}}"
  };
  var VOICE = { xung_ho: "chúng tôi – bạn", phong_cach: "rõ ràng, chuyên nghiệp, gần gũi", nen_dung: "", tu_cam: "" };
  function voiceText(v) { v = Object.assign({}, VOICE, v || {}); var a = ["xưng hô " + v.xung_ho, v.phong_cach]; if (v.nen_dung) a.push("nên dùng: " + v.nen_dung); if (v.tu_cam) a.push("không dùng: " + v.tu_cam); return a.filter(Boolean).join("; "); }
  /* Ghép biến {{ten}}; mảng nối bằng ", "; thiếu thì "—" */
  function fill(tpl, vars) { vars = vars || {}; return String(tpl || "").replace(/\{\{\s*([a-z_]+)\s*\}\}/g, function (_, k) { var v = vars[k]; if (Array.isArray(v)) v = v.filter(Boolean).join(", "); v = v == null ? "" : String(v).trim(); return v || "—"; }); }
  /* Xóa thông tin riêng tư khỏi lệnh: email, key, token */
  function scrub(t) {
    return String(t || "").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[đã ẩn]")
      .replace(/\b(sk-[\w-]{10,}|AIza[\w-]{20,}|ya29\.[\w-]+|ghp_\w{20,}|xox[bp]-[\w-]+)/g, "[đã ẩn]")
      .replace(/\b(?=[A-Za-z0-9_]*\d)(?=[A-Za-z0-9_]*[A-Za-z])[A-Za-z0-9_]{32,}\b/g, "[đã ẩn]"); /* chuỗi liền 32+ ký tự có cả chữ và số (token); không đụng đường dẫn có gạch nối */
  }
  /* Chia lệnh dài theo đoạn; mỗi phần ≤ max ký tự, có nhãn [Phần i/n] */
  function split(text, max) {
    max = max || 30000; text = String(text || ""); if (text.length <= max) return [text];
    var room = max - 200, parts = [], cur = "";
    text.split(/\n\n/).forEach(function (p) {
      while (p.length > room) { if (cur) { parts.push(cur); cur = ""; } parts.push(p.slice(0, room)); p = p.slice(room); }
      if ((cur ? cur.length + 2 : 0) + p.length > room) { parts.push(cur); cur = p; } else cur = cur ? cur + "\n\n" + p : p;
    });
    if (cur) parts.push(cur);
    var n = parts.length;
    return parts.map(function (p, i) { return "[Phần " + (i + 1) + "/" + n + "]" + (i < n - 1 ? " Đây chưa phải phần cuối, chỉ trả lời “Đã nhận” và chờ phần tiếp theo.\n\n" : " Đây là phần cuối, hãy làm theo toàn bộ yêu cầu.\n\n") + p; });
  }
  function low(s) { return String(s || "").toLowerCase().normalize("NFC"); }
  function plain(body) { return String(body || "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/\s*<\/(p|h[1-6]|li|div|td)>/gi, ". ").replace(/<[^>]+>/g, " ").replace(/^(Title|Description):.*$/gim, " ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[#*_>`|-]+/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(); }
  /* Lấy title / mô tả: ưu tiên giá trị nhập, rồi dòng "Title:"/"Description:" trong kết quả AI, rồi thẻ HTML */
  function metaOf(body, o) {
    var b = String(body || ""), t = o.title, d = o.desc, m;
    if (!t && (m = /^\s*Title:\s*(.+)$/im.exec(b) || /<title>([^<]+)<\/title>/i.exec(b))) t = m[1];
    if (!d && (m = /^\s*Description:\s*(.+)$/im.exec(b) || /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i.exec(b))) d = m[1];
    return { title: String(t || "").trim(), desc: String(d || "").trim() };
  }
  /* 23/12/2026: vị trí lỗi trong bài gốc (docs/KHONG-GIAN-NOI-DUNG.md, "hiện rõ lỗi"). i, hit: vị trí và đoạn sai; pre, post: chữ xung quanh */
  var AT_MAX = 5;
  function spot(b, i, n, kind) { var one = function (s) { return s.replace(/\s+/g, " "); }; return { i: i, hit: b.substr(i, n), line: b.slice(0, i).split("\n").length, pre: (i > 32 ? "…" : "") + one(b.slice(Math.max(0, i - 32), i)), post: one(b.slice(i + n, i + n + 32)) + (i + n + 32 < b.length ? "…" : ""), kind: kind || "" }; }
  function spots(b, src, re, kind) { var out = [], m; re = new RegExp(re.source, re.flags.replace("g", "") + "g"); while ((m = re.exec(src))) { if (!m[0]) { re.lastIndex++; continue; } var lead = /^\s*/.exec(m[0])[0].length, hit = m[0].trim(); out.push(spot(b, m.index + lead, hit.length, typeof kind === "function" ? kind(hit) : kind)); } return out; }
  /* Che thẻ bằng khoảng trắng cùng độ dài để vị trí không lệch */
  function mask(s, re) { return s.replace(re, function (x) { return x.replace(/[^\n]/g, " "); }); }
  function item(r) { var at = r[2] ? [] : (r[6] || []).sort(function (a, b) { return a.i - b.i; }); return { id: r[0], label: r[1], ok: !!r[2], note: r[3], bad: r[2] ? "" : r[4], fix: r[2] ? "" : r[5], at: at.slice(0, AT_MAX), more: Math.max(0, at.length - AT_MAX) }; }
  function lenBad(name, n, a, z) { return !n ? "Chưa có " + name : n < a ? name.charAt(0).toUpperCase() + name.slice(1) + " " + n + " ký tự, ngắn hơn " + (a - n) + " ký tự" : n > z ? name.charAt(0).toUpperCase() + name.slice(1) + " " + n + " ký tự, dài hơn " + (n - z) + " ký tự" : ""; }
  /* Bảng kiểm 8 mục; o: { kw, title, desc, minWords, domain } */
  function check(body, o) {
    o = o || {}; var b = String(body || ""), kw = low(o.kw).trim(), html = /<(h[1-6]|p|div|a)\b/i.test(b), M = metaOf(b, o), txt = plain(b);
    var words = txt ? txt.split(" ").length : 0, minW = +o.minWords || 1200;
    var h1 = html ? (b.match(/<h1\b/gi) || []).length : (b.match(/^#\s+\S/gm) || []).length;
    var h2 = html ? (b.match(/<h2\b/gi) || []).length : (b.match(/^##\s+\S/gm) || []).length;
    var first = low(txt.split(" ").slice(0, 100).join(" "));
    var hrefs = []; b.replace(/\]\(([^)\s]+)[^)]*\)/g, function (_, h) { hrefs.push(h); }); b.replace(/href=["']([^"']+)["']/gi, function (_, h) { hrefs.push(h); });
    var dom = low(o.domain).replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    var inLinks = hrefs.filter(function (h) { h = low(h); return h.charAt(0) === "/" && h.charAt(1) !== "/" || (dom && h.replace(/^https?:\/\//, "").replace(/^www\./, "").indexOf(dom) === 0); }).length;
    var seen = {}, dup = 0, dupAt = []; txt.split(/(?<=[.!?])\s+/).forEach(function (s) {
      var raw = s.replace(/[.!?\s]+$/, "").trim(); s = low(raw).trim(); if (s.length < 40) return;
      if (seen[s]) { dup++; var p0 = b.indexOf(raw), p1 = p0 < 0 ? -1 : b.indexOf(raw, seen[s] > 1 ? seen[s] : p0 + 1); if (p1 >= 0) { dupAt.push(spot(b, p1, raw.length)); seen[s] = p1 + 1; } else dupAt.push({ i: -1, hit: raw, line: 0, pre: "", post: "", kind: "" }); return; }
      seen[s] = 1;
    });
    var kwAt = kw ? low(txt).indexOf(kw) : -1, noKwT = kw && M.title && low(M.title).indexOf(kw) < 0;
    var tl = M.title.length, dl = M.desc.length;
    var items = [
      ["title", "Title 30–60 ký tự, có từ khóa", tl >= 30 && tl <= 60 && (!kw || low(M.title).indexOf(kw) >= 0), tl ? tl + " ký tự" : "chưa có",
        [lenBad("title", tl, 30, 60), noKwT ? (tl >= 30 && tl <= 60 ? "Title chưa có" : "chưa có") + " từ khóa “" + kw + "”" : ""].filter(Boolean).join(", "), tl ? "Sửa dòng Title còn 30–60 ký tự và chứa từ khóa chính." : "Thêm dòng đầu bài: Title: … (30–60 ký tự, có từ khóa chính)."],
      ["desc", "Mô tả 120–160 ký tự", dl >= 120 && dl <= 160, dl ? dl + " ký tự" : "chưa có", lenBad("mô tả", dl, 120, 160), dl ? "Sửa dòng Description về 120–160 ký tự." : "Thêm dòng thứ hai: Description: … (120–160 ký tự)."],
      ["h1", "Đúng 1 H1", h1 === 1, h1 + " H1", h1 ? "Có " + h1 + " H1" : "Chưa có H1", h1 ? "Giữ một H1, đổi các H1 còn lại thành H2." : "Thêm một tiêu đề chính " + (html ? "<h1>…</h1>." : "bằng dấu # ở đầu dòng."), h1 > 1 ? spots(b, b, html ? /<h1\b[^>]*>[^<]*/i : /^#\s+\S.*$/m) : []],
      ["h2", "Có từ 2 H2", h2 >= 2, h2 + " H2", h2 ? "Mới có 1 H2" : "Chưa có H2", "Chia bài thành ít nhất 2 mục lớn, mỗi mục một " + (html ? "<h2>." : "dòng ##.")],
      ["kw100", "Từ khóa trong 100 chữ đầu", !!kw && first.indexOf(kw) >= 0, kw ? "" : "chưa nhập từ khóa", !kw ? "Chưa nhập từ khóa chính" : kwAt < 0 ? "Cả bài chưa có từ khóa “" + kw + "”" : "Từ khóa “" + kw + "” xuất hiện muộn, ở chữ thứ " + (txt.slice(0, kwAt).split(" ").length), kw ? "Đưa từ khóa vào đoạn mở đầu, trong 100 chữ đầu." : "Nhập từ khóa chính của bài rồi chấm lại."],
      ["words", "Đủ số chữ (" + minW + ")", words >= minW, words + " chữ", "Thiếu " + (minW - words) + " chữ", "Bài có " + words + " chữ, mục tiêu " + minW + ". Bổ sung nội dung hoặc đổi mục tiêu ở ô Độ dài."],
      ["links", "Có từ 2 liên kết nội bộ", inLinks >= 2, inLinks + " liên kết", inLinks ? "Mới có 1 liên kết nội bộ" : "Chưa có liên kết nội bộ", "Thêm " + (2 - inLinks) + " liên kết tới trang khác trên cùng website."],
      ["dup", "Không lặp câu nguyên văn", dup === 0 && words > 0, dup ? dup + " câu lặp" : "", dup ? "Có " + dup + " câu lặp nguyên văn" : "Bài chưa có nội dung", "Viết lại hoặc xóa câu lặp.", dupAt]
    ].map(item);
    return { items: items, score: items.filter(function (i) { return i.ok; }).length, words: words, title: M.title, desc: M.desc };
  }
  /* Gộp liên kết nội bộ: người dùng nhập (mỗi dòng "anchor | đường dẫn" hoặc chỉ đường dẫn) đứng trước, gợi ý tự động sau; bỏ trùng theo đường dẫn */
  function mergeLinks(auto, extra) {
    var out = [], seen = {};
    function key(s) { var m = /\(([^)]+)\)\s*$/.exec(s) || /\|\s*(\S+)\s*$/.exec(s); return String(m ? m[1] : s).toLowerCase().replace(/^https?:\/\/[^/]+/, "").replace(/\/+$/, "") || "/"; }
    String(extra || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).forEach(function (l) {
      var p = l.split("|").map(function (x) { return x.trim(); }), s = p.length > 1 && p[1] ? p[0] + " (" + p[1] + ")" : l, k = key(s);
      if (!seen[k]) { seen[k] = 1; out.push(s); }
    });
    (auto || []).forEach(function (s) { var k = key(s); if (!seen[k]) { seen[k] = 1; out.push(s); } });
    return out;
  }  /* 15/12/2026: định dạng trả về + quy tắc tránh lỗi văn AI (7 lỗi hay gặp) */
  var FORMAT = {
    md: "Markdown. Dòng đầu `Title: ...` (30–60 ký tự, có từ khóa chính), dòng hai `Description: ...` (120–160 ký tự), sau đó đúng một `# H1`, các mục `##` và `###`; liên kết dạng [anchor](đường dẫn).",
    html: "HTML thuần của phần nội dung bài. Dòng đầu `Title: ...`, dòng hai `Description: ...` (chữ thường, không thẻ), sau đó HTML với đúng một <h1>, các <h2> <h3>, <p>, <ul><li>, <strong>, <table>, liên kết <a href=\"đường dẫn\">anchor</a>. Không bọc trong khối ```html. Không còn ký tự Markdown (**, #, ~~, [chữ](url)). Không có thẻ rỗng (<p></p>, <p>&nbsp;</p>), không <br> liên tiếp, không chú thích HTML. Thuộc tính HTML và JSON-LD dùng dấu nháy thẳng \", không dùng nháy cong."
  };
  var CLICHE = ["trong bối cảnh", "không thể phủ nhận", "đóng vai trò then chốt", "đóng vai trò vô cùng", "vượt trội hoàn toàn", "tổng kết lại", "tóm lại", "thời đại 4.0", "phát triển vũ bão", "hơn bao giờ hết", "chắc chắn rồi", "dưới đây là bài viết", "hy vọng bài viết", "hãy nhắn cho tôi"];
  function antiAI(voice) {
    var ban = CLICHE.slice(0, 10).concat(String((voice && voice.tu_cam) || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean));
    return "- Viết ngắn gọn, trực diện, đi thẳng vào thông số, ưu nhược điểm thực tế và lợi ích người dùng. Cấm cụm sáo rỗng: " + ban.join(", ") + ".\n" +
      "- Dấu câu: dấu chấm than tối đa 1 lần cả bài; không dùng nháy kép để nhấn mạnh từ thường; không dùng gạch ngang dài (—), thay bằng dấu phẩy.\n" +
      "- Bắt đầu ngay vào nội dung, kết thúc ở đoạn kết bài. Không chào hỏi, không xác nhận yêu cầu (\"Chắc chắn rồi\", \"Dưới đây là…\"), không lời chúc hay lời mời phản hồi ở cuối.\n" +
      "- Tiếng Việt Unicode dựng sẵn, đúng chính tả; tự loại bỏ mọi ký tự lỗi mã hóa (Ã, Ä‘, á», ô vuông) trước khi trả kết quả.\n" +
      "- Ngôn ngữ 100% tiếng Việt; chỉ giữ tiếng Anh cho tên thương hiệu, thuật ngữ không dịch được. Cấm chữ Trung, Nhật, Hàn, Nga, Thái, Ả Rập.";
  }
  /* Dò 9 lỗi văn AI trong kết quả dán về; o: { fmt: "md"|"html", ban: [], domain } */
  function aiIssues(body, o) {
    o = o || {}; var b = String(body || "");
    /* 16/12/2026: bài chưa có chữ → không chấm (thiếu dữ liệu không phải Đạt) */
    if (!/[\p{L}\p{N}]/u.test(plain(b))) return { items: [], score: null, empty: true };
    var low1 = b.toLowerCase(), html = o.fmt === "html" || /<(h[1-6]|p|div|ul)\b/i.test(b);
    var ban = CLICHE.concat(o.ban || []).map(function (s) { return String(s).toLowerCase().trim(); }).filter(Boolean);
    var hit = ban.filter(function (s, i) { return ban.indexOf(s) === i && low1.indexOf(s) >= 0; });
    var txt = b.replace(/<[^>]+>/g, " "), bang = (txt.match(/!/g) || []).length, dash = (txt.match(/—/g) || []).length, curly = (b.match(/<[^>]*[“”‘’][^>]*>|"[^"]*[“”]/g) || []).length + (/application\/ld\+json[\s\S]*?[“”]/.test(b) ? 1 : 0);
    var mdLeft = html ? (b.replace(/<(script|pre|code)[\s\S]*?<\/\1>/gi, "").match(/\*\*[^*]+\*\*|^\s*#{1,6}\s|>\s*#{1,6}\s|\]\(https?:|~~/gm) || []).length : 0;
    var junk = (b.match(/<p>\s*(&nbsp;|\s)*<\/p>|(<br\s*\/?>\s*){2,}|<!--|^\s*```/gim) || []).length;
    var head = low1.replace(/<[^>]+>/g, " ").trim().slice(0, 160), tail = low1.replace(/<[^>]+>/g, " ").trim().slice(-260);
    var bot = /^(chắc chắn rồi|dưới đây là|tất nhiên|vâng|được thôi|sure|certainly)/.test(head.replace(/^title:.*$/m, "").trim()) || /(hy vọng bài viết|nếu bạn cần (hỗ trợ|thêm)|hãy nhắn|đừng ngần ngại liên hệ với tôi|chúc bạn thành công)/.test(tail);
    var moji = (b.match(/Ã.|Ä‘|á»|Æ°|Ä\u0090|\uFFFD/g) || []).length;
    var alien = (b.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0400-\u04ff\u0e00-\u0e7f\u0600-\u06ff]/g) || []).length;
    var noTag = mask(b, /<[^>]+>/g), low2 = b.toLowerCase(), hitAt = [], n1 = function (n, t) { return "Có " + n + " " + t; };
    if (low2.length === b.length) hit.forEach(function (s) { for (var p = low2.indexOf(s); p >= 0; p = low2.indexOf(s, p + s.length)) hitAt.push(spot(b, p, s.length)); });
    var pAt = (bang > 1 ? spots(b, noTag, /!+/, "dấu !") : []).concat(dash ? spots(b, noTag, /—/, "dấu —") : [], curly ? spots(b, b, /<[^>]*[“”‘’][^>]*>|"[^"]*[“”]/, "nháy cong") : []);
    var mdAt = mdLeft ? spots(b, mask(b, /<(script|pre|code)[\s\S]*?<\/\1>/gi), /\*\*[^*]+\*\*|^\s*#{1,6}\s|>\s*#{1,6}\s|\]\(https?:|~~/m) : [];
    var junkAt = junk ? spots(b, b, /<p>\s*(&nbsp;|\s)*<\/p>|(<br\s*\/?>\s*){2,}|<!--[\s\S]*?-->|<!--|^\s*```/im, function (h) { return /^<p/i.test(h) ? "thẻ <p> trống" : /^<br/i.test(h) ? "nhiều <br> liền nhau" : /^<!--/.test(h) ? "chú thích HTML" : "dấu ``` bọc bài"; }) : [];
    var botAt = bot ? spots(b, noTag, /chắc chắn rồi|dưới đây là|tất nhiên|được thôi|certainly|hy vọng bài viết|nếu bạn cần (hỗ trợ|thêm)|hãy nhắn|đừng ngần ngại liên hệ với tôi|chúc bạn thành công/i).filter(function (x) { return x.i < 400 || x.i > b.length - 600; }) : [];
    /* 23/12/2026: link bị bọc qua Google và chỗ trống chưa điền */
    var gdom = String(o.domain || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    var gReal = function (h) { var m = /[?&](?:q|url)=([^&]+)/i.exec(h), u = m ? m[1] : ""; try { u = decodeURIComponent(u); } catch (e) {} return /^https?:\/\/[^\s]+$/i.test(u) ? u : /^\/[^\/\s]/.test(u) ? (gdom ? "https://" + gdom : "") + u : ""; };
    var gAt = spots(b, b, /https?:\/\/(?:www\.)?google\.[a-z.]+\/(?:search|url)\?[^\s"'<>)\]]+/i, function (h) { var u = gReal(h); return u ? "link đúng: " + u : ""; }).filter(function (x) { return x.kind; });
    var holeAt = spots(b, b, /\[(?:CẦN BỔ SUNG|KINH NGHIỆM|ẢNH)(?::[^\]\n]*)?\]/);
    var items = [
      ["cliche", "Không có cụm sáo rỗng", !hit.length, hit.slice(0, 3).join(", "), n1(hit.length, "cụm sáo rỗng"), "Xóa cụm này hoặc thay bằng thông tin cụ thể.", hitAt],
      ["punct", "Dấu câu tiết chế (!, —, nháy cong)", bang <= 1 && !dash && !curly, [bang > 1 ? bang + " dấu !" : "", dash ? dash + " dấu —" : "", curly ? "nháy cong trong thẻ/JSON" : ""].filter(Boolean).join(", "),
        "Dấu câu chưa ổn: " + [bang > 1 ? bang + " dấu !" : "", dash ? dash + " dấu —" : "", curly ? "nháy cong trong thẻ" : ""].filter(Boolean).join(", "), [bang > 1 ? "Giữ tối đa 1 dấu !." : "", dash ? "Thay dấu — bằng dấu phẩy." : "", curly ? "Đổi nháy cong trong thẻ thành nháy thẳng \"." : ""].filter(Boolean).join(" "), pAt],
      ["md", "Không sót Markdown trong HTML", !mdLeft, mdLeft ? mdLeft + " chỗ" : (html ? "" : "bài Markdown"), n1(mdLeft, "chỗ còn ký hiệu Markdown"), "Đổi sang thẻ HTML: ** thành <strong>, # thành <h2>, [chữ](link) thành <a>.", mdAt],
      ["junk", "Không có thẻ rác HTML", !junk, junk ? junk + " chỗ" : "", n1(junk, "thẻ rác HTML"), "Xóa các đoạn này, bài không mất chữ nào.", junkAt],
      ["bot", "Không có câu chào của chatbot", !bot, bot ? "có ở đầu hoặc cuối bài" : "", "Còn câu chào hoặc lời mời của chatbot", "Xóa câu này ở đầu hoặc cuối bài.", botAt],
      ["moji", "Không lỗi mã hóa tiếng Việt", !moji, moji ? moji + " ký tự lỗi" : "", n1(moji, "ký tự lỗi mã hóa"), "Gõ lại chữ bị lỗi, hoặc chép lại bài từ nguồn.", spots(b, b, /[^\s<>]*(Ã.|Ä‘|á»|Æ°|Ä\u0090|\uFFFD)[^\s<>]*/)],
      ["alien", "Không có chữ Trung, Nhật, Hàn…", !alien, alien ? alien + " ký tự" : "", n1(alien, "ký tự nước ngoài"), "Dịch sang tiếng Việt hoặc xóa.", spots(b, b, /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0400-\u04ff\u0e00-\u0e7f\u0600-\u06ff]+/)],
      ["glink", "Không có link bọc qua Google", !gAt.length, gAt.length ? gAt.length + " link" : "", n1(gAt.length, "link bị bọc qua Google"), "Thay bằng link đúng ghi bên dưới, mở thử trước khi đăng.", gAt],
      ["hole", "Không còn chỗ trống chưa điền", !holeAt.length, holeAt.length ? holeAt.length + " chỗ" : "", n1(holeAt.length, "chỗ trống chưa điền"), "Điền thông tin thật, chèn ảnh, hoặc xóa chỗ này trước khi đăng.", holeAt]
    ].map(item);
    return { items: items, score: items.filter(function (i) { return i.ok; }).length };
  }  /* ---------- 15/12/2026: Backlinks ---------- */
  var LTYPES = [["press", "Báo"], ["guest", "Guest post"], ["web2", "Web 2.0"], ["forum", "Diễn đàn"], ["social", "Mạng xã hội"], ["profile", "Profile / danh bạ"], ["other", "Khác"]];
  var LSTATUS = [["plan", "Dự kiến"], ["sent", "Đã gửi"], ["live", "Đã lên"], ["lost", "Bị gỡ"]];
  var ATYPES = [["brand", "Thương hiệu"], ["exact", "Đúng từ khóa"], ["partial", "Một phần từ khóa"], ["url", "URL"], ["generic", "Chung chung"], ["other", "Khác"]];
  var GENERIC = /^(xem thêm|tại đây|ở đây|click|bấm vào đây|nhấn vào đây|đây|website|trang này|link|liên kết|chi tiết|tham khảo|nguồn|đọc thêm|xem chi tiết)$/i;
  function norm(s) { return String(s || "").toLowerCase().normalize("NFC").replace(/\s+/g, " ").trim(); }
  /* Loại anchor: brand (chứa tên thương hiệu/tên miền), url, generic, exact (trùng từ khóa), partial (có chữ của từ khóa), other */
  function anchorType(anchor, o) {
    o = o || {}; var a = norm(anchor); if (!a) return "other";
    if (/^(https?:\/\/|www\.)|^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/.test(a)) return "url";
    var brands = (o.brands || []).map(norm).filter(Boolean);
    if (brands.some(function (b) { return a.indexOf(b) >= 0 || b.indexOf(a) >= 0 && a.length >= 4; })) return "brand";
    if (GENERIC.test(a)) return "generic";
    var kws = (o.kws || []).map(norm).filter(Boolean);
    if (kws.indexOf(a) >= 0) return "exact";
    var aw = a.split(" ").filter(function (w) { return w.length > 1; });
    if (kws.some(function (k) { var kw = k.split(" ").filter(function (w) { return w.length > 1; }), n = kw.filter(function (w) { return aw.indexOf(w) >= 0; }).length; return kw.length && n >= Math.min(2, kw.length); })) return "partial";
    return "other";
  }
  /* Tỉ lệ anchor trên các link chưa bị gỡ; cảnh báo khi "đúng từ khóa" > 30% hoặc thương hiệu + URL < 30% (từ 10 link) */
  function anchorMix(links, o) {
    var L = (links || []).filter(function (l) { return l.status !== "lost"; }), n = L.length, c = {};
    ATYPES.forEach(function (x) { c[x[0]] = 0; });
    L.forEach(function (l) { c[anchorType(l.anchor, o)]++; });
    var pct = {}; Object.keys(c).forEach(function (k) { pct[k] = n ? Math.round(c[k] / n * 100) : 0; });
    var warn = [];
    if (n >= 10 && pct.exact > 30) warn.push("Anchor đúng từ khóa chiếm " + pct.exact + "%, nên dưới 30% để tránh bị coi là tối ưu quá đà.");
    if (n >= 10 && pct.brand + pct.url < 30) warn.push("Anchor thương hiệu + URL chỉ " + (pct.brand + pct.url) + "%, nên từ 30% trở lên cho tự nhiên.");
    return { n: n, count: c, pct: pct, warn: warn };
  }
  /* Thống kê: tổng, theo trạng thái, chi phí (tháng "YYYY-MM" nếu có), số trang đích */
  function linkStats(links, month) {
    var s = { total: 0, plan: 0, sent: 0, live: 0, lost: 0, cost: 0, costMonth: 0, targets: 0 }, tg = {};
    (links || []).forEach(function (l) { s.total++; s[l.status] = (s[l.status] || 0) + 1; var c = +l.cost || 0; s.cost += c; if (month && String(l.date || "").slice(0, 7) === month) s.costMonth += c; if (l.target) tg[norm(l.target).replace(/\/+$/, "")] = 1; });
    s.targets = Object.keys(tg).length; return s;
  }
  /* Đọc bảng dán từ Excel/Google Sheets (tab) hoặc CSV; nhận diện cột theo tên tiêu đề */
  var COLS = { source: /^(nguồn|nguon|site|website|domain|tên miền|nơi đặt|nơi đăng|source)$/, post_url: /^(url bài|link bài|bài viết|url đặt|url nguồn|link đặt|bài|post|post url|url)$/, target: /^(trang đích|url đích|link đích|đích|target|landing)$/, anchor: /^(anchor|anchor text|từ khóa|text)$/, rel: /^(rel|loại link|dofollow|follow)$/, date: /^(ngày|ngày đăng|ngày đặt|date)$/, cost: /^(chi phí|giá|phí|cost|price)$/, status: /^(trạng thái|tình trạng|status)$/, type: /^(loại|loại nguồn|kiểu|type)$/, note: /^(ghi chú|note|notes)$/ };
  function splitRow(line, sep) {
    if (sep === "\t") return line.split("\t").map(function (x) { return x.trim(); });
    var out = [], cur = "", q = false; for (var i = 0; i < line.length; i++) { var ch = line[i]; if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === sep && !q) { out.push(cur.trim()); cur = ""; } else cur += ch; } out.push(cur.trim()); return out;
  }
  function pDate(v) { v = String(v || "").trim(); var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v); if (m) return m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2); m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(v); return m ? m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2) : ""; }
  function pCost(v) { v = String(v || "").replace(/[^\d,.]/g, ""); if (!v) return 0; v = v.replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", "."); return Math.round(+v) || 0; }
  function pStatus(v) { v = norm(v); if (/gỡ|mất|lost|die|chết/.test(v)) return "lost"; if (/lên|live|index|ok|xong|đã đăng/.test(v)) return "live"; if (/gửi|sent|chờ/.test(v)) return "sent"; return v ? "plan" : "live"; }
  function pRel(v) { v = norm(v); return /sponsored/.test(v) ? "sponsored" : /ugc/.test(v) ? "ugc" : /no/.test(v) ? "nofollow" : "dofollow"; }
  function pType(v) { v = norm(v); var m = LTYPES.filter(function (x) { return norm(x[1]) === v || x[0] === v; })[0]; if (m) return m[0]; if (/báo|news|press/.test(v)) return "press"; if (/guest/.test(v)) return "guest"; if (/web ?2/.test(v)) return "web2"; if (/forum|diễn đàn/.test(v)) return "forum"; if (/facebook|social|mxh|youtube|tiktok/.test(v)) return "social"; if (/profile|danh bạ|directory/.test(v)) return "profile"; return "other"; }
  function host(u) { var m = /^(?:https?:\/\/)?(?:www\.)?([^\/\s?#]+)/i.exec(String(u || "").trim()); return m ? m[1].toLowerCase() : ""; }
  function parseLinks(text) {
    var lines = String(text || "").replace(/\r/g, "").split("\n").filter(function (l) { return l.trim(); }); if (!lines.length) return { rows: [], cols: [], skipped: 0 };
    var sep = lines[0].indexOf("\t") >= 0 ? "\t" : lines[0].indexOf(";") >= 0 && lines[0].indexOf(",") < 0 ? ";" : ",";
    var head = splitRow(lines[0], sep).map(norm), map = head.map(function (h) { for (var k in COLS) if (COLS[k].test(h)) return k; return null; });
    var hasHead = map.filter(Boolean).length >= 2; if (!hasHead) map = ["post_url", "target", "anchor", "date", "cost", "status"];
    var rows = [], skipped = 0;
    lines.slice(hasHead ? 1 : 0).forEach(function (l) {
      var c = splitRow(l, sep), o = {}; map.forEach(function (k, i) { if (k && c[i] != null && o[k] == null) o[k] = c[i]; });
      if (!o.post_url && !o.source) { skipped++; return; }
      rows.push({ source: o.source || host(o.post_url), type: pType(o.type), post_url: o.post_url || "", target: o.target || "", anchor: o.anchor || "", rel: pRel(o.rel), date: pDate(o.date), cost: pCost(o.cost), status: pStatus(o.status), note: o.note || "" });
    });
    return { rows: rows, cols: map.filter(Boolean), skipped: skipped };
  }
  function newLink(p) { return Object.assign({ id: "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), source: "", type: "other", post_url: "", target: "", anchor: "", rel: "dofollow", date: "", cost: 0, status: "plan", note: "" }, p || {}); }
  function newSource(p) { return Object.assign({ id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: "", type: "other", price: 0, metric: "", contact: "", note: "" }, p || {}); }  /* 15/12/2026: tự kiểm tra backlink — tìm link trỏ về trang đích trong HTML của bài nguồn */
  function ukey(u) { return String(u || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[#?].*$/, "").replace(/\/+$/, ""); }
  function linkCheck(html, target, st) {
    html = String(html || ""); var tk = ukey(target), r = { code: st == null ? 200 : st, found: false, rel: "", anchor: "", noindex: false, msg: "" };
    if (!(r.code >= 200 && r.code < 400)) { r.msg = r.code ? "Trang nguồn lỗi " + r.code : "Không tải được trang nguồn"; return r; }
    r.noindex = /<meta[^>]+name=["']?robots["']?[^>]*content=["'][^"']*noindex/i.test(html) || /<meta[^>]+content=["'][^"']*noindex[^"']*["'][^>]*name=["']?robots/i.test(html);
    var re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi, m;
    while ((m = re.exec(html))) {
      var h = /href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[1]); if (!h) continue;
      if (ukey((h[1] || h[2] || h[3] || "").replace(/&amp;/g, "&")) !== tk) continue;
      var rel = (/rel\s*=\s*["']([^"']*)["']/i.exec(m[1]) || [])[1] || "";
      r.found = true; r.rel = /sponsored/i.test(rel) ? "sponsored" : /ugc/i.test(rel) ? "ugc" : /nofollow/i.test(rel) ? "nofollow" : "dofollow";
      r.anchor = m[2].replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(); break;
    }
    r.msg = !r.found ? "Không thấy link trỏ về trang đích" : r.noindex ? "Có link nhưng trang nguồn để noindex" : "Còn link (" + r.rel + ")";
    return r;
  }
  /* Trạng thái mới sau kiểm tra: thấy link → Đã lên; đang Đã lên mà mất link hoặc trang lỗi 404/410 → Bị gỡ; lỗi mạng giữ nguyên */
  function linkNext(status, r) { if (r.found) return "live"; if (status === "live" && (r.code === 200 || r.code === 404 || r.code === 410)) return "lost"; return status; }
  function dueCheck(auto, now) { auto = auto || {}; if (!auto.on) return false; var d = +auto.days || 7; return !auto.last || (now || Date.now()) - Date.parse(auto.last) >= d * 864e5; }  /* Biến theo loại trang: loai_trang, yeu_cau_loai, yeu_cau_khoi, eeat */
  function typeVars(type, vars) { var T = TYPES.filter(function (x) { return x[0] === type; })[0] || TYPES[0]; return { loai_trang: T[1], yeu_cau_loai: fill(T[2], vars || {}), yeu_cau_khoi: BLOCK, eeat: EEAT }; }  /* Dựng lệnh: task + biến + mẫu riêng (nếu có) → chuỗi đã xóa thông tin riêng tư */
  function build(task, vars, tpls) { var t = (tpls && tpls[task]) || TPL[task] || ""; return scrub(fill(t, vars)); }
  function newPost(p) { var now = new Date().toISOString(); return Object.assign({ id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: "", kw: "", kw2: [], type: "blog", status: "idea", due: "", url: "", links: "", body: "", notes: "", score: null, created_at: now, updated_at: now }, p || {}); }
  /* ---------- 16/12/2026: đợt 3 — lịch, chỉ tiêu, theo dõi bài, ý tưởng Topical Map, xem trước (docs mục 6) ---------- */
  function ymdOf(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  /* Ngày của bài trên lịch: Đã đăng → published_at (thiếu thì updated_at, ước tính); còn lại → hạn */
  function postDate(p) {
    p = p || {};
    if (p.status === "done") { if (p.published_at) return { d: String(p.published_at).slice(0, 10), est: false }; if (p.updated_at) return { d: String(p.updated_at).slice(0, 10), est: true }; return null; }
    return p.due ? { d: String(p.due).slice(0, 10), est: false } : null;
  }
  /* Lưới tháng "YYYY-MM": các tuần T2–CN, mỗi ô { d, inMonth } */
  function calMonth(ym) {
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1, first = new Date(y, m, 1), start = new Date(y, m, 1 - (first.getDay() + 6) % 7), weeks = [];
    for (var w = 0; w < 6; w++) {
      var row = []; for (var i = 0; i < 7; i++) { var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + i); row.push({ d: ymdOf(d), inMonth: d.getMonth() === m }); }
      if (w >= 4 && !row[0].inMonth) break; weeks.push(row);
    }
    return weeks;
  }
  /* Thống kê lịch: đã đăng trong tháng / chỉ tiêu, sắp đến hạn 7 ngày, trễ hạn, chưa đặt hạn (bài chưa đăng) */
  function goalStats(posts, ym, today, goal) {
    var s = { done: 0, goal: +goal || 0, pct: null, soon: 0, late: 0, nodue: 0 }, t = Date.parse(today + "T00:00:00");
    (posts || []).forEach(function (p) {
      if (p.status === "done") { var pd = postDate(p); if (pd && pd.d.slice(0, 7) === ym) s.done++; return; }
      if (!p.due) { s.nodue++; return; }
      var dd = (Date.parse(String(p.due).slice(0, 10) + "T00:00:00") - t) / 864e5;
      if (dd < 0) s.late++; else if (dd <= 7) s.soon++;
    });
    if (s.goal) s.pct = Math.round(s.done / s.goal * 100);
    return s;
  }
  /* Theo dõi bài đã đăng: so số liệu trang kỳ này với kỳ trước (GSC decay). o: { minPrev, drop, now (ms), days } */
  function postTrend(p, now, prev, o) {
    o = o || {}; var k = ukey(p && p.url); if (!k) return { state: "nourl" };
    if (!now || !now.length) return { state: "nodata" };
    var pick = function (L) { var r = null; (L || []).forEach(function (x) { if (ukey(x.k) === k) r = x; }); return r; }, a = pick(now), b = pick(prev);
    var pub = p.published_at ? Date.parse(p.published_at) : null, days = o.days || 90;
    if (pub && (o.now || Date.now()) - pub < days * 864e5 && !a) return { state: "new" };
    if (!a) return { state: "nodata" };
    var r = { state: "ok", c: a.c || 0, p: a.p, c0: b ? b.c || 0 : null, p0: b ? b.p : null, dc: null };
    if (b && b.c) r.dc = Math.round((r.c - b.c) / b.c * 100);
    if (b && (b.c || 0) >= (o.minPrev || 20) && r.dc != null && r.dc <= -(o.drop || 30)) r.state = "refresh";
    else if (pub && (o.now || Date.now()) - pub < days * 864e5) r.state = "new";
    return r;
  }
  /* Truy vấn hàng đầu của một URL từ bảng truy vấn × trang */
  function topQueries(url, rows, n) {
    var k = ukey(url), agg = {}; if (!k) return [];
    (rows || []).forEach(function (r) { if (ukey(r.page) !== k) return; var a = agg[r.query] || (agg[r.query] = { q: r.query, c: 0, i: 0, pw: 0 }); a.c += r.clicks || 0; a.i += r.impressions || 0; a.pw += (r.position || 0) * (r.impressions || 0); });
    return Object.keys(agg).map(function (q) { var a = agg[q]; return { q: a.q, c: a.c, i: a.i, p: a.i ? a.pw / a.i : null }; }).sort(function (x, y) { return y.c - x.c || y.i - x.i; }).slice(0, n || 5);
  }
  /* Ý tưởng: GSC (vị trí 8–30) + khoảng trống Topical Map cần trang mới; bỏ trùng bài trên bảng; xen kẽ 2 nguồn */
  function ideas(queries, gaps, posts, n) {
    n = n || 12; var have = {}; (posts || []).forEach(function (p) { [p.kw].concat(p.kw2 || []).forEach(function (k) { if (k) have[norm(k)] = 1; }); });
    var g = (queries || []).filter(function (q) { return q.p >= 8 && q.p <= 30 && !have[norm(q.k)]; }).sort(function (a, b) { return b.i - a.i; }).map(function (q) { return { src: "gsc", k: q.k, p: q.p, i: q.i }; });
    var t = (gaps || []).filter(function (x) { return x.kind === "page" && !have[norm(x.q)]; }).map(function (x) { return { src: "tmap", k: x.q, i: x.imp || 0, from: x.src }; });
    var out = [], seen = {}, gi = 0, ti = 0;
    while (out.length < n && (gi < g.length || ti < t.length)) {
      var pickT = (out.length % 2 === 1 && ti < t.length) || gi >= g.length, x = pickT ? t[ti++] : g[gi++];
      if (!seen[norm(x.k)]) { seen[norm(x.k)] = 1; out.push(x); }
    }
    return out;
  }
  /* Xem trước an toàn: HTML lọc script, iframe, thuộc tính on…, javascript:; Markdown đổi sang HTML đơn giản */
  function escH(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function safeHtml(h) {
    return String(h).replace(/<(script|style|iframe|object|embed|form)\b[\s\S]*?<\/\1\s*>/gi, "").replace(/<(script|style|iframe|object|embed|form|link|meta|base)\b[^>]*>/gi, "")
      .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href|src)\s*=\s*(["']?)\s*javascript:[^"'\s>]*\2/gi, '$1="#"');
  }
  function mdInline(s) { return escH(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, a, u) { return /^javascript:/i.test(u) ? a : '<a href="' + u + '">' + a + "</a>"; }); }
  function preview(body) {
    var b = String(body || "").replace(/^\s*(Title|Description):.*$/gim, "").trim();
    if (/<(h[1-6]|p|div|ul|table)\b/i.test(b)) return safeHtml(b);
    var out = [], list = "", para = [];
    function flush() { if (para.length) { out.push("<p>" + mdInline(para.join(" ")) + "</p>"); para = []; } if (list) { out.push("</" + list + ">"); list = ""; } }
    b.split(/\r?\n/).forEach(function (l) {
      var m;
      if (!l.trim()) { flush(); return; }
      if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) { flush(); out.push("<h" + m[1].length + ">" + mdInline(m[2]) + "</h" + m[1].length + ">"); return; }
      if ((m = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(l))) { if (para.length) { out.push("<p>" + mdInline(para.join(" ")) + "</p>"); para = []; } var tg = /\d/.test(m[1]) ? "ol" : "ul"; if (list !== tg) { if (list) out.push("</" + list + ">"); out.push("<" + tg + ">"); list = tg; } out.push("<li>" + mdInline(m[2]) + "</li>"); return; }
      if (list) { out.push("</" + list + ">"); list = ""; }
      para.push(l.trim());
    });
    flush();
    return out.join("");
  }
  function dueShort(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || "")); if (!m) return String(d || "");
    return m[3] + "/" + m[2] + (+m[1] === new Date().getFullYear() ? "" : "/" + m[1]);
  }
  /* 22/12/2026: cây Core → Pillar → Cluster cho khung chi tiết Topical Map (docs DESIGN-SYSTEM "Topical Map dạng cây") */
  function tmTree(c, T) {
    var e = function (x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]; }); };
    T = T || function (p) { return p.title || p.url || ""; };
    var node = function (cls, p, sub, warn) { return '<div class="tmn ' + cls + '" title="' + e((p.title || "") + "\n" + (p.url || "")) + '"><span>' + e(T(p)) + "</span><small" + (warn ? ' class="tmw"' : "") + ">" + e(sub) + "</small></div>"; };
    var kids = function (L, miss) { var h = L.slice(0, 4).map(function (k) { return node("clu", k.page, k.linked ? "Cluster" : "Chưa link", !k.linked); }).join(""); return h + (L.length > 4 ? '<div class="tmn more">+' + (L.length - 4) + " bài</div>" : ""); };
    var br = (c.pillars || []).map(function (P) { var ok = P.toCore && P.fromCore; return '<div class="tmcol">' + node("pil", P.page, ok ? "Pillar" : "Pillar · Chưa link", !ok) + (P.kids.length ? '<i class="tmcn"></i>' + kids(P.kids) : "") + "</div>"; });
    if ((c.direct || []).length) br.push('<div class="tmcol"><div class="tmn grp"><span>Bài chưa có Pillar</span><small>' + c.direct.length + " bài gắn thẳng Core</small></div><i class=\"tmcn\"></i>" + kids(c.direct) + "</div>");
    if (c.needPillar) br.push('<div class="tmcol"><div class="tmn miss"><span>Nên có Pillar</span><small>Chủ đề còn thiếu</small></div></div>');
    var more = br.length > 4 ? '<p class="xs muted tmmore">+' + (br.length - 4) + " nhánh khác (xem danh sách bên dưới)</p>" : "";
    return '<div class="tmtree">' + node("core", c.core, "Core") + (br.length ? '<i class="tmcn"></i><div class="tmlvl">' + br.slice(0, 4).join("") + "</div>" + more : "") + "</div>";
  }
  /* 22/12/2026 (docs 22): tích chọn nhiều bài rồi tự phân nhóm ở Topical Map */
  function tmGroupName(s) { return String(s || "").normalize("NFC").replace(/[<>"'&|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60); }
  /* chữ gõ → chủ đề có sẵn (trùng tên), nhóm đã có (không phân biệt hoa thường), hoặc nhóm mới "g:Tên" */
  function tmTarget(txt, opts, groups) {
    var raw = String(txt || "").normalize("NFC").trim(), low = raw.toLowerCase(); if (!raw) return null;
    var hit = (opts || []).filter(function (o) { return String(o[1]).normalize("NFC").trim().toLowerCase() === low; })[0]; if (hit) return { topic: hit[0], name: hit[1], kind: "core" };
    var nm = tmGroupName(raw); if (!nm) return null;
    var g = (groups || []).filter(function (x) { return x.toLowerCase() === nm.toLowerCase(); })[0];
    return g ? { topic: "g:" + g, name: g, kind: "group" } : { topic: "g:" + nm, name: nm, kind: "new" };
  }
  /* topic "" = trả về máy (giữ ý định nếu bạn đã chọn). Lưu kèm kết quả máy lúc sửa như docs 13.1 */
  function tmAssign(topics, keys, topic, pt, sig, at) {
    var n = 0;
    keys.forEach(function (k) {
      var po = (pt || {})[k], old = topics[k] || {}; if (!po) return;
      if (!topic && !old.intent) { if (topics[k]) { delete topics[k]; n++; } return; }
      var mc = po.machine || po;
      topics[k] = { topic: topic || undefined, intent: old.intent || undefined, at: at, ver: "tmap-15", wsig: sig, m: { topic: mc.topic || null, intent: mc.intent || null, level: mc.level || null, feat: po.feat || null } }; n++;
    });
    return n;
  }
  function tmGroups(topics) { var s = {}; Object.keys(topics || {}).forEach(function (k) { var t = (topics[k] || {}).topic; if (/^g:./.test(t || "")) s[t.slice(2)] = 1; }); return Object.keys(s).sort(function (a, b) { return a.localeCompare(b, "vi"); }); }
  GEO.Content = { postDate: postDate, calMonth: calMonth, goalStats: goalStats, postTrend: postTrend, topQueries: topQueries, ideas: ideas, preview: preview, ukey: ukey, ymd: ymdOf, STATUS: STATUS, TASKS: TASKS, TPL: TPL, VOICE: VOICE, voiceText: voiceText, fill: fill, scrub: scrub, split: split, plain: plain, check: check, build: build, newPost: newPost, mergeLinks: mergeLinks, TYPES: TYPES, EEAT: EEAT, BLOCK: BLOCK, typeVars: typeVars, FORMAT: FORMAT, CLICHE: CLICHE, antiAI: antiAI, aiIssues: aiIssues, LTYPES: LTYPES, LSTATUS: LSTATUS, ATYPES: ATYPES, anchorType: anchorType, anchorMix: anchorMix, linkStats: linkStats, parseLinks: parseLinks, host: host, newLink: newLink, newSource: newSource, linkCheck: linkCheck, linkNext: linkNext, dueCheck: dueCheck, dueShort: dueShort, tmTree: tmTree, tmTarget: tmTarget, tmAssign: tmAssign, tmGroups: tmGroups, tmGroupName: tmGroupName };
})();
