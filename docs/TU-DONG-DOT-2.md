# Tự động hóa đợt 2: thêm 9 tiêu chí

Ngày 12/12/2026. Người dùng đã duyệt cả 9 mã. Các hàm mới: `GEO.Algo.d2Rate` và `GEO.Algo.d2Eval` (trong algo.js). Dữ liệu `d2` lấy lúc quét (analyzer.js). Phần chấm gọi trong `crawlAggregate`, ngay cạnh đợt 1.

## 1. Nguyên tắc

Giữ nguyên các nguyên tắc của đợt 1:
- không ghi đè kết quả bạn đã chấm;
- thiếu dữ liệu thì ghi "Chưa đủ dữ liệu";
- trường hợp lưng chừng thì đưa vào "Cần xem";
- phải quét lại mới có dữ liệu mới; trang quét bằng bản cũ được bỏ qua.

## 2. Dữ liệu mới cho mỗi trang (`d2`)

| Trường | Lấy từ |
|---|---|
| `rate` | Schema có AggregateRating hoặc Review. Kết quả: `true` nếu trang hiện số lượt đánh giá hoặc điểm; `false` nếu chữ trên trang không có đánh giá nào; `null` nếu có chữ "đánh giá" mà không có số. |
| `org` | Các khối Organization, LocalBusiness: `name`, `legalName`, `founder`, `parentOrganization`, `taxID`. Thêm `link` = có `brand`, `owns`, `parentOrganization`, hoặc `subOrganization`. |
| `brands` | Tên trong `Product.brand` và trong các khối Brand |
| `per` | Các khối Person: `name`, `jobTitle`, `sameAs` |
| `same` | `sameAs` của Organization |
| `legalTx` | Chữ "Công ty …" và mã số thuế tìm thấy trên trang |
| `wall`, `pop` | `wall`: có ô mật khẩu và dưới 150 từ, tức nội dung nằm sau đăng nhập. `pop`: có lớp phủ cố định toàn màn hình (style `position:fixed`, kích thước 100%/100vh). |

## 3. Quy tắc từng mã

| Mã | Cách chấm | Tự ghi Đạt | Tự ghi Chưa đạt | Còn lại |
|---|---|---|---|---|
| **PRD-04** | Tự động | ≥ 3 trang có schema đánh giá xét được, tất cả đều hiện trên trang | ≥ 2 trang không hiện đánh giá **và** > 20% | Không có schema đánh giá → Không áp dụng (gợi ý) |
| **BRD-03** | Tự động | Có ≥ 1 trang khai liên kết Brand–Organization | Đã quét hết website, có Organization, có tên Brand khác tên tổ chức, mà không có liên kết | Không khai Brand nào → gợi ý "có thể Không áp dụng" |
| **REL-02** | Tự động | ≥ 2 trang khai `founder` hoặc `parentOrganization`, cùng giá trị | Cùng tổ chức nhưng các trang khai 2 giá trị khác nhau | Không khai quan hệ → Chưa đủ dữ liệu |
| ORG-05 | Máy gợi ý | — | — | Liệt kê `legalName`, `taxID` trong schema và chữ "Công ty…" / MST trên trang. Đánh dấu chỗ khác nhau. |
| PER-01 | Máy gợi ý | — | — | Liệt kê Person có tên và chức danh, kèm trang. Không có thì liệt kê trang Giới thiệu / Đội ngũ để bạn xem. |
| PER-03 | Máy gợi ý | — | — | Liệt kê link `sameAs`. Link không thuộc mạng xã hội hoặc nền tảng hồ sơ quen thuộc thì ghi "cần xem". |
| SVC-02 | Máy gợi ý | — | — | Trang dịch vụ thiếu `areaServed` và không nhắc khu vực phục vụ |
| EEA-03 | Máy gợi ý | — | — | Bài thuộc chủ đề YMYL (sức khỏe, thuốc, bệnh, tài chính, vay, bảo hiểm, luật, an toàn) mà không có tác giả trong schema |
| ACC-02 | Máy gợi ý | — | — | Trang có `wall` hoặc `pop`. Quét bằng tiện ích thì kết quả đầy đủ hơn. |

## 4. Kiểm thử (mục 18 trong edge-cases)

| Ca | Kỳ vọng |
|---|---|
| Schema có 25 đánh giá, trang ghi "25 đánh giá" | rate = true |
| Schema có đánh giá, trang không nhắc đánh giá | rate = false |
| Trang có chữ "đánh giá" nhưng không có số | rate = null |
| 3 trang, rate đều true | PRD-04 Đạt |
| 4 trang, 2 trang false | PRD-04 Chưa đạt |
| 1 trang có liên kết Brand–Organization | BRD-03 Đạt |
| Đã quét hết, có Brand khác tên tổ chức, không liên kết | BRD-03 Chưa đạt |
| Chưa quét hết, không liên kết | BRD-03 không tự ghi |
| founder "A" trên 2 trang | REL-02 Đạt |
| founder "A" và "B" | REL-02 Chưa đạt |
