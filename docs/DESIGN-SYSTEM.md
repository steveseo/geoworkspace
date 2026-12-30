# Design System — GEO Workspace (Xanh đậm · 2 không gian)

- 15/12/2026: người dùng chốt phong cách xanh đậm, theo ảnh tham khảo dashboard. Mẫu: `mau-thu/huong-5-xanh-dam.html`.
- Chỉ đổi giao diện. Chức năng, thuật toán và dữ liệu giữ nguyên.
- Bản Kiểu 2, Hướng 2 trước đó: xem HANDOFF.md.

## 0. Nguyên tắc kiến trúc

- **Audit = Source of Insight**: phát hiện vấn đề, bằng chứng và cơ hội.
- **Operations = Source of Execution**: việc cần làm, trạng thái, người làm, hạn và kết quả.
- Hai không gian dùng chung dữ liệu nền, chỉ khác nhiệm vụ và cách hiển thị.
- Không trộn hai loại dữ liệu:
  - Phát hiện chỉ nằm ở kho phân tích.
  - Việc chỉ nằm ở `issues`, có trường nguồn trỏ về phát hiện.
- Không bắt người dùng nhập lại dữ liệu: tạo việc từ phát hiện phải lấy sẵn thông tin.
- Chưa mở không gian thứ ba.

## 1. Màu

| Vai trò | Màu |
|---|---|
| Menu trái | Nền chuyển `#0E2A1F` → `#103A2A`, chữ `#CFE0D6`, tên nhóm `#6F8E7E` |
| Mục menu đang chọn | Nền `#22B26B`, chữ trắng |
| Màu chính (nút, link) | `#1A8F55`; đậm `#1A6B45` |
| Nền trang | `#F3F6F4` |
| Thẻ | Trắng, bo 16px, bóng nhẹ `0 1px 2px` + `0 6px 18px` rgba(16,40,30,.05), không viền |
| Ô biểu tượng | Xanh lá `#E3F6EC`/`#1A8F55` · xanh dương `#E6EEFD`/`#3866D6` · tím `#F0E9FD`/`#7B4FD6` · cam `#FDF0E1`/`#D9822B` · đỏ `#FDECEC`/`#C24A3B` |
| Mức Cao / Trung bình / Thấp | `#C24A3B` / `#B4690E` / `#1A8F55`, chỉ là chữ màu |

## 2. Chữ, nhãn, icon

- Độ đậm: 400, 500 và 600. Riêng số to dùng 700.
- Cỡ chữ thường từ 11 đến 15px. Ngoại lệ:
  - Lời chào: 28px.
  - Số trong ô số liệu: 28px.
  - Số GEO Score: 30px.
- Nhãn trạng thái và mức: chỉ chữ màu, không viền, không nền.
  - Ô biểu tượng có nền nhạt, nhưng đó là icon, không phải nhãn.
- **Không dùng emoji.** Mọi biểu tượng là icon SVG nét: dày 1.8, đầu tròn, cỡ 18px trong menu, 22px trong ô số.

## 3. Hai không gian và menu trái

- Đầu menu có công tắc 2 dòng: **Audit Workspace** và **Operations Workspace**.
  - Là `<button>`, không dùng link.
  - Nhớ lựa chọn theo từng dự án, mặc định Audit.
- Giá trị cũ còn lưu trong máy:
  - `seo` và `geo` đều hiểu là `audit`.
  - Còn lại hiểu là `audit`, trừ khi là `ops`.
- Bản dùng thử: chỉ có Audit, ẩn công tắc.

| Không gian | Nhóm | Mục |
|---|---|---|
| Cả hai | (không nhóm) | Tổng quan |
| Audit | Website Audit | Audit website, Technical SEO, Crawled Pages, Internal Links |
| Audit | Keyword & Content | Keyword Research, Topical Map, Cannibalization |
| Audit | AI & Brand | AI Visibility, Entity & Brand, Competitors |
| Operations | Thực thi | Action Plan, Cơ hội SEO |
| Operations | Đo lường | Web Analytics, Báo cáo |

- Mở một mục thuộc không gian kia (qua link, tìm nhanh hoặc gõ địa chỉ): tự chuyển không gian và báo nhỏ "Đã chuyển sang Operations Workspace".
- Bấm công tắc khi mục đang mở không có ở không gian mới: về Tổng quan.
- Tiêu đề trang Tổng quan đổi theo không gian: "Tổng quan Audit" hoặc "Tổng quan Operations". Đợt này hai trang dùng chung nội dung, sẽ tách sau.
- Chưa làm, cần duyệt tài liệu riêng:
  - Technical SEO thành màn riêng.
  - SEO Opportunities tổng hợp từ 5 nguồn.

## 4. Việc làm hôm nay

- Tối đa 3 việc chưa xong.
  - Việc có `mode` khớp không gian đang chọn thì hiện.
  - Việc không có `mode`, hoặc `mode` là giá trị cũ (`seo`, `geo`, `both`), hiện ở cả hai không gian.
- Thứ tự:
  1. Ưu tiên P1 → P3.
  2. Ảnh hưởng High → Low.
  3. Hạn sớm trước; việc không có hạn xếp sau.
  4. Tên.
- Hạn: đọc trường `due` hoặc `due_date`, hiện dạng dd/mm.
- Mỗi dòng có icon nguồn. Bấm dòng mở việc (`data-issue`).
- Logic nằm ở `GEO.Modes.todayJobs`.

## 5. Khung

| Thành phần | Quy định |
|---|---|
| Thanh trên cùng | Trong suốt trên nền trang. Gồm ô tìm (trắng, bo 12px), chip dự án, trạng thái lưu |
| Thẻ, ô số liệu | Như mục 1. Đường kẻ bên trong `#EEF2F0` |
| Nút chính | Nền `#1A8F55`, chữ trắng, bo 10px |
| Nút phụ | Nền `#F3FBF7`, viền `#D7EDE1`, chữ `#1A6B45` |

### Tổng quan

| Hàng | Nội dung |
|---|---|
| 1 | 4 ô số. GEO Score là **vòng tròn** (số / 100, mức, thay đổi). Organic Search, Valid URL, Trang lỗi gồm ô icon, số và dòng phụ |
| 2 | Một hàng 3 thẻ cao bằng nhau: Việc làm hôm nay (rộng hơn), Cần chú ý, Data Confidence. Dưới 1280px: Việc làm hôm nay một hàng riêng |
| 3 | Hết chiều ngang: Hiệu suất, dữ liệu web, AI Visibility, Trợ lý vận hành |

- Dưới 1180px: một cột.
- Dưới 1280px: 4 ô số xếp thành 2 × 2.

## 6. Kiểm tra trước khi báo xong

- Kiểm tra ở 1440×900 và 1024×768:
  - Không tràn ngang.
  - Menu trái không có thanh cuộn.
  - Cột bảng thẳng hàng.
  - Không còn emoji.

## 7. Cập nhật 15/12/2026 (chiều)

- Icon: bộ hai lớp trong `NI` (`src/app.js`), gồm nét 1.7, mảng tô nhạt `.f` và chấm nhấn `.d`.
  - Mỗi mục menu có một hình riêng. Hai công tắc không gian cũng có hình riêng.
  - Ô số dùng hình riêng: Organic là kính lúp có đường tăng, Valid URL là quả cầu có dấu tích, Trang lỗi là trang có dấu ✕.
  - Mẫu: `mau-thu/bo-icon.html`.
- Tổng quan tách theo không gian:
  - **Audit**: 4 ô số → Cần chú ý và Data Confidence → AI Visibility.
  - **Operations**: 4 ô số → Việc làm hôm nay và Trợ lý vận hành (không có Trợ lý vận hành thì hiện Cần chú ý) → Hiệu suất và dữ liệu web.
- Thanh trên:
  - Bên trái là ô tìm kiếm rộng.
  - Bên phải là chip dự án, chế độ tập trung, trạng thái lưu.
  - Tiêu đề trang bỏ khỏi thanh trên, chuyển vào nội dung (`.ph2`): chữ 28px, dòng phụ 15px. Dòng phụ ghi "không gian · nhóm" hoặc mô tả của Tổng quan.
## 8. Gộp về một không gian (15/12/2026, theo yêu cầu người dùng)

- Bỏ công tắc Audit / Operations. Menu hiện đủ mọi mục, nhóm theo thứ tự: Website Audit → Keyword & Content → AI & Brand → Thực thi → Đo lường.
- Mục 3 và mục 7 phần "tách Tổng quan" không còn áp dụng. Bảng mục và nhóm trong `src/modes.js` vẫn giữ để dùng làm nhóm menu.
- Tổng quan là một trang, thứ tự:
  1. 4 ô số.
  2. Một hàng: Việc làm hôm nay, Cần chú ý, Data Confidence.
  3. Hết chiều ngang: Hiệu suất, dữ liệu web, AI Visibility, Trợ lý vận hành.
- Việc làm hôm nay lấy mọi việc chưa xong, không lọc theo không gian: `todayJobs(issues, "all")`.
- Giữ nguyên: bộ icon, thanh trên, tiêu đề trang to. Dòng phụ dưới tiêu đề chỉ ghi tên nhóm.
## 10. Bản chính thức GEOXSPACE (15/12/2026, theo mẫu B "Command center")

### 10.1 Chuẩn chung (mọi trang)
| Thứ | Giá trị |
|---|---|
| Cỡ chữ | 12 (phụ) · 13 (thân, bảng) · 14 (nhãn mạnh) · 16 (tiêu đề thẻ) · 20 (số phụ) · 28 (số chính, tiêu đề trang) |
| Khoảng cách | 8 · 16 · 24 · 32. Lề trang 32, khe giữa thẻ 16–20, đệm thẻ 20 |
| Bo góc | 10 (nút, ô nhập, nhóm nút) · 16 (thẻ) |
| Màu | chính #2F6BFF, phụ #22C3F3, tím #7C4DFF; nền #F4F6FB; thanh bên #0B1530. Đạt/cảnh báo/lỗi giữ xanh lá/cam/đỏ |
| Tiêu đề thẻ | 16px đậm, icon 18px màu chính bên trái, liên kết "… →" bên phải 13px |
| Thẻ số | ô icon 40px + nhãn 13px, số 28px, dòng phụ 12px; không dùng kiểu "nhãn + số" trơn |
| Nhóm nút chọn | nút đang chọn: nền trắng, chữ màu chính, bóng nhẹ |
| Nhãn | chỉ chữ màu, không viền, không nền |

### 10.2 Thanh bên (theo quy trình làm việc)
Tổng quan → **Đo lường** (Web Analytics, AI Visibility) → **Kiểm tra** (Audit website, Technical SEO, Crawled Pages, Internal Links) → **Nội dung** (Keyword Research, Topical Map, Cannibalization, Cơ hội SEO) → **Thương hiệu** (Entity & Brand, Competitors) → **Thực thi** (Action Plan, Báo cáo). Tên nhóm nhỏ, chữ hoa, mờ.

### 10.3 Tổng quan (mẫu B)
- Cột trái 320px: GEO Score (vòng + điểm từng nhóm tiêu chí), Ưu tiên hôm nay (tối đa 4 việc chưa xong, theo todayJobs), Trạng thái audit (Đạt · Một phần · Không đạt · Chưa chấm), AI Insight, Thao tác nhanh.
- Cột phải: dải Google Analytics (Sessions, Users, Lượt xem, Key Events, so với kỳ trước) → 4 thẻ GSC (Traffic tự nhiên, Lượt hiển thị, CTR, Vị trí TB) → Hiệu suất → Từ khóa sắp lên top + Nguồn truy cập → Nhận định từ dữ liệu + AI Search → khối dữ liệu web (thiết bị, quốc gia, trang đích, truy vấn) → AI Visibility.
- Chỉ dùng số thật; chưa có nguồn thì ô ghi "Cần kết nối …". Không gắn Cần chú ý, Data Confidence. (Ưu tiên hôm nay: người dùng đồng ý gắn 15/12/2026.)
- ≤1280px: cột trái xuống dưới thành lưới 2 cột; 4 thẻ GSC thành 2×2.
### 10.4 Bộ màu và nền tối (15/12/2026)
- Chỉ còn bộ GEOXSPACE (sáng + tối); bộ cũ tự chuyển về GEOXSPACE khi mở app. Tùy chỉnh chỉ hiện một ô màu.
- Nền tối dùng cùng bố cục với nền sáng, chỉ đổi màu: nền #0B1120, thẻ #131B2E, ô phụ #1A2440, chữ #E6ECF8, chữ phụ #93A0BD.
- Nền sáng tươi hơn: nền #F3F6FF có quầng sáng xanh nhẹ; thanh bên chuyển màu #14287A → #0B1640; mục chọn chuyển màu xanh → tím.
- Tổng quan: phần trên hai cột kết thúc cùng hàng; Nhận định, Top Channels, dữ liệu web, AI Visibility chạy hết chiều ngang.
- Cơ hội SEO thuộc nhóm Nội dung.

## Gọn giao diện (16/12/2026)
- Bỏ nút chuông 'Việc cần làm' trên thanh đầu (chỉ mở Action Plan, trùng menu).
- Bỏ khối Quick Actions ở Tổng quan (4 nút trùng menu).
- Đổi tên 'Trợ lý vận hành' thành **Tự động hóa** (tránh trùng với Trợ lý Geno). Bỏ thẻ ở Tổng quan; trạng thái, nút 'Chạy tất cả ngay' và 'Mục cần bạn xem' chuyển vào ngăn Tự động hóa (nút trên thanh đầu). Nút trên thanh đầu có chấm báo khi có mục cần xem.

## Thanh bên thu gọn (18/12/2026)
- Công tắc 'Phân tích / Nội dung' khi thu gọn: 2 nút icon xếp dọc (Phân tích = biểu đồ, Nội dung = tài liệu), có tooltip tên; khi mở rộng giữ chữ như cũ.
- Thu gọn: không vạch ngăn giữa các nhóm (chỉ khoảng trống 10px), không thanh cuộn ngang, thanh cuộn dọc ẩn (vẫn cuộn bằng chuột).

## Biểu đồ đường (18/12/2026)
- Trục dọc 5 mốc (0, ¼, ½, ¾, đỉnh); đỉnh làm tròn lên số đẹp (bước 1/2/2,5/5 × 10^n) để mốc là số tròn; ≥ 10.000 ghi dạng 'k'.
- Trục ngang tối đa 8 mốc ngày đặt đúng vị trí điểm dữ liệu, có đường dóng dọc mờ tại mỗi mốc; chỉ khi khung biểu đồ ≤ 420px mới ẩn mốc xen kẽ (luôn giữ mốc cuối).
- Mốc ngày ghi gọn dd/mm; thêm /yy chỉ ở mốc đầu tiên của năm mới (rê chuột xem ngày đủ).
- Cập nhật 18/12/2026 theo mẫu Search Console: tên trục ở đầu mỗi trục (trái = đường chính, phải = đường phụ); 2 đường liền (xanh #4285F4, tím #5E35B1), không tô nền; số ≥ 1.000 ghi 'N' (4,5 N), ≥ 1 triệu ghi 'Tr'; ngày d/m/yy; tối đa 14 mốc, khung ≤ 900px còn mốc xen kẽ, ≤ 420px còn 1/4; đường đáy xám đậm. Mốc áp chót ẩn để không sát mốc cuối.

## Bớt cảm giác 'AI làm' (18/12/2026)
- **Màu:** bỏ đỏ–vàng–xanh. Tốt = màu chính #2F6BFF; trung bình = xám #64748B; chỉ đỏ cho việc cần xử lý (Không đạt, tụt, Làm ngay). Màu phân loại (kênh, loại anchor) giữ nguyên.
- **Khối kết luận tiêu chí:** 2 dòng (số liệu · tác động; Cần làm). 'Nghĩa là gì' và 'Kiểm tra bằng' gập trong 'Vì sao quan trọng'. Nhãn ưu tiên chỉ chữ màu.
- **Icon:** chỉ giữ ở menu bên, icon trạng thái trong bảng, ký hiệu cách kiểm tra, ô tìm kiếm, minh họa trống. Bỏ icon ở tiêu đề thẻ, ô số liệu, nút có chữ, ghi chú.

## Bảng Action Plan (18/12/2026)
- Cột cố định: Thứ tự 48, Nguồn 104, Ưu tiên 72, Ảnh hưởng 84, Trạng thái 104, Phụ trách 96, Hạn 112; cột Việc nhận phần còn lại. Màn ≤ 1100px ẩn Ảnh hưởng và Phụ trách.

## Thẻ số liệu Tổng quan không icon (18/12/2026)
- Nhãn sát lề trái, nguồn (GA4/GSC) chữ nhỏ bên phải; số + so sánh cùng hàng (xuống dòng khi hẹp); đường xu hướng; dòng chân: số đếm 'TB …/ngày' (rê chuột xem cao nhất), CTR 'Cao nhất …%' (ngày ≥ 20 lượt hiển thị), vị trí 'Tốt nhất …'.

## Rà bố trí 22/12/2026 (người dùng: "Sửa cả 4")

- **Bảng tiêu chí Audit**: cột Mức 132 px, Trạng thái 86 px, Bằng chứng 84 px (trước 150/130/96) → cột Tiêu chí rộng thêm ~74 px; ở 1280 tên tiêu chí không còn gãy giữa chữ (bỏ `overflow-wrap:anywhere`, chỉ xuống dòng giữa các từ).
- **Bảng Action Plan**: cột "Thứ tự" ẩn khi không việc nào có điểm thứ tự (lớp `no-prio`); cột Nguồn rộng 132 px (trước 104), Nguồn và Hạn không xuống dòng, quá dài thì "…"; ngày hạn rút gọn `GEO.Content.dueShort("2026-11-30")` → "30/11" (khác năm nay → "30/11/2025"; sai định dạng → giữ nguyên). Ô Hạn có `title` ghi ngày đầy đủ.
- **Mục chưa có trong dự án mẫu** (7 mục): thay khung chữ mờ bằng khung giới thiệu: Geno 72 px · tên mục · 1 câu "mục này làm gì" · 1 dòng "Dự án mẫu chưa quét website nên chưa có dữ liệu ở đây." · nút "Tạo dự án thật" (thoát mẫu, mở form tạo dự án).
- **Tạo lệnh AI**: 6 nút loại lệnh xếp lưới 3 cột × 2 hàng đều nhau (trước lưới 5 cột từ khi có 5 loại → nút thứ 6 "Backlink" rơi lẻ xuống hàng 2). Đổi số loại lệnh thì đổi số cột cho chia hết.

## Topical Map dạng cây (22/12/2026, người dùng: "Áp dụng topical map trên bản test")
- Tab Bản đồ, khung chi tiết chủ đề: đầu khung vẽ cây 3 tầng **Core → Pillar → Cluster** (theo minh họa `mockups/nang-cap-7-muc.html#tm`). Danh sách bài chi tiết vẫn giữ bên dưới.
- Core: ô nền xanh đậm. Pillar: ô viền xanh. Cluster: ô viền xám, tối đa 4 ô mỗi Pillar, còn lại gộp "+N bài". Bài chưa link đúng chiều: chữ cam "Chưa link".
- Bài gắn thẳng vào Core (chưa có Pillar) gom thành một nhánh "Bài chưa có Pillar". Chủ đề `needPillar` thêm ô viền cam nét đứt "Nên có Pillar" (chủ đề còn thiếu).
- Tối đa 4 nhánh ngang; còn lại ghi "+N nhánh". Hàm thuần `GEO.Content.tmTree(c, title)` trả HTML để kiểm thử.

## Topical Map: tự phân nhóm (22/12/2026)
- Một thẻ dưới bản đồ: 4 bộ lọc kèm số, ô tìm, bảng 3 cột (ô tích · Bài viết · Gần nhất theo máy). Gợi ý là chữ màu, không khung.
- Thanh thao tác `.tmpb` chỉ hiện khi có bài được tích, dính đáy màn hình: số bài · ô chủ đề/tên nhóm · Xếp vào nhóm · Không thuộc chủ đề nào · Trả về máy · Bỏ chọn. Nút đổi thành "Tạo nhóm mới" khi tên chưa có.

## Chọn dự án, Quản lý dự án, Báo cáo (22/12/2026)
- **Chọn dự án:** dải nền sao phủ ngang màn hình (lời chào, Geno); thẻ lớn "Làm tiếp dự án gần nhất" và nút Tạo dự án mới nổi trên mép dải; bên dưới là lưới "Dự án khác" (biểu tượng · tên · tên miền · lần mở, đồng bộ), cuộn theo trang, không cuộn lồng. Chưa có biểu tượng website thì chữ cái đầu trên nền chuyển màu của thương hiệu. Ô tìm chỉ hiện từ 7 dự án, tìm cả dự án ở thẻ lớn. Vào lại màn này bằng "Tất cả dự án" ở menu tên dự án. Đang có dự án mở thì ẩn "Xem dự án mẫu" và "Mở bản sao lưu" để không ghi đè nhầm.
- **Tài khoản và dự án** (một ngăn bên phải, mở từ Cài đặt → Cài đặt tài khoản → Dự án): trên là tài khoản và đồng bộ, dưới là danh sách dự án, mỗi dòng bấm tên để mở, có nút Sửa, Xóa. Sửa mở ngăn con 2 thẻ Thông tin · Sao lưu và khôi phục, có nút quay lại; Xóa mở bước gõ tên xác nhận. Dự án khác thì mở dự án đó trước rồi làm tiếp. Dự án chưa tải về máy chỉ có nút Tải về. Menu tên dự án (23/12/2026, theo mẫu người dùng): tiêu đề DỰ ÁN · mỗi dự án một dòng (biểu tượng, tên; dự án đang mở có dấu tích; tên miền hiện khi rê chuột), thứ tự cố định · Thêm dự án · Sao lưu dự án (tải file ngay) · Khôi phục dự án (chọn file, xem trước rồi mới thay) · Xóa dự án này (bước gõ tên xác nhận). Dự án mẫu hoặc tab chỉ xem thì ba việc cuối bị mờ.
- **Cuối menu trái (23/12/2026, cách A):** một hàng gồm tên dự án và nút Cài đặt. Bấm Cài đặt mở màn Cài đặt (docs/CAI-DAT.md). Nút Thu gọn nằm cạnh logo; menu đã thu gọn thì nằm dưới logo, Cài đặt nằm trên biểu tượng dự án.
- **Dòng cuối báo cáo** (bản xem, bản in, mọi file Excel): tên dự án · người thực thi (tùy chọn, nhập ở Báo cáo xem nhanh → Chữ ký) · Bản quyền thuộc về GEOXSPACE.
- **Báo cáo:** chỉ giữ việc xuất: 3 thẻ (Báo cáo xem nhanh, Excel gọn, Excel đầy đủ) → Tóm tắt dự án · Kiểm tra trước khi xuất. Sao lưu, khôi phục, tạo và xóa dự án không nằm ở đây. Nhắc sao lưu hiện ở menu tên dự án và thẻ Sao lưu.

- **Link và dấu tick (23/12/2026):** link không gạch chân, kể cả khi rê chuột: chữ màu chính, đậm 500, rê chuột có nền nhạt. Không đặt dấu ✓ cạnh chữ trạng thái, chữ màu là đủ; dấu ✕ và ! vẫn giữ để cảnh báo. Gạch chấm dưới thuật ngữ có giải thích không phải link nên giữ.

## Chia nửa màn hình laptop (30/12/2026)

Dùng cho cửa sổ 761–1100px (nửa màn 1920 = 960px, nửa màn 1536 = 768px). Luật đặt trong `@layer st`, khối `@media (max-width:1100px)` ở cuối `styles.css`.

- Menu trái tự thu gọn còn 68px. Bấm nút Thu gọn thì mở ra được; lựa chọn nhớ riêng (`collapsed_half`), không đổi menu ở màn rộng.
- Ô số xếp 2 cột, dòng phụ hiện đủ chữ. Nút lọc nhóm xuống dòng, không cắt chữ, không thanh cuộn.
- Bảng nhường chỗ cho cột chính, ẩn cột phụ: Technical SEO ẩn Nhóm (đã có nút lọc), Cơ hội SEO ẩn Cơ hội và On-page (đã gộp trong Ưu tiên). Dưới 900px: Audit ẩn Bằng chứng, Action Plan ẩn Nguồn.
- Thêm bảng hoặc hàng nút mới: thử thêm ở 960 và 768px.
