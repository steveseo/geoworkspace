GEO INTELLIGENCE WORKSPACE — HƯỚNG DẪN NHANH
Công cụ SEO và GEO chạy trong trình duyệt. Không tài khoản, không máy chủ, dữ liệu nằm trên máy bạn.

1. MỞ ỨNG DỤNG
- Giải nén zip vào thư mục cố định (ví dụ Documents\GEO-Workspace), mở index.html bằng Chrome hoặc Edge.
- Không mở index.html từ bên trong file zip.

2. CÀI TIỆN ÍCH (để ứng dụng tự quét website)
- chrome://extensions › bật Chế độ nhà phát triển › Tải tiện ích đã giải nén › chọn thư mục extension.
- Chi tiết tiện ích › Quyền truy cập trang web: "Trên tất cả các trang web"; bật "Cho phép truy cập vào các URL của tệp".
- F5 trang ứng dụng. Bấm biểu tượng tiện ích › "Kết nối với trang này" (làm một lần; bảng này cũng cho xem trạng thái).
- Đã cài tiện ích bản cũ: vào chrome://extensions bấm Tải lại (↻) ở GEO Workspace Helper, F5 ứng dụng, rồi Kết nối.

3. TRỢ LÝ VẬN HÀNH (bản 0.31.0, khuyên dùng)
- Tổng quan › khung "Trợ lý vận hành" › Cài đặt › bật Trợ lý vận hành › Lưu. Từ đó mỗi lần mở ứng dụng, máy tự: kiểm tra Crawlability,
  quét toàn site, tự kết luận phần chắc chắn, chạy PageSpeed (nếu có API key), tạo/đóng việc Action Plan.
- Nên chọn Kiểu quét "Deep" để máy chấm được cả phần nội dung (Schema, chính sách, tác giả…).
- Máy chưa đủ chắc thì đưa vào "mục cần bạn xem": đọc lý do, bấm Đồng ý hoặc tự chấm khác.
- Giữ tab ứng dụng mở trong lúc Trợ lý vận hành chạy (xem dòng tiến độ ở khung Trợ lý vận hành).

4. DÙNG HẰNG NGÀY
- Entity & Brand › Thiết lập hồ sơ nhanh: thông tin doanh nghiệp (làm một lần).
- GEO Audit › Bắt đầu audit › nhóm Crawlability › Chạy kiểm tra.
- Kiểm tra tự động › Quét toàn site (soát toàn bộ trang) và PageSpeed (tốc độ thực tế).
- Tổng quan › Nên làm tiếp: 5 việc quan trọng nhất, có cách sửa, bấm Tạo việc.
- AI Visibility: thêm câu hỏi, hỏi ChatGPT/Gemini, dán câu trả lời.
- Báo cáo & Excel: xem báo cáo, xuất Excel, TẢI BẢN SAO LƯU định kỳ.
- Nút "Hướng dẫn sử dụng" ở menu trái có tóm tắt các bước.

5. LƯU Ý
- Dữ liệu chỉ ở trình duyệt này. Xóa dữ liệu trình duyệt là mất: hãy tải bản sao lưu (.json).
  Từ bản 0.30.0 file sao lưu gồm cả quyết định ở Trùng ý định, Bản đồ chủ đề, nhóm prompt, trang quan trọng, chữ ký.
  Khóa API (PageSpeed, Gemini) và khóa máy quét KHÔNG nằm trong file: khôi phục trên máy mới thì nhập lại.
- Kết quả kiểm tra tự động ghi "Chưa kiểm chứng thực tế" cho tới khi đo trên website thật.
- Đọc JavaScript (tùy chọn): tiện ích chặn mã đo lường trong cửa sổ quét, không tạo lượt xem ảo.
  Nên bật thêm bộ lọc lưu lượng nội bộ trong GA4.
- Không mua hay trao đổi backlink: vi phạm chính sách spam của Google.

6. TRẠNG THÁI
Pass · Fail · Partial · Unverified (thiếu bằng chứng) · N/A · Not checked.
Cơ sở tiêu chí: Chính thức (tài liệu chính thức) · Khuyến nghị · Giả thuyết (chỉ ghi quan sát).

7. MÁY QUÉT CLOUDFLARE (tùy chọn, thay tiện ích): xem scanner/HUONG-DAN.txt. Từ bản 1.3 bắt buộc đặt khóa ACCESS_KEY;
   ai đang dùng máy quét bản cũ phải dán lại code scanner/worker.js và đặt khóa.
Tài liệu cho người phát triển: HANDOFF.md.
