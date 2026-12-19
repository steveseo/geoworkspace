# Logic nhận định và đánh giá — GEO Intelligence Workspace

Cập nhật 10/12/2026. Mọi số liệu dưới đây lấy từ code; đường dẫn tính từ thư mục `src/`.

Nguyên tắc chung:
- Ứng dụng không dùng AI để chấm điểm.
- Máy chỉ tự ghi kết luận khi chắc chắn. Kết luận "Đạt" phần lớn phải có người xác nhận.
- Các điểm số (GEO Score, ưu tiên) là chỉ số nội bộ, không phải điểm của Google hay AI.

---

## 1. GEO Score (`algo.js:241`, `app.js:372`)

**Phạm vi tính**
- Chỉ tính tiêu chí loại **V** (Chính thức) và **R** (Khuyến nghị).
- Tiêu chí **H** (Giả thuyết) và trạng thái "không áp dụng" bị bỏ qua.

**Trọng số mỗi tiêu chí** = hệ số loại × hệ số ưu tiên
- Hệ số loại: V = 1, R = 0,5.
- Hệ số ưu tiên: P1 = 3, P2 = 2, P3 = 1 (thiếu thì lấy 2).

**Điểm**
- Đạt = 1, Đạt một phần = 0,5, Không đạt = 0.
- Điểm = Σ(trọng số × điểm) / Σ(trọng số các tiêu chí đã chấm) × 100.
- Tiêu chí "chưa kiểm tra" và "chưa xác minh" không được chấm, nhưng vẫn tính vào mẫu số của độ phủ.

**Độ phủ** = trọng số đã chấm / tổng trọng số
- Dưới 20%: không hiện điểm, ghi "Chưa đủ dữ liệu".
- 20–49%: hiện điểm kèm chữ **Tạm tính**.
- Từ 50%: hiện điểm bình thường.

**Mức điểm:** ≥ 80 Tốt · 50–79 Trung bình · dưới 50 Yếu.

## 2. Audit: trạng thái và cách chấm

**Các trạng thái:** Đạt, Không đạt, Đạt một phần, Chưa xác minh, Không áp dụng, Chưa kiểm tra.
- Tiêu chí H chỉ ghi "Quan sát thấy / Không thấy", không chấm Đạt hay Không đạt.

**Phương pháp chấm** (`methods.js`)
- **Tự động:** CRW, ACC, STR, SD, LNK, ORG, PRF, QLT-01/03…
- **Máy gợi ý, người chấm:** EEA-02, QLT-02/04, INT-01, BRD-01, PRF-04, PRD-03.
- **Thủ công:** các tiêu chí còn lại.

**Khi nào máy tự ghi kết luận** (`autocheck.js:177`)
- Kết quả từ AI: không bao giờ tự ghi.
- Đạt một phần: không bao giờ tự ghi.
- Không đạt: tự ghi với các mã CRW-01/02/04/05/07, ACC-05, STR-01/02, SD-01, LNK-04, ORG-03, PRF-01…03.
- Đạt: tự ghi với CRW-05, PRF-01…03, hoặc khi bằng chứng có phạm vi toàn site.

### 2.1 Bộ tự nhận định (`judge.js`, judge-1.2)

**Cách kết luận**
- Mỗi tín hiệu cho giá trị từ 0 đến 1, nội suy tuyến tính giữa ngưỡng "xấu" và ngưỡng "tốt".
- Điểm = trung bình có trọng số của các tín hiệu.
  - ≥ 0,8: Đạt.
  - ≤ 0,35: Không đạt.
  - Ở giữa: Đạt một phần.

**Độ tin cậy** = độ đồng thuận giữa các tín hiệu × độ đủ mẫu (số trang đã xét / số trang cần).

**Máy chỉ tự ghi khi đủ tất cả điều kiện sau:**
- Kết luận không phải "Đạt một phần".
- Độ tin cậy ≥ 0,8 và đủ số trang cần.
- Quy tắc chưa bị hạ cấp.
- Quy tắc không ghi rõ phải có người xác nhận.

**Tín hiệu bắt buộc (Critical Gate, judge-1.3):** nếu tín hiệu bắt buộc dưới 0,5 thì kết luận tối đa là Đạt một phần, các tín hiệu tốt khác không bù được. Áp cho: STR-01 (đúng 1 H1), ACC-01 (từ 80 chữ trong HTML gốc), PRD-01 (Offer có giá và đơn vị tiền).

**Hạ cấp quy tắc:** người dùng chấm khác máy từ 2 lần trở lên và chiếm hơn 20% số lần so sánh.

**Dữ liệu quét cũ:** quá nửa số trang được quét bằng bản máy quét cũ hơn yêu cầu của quy tắc (hiện có PRD-01, PRD-03) → quy tắc không kết luận. Kết luận cũ của máy bị đưa về "Chưa xác minh", kèm ghi chú quét lại.

**Trang được xét:** trả mã 200, có title, không noindex, không có canonical trỏ sang trang khác.

**Một số quy tắc** (khoảng "xấu → tốt" là tỷ lệ số trang đạt):

| Mã | Cần tối thiểu | Tín hiệu |
|---|---|---|
| STR-01 | 10 trang | Đúng 1 H1 (0,6→0,95); trang từ 300 chữ có H2 (0,4→0,85); H1 có sẵn trong HTML gốc |
| STR-04 | 5 | Trang từ 500 chữ có bảng hoặc danh sách (0,3→0,8) |
| STR-05 | 10 | URL dễ đọc (0,8→0,97); title và H1 chung từ 40% số từ (0,5→0,85) |
| ACC-01 | 10 | Trang từ 80 chữ (0,7→0,95); H1 có sẵn trong HTML gốc |
| ACC-03 | 10 ảnh | Ảnh có alt (0,8→0,97) |
| SD-03 | 3 | Product trên trang sản phẩm, Article trên bài viết (0,3→0,9); trang chủ có Organization |
| SD-04 | 5 | Trang cấp 2 trở xuống có BreadcrumbList (0,2→0,9) |
| ORG-04 | 5 | Có link Giới thiệu, link Liên hệ, số điện thoại, địa chỉ trong schema |
| EEA-01 | 5 | Có chính sách bảo hành, đổi trả, giao hàng, bảo mật (site bán hàng) |
| INT-02 | 10 | Có FAQ; câu hỏi được trả lời ngay bên dưới (0,2→0,7) |
| AUT-01 | 5 | Bài viết có tác giả (0,2→0,9) |
| LOC-01 | 5 | Một địa chỉ thống nhất; số điện thoại: 1 số tốt nhất, 2 số được nửa điểm |
| QLT-01 | 10 | Trang gần trùng nhau (SimHash lệch ≤ 3 bit) (0,7→0,95); trang mỏng dưới 150 chữ (0,6→0,9) |
| LNK-02 | 30 link | Link chữ chung chung kiểu "xem thêm" (0,9→0,98) |
| PRD-01 | 5 | Product đủ name, image, offers, price, currency, availability |
| PRD-03 | 5 | brand, sku/gtin/mpn; cả Đạt lẫn Không đạt đều cần người xác nhận |
| REL-01 | 5 | Tham chiếu @id; chỉ một @id cho Organization |
| LNK-05 | 10 | Có menu; mục lớn (từ 3 trang) có trong menu; có breadcrumb |
| PRF-04 | 30 | Lỗi 500/502/504; trang chậm trên 6 giây; chỉ gợi ý |

**Tốc độ (PRF-01/02/03):** Đạt khi LCP ≤ 2,5 giây, INP ≤ 200 ms, CLS ≤ 0,1 (phân vị 75). Số liệu cấp tên miền là bằng chứng gián tiếp, cấp URL là trực tiếp.

### 2.2 Bộ kiểm tra thu thập dữ liệu CRW (`crw.js`)

**Mức quan trọng của trang**
- Mức 1 (Cốt lõi): trang chủ, link trong menu, URL đang được AI trích dẫn, trang giới thiệu và liên hệ.
- Mức 2 (Quan trọng): trang chính sách; trang trả lời được một prompt.
- Mức 3 (Phạm vi): link ở footer, link trong sitemap.

**Lỗi tạm thời** (không tải được, lỗi 5xx, quá thời gian) → không kết luận.

| Mã | Không đạt khi |
|---|---|
| CRW-01 | robots.txt chặn trang quan trọng với Googlebot |
| CRW-02 | Trang quan trọng có noindex |
| CRW-03 | Không có sitemap (chưa khai sitemap trong robots.txt → không kết luận) |
| CRW-04 | Chuyển hướng từ 2 bước, vòng lặp, hoặc mã cuối khác 200. Bốn biến thể http/https, có/không www phải về một địa chỉ bằng 301/308 trong 1 bước |
| ACC-05 | http không chuyển 301 sang https |
| CRW-05 | Chặn Googlebot, Bingbot, OAI-SearchBot hoặc PerplexityBot ở trang quan trọng |
| CRW-06 | Không chấm, chỉ báo cách site xử lý GPTBot, Google-Extended, CCBot |
| CRW-07 | Canonical trỏ sang tên miền khác, URL chuyển hướng, URL lỗi hoặc noindex, lệch sitemap, hoặc tạo chuỗi; Google chọn canonical khác |
| LNK-04 | Link hỏng ở trang mức 1–2, tỷ lệ link hỏng trên 1%, hoặc vòng lặp. Lỗi lẻ tẻ → Đạt một phần |

- 403/429/503 được tách riêng thành "có thể bị tường lửa chặn", không kết luận.
- Bản JavaScript khác bản HTML ở trang Cốt lõi → CRW-02/04/07 đang Đạt chuyển thành không kết luận.

## 3. Thứ tự ưu tiên việc (`algo.js:223`)

Ưu tiên = tổng các thành phần sau:
- Ưu tiên của tiêu chí: P1 = 3, P2 = 2, P3 = 1.
- Mức ảnh hưởng: Cao 3, Vừa 2, Thấp 1.
- Loại tiêu chí: V = 2, R = 1, H = 0.
- Số trang bị ảnh hưởng: nhiều hơn 1 trang +1; từ 20 trang +2.
- Có trang Cốt lõi bị ảnh hưởng: +2.
- Quá hạn: +1.
- Đang làm: +1.

Đây chỉ là thứ tự làm việc, không ảnh hưởng GEO Score.

## 4. Độ tin cậy kết luận (Data Confidence) (`app.js:5182`)

| Mức | Điều kiện |
|---|---|
| High | Bằng chứng trực tiếp, đã xác minh, còn hạn; phạm vi rộng hơn 1 URL hoặc mẫu; không có bằng chứng mâu thuẫn; có ghi cách kiểm tra |
| Medium | Không mâu thuẫn, và có bằng chứng trực tiếp đã xác minh, hoặc bằng chứng gián tiếp đã xác minh còn hạn |
| Low | Các trường hợp còn lại |
| Không đủ dữ liệu | Chưa có bằng chứng |

- Bằng chứng hết hạn khi quá ngày hiệu lực, hoặc cũ hơn số ngày "độ tươi" của tiêu chí.
- Người dùng chọn mức cao hơn gợi ý thì bắt buộc nhập lý do.

## 5. Chỉ số kỹ thuật ở Tổng quan (`app.js:243`)

**Technical health** = trung bình mỗi trang của (1 − tổng điểm phạt), điểm phạt tối đa 1.
- Lỗi tải trang: 1.
- Thiếu title: 0,3.
- noindex: 0,25.
- Thiếu H1: 0,2.
- Lỗi schema: 0,15.
- Nhiều H1, trang mỏng, lỗi khác: 0,05 mỗi loại.
- Chuyển hướng hợp lệ: không trừ điểm.
- Trang bị bỏ qua khi quét: không tính vào trung bình, hiện riêng 'quét được N/M URL' (độ phủ quét).

**Các chỉ số khác**
- **Valid URL:** số trang trả mã 200.
- **Indexable:** trang trả mã 200 và không noindex.
- **Error:** trang lỗi tải thật (4xx, 5xx, không tải được).

## 6. Internal Links (`explorer.js:65`)

**Link hỏng**
- Mã 4xx, trừ 401/403/408/429, là link hỏng.
- 401/403/408/429, lỗi 5xx và lỗi kết nối được xếp vào "cần kiểm tra lại".

**Trang thiếu link trỏ vào**
- **Mồ côi:** không có trang nào khác trỏ link tới (trừ trang chủ).
- **Yếu:** chỉ có 1–2 trang trỏ link tới.

## 7. Cannibalization — trang tranh từ khóa (`algo.js:306`)

**Lọc trang**
- Chỉ xét trang trả mã 200, có title, không noindex.
- Bỏ trang phân trang, tag, tác giả, giỏ hàng, chính sách, liên hệ…
- Bỏ URL biến thể (sắp xếp, lọc, ?page=số).
- Gộp http/https, có/không www.
- Bỏ phần đầu/đuôi title lặp trên từ 30% số trang.
- Bỏ tên thương hiệu.

**Ý định tìm kiếm**, xét theo thứ tự:
- So sánh (so sánh, review, top, loại nào…).
- Tìm hiểu (cách, là gì, hướng dẫn…).
- Mua (giá, báo giá, mua, thuê…).

**Theo dữ liệu quét**, một cặp trang bị nghi trùng khi có chung cụm hai từ và độ giống (Jaccard) đạt một trong các mức:
- Cùng mã model và ≥ 0,35.
- Từ 3 cụm chung và ≥ 0,35.
- Từ 2 cụm chung và ≥ 0,45.
- 1 cụm chung và ≥ 0,65.

Cặp bị loại khi:
- Trang này canonical về trang kia.
- Hai trang là quan hệ cha–con theo đường dẫn.
- Một trong hai là trang chủ.
- Một trang sản phẩm/dịch vụ (Core), một trang bài viết (Outer).
- Hai trang khác mã model.
- Hai trang khác ý định tìm kiếm.

**Theo Search Console:** một truy vấn có từ 2 trang cùng nhận ≥ max(10, 10% lượt hiển thị) và vị trí ≤ 30.

**Mức độ** (nhãn trên giao diện: Tranh truy vấn / Dấu hiệu trùng)
- **Thật:** có số liệu Search Console và thỏa một trong: có cả dữ liệu quét lẫn Search Console, từ 2 truy vấn, hoặc từ 100 lượt hiển thị.
- **Nghi ngờ:** các trường hợp còn lại.

**Việc đề xuất mặc định** (máy không tự đề xuất gộp)
- Gần giống hệt (độ giống ≥ 80%, độ dài chênh không quá 15%) và có số liệu Search Console → gộp; chỉ từ dữ liệu quét → canonical.
- Còn lại → **Xem xét trước khi xử lý**: hai trang có cùng ý định tìm kiếm không, nội dung trùng bao nhiêu, trang nào có đơn hàng/liên hệ.

Trang nên giữ là trang nhiều click hơn, bằng nhau thì trang nhiều chữ hơn.

## 8. Topical Map — bản đồ chủ đề (`algo.js:458`)

**Phân loại trang**, xét theo thứ tự:
- Trang chủ.
- Trang phụ (giới thiệu, liên hệ, chính sách…).
- Loại khai báo (product, collection, article).
- Thư mục bài viết (/blog, /tin-tuc…).
- Dấu hiệu sản phẩm hoặc dịch vụ → Core (danh mục / sản phẩm / dịch vụ).
- Dấu hiệu bài viết → Outer.
- Còn lại: từ 600 chữ là Outer, dưới 600 chữ là "khác".

Thứ tự áp dụng: sửa tay > quy tắc bạn tự đặt > máy tự đoán.

**Gắn bài viết vào trang Core**
- Điểm chữ: cụm hai từ +2, từ đơn +1. Bài phải chứa đủ từ riêng của Core (Core có 2–3 từ riêng thì cần 2 từ; từ 4 từ riêng thì cần một nửa).
- Cùng mã model: +4.
- Link: bài trỏ tới Core +3, Core trỏ tới bài +2. Chỉ cộng khi đã giống chữ và bài không trỏ tới quá 5 trang Core (link kiểu menu).
- Thử gắn vào danh mục trước (cần từ 3 điểm), rồi mới tới sản phẩm (cần từ 4 điểm).
- Nhiều trang bằng điểm cao nhất → "Chưa rõ thuộc cụm nào". Không trang nào đạt → "Mồ côi".

**Pillar (bài trụ cột)**
- Điều kiện: cụm có từ 3 bài; bài dài từ 1000 chữ, có từ 3 H2, có link qua lại với từ 3 bài cùng cụm (chỉ đếm link trong nội dung chính).
- Mỗi cụm máy tự chọn tối đa 1 Pillar.
- Pillar dưới 1500 chữ hoặc trỏ tới dưới 5 bài → "Pillar cần mở rộng".

**Khoảng trống nội dung** (truy vấn chưa có trang đáp ứng)
- Trang có nguyên cụm truy vấn trong title/H1, hoặc phủ từ 60% số từ → đã đáp ứng.
- Phủ 30–59% → thêm mục H2 vào trang gần nhất.
- Phủ dưới 30%, có từ 100 lượt hiển thị hoặc đến từ prompt AI → tạo trang mới; còn lại → theo dõi.

## 9. Competitors — so với đối thủ (`rival.js:95`)

**Ghép chủ đề:** điểm ghép = độ phủ đối thủ → mình × 0,6 + độ phủ mình → đối thủ × 0,4; cần từ 0,5.

**Các loại việc**
- **Thiếu chủ đề:** mình chưa có chủ đề mà đối thủ có.
- **Chủ đề mỏng hơn:** đối thủ có từ 2 ý mà mình chưa có (một ý coi là chưa có khi không trang nào của mình phủ từ 60%).
- **Trang ít chữ:** trang đối thủ từ 400 chữ, trang mình dưới một nửa.
- **Chỉ số kém hơn:**
  - Chỉ số dạng %: đối thủ hơn từ 25 điểm %.
  - Chỉ số dạng số: đối thủ gấp từ 1,6 lần và chênh đủ lớn (từ 200 chữ, hoặc từ 2 với các số đếm).
- **Thương hiệu:** đối thủ có schema Organization mà mình không có, hoặc đối thủ có nhiều liên kết sameAs hơn hẳn.

**Ưu tiên** = gần doanh thu +3, +2 cho mỗi đối thủ, + (3 − công sức).
- Từ 7: làm ngay.
- 4–6: làm tiếp.
- Dưới 4: để sau.

## 10. Entity & Brand, AI Visibility

**So tên gần đúng**
- Giống hệt sau khi chuẩn hóa: cùng tên.
- Độ giống từ 0,85: biến thể.
- Còn lại: khác tên.

**Nhất quán thực thể** (`algo.js:64`)
- Tên Organization trong schema khác tên dự án → Không đạt; chỉ là biến thể → Đạt một phần (BRD-01).
- Địa chỉ không khớp hồ sơ → Không đạt (LOC-01).
- Số điện thoại trên web không có trong hồ sơ → chỉ ghi nhận, không đánh Không đạt.

**Phân tích câu trả lời AI**
- Tìm tên thương hiệu và các tên khác (bỏ dấu, phải đứng đúng ranh giới từ).
- Thứ hạng trong danh sách: chỉ tính khi câu trả lời có từ 2 dòng liệt kê.
- Đánh dấu nghi AI nói sai:
  - Năm thành lập khác hồ sơ.
  - Số điện thoại không có trong hồ sơ.
  - Tên miền gần giống nhưng không trùng với tên miền của bạn.

**Chỉ số AI Visibility**
- Chỉ tính lần chạy hợp lệ và đã xác nhận; bỏ prompt đối chứng.
- Theo từng nền tảng: tỷ lệ có nhắc tên (Mention), tỷ lệ có trích link site mình (Citation).
- Topic Coverage = số chủ đề có nhắc tên / số chủ đề đã chạy.
- So với đối thủ: tỷ lệ nhắc đối thủ đặt cạnh tỷ lệ nhắc mình.
- Mẫu dưới 10 lần chạy: chỉ hiện dạng k/n, ghi "chưa đủ 10 lần".

**Prompt khớp trang** (BM25): trang khớp tốt nhất phủ từ 60% số từ của prompt → "Có".

**Khối AI ở Tổng quan (GA4)**
- AI Sessions = số phiên từ nguồn AI; tỷ lệ % trên tổng phiên cùng kỳ; so với kỳ trước.
- Nền tảng chính = nền tảng nhiều phiên nhất.
- Biểu đồ cột theo tuần (bắt đầu thứ Hai), chồng ChatGPT / AI khác; tuần chưa đủ 7 ngày vẽ mờ.

## 11. Web Analytics (Search Console / GA4)

**So kỳ** (`app.js:1146`)
- Chọn N ngày: so với N ngày liền trước (chỉ khi có đủ dữ liệu 2N ngày).
- "Tháng này": so với cùng số ngày đầu của tháng trước.
- "Toàn bộ": không so sánh.
- Ngưỡng "không đổi":
  - Số đếm: chênh dưới 0,5.
  - CTR: tính theo điểm %.
  - Vị trí: chênh dưới 0,05; vị trí giảm là tốt.
- CTR = click / hiển thị. Vị trí trung bình được tính có trọng số theo lượt hiển thị.

### 11.1 Ưu tiên sửa trang (`algo.js:838`)

Từ khóa của trang = H1, không có H1 thì lấy title. So với 10 truy vấn có nhiều click nhất:
- Khớp từ 75% số từ: **khớp**.
- Khớp 40–74%: **khớp một phần**.
- Khớp dưới 40%, trang có từ 30 lượt hiển thị: **lệch**.
- Dưới 30 lượt hiển thị: **chưa đủ dữ liệu**.

**Điểm on-page (52 điểm, quy về thang 100)**

| Tiêu chí | Điểm |
|---|---|
| Title 30–65 ký tự | 8 |
| Có meta description | 6 |
| Meta 120–160 ký tự | 5 |
| Có H1 | 7 |
| Từ 600 chữ | 8 |
| Từ 2 link nội bộ trong nội dung chính | 4 |
| Đường dẫn khớp title/H1 | 4 |
| Từ khóa khớp truy vấn (khớp một phần được 5) | 10 |

**Ưu tiên** = Cơ hội × 0,6 + (100 − điểm on-page) × 0,4, cộng 5 nếu lệch từ khóa.
- Cơ hội = min(80, log10(hiển thị + 1) × 20), cộng 20 nếu vị trí trung bình 4–20.
- Bỏ trang noindex và trang lỗi.

### 11.2 Striking distance — truy vấn sắp lên top (`algo.js:752`)

- Truy vấn có vị trí 4–20, từ 10 lượt hiển thị, không chứa tên thương hiệu.
- Điểm = Σ hiển thị × (21 − vị trí) / 20, gộp theo trang.
- Với truy vấn chính, kiểm tra trang:
  - Truy vấn có trong 60 ký tự đầu của title, trong meta, H1, đoạn mở đầu.
  - Các truy vấn phụ đã có H2/H3 tương ứng chưa.
  - Số trang trỏ link tới (chỉ đếm link trong nội dung chính).
  - Chữ neo của các link đó có chứa truy vấn không.

### 11.3 Bài đang tụt (`algo.js:797`)

So 90 ngày gần nhất với 90 ngày liền trước (kết thúc trước hôm nay 3 ngày).

**Điều kiện để bị báo:** kỳ trước từ 10 click, giảm từ 30%, và mất ít nhất 5 click.
- **Nặng:** mất từ 50%.
- **Vừa:** mất 30–49%.

**Nguyên nhân gợi ý**

| Nguyên nhân | Điều kiện | Nên làm |
|---|---|---|
| Lỗi kỹ thuật | Mã khác 200, noindex, canonical trỏ trang khác | Sửa trước tiên, gửi lại URL trong Search Console |
| Bị trang khác tranh | Trang nằm trong cụm Cannibalization | Chọn một trang chính, gộp hoặc đổi hướng trang còn lại |
| Tụt hạng | Vị trí xấu đi từ 3 bậc | So với các trang đang vượt lên, bổ sung ý còn thiếu |
| Nhu cầu giảm | Thứ hạng giữ, hiển thị giảm từ 30% | Chưa cần viết lại, so với cùng kỳ năm trước |
| CTR giảm | Thứ hạng và hiển thị giữ, CTR giảm từ 30% | Sửa tiêu đề, mô tả; xem kết quả tìm kiếm có AI Overview, quảng cáo |
| Chưa rõ | Không khớp điều kiện nào | Đối chiếu GA4 để loại trừ lỗi đo lường; tự tìm truy vấn trên Google |

Lỗi kỹ thuật và bị tranh được xét riêng. Ba nguyên nhân còn lại loại trừ nhau, xét theo thứ tự: tụt hạng → nhu cầu → CTR.

**Hướng xử lý chung**
- Chưa kết luận do Core Update chỉ vì trùng thời điểm; đợi đợt cập nhật xong khoảng một tuần rồi so lại.
- Sửa lỗi kỹ thuật trước.
- Quá nửa số trang giảm do nhu cầu → nhiều khả năng do mùa vụ, đừng viết lại hàng loạt.
- Làm lần lượt từ trang mất nhiều click nhất; không có thay đổi nào bảo đảm hồi phục ngay.

## 12. Keyword Research — nghiên cứu từ khóa (`algo.js:879`)

**Nguồn:** truy vấn Search Console, gợi ý tìm kiếm Google, từ khóa nhập tay.
- Bỏ từ chứa tên thương hiệu.
- Gợi ý Google phải có ít nhất 1 từ chung với từ khóa gốc.
- Từ nhập tay và truy vấn Search Console luôn được giữ.

**Ý định:** so sánh → tìm hiểu → địa phương (ở đâu, gần đây, tên tỉnh/quận) → mua.

**Gom cụm:** từ khóa vào cụm khi độ giống (Jaccard) với từ đầu cụm từ 0,6, hoặc chứa trọn từ đầu cụm và chỉ dài hơn 1 từ.

**Ghép trang và việc nên làm**
- Trang có nguyên cụm trong title/H1, hoặc phủ từ 60% số từ → tối ưu trang có sẵn.
- Phủ 30–59% → thêm mục vào trang gần nhất.
- Phủ dưới 30% → tạo trang mới, loại trang theo ý định:
  - Tìm hiểu → bài Cluster.
  - Mua, địa phương → trang Core.
  - So sánh → bài so sánh.
- Từ 2 trang cùng nhận từ 10% lượt hiển thị của cụm → cảnh báo tranh từ khóa.

**Ưu tiên (1–100)** = nhu cầu × hệ số ý định + 15 nếu trang đang ở vị trí 4–20 + 5 nếu đã có trang phủ từ 30%; chia 116 rồi quy về 100.
- Nhu cầu = 60 × log(hiển thị) / log(hiển thị của cụm lớn nhất) + 10 nếu có trong gợi ý Google + min(10, 2 × số từ trong cụm).
- Hệ số ý định: mua, địa phương 1,2; so sánh 1,1; còn lại 1.
