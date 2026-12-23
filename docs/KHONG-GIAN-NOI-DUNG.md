# Không gian Nội dung (Content Studio) — thiết kế đợt 1 (15/12/2026, đã làm bản 20261215hu)

## Ý tưởng
Một **không gian riêng**, tách khỏi phần phân tích (Tổng quan, Audit…). Chuyển qua lại bằng nút chuyển ở đầu thanh bên:
`[ Phân tích | Nội dung ]`. Khi ở "Nội dung", thanh bên chỉ còn các mục của không gian này; dữ liệu dự án (GSC, Topical Map, Entity) vẫn dùng chung.

AI không gắn trực tiếp: app **tạo lệnh** → người dùng sao chép, dán vào AI bất kỳ (Claude gói Max, ChatGPT…) → dán kết quả về app để chấm và lưu.

## Thanh bên khi ở không gian Nội dung
| Mục | Đợt |
|---|---|
| Bảng bài viết | 1 |
| Tạo lệnh AI | 1 |
| Mẫu lệnh & giọng văn | 1 |
| Backlinks | 2 (đã làm 20261215ib) |
| Lịch & chỉ tiêu | 2 |

## 1. Bảng bài viết
- 4 cột trạng thái: Ý tưởng · Đang viết · Chờ duyệt · Đã đăng. Kéo thả thẻ giữa các cột.
- Thẻ bài: tiêu đề, từ khóa chính, hạn, điểm bảng kiểm (x/8).
- Mở bài (ngăn bên phải): từ khóa chính/phụ, URL đích (khi đã đăng), ghi chú, nội dung (ô dán kết quả AI), bảng kiểm, nút "Tạo lệnh AI".
- Gợi ý ý tưởng: truy vấn vị trí 8–30 nhiều lượt hiển thị, chưa có bài trên bảng (tối đa 12). Chủ đề thiếu của Topical Map: để đợt 2.
- Đã đăng + có URL → theo dõi clicks/vị trí từ GSC như các trang khác.

## 2. Tạo lệnh AI (4 việc đợt 1)
| Việc | Dữ liệu tự ghép vào lệnh |
|---|---|
| Viết bài mới | từ khóa chính/phụ, truy vấn liên quan (GSC), dàn ý (nếu có), thương hiệu (Entity), giọng văn, liên kết nội bộ nên chèn, độ dài |
| Dàn ý | từ khóa, truy vấn cùng nhóm, đối thủ (nếu có), cấu trúc H2/H3 mong muốn |
| Title & mô tả | từ khóa, title/mô tả hiện tại, CTR hiện tại, giới hạn độ dài |
| Bài đăng backlink | URL đích, anchor, loại nơi đăng (guest post, web 2.0, mạng xã hội), độ dài, quy tắc không spam |

- Ô "Liên kết nội bộ thêm" (lưu theo bài, mỗi dòng `anchor | đường dẫn`): đứng trước gợi ý tự động từ Crawled Pages, bỏ trùng theo đường dẫn.
- Nút "Sao chép lệnh"; lệnh > 30.000 ký tự (trước 23/12/2026: 12.000) thì chia phần có đánh số.
- Ô "Dán kết quả" → chấm bảng kiểm → "Lưu vào bài".
- Lệnh không bao giờ chứa key, email, token.

## 2b. Loại trang, cấu trúc khối, E-E-A-T, AI chấm bài (15/12/2026)
- Mỗi bài có **loại trang**: Bài viết / hướng dẫn · Trang sản phẩm · Trang danh mục · Trang dịch vụ / địa phương (`GEO.Content.TYPES`). Yêu cầu riêng của loại được đưa vào lệnh qua biến `{{loai_trang}}`, `{{yeu_cau_loai}}`.
- Mọi lệnh Viết bài và Dàn ý kèm `{{yeu_cau_khoi}}` (mỗi H2 là một khối tự đủ nghĩa, 120–300 chữ, phục vụ ít nhất một truy vấn) và `{{eeat}}` (chừa chỗ [KINH NGHIỆM], khối tác giả, dẫn nguồn, không cam kết tuyệt đối).
- Việc mới **AI chấm bài**: lệnh kèm nội dung bài (`{{bai_viet}}`), yêu cầu AI trả (bản đầu 4 phần, nay 5 phần, xem dòng Bổ sung): chấm từng khối /10, yêu cầu loại trang Đạt/Chưa, E-E-A-T 4 dòng /10, 5 việc sửa và viết lại khối yếu nhất.
- **Bổ sung 23/12/2026** (theo Search Quality Rater Guidelines của Google, 10/12/2026): AI chấm bài trả **5 phần**. Phần E-E-A-T xếp **Trust lên đầu**; Trust dưới 5 thì ba điểm kia không bù được. Phần mới "Dấu hiệu chất lượng thấp": mở bài lan man, tiêu đề phóng đại, tác giả hoặc trải nghiệm bịa, ngày giả hoặc thông tin cũ, viết lại nguồn khác không thêm giá trị, truy vấn nhiều ý trả lời thiếu ý. Mỗi dấu hiệu ghi Có / Không / Không rõ kèm câu trích; thiếu căn cứ thì ghi Không rõ. Đây là chuẩn tham khảo, không phải điểm xếp hạng.
- Việc chấm chi tiết giao cho AI; app chỉ giữ bảng kiểm 8 mục kỹ thuật.
- Lưu ý: ai đã sửa mẫu lệnh riêng thì mẫu đó không tự có các biến mới; bấm Khôi phục mặc định để lấy.
- Bộ lọc riêng tư chỉ ẩn chuỗi liền 32+ ký tự có cả chữ và số (token), không ẩn đường dẫn có gạch nối.

## 2c. Chống lỗi văn AI (15/12/2026)
- **Định dạng trả về**: Markdown hoặc HTML (dán thẳng lên web), biến `{{dinh_dang}}`. HTML: không bọc khối code, không sót Markdown, không thẻ rỗng/`<br>` liên tiếp/chú thích, nháy thẳng trong thuộc tính và JSON-LD.
- Lệnh Viết bài và Backlink kèm `{{chong_loi_ai}}`: cấm cụm sáo rỗng (danh sách mặc định + Từ cấm ở Giọng văn), tiết chế dấu ! và —, không câu chào/lời chúc chatbot, Unicode dựng sẵn không lỗi mã hóa, 100% tiếng Việt.
- Khi dán kết quả, app dò 9 lỗi (`GEO.Content.aiIssues`): sáo rỗng · dấu câu · sót Markdown trong HTML · thẻ rác · câu chatbot · lỗi mã hóa (Ã, Ä‘, á», �) · chữ Trung/Nhật/Hàn/Nga/Thái/Ả Rập. Hiện thành bảng thứ hai ''Lỗi văn AI hay mắc · x/7''.

## 3. Bảng kiểm bài viết (8 mục)
Title 30–60 ký tự có từ khóa · Mô tả 120–160 ký tự · Có đúng 1 H1 · Có ≥ 2 H2 · Từ khóa chính xuất hiện trong 100 chữ đầu · Số chữ ≥ mục tiêu · Có ≥ 2 liên kết nội bộ · Không có câu bị lặp nguyên văn.
Nhận Markdown hoặc HTML.

## 4. Mẫu lệnh & giọng văn
- Mỗi việc có mẫu mặc định; người dùng sửa và lưu (biến dạng `{{tu_khoa}}`, `{{thuong_hieu}}`, `{{giong_van}}`…). Có nút "Khôi phục mặc định".
- Giọng văn: xưng hô, phong cách, từ nên dùng, từ cấm.

## 5. Backlinks (15/12/2026)
- Mục `cs_links` trong không gian Nội dung. Trên cùng: 4 thẻ số (Tổng link + số trang đích, Đã lên + %, Bị gỡ, Chi phí tháng này + tổng) và thẻ **Tỉ lệ anchor** (thanh màu + 6 loại).
- Loại anchor (`GEO.Content.anchorType`): Thương hiệu (chứa tên thương hiệu) · URL (kể cả tên miền trần) · Chung chung (xem thêm, tại đây…) · Đúng từ khóa (trùng từ khóa của bài trên bảng hoặc 50 truy vấn GSC nhiều clicks nhất) · Một phần từ khóa (có ≥ 2 chữ của từ khóa) · Khác.
- Cảnh báo (từ 10 link chưa bị gỡ): Đúng từ khóa > 30%; Thương hiệu + URL < 30%.
- **Link đã đặt**: bảng Nguồn · Anchor → trang đích · Loại anchor · Rel · Ngày · Chi phí · Trạng thái (Dự kiến / Đã gửi / Đã lên / Bị gỡ); lọc theo trạng thái, tìm kiếm; Sửa; **Lệnh AI** mở Tạo lệnh AI việc Backlink, điền sẵn trang đích, anchor, nơi đăng.
- **Kho nguồn**: tên miền, loại, chỉ số (DR, traffic… nhập tay), giá, liên hệ, ghi chú, số link đã dùng; nút **Đặt link** mở form link điền sẵn nguồn, loại, giá.
- **Dán từ Excel** (`parseLinks`): nhận tab (Excel/Sheets) hoặc CSV; cột theo tiêu đề (Nguồn, Link bài, Trang đích, Anchor, Rel, Ngày, Chi phí, Trạng thái, Loại, Ghi chú) hoặc thứ tự mặc định khi không có tiêu đề; đổi ngày dd/mm/yyyy, giá `1.500.000 đ`, trạng thái chữ tự do; bỏ dòng thiếu URL và link trùng (URL bài + trang đích). Có Xem trước.
- **Tự kiểm tra link** (20261215ic): nút Kiểm tra link và tùy chọn tự chạy mỗi 3/7/14/30 ngày khi app đang mở (10 giây sau khi mở, xét lại mỗi giờ). Tải bài nguồn qua tiện ích GEO Helper hoặc máy quét Cloudflare (cùng nguồn tải trang của Kiểm tra web), 2 trang cùng lúc; bỏ link Dự kiến. `linkCheck` tìm thẻ <a> trỏ về trang đích (bỏ http/https, www, dấu / cuối, ? #), đọc rel và anchor, phát hiện meta robots noindex. `linkNext`: thấy link → Đã lên (cập nhật rel); đang Đã lên mà trang 200 không còn link hoặc 404/410 → Bị gỡ; lỗi mạng giữ nguyên. Kết quả lưu ở `link.chk`, cột Kiểm tra. Dự án mẫu không chạy.
- Lịch và chỉ tiêu: đã làm (mục 6a). Chưa làm: kiểm tra index của trang nguồn trên Google.

## 6. Nâng cấp đợt 3 (16/12/2026, đã duyệt, làm bản 20261216we)

Khác thiết kế ban đầu khi làm:
- Theo dõi bài dùng số liệu trang **90 ngày gần nhất so 90 ngày liền trước** (`snap.decay`, cùng nguồn "Bài đang tụt") vì GSC chưa lưu số liệu theo trang cho 28 ngày. Ngưỡng giữ: giảm ≥ 30%, kỳ trước ≥ 20 clicks. Hàm `postTrend`, `topQueries` (bảng truy vấn × trang).
- Việc mới **Làm mới bài** (`refresh`) trong Tạo lệnh AI; biến `{{xu_huong}}`, `{{truy_van_bai}}`.
- Ý tưởng Topical Map: lấy `gaps` có `kind = "page"`; khoảng trống không có chủ đề con nên chưa điền từ khóa phụ. Hàm `ideas` (xen kẽ GSC / Topical Map, tối đa 12).
- Lịch: `calMonth`, `postDate`, `goalStats`; chỉ tiêu ở `content.goals.posts`; `published_at` ghi khi bài chuyển sang Đã đăng.
- Xem trước: `preview` (Markdown → HTML đơn giản, HTML lọc script/iframe/thuộc tính on…/javascript:). Trạng thái ẩn/hiện xem trước nhớ ở `geo-ui-cspv`.
- Ngoài phạm vi Nội dung: chế độ thời gian biểu đồ (Theo ngày/tuần/tháng, khoảng ngày, Gộp theo, Phiên/Người dùng) nhớ qua F5 ở `geo-ui-chart`.

### 6a. Lịch & chỉ tiêu (mục menu mới `cs_cal`, đã có trong kế hoạch)
- Trên cùng: 4 thẻ số — Chỉ tiêu tháng (đã đăng/chỉ tiêu + %), Sắp đến hạn 7 ngày, Trễ hạn, Chưa đặt hạn.
- Giữa: lịch tháng 7 cột (T2–CN); mỗi ô ngày liệt kê tiêu đề bài theo `due` (bài Đã đăng lấy ngày đăng), chữ màu theo trạng thái. Kéo thẻ sang ngày khác = đổi hạn. Nút ‹ tháng ›.
- Chỉ tiêu: nhập số bài/tháng (và tùy chọn số backlink/tháng), lưu ở `content.goals`.
- Bài mới chuyển Đã đăng → tự ghi `published_at` (trước đây không có; bài cũ không có ngày thì xếp theo `updated_at` và ghi "ước tính").

### 6b. Ý tưởng từ Topical Map
- Khối "Gợi ý ý tưởng" trên Bảng bài viết thêm nguồn thứ hai: chủ đề trong Topical Map **chưa có trang** khớp và **chưa có bài** trên bảng (so theo từ khóa chuẩn hóa).
- Mỗi gợi ý ghi nguồn (GSC / Topical Map) và cụm cha; tối đa 12, xen kẽ 2 nguồn. Chưa có Topical Map → ghi "Chưa đủ dữ liệu", không ẩn khối.
- Bấm "+ Thêm" → tạo thẻ Ý tưởng, điền sẵn từ khóa chính, từ khóa phụ = chủ đề con.

### 6c. Theo dõi bài đã đăng
- Thẻ bài Đã đăng có URL: thêm 1 dòng `clicks · vị trí TB` 28 ngày gần nhất so 28 ngày trước (mũi tên chữ màu, không nền).
- Ngăn bài: bảng 5 truy vấn hàng đầu của URL đó.
- Cờ "Cần làm mới" khi clicks giảm ≥ 30% **và** kỳ trước ≥ 20 clicks; bấm → mở Tạo lệnh AI việc mới "Viết lại / làm mới" (điền nội dung cũ + truy vấn đang mất).
- Thiếu GSC hoặc URL chưa có số liệu → "Chưa đủ dữ liệu" (không tính 0). Bài đăng < 28 ngày → "Mới đăng".

### 6d. Trình soạn thảo trong ngăn bài
- Ô Nội dung chia 2 nửa: soạn | xem trước (tự nhận Markdown/HTML); nút ẩn/hiện xem trước.
- Dòng trạng thái dưới ô: số chữ / mục tiêu · số H2 · số link nội bộ · bảng kiểm x/8 — tính lại 0,5 giây sau khi ngừng gõ.
- Bảng kiểm và "Lỗi văn AI x/9" chạy trực tiếp, không cần bấm chấm.
- Xem trước chỉ hiển thị, lọc bỏ `<script>`, sự kiện `on*`, `iframe`.

### Ngưỡng cần người dùng xác nhận
| Ngưỡng | Đề xuất |
|---|---|
| Giảm clicks để báo "Cần làm mới" | ≥ 30%, kỳ trước ≥ 20 clicks |
| Kỳ so sánh | 28 ngày |
| Số gợi ý ý tưởng | 12 (6 GSC + 6 Topical Map) |

## Dữ liệu (IndexedDB, theo dự án)
- `app_meta.content` = { posts[], templates{}, voice{}, links[], sources[] }; mỗi bài: id, title, kw, kw2[], status, due, url, body, notes, score, created_at, updated_at.
- Dự án mẫu: chỉ giữ trong phiên, không lưu.
- Đi kèm sao lưu/khôi phục (khóa `content` trong SETTINGS_KEYS của src/backup.js). Không tự xóa; xóa bài chỉ khi người dùng bấm Xóa và xác nhận.

## Kiểm thử (seo-tests mục 16)
Ghép biến vào mẫu; chia lệnh dài; bảng kiểm 8 mục với bài mẫu Markdown/HTML; lệnh không chứa chuỗi giống key/email.

### Chấm điểm: hiện rõ lỗi (người dùng yêu cầu 23/12/2026)
- Mục chưa đạt của cả hai bảng gom lên đầu, dưới tiêu đề "Cần sửa · N". Mỗi lỗi có: **sai gì** (`bad`, câu nói thẳng lỗi, không dùng câu dạng "Không có…"), **cách sửa** (`fix`), **ở đâu** (`at`: số dòng + đoạn chữ, chỗ sai tô chữ đỏ).
- Bấm vào một chỗ → con trỏ nhảy tới và bôi chọn đúng đoạn trong ô nội dung. Bài đã đổi sau khi chấm → tìm lại đoạn gần nhất; không còn thì báo chấm lại.
- Mỗi lỗi hiện tối đa 5 chỗ, còn lại ghi "Còn N chỗ khác".
- Mục đã đạt nằm ở hai bảng bên dưới như cũ. Cách tính đạt/chưa và điểm x/8, x/7 không đổi.
- Bài trống → "Chưa đủ dữ liệu", không liệt kê 8 lỗi.
- Thêm 2 lỗi (23/12/2026), tổng 9:
  - `glink`: link bị bọc qua Google (`google.*/search?q=` hoặc `google.*/url?q=`) mà phần sau là đường dẫn hoặc URL; hiện kèm link đúng (đường dẫn ngắn ghép tên miền dự án). Link tìm kiếm Google bình thường không tính.
  - `hole`: chỗ trống chưa điền `[CẦN BỔ SUNG…]`, `[KINH NGHIỆM…]`, `[ẢNH…]`.
