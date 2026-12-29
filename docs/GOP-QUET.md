# Gộp "Kiểm tra CRW" và "Quét toàn site" thành một lần quét

Ngày 11/12/2026. Người dùng đã duyệt ("ok").

## Vấn đề

Hai nút cùng dùng một bộ máy quét, và mỗi lần bấm, app xóa dữ liệu của lần quét trước:

- **Kiểm tra CRW** (chế độ `important`): chỉ quét danh sách trang quan trọng (trang chủ, menu, chân trang, sitemap).
- **Quét toàn site** (chế độ `full`): bắt đầu từ trang chủ và sitemap, rồi đi theo liên kết.

Vì vậy mỗi trang bị tải 2 lần. Quét toàn site cũng xóa mất danh sách trang quan trọng, nên phải chạy lại CRW.

## Cách làm

**Một lần quét "Quét website"** = bước khám phá của CRW (robots.txt, trang chủ, menu, sitemap, gắn mức Cốt lõi / Quan trọng / Phạm vi) + quét chế độ `full`, có **đi tiếp theo liên kết**.

| Bước | Nội dung |
|---|---|
| 1/3 | Khám phá trang quan trọng (`GEO.CRW.discover`), lưu `crw_disc` |
| 2/3 | `Crawler.start({ mode: "full", seeds, depth, render })`. Đánh dấu `st.crw = true`. Các trang tìm thêm qua liên kết không có mức. |
| 3/3 | Quét xong thì chạy cùng lúc **7 quy tắc CRW** (`finalizeCRW`, chỉ xét trang có mức) và **tổng hợp toàn site** (`crawlAggregate`, tự ghi kết luận chắc chắn) |

**Quy tắc giữ nguyên:**
- Máy không ghi đè kết luận người dùng tự chấm.
  - 29/12/2026: chặn ngay lúc ghi (`updateFinding` + `Algo.manualKept`), nên bạn chấm trong lúc web đang quét cũng không bị đè. "Chưa kiểm tra" và "Chưa xác minh" chưa phải kết luận, máy vẫn được điền.
  - **Audit lại** mang theo kết luận bạn tự chấm (`Algo.carryManual`): lấy lần gần nhất bạn chấm tiêu chí đó, kèm ghi chú, độ tin cậy và bằng chứng bạn nhập. Kết luận máy thì chấm lại từ đầu. Bạn đã đưa về "Chưa kiểm tra" thì không mang theo.
  - Tự chấm Pass/Fail/Partial khi mới chỉ có bằng chứng của máy → vẫn ghi thêm "Tự kiểm tra thủ công", để xóa dữ liệu quét không làm mất kết luận.
- Kết quả Đạt chỉ tự ghi khi quét trọn vẹn (`full`, đã xong, không còn trang bị bỏ qua hay đang chờ).
- Kiểu quét Fast hoặc Deep: lấy theo lựa chọn trong form, mặc định Deep.

**Giao diện:**
- Thẻ Crawlability: nút "Chạy kiểm tra" đổi thành **"Quét website"**.
- Form Quét toàn site: phạm vi **"Toàn bộ"** dùng luồng gộp. Các phạm vi lấy mẫu (giới hạn số trang, theo nhóm) giữ như cũ để thử nhanh, nhưng không chấm CRW.

**Tự lái và tự kiểm tra lại:**
- Bước Crawlability chạy luồng gộp.
- Bước "Quét toàn site" không quét lại nếu lần quét gộp vừa xong; chỉ tổng hợp.

## Ngoài phạm vi

- Không đổi thuật toán của 7 quy tắc CRW và các bộ chấm khác.
- Chưa kiểm chứng thời gian quét trên website thật.
