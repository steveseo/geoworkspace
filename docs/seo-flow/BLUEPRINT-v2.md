# Blueprint: Quy trình SEO A–Z (bản nháp để duyệt, chưa code)

Ngày: 10/12/2026 · Trạng thái: **chờ duyệt**

## 1. Mục tiêu

| Mục tiêu | Đo bằng |
|---|---|
| App hỗ trợ đủ quy trình SEO, từ tiếp nhận dự án đến báo cáo cho khách | Đủ 11 bước ở mục 3 đều có màn hình hoặc dữ liệu tương ứng |
| Phần cũ và phần mới trao đổi dữ liệu hai chiều | Dữ liệu chỉ lưu một nơi, không có bản sao lệch nhau |
| Làm thêm tính năng nhanh hơn, ít rủi ro hơn | Code mới nằm ở file riêng; mỗi phiên chỉ đọc phần cần |
| Không làm hỏng phần đang chạy | Toàn bộ kiểm thử cũ vẫn đạt sau mỗi đợt |

## 2. Kiến trúc

```
                 ┌────────────── Kho chung GEO.Repo (IndexedDB) ──────────────┐
                 │ trang quét · GSC · GA4 · meta (tmap, can, …) · seo (mới)    │
                 └───────▲───────────────────────────────▲─────────────────────┘
                         │ đọc/ghi theo hợp đồng          │ đọc/ghi theo hợp đồng
   ┌─────────────────────┴──────┐   GEO.Bus (báo thay đổi)  ┌┴──────────────────────────┐
   │ App hiện có (app.js)       │ ◄──────────────────────► │ Phân hệ mới (seo-flow.js) │
   │ Audit, Topical Map, Cannib…│                           │ Từ khóa mục tiêu, nội dung,│
   └────────────┬───────────────┘                           │ KPI, theo dõi hạng, báo cáo│
                │                                           └────────────┬──────────────┘
                └──────────── src/shared.js (hàm dùng chung) ───────────┘
```

| Thành phần | File | Có sẵn hay mới | Vai trò |
|---|---|---|---|
| Kho chung | `src/repo.js` (GEO.Repo) | Có sẵn | Nơi duy nhất lưu dữ liệu dự án |
| Hợp đồng dữ liệu | `docs/seo-flow/du-lieu-chung.md` | Mới | Ghi tên, các trường, bên ghi, bên đọc của từng loại dữ liệu |
| Kênh báo thay đổi | `src/bus.js` (GEO.Bus) | Mới, khoảng 30 dòng | `emit("keywords:changed")` → bên đang nghe tự cập nhật |
| Hàm dùng chung | `src/shared.js` | Mới, chỉ chuyển chỗ | Chuẩn hóa URL, chuẩn hóa từ, đọc GSC, định dạng số và ngày |
| Phân hệ mới | `src/seo-flow.js` | Mới | Màn hình của các đợt 1–4; app.js chỉ thêm menu và gọi vào |
| Giao diện mới | `assets/seo-flow.css` | Mới | Tách khỏi styles.css |

## 3. Quy trình SEO và phần việc của app

| Bước | App đã có | Sẽ thêm | Đợt |
|---|---|---|---|
| 1. Tiếp nhận dự án | Tạo dự án, Competitors | KPI dự án | 3 |
| 2. Nghiên cứu từ khóa | Keyword Research, truy vấn GSC | Nhập file độ khó và lượng tìm kiếm | 4 |
| 3. Kiến trúc nội dung | Topical Map, Từ đồng nghĩa | Gán từ khóa mục tiêu cho từng trang | 1 |
| 4. Audit kỹ thuật | Audit, Crawled Pages, Internal Links | (giữ nguyên) | — |
| 5. Tối ưu onpage | Audit, Cannibalization | Chấm trang theo từ khóa mục tiêu | 1 |
| 6. Sản xuất nội dung | Prompt AI ở Action Plan | Brief bài, lịch và trạng thái bài | 2 |
| 7. Offpage / thương hiệu | Entity & Brand, AI Visibility | Nhập file backlink | 4 |
| 8. Theo dõi thứ hạng | GSC, Cơ hội SEO, Bài đang tụt | Bảng bộ từ khóa theo dõi, theo tuần | 1 |
| 9. Quản lý công việc | Action Plan | Người phụ trách, hạn (nếu làm theo nhóm) | 2 |
| 10. Báo cáo khách | Báo cáo | Báo cáo tháng so với KPI | 3 |
| 11. Đánh giá cam kết | — | Khả năng đạt hạng từng từ khóa | 4 |

## 4. Hợp đồng dữ liệu (bản đầu)

Mỗi loại dữ liệu chỉ có **một bên được ghi**. Bên khác chỉ đọc.

| Dữ liệu | Khóa lưu | Bên ghi | Bên đọc | Trường chính |
|---|---|---|---|---|
| Trang đã quét | crawl | App cũ (Crawler) | Tất cả | url, title, h1, links… (giữ như hiện tại) |
| Số liệu GSC / GA4 | meta.webm, meta.can.gsc | App cũ (Web Analytics) | Tất cả | rows, days, periods, at |
| Topical Map | meta.tmap | App cũ | Phân hệ mới | cụm, chủ đề, kết luận tay, từ đồng nghĩa |
| Cannibalization | meta.can | App cũ | Phân hệ mới | cặp, mức, quyết định của bạn |
| **Từ khóa mục tiêu** | seo.kw | Phân hệ mới | Topical Map, Cannibalization, Báo cáo | từ khóa, trang mục tiêu, nhóm, ưu tiên, cam kết (có/không), ngày thêm |
| **Lịch sử hạng** | seo.rank | Phân hệ mới (lấy từ GSC) | Báo cáo | từ khóa, tuần, vị trí TB, hiển thị, click |
| **Bài viết** | seo.content | Phân hệ mới | Action Plan, Topical Map | tiêu đề, từ khóa, trạng thái (ý tưởng → brief → viết → duyệt → đăng), URL khi đăng, hạn, người làm |
| **KPI / cam kết** | seo.kpi | Phân hệ mới | Báo cáo | chỉ số, mốc, hạn, điều kiện loại trừ |
| **Dữ liệu nhập ngoài** | seo.ext | Phân hệ mới | Đánh giá cam kết | nguồn (Ahrefs/Semrush), loại, ngày nhập, rows |

Quy tắc chung:
- Mọi bản ghi có `ver` (phiên bản định dạng) và `at` (thời điểm ghi).
- Kết luận bạn chọn tay luôn tách riêng; máy không ghi đè.
- Thiếu dữ liệu thì hiện "Chưa đủ dữ liệu", không tính là 0.
- Dữ liệu mới nằm trong bản sao lưu .json như dữ liệu cũ. API key không đưa vào.

## 5. Sự kiện trao đổi (GEO.Bus)

| Sự kiện | Phát ra khi | Bên nghe làm gì |
|---|---|---|
| `crawl:done` | Quét xong | Phân hệ mới chấm lại trang theo từ khóa |
| `gsc:updated` | Lấy hoặc nhập GSC mới | Thêm một điểm tuần vào lịch sử hạng |
| `tmap:changed` | Đổi kết luận, từ đồng nghĩa | Gợi ý trang mục tiêu cập nhật |
| `kw:changed` | Thêm, sửa, xóa từ khóa mục tiêu | Cannibalization đánh dấu cặp tranh từ khóa mục tiêu; Topical Map hiện từ khóa ở cụm |
| `content:published` | Bài đổi trạng thái "đã đăng" | Nhắc quét lại URL đó; Topical Map tính lại khoảng trống |

Bên nghe chỉ **đánh dấu cần tính lại**, không tự ghi vào dữ liệu của bên kia.

## 6. Kế hoạch làm

| Đợt | Nội dung | Hiện ra cho bạn | Cần bạn cung cấp |
|---|---|---|---|
| 0. Nền | Hợp đồng dữ liệu, bus.js, shared.js, khung seo-flow.js, dự án mẫu để thử, bản đồ code, rút gọn HANDOFF, lệnh kiểm tra 3 cỡ màn hình | Không có gì mới. Mọi thứ chạy như cũ | — |
| 1. Từ khóa mục tiêu | Gán từ khóa ↔ trang, chấm trang theo từ khóa, bảng theo dõi hạng theo tuần | Menu "Từ khóa mục tiêu" | Danh sách từ khóa của 1 dự án thật (nếu có) |
| 2. Nội dung | Brief bài (prompt AI), lịch và trạng thái bài | Menu "Kế hoạch nội dung" | Làm một mình hay theo nhóm; 1 brief mẫu bạn hay dùng |
| 3. KPI và báo cáo | KPI dự án, báo cáo tháng so với KPI | Thêm mục trong Báo cáo | 1 báo cáo cũ gửi khách (đã xóa tên khách) |
| 4. Dữ liệu ngoài và cam kết | Nhập CSV Ahrefs/Semrush, đánh giá khả năng đạt hạng | Cột "Khả năng" trong bảng từ khóa | 1 file CSV xuất từ công cụ bạn dùng |

Mỗi đợt làm theo thứ tự: tài liệu → kiểm thử → code → chạy toàn bộ kiểm thử → kiểm tra 3 cỡ màn hình → ghi HANDOFF. Mỗi đợt mở một phiên mới.

## 7. Tổ chức tài liệu

| File | Nội dung |
|---|---|
| `docs/seo-flow/BLUEPRINT.md` | File này |
| `docs/seo-flow/du-lieu-chung.md` | Hợp đồng dữ liệu chi tiết (đợt 0) |
| `docs/seo-flow/tien-do.md` | Đợt nào xong, đang làm gì, việc chờ |
| `docs/seo-flow/mau/` | File mẫu bạn gửi (CSV, brief, báo cáo) |
| `HANDOFF.md` | Mỗi đợt ghi một dòng, trỏ sang tien-do.md |

## 8. Rủi ro và cách giữ an toàn

| Rủi ro | Cách giữ |
|---|---|
| Tách hàm dùng chung làm hỏng phần cũ | Đợt 0 chỉ chuyển chỗ, không đổi logic; chạy đủ 152 + 49 ca kiểm thử |
| Hai bên ghi cùng một dữ liệu | Hợp đồng: một bên ghi; bên kia chỉ đọc |
| Phân tích lại liên tục khi có sự kiện | Bên nghe chỉ đánh dấu, tính lại khi bạn mở màn hình |
| Dữ liệu cũ không có phần `seo` | Thiếu thì coi như rỗng, hiện "Chưa đủ dữ liệu" |
| Bản test (dist-test) | Phân hệ mới vào cùng gói; vẫn giữ chặn tên miền |

## 9. Câu hỏi cần bạn trả lời trước đợt 1

1. Bạn làm SEO một mình hay theo nhóm?
2. Bạn dùng Ahrefs, Semrush hay công cụ khác? Có xuất được CSV không?
3. Báo cáo gửi khách hiện nay gồm những mục nào?
4. Theo dõi hạng theo tuần hay theo tháng?
