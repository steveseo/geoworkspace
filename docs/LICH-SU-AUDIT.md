# Lịch sử thay đổi trong Audit website

Ngày 12/12/2026, người dùng đã duyệt. Mục đích: xem tiêu chí nào đã đổi trạng thái, lúc nào, và do ai đổi.

## Nguồn dữ liệu

Dùng bảng `activity_logs` có sẵn, không lưu thêm gì:
- mỗi lần `updateFinding` ghi lại trạng thái trước và sau;
- khi xóa bằng chứng cuối cùng, trạng thái tự hạ về "Chưa xác minh" và cũng được ghi lại.

Chỉ lấy các bản ghi `findings` của **lần audit đang xem** có `before.status` khác `after.status`.

| Cột | Cách tính |
|---|---|
| Thời gian | `at` |
| Tiêu chí | Lấy mã từ `record_id` qua finding của lần audit này; không tìm được mã thì bỏ |
| Cũ → mới | `before.status` → `after.status` |
| Ai đổi | **Máy** nếu `after.assessed_by = "system"`, ghi kèm thuật toán `after.algorithm`. Ngược lại là **Bạn**. |
| Lý do | Máy: "Máy chấm (thuật toán …)". Bạn: "Bạn chấm"; nếu thay đổi chỉ do hạ về Chưa xác minh khi xóa bằng chứng thì ghi "Xóa bằng chứng → hạ về Chưa xác minh". |

Lần đổi trạng thái ở bản cũ chưa ghi ai đổi thì tính là Bạn, vì trước đây chỉ người dùng mới đổi tay.

## Giao diện

- Nút **Lịch sử** trên thanh Audit, cạnh "So với lần trước". Bấm vào mở ngăn bên phải.
- Trong ngăn có lọc **Tất cả / Máy / Bạn**, ô tìm theo mã hoặc tên tiêu chí, và hiện 30 dòng mỗi trang.
- Bấm một dòng để mở chi tiết tiêu chí đó.
- Chưa có thay đổi nào thì ghi "Chưa có thay đổi trạng thái nào trong lần audit này."

## Kiểm thử (mục 21): `GEO.Algo.hxRows(logs, idToCode)`

| Ca | Kỳ vọng |
|---|---|
| Có cả dòng máy chấm và dòng bạn chấm | Nhận đúng ai đổi; dòng mới nhất đứng đầu |
| Trạng thái không đổi (chỉ đổi ghi chú) | Bỏ |
| `record_id` không thuộc lần audit này | Bỏ |
| Xóa bằng chứng: pass → unverified, không có assessed_by | Ai đổi = Bạn, lý do "Xóa bằng chứng…" |
