# Sao lưu lên Google Drive — 22/12/2026, người dùng duyệt "C - TRIỂN KHAI"

- Chỗ dùng: Tài khoản và dự án › Sửa dự án › Sao lưu và khôi phục. Logic `src/gdrive.js`, đăng nhập dùng chung `src/gsc.js` (cùng Client ID).
- Quyền `drive.file`: chỉ thấy file do app tạo, không đọc file khác trên Drive.
- File giống hệt bản tải về (`GEO.Backup.build`), không có khóa API; đặt trong thư mục "GEO Workspace". File không mã hóa.
- App không tự xóa bản cũ trên Drive.
- Khôi phục: chọn bản trên Drive → đi qua đúng bước kiểm tra và xem trước như mở file.

## Tự sao lưu
- Tắt mặc định. Chọn mỗi ngày / 7 ngày / 30 ngày.
- Chạy khi app đang mở, đến hạn, có thay đổi và phiên Google còn hạn. Phiên chỉ sống khoảng 1 giờ và Google không cho mở cửa sổ đăng nhập khi người dùng không bấm, nên hết phiên thì chỉ nhắc, không tự chạy được.
- Đã bật thì nút Cập nhật dữ liệu ở Web Analytics xin luôn quyền Drive trong cùng một lần đăng nhập.
- Lưu ở meta `gd_cfg` { on, days, at, name, err }; không lưu token.

## Người dùng làm một lần trên Google Cloud
1. Bật Google Drive API ở đúng project của Client ID.
2. Thêm quyền `.../auth/drive.file` ở màn OAuth consent (Data Access).
