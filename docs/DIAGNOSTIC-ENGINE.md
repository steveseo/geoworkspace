# Diagnostic Engine — tài liệu thiết kế (bản 4.2, chốt 19/12/2026)

Trạng thái: **đã duyệt định hướng, chưa duyệt code.** Tài liệu này là căn cứ để triển khai 4 giai đoạn mà không phải đổi kiến trúc dữ liệu hay viết lại thuật toán đã có.

Mô hình: **Separate Source → Normalize → Analyze → Join → Diagnose.**

Nguyên tắc xuyên suốt: mỗi nhận định phải trả lời được 3 câu: **vì sao** đưa ra, **dữ liệu nào** hỗ trợ, **giới hạn** của kết luận ở đâu. Ít nhận định nhưng đúng, hơn nhiều nhận định mà không chắc.

## Khóa quy ước khi chốt bản 4.2

| # | Quy ước | Vị trí |
|---|---|---|
| A | G_comp = Σ theo từng ô (khoảng vị trí × thương hiệu) của (\|hiệu ứng hiển thị\| + \|hiệu ứng cơ cấu vị trí\| + \|hiệu ứng CTR\|): lấy trị tuyệt đối **từng hiệu ứng ở từng ô** rồi mới cộng, nên G_comp ≥ 0. \|churn\|, \|hidden\| ≥ 0. Mọi thành phần đơn vị clicks, kỳ `w28`. D₁₀ = max(\|ΔC\|, G_comp + \|churn\| + \|hidden\|) ≥ 0. Hai giá trị có thể bằng nhau hoặc khác nhau: tổng các thành phần tuyệt đối phản ánh quy mô biến động gộp, còn \|ΔC\| phản ánh biến động ròng. Dùng max() để mẫu số không nhỏ hơn biến động ròng | 3.4, 3.6 |
| B | #5: rPrev = prevOnly ÷ totalPrev, rNow = nowOnly ÷ totalNow (`totalPrev` / `totalNow` là tên gọi của `basePrev` / `baseNow`); chỉ trang hợp lệ của domain dự án; mẫu số 0 → `undefined_ratio`, không thay bằng 0% | #5 |

Ba giả định và `crawlAge` đã chốt (mục 10). Không đổi quy tắc, kiến trúc hay ca kiểm thử.

**Ghi chú khi code giai đoạn 1 (19/12/2026):**
- GA4 Data API trả JSON proto3: trường boolean `false` (ví dụ `subjectToThresholding`, `dataLossFromOtherRow`) **bị bỏ khỏi response**. "Thiếu metadata" vì vậy được hiểu là response **không có khối `metadata`**; có khối `metadata` mà vắng một trường boolean thì coi là `false`. Nếu hiểu theo từng trường, GA4 sẽ không bao giờ đạt `complete`. Thêm: `rowCount` lớn hơn số dòng trả về → `truncated`. Metadata gốc lưu ở `meta.raw`, chỉ gồm các trường có trong response (không tự điền `false`); logic chỉ xét `subjectToThresholding === true`.
- `lpKey(u, home)` trả `{ k, out, invalid }`. `home` rỗng thì mọi host hợp lệ coi là của dự án (dùng cho nhóm trang So sánh năm, S1).

## Thay đổi ở bản 4.2 (theo duyệt Change Log 4.1)

| # | Nội dung thay đổi | Lý do | Vị trí |
|---|---|---|---|
| 1 | Ca 31 ghi rõ là **kiểm thử tích hợp sau Join** (giai đoạn 2). Thêm ca 56e kiểm riêng phần xác định trạng thái của từng tình huống trong ca 31 ở giai đoạn 1 | Giai đoạn 1 chịu trách nhiệm `srcMeta` / `valState`, nên phải có ca riêng; ca 31 kiểm loại dòng sau ghép, vốn thuộc giai đoạn 2 | Mục 8 |
| 2 | #5: định nghĩa chính xác tỷ lệ "trang chỉ có 1 kỳ" (tử số, mẫu số, tách kỳ trước / kỳ này, mẫu số 0). Giữ ngưỡng 30% | Bản 4.1 chưa định nghĩa phép tính | #5, ca 47–47d |
| 3 | `stable`: dùng schema có sẵn (`status: detected`, `kind: context`, `reason: stable`); làm rõ `detected` = "dữ liệu xác nhận điều được mô tả", không phải "phát hiện vấn đề"; giao diện hiện "Ổn định" ở khối Tình trạng, không vào danh sách nhận định | Tránh hiểu nhầm là có vấn đề | 3.1, 3.2, 5.6, #10 |
| 4 | Chi phí API: ghi rõ +6 truy vấn GSC là **tổng** so với code hiện tại (4 của bản 2 + 2 của `snap.monQ`); mỗi truy vấn đúng 1 lần gọi; `snap.monQ` chỉ lấy tháng gần nhất đã hoàn tất và cùng tháng năm trước | Con số bản 4.1 dễ hiểu nhầm | 1.4, 2.3, 9 |
| 5 | `crawlAge` tính tại **ngày đầu kỳ phân tích**; ảnh quét sau ngày đầu kỳ không được dùng làm ảnh nền | Làm rõ mốc tính tuổi | 3.3, #6, ca 51d, 51e |
| 6 | Mẫu số #10 đổi thành max(\|ΔC\|, G_comp + \|churn\| + \|hidden\|): cùng chuỗi dữ liệu truy vấn / property, không trộn với G_site (page). `stable` cần cả G_site và \|ΔC\| dưới ngưỡng | Phát hiện khi đọc lại: bản 4 trộn property với page, trái `aggregation_scope` | 3.4, 3.6, ca 34.R, 41 |
| 7 | Thứ tự xử lý tỷ lệ không xác định với điều kiện mẫu nhỏ: vẫn ra `unverified` "mẫu nhỏ", tỷ lệ hiện "—" | Phát hiện khi đọc lại: ca 49 mâu thuẫn với điều kiện "Key Events < 20 → unverified" của #9 | 3.7, ca 49 |
| 8 | Sửa câu chữ ca 32, 34.R, 35 (#3, #7), 37 cho khớp tên và `reason` mới | Đồng bộ | Mục 8 |

## Thay đổi ở bản 4.1 (theo yêu cầu rà soát bản 4)

| # | Nội dung thay đổi | Lý do | Vị trí |
|---|---|---|---|
| 1 | GA4 `complete` cần thêm: không thresholding (`subjectToThresholding`), không `dataTruncationReasons`; thiếu metadata thì không `complete` | `confirmed_zero` chỉ hợp lệ khi chắc chắn báo cáo không ẩn dòng | 1.4 (`ga.yoyLand.meta`), 2.3 |
| 2 | Test 35 dòng #6 sửa theo logic ảnh quét trước / trong kỳ; đồng bộ 51, 51b | Test 35 cũ cho `suspected` khi chỉ có 1 ảnh quét, trái với #6 bản 4 | 8 (ca 35, 51, 51b, 51c) |
| 3 | #1 lấy dữ liệu truy vấn **theo tháng** riêng (`snap.monQ`); không dùng kỳ 28 ngày thay tháng; thiếu thì `unverified` | Bản 4 cho phép 28 ngày chồng ≥ 21 ngày thay cho tháng: độ phủ một phần không đại diện cả tháng | 1.4, 2.5, #1, ca 35, 50, 57 |
| 4 | Tuổi tối đa của ảnh quét nền (`crawlAge`, mặc định 30 ngày, cần xác nhận) | Ảnh quét quá cũ không chứng minh trạng thái ngay trước kỳ | 3.3, #6, ca 51c |
| 5 | #5: trang chỉ có 1 kỳ bị loại khỏi Δ nhóm, Δ site **và** G_site | Bản 4 chỉ ghi Δ, chưa ghi share | #5, 3.6 |
| 6 | `lpKey` URL không hợp lệ: khóa `invalid:` + chuỗi gốc, không gộp, không vào nhóm / share | Bản 4 xếp vào `out`, có thể gộp nhầm nhiều URL lỗi cùng host | 2.1, 4.2, ca 53 |
| 7 | Tách "không đủ dữ liệu" (#10 `insufficient`) và "đủ dữ liệu, không có biến động đáng kể" (`detected` `stable`, không phải #10) | Hai trường hợp đang có thể ra cùng thông báo | 3.6, #10, ca 58 |
| 8 | Phân lại ca kiểm thử theo giai đoạn | Một số ca chẩn đoán đang nằm trong tiêu chí nghiệm thu giai đoạn 1 | 8 (bảng phân giai đoạn), 9 |

Không thêm quy tắc chẩn đoán mới; kiến trúc giữ nguyên. Hệ thống trạng thái nhận định vẫn là `detected` / `suspected` / `unverified` (không có `confirmed`; "đã xác nhận biến động" = `detected`).

## Thay đổi ở bản 4 (theo rà soát bản 3)

| Ưu tiên | Vấn đề | Đã sửa ở |
|---|---|---|
| P0 | `pageCover` so tổng theo trang với tổng property (hai cách tổng hợp khác nhau) | 2.3: thêm `aggregation_scope`; **bỏ `pageCover`**; `floor` chỉ để tham khảo |
| P0 | #5 đổi `not_reported` thành 0 | 2.3, #5: không bao giờ đổi thành 0; chỉ tính trên trang có ở cả 2 kỳ, phần còn lại hiện riêng và vào `limits`; `ga_only` đổi thành `ga_reported_only` |
| P1 | #8, #9 chia cho 0 | 3.7: trạng thái `undefined_ratio`, không sinh nhận định |
| P1 | #1 dùng vị trí trung bình toàn site | #1: chỉ dùng `posMatched` của truy vấn khớp; không có thì "mùa vụ chưa đủ điều kiện xác minh" |
| P1 | #6 quét sau kỳ | #6: cần ảnh quét trước và trong kỳ mới `suspected`; chỉ có ảnh sau kỳ → tối đa `unverified` |
| Bổ sung | `floor` rỗng, coverage mẫu 0, thương hiệu xác nhận thủ công, `ske` làm tròn, test `lpKey` / `yoyWindow` | 2.3, 2.4, 2.6, 4.4, mục 8 |
| — | Ca kiểm thử | 46–55 (52b–55 cho các mục bổ sung); sửa ca 31, 38 |

## Thay đổi ở bản 3 (theo kiểm thử logic bản 2)

| Ưu tiên | Vấn đề | Đã sửa ở |
|---|---|---|
| P0 | GSC không chạm rowLimit chưa chắc đầy đủ | 2.3: GSC chỉ có `not_truncated`, không còn `complete`; URL vắng mặt là `not_reported` kèm **trần giá trị**, không bao giờ `confirmed_zero` |
| P0 | Truy vấn vắng mặt không phải 0 clicks | 2.3: query và page × query vắng mặt là `not_reported`; 5.2: phân rã chỉ trên **tập so sánh được** (có ở cả 2 kỳ), phần truy vấn chỉ có ở một kỳ tách riêng `churn` |
| P0 | `matched` chưa đủ dữ liệu 2 kỳ | 4.2: tách `joinable` (có khóa ở 2 nguồn) và `comparable` (giá trị hợp lệ ở cả 2 nguồn, cả 2 kỳ); chỉ `comparable` dùng cho `diverge`, #8 |
| P0 | #10 chia cho ΔC = 0 | 3.4: mẫu số #10 = max(\|ΔC\|, G_site); G dưới ngưỡng thì dừng sớm ở "không có biến động đáng kể" |
| P0 | `share` dùng chung mẫu số khác phạm vi | 3.6: mẫu số riêng cho từng loại (component, nhóm trang, thương hiệu, trang) |
| P1 | Hiệu ứng vị trí ≠ thứ hạng | 5.2, #3: đổi tên "Hiệu ứng cơ cấu vị trí"; chỉ nói "thứ hạng thay đổi" khi `posMatched` hỗ trợ |
| P1 | Mức "Rõ" | 3.2: "tín hiệu đo lường khác nhau cùng hướng, không có tín hiệu ngược đáng kể", có quy tắc tín hiệu suy ra từ nhau |
| P1 | Dòng `(other)` của GA4 | 4.2: nhóm `other` riêng, vẫn tính vào tổng |
| P1 | Canonical / redirect có chủ đích | #6: phân 3 loại hợp lệ / bất thường / chưa đủ thông tin |
| — | Ca kiểm thử | Mục 8: thêm 38–45; sửa ca 31 theo trạng thái mới |

## Thay đổi ở bản 2 (theo góp ý 19/12/2026)

| Ưu tiên | Góp ý | Đã sửa ở |
|---|---|---|
| P0 | Residual cộng trùng impact của các nhận định chồng lấn | 3.4 (tách "thành phần phân rã" và "góc nhìn chẩn đoán"), 5.2, 5.6, ca 34.R |
| P0 | Chưa phân biệt 0, thiếu, bị cắt | 2.3 (4 trạng thái dữ liệu, độ đầy đủ của nguồn), 4.2, ca 31 |
| P0 | Lẫn phạm vi tháng lịch và 28 ngày | 3.5 (hai phạm vi tách rời), 5.5 #1, mỗi nhận định ghi `period` và `unit` |
| P0 | Thứ hạng theo nhóm trang không suy được từ dữ liệu chỉ có truy vấn | 1.4 (thêm `yoyPQ` trang × truy vấn), 5.3, 5.5 #3 |
| P1 | Key Events ÷ Sessions không phải tỷ lệ chuyển đổi | 4.4, 5.5 #9 (đổi tên "Key Events / phiên"; thêm Session key event rate của GA4) |
| P1 | `lpKey` bỏ hostname, giải mã URL tùy tiện | 2.1 |
| P1 | Độ bao phủ truy vấn GSC (truy vấn ẩn danh) | 2.4, 5.3 |
| Điều kiện | `trk`, `conv`, `stable`, `share`; lịch sử trang có cache và giới hạn gọi API | 3.3, 3.6, 7 |

---

## 0. Nguyên tắc bắt buộc

| # | Nguyên tắc | Cách áp vào code |
|---|---|---|
| N1 | GSC và GA4 lưu riêng, không gộp bảng gốc | Chỉ ghép ở lớp phân tích (hàm thuần trong `algo.js`), không ghi kết quả ghép vào dữ liệu gốc |
| N2 | Không so GSC Clicks với GA4 Sessions theo giá trị tuyệt đối | Không có cột tỷ lệ GSC/GA4 làm tiêu chí. #8 chỉ xét **sự thay đổi** của tỷ lệ giữa 2 kỳ, và chỉ là phát hiện lệch, không chứng minh lỗi tracking |
| N3 | 0 khác thiếu | Mỗi giá trị mang trạng thái `observed` / `confirmed_zero` (chỉ GA4) / `not_reported` (GSC) / `missing` / `truncated` (2.3). Thiếu hoặc không báo cáo thì hiện "—", không tính như 0 |
| N4 | Tách phát hiện, giả thuyết, xác minh | `status` ∈ `detected` / `suspected` / `unverified` (3.2) |
| N5 | Xếp theo mức ảnh hưởng tuyệt đối | Sắp theo \|impact\|; % chỉ để tham khảo |
| N6 | Ngưỡng là ngưỡng vận hành, cấu hình được | `webm.cfg`; không phải chuẩn thống kê |
| N7 | Sự kiện bên ngoài chỉ là trùng thời điểm | Không bao giờ nâng nguyên nhân "do Core Update" lên `suspected` |
| N8 | Không mặc định là lỗi SEO | Câu chữ: "biến động", "gợi ý", "cần kiểm tra" |
| N9 | Không cộng impact chồng lấn | Chỉ các thành phần phân rã cộng được mới dùng để tính phần chưa giải thích (3.4) |
| N10 | Mỗi nhận định ghi rõ kỳ và đơn vị | `period` (`month:YYYY-MM` hoặc `w28`) và `unit` bắt buộc |

---

## 1. Đối chiếu code hiện tại

### 1.1 Logic đã có, tái sử dụng nguyên trạng

| Hàm / dữ liệu | Vị trí | Dùng cho |
|---|---|---|
| `yoMerge`, `yoTable`, `yoGaOrg` | `algo.js` | Phân tích mùa vụ theo tháng (3.5), nền GA4 Organic |
| `waForecast`, `waMonths`, `waFit` | `algo.js` | Dự kiến (giữ nguyên công thức) |
| `waYoY` | `algo.js` | Ô số hiện có |
| `waIntent(q, brandWords)` | `algo.js` | Truy vấn thương hiệu (#7), phân đoạn (#3, #4) |
| `waCheck(ga)` (mã `zero`, `gap`) | `algo.js` | Bằng chứng phụ cho #8 |
| `contentDecay` | `algo.js` | Giữ nguyên cho Cơ hội SEO, không dùng trong engine |
| `crawlSnapshot`, `crawlDiff`, kho `crawl_pages`, meta `crawl_prev` | `algo.js`, `db.js` | #6: `finalStatus`, `noindex`, `canonical` |
| `normalizeVN`, `TRACK_Q` | `algo.js` | So khớp thương hiệu; bỏ tham số theo dõi trong `lpKey` |
| `snap.dates` (`k,c,i,p`), `snap.yoyPages`, `ga.gooDates` | `gsc.js` | Nền GSC / GA4 |
| `webm.hist.gsc`, `hist.ga`, `hist.gaGoo` | `app.js` | Lịch sử theo ngày (giữ nguyên cấu trúc) |

### 1.2 Logic cần sửa (không đổi công thức mùa vụ, dự báo, ngưỡng)

| # | Hiện tại | Sửa thành | Lý do |
|---|---|---|---|
| S1 | 3 cách chuẩn hóa URL (`tmHostKey`, `waPath`, `yoPath`) | `lpKey(u, home)` (2.1) cho mọi phép ghép Landing Page. `tmHostKey` giữ nguyên cho Topical Map / Cannibalization | `/blog/a` và `/blog/a/` đang bị tách trong `yoGroups` |
| S2 | `yoGroups` sắp theo clicks năm trước, nhãn theo % | Thêm `impact = now − prev`, sắp theo \|impact\|; nhãn `content` đổi thành `group_dev` (bằng chứng cho #5, không tự là kết luận) | N5, N8 |
| S3 | `yoTable.tag` "Thấp hơn / Cao hơn mùa vụ" | "Khác nhịp năm trước (giảm / tăng)" và dẫn sang phần chẩn đoán | Engine mới trả lời "nếu không phải mùa vụ thì là gì" |
| S4 | Danh sách thương hiệu chép ở 5 chỗ (`app.js` dòng 1217, 1685, 1911, 2031, 2715) | Một hàm `brandTerms()` + danh sách tự thêm `webm.cfg.brand` | Một quy tắc nhận diện duy nhất |
| S5 | Đọc nhanh tự ghép câu | Lấy từ kết quả engine | Một nguồn sự thật |

### 1.3 Logic cần bổ sung (hàm thuần, có kiểm thử)

| Hàm | Giai đoạn | Mô tả |
|---|---|---|
| `lpKey(u, home)` | 1 | Chuẩn hóa Landing Page có bảo vệ hostname (2.1) |
| `yoyWindow(lastFinal)` | 1 | Hai kỳ 28 ngày dùng chung cho GSC và GA4 (2.2) |
| `srcMeta(rows, limit, extra)` | 1 | Độ đầy đủ của một tập kết quả API (2.3) |
| `valState(src, row)` | 1 | Trạng thái của một giá trị: observed / confirmed_zero (GA4) / not_reported (GSC) / missing / truncated |
| `qCoverage(queryRows, totalClicks)` | 1 | Độ bao phủ truy vấn GSC (2.4) |
| `brandTerms(project, entRows, extra)` | 1 | Danh sách từ thương hiệu |
| `lpJoin(gsc, ga, home)` | 2 | Ghép theo `lpKey`, có trạng thái dữ liệu từng phía (4.2) |
| `lpRates(rows)` | 2 | Tỷ lệ trên tổng (4.4) |
| `clkDecomp(qNow, qPrev)` | 3 | Tách ΔClicks: hiển thị + vị trí + CTR, cộng đúng bằng ΔClicks của tập truy vấn (5.2) |
| `posMatched(pqNow, pqPrev, seg)` | 3 | Vị trí trên cặp (trang, truy vấn) có mặt ở cả 2 kỳ (5.3) |
| `ctrExpected(qNow, qPrev)` | 3 | CTR kỳ vọng theo khoảng vị trí × thương hiệu (5.4) |
| `diagnose(input, cfg)` | 3 | 10 quy tắc, trả nhận định (mục 3, 5) |
| `evWindow(series, ev)` | 3 | Trước / trong / sau một sự kiện (6) |
| `pageProfile(key, data)` | 4 | Hồ sơ một Landing Page (7) |

### 1.4 Dữ liệu cần lấy thêm (chỉ **thêm** trường; lý do vì sao cần)

| Trường mới | Nguồn / truy vấn API | Vì sao không dùng được dữ liệu đang có |
|---|---|---|
| `snap.yoyQueries = { now, prev, rNow, rPrev, meta }`, dòng `{k,c,i,p}` | GSC `["query"]`, rowLimit 25.000, 2 kỳ `yoyWindow` | `snap.queries` là tổng cả khoảng đã chọn, không có kỳ năm trước. Dùng cho #4, #7, `clkDecomp` toàn site |
| `snap.yoyPQ = { now, prev, rNow, rPrev, meta }`, dòng `{page, q, c, i, p}` | GSC `["page","query"]`, rowLimit 25.000, 2 kỳ `yoyWindow` | Truy vấn đơn lẻ không cho biết thuộc trang nào → **bắt buộc** để tính thứ hạng theo nhóm trang (#3) và truy vấn của trang (giai đoạn 4). `canMeta().gsc.rows` không dùng được vì kỳ khác (theo khoảng đã chọn, không có năm trước) |
| `snap.monQ = { month, now, prev, meta }`, dòng `{k,c,i,p}` | GSC `["query"]`, rowLimit 25.000, **chỉ tháng lịch gần nhất đã hoàn tất** (đủ ngày, đã chốt dữ liệu) và cùng tháng năm trước: 2 truy vấn mỗi lần cập nhật, **không** lấy lại toàn bộ lịch sử | #1 cần vị trí truy vấn khớp **của đúng tháng đó**; kỳ 28 ngày không trùng tháng lịch. Chỉ lưu 1 tháng (ghi đè mỗi lần cập nhật) để không phình dữ liệu |
| `snap.yoyPages.meta` | (đã lấy) bổ sung độ đầy đủ | Cần cờ `truncated` để quyết định `not_reported` (2.3) |
| `ga.yoyLand = { now, prev, rNow, rPrev, meta }`, dòng `{p, s, g, e, ser}` | GA4 `landingPage`, metrics `sessions, engagedSessions, keyEvents, sessionKeyEventRate`, lọc `sessionSourceMedium = google / organic`, limit 10.000, **cùng 2 kỳ** | `ga.pages` / `ga.landCh` là mọi kênh hoặc theo nhóm kênh, không phải google / organic. `ser` = `sessionKeyEventRate` gốc (không làm tròn); số phiên có Key Event tính khi cộng (4.4). `meta` lưu thêm từ `ResponseMetaData`: `subjectToThresholding`, `dataLossFromOtherRow`, `samplingMetadatas`, `dataTruncationReasons` (nếu API trả) |
| `webm.cfg` | Người dùng nhập | Ngưỡng (3.3), từ thương hiệu bổ sung |
| `webm.events = [{ id, name, start, end, src }]` | Người dùng nhập | Core Update (6) |
| `webm.lpHist = { [lpKey]: { at, rows } }` | GSC `["date"]` lọc `page = URL`, chỉ khi mở hồ sơ | Giai đoạn 4 (7) |

`meta` của mỗi tập: `{ rows, limit, truncated, otherRow, coverage }` (2.3, 2.4). Không đổi bất kỳ trường cũ nào; dữ liệu đã lưu trước bản này không có các trường mới → engine coi là `missing` và hiện #10 hướng dẫn bấm Cập nhật.

Ghi chú múi giờ: GSC tính theo giờ Thái Bình Dương, GA4 theo múi giờ property. Hai kỳ khớp theo chuỗi ngày; độ lệch biên ngày ghi ở chú thích và là thêm lý do không so tuyệt đối (N2).

---

## 2. Giai đoạn 1 — Nền dữ liệu

### 2.1 `lpKey(u, home)` — chuẩn hóa Landing Page

`home` = hostname chính khai báo trong dự án (`REAL.project.domain`).

1. **Hostname**:
   - Đường dẫn tương đối (GA4 `landingPage` trả `/path`) → thuộc `home`.
   - URL đầy đủ: hạ chữ thường, bỏ `www.` ở đầu, bỏ cổng mặc định. Khớp `home` (cũng đã bỏ `www.`) → thuộc `home`.
   - Hostname khác (subdomain khác, domain khác) → khóa có tiền tố `host:` (ví dụ `blog.ex.vn:/a`), cờ `out = true`. Không ghép với trang của `home`, hiện riêng nhóm "Ngoài domain dự án".
   - **URL không hợp lệ** (không phân tích được, hostname rỗng / sai cú pháp như `ex..vn`, giao thức không phải http/https) → khóa `invalid:` + **chuỗi gốc nguyên vẹn** (không chuẩn hóa), cờ `invalid = true`. Hai URL lỗi khác nhau luôn là hai khóa khác nhau; không gộp với nhau, không gộp với trang hợp lệ. Hiện riêng nhóm "URL không hợp lệ"; không vào nhóm trang, Δ, share; vẫn tính vào tổng để bảo toàn.
2. Bỏ `#…`. Bỏ tham số theo dõi (`TRACK_Q`). Tham số còn lại giữ, sắp theo tên.
3. Bỏ `/` cuối, trừ `/`. Bỏ `/index.html`, `/index.php` ở cuối.
4. **Mã hóa %**: chỉ giải mã các ký tự không mang nghĩa phân tách (chữ, số, dấu tiếng Việt, `-._~`). **Giữ nguyên** `%2F`, `%3F`, `%23`, `%25`, `%26`, `%3D`, `%2B`; đổi hex về chữ hoa (`%2f` → `%2F`). Chuỗi % lỗi giữ nguyên.
5. Không đổi chữ hoa/thường của đường dẫn.

### 2.2 `yoyWindow(lastFinal)`

- `lastFinal` = ngày GSC đã chốt (hôm nay − 3, như `decay`).
- `now` = 28 ngày kết thúc tại `lastFinal`; `prev` = cùng 28 ngày lùi **364 ngày** (trùng thứ).
- GSC (`yoyQueries`, `yoyPQ`, `yoyPages`) và GA4 (`yoyLand`) gọi cùng hàm.

### 2.3 Trạng thái dữ liệu — 0 khác thiếu (P0)

**Độ đầy đủ của một tập kết quả** (`srcMeta`):

| Cờ | GSC | GA4 |
|---|---|---|
| `truncated` | Số dòng trả về = rowLimit 25.000 (mỗi truy vấn 1 lần gọi, không lật trang) | Số dòng = limit, **hoặc** `dataLossFromOtherRow = true`, **hoặc** có dòng `(other)`, **hoặc** `dataTruncationReasons` có giá trị |
| `not_truncated` | Truy vấn thành công, ít dòng hơn rowLimit. **Không** có nghĩa là đầy đủ: Search Analytics API không cam kết trả mọi dòng | — |
| `thresholded` | — | `subjectToThresholding = true`: GA4 có thể ẩn dòng do ngưỡng. Không `complete` |
| `complete` | **Không dùng cho GSC** | Đạt **đủ 7 điều kiện**: truy vấn thành công; không lấy mẫu; không thresholding; không `dataTruncationReasons`; không `dataLossFromOtherRow`; không dòng `(other)`; số dòng < limit. **Thiếu bất kỳ trường metadata nào** để kiểm tra → không `complete` (không suy diễn) |
| `incomplete` | — | Truy vấn thành công nhưng không đạt `complete` vì `thresholded` hoặc thiếu metadata (không phải `truncated`) |
| `failed` | Truy vấn lỗi / không có | như GSC |

**Phạm vi tổng hợp (`aggregation_scope`)**: GSC tổng hợp theo property (`snap.dates`, dimension `date`) và theo trang (dimension `page`) khác nhau; Google xác nhận tổng hai loại có thể lệch. Mỗi con số mang `agg: "property" | "page"`:
- Không so, không chia, không trừ số `property` với số `page`.
- **Bỏ `pageCover`** (bản 3). Không suy ra mức thiếu dữ liệu từ chênh lệch hai loại tổng.
- Biến động toàn site (ΔC, `hidden` ở 3.4) dùng `property`; biến động nhóm trang, trang (#5, #6, G_site) dùng `page`. Hai loại hiện ở hai dòng riêng, có nhãn.
- `coverage` truy vấn (2.4) vẫn so query với `property`, vì đó là định nghĩa "phần truy vấn được công bố" mà Google mô tả; ghi rõ trong `limits` là số ước lượng.

`floor` = clicks nhỏ nhất trong các dòng trả về; chỉ để **hiển thị tham khảo** ("các URL được báo cáo nhỏ nhất có X clicks"), **không** dùng làm trần hay điều kiện. Tập không có dòng nào → `floor = null`, không hiện.

**Trạng thái một giá trị** (`valState`) cho một khóa trong một nguồn, một kỳ:

| Trạng thái | Khi nào | Hiển thị | Dùng trong tính toán |
|---|---|---|---|
| `observed` | Khóa có trong kết quả | số | Có |
| `confirmed_zero` | **Chỉ GA4**: khóa không có, tập `complete` (đủ 7 điều kiện) | `0` | Có, như 0 |
| `not_reported` (GA4) | GA4: khóa không có, tập `incomplete` / `thresholded` | "— (GA4 có thể ẩn)" | Không, như GSC `not_reported` |
| `not_reported` | **GSC** (page, query, page × query): khóa không có, tập `not_truncated`. Giá trị thật **không biết** | "— (không có trong báo cáo)" | **Không bao giờ** đổi thành 0, không dùng làm cận trên. Phép tính chỉ dùng khóa `observed` ở cả 2 kỳ; phần còn lại ghi vào `limits` |
| `truncated` | Khóa không có và tập đó `truncated` | "— (bị cắt)" | Không |
| `missing` | Tập đó `failed` hoặc chưa lấy | "—" | Không |

Lý do không có `confirmed_zero` cho GSC:
- Theo trang: API không cam kết đầy đủ kể cả khi ít dòng hơn giới hạn.
- Theo query, page × query: truy vấn ẩn danh không bao giờ được công bố, nên vắng mặt có thể là "có clicks nhưng không công bố". Độ bao phủ (2.4) chỉ cho biết tập đại diện đến đâu, không xác nhận từng truy vấn vắng mặt.

### 2.4 Độ bao phủ truy vấn GSC (P1)

- `coverage` = Σ clicks của các dòng truy vấn ÷ tổng clicks cùng kỳ (từ `snap.dates`, đã gồm truy vấn ẩn danh). Tính riêng cho `yoyQueries` và `yoyPQ`, mỗi kỳ.
- Tương tự cho hiển thị (`coverageI`).
- Dùng trong engine:

| Coverage (thấp hơn trong 2 kỳ) | Ảnh hưởng |
|---|---|
| ≥ 70% | Bình thường |
| 50–70% | Nhận định dựa trên truy vấn tối đa `suspected`, mức chắc chắn tối đa "Có thể" |
| < 50% | Nhận định dựa trên truy vấn tối đa `unverified` ("truy vấn công bố chỉ chiếm X% clicks") |

- Coverage luôn hiện cạnh bảng truy vấn và trong bằng chứng của #3, #4, #7.
- Tổng clicks (hoặc hiển thị) cùng kỳ = 0 → `coverage = null` (`undefined_ratio`, 3.7); nhận định dựa trên truy vấn không chạy.

### 2.6 Danh sách thương hiệu có xác nhận

- `brandTerms()` chỉ trả các từ có `confirmed: true`.
- Nguồn đề xuất (tên dự án, domain, entity tìm thấy trên web) vào danh sách **chờ xác nhận**; người dùng bấm xác nhận hoặc bỏ. Không tự coi entity trên web là thương hiệu (có thể là đối thủ, đối tác, sản phẩm bên thứ ba).
- Lưu: `webm.cfg.brand = [{ term, confirmed, src: "project" | "domain" | "entity" | "user" }]`.
- Chưa có từ nào xác nhận → #7 `unverified` "chưa xác nhận danh sách thương hiệu"; phân đoạn thương hiệu / không thương hiệu ở #3, #4 không chạy (chỉ tính toàn site).

### 2.5 Điều kiện tối thiểu

| Mục | Điều kiện | Thiếu thì |
|---|---|---|
| Kỳ GSC theo trang | `yoyPages` có cả 2 kỳ, không `failed` | Chỉ #10 cho phạm vi 28 ngày |
| Kỳ GSC theo truy vấn | `yoyQueries`, `yoyPQ` có cả 2 kỳ | #3, #4, #7 → `unverified` hoặc không chạy; `clkDecomp` không chạy |
| Kỳ GA4 | `yoyLand` có cả 2 kỳ | Bỏ #8, #9 và phần GA4 của giai đoạn 2; ghi "chưa có GA4 google / organic" |
| Tháng (phạm vi mùa vụ) | Tháng đủ ngày, năm trước đủ ngày (quy tắc `yoTable`) | Không dùng tháng đó cho #1 |
| Thứ hạng tháng (#1) | `snap.monQ` có cả 2 kỳ của đúng tháng đang xét, coverage (2.4) ≥ 50% | #1 tối đa `unverified`; **không** thay bằng kỳ 28 ngày hay vị trí trung bình toàn site |
| Mẫu | Năm trước ≥ 30 clicks (#1); nhóm/trang ≥ 50 clicks (#5); Key Events kỳ trước ≥ 20 (#9) | `unverified` (mẫu nhỏ) |

---

## 3. Mô hình nhận định

### 3.1 Cấu trúc

```
{
  rule: 1..10,
  kind: "component" | "lens" | "context",   // 3.4
  reason: "insufficient" | "unexplained" | "stable" | null,  // chỉ #10 và trạng thái ổn định
  period: "w28" | "month:2026-11",          // bắt buộc (N10)
  scope: "site" | "group:/blog/" | "page:/x" | "brand" | "nonbrand" | "pos:4-10",
  status: "detected" | "suspected" | "unverified",
  impact: -1200,                             // trong đơn vị unit, trong kỳ period
  unit: "clicks" | "sessions" | "keyEvents",
  share: 0.42,                               // 3.6
  confidence: "ro" | "cothe" | null,
  finding: "…",      // Phát hiện
  evidence: [{ k, v, src }],                 // Bằng chứng (src: gsc | ga4 | crawl | user)
  hypothesis: "…",   // Giả thuyết
  limits: ["…"],     // Giới hạn của kết luận (bắt buộc khi status ≠ detected)
  unverified: ["…"], // Điều chưa xác minh
  checks: ["…"]      // Hướng kiểm tra
}
```

`limits` luôn có ít nhất một dòng cho `suspected` (ví dụ "Dựa trên truy vấn công bố, chiếm 68% clicks"; "Trùng thời điểm, không chứng minh nhân quả").

### 3.2 Ba trạng thái

| Trạng thái | Khi nào |
|---|---|
| `detected` | Dữ liệu xác nhận **điều được mô tả** (một biến động, hoặc trạng thái ổn định khi `reason: stable`), chưa nói nguyên nhân. **Không** có nghĩa là "phát hiện vấn đề" |
| `suspected` | Có ≥ 1 bằng chứng gợi ý nguyên nhân, không có bằng chứng ngược, dữ liệu đủ (coverage ≥ 50%, không bị cắt ở phần dùng) |
| `unverified` | Có giả thuyết nhưng thiếu dữ liệu, mẫu nhỏ, bị cắt, hoặc coverage thấp |

Mức chắc chắn (không gọi là "bằng chứng độc lập", vì các chỉ số GSC cùng chịu ảnh hưởng của cơ cấu truy vấn):
- **Rõ**: ≥ 2 **tín hiệu đo lường khác nhau** cùng hướng hỗ trợ nhận định, **và** không có tín hiệu ngược đáng kể (tín hiệu ngược = chỉ số cùng phạm vi đổi ngược chiều vượt ngưỡng của nó), **và** dữ liệu dùng không bị giới hạn bởi coverage < 70%.
- **Có thể**: 1 tín hiệu, hoặc ≥ 2 nhưng có tín hiệu ngược nhỏ / coverage 50–70%.
- Không tính là tín hiệu riêng: chỉ số suy ra từ chỉ số khác (CTR = clicks ÷ hiển thị không được tính thêm khi đã dùng clicks và hiển thị), hai cách cắt của cùng một con số.
- Câu hiển thị: "Hai tín hiệu khác nhau cùng hỗ trợ: …", không viết "đã chứng minh".

### 3.3 Ngưỡng (`webm.cfg`)

| Khóa | Mặc định | Định nghĩa | Giới hạn ý nghĩa |
|---|---|---|---|
| `pos` | 1,0 | Δ vị trí có trọng số trên cặp khớp | — |
| `ctr` | 0,15 | (CTR thực − CTR kỳ vọng) ÷ CTR kỳ vọng, **tương đối** | — |
| `seas` | 0,10 | \|mom − lmom\|, điểm % | Chỉ dùng ở phạm vi tháng |
| `grp` | 0,15 | Δ% nhóm − Δ% site, điểm % | — |
| `trk` | 0,25 | \|r₁ ÷ r₀ − 1\|, r = phiên GA4 google/organic ÷ clicks GSC | **Chỉ phát hiện hai nguồn lệch biến động, không chứng minh lỗi tracking** |
| `conv` | 0,20 | \|d₁ ÷ d₀ − 1\|, d = Key Events / phiên | **Chỉ dùng cho Key Events / phiên** |
| `stable` | 0,10 | \|Δ%\| tương đối dưới mức này là "ổn định" | Tương đối, không phải điểm % |
| `share` | 0,10 | Nhận định hiện khi share ≥ 10% (3.6) | Có quy tắc riêng khi tổng gần 0 |
| `crawlAge` | 30 ngày | Tuổi ảnh quét nền = ngày đầu kỳ `now` − ngày quét; hợp lệ khi 0 < tuổi ≤ 30. Ảnh quét vào hoặc sau ngày đầu kỳ không phải ảnh nền | **Giả định cần xác nhận**. Lý do: bằng độ dài kỳ phân tích (28 ngày) cộng biên nhỏ; ảnh quét cũ hơn một chu kỳ không cho biết trạng thái ngay trước kỳ |

So sánh dùng `≥`.

### 3.4 Thành phần phân rã và góc nhìn chẩn đoán — không cộng trùng (P0)

| Loại | Quy tắc | Cộng được với nhau? | Dùng tính phần chưa giải thích? |
|---|---|---|---|
| `component` | #2 (hiệu ứng hiển thị), #3 cấp site (hiệu ứng vị trí), #4 (hiệu ứng CTR) | **Có**: là 3 số hạng của `clkDecomp`, tổng đúng bằng ΔClicks của tập truy vấn | **Có** |
| `lens` | #3 theo nhóm trang, #5 nhóm trang, #6 kỹ thuật, #7 thương hiệu, #8, #9 | **Không**: các lát cắt chồng lên nhau và chồng lên các thành phần | **Không** |
| `context` | #1 mùa vụ (phạm vi tháng), sự kiện Core Update | Không | Không |

Phần chưa giải thích (phạm vi `w28`, đơn vị clicks):

- ΔC_q = ΔClicks của tập truy vấn công bố (đã khớp 2 kỳ). ΔC = ΔClicks toàn site từ `snap.dates`.
- `unexplained_q` = ΔC_q − Σ impact của các `component` có status `suspected` (thành phần nào chỉ `unverified` thì không được trừ).
- `churn` (5.2) = phần của truy vấn chỉ có ở một kỳ trong báo cáo.
- `hidden` = ΔC − ΔC_q − churn: phần thuộc truy vấn ẩn danh / không công bố. `churn` và `hidden` **luôn hiện riêng**, không gán cho nhận định nào.
- Mẫu số `D` = max(\|ΔC\|, G_comp + \|churn\| + \|hidden\|). Mọi thành phần cùng chuỗi dữ liệu truy vấn / property (như `coverage`), **không** dùng G_site (page) để tránh trộn phạm vi tổng hợp (2.3). ΔC = 0 do bù trừ không gây chia cho 0 vì G_comp > 0 khi có dịch chuyển.
- D = 0 → `undefined_ratio`, không tính #10 `unexplained`.
- Trước tiên: nếu trạng thái là `stable` (3.6) → dừng, không tính #10.
- #10 "phần lớn biến động chưa giải thích được" khi (\|unexplained_q\| + \|churn\| + \|hidden\|) ÷ D > 50%. Khi D ≠ \|ΔC\| (bù trừ), câu hiển thị ghi rõ "trên tổng biến động gộp, không phải biến động ròng".

Mỗi `lens` hiện impact của riêng nó kèm nhãn "Góc nhìn: có thể trùng với các nhận định khác". Giao diện không hiện tổng của các lens.

### 3.5 Hai phạm vi phân tích tách rời (P0)

| Phạm vi | `period` | Dữ liệu | Quy tắc | Đơn vị impact |
|---|---|---|---|---|
| **Seasonal Analysis** | `month:YYYY-MM` (tháng lịch) | `snap.dates` / `hist` qua `yoTable` | #1, bảng Theo tháng, dự kiến | clicks / tháng |
| **Diagnostic Analysis** | `w28` | `yoyWindow` (GSC trang, truy vấn, trang × truy vấn; GA4 trang đích) | #2–#10 | clicks / sessions / keyEvents trong 28 ngày |

- Không lấy impact tháng trừ vào ΔClicks 28 ngày và ngược lại.
- Giao diện hiện hai khối riêng có tiêu đề kỳ: "Theo tháng lịch: Tháng 11/2026" và "28 ngày: 18/11–15/12/2026 so với 19/11–16/12/2025".
- #1 có thể được nhắc trong khối 28 ngày **chỉ như bối cảnh** ("tháng 11 có nhịp giống năm trước"), `kind: "context"`, không có impact ở `w28`.

### 3.6 `share` và trường hợp tổng gần 0 (điều kiện duyệt)

`share = |impact| ÷ G`, với **mẫu số G riêng theo loại nhận định**, luôn cùng phạm vi dữ liệu với impact:

| Loại | Mẫu số G | Phạm vi dữ liệu |
|---|---|---|
| `component` (#2, #3 site, #4) | G_comp = Σ_ô (\|hiển thị_ô\| + \|cơ cấu vị trí_ô\| + \|CTR_ô\|): trị tuyệt đối từng hiệu ứng ở từng ô khoảng vị trí × thương hiệu rồi mới cộng; luôn ≥ 0, đơn vị clicks | Tập truy vấn so sánh được (5.2) |
| `lens` nhóm trang (#5, #3 nhóm, #6) | G_site = Σ \|Δclicks\| các nhóm trang | `yoyPages` (gồm truy vấn ẩn danh) |
| `lens` thương hiệu (#7) | G_brand = \|Δ thương hiệu\| + \|Δ không thương hiệu\| | `yoyQueries` so sánh được |
| Phạm vi trang (giai đoạn 4) | G_page = Σ \|Δclicks\| các truy vấn của trang | `yoyPQ` của trang |

Như vậy khi một nhóm +2.000 và nhóm khác −2.000 (ròng ≈ 0), cả hai vẫn có share 50% trong G_site.

- Ngưỡng không đáng kể `N` = max(50 clicks, 5% clicks kỳ trước), tính riêng cho từng phạm vi tổng hợp.
- **Ổn định** khi dữ liệu đạt 2.5 **và** G_site < N (page) **và** \|ΔC\| < N (property) → `status: detected`, `kind: context`, `reason: stable`. Giao diện: dòng "Ổn định: không có biến động đáng kể" ở khối **Tình trạng** phía trên, chữ màu trung tính, **không** nằm trong danh sách nhận định, không có nút tạo việc. Không sinh nhận định nguyên nhân. Trong phạm vi nhỏ hơn (G_comp, G_brand, G_page) dưới N: quy tắc trong phạm vi đó không chạy, không sinh dòng `stable` riêng.
- Nếu \|ΔC\| < 10% G_site (bù trừ) → thêm `detected` "Tổng gần như không đổi nhưng có dịch chuyển giữa các nhóm" và liệt kê nhóm tăng / giảm lớn nhất.
- Share của các loại khác nhau **không so sánh với nhau** và không cộng.

### 3.7 Tỷ lệ có mẫu số 0 hoặc không hợp lệ

Áp cho mọi tỷ lệ: r (#8), d và tỷ lệ phiên có Key Event (#9), CTR, coverage, Δ%, share.

| Trường hợp | Trạng thái | Xử lý |
|---|---|---|
| Mẫu số = 0 | `undefined_ratio` | Hiện "—" ("không tính được: mẫu số bằng 0"); **không** gán 0, không Infinity/NaN |
| Mẫu số hoặc tử số không hợp lệ (`missing`, `truncated`, `not_reported`) | `not_comparable` | Hiện "—" kèm lý do |
| Tỷ lệ của tỷ lệ (r₁ ÷ r₀, d₁ ÷ d₀) mà r₀ hoặc d₀ là `undefined_ratio` / `not_comparable` | lan truyền trạng thái | Không sinh nhận định nguyên nhân dựa trên tỷ lệ đó. Nếu quy tắc có điều kiện mẫu nhỏ và mẫu nhỏ đúng (ví dụ #9 Key Events kỳ trước < 20) → vẫn ra `unverified` "mẫu nhỏ", tỷ lệ hiện "—". Nếu không → quy tắc không chạy |

Hàm tính tỷ lệ trả `{ v, state }`, không trả số trần.

---

## 4. Giai đoạn 2 — Search → Website theo Landing Page

### 4.1 Đầu vào
`snap.yoyPages` và `ga.yoyLand`, cùng `yoyWindow`, khóa `lpKey(u, home)`, kèm `meta` từng tập.

### 4.2 `lpJoin` — loại dòng theo trạng thái dữ liệu (P0)

Mỗi dòng có `gscState`, `gaState` cho từng kỳ (2.3).

Hai khái niệm tách riêng:
- **`joinable`**: khóa `lpKey` có `observed` ở cả hai nguồn (bất kỳ kỳ nào).
- **`comparable`**: `joinable` **và** cả 4 ô (GSC nay, GSC trước, GA4 nay, GA4 trước) đều hợp lệ: `observed`, hoặc `confirmed_zero` (chỉ GA4). Một ô `not_reported` / `truncated` / `missing` là không `comparable`.

| Loại | Điều kiện | Dùng tính toán |
|---|---|---|
| `comparable` | như trên | Có: `diverge`, #8, tỷ lệ 2 kỳ |
| `joinable` (không comparable) | có khóa ở 2 nguồn nhưng thiếu ô | Hiện trong bảng, ô thiếu là "—"; không vào `diverge`, #8 |
| `gsc_only` | GSC `observed`; GA4 `confirmed_zero` ở cả 2 kỳ (tập GA4 `complete`) | Không |
| `ga_reported_only` | GA4 `observed`; GSC `not_reported` ở cả 2 kỳ (tập `not_truncated`). Câu chữ: "GSC không báo cáo URL này trong kỳ; chưa xác định là 0" | Không. Không có loại "GSC = 0" vì GSC không có `confirmed_zero` |
| `unknown` | Một phía `observed`, phía kia `truncated`, `missing`, hoặc GA4 `not_reported` (tập GA4 `incomplete` / `thresholded`) | Không |
| `diverge` | `comparable`; kỳ trước GSC ≥ 50 clicks và GA4 ≥ 50 phiên; \|Δ%GSC − Δ%GA4\| ≥ `trk` | (cờ trên dòng comparable) |
| `other` | Dòng `(other)` / `(not set)` của GA4 | Không ghép với URL nào, **vẫn tính vào tổng phiên GA4**. Hiện riêng "GA4 gộp / không gán trang" |
| `out` | `lpKey` cờ `out` (ngoài domain dự án) | Không |
| `invalid` | `lpKey` cờ `invalid` (URL không hợp lệ), mỗi chuỗi gốc một dòng | Không; vẫn tính vào tổng |

Câu hiển thị (không gắn "lỗi"):
- `gsc_only`: "GSC có lượt nhấp, GA4 xác nhận không có phiên google / organic. Có thể: URL khác nhau (chuyển hướng, canonical), trang không có thẻ GA4, người dùng chặn theo dõi."
- `ga_reported_only`: "GA4 có phiên google / organic, GSC không báo cáo URL này trong kỳ (chưa xác định là 0). Có thể: Discover/News, URL có tham số, phiên được gán lại, URL quá ít dữ liệu nên GSC không trả."
- `unknown`: "Không đủ dữ liệu phía [nguồn] (bị cắt / chưa lấy) để kết luận."
- `diverge`: "Hai nguồn biến động khác chiều / khác mức."

Không loại bỏ dòng nào. Nhóm "Không ghép được" = `gsc_only` + `ga_reported_only` + `unknown` + `other` + `out` + `invalid`, hiện tổng clicks / phiên.

Kiểm tra bảo toàn: Σ clicks GSC của mọi loại dòng = tổng clicks GSC đầu vào; Σ phiên GA4 của mọi loại dòng (gồm `other`) = tổng phiên GA4 đầu vào.

### 4.3 Cột
Landing Page · GSC Clicks (nay / năm trước / Δ) · GA4 Organic Sessions (nay / năm trước / Δ) · Tỷ lệ tương tác (nay / năm trước) · Key Events (nay / năm trước / Δ) · Key Events / phiên · Đóng góp (share theo 3.6) · Loại dòng. Giá trị không `observed`/`confirmed_zero` hiện "—" kèm lý do khi rê chuột.

Mặc định sắp theo \|ΔClicks\|.

### 4.4 Tỷ lệ tính trên tổng (`lpRates`) (P1)
- **Tỷ lệ tương tác** = Σ phiên tương tác ÷ Σ phiên (không trung bình các trang).
- **Key Events / phiên** (mật độ sự kiện quan trọng trên phiên) = Σ Key Events ÷ Σ phiên. Một phiên có thể có nhiều Key Events, nên **không** gọi là tỷ lệ chuyển đổi.
- **Tỷ lệ phiên có Key Event** (Session key event rate, theo định nghĩa GA4) = Σ (`ser` × phiên) ÷ Σ phiên, cộng bằng số thực, **làm tròn một lần ở bước hiển thị** (không làm tròn từng trang để tránh cộng dồn sai số). Đây là chỉ số "tỷ lệ phiên chuyển đổi" nếu cần.
- Key Events giữ đúng định nghĩa của property GA4 (sự kiện được đánh dấu là sự kiện chính), phạm vi: phiên google / organic bắt đầu ở trang đích đó. Nếu định nghĩa Key Event thay đổi giữa 2 kỳ, GA4 không cho biết → luôn ghi giới hạn này ở #9.

---

## 5. Giai đoạn 3 — Diagnostic Engine

### 5.1 Phạm vi chạy
- Phạm vi `w28` (3.5). Phân đoạn: toàn site; nhóm trang (thư mục đầu theo `lpKey`, chỉ khi có `yoyPQ`); thương hiệu / không thương hiệu; khoảng vị trí 1–3, 4–10, 11–20, > 20 (theo vị trí kỳ trước của truy vấn / cặp).

### 5.2 `clkDecomp` — thành phần phân rã (component)

Trên **tập truy vấn so sánh được** của `yoyQueries`: chỉ truy vấn `observed` ở **cả 2 kỳ**. Truy vấn chỉ có ở một kỳ (`not_reported` ở kỳ kia) **không** được coi là 0; chúng vào phần riêng:

- `churn` = Σ clicks truy vấn chỉ có kỳ này − Σ clicks truy vấn chỉ có kỳ trước. Hiện riêng, cùng `hidden`, nhãn "Truy vấn mới / mất khỏi báo cáo (có thể do ẩn danh)". Không gán cho nhận định nào.
- ΔC_q (3.4) = ΔClicks của tập so sánh được. Vậy ΔC = ΔC_q + churn + hidden.

Tách theo khoảng vị trí × thương hiệu:

- Hiệu ứng hiển thị = (I₁ − I₀) × CTR₀
- **Hiệu ứng cơ cấu vị trí** = I₁ × (CTRe − CTR₀)
- Hiệu ứng CTR = I₁ × (CTR₁ − CTRe)
- Tổng = C₁ − C₀ = ΔC_q (sai số làm tròn ≤ 1).

Ba số này là impact `component` của #2, #3 cấp site, #4. "Cơ cấu vị trí" vì CTRe dùng khoảng vị trí **hiện tại**: số này gồm cả truy vấn dịch giữa các khoảng (thứ hạng đổi) **lẫn** thay đổi tỷ trọng hiển thị giữa các khoảng (truy vấn ở khoảng khác tăng / giảm hiển thị). Chỉ diễn giải là "thứ hạng thay đổi" khi `posMatched` (5.3) cùng hướng, vượt `pos`.

Các phần `churn`, `hidden` thuộc `unexplained` ở 3.4: unexplained tổng = unexplained_q + churn + hidden.

### 5.3 `posMatched` — vị trí trên cặp khớp (P0)

- **Cấp site, thương hiệu / không thương hiệu, khoảng vị trí**: dùng `yoyQueries`, chỉ truy vấn có mặt ở cả 2 kỳ.
- **Cấp nhóm trang**: chỉ dùng `yoyPQ`, khóa (lpKey(page), query), chỉ cặp có mặt ở cả 2 kỳ. **Không** suy thứ hạng nhóm trang từ `yoyQueries`.
- Δvị trí = Σ (p₁ − p₀) × w ÷ Σ w, với w = (i₀ + i₁) ÷ 2. Số dương là tụt hạng.
- Kèm 3 chỉ số độ tin: tỷ lệ hiển thị của cặp khớp ÷ tổng hiển thị của phân đoạn; coverage (2.4); cờ `truncated`.
- Không có `yoyPQ` hoặc `yoyPQ` bị cắt → #3 theo nhóm trang không chạy (bị cắt: `unverified` "dữ liệu trang × truy vấn bị cắt").

### 5.4 `ctrExpected`
- CTR từng khoảng vị trí (theo vị trí **hiện tại**) × thương hiệu / không thương hiệu, lấy từ kỳ trước.
- CTRe = Σ (I₁ của ô × CTR₀ của ô) ÷ I₁. Ô không có dữ liệu kỳ trước dùng CTR₀ của phân đoạn, ghi vào `limits`.

### 5.5 Mười quy tắc

**#1 Mùa vụ** — `kind: context`, `period: month:…`, unit clicks/tháng
- Điều kiện nhịp: tháng đủ ngày, năm trước ≥ 30; \|mom − lmom\| < `seas`; độ phủ ngày 100% ở cả 2 tháng.
- Kiểm tra thứ hạng: **không** dùng vị trí trung bình toàn site (`snap.dates.p`), vì nó đổi theo cơ cấu truy vấn. Chỉ dùng `posMatched` trên truy vấn khớp của `snap.monQ` (đúng tháng đang xét và cùng tháng năm trước). **Không** dùng kỳ 28 ngày (`yoyWindow`) thay cho tháng, kể cả khi chồng phần lớn tháng: độ phủ một phần không đại diện cả tháng. `snap.monQ` chỉ có tháng đủ ngày gần nhất → các tháng cũ hơn trong bảng Theo tháng không có kiểm tra thứ hạng (hiện nhịp, không gắn nhãn `suspected`).
- `suspected` "giống nhịp năm trước": điều kiện nhịp đạt **và** \|`posMatched`\| < `pos`.
- `posMatched` ≥ `pos` → không gắn mùa vụ; `detected` "Nhịp khác, thứ hạng truy vấn khớp thay đổi", gợi ý xem khối 28 ngày.
- Không có `snap.monQ` cho tháng đó, hoặc coverage < 50% → `unverified` "Nhịp giống năm trước, chưa đủ điều kiện xác minh thứ hạng". Vị trí trung bình toàn site chỉ hiện để tham khảo, không dùng để kết luận.
- Loại trừ: tháng chưa đủ ngày; năm trước < 30 clicks (→ `unverified` mẫu nhỏ).
- Giới hạn: "Dựa trên truy vấn công bố của tháng (coverage X%); có thể che biến động giữa các nhóm trang."
- impact (chỉ trong phạm vi tháng) = C tháng trước × lmom.

**#2 Nhu cầu tìm kiếm thay đổi** — `component`, `w28`
- `suspected`: share(hiệu ứng hiển thị) ≥ `share`; \|Δvị trí\| < `pos` ở phân đoạn tương ứng; coverage ≥ 50%.
- Luôn kèm `unverified`: "Chưa xác minh bằng dữ liệu thị trường (Google Trends, Keyword Planner)".
- Câu chữ: "có thể do nhu cầu tìm kiếm thay đổi".

**#3 Cơ cấu vị trí / thứ hạng thay đổi**
- Cấp site / thương hiệu / không thương hiệu / khoảng vị trí: `component` "Hiệu ứng cơ cấu vị trí". Hai mức diễn giải:
  - share(G_comp) ≥ `share` **và** `posMatched` cùng hướng, \|Δvị trí\| ≥ `pos` → `suspected` "Thứ hạng thay đổi".
  - share ≥ `share` nhưng `posMatched` < `pos` → `detected` "Cơ cấu hiển thị giữa các khoảng vị trí thay đổi" (không nói thứ hạng), kèm khoảng vị trí tăng / giảm hiển thị nhiều nhất.
- Cấp nhóm trang: `lens`, chỉ với `yoyPQ` (5.3). `suspected` khi \|Δvị trí nhóm\| ≥ `pos` và share(G_site) ≥ `share`.
- Rõ: Δvị trí (cặp khớp) và Δhiển thị cùng chiều bất lợi, không có tín hiệu ngược (3.2); Có thể: chỉ một.
- Tỷ lệ hiển thị khớp < 50% hoặc coverage < 50% → `unverified`.
- Kiểm tra: 10 truy vấn / cặp tụt nhiều nhất theo impact; đối thủ; sự kiện (chỉ "trùng thời điểm").

**#4 CTR thay đổi khi vị trí giữ** — `component`
- `suspected`: (CTR₁ − CTRe) ÷ CTRe ≤ −`ctr` (hoặc ≥ `ctr`) ở ô khoảng vị trí × thương hiệu; \|Δvị trí\| của ô < `pos`; ô có I₀ ≥ 500.
- Luôn kèm `unverified`: "Chưa xác định do giao diện kết quả (AI Overview, quảng cáo, đoạn trích) hay do tiêu đề / mô tả".

**#5 Nhóm trang lệch so với toàn site** — `lens`
- Dữ liệu: `yoyPages` (gồm cả truy vấn ẩn danh).
- `suspected`: max(now, prev) ≥ 50 clicks; \|Δ% nhóm − Δ% site\| ≥ `grp`; share(G_site) ≥ `share`; Δ nhóm và Δ site tính **chỉ trên trang `observed` ở cả 2 kỳ** (cùng `agg: page`). Trang chỉ có ở một kỳ bị **loại khỏi cả Δ nhóm, Δ site và G_site** (share), không đổi thành 0: tổng clicks của chúng hiện riêng ("Trang chỉ có trong báo cáo 1 kỳ: +X / −Y") và ghi vào `limits`. Tỷ lệ trang 1 kỳ, cho nhóm g (chỉ trang hợp lệ của `home`, không tính `out`, `invalid`):
  - `prevOnly` = Σ clicks kỳ trước của trang `observed` kỳ trước, `not_reported` kỳ này.
  - `nowOnly` = Σ clicks kỳ này của trang `observed` kỳ này, `not_reported` kỳ trước.
  - `basePrev` (= `totalPrev`) = Σ clicks kỳ trước của mọi trang `observed` kỳ trước trong g (có 2 kỳ + `prevOnly`); `baseNow` (= `totalNow`) tương tự cho kỳ này.
  - `rPrev = prevOnly ÷ basePrev`, `rNow = nowOnly ÷ baseNow`, tính riêng, không gộp.
  - max(rPrev, rNow) ≥ 30% → #5 của nhóm `unverified` "nhiều trang vắng mặt trong báo cáo một kỳ" (ghi rõ kỳ nào).
  - basePrev hoặc baseNow = 0 → `undefined_ratio` (3.7); nhóm không đánh giá được, #5 `unverified` "nhóm không có dữ liệu trang ở kỳ [X]".
  - Trang có `truncated` / `missing` ở một kỳ: không vào `prevOnly` / `nowOnly`; tập bị cắt thì cả nhóm tối đa `unverified`.
- Bằng chứng: 3 trang đóng góp nhiều nhất; Δvị trí nhóm nếu có `yoyPQ`.

**#6 Dấu hiệu kỹ thuật trên trang** — `lens`
- Ghép trang GSC giảm (share ≥ `share` hoặc top 20 trang giảm theo \|Δ\|) với `crawl_pages` qua `lpKey(…, home)`.
- Phân loại tín hiệu quét:

| Tín hiệu | Loại | Kết quả |
|---|---|---|
| `finalStatus` ≥ 400, hoặc `noindex` | Bất thường | Đủ điều kiện `suspected` |
| Canonical / redirect sang URL khác, **và** URL đích lỗi (≥ 400, `noindex`), hoặc khác domain dự án, hoặc là trang chủ / trang không liên quan (khác thư mục đầu), hoặc chuỗi chuyển hướng > 2 bước / vòng lặp | Bất thường | Đủ điều kiện `suspected` |
| Canonical / redirect sang URL khác, đích hoạt động bình thường (200, index được, cùng thư mục hoặc là bản mới của trang), **và** `crawlDiff` cho thấy đã như vậy từ lần quét trước | Hợp lệ (có chủ đích) | Không sinh #6; chỉ ghi chú "clicks có thể đã chuyển sang [URL đích]" và kiểm tra Δclicks của URL đích |
| Canonical / redirect sang URL khác mà không có thông tin đích hoặc lần quét trước | Chưa đủ thông tin | `unverified` "cần kiểm tra URL đích" |

- Thời điểm ảnh quét (`crawl_prev.at` = ảnh trước, kết quả hiện tại = ảnh sau):

| Ảnh quét có | Kết quả tối đa |
|---|---|
| Ảnh nền bình thường (quét **trước** ngày đầu kỳ `now`, tuổi tính tại ngày đầu kỳ ≤ `crawlAge`) **và** ảnh **trong** kỳ `now` có tín hiệu "Bất thường" | `suspected` (lỗi xuất hiện trong kỳ) |
| Ảnh trước kỳ bình thường nhưng tuổi tại ngày đầu kỳ > `crawlAge` | `unverified` "ảnh quét nền quá cũ"; không dùng làm ảnh nền |
| Ảnh trong kỳ có tín hiệu, không có ảnh trước | `unverified` "không biết lỗi có từ trước kỳ không" |
| Chỉ có ảnh **sau** khi kỳ `now` kết thúc | `unverified` "lỗi thấy sau kỳ phân tích, không suy ngược" |
| Không có ảnh quét / ảnh trước kỳ đã có lỗi | `unverified` "cần quét lại" / `unverified` "lỗi có từ trước kỳ, không giải thích biến động trong kỳ" |
| Trang quét bình thường | Không sinh #6 |
- `crawlDiff` cho thấy trang đổi trạng thái giữa 2 lần quét → thêm bằng chứng.
- Giới hạn: "Kết quả quét là trạng thái tại thời điểm quét, không cho biết lỗi xuất hiện từ ngày nào."

**#7 Nhu cầu thương hiệu thay đổi** — `lens` (cấp site)
- Truy vấn thương hiệu: `waIntent(q, brandTerms()) === "brand"` (khớp cụm trọn vẹn sau `normalizeVN`, từ ≥ 3 ký tự, gồm danh sách tự thêm).
- `suspected`: share(Δclicks thương hiệu) ≥ `share`; \|Δvị trí thương hiệu\| < `pos`; coverage ≥ 50%.
- Giao diện hiện danh sách từ thương hiệu đang dùng.
- Giới hạn: "Truy vấn ẩn danh có thể chứa tên thương hiệu."

**#8 Hai nguồn lệch biến động** — `lens`
- r = phiên GA4 google / organic ÷ clicks GSC, mỗi kỳ, trên **các trang `comparable`** (và toàn site để tham khảo).
- `suspected` (tên hiển thị: "Hai nguồn lệch biến động"): \|r₁ ÷ r₀ − 1\| ≥ `trk` và (GSC ổn định hoặc hai nguồn khác chiều).
- Rõ khi thêm: `waCheck` báo `zero`/`gap` trong kỳ `now`, hoặc lệch tập trung ở một nhóm trang.
- Giới hạn bắt buộc: "Lệch biến động không chứng minh lỗi tracking. GSC và GA4 đo khác nhau (canonical, chặn theo dõi, múi giờ)."
- Không dùng giá trị r tuyệt đối để đánh giá (N2).

**#9 Key Events / phiên thay đổi khi phiên giữ** — `lens`
- d = Key Events ÷ phiên (tên hiển thị: "Key Events / phiên"). Nếu có `ser`: thêm "Tỷ lệ phiên có Key Event" làm bằng chứng thứ hai.
- `suspected`: phiên ổn định; Key Events kỳ trước ≥ 20; \|d₁ ÷ d₀ − 1\| ≥ `conv`.
- Rõ khi tỷ lệ phiên có Key Event cũng đổi cùng chiều ≥ `conv`.
- Key Events kỳ trước < 20 → `unverified`. Phiên cũng đổi mạnh → `detected` "Key Events đổi cùng chiều phiên", không sinh #9.
- Giới hạn bắt buộc: "Không phải tỷ lệ chuyển đổi. Định nghĩa Key Event trong GA4 có thể đã thay đổi giữa 2 kỳ."

**#10 Chưa đủ dữ liệu / chưa giải thích được** — có trường `reason`, hai giá trị không gộp:
- `reason: "insufficient"` ("Chưa đủ dữ liệu để đánh giá"): thiếu điều kiện (2.5); coverage < 50% hoặc `null`; mọi quy tắc khác chỉ `unverified` vì thiếu dữ liệu.
- `reason: "unexplained"` ("Đủ dữ liệu, phần lớn biến động chưa giải thích được"): điều kiện ở 3.4.
- **Không phải #10**: trạng thái ổn định (3.6) → `detected`, `kind: context`, `reason: "stable"`, hiện ở khối Tình trạng. Chỉ sinh `stable` khi điều kiện tối thiểu (2.5) đạt; thiếu dữ liệu thì luôn là `insufficient`, không bao giờ `stable`.
- Nội dung: dữ liệu còn thiếu, phần `hidden`, phần `unexplained_q`, cách bổ sung.
- Không được bỏ #10 để "trông đầy đủ hơn".

### 5.6 Thứ tự hiển thị
Hai khối theo phạm vi (3.5). Trong khối 28 ngày:
0. Khối **Tình trạng**: dữ liệu đủ / thiếu; nếu `stable` thì chỉ hiện "Ổn định" ở đây và bỏ qua mục 1–3.
1. `detected` biến động tổng (ΔC, kèm `hidden`).
2. Các `component` `suspected` theo \|impact\| (tổng của chúng + `unexplained_q` = ΔC_q).
3. Các `lens` `suspected` theo share, nhãn "Góc nhìn".
4. `unverified`.
5. #10.

---

**Ghi chú khi code giai đoạn 3 (19/12/2026):** logic ở `src/diag.js`; giao diện tab Web Analytics › Chẩn đoán. Đợt này chưa làm: ô thêm / sửa sự kiện (mục 6, `evWindow` đã có), S2, S3, S5. #1 Mùa vụ hiện ở Đọc nhanh của So sánh năm (tháng gần nhất có `monQ`). Ảnh quét lưu thêm `f` (finalUrl) và `hp` (số bước chuyển hướng) để phân loại #6.

## 6. Quản lý Google Core Update (thủ công)

- `webm.events = [{ id, name, start, end, src }]`; `end` trống = đang diễn ra.
- Drawer thêm / sửa / xóa; vùng tô nhạt trên biểu đồ GSC.
- `evWindow(series, ev)`: trung bình/ngày **trước** (14 ngày trước `start`), **trong** (`start`→`end`), **sau** (14 ngày sau `end`, nếu có).
- Hiển thị: `kind: context`, `detected` "Biến động trong thời gian [tên]: trước → trong → sau" + `unverified` "Trùng thời điểm, chưa phải bằng chứng nguyên nhân". Không bao giờ `suspected` (N7). Không tự tải danh sách từ Internet.

---

## 7. Giai đoạn 4 — Hồ sơ Landing Page

| Phần | Nội dung |
|---|---|
| 4 chỉ số | GSC Clicks, GA4 Organic Sessions, Tỷ lệ tương tác, Key Events (kèm Key Events / phiên): hiện tại / cùng kỳ / biến động, có trạng thái dữ liệu |
| Lịch sử biến động | `webm.lpHist[lpKey]`: GSC `date` lọc `page`, 16 tháng. **Chỉ tải khi mở hồ sơ.** Cache 24 giờ (dùng lại nếu `at` < 24 giờ). Giữ tối đa 50 trang (bỏ trang mở lâu nhất). **Tối đa 20 lần tải mới mỗi ngày** cho mỗi dự án; vượt thì dùng bản cache và báo "đã đạt giới hạn hôm nay" |
| Lịch sử kỹ thuật | Kết quả quét hiện tại + `crawl_prev` + `crawlDiff` cho trang |
| Truy vấn của trang | Từ `yoyPQ` (cùng kỳ 28 ngày, có năm trước), kèm coverage |
| Nhận định | `diagnose` phạm vi trang (bỏ #1, #7), cùng khung Phát hiện → Bằng chứng → Giả thuyết → Giới hạn → Hướng kiểm tra |
| Hành động | "Tạo việc" vào Action Plan (`R.createIssue` có sẵn) |

---

## 8. Kiểm thử và kết quả kỳ vọng

`tests/edge-cases.js` mục 29–58. Hàm thuần.

**Phân giai đoạn** (ca thuộc giai đoạn kiểm tra logic của giai đoạn đó, không theo dữ liệu nó dùng):

| Giai đoạn | Phạm vi kiểm | Ca |
|---|---|---|
| 1 — Nền dữ liệu | Chuẩn hóa, metadata, trạng thái dữ liệu (`srcMeta`, `valState`), coverage, aggregation, danh sách thương hiệu | 29, 30, 32 (chỉ phép tính coverage), 38, 38b, 46, 47·dữ liệu (`/b2` là `not_reported`, không thành 0), 52 (`brandTerms` chỉ trả từ đã xác nhận), 53, 54, 55, 56–56e, 37 |
| 2 — Search → Website | Ghép, loại dòng, tỷ lệ, bảng. Ca 31 là **kiểm thử tích hợp sau Join**: nhận trạng thái từ giai đoạn 1 (đã kiểm ở 56–56e) và kiểm loại dòng `gsc_only` / `unknown` / `comparable` / `other`, tỷ lệ, bảo toàn | 31, 40, 44 |
| 3 — Diagnostic Engine | Phân rã, nhận định, bằng chứng, giới hạn | 32 (mức trần nhận định theo coverage), 33, 34, 34.R, 35, 36, 39, 41–41d, 42, 43, 43b, 45–45c, 47–47d, 48–49b, 50, 50b, 51–51e, 52b, 57, 57b, 58–58c |
| 4 — Hồ sơ trang | Lịch sử, cache, tạo việc | 37 (giới hạn gọi API lịch sử trang) + ca hồ sơ trang viết khi làm giai đoạn 4 |

### 29. `lpKey` (home = `ex.vn`)
| Đầu vào | Kỳ vọng |
|---|---|
| `https://www.ex.vn/blog/a/` | `/blog/a` |
| `/blog/a?utm_source=x&b=2&a=1` | `/blog/a?a=1&b=2` |
| `https://ex.vn/` và `/` | `/` |
| `/m%C3%A1y-xuc/` | `/máy-xuc` |
| `/a%2Fb` và `/a%2fb` | `/a%2Fb` (không giải mã thành `/a/b`) |
| `/tin/index.html` | `/tin` |
| `/Blog/A` và `/blog/a` | khác nhau |
| `https://shop.ex.vn/a` | `shop.ex.vn:/a`, `out = true`, không ghép với `/a` |
| `https://EX.VN:443/a` | `/a` |

### 30. `yoyWindow`
| Đầu vào | Kỳ vọng |
|---|---|
| `2026-12-15` | now `2026-11-18 → 2026-12-15`, prev `2025-11-19 → 2025-12-16` |

### 31. Trạng thái dữ liệu, `lpJoin`, `lpRates`
| Ca | Kỳ vọng |
|---|---|
| GA4 10.000 dòng (= limit) không có `/a` | `/a` GA4 `truncated`; dòng `unknown`, không phải `gsc_only` |
| GA4 có dòng `(other)` | tập GA4 `truncated`; dòng `(other)` thành loại `other` |
| GA4 1.200 dòng, đạt đủ 7 điều kiện `complete` (2.3), không có `/a` | GA4 `confirmed_zero`; GSC có `/a` → `gsc_only` |
| GA4 truy vấn lỗi | GA4 `missing`; mọi dòng có GSC → `unknown` |
| GSC trang 25.000 dòng (= limit), GA4 có `/b` | `/b` GSC `truncated` → `unknown` |
| GSC trang 800 dòng, không có `/b`, GA4 có `/b` | GSC `not_reported` → `ga_reported_only` (không phải "GSC = 0") |
| GSC `https://ex.vn/c/` và GA4 `/c`, đủ 4 ô | 1 dòng `comparable` |
| `/d`: GSC 200→120, GA4 150→165 | `comparable`, `diverge` |
| `/d`: GSC 40→20, GA4 30→33 | `comparable`, không `diverge` (mẫu nhỏ) |
| Tỷ lệ tương tác A 80/100, B 450/900 | 53,0% |
| Key Events / phiên: 120 sự kiện trên 1.000 phiên, 80 phiên có Key Event | Key Events / phiên = 0,12; Tỷ lệ phiên có Key Event = 8,0% |
| Bảo toàn | Σ clicks mọi loại dòng (gồm `out`, `invalid`) = tổng clicks GSC đầu vào; Σ phiên mọi loại dòng (gồm `other`, `out`, `invalid`) = tổng phiên GA4 |

### 32. Độ bao phủ
| Ca | Kỳ vọng |
|---|---|
| Truy vấn 6.800 clicks, tổng 10.000 | coverage 68% → #3/#4/#7 tối đa `suspected`, mức "Có thể" |
| Truy vấn 4.000 / 10.000 | coverage 40% → tối đa `unverified`, có #10 `reason: insufficient` |

### 33. `clkDecomp`
| Ca | Kỳ vọng |
|---|---|
| I 10.000→8.000, C 500→320, CTRe = CTR₀ = 5% | hiển thị −100, vị trí 0, CTR −80, tổng −180 |
| 50 truy vấn ngẫu nhiên | tổng 3 hiệu ứng = C₁ − C₀ (±1) |

### 34. `posMatched`, `ctrExpected`
| Ca | Kỳ vọng |
|---|---|
| q1 p 3→5 (i 1.000/1.000), q2 8→8, q3 chỉ kỳ trước | Δ = +1,0; q3 bị loại; tỷ lệ hiển thị khớp < 100% |
| Nhóm A lên 2 bậc, nhóm B tụt 2 bậc (từ `yoyPQ`), hiển thị bằng nhau | site 0; #3 lens cho B |
| Có `yoyQueries`, **không có** `yoyPQ` | không có #3 theo nhóm trang (không suy từ truy vấn) |
| `yoyPQ` bị cắt | #3 nhóm trang `unverified` "dữ liệu trang × truy vấn bị cắt" |
| CTR₀ 1–3 = 20%, 4–10 = 5%; kỳ này mỗi khoảng 1.000 hiển thị | CTRe 12,5% (kỳ vọng 250 clicks) |
| Thực tế 200 / 220 clicks | −20% vượt `ctr` / −12% không vượt |

### 34.R Không cộng trùng (P0)
| Ca | Kỳ vọng |
|---|---|
| ΔC_q = −1.000: hiển thị −500 (suspected), cơ cấu vị trí −300 (suspected), CTR −200 (unverified), G_comp = 1.000; lens #5 /blog/ −700, #7 thương hiệu −400 | unexplained_q = −1.000 − (−500 − 300) = −200; lens **không** bị trừ; không có tổng của lens |
| ΔC = −1.300, ΔC_q = −1.000 | hidden = −300, hiện riêng |
| unexplained_q −200, churn 0, hidden −300, G_comp 1.000, ΔC −1.300 | D = max(1.300, 1.000 + 0 + 300) = 1.300; 500/1.300 = 38% < 50% → không #10 |
| unexplained_q −500, churn 0, hidden −300, G_comp 1.000, ΔC −1.300 | D = 1.300; 800/1.300 = 62% > 50% → #10 `reason: unexplained` |

### 35. `diagnose` — từng quy tắc
| # | Ca | Kỳ vọng |
|---|---|---|
| 1 | Tháng: mom −20%, lmom −17%, `posMatched` của `snap.monQ` +0,3, coverage 75% | #1 `suspected`, `period: month:…`, không xuất hiện trong khối 28 ngày ngoài dòng bối cảnh |
| 1 | Tháng: mom −20%, lmom −17%, `posMatched` của `snap.monQ` +1,5 | không #1 `suspected`; `detected` "nhịp khác, thứ hạng truy vấn khớp thay đổi" |
| 1 | impact tháng | không bị trừ vào ΔC 28 ngày |
| 2 | hiệu ứng hiển thị share 60%, Δvị trí +0,2 | #2 `suspected` + unverified "chưa xác minh bằng dữ liệu thị trường" |
| 3 | site: hiệu ứng cơ cấu vị trí share(G_comp) 30%, `posMatched` +1,2 | #3 `component` `suspected` "Thứ hạng thay đổi" |
| 4 | ô 1–3 không thương hiệu: lệch −22%, Δvị trí ô 0,1, I₀ 3.000 | #4 `suspected` + unverified AI Overview / tiêu đề |
| 4 | như trên nhưng I₀ 300 | không #4 (mẫu nhỏ) |
| 5 | site −10%, /blog/ −50% (−400), /tin/ −80% (−8) | #5 /blog/; /tin/ không hiện |
| 5 | P1 −80% (−5), P2 −20% (−5.000) | P2 trước P1 |
| 6 | /a −400; chỉ có 1 ảnh quét trong kỳ thấy 404, không có ảnh 200 trước kỳ | #6 `unverified` "không biết lỗi có từ trước kỳ không" |
| 6 | /a −400; ảnh trước kỳ (trong `crawlAge`) 200, ảnh trong kỳ 404 | #6 `suspected` + giới hạn "không biết lỗi từ ngày nào trong kỳ" |
| 6 | ảnh trước kỳ đã 404 / chưa quét / quét 200 | `unverified` "lỗi có từ trước kỳ" / `unverified` "cần quét lại" / không #6 |
| 7 | danh sách thương hiệu đã xác nhận; share(G_brand) 40%, `posMatched` thương hiệu 0,2, coverage 75% | #7 `suspected` |
| 8 | comparable: GSC 1.000→980, GA4 800→500 | #8 "Hai nguồn lệch biến động" `suspected`, giới hạn "không chứng minh lỗi tracking" |
| 8 | GSC 1.000→600, GA4 800→480 | không #8 |
| 9 | phiên 1.000→980, Key Events 50→30 | #9 `suspected`, tên "Key Events / phiên", giới hạn "không phải tỷ lệ chuyển đổi" |
| 9 | thêm số phiên có Key Event 40→24 (từ `ser`) | #9 mức Rõ |
| 9 | Key Events 10→5 | `unverified` |
| 9 | phiên 1.000→500, Key Events 50→25 | không #9; `detected` cùng chiều |
| 10 | thiếu `yoyPages.prev` | chỉ #10 `reason: insufficient` trong khối 28 ngày |
| — | dữ liệu `truncated` ở phần dùng | không nhận định nào vượt `suspected` |
| — | mọi nhận định `suspected` | có ít nhất 1 dòng `limits` |
| — | thứ tự | detected → component → lens → unverified → #10 |

### 36. `share`, Core Update
| Ca | Kỳ vọng |
|---|---|
| Nhóm A +2.000, nhóm B −2.000, ΔC = 0 | G = 4.000; A, B share 50%; `detected` "dịch chuyển giữa các nhóm" |
| G_site = 30, \|ΔC\| = 20 clicks, dữ liệu đủ 2.5 | `detected` `kind: context` `reason: stable` (khối Tình trạng) "Không có biến động đáng kể", không có nhận định nguyên nhân, không #10 |
| Sự kiện 10/11–24/11: trước 100, trong 80, sau 82 (/ngày) | evWindow 100 / 80 / 82 |
| Clicks giảm trùng sự kiện | `detected` + `unverified` "trùng thời điểm"; không `suspected` nào nhắc Core Update |
| Sự kiện chưa có `end` | đoạn "sau" = null |

### 38–45. Ca biên (bổ sung ở bản 3)
| Ca | Dữ liệu đầu vào | Kết quả bắt buộc |
|---|---|---|
| 38 | GSC trang 800 dòng (< 25.000), không có `/x`; GA4 có `/x` | `/x` GSC `not_reported`, không phải `confirmed_zero`; dòng `ga_reported_only`, câu chữ "chưa xác định là 0" |
| 38b | GSC trả 0 dòng | `floor = null`, không hiện; mọi khóa GSC `not_reported` |
| 39 | q1 có 120 clicks kỳ trước, không có kỳ này; coverage kỳ này 72% | q1 `not_reported`; không vào `clkDecomp`; 120 vào `churn` (−120); ΔC = ΔC_q + churn + hidden (±1) |
| 40 | `/e`: GSC có 2 kỳ, GA4 có kỳ này, GA4 kỳ trước `truncated` | `joinable`, không `comparable`; không có `diverge`; không vào r của #8 |
| 41 | Nhóm A +2.000, B −2.000, ΔC = 0; G_comp 4.000, unexplained_q −300, churn 0, hidden −200 | D = max(0, 4.000 + 0 + 200) = 4.200; 500/4.200 = 11,9% → không #10; không chia 0; không dùng G_site làm mẫu số #10 |
| 41b | Dữ liệu đủ 2.5, G_site = 30, \|ΔC\| = 20 (N = 50) | `detected` `kind: context` `reason: stable`, chỉ ở khối Tình trạng; không #10, không nhận định |
| 41c | G_site = 30 nhưng \|ΔC\| = 400 | Không `stable` (property vẫn biến động); chạy phân tích như thường |
| 41d | D = 0 (ΔC = 0, G_comp = 0, churn = 0, hidden = 0) | `undefined_ratio`, không #10 `unexplained` |
| 42 | Hiệu ứng hiển thị −500 (G_comp 1.000); nhóm /blog/ −700 (G_site 2.800) | share #2 = 50% theo G_comp; share #5 = 25% theo G_site; không dùng chung mẫu số |
| 43 | Vị trí từng truy vấn khớp không đổi; truy vấn ở 4–10 tăng hiển thị gấp đôi, ở 1–3 giữ nguyên | Hiệu ứng cơ cấu vị trí ≠ 0; `posMatched` = 0 → `detected` "cơ cấu hiển thị thay đổi", **không** có #3 "thứ hạng thay đổi" |
| 43b | q1 3→6, q2 2→5 (khớp, hiển thị bằng nhau) | `posMatched` +3 → #3 "Thứ hạng thay đổi" `suspected` |
| 44 | GA4: `/a` 600, `/b` 300, `(other)` 100 phiên | Không có Landing Page "(other)"; loại `other` = 100; Σ phiên mọi loại = 1.000 |
| 45 | `/old` redirect 301 → `/new` (200, cùng thư mục), lần quét trước đã như vậy; `/old` −400 clicks | Không #6; ghi chú "clicks có thể đã chuyển sang /new", kèm Δclicks `/new` |
| 45b | `/old` redirect → trang chủ | #6 `suspected` (đích không liên quan) |
| 45c | canonical → URL khác, không có dữ liệu quét đích | `unverified` "cần kiểm tra URL đích" |

### 46–55. Ca biên (bổ sung ở bản 4)
| Ca | Dữ liệu đầu vào | Kết quả bắt buộc |
|---|---|---|
| 46 | `snap.dates` 10.000 clicks (`property`), Σ `yoyPages` 9.200 (`page`) | Không có phép chia 9.200 ÷ 10.000; không sinh chỉ số "thiếu 8%"; ΔC site dùng property, #5 dùng page, hai dòng có nhãn riêng |
| 47 | Nhóm /blog/: `/b1` 300→200 (có 2 kỳ), `/b2` 100 kỳ trước, `not_reported` kỳ này | Δ nhóm = −100 (chỉ `/b1`), không phải −200; `/b2` không vào G_site; "Trang chỉ có trong báo cáo 1 kỳ: −100 (kỳ trước)" hiện riêng; rPrev = 100 ÷ 400 = 25%, rNow = 0 ÷ 200 = 0% → giữ được `suspected` nếu đủ điều kiện khác, có `limits` |
| 47b | Như trên, `/b2` 200 kỳ trước | rPrev = 200 ÷ 500 = 40% ≥ 30% → #5 `unverified` (ghi "kỳ trước") |
| 47c | `/b1` 300→200, `/b3` 150 kỳ này, `not_reported` kỳ trước | rPrev = 0 ÷ 300 = 0%; rNow = 150 ÷ 350 = 42,9% ≥ 30% → `unverified` (ghi "kỳ này"); `/b3` không vào Δ, G_site |
| 47d | Nhóm chỉ có `/b4` 80 kỳ này, `not_reported` kỳ trước | basePrev = 0 → `undefined_ratio`; #5 `unverified` "nhóm không có dữ liệu trang ở kỳ trước"; không chia 0 |
| 48 | #8: GA4 kỳ trước 0 phiên trên các trang comparable (r₀ = 0) | `undefined_ratio`; không có số Infinity/NaN; không sinh #8 |
| 48b | #8: GSC kỳ trước 0 clicks | `undefined_ratio` |
| 49 | #9: phiên 1.000→980, Key Events kỳ trước 0 (d₀ = 0) | d₁ ÷ d₀ `undefined_ratio`, hiện "—"; #9 `unverified` "mẫu nhỏ (Key Events kỳ trước 0)"; không `suspected`, không Infinity/NaN |
| 49b | #9: phiên kỳ này 0 | `undefined_ratio` cho d₁ |
| 50 | Tháng: nhịp giống năm trước; vị trí TB toàn site 5,0 → 7,0; `posMatched` của `snap.monQ` +0,2 | #1 `suspected`; không có câu "thứ hạng thay đổi" |
| 50b | Như trên nhưng không có `snap.monQ` cho tháng đó | #1 `unverified` "chưa đủ điều kiện xác minh thứ hạng"; không dùng vị trí TB toàn site |
| 51 | Kỳ now 18/11–15/12; ảnh trước 05/11 `/a` 200; ảnh 20/12 (sau kỳ) `/a` 404 | #6 tối đa `unverified` "lỗi thấy sau kỳ phân tích" (có ảnh nền cũng không nâng) |
| 51b | Ảnh quét 05/11 `/a` 200 (13 ngày trước kỳ), ảnh 01/12 `/a` 404 (kỳ 18/11–15/12) | #6 `suspected` |
| 51c | Ảnh quét 01/09 `/a` 200 (78 ngày trước kỳ > `crawlAge` 30), ảnh 01/12 `/a` 404 | #6 `unverified` "ảnh quét nền quá cũ" |
| 51d | Ảnh quét 19/10 `/a` 200 (đúng 30 ngày trước 18/11), ảnh 01/12 404 | Ảnh nền hợp lệ (≤ 30) → #6 `suspected` |
| 51e | Ảnh quét 18/11 (đúng ngày đầu kỳ) `/a` 200, ảnh 01/12 404 | 18/11 không phải ảnh nền (không trước ngày đầu kỳ); không có ảnh nền → `unverified` |
| 52 | Entity trên web gồm "ABC Máy Xúc" (dự án) và "XYZ Machinery" (đối thủ) | Chỉ từ **đã xác nhận** vào `brandTerms`; "XYZ" không tự thành thương hiệu; từ tự nhận diện hiện trong danh sách chờ xác nhận |
| 52b | Chưa có từ nào được xác nhận | #7 `unverified` "chưa xác nhận danh sách thương hiệu" |
| 53 | `lpKey`: `/a?x=1&x=2`, `/a?x=2&x=1`; `/a%E0%A4`; `https://ex..vn/a`; `http://[::1]/a` | Tham số trùng tên giữ cả hai, sắp ổn định theo (tên, giá trị) → hai URL cùng khóa; % lỗi giữ nguyên; hostname không hợp lệ → khóa `invalid:https://ex..vn/a`, cờ `invalid`, không `out`, không lỗi; hai URL lỗi khác nhau (`https://ex..vn/a`, `https://ex..vn/b`) là 2 khóa riêng; `http://[::1]/a` → `out` (host hợp lệ nhưng khác dự án) |
| 54 | `yoyWindow`: `2028-03-01` (năm nhuận), `2027-01-10` (giao năm), `2026-12-31`, `2026-02-28` | now/prev đúng 28 ngày, prev = now − 364 ngày; giao năm và năm nhuận không lệch thứ |
| 55 | Coverage: tổng clicks property = 0 hoặc tổng hiển thị = 0 | `coverage = null` ("không có dữ liệu"), không chia 0; nhận định dựa trên truy vấn không chạy |

### 56–58. Ca biên (bổ sung ở bản 4.1)
| Ca | Dữ liệu đầu vào | Kết quả bắt buộc |
|---|---|---|
| 56 | GA4 1.200 dòng, không `(other)`, không lấy mẫu, `subjectToThresholding = true`, không có `/a` | Tập `thresholded`, không `complete`; `/a` GA4 `not_reported`, **không** `confirmed_zero`; GSC có `/a` → `unknown`, không `gsc_only` |
| 56b | GA4 như trên, `subjectToThresholding = false`, `dataTruncationReasons` có giá trị | Tập `truncated` |
| 56c | GA4 không có khối `metadata` trong response; hoặc có lấy mẫu (`samplingMetadatas`) | Tập `incomplete`; không `confirmed_zero` |
| 56d | GA4 đạt đủ 7 điều kiện, không có `/a` | `/a` `confirmed_zero` |
| 56e | Trạng thái từng tình huống của ca 31, kiểm riêng trước Join: GA4 10.000 dòng; GA4 có `(other)`; GA4 truy vấn lỗi; GSC trang 25.000 dòng; GSC trang 800 dòng thiếu `/b` | Lần lượt: GA4 `truncated`; GA4 `truncated`; `missing`; GSC `truncated`; `/b` GSC `not_reported` (không phải 0) |
| 57 | Kỳ 28 ngày 18/11–15/12 phủ 28/30 ngày tháng 11; không có `snap.monQ` | #1 tháng 11 `unverified`; không dùng `posMatched` của kỳ 28 ngày |
| 57b | `snap.monQ` tháng 11 có 2 kỳ, coverage 40% | #1 `unverified` (coverage < 50%) |
| 58 | Thiếu `yoyQueries.prev` và G_site = 20 | #10 `reason: insufficient`; **không** có `stable` |
| 58b | Đủ dữ liệu 2.5, G_site = 20, \|ΔC\| = 15 | `detected` `kind: context` `stable`; không #10 |
| 58c | Đủ dữ liệu, ΔC −1.300, unexplained 62% | #10 `reason: unexplained` |

### 37. Không phá chức năng cũ
| Ca | Kỳ vọng |
|---|---|
| Mục 1–28 hiện có | vẫn đạt |
| `waForecast`, `yoTable` (giá trị số) | không đổi |
| `orgDates`, ô Organic Search Tổng quan | không đổi |
| Dữ liệu cũ không có trường mới | không lỗi; engine trả #10 `reason: insufficient` hướng dẫn cập nhật; không `stable` |
| Lịch sử trang: lần thứ 21 trong ngày | không gọi API, dùng cache, có thông báo |

---

## 9. Thứ tự triển khai và tệp ảnh hưởng

| Giai đoạn | Nội dung | Tệp | Điều kiện xong |
|---|---|---|---|
| 1 | `lpKey`, `yoyWindow`, `srcMeta` (gồm `agg`, `floor`), `valState`, `qCoverage`, `brandTerms`; lấy `yoyQueries`, `yoyPQ`, `snap.monQ`, `ga.yoyLand`, `meta`; S1, S4; `webm.cfg` | `algo.js`, `gsc.js`, `app.js` | Ca giai đoạn 1 ở bảng phân giai đoạn (mục 8) đạt; trường mới lưu đúng; mục 37 đạt |
| 2 | `lpJoin` (joinable / comparable / other), `lpRates`, bảng Search → Website, nhóm Không ghép được | `algo.js`, `app.js`, `styles.css` | Ca giai đoạn 2 (mục 8) đạt; 1440/1024 không cuộn ngang |
| 3 | `clkDecomp` (có `churn`), `posMatched`, `ctrExpected`, `diagnose`, `evWindow`, Core Update, S2, S3, S5 | `algo.js`, `app.js`, `styles.css` | Ca giai đoạn 3 (mục 8) đạt |
| 4 | `pageProfile`, `lpHist` có cache và giới hạn, tạo việc | `algo.js`, `app.js`, `gsc.js` | Kiểm thử hồ sơ trang + mục 37 (giới hạn gọi API) |

Mỗi giai đoạn: tài liệu → kiểm thử → code, đổi phiên bản 3 chỗ, chạy đủ 3 bộ kiểm thử, ghi HANDOFF.

Chi phí API thêm mỗi lần "Cập nhật dữ liệu", **tổng so với code hiện tại** (mỗi truy vấn đúng 1 lần gọi, rowLimit 25.000, không lật trang):

| Dữ liệu | GSC | GA4 |
|---|---|---|
| `yoyQueries` (2 kỳ) | +2 | — |
| `yoyPQ` (2 kỳ) | +2 | — |
| `snap.monQ` (tháng gần nhất đã hoàn tất + cùng tháng năm trước) | +2 | — |
| `ga.yoyLand` (2 kỳ) | — | +2 |
| **Tổng** | **+6** | **+2** |

`snap.yoyPages` đã có từ trước, không tính thêm. Lịch sử trang: tối đa 20 truy vấn GSC / ngày / dự án.

---

## 10. Đã chốt (19/12/2026)

| Quyết định | Kết quả |
|---|---|
| `trk` 25%, `conv` 20%, `stable` 10%, `share` 10% | Đồng ý có điều kiện → đã ghi ở 3.3, 3.6 |
| Khoảng vị trí 1–3 / 4–10 / 11–20 / > 20 | Đồng ý |
| Kỳ 28 ngày lùi 364 ngày | Đồng ý cho phân tích liên nguồn; mùa vụ giữ tháng lịch (3.5) |
| Lấy trang × ngày khi mở hồ sơ | Đồng ý có điều kiện → cache 24 giờ, 50 trang, 20 lần / ngày (7) |

Đã chốt các giả định (19/12/2026). Bước tiếp theo: duyệt code giai đoạn 1; giai đoạn 2–4 chưa triển khai.

| Giả định / ngưỡng | Đã chốt |
|---|---|
| `crawlAge` | 30 ngày, tính tại ngày đầu kỳ phân tích |
| Lấy thêm `snap.monQ` (+2 truy vấn GSC; tổng +6 GSC, +2 GA4) | Có, chỉ tháng gần nhất đã hoàn tất và cùng tháng năm trước |
| #5: R₅ = max(rPrev, rNow) ≥ 30% → `unverified` | 30% |
| GA4 thiếu metadata → không `complete`, không `confirmed_zero`; giữ trường `dataTruncationReasons` | Có |

Chấp nhận trong MVP: kho quét chỉ giữ 2 lần quét (#6 ít khi đạt `suspected`); coverage truy vấn GSC là số ước lượng, luôn kèm giới hạn.
