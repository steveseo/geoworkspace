# Màn Cài đặt (23/12/2026, theo cấu trúc người dùng gửi)

- Mở bằng nút Cài đặt cạnh tên dự án, địa chỉ `#settings`. Không thêm mục vào menu trái. Hai cột: danh sách mục bên trái, nội dung bên phải.
- **Cài đặt tài khoản:** tên hiển thị, email và trạng thái xác minh, đổi mật khẩu (phải nhập mật khẩu hiện tại), đồng bộ, danh sách dự án, đăng xuất. Mật khẩu chỉ hiện với tài khoản có mật khẩu; tài khoản Google đổi ở Google. App không lưu mật khẩu.
- **Giao diện:** nền tối, trợ lý Geno, tùy chỉnh.
- **Khóa truy cập:** ACCESS KEY (gắn với tài khoản, mở Content, Cơ hội SEO và Competitors) và API key PageSpeed, Gemini (lưu theo từng dự án trên máy, không vào bản sao lưu). Không hiện lại khóa đã lưu, chỉ hiện 4 ký tự cuối.
- **Trợ giúp:** hướng dẫn, có gì mới, Chính sách và Điều khoản (`docs/CHINH-SACH-DIEU-KHOAN.md`); mục Phát hành chỉ hiện khi chạy ở máy.
- **Đợt 2, chưa làm và chưa hiện:** xóa tài khoản, đổi email, Tiếng Anh.

## Nút trong Cài đặt (người dùng chốt 23/12/2026)
Nút phụ chỉ là chữ màu chính, không viền, không nền; rê chuột thì đậm màu hơn. Không dùng kiểu khung có viền và nền xanh nhạt trong màn này. Nút chính (`.btn.pri`) và nút nguy hiểm (`.btn.danger`) giữ nguyên.

Dòng chỉ để mở một nơi khác (cả mục Trợ giúp, Dự án, Tùy chỉnh giao diện) không có nút: **bấm vào cả dòng**, cuối dòng chỉ có mũi tên nhỏ (`stLink`). Chính sách và Điều khoản là hai dòng riêng.
