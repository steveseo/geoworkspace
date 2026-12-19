/* Tên ngắn dễ đọc cho tiêu chí (chỉ để hiển thị, 17/11/2026).
   Không thay tiêu đề gốc trong bộ tiêu chí; tiêu đề đầy đủ vẫn hiện bên dưới và trong ngăn chi tiết. */
window.GEO = window.GEO || {};
GEO.SHORT = {
  "CRW-01": "robots.txt hoạt động đúng", "CRW-02": "Không chặn lập chỉ mục nhầm", "CRW-03": "Sitemap XML chuẩn", "CRW-04": "Trang trả 200, ít chuyển hướng",
  "CRW-05": "Cho bot tìm kiếm AI vào", "CRW-06": "Quyết định về bot huấn luyện AI", "CRW-07": "Canonical nhất quán", "CRW-08": "Không bị phạt hoặc lỗi bảo mật",
  "ACC-01": "Nội dung có sẵn trong HTML", "ACC-02": "Không bị popup che nội dung", "ACC-03": "Thông tin ở dạng chữ, ảnh có alt", "ACC-04": "Dùng tốt trên di động", "ACC-05": "Toàn site HTTPS",
  "STR-01": "Tiêu đề H1, H2 rõ ràng", "STR-02": "Title và mô tả riêng từng trang", "STR-03": "Trả lời thẳng ngay đầu", "STR-04": "Dùng bảng, danh sách", "STR-05": "Một chủ đề, URL dễ đọc",
  "ORG-01": "Có schema Organization", "ORG-02": "Tên, logo, URL khớp hiển thị", "ORG-03": "@id doanh nghiệp cố định", "ORG-04": "Có trang Giới thiệu, Liên hệ", "ORG-05": "Tên pháp lý khớp đăng ký",
  "BRD-01": "Một tên thương hiệu chuẩn", "BRD-02": "Đã kiểm tra trùng tên", "BRD-03": "Thương hiệu gắn với doanh nghiệp",
  "PRD-01": "Schema sản phẩm hợp lệ", "PRD-02": "Giá, tồn kho khớp hiển thị", "PRD-03": "Có thương hiệu, mã sản phẩm", "PRD-04": "Đánh giá sao là thật",
  "SVC-01": "Mỗi dịch vụ một trang", "SVC-02": "Rõ phạm vi, khu vực phục vụ", "SVC-03": "Schema dịch vụ khớp nội dung",
  "PER-01": "Người chủ chốt có hồ sơ thật", "PER-02": "Chức danh khớp nguồn ngoài", "PER-03": "sameAs đúng hồ sơ chính chủ",
  "AUT-01": "Bài viết ghi tên tác giả", "AUT-02": "Schema tác giả khớp byline", "AUT-03": "Có trang giới thiệu tác giả",
  "LOC-01": "Địa chỉ thống nhất", "LOC-02": "Tách trụ sở và khu vực phục vụ",
  "LBZ-01": "Google Business đã xác minh", "LBZ-02": "Tên, địa chỉ, SĐT khớp mọi nơi", "LBZ-03": "Không trùng hồ sơ trên Maps", "LBZ-04": "Tên Google Business không nhồi từ khóa",
  "SOC-01": "sameAs gồm tài khoản chính chủ", "SOC-02": "Mạng xã hội nhất quán", "SOC-03": "Liên kết 2 chiều web ↔ MXH",
  "REL-01": "Tham chiếu bằng @id", "REL-02": "Không có quan hệ mâu thuẫn",
  "EXT-01": "Được nguồn độc lập nhắc đến", "EXT-02": "Có Wikidata / Knowledge Panel", "AIM-01": "Ghi lại AI mô tả thương hiệu",
  "QLT-01": "Nội dung hữu ích, nguyên bản", "QLT-02": "Số liệu có nguồn", "QLT-03": "Ngày đăng, cập nhật đúng", "QLT-04": "Thông tin sản phẩm đầy đủ, nhất quán", "QLT-05": "Có dữ liệu riêng, độc quyền",
  "EEA-01": "Chính sách công khai", "EEA-02": "Thể hiện kinh nghiệm thật", "EEA-03": "Nội dung nhạy cảm có chuyên gia", "EEA-04": "Chứng nhận có bằng chứng", "EEA-05": "Không có tin tiêu cực nổi bật",
  "INT-01": "Mỗi nhóm từ khóa có trang phù hợp", "INT-02": "Có hỏi đáp thật của khách", "INT-03": "Có nội dung so sánh, chọn mua", "INT-04": "Có trang theo khu vực",
  "SD-01": "JSON-LD không lỗi", "SD-02": "Schema khớp nội dung", "SD-03": "Đúng loại schema cho từng trang", "SD-04": "Có Breadcrumb schema", "SD-05": "Schema giúp AI trích dẫn",
  "LNK-01": "Không có trang mồ côi", "LNK-02": "Chữ liên kết rõ nghĩa", "LNK-03": "Liên kết dạng thẻ a chuẩn", "LNK-04": "Không có link hỏng", "LNK-05": "Menu phản ánh cấu trúc", "LNK-06": "Link quảng cáo gắn rel đúng",
  "PRF-01": "Tốc độ tải (LCP)", "PRF-02": "Độ phản hồi (INP)", "PRF-03": "Ổn định bố cục (CLS)", "PRF-04": "Máy chủ ổn định"
};
GEO.short = function (c) { return (c && GEO.SHORT[c.code]) || (c && c.title) || ""; };
