# Logic xử lý dữ liệu: Topical Map và Cannibalization

Cập nhật 08/12/2026. Mã nguồn: `src/algo.js` (hàm `topicMap`, `cannibalization`, `tmClass`, `tmQuery`, `tmKey`, `tmHostKey`, `tmTemplateLd`, `bm25Index`, `bm25Score`) và `src/analyzer.js` (dữ liệu lúc quét).

Cả hai phần đều là thuật toán xác định: cùng dữ liệu vào cho cùng kết quả, không dùng AI.

- **Topical Map:** phân loại trang, cụm chủ đề và liên kết nội bộ đều tính từ dữ liệu quét. Riêng phần Khoảng trống dùng thêm truy vấn Search Console hoặc prompt.
- **Cannibalization:** có 2 nguồn dữ liệu, là dữ liệu quét và Search Console (nếu đã nhập).

Kết quả được lưu lại và chỉ tính lại khi dữ liệu quét, dữ liệu GSC, phân loại tay, quy tắc hoặc phiên bản thuật toán thay đổi.

---

## 0. Phần dùng chung

### 0.1 Dữ liệu mỗi trang lấy từ lần quét

- **Thông tin cơ bản:** URL, URL cuối sau chuyển hướng, mã trạng thái, noindex, canonical, title, H1, các tiêu đề H2.
- **Nội dung:** số chữ, đếm theo âm tiết.
- **Liên kết:** liên kết nội bộ, breadcrumb.
- **Schema:**
  - các loại schema có trên trang;
  - `ldSig`: mã băm nội dung cho từng loại của từng khối schema, tối đa 40 khối. Khối nhiều loại, ví dụ `["LocalBusiness","Service"]`, thì mỗi loại mang mã băm của khối đó.
- **Dấu hiệu khác:** `og:type`, dấu hiệu sản phẩm (giá kèm nút mua), dấu hiệu bài viết, loại trang do nền tảng báo (product, collection, article…).

### 0.2 Chuẩn hóa URL

Tham số trên URL chia làm 4 nhóm:

| Nhóm | Ví dụ | Xử lý |
|---|---|---|
| Đo lường | `utm_*`, `gclid`, `gbraid`, `wbraid`, `fbclid`, `msclkid`, `yclid`, `dclid`, `mc_cid`, `mc_eid`, `_ga`, `_gl`, `_hs*`, `srsltid`, `zarsrc`, `ref`, `ref_src`, `igshid`, `si`, `spm`, `fb_action_ids`, `fb_source` | Bỏ đi, không làm đổi khóa trang |
| Biến thể | `sort`, `sortby`, `sort_by`, `orderby`, `limit`, `per_page`, `perpage`, `min_price`, `max_price`, `filter_*`, `replytocom`, `add-to-cart`, `amp`, `s`, `search` | Trang biến thể, không xét làm trang chủ đề |
| Phân trang | `page`, `paged`, `pg`, `pagenum`, `p_page` | Chỉ là biến thể khi giá trị là số (`?page=2`). `?page=about` là tham số chức năng |
| Chức năng | Mọi tham số còn lại, ví dụ `?id=12` | Giữ trong khóa trang, sắp theo tên tham số |

Có hai loại khóa trang:

- **Khóa trang (`tmKey`):** gồm `origin + path` (chữ thường, bỏ `#` và `/` cuối), cộng tham số chức năng. Khi không có tham số, khóa này giống hệt khóa cũ, nên các quyết định đã lưu vẫn khớp.
- **Khóa so khớp (`tmHostKey`, và `canHost` trong Cannibalization):** giống khóa trang nhưng bỏ qua `http`/`https` và `www`.

### 0.3 Chọn trang để xét

Một trang được xét khi đạt đủ các điều kiện sau:

1. Mã trạng thái 200, có title và không noindex.
2. Không phải URL biến thể.
3. Nếu URL có tham số chức năng mà canonical (đã ghép tên miền, bỏ qua `www`) trỏ sang URL khác, trang bị coi là bản trùng và bỏ.
4. Nhiều URL có cùng khóa so khớp thì chỉ giữ một.

Riêng Cannibalization bỏ thêm các trang: phân trang dạng `/page/2`, tag, tác giả, tìm kiếm, giỏ hàng, thanh toán, tài khoản, đăng nhập, 404/500, chính sách, điều khoản, liên hệ.

### 0.4 Tách từ khóa của trang

1. Ghép title, H1 và slug của URL.
2. Bỏ phần đầu hoặc đuôi title lặp lại, ví dụ "- Tên công ty". Một phần bị coi là lặp khi xuất hiện trên ít nhất 30% số trang và site có từ 5 trang.
3. Bỏ tên thương hiệu theo cả cụm, không xóa từng từ lẻ.
4. Tách từ, bỏ từ dừng tiếng Việt, từ 1 ký tự và số thuần.
5. Lập tập từ khóa gồm từ đơn (trọng số 1) và cụm 2 từ liền nhau (trọng số 2).
6. Nhận mã model: chuỗi từ 3 ký tự có cả chữ và số, nhưng không phải số kèm đơn vị như `640kg`, `5hp`, `220v`.

---

## 1. Topical Map

### 1.1 Schema khung (do giao diện chèn chung)

Schema khung không được dùng để phân loại trang.

- **Dữ liệu quét mới (có `ldSig`):**
  - Một khối bị coi là khung khi nội dung giống hệt nhau (cùng mã băm) trên ít nhất 3 trang **và** chiếm từ 50% số trang mang loại schema đó.
  - Khối này chỉ bị bỏ qua ở những trang có đúng khối lặp đó.
  - Product riêng của từng trang sản phẩm có nội dung khác nhau, nên vẫn được tính.
- **Dữ liệu quét cũ, hoặc loại schema không có mã băm:**
  - Một loại bị coi là khung khi có trên hơn 50% số trang, và chỉ áp dụng khi site có từ 10 trang.
  - Không áp cho các loại gắn với từng trang: Product, ProductGroup, Article, BlogPosting, NewsArticle, FAQPage, HowTo, Recipe, Event, JobPosting.

### 1.2 Phân loại trang

**Thứ tự ưu tiên:**
1. Phân loại sửa tay của người dùng.
2. Quy tắc đường dẫn người dùng tự đặt (đường dẫn chứa chuỗi X thì thuộc loại Y). Quy tắc này thắng cả các ngoại lệ bên dưới.
3. App tự đoán.

**App tự đoán** theo thứ tự sau, gặp điều kiện nào đúng trước thì dừng:

1. **Trang chủ:** đường dẫn `/`.
2. **Khác:** đường dẫn giới thiệu, liên hệ, chính sách, điều khoản, cookie, tuyển dụng, đăng nhập, giỏ hàng, tag, tác giả, tìm kiếm, `/page/N`, 404, 500.
3. **Theo loại trang nền tảng báo:**
   - product hoặc collection → Core;
   - article → Outer;
   - danh sách bài viết → Khác.
4. **Đường dẫn bài viết** (`/blog`, `/blogs`, `/tin-tuc`, `/news`, `/bai-viet`, `/kien-thuc`, `/huong-dan`, `/cam-nang`, `/kinh-nghiem`, `/hoi-dap`, `/faq`, `/guide`, `/wiki`, `/tip`, `/review`, `/danh-gia`) → Outer. Ngoại lệ: trang có `og:type=product` hoặc đường dẫn `/product(s)/` thì không xếp Outer ở bước này. Giá kèm nút mua hay schema Product nằm trong bài viết không đủ để thành Core.
5. **Core** khi có một trong các dấu hiệu:
   - dấu hiệu sản phẩm (đã khử nhiễu);
   - sản phẩm thật: `og:type=product`, schema Product/ProductGroup không phải khung, hoặc đường dẫn `/product(s)/`;
   - đường dẫn `/dich-vu`, `/san-pham`, `/service(s)`, `/product(s)`, `/shop`, `/cua-hang`, `/bang-gia`, `/pricing`, `/bao-gia`, `/cho-thue`, `/collection(s)`, `/danh-muc`, `/category`;
   - schema Service hoặc Offer không phải khung.
6. **Outer** khi có dấu hiệu bài viết, schema Article/BlogPosting/FAQPage/HowTo, hoặc đường dẫn bài viết.
7. **Còn lại:** trang từ 600 chữ và không có dấu hiệu sản phẩm thì là Outer, ngược lại là Khác.

**Chia nhỏ Core:**
- **Danh mục:** loại trang collection, hoặc đường dẫn `/collection(s)/`, `/danh-muc/`, `/category/`, `/categories/`.
- **Dịch vụ:** đường dẫn `/dich-vu`, `/service(s)`, `/cho-thue`, `/thue-`, `/bang-gia`, `/bao-gia`, `/pricing`, `/sua-chua`, `/bao-duong`, `/lap-dat`, `/van-chuyen`, và không phải trang sản phẩm.
- **Sản phẩm:** các trang Core còn lại.

**Chia nhỏ Outer:** Pillar hoặc Cluster, chọn ở bước 1.4.

**Khử nhiễu dấu hiệu sản phẩm:** nếu dấu hiệu "giá + nút mua" xuất hiện trên đa số trang (do khung giao diện), chỉ giữ dấu hiệu ở những trang có bằng chứng sản phẩm thật.

### 1.3 Gắn bài viết (Outer) vào trang Core

**Chuẩn bị từ khóa:**
- Khi site có từ 20 trang: bỏ những từ hoặc cụm có trên hơn 15% số trang (từ chung của site). Riêng từ có trong tên trang danh mục thì giữ lại.
- Từ có trên ít nhất 1/3 số trang Core (tối thiểu 2 trang) không được tính khi chấm điểm.

**Điểm gắn một bài O vào một trang Core C:**

| Thành phần | Điểm |
|---|---|
| Mỗi từ khóa chung | +1 cho từ đơn, +2 cho cụm 2 từ. Hai loại cộng chồng nhau: một cụm trùng thì các từ đơn trong cụm cũng được cộng |
| Chung mã model | +4 |
| O đã dẫn link tới C | +3 |
| C dẫn link tới O | +2 |

- **Điều kiện bắt buộc:** O phải chứa ít nhất 50% số từ đơn riêng của C, nếu C có từ 2 từ riêng trở lên. Không đạt thì điểm chữ bằng 0.
- **Điểm link:** chỉ được cộng khi điểm chữ cộng điểm model đạt ít nhất 2, **và** O không dẫn link tới hơn 5 trang Core (bài kiểu menu hay thanh bên không được cộng).
- **Thứ tự gắn:**
  1. Thử các trang **danh mục** trước, cần ít nhất 3 điểm.
  2. Không danh mục nào đạt thì mới thử **sản phẩm hoặc dịch vụ lẻ**, cần ít nhất 4 điểm.
  Danh mục được ưu tiên kể cả khi một sản phẩm lẻ có điểm cao hơn.
- **Hòa điểm:** nhiều trang Core bằng điểm cao nhất thì bài vào nhóm "Chưa rõ thuộc cụm nào", app không chọn đại.
- **Không đạt:** bài không đủ điểm với trang Core nào thì vào nhóm "Mồ côi".
- **Link khớp:** link và breadcrumb được so bằng khóa so khớp, nên link dạng `http`, có `www`, có `/` cuối, có tham số đo lường hoặc là URL cũ trước chuyển hướng vẫn khớp với trang.

### 1.4 Chọn Pillar trong mỗi cụm

**Khi nào app tự chọn:** cụm có từ 3 bài trở lên và người dùng chưa chọn Pillar bằng tay.

**Điều kiện để một bài P được xét:**
- P có từ 1.000 chữ;
- P có từ 3 tiêu đề H2;
- số bài khác nhau trong cụm có link với P, chiều nào cũng được, đạt ít nhất min(3, n − 1), với n là số bài trong cụm.

**Điểm xếp hạng:**

> Điểm = (số bài dẫn link tới P) × 2 + (số bài P dẫn link tới) + min(số chữ, 4000) / 500 + (độ giống trang Core, chỉ số Jaccard) × 6

Mỗi cụm chọn tối đa một Pillar tự đoán.

**Sau khi có Pillar:**
- Các bài còn lại là Cluster, gắn vào Pillar giống nhất. Điểm giống = cụm 2 từ chung × 2 + từ đơn chung, cộng 3 nếu Pillar có link tới bài, cộng 3 nếu bài có link tới Pillar.
- **Pillar "mỏng":** dưới 1.500 chữ **hoặc** dẫn link tới dưới 5 bài cùng cụm. Chỉ cần vi phạm một trong hai là bị đánh dấu. Quy tắc này áp cả cho Pillar chọn tay.
- **Cụm cần Pillar:** chưa có Pillar và có từ 3 bài gắn thẳng vào trang Core.

### 1.5 Link còn thiếu trong cụm

- Pillar chưa dẫn link tới Core → thiếu **Pillar → Core**.
- Core chưa dẫn link tới Pillar → thiếu **Core → Pillar**.
- Cluster chưa dẫn link tới Pillar → thiếu **Cluster → Pillar**.
- Cụm chưa có Pillar mà bài chưa dẫn link tới Core → thiếu **Bài → Core**.

Các cụm được sắp theo số link thiếu giảm dần, rồi theo số bài giảm dần.

### 1.6 Sản phẩm hoặc dịch vụ lẻ thuộc danh mục nào

App xác định theo cấu trúc website, không đoán theo chữ, lần lượt theo các cách sau:

1. **Breadcrumb** của trang sản phẩm có chứa danh mục.
2. **Đường dẫn lồng nhau:** đường dẫn sản phẩm nằm dưới đường dẫn danh mục.
3. **Danh mục liệt kê sản phẩm:** trang danh mục, kể cả trang 2, 3…, có link tới sản phẩm đó. Bỏ qua sản phẩm được hơn max(3, 40% số danh mục) danh mục cùng liệt kê, vì đó thường là khối "bán chạy" hoặc thanh bên.
4. **Sản phẩm dẫn link về danh mục.** Bỏ qua danh mục được hơn max(3, 50% số sản phẩm) dẫn tới, vì đó là link menu.

- Nếu có danh mục cụ thể thì bỏ danh mục kiểu "Tất cả sản phẩm".
- Nhiều danh mục cùng đạt thì chọn danh mục có tên giống nhất.
- Không có bằng chứng nào thì không xếp sản phẩm vào danh mục.

### 1.7 Khoảng trống nội dung (dùng thêm GSC hoặc prompt)

**Nguồn:** truy vấn Search Console và prompt AI Visibility.

**Bước 1. Gộp truy vấn:**
- Chỉ gộp khi giống hệt nhau sau khi chuẩn hóa chữ: dạng NFC, chữ thường, bỏ dấu câu, gộp khoảng trắng. Không gộp theo nghĩa gần giống.
- Lượt hiển thị được cộng dồn. Một trong các bản là prompt thì bản gộp tính là prompt.
- Đánh dấu "Bỏ qua" hoặc "Đã tạo việc" gắn theo chữ đã chuẩn hóa.

**Bước 2. Lập chỉ mục BM25 cho các trang:** title (trọng số 3), H1 (2), meta description (1,5), các từ nổi bật trong nội dung (tối đa 5).

**Bước 3. Độ phủ:**
- Độ phủ = tỷ lệ từ đơn của truy vấn có mặt trên trang.
- App xét **mọi trang đủ điều kiện** và chọn trang có độ phủ cao nhất. Nếu bằng nhau thì chọn trang có điểm BM25 cao hơn.
- BM25 chỉ dùng để phân định khi bằng độ phủ, không dùng làm phần trăm.

**Bước 4. Kết luận:**

| Độ phủ trang tốt nhất | Điều kiện | Gợi ý |
|---|---|---|
| ≥ 60% | | Đã có trang đáp ứng, không báo |
| 30–59% | | Thêm tiêu đề H2 và phần trả lời vào trang đó |
| < 30% | Từ 100 lượt hiển thị, hoặc là prompt | Viết trang mới |
| < 30% | Còn lại | Theo dõi thêm |

Danh sách sắp "Viết trang mới" lên trước, rồi theo lượt hiển thị giảm dần, tối đa 200 dòng.

---

## 2. Cannibalization (nhiều trang tranh cùng ý định tìm kiếm)

### 2.1 Nguồn 1: dữ liệu quét (mức "Nghi trùng")

1. Tách từ khóa mỗi trang như mục 0.4.
2. Xét các cặp trang có chung ít nhất một cụm 2 từ. Bỏ cụm có trên hơn max(40, 15% số trang) trang, vì đó là cụm chung của site.
3. **Bỏ qua cặp** khi:
   - một trang khai canonical về trang kia (canonical đã ghép tên miền);
   - hai trang là danh mục cha và con, tức đường dẫn này nằm dưới đường dẫn kia;
   - một trong hai là trang chủ;
   - một bên là Core và bên kia là Outer, vì khác ý định (mua và tìm hiểu);
   - cả hai trang đều có mã model nhưng không chung mã nào, tức là hai sản phẩm khác nhau.
4. **Độ giống** = số từ khóa chung / tổng số từ khóa khác nhau của hai trang (chỉ số Jaccard).
5. **Ghi nhận cặp** khi đạt một trong các điều kiện:

| Bằng chứng | Độ giống tối thiểu |
|---|---|
| Chung mã model | 35% |
| Từ 3 cụm 2 từ chung | 35% |
| Từ 2 cụm 2 từ chung | 45% |
| 1 cụm 2 từ chung | 65% |

> Lưu ý: phân loại Core/Outer trong Cannibalization dùng `tmClass` **không có** bước lọc schema khung (mục 1.1).

### 2.2 Nguồn 2: Search Console (mức "Trùng thật")

1. **Lọc dòng dữ liệu:**
   - bỏ dòng thiếu truy vấn hoặc trang;
   - bỏ URL biến thể;
   - bỏ truy vấn chứa tên thương hiệu (truy vấn điều hướng).
2. **Gộp URL** về khóa so khớp, nên các bản `http`/`https`, có hoặc không `www`, có tham số đo lường được gộp làm một.
   - URL đã quét có canonical trỏ sang trang khác thì tính vào trang canonical.
   - Ngoại lệ: đích canonical được hơn max(3, 30% số trang) trỏ tới, thường do theme lỗi, thì bỏ qua và không gộp.
3. **Với mỗi truy vấn:** một trang được tính là "đáng kể" khi:
   - lượt hiển thị đạt ít nhất max(10, 10% tổng lượt hiển thị của truy vấn);
   - vị trí trung bình (có trọng số theo lượt hiển thị) không quá 30.
4. **Tạo cặp:** truy vấn có từ 2 trang đáng kể thì tạo cặp giữa 4 trang có lượt hiển thị cao nhất.

### 2.3 Mức độ, xếp hạng và trang nên giữ

- **Trùng thật:** cặp có bằng chứng từ Google, tức là có dữ liệu GSC và đạt một trong các điều kiện:
  - dữ liệu quét cũng thấy giống;
  - từ 2 truy vấn cùng tranh;
  - tổng lượt hiển thị các truy vấn từ 100 trở lên.
- **Nghi trùng:** các cặp còn lại.
- **Trọng số xếp hạng** = 1000 nếu Trùng thật, + lượt hiển thị / 10, + độ giống, + 50 nếu chung model.
- **Trang nên giữ:**
  1. trang có nhiều click hơn trên các truy vấn tranh nhau;
  2. nếu click bằng nhau, trang có nhiều chữ hơn.

### 2.4 Gom cặp thành cụm

- **Gom bằng union-find:** cặp chung mã model hoặc Trùng thật được nối thành một cụm. Ví dụ 10 trang cùng một sản phẩm thành 1 cụm thay vì 45 cặp.
- **Cặp chỉ trùng cụm từ** được giữ riêng, để tránh nối dây chuyền A~B, B~C thành một nhóm lớn gồm các trang không liên quan.
- **Trong mỗi cụm:** các trang sắp theo click rồi theo số chữ. Trang đứng đầu là trang nên giữ.
- **"Gần như giống hệt":** độ giống trung bình từ 80% **và** số chữ giữa các trang chênh không quá 15%.

---

## 3. Hạn chế đã biết

- **Độ phủ đếm cả từ chung** như "máy", "giá", nên có thể gợi ý thêm H2 vào trang chỉ liên quan lỏng lẻo.
- **Schema khung có trường riêng của từng trang** (ví dụ khối ở footer chứa URL của chính trang) có nội dung khác nhau giữa các trang, nên không bị nhận là khung.
- **Cannibalization chưa lọc schema khung** khi phân loại Core/Outer, như đã ghi ở mục 2.1.
- **Phần nhận diện schema khung theo nội dung** chỉ có hiệu lực sau khi quét lại website.

---

## 4. Striking distance (Web Analytics, thẻ Search Console)

Nguồn: cặp truy vấn + trang từ Search Console (API hoặc file có cột Query và Landing Page), kèm dữ liệu quét. Hàm `strikingDistance` trong `src/algo.js`.

1. **Lọc truy vấn:**
   - vị trí từ 4 đến 20;
   - từ 10 lượt hiển thị trở lên;
   - bỏ URL biến thể;
   - bỏ truy vấn chứa tên thương hiệu.
2. **Gộp theo trang** bằng khóa so khớp, nên các bản http/www, có utm được gộp làm một.
3. **Điểm trang** = Σ lượt hiển thị × (21 − vị trí) / 20, cộng trên các truy vấn của trang. Truy vấn chính là truy vấn có điểm riêng cao nhất.
4. **Kiểm tra on-page** theo dữ liệu quét. Một chỗ được coi là đạt khi chứa đủ các từ của truy vấn, không phân biệt dấu và hoa thường.
   - title, xét riêng 60 ký tự đầu, cảnh báo khi title dài hơn 60 ký tự;
   - meta description;
   - H1;
   - khoảng 60 chữ đầu sau H1. Cần quét lại website mới có dữ liệu này.
   - các truy vấn phụ (tối đa 5) chưa có H2/H3 riêng;
   - số trang trong site dẫn link tới trang, và số link có chữ neo chứa truy vấn chính.
5. **Sắp xếp** theo điểm giảm dần, hiển thị 10 trang mỗi lượt xem.

### Dự đoán lượt nhấp có thể thêm (23/12/2026)
- Chia vị trí thành bốn bậc: 1–3, 4–6, 7–10, 11–20. CTR mỗi bậc = tổng nhấp / tổng hiển thị của chính website, bỏ truy vấn thương hiệu, truy vấn chung chung và URL biến thể.
- Một bậc đủ tin khi có từ 200 lượt hiển thị và từ 5 lượt nhấp. Không dùng CTR trung bình của ngành.
- Mỗi truy vấn 4–20: thấp = hiển thị × (CTR bậc kế trên − CTR hiện tại); cao = hiển thị × (CTR bậc 1–3 − CTR hiện tại). Âm thì tính 0, cao không nhỏ hơn thấp.
- Thiếu bậc kế trên hoặc bậc 1–3 thì truy vấn đó không dự đoán. Trang không có truy vấn nào tính được thì ghi "Chưa đủ dữ liệu", không ghi 0.
- Tính trên cùng khoảng thời gian của số liệu. Đây là ước tính nếu lên hạng, không phải cam kết.

## 5. Bài đang tụt (Web Analytics, thẻ Search Console)

Nguồn: khi kết nối GSC, app lấy thêm số liệu theo trang cho 90 ngày gần nhất và 90 ngày liền trước. File CSV không có phần này. Hàm `contentDecay`.

1. **Chọn trang để báo:**
   - chỉ xét trang có từ 10 click ở kỳ trước;
   - trang mất từ 30% click trở lên thì được báo. Trang có click ở kỳ trước nhưng không còn ở kỳ này được tính là mất 100%.
2. **Mức độ:**
   - **Nặng:** mất từ 50% click;
   - **Vừa:** mất từ 30% đến 49%.
3. **Sắp xếp** theo số click bị mất, giảm dần.
4. **Nguyên nhân gợi ý,** chỉ dựa trên dữ liệu có sẵn. Hai nguyên nhân đầu được kiểm tra riêng; ba nguyên nhân sau loại trừ nhau, xét theo thứ tự:
   - **Kỹ thuật:** theo dữ liệu quét, trang lỗi HTTP, bị noindex hoặc có canonical trỏ sang trang khác.
   - **Bị tranh truy vấn:** trang nằm trong một cụm Cannibalization.
   - **Tụt hạng:** vị trí xấu đi từ 3 bậc trở lên.
   - **Nhu cầu giảm:** vị trí giữ nguyên nhưng lượt hiển thị giảm từ 30%.
   - **CTR giảm:** vị trí và lượt hiển thị giữ nguyên nhưng CTR giảm từ 30%, thường do kết quả tìm kiếm thay đổi hoặc tiêu đề, mô tả kém hấp dẫn.

Kiểm thử: `tests/edge-cases.html`, mở qua http://localhost:8792/tests/edge-cases.html. Hiện có 60 ca.

## 6. Ưu tiên sửa trang (Web Analytics, thẻ Search Console)

Hàm `GEO.Algo.pagePriority(rows, pages)` trong `src/algo.js`. Ý tưởng lấy từ `Post_Score.php` của plugin Wriai SEO Turbo, chỉnh lại cho website bất kỳ (không có "từ khóa chính" khai báo sẵn).

**Đầu vào**
- `pages`: dữ liệu quét (title, H1, meta description, số chữ, link nội bộ đi ra, noindex, mã HTTP).
- `rows`: dòng truy vấn + trang của Search Console (có thể rỗng; khi đó chỉ chấm on-page).

**Lọc**
- Bỏ trang noindex hoặc mã HTTP cuối khác 200.
- Gộp trang trùng theo `tmHostKey` (bỏ http/https, www). Bỏ URL biến thể (tham số tracking…).

**6.1 Lệch từ khóa**
- Từ khóa của trang = H1 (nối các H1); không có H1 thì dùng title.
- Lấy các truy vấn GSC của trang, sắp theo click giảm dần rồi lượt hiển thị giảm dần; xét 10 truy vấn đầu.
- Khớp khi ≥ 75% từ của truy vấn có trong từ khóa, HOẶC ≥ 75% từ của từ khóa có trong truy vấn (từ đã bỏ dấu, bỏ từ dừng).
- Kết quả:
  - có truy vấn khớp → `match`;
  - không có truy vấn nào → `nodata`;
  - không khớp nhưng tổng hiển thị < 30 → `nodata` (chưa đủ dữ liệu);
  - không khớp và tổng hiển thị ≥ 30 → `mismatch` ("Lệch từ khóa"), bảng hiện 3 truy vấn Google đang xếp hạng.

**6.2 URL lệch chủ đề**
- Lấy đoạn cuối của đường dẫn, giải mã, bỏ đuôi `.html/.php/.asp`, đổi `- _ . +` thành khoảng trắng; tách từ, bỏ từ toàn số.
- Dưới 2 từ → không đánh giá (ví dụ `/blog/123`).
- Lệch khi dưới 40% số từ trong slug có trong title + H1.

**6.3 Điểm on-page (0–100)**

| Tiêu chí | Điểm |
|---|---|
| Title 30–65 ký tự | 8 |
| Có meta description | 12 |
| Meta 120–160 ký tự | 5 |
| Có H1 | 7 |
| Từ 600 chữ (đếm theo khoảng trắng, tức âm tiết) | 8 |
| Từ 2 link nội bộ đi ra | 4 |
| URL không lệch chủ đề (hoặc không đánh giá được) | 4 |
| Không lệch từ khóa | 10 |

Tổng 58 điểm (bỏ các tiêu chí cần từ khóa chính của bản gốc), quy về thang 100: `điểm = round(đạt / 58 × 100)`.

**6.4 Điểm ưu tiên (1–100)**

```
ưu tiên = (100 − điểm on-page) × 0,4
        + min(35, log10(tổng hiển thị + 1) × 10)
        + 15 nếu vị trí trung bình (gia quyền theo hiển thị) trong 4–20
        + 5 nếu lệch từ khóa
```
Sắp theo ưu tiên giảm dần, rồi hiển thị giảm dần.

**Hạn chế**
- H1/title dài nên tỉ lệ "từ khóa nằm trong truy vấn" thường thấp; khớp chủ yếu nhờ chiều "truy vấn nằm trong H1/title".
- Ngưỡng 600 chữ theo bản gốc; với tiếng Việt đếm theo âm tiết nên dễ đạt hơn.
- Link nội bộ là link đi ra từ trang, không phải số trang dẫn tới.

## 7. Cập nhật 09/12/2026 (theo bản nhận xét logic)

Các mục dưới đây thay thế phần tương ứng ở trên. Mã cache: `tmap-10`, `can-5`. Kiểm thử: 77/77 ca.

**Ưu tiên sửa trang (thay mục 6.1, 6.3, 6.4)**
- Độ trùng = lớn nhất trên 10 truy vấn đầu của tỷ lệ từ trùng, xét cả hai chiều (truy vấn trong H1/title và ngược lại).
  - ≥ 75%: khớp. Dưới 30 hiển thị: chưa đủ dữ liệu. 40–74%: **khớp một phần**. Dưới 40%: lệch.
- Trọng số meta description giảm từ 12 xuống 6. Khớp một phần được 5/10 điểm từ khóa. Tổng 52 điểm, quy về thang 100.
- Hai trục:
  - Cơ hội = min(80, log10(hiển thị + 1) × 20) + 20 nếu vị trí trung bình 4–20.
  - Ưu tiên = Cơ hội × 0,6 + (100 − điểm on-page) × 0,4 + 5 nếu lệch. Trang chưa có lượt hiển thị tối đa 40.
- Bảng hiện riêng cột Cơ hội và On-page.

**Đổi nhãn**
- "URL lệch chủ đề" → "URL chưa khớp tiêu đề" (chỉ là tín hiệu).
- "Trang nên giữ" → "Trang hiệu suất cao nhất (kiểm tra ý định trước khi gộp)".
- "Pillar mỏng" → "Pillar cần mở rộng".
- "Dưới 600 chữ" → "Dưới 600 chữ (âm tiết)".

**Topical Map**
- Gắn bài vào Core (thay điều kiện ở mục 1): Core có 2–3 từ riêng thì bài phải chứa ít nhất 2 từ; từ 4 từ riêng trở lên giữ 50%.
- Phân loại Core: schema Service chỉ tính khi trang không có dấu hiệu bài viết (articleHint, schema Article/BlogPosting). Offer đứng riêng không còn là dấu hiệu Core.
- Khoảng trống:
  - bỏ trang giới thiệu, liên hệ, chính sách, tuyển dụng… (SKIP_RE) khỏi việc tìm trang đáp ứng;
  - trang có nguyên cụm truy vấn (đã chuẩn hóa) trong title hoặc H1 coi như đã đáp ứng, không thành khoảng trống.

**Cannibalization**
- Ý định theo quy tắc (title + H1 + slug, bỏ dấu); xét theo thứ tự so sánh → tìm hiểu → mua:
  - so sánh: so sánh, review, đánh giá, top N, loại nào, nên mua, vs…;
  - tìm hiểu: cách, là gì, hướng dẫn, tại sao, kinh nghiệm, mẹo, có nên…;
  - mua: giá, bảng giá, báo giá, mua, thuê, khuyến mãi… ("giá" đi trước "đình / trị / cả…" không tính; không dùng "bán" vì trùng "bàn" khi bỏ dấu).
  - Hai trang đều xác định được ý định và khác nhau → không tạo cặp nghi trùng từ dữ liệu quét. Dữ liệu Search Console vẫn tạo cặp như cũ.
- Ghi nhận và hiện trong chú thích: số lượt trang có xuất hiện nhưng dưới ngưỡng hiển thị, số lượt trang đáng kể ngoài 4 trang đầu, số cặp bỏ vì khác ý định.
- Điểm xếp hạng: `1000 × trùng thật + 100 × log10(1 + lượt hiển thị) + độ giống (0–100) + 50 × cùng model`.

**Bài đang tụt**
- Ngày kết thúc lùi thêm 1 ngày: hôm nay − 3 (trước đây − 2), để ngày cuối đã đủ dữ liệu.

## 8. Link nội dung cho điểm Pillar (09/12/2026, mục C1)

- Máy quét (`src/analyzer.js`) thêm trường `bodyLinks`: link nội bộ nằm trong nội dung chính.
  - Vùng nội dung: `<main>`; không có thì gộp các `<article>`; không có nữa thì cả trang.
  - Bỏ `<nav>`, `<header>`, `<footer>`, `<aside>` và khối `div/section/ul` có class hoặc id chứa menu, sidebar, side-bar, widget, footer, breadcrumb(s), related, navbar, mega-menu (khối không lồng thẻ cùng loại).
- Topical Map dùng `bodyLinks` cho mọi phép đếm của Pillar: điều kiện có link với min(3, n−1) bài, điểm Pillar (link vào × 2 + link ra…), số bài con và cảnh báo "cần mở rộng".
- Phần gắn bài vào Core, danh sách link còn thiếu vẫn dùng mọi link.
- Dữ liệu quét bằng bản cũ (chưa có `bodyLinks`) dùng mọi link như trước. Cần quét lại site để có hiệu lực. Mã cache `tmap-11`.

## 9. Keyword Research (09/12/2026)

Hàm `GEO.Algo.keywordResearch`, trang Kiểm tra › Keyword Research. Không dùng AI, không có lượng tìm kiếm.

**Nguồn**
- Truy vấn Search Console (dữ liệu truy vấn + trang của Cannibalization; không có thì bảng Truy vấn của lần lấy GSC mới nhất).
- Gợi ý tìm kiếm Google qua máy quét bản 1.4 (`POST /suggest`): mỗi từ hạt giống hỏi 10 biến thể ("", là gì, giá, cách, ở đâu, loại nào tốt, so sánh, mua, thuê, review), tối đa 20 hạt giống, 25 cụm mỗi lần gọi, ngôn ngữ vi, khu vực vn.
- Từ khóa nhập tay và chính các từ hạt giống.

**Lọc**
- Bỏ từ chứa tên thương hiệu (tên dự án + thực thể Organization/Brand/LocalBusiness).
- Có từ hạt giống thì bỏ từ không chung từ nào với hạt giống; truy vấn GSC luôn giữ.

**Ý định**: so sánh → tìm hiểu → địa phương → mua (quy tắc như mục 7; địa phương: ở đâu, gần đây, gần nhất, quận N, tên tỉnh/thành lớn, near me).

**Gom cụm**
- Sắp theo lượt hiển thị giảm dần (bằng nhau thì từ có trong gợi ý Google, rồi từ ngắn hơn).
- Mỗi từ vào cụm đầu tiên thỏa: Jaccard từ đơn với từ đầu cụm ≥ 0,6, hoặc chứa trọn từ đầu cụm (≥ 2 từ) và dài hơn tối đa 1 từ. Không thì mở cụm mới.

**Ghép trang** (bỏ trang noindex, lỗi HTTP, URL biến thể, trang giới thiệu/liên hệ/chính sách)
- Có nguyên cụm đầu trong title/H1 → phủ 100%.
- Không thì trang có độ phủ từ đơn cao nhất, bằng nhau thì BM25.
- Phủ ≥ 60%: tối ưu trang có sẵn. 30–59%: thêm mục (H2) vào trang gần. Dưới 30%: trang mới theo ý định (tìm hiểu → bài Cluster; so sánh → bài so sánh; mua, địa phương → trang Core; chưa rõ → trang mới).
- Từ 2 trang cùng nhận ≥ 10% lượt hiển thị của cụm → cảnh báo "nhiều trang cùng nhận hiển thị".

**Ưu tiên (0–100)**
```
nhu cầu = min(60, log10(1 + hiển thị) × 20) + 10 nếu có trong gợi ý Google + min(10, 2 × số từ trong cụm)
ưu tiên = nhu cầu × hệ số ý định (mua, địa phương 1,2; so sánh 1,1; còn lại 1)
        + 15 nếu trang nhận nhiều hiển thị nhất ở vị trí trung bình 4–20
        + 5 nếu đã có trang phủ ≥ 30%
```

**Kết quả**: bảng cụm (ý định, hiển thị, trang khớp, việc nên làm, ưu tiên), nút Tạo việc (Action Plan), Xuất CSV (mỗi dòng một từ khóa).

**Hạn chế**
- Không có lượng tìm kiếm thật; từ chỉ có trong gợi ý Google có điểm nhu cầu thấp.
- Gợi ý Google lấy từ endpoint gợi ý công khai, không phải API chính thức; có thể bị giới hạn nếu gọi nhiều.
- Gom cụm theo từ ngữ, không theo kết quả tìm kiếm (SERP).

**Cập nhật 09/12/2026 (giao diện và điểm ưu tiên Keyword Research)**
- Nhu cầu tính tương đối: `60 × log10(1 + hiển thị) / log10(1 + hiển thị của cụm lớn nhất)` thay cho min(60, log10 × 20). Điểm cuối quy về thang 100 (tối đa lý thuyết 116).
- Trang Google hiển thị nhiều nhất cho cụm (≥ 10% lượt) được ưu tiên khi ghép trang có nguyên cụm trong title/H1; bảng hiện riêng "Google hiển thị · x% lượt" và "Khớp nội dung · phủ y%" khi hai trang khác nhau.
- Bộ lọc: tìm chữ trong mọi từ của cụm, lọc ý định, lọc việc (tối ưu trang có sẵn / cần trang mới / nhiều trang cùng hiển thị), có số đếm.


---

## 10. Bản sửa 10/12/2026 (theo nhận xét 10 điểm + 5 quy tắc kỹ thuật)

Thay thế các phần tương ứng ở mục 1, 2 và 7. Mã cache: `tmap-12`, `can-6`.

### 10.1 Trọng số từ (IDF) và từ nhận diện — dùng chung

- **Tập tính IDF:** các URL hợp lệ sau bước chọn trang (mục 0.3), không tính trang bị loại.
- **IDF của từ hoặc cụm 2 từ:** `idf = min(3, ln(1 + N / df))`, N = số trang hợp lệ, df = số trang chứa từ đó. Trần 3 để một từ chỉ xuất hiện ở một trang không chi phối kết quả. Từ có ở mọi trang vẫn giữ trọng số ln 2 ≈ 0,69 (không về 0), để website ít trang vẫn so được.
- **Mã model** (ví dụ U30, PC30, GQ40) là tín hiệu riêng: không nằm trong tập từ để tính độ giống, chỉ dùng để so cùng model / khác model.
- **Độ giống có trọng số** = tổng IDF của từ chung / tổng IDF của mọi từ hai trang (Jaccard có trọng số). Từ phổ biến như "máy", "giá" gần như không còn ảnh hưởng.

### 10.2 Topical Map

**Gắn bài vào Core**
- Giữ cách tính điểm cũ (mục 1.3 và mục 7), thêm 2 điều kiện:
  1. Bài phải có **ít nhất một tín hiệu nhận diện** của Core: cùng mã model, hoặc chứa **từ đặc trưng nhất** của Core (từ của Core có ở ít trang Core nhất; ví dụ "mini" của "Máy xúc mini"). Từ chung ngành hàng như "máy xúc" không đủ.
  2. Nhiều Core cùng đạt: chọn Core điểm cao nhất. Core thứ hai đạt từ 85% điểm của Core cao nhất trở lên thì bài vào nhóm **"Chưa rõ thuộc cụm nào"** để bạn xem.

**Chọn Pillar** (bài trong cụm của một Core; trang Core luôn là trang chính của cụm, không bị bài viết thay thế)
- Điều kiện tối thiểu giữ nguyên: ≥ 1.000 chữ, ≥ 3 H2, có link với ≥ min(3, n − 1) bài cùng cụm.
- Điểm, theo thứ tự quan trọng giảm dần: độ giống với Core × 10 → link vào × 2 + link ra → min(số chữ, 3.000) / 1.000. Số chữ đóng góp tối đa 3 điểm (trước đây 8).

**Khoảng trống nội dung**
- Từ của truy vấn chia hai loại:
  - **Từ bắt buộc:** địa danh (Hà Nội, Bình Dương…), từ ý định (thuê, giá, mua, so sánh, cách…), mã model.
  - **Từ bổ trợ:** các từ còn lại.
- Nội dung xét: title, H1, H2, mô tả và các từ nổi bật trong thân bài (dữ liệu quét).
- Trạng thái:

| Trạng thái | Điều kiện |
|---|---|
| Đáp ứng | Có trang phủ ≥ 60% từ của truy vấn **và** có đủ mọi từ bắt buộc |
| Đáp ứng một phần | Phủ ≥ 60% nhưng thiếu từ bắt buộc, hoặc phủ 30–59% → gợi ý thêm H2 / nội dung vào trang gần nhất |
| Chưa đáp ứng | Phủ dưới 30% → gợi ý trang mới |
| Chưa đủ dữ liệu | Truy vấn Search Console dưới 10 lượt hiển thị (prompt luôn được xét) |

- Trang có nguyên cụm truy vấn trong title / H1 vẫn coi là đáp ứng (khi đó đã có đủ mọi từ, kể cả từ bắt buộc).

### 10.3 Cannibalization — lớp 1: dữ liệu quét

- Tạo ứng viên: hai trang chung ít nhất 1 cụm 2 từ (như cũ).
- **Ghi nhận cặp** khi độ giống có trọng số (10.1) đạt:
  - ≥ 35% và chung từ 3 cụm 2 từ; hoặc
  - ≥ 45% và chung 2 cụm; hoặc
  - ≥ 60% với 1 cụm chung; hoặc
  - cùng mã model và ≥ 25%.
- **Vẫn bỏ qua** (lý do cấu trúc): canonical về nhau, danh mục cha – con, trang chủ.
- **Hạ mức, không loại** (lý do nội dung): khác mã model, khác ý định (mua / tìm hiểu / so sánh), một bên Core một bên Outer. Cặp có lý do hạ mức có mức **"Nghi trùng thấp"**, kèm lý do.
- Ý định không cộng điểm giống nhau; chỉ dùng để hạ mức rủi ro.

### 10.4 Cannibalization — lớp 2: Search Console

- **Chuẩn hóa truy vấn** trước khi gộp (chữ thường, bỏ dấu câu, gộp khoảng trắng) để một truy vấn không bị tính nhiều lần.
- **Trang đáng kể** cho một truy vấn: như cũ (≥ max(10, 10% lượt hiển thị của truy vấn), vị trí trung bình ≤ 30).
- **Ngưỡng tin cậy:** truy vấn có tổng lượt hiển thị dưới `gscMinImp` (mặc định 50) là **truy vấn thiếu dữ liệu**. Ngưỡng này chỉ quyết định dữ liệu đủ tin hay chưa, không phải bằng chứng trùng.
- **Khác model, khác ý định không loại** cặp đến từ Search Console.
- **Mức của cặp:**

| Mức | Điều kiện |
|---|---|
| Trùng thật | ≥ 2 truy vấn đủ dữ liệu cùng có hai URL; hoặc 1 truy vấn đủ dữ liệu **và** dữ liệu quét cũng thấy giống (không bị hạ mức) |
| Nghi trùng | 1 truy vấn đủ dữ liệu; hoặc chỉ dữ liệu quét |
| Nghi trùng thấp | Dữ liệu quét có lý do hạ mức, không có truy vấn đủ dữ liệu |
| Chưa đủ dữ liệu | Chỉ có truy vấn thiếu dữ liệu, dữ liệu quét không thấy giống |

- Tổng lượt hiển thị **không** còn là bằng chứng độc lập (bỏ điều kiện "tổng ≥ 100").
- **Độ tin cậy** (Cao / Trung bình / Thấp) theo số truy vấn đủ dữ liệu và độ ổn định vị trí:
  - Cao: ≥ 3 truy vấn đủ dữ liệu, hoặc ≥ 2 truy vấn mà cả hai URL đều có vị trí ≤ 20 ở mọi truy vấn đó.
  - Trung bình: Trùng thật còn lại, hoặc 1 truy vấn đủ dữ liệu có dữ liệu quét hỗ trợ.
  - Thấp: các trường hợp còn lại.

### 10.5 Gom cụm

- Vẫn gom bằng union-find các cặp cùng model hoặc Trùng thật, để xem gọn.
- **Kết quả lưu theo từng cặp**, mỗi cặp có mức, độ tin cậy và lý do riêng. Cụm hiển thị danh sách cặp có bằng chứng.
- Không suy luận bắc cầu: A–B và B–C đạt nhưng A–C không đạt thì A–C **không** được coi là trùng. Cụm ghi rõ số cặp trang trong cụm chưa có bằng chứng trực tiếp.

### 10.6 URL ưu tiên xem xét (thay "Trang nên giữ" / "Trang hiệu suất cao nhất")

- Thứ tự xét:
  1. Hợp ý định của nhóm truy vấn tranh nhau (ý định chiếm đa số theo lượt hiển thị);
  2. Tổng click trên các truy vấn tranh nhau;
  3. Độ phủ truy vấn: số truy vấn (đã chuẩn hóa) mà URL đứng vị trí tốt hơn;
  4. Nội dung (số chữ).
- Chưa đủ dữ liệu để quyết định (không có truy vấn đủ dữ liệu, hoặc mọi tiêu chí bằng nhau) → ghi **"chưa đủ dữ liệu để chọn"**.
- Ứng dụng **không** tự đề xuất xóa, chuyển hướng (redirect) hay đặt canonical. Chỉ đưa bằng chứng để bạn quyết định.

## 11. Topical Map: điểm chủ đề, ý định, độ tin cậy, kiểm tra cấp website (10/12/2026)

Lớp bổ sung, **không thay** cây Core → Pillar → Cluster (mục 1 và 10.2). Chạy offline, chỉ dùng dữ liệu quét sẵn có (không cần quét lại). Mã cache: `tmap-15`.

### 11.1 Dữ liệu dùng cho mỗi trang

- Tiêu đề: title (bỏ phần lặp), H1, slug; H2–H3 (`heads`).
- Nội dung: đoạn mở đầu (`lead`, ~60 chữ sau H1), meta description, 15 từ nổi bật thân bài (`terms`).
- Link: link trong nội dung chính (`bodyLinks`), chữ neo (`linkTexts`) — chỉ tính chữ neo của link nằm trong nội dung chính (bỏ menu, chân trang).
- Bỏ tên thương hiệu theo cả cụm, bỏ từ chung của website như mục 1.3.

### 11.2 Ý định và loại trang

- **Ý định** theo quy tắc (title + H1 + slug, mục 7): So sánh → Thông tin → Giao dịch. Không khớp quy tắc: Core = Giao dịch, bài viết = Thông tin, trang chủ / Khác = Điều hướng (ghi "đoán theo loại trang").
- **Loại trang:** Danh mục, Sản phẩm, Dịch vụ, Pillar, Bài viết, Trang chủ, Khác (từ phân loại mục 1.2).

### 11.3 Điểm phù hợp của bài viết với một chủ đề

Mỗi trang Core là một chủ đề. Sản phẩm có danh mục cha (mục 1.6) thuộc **nhánh** của danh mục đó. Mỗi thành phần trong khoảng 0–1:

| Thành phần | Trọng số | Cách tính |
|---|---|---|
| Nội dung | 0,30 | Tổng IDF của từ (và cụm 2 từ) của chủ đề có trong title, H1, H2–H3, đoạn mở đầu, mô tả, từ nổi bật / tổng IDF từ của chủ đề |
| Tiêu đề | 0,20 | Như trên nhưng chỉ xét title, H1, H2–H3 |
| Thực thể | 0,20 | Cùng mã model = 1; có từ đặc trưng nhất của chủ đề (mục 10.2) = 0,6; không có = 0 |
| Ý định | 0,10 | Chủ đề không có ý định rõ = 0,6; cùng ý định = 1; bài không rõ ý định = 0,6; khác ý định = 0,2 |
| Link | 0,20 | Bài có link trong nội dung tới chủ đề 0,5 + chủ đề link tới bài 0,3 + chữ neo của link đó có từ đặc trưng hoặc ≥ 50% từ của chủ đề 0,2 |

Điểm = tổng có trọng số. Trọng số là mức khởi đầu; app chưa có dữ liệu bạn gán bài vào chủ đề bằng tay để hiệu chỉnh (hiện chỉ có sửa tay loại trang).

- Chỉ xét chủ đề có chung ít nhất một từ (không phải từ chung), cùng mã model, hoặc có link với bài.
- Điểm của **nhánh** = điểm cao nhất trong các chủ đề thuộc nhánh.
- **Chủ đề chính** = nhánh điểm cao nhất (ghi kèm trang Core khớp nhất nếu là sản phẩm).
- **Chủ đề phụ:** tối đa 2 nhánh khác có điểm ≥ 0,3 và ≥ 60% điểm cao nhất.
- **Độ tin cậy** = điểm cao nhất × (1 − 0,5 × điểm nhánh thứ hai / điểm cao nhất). Cao ≥ 0,55; Trung bình ≥ 0,35; Thấp dưới 0,35.
- **Cần xem xét** khi: điểm cao nhất dưới 0,30 ("chưa rõ chủ đề"), hoặc nhánh thứ hai ≥ 85% nhánh cao nhất ("hai chủ đề sát điểm").
- **Bằng chứng** ghi kèm: từ khớp trong tiêu đề, % nội dung phủ, mã model, link và chữ neo.
- Trang Core: chủ đề chính là chính nó (sản phẩm có danh mục cha thì là danh mục cha), độ tin cậy Cao, bằng chứng "Trang Core" kèm cách xác định danh mục (breadcrumb, đường dẫn, danh mục liệt kê, link).
- Trang chủ, Khác: không gán chủ đề.

### 11.4 Chủ đề phụ trong mỗi cụm

- Xét các bài đã gắn vào cụm (Pillar, Cluster, bài gắn thẳng).
- **Từ riêng của bài** = từ và cụm 2 từ của title/H1/slug, bỏ từ của trang Core và từ chung của website.
- Hai bài cùng chủ đề phụ khi **cùng ý định** (bài không rõ ý định coi là Thông tin) **và** độ giống có trọng số IDF của **từ đơn** riêng ≥ 0,3 (không dùng cụm 2 từ để so vì cụm có thể ghép ngang title / slug). Gom theo bắc cầu trong cùng cụm.
- Nhóm từ 2 bài trở lên là một chủ đề phụ. Tên = cụm từ (ưu tiên cụm 2 từ) xuất hiện ở nhiều bài nhất, hòa thì IDF cao hơn. Bài lẻ không thành chủ đề phụ.

### 11.5 Kiểm tra cấp website

| Cảnh báo | Điều kiện |
|---|---|
| Trang có thể thuộc sai nhánh | Bài đã gắn vào nhánh A, nhưng nhánh B có điểm cao nhất, độ tin cậy không phải Thấp, và điểm nhánh A < 70% điểm nhánh B. Bài **mồ côi** có chủ đề chính với độ tin cậy Cao/Trung bình → gợi ý nhánh |
| Chủ đề bị cô lập | Trang danh mục hoặc dịch vụ không có bài nào **và** không trang nào khác dẫn link tới nó trong nội dung chính (chỉ có link menu) |
| Nhánh thiếu bài chuyên sâu | Trang danh mục hoặc dịch vụ chưa có bài nào (cô lập thì chỉ báo ở mục trên) |
| Nhiều URL cùng nhu cầu | Hai bài cùng cụm, cùng ý định, độ giống có trọng số của từ đơn trong title/H1/slug ≥ 0,6 → xem thêm ở Cannibalization |

Search Console không dùng để phân loại chủ đề (chỉ dùng cho Khoảng trống, mục 10.2).
## 12. Cannibalization: tách giống nội dung, độ dài dữ liệu, độ ổn định, độ chính xác (10/12/2026)

Mã cache: `can-7`.

### 12.1 Giống nội dung chưa phải cannibalization
- Cặp **chỉ** có dữ liệu quét (không có truy vấn Search Console nào chung) được đánh dấu `content` = "Chỉ giống nội dung". Mức cũ (Nghi trùng / Nghi trùng thấp) vẫn giữ để sắp xếp.
- Nhóm mà mọi cặp đều `content` không tính vào "Cần xem"; xem ở thẻ riêng "Chỉ giống nội dung".

### 12.2 Dữ liệu ngắn là tín hiệu yếu
- Biết số ngày của dữ liệu Search Console (`gscDays`): dưới 28 ngày → độ tin cậy tối đa **Trung bình**, ghi lý do.
- Không biết số ngày (file CSV nhập tay) → không hạ, ghi "chưa rõ khoảng thời gian".

### 12.3 Độ ổn định qua nhiều kỳ
- Nguồn: API lấy thêm 3 kỳ 28 ngày liền nhau (truy vấn × trang); hoặc nhập nhiều file CSV, mỗi file một kỳ.
- Trong mỗi kỳ, cặp "có mặt" khi cả hai URL đều là trang đáng kể (mục 2.2 bước 3) cho cùng một truy vấn đã chuẩn hóa, không xét ngưỡng `gscMinImp`.
- Có từ 2 kỳ trở lên: cặp có mặt ở ≥ 2 kỳ là **ổn định** (+500 trọng số xếp hạng). Có mặt ở đúng 1 kỳ → độ tin cậy **Thấp**, ghi "có thể chỉ là dao động". Không có mặt ở kỳ nào → không đổi.
- Chỉ có 1 kỳ hoặc không có dữ liệu kỳ → không xét, không hạ.

### 12.4 Theo dõi độ chính xác
- Kết luận của người dùng lưu theo cặp, kèm mức và độ tin cậy lúc kết luận.
- Bảng theo mức: đúng (đã tạo việc), sai (không phải lỗi), chưa xử lý, tỷ lệ sai = sai / (đúng + sai).
- Mức có ≥ 10 kết luận và tỷ lệ sai ≥ 50% → **gợi ý** xem lại ngưỡng của mức đó. Ứng dụng không tự đổi ngưỡng.

### 12.5 Phân loại Core/Outer
- Cannibalization dùng chung bước lọc schema khung với Topical Map (`tmTemplateLd`), thay hạn chế ghi ở mục 2.1.
## 13. Topical Map: kết luận thủ công và gợi ý trọng số (10/12/2026)

Mã cache: `tmap-15`. Chỉ áp cho bài viết (Pillar, Cluster).

### 13.1 Lưu kết luận
- Mỗi bài lưu theo khóa trang: `topic` (khóa trang Core của nhánh, hoặc `none` = không thuộc chủ đề nào), `intent`, thời điểm, phiên bản thuật toán (`tmap-15`) và chữ ký bộ trọng số đang dùng.
- Kèm **kết quả máy lúc sửa**: chủ đề, ý định, mức tin cậy, và điểm thành phần (nội dung, tiêu đề, model/từ đặc trưng, ý định, link) của tối đa 3 nhánh cao nhất.
- "Xác nhận đúng" = lưu chủ đề và ý định bằng đúng kết quả máy lúc đó.
- Sửa chủ đề và sửa ý định là hai trường riêng; có thể sửa một trong hai.

### 13.2 Khi phân tích lại
- Máy chấm lại như cũ; kết quả máy mới nằm ở `pt.machine`. Kết luận thủ công **không bị ghi đè**: chủ đề/ý định hiển thị là của bạn.
- Bài có chủ đề thủ công được gắn vào cây nhánh đó (hoặc mồ côi nếu `none`), không bị báo "sai nhánh", không ở "Cần xem xét".
- Ý định thủ công dùng khi gom chủ đề phụ.
- Kết luận của URL không còn trong dữ liệu quét (hoặc trỏ tới trang Core không còn): **giữ lại**, không dùng cho bản đồ, không hiển thị; đếm số lượng để báo.

### 13.3 Độ chính xác
- **Chủ đề**: chỉ tính kết luận có trường `topic`. Đúng khi `topic` = chủ đề máy lúc sửa (`none` khớp máy không có chủ đề). Chia theo mức tin cậy máy lúc sửa.
- **Ý định**: chỉ tính kết luận có trường `intent`. Đúng khi bằng ý định máy lúc sửa. Đổi ý định không làm chủ đề bị tính là sai.
- Kết luận của URL đã xóa vẫn tính (đó là kết luận đã xác minh).

### 13.4 Gợi ý trọng số
- Điều kiện: ≥ 30 kết luận chủ đề có điểm thành phần.
- Chia cố định theo mã băm khóa trang: 70% để chọn, 30% để kiểm tra (không dùng khi chọn). Phần kiểm tra cần ≥ 8 kết luận.
- Thử mọi bộ trọng số bước 0,1, tổng = 1, mỗi trọng số 0–0,5. Dự đoán = nhánh điểm cao nhất trong các nhánh đã lưu; điểm cao nhất < 0,3 → không có chủ đề.
- Chọn bộ đúng nhiều nhất trên phần chọn (bằng nhau → gần bộ mặc định nhất). Hiện độ đúng của bộ mặc định và bộ gợi ý trên **cả hai phần**.
- Chỉ cho bấm "Áp dụng" khi phần kiểm tra của bộ gợi ý ≥ bộ mặc định. Luôn ghi đây là gợi ý, chưa phải hiệu chỉnh chắc chắn. Có nút "Về mặc định".
- Bộ trọng số đang dùng nằm trong mã cache, đổi bộ thì phân tích lại.
## 14. Từ đồng nghĩa theo ngành (10/12/2026)

Mã cache: `tmap-16`, `can-8`. Áp cho Topical Map và Cannibalization.

### 14.1 Áp dụng
- Danh sách nhóm lưu ở dự án (`meta.tmap.syn`): mỗi nhóm có các từ/cụm từ, nguồn (`user` = bạn nhập, `ai` = AI đề xuất, bạn duyệt), lý do, thời điểm.
- Trước khi tách từ (sau khi chuẩn hóa bỏ dấu, chữ thường), mọi từ/cụm trong nhóm được thay bằng **từ đầu tiên** của nhóm. Cụm dài thay trước. Chữ hiển thị không đổi.
- Không gộp mã model: từ dạng mã model (chữ + số) bị bỏ khỏi nhóm. Nhóm còn dưới 2 từ thì bỏ.
- Bằng chứng chủ đề ghi "Có dùng từ đồng nghĩa: A = B" khi bài chứa từ thay thế.
- Đổi danh sách → đổi mã cache → phân tích lại.

### 14.2 Ứng viên gửi AI
- **Từ hay gặp**: từ đơn và cụm 2 từ trong title / H1 / đường dẫn có ở ≥ 2 trang (tối đa 150, nhiều trang trước), cộng truy vấn Search Console hay gặp (tối đa 50).
- **Cặp nghi đồng nghĩa**: hai từ đơn khác nhau đứng giữa cùng một ngữ cảnh (từ trước + từ sau), mỗi từ có ở ≥ 2 trang; xếp theo số ngữ cảnh chung (tối đa 30 cặp).
- Ứng viên hiển thị có dấu (dạng gặp nhiều nhất trên website).
- Bỏ mã model, số, từ dừng.

### 14.3 Prompt
- Gồm: tên miền và ngành (theo tên dự án), danh sách ứng viên, quy tắc: chỉ gộp từ cùng nghĩa khi khách tìm mua/tìm hiểu; không gộp mã model, thương hiệu, kích cỡ, công suất, từ chỉ gần nghĩa; mỗi nhóm có lý do và mức chắc chắn.
- Yêu cầu trả về JSON: `[{"words": ["...", "..."], "reason": "...", "confidence": "cao|vừa"}]`.

### 14.4 Đọc kết quả AI
- Lấy mảng JSON đầu tiên trong văn bản dán vào (bỏ phần chữ thừa, khối ```).
- Mỗi nhóm: bỏ từ dạng mã model; bỏ từ không có trên website (mọi từ đơn của nó phải có trong tập từ của các trang đã quét); bỏ từ trùng trong nhóm. Còn < 2 từ → loại, ghi lý do.
- Nhóm trùng hoặc chồng với nhóm đã lưu (chung một từ) → báo "đã có", không lưu đè.
- Hiện danh sách có ô tích; chỉ nhóm bạn tích mới được lưu. Không có bước tự áp dụng.
## 15. Topical Map v1.1: chống gộp nhầm, bỏ khung giao diện, Pillar đề xuất (19/12/2026)
Căn cứ: chạy trên 2.393 trang thật (mayxaydungtudong.com). Đã chốt 6 mục + 3 lưu ý. Phạm vi: web app trên trình duyệt, dữ liệu crawl; không có SERP, GSC, nhiều khách hàng, hàng đợi.

### 15.1 Từ thương mại không dùng để ghép cụm
- Danh sách `TM_COMM` (đã bỏ dấu): gia, tot, re, giao, nhanh, tan, noi, cong, trinh, chinh, hang, bao, hanh, uy, tin, mien, phi, cung, cap, cho, thue, khuyen, mai, doi, tra, uu, dai, hotline, ngay, chat, luong, dich, vu, tai.
- Cố ý KHÔNG đưa vào vì bỏ dấu bị trùng nghĩa chủ đề: "ban" (bán/bàn — máy đầm bàn), "nhat" (nhất/Nhật), "cao" (cao áp), "mua".
- Từ đơn trong danh sách, và cặp từ có cả hai từ trong danh sách, KHÔNG dùng cho: từ đặc trưng `_sig`, từ riêng `_cw`, điểm chữ khi gắn bài vào Core.
- Không xóa khỏi dữ liệu trang (`set`) và không đổi phân loại ý định (lưu ý 1: tín hiệu chủ đề tách khỏi tín hiệu thương mại).
- Cặp từ chỉ có một từ thương mại (vd "thue may", "sat 380v") vẫn được tính.
- Core chỉ toàn từ thương mại → không có từ đặc trưng → chỉ ghép bằng mã model.
- Từ chủ đề chính: Core có ≥ 2 từ riêng thì bài PHẢI chứa từ chủ đề chính = từ riêng đầu tiên theo thứ tự tên trang (title → H1 → slug) có ở ≤ 1/3 số Core (vd "đầm" của "Máy đầm bàn thủy lực"; website ít Core thì "máy" có ở mọi Core không được chọn). Không còn Core nào thỏa thì dùng từ riêng đầu tiên. Lý do: bài "Máy uốn sắt thủy lực" chung "thủy lực" với đầm bàn; "Tổng hợp máy cắt sắt" chung "tong" (tổng/tông, mất dấu) với "Động cơ máy cắt bê tông".
- Trang phụ kiện (`_acc`): tên trang có "phụ tùng", "linh kiện", "bo mạch", "phụ kiện".
  - Từ chủ đề chính của trang phụ kiện đi liền từ riêng kế tiếp → bài phải có CẢ CỤM 2 từ (`_head2`, vd "phụ tùng"). Lý do: bỏ dấu "phù hợp" cũng thành "phu". Chỉ áp cho trang phụ kiện: thử áp cho mọi Core làm tách nhầm (vd "Hướng dẫn sử dụng máy duỗi sắt" mồ côi) → không dùng.
  - ĐÃ BỎ (19/12/2026): quy tắc "trùng model thì trang phụ kiện nhường trang máy chính". Lý do: (1) đo trên 2.393 trang có hay không có quy tắc đều 0 bài đổi Core; (2) "không phải phụ kiện" chưa chứng minh là trang máy chính. Nhiều Core trùng model ngang điểm → "chưa rõ" theo cơ chế sẵn có.
  - Danh sách từ phụ kiện là tiếng Việt, ngành thiết bị. Ngành khác không khớp → quy tắc `_head2` không chạy (không làm sai, chỉ không có tác dụng). Mở rộng sau bằng cấu hình theo dự án, không thêm từ vào mã.
  - Kết quả 2.393 trang: 8 bài đổi Core — 1 sang đúng trang máy chính, 4 bài gộp nhầm vào trang phụ tùng → chưa rõ, 3 bài chưa rõ → mồ côi (không có Core phù hợp). 9 bài GT412: 8 vào danh mục máy duỗi cắt sắt, 1 chưa rõ, 0 vào trang phụ tùng.
- Đã thử bắt bài chứa đủ mọi từ riêng: hết gộp nhầm nhưng mồ côi tăng 95 → 177 (tách nhầm bài đúng như "Hướng dẫn sử dụng máy duỗi sắt") → không dùng.

### 15.2 Tiêu đề khung giao diện
- Ứng viên: tiêu đề H2–H6 (chuẩn hóa chữ) có trên ≥ 30% số trang và ≥ 5 trang.
- Chỉ loại khi có bằng chứng cấu trúc (lưu ý 2): trên một trang, ứng viên nằm trong một dãy ≥ 3 tiêu đề ứng viên liền nhau. Ứng viên đứng trong dãy như vậy trên ≥ 50% số trang có nó → tiêu đề khung.
- Tiêu đề khung bị bỏ khỏi `heads` trước mọi bước của Topical Map (đếm H2, điểm chủ đề, khoảng trống).
- Giới hạn đã biết: tiêu đề nội dung phổ biến nằm SÁT khối khung trên mọi trang có nó thì bị tính là khung (không phân biệt được bằng cấu trúc). Vì vậy phải hiện danh sách để người dùng kiểm tra.
- Kết quả trả về danh sách `tplHeads` (tiêu đề + số trang) để người dùng kiểm tra; không áp dụng khi < 20 trang.

### 15.3 Pillar đề xuất
- Điều kiện: ≥ 1.000 chữ và ≥ 3 tiêu đề nội dung (H2 + H3, sau khi bỏ khung). Không còn bắt buộc link với bài cùng cụm; link chỉ cộng điểm.
- Điểm giữ nguyên: giống Core × 10 + link vào × 2 + link ra + min(chữ, 3000)/1000.
- Máy chỉ ĐỀ XUẤT: Pillar tự chọn có `suggest: true`, giao diện ghi "Pillar đề xuất — cần bạn duyệt". Bạn chọn tay thì `suggest: false`.
- Pillar chưa link với bài cùng cụm → các link còn thiếu nằm trong việc cần làm như cũ.

### 15.4 Giữ trạng thái "chưa rõ"
Không đổi: Core thứ hai ≥ 85% điểm, hoặc bằng điểm → "chưa rõ"; không có Core nào đủ điểm → "mồ côi".

### 15.5 Độ gom cụm dạng khoảng
- Thấp = bài đã gắn / tổng bài viết. Cao = (bài đã gắn + bài chưa rõ) / tổng bài viết.
- Hiện "x–y%", không hiện một con số. Bài mồ côi không thuộc phần "chưa xác minh".

### 15.6 Kiểm thử hồi quy trên dữ liệu thật
- `tests/tmap-bench.html` đọc bản sao 2.393 trang trong `dist-test/` (không đưa lên git), so với bộ nhãn `tests/tmap-gold.json`:
  - `no`: cặp bài – Core KHÔNG được ghép (gộp nhầm đã thấy).
  - Đếm gộp nhầm (False Merge), bài gắn được, chưa rõ, mồ côi, số Pillar; in trước/sau.
- Phạm vi chứng minh (lưu ý 3): kết quả chỉ chứng minh cho website này (máy xây dựng, tiếng Việt), không suy rộng cho ngành khác.
- `tests/edge-cases.js` có ca tổng hợp nhỏ cho 15.1–15.5, chạy cùng bộ kiểm thử chính.

## 16. So khớp có dấu cho ghép cụm Topical Map (đặc tả, 19/12/2026 — CHƯA CODE)
Mục tiêu: sửa gốc lỗi bỏ dấu (phụ/phù, bàn/bán, tổng/tông) thay vì vá từng từ theo ngành. Không đổi `normalizeVN()` dùng chung.

### 16.1 Hàm `normVNKeep(s)`
- Unicode NFC; chữ thường; giữ dấu tiếng Việt; "đ" khác "d".
- Bỏ ký tự đặc biệt GIỐNG `normalizeVN` (ngoặc kép, dấu câu, `| ( ) [ ] { }`), áp cùng bảng viết tắt `ABBR` trên chữ đã bỏ dấu chỉ khi khớp được (không khớp thì giữ nguyên).
- Gộp khoảng trắng, cắt hai đầu. Tách từ như `tokens()`; bỏ từ 1 ký tự; bỏ số thuần.
- Từ dừng: danh sách CÓ DẤU riêng `STOP_K` (bản tương ứng của `STOP`). Đã thử so theo bản bỏ dấu: "bàn" bị bỏ vì "ban" = "bạn" trong `STOP` → không dùng. `STOP` cũ giữ nguyên.
- Không áp bảng viết tắt `ABBR` (chỉ có ở bản bỏ dấu).
- Hai kiểu đặt dấu thanh về một (kiểu mới): oa/oe/uy cuối âm tiết đặt dấu trên chữ đầu — thuỷ→thủy, hoà→hòa, khoẻ→khỏe; "quý" (qu) giữ nguyên. Lý do: danh mục viết "thuỷ lực", bài viết "thủy lực" → 15 bài gộp nhầm sang trang "Tay cầm máy uốn sắt thủy lực" khi chưa có bước này.

### 16.2 Phạm vi (chỉ bước gắn bài vào Core)
| Thành phần | Đổi |
|---|---|
| Bộ từ trang `kset` | Mới: từ + cặp từ có dấu, CHỈ từ title (đã bỏ đuôi lặp, bỏ thương hiệu) và H1. Slug luôn không dấu nên không đưa vào |
| `cdf`, `_cw`, `_sig`, `_head`, `_head2`, điểm chữ `tx`, độ phủ `cwHit` | Tính trên `kset` |
| `TM_COMM` | So bằng bản có dấu: giá, tốt, rẻ, giao, nhanh, tận, nơi, công, trình, chính, hãng, bảo, hành, uy, tín, miễn, phí, cung, cấp, cho, thuê, khuyến, mãi, đổi, trả, ưu, đãi, hotline, ngày, chất, lượng, dịch, vụ, tại. Bỏ được ngoại lệ "bàn/Nhật/cao/mua" |
| `_acc` | Chuyển sang cấu hình dự án (`opts.accWords`); mặc định giữ 4 từ hiện có để không đổi kết quả |
| Lọc từ chung > 15% trang | Áp trên `kset` như bộ cũ |
| Giữ nguyên | `set` cũ (bỏ dấu) và mọi chỗ dùng nó: Pillar (`sim`), xếp sản phẩm vào danh mục, `gset`/điểm chủ đề, khoảng trống, Cannibalization, Keyword, thương hiệu, từ đồng nghĩa, `p.terms` |

### 16.3 Trang viết không dấu
- Trang "không dấu" = title + H1 không có ký tự tiếng Việt có dấu nào (chỉ chữ ASCII).
- Khi bài HOẶC Core là trang không dấu → cặp đó so bằng `set` cũ (bỏ dấu) = đúng hành vi hiện nay. Hai trang đều có dấu → chỉ so có dấu.
- Hệ quả: website tiếng Anh (toàn trang không dấu) KHÔNG đổi kết quả. Lỗi phụ/phù chỉ còn khi một bên viết không dấu.
- Bài được gắn nhờ so không dấu → ghi bằng chứng "so khớp không dấu" trong `score` để giao diện có thể đánh dấu cần xem (không tự nâng độ tin cậy).
- Không khôi phục dấu bằng suy đoán. Từ đồng nghĩa (`SY`) đang lưu không dấu → chỉ áp trên `set` cũ trong đợt này.

### 16.4 Dữ liệu
- `kset` tạo lại từ title/H1 trong dữ liệu quét đã lưu mỗi lần chạy — không cần quét lại. `p.terms` không dùng cho `kset`.
- Đổi khóa cache Topical Map.

### 16.5 Kiểm thử (viết trước khi code)
| Nhóm | Ca |
|---|---|
| Phân biệt dấu | "phù hợp" không khớp "phụ tùng"; "bán" không khớp "bàn"; "tổng hợp" không khớp "bê tông" |
| Giữ nghĩa | máy đầm bàn ↔ cách dùng máy đầm bàn; máy bán hàng không vào máy đầm bàn |
| Không dấu | Core có dấu – bài không dấu gắn được (so cũ); ngược lại; website toàn không dấu = kết quả cũ |
| Từ thương mại | giá tốt, giao hàng, bảo hành, cho thuê có dấu bị loại; "bàn" không bị loại |
| Từ riêng | `_head`, `_head2` có dấu; trùng một phần |
| Mã model | Cùng model khác chủ đề giữ như cũ |
| Dữ liệu cũ | Trang chỉ có `p.terms` không dấu: không ảnh hưởng ghép cụm |
| `normVNKeep` | NFC (dấu tổ hợp = dấu dựng sẵn), đ ≠ d, khoảng trắng, ký tự đặc biệt |
| Hồi quy | edge/plan/seo; bench 2.393 trang: số bài đổi Core, sang chưa rõ, sang mồ côi, gộp nhầm /12 |

### 16.6 Kết quả đo (19/12/2026, 2.393 trang)
"Cũ" = cùng dữ liệu, bỏ dấu toàn bộ title/H1 (mọi trang thành không dấu → đúng cách so trước mục 16).
| | Cũ | Mới |
|---|---|---|
| Gắn được | 239 | 209 |
| Chưa rõ | 55 | 61 |
| Mồ côi | 115 | 139 |
| Gộp nhầm / 12 cặp nhãn | 0 | 0 |
93 bài đổi (đọc tay, ước tính): ~24 bài trước gắn SAI vào trang linh kiện (Thanh chỉnh góc, Cò cắt, Giá đỡ, Đèn báo…) → chưa rõ/mồ côi; ~30 bài từ chưa rõ/sai → đúng Core (11 bài đầm cóc vào danh mục đầm cóc, 15 bài cầm tay giữ đúng); ~22 bài trước đúng → chưa rõ/mồ côi (8 bài đầm bàn do website có 3 danh mục đầm bàn chồng nhau — "bàn" nay là từ có nghĩa); ~3 bài mới sai. Kết luận: gắn ít hơn nhưng đúng hơn; phần mất chủ yếu thành "chưa rõ" (người dùng xem), không thành sai.

### 16.7 Kiểm thử đối kháng so không dấu (19/12/2026, theo phản biện ChatGPT)
Yêu cầu chung: **không gắn nhầm**; mồ côi / chưa rõ được chấp nhận ("thà báo chưa đủ dữ liệu còn hơn gắn sai").
| Ca | Kết quả |
|---|---|
| Khác nghĩa khi bỏ dấu (Máy bàn ↔ Máy bán hàng) | mồ côi |
| Nhiều từ giống khi bỏ dấu (Bàn gỗ thông ↔ Bán gỗ thông) | mồ côi |
| Title có dấu + H1 không dấu | vào đúng Core |
| Title không dấu + H1 có dấu | vào đúng Core |
| Core có dấu, bài không dấu | mồ côi (so cũ; "ban" là từ dừng cũ = "bạn") |
| Core không dấu, bài có dấu | mồ côi (như thuật toán cũ) |
| Core không dấu "May ban" ↔ bài "Máy bán hàng" | mồ côi |
Kết luận: chưa làm so không dấu theo từng từ — một từ không dấu không tự xác định được nghĩa, không thêm phân biệt; website không dấu chiếm 1/2.393 trang. Xem lại khi có website viết không dấu thật.
Kiểm tra code theo phản biện: thứ tự `_head` giữ title → H1 (các bước lọc chỉ xóa, không xếp lại; số thuần bị loại nên không có khóa số đẩy lên đầu). Cờ `plain` chỉ dùng khi có đúng một Core thắng; đồng điểm → chưa rõ.

### 16.8 Bước 3 — kiểm định bài đổi kết quả (19/12/2026)
Trang `tests/tmap-bench.html` có nút **Tải Excel bài thay đổi** (CSV UTF-8).
- "Trước" = cùng dữ liệu, bỏ dấu toàn bộ title/H1 (cách so trước mục 16); "Sau" = hiện tại.
- Cột: Nhóm thay đổi · Cần chấm · Bài viết · URL · Core trước · Điểm trước · Core sau · Điểm sau · Từ chủ đề chính (`_head` / `_head2`, dấu ✓ nếu bài có) · Trùng model · Link bài↔Core · So không dấu (`plain`) · Đánh giá (để trống).
- Tín hiệu tính trên lần chạy hiện tại, với Core sau (nếu không có thì Core trước, lấy theo khóa) — để thấy vì sao bài nay đạt / không đạt. Tên Core lấy bản có dấu.
- 5 nhóm: chưa rõ → Core, Core → chưa rõ, Core → mồ côi, đổi Core, mồ côi → Core (+ "khác": chưa rõ ↔ mồ côi).
- Lấy mẫu: nhóm ≤ 10 bài → chấm hết; nhóm > 10 → 10 bài, chọn cố định theo băm URL (tải lại vẫn ra cùng mẫu).
- Không tự kết luận đúng/sai. Tỉ lệ đúng = đúng / (đúng + sai), tính riêng từng nhóm; "chưa đủ dữ liệu" không tính. Chưa đặt mục tiêu % khi mới có 1 website.

## 17. Bỏ câu quảng cáo và cụm địa danh khi ghép cụm (21/12/2026, người dùng: "Sửa 1 và 2") — ĐÃ THỬ, KHÔNG ÁP DỤNG
Căn cứ: rà trên 2.393 trang thật. Bài "Cho thuê máy bẻ đai sắt SVBDS tại sân bay Long Thành" mồ côi vì từ đặc trưng của Core "Cho thuê máy bẻ đai sắt theo ngày - Thủ tục đơn giản…" là "tục, giản" (lấy từ câu quảng cáo). "Long Thành" khớp nhầm "Long đền vuông…" qua từ "long".
Phạm vi: chỉ bộ từ ghép cụm (`set` phần title/H1 và `kset`). Slug, ý định, khoảng trống, Cannibalization, Keyword giữ nguyên.

### 17.1 Câu quảng cáo
- Tách title (đã bỏ đuôi lặp) và H1 theo dấu ngăn " - ", " – ", " — ", " | " (có khoảng trắng hai bên; "GQ-40" không bị tách).
- Lấy đoạn đầu nếu đoạn đó có ≥ 2 từ có nghĩa (không phải từ dừng, không phải từ thương mại `TM_COMM`). Không đủ thì ghép thêm đoạn kế tiếp cho tới khi đủ.
- Mã model vẫn lấy từ cả title (không mất "380V" nằm sau dấu ngăn).

### 17.2 Cụm địa danh sau "tại"
- Cụm địa danh = phần từ chữ "tại" tới dấu ngăn kế tiếp hoặc hết câu (vd "tại sân bay Long Thành", "tại Thị Trấn Long Thành, Long Thành, Đồng Nai").
- Không dùng danh sách địa danh (mỗi website phục vụ vùng khác nhau). Quyết định theo dữ liệu chính website:
  - **Trang Core: luôn giữ** cụm này (Core tên có địa danh thì địa danh là chủ đề, vd "Tour Đà Lạt").
  - **Bài viết: bỏ** cụm này khỏi bộ từ ghép cụm, TRỪ KHI cụm đó có trong tên một trang Core (cụm ≥ 2 từ: có cặp 2 từ liền nhau trong bộ từ Core; cụm 1 từ: có từ đó). Khi đó giữ nguyên.
  - Phần còn lại phải có ≥ 2 từ có nghĩa; không đủ thì giữ nguyên.
- Hệ quả: web dịch vụ (Core không có địa danh) → bài dự án theo khu vực ghép đúng dịch vụ; web du lịch / bất động sản (Core có địa danh) → không đổi. Bỏ cả cụm nên "long" của "Long Thành" không còn khớp "Long đền".

### 17.3 Kiểm thử
| Ca | Kỳ vọng |
|---|---|
| Core "Cho thuê máy X theo ngày - Thủ tục đơn giản" ↔ bài "Cho thuê máy X tại sân bay Long Thành" | Gắn vào Core |
| Core "Long đền vuông máy Y" ↔ bài "Cho thuê máy X tại Long Thành" | Không gắn vào Long đền |
| Web du lịch: Core "Tour Đà Lạt", "Tour Phú Quốc" ↔ bài "Kinh nghiệm du lịch tại Đà Lạt" | Gắn Tour Đà Lạt (không cắt) |
| Title không có dấu ngăn / không có "tại" | Bộ từ như cũ |
| Đoạn đầu chỉ có từ thương mại ("Giá tốt - Máy cắt sắt GQ40") | Ghép thêm đoạn sau |
| Hồi quy bench 2.393 trang | Gộp nhầm 0/12; báo số gắn / chưa rõ / mồ côi trước-sau |
Khóa cache Topical Map tăng 1.

### 17.4 Kết quả đo và quyết định (21/12/2026)
Bench 2.393 trang, 409 bài viết, gộp nhầm tính trên 12 cặp nhãn:
| Phiên bản | Gắn được | Chưa rõ | Mồ côi | Gộp nhầm |
|---|---|---|---|---|
| Gốc (đang dùng) | 209 | 61 | 139 | 0 |
| Sửa 1 + 2 | 192 | 97 | 120 | 4 (bài GT412 vào "Phụ tùng GT412") |
| Sửa 1 + 2 + từ chủ đề chính làm tín hiệu nhận diện | 161 | 162 | 86 | 0 |
| Chỉ sửa 2 (địa danh) | 208 | 62 | 139 | 0 (1 bài đúng → chưa rõ) |
- 4 bài Long Thành không bài nào vào đúng cụm ở mọi phiên bản.
- Nguyên nhân: bỏ câu quảng cáo làm đổi "từ hiếm nhất" của Core sang chữ phụ (vd "tự" của "tự động") → bài mất tín hiệu nhận diện; website có nhiều Core gần trùng (5+ trang "Cho thuê máy bẻ đai sắt…", hàng chục trang linh kiện cùng model) → ngang điểm → chưa rõ.
- Quyết định: hoàn nguyên `src/algo.js`, giữ khóa cache `tmap-21`. Giữ 5 ca kiểm thử mục 17 (đang đúng với thuật toán gốc). Hướng tiếp theo: xử lý Core gần trùng và trang linh kiện (điểm 4 của lần rà).

## 18. Giảm "chưa rõ" do Core gần trùng (21/12/2026, người dùng: "Làm cả 3")
Căn cứ: 61 bài chưa rõ trên 2.393 trang (1.965 Core, ~827 trang linh kiện): 37 bài có trang linh kiện cùng model chen vào, 25 bài ngang điểm giữa trang thuê và trang bán cùng máy, 18 bài chỉ khớp nhờ cỡ đường kính đọc nhầm là model. Mỗi cách đo riêng trên bench; cách nào không tốt hơn thì bỏ.

### 18.1 (C) Cỡ đường kính không phải mã model
- Không coi là model: `d` + 1–2 chữ số (d16, d25), `phi` + số (phi25), số + `ly`/`li` (3ly). Vẫn là từ bình thường trong bộ từ.

### 18.2 (A) Trang linh kiện — ĐÃ THỬ, KHÔNG ÁP DỤNG
- Tên trang = đoạn đầu title trước dấu ngăn " - ", " | " (bỏ đuôi lặp), tách từ có dấu.
- Trang X là **linh kiện của** Core Y khi tên X chứa trọn tên Y (≥ 2 từ, có ≥ 2 từ không phải từ thương mại) ở sau ít nhất 1 từ đầu. Vd "Dao máy cắt sắt BX25" chứa "máy cắt sắt bx25".
- Phần đầu (vd "dao", "xi lanh cắt") là **từ linh kiện**. Bài chỉ được gắn vào trang linh kiện khi có từ đầu tiên của phần này; không có thì trang linh kiện không được điểm (kể cả khi trùng model).
- Không dùng danh sách từ ngành: web khác ("Ốp lưng iPhone 15" chứa "iPhone 15") áp được như nhau.

### 18.3 (B) Phân xử thuê / bán
- Chỉ khi có ≥ 2 Core đạt từ 85% điểm cao nhất và **cùng từ chủ đề chính**: Core có chữ "thuê" trong tên là trang thuê.
- Bài có chữ "thuê" → giữ các trang thuê; không có → giữ các trang không thuê. Nhóm giữ lại rỗng thì không phân xử.
- Còn đúng 1 trang → gắn; còn nhiều → chưa rõ như cũ. Không cộng điểm ghép cụm.

### 18.4 Kết quả đo (21/12/2026, bench 2.393 trang, 409 bài)
| Phiên bản | Gắn được | Chưa rõ | Mồ côi | Gộp nhầm /12 |
|---|---|---|---|---|
| Gốc | 209 | 61 | 139 | 0 |
| + C | 209 | 55 | 145 | 0 |
| + C + A | 210 | 55 | 144 | 0 |
| + C + A + B | 221 | 43 | 145 | 0 |
| **+ C + B (áp dụng)** | **221** | **43** | **145** | **0** |
- C: 6 bài trước chỉ khớp nhờ "D16/D25/D32" → mồ côi (đúng thực tế hơn, chưa có Core phù hợp).
- A: chỉ đổi 2 bài và đi ngược quyết định mục 15.1 (bỏ quy tắc "phụ kiện nhường máy chính" vì trùng model chưa chứng minh là máy chính; ca kiểm thử 159 thất bại) → bỏ.
- B: 12 bài chưa rõ → gắn. Đọc tay 13 bài đổi sang Core: ~10 đúng; đáng ngờ: "Đầm cóc và đầm bàn: khác nhau thế nào" (bài so sánh → đầm bàn), "Cung cấp máy cắt uốn thép D25" (→ trang cho thuê máy cắt sắt thép, do "cung cấp" không phải "thuê"), "8 mẫu máy cắt uốn thép" (→ danh mục máy uốn sắt).
- Khóa cache `tmap-22`.

## 19. Bài mồ côi: cổng từ đặc trưng cho danh mục, trang chính sách (21/12/2026, người dùng: "Sửa và đo")
Căn cứ: 145 bài mồ côi trên bench — 50 bài có danh mục phù hợp nhưng bị cổng từ đặc trưng chặn (từ hiếm nhất của tên danh mục là chữ phụ: "220v", "theo", "qua", "nhỏ"); 9 trang chính sách bị xếp là bài viết.

### 19.1 Cổng từ đặc trưng cho danh mục — ĐÃ THỬ, KHÔNG ÁP DỤNG
- Trang **danh mục**: bài qua cổng nhận diện khi có mã model chung, từ đặc trưng, HOẶC **từ chủ đề chính** (`head`) của danh mục. Các điều kiện sau giữ nguyên (độ phủ từ riêng, bắt buộc có từ chủ đề chính, ngưỡng 3 điểm, 85% → chưa rõ).
- Trang sản phẩm / dịch vụ lẻ: giữ nguyên (bắt từ đặc trưng hoặc model) để không gộp nhầm giữa các model.
- Lần thử mục 17 nới cho mọi Core làm "chưa rõ" tăng 61 → 162, nên chỉ áp cho danh mục.

### 19.2 Trang chính sách theo tiêu đề
- Phần đầu tiêu đề (trước " - ", " | ", " : ") BẮT ĐẦU bằng "chính sách" / "điều khoản", hoặc ĐÚNG BẰNG: giới thiệu, trang chủ, liên hệ, about us, hỏi đáp về thanh toán, hướng dẫn mua hàng, hướng dẫn thanh toán → loại **Khác**. Chỉ khớp nguyên cụm để "Giới thiệu máy uốn sắt mới", "Hướng dẫn chọn máy hàn" vẫn là bài viết (như quy tắc đường dẫn mục 1.2 bước 2). Sửa tay và quy tắc đường dẫn của người dùng vẫn thắng.

### 19.3 Kết quả đo (so với bản C+B: 221 / 43 / 145 / 0 trên 409 bài)
| Phiên bản | Gắn được | Chưa rõ | Mồ côi | Gộp nhầm /12 |
|---|---|---|---|---|
| + 19.1 cổng danh mục | 214 | 85 | 110 | 0 |
| **+ 19.2 trang chính sách (áp dụng)** | **221** | **43** | **138** (402 bài) | **0** |
- 19.1: 133 bài đổi chỗ; 38 bài đang gắn đúng thành chưa rõ (vd máy cắt sắt cầm tay giữa "Cho thuê máy cắt sắt thủy lực cầm tay" và "Cho thuê máy cắt sắt cầm tay" — hai danh mục gần trùng cùng nhận) → bỏ. Gốc vấn đề là website có nhiều danh mục gần trùng tên; nới cổng làm chúng tranh nhau.
- 19.2: 7 trang chính sách/giới thiệu/trang chủ ra khỏi danh sách bài viết, không đổi bài nào khác. "Hỏi đáp về thanh toán" nằm trong /blogs/ nên vẫn là bài viết (đường dẫn bài viết thắng).
- Khóa cache `tmap-23`.

## 20. Gom danh mục biến thể (21/12/2026, người dùng: "Gom biến thể rồi đo")
Căn cứ: 160 danh mục, 135 cặp gần trùng — phần lớn là biến thể cùng máy (theo ngày/tuần/tháng, 220V/380V, 1 pha/3 pha, Nhật/Hàn/Trung Quốc, cũ/mới, phi 16/25/32). Breadcrumb của website lỗi nên không suy được cha – con từ cấu trúc.
- Áp dụng sau bước 18.3, khi còn ≥ 2 **danh mục** sát điểm (≥ 85% điểm cao nhất) cùng từ chủ đề chính.
- Từ biến thể: ngày, tuần, tháng, 220v, 380v, pha, nhật, hàn, trung, cũ, mới, phi, 16, 25, 32, điện, xăng, dầu, diesel.
- Bài có từ biến thể trùng với danh mục → giữ danh mục trùng nhiều từ biến thể nhất với bài.
- Bài không có từ biến thể nào của các danh mục đó → giữ danh mục ít từ biến thể nhất (danh mục chung).
- Sau khi lọc vẫn ngang → chưa rõ như cũ.

### 20.1 Kết quả đo (bench 2.393 trang, 402 bài)
| Phiên bản | Gắn được | Chưa rõ | Mồ côi | Gộp nhầm /12 |
|---|---|---|---|---|
| Trước (C+B+19.2) | 221 | 43 | 138 | 0 |
| **+ 20 gom biến thể (áp dụng)** | **229** | **35** | 138 | **0** |
- 8 bài chưa rõ → gắn. Đọc tay: 6 đúng (vd "THUÊ THÁNG máy đầm bàn" → "Cho thuê máy đầm bàn theo tháng"; "Xe lu dắt tay Sakai cũ" → "Xe lu dắt tay cũ").
- 2 đáng ngờ: "Cho thuê xe lu rung dắt tay… 250K/ngày" → danh mục "theo tháng" (website không có danh mục "theo ngày" cho máy này); "Xe lu Sakai SW350 cũ" → "Xe lu rung nhỏ chính hãng" thay vì danh mục đã qua sử dụng (tên danh mục ghi "đã qua sử dụng", không có chữ "cũ").
- Khóa cache `tmap-24`.

## 21. Sửa cho ngành khác (22/12/2026, người dùng: "Sửa 4 lỗi dễ")
Căn cứ: thử bản 20261222j trên mẫu của 5 website (giày – mỹ phẩm, nệm, cà phê, nha khoa, máy ảnh).
### 21.1 Cỡ đường kính d16, d25
- Chỉ coi là cỡ khi title + H1 có: sắt, thép, uốn, khoan, phi, bu lông, đường kính. Ngành khác (Nikon D90) vẫn là mã model. Sửa lỗi do mục 18.1 gây ra.
### 21.2 Trang danh mục, thương hiệu, tour bị xếp là bài viết
- `/thuong-hieu/x`, `/nhan-hieu/x`, `/brand/x` → danh mục. `/tour/x` → sản phẩm.
- Schema CollectionPage **kèm** ItemList → danh mục, trừ title bắt đầu bằng tin tức, blog, kiến thức, cẩm nang… (chuyên mục blog của WordPress cũng gắn CollectionPage nhưng thường không có ItemList).
- Có dấu hiệu bài viết (schema Article, og:type=article, /blog/…) → không áp dụng. Quy tắc dùng chung với Cannibalization (cùng hàm phân loại).
### 21.3 Thông số không phải mã model
- spf50, 128gb, 200mb, 5ct, 3pcs, 5in1, 1m6, 160x200, 1m2x2m. Chỉ áp cho Topical Map; Cannibalization vẫn cần để tách "Nệm 1m6" với "Nệm 1m8".
### 21.4 Chữ liệt kê
- Bỏ "Top N" trước khi tách từ ("Top Handle" giữ nguyên). "mua", "mẫu" là từ thương mại — chỉ trong bộ từ có dấu (không dấu trùng "mưa", "màu").
### 21.5 Kết quả đo (bài viết / gắn được / chưa rõ / mồ côi) — áp dụng cả 4
| Bộ dữ liệu | Trước | Sau |
|---|---|---|
| Máy xây dựng (2.393 trang) | 402/229/35/138, gộp nhầm 0/12 | không đổi bài nào, gộp nhầm 0/12 |
| Máy ảnh (mẫu 330) | 80/10/1/69 | 30/4/1/25 |
| Nệm (mẫu 302) | 102/23/2/77 | 85/12/6/67 |
| Giày – mỹ phẩm (mẫu 277) | 130/40/6/84 | 130/37/6/87 |
| Cà phê, nha khoa | — | không đổi |
- 67 trang danh mục / thương hiệu ra khỏi danh sách bài viết (50 máy ảnh, 17 nệm); đọc tay đường dẫn: đều đúng.
- Bỏ được 7 bài gắn sai: 3 bài SPF50, 4 bài "Top N mẫu".
- Mất 2 bài đang đúng: "So sánh Sony ZV-1 II vs ZV-1F", "Top 10 mẫu gối mát mùa hè" → mồ côi. Thêm 1 bài sai: "Canon EOS R3" → "Canon EOS R50 V". Thêm 1 bài đúng: "Mua nệm Kim Cương".
- Số bài gắn được không tăng: lỗi từ đặc trưng (mục 19.1) vẫn là nguyên nhân chính của bài mồ côi.
- Khóa cache `tmap-25`, `can-9`.

## 22. Tích chọn và tự phân nhóm (22/12/2026, người dùng: "Cái nào khó thì để người dùng họ tích tự phân nhóm theo ý họ")
- Tab Bản đồ, thẻ "Tự phân nhóm bài viết" thay hai khung "chưa gắn được" và "chưa rõ". Bài trong chi tiết chủ đề cũng tích được để chuyển nhóm.
- Đích: chủ đề Core có sẵn, "Không thuộc chủ đề nào", hoặc **nhóm tự đặt** (lưu `topic = "g:Tên"`, tối đa 60 ký tự, bỏ ký tự HTML, không phân biệt hoa thường khi trùng tên).
- Nhóm tự đặt không có trang Core: bài không vào cụm nào, không tính mồ côi / chưa rõ, tính vào phần đã gắn của độ gom cụm. Độ đúng và gợi ý trọng số (13.3, 13.4) coi như không thuộc Core nào.
- Dùng chung chỗ lưu với kết luận từng bài (13.1): kèm kết quả máy lúc sửa, không bị ghi đè khi phân tích lại, nằm trong sao lưu và đồng bộ. "Trả về máy" xóa kết luận chủ đề, giữ ý định.
- "Gần nhất theo máy" = chủ đề điểm cao nhất của máy; chỉ để tham khảo, bấm vào thì tích bài và điền chủ đề, chưa lưu.
- Sau khi xếp, bản đồ cũ vẫn hiển thị trong lúc phân tích lại. Khóa cache `tmap-26`.

## 23. Một kết quả cho cả app và 7 sửa đi kèm (22/12/2026, người dùng: "Sửa cả 8")
Khóa cache `tmap-27`. Thay phần chọn chủ đề của 11.3 và phần "sai nhánh" của 11.5.
- **23.1 Một kết quả.** Chủ đề của bài = trang Core mà bản đồ gắn bài vào (`place`). Bộ chấm nội dung (13.4) không tự chọn chủ đề nữa, chỉ dùng cho gợi ý (`pt.hint`), bằng chứng và cảnh báo sai nhánh. Bài cùng mã model với sản phẩm → chủ đề là sản phẩm đó (trước đây ghi danh mục cha). "Cần xem xét" = bài khớp nhiều chủ đề (`close`) + bài chưa khớp (`low`). Bài khớp nhiều chủ đề không có nút "Đúng".
- Gợi ý: tiêu đề phải có từ chủ đề chính và ≥ 50% từ riêng của trang Core; bỏ trang phụ tùng và Core chung; không đạt → "Không có gợi ý".
- **23.2 Tên chủ đề phụ:** cụm dài nhất có trong ≥ 60% tiêu đề, ngắt ở câu bán hàng và từ chỉ nơi chốn, không cắt đôi từ ghép. Không có cụm đủ nghĩa → không hiện; trùng tên và ý định → gộp.
- **23.3 Core chung:** ≥ 5 Core khác chứa đủ từ riêng của nó và ≥ 60% trong số đó lấy từ khác làm chủ đề chính → bài phải có nguyên cụm tên ("máy xây dựng"). "Miễn phí vận chuyển / giao hàng" là câu bán hàng, bỏ khỏi bộ từ.
- **23.4 Thuê / bán:** Core thắng khác loại với bài → chuyển sang Core đúng loại nếu cùng từ riêng đầu tiên, điểm ≥ 60%, thiếu tối đa 1 từ riêng, không phải trang phụ tùng; nhiều trang ngang nhau hoặc không có → giữ. "250K/ngày" tính là thuê. Bài nói cả thuê và mua/bán → giữ.
- **23.5 Đối thủ** dùng chung quy tắc, kết luận tay, từ đồng nghĩa, trọng số của bạn.
- **23.6** Kết luận tay trỏ tới trang Core không còn → bài quay lại "Cần phân nhóm" kèm ghi chú; kết luận cũ vẫn giữ.
- **23.7** Từ đồng nghĩa (14.1) nay tác động tới bản đồ (trước chỉ tới bộ chấm nội dung).
- Đo 2.393 trang: trùng chủ đề hai nơi 43/233 → 220/220; cần xem xét 364 → 182; gắn/chưa rõ/chưa khớp 229/35/138 → 220/33/149; Core "Cho thuê máy xây dựng" 25 → 9 bài; cảnh báo sai nhánh 18 → 0. 5 ngành khác: không bài nào đổi chỗ.
- Giới hạn: khoảng 94 bài không nói "thuê" vẫn ở trang cho thuê vì website không có trang bán cùng tên máy (đa số "Cung cấp máy cắt uốn thép": trang bán chỉ dùng chữ "sắt"). Khai báo đồng nghĩa hoặc tự phân nhóm.
