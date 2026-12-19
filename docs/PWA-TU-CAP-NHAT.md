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

## Có gì mới (19/12/2026)
- `changelog.json` (thư mục gốc): mảng, bản mới nhất ở đầu: `{ "v": "<số phiên bản>", "date": "dd/mm/yyyy", "items": [{ "k": "Mới" | "Cải thiện" | "Sửa lỗi", "t": "lời thường" }] }`.
- Mỗi lần ra bản: thêm một mục vào đầu file, `v` = số `?v=` mới.
- `GEO.Pwa.unseen(list, seen)`: các bản mới hơn bản đã xem (dừng khi gặp `seen`); `seen` không có trong danh sách → chỉ bản mới nhất; `seen` rỗng (người mới) → không hiện, chỉ ghi nhận.
- Sau khi tải lại: nếu có bản chưa xem → hiện khung "Có gì mới" một lần (ngăn bên phải, nút Đã hiểu); ghi `geo-ui-seenver`.
- Xem lại: Cài đặt → Có gì mới (mọi bản, mới nhất ở trên).
- Nhãn loại chỉ là chữ màu, không viền/nền.

## Đã đưa lên (19/12/2026)
- Kho công khai `steveseo/geoworkspace`, nhánh `main`, GitHub Pages: https://steveseo.github.io/geoworkspace/
- `.gitignore` loại: `.claude`, `dist-test`, `tham-khao-app`, `mau-thu`, `HANDOFF.md`, `CLAUDE.md`, `PLAN-DESIGN.md`, file .bat, zip.
- Ra bản mới: đổi phiên bản 3 chỗ → `git add -A` → `git commit` → `git push`. Khoảng 1 phút sau, app đang mở báo "Có phiên bản mới".

## Chưa làm
- Thêm `https://steveseo.github.io` vào Authorized JavaScript origins của OAuth Client ID (Google Cloud) để GSC/GA4 chạy.
- Kiểm tra quét trang, tiện ích, máy quét trên tên miền thật (có thể vướng CORS khác localhost).
