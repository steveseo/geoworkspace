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

## Kiểu "Thư của Geno" (người dùng chốt 19/12/2026, thay danh sách chữ ở trên)
- Số phiên bản hiển thị: `GXS<số>` (trường `gxs` trong changelog). Bản 19/12 (20261219s) = GXS1.00; mỗi bản sau +0.01; thay đổi lớn lên số nguyên tiếp theo. Thiếu `gxs` → hiện ngày.
- Mục changelog: `{ "v", "gxs", "date", "items": [{ "k", "t", "d" }] }`; `k` ∈ Mới · Cải thiện · Loại bỏ · Sửa lỗi; `t` tiêu đề ngắn, `d` một câu giải thích (có thể bỏ).
- Icon theo loại (người dùng chọn): Mới = ngôi sao lấp lánh xanh #2F6BFF; Cải thiện = tam giác lên xanh lá #16A34A; Loại bỏ = tam giác xuống đỏ #DC2626; Sửa lỗi = cờ lê xám #64748B. Chỉ icon và chữ loại có màu, không nền/viền.
- Khung (ngăn bên phải), canh giữa phần đầu: bé Geno Celebration 96px → "Phiên bản GXSx.xx · ngày" → **GEOXSPACE CẬP NHẬT PHIÊN BẢN MỚI!** → lời chào "Xin chào, mình là Geno – trợ lý của GEOXSPACE. Hôm nay tâm trạng bạn như nào nè? Geno thì mang đến cho bạn bản cập nhật mới đây!" → tiêu đề nhỏ **Chi tiết bản cập nhật** → danh sách (icon · tiêu đề · giải thích), sắp theo Mới → Cải thiện → Loại bỏ → Sửa lỗi → "Cảm ơn bạn đã tin tưởng Geno! Chúc bạn một ngày làm việc vui vẻ!" → "Thân gửi / Geno" → nút Đã hiểu. Không có hàng ô đếm.
- Nhiều bản chưa xem: bản mới nhất hiện đủ; các bản cũ hơn nằm dưới "Các bản trước" (gập, mỗi bản: số GXS, ngày, danh sách).
- `GEO.Pwa.sortItems(items)`: sắp theo thứ tự loại trên, giữ thứ tự gốc trong cùng loại; loại lạ xếp cuối.
- Thanh báo bản mới: Geno nhỏ · "Phiên bản GXSx.xx" (đọc từ changelog mới tải; chưa đọc được thì bỏ dòng này) · "GEOXSPACE có bản cập nhật mới!" · nút Xem thay đổi (mở khung với bản mới) · Tải lại · nút × đóng.

## Tốc độ mở app (19/12/2026)
- Đo trên web thật: 42 file `src/*.js` tải lần lượt (~0,3 giây/file) → ~14,6 giây mới hiện trang.
- Mọi thẻ `<script src="src/...">` trong `index.html` có `defer`: tải song song, vẫn chạy đúng thứ tự, chạy xong trước `DOMContentLoaded` (app.js khởi động ở sự kiện này). Thêm script mới cũng phải có `defer`.
- `sw.js` (cache `geo-app-2`, xóa cache cũ khi kích hoạt):
  - Địa chỉ có `?v=` (code, CSS, ảnh có số phiên bản) → lấy từ máy trước; chưa có mới tải mạng rồi lưu. Lưu bản mới thì xóa bản cùng file khác `?v=`.
  - Còn lại (`index.html`, `changelog.json`, `manifest.json`, ảnh không số) → lấy mạng trước, mất mạng dùng bản lưu (như cũ).
  - Vì đổi phiên bản là đổi `?v=` trong `index.html` (lấy mạng trước), bản mới vẫn về ngay; không cần xóa cache tay.

## Đã đưa lên (19/12/2026)
- Kho công khai `steveseo/geoworkspace`, nhánh `main`, GitHub Pages: https://steveseo.github.io/geoworkspace/
- `.gitignore` loại: `.claude`, `dist-test`, `tham-khao-app`, `mau-thu`, `HANDOFF.md`, `CLAUDE.md`, `PLAN-DESIGN.md`, file .bat, zip.
- Ra bản mới: đổi phiên bản 3 chỗ → `git add -A` → `git commit` → `git push`. Khoảng 1 phút sau, app đang mở báo "Có phiên bản mới".

## Chưa làm
- Thêm `https://steveseo.github.io` vào Authorized JavaScript origins của OAuth Client ID (Google Cloud) để GSC/GA4 chạy.
- Kiểm tra quét trang, tiện ích, máy quét trên tên miền thật (có thể vướng CORS khác localhost).
