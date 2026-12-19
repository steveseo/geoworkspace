/* Bộ tiêu chí đi kèm ứng dụng. Ứng dụng không tự tạo tiêu chí.
   Sửa bộ tiêu chí: sửa file này và đổi version; audit cũ giữ bản sao tiêu chí của chính nó. */
window.GEO = window.GEO || {};
GEO.CRITERIA = {
 "version": "geo-criteria-2026-11-16",
 "source": "GEO Entity Framework (35 tiêu chí) + 47 tiêu chí 9 nhóm (44 duyệt 14/11/2026, thêm CRW-08, EEA-05, LNK-06 ngày 16/11/2026)",
 "status_note": "Bộ tiêu chí 10 nhóm (duyệt 14/11/2026, bổ sung 16/11/2026): 35 tiêu chí Entity và 47 tiêu chí cho 9 nhóm còn lại. Cơ sở của từng tiêu chí ghi theo hiểu biết đến giữa năm 2026, nên đối chiếu lại tài liệu gốc khi chấm.",
 "freshness_days": {
  "ENTITY": 90,
  "CRAWL": 30,
  "ACCESS": 30,
  "STRUCT": 30,
  "QUALITY": 30,
  "EEAT": 30,
  "INTENT": 30,
  "SCHEMA": 30,
  "LINK": 30,
  "PERF": 30
 },
 "groups": {
  "CRAWL": [
   {
    "code": "CRW-01",
    "subgroup": "",
    "title": "robots.txt truy cập được (mã 200) và không chặn trang quan trọng",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Search Console (báo cáo robots.txt); trình duyệt",
    "fix": "Bỏ dòng Disallow chặn nhầm",
    "basis": "Google Search Central: robots.txt; RFC 9309",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Nội dung robots.txt + danh sách URL quan trọng",
     "tools": "Search Console (báo cáo robots.txt); trình duyệt"
    }
   },
   {
    "code": "CRW-02",
    "subgroup": "",
    "title": "Trang quan trọng không có noindex hoặc X-Robots-Tag noindex ngoài ý muốn",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Search Console (Kiểm tra URL); Xem nguồn trang",
    "fix": "Gỡ noindex khỏi trang cần xuất hiện",
    "basis": "Google Search Central: chặn lập chỉ mục bằng noindex",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Đoạn HTML thẻ meta robots / header phản hồi",
     "tools": "Search Console (Kiểm tra URL); Xem nguồn trang"
    }
   },
   {
    "code": "CRW-03",
    "subgroup": "",
    "title": "Có sitemap XML hợp lệ, được khai báo, chỉ gồm URL chính tắc trả mã 200",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Search Console (Sơ đồ trang web)",
    "fix": "Tạo/làm sạch sitemap, khai trong robots.txt",
    "basis": "Google Search Central: sitemap",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "URL sitemap + kết quả gửi trong Search Console",
     "tools": "Search Console (Sơ đồ trang web)"
    }
   },
   {
    "code": "CRW-04",
    "subgroup": "",
    "title": "Trang quan trọng trả mã 200, không có chuỗi chuyển hướng nhiều bước",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Search Console (Kiểm tra URL); httpstatus.io",
    "fix": "Chuyển hướng 301 một bước tới URL cuối",
    "basis": "Google Search Central: chuyển hướng và mã trạng thái HTTP",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Mã trạng thái và đường chuyển hướng của từng URL",
     "tools": "Search Console (Kiểm tra URL); httpstatus.io"
    }
   },
   {
    "code": "CRW-05",
    "subgroup": "",
    "title": "robots.txt không chặn bot tìm kiếm của các nền tảng AI muốn xuất hiện (OAI-SearchBot, PerplexityBot, Googlebot, Bingbot)",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Trình duyệt (mở /robots.txt)",
    "fix": "Cho phép bot tìm kiếm của nền tảng mục tiêu",
    "basis": "Tài liệu crawler của OpenAI, Perplexity, Google, Microsoft",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Nội dung robots.txt, đối chiếu tên user-agent",
     "tools": "Trình duyệt (mở /robots.txt)"
    }
   },
   {
    "code": "CRW-06",
    "subgroup": "",
    "title": "Chặn hay cho phép bot huấn luyện (GPTBot, Google-Extended, CCBot…) là quyết định có chủ đích, tách với bot tìm kiếm",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "R",
    "method": "Kiểm tra bằng: Trình duyệt",
    "fix": "Ghi rõ chính sách, chỉnh robots.txt theo chính sách",
    "basis": "Tài liệu OpenAI, Google: Google-Extended không ảnh hưởng Google Search",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Nội dung robots.txt + quyết định đã ghi",
     "tools": "Trình duyệt"
    }
   },
   {
    "code": "CRW-07",
    "subgroup": "",
    "title": "Canonical nhất quán: mỗi nội dung một URL chính tắc, không mâu thuẫn với sitemap và chuyển hướng",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Search Console (Kiểm tra URL)",
    "fix": "Sửa canonical, gộp URL trùng",
    "basis": "Google Search Central: hợp nhất URL trùng lặp",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Thẻ canonical + URL chính tắc Google chọn",
     "tools": "Search Console (Kiểm tra URL)"
    }
   },
   {
    "code": "CRW-08",
    "subgroup": "",
    "title": "Không có tác vụ thủ công (manual action) hoặc vấn đề bảo mật trong Search Console",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Search Console › Bảo mật và tác vụ thủ công",
    "fix": "Làm theo hướng dẫn trong báo cáo, sửa xong gửi yêu cầu xem xét lại",
    "basis": "Google Search Central: báo cáo Tác vụ thủ công, Vấn đề bảo mật",
    "guide": {
     "why": "Trang bị tác vụ thủ công hoặc bị gắn cảnh báo bảo mật có thể bị hạ hạng hoặc gỡ khỏi Google; các nền tảng AI dựa vào kết quả tìm kiếm cũng khó trích dẫn.",
     "where": "Search Console › Bảo mật và tác vụ thủ công (cần quyền xem tài sản). Search Console không cung cấp mục này qua API nên không tự động được.",
     "how": "1) Mở search.google.com/search-console, chọn đúng tài sản (property) của website. 2) Menu trái › Bảo mật và tác vụ thủ công › Tác vụ thủ công: thấy \"Không phát hiện vấn đề nào\" là đạt. 3) Mở tiếp Vấn đề bảo mật, xem tương tự. 4) Sao chép link trang báo cáo, dán vào ô bằng chứng trong ứng dụng rồi chọn Pass (hoặc Fail nếu có vấn đề). Làm lại mỗi tháng; Google cũng gửi email khi có vấn đề.",
     "evidence": "Link trang báo cáo Search Console (hoặc ảnh chụp) và ngày xem",
     "tools": "Search Console › Bảo mật và tác vụ thủ công"
    }
   }
  ],
  "ACCESS": [
   {
    "code": "ACC-01",
    "subgroup": "",
    "title": "Nội dung chính có trong HTML trả về, không chỉ hiện sau khi chạy JavaScript",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "R",
    "method": "Kiểm tra bằng: Xem nguồn trang; Search Console (HTML đã hiển thị)",
    "fix": "Kết xuất phía máy chủ hoặc tạo sẵn HTML cho nội dung chính",
    "basis": "Google hiển thị được JS, nhưng nhiều crawler AI được báo cáo là không chạy JS (chưa có tài liệu chính thức chung)",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "So sánh Xem nguồn trang với trang hiển thị",
     "tools": "Xem nguồn trang; Search Console (HTML đã hiển thị)"
    }
   },
   {
    "code": "ACC-02",
    "subgroup": "",
    "title": "Nội dung chính không bị che bởi popup toàn màn hình, không nằm sau đăng nhập ngoài ý muốn",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Trình duyệt (chế độ di động)",
    "fix": "Thu nhỏ hoặc trì hoãn popup; mở nội dung công khai",
    "basis": "Google Search Central: quảng cáo xen kẽ, hộp thoại gây khó chịu",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Ảnh chụp trang trên di động",
     "tools": "Trình duyệt (chế độ di động)"
    }
   },
   {
    "code": "ACC-03",
    "subgroup": "",
    "title": "Thông tin quan trọng ở dạng chữ, không chỉ trong ảnh hay PDF scan; ảnh có alt mô tả",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Xem nguồn trang; tiện ích kiểm tra alt",
    "fix": "Đưa thông tin ra văn bản HTML, bổ sung alt",
    "basis": "Google Search Central: hình ảnh (văn bản alt)",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Danh sách ảnh/PDF chứa thông tin chính + alt",
     "tools": "Xem nguồn trang; tiện ích kiểm tra alt"
    }
   },
   {
    "code": "ACC-04",
    "subgroup": "",
    "title": "Trang dùng tốt trên di động; nội dung bản di động tương đương bản máy tính",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Lighthouse trong Chrome; trình duyệt (chế độ di động)",
    "fix": "Thiết kế đáp ứng, không cắt nội dung trên di động",
    "basis": "Google Search Central: lập chỉ mục ưu tiên thiết bị di động",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Ảnh chụp di động, so sánh nội dung",
     "tools": "Lighthouse trong Chrome; trình duyệt (chế độ di động)"
    }
   },
   {
    "code": "ACC-05",
    "subgroup": "",
    "title": "Toàn site dùng HTTPS, không lẫn nội dung HTTP",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Trình duyệt; Lighthouse",
    "fix": "Chuyển toàn bộ sang HTTPS, chuyển hướng 301",
    "basis": "Google Search Central: trải nghiệm trang (HTTPS)",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "URL và cảnh báo bảo mật trình duyệt",
     "tools": "Trình duyệt; Lighthouse"
    }
   }
  ],
  "STRUCT": [
   {
    "code": "STR-01",
    "subgroup": "",
    "title": "Mỗi trang có tiêu đề chính rõ (H1) và các tiêu đề con phân cấp theo nội dung",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Tiện ích xem headings; Xem nguồn trang",
    "fix": "Sắp lại tiêu đề theo nội dung",
    "basis": "Thực hành phổ biến; Google nói nhiều H1 không gây lỗi",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Dàn ý tiêu đề của trang",
     "tools": "Tiện ích xem headings; Xem nguồn trang"
    }
   },
   {
    "code": "STR-02",
    "subgroup": "",
    "title": "Thẻ title và meta description riêng cho từng trang, mô tả đúng nội dung",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Xem nguồn trang; Screaming Frog",
    "fix": "Viết lại title, description trùng hoặc thiếu",
    "basis": "Google Search Central: liên kết tiêu đề và đoạn trích",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Title, meta description của các trang chính",
     "tools": "Xem nguồn trang; Screaming Frog"
    }
   },
   {
    "code": "STR-03",
    "subgroup": "",
    "title": "Câu hỏi chính của trang được trả lời trực tiếp ngay đầu phần liên quan",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "H",
    "method": "Kiểm tra bằng: Đọc trang",
    "fix": "Thêm 1–2 câu trả lời trực tiếp trước phần giải thích",
    "basis": "Giả thuyết: câu trả lời đặt sớm dễ được AI trích; chưa có tài liệu chính thức",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Đoạn mở đầu của các trang chính",
     "tools": "Đọc trang"
    }
   },
   {
    "code": "STR-04",
    "subgroup": "",
    "title": "Thông số, so sánh, các bước được trình bày bằng bảng hoặc danh sách",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "R",
    "method": "Kiểm tra bằng: Đọc trang",
    "fix": "Chuyển đoạn văn dày thành bảng hoặc danh sách",
    "basis": "Thực hành phổ biến về khả năng đọc",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Ảnh chụp phần nội dung",
     "tools": "Đọc trang"
    }
   },
   {
    "code": "STR-05",
    "subgroup": "",
    "title": "Mỗi trang tập trung một chủ đề chính, URL dễ đọc, mô tả nội dung",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "V",
    "method": "Kiểm tra bằng: Search Console; Screaming Frog",
    "fix": "Tách trang lẫn nhiều chủ đề, đặt URL dễ đọc",
    "basis": "Google Search Central: cấu trúc URL",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Danh sách URL và chủ đề",
     "tools": "Search Console; Screaming Frog"
    }
   }
  ],
  "ENTITY": [
   {
    "code": "ORG-01",
    "subgroup": "Organization",
    "title": "Có schema Organization (hoặc kiểu con) hợp lệ trên trang chủ/Giới thiệu",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra JSON-LD; đối chiếu trang Giới thiệu/Liên hệ",
    "fix": "Tạo 1 khối Organization chuẩn",
    "guide": {
     "why": "Xác định ai sở hữu, chịu trách nhiệm",
     "where": "Trang chủ, Giới thiệu, footer, đăng ký DN",
     "how": "Kiểm tra JSON-LD; đối chiếu trang Giới thiệu/Liên hệ",
     "evidence": "Đoạn JSON-LD + URL",
     "tools": "Rich Results Test; Schema Markup Validator"
    }
   },
   {
    "code": "ORG-02",
    "subgroup": "Organization",
    "title": "name, logo, url trong schema khớp nội dung hiển thị",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra JSON-LD; đối chiếu trang Giới thiệu/Liên hệ",
    "fix": "Sửa schema theo nội dung thật",
    "guide": {
     "why": "Xác định ai sở hữu, chịu trách nhiệm",
     "where": "Trang chủ, Giới thiệu, footer, đăng ký DN",
     "how": "Kiểm tra JSON-LD; đối chiếu trang Giới thiệu/Liên hệ",
     "evidence": "Ảnh chụp trang + đoạn schema",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "ORG-03",
    "subgroup": "Organization",
    "title": "Organization có @id cố định, các trang tham chiếu cùng @id",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra JSON-LD; đối chiếu trang Giới thiệu/Liên hệ",
    "fix": "Đặt @id dạng https://domain/#organization",
    "guide": {
     "why": "Xác định ai sở hữu, chịu trách nhiệm",
     "where": "Trang chủ, Giới thiệu, footer, đăng ký DN",
     "how": "Kiểm tra JSON-LD; đối chiếu trang Giới thiệu/Liên hệ",
     "evidence": "Giá trị @id",
     "tools": "Schema Markup Validator"
    }
   },
   {
    "code": "ORG-04",
    "subgroup": "Organization",
    "title": "Có trang Giới thiệu và Liên hệ đầy đủ, dễ tìm",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "R",
    "method": "Kiểm tra JSON-LD; đối chiếu trang Giới thiệu/Liên hệ",
    "fix": "Bổ sung trang, liên kết từ menu/footer",
    "guide": {
     "why": "Xác định ai sở hữu, chịu trách nhiệm",
     "where": "Trang chủ, Giới thiệu, footer, đăng ký DN",
     "how": "Kiểm tra JSON-LD; đối chiếu trang Giới thiệu/Liên hệ",
     "evidence": "URL các trang",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "ORG-05",
    "subgroup": "Organization",
    "title": "Tên pháp lý khớp đăng ký doanh nghiệp (nếu công khai)",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra JSON-LD; đối chiếu trang Giới thiệu/Liên hệ",
    "fix": "Thống nhất legalName",
    "guide": {
     "why": "Xác định ai sở hữu, chịu trách nhiệm",
     "where": "Trang chủ, Giới thiệu, footer, đăng ký DN",
     "how": "Kiểm tra JSON-LD; đối chiếu trang Giới thiệu/Liên hệ",
     "evidence": "Thông tin đăng ký + trang web",
     "tools": "Cổng đăng ký doanh nghiệp quốc gia"
    }
   },
   {
    "code": "BRD-01",
    "subgroup": "Brand",
    "title": "Có một tên chuẩn; biến thể khai bằng alternateName",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "R",
    "method": "So sánh các biến thể tên; tìm trùng tên",
    "fix": "Chốt tên chuẩn, khai alternateName",
    "guide": {
     "why": "Tránh nhầm công ty – thương hiệu – sản phẩm",
     "where": "Website, CSDL nhãn hiệu, SERP",
     "how": "So sánh các biến thể tên; tìm trùng tên",
     "evidence": "Danh sách biến thể tên đang dùng",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "BRD-02",
    "subgroup": "Brand",
    "title": "Đã kiểm tra trùng tên với thực thể khác",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "So sánh các biến thể tên; tìm trùng tên",
    "fix": "Thêm mô tả phân biệt (ngành, địa điểm)",
    "guide": {
     "why": "Tránh nhầm công ty – thương hiệu – sản phẩm",
     "where": "Website, CSDL nhãn hiệu, SERP",
     "how": "So sánh các biến thể tên; tìm trùng tên",
     "evidence": "Ảnh chụp kết quả tìm kiếm",
     "tools": "Google Search; Knowledge Graph Search API; WIPO Brand DB"
    }
   },
   {
    "code": "BRD-03",
    "subgroup": "Brand",
    "title": "Brand liên kết với Organization (brand / owns / parentOrganization)",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "R",
    "method": "So sánh các biến thể tên; tìm trùng tên",
    "fix": "Thêm quan hệ bằng @id",
    "guide": {
     "why": "Tránh nhầm công ty – thương hiệu – sản phẩm",
     "where": "Website, CSDL nhãn hiệu, SERP",
     "how": "So sánh các biến thể tên; tìm trùng tên",
     "evidence": "Đoạn schema",
     "tools": "Schema Markup Validator"
    }
   },
   {
    "code": "PRD-01",
    "subgroup": "Product",
    "title": "Trang sản phẩm có Product + Offer hợp lệ",
    "applies_to": "ECOM",
    "priority": "P1",
    "level": "V",
    "method": "Mẫu trang sản phẩm; so sánh schema với nội dung hiển thị",
    "fix": "Sinh schema từ dữ liệu sản phẩm",
    "guide": {
     "why": "Máy hiểu tên, giá, tồn kho, mã định danh",
     "where": "Trang SP, Merchant Center",
     "how": "Mẫu trang sản phẩm; so sánh schema với nội dung hiển thị",
     "evidence": "URL mẫu + kết quả test",
     "tools": "Rich Results Test; Search Console"
    }
   },
   {
    "code": "PRD-02",
    "subgroup": "Product",
    "title": "Giá, tiền tệ, tình trạng hàng trong schema khớp hiển thị",
    "applies_to": "ECOM",
    "priority": "P1",
    "level": "V",
    "method": "Mẫu trang sản phẩm; so sánh schema với nội dung hiển thị",
    "fix": "Đồng bộ nguồn dữ liệu",
    "guide": {
     "why": "Máy hiểu tên, giá, tồn kho, mã định danh",
     "where": "Trang SP, Merchant Center",
     "how": "Mẫu trang sản phẩm; so sánh schema với nội dung hiển thị",
     "evidence": "Bảng so sánh giá hiển thị với giá trong schema",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "PRD-03",
    "subgroup": "Product",
    "title": "Có brand và mã định danh (GTIN/MPN/SKU) khi có",
    "applies_to": "ECOM",
    "priority": "P2",
    "level": "V",
    "method": "Mẫu trang sản phẩm; so sánh schema với nội dung hiển thị",
    "fix": "Bổ sung thuộc tính",
    "guide": {
     "why": "Máy hiểu tên, giá, tồn kho, mã định danh",
     "where": "Trang SP, Merchant Center",
     "how": "Mẫu trang sản phẩm; so sánh schema với nội dung hiển thị",
     "evidence": "Mã định danh",
     "tools": "Schema Markup Validator"
    }
   },
   {
    "code": "PRD-04",
    "subgroup": "Product",
    "title": "Review/rating chỉ đánh dấu khi có thật và hiển thị trên trang",
    "applies_to": "ECOM",
    "priority": "P1",
    "level": "V",
    "method": "Mẫu trang sản phẩm; so sánh schema với nội dung hiển thị",
    "fix": "Gỡ markup review không hợp lệ",
    "guide": {
     "why": "Máy hiểu tên, giá, tồn kho, mã định danh",
     "where": "Trang SP, Merchant Center",
     "how": "Mẫu trang sản phẩm; so sánh schema với nội dung hiển thị",
     "evidence": "Ảnh chụp review + schema",
     "tools": "Rich Results Test"
    }
   },
   {
    "code": "SVC-01",
    "subgroup": "Service",
    "title": "Mỗi dịch vụ chính có trang riêng",
    "applies_to": "SVC",
    "priority": "P1",
    "level": "R",
    "method": "Kiểm tra trang riêng và độ cụ thể",
    "fix": "Tách trang theo dịch vụ",
    "guide": {
     "why": "Làm rõ làm gì, cho ai, ở đâu",
     "where": "Trang dịch vụ",
     "how": "Kiểm tra trang riêng và độ cụ thể",
     "evidence": "Danh sách URL dịch vụ",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "SVC-02",
    "subgroup": "Service",
    "title": "Nêu rõ phạm vi, đối tượng, khu vực phục vụ",
    "applies_to": "SVC",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra trang riêng và độ cụ thể",
    "fix": "Viết lại mô tả cụ thể",
    "guide": {
     "why": "Làm rõ làm gì, cho ai, ở đâu",
     "where": "Trang dịch vụ",
     "how": "Kiểm tra trang riêng và độ cụ thể",
     "evidence": "Trích đoạn nội dung",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "SVC-03",
    "subgroup": "Service",
    "title": "Schema Service (provider, areaServed) khớp nội dung",
    "applies_to": "SVC",
    "priority": "P3",
    "level": "R",
    "method": "Kiểm tra trang riêng và độ cụ thể",
    "fix": "Thêm Service, tham chiếu provider bằng @id",
    "guide": {
     "why": "Làm rõ làm gì, cho ai, ở đâu",
     "where": "Trang dịch vụ",
     "how": "Kiểm tra trang riêng và độ cụ thể",
     "evidence": "Đoạn schema",
     "tools": "Schema Markup Validator"
    }
   },
   {
    "code": "PER-01",
    "subgroup": "Person",
    "title": "Người chủ chốt có trang hồ sơ thật (tên, vai trò, ảnh thật)",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Hồ sơ, jobTitle, worksFor, sameAs",
    "fix": "Tạo trang đội ngũ/hồ sơ",
    "guide": {
     "why": "Thể hiện con người thật phía sau",
     "where": "Trang đội ngũ, LinkedIn",
     "how": "Hồ sơ, jobTitle, worksFor, sameAs",
     "evidence": "URL hồ sơ",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "PER-02",
    "subgroup": "Person",
    "title": "jobTitle/worksFor khớp nguồn ngoài (vd LinkedIn)",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Hồ sơ, jobTitle, worksFor, sameAs",
    "fix": "Đồng bộ chức danh",
    "guide": {
     "why": "Thể hiện con người thật phía sau",
     "where": "Trang đội ngũ, LinkedIn",
     "how": "Hồ sơ, jobTitle, worksFor, sameAs",
     "evidence": "URL hồ sơ ngoài",
     "tools": "Google Search"
    }
   },
   {
    "code": "PER-03",
    "subgroup": "Person",
    "title": "sameAs chỉ trỏ tới hồ sơ chính chủ",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "R",
    "method": "Hồ sơ, jobTitle, worksFor, sameAs",
    "fix": "Gỡ liên kết sai",
    "guide": {
     "why": "Thể hiện con người thật phía sau",
     "where": "Trang đội ngũ, LinkedIn",
     "how": "Hồ sơ, jobTitle, worksFor, sameAs",
     "evidence": "Danh sách sameAs",
     "tools": "Schema Markup Validator"
    }
   },
   {
    "code": "AUT-01",
    "subgroup": "Author",
    "title": "Bài viết có byline tác giả thật",
    "applies_to": "PUB",
    "priority": "P1",
    "level": "R",
    "method": "Byline + author trong Article",
    "fix": "Thay 'admin' bằng tác giả thật",
    "guide": {
     "why": "Minh bạch nguồn gốc nội dung",
     "where": "Blog, tin tức",
     "how": "Byline + author trong Article",
     "evidence": "Mẫu 5 bài",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "AUT-02",
    "subgroup": "Author",
    "title": "author (name, url) trong Article khớp byline",
    "applies_to": "PUB",
    "priority": "P2",
    "level": "V",
    "method": "Byline + author trong Article",
    "fix": "Sửa schema",
    "guide": {
     "why": "Minh bạch nguồn gốc nội dung",
     "where": "Blog, tin tức",
     "how": "Byline + author trong Article",
     "evidence": "Đoạn schema",
     "tools": "Rich Results Test"
    }
   },
   {
    "code": "AUT-03",
    "subgroup": "Author",
    "title": "Có trang tác giả nêu chuyên môn, liên kết bài viết",
    "applies_to": "PUB",
    "priority": "P2",
    "level": "R",
    "method": "Byline + author trong Article",
    "fix": "Tạo trang tác giả",
    "guide": {
     "why": "Minh bạch nguồn gốc nội dung",
     "where": "Blog, tin tức",
     "how": "Byline + author trong Article",
     "evidence": "URL trang tác giả",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "LOC-01",
    "subgroup": "Location",
    "title": "Địa chỉ viết nhất quán trên toàn site",
    "applies_to": "LOCAL",
    "priority": "P1",
    "level": "R",
    "method": "Đối chiếu địa chỉ mọi vị trí",
    "fix": "Chuẩn hóa 1 định dạng",
    "guide": {
     "why": "Xác định ở đâu, phục vụ đâu",
     "where": "Trang liên hệ, Maps",
     "how": "Đối chiếu địa chỉ mọi vị trí",
     "evidence": "Bảng địa chỉ ở từng vị trí",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "LOC-02",
    "subgroup": "Location",
    "title": "Phân biệt địa chỉ trụ sở và khu vực phục vụ (areaServed)",
    "applies_to": "LOCAL",
    "priority": "P2",
    "level": "R",
    "method": "Đối chiếu địa chỉ mọi vị trí",
    "fix": "Khai rõ areaServed",
    "guide": {
     "why": "Xác định ở đâu, phục vụ đâu",
     "where": "Trang liên hệ, Maps",
     "how": "Đối chiếu địa chỉ mọi vị trí",
     "evidence": "Trích đoạn + schema",
     "tools": "Schema Markup Validator"
    }
   },
   {
    "code": "LBZ-01",
    "subgroup": "LocalBusiness",
    "title": "Google Business Profile đã xác minh",
    "applies_to": "LOCAL",
    "priority": "P1",
    "level": "V",
    "method": "Đối chiếu NAP web–GBP–danh bạ",
    "fix": "Xác minh hồ sơ",
    "guide": {
     "why": "Tìm kiếm địa phương, Maps",
     "where": "GBP, Bing Places, danh bạ",
     "how": "Đối chiếu NAP web–GBP–danh bạ",
     "evidence": "Ảnh chụp trạng thái",
     "tools": "Google Business Profile"
    }
   },
   {
    "code": "LBZ-02",
    "subgroup": "LocalBusiness",
    "title": "NAP khớp giữa web, GBP, Bing Places, danh bạ",
    "applies_to": "LOCAL",
    "priority": "P1",
    "level": "R",
    "method": "Đối chiếu NAP web–GBP–danh bạ",
    "fix": "Đồng bộ NAP",
    "guide": {
     "why": "Tìm kiếm địa phương, Maps",
     "where": "GBP, Bing Places, danh bạ",
     "how": "Đối chiếu NAP web–GBP–danh bạ",
     "evidence": "Bảng so sánh NAP",
     "tools": "Kiểm tra thủ công; Bing Places"
    }
   },
   {
    "code": "LBZ-03",
    "subgroup": "LocalBusiness",
    "title": "Không có hồ sơ trùng lặp trên Maps",
    "applies_to": "LOCAL",
    "priority": "P1",
    "level": "V",
    "method": "Đối chiếu NAP web–GBP–danh bạ",
    "fix": "Gộp/báo cáo hồ sơ trùng",
    "guide": {
     "why": "Tìm kiếm địa phương, Maps",
     "where": "GBP, Bing Places, danh bạ",
     "how": "Đối chiếu NAP web–GBP–danh bạ",
     "evidence": "Ảnh chụp kết quả Maps",
     "tools": "Google Maps"
    }
   },
   {
    "code": "LBZ-04",
    "subgroup": "LocalBusiness",
    "title": "Tên GBP không nhồi từ khóa",
    "applies_to": "LOCAL",
    "priority": "P1",
    "level": "V",
    "method": "Đối chiếu NAP web–GBP–danh bạ",
    "fix": "Sửa theo hướng dẫn GBP",
    "guide": {
     "why": "Tìm kiếm địa phương, Maps",
     "where": "GBP, Bing Places, danh bạ",
     "how": "Đối chiếu NAP web–GBP–danh bạ",
     "evidence": "Tên GBP",
     "tools": "Google Business Profile"
    }
   },
   {
    "code": "SOC-01",
    "subgroup": "Social Profiles",
    "title": "sameAs chỉ gồm tài khoản chính chủ còn hoạt động",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Liệt kê, kiểm tra hoạt động và khớp thông tin",
    "fix": "Gỡ tài khoản bỏ hoang",
    "guide": {
     "why": "Nối các danh tính thành 1 thực thể",
     "where": "Footer, schema, nền tảng",
     "how": "Liệt kê, kiểm tra hoạt động và khớp thông tin",
     "evidence": "Bảng URL + ngày đăng gần nhất",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "SOC-02",
    "subgroup": "Social Profiles",
    "title": "Tên, logo, mô tả nhất quán trên các nền tảng",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Liệt kê, kiểm tra hoạt động và khớp thông tin",
    "fix": "Đồng bộ thông tin",
    "guide": {
     "why": "Nối các danh tính thành 1 thực thể",
     "where": "Footer, schema, nền tảng",
     "how": "Liệt kê, kiểm tra hoạt động và khớp thông tin",
     "evidence": "Ảnh chụp từng hồ sơ",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "SOC-03",
    "subgroup": "Social Profiles",
    "title": "Liên kết 2 chiều website ↔ mạng xã hội",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "R",
    "method": "Liệt kê, kiểm tra hoạt động và khớp thông tin",
    "fix": "Thêm liên kết thiếu",
    "guide": {
     "why": "Nối các danh tính thành 1 thực thể",
     "where": "Footer, schema, nền tảng",
     "how": "Liệt kê, kiểm tra hoạt động và khớp thông tin",
     "evidence": "URL",
     "tools": "Kiểm tra thủ công"
    }
   },
   {
    "code": "REL-01",
    "subgroup": "Entity Relationships",
    "title": "Các trang tham chiếu thực thể bằng @id, không tạo bản sao",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra @id và tham chiếu chéo",
    "fix": "Định nghĩa 1 lần, tham chiếu nhiều lần",
    "guide": {
     "why": "Đồ thị nhất quán thay vì khối rời",
     "where": "JSON-LD toàn site",
     "how": "Kiểm tra @id và tham chiếu chéo",
     "evidence": "Danh sách @id trên toàn site",
     "tools": "Crawler (Screaming Frog)"
    }
   },
   {
    "code": "REL-02",
    "subgroup": "Entity Relationships",
    "title": "Không có quan hệ mâu thuẫn (founder, parentOrganization…)",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra @id và tham chiếu chéo",
    "fix": "Sửa quan hệ sai",
    "guide": {
     "why": "Đồ thị nhất quán thay vì khối rời",
     "where": "JSON-LD toàn site",
     "how": "Kiểm tra @id và tham chiếu chéo",
     "evidence": "Sơ đồ quan hệ",
     "tools": "Schema Markup Validator"
    }
   },
   {
    "code": "EXT-01",
    "subgroup": "External Validation",
    "title": "Có nhắc đến từ nguồn độc lập uy tín",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "",
    "fix": "Xây dựng PR/quan hệ báo chí thật",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "URL bài viết bên ngoài",
     "tools": "Google Search"
    }
   },
   {
    "code": "EXT-02",
    "subgroup": "External Validation",
    "title": "Có mục Wikidata/Knowledge Panel nếu đủ tiêu chí độ nổi bật",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "H",
    "method": "",
    "fix": "Không tạo mục chỉ để SEO",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "QID / MID",
     "tools": "Wikidata; Knowledge Graph Search API"
    }
   },
   {
    "code": "AIM-01",
    "subgroup": "AI Misinterpretation",
    "title": "Ghi lại cách trợ lý AI mô tả thương hiệu và các sai lệch",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "H",
    "method": "",
    "fix": "Sửa nguồn gốc thông tin sai trên web",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Ảnh chụp câu trả lời + ngày kiểm tra + câu hỏi",
     "tools": "ChatGPT, Gemini, Perplexity"
    }
   }
  ],
  "QUALITY": [
   {
    "code": "QLT-01",
    "subgroup": "",
    "title": "Nội dung hữu ích, nguyên bản, viết cho người đọc; không sao chép, không sản xuất hàng loạt để lấy thứ hạng",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Đọc trang; công cụ kiểm tra trùng lặp",
    "fix": "Viết lại hoặc gộp trang mỏng, trùng lặp",
    "basis": "Google Search Central: nội dung hữu ích, đáng tin cậy, ưu tiên con người; chính sách spam",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Mẫu trang và nhận xét đánh giá",
     "tools": "Đọc trang; công cụ kiểm tra trùng lặp"
    }
   },
   {
    "code": "QLT-02",
    "subgroup": "",
    "title": "Số liệu, tuyên bố quan trọng có nguồn trích dẫn kiểm chứng được",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Đọc trang",
    "fix": "Bổ sung nguồn hoặc bỏ tuyên bố không kiểm chứng được",
    "basis": "Thực hành về độ tin cậy nội dung",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Danh sách tuyên bố + nguồn",
     "tools": "Đọc trang"
    }
   },
   {
    "code": "QLT-03",
    "subgroup": "",
    "title": "Ngày đăng hoặc ngày cập nhật hiển thị đúng, khớp dữ liệu cấu trúc nếu có",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Xem nguồn trang; Rich Results Test",
    "fix": "Hiển thị ngày rõ, chỉ đổi ngày khi cập nhật thật",
    "basis": "Google Search Central: ngày tháng trong kết quả tìm kiếm",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Ngày hiển thị + datePublished/dateModified",
     "tools": "Xem nguồn trang; Rich Results Test"
    }
   },
   {
    "code": "QLT-04",
    "subgroup": "",
    "title": "Thông tin sản phẩm, dịch vụ (giá, thông số, điều kiện) đầy đủ, nhất quán giữa các trang",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Đọc trang",
    "fix": "Thống nhất một nguồn thông tin, cập nhật đồng bộ",
    "basis": "Thực hành; thông tin mâu thuẫn dễ bị AI mô tả sai",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Đối chiếu thông tin trên các trang",
     "tools": "Đọc trang"
    }
   },
   {
    "code": "QLT-05",
    "subgroup": "",
    "title": "Có dữ liệu hoặc nội dung riêng (số liệu, nghiên cứu, case study) không có ở nơi khác",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "H",
    "method": "Kiểm tra bằng: Đọc trang",
    "fix": "Công bố dữ liệu riêng có nguồn rõ",
    "basis": "Giả thuyết: nội dung độc nhất dễ được trích dẫn hơn",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Danh sách nội dung riêng",
     "tools": "Đọc trang"
    }
   }
  ],
  "EEAT": [
   {
    "code": "EEA-01",
    "subgroup": "",
    "title": "Chính sách (bảo hành, đổi trả, giao hàng, bảo mật) công khai, dễ tìm",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Đọc trang",
    "fix": "Tạo, liên kết các trang chính sách từ footer",
    "basis": "Hướng dẫn đánh giá chất lượng của Google (trang tin cậy); không phải tín hiệu xếp hạng trực tiếp",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "URL các trang chính sách",
     "tools": "Đọc trang"
    }
   },
   {
    "code": "EEA-02",
    "subgroup": "",
    "title": "Nội dung thể hiện kinh nghiệm thực tế (ảnh thật, dự án đã làm, quy trình thật)",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Đọc trang",
    "fix": "Bổ sung ảnh thật, case study có số liệu",
    "basis": "Google: E-E-A-T (kinh nghiệm) trong hướng dẫn nội dung hữu ích",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Ví dụ trang có bằng chứng kinh nghiệm",
     "tools": "Đọc trang"
    }
   },
   {
    "code": "EEA-03",
    "subgroup": "",
    "title": "Nội dung YMYL (sức khỏe, tài chính, pháp lý, an toàn) có người chuyên môn viết hoặc duyệt",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Đọc trang",
    "fix": "Ghi người duyệt chuyên môn; nếu không áp dụng chọn N/A",
    "basis": "Hướng dẫn đánh giá chất lượng của Google về YMYL",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Tên, chuyên môn người duyệt",
     "tools": "Đọc trang"
    }
   },
   {
    "code": "EEA-04",
    "subgroup": "",
    "title": "Giải thưởng, chứng nhận, đối tác được nêu đều có bằng chứng kiểm chứng được",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Đọc trang; trang của tổ chức cấp",
    "fix": "Gắn link nguồn hoặc gỡ tuyên bố",
    "basis": "Thực hành về độ tin cậy; tránh tuyên bố không kiểm chứng",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Danh sách tuyên bố + link nguồn",
     "tools": "Đọc trang; trang của tổ chức cấp"
    }
   },
   {
    "code": "EEA-05",
    "subgroup": "",
    "title": "Tìm tên thương hiệu trên Google không ra kết quả tiêu cực nổi bật; gợi ý tìm kiếm không tiêu cực",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Google (cửa sổ ẩn danh)",
    "fix": "Phản hồi đánh giá xấu, sửa nguyên nhân, xây nội dung tích cực có thật; báo cáo nội dung vi phạm cho nền tảng",
    "basis": "Thực hành quản lý danh tiếng; AI tổng hợp từ chính các kết quả này",
    "guide": {
     "why": "",
     "where": "",
     "how": "Mở cửa sổ ẩn danh, tìm tên thương hiệu và “tên thương hiệu + lừa đảo / review”; xem trang 1 và gợi ý tìm kiếm.",
     "evidence": "Ảnh chụp trang kết quả và gợi ý tìm kiếm, ngày xem",
     "tools": "Google (cửa sổ ẩn danh)"
    }
   }
  ],
  "INTENT": [
   {
    "code": "INT-01",
    "subgroup": "",
    "title": "Mỗi nhóm câu hỏi, từ khóa quan trọng có một trang đáp ứng đúng ý định",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "R",
    "method": "Kiểm tra bằng: Search Console (Hiệu suất); danh sách prompt ở AI Visibility",
    "fix": "Tạo hoặc sửa trang cho nhóm truy vấn chưa có trang",
    "basis": "Thực hành SEO về ý định tìm kiếm",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Bảng ánh xạ truy vấn/prompt → trang",
     "tools": "Search Console (Hiệu suất); danh sách prompt ở AI Visibility"
    }
   },
   {
    "code": "INT-02",
    "subgroup": "",
    "title": "Có nội dung trả lời các câu hỏi thường gặp thật của khách",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Hộp thư, tổng đài, Search Console",
    "fix": "Viết nội dung trả lời câu hỏi thật",
    "basis": "Thực hành; Google đã giới hạn rich result FAQ, nhưng nội dung hỏi đáp vẫn hữu ích",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Danh sách câu hỏi thật + trang trả lời",
     "tools": "Hộp thư, tổng đài, Search Console"
    }
   },
   {
    "code": "INT-03",
    "subgroup": "",
    "title": "Có nội dung giúp khách lựa chọn, so sánh cho truy vấn cân nhắc mua",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "H",
    "method": "Kiểm tra bằng: Đọc trang; câu trả lời AI đã ghi",
    "fix": "Viết hướng dẫn chọn khách quan",
    "basis": "Giả thuyết: AI hay trả lời câu hỏi so sánh bằng nguồn có nội dung so sánh",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Trang so sánh, hướng dẫn chọn",
     "tools": "Đọc trang; câu trả lời AI đã ghi"
    }
   },
   {
    "code": "INT-04",
    "subgroup": "",
    "title": "Có trang theo khu vực cho truy vấn địa phương (nếu thật sự có cơ sở hoặc phục vụ khu vực đó)",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Đọc trang",
    "fix": "Tạo trang khu vực có nội dung thật, không nhân bản",
    "basis": "Thực hành SEO địa phương; Google cấm trang cửa ngõ (doorway)",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Danh sách khu vực phục vụ + trang",
     "tools": "Đọc trang"
    }
   }
  ],
  "SCHEMA": [
   {
    "code": "SD-01",
    "subgroup": "",
    "title": "JSON-LD trên các trang chính hợp lệ, không có lỗi",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Rich Results Test; Schema Markup Validator",
    "fix": "Sửa lỗi cú pháp, thuộc tính bắt buộc",
    "basis": "Google Search Central: dữ liệu có cấu trúc",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Kết quả kiểm tra từng loại trang",
     "tools": "Rich Results Test; Schema Markup Validator"
    }
   },
   {
    "code": "SD-02",
    "subgroup": "",
    "title": "Dữ liệu cấu trúc khớp nội dung hiển thị, không đánh dấu nội dung ẩn hoặc sai",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Rich Results Test; Xem nguồn trang",
    "fix": "Sửa giá trị lệch, bỏ đánh dấu nội dung không hiển thị",
    "basis": "Google Search Central: nguyên tắc chung về dữ liệu có cấu trúc",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Đối chiếu JSON-LD với nội dung trang",
     "tools": "Rich Results Test; Xem nguồn trang"
    }
   },
   {
    "code": "SD-03",
    "subgroup": "",
    "title": "Mỗi loại trang dùng kiểu schema phù hợp (Article, Product, LocalBusiness, Service…)",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Schema Markup Validator",
    "fix": "Bổ sung kiểu schema còn thiếu",
    "basis": "Google Search Central: danh sách tính năng dữ liệu có cấu trúc; schema.org",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Bảng loại trang → kiểu schema",
     "tools": "Schema Markup Validator"
    }
   },
   {
    "code": "SD-04",
    "subgroup": "",
    "title": "Trang có cấp bậc dùng BreadcrumbList khớp breadcrumb hiển thị",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "V",
    "method": "Kiểm tra bằng: Rich Results Test",
    "fix": "Thêm BreadcrumbList",
    "basis": "Google Search Central: dữ liệu có cấu trúc breadcrumb",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Đoạn JSON-LD breadcrumb",
     "tools": "Rich Results Test"
    }
   },
   {
    "code": "SD-05",
    "subgroup": "",
    "title": "Dữ liệu cấu trúc giúp nền tảng AI hiểu và trích dẫn trang",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "H",
    "method": "Kiểm tra bằng: AI Visibility trong ứng dụng",
    "fix": "Chỉ ghi quan sát; không kết luận nhân quả",
    "basis": "Giả thuyết; Google nói không cần đánh dấu đặc biệt cho tính năng AI",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Câu trả lời AI trước, sau khi sửa (chỉ quan sát)",
     "tools": "AI Visibility trong ứng dụng"
    }
   }
  ],
  "LINK": [
   {
    "code": "LNK-01",
    "subgroup": "",
    "title": "Trang quan trọng được liên kết từ trang khác trong site (không có trang mồ côi)",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Search Console (Liên kết); Screaming Frog",
    "fix": "Thêm liên kết từ menu, danh mục, bài liên quan",
    "basis": "Google Search Central: liên kết giúp Google tìm trang",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Danh sách trang + số liên kết nội bộ trỏ tới",
     "tools": "Search Console (Liên kết); Screaming Frog"
    }
   },
   {
    "code": "LNK-02",
    "subgroup": "",
    "title": "Văn bản liên kết (anchor) mô tả nội dung trang đích",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Screaming Frog",
    "fix": "Thay \"xem thêm\", \"tại đây\" bằng chữ mô tả",
    "basis": "Google Search Central: thực hành tốt về liên kết",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Mẫu anchor text",
     "tools": "Screaming Frog"
    }
   },
   {
    "code": "LNK-03",
    "subgroup": "",
    "title": "Liên kết là thẻ <a href> thu thập được, không chỉ dùng sự kiện JavaScript",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Xem nguồn trang",
    "fix": "Đổi sang thẻ a có href",
    "basis": "Google Search Central: làm cho liên kết có thể thu thập dữ liệu",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Đoạn HTML liên kết menu, phân trang",
     "tools": "Xem nguồn trang"
    }
   },
   {
    "code": "LNK-04",
    "subgroup": "",
    "title": "Không có liên kết nội bộ hỏng (404) hoặc trỏ qua chuyển hướng không cần thiết",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "R",
    "method": "Kiểm tra bằng: Screaming Frog; Search Console",
    "fix": "Sửa hoặc gỡ liên kết lỗi",
    "basis": "Thực hành bảo trì site",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Danh sách liên kết lỗi",
     "tools": "Screaming Frog; Search Console"
    }
   },
   {
    "code": "LNK-05",
    "subgroup": "",
    "title": "Menu, breadcrumb, trang danh mục phản ánh cấu trúc chủ đề",
    "applies_to": "ALL",
    "priority": "P3",
    "level": "R",
    "method": "Kiểm tra bằng: Đọc trang",
    "fix": "Sắp lại menu theo nhóm chủ đề",
    "basis": "Thực hành về kiến trúc thông tin",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Sơ đồ menu, danh mục",
     "tools": "Đọc trang"
    }
   },
   {
    "code": "LNK-06",
    "subgroup": "",
    "title": "Liên kết quảng cáo, tiếp thị liên kết (affiliate), tài trợ gắn rel=\"sponsored\" hoặc rel=\"nofollow\"",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: Quét toàn site (khai báo tên miền đối tác ở Bổ sung dữ liệu); Xem nguồn trang",
    "fix": "Thêm rel=\"sponsored\" (hoặc nofollow) cho liên kết trả tiền, affiliate",
    "basis": "Google Search Central: chính sách spam (liên kết), gắn nhãn liên kết ra ngoài",
    "guide": {
     "why": "",
     "where": "",
     "how": "Khai báo tên miền đối tác ở GEO Audit › Crawlability › Tùy chọn nâng cao › Bổ sung dữ liệu, rồi Chạy kiểm tra hoặc Quét toàn site.",
     "evidence": "Danh sách liên kết tới đối tác và thuộc tính rel",
     "tools": "Quét toàn site (khai báo tên miền đối tác ở Bổ sung dữ liệu); Xem nguồn trang"
    }
   }
  ],
  "PERF": [
   {
    "code": "PRF-01",
    "subgroup": "",
    "title": "LCP ở mức Tốt (≤ 2,5 giây, dữ liệu thực tế phân vị 75)",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: PageSpeed Insights; Search Console (Chỉ số Web cốt lõi)",
    "fix": "Tối ưu ảnh chính, máy chủ, tài nguyên chặn hiển thị",
    "basis": "web.dev / Google Search Central: Core Web Vitals",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Báo cáo dữ liệu thực tế (nếu có)",
     "tools": "PageSpeed Insights; Search Console (Chỉ số Web cốt lõi)"
    }
   },
   {
    "code": "PRF-02",
    "subgroup": "",
    "title": "INP ở mức Tốt (≤ 200 ms, dữ liệu thực tế)",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: PageSpeed Insights; Search Console",
    "fix": "Giảm JavaScript nặng, chia nhỏ tác vụ",
    "basis": "web.dev / Google Search Central: Core Web Vitals",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Báo cáo dữ liệu thực tế",
     "tools": "PageSpeed Insights; Search Console"
    }
   },
   {
    "code": "PRF-03",
    "subgroup": "",
    "title": "CLS ở mức Tốt (≤ 0,1, dữ liệu thực tế)",
    "applies_to": "ALL",
    "priority": "P2",
    "level": "V",
    "method": "Kiểm tra bằng: PageSpeed Insights; Search Console",
    "fix": "Đặt kích thước ảnh, chừa chỗ cho quảng cáo",
    "basis": "web.dev / Google Search Central: Core Web Vitals",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Báo cáo dữ liệu thực tế",
     "tools": "PageSpeed Insights; Search Console"
    }
   },
   {
    "code": "PRF-04",
    "subgroup": "",
    "title": "Máy chủ phản hồi ổn định, không có lỗi 5xx hoặc quá tải khi bot truy cập",
    "applies_to": "ALL",
    "priority": "P1",
    "level": "V",
    "method": "Kiểm tra bằng: Search Console (Cài đặt › Thống kê thu thập dữ liệu)",
    "fix": "Nâng cấp máy chủ, sửa lỗi, dùng bộ nhớ đệm",
    "basis": "Google Search Central: số liệu thống kê thu thập dữ liệu; mã 5xx",
    "guide": {
     "why": "",
     "where": "",
     "how": "",
     "evidence": "Báo cáo Thống kê thu thập dữ liệu",
     "tools": "Search Console (Cài đặt › Thống kê thu thập dữ liệu)"
    }
   }
  ]
 }
};
