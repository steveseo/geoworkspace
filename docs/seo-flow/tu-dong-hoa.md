# Luồng tự động SEO A–Z (tu-dong-hoa.md)

Ngày: 10/12/2026 · Trạng thái: **đã duyệt 10/12/2026, chưa code** · Đi cùng `du-lieu-chung.md` (tên kho, trường). Nền: `src/autopilot.js` (Trợ lý vận hành).

## 1. Bộ lập lịch (nâng cấp từ autopilot.js)

| Điểm | Cách làm |
|---|---|
| Khi nào chạy | **Chỉ khi app đang mở.** Lúc mở dự án và mỗi 15 phút, gọi `due()` để lấy việc đến hạn. Kỳ bị lỡ khi tắt app được **bù** ngay lần mở sau (trigger `catchup`) |
| Bù kỳ lỡ | Mỗi luồng lưu `last_ok_period_end`. Lỡ nhiều kỳ → lấy đủ các kỳ còn thiếu, cũ trước mới sau, tối đa giới hạn nguồn (GSC 16 tháng) |
| Một tab chạy | Dùng khóa ghi giữa các tab đã có (`save.js`); tab chỉ đọc không chạy lịch |
| Không chạy trùng | Hàng đợi tuần tự trong bộ nhớ; luồng đang `running` không xếp thêm. Luồng `running` quá 30 phút (tab đóng giữa chừng) → coi là lỗi, cho chạy lại |
| Retry | Lỗi mạng/429/5xx: thử lại sau 1, 5, 15 phút (3 lần) rồi `error`. Lỗi 401/403 (hết hạn đăng nhập): không thử lại, báo người dùng kết nối lại |
| Chạy tay | Mỗi luồng có nút "Chạy ngay" (trigger `manual`) |
| Lịch sử | Mỗi lần chạy một dòng `seo_sync`; Trợ lý vận hành giữ `autopilot_state.log` 30 dòng như cũ |
| Cấu hình | `app_meta.autopilot` thêm: `gscDays`, `ga4Days`, `detect`, `evalActions`; mặc định tắt cho tới khi kết nối nguồn |
| Chuỗi phụ thuộc | Sự kiện qua `GEO.Bus`: dữ liệu đổi → đánh dấu "cần tính lại" → luồng sau tự xếp hàng (bảng mục 2) |

Hàm hiện có giữ nguyên chữ ký: `cfg(meta)`, `due(cfg, state, ctx)`, `planIssues`, `pushLog`. Thêm mã việc mới vào `due()`, phần chạy viết ở `src/seo-engine.js`.

## 2. Chuỗi luồng

```
F0 Khởi động/bù kỳ
 ├─ F1 GSC ─┐
 ├─ F2 GA4 ─┤
 ├─ F3 Import (tay) ─┤
 └─ Crawl (có sẵn) ──┤
                     ▼
           F4 Chuẩn hóa → seo_kw, seo_pages
                     ▼
           F5 Gợi ý mapping   F10 Độ mới dữ liệu
                     ▼
           F6 Biến động thứ hạng · F7 Phân tích (algo.js)
                     ▼
           F8 Tạo/đóng Action → chờ duyệt
                     ▼
           F9 Đánh giá Action · F11 KPI · F12 Báo cáo tháng
                     ▼
           F14 Cập nhật chỉ mục nhiều dự án
```

## 3. Chi tiết từng luồng

### F0. Khởi động và bù kỳ
| Mục | Nội dung |
|---|---|
| Kích hoạt | Mở dự án; mỗi 15 phút |
| Đầu vào | `app_meta.autopilot`, `autopilot_state`, `seo_fresh`, có token/kết nối hay không |
| Thuật toán | Với mỗi luồng bật: đến hạn nếu `olderThan(last_ok, days)` hoặc có kỳ chưa lấy; xếp hàng theo thứ tự F1, F2, crawl, rồi luồng phân tích |
| Đầu ra | Hàng đợi việc; trạng thái hiển thị "Đang đồng bộ…" ở thanh trên |
| Xác nhận | Không cần |
| Lỗi | Không có mạng → bỏ qua lượt, không đánh lỗi nguồn |

### F1. Đồng bộ GSC (dùng `gsc.js`)
| Mục | Nội dung |
|---|---|
| Kích hoạt | Lịch (`gscDays`, mặc định 7), bù kỳ, chạy tay |
| Đầu vào | Property đã chọn, token OAuth (chỉ trên máy), kỳ cần lấy |
| Thuật toán | Lấy query × page theo kỳ 28 ngày (như hiện tại) và tuần cho từ khóa `tracking`; phân trang tới hết hoặc chạm trần; chuẩn hóa `kw_norm`, `url_norm`; tính `id` = băm khóa tự nhiên; ghi `put` theo lô 500 dòng/transaction |
| Đầu ra | `seo_rank` (source `gsc`), một dòng `seo_sync`, cập nhật `seo_fresh.gsc`; phát `seo:rank-changed` |
| Xác nhận | Không cần (Raw) |
| Lỗi | Hết hạn đăng nhập → `error`, nhắc kết nối lại; chạm trần → `partial` + `truncated`; lỗi giữa chừng → lô đã ghi giữ lại (ghi đè được), `status=partial`, lần sau lấy lại kỳ đó |

### F2. Đồng bộ GA4 (dùng `webm.js`)
| Mục | Nội dung |
|---|---|
| Kích hoạt | Lịch (`ga4Days`, mặc định 7), bù kỳ, chạy tay |
| Đầu vào | Property GA4, sự kiện chính (`seo_cfg.key_events`) |
| Thuật toán | Landing page × kênh Organic Search theo kỳ 28 ngày: sessions, engaged sessions, key events. Chuẩn hóa `url_norm` |
| Đầu ra | Kho riêng `seo_ga4` (tạo ở đợt 1): `sessions, engaged, key_events` theo `url_norm` và kỳ |
| Lỗi | Như F1; property chưa có sự kiện chính → ghi "Chưa cấu hình", không tính 0 |

### F3. Import Excel/CSV (dùng `excel.js`)
| Mục | Nội dung |
|---|---|
| Kích hoạt | Người dùng chọn file |
| Thuật toán | Nhận cột theo mẫu (GSC, Semrush, Ahrefs, danh sách từ khóa, mapping); xem trước 20 dòng; kiểm kiểu từng dòng; tính `file_sha256` — trùng file đã nhập thì hỏi |
| Đầu ra | Dòng hợp lệ → kho tương ứng; dòng lỗi → danh sách "dòng N: lý do" tải về được; `seo_sync` (mode, số dòng) |
| Xác nhận | **Có**: người dùng bấm Nhập sau khi xem trước; chọn Gộp (mặc định) hoặc Thay thế (chỉ trong phạm vi nguồn + kỳ của file) |
| Lỗi | Lỗi > 50% dòng → không nhập, báo mẫu cột sai |

### F4. Chuẩn hóa thực thể từ khóa / trang
| Mục | Nội dung |
|---|---|
| Kích hoạt | Sau F1, F2, F3, crawl |
| Thuật toán | Với mỗi `kw_norm` mới (bỏ `is_brand`, bỏ truy vấn có lượt hiển thị dưới ngưỡng đủ dữ liệu) → tạo `seo_kw` `candidate`; với mỗi `url_norm` mới → `seo_pages`; cập nhật `last_seen_at`, `seen_in`, `page_status` (theo quy luật mã lỗi); gắn `keyword_id/page_id` vào `seo_rank` |
| Đầu ra | Bản ghi mới; phát `seo:entities-changed` |
| Xác nhận | Không (không đụng trường Manual) |
| Lỗi | Lỗi transaction → không ghi phần nào của lô, thử lại lượt sau |

### F5. Gợi ý trang mục tiêu (mapping)
| Mục | Nội dung |
|---|---|
| Kích hoạt | Sau F4; khi người dùng đặt từ khóa sang `tracking` |
| Thuật toán | Mỗi từ khóa `tracking` chưa có `primary` thủ công: trang nhận nhiều click nhất 2 kỳ 28 ngày liền → `suggested`; mọi trang có hiển thị → `observed`. Hai trang gần nhau (chênh click < 20%) → không gợi ý, chuyển F7 xét cannibalization |
| Đầu ra | `seo_kw_page` decision `suggested` / `auto_observed`, kèm `evidence` |
| Xác nhận | **Có**: người dùng Duyệt → thành `manual`; Bỏ qua → đóng dòng |
| Lỗi | Thiếu dữ liệu 1 kỳ → không gợi ý ("Chưa đủ dữ liệu") |

### F6. Biến động thứ hạng
| Mục | Nội dung |
|---|---|
| Kích hoạt | `seo:rank-changed` |
| Đầu vào | 2 kỳ liền nhau **cùng nguồn, cùng grain**, cả hai `seo_sync.status = ok` |
| Thuật toán | Với từ khóa `tracking` (và trang mục tiêu): tăng/giảm khi `|Δposition| ≥ 3` **và** impressions mỗi kỳ ≥ ngưỡng đủ dữ liệu; mất hiển thị khi kỳ trước ≥ ngưỡng và kỳ này không có dòng **trong khi đồng bộ ok**; trang giảm click ≥ 30% và ≥ 20 click |
| Đầu ra | Danh sách phát hiện (bộ nhớ + `seo_analysis` từ đợt 2) có bằng chứng 2 dòng `seo_rank` |
| Lỗi | Một kỳ lỗi/thiếu/`truncated` → "Không thể kết luận", không báo giảm |

### F7. Phân tích (dùng `algo.js`, không viết lại)
| Mục | Nội dung |
|---|---|
| Kích hoạt | `seo:rank-changed`, `seo:entities-changed`, crawl xong |
| Thuật toán | Cannibalization, Striking distance, Bài đang tụt, Topical Map như hiện tại; thêm: CTR thấp bất thường (CTR < 50% trung vị CTR của các từ khóa cùng vị trí làm tròn, trong chính dự án, cần ≥ 10 từ khóa so sánh); từ khóa `tracking` chưa có trang mục tiêu |
| Đầu ra | Kết quả kèm `algo_version`, `calculated_at`; khóa cache như quy tắc `can-N`, `tmap-N` |
| Lỗi | Thiếu dữ liệu → bỏ qua nhóm đó, ghi lý do |

### F8. Tạo / đóng Action
| Mục | Nội dung |
|---|---|
| Kích hoạt | Sau F6, F7, Audit |
| Thuật toán | Mỗi phát hiện → `finding_key`. Chưa có Action mở cùng khóa → tạo `issues` (`source_type=seo_rule`, `approval=pending`, `baseline`, `evidence`, `confidence`). Đã có → cập nhật bằng chứng, không tạo thêm. Bị từ chối < 90 ngày → không tạo lại, trừ khi mức nghiêm trọng tăng một bậc. Điều kiện hết (2 kỳ liền) → đóng với `closed_by=system`, chỉ nếu Action do máy tạo |
| Đầu ra | Action trong Kế hoạch hành động; huy hiệu "Chờ duyệt" (chữ màu, không nền) |
| Xác nhận | **Luôn cần** duyệt với `risk=site_change`. `approval=auto` chỉ cho quy tắc bạn đã duyệt trong danh sách (mặc định danh sách rỗng) |
| Lỗi | Bằng chứng 1 URL → `confidence` tối đa `medium`; thiếu dữ liệu → không đề xuất xóa/redirect/canonical |

### F9. Đánh giá Action
| Mục | Nội dung |
|---|---|
| Kích hoạt | Action `done` và đã qua `eval_after_days` (mặc định 28) + có kỳ dữ liệu mới ok |
| Thuật toán | So `baseline` với kỳ 28 ngày sau ngày hoàn thành, cùng nguồn: improved / no_change / worse theo ngưỡng như F6; thiếu kỳ → `insufficient`. Ghi "tương quan, chưa chứng minh nguyên nhân" |
| Đầu ra | `issues.evaluation`, `activity_logs` (`changed_by=system:F9`) |
| Xác nhận | Người dùng có thể sửa nhận xét (Manual, máy không ghi đè) |

### F10. Độ mới dữ liệu (Data Health)
| Mục | Nội dung |
|---|---|
| Kích hoạt | Sau mỗi luồng thu thập; khi mở app |
| Thuật toán | Tính `data_status` theo ngưỡng (du-lieu-chung mục 6) |
| Đầu ra | `app_meta.seo_fresh`; F6–F9, F11 không dùng nhóm `Error/Missing`, dùng `Stale` kèm cảnh báo |

### F11. KPI (đợt 4) · F12. Báo cáo tháng (đợt 4)
| Mục | Nội dung |
|---|---|
| Kích hoạt | F11: hết kỳ báo cáo + dữ liệu kỳ đó Fresh. F12: ngày 5 hằng tháng (GSC đã đủ tháng trước) hoặc lần mở app đầu tiên sau đó |
| Thuật toán | Theo định nghĩa KPI (`metric_code`, `aggregation`, `exclusion_rule`); chỉ so kỳ tương đương |
| Đầu ra | `seo_kpi.actual`, trạng thái Đạt / Chưa đạt / Đang theo dõi / Chưa đủ dữ liệu / Không thể kết luận; bản nháp báo cáo |
| Xác nhận | Báo cáo là **nháp** cho tới khi người dùng duyệt |

### F13. Crawl, PSI, Gemini — giữ nguyên Trợ lý vận hành hiện tại.

### F14. Chỉ mục nhiều dự án
| Mục | Nội dung |
|---|---|
| Kích hoạt | Sau F1, F8, đổi trạng thái Action, mở dự án |
| Đầu ra | Ghi `localStorage.geo-index[slot]` (du-lieu-chung mục 7) |
| Lỗi | localStorage đầy/không ghi được → bỏ qua, không ảnh hưởng dự án |

### F15. Semrush / Ahrefs API (đợt 5, sau khi thử thật)
Import CSV làm trước. API chỉ làm khi bạn có gói hỗ trợ; kiểm tra CORS; ngân sách units/tháng trong `seo_cfg.budgets`, hết ngân sách → `skipped`.

## 4. Việc máy không bao giờ tự làm

Đổi URL, xóa nội dung, sửa robots.txt, đổi canonical/schema, xuất bản bài, đổi trang mục tiêu `manual`, sửa kết luận người dùng, đưa token/API key vào bản sao lưu.

## 5. Câu hỏi đã chốt (10/12/2026: người dùng chọn "Dùng mặc định")

| # | Câu hỏi | Đã chốt |
|---|---|---|
| 1 | Ngưỡng biến động: Δ vị trí ≥ 3, click giảm ≥ 30% và ≥ 20 click? | Như đề xuất, sửa được trong `seo_cfg.thresholds` |
| 2 | Chu kỳ đồng bộ GSC / GA4 | 7 ngày, bù kỳ lỡ khi mở app |
| 3 | GA4 lưu chung `seo_rank` (source `ga4`) hay kho riêng `seo_ga4`? | Kho riêng `seo_ga4` (khóa: `period_start | period_end | url_norm`), tạo ở đợt 1. F2 ở trên đọc theo kho này |
| 4 | Quy tắc nào được tự tạo Action không cần duyệt? | Không có (tất cả chờ duyệt) ở đợt đầu |
| 5 | Ngày tạo báo cáo tháng | Ngày 5 |
