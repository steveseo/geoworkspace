# Phân tích GSC + GA4: kiểm tra dữ liệu, điểm bất thường, so cùng kỳ (đợt 1 + 2)

Người dùng duyệt 14/12/2026 (đợt 1 + 2 trong đề xuất tích hợp prompt "SEO Data Analyst"). Đợt 3 (dự đoán) và 4 (ý định truy vấn) đã làm (`waForecast`, `waIntentCard`).

## Nguyên tắc

| Nguyên tắc | Cách làm |
|---|---|
| Dùng chung cho mọi website | Không ghi cứng tên sự kiện của một website. Sự kiện chuyển đổi = sự kiện GA4 đã đánh dấu "Sự kiện chính" (`keyEvents` > 0 theo `eventName`) |
| Không bịa số | Mọi con số tính từ dữ liệu đã lấy. Thiếu bảng → "Chưa đủ dữ liệu", không tính 0 |
| Chỉ gợi ý nguyên nhân | Câu cảnh báo viết dạng "nghi…", "cần kiểm tra"; không khẳng định |
| Mẫu nhỏ | Dưới 30 phiên hoặc dưới 5 sự kiện chính → ghi "mẫu nhỏ", không kết luận |

## Dữ liệu GA4 lấy thêm (gsc.js)

| Bảng | Chiều | Số liệu |
|---|---|---|
| `events` | eventName | eventCount, totalUsers, keyEvents |
| `landCh` | landingPage × sessionDefaultChannelGroup | sessions, keyEvents, engagedSessions |
| Các bảng cũ | (như trước) | thêm `engagedSessions` → trường `g` |

Nhập file CSV: bảng có cột "Tên sự kiện / Event name" + "Số lượng sự kiện / Event count" được nhận là `events` (cột "Sự kiện chính" nếu có).

## Kiểm tra dữ liệu (`GEO.Algo.waCheck(ga)`)

Trả về danh sách `{ lvl: "warn" | "info", code, text }`.

| Mã | Điều kiện | Câu báo |
|---|---|---|
| dup | Sự kiện chính có người dùng ≥ 5 và lượt / người dùng > 4 | Nghi bắn trùng |
| same | Hai sự kiện khác tên, cùng số lượt (≥ 10) và cùng số người dùng | Nghi cùng một trigger |
| nonconv | Sự kiện tự động / trang thanh toán (`send`, `begin_checkout`, `view_search_results`, `file_download`, `page_view`, `scroll`, `click`, `session_start`, `first_visit`, `user_engagement`, `form_start`, `view_item`, `add_to_cart`) được đánh dấu sự kiện chính | Không nên tính là chuyển đổi |
| search | `view_search_results` > 20% số phiên | Nghi URL tham số hoặc bot |
| lost | Kênh Direct hoặc Unassigned: ≥ 30 phiên, ≥ 5 sự kiện chính, tỷ lệ sự kiện chính ≥ 2 lần tỷ lệ của các kênh còn lại | Nghi mất nguồn (vd. qua trang thanh toán) |
| low | Kênh ≥ 100 phiên, có số phiên tương tác, tỷ lệ tương tác < 40% | Traffic kém chất lượng |
| zero | Ngày có 0 phiên trong khi trung bình 7 ngày trước ≥ 20 phiên | Nghi lỗi tracking |
| gap | Thiếu ngày giữa ngày đầu và ngày cuối của bảng Ngày | Thiếu N ngày |

## Bảng phụ

| Bảng | Cách tính |
|---|---|
| Sự kiện chính (`waEvents`) | Các sự kiện có keyEvents > 0, sắp theo lượt: lượt, người dùng, lượt / người. **Lead ước tính = số người dùng** (ưu tiên hơn số lượt) |
| Trang đích organic chưa có chuyển đổi (`waLandOrg`) | Từ `landCh`, kênh Organic Search; URL chuẩn hóa (bỏ domain, tham số, `/` cuối), gộp; ≥ 30 phiên và 0 sự kiện chính; sắp theo phiên, tối đa 20 |

## Điểm bất thường (`waAnom(series, key, win)`)

- Với mỗi điểm i ≥ win: trung bình m và độ lệch chuẩn sd của `win` điểm ngay trước (không gồm điểm i).
- sd lấy tối thiểu √m (dao động tự nhiên của số đếm). Lý do: thử với chuỗi trơn (ít nhiễu) thì sd quá nhỏ, 148/420 ngày bị báo bất thường.
- Bất thường khi m ≥ 5 và |v − m| > 2·sd. Trả `{ i, k, v, m, dir: "up" | "down" }`.
- win = 7 khi xem theo ngày, 4 khi theo tuần / tháng.
- **14/12/2026: người dùng yêu cầu bỏ hiển thị** (dữ liệu thật dao động mạnh → 73 điểm, rối biểu đồ). Hàm `waAnom` và tham số `anom` của `webmChart` giữ lại, không gọi.
- (Cũ) Hiện chấm trên biểu đồ (đường chính: Clicks / Sessions) và dòng liệt kê dưới biểu đồ (tối đa 5 điểm gần nhất). Ghi rõ là gợi ý để kiểm tra (cập nhật Google, tracking, lễ Tết, chiến dịch, sự cố website).

## So cùng kỳ năm trước (`waYoY(dates, cur, key)`)

- Kỳ đang xem (`cur`, theo bộ lọc thời gian) dời lùi đúng 1 năm theo lịch.
- Chỉ so khi năm trước có đủ mọi ngày tương ứng; thiếu → `null` (hiện "Chưa đủ dữ liệu năm trước").
- Trả `{ cur, prev, d, pct }`. Hiện một dòng dưới ô số: GSC (Clicks, Impressions), GA4 (Sessions, Key Events).

## Đợt 3 — Dự đoán (`waForecast(dates, key)`, người dùng duyệt 14/12/2026)

| Bước | Cách làm |
|---|---|
| Gộp tháng | Chỉ lấy tháng đủ ngày. Giá trị tháng quy về **trung bình/ngày** (tháng 28–31 ngày so được) |
| Điều kiện | < 3 tháng đủ → không dự đoán ("Chưa đủ 3 tháng dữ liệu"). 3–5 tháng → dự đoán 1 tháng. ≥ 6 tháng → 3 tháng |
| Xu hướng | Hồi quy tuyến tính trung bình/ngày theo số thứ tự tháng |
| Mùa vụ | Chỉ khi ≥ 13 tháng: hệ số tháng lịch = trung bình (thực tế / xu hướng) của tháng đó; dự đoán = xu hướng × hệ số |
| Kiểm thử quá khứ | Giữ lại 2 tháng cuối (1 tháng nếu chỉ có 4 tháng; 3 tháng thì không kiểm được), dự đoán bằng phần còn lại, tính MAPE. MAPE > 25% → "kém tin cậy" |
| Khoảng | Cơ sở = dự đoán. Độ rộng = max(sai số chuẩn phần dư, cơ sở × MAPE). Thấp = max(0, cơ sở − độ rộng), cao = cơ sở + độ rộng. Tổng tháng = trung bình/ngày × số ngày tháng đó, làm tròn |
| Kết quả | `{ n, seasonal, mape, reliable, fc: [{ k: "YYYY-MM", lo, base, hi }] }` hoặc `null` |

Áp dụng: Search Console → Clicks. GA4 → phiên Organic Search (`orgDates`); sự kiện chính từ organic = phiên dự đoán × tỷ lệ (sự kiện chính / phiên) của kênh Organic Search trong bảng Kênh (ghi rõ cách tính; dưới 5 sự kiện chính → không dự đoán chuyển đổi, "mẫu nhỏ"). Không dự đoán nguồn AI.

Giả định ghi ở dấu ?: không có cập nhật thuật toán lớn, giữ nhịp nội dung, tracking không đổi.

## Đợt 4 — Ý định truy vấn + khoảng vị trí cơ hội (người dùng duyệt 14/12/2026)

### `waIntent(q, brandWords)` — ước lượng theo từ khóa, dùng chung mọi website

So trên chuỗi đã bỏ dấu, theo thứ tự (gặp nhóm nào trước thì dừng):

| Thứ tự | Nhóm | Từ nhận diện |
|---|---|---|
| 1 | Thương hiệu | Chứa cả cụm tên thương hiệu (tên dự án + thực thể Organization/Brand/LocalBusiness) |
| 2 | Thương mại | so sánh, review, đánh giá, top N, loại nào, nên mua, tốt nhất, tốt không, hãng nào, vs, best, compare |
| 3 | Giao dịch | thuê, cho thuê, mua, báo giá, đặt hàng, địa chỉ, ở đâu, gần đây, liên hệ, hotline, số điện thoại, giao hàng, tên tỉnh/quận, buy, rent, order, near me |
| 4 | Thương mại | giá, bảng giá, giá bao nhiêu, khuyến mãi, giảm giá, price (bỏ "gia đình", "giá trị"… như `INT_BUY`) |
| 5 | Thông tin | là gì, cách, hướng dẫn, tại sao, vì sao, kinh nghiệm, nguyên nhân, có nên, như thế nào, cấu tạo, nguyên lý, thông số, how to, what is, why, guide |
| 6 | Chưa rõ | Còn lại |

"Nên mua" xếp Thương mại (đứng trước Giao dịch) vì là câu hỏi chọn loại.

### `waIntentSum(queries, brandWords)`

Mỗi nhóm: số truy vấn, lượt nhấp, lượt hiển thị, CTR = tổng nhấp / tổng hiển thị, vị trí = trung bình có trọng số theo hiển thị. Hiện thành thẻ "Truy vấn theo ý định" ở tab Search Console, ghi rõ là ước lượng.

### Khoảng vị trí cơ hội

`strikingDistance(rows, pages, { posMin, posMax })` mặc định 4–20 (giữ cách cũ). Ở Cơ hội SEO có ô chọn **4–20 / 5–15 / 11–20** (lưu trên máy: `pref("sd_range")`). Công thức điểm giữ nguyên.

## Báo cáo tổng quan (người dùng duyệt 14/12/2026)

Vị trí: ngay dưới biểu đồ, cả tab Search Console và Google Analytics (cùng một báo cáo). Không thêm tab/menu.

| Khối | Cách làm |
|---|---|
| Kỳ | Theo tháng lịch. Ô chọn tháng; mặc định = tháng đủ ngày gần nhất. So với tháng trước và cùng tháng năm trước (thiếu → "—") |
| Bảng chỉ số | Clicks, Impressions, CTR (tổng/tổng), Vị trí (trọng số hiển thị), Phiên, Phiên organic, Tỷ trọng SEO (organic/phiên), Sự kiện chính. Cột: tháng này / tháng trước / % / cùng kỳ / % |
| Tóm tắt 3 dòng | Dòng 1 lượt nhấp; dòng 2 phiên organic + sự kiện chính (dưới 5 → "mẫu nhỏ"); dòng 3 việc quan trọng nhất (tracking trước) |
| Danh sách | Cơ hội (Striking distance), Đang mất lượt nhấp (Bài đang tụt), Trang organic chưa có chuyển đổi. Mặc định 10 dòng/trang, chọn 10/20/50 (`pref("rp_per")`), có phân trang. Các danh sách tính trên cả khoảng đã lấy, không theo tháng (ghi rõ) |
| Dự đoán | Một dòng tháng tới: lượt nhấp + phiên organic (thấp – cơ sở – cao, mức tin cậy) từ `waForecast` |
| Việc nên làm | Theo quy tắc, chỉ hiện khi có số liệu, tối đa 5, thứ tự: tracking → trang organic chưa chuyển đổi → cơ hội vị trí → trang mất lượt nhấp → CTR giảm ≥ 10% mà hiển thị (trung bình/ngày, để tháng 28 và 31 ngày so được) không giảm |
| Câu chốt | "Tháng M, SEO mang về X phiên và Y sự kiện chính (±% so với tháng trước)." Lượt nhấp tăng mà sự kiện chính giảm → thêm "nhưng chuyển đổi giảm" (không coi tăng traffic là thành công) |
| Sao chép | Nút "Sao chép báo cáo" chép phần chữ (không gồm danh sách dài: chỉ 5 dòng đầu mỗi danh sách) |

Hàm: `waReportMonths(gscDates, gaDates)`, `waReport(o)` trả `{ ym, rows, summary, actions, closing }`. Câu chữ do máy ghép theo quy tắc, không gọi AI.

## Giới hạn ghi trên giao diện (dấu ?)

GA4 đếm thiếu khi khách chặn cookie/script; Search Console ẩn một phần truy vấn; lượt nhấp GSC ≠ phiên GA4, chỉ so xu hướng.

## Gộp phần trùng (14/12/2026)

Bỏ 4 phần trùng với Báo cáo tháng: thẻ Dự đoán riêng (cả hai tab; dòng sự kiện chính dự kiến từ organic chuyển vào mục Dự đoán của báo cáo), thẻ Trang đích organic chưa có chuyển đổi (tab GA), dòng So cùng kỳ năm trước dưới ô số, thẻ So sánh tháng (giữ thẻ Tất cả các tháng). Hàm tính và ca kiểm thử giữ nguyên.

## Danh sách dạng nút chuyển (14/12/2026)

Ba danh sách của Báo cáo tháng gộp thành 3 nút: Cơ hội · Rủi ro · Chưa chuyển đổi (kèm số lượng), mỗi lần xem một danh sách; mặc định Cơ hội. Phân trang và 10/20/50 dòng giữ nguyên. Nút Sao chép vẫn chép đủ cả 3 danh sách.

## Kết luận + 4 ô số (14/12/2026)

- Kết luận một dòng đầu báo cáo, chữ màu: chỉ số chính = phiên organic (nếu có tháng trước) hoặc lượt nhấp; d = thay đổi so tháng trước; de = thay đổi sự kiện chính (chỉ xét khi tháng này ≥ 5).
  - Cần chú ý: d ≤ −10% hoặc de ≤ −20%.
  - Tăng trưởng: d ≥ +5% và (không có de hoặc de > −10%).
  - Còn lại: Ổn định. Không có tháng trước: không kết luận.
- 4 ô số: Lượt nhấp, Phiên organic, Tỷ trọng SEO (thay đổi tính bằng điểm %), Sự kiện chính; mỗi ô ▲▼ so tháng trước và cùng kỳ, đường xu hướng 12 tháng (cần ≥ 3 tháng có số). Thay cho 3 dòng tóm tắt trên màn hình; bản sao chép vẫn giữ 3 dòng.
- waReport trả thêm erdict {lvl,label,why} và ows[].hist (12 tháng, thiếu = null).

## So theo trung bình mỗi ngày (14/12/2026)

- Mọi mức tăng giảm của số đếm (lượt nhấp, hiển thị, phiên, phiên organic, sự kiện chính) trong tóm tắt, kết luận, câu chốt, ô số và cột ±% so theo trung bình mỗi ngày của từng tháng. Bảng vẫn hiện tổng tháng. CTR, vị trí: so trực tiếp. Tỷ trọng SEO: chênh lệch điểm %.
- Tháng chưa đủ ngày: ô chọn tháng ghi (N ngày), báo cáo ghi chú dưới kết luận; waReport trả partial = số ngày, waReportMonths trả days {ym: n}.
- Kết luận khi chỉ có GA4: dùng tổng phiên (Tổng phiên ±x%).
- ows[].dPrev, ows[].dLy: thay đổi đã tính sẵn cho giao diện.
- Đường xu hướng 12 tháng trong ô số: số đếm theo trung bình mỗi ngày.
- (Đổi lại theo yêu cầu) Tỷ trọng SEO: thay đổi tính bằng % tương đối như các chỉ số khác, không dùng điểm.


## So sánh năm (tab Web Analytics › So sánh năm, người dùng duyệt 18/12/2026)

Mục đích: đọc tháng nào tăng, tháng nào giảm so với cùng kỳ năm trước; tách **mùa vụ** khỏi **vấn đề nội dung**.

| Phần | Cách làm |
|---|---|
| Nguồn số liệu | Clicks, Lượt hiển thị (Search Console, tối đa 16 tháng), Sessions (GA4, thêm lựa chọn lấy **2 năm**) |
| Lịch sử dài dần | Mỗi lần lấy số liệu, số theo ngày được gộp vào kho `webm.hist.gsc` / `webm.hist.ga` (giữ 1.100 ngày gần nhất). `yoMerge(lists)`: gộp nhiều danh sách theo ngày, danh sách đứng trước (mới hơn) thắng khi trùng ngày, sắp theo ngày |
| Bảng tháng `yoTable(D, key, n=12)` | n tháng tính tới tháng của ngày mới nhất. Năm nay = tổng các ngày có trong tháng. Năm trước = tổng **đúng các ngày đó** lùi 1 năm (29/2 → 28/2); thiếu ngày nào → `prev = null`. Tháng cuối chưa đủ ngày vẫn so được (cùng số ngày) |
| So tháng trước | `mom` = trung bình/ngày tháng này ÷ trung bình/ngày tháng trước − 1 (tháng trước phải đủ ngày). `lmom` = cùng phép tính của năm trước |
| Đọc | Khi có `mom`, `lmom` và năm trước ≥ 30: lệch = mom − lmom. \|lệch\| ≤ 10 điểm % → `season` "Theo mùa vụ"; lệch < −10 → `below` "Thấp hơn mùa vụ" (nên xem nội dung, kỹ thuật); lệch > 10 → `above` "Cao hơn mùa vụ". Còn lại `null` |
| Nhóm trang `yoGroups(now, prev, minC=50)` | Search Console theo trang: 28 ngày gần nhất và cùng 28 ngày năm trước (lùi 364 ngày, cùng thứ). Nhóm theo thư mục đầu (`/blog/`); trang 1 cấp → "Trang cấp 1"; `/` → "Trang chủ". Bỏ tên miền, tham số. So với mức chung toàn site: thấp hơn quá 15 điểm % → `content` "Do nội dung"; cao hơn quá 15 → `gain`; còn lại `site` "Theo toàn site". Nhóm dưới 50 clicks cả 2 kỳ → `null` (mẫu nhỏ). Kèm tối đa 3 trang giảm nhiều nhất |
| Dự kiến | Dùng `waForecast` (mùa vụ khi ≥ 13 tháng), vẽ nét đứt; đường năm trước kéo tiếp sang các tháng dự kiến để so nhịp mùa |
| Thẻ đọc nhanh | Tháng đủ ngày gần nhất: số, % so cùng kỳ, nhận định mùa vụ; nhóm "Do nội dung" lớn nhất; dự kiến tháng tới |
| Giới hạn | Search Console chỉ giữ 16 tháng → ghi rõ số tháng so được / 12 |

### Đợt 1 — tách nguồn trong So sánh năm (người dùng duyệt 19/12/2026)

| Quy tắc | Cách làm |
|---|---|
| Chỉ số GA4 | **Organic Sessions** = phiên có `sessionSourceMedium` đúng bằng `google / organic` (GA4 Data API, theo ngày, lưu ở `ga.gooDates`). Không dùng Sessions tất cả kênh |
| Không thay thế | `yoGaOrg(gaList, hist)` chỉ gộp `gooDates` của các lần lấy và kho `hist.gaGoo`; **không bao giờ** lấy `dates` (tổng) thay thế. Không có → danh sách rỗng → màn hình báo "Chưa có số liệu GA4 google / organic, bấm Cập nhật dữ liệu" |
| Tổng quan giữ nguyên | Ô Organic Search trên Tổng quan, Báo cáo tháng, dự báo vẫn dùng `orgDates` (kênh Organic Search) |
| Đọc nhanh tách nguồn | Chọn Clicks / Lượt hiển thị (GSC): chỉ câu GSC + bảng nhóm trang GSC. Chọn Organic Sessions (GA4): chỉ câu GA4, ẩn bảng nhóm trang GSC |
| Không đổi | Thuật toán đối chiếu ngày, mùa vụ, dự báo, ngưỡng; thiếu dữ liệu vẫn "—" |
| Lưu trữ | Chỉ **thêm** trường `ga.gooDates` và `webm.hist.gaGoo`; không đổi trường cũ |

## Trang đang đứng top (`topPages(rows, { brandWords, minImp })`, 23/12/2026)

Bộ lọc "Tất cả · Top 3 · Top 4–10" trong thẻ Top Pages (Web Analytics › Search Console). Không khóa Premium.

| Quy tắc | Cách làm |
|---|---|
| Nguồn | Cặp truy vấn × trang của lần lấy Search Console mới nhất (`cannibal.gsc.rows`); file không có cột trang → báo cần kết nối |
| Bậc | Vị trí trung bình < 3.5 = Top 3; từ 3.5 đến < 10.5 = Top 4–10 (cùng mốc với dự đoán của Cơ hội SEO) |
| Xếp trang | Mỗi trang ở một nhóm: có ít nhất 1 từ khóa Top 3 → Top 3; không có thì Top 4–10 |
| Từ khóa chính | Trong bậc tốt nhất: nhiều click nhất, bằng nhau thì nhiều hiển thị hơn |
| Mẫu nhỏ | Từ khóa dưới 10 lượt hiển thị không tính; trang chỉ có loại này → đếm vào "chưa đủ dữ liệu" |
| Thương hiệu | Từ khóa chứa tên thương hiệu không tính; trang chỉ đứng top nhờ thương hiệu → đếm riêng |
| Gộp URL | http/https, www, dấu / cuối, tham số theo dõi gộp một trang; cùng từ khóa thì cộng click, hiển thị, vị trí tính trung bình theo hiển thị |
| Click, hiển thị | Tổng của các từ khóa trong top 10 của trang (không phải tổng cả trang) |

Vị trí là trung bình trong khoảng ngày đã lấy, không phải thứ hạng lúc xem.

## Số liệu tạm của những ngày mới nhất (`gscFresh`, 23/12/2026)

API Search Console mặc định chỉ trả ngày đã chốt (`dataState: final`), trễ vài ngày so với trang Search Console (trang này hiện cả số tạm).

| Quy tắc | Cách làm |
|---|---|
| Nguồn | Gọi thêm theo ngày với `dataState: all`, 10 ngày gần nhất, tới hết hôm qua theo giờ Thái Bình Dương (ngày của Search Console) |
| Lưu | `snap.fresh`: chỉ các ngày sau ngày chốt cuối trong `snap.dates`. Lỗi khi lấy → bỏ qua, không làm hỏng lần cập nhật |
| Hiện | Chỉ biểu đồ Theo ngày (Tổng quan, Web Analytics): nét đứt, hộp số ghi "số tạm", một dòng chú thích. Không hiện ở Tháng trước; Tháng này chỉ lấy ngày cùng tháng |
| Không dùng cho | Ô số, so sánh kỳ, So sánh năm, Bài đang tụt, dự báo, Geno: vẫn chỉ dùng ngày đã chốt để không báo tụt giả |

## Cập nhật dữ liệu không được bỏ sót nguồn (`syncReport`, 24/12/2026)

| Tình huống | Cách làm |
|---|---|
| Đăng nhập Google nhưng không tích ô quyền của một nguồn | Nguồn kia vẫn cập nhật; hiện dòng cảnh báo nguồn nào chưa cập nhật và cách sửa. Không báo "Đã cập nhật số liệu" |
| Dự án mất phần chọn site nhưng đã có lần lấy qua API | Tự lấy lại site từ tên lần lấy gần nhất |
| Một nguồn lỗi | Nguồn còn lại vẫn chạy; ghi lỗi của nguồn hỏng |
| Lấy số tạm lỗi | Ghi `snap.freshErr`, hiện dưới biểu đồ |
| Biểu đồ không có số tạm | Ghi "Số liệu tới ngày …, lấy ngày …" để biết đang xem bản cũ |
