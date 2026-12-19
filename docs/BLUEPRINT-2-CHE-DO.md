# Blueprint: Tách 2 chế độ SEO · GEO và Backlink entity

Trạng thái: **Đã thay bằng `docs/BLUEPRINT-2.1.md`** (15/12/2026). Giữ file này làm lịch sử.

## 1. Mục tiêu

| Vấn đề | Hướng giải |
|---|---|
| Menu đang có 14 mục trong 1 không gian, quá nhiều | Chia làm 2 chế độ: **SEO** (website và Google), **GEO** (thương hiệu và AI) |
| Hai chế độ vẫn phải dùng cùng dữ liệu | Không tách cơ sở dữ liệu. Chế độ chỉ quyết định **hiện gì**, không quyết định **lưu gì** |
| Cần xây backlink thực thể mà không spam | Thêm thẻ **Backlink** trong Entity & Brand (chế độ GEO). App không tự đăng bài |

## 2. Chia mục menu

| Mục (`AREAS` trong app.js) | SEO | GEO | Ghi chú |
|---|---|---|---|
| overview — Tổng quan | ✓ | ✓ | Mỗi chế độ hiện chỉ số riêng |
| audit — Audit website | ✓ | | |
| webm — Web Analytics | ✓ | | |
| opp — Cơ hội SEO | ✓ | | |
| pages — Crawled Pages | ✓ | | |
| links — Internal Links | ✓ | | |
| cannibal — Cannibalization | ✓ | | |
| topicmap — Topical Map | ✓ | | |
| keywords — Keyword Research | ✓ | | |
| rival — Competitors | ✓ | | Có thể thêm vào GEO sau (đối thủ được AI nhắc tên) |
| ai — AI Visibility | | ✓ | |
| entity — Entity & Brand | | ✓ | Có thêm thẻ Backlink |
| action — Action Plan | ✓ | ✓ | Lọc việc theo chế độ |
| reports — Báo cáo | ✓ | ✓ | Lọc báo cáo theo chế độ |

Số mục: SEO 12, GEO 5.

**Bản dùng thử** (`GEO_EDITION = "trial"`): giữ nguyên, chỉ có chế độ SEO và ẩn nút chuyển.

## 3. Chuyển chế độ

| Mục | Thiết kế (phương án A) |
|---|---|
| Vị trí | Đầu menu trái, dưới tên dự án: hai chữ **SEO · GEO**. Chế độ đang dùng là chữ màu đậm 600, chế độ kia màu xám. Không viền, không nền |
| Ghi nhớ | `localStorage` `geo-mode` theo từng dự án (`{projectId: "seo" \| "geo"}`). Mặc định là `seo` |
| Đường dẫn | Giữ nguyên `#area`. Khi mở một mục không thuộc chế độ hiện tại (ví dụ từ đường dẫn cũ), app tự chuyển sang chế độ chứa mục đó |
| Khi chuyển | Nếu mục hiện tại có ở chế độ mới thì ở lại, không thì về Tổng quan |
| Liên kết chéo | Bấm vào liên kết dẫn sang mục của chế độ kia (ví dụ Audit → Entity) thì tự chuyển chế độ, có dòng báo nhỏ "Đã chuyển sang GEO" |

## 4. Dữ liệu dùng chung

| Dữ liệu | SEO dùng để | GEO dùng để |
|---|---|---|
| Dự án, tên miền | Tất cả | Tất cả |
| Dữ liệu quét trang | Audit, liên kết, chủ đề | Kiểm tra schema và thông tin thực thể trên trang |
| GSC (`seo_rank`, `seo_kw`) | Từ khóa, cơ hội | Tìm cụm thuộc tính thực thể cho Backlink |
| GA4 | Web Analytics | (Chưa dùng) |
| Hồ sơ Entity (`ent_setup`) | Gợi ý schema | Hồ sơ chính, nguồn ngoài, Backlink |
| Action Plan | Việc có `mode: seo` | Việc có `mode: geo` (việc cũ không có `mode` thì hiện ở cả hai) |
| Sao lưu, API key | Chung | Chung |

Không thêm kho IndexedDB cho việc tách chế độ.

## 5. Tổng quan theo chế độ

| SEO | GEO |
|---|---|
| Sức khỏe audit, số trang quét, cơ hội SEO, xu hướng click và hiển thị GSC, Tự lái | Điểm AI Visibility, hồ sơ nền tảng (x/y), nguồn ngoài chờ duyệt, backlink thực thể (có / mất / chưa có) |
| Thẻ **Việc làm hôm nay**: 3 việc SEO ưu tiên nhất | Thẻ **Việc làm hôm nay**: 3 việc GEO ưu tiên nhất |

Thiếu dữ liệu thì hiện "Chưa đủ dữ liệu", không tính là 0.

**Việc làm hôm nay:** lấy từ Action Plan, chỉ các việc chưa xong của chế độ đang mở. Xếp theo mức ưu tiên, rồi đến hạn, rồi đến ngày tạo. Mỗi dòng có nút mở thẳng màn liên quan. Không có việc nào thì ghi "Chưa có việc cần làm".

## 6. Backlink entity (chế độ GEO, thẻ trong Entity & Brand)

### 6.1 Luồng

| Bước | App làm | Người dùng làm |
|---|---|---|
| 1. Cụm thuộc tính | Đọc `seo_kw` / `seo_rank` (đã bỏ truy vấn thương hiệu, đủ lượt hiển thị). Gom thành cụm: Dịch vụ, Sản phẩm, Khu vực, Chuyên môn | Xem, chọn cụm cần xây |
| 2. Đối chiếu hồ sơ | Cụm chưa có trong `ent_setup` thì gợi ý "Thêm vào hồ sơ" | Duyệt |
| 3. Tìm nguồn | Mỗi cụm sinh truy vấn Google (dùng lại `GEO.ExtSrc.queries`): danh bạ ngành, báo địa phương, hiệp hội, trang so sánh, hỏi đáp | Mở và đánh giá: Phù hợp / Bỏ qua |
| 4. Bộ thông tin chuẩn | Soạn sẵn tên, mô tả ngắn (từ hồ sơ), địa chỉ, điện thoại, link đích, sameAs. Có nút sao chép từng ô | **Tự đăng** lên nguồn |
| 5. Theo dõi | Nhập file GSC Liên kết (Links → External, CSV), đánh dấu nguồn đã có link. Nút Kiểm tra: tải trang nguồn, tìm link về tên miền, so tên / điện thoại / địa chỉ với hồ sơ | Bấm kiểm tra |

### 6.2 Trạng thái mỗi nguồn

`Gợi ý` → `Phù hợp` → `Đã đăng` → `Có link` / `Mất link` / `Cần kiểm tra lại` (hoặc `Bỏ qua`).

Kết luận khi kiểm tra trang nguồn:

| Kết quả tải trang | Trạng thái |
|---|---|
| 200, có link về tên miền | Có link (ghi dofollow / nofollow / ugc / sponsored) |
| 200, không có link nhưng có tên thương hiệu | Chỉ nhắc tên |
| 200, không có cả link lẫn tên | Mất link |
| 404, 410, 4xx thường | Mất link |
| 401, 403, 408, 429, 5xx, lỗi kết nối | Cần kiểm tra lại |

Thông tin thực thể (NAP): so khớp sau khi bỏ dấu, chuẩn hóa số điện thoại (`GEO.Algo.phoneNorm`). Ghi Khớp / Lệch / Không thấy.

### 6.3 Dữ liệu mới

Kho `ent_links` (DB_VERSION +1, SCHEMA_VERSION +1, có migrate cho bản sao lưu cũ):

| Trường | Ý nghĩa |
|---|---|
| id, project_id | |
| cluster | Cụm thuộc tính (Dịch vụ: …) |
| source_url, source_host | URL đã chuẩn hóa theo quy luật dữ liệu |
| source_type | directory, news, association, qa, review, other |
| status | Như mục 6.2 |
| target_url | Link đích |
| rel | dofollow, nofollow, ugc, sponsored, null |
| nap | {name, phone, address}: match / diff / missing |
| origin | gsc_file, search, manual |
| checked_at, http_status | Lần kiểm tra gần nhất |
| note, created_at, updated_at, row_version | |

Ghi nhật ký vào `activity_logs` mỗi khi đổi trạng thái.

### 6.4 Không làm

- Tự đăng bài, tự điền form, tự tạo tài khoản, giải CAPTCHA.
- AI viết lại một bài thành nhiều bản để rải.
- Tính lượt hiển thị GSC là bằng chứng. Lượt hiển thị chỉ dùng để xét đủ hay thiếu dữ liệu.

## 7. Content Decay (chế độ SEO, thẻ trong Cơ hội SEO)

| Mục | Quy tắc |
|---|---|
| Dữ liệu | `seo_rank` theo trang, lưới kỳ 28 ngày (đã có từ đợt 1a) |
| Điều kiện "Đang tụt" | Click của trang giảm ở 2 kỳ liền nhau, và kỳ gần nhất thấp hơn kỳ cao nhất trong 6 kỳ gần nhất ít nhất 30% |
| Mức | Nặng: giảm ≥ 50% · Vừa: 30–50% |
| Thiếu dữ liệu | Dưới 3 kỳ có dữ liệu, hoặc kỳ cao nhất dưới 20 click → "Chưa đủ dữ liệu", không xếp mức |
| Kèm theo | Truy vấn mất nhiều click nhất, vị trí trung bình trước và sau. Có trùng ý định (Cannibalization) thì ghi chú thêm |
| Việc gợi ý | "Cập nhật nội dung" vào Action Plan. Không gợi ý xóa, redirect hay canonical |

## 8. Index Tracking (chế độ SEO, thẻ trong Audit website)

| Mục | Quy tắc |
|---|---|
| Nguồn | GSC URL Inspection API, dùng chung đăng nhập GSC đã có |
| Trang được kiểm tra | Trang trong sitemap và trang có click. Ưu tiên trang mới, trang đã sửa, trang Đang theo dõi |
| Giới hạn | Google cho khoảng 2.000 lượt mỗi ngày cho mỗi thuộc tính. App đặt trần 500 lượt mỗi lần chạy, nhớ chỗ đang dừng |
| Kết quả | Đã index · Chưa index (kèm lý do Google trả về) · Lỗi khi kiểm tra → "Cần kiểm tra lại" |
| Không làm | Gửi URL qua Google Indexing API (Google chỉ cho dùng với trang việc làm và livestream) |
| Kho mới | `seo_index` (url_norm, verdict, coverage, last_crawl, checked_at), có migrate cho bản sao lưu |

## 9. Để sau

| Tính năng | Lý do để sau |
|---|---|
| Bing Webmaster (chế độ GEO) | Bing là nguồn dữ liệu cho ChatGPT Search. Cần thêm đăng nhập và API key riêng |
| Competitors trong GEO | Chờ có dữ liệu đối thủ được AI nhắc tên |

## 10. Thứ tự làm

| Đợt | Nội dung | File dự kiến | Kiểm thử |
|---|---|---|---|
| 1 | Tách chế độ: `AREAS` thêm cột chế độ, nút chuyển, ghi nhớ, tự chuyển khi mở mục khác chế độ, Tổng quan theo chế độ, thẻ Việc làm hôm nay | src/app.js, assets/styles.css, index.html | edge-cases: lọc mục theo chế độ, ghi nhớ, tự chuyển; bản thử không đổi; Việc làm hôm nay xếp đúng thứ tự và trống thì có dòng báo |
| 2 | Action Plan và Báo cáo lọc theo chế độ | src/app.js, src/plan.js | plan-tests: việc cũ không có `mode` hiện ở cả hai |
| 3 | Backlink bước 1–2: cụm thuộc tính từ GSC, đối chiếu hồ sơ | src/entlink.js (mới), src/app.js | seo-tests: gom cụm, bỏ truy vấn thương hiệu, thiếu dữ liệu |
| 4 | Backlink bước 5: kho `ent_links`, nhập file GSC Liên kết, kiểm tra trang nguồn | src/db.js, src/backup.js, src/entlink.js | Migrate sao lưu, phân loại mã HTTP, so NAP |
| 5 | Backlink bước 3–4: tìm nguồn, bộ thông tin chuẩn | src/entlink.js, src/extsrc.js | Sinh truy vấn, sao chép |
| 6 | Content Decay | src/seo-engine.js, src/app.js | seo-tests: tụt 2 kỳ, ngưỡng 30% và 50%, thiếu kỳ, dưới 20 click |
| 7 | Index Tracking: kho `seo_index`, gọi URL Inspection, trần lượt chạy | src/gsc.js, src/db.js, src/backup.js, src/app.js | Phân loại kết quả, nhớ chỗ dừng, migrate sao lưu |

Mỗi đợt: tài liệu → ca kiểm thử → code; đổi phiên bản đủ 3 chỗ; chạy cả 3 bộ kiểm thử; thử giao diện ở 1440 và 1280/1024 cùng toàn khung app; ghi HANDOFF.

## 11. Cần người dùng chốt

| # | Câu hỏi | Đề xuất |
|---|---|---|
| 1 | Chia mục như mục 2 đã đúng chưa? Competitors có vào GEO không? | Như bảng; Competitors để SEO |
| 2 | Cách chuyển: A (đầu menu trái), B (thanh trên), C (2 đường dẫn riêng) | A |
| 3 | Làm đợt 1–2 (tách chế độ) trước rồi mới làm Backlink | Đồng ý |
| 4 | Nguồn ngoài cho Backlink: chỉ dùng tìm Google và file GSC, hay thêm API trả phí (Ahrefs, Semrush)? | Chỉ dùng cách miễn phí trước |
| 5 | Ngành hoặc thị trường chính, để soạn mẫu loại nguồn | Cần người dùng cho biết |
| 6 | Ngưỡng Content Decay (giảm 30%, 2 kỳ liền, tối thiểu 20 click) có hợp không? | Dùng ngưỡng này, chỉnh sau khi thử dữ liệu thật |
| 7 | Index Tracking: trần 500 lượt mỗi lần chạy có ổn không? | Đồng ý |
