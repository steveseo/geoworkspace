# Đợt 1 — SEO Core: đề xuất (chưa code)

Ngày: 14/12/2026 · Trạng thái: **đã duyệt 14/12/2026 (theo đề xuất: A, chờ chọn, ≥ 10 lượt hiển thị)** · 1a đang làm · Căn cứ: BLUEPRINT mục 14, `du-lieu-chung.md`, `tu-dong-hoa.md` (F1, F2, F3, F4, F5, F10, F14).

## 1. Hiện trạng liên quan

| Có sẵn | Đang làm gì | Dùng cho đợt 1 |
|---|---|---|
| `gsc.js` `pull()` | Kéo GSC → bản chụp trong `app_meta.webm.snaps` (truy vấn, trang, ngày) cho màn Web Analytics | Giữ nguyên, không đổi màn Web Analytics |
| `gsc.js` lấy 3 kỳ 28 ngày truy vấn × trang (Cannibalization) | Chỉ trong bộ nhớ/khóa cache | Dùng lại cách gọi này để ghi `seo_rank` |
| `webm.js` đọc CSV/Excel GSC, GA4 | Bản chụp Web Analytics | Dùng lại bộ đọc; ghi thêm vào kho SEO |
| Bản test (`tao-ban-test.ps1`) | **Bỏ `gsc.js`** → người test chỉ có Import | Import là đường chính, API là đường phụ |
| 5 kho SEO (đợt 0) | Rỗng | Bắt đầu có dữ liệu |

## 2. Phạm vi — chia 5 phần nhỏ, mỗi phần một phiên

| Phần | Nội dung | Luồng | Giao diện |
|---|---|---|---|
| 1a | **Ghi dữ liệu GSC vào kho**: sau mỗi lần kéo GSC hoặc nhập CSV GSC, ghi `seo_rank` (28 ngày, chống trùng bằng `rankId`), một dòng `seo_sync`, cập nhật `seo_fresh.gsc` | F1, F3, F10 | Không |
| 1b | **Tự tạo từ khóa và trang**: từ `seo_rank` tạo `seo_kw` (`candidate`, bỏ truy vấn thương hiệu) và `seo_pages`; gắn `keyword_id/page_id` | F4 | Không |
| 1c | **Màn Từ khóa và Trang**: danh sách từ khóa (lọc trạng thái, tìm), chuyển `candidate → tracking / ignored`, đặt ưu tiên; danh sách trang; số liệu kỳ gần nhất và kỳ trước | — | **Có** (xem mục 3) |
| 1d | **Trang mục tiêu**: gợi ý `suggested` theo F5, người dùng Duyệt / Bỏ qua / chọn trang khác (có lý do, lưu lịch sử) | F5 | Có, trong màn 1c |
| 1e | **GA4 và bộ lập lịch**: kho `seo_ga4` (DB_VERSION 4, migrate 2→3); thêm việc `gsc`, `ga4` vào `due()` của Tự lái, bù kỳ lỡ; chỉ mục `geo-index` | F2, F0, F14 | Một dòng trạng thái ở Tự lái |

Thứ tự đề xuất: 1a → 1b → 1c → 1d → 1e. Sau 1a–1b chưa có gì nhìn thấy, nhưng kiểm thử được.

## 2a. Chi tiết phần 1a (đã duyệt 14/12/2026, đang làm)

| Điểm | Cách làm |
|---|---|
| Kỳ 28 ngày cố định | Lưới kỳ 28 ngày tính từ mốc 2024-01-01 (`GEO.SEO.gridPeriods`). Kéo lại tuần sau trúng đúng kỳ cũ → ghi đè, không tạo kỳ chồng lấn. Kỳ mới nhất là kỳ đã kết thúc trước hôm nay − 3 ngày |
| Kéo từ API | Sau mỗi lần lấy Search Console (nút Cập nhật hoặc ngăn kết nối): lấy các kỳ còn thiếu trong 17 kỳ gần nhất (~16 tháng, giới hạn GSC), **mới trước cũ sau** (bị ngắt vẫn có kỳ mới nhất). Mỗi kỳ 2 lệnh: theo truy vấn, theo trang (tối đa 25.000 dòng) |
| Nhập file | Lần nhập file GSC có khoảng ngày rõ ràng → ghi theo đúng khoảng đó (`grain = 28d` nếu trùng một kỳ của lưới, ngược lại `custom`). Không rõ khoảng ngày → `seo_sync` ghi `skipped`, không đoán |
| Dòng ghi | Dòng theo truy vấn (`url_norm = null`) và dòng theo trang (`kw_norm = null`). Cặp truy vấn × trang chưa ghi ở 1a (vẫn ở Cannibalization; quyết định ở 1d) |
| Lọc | Truy vấn dưới 10 lượt hiển thị trong kỳ không ghi (câu hỏi 3). Hai cách viết trùng sau chuẩn hóa → cộng gộp, vị trí bình quân theo lượt hiển thị |
| Chạm trần | Đủ 25.000 dòng (API) hoặc đúng 1.000 dòng (file xuất từ giao diện GSC) → `truncated = true` |
| Ghi | Mỗi kỳ một transaction: các dòng `seo_rank` + một dòng `seo_sync` + `app_meta.seo_fresh.gsc`. Dòng Raw ghi đè nguyên dòng (`row_version` luôn 1). Không ghi `activity_logs` từng dòng |
| Lỗi | Lỗi một kỳ → `seo_sync.status = error`, kỳ khác vẫn chạy; 401/403 → dừng. Kỳ lỗi lần sau lấy lại |
| Dung lượng ước tính | Site 2.000 truy vấn + 500 trang: ~2.500 dòng/kỳ × 13 kỳ/năm ≈ 10 MB/năm trong bản sao lưu |

## 2b. Chi tiết phần 1b (làm 14/12/2026)

| Điểm | Cách làm |
|---|---|
| Khi nào chạy | Trong cùng transaction ghi `seo_rank` của 1a (mỗi kỳ / mỗi lần nhập file): đọc `seo_kw`, `seo_pages` của dự án, tạo/cập nhật, gắn `keyword_id/page_id` vào dòng sắp ghi. Lỗi → không ghi phần nào (F4) |
| Từ khóa mới | Mỗi `kw_norm` chưa có → `seo_kw` `status = candidate`, `origin` = `gsc` (API) hoặc `csv` (file), `keyword` = cách viết đã chuẩn hóa. Chỉ từ dòng đã qua ngưỡng 10 lượt hiển thị |
| Có dấu / không dấu | Khác `kw_norm` → hai từ khóa (giữ dấu), không gộp |
| Thương hiệu | Cụm từ thương hiệu = `seo_cfg.brand_terms` + tên dự án + thực thể Organization/Brand/LocalBusiness (như Xu hướng từ khóa), từ 3 ký tự. So khớp nguyên cụm, không phân biệt dấu. Khớp → vẫn tạo nhưng `is_brand = true` (không vào gợi ý theo dõi ở 1c) |
| Trang mới | Mỗi `url_norm` chưa có → `seo_pages`: `url` = `url_norm`, `page_status = unknown`, `seen_in = ["gsc"]` hoặc `["csv"]`, `page_type` theo đường dẫn (`/` → home; `/products/`, `/san-pham/` → product; `/collections/`, `/danh-muc/`, `/category/` → category; `/blogs/`, `/blog/`, `/tin-tuc/`, `/news/` → post; khác → `null`), `type_source = rule` khi đoán được |
| Đã có | Chỉ cập nhật `first_seen_at` (lùi), `last_seen_at` (tiến) theo kỳ, `is_brand` theo cấu hình hiện tại, thêm nguồn vào `seen_in`; `page_type` chỉ khi chưa `manual`. **Không** đổi `status`, `priority`, `topic_group`, `search_intent`, trường `manual`. Không đổi gì thì không ghi |
| Đã xóa (mềm) | Không tạo lại, không sửa; dòng `seo_rank` để `keyword_id/page_id = null` |
| Ngày thấy | `first_seen_at/last_seen_at` = `period_start/period_end` của kỳ (dạng ngày) |
| Nhật ký | Không ghi `activity_logs` từng từ khóa (như 1a); tăng `changes_since_backup` một lần; `seo_sync` ghi thêm `kw_new`, `pages_new` |

## 2c. Chi tiết phần 1c — cách trình bày (làm 14/12/2026)

Đầu màn Keyword Research thêm một hàng tab (kiểu `.seg` như Web Analytics): **Nghiên cứu** (nội dung cũ, giữ nguyên) · **Từ khóa** *n* · **Trang** *n*. Không thêm mục menu.

**Tab Từ khóa** — một thẻ:

| Phần | Nội dung |
|---|---|
| Câu giới thiệu | "Từ khóa tự lấy từ Search Console (≥ 10 lượt hiển thị/kỳ). Chọn từ nào theo dõi; máy không tự đổi lựa chọn của bạn." |
| Dòng kỳ | "Kỳ gần nhất 02/11–29/11/2026 · so với 05/10–01/11/2026". Không có kỳ trước liền trước → "Chưa đủ dữ liệu để so sánh" |
| Công cụ (một dòng) | Ô tìm (bỏ dấu khi so) · nhóm lọc: Chờ chọn *n* · Đang theo dõi *n* · Bỏ qua *n* · Thương hiệu *n* · ở "Chờ chọn" thêm nút **Theo dõi *k* từ gợi ý** |
| Bảng (cột thẳng hàng như Queries) | Từ khóa (dòng phụ: chữ xanh "Gợi ý theo dõi" nếu trong top 50; từ Đang theo dõi: dòng trang mục tiêu, mục 2d) · Click (dòng phụ: thay đổi so với kỳ trước) · Hiển thị · Vị trí · Ưu tiên (ô chọn —/P1/P2/P3) · Trạng thái (ô chọn Chờ chọn/Theo dõi/Bỏ qua). Sắp theo click kỳ gần nhất. 20 dòng/trang |
| Thiếu số | Từ khóa không có dòng trong kỳ gần nhất → "—"; thay đổi khi thiếu một trong hai kỳ → "—", rê chuột thấy "Chưa đủ dữ liệu" (không ghi 0) |
| Màn hẹp (≤ 1180px) | Ẩn cột Nguồn ở tab Trang; cột số thu còn 76px |

**Tab Trang** — một thẻ: câu giới thiệu · ô tìm · bảng: Trang (đường dẫn, mở tab mới) · Loại (ô chọn; đổi → `type_source = manual`) · Tình trạng (chữ màu: Chưa quét / Hoạt động / Chuyển hướng / Không còn / Cần kiểm tra lại) · Click (kèm thay đổi) · Hiển thị · Vị trí · Nguồn.

| Quy tắc | Cách làm |
|---|---|
| Gợi ý top 50 | Từ khóa `candidate`, không phải thương hiệu, có hiển thị trong kỳ gần nhất, sắp click rồi hiển thị giảm dần, lấy 50 (`GEO.SEO.suggestTrack`) |
| Kỳ | `GEO.SEO.periodStats(seo_rank, "kw"\|"url")`: kỳ gần nhất = kỳ kết thúc muộn nhất; kỳ trước = kỳ kết thúc gần nhất trước ngày bắt đầu kỳ gần nhất (không chồng lấn) |
| Ghi | Đổi trạng thái/ưu tiên/loại trang → `Repo.seoUpdate`: `row_version + 1`, ghi `activity_logs` (changed_by user). Nút gợi ý → một transaction cho cả nhóm |
| Chỉ xem | Tab chỉ xem / dự án mẫu: ô chọn và nút bị khóa |
| Trống | Chưa có dữ liệu → "Chưa có từ khóa. Lấy số liệu Search Console hoặc nhập file ở Web Analytics." |

## 2d. Chi tiết phần 1d — trang mục tiêu (làm 14/12/2026; chọn: API, chỉ từ đang theo dõi)

| Điểm | Cách làm |
|---|---|
| Số liệu cặp | Dòng `seo_rank` có cả `kw_norm` và `url_norm`, **chỉ cho từ khóa Đang theo dõi** (không thương hiệu). API: mỗi lần lấy GSC, kéo lại truy vấn × trang cho **2 kỳ lưới gần nhất** (`seo_sync.job = gsc_pair`), nên từ mới theo dõi có ngay số liệu. File: bảng truy vấn + trang (Looker) ghi theo khoảng ngày của file |
| Chạy F5 | Sau khi ghi cặp, và khi bạn chuyển từ khóa sang Đang theo dõi: `Repo.seoMapRun` (một transaction) dùng `GEO.SEO.mapPlan` |
| Hai kỳ | Kỳ gần nhất của cặp và kỳ ngay trước, **liền nhau** (ngày đầu kỳ sau = ngày cuối kỳ trước + 1). Không đủ → "Chưa đủ dữ liệu (cần 2 kỳ liền)" |
| Gợi ý | Ở cả hai kỳ, cùng một trang nhận nhiều click nhất và trang thứ hai kém hơn ≥ 20% → `suggested` (role primary, `evidence` = 2 dòng `seo_rank`, `algo_version`). Hai trang chênh < 20% → không gợi ý, ghi "Hai trang nhận click gần bằng nhau" (xét ở Cannibalization). Trang dẫn đầu khác nhau giữa hai kỳ → "Trang dẫn đầu đổi giữa hai kỳ". Không có click → "Chưa có click" |
| Observed | Mọi trang có hiển thị trong kỳ gần nhất → `auto_observed` (role observed); trang không còn → đóng dòng |
| Máy không ghi đè | Đã có trang mục tiêu `manual` → không gợi ý (đóng gợi ý cũ). Gợi ý bạn đã Bỏ qua (cùng trang) → không gợi ý lại. Không bao giờ sửa dòng `manual` |
| Duyệt / Bỏ qua / Chọn khác | Duyệt: đóng dòng gợi ý, mở dòng `manual`. Bỏ qua: đóng, `change_reason = user_dismissed`. Chọn khác / Đổi: chọn trang (trang đang có hiển thị trước, rồi mọi trang) + **lý do bắt buộc** → đóng dòng `manual` cũ và gợi ý, mở dòng mới. Mỗi lần ghi `activity_logs`. Đóng = `valid_to`, `is_current = false`; không xóa |
| File nhập | Cặp chỉ lưu cho từ đã Đang theo dõi lúc nhập: chọn theo dõi xong cần nhập lại file 2 kỳ (API thì tự lấy lại 2 kỳ mỗi lần) |
| Giao diện | Tab Từ khóa, lọc Đang theo dõi: dòng phụ dưới từ khóa: "Trang mục tiêu: /đường-dẫn · Đổi" hoặc "Gợi ý trang: /đường-dẫn · Duyệt · Bỏ qua · Chọn khác" hoặc lý do chưa gợi ý · Chọn trang. Chọn khác mở một dòng bên dưới: ô chọn trang, ô lý do, Lưu, Hủy. Không thêm cột |

## 2e. Chi tiết phần 1e — GA4, lịch Tự lái, chỉ mục (làm 14/12/2026)

| Điểm | Cách làm |
|---|---|
| Kho `seo_ga4` | `DB_VERSION` 3 → 4, `SCHEMA_VERSION` 2 → 3, `TABLES` thêm `seo_ga4` (23 kho). Trường: `id` (= băm `ga4\|grain\|period_start\|period_end\|url_norm\|channel`), `project_id, source "ga4", grain, period_start, period_end, url_norm, page_id, channel ("organic" \| "all"), sessions, engaged, key_events, sync_id, synced_at`. Chỉ mục `project_id, url_norm, period_start` |
| Sao lưu | `migrate` 2 → 3 thêm `seo_ga4: []`. File schema 1 → bước 1→2 rồi 2→3 |
| GA4 qua API | `GEO.GSC.ga4Pull`: trang đích (landingPage) × kênh **Organic Search**, lưới kỳ 28 ngày; kỳ mới nhất kết thúc ≤ hôm nay − 1; lấy các kỳ còn thiếu trong 17 kỳ (job `ga4`). URL = tên miền dự án + đường dẫn GA4 → `url_norm`. Trang mới → `seo_pages` (`seen_in` ga4). Cập nhật `seo_fresh.ga4` |
| GA4 từ file | Bảng trang của file GA4 có khoảng ngày rõ → ghi kỳ `custom`, `channel = "all"` (file không lọc kênh). Không rõ khoảng → `skipped` |
| Sự kiện chính | Ghi đúng số GA4 trả về; giao diện ghi chú "theo sự kiện chính đã cấu hình trong GA4" (máy không biết property có cấu hình hay chưa) |
| Lịch Tự lái | `cfg` thêm `gscDays`, `ga4Days` (mặc định 7; 0 = tắt). `due()` thêm việc `gsc` khi đã đăng nhập GSC và (quá hạn hoặc còn kỳ thiếu), `ga4` tương tự; xếp **trước** crawl. Chưa đăng nhập trong phiên → không xếp việc (bộ ghi nhớ đăng nhập Google chỉ có trong phiên). Tab chỉ xem → không chạy |
| Bù kỳ lỡ | Do `missingPeriods` trên lưới: tắt app 3 tuần → mở lại lấy đủ các kỳ thiếu |
| Giao diện Tự lái | Ngăn cài đặt: thêm một hàng 2 ô chọn "Search Console", "GA4" (Tắt / Mỗi tuần / 2 tuần / Mỗi tháng) và 2 dòng điều kiện (đã đăng nhập?). Thẻ Tự lái ở Tổng quan: **một dòng** "Dữ liệu: GSC Fresh (tới 29/11) · GA4 Missing" |
| `geo-index` | localStorage `geo-index` + hậu tố bản dùng thử: `{ [slot]: { name, website, updated_at, gsc_last, clicks_28d, clicks_prev_28d, open_actions, pending_approvals: null, fresh } }`, ghi khi mở dự án và sau mỗi lần đồng bộ (`GEO.SEO.indexEntry`). Không token/email; lỗi ghi → bỏ qua. Chưa có màn hiển thị (đợt sau) |

## 3. Giao diện (đã chọn A: gộp vào Keyword Research)

| Cách | Mô tả | Ưu | Nhược |
|---|---|---|---|
| A (đề xuất) | Gộp vào mục **Keyword Research** có sẵn: thêm tab "Đang theo dõi" và "Trang" | Không thêm mục menu, không đổi chiều cao menu | Keyword Research dài hơn |
| B | Thêm mục menu mới **Từ khóa & Trang** trong nhóm "Kiểm tra" | Tách bạch | Thêm 1 mục menu (phải đo menu ở 800/900px) |

Chung cho cả hai: một câu giới thiệu, bảng cột thẳng hàng như bảng Queries, nhãn trạng thái chỉ chữ màu, "Chưa đủ dữ liệu" khi thiếu kỳ.

## 4. Quy tắc dữ liệu áp dụng

| Quy tắc | Cách làm |
|---|---|
| Đồng bộ lại không trùng | `seo_rank.id = rankId(khóa tự nhiên)`, ghi `put` theo lô 500 dòng |
| File CSV GSC chỉ có bảng truy vấn và bảng trang riêng | Ghi dòng chỉ có `kw_norm` (url `null`) và dòng chỉ có `url_norm` (kw `null`); không ghép thành cặp |
| Truy vấn thương hiệu | Đánh `is_brand`, không vào danh sách gợi ý theo dõi |
| Máy không ghi đè | Không đổi trạng thái/ưu tiên/trang mục tiêu do bạn đặt |
| Lỗi đồng bộ | Không ghi số 0; `seo_sync.status = error`, kỳ đó vắng |
| Bản test không có API | Màn 1c vẫn chạy với dữ liệu nhập CSV |

## 5. Kiểm thử sẽ thêm (trước khi code từng phần)

| Phần | Ca chính |
|---|---|
| 1a | Kéo 2 lần cùng kỳ → số dòng không đổi; CSV chỉ có bảng truy vấn → dòng `url_norm = null`; lỗi giữa chừng → `partial`, lô đã ghi còn |
| 1b | Truy vấn có dấu/không dấu khác nhau → hai từ khóa (giữ dấu); truy vấn thương hiệu → `is_brand`; từ khóa đã `ignored` không bị đổi |
| 1d | Trang chênh click < 20% → không gợi ý; chỉ 1 kỳ → "Chưa đủ dữ liệu"; đổi trang mục tiêu → dòng cũ đóng, dòng mới mở, có lý do |
| 1e | Lỡ 3 tuần → bù đủ kỳ; tab chỉ xem không chạy lịch; khôi phục file schema 2 → có `seo_ga4` rỗng |

## 6. Câu hỏi cần bạn trả lời

| # | Câu hỏi | Đề xuất |
|---|---|---|
| 1 | Giao diện theo cách A hay B (mục 3)? | A |
| 2 | Từ khóa mới từ GSC: tự vào "Đang theo dõi" hay chờ bạn chọn? | Chờ bạn chọn (vào `candidate`); gợi ý sẵn top 50 theo click |
| 3 | Ngưỡng lượt hiển thị tối thiểu để tạo từ khóa (lọc truy vấn đuôi dài) | ≥ 10 lượt hiển thị trong 28 ngày |
| 4 | Bắt đầu từ phần 1a ngay sau khi duyệt? | Có |
