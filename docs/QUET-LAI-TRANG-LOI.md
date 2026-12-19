# Quét lại chỉ những trang lỗi

Ngày 12/12/2026, người dùng đã duyệt. Việc cần giải quyết: sửa xong vài trang thì chỉ cần kiểm tra lại đúng những trang đó, không phải quét lại cả website.

## 1. Nút bấm

| Chỗ | Nút | Điều kiện hiện |
|---|---|---|
| Ngăn chi tiết tiêu chí | **Quét lại N trang lỗi** | Tiêu chí đang Chưa đạt hoặc Một phần, có danh sách URL lỗi, đã từng quét website |
| Audit, cạnh "Quét lại website" | **Quét lại trang lỗi (N)** | Có ít nhất 1 tiêu chí như trên. Gom URL của mọi tiêu chí; mỗi URL chỉ tải một lần. |

## 2. Danh sách trang lỗi

Lấy từ bằng chứng máy mới nhất của tiêu chí:
- dùng `result.affected_urls` nếu có;
- nếu không có, đọc các URL ghi trong câu bằng chứng.

Hàm `GEO.Algo.rcUrls` lo phần này. Bằng chứng chỉ liệt kê 10 URL đầu ("… và N URL khác"), nên mỗi lần chỉ quét lại được những URL có tên trong danh sách.

Mỗi lần quét tối đa 300 URL.

## 3. Cách quét

1. Tải lại từng URL với cùng chế độ như lần quét trước. Nếu lần trước quét Deep bằng tiện ích thì vẫn render như vậy.
2. Cập nhật đúng bản ghi của trang đó trong dữ liệu quét. Không xóa các trang khác, không đi theo link sang trang mới.
3. Chấm lại trên toàn bộ dữ liệu quét, không tải thêm gì:
   - 7 quy tắc CRW/LNK (`finalizeCRW`, `noFetch`);
   - tổng hợp gợi ý (`crawlAggregate`), gồm đợt 1, đợt 2 và judge.
4. Giữ đúng quy luật: không ghi đè kết luận bạn đã chấm. Nếu bạn đã chấm mà máy thấy hết lỗi, vẫn báo số trang hết lỗi để bạn tự đổi.

## 4. Kết quả

Hàm `GEO.Algo.rcDiff(trước, sau, đã quét)` so sánh danh sách URL lỗi của từng mã trước và sau lần quét. URL được so theo khóa đã chuẩn hóa: bỏ http/https, www và dấu / cuối.

| Thông báo | Ví dụ |
|---|---|
| Lời báo ngắn sau khi quét | "Quét lại 5 trang: CRW-03 3 hết lỗi, 2 còn lỗi; SD-02 1 hết lỗi" |
| Ghi ở ngăn tiêu chí | Lần quét lại gần nhất: lúc …, X hết lỗi, Y còn lỗi (`meta.rc_last`) |
| Việc trong Action Plan chưa xong | Ghi vào `recheck_result` và `recheck_at`. Không tự đóng việc; việc tự đóng vẫn theo quy tắc cũ của autopilot. |

## 5. Kiểm thử (mục 19)

| Ca | Kỳ vọng |
|---|---|
| Có `affected_urls` | Lấy đúng các URL đó, bỏ trùng |
| Không có `affected_urls`, câu bằng chứng ghi 2 URL | Lấy 2 URL, bỏ dấu ";" và "." ở cuối |
| Trước: a, b, c. Quét a, b. Sau: b | a hết lỗi, b còn lỗi, c không tính |
| `http://www.x/a/` và `https://x/a` | Coi là một trang |
