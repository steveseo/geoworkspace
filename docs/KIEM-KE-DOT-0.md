# Kiểm kê Đợt 0 (15/12/2026)

Theo `docs/BLUEPRINT-2.1.md`. Chỉ đọc mã nguồn, không sửa code, không đổi dữ liệu.

## 1. Mốc kiểm thử trước khi thay đổi

| Bộ | Kết quả |
|---|---|
| `tests/edge-cases.html` | 285/285 đạt |
| `tests/plan-tests.html` | 49/49 đạt |
| `tests/seo-tests.html` | 103/103 đạt |

Phiên bản hiện tại: `?v=20261214zg`.

## 2. Cấu trúc ứng dụng

| Thành phần | File | Ghi chú |
|---|---|---|
| Khung và mọi màn hình | `src/app.js` (6.902 dòng) | Menu trong mảng `AREAS` (dòng 161), 14 mục, cột thứ 4 là nhóm |
| Kiểu giao diện | `assets/styles.css` (2.696 dòng) | |
| Thuật toán | `src/algo.js` (1.711 dòng) | Topical Map, Cannibalization, Striking distance, **Bài đang tụt**, Ưu tiên sửa trang, báo cáo tháng |
| Tính ở luồng nền | `src/worker.js` | Chạy `rv`, `tm`, `can`, `opp`, `ex`; tự quay về luồng chính nếu không tạo được worker |
| Cơ sở dữ liệu | `src/db.js` (`GEO.Repo`) | IndexedDB, DB_VERSION 4, SCHEMA_VERSION 3 |
| Sao lưu | `src/backup.js` | JSON có checksum SHA-256 (JCS), kiểm tra khóa ngoại, migrate 1→2→3 |
| Lưu an toàn | `src/save.js` (`SV`) | Có trạng thái chỉ đọc (`readonly`) |
| Tự lái | `src/autopilot.js` (logic) + `app.js` dòng 4310–4530 (chạy) | Xem mục 4 |
| GSC, GA4 | `src/gsc.js` | Xem mục 5 |
| Từ khóa, trang, kỳ lưới | `src/seo-engine.js` | Đợt SEO A–Z 1a–1e |
| Hồ sơ thực thể | `src/entsetup.js`, `src/profiles.js` | |
| Tìm nguồn ngoài | `src/extsrc.js` | Soạn truy vấn Google, tra Wikidata |
| Quét website | `src/crawler.js`, `src/fetcher.js`, `src/crw.js`, `src/crwplus.js` | Nguồn tải: tiện ích trình duyệt (`extension/`) hoặc máy quét (`scanner/`) |
| Kế hoạch kinh doanh | `src/plan.js` | |
| Gói bản test | `tools/tao-ban-test.ps1`, `GEO_EDITION = "trial"` | |

## 3. Cơ sở dữ liệu (`src/db.js`)

| Nhóm | Kho |
|---|---|
| Dự án | projects, project_domains, competitors |
| Audit | criteria, audits, findings, evidence, evidence_links |
| Thực thể | **entities, entity_relations** (đã có) |
| AI | prompts, ai_runs, ai_mentions, ai_citations, misconceptions |
| Việc | issues, activity_logs |
| SEO | seo_kw, seo_pages, seo_kw_page, seo_rank, seo_sync, seo_ga4 |
| Kỹ thuật (không vào sao lưu) | app_meta (key), crawl_pages (url) |

Quy ước đã có: mọi bản ghi có `project_id`, `row_version`, `created_at`, `updated_at`, `deleted_at` (xóa mềm); `activity_logs` ghi trước/sau; cài đặt máy (`KEEP`) giữ khi khôi phục.
Thực thể: có `verified`, `origin`, `same_as`, `attributes`. **Không cho đánh dấu Đã xác minh khi chưa có bằng chứng** (`NEED_SOURCE`); xóa bằng chứng cuối cùng thì tự hạ về chưa xác minh.
Việc (`issues`): đã có `confidence`, `risk`, `approval`, `evidence`, `baseline`, `evaluation`, `snooze_until`, `rule_code`, `finding_key`, `created_by`, `closed_by`. **Chưa có** `mode`, `source_module`, `priority_score`, `dedupe_key`, `auto_generated`, `last_evaluated_at`.

## 4. Tự lái hiện tại

| Mục | Hiện trạng |
|---|---|
| Logic | `GEO.Autopilot.due()` chọn việc đến hạn: gsc → ga4 → crw → crawl → psi → gemini → issues |
| Cấu hình | `app_meta.autopilot` (bật/tắt, số ngày mỗi loại, trần trang, trần Gemini mỗi tuần) |
| Trạng thái | `app_meta.autopilot_state` (lastGsc, lastGa4, lastCrawl, lastPsi, gemUsed, log 30 lần) |
| Khi nào chạy | Khi mở dự án (`maybeAutopilot`), mỗi dự án **một lần mỗi phiên** (`AP.started`), hoặc bấm chạy |
| Chống trùng | Chỉ biến `AP.running` trong bộ nhớ. **Hai tab có thể chạy cùng lúc** |
| Điểm lưu | **Chưa có.** Trạng thái chỉ ghi ở `apFinish` cuối lượt. Đóng app giữa chừng thì mất tiến độ của lượt đó (dữ liệu từng tác vụ đã ghi vẫn còn) |
| Thử lại | **Chưa có.** Lỗi gom vào `log.errors` |
| Hết quota | Có dừng riêng cho PageSpeed (429/403) và Gemini (429/400/403) |
| Lịch lặp | **Chưa có.** Không có hẹn giờ chạy lại khi app vẫn mở |
| Đợi việc khác | `apIdle()` chờ lần quét đang chạy, tối đa 3–6 giờ |
| Action Plan | `planIssues()` tạo việc cho Fail/Partial, đóng khi Pass, mở lại khi lỗi quay lại; không xóa việc người dùng tạo |
| Giao diện | Thẻ Tự lái cuối Tổng quan (`apCard`), ngăn cài đặt |

## 5. Đăng nhập GSC, GA4 (`src/gsc.js`)

- Google Identity Services, mô hình token, quyền chỉ đọc (`webmasters.readonly`, `analytics.readonly`).
- Token **chỉ trong bộ nhớ**, hết hạn khoảng 1 giờ, không ghi ổ đĩa, không vào sao lưu.
- Hệ quả: Tự lái chỉ lấy được GSC, GA4 khi người dùng đã đăng nhập trong phiên đó (`ready()`). Chạy GSC định kỳ dài hơn 1 giờ cần đăng nhập lại.
- URL Inspection API dùng được quyền `webmasters.readonly` hiện có (cần xác minh lại khi làm Đợt 7).

## 6. Bộ kiểm thử

| Bộ | Phạm vi | Cách viết |
|---|---|---|
| `edge-cases.js` | Thuật toán `algo.js` (Topical Map, Cannibalization, Striking distance, Bài đang tụt, báo cáo tháng) | `[mục, mô tả, kỳ vọng, hàm]`, so JSON |
| `plan-tests.js` | `plan.js` | Như trên |
| `seo-tests.js` | `seo-engine.js`, kho IndexedDB thật (`geo-workspace-seotest`), sao lưu và migrate | Hỗ trợ Promise |

**Chưa có kiểm thử** cho: `autopilot.js`, `entsetup.js`, `extsrc.js`, `gsc.js`, giao diện `app.js`.

## 7. Đối chiếu Blueprint 2.1 với hiện trạng

| Đợt | Đã có | Cần làm | Tác động |
|---|---|---|---|
| 1. Tách SEO · GEO | `AREAS` có cột nhóm; bản thử lọc `AREAS` | Thêm cột chế độ, nút chuyển, nhớ theo dự án, tự chuyển, Tổng quan theo chế độ, Việc làm hôm nay | `app.js`, `styles.css`. Không đổi DB |
| 2. Action Plan | `issues` có nhiều trường; `planIssues` đóng và mở lại | 6 trường mới, chấm điểm, gộp việc, Chờ dữ liệu | `db.js`, `backup.js` (mặc định cho file cũ như `ISSUE_V2`), `autopilot.js`. Không cần kho mới |
| 3. Tự lái | Xếp việc, nhật ký, dừng khi hết quota (PSI, Gemini) | Kho hàng đợi, điểm lưu, khóa giữa các tab (Web Locks API), thử lại, `need_auth`, hẹn giờ, màn điều khiển | Kho mới (DB_VERSION 5). Quyết định: hàng đợi có vào sao lưu không |
| 4. Entity | `entities`, `entity_relations`, `verified`, `NEED_SOURCE` | Nguồn và độ tin cậy cho từng thuộc tính, kiểm tra schema, phát hiện trùng | Có thể chỉ thêm trường, không cần kho mới |
| 5. Backlink | `extsrc.js` soạn truy vấn | `ent_links`, `ent_link_checks`, nhập file GSC Liên kết, kiểm tra trang nguồn, NAP, chấm điểm | Kho mới; tải trang qua tiện ích hoặc máy quét |
| 6. Content Decay | **`contentDecay` đã có** (90/90 ngày, 2 mức, 5 nguyên nhân), có ca kiểm thử | Thêm cách tính theo kỳ 28 ngày, suy giảm chủ đề, toàn site, mùa vụ, sinh việc gộp | `algo.js`, `worker.js`. Phải giữ đạt các ca cũ |
| 7. Index | Chưa có | `seo_index`, gọi URL Inspection, hàng đợi ưu tiên, trần lượt | Kho mới, `gsc.js` |
| 8. AI Visibility | `prompts`, `ai_runs`, `ai_mentions`, `ai_citations`, Gemini | Ghi phương pháp (API/giao diện), bộ câu hỏi theo ngành, tách Entity Visibility | Thêm trường |

## 8. Rủi ro đã thấy

| Rủi ro | Mức | Cách xử lý |
|---|---|---|
| Hai tab cùng chạy Tự lái, ghi trùng | Cao | Đợt 3: khóa Web Locks + `dedupe_key` |
| Token GSC hết hạn giữa lượt chạy dài | Trung bình | Đợt 3: trạng thái `need_auth`, không thử lại liên tục |
| Tăng DB_VERSION nhiều lần qua các đợt | Trung bình | Gom kho mới của Đợt 3, 5, 7 vào ít lần nâng cấp; mỗi lần có migrate sao lưu và ca kiểm thử |
| `app.js` rất lớn | Trung bình | Logic mới viết ở file riêng (như `autopilot.js`, `seo-engine.js`), `app.js` chỉ gọi |
| Đổi `contentDecay` làm hỏng ca cũ | Thấp | Thêm hàm mới, giữ hàm cũ |
| Tab nền bị trình duyệt tạm dừng | Trung bình | Điểm lưu sau mỗi tác vụ; ghi rõ giới hạn trong giao diện |

## 9. Câu hỏi cần chốt trước Đợt 1

| # | Câu hỏi | Đề xuất |
|---|---|---|
| 1 | Content Decay đã có. Đợt 6 là **nâng cấp** chứ không làm mới, đúng không? | Đúng |
| 2 | Hàng đợi Tự lái (Đợt 3) có vào file sao lưu không? | Không. Chỉ giữ nhật ký; hàng đợi tự dựng lại |
| 3 | Đợt 1 có thể bắt đầu ngay vì không đổi cơ sở dữ liệu | Bắt đầu Đợt 1 |
