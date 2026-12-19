# Làm gọn giao diện Audit website

Ngày 12/12/2026. Người dùng đã duyệt cả 7 mục.

| # | Bỏ hoặc gộp | Cách làm |
|---|---|---|
| 1 | Bằng chứng CRW liệt kê lại danh sách URL đã có ở khối "Kết quả kiểm tra tự động" | Trong ngăn tiêu chí CRW-01 đến 07, bảng "URL bị ảnh hưởng" của bằng chứng ẩn đi. Vẫn hiện số URL và ghi "xem danh sách ở trên". |
| 2 | Có 2 nút "Chạy lại" và "Quét lại N trang lỗi" | Chỉ giữ **"Quét lại N trang lỗi"**. "Chạy lại" chỉ còn hiện khi tiêu chí không có URL lỗi (lỗi ở robots.txt hoặc sitemap). |
| 3 | Thanh "Tiến độ kiểm tra" lặp với ô "Đã chấm" | Bỏ thanh. Tiêu đề "Tiến độ kiểm tra" giữ ở bên trái, các nút nằm bên phải. |
| 4 | Dòng phụ "Pass / Partial / Fail" | Thay bằng số tiêu chí P1 thuộc trạng thái đó, ví dụ "2 tiêu chí P1". Không có thì để trống. |
| 5 | Cụm nút lọc "Tất cả / Chưa kiểm tra / Cần xử lý" | Bỏ. Bấm vào ô số để lọc, bấm lại để bỏ lọc; ô đang lọc có viền màu chính. Giữ một nút bật/tắt **"Theo tác động"**. |
| 6 | Nút "Tùy chọn" trùng với mục "Tùy chọn nâng cao" | Bỏ nút "Tùy chọn" |
| 7 | Hai đường vào quét | Ngăn "Kiểm tra tự động" bỏ tab "Quét toàn site", chỉ còn PageSpeed và Phân tích AI. Cài đặt quét (kiểu quét, phạm vi, sitemap khác, nguồn tải) mở bằng nút **"Cài đặt quét"** trong mục "Tùy chọn nâng cao" của thẻ quét. Ô tốc độ chỉ còn ở thẻ quét; ô tốc độ trong ngăn cài đặt bị bỏ. |

## Cập nhật 16/12/2026: đưa lại tab Quét toàn site
- Theo yêu cầu người dùng, khung Kiểm tra tự động có lại 3 tab: **Quét toàn site** (Cài đặt quét), PageSpeed Insights, Phân tích AI. Thay cho mục (7) ở trên. 'Cài đặt quét' vẫn mở được từ Tùy chọn nâng cao và thẻ quét.

## Cập nhật 17/12/2026: Tổng hợp gợi ý nhanh hơn
- Bấm nút: đổi ngay thành 'Đang tổng hợp…' (khóa nút) rồi mới tính, để giao diện không đứng.
- Kết quả được nhớ theo lần quét (thời điểm quét, số trang, trạng thái, audit, số thực thể/prompt/lần chạy AI). Bấm lại khi chưa quét mới → hiện ngay, chỉ tính lại ô tick theo trạng thái tiêu chí hiện tại; không tự ghi lại kết luận lần nữa.
- Ghi thời gian từng bước vào GEO.perf (đọc dữ liệu, aggregate, phân tích nội dung, BM25, so lần trước, judge, tự ghi, hiện danh sách); bước > 300 ms in ra console '[GEO] Tổng hợp gợi ý › …' để tìm chỗ chậm trên dữ liệu thật.
