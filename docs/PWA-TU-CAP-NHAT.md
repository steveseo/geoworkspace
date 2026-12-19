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
- Sau khi tải lại: nếu có bản chưa xem → hiện khung "Có gì mới" một lần (ngăn bên phải, nút Đã hiểu); ghi `geo-ui-seenver` = `v` của mục changelog mới nhất (không phải `?v=` đang chạy). Đổi `?v=` mà changelog không thêm mục → không bật lại.
- Xem lại: Cài đặt → Có gì mới (mọi bản, mới nhất ở trên).
- Nhãn loại chỉ là chữ màu, không viền/nền.

## Kiểu "Thư của Geno" (người dùng chốt 19/12/2026, thay danh sách chữ ở trên)
- Số phiên bản hiển thị: `GXS<số>` (trường `gxs` trong changelog). Bản 19/12 (20261219s) = GXS1.00; mỗi bản sau +0.01; thay đổi lớn lên số nguyên tiếp theo. Thiếu `gxs` → hiện ngày.
- Mục changelog: `{ "v", "gxs", "date", "items": [{ "k", "t", "d" }] }`; `k` ∈ Mới · Cải thiện · Loại bỏ · Sửa lỗi; `t` tiêu đề ngắn, `d` một câu giải thích (có thể bỏ).
- Icon theo loại (người dùng chọn): Mới = ngôi sao lấp lánh xanh #2F6BFF; Cải thiện = tam giác lên xanh lá #16A34A; Loại bỏ = tam giác xuống đỏ #DC2626; Sửa lỗi = cờ lê xám #64748B. Chỉ icon và chữ loại có màu, không nền/viền.
- Khung (ngăn bên phải), canh giữa phần đầu: bé Geno Celebration 96px → "Phiên bản GXSx.xx · ngày" → **GEOXSPACE CẬP NHẬT PHIÊN BẢN MỚI!** → lời chào "Xin chào, mình là Geno – trợ lý của GEOXSPACE. Hôm nay tâm trạng bạn như nào nè? Geno thì mang đến cho bạn bản cập nhật mới đây!" → tiêu đề nhỏ **Chi tiết bản cập nhật** → danh sách (icon · tiêu đề · giải thích), sắp theo Mới → Cải thiện → Loại bỏ → Sửa lỗi → "Cảm ơn bạn đã tin tưởng Geno! Chúc bạn một ngày làm việc vui vẻ!" → "Thân gửi / Geno" → nút Đã hiểu. Không có hàng ô đếm.
- Thư chỉ hiện bản mới nhất, không có phần "Các bản trước" (người dùng bỏ 19/12/2026). Bản cũ xem trong danh sách ở nút chuông (kiểu thông báo Facebook), bấm từng dòng để mở thư của bản đó.
- `GEO.Pwa.sortItems(items)`: sắp theo thứ tự loại trên, giữ thứ tự gốc trong cùng loại; loại lạ xếp cuối.
- Thanh báo bản mới: Geno nhỏ · "Phiên bản GXSx.xx" (đọc từ changelog mới tải; chưa đọc được thì bỏ dòng này) · "GEOXSPACE có bản cập nhật mới!" · nút Xem thay đổi (mở khung với bản mới) · Tải lại · nút × đóng.

## Nút chuông thông báo (19/12/2026)
- Thanh trên cùng, giữa nút sáng/tối và nút Tự động hóa: `#bellbtn` (class `iconbtn topbell`), nhãn "Thông báo".
- Bỏ mục "Có gì mới" trong menu Cài đặt (trùng với chuông).
- Đã đọc theo từng bản: `geo-ui-readvers` = mảng `v` đã đọc. Chưa có mảng → `GEO.Pwa.readInit(list, seenver)`: không có `seenver` → mọi bản tính đã đọc; có → bản `seenver` và cũ hơn đã đọc; `seenver` không có trong danh sách → mọi bản trừ bản mới nhất. `GEO.Pwa.unread(list, read)` = các mục có `v` chưa trong mảng.
- Chấm trên chuông khi còn bản chưa đọc.
- Bấm chuông → bảng xổ xuống dưới chuông (kiểu danh sách thông báo, người dùng đưa mẫu 19/12/2026), rộng 380px, cao tối đa 70% màn hình, cuộn bên trong:
  - Đầu: "Thông báo" + "Đánh dấu đã đọc" (khi còn chưa đọc). Hai thẻ chọn chữ: Tất cả · Chưa đọc (chọn = chữ màu chính, gạch dưới; không nền/viền).
  - Nhóm "Mới" (chưa đọc) rồi "Trước đó" (đã đọc). Trống → "Không có thông báo chưa đọc."
  - Mỗi dòng: ảnh Geno tròn 44px + icon loại chính (loại có nhiều dòng nhất, theo thứ tự Mới→Sửa lỗi) góc dưới phải · chữ "**GEOXSPACE GXSx.xx**: tiêu đề 1, tiêu đề 2 và N thay đổi khác." (tối đa 2 dòng chữ) · dòng phụ "ngày · N thay đổi" (chưa đọc: chữ màu chính) · chấm màu chính bên phải nếu chưa đọc.
  - Bấm dòng → đóng bảng, mở thư của Geno cho bản đó, đánh dấu đã đọc. Bấm ra ngoài / Esc → đóng bảng.
- Khung tự bật sau cập nhật (whatsNewBoot) cũng đánh dấu các bản đã hiện là đã đọc.

## Thư của Geno gọn hơn (19/12/2026)
- Mở thành hộp giữa màn hình (`drawer(…, "wn")`), rộng tối đa 560px, cao theo nội dung (tối đa 88% màn hình, cuộn bên trong), không còn ngăn cao hết màn hình để trống.
- Geno 72px; khoảng cách các phần nhỏ lại.

## Ngăn Phát hành (chỉ trên máy) (19/12/2026)
- Chỉ hiện khi mở app ở localhost / 127.0.0.1 (`GEO.Pwa.isDev(hostname)`); web thật không có. Mở từ menu Cài đặt → "Phát hành".
- Trạng thái: bản trên máy (GXS + `?v=` của changelog cục bộ) · bản trên web (đọc `https://steveseo.github.io/geoworkspace/changelog.json`, không đọc được → "Chưa đủ dữ liệu") · bản nháp (số dòng).
- Soạn bản mới: số GXS gợi ý = `GEO.Pwa.nextGxs(bản lớn nhất máy/web)` (+0.01; có ô "Thay đổi lớn" → lên số nguyên tiếp theo .00); có thể sửa tay. Mỗi dòng: loại (Mới · Cải thiện · Loại bỏ · Sửa lỗi), tiêu đề, giải thích; thêm/xóa dòng. Bản nháp lưu trên máy (`geo-ui-reldraft`), không vào file sao lưu.
- Nút: Xem trước (mở thư của Geno với bản nháp) · Sao chép cho Claude (chép văn bản "Cập nhật GEO Workspace lên web" + JSON mục changelog) · Xóa bản nháp.
- Lịch sử: các bản trong changelog cục bộ (GXS · ngày · số thay đổi).
- Web app không tự đưa lên GitHub: người dùng dán nội dung đã chép cho Claude → Claude thêm vào `changelog.json`, đổi phiên bản 3 chỗ, chạy kiểm thử, đẩy lên.
- `GEO.Pwa.nextGxs(s, big)`: "GXS1.01" → "GXS1.02"; "GXS1.99" → "GXS2.00"; big → "GXS2.00"; rỗng/sai → "GXS1.00".
- `GEO.Pwa.gxsNum(s)`: "GXS1.05" → 105; sai → 0 (để so bản lớn hơn).

## Tốc độ mở app (19/12/2026)
- Đo trên web thật: 42 file `src/*.js` tải lần lượt (~0,3 giây/file) → ~14,6 giây mới hiện trang.
- Mọi thẻ `<script src="src/...">` trong `index.html` có `defer`: tải song song, vẫn chạy đúng thứ tự, chạy xong trước `DOMContentLoaded` (app.js khởi động ở sự kiện này). Thêm script mới cũng phải có `defer`.
- `sw.js` (cache `geo-app-2`, xóa cache cũ khi kích hoạt):
  - Địa chỉ có `?v=` (code, CSS, ảnh có số phiên bản) → lấy từ máy trước; chưa có mới tải mạng rồi lưu. Lưu bản mới thì xóa bản cùng file khác `?v=`.
  - Còn lại (`index.html`, `changelog.json`, `manifest.json`, ảnh không số) → lấy mạng trước, mất mạng dùng bản lưu (như cũ).
  - Trên localhost: mọi thứ lấy mạng trước (để thấy ngay code vừa sửa khi chưa đổi `?v=`).
  - Vì đổi phiên bản là đổi `?v=` trong `index.html` (lấy mạng trước), bản mới vẫn về ngay; không cần xóa cache tay.

## Đã đưa lên (19/12/2026)
- Kho công khai `steveseo/geoworkspace`, nhánh `main`, GitHub Pages: https://steveseo.github.io/geoworkspace/
- `.gitignore` loại: `.claude`, `dist-test`, `tham-khao-app`, `mau-thu`, `HANDOFF.md`, `CLAUDE.md`, `PLAN-DESIGN.md`, file .bat, zip.
- Ra bản mới: đổi phiên bản 3 chỗ → `git add -A` → `git commit` → `git push`. Khoảng 1 phút sau, app đang mở báo "Có phiên bản mới".

## Chưa làm
- Thêm `https://steveseo.github.io` vào Authorized JavaScript origins của OAuth Client ID (Google Cloud) để GSC/GA4 chạy.
- Kiểm tra quét trang, tiện ích, máy quét trên tên miền thật (có thể vướng CORS khác localhost).
