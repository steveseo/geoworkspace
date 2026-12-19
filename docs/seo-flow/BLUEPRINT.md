# BLUEPRINT: SEO INTELLIGENCE WORKSPACE — Quy trình SEO A–Z, bản 3.0

Ngày: 10/12/2026 · Trạng thái: **đề xuất hoàn thiện, chờ duyệt, chưa viết code** · Nền tảng: mở rộng GEO Intelligence Workspace hiện tại.
Bản trước: `BLUEPRINT-v2.md`. Mục 19 là phần đối chiếu với mã nguồn thật (do Claude viết sau khi đọc code); các mục 1–18 là định hướng do người dùng chốt.

## 0. Ba quyết định đã chốt

| Quyết định | Nội dung |
|---|---|
| Đối tượng | Một người vận hành nhiều dự án; kiến trúc sẵn sàng mở rộng thành nhóm |
| Nguồn dữ liệu | GSC, GA4, Semrush, Ahrefs, Import Excel/CSV |
| Tự động hóa | Tối đa: máy thu thập, phân tích, phát hiện, đề xuất, theo dõi; người dùng phê duyệt quyết định quan trọng |

Trục vận hành chính: **Thu thập → Chuẩn hóa → Phân tích → Phát hiện → Đề xuất → Phê duyệt → Thực thi → Đánh giá.** Không xây theo kiểu mỗi bước SEO là một màn hình nhập liệu.

## 1. Mục tiêu và định hướng

**Mục tiêu:** không gian làm việc SEO cá nhân hỗ trợ toàn bộ vòng đời dự án; tự động hóa tối đa phần xác định được bằng dữ liệu và thuật toán. Người vận hành tập trung vào: định hướng chiến lược, xác nhận nhận định quan trọng, phê duyệt kế hoạch, kiểm soát chất lượng, đánh giá kết quả thực tế.

**Đối tượng:** giai đoạn đầu một người, nhiều dự án, mỗi dự án dữ liệu và cấu hình độc lập. Mở rộng sau: nhiều thành viên, phân quyền theo dự án và vai trò, giao việc, lịch sử người thực hiện. Không xây cộng tác nhiều người ngay nếu làm tăng đáng kể độ phức tạp.

**Nguyên tắc thiết kế:**
1. Dữ liệu chỉ lưu một nơi.
2. Tận dụng tối đa dữ liệu và chức năng GEO hiện tại.
3. Ưu tiên thuật toán xác định được thay vì AI.
4. Không tự suy diễn khi thiếu dữ liệu.
5. Phân biệt dữ liệu thực tế, kết quả tính toán và nhận định thủ công.
6. Máy tự xử lý công việc lặp lại.
7. Người dùng kiểm soát quyết định quan trọng.
8. Không thêm màn hình nhập liệu nếu tự thu thập hoặc tái sử dụng được.
9. Mọi kết luận kiểm tra được nguồn gốc.
10. Không đánh đổi độ tin cậy để lấy mức tự động hóa.

## 2. Kiến trúc tổng thể

| Thành phần | Vai trò |
|---|---|
| GEO.Repo | Kho dữ liệu duy nhất (IndexedDB) |
| GEO.Bus | Thông báo thay đổi dữ liệu |
| GEO.Shared | Hàm chuẩn hóa và tiện ích dùng chung |
| GEO.Analyzer | Phân tích và tính toán (xem mục 19: trùng tên với module đang có) |
| SEO.Connectors | Kết nối GSC, GA4, Semrush, Ahrefs, Import |
| SEO.Engine | Điều phối quy trình tự động |
| SEO.Flow | Nghiệp vụ và giao diện SEO |
| GEO.App | Chức năng GEO hiện tại |
| SEO.Action | Phát hiện, đề xuất, hành động |

**Trao đổi dữ liệu:**
- Mỗi loại dữ liệu có một chủ sở hữu ghi; module khác đọc qua hợp đồng dữ liệu, không sao chép dữ liệu gốc.
- GEO.Bus chỉ báo thay đổi, không phải kho. Bên nhận đánh dấu cần tính lại rồi đọc bản mới nhất từ Repo.
- Kết quả phân tích có phiên bản thuật toán và thời điểm tính.

**Luồng chung:** Thu thập → Kiểm tra → Chuẩn hóa → Lưu → Phân tích → Phát hiện → Đề xuất → Phê duyệt → Thực thi → Đánh giá. Mỗi công đoạn có trạng thái riêng, chạy lại độc lập được.

**Mở rộng:**

| Giai đoạn cá nhân | Giai đoạn nhiều người |
|---|---|
| IndexedDB, một trình duyệt chính, một người vận hành, một kho dữ liệu cho mỗi dự án | Backend + cơ sở dữ liệu dùng chung, tài khoản, phân quyền, đồng bộ thiết bị, kiểm soát xung đột ghi, nhật ký truy cập |

Không giả định IndexedDB tự đồng bộ giữa nhiều người hoặc nhiều trình duyệt.

## 3. Cấu trúc sản phẩm — 4 phân hệ

| Phân hệ | Gồm |
|---|---|
| SEO Strategy | Project Management, KPI và mục tiêu, Competitors, Keyword Research, Keyword Management, Keyword Mapping, Topical Map, Search Intent, Content Gap |
| SEO Execution | Technical Audit, Onpage Optimization, Internal Link, Content Brief, Content Calendar, Content Management, Action Plan, Task Management, Change Log |
| SEO Intelligence | Ranking Monitor, Keyword Intelligence, Cannibalization, SEO Opportunity, Content Intelligence, Backlink Analysis, Competitor Analysis, Entity & Brand, GEO Visibility, SEO Health Assessment |
| SEO Performance | GSC Analytics, GA4 Analytics, Organic Performance, Conversion Tracking, KPI Tracking, Project Performance, Monthly Report, Commitment Evaluation |

## 4. Quy trình SEO A–Z

| Bước | Nghiệp vụ | Tự động hóa |
|---|---|---|
| 1 | Tiếp nhận dự án | Tạo cấu hình, kết nối dữ liệu, baseline và KPI |
| 2 | Nghiên cứu từ khóa | Thu thập, chuẩn hóa, phân nhóm, phân tích cơ hội |
| 3 | Kiến trúc nội dung | Topical Map, Keyword Mapping, Content Gap |
| 4 | Audit kỹ thuật | Crawl, phân tích lỗi, mức ảnh hưởng |
| 5 | Tối ưu onpage | Phân tích trang theo từ khóa mục tiêu |
| 6 | Sản xuất nội dung | Brief, outline, lịch xuất bản |
| 7 | Offpage và thương hiệu | Backlink, Entity, Brand, GEO |
| 8 | Theo dõi thứ hạng | Đồng bộ, phát hiện tăng giảm, xu hướng |
| 9 | Quản lý công việc | Tự tạo đề xuất việc, theo dõi, đánh giá |
| 10 | Báo cáo | Tự tổng hợp số liệu, KPI, kết quả, nhận định |
| 11 | Đánh giá cam kết | Đánh giá cơ hội đạt mục tiêu dựa trên bằng chứng |

Không bắt buộc đi lần lượt 11 bước; module chạy độc lập và trao đổi khi có thay đổi.

## 5. Nguồn dữ liệu và kết nối

| Nguồn | Dữ liệu | Mục đích |
|---|---|---|
| GSC | Query, Page, Click, Impression, CTR, Position | Hiệu suất tìm kiếm thực tế |
| GA4 | Organic traffic, Landing page, Engagement, Key events | Hành vi và chuyển đổi |
| Semrush | Volume, KD, SERP, Competitors, Backlink | Nghiên cứu, thị trường |
| Ahrefs | Keyword, Organic keywords, Backlink, Referring domains, SERP | SEO và đối thủ |
| Excel/CSV | Dữ liệu xuất từ công cụ và dữ liệu thủ công | Bổ sung dữ liệu ngoài |

**Tích hợp:**
- GSC, GA4: API chính thức, OAuth, chọn đúng property, lưu lịch sử đồng bộ, tự cập nhật theo lịch, đồng bộ lại dữ liệu cũ khi cần.
- Semrush, Ahrefs: API chính thức nếu tài khoản có quyền; không giả định miễn phí; luôn cho Import CSV; không thu thập trái điều khoản; có giới hạn truy vấn và ngân sách.
- Excel/CSV: mẫu chuẩn, tự nhận cột, xem trước, kiểm tra kiểu và trùng, báo lỗi theo dòng, chọn Replace hoặc Merge theo loại dữ liệu, lưu nguồn và thời điểm nhập.

**Ưu tiên nguồn:** không gộp chỉ số tương tự từ nhiều công cụ thành một giá trị. GSC Position, Semrush Position, Ahrefs Position giữ nguyên định nghĩa và nguồn gốc riêng.

**Độ mới dữ liệu:** mỗi nhóm có `last_synced_at`, `period_start`, `period_end`, `source`, `sync_status`, `data_status`, `error`, `next_sync_at`. Trạng thái: Fresh, Stale, Missing, Error, Unverified. Ngưỡng Fresh/Stale theo loại dữ liệu và kỳ báo cáo, không dùng một ngưỡng chung.

## 6. Mô hình dữ liệu (dự kiến, chưa khóa tên — xem mục 19)

| Nhóm | Khóa | Nội dung |
|---|---|---|
| Project | `seo.project` | Dự án, cấu hình, đối thủ, mục tiêu |
| Keyword | `seo.kw` | Từ khóa |
| Page | `seo.pages` | Trang mục tiêu, URL chuẩn |
| Mapping | `seo.kw_page` | Quan hệ từ khóa – trang |
| Ranking | `seo.rank` | Lịch sử hiệu suất từ khóa |
| Content | `seo.content` | Bài viết, brief, trạng thái |
| KPI | `seo.kpi` | Mục tiêu và kết quả |
| External | `seo.ext` | Dữ liệu Semrush, Ahrefs, CSV |
| Actions | `seo.actions` | Phát hiện, đề xuất, công việc |
| Change Log | `seo.changelog` | Lịch sử thay đổi |
| Sync | `seo.sync` | Lịch sử đồng bộ và import |
| Analysis | `seo.analysis` | Kết quả phân tích + phiên bản thuật toán |

Dữ liệu GEO hiện có (`crawl`, `meta.webm`, `meta.can`, `meta.tmap`…) dùng tiếp theo hợp đồng đã kiểm tra.

| Bảng | Trường |
|---|---|
| `seo.kw` | keyword_id, keyword, normalized_keyword, topic_group, search_intent, priority, source, created_at, status |
| `seo.pages` | page_id, url, normalized_url, canonical_url, page_type, page_status, first_seen_at, last_seen_at (chuẩn hóa URL giống GEO) |
| `seo.kw_page` | mapping_id, keyword_id, page_id, target_role, priority, valid_from, valid_to, is_current, change_reason, manual_decision. Nhiều – nhiều; có lịch sử khi đổi trang mục tiêu |
| `seo.rank` | keyword_id, page_id, source, period_start, period_end, clicks, impressions, ctr, position, country, device, search_type, dimension_hash, synced_at. Không gộp nguồn; đồng bộ lại không tạo trùng |
| `seo.content` | content_id, title, keyword_id, content_type, search_intent, brief, outline, target_page, status, assigned_to, deadline, published_url, published_at, quality_status. Trạng thái: Idea → Brief → Writing → Review → Approved → Published → Updating → Archived |
| `seo.kpi` | kpi_id, metric_code, metric_name, baseline, target, actual, period, source, aggregation, comparison_rule, exclusion_rule, status. KPI nào cũng có định nghĩa, cách tính, nguồn |
| Action | trigger, finding, evidence, recommendation, priority, status, owner, due_date, evaluation |
| Change Log | entity_type, entity_id, change_type, before, after, changed_at, reason, changed_by |

## 7. SEO Intelligence Engine

| Engine | Nhiệm vụ |
|---|---|
| Data Processing | Kiểm tra, chuẩn hóa, loại trùng, xác định thiếu, kiểm tra độ mới, thống nhất cấu trúc, quản lý phiên bản xử lý |
| Analysis | Ranking trend, keyword opportunity, search intent, cannibalization, topical coverage, content gap, internal link, technical health, backlink profile, conversion. Thuật toán xác định được, kiểm thử được |
| Detection | Từ khóa tăng/giảm/mất hiển thị, trang giảm click, CTR thấp bất thường, trang chưa có từ khóa mục tiêu, cannibalization, lỗi kỹ thuật, bài suy giảm, khoảng trống nội dung, KPI có nguy cơ. Mỗi phát hiện có bằng chứng và điều kiện kích hoạt |
| Recommendation | Vấn đề, bằng chứng, nguyên nhân có thể, mức ảnh hưởng, ưu tiên, hành động, điều kiện cần xác minh, độ tin cậy. Không khẳng định nguyên nhân khi mới có tương quan |
| Opportunity | Không dự đoán % đạt top khi chưa benchmark. Đánh giá theo: hạng hiện tại, nhu cầu tìm kiếm, xu hướng, độ liên quan nội dung, sức khỏe kỹ thuật, cạnh tranh SERP, tín hiệu uy tín, tiềm năng chuyển đổi, độ tin cậy dữ liệu → High / Medium / Low / Insufficient Data |

## 8. Action Engine

Detection → Diagnosis → Recommendation → Approval → Execution → Evaluation. Máy tự phát hiện, phân tích, đề xuất; người dùng phê duyệt hành động quan trọng; hệ thống theo dõi thực hiện và đánh giá kết quả. Được tự tạo Action cho vấn đề đã xác định chắc chắn theo quy tắc đã duyệt.

**Không tự động:** đổi URL, xóa nội dung, sửa robots.txt, đổi canonical, đổi schema trên website, xuất bản nội dung, mọi thay đổi có rủi ro cho website. Các việc này cần xác nhận rõ ràng.

## 9. SEO Dashboard

Khu vực: Project Overview, SEO Health, Organic Performance, Ranking Overview, Keyword Opportunities, Technical Issues, Content Performance, Backlink Overview, GEO Visibility, Pending Actions, Data Health.
Trả lời: website đang ở trạng thái nào; có vấn đề gì mới; vấn đề nào quan trọng nhất; cơ hội nào nên làm; việc nào đang chờ; có đạt mục tiêu không. Không dùng một điểm SEO tổng che khuất lỗi nghiêm trọng hoặc dữ liệu thiếu.

## 10. Báo cáo và đánh giá

- Monthly Report: organic clicks, impressions, CTR, average position, organic sessions, organic conversions, keyword growth, landing page, technical issues, content performance, GEO visibility, KPI achievement.
- So sánh: tháng trước, cùng kỳ năm trước, trước/sau triển khai, baseline/target, thực tế/cam kết. Tránh so kỳ không tương đương hoặc dữ liệu chưa đủ.
- Đánh giá cam kết: Đạt, Chưa đạt, Đang theo dõi, Chưa đủ dữ liệu, Không thể kết luận — kèm nguyên nhân, dữ liệu, điều kiện loại trừ.

## 11. Automation Scheduler

| Công việc | Cơ chế |
|---|---|
| GSC Sync, GA4 Sync | Theo lịch, cập nhật kỳ gần nhất |
| Semrush, Ahrefs | Theo quyền truy cập và ngân sách |
| Crawl | Theo lịch hoặc khi có thay đổi quan trọng |
| SEO Analysis | Khi dữ liệu liên quan thay đổi |
| Keyword / Content Monitoring | Theo lịch |
| Action Detection | Sau phân tích |
| KPI Evaluation | Theo kỳ báo cáo |
| Monthly Report | Theo tháng |

Quy tắc: không chạy trùng, không truy vấn lại khi không cần, có hàng đợi, retry có giới hạn, trạng thái lỗi, chạy lại thủ công, lịch sử mỗi lần chạy.

## 12. An toàn và độ tin cậy

| Loại dữ liệu | Ý nghĩa |
|---|---|
| Raw Data | Dữ liệu nguồn |
| Derived Data | Kết quả tính toán |
| Manual Data | Nhận định và quyết định thủ công — thuật toán không ghi đè |

- Trạng thái xác minh: Draft, Confirmed, Unverified, Error. Chỉ kết quả đủ điều kiện mới vào KPI hoặc báo cáo chính thức.
- Mỗi kết quả lưu: algorithm_version, calculated_at, input_reference, verification_status, result. Đổi thuật toán thì tính lại được mà không mất kết quả cũ và quyết định thủ công.
- Thiếu dữ liệu không coi là 0; lỗi đồng bộ không coi là giảm hiệu suất; dữ liệu ngoài lưu nguồn; không kết luận từ một chỉ số đơn lẻ hoặc khi độ phủ dữ liệu không đủ; mọi kết quả truy xuất được bằng chứng.

## 13. Sao lưu và phục hồi

JSON Backup/Restore chung với GEO: gồm toàn bộ dữ liệu GEO và SEO, schema version, stable serialization, SHA-256 checksum trên dữ liệu gốc trước chuyển đổi schema, kiểm tra hợp lệ trước khi phục hồi, Restore toàn bộ là replace-only, không ghi đè dữ liệu hiện tại nếu Restore thất bại, không đưa API key vào file, cho xuất riêng dữ liệu dự án.

## 14. Kế hoạch triển khai

| Đợt | Nội dung | Kết quả |
|---|---|---|
| 0. Foundation | Kiểm tra kiến trúc GEO, hợp đồng dữ liệu, GEO.Bus, GEO.Shared, schema và migration, kiến trúc Connectors và Data Processing, kiểm thử hồi quy, HANDOFF. Không đổi logic GEO | Nền sẵn sàng, app chạy như cũ |
| 1. SEO Core | Project, Keyword, Page Management, Keyword Mapping, Ranking Monitor, GSC, GA4 | Quản lý dự án, từ khóa, trang, hiệu suất thực tế |
| 2. SEO Intelligence | Dashboard, Data Health, Analysis Engine, Keyword Intelligence, Opportunity, Detection, Action Engine | Hệ thống tự phân tích và đề xuất |
| 3. SEO Execution | Content Management, Brief, Calendar, Content Intelligence, Internal Link, Change Log, Task Management | Nối phân tích với triển khai |
| 4. Performance | KPI, Performance Dashboard, Conversion, Monthly Report, Project Evaluation, Commitment Assessment | Đánh giá hiệu quả, báo cáo |
| 5. External Intelligence | Semrush, Ahrefs, Excel/CSV Import, Backlink, Competitor Intelligence, nâng cấp Opportunity | Dữ liệu thị trường và đối thủ |
| 6. Automation & Expansion | Scheduler hoàn chỉnh, hàng đợi, phân quyền, nhiều thành viên, backend và đồng bộ khi thật sự cần, cảnh báo | Sẵn sàng làm việc nhóm |

## 15. Tiêu chuẩn nghiệm thu mỗi đợt

1. Đúng hợp đồng dữ liệu. 2. Đồng bộ lại không tạo trùng. 3. Không mất dữ liệu cũ. 4. Không ghi đè nhận định thủ công. 5. Có trạng thái thiếu dữ liệu và lỗi. 6. Truy xuất được nguồn gốc. 7. Kiểm thử logic. 8. Kiểm thử dữ liệu biên. 9. Kiểm thử hồi quy toàn bộ GEO. 10. Kiểm tra giao diện 3 cỡ màn hình và khung app. 11. Backup/Restore tương thích. 12. HANDOFF.
Không công bố tỷ lệ chính xác khi chưa benchmark trên website thật.

## 16. Quyết định được khóa

Phát triển từ GEO Workspace · một người nhiều dự án, mở rộng nhóm sau · nguồn GSC, GA4, Semrush, Ahrefs, Excel/CSV · tự động hóa tối đa · giữ 11 bước · 4 phân hệ · GEO.Repo là nguồn dữ liệu duy nhất giai đoạn này · tách Raw / Derived / Manual · thuật toán ưu tiên tính xác định và bằng chứng · AI chỉ hỗ trợ việc cần ngôn ngữ và suy luận · máy đề xuất, người kiểm soát quyết định quan trọng · không tự thay đổi website khi chưa duyệt · không viết code trước khi Blueprint và hợp đồng dữ liệu được duyệt.

## 17. Khả năng tích hợp và chi phí

Tự động hóa tối đa không có nghĩa là API miễn phí hoặc dữ liệu không giới hạn.

| Nguồn | Tích hợp | Lưu ý |
|---|---|---|
| GSC | API chính thức | Miễn phí, có giới hạn truy vấn và số dòng trả về (khoảng 50.000 dòng/ngày cho mỗi loại tìm kiếm; có thể không đủ toàn bộ dữ liệu) |
| GA4 | Data API | Quota theo property và project |
| Semrush | SEO API | Cần quyền API và gói hỗ trợ, tính theo API units |
| Ahrefs | API v3 | Cần gói đủ điều kiện, tính theo API units |
| Excel/CSV | Import trực tiếp | Không phụ thuộc API |

**Quyết định:** mọi nguồn hỗ trợ hai cách — API tự động và Import thủ công. Không có API thì hệ thống vẫn chạy.
(Các con số quota lấy từ bản đề xuất, cần kiểm tra lại tài liệu chính thức khi làm đợt tương ứng.)

## 18. Ba việc trước khi code

1. Đối chiếu mã nguồn GEO hiện tại — **đã làm sơ bộ ở mục 19**.
2. Hoàn thiện hợp đồng dữ liệu, nhất là `seo.kw_page`, `seo.rank`, `seo.actions`, `seo.changelog` và cơ chế đồng bộ.
3. Thiết kế luồng tự động: điều kiện kích hoạt, đầu vào, thuật toán, đầu ra, điều kiện xác nhận của từng quy trình.

Khóa định hướng ở bản 3.0; chưa khóa tên bảng và trường cho đến khi đối chiếu xong.

---

## 19. Đối chiếu với mã nguồn hiện tại (Claude, 10/12/2026)

### 19.1. Thứ đã có, nên dùng lại thay vì làm mới

| Blueprint cần | Đã có trong code | Đề xuất |
|---|---|---|
| Kho dữ liệu | `src/db.js` (GEO.Repo): 17 bảng + `app_meta` + `crawl_pages`; transaction, `row_version` | Dữ liệu SEO mới thành bảng mới trong cùng DB (tăng DB_VERSION), không nhét hết vào `app_meta` |
| Change Log | Bảng `activity_logs` (ghi trong cùng transaction) | Mở rộng thêm trường before/after/reason, không tạo `seo.changelog` riêng |
| Actions | Bảng `issues` + Action Plan (`src/plan.js`) | Dùng `issues` làm gốc cho Action, thêm trường trigger/evidence/evaluation |
| Đối thủ | Bảng `competitors` + `src/rival.js` | Dùng lại |
| Backup | `src/backup.js`: JCS (RFC 8785), checksum, schema version, kiểm tra 5 bước, thay trong một transaction, không đưa API key | Đã đạt gần hết mục 13; chỉ cần thêm bảng mới và hàm chuyển đổi schema |
| GSC | `src/gsc.js`: OAuth, lấy query × page, 3 kỳ 28 ngày | Dùng làm connector GSC |
| GA4 | `src/webm.js` + Web Analytics | Dùng làm connector GA4 |
| Tự động chạy | `src/autopilot.js` (Tự lái): lịch crawl, PSI, giới hạn Gemini, nhật ký 30 lần | Nâng cấp thành Scheduler, không viết mới |
| Import Excel/CSV | `src/excel.js` (ExcelJS) + nhập CSV GSC | Dùng lại bộ đọc file |
| Phân tích | `src/algo.js` (Topical Map, Cannibalization, Striking distance, Bài đang tụt) | Là phần lõi của Analysis/Detection |

### 19.2. Điểm cần sửa trong bản 3.0 cho khớp thực tế

| # | Vấn đề | Đề xuất |
|---|---|---|
| 1 | **Mỗi dự án là một kho IndexedDB riêng** (`geo-workspace-pN`), app chỉ mở một dự án mỗi lần | Bảng điều khiển nhiều dự án cần một chỉ mục nhẹ (tên, chỉ số chính, lần đồng bộ cuối) lưu ngoài từng kho; không gộp kho |
| 2 | `GEO.Analyzer` **đã tồn tại** (máy chấm Audit) | Đặt tên khác cho engine mới, ví dụ `SEO.Analysis` |
| 3 | App là web tĩnh chạy trong trình duyệt: **Scheduler chỉ chạy khi app đang mở** | Ghi rõ: "tự động" = chạy khi mở app và bù các kỳ bị lỡ. Muốn chạy nền 24/7 phải có máy chủ (đợt 6) |
| 4 | Semrush/Ahrefs API gọi từ trình duyệt dễ bị chặn CORS và lộ API key | Đợt 5 làm Import CSV trước; API chỉ làm khi đã thử thật với tài khoản của bạn |
| 5 | Tổ chức lại menu thành 4 phân hệ sẽ đổi giao diện hiện có | Làm dần: thêm nhóm menu mới trước, chuyển mục cũ sau khi bạn duyệt từng bước |
| 6 | Tên module tiếng Anh | Giao diện hiển thị tiếng Việt; tên tiếng Anh chỉ dùng trong code |
| 7 | Khối lượng rất lớn (7 đợt, hơn 50 module) | Mỗi đợt chia nhỏ, mỗi phần nhỏ một phiên; đợt 0 không đổi gì nhìn thấy được |

### 19.3. Việc kế tiếp nếu bạn duyệt

| Bước | Sản phẩm | Code? |
|---|---|---|
| 1 | `docs/seo-flow/du-lieu-chung.md`: hợp đồng dữ liệu chi tiết, đã map vào bảng có sẵn ở 19.1 | Không |
| 2 | `docs/seo-flow/tu-dong-hoa.md`: từng luồng tự động (kích hoạt, đầu vào, thuật toán, đầu ra, điều kiện xác nhận) | Không |
| 3 | Đợt 0 theo mục 14 | Có, sau khi bạn duyệt bước 1–2 |
