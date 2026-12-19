# Quét nhanh hơn — dùng chung cho mọi website

12/12/2026. Người dùng đã duyệt hướng 1 và 2 ("ok"). Hướng 3 (lần sau chỉ quét trang thay đổi) sẽ viết tài liệu riêng.

## Hiện trạng

- Nút **"Quét website"** luôn dùng tốc độ **An toàn**.
- Khi bật render JavaScript, mỗi lần chỉ quét **1 trang**, kể cả khi phần lớn trang không cần render. Deep Crawl thông minh (02/12) đã bỏ qua render cho trang có H1 và từ 150 chữ, nhưng vẫn chạy từng trang một.
- Trang có HTML gốc "mỏng" vẫn được render. Nếu website trả cùng nội dung ở HTML gốc và ở bản render, việc render là phí thời gian.

## 1. Chọn tốc độ

Thẻ Crawlability có ô chọn **An toàn / Cân bằng / Nhanh**, mặc định **Cân bằng**. Lựa chọn được lưu theo dự án.

Cơ chế tự giảm tốc giữ nguyên: máy chủ chậm (trên 6 giây) hoặc trả 403/429/503 thì về 1 trang mỗi lần; 3 lần 403/429/503 liên tiếp thì tạm dừng.

## 2. Render JavaScript thông minh

### 2a. Song song phần không render

Các lượt tải HTML gốc chạy song song theo tốc độ đã chọn (Cân bằng: tối đa 2 trang, Nhanh: tối đa 4). Riêng lượt render JavaScript (mở tab ẩn) đi **lần lượt từng trang** qua hàng đợi riêng, nên tiện ích không phải mở nhiều tab cùng lúc.

### 2b. Tự học theo nhóm trang

Mỗi khi một trang được render, máy so bản render với HTML gốc.

**Hai bản "như nhau"** khi đủ cả hai điều kiện:
- số H1 bằng nhau;
- số chữ chênh không quá 20%, hoặc không quá 30 chữ.

Theo từng nhóm trang (nhóm theo đường dẫn mà crawler đang dùng):

| Kết quả so sánh | Máy làm gì |
|---|---|
| **5 trang render liên tiếp như nhau**, chưa có trang nào khác | Các trang còn lại của nhóm **chỉ đọc HTML gốc** |
| Có **1 trang khác** | Nhóm đó **luôn render** tới hết lần quét |

**Luôn render:** trang chủ và trang Cốt lõi. Quy tắc cũ cũng giữ nguyên: khung trang JavaScript rỗng (div root/app/__next…) thì luôn render.

Dòng trạng thái ghi rõ: "render N trang · bỏ render M trang · K nhóm chỉ cần HTML".

## Kiểm thử (mục 17)

| Ca | Kỳ vọng |
|---|---|
| H1 1 = 1, 400 vs 380 chữ | Như nhau |
| H1 0 vs 1 | Khác |
| 100 vs 400 chữ | Khác |
| 10 vs 35 chữ (chênh 25 chữ ≤ 30) | Như nhau |
| 5 lần như nhau trong nhóm | Bỏ render |
| 4 lần như nhau | Còn render |
| 5 như nhau rồi 1 khác | Render lại, không bỏ nữa |

## Bản sửa độ chính xác (12/12/2026)

| Rủi ro | Sửa |
|---|---|
| Chỉ so H1 và số chữ, không so Schema | So thêm số khối Schema (JSON-LD, microdata). Bản render có nhiều hơn HTML gốc → **khác**, nhóm đó luôn render. |
| Bỏ render vĩnh viễn sau 5 trang | Cứ 20 trang trong nhóm đã bỏ render, render kiểm tra lại 1 trang. Thấy khác → nhóm quay lại render. Trang không có H1 hoặc khung JavaScript rỗng luôn render. |
| Thời gian phản hồi gồm cả lúc chờ render | Chỉ tính thời gian tải HTML gốc; ở chế độ render mọi trang thì trừ thời gian chờ tới lượt. |

Kiểm thử thêm 5 ca (mục 17.1, 17.3).
