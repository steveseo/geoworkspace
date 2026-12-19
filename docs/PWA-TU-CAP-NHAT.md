# Cài như app + tự cập nhật (PWA) — 19/12/2026

Người dùng chọn cách A: đưa app lên web (GitHub Pages / Cloudflare Pages), cài được như app, tự báo bản mới.

## Thành phần
| File | Việc |
|---|---|
| `manifest.json` | Tên, biểu tượng, `display: standalone` → trình duyệt cho “Cài đặt ứng dụng” |
| `sw.js` | Service worker: chỉ GET cùng tên miền. Lấy mạng trước, lưu bản sao để mở khi mất mạng. Không đụng Google API, AI, trang quét (khác tên miền) |
| `src/pwa.js` | Đăng ký `sw.js`; cứ 30 phút và mỗi khi quay lại tab, tải `index.html` (không cache), đọc số phiên bản `app.js?v=…`; khác bản đang chạy → hiện thanh “Có bản mới” + nút Tải lại |

## Quy tắc
- Số phiên bản = giá trị `?v=` của `src/app.js` trong `index.html` (đổi 3 chỗ như cũ là đủ, không thêm chỗ thứ 4).
- `GEO.Pwa.verOf(html)`: trả số phiên bản, không có → `null`. Không có số → không báo bản mới.
- Không tự tải lại khi người dùng đang làm việc; chỉ hiện thanh, người dùng bấm.
- Mở bằng `file://` → không đăng ký service worker (trình duyệt không cho), app chạy như cũ.
- Dữ liệu (localStorage, IndexedDB) và API key vẫn chỉ ở máy người dùng; cập nhật không xóa dữ liệu.
- Dữ liệu nằm theo tên miền: dữ liệu ở `localhost` không tự sang tên miền mới → dùng Sao lưu / Khôi phục để chuyển.

## Chưa làm (cần tài khoản người dùng)
- Đưa lên GitHub Pages / Cloudflare Pages.
- Kiểm tra quét trang, tiện ích, máy quét trên tên miền thật (có thể vướng CORS khác localhost).
