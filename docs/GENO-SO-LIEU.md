# Geno đọc và phân tích số liệu dự án — đợt A + B (16/12/2026)

Mục tiêu: người dùng hỏi bằng ngôn ngữ tự nhiên (có dấu, không dấu, viết tắt, tiếng Anh xen kẽ), Geno nhận ra ý định, kiểm tra dữ liệu rồi trả lời bằng số liệu có sẵn trong app, kèm kỳ so sánh, nguồn và nút mở trang. Không dùng AI bên ngoài. Code: `src/geno-data.js` (`GEO.GenoData`), nối vào `answer()` trong `src/geno.js`; dữ liệu do `src/app.js` đưa qua `setCtx` (trường `data`).

## Luồng xử lý

1. **Chuẩn hóa**: chữ thường, bỏ dấu, đ → d, bỏ dấu câu. Giữ số (khoảng thời gian).
2. **Loại câu hỏi**:
   - Có dấu hiệu kiến thức (`là gì, cách, làm sao, làm thế nào, thế nào để, tại sao, vì sao, bao lâu, kiểm tra gì, nguyên nhân, hướng dẫn, có nên, ở đâu`) **và không** có dấu hiệu dự án (`mình, của tôi, dự án, web tôi, đang, hiện tại, tháng này, tuần này, hôm nay, so với, kỳ trước, tháng trước, tuần trước, dạo này`) → không phải câu số liệu, chuyển sang kho kiến thức. Ngoại lệ: ý định Việc ưu tiên, ví dụ next action là gì vẫn là hỏi việc của dự án.
   - Câu hỏi về con số cũ (điểm GEO bao nhiêu, link bị gỡ, bài quá hạn) giữ đường cũ.
3. **Ý định**: mỗi ý định có danh sách cụm câu hỏi. Chấm điểm: cụm liền nhiều chữ = 2 × số chữ, cụm 1 chữ = 3, cụm có đủ chữ nhưng không liền = 2. Lấy ý định điểm cao nhất, tối thiểu 3. Bằng điểm thì theo thứ tự ưu tiên trong bảng dưới.
4. **Kiểm tra dữ liệu**: có → phân tích; thiếu → nói rõ thiếu gì, nhập ở trang nào; không tự đoán. Kết quả bằng 0 vẫn báo là 0 (khác "chưa có dữ liệu").
5. **Trả lời**: số liệu + kỳ so sánh + nguồn + nút mở trang. Câu có "vì sao/tại sao/nguyên nhân" gắn với dự án: trả số liệu quan sát được, thêm dòng "đây là số liệu quan sát, nguyên nhân cần kiểm tra thêm".

## Khoảng thời gian

| Câu có | Kỳ |
|---|---|
| tuần, 7 ngày | 7 ngày gần nhất so với 7 ngày liền trước |
| tháng, 28/30 ngày | 28 ngày so với 28 ngày trước (mặc định) |
| quý, 3 tháng, 90 ngày | 90 ngày so với 90 ngày trước |
| N ngày | N ngày so với N ngày trước |

Thiếu ngày cho đủ hai kỳ: chia đôi số ngày đang có (tối thiểu 14 ngày) và ghi rõ kỳ thực tế.

## Ý định (theo thứ tự ưu tiên)

| Ý định | Dữ liệu | Trả lời | Thiếu dữ liệu |
|---|---|---|---|
| `priority` Việc ưu tiên | Action Plan (việc chưa xong, sắp theo ưu tiên/ảnh hưởng/hạn), bài quá hạn, link bị gỡ | 3 việc đầu + hạn | "Action Plan chưa có việc mở" |
| `overview` Tổng quan | Điểm GEO + nhóm thấp nhất, số việc mở, bài quá hạn, link bị gỡ, click 28 ngày so kỳ trước | Tóm tắt 3–5 dòng | Ghi từng phần còn thiếu |
| `traffic` Traffic tăng/giảm | GSC theo ngày (lần nhập mới nhất) | Click, lượt hiển thị, CTR, vị trí TB; % thay đổi | Nhập GSC ở Web Analytics |
| `pages` Trang tăng/giảm | GSC theo trang 90 ngày so 90 ngày trước | 3 trang tăng, 3 trang giảm click nhiều nhất | Cần số liệu theo trang 2 kỳ (kết nối Search Console) |
| `striking` Từ khóa gần top | Truy vấn GSC, hạng TB 4–20 | 5 từ có nhiều lượt hiển thị nhất | Nhập truy vấn GSC |
| `decay` Bài đang tụt | GSC theo trang 2 kỳ: kỳ trước ≥ 10 click, giảm ≥ 20% | 5 trang mất nhiều click nhất | Như `pages` |
| `kwchange` Từ khóa tăng/giảm hạng | Truy vấn của 2 lần nhập gần nhất | 3 từ lên, 3 từ xuống hạng (lệch ≥ 0,5) | Cần ít nhất 2 lần nhập truy vấn |

## Cách hỏi (rút gọn; đầy đủ trong `INTENTS` ở code)

- **Tổng quan**: dự án sao rồi, tình hình web thế nào, web ổn không, tổng quan, báo cáo nhanh, tóm tắt giúp, check web, overview, project status, audit overview, tình hình SEO, GEO sao rồi, dạo này web thế nào, có gì bất thường không.
- **Việc ưu tiên**: nên làm gì trước, hôm nay làm gì, ưu tiên gì, việc gấp, tuần này làm gì, bắt đầu từ đâu, todo, task nào cần xử lý, next action, việc nào quan trọng nhất, cái nào đang có vấn đề, có gì cần xử lý ngay.
- **Traffic**: traffic sao rồi, lượt truy cập thế nào, click tăng hay giảm, web có tụt không, tháng này so tháng trước, traffic giảm à, lưu lượng, organic traffic, organic clicks, performance thế nào, tháng này có gì thay đổi, so với tháng trước thì sao.
- **Trang tăng/giảm**: trang nào tụt, trang nào giảm mạnh, trang nào lên, trang nào đang tốt, URL nào mất click, top pages, page performance, landing page nào tăng, URL nào tăng traffic, trang đáng chú ý.
- **Từ khóa gần top**: từ khóa nào sắp lên top, keyword gần top, từ nào dễ đẩy, striking distance, trang 2, từ khóa tiềm năng, keyword cơ hội, từ khóa hạng 4–20, keyword nào nên tối ưu, có cơ hội SEO nào không.
- **Bài đang tụt**: bài nào đang tụt, bài cũ mất hạng, bài nào cần cập nhật, content decay, bài rớt top, content nào giảm hiệu suất, bài nào cần refresh, nội dung nào đang xuống, bài nào nên sửa trước, bài nào giảm mạnh.
- **Từ khóa tăng/giảm**: từ khóa nào tụt hạng, keyword nào lên, thứ hạng thay đổi, rank sao rồi, keyword ranking, từ nào tăng hạng, từ nào mất vị trí, ranking changes, mấy keyword chính đang thế nào, keyword nào đang giảm rank.

"Trang …" thuộc Trang tăng/giảm; "Bài …" thuộc Bài đang tụt, để hai ý định không trùng.

## Bộ câu đối kháng (kiểm thử bắt buộc)

| Câu | Đúng |
|---|---|
| Traffic sao rồi? | traffic |
| Traffic giảm đột ngột thì kiểm tra gì? | kiến thức |
| Trang nào đang tụt? | pages |
| Vì sao bài viết bị tụt top? | kiến thức |
| Từ khóa nào sắp lên top? | striking |
| Làm sao để từ khóa lên top? | kiến thức |
| Keyword nào đang giảm rank? | kwchange |
| Cách kiểm tra keyword ranking? | kiến thức |
| Hôm nay nên làm gì? | priority |
| Bài nào cần cập nhật? | decay |
| Bao lâu nên cập nhật bài SEO? | kiến thức |

Kiểm thử đo cả nhận đúng lẫn nhận nhầm: mỗi ý định 5–8 câu (có dấu, không dấu, viết tắt, tiếng Anh, câu dài/ngắn), mọi câu phải ra đúng ý định của nó, câu kiến thức phải ra `null`.

## Giới hạn

- Chỉ dùng dữ liệu đã có trong app; không tự tạo hoặc suy diễn số liệu.
- Không giải thích nguyên nhân chắc chắn; chỉ nêu biến động và việc nên kiểm tra.
- Dự án mẫu chỉ có số liệu GSC mẫu ở giao diện xanh đậm; không có số liệu theo trang 2 kỳ.

# Đợt C + D (16/12/2026)

## C. Nội dung và liên kết — thêm 4 ý định

| Ý định | Dữ liệu | Trả lời | Thiếu dữ liệu |
|---|---|---|---|
| `cannibal` Bài trùng từ khóa | Kết quả trang Cannibalization (nhóm trang, mức: tranh truy vấn `real` / dấu hiệu) | Số nhóm, số nhóm tranh truy vấn, 3 nhóm đầu (trang chính, số trang) | Dự án mẫu: không có dữ liệu quét. Chưa phân tích: mở trang Cannibalization |
| `gaps` Chủ đề còn thiếu bài | Topical Map: danh sách chủ đề thiếu (gaps) | 5 chủ đề nhiều lượt hiển thị nhất | Chưa có Topical Map: mở trang Topical Map sau khi quét |
| `ilinks` Liên kết nội bộ | Đồ thị link nội bộ từ lần quét (trang, link vào, mồ côi, link hỏng) | Số trang mồ côi, trang ít link vào (≤ 2), số URL link hỏng | Chưa quét website |
| `anchor` Tỉ lệ anchor backlink | Backlinks (không tính link bị gỡ), cách phân loại anchor của app | % thương hiệu, URL, một phần, đúng từ khóa, chung chung; cảnh báo nội bộ khi ≥ 10 link | Chưa có backlink |

Cách hỏi:
- **Bài trùng từ khóa**: có bài nào trùng từ khóa, bài nào trùng nhau, trang nào ăn thịt nhau, cannibalization của mình, 2 bài cùng từ khóa, nhóm trùng, có bị cannibal không.
- **Chủ đề thiếu**: thiếu bài chủ đề nào, chủ đề nào chưa có bài, nên viết bài gì, viết gì tiếp, ý tưởng bài viết, content gap của mình, chủ đề còn thiếu.
- **Liên kết nội bộ**: trang nào ít link nội bộ, có trang mồ côi nào không, orphan pages, link nội bộ sao rồi, link hỏng nội bộ, trang nào chưa có link trỏ tới.
- **Anchor**: tỉ lệ anchor của mình, anchor sao rồi, anchor backlink thế nào, phân bổ anchor, anchor có ổn không, anchor exact bao nhiêu phần trăm.

Đối kháng thêm: "Trang mồ côi là gì?", "Cannibalization là gì?", "Tỉ lệ anchor bao nhiêu là an toàn?" → kiến thức (thêm `bao nhiêu là` vào dấu hiệu kiến thức).
Ngưỡng anchor trong app (30%) chỉ là cảnh báo nội bộ, không phải tiêu chuẩn của Google — câu trả lời luôn ghi rõ.

## D. Tự nhắc khi có biến động

Khi mở một dự án (lần đầu trong phiên), Geno xét `alerts(data, facts, seen)` và hiện **1 bong bóng** (tối đa 2 ý) nếu có:

| Biến động | Điều kiện | Bấm |
|---|---|---|
| Click giảm | 7 ngày gần nhất giảm ≥ 30% so với 7 ngày trước, kỳ trước ≥ 50 click | Web Analytics |
| Click tăng | tăng ≥ 30%, kỳ trước ≥ 50 click | Web Analytics |
| Link vừa mất | số backlink bị gỡ lớn hơn lần nhắc trước | Backlinks |
| Bài quá hạn | có bài quá hạn | Bảng bài viết |

- Mỗi loại nhắc 1 lần/ngày/dự án (localStorage `geno-alert-{pid}` = {d, keys, lost}).
- Không tính vào giới hạn 3 lần nhắc của trang; Geno tắt thì không nhắc.
- Chỉ nêu biến động, không kết luận nguyên nhân.
Dấu hiệu kiến thức bổ sung: viết thế nào, đặt thế nào, dùng thế nào/khi nào, có làm, ảnh hưởng, phát hiện/hoạt động/tính thế nào. Kiểm thử: không câu hỏi gốc nào trong kho kiến thức (157 câu) bị nhận thành câu số liệu.

# Đợt E — dữ liệu, tra cứu, chẩn đoán (16/12/2026)

Nguyên tắc: Geno chỉ nói điều số liệu cho thấy; nguyên nhân luôn là **giả thuyết + cách kiểm tra**. Thiếu dữ liệu thì nói rõ thiếu gì. Giá trị kinh doanh của trang = **phiên + chuyển đổi GA4** (theo người dùng chọn); chưa có GA4 theo trang thì nói chưa đánh giá được.

## Dữ liệu app đưa thêm cho Geno
| Trường | Nguồn |
|---|---|
| `src.gsc` {at, last, days, n} | Lần nhập Search Console gần nhất: lúc nhập, ngày cuối có số liệu, số ngày, số lần nhập |
| `src.ga` {at, last, days} | Lần nhập GA4 gần nhất |
| `src.crawl` {pages} | Số trang trong lần quét |
| `src.links` | Số backlink đã nhập |
| `gscPages` | Search Console theo trang (lần nhập gần nhất) |
| `pairs` [{query, page, clicks, impressions, position}] | File truy vấn × trang (trang Cannibalization) |
| `gaDates` [{k, s, e}], `gaPages` [{k, s, e}] | GA4 theo ngày, theo trang (s = phiên, e = chuyển đổi) |

## 4 ý định mới
| Ý định | Cách hỏi | Trả lời |
|---|---|---|
| `fresh` Dữ liệu và độ tin cậy | dữ liệu cập nhật đến ngày nào, dữ liệu mới nhất, có thiếu dữ liệu gì không, dữ liệu lấy từ đâu, nguồn dữ liệu, dữ liệu có đủ không, kết luận này tin được không, đồng bộ lần cuối, dữ liệu có cũ không | Từng nguồn: có/chưa có, ngày cuối, số ngày; cảnh báo dữ liệu cũ (ngày cuối cách hôm nay > 7 ngày) hoặc ít (< 28 ngày); danh sách thiếu kèm nơi nhập |
| `lookup` Tra 1 từ khóa / 1 URL | Câu có tên một truy vấn trong dữ liệu (≥ 2 từ, khớp dài nhất), hoặc đường dẫn (/abc, http…), hoặc chữ trong ngoặc kép | Từ khóa: hạng, click, hiển thị, CTR, so lần nhập trước, URL đang xếp hạng (từ truy vấn × trang). URL: click, hiển thị, CTR, hạng, so kỳ trước, truy vấn chính, phiên + chuyển đổi GA4. Không thấy trong dữ liệu → nói không thấy |
| `diagnose` Chẩn đoán biến động | traffic giảm kiểm tra giúp, traffic giảm giờ làm gì, có gì bất thường, phân tích biến động, giải thích biến động, vì sao/tại sao traffic giảm **tháng này / của mình**, hiển thị tăng nhưng click không tăng | 1) Quan sát: click, hiển thị, CTR, hạng so kỳ trước. 2) Biến động nằm ở đâu: giảm do hiển thị / CTR / hạng. 3) Từ khóa và trang góp phần giảm (tăng) nhiều nhất; trang kèm phiên/chuyển đổi GA4 nếu có. 4) Ngày bất thường (click < 60% trung vị 28 ngày trước đó). 5) GA4 có cùng chiều không. 6) Giả thuyết + cách kiểm tra. 7) Dữ liệu còn thiếu |
| `lowctr` Nhiều hiển thị ít click | trang nào nhiều hiển thị mà ít click, hiển thị cao click thấp, CTR thấp, nhiều impression ít click, nên sửa title trang nào, nên sửa meta trang nào | Từ khóa và trang: ≥ 100 lượt hiển thị, hạng ≤ 15, CTR < ½ CTR trung bình của web; xếp theo số click bỏ lỡ ước tính = hiển thị × (CTR trung bình − CTR) |

Thứ tự: `lookup` xét trước các ý định khác khi câu có đối tượng; "có gì bất thường" chuyển từ Tổng quan sang `diagnose`. Câu kiến thức không gắn dự án ("Traffic giảm thì thường do đâu?") vẫn ra kho kiến thức. Câu `lookup` / `fresh` không bị chặn bởi dấu hiệu kiến thức ("dữ liệu lấy ở đâu").
Câu đối kháng: "Từ khóa là gì?" → kiến thức; "CTR thấp là do đâu?" → kiến thức; "Dữ liệu GSC và GA4 khác nhau vì sao?" → kiến thức.Chữ trong ngoặc kép chỉ coi là từ khóa cần tra khi câu có từ về số liệu (hạng, click, URL, xếp hạng, hiển thị, CTR, sao rồi, xem giúp, tra); tránh nhầm câu kiến thức kiểu: Tối ưu từ khóa <gần đây> thế nào?
