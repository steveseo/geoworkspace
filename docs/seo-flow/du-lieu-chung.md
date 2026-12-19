# Hợp đồng dữ liệu SEO A–Z (du-lieu-chung.md)

Ngày: 10/12/2026 · Trạng thái: **đã duyệt 10/12/2026, chưa code** · Căn cứ: BLUEPRINT 3.0 mục 5, 6, 12, 13, 19 và `src/db.js` (DB_VERSION 2, SCHEMA_VERSION 1, 17 bảng).

## 1. Nguyên tắc chung

| # | Nguyên tắc | Cách làm |
|---|---|---|
| 1 | Một loại dữ liệu, một bên ghi | Cột "Bên ghi" ở mục 3; bên khác chỉ đọc qua `GEO.Repo` |
| 2 | Kiểu dữ liệu | **Raw** (nguồn: GSC, GA4, CSV, crawl) · **Derived** (máy tính, có `algo_version`) · **Manual** (người dùng quyết định — máy không ghi đè) |
| 3 | Trường chung mọi bảng mới | `id`, `project_id`, `created_at`, `updated_at`, `deleted_at`, `row_version` — giống 17 bảng cũ, xóa mềm |
| 4 | Chống trùng | Mỗi bảng có **khóa tự nhiên**; `id` của bảng Raw tính từ khóa tự nhiên (băm) nên đồng bộ lại chỉ ghi đè, không thêm dòng |
| 5 | Thiếu dữ liệu | Để `null`, không ghi 0. Giao diện hiện "Chưa đủ dữ liệu" |
| 6 | Không gộp nguồn | GSC Position, Semrush Position, Ahrefs Position là dòng riêng, trường `source` riêng |
| 7 | Chuẩn hóa | URL theo `GEO.Shared.normUrl` (quy luật trong skill); từ khóa theo `normKw` (chữ thường, gộp khoảng trắng, chuẩn Unicode NFC, giữ dấu tiếng Việt) |
| 8 | Ghi lịch sử | Mọi ghi Manual và mọi đổi trạng thái Action ghi `activity_logs` trong cùng transaction. Ghi Raw hàng loạt chỉ ghi **một** dòng tóm tắt vào `seo_sync`, không ghi từng dòng vào `activity_logs` |
| 9 | Tên trong code | Kho IndexedDB dùng gạch dưới (`seo_kw`), tương ứng tên trong Blueprint (`seo.kw`) |
| 10 | Bí mật | Token OAuth, API key chỉ ở `app_meta` nhóm KEEP, không vào bản sao lưu |

## 2. Bản đồ tổng: Blueprint → kho thật

| Blueprint | Kho trong DB | Mới/có sẵn | Kiểu | Đợt tạo | Vào sao lưu |
|---|---|---|---|---|---|
| seo.project | `projects` + `app_meta.seo_cfg` | Có sẵn (thêm cấu hình) | Manual | 0 | Có |
| Đối thủ | `competitors` | Có sẵn | Manual | — | Có |
| seo.kw | `seo_kw` | **Mới** | Manual + Raw | 0 | Có |
| seo.pages | `seo_pages` | **Mới** | Raw + Manual | 0 | Có |
| seo.kw_page | `seo_kw_page` | **Mới** | Manual / Derived | 0 | Có |
| seo.rank | `seo_rank` | **Mới** | Raw | 0 | Có (xem 3.4) |
| seo.sync | `seo_sync` | **Mới** | Raw (nhật ký) | 0 | Có, chỉ 200 lần gần nhất |
| seo.actions | `issues` (mở rộng) | Có sẵn | Derived → Manual | 0 (thêm trường) | Có |
| seo.changelog | `activity_logs` (mở rộng) | Có sẵn | Nhật ký | 0 (thêm trường) | Có |
| GA4 | `seo_ga4` | Mới | Raw | 1 | Có |
| seo.analysis | `seo_analysis` | Mới | Derived | 2 | Không (tính lại được) |
| seo.content | `seo_content` | Mới | Manual | 3 | Có |
| seo.kpi | `seo_kpi` | Mới | Manual + Derived | 4 | Có |
| seo.ext | `seo_ext` | Mới | Raw | 5 | Có |
| Trang crawl | `crawl_pages` | Có sẵn | Raw | — | Không (như hiện nay) |

Chỉ tạo kho khi đến đợt dùng nó, để đợt 0 nhỏ và kiểm thử được.

## 3. Chi tiết các kho ưu tiên

### 3.1. `seo_kw` — Từ khóa

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| id | string (uuid) | ✓ | |
| keyword | string | ✓ | Cách viết hiển thị (lần đầu gặp hoặc người dùng sửa) |
| kw_norm | string | ✓ | `normKw(keyword)` — **khóa chống trùng** cùng `project_id` |
| topic_group | string \| null | | Manual hoặc gợi ý từ Topical Map (ghi `topic_source`) |
| topic_source | "manual" \| "tmap" \| null | | |
| search_intent | "info" \| "commercial" \| "transactional" \| "navigational" \| null | | `intent_source` như trên |
| intent_source | "manual" \| "rule" \| null | | |
| priority | "P1" \| "P2" \| "P3" \| null | | Manual |
| is_brand | boolean | ✓ | Theo danh sách thương hiệu trong `seo_cfg`; truy vấn thương hiệu không vào phân tích |
| status | "tracking" \| "candidate" \| "ignored" | ✓ | Từ GSC tự vào `candidate`; người dùng chuyển `tracking`/`ignored` |
| origin | "gsc" \| "csv" \| "manual" \| "semrush" \| "ahrefs" | ✓ | Nguồn đầu tiên tạo ra từ khóa |
| first_seen_at, last_seen_at | ISO \| null | | Cập nhật khi đồng bộ |

- Bên ghi: luồng F4 (tạo `candidate`, cập nhật `last_seen_at`) · người dùng (các trường Manual).
- Máy **không** đổi `status`, `priority`, `topic_group`, `search_intent` khi `*_source = "manual"`.
- Bên đọc: Keyword Management, Mapping, Ranking, Detection, Opportunity.
- Chỉ mục: `project_id`, `kw_norm`.

### 3.2. `seo_pages` — Trang

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| id | string | ✓ | |
| url | string | ✓ | Cách viết gốc gặp đầu tiên (giữ để mở trang) |
| url_norm | string | ✓ | **Khóa chống trùng** cùng `project_id`; dùng chung cách chuẩn hóa với crawl |
| canonical_norm | string \| null | | Lấy từ `crawl_pages` khi có |
| page_type | "home" \| "category" \| "product" \| "post" \| "page" \| "other" \| null | | Theo quy ước nền tảng (`/products/`, `/collections/`, `/blogs/`); người dùng sửa → `type_source="manual"` |
| type_source | "rule" \| "manual" \| null | | |
| page_status | "live" \| "redirect" \| "gone" \| "check" \| "unknown" | ✓ | Từ crawl: 404/410 → gone; 401/403/408/429/5xx → `check` ("Cần kiểm tra lại") |
| seen_in | mảng: "gsc","ga4","crawl","sitemap","csv" | ✓ | Nguồn đã thấy trang |
| first_seen_at, last_seen_at | ISO \| null | | |

- Bên ghi: F4 (từ GSC/GA4/crawl/CSV) · người dùng (`page_type`). Bên đọc: Mapping, Ranking, Audit, Content.
- Không sao chép dữ liệu crawl: chỉ trỏ bằng `url_norm` sang `crawl_pages`.
- Chỉ mục: `project_id`, `url_norm`.

### 3.3. `seo_kw_page` — Từ khóa ↔ trang (nhiều–nhiều, có lịch sử)

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| id | string | ✓ | |
| keyword_id, page_id | string | ✓ | Trỏ `seo_kw`, `seo_pages` |
| target_role | "primary" \| "secondary" \| "observed" | ✓ | `observed` = GSC thấy trang này nhận hiển thị cho từ khóa, chưa phải trang mục tiêu |
| decision | "manual" \| "suggested" \| "auto_observed" | ✓ | `suggested` chờ duyệt; chỉ `manual` mới là trang mục tiêu chính thức |
| priority | "P1"\|"P2"\|"P3"\|null | | |
| valid_from | ISO | ✓ | |
| valid_to | ISO \| null | | `null` = đang hiệu lực |
| is_current | boolean | ✓ | = `valid_to === null` (lưu sẵn để lọc nhanh) |
| change_reason | string | | Bắt buộc khi người dùng đổi trang mục tiêu |
| evidence | mảng tham chiếu | | Ví dụ `{type:"rank", id}` cho gợi ý |
| algo_version | string \| null | | Có khi `decision = suggested` |

- Khóa chống trùng: `keyword_id + page_id + target_role + is_current=true` — tối đa **một** dòng hiện hành cho mỗi bộ.
- Đổi trang mục tiêu: đóng dòng cũ (`valid_to = bây giờ`, `is_current=false`) + tạo dòng mới, cùng một transaction, ghi `activity_logs`. Không sửa đè, không xóa.
- Mỗi từ khóa tối đa một `primary` hiện hành; muốn đặt trang khác làm primary phải đóng dòng cũ.
- Máy chỉ được tạo `suggested` và `auto_observed`; không bao giờ đổi dòng `manual`.
- Chỉ mục: `project_id`, `keyword_id`, `page_id`.

### 3.4. `seo_rank` — Hiệu suất theo kỳ (Raw)

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| id | string | ✓ | **= băm** của khóa tự nhiên bên dưới → đồng bộ lại ghi đè đúng dòng |
| source | "gsc" \| "semrush" \| "ahrefs" \| "csv" | ✓ | |
| grain | "day" \| "week" \| "28d" \| "month" \| "custom" | ✓ | `28d` = một kỳ của lưới cố định (mốc 2024-01-01); `custom` = khoảng ngày của file nhập |
| period_start, period_end | "YYYY-MM-DD" | ✓ | |
| kw_norm | string \| null | | `null` = dòng tổng theo trang |
| url_norm | string \| null | | `null` = dòng tổng theo từ khóa |
| keyword_id, page_id | string \| null | | Gắn sau khi F4 tạo bản ghi; giữ `kw_norm/url_norm` để không phụ thuộc thứ tự |
| country, device, search_type | string | ✓ | Mặc định `"all"`, `"all"`, `"web"` |
| clicks, impressions | number \| null | | `null` khi nguồn không có |
| ctr, position | number \| null | | Giữ nguyên định nghĩa nguồn; không tính lại |
| volume, kd | number \| null | | Chỉ nguồn Semrush/Ahrefs/CSV |
| sync_id | string | ✓ | Trỏ `seo_sync` — truy xuất nguồn gốc |
| synced_at | ISO | ✓ | |

- **Khóa tự nhiên** (`dimension_hash`): `source | grain | period_start | period_end | kw_norm | url_norm | country | device | search_type`.
- Bên ghi: chỉ F1 (GSC), F3 (Import), F15 (Semrush/Ahrefs, đợt 5). Bên đọc: Ranking, Detection, Opportunity, KPI, Report.
- Lỗi đồng bộ: **không** ghi dòng 0; kỳ đó vắng dòng và `seo_sync` ghi `error` → Detection bỏ qua kỳ thiếu.
- GSC trả tối đa ~50.000 dòng/ngày/loại: nếu chạm trần ghi `seo_sync.truncated = true`; báo cáo ghi "dữ liệu có thể thiếu".
- Dung lượng: đề xuất lưu `grain = 28d` (giống `gsc.js` hiện tại) + `week` cho từ khóa `tracking`; không lưu theo ngày cho mọi truy vấn. Cần bạn xác nhận (mục 8).
- Chỉ mục: `project_id`, `keyword_id`, `page_id`, `period_start`.

### 3.5. `seo_sync` — Lịch sử đồng bộ và import

| Trường | Kiểu | Ghi chú |
|---|---|---|
| id | string | |
| job | "gsc" \| "ga4" \| "csv" \| "crawl" \| "analysis" \| "detect" \| ... | Tên luồng (tu-dong-hoa.md) |
| source | string | Nguồn dữ liệu |
| trigger | "schedule" \| "catchup" \| "manual" \| "event" | |
| period_start, period_end | string \| null | Kỳ dữ liệu xin lấy |
| status | "running" \| "ok" \| "partial" \| "error" \| "skipped" | |
| rows_in, rows_new, rows_updated, rows_rejected | number | |
| truncated | boolean | Chạm giới hạn dòng nguồn |
| mode | "merge" \| "replace" \| null | Import |
| file_name, file_sha256 | string \| null | Import: chặn nhập trùng cùng file |
| error | string \| null | Thông báo cho người dùng (không chứa token) |
| started_at, finished_at | ISO | |
| attempt | number | Lần thử (retry) |

Trạng thái độ mới theo nhóm dữ liệu (BLUEPRINT mục 5) lưu ở `app_meta.seo_fresh`:
`{ gsc: { last_synced_at, period_end, sync_status, data_status, error, next_sync_at }, ga4: {...}, crawl: {...} }`, với `data_status` ∈ Fresh / Stale / Missing / Error / Unverified, tính theo ngưỡng mục 6.

### 3.6. Action = `issues` mở rộng

Trường đang có: `title, description, solution, owner_name, impact, priority, status, finding_id, ai_run_id, misconception_id, source_type, started_at, due_date, completed_at, recheck_result, recheck_at, closed_by`.

| Trường thêm | Kiểu | Ghi chú |
|---|---|---|
| source_type | thêm giá trị `"seo_rule"` | Bên cạnh `manual`, Audit... |
| rule_code | string \| null | Ví dụ `RANK_DROP`, `CANNIBAL`, `LOW_CTR` |
| rule_version | string \| null | |
| finding_key | string \| null | **Khóa chống trùng**: `rule_code + đối tượng` (vd `RANK_DROP|kw:<id>`). Một `finding_key` chỉ có một Action chưa đóng |
| evidence | mảng `{type, id, note}` | Trỏ `seo_rank`, `crawl_pages`, `seo_kw_page`... |
| confidence | "high" \| "medium" \| "low" | Bằng chứng 1 URL tối đa `medium` |
| risk | "safe" \| "site_change" | `site_change` (đổi URL, canonical, robots, xóa, xuất bản) **luôn** cần duyệt |
| approval | "pending" \| "approved" \| "rejected" \| "auto" | `auto` chỉ cho quy tắc đã duyệt và `risk = safe` |
| baseline | object \| null | Ảnh chụp chỉ số lúc tạo (clicks, position, kỳ) — để đánh giá sau |
| evaluation | object \| null | `{ at, result: "improved"\|"no_change"\|"worse"\|"insufficient", metrics, note }` |
| eval_after_days | number \| null | Mặc định 28 |
| snooze_until | ISO \| null | Người dùng "để sau" |

- Trạng thái giữ nguyên các giá trị đang có của `issues`; thêm luồng: Đề xuất (`approval=pending`) → Đã duyệt → Đang làm → Xong → Đã đánh giá.
- Người dùng từ chối: `approval = rejected`, giữ bản ghi; máy không tạo lại cùng `finding_key` trong 90 ngày trừ khi bằng chứng mới mạnh hơn (tu-dong-hoa F8).
- Máy đóng việc chỉ khi `closed_by = "system"` như `planIssues` đang làm; không đóng việc người dùng tạo.

### 3.7. Change Log = `activity_logs` mở rộng

Trường đang có: `id, project_id, table_name, record_id, action, at, before, after`.

| Trường thêm | Kiểu | Ghi chú |
|---|---|---|
| reason | string \| null | Bắt buộc khi đổi trang mục tiêu, từ chối Action |
| changed_by | "user" \| "system:<job>" | Bản ghi cũ coi là `"user"` |
| sync_id | string \| null | Khi thay đổi do một lần đồng bộ |

`logChange()` thêm tham số tùy chọn `extra = {reason, changed_by, sync_id}`; lời gọi cũ không đổi.

### 3.8. Cấu hình dự án `app_meta.seo_cfg` (Manual)

`{ brand_terms: [], gsc_property, ga4_property, country, key_events: [], thresholds: {...}, schedule: {...}, budgets: { semrush_units, ahrefs_units } }`. Không chứa token. Vào sao lưu (không thuộc KEEP).

## 4. Ai ghi, ai đọc

| Kho | Bên ghi | Bên đọc |
|---|---|---|
| seo_kw | F4, người dùng | Mapping, Rank, Detect, Opportunity, Report |
| seo_pages | F4, người dùng | Mapping, Audit, Content, Detect |
| seo_kw_page | Người dùng (manual), F5 (suggested/observed) | Detect (cannibal, thiếu trang mục tiêu), Content |
| seo_rank | F1, F3, F15 | Rank, Detect, KPI, Report |
| seo_sync | Scheduler (mọi luồng) | Data Health, Dashboard |
| issues (Action) | F8 (tạo/đóng hệ thống), người dùng | Action Plan, Dashboard, F9 |
| activity_logs | `logChange` trong mọi transaction ghi | Lịch sử, Report |
| app_meta.seo_fresh | Scheduler | Data Health, Detect (bỏ qua dữ liệu Stale/Error) |

## 5. Nâng DB_VERSION và chuyển đổi bản sao lưu

| Bước | Nội dung |
|---|---|
| 1 | `DB_VERSION` 2 → 3; `onupgradeneeded` tạo `seo_kw, seo_pages, seo_kw_page, seo_rank, seo_sync` kèm chỉ mục. Không đụng kho cũ |
| 2 | `SCHEMA_VERSION` 1 → 2; `TABLES` thêm 5 kho mới (thành 22) |
| 3 | `issues`, `activity_logs` không cần nâng cấu trúc (IndexedDB không có cột); trường mới đọc với mặc định `null` |
| 4 | `backup.js migrate(data, 1)`: trên bản sao trong bộ nhớ — thêm mảng rỗng cho 5 kho mới; `issues` thiếu trường mới → `null`; `activity_logs` thiếu `changed_by` → `"user"` |
| 5 | Checksum kiểm tra trên dữ liệu gốc **trước** chuyển đổi (đã đúng trong `backup.js`) |
| 6 | Thêm khóa ngoại vào `FK`: `seo_kw_page.keyword_id → seo_kw`, `page_id → seo_pages`; `seo_rank.sync_id → seo_sync` (cho phép thiếu khi `seo_sync` đã cắt bớt) |
| 7 | Bản sao lưu schema 2 mở bằng app cũ → app cũ báo "phiên bản mới hơn" (đã có) |
| 8 | Hai tab: tab cũ nhận `onversionchange` và đóng kho (đã có) |
| 9 | Kiểm thử: mở kho v2 có dữ liệu → nâng v3 không mất bản ghi; khôi phục file schema 1 → đủ 22 bảng; khôi phục lỗi giữa chừng → dữ liệu hiện tại còn nguyên |

Mỗi đợt sau thêm kho thì lặp lại: DB_VERSION +1, SCHEMA_VERSION +1, thêm một hàm `migrate` bậc thang (1→2→3…).

## 6. Ngưỡng độ mới (đề xuất, cần bạn xác nhận)

| Nhóm | Fresh | Stale | Ghi chú |
|---|---|---|---|
| GSC | `period_end` ≤ 4 ngày trước hôm nay | > 4 ngày | GSC chậm 2–3 ngày là bình thường |
| GA4 | ≤ 2 ngày | > 2 ngày | |
| Crawl | ≤ cấu hình `crawlDays` của Tự lái | > ngưỡng | Dùng lại autopilot |
| Semrush/Ahrefs/CSV | ≤ 35 ngày | > 35 ngày | Dữ liệu thị trường theo tháng |
| Missing | Chưa từng có dữ liệu | | |
| Error | Lần đồng bộ gần nhất lỗi | | Dữ liệu cũ vẫn dùng được, ghi rõ |

## 7. Chỉ mục nhẹ nhiều dự án

- Mỗi dự án là kho riêng `geo-workspace-pN`; không gộp.
- Thêm khóa localStorage `geo-index` (cùng hậu tố bản dùng thử): `{ [slot]: { name, website, updated_at, gsc_last, clicks_28d, clicks_prev_28d, open_actions, pending_approvals, fresh: {gsc, ga4, crawl} } }`.
- Bên ghi: chính dự án đó, sau mỗi lần đồng bộ/đổi Action khi đang mở (F14). Dự án chưa mở lại thì số liệu cũ, hiển thị kèm ngày.
- Không chứa token, email; không vào bản sao lưu (tính lại khi mở dự án). Xóa dự án thì xóa mục tương ứng.
- Giới hạn ~1 KB/dự án, đủ cho hàng trăm dự án trong localStorage.

## 8. Câu hỏi đã chốt (10/12/2026: người dùng chọn "Dùng mặc định")

Câu 3 chưa có số thật: đợt 0 đo dung lượng bản sao lưu bằng dữ liệu giả 5.000 từ khóa × 12 kỳ và báo lại.

| # | Câu hỏi | Đã chốt |
|---|---|---|
| 1 | Lưu GSC theo kỳ nào? | 28 ngày cho mọi truy vấn + tuần cho từ khóa "đang theo dõi"; không lưu theo ngày |
| 2 | Cần tách quốc gia / thiết bị không? | Không, chỉ "all"; bật sau theo dự án |
| 3 | Bao nhiêu từ khóa / trang mỗi dự án lớn nhất? | Dùng để ước dung lượng sao lưu (mỗi dòng rank ~300 byte) |
| 4 | Ngưỡng mục 6 có hợp lý? | Như bảng |
| 5 | Danh sách thương hiệu nhập tay hay lấy từ Thực thể đã có? | Lấy từ Thực thể loại thương hiệu, cho sửa |
