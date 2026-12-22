# Technical SEO (màn riêng) — 22/12/2026, người dùng duyệt "C - TRIỂN KHAI"

Gom lỗi kỹ thuật toàn site vào một bảng: mỗi dòng là MỘT vấn đề, bấm vào xem trang bị ảnh hưởng và cách sửa. Không thay Crawled Pages (xem theo trang) và Audit (chấm theo tiêu chí).

- Menu: Kiểm tra › Technical SEO (`techseo`), ngay sau Audit website. Logic: `src/tech.js` (`GEO.Tech.scan`), chỉ đọc `crawl_pages`, không quét lại, không đổi kết luận Audit.
- Trên cùng: 4 thẻ số (Lỗi cần sửa, Cảnh báo, Trang có lỗi, Đạt). Dưới: lọc theo nhóm, bảng Vấn đề · Nhóm · Mức · Số trang · Việc.

## Mức
| Mức | Nghĩa |
|---|---|
| Lỗi | Chắc chắn sai, nên sửa |
| Cảnh báo | Có thể đúng ý, cần xem |
| Cần kiểm tra lại | 401/403/408/429, 5xx, lỗi kết nối: chưa kết luận |
| Đạt | Có dữ liệu và không thấy vấn đề |
| Chưa đủ dữ liệu | Lần quét không có trường cần thiết. Không tính là đạt, không tính là 0 |

## Kiểm tra
| Nhóm | Vấn đề | Mức |
|---|---|---|
| Lập chỉ mục | Trang trong sitemap bị lỗi, chuyển hướng, noindex hoặc canonical sang trang khác | Lỗi |
| | Canonical trỏ sang tên miền khác | Lỗi |
| | Canonical trỏ sang trang khác (bỏ qua URL có tham số và quy ước /collections/…/products/) | Cảnh báo |
| | Thiếu canonical; Noindex | Cảnh báo |
| Tải trang | Trang 404, 410, 4xx rõ ràng; Trang chưa dùng HTTPS | Lỗi |
| | Chuyển hướng từ 2 bước; Phản hồi từ 3 giây lúc quét (chỉ là dấu hiệu, đo lại bằng PageSpeed) | Cảnh báo |
| | Trang không tải được chắc chắn | Cần kiểm tra lại |
| Thẻ trang | Thiếu title; Thiếu H1 | Lỗi |
| | Title trùng; Mô tả trùng; Thiếu mô tả; Nhiều H1 | Cảnh báo |
| Liên kết | Link nội bộ hỏng (gom theo URL đích) | Lỗi |
| | Trang mồ côi, sâu hơn 3 lần bấm (chỉ khi quét Toàn bộ đã xong) | Cảnh báo |
| Cấu trúc | JSON-LD lỗi cú pháp; Nhảy cấp tiêu đề | Lỗi, Cảnh báo |
| | Ít chữ (dưới 150 từ) | Cảnh báo |

- Trùng title/mô tả: chỉ so trang 200, không noindex, canonical về chính nó; gộp URL cùng khóa trước khi đếm.
- Tạo việc: một vấn đề một việc, tên `Technical SEO: <vấn đề>`. Còn việc chưa xong cùng tên thì không tạo thêm.
