# Tạo hồ sơ Entity & Brand tự động (15/12/2026)

Nút **"Tự điền từ website"** ở bước 1 của "Thiết lập hồ sơ nhanh". Chỉ dùng dữ liệu app đã có, không gọi dịch vụ ngoài.

## Nguồn và quy tắc

| Ô | Nguồn (ưu tiên trên xuống) | Ghi nguồn |
|---|---|---|
| Tên theo giấy phép | `legalName` trong schema Organization các trang đã quét → chữ "Công ty TNHH/Cổ phần …" trên trang | Schema / Chữ trên trang |
| Tên thương hiệu | `name` schema Organization trang chủ → `name` schema các trang | Schema trang chủ / Schema |
| Điện thoại | `telephone` schema trang chủ → link `tel:` trang chủ (tối đa 3, bỏ trùng theo 9 số cuối) | Schema / Link gọi |
| Mã số thuế | `taxID` schema → "MST/Mã số thuế: 10 số" trên trang | Schema / Chữ trên trang |
| Link mạng xã hội | `sameAs` (trang chủ + các trang), xếp vào Facebook/Maps/YouTube/Zalo/TikTok/LinkedIn | sameAs |
| Tên khác | Truy vấn Search Console có click, chứa từ riêng của thương hiệu (bỏ từ chung như công ty, tnhh, máy…), tối đa 3 | Search Console |
| Trang giới thiệu | URL đã quét có `gioi-thieu` hoặc `about` | Trang đã quét |

Dịch vụ/sản phẩm: giữ cách cũ (gợi ý từ menu ở bước 3).

## Nguyên tắc
- Hiện danh sách gợi ý có ô tick, mỗi dòng ghi nguồn. Mặc định tick các ô đang trống; ô đã có giá trị thì không tick (người dùng tự quyết ghi đè).
- Không tự lưu: chỉ điền vào bản nháp trình thiết lập; người dùng vẫn bấm "Lưu hồ sơ".
- Không có dữ liệu thì báo cần chạy Crawled Pages / kết nối Search Console.

Hàm thuần: `GEO.EntSetup.autoOrg(src)` → `[{ path, label, value, src }]`. Kiểm thử: tests/seo-tests.js mục 14.
