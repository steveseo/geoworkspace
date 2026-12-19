# Tự động hóa đợt 1: tiêu chí Thủ công → máy chấm

Ngày 11/12/2026. **Đã duyệt và đã code** (phiên bản 20261211v). Hàm: GEO.Algo.d1Vis / d1Eval / d1Aim (algo.js); dữ liệu ldVis lấy lúc quét (analyzer.js); gọi trong crawlAggregate (app.js); tự chạy khi quét xong (crawlChip).

## 1. Phạm vi

Gồm 7 tiêu chí đang chấm tay và 1 thay đổi quy trình:

- Tiêu chí: SD-02, PRD-02, SVC-03, AUT-02, SVC-01, INT-03, AIM-01.
- Quy trình: quét xong thì tự chạy phần kiểm tra không tốn lượt API.

Chỉ dùng dữ liệu đã có trên máy: HTML lúc quét và dữ liệu AI Visibility. Không cần key mới, không tốn phí.

## 2. Nguyên tắc chung (giữ quy luật dữ liệu)

| Nguyên tắc | Áp dụng |
|---|---|
| Không ghi đè bạn | Chỉ ghi vào tiêu chí chưa chấm, hoặc tiêu chí máy đã chấm trước đó. |
| Thiếu dữ liệu ≠ lỗi | Không đủ trang để xét thì ghi "Chưa đủ dữ liệu", không ghi Chưa đạt. |
| Độ tin cậy | Quét Toàn bộ, đã quét hết → Cao. Quét một phần → Trung bình. Bằng chứng từ 1 URL → tối đa Trung bình. |
| Tự ghi hay chờ duyệt | Chỉ tự ghi khi đủ số trang tối thiểu **và** kết quả rõ (xem từng mã). Trường hợp lưng chừng → mục "Cần xem". |
| Giá/tồn kho do JavaScript vẽ | HTML không có giá thì ghi "Chưa đủ dữ liệu", không kết luận lệch. |

## 3. Dữ liệu mới cần lấy lúc quét

Phải **quét lại kiểu Deep** mới có các dữ liệu này. Trang quét bằng bản cũ sẽ được bỏ qua và không bị tính là lỗi.

Với mỗi trang, máy lưu thêm một ô nhỏ `ldVis`. Ô này ghi giá trị khai trong schema có xuất hiện trong chữ hiển thị trên trang hay không:

| Trường | Lấy từ schema | So với chữ hiển thị | Cách so |
|---|---|---|---|
| `name` | name của Product / Service / Article | title, H1, thân trang | Bỏ dấu, chữ thường; khớp nếu ≥ 80% số từ của name có trên trang |
| `price` | offers.price / lowPrice | thân trang | Chuẩn hóa số: bỏ dấu chấm, phẩy, chữ "đ", "₫", "VND". Ví dụ 1500000 = "1.500.000đ". |
| `avail` | offers.availability | thân trang | InStock mà trang ghi "hết hàng" → lệch; OutOfStock mà có nút mua và không ghi hết hàng → lệch |
| `author` | author.name | thân bài, vùng byline | Bỏ dấu, chữ thường; khớp nguyên cụm |

Mỗi trường có 3 giá trị: `true` (khớp), `false` (lệch), `null` (trang không hiện giá trị đó, ví dụ không in giá).

## 4. Quy tắc từng mã

| Mã | Xét trên | Tự ghi **Đạt** khi | Tự ghi **Chưa đạt** khi | Còn lại |
|---|---|---|---|---|
| **SD-02** Schema khớp nội dung | Trang có Product/Service/Article | ≥ 10 trang xét được, không trang nào lệch name/price | ≥ 5 trang lệch **và** > 20% số trang xét được | Có lệch nhưng ít → Cần xem, kèm danh sách URL |
| **PRD-02** Giá, tồn kho khớp hiển thị | Trang sản phẩm có Offer | ≥ 5 trang có giá hiển thị, tất cả khớp giá và tồn kho | ≥ 3 trang lệch giá **và** > 20% | Giá không có trong HTML ở phần lớn trang → Chưa đủ dữ liệu |
| **SVC-03** Schema dịch vụ khớp nội dung | Trang có Service | ≥ 3 trang, tất cả khớp name | ≥ 3 trang lệch **và** > 30% | Dưới 3 trang → Chưa đủ dữ liệu |
| **AUT-02** Schema tác giả khớp byline | Bài viết có author | ≥ 5 bài, tên tác giả đều hiện trên bài | ≥ 3 bài không hiện tên **và** > 20% | Website không có bài viết → Không áp dụng (N/A gợi ý, bạn xác nhận) |
| **SVC-01** Mỗi dịch vụ một trang | Trang dịch vụ (Topical Map loại "svc", schema Service, đường dẫn /dich-vu/) | *Không tự ghi* | *Không tự ghi* | **Chỉ gợi ý**: liệt kê trang dịch vụ và trang gom nhiều dịch vụ (nhiều H2 là tên dịch vụ). Nhãn: Máy gợi ý. |
| **INT-03** Có nội dung so sánh, chọn mua | Mọi trang HTML | Có ≥ 1 trang có tín hiệu so sánh (title/H1/H2 chứa "so sánh", " vs ", "khác nhau", "nên chọn", "nên mua", "chọn mua", "hướng dẫn chọn") **và** có bảng hoặc danh sách | Quét Toàn bộ đã quét hết mà không trang nào có tín hiệu | Quét một phần mà chưa thấy → Cần xem |
| **AIM-01** Ghi lại AI mô tả thương hiệu | Kết quả AI Visibility đã lưu | Có ≥ 1 câu trả lời AI đã lưu có nhắc tên thương hiệu, kèm ngày | *Không tự ghi* | Chưa chạy AI Visibility → Chưa đủ dữ liệu |

Sau khi làm, nhãn sẽ đổi như sau:

- Tự động: SD-02, PRD-02, SVC-03, AUT-02, INT-03, AIM-01.
- Máy gợi ý: SVC-01.

## 5. Quy trình: quét xong tự kiểm tra

Khi một lần **Quét toàn site** kết thúc, app tự chạy phần kiểm tra dựa trên dữ liệu quét: crawl, judge và các quy tắc trên. App không tự gọi PageSpeed hay các API tốn lượt. Kết quả tự ghi theo đúng điều kiện ở mục 4. Phần chờ duyệt vào "Cần xem", kèm thông báo "Đã tự ghi N tiêu chí, M tiêu chí cần xem".

## 6. Kiểm thử sẽ thêm (trước khi code)

| Ca | Kỳ vọng |
|---|---|
| Giá "1.500.000₫" trên trang, schema 1500000 | price = true |
| Giá chỉ do JavaScript vẽ (HTML không có số) | price = null, PRD-02 Chưa đủ dữ liệu |
| 10 trang khớp, 0 lệch, quét hết | SD-02 tự ghi Đạt, độ tin cậy Cao |
| 2/20 trang lệch | SD-02 vào Cần xem, không tự ghi |
| 6/20 trang lệch | SD-02 tự ghi Chưa đạt |
| InStock nhưng trang ghi "Hết hàng" | avail = false |
| Tên tác giả có dấu / không dấu | Khớp |
| Có trang "So sánh máy A và máy B" kèm bảng | INT-03 tự ghi Đạt |
| Quét một phần, không thấy trang so sánh | INT-03 vào Cần xem, không ghi Chưa đạt |
| Bạn đã chấm tay SD-02 | Máy không ghi đè |

## 7. Ngoài phạm vi

- Không so giá với nguồn ngoài (Google Merchant…).
- Không dùng AI để phán đoán ở đợt này.
- Không tự gọi API tốn phí.
