# Blueprint 2.1: Quản trị SEO · GEO · Entity & Backlink

Trạng thái: **Đã chốt định hướng** (15/12/2026). Chưa code tính năng mới, chưa đổi cơ sở dữ liệu, chưa migration.
Thay thế: `docs/BLUEPRINT-2-CHE-DO.md` (giữ làm lịch sử). Kết quả kiểm kê: `docs/KIEM-KE-DOT-0.md`.

## 1. Quyết định kiến trúc

| Thành phần | Chốt |
|---|---|
| Kiến trúc | **A trước** (chạy trên trình duyệt), **B khi cần** (dịch vụ Node chạy nền trên Windows, dữ liệu vẫn ở trên máy), **chưa làm C** (máy chủ đám mây) |
| Giao diện | Giữ nguyên `index.html`, `src/app.js` |
| Cơ sở dữ liệu | IndexedDB, dùng chung cho SEO và GEO |
| API key | Lưu trên máy người dùng |
| GSC, GA4 | Giữ cách đăng nhập OAuth hiện có (token chỉ trong bộ nhớ, khoảng 1 giờ) |
| Tự động hóa | Mở rộng `src/autopilot.js`, không viết lại |
| Hàng đợi, lịch | Trong IndexedDB và trên trình duyệt |
| Tìm nguồn backlink | Mở truy vấn để người dùng đánh giá. Không scrape Google. API tìm kiếm chỉ thêm khi có nhà cung cấp phù hợp |
| AI | Chỉ gọi khi cần phân tích ngữ nghĩa. GSC, Content Decay, NAP, kiểm tra backlink dùng thuật toán thường |
| Thị trường, ngành | Việt Nam; máy xây dựng, thiết bị công trình, máy gia công sắt |
| Đăng backlink | Người dùng tự làm. App không tự đăng bài, không tự sửa website |

**Giới hạn phải ghi rõ trong giao diện:** phương án A không chạy khi trình duyệt đóng hoặc máy ngủ, và trình duyệt có thể tạm dừng tab nền. Vì vậy app phải có điểm lưu (checkpoint) và chạy tiếp được; không cam kết chạy 24/7.

**Chuyển sang B khi:** cần chạy khi không mở trình duyệt, kiểm tra backlink định kỳ độc lập, chạy nhiều dự án cùng lúc, việc nền vượt sức trình duyệt, hoặc cần báo cáo khi người dùng không online.

## 2. Nguyên tắc vận hành

1. Thu thập, phân tích, phát hiện thay đổi, chấm điểm, tạo việc, theo dõi kết quả: tự động.
2. Người dùng duyệt các đề xuất cần quyết định.
3. Không tự đăng bài, không tự sửa website, không tự làm việc rủi ro cao.
4. AI không tự biến suy luận thành dữ liệu doanh nghiệp đã xác minh.

## 3. Tách chế độ SEO · GEO

| Mục | SEO | GEO |
|---|---|---|
| Tổng quan, Action Plan, Báo cáo | ✓ | ✓ |
| Audit website, Web Analytics, Cơ hội SEO, Crawled Pages, Internal Links, Cannibalization, Topical Map, Keyword Research, Competitors | ✓ | |
| AI Visibility, Entity & Brand | | ✓ |

- Nút **SEO · GEO** ở đầu menu trái, chữ màu (không viền, không nền). Nhớ theo từng dự án, mặc định SEO.
- Giữ đường dẫn `#area`. Mở mục thuộc chế độ kia thì tự chuyển và báo nhỏ. Mục không có ở chế độ mới thì về Tổng quan.
- Bản dùng thử: chỉ có SEO, ẩn nút chuyển.
- Action Plan có `mode: seo | geo | both`. Việc cũ không có `mode` hiện ở cả hai.
- Báo cáo lọc theo chế độ, vẫn xem được bản tổng hợp.
- Mỗi chế độ có thẻ **Việc làm hôm nay**: tối đa 3 việc, kèm lý do, mức ảnh hưởng, bằng chứng, hạn và đường dẫn tới màn liên quan.

## 4. Action Plan thông minh

| Trường mới | Ý nghĩa |
|---|---|
| `mode` | seo / geo / both |
| `source_module`, `source_id` | Màn và dữ liệu gốc sinh ra việc |
| `priority_score` | Điểm ưu tiên = 100 × Tác động × Độ tin cậy × Khả năng làm (mỗi hệ số từ 0 đến 1) |
| `auto_generated` | Việc do máy tạo |
| `dedupe_key` | Chống tạo việc trùng |
| `last_evaluated_at` | Lần đánh giá gần nhất |

(`confidence`, `status` đã có sẵn trong bảng `issues`.)

- Một trang có nhiều truy vấn giảm cùng nguyên nhân thì tạo **một** việc, các truy vấn là bằng chứng.
- Dữ liệu đã ổn thì đề xuất đóng việc. Lỗi quay lại thì mở lại việc cũ. Thiếu dữ liệu thì chuyển sang "Chờ dữ liệu".
- Việc máy tạo không được tự đánh dấu xong nếu chưa có bằng chứng. Việc đã xong giữ lịch sử, không xóa.

## 5. Nâng cấp Tự lái

| Yêu cầu | Cách làm |
|---|---|
| Lưu tiến độ sau mỗi tác vụ | Mỗi tác vụ ghi trạng thái vào kho hàng đợi |
| Đóng app mở lại vẫn chạy tiếp | Đọc hàng đợi, chạy tiếp tác vụ chưa xong từ điểm lưu |
| Không chạy trùng | Khóa theo dự án và loại tác vụ (`dedupe_key`), kể cả khi mở 2 tab |
| Giới hạn thời gian và số lượng mỗi lượt | Mỗi tác vụ có trần riêng |
| Tự thử lại khi lỗi tạm thời | Giãn cách tăng dần, có số lần tối đa |
| Hết quota thì dừng | Mã 429/403 quota: dừng loại tác vụ đó đến kỳ sau |
| Lỗi đăng nhập | Báo "Cần kết nối lại", không thử lại liên tục |
| Nhật ký | Mỗi lượt chạy và mỗi tác vụ |
| Ưu tiên | Tác vụ quan trọng chạy trước |
| Không chặn giao diện | Tính nặng ở luồng nền (`src/worker.js`) |
| Tạm dừng, tiếp tục, chạy ngay, chạy lại, xem nhật ký | Nút trong màn điều khiển Tự lái |

Trạng thái tác vụ: `pending · running · success · failed · cancelled · need_auth`. Không chạy tác vụ mới nếu dữ liệu đầu vào chưa đồng bộ xong.

**Lịch mặc định** (chỉnh được theo dự án): kiểm tra kết nối, GSC, GA4 hằng ngày khi đã đăng nhập; quét website hằng tuần; phân tích từ khóa sau khi đồng bộ GSC; Content Decay hằng tuần; tìm nguồn và kiểm tra backlink hằng tuần; Index theo hàng đợi ưu tiên; AI Visibility theo lịch cấu hình; báo cáo hằng tuần, hằng tháng.

## 6. Entity Knowledge Graph

- Thực thể: Brand, Organization, Product, Service, Location, Expertise, Website, External Source.
- Mỗi thuộc tính có: nguồn, trạng thái xác minh, thời gian cập nhật, độ tin cậy.
- Không suy ra doanh nghiệp có dịch vụ hay hoạt động ở khu vực nào chỉ vì từ khóa có xuất hiện.
- Kiểm tra schema (Organization, LocalBusiness khi phù hợp, Product, Service, BreadcrumbList, Article, sameAs) và đối chiếu website, hồ sơ, nguồn ngoài. Phát hiện thiếu, sai, lệch, sameAs sai, thực thể trùng.
- Chỉ đề xuất schema đúng với nội dung thật. Không thêm review giả hay thông tin không chứng minh được.

## 7. Backlink Entity (GEO)

### 7.1 Luồng
Cụm thuộc tính (GSC, website, hồ sơ) → đối chiếu hồ sơ → sinh truy vấn tiếng Việt để người dùng mở → người dùng đánh dấu nguồn → chấm điểm → bộ thông tin chuẩn (tên, mô tả, địa chỉ, điện thoại, website, sameAs) → **người dùng tự đăng hoặc liên hệ** → tự kiểm tra định kỳ.

### 7.2 Loại nguồn cần tìm
Danh bạ doanh nghiệp, báo ngành, báo địa phương, hiệp hội (xây dựng, cơ khí), nhà cung cấp và hãng sản xuất, trang chuyên ngành máy móc, trang đánh giá, diễn đàn kỹ thuật, danh bạ theo tỉnh. Đây là **loại** nguồn, không phải danh sách website được xác nhận uy tín.

### 7.3 Chấm điểm nguồn (thang 100, điểm nội bộ)
Liên quan ngành 25 · Liên quan thực thể 20 · Uy tín biên tập 20 · Liên quan khu vực 15 · Chất lượng nội dung 10 · Cơ hội liên kết 10.
80–100 Ưu tiên cao · 60–79 Có tiềm năng · 40–59 Cần xem xét · dưới 40 Không ưu tiên.

### 7.4 Kiểm tra backlink

| Kết quả | Kết luận |
|---|---|
| 200, trang đầy đủ, có link | Có backlink |
| 200, chỉ có tên thương hiệu | Chỉ nhắc tên |
| 200, trang đầy đủ, không có link và tên | Mất link hoặc chưa từng có (xét `first_seen_at`) |
| 200, nội dung không đầy đủ | Chưa đủ bằng chứng |
| 404, 410 | Trang không còn |
| 401, 403 | Bị chặn hoặc cần quyền |
| 408, 429, 5xx | Lỗi tạm thời |
| Lỗi DNS, TLS, quá thời gian | Cần kiểm tra lại |

Lưu: anchor, URL đích, `rel` (`null` khi không có thuộc tính hạn chế; phân biệt `nofollow`, `ugc`, `sponsored`), vị trí link, trạng thái trang, thời gian phát hiện và kiểm tra, bằng chứng.

### 7.5 NAP
Chuẩn hóa chữ hoa thường, dấu, khoảng trắng, số điện thoại, cách viết địa chỉ. Kết quả: Khớp · Lệch · Thiếu thông tin · Không đủ bằng chứng. Không tự sửa nguồn ngoài.

### 7.6 Dữ liệu
`ent_links` (id, project_id, entity_id, cluster, source_url, source_host, source_type, status, target_url, rel, anchor_text, link_location, nap, origin, first_seen_at, last_seen_at, checked_at, http_status, verification_result, verification_confidence, link_quality_score, note, created_at, updated_at, row_version) và `ent_link_checks` (lịch sử từng lần kiểm tra, không ghi đè).

### 7.7 Nhập file GSC Liên kết
Chuẩn hóa URL, gộp trùng, đánh dấu nguồn GSC. Nguồn **không có** trong file mới thì giữ nguyên, không coi là mất link.

## 8. Content Decay (nâng cấp phần đã có)

App đã có "Bài đang tụt" (`GEO.Algo.contentDecay`: 90 ngày so với 90 ngày trước, mức Nặng ≥ 50%, Vừa 30–49%, gợi ý nguyên nhân kỹ thuật, tranh trang, tụt hạng, nhu cầu, CTR). Nâng cấp:

- Thêm cách tính theo lưới kỳ 28 ngày (`seo_rank`): giảm 2 kỳ liền; D = (Cmax − Cmới) / Cmax × 100 với Cmax là click cao nhất trong 6 kỳ; ít nhất 3 kỳ hợp lệ; Cmax ≥ 20 click.
- Thêm dấu hiệu: một nhóm truy vấn cùng giảm (suy giảm chủ đề), nhiều trang cùng giảm (biến động toàn site), mùa vụ (toàn ngành cùng giảm thì không tính là decay).
- Sinh việc gộp vào Action Plan: cập nhật nội dung, thông số sản phẩm, hình ảnh, liên kết nội bộ, kiểm tra ý định tìm kiếm. Không đề xuất xóa, redirect, canonical.

## 9. Index Tracking (SEO › Audit website)

- Nguồn: GSC URL Inspection API, dùng đăng nhập GSC đang có.
- URL lấy từ sitemap, Crawled Pages, trang có click, trang mới, trang vừa sửa, trang đang theo dõi; chuẩn hóa và bỏ trùng.
- Ưu tiên: trang mới, vừa sửa, có click mà chưa index (rất cao) → trang đang theo dõi (cao) → trang ổn định (thấp).
- Trần 500 URL mỗi lần chạy; tôn trọng quota thực tế theo thuộc tính và tài khoản; nhớ chỗ dừng.
- Kết quả: Đã index · Chưa index (kèm lý do) · Cần kiểm tra lại · Không đủ dữ liệu. Kho `seo_index` có lịch sử.
- Không dùng Google Indexing API.

## 10. AI Visibility

- Tách **Entity Visibility** (hiện diện, thông tin nhất quán trên Internet) với **AI Visibility** (thương hiệu xuất hiện thật trong câu trả lời AI đã kiểm tra).
- Bộ câu hỏi theo nhóm: tìm nhà cung cấp máy xây dựng, cho thuê thiết bị, máy gia công sắt, so sánh sản phẩm, sửa chữa bảo trì.
- Ghi rõ nền tảng và **phương pháp** (qua API hay giao diện người dùng). Kết quả API không đại diện cho giao diện.
- Lưu: nền tảng, câu hỏi, ngày, có nhắc không, vị trí, nội dung nhắc, đối thủ, nguồn được trích, bằng chứng gốc.
- Tính chi phí API trước khi triển khai. Thiếu dữ liệu thì ghi "Chưa đủ dữ liệu".

## 11. Bằng chứng

Mọi kết luận quan trọng mở ra xem được dữ liệu gốc, quy tắc đã áp dụng, thời điểm và đề xuất. Không lưu toàn bộ HTML mỗi lần kiểm tra; chỉ lưu phần trích xuất cần thiết hoặc mã băm, có chính sách giữ và xóa.

## 12. Quy định cho AI

Được: phân loại, gom nhóm, phân tích ngữ nghĩa, đề xuất, giải thích, chấm điểm có căn cứ.
Không được: tạo thông tin doanh nghiệp, tự khẳng định nguồn uy tín, tự đánh dấu backlink đã có, tạo số liệu GSC/GA4, đăng bài, sửa website, sửa hồ sơ Entity đã xác minh.
Mỗi kết quả AI có trạng thái: Verified · Suggested · Unverified · Rejected.

## 13. Thứ tự triển khai

| Đợt | Nội dung |
|---|---|
| 0 | Kiểm kê mã nguồn (xong, xem `docs/KIEM-KE-DOT-0.md`) |
| 1 | Tách SEO · GEO, Việc làm hôm nay |
| 2 | Action Plan thông minh |
| 3 | Nâng cấp Tự lái |
| 4 | Entity Knowledge Graph |
| 5 | Backlink Entity |
| 6 | Content Decay (nâng cấp) |
| 7 | Index Tracking |
| 8 | AI Visibility |

**Mỗi đợt:** tài liệu → phân tích tác động → ca kiểm thử → kiểm tra tương thích dữ liệu cũ → code → chạy cả 3 bộ kiểm thử → kiểm tra giao diện ở 1440, 1280, 1024 và toàn khung app → kiểm tra dữ liệu → ghi HANDOFF. Chỉ sang đợt sau khi đạt nghiệm thu.

**Không viết lại** `autopilot.js`, `db.js` hay cách đăng nhập OAuth. Ưu tiên mở rộng và giữ tương thích dữ liệu cũ.

## 14. Nghiệm thu và tình huống bắt buộc thử

| Nhóm | Điều kiện |
|---|---|
| SEO/GEO | Chuyển đúng, không mất dữ liệu; bản dùng thử không lộ GEO |
| Tự lái | Đóng mở app vẫn chạy tiếp; không chạy trùng khi mở 2 tab; dừng khi hết quota |
| Dữ liệu | Migration, sao lưu, khôi phục bản cũ thành công |
| GSC/GA4 | Đồng bộ đúng, không nhân đôi |
| Entity | Phát hiện trùng, không tạo thuộc tính giả |
| Backlink | Không báo mất link vì lỗi kỹ thuật |
| Content Decay | Đủ các ngưỡng và trường hợp thiếu dữ liệu |
| Index | Không vượt quota, chạy tiếp đúng chỗ |
| Action Plan | Gộp việc, chống trùng, xếp ưu tiên |
| Giao diện | 1440, 1280, 1024 và toàn khung app |

Tình huống phải thử: mất kết nối GSC giữa chừng, hết quota, đóng trình duyệt khi đang chạy, 2 tab chạy cùng lúc, trang nguồn trả 200 nhưng bị chặn nội dung, backlink có → mất → có lại, xóa dự án, khôi phục sao lưu cũ, dữ liệu thiếu hoặc sai định dạng, AI trả kết quả không có nguồn.

## 15. Chưa làm ở giai đoạn đầu

Bing Webmaster · Competitors trong GEO · API Ahrefs/Semrush · tự đăng backlink (không làm) · tự sửa website (chỉ đề xuất) · tự tạo trang hàng loạt (không làm) · AI Visibility dự đoán · backend (phương án B, C).

## Action Plan — xóa nhiều việc (16/12/2026)
- Chế độ **Danh sách**: cột đầu có ô chọn; ô ở tiêu đề chọn/bỏ chọn mọi việc **đang hiện trên trang này** (theo bộ lọc và trang).
- Khi có việc được chọn: thanh "Đã chọn N việc · Xóa N việc · Bỏ chọn" hiện trên bảng.
- Bấm Xóa → hỏi xác nhận "Xóa N việc? Không hoàn tác được." → xóa lần lượt, ghi nhật ký như xóa từng việc → thông báo "Đã xóa N việc".
- Bấm ô chọn không mở khung chi tiết. Đổi bộ lọc hoặc đổi trang vẫn giữ lựa chọn; việc không còn tồn tại tự bỏ khỏi lựa chọn.
- Không có ở: dự án mẫu, tab chỉ xem, chế độ Bảng cột.
## Action Plan — bỏ chế độ Bảng cột (16/12/2026)
- Action Plan chỉ còn chế độ Danh sách (bỏ nút chuyển Bảng cột / Danh sách). Lọc theo trạng thái thay cho cột Mở / Đang làm / Xong. Chọn nhiều để xóa có ở mọi lúc (trừ dự án mẫu, tab chỉ xem).

## Tạo việc từ nhóm URL trong bằng chứng (17/12/2026)
- Ở 'Chi tiết kỹ thuật' của bằng chứng, mỗi nhóm URL (vd LNK-04 '404, từ <trang nguồn>') có nút '+ Tạo việc' (chỉ dự án thật, không ở chế độ chỉ xem).
- Tạo một việc: tiêu đề 'LNK-04: Sửa N link lỗi 404 trên trang /đường-dẫn'; mô tả liệt kê tối đa 50 URL; cách sửa + nhắc quét lại. Ưu tiên P1 nếu tiêu chí là P1, ngược lại P2; tác động theo số URL (≥10 High, ≥3 Med).
- Trùng tiêu đề với việc đang có → báo 'đã có', không tạo lại. Tạo xong nút đổi thành '✓ Đã tạo việc'.
- Cập nhật 17/12/2026: thay nút từng nhóm bằng **một nút** trên đầu danh sách '+ Tạo việc cho tất cả N nhóm': mỗi nhóm một việc, tạo lần lượt (hiện 'Đang tạo i/N…'), nhóm đã có việc thì bỏ qua; xong báo số đã tạo/bỏ qua/lỗi.
