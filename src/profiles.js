/* Hồ sơ trên các nền tảng (duyệt 16/11/2026): danh mục nơi doanh nghiệp nên có hồ sơ, theo thực tế Việt Nam.
   Mục đích GEO: thông tin doanh nghiệp xuất hiện NHẤT QUÁN ở nhiều nguồn mà Google và các AI đọc được.
   Không gợi ý mua hay trao đổi backlink (vi phạm chính sách spam của Google); chỉ hồ sơ chính chủ, danh bạ uy tín,
   và nhắc đến tự nhiên từ đối tác, báo chí.
   kind: owned = hồ sơ chính chủ (đưa vào sameAs); listing = danh bạ/bản đồ (nguồn trích dẫn, không đưa vào sameAs);
         registry = nguồn đăng ký chính thức (để xác minh); earned = được nhắc đến (không tự tạo). */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var P = [
    { id: "gbp", name: "Google Business Profile (Google Maps)", tier: "core", kind: "owned", host: /(^|\.)google\.[a-z.]+$|maps\.app\.goo\.gl$|(^|\.)goo\.gl$|(^|\.)g\.page$/, url: "https://business.google.com/", when: "store",
      criteria: ["LBZ-01", "LBZ-03", "LBZ-04", "LBZ-02"], why: "Nguồn chính để Google, Gemini và nhiều trợ lý AI biết địa chỉ, giờ mở cửa, đánh giá của doanh nghiệp có cửa hàng.",
      steps: ["Vào business.google.com, đăng nhập Gmail của doanh nghiệp.", "Tìm tên doanh nghiệp: nếu đã có hồ sơ thì bấm “Xác nhận quyền sở hữu”, chưa có thì tạo mới.", "Tên: ghi đúng tên thương hiệu, không nhồi từ khóa (ví dụ không thêm “… giá rẻ uy tín”).", "Điền địa chỉ, điện thoại, giờ mở cửa, website giống hệt hồ sơ chuẩn bên dưới.", "Xác minh theo cách Google yêu cầu (video, cuộc gọi, thư…).", "Kiểm tra trên Google Maps không có hồ sơ trùng; có thì báo trùng để gộp."] },
    { id: "facebook", name: "Facebook Fanpage", tier: "core", kind: "owned", host: /(^|\.)facebook\.com$|(^|\.)fb\.com$/, url: "https://www.facebook.com/pages/create",
      criteria: ["SOC-01", "SOC-02", "SOC-03"], why: "Kênh khách Việt hay tìm và nhắn tin nhất; AI thường gặp trang này khi tìm hiểu doanh nghiệp.",
      steps: ["Tạo Trang (không dùng trang cá nhân) với tên thương hiệu.", "Mục Giới thiệu: điện thoại, địa chỉ, website, giờ mở cửa giống hồ sơ chuẩn.", "Ảnh đại diện là logo giống website.", "Đặt link Fanpage ở chân trang website (liên kết 2 chiều)."] },
    { id: "zalo", name: "Zalo Official Account", tier: "core", kind: "owned", host: /(^|\.)zalo\.me$|(^|\.)zalo\.vn$/, url: "https://oa.zalo.me/",
      criteria: ["SOC-01", "SOC-02"], why: "Kênh liên hệ phổ biến của khách hàng Việt; xác nhận doanh nghiệp có thật và thông tin liên hệ nhất quán.",
      steps: ["Vào oa.zalo.me, tạo Official Account bằng tài khoản Zalo của doanh nghiệp.", "Chọn loại Doanh nghiệp, gửi giấy tờ xác thực theo hướng dẫn của Zalo.", "Điền thông tin giống hồ sơ chuẩn; gắn link OA trên website."] },
    { id: "registry", name: "Cổng thông tin đăng ký doanh nghiệp quốc gia", tier: "core", kind: "registry", host: /(^|\.)dangkykinhdoanh\.gov\.vn$|(^|\.)masothue\.com$|(^|\.)thuvienphapluat\.vn$/, url: "https://dangkykinhdoanh.gov.vn/",
      criteria: ["ORG-05", "LBZ-02"], why: "Nguồn chính thức để đối chiếu tên pháp lý, mã số thuế, địa chỉ đăng ký. Không cần tạo, chỉ cần tra và lưu link làm bằng chứng.",
      steps: ["Vào dangkykinhdoanh.gov.vn (hoặc trang tra cứu mã số thuế), tìm theo mã số thuế.", "So tên pháp lý, địa chỉ đăng ký với hồ sơ chuẩn.", "Lưu link trang kết quả làm nguồn xác minh."] },
    { id: "youtube", name: "Kênh YouTube", tier: "rec", kind: "owned", host: /(^|\.)youtube\.com$|(^|\.)youtu\.be$/, url: "https://www.youtube.com/create_channel",
      criteria: ["SOC-01", "SOC-02"], why: "Video hướng dẫn, giới thiệu sản phẩm, dịch vụ giúp chứng minh kinh nghiệm thực tế; Google và AI thường trích video khi trả lời câu hỏi cách dùng.",
      steps: ["Tạo kênh mang tên thương hiệu (dùng tài khoản thương hiệu).", "Mô tả kênh: điện thoại, website, địa chỉ giống hồ sơ chuẩn.", "Mỗi video có link về trang sản phẩm/dịch vụ liên quan."] },
    { id: "bing", name: "Bing Places for Business", tier: "rec", kind: "listing", host: /(^|\.)bing\.com$|(^|\.)bingplaces\.com$/, url: "https://www.bingplaces.com/",
      criteria: ["LBZ-02"], why: "Dữ liệu doanh nghiệp của Bing, được Microsoft Copilot dùng; có thể nhập nhanh từ Google Business Profile.",
      steps: ["Vào bingplaces.com, đăng nhập.", "Chọn nhập từ Google Business Profile hoặc tạo mới.", "Kiểm tra lại tên, địa chỉ, điện thoại giống hồ sơ chuẩn."] },
    { id: "apple", name: "Apple Business Connect (Apple Maps)", tier: "ind", kind: "listing", host: /(^|\.)apple\.com$/, url: "https://businessconnect.apple.com/", when: "store",
      criteria: ["LBZ-02"], why: "Thông tin doanh nghiệp trên Apple Maps và Siri cho khách dùng iPhone.",
      steps: ["Vào businessconnect.apple.com, đăng nhập Apple ID.", "Tìm hoặc thêm địa điểm, xác minh.", "Điền thông tin giống hồ sơ chuẩn."] },
    { id: "tiktok", name: "TikTok", tier: "rec", kind: "owned", host: /(^|\.)tiktok\.com$/, url: "https://www.tiktok.com/business/",
      criteria: ["SOC-01", "SOC-02"], why: "Kênh video ngắn khách Việt dùng nhiều; phù hợp video sản phẩm, công việc thực tế.",
      steps: ["Tạo tài khoản doanh nghiệp mang tên thương hiệu.", "Tiểu sử: điện thoại, website giống hồ sơ chuẩn."] },
    { id: "linkedin", name: "LinkedIn Company Page", tier: "ind", kind: "owned", host: /(^|\.)linkedin\.com$/, url: "https://www.linkedin.com/company/setup/new/",
      criteria: ["SOC-01"], why: "Hữu ích nếu bán cho doanh nghiệp, nhà thầu (B2B) hoặc tuyển dụng.",
      steps: ["Tạo Trang công ty từ tài khoản cá nhân của người đại diện.", "Điền website, ngành, quy mô, địa chỉ giống hồ sơ chuẩn."] },
    { id: "trangvang", name: "Trang Vàng Việt Nam", tier: "ind", kind: "listing", group: "Danh bạ doanh nghiệp", host: /(^|\.)trangvangvietnam\.com$/, url: "https://trangvangvietnam.com/",
      criteria: ["LBZ-02", "EXT-01"], why: "Danh bạ doanh nghiệp lâu năm; thêm một nguồn độc lập ghi đúng tên, địa chỉ, điện thoại.",
      steps: ["Tìm doanh nghiệp trên trangvangvietnam.com; nếu đã có, kiểm tra và yêu cầu sửa thông tin sai.", "Nếu chưa có, đăng ký hồ sơ cơ bản; không cần mua gói quảng cáo.", "Thông tin giống hồ sơ chuẩn."] },
    { id: "shopee", name: "Shopee", tier: "ind", kind: "owned", host: /(^|\.)shopee\.vn$/, url: "https://banhang.shopee.vn/", group: "Sàn thương mại điện tử",
      criteria: ["SOC-02"], why: "Chỉ cần nếu bạn bán lẻ online trên Shopee. Tên shop nên giống tên thương hiệu.",
      steps: ["Mở gian hàng tại banhang.shopee.vn mang tên thương hiệu.", "Thông tin shop giống hồ sơ chuẩn."] },
    { id: "lazada", name: "Lazada", tier: "ind", kind: "owned", host: /(^|\.)lazada\.vn$/, url: "https://sellercenter.lazada.vn/", group: "Sàn thương mại điện tử",
      criteria: ["SOC-02"], why: "Chỉ cần nếu bạn bán online trên Lazada. Tên shop nên giống tên thương hiệu.",
      steps: ["Đăng ký tại sellercenter.lazada.vn với tên thương hiệu.", "Thông tin shop giống hồ sơ chuẩn."] },
    { id: "industry", name: "Hiệp hội, danh bạ ngành, đối tác, hãng phân phối", tier: "ind", kind: "earned", host: null, url: "",
      criteria: ["EXT-01"], why: "Được hãng (nếu bạn là đại lý chính hãng), hiệp hội, đối tác thật liệt kê là bằng chứng uy tín mạnh với AI.",
      steps: ["Liệt kê các hãng bạn là đại lý/nhà phân phối; đề nghị hãng đưa tên vào danh sách đại lý trên website của họ.", "Tham gia hiệp hội ngành (nếu có) và đề nghị có trang thành viên.", "Lưu link các trang này làm nguồn xác minh."] },
    { id: "press", name: "Báo chí, bài viết từ nguồn độc lập", tier: "ind", kind: "earned", host: null, url: "",
      criteria: ["EXT-01"], why: "Bài viết thật từ báo, blog ngành nhắc tên doanh nghiệp. Không tự tạo được; chỉ ghi lại khi có.",
      steps: ["Dùng thẻ Nguồn ngoài (Entity & Brand) để tìm nơi đang nhắc tên bạn.", "Lưu link các bài uy tín làm nguồn xác minh; bài ghi sai thông tin thì liên hệ đề nghị sửa."] },
  ];
  var TIER = { core: "Cốt lõi", rec: "Nên có", ind: "Tùy ngành" };
  var KIND = { owned: "Hồ sơ chính chủ", listing: "Bản đồ / danh bạ", registry: "Nguồn chính thức", earned: "Được nhắc đến" };
  function hostOf(u) { try { return new URL(/^https?:/i.test(u) ? u : "https://" + u).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { return ""; } }
  /* Tìm link đã có của từng nền tảng trong sameAs và nguồn xác minh của doanh nghiệp */
  function detect(org, evidences) {
    var urls = ((org && org.same_as) || []).concat((evidences || []).map(function (x) { return x.url; })).filter(Boolean), out = {};
    P.forEach(function (p) { if (!p.host) return; var u = urls.filter(function (x) { return p.host.test(hostOf(x)); })[0]; if (u) out[p.id] = u; });
    return out;
  }
  /* Nền tảng áp dụng cho doanh nghiệp này (không rập khuôn): có cửa hàng thì mới cần bản đồ; chỉ bán online thì bỏ Apple Maps… */
  function applicable(p, ctx) {
    if (p.when === "store" && ctx.kind === "online" && p.id !== "gbp") return false;
    return true;
  }
  /* Thông tin chuẩn để sao chép khi tạo hồ sơ (lấy từ thực thể doanh nghiệp) */
  function napText(org, domain) {
    if (!org) return "";
    function A(re) { var x = (org.attributes || []).filter(function (a) { return re.test((GEO.Algo ? GEO.Algo.stripMarks(a.key) : a.key).toLowerCase()); })[0]; return x ? x.value : ""; }
    var other = A(/ten khac/).split(",")[0] || "";
    return [["Tên", other || org.name], ["Tên pháp lý", org.name], ["Địa chỉ", A(/dia chi/)], ["Điện thoại", A(/dien thoai|sdt/)], ["Giờ mở cửa", A(/gio mo cua/)], ["Website", "https://" + domain + "/"], ["Email", A(/email/)], ["Mô tả", org.description || ""]]
      .filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ": " + x[1]; }).join("\n");
  }
  GEO.Profiles = { LIST: P, TIER: TIER, KIND: KIND, detect: detect, applicable: applicable, napText: napText, hostOf: hostOf };
})();
