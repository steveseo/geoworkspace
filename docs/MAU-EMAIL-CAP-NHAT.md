# Mẫu email thông báo bản mới

Dùng khi ra bản có thay đổi đáng kể. Nội dung lấy từ mục mới nhất của `changelog.json`.
Bản HTML có logo và nút bấm: `docs/email/mau-email-cap-nhat.html` (bảng + style nội dòng, hiện đúng trên Gmail/Outlook; logo lấy từ link app). Cách gửi bằng Gmail: mở file bằng Chrome → Ctrl+A → Ctrl+C → dán vào khung soạn thư Gmail.
Các mẫu HTML trong `docs/email/` (nội dung trong mẫu là ví dụ, sửa theo bản thật):

| File | Dùng khi | Bé Geno |
|---|---|---|
| mau-email-cap-nhat.html | Bản mới thông thường | Celebration |
| mau-email-ban-lon.html | Tính năng lớn | Super |
| mau-email-sua-loi.html | Sửa lỗi, cải thiện | Tech-bot |
| mau-email-nhac-sao-luu.html | Nhắc sao lưu hằng tháng | Postman |

Ảnh bé: `assets/email/geno-*.png` (PNG vì Outlook không đọc WebP).

Gửi từ genoxspace@gmail.com, tên người gửi **Geno từ GEOXSPACE** (GEOXSPACE là tên app, Geno là trợ lý gửi thư); chữ ký cuối thư: Geno – trợ lý của GEOXSPACE. Gửi nhiều người: dùng **BCC** để không lộ email của nhau.

---

**Tiêu đề:** GEO Workspace có bản mới ({{ngày}})

Chào bạn,

GEO Workspace vừa có phiên bản mới ngày {{ngày}}.

**Có gì mới**
- {{Mới: …}}
- {{Cải thiện: …}}
- {{Sửa lỗi: …}}

**Cách cập nhật**
1. Mở GEO Workspace: https://steveseo.github.io/geoworkspace/
2. Nếu thấy thanh "Có phiên bản mới" ở góc dưới bên phải, bấm **Tải lại**.
3. Ứng dụng hiện khung "Có gì mới" để bạn xem lại các thay đổi.

Dữ liệu dự án của bạn được giữ nguyên. Nên **Sao lưu** định kỳ để phòng khi đổi máy hoặc xóa dữ liệu trình duyệt.

Có lỗi hoặc góp ý, bạn trả lời email này nhé.

GEO Workspace

---

## Ví dụ: bản 19/12/2026

**Tiêu đề:** GEO Workspace có bản mới (19/12/2026)

**Có gì mới**
- Mới: Cài GEO Workspace như một ứng dụng trên máy tính (biểu tượng Cài đặt trên thanh địa chỉ Chrome).
- Mới: Tự báo khi có phiên bản mới, bấm Tải lại là xong.
- Mới: Khung "Có gì mới" sau mỗi lần cập nhật; xem lại ở Cài đặt → Có gì mới.
- Cải thiện: Ứng dụng có địa chỉ cố định trên mạng, dùng được ở mọi máy.
