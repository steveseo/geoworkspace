# BLUEPRINT — KHÔNG GIAN NỘI DUNG
## Đợt 4: Intelligent Automation & Content Operations

**Ngày cập nhật:** 16/12/2026
**Trạng thái:** Đề xuất — chưa triển khai
**Định hướng:** Tự động hóa cao, giảm thao tác thủ công
**Phạm vi:** Tiếp nối Blueprint Không gian Nội dung đợt 1–3 (`docs/KHONG-GIAN-NOI-DUNG.md`).

Mục I–VIII do người dùng chốt định hướng. Mục IX là phần đối chiếu với mã nguồn thật (Claude viết sau khi đọc code) và các câu hỏi cần chốt trước khi làm.

---

# I. ĐỊNH HƯỚNG SẢN PHẨM

## 1. Mục tiêu

Nâng cấp Không gian Nội dung từ công cụ quản lý bài viết thành một hệ thống hỗ trợ vận hành nội dung chủ động.

Hệ thống không chỉ lưu trữ và hiển thị dữ liệu mà còn phải tự động:

- Theo dõi trạng thái và tiến độ bài viết.
- Lưu nội dung và quản lý lịch sử phiên bản.
- Phân tích chất lượng nội dung sau khi chỉnh sửa.
- Kiểm tra các tiêu chí SEO và khả năng đọc.
- Phát hiện vấn đề và cập nhật Action Plan.
- Theo dõi lịch nội dung và cảnh báo quá tải.
- Tạo thông báo dựa trên dữ liệu thực tế.
- Đồng bộ và phân tích hiệu suất từ Google Search Console.
- Đưa ra đề xuất cải thiện nội dung dựa trên dữ liệu.

## 2. Nguyên tắc vận hành

**High Automation — Human Control**

Hệ thống chủ động thực hiện những công việc có quy tắc rõ ràng, ít rủi ro và có thể kiểm chứng.

| Nhóm công việc | Cách xử lý |
|---|---|
| Lưu nội dung | Tự động |
| Tạo lịch sử phiên bản | Tự động |
| Phân tích nội dung | Tự động |
| Kiểm tra SEO | Tự động |
| Phát hiện vấn đề | Tự động |
| Cập nhật trạng thái | Tự động khi đủ điều kiện |
| Tạo thông báo | Tự động |
| Đồng bộ dữ liệu GSC | Tự động theo lịch |
| Đề xuất lịch nội dung | Tự động |
| Thay đổi deadline hàng loạt | Người dùng xác nhận |
| Khôi phục phiên bản | Người dùng xác nhận |
| Xuất bản hoặc xóa nội dung | Người dùng xác nhận |

## 3. Nguyên tắc thiết kế

- Không yêu cầu người dùng chạy lại những tác vụ có thể tự động.
- Không yêu cầu nhập lại dữ liệu đã tồn tại ở nơi khác trong hệ thống.
- Không tự động thay đổi nội dung biên tập theo suy đoán của hệ thống.
- Không tự động thực hiện hành động có thể gây mất dữ liệu.
- Mọi kết quả tự động phải có nguồn gốc, thời điểm và trạng thái xử lý.
- Khi không đủ dữ liệu, hiển thị chưa xác minh thay vì tự suy diễn.

---

# II. KIẾN TRÚC TỰ ĐỘNG HÓA

## 1. Event-driven Processing

Các chức năng sử dụng chung cơ chế xử lý sự kiện để tránh hoạt động rời rạc.

```text
USER ACTION / DATA CHANGE
          |
          v
     EVENT MANAGER
          |
          +----------------------+
          |                      |
          v                      v
       AUTO SAVE            CHANGE HISTORY
          |                      |
          +----------+-----------+
                     |
                     v
              CONTENT ANALYZER
                     |
          +----------+----------+
          |          |          |
          v          v          v
         SEO     READABILITY   STATUS
          |          |          |
          +----------+----------+
                     |
                     v
               ISSUE DETECTION
                     |
          +----------+----------+
          |          |          |
          v          v          v
       ACTION      CALENDAR   NOTIFICATION
        PLAN       ANALYSIS       CENTER
          |          |          |
          +----------+----------+
                     |
                     v
               DASHBOARD UPDATE
```

## 2. Quy tắc xử lý

- Chỉ xử lý lại khi dữ liệu liên quan thực sự thay đổi.
- Tự động gộp những lần chỉnh sửa liên tiếp trong thời gian ngắn.
- Không tạo phiên bản hoặc thông báo trùng lặp.
- Chỉ phân tích lại các thành phần bị ảnh hưởng.
- Các tác vụ phải có trạng thái: Pending, Processing, Success, Failed.
- Có cơ chế retry và chống chạy trùng.
- Lỗi xử lý không được làm mất dữ liệu đã lưu thành công.
- Kết quả phân tích cũ vẫn được giữ nếu lần phân tích mới thất bại.

## 3. Phân biệt ba loại dữ liệu

| Loại | Ý nghĩa |
|---|---|
| User Input | Dữ liệu do người dùng nhập hoặc xác nhận |
| System Generated | Dữ liệu hệ thống tự tính toán, phân tích |
| External Data | Dữ liệu lấy từ nguồn bên ngoài như GSC |

Không được tự động ghi đè User Input bằng dữ liệu System Generated hoặc External Data nếu chưa có quy tắc rõ ràng.

---

# III. CÁC HẠNG MỤC TRIỂN KHAI

## A. Version History — Lịch sử phiên bản tự động

**Mục tiêu:** Không cần thao tác lưu phiên bản thủ công.

### Cách hoạt động

- Tự động lưu nội dung khi người dùng chỉnh sửa.
- Tự động tạo phiên bản khi nội dung thay đổi thực sự.
- Gộp các lần chỉnh sửa liên tiếp để hạn chế phiên bản dư thừa.
- Ghi nhận nguồn thay đổi: `manual`, `ai`, `restore`, `import`, `system`.

### Quy tắc

- Giữ tối đa 5 phiên bản gần nhất.
- Không tạo phiên bản nếu nội dung không thay đổi.
- Khôi phục phiên bản phải tạo một phiên bản mới.
- Không xóa phiên bản cũ trước khi phiên bản mới được lưu thành công.
- Lưu nội dung và lịch sử phiên bản theo cơ chế nhất quán.
- Có thể xem, so sánh và khôi phục phiên bản.

### Tiêu chí nghiệm thu

- Chỉnh sửa nội dung tự động lưu.
- Tải lại trang không mất nội dung đã lưu.
- Không tạo phiên bản trùng.
- Khôi phục không làm mất lịch sử trước đó.
- Lỗi lưu không làm mất bản nội dung hợp lệ gần nhất.

## B. Sample Project — Dự án mẫu tự khởi tạo

**Mục tiêu:** Người dùng có thể trải nghiệm đầy đủ tính năng mà không phải nhập dữ liệu thủ công.

### Cách hoạt động

- Tự động tạo dữ liệu mẫu khi khởi tạo dự án mẫu lần đầu.
- Có sẵn bài viết thuộc nhiều trạng thái.
- Có dữ liệu lịch nội dung, từ khóa, deadline và chỉ số minh họa.
- Các chức năng phân tích và cảnh báo hoạt động trên dữ liệu mẫu.

### Quy tắc

- Dữ liệu mẫu hoàn toàn tách biệt với dự án thật.
- Không đưa số liệu mẫu vào báo cáo thực tế.
- Đánh dấu rõ dữ liệu minh họa.
- Không tự động tạo lại dữ liệu mẫu nếu người dùng đã chỉnh sửa.
- Có thể khởi tạo lại dữ liệu mẫu bằng thao tác xác nhận.

### Tiêu chí nghiệm thu

Mở dự án mẫu lần đầu có thể sử dụng ngay các chức năng chính mà không cần nhập dữ liệu.

## C. Readability Checker — Phân tích khả năng đọc tự động

**Mục tiêu:** Tự động kiểm tra nội dung sau khi người dùng chỉnh sửa.

### Cách hoạt động

- Tự chạy phân tích sau khi nội dung thay đổi.
- Có debounce để tránh chạy liên tục trong lúc người dùng đang nhập.
- Tự cập nhật kết quả khi có thay đổi mới.
- Hiển thị điểm, tiêu chí đạt và các cảnh báo.

### Các tiêu chí

| Tiêu chí | Quy tắc kiểm tra |
|---|---|
| Độ dài câu | Cảnh báo câu trên 35 từ |
| Độ dài đoạn | Cảnh báo đoạn trên 120 từ |
| Lặp từ | Phát hiện từ/cụm từ lặp từ 3 lần trong cùng câu |
| Cấu trúc H2 | Cảnh báo phần nội dung dưới 80 hoặc trên 400 từ |
| Mật độ từ khóa | Hiển thị tỷ lệ tham khảo 0,5–2,5% |

### Quy tắc tính điểm

- 4 tiêu chí đầu được tính điểm.
- Mỗi tiêu chí đạt được 1 điểm.
- Tổng điểm tối đa 4/4.
- Mật độ từ khóa chỉ hiển thị tham khảo, không ảnh hưởng điểm.

Đây là chỉ số kiểm tra cấu trúc và khả năng đọc theo quy tắc, không phải thước đo khách quan tuyệt đối về chất lượng nội dung.

### Tiêu chí nghiệm thu

- Tự động phân tích sau chỉnh sửa.
- Kết quả không bị trùng hoặc hiển thị dữ liệu cũ như dữ liệu mới.
- Hiển thị rõ vị trí cần cải thiện.
- Không yêu cầu người dùng bấm nút phân tích lại.

## D. Clean Export — Xuất nội dung tự động

**Mục tiêu:** Giảm thao tác xử lý nội dung trước khi sử dụng bên ngoài.

### Cách hoạt động

Hỗ trợ xuất Markdown và HTML sạch. Thông tin xuất gồm: tiêu đề, meta description, nội dung bài viết.

### Quy tắc

- Giữ cấu trúc H1, H2, H3, danh sách, bảng và liên kết.
- Không xóa những đoạn HTML có ý nghĩa.
- Không làm mất ví dụ code hoặc nội dung đặc biệt.
- Giữ nguyên các nhãn `[CẦN BỔ SUNG]`.
- Không tự động loại bỏ nội dung chưa hoàn thiện.
- HTML phải được làm sạch, không chứa CSS hoặc JavaScript không cần thiết.
- Không sử dụng thay thế chuỗi đơn giản để tách Title và Description.

### Tiêu chí nghiệm thu

Xuất file không cần sao chép, chỉnh sửa hoặc làm sạch thủ công; nội dung sau xuất giữ nguyên cấu trúc quan trọng.

## E. Calendar Intelligence — Phân tích và đề xuất lịch nội dung

**Mục tiêu:** Hệ thống tự phát hiện lịch bất hợp lý và đề xuất phương án phân bổ.

### Tự động phát hiện

- Nhiều bài có cùng deadline.
- Nhiều bài cùng chủ đề trong thời gian ngắn.
- Nguy cơ quá tải lịch sản xuất.
- Bài viết quá hạn.
- Khoảng trống trong lịch nội dung.
- Bài chưa có deadline.
- Các bài có nguy cơ ảnh hưởng đến tiến độ chung.

### Tự động đề xuất

- Phân bổ lại deadline.
- Giãn khoảng cách giữa các bài cùng chủ đề.
- Đề xuất ngày sản xuất và ngày xuất bản.
- Cảnh báo những giai đoạn có quá nhiều nội dung.
- Ưu tiên các bài đang quá hạn hoặc có mức độ quan trọng cao.

### Quy tắc

- Chỉ đề xuất điều chỉnh với bài chưa xuất bản.
- Không tự động thay đổi deadline đã được người dùng xác nhận.
- Không tự động thay đổi ngày của bài đã xuất bản.
- Mặc định không tính cuối tuần, nhưng có thể thay đổi thiết lập.
- Phải kiểm tra lịch trước khi đề xuất.
- Hiển thị phương án trước khi áp dụng thay đổi hàng loạt.

### Tiêu chí nghiệm thu

Hệ thống tự phát hiện vấn đề và đưa ra phương án cụ thể; người dùng chỉ cần xem xét và xác nhận khi muốn áp dụng.

## F. Smart Notification — Thông báo tự động

**Mục tiêu:** Người dùng không cần tự kiểm tra tiến độ để biết công việc nào cần xử lý.

### Nguồn tạo thông báo

- Bài viết quá hạn.
- Bài viết sắp đến deadline.
- Lịch nội dung quá tải.
- Nội dung có lỗi hoặc cảnh báo quan trọng.
- Bài viết thiếu thông tin cần thiết.
- Biến động hiệu suất GSC đáng chú ý.
- Tác vụ đồng bộ hoặc phân tích thất bại.

### Quy tắc

- Thông báo được tạo từ dữ liệu hiện có.
- Không tạo nhiều thông báo cho cùng một vấn đề.
- Tự cập nhật khi vấn đề đã được xử lý.
- Không thông báo bài đã xuất bản như bài đang chậm tiến độ.
- Số lượng thông báo phải phản ánh các vấn đề còn cần xử lý.
- Nhấn thông báo phải mở đúng bài viết hoặc màn hình liên quan.

### Tiêu chí nghiệm thu

Thông báo tự động xuất hiện, cập nhật và biến mất theo trạng thái thực tế của dữ liệu.

## G. GSC Performance Sync — Đồng bộ hiệu suất tự động

**Mục tiêu:** Tự động theo dõi hiệu suất bài viết mà không cần nhập số liệu thủ công.

### Dữ liệu

Sử dụng Google Search Console để lấy: Clicks, Impressions, CTR, Average Position.

### Cách hoạt động

- Tự đồng bộ theo lịch.
- Mặc định theo dõi dữ liệu trong 56 ngày gần nhất.
- So sánh 28 ngày gần nhất với 28 ngày liền trước.
- Liên kết dữ liệu với URL bài viết tương ứng.
- Tự cập nhật dashboard và các cảnh báo hiệu suất.

### Quy tắc

- Chỉ sử dụng dữ liệu GSC hợp lệ.
- Đồng bộ tăng dần khi phù hợp để tránh truy vấn không cần thiết.
- Có giới hạn tài nguyên và xử lý lỗi API.
- Không ghi đè dữ liệu hợp lệ bằng kết quả rỗng do lỗi đồng bộ.
- Không coi dữ liệu chưa đồng bộ là số 0.
- Chỉ so sánh các khoảng thời gian có dữ liệu hoàn chỉnh.
- Lưu thời điểm đồng bộ gần nhất và trạng thái đồng bộ.
- Có thể đồng bộ lại khi người dùng chủ động yêu cầu.

### Tiêu chí nghiệm thu

Dữ liệu tự cập nhật theo lịch, có trạng thái đồng bộ rõ ràng và không làm mất dữ liệu tốt khi xảy ra lỗi.

## H. Real Data Validation — Kiểm thử dữ liệu thực tế

**Mục tiêu:** Đảm bảo toàn bộ chức năng hoạt động đúng với dữ liệu thật, không chỉ với dữ liệu mẫu.

### Các tình huống bắt buộc

- Bài viết chưa có dữ liệu.
- Bài viết có dữ liệu đầy đủ.
- Bài viết thiếu deadline.
- Bài viết đã xuất bản.
- Bài viết có URL canonical khác URL đang lưu.
- Bài viết có redirect.
- Bài viết chưa có dữ liệu Topical Map.
- GSC chưa đồng bộ.
- GSC trả về dữ liệu rỗng.
- API gặp lỗi.
- Nội dung được chỉnh sửa liên tục.
- Khôi phục phiên bản cũ.

### Quy tắc

Phải phân biệt rõ: không có dữ liệu · dữ liệu bằng 0 · chưa đồng bộ · đồng bộ thất bại · chưa xác minh · không áp dụng.

### Tiêu chí nghiệm thu

Các chức năng không chỉ chạy đúng với dữ liệu mẫu mà còn xử lý chính xác các tình huống dữ liệu thực tế và ngoại lệ.

---

# IV. CƠ CHẾ ĐIỀU PHỐI TỰ ĐỘNG

## 1. Automation Engine

Tạo một cơ chế điều phối dùng chung cho các chức năng tự động. Nhiệm vụ: nhận sự kiện; xác định tác vụ cần chạy; kiểm tra dữ liệu liên quan; chống chạy trùng; xử lý theo thứ tự ưu tiên; ghi nhận kết quả; retry khi cần thiết; cập nhật giao diện và thông báo.

Không tạo một bộ xử lý riêng biệt cho từng chức năng nếu có thể dùng chung cơ chế.

## 2. Phân cấp tự động hóa

| Cấp độ | Hành vi |
|---|---|
| Auto | Tự thực hiện không cần xác nhận |
| Suggest | Tự phân tích và đưa ra đề xuất |
| Approval | Chờ người dùng xác nhận |
| Manual | Người dùng chủ động thực hiện |

Ví dụ: Auto — lưu bài viết, phân tích nội dung, tạo thông báo. Suggest — đề xuất sửa lịch, cải thiện nội dung. Approval — áp dụng thay đổi deadline hàng loạt, khôi phục phiên bản. Manual — quyết định nội dung cuối cùng, xuất bản bài viết.

## 3. Theo dõi tác vụ

Mỗi tác vụ tự động cần lưu tối thiểu: Task ID, loại tác vụ, đối tượng xử lý, thời điểm bắt đầu, thời điểm hoàn thành, trạng thái, kết quả, lỗi nếu có.

Không cần tạo một màn hình quản trị phức tạp. Có thể hiển thị trạng thái tác vụ ngay tại khu vực chức năng liên quan.

---

# V. THIẾT KẾ TRẢI NGHIỆM NGƯỜI DÙNG

## 1. Nguyên tắc giao diện

Giao diện phải giúp người dùng nhìn thấy những gì hệ thống đã tự xử lý và những gì thực sự cần họ quyết định. Không tạo thêm nhiều nút thao tác chỉ để kích hoạt các chức năng tự động.

## 2. Các trạng thái cần hiển thị

Đang tự động lưu · Đã lưu · Đang phân tích · Phân tích hoàn tất · Phát hiện vấn đề · Đang đồng bộ GSC · Đồng bộ thành công · Đồng bộ thất bại · Có đề xuất cần xem xét.

## 3. Ưu tiên hiển thị

1. Công việc cần người dùng xử lý.
2. Các vấn đề nội dung quan trọng.
3. Các bài viết có nguy cơ trễ tiến độ.
4. Đề xuất cải thiện.
5. Hiệu suất nội dung.
6. Trạng thái các tác vụ tự động.

Không nên hiển thị quá nhiều thông tin kỹ thuật không cần thiết.

---

# VI. BẢO TOÀN DỮ LIỆU VÀ KIỂM SOÁT RỦI RO

- Autosave không được ghi đè dữ liệu mới bằng dữ liệu cũ.
- Phải xử lý xung đột khi có nhiều thao tác cập nhật liên tiếp.
- Các tác vụ đồng bộ phải có cơ chế retry an toàn.
- Không xóa lịch sử trước khi lưu thành công.
- Không tự sửa nội dung biên tập.
- Không tự xuất bản.
- Không tự xóa dữ liệu.
- Không tự áp dụng thay đổi hàng loạt có ảnh hưởng đến lịch đã xác nhận.
- Có khả năng truy vết nguồn dữ liệu và lịch sử thay đổi.

Đối với các bài viết cũ chưa có trường `revs`, hệ thống phải hỗ trợ tương thích và không làm hỏng dữ liệu hiện có.

---

# VII. THỨ TỰ TRIỂN KHAI

| Giai đoạn | Hạng mục | Ưu tiên |
|---|---|---|
| 1 | A. Version History | P1 |
| 2 | C. Readability Checker | P1 |
| 3 | F. Smart Notification | P1 |
| 4 | E. Calendar Intelligence | P1 |
| 5 | D. Clean Export | P2 |
| 6 | B. Sample Project | P2 |
| 7 | H. Real Data Validation | Bắt buộc trước nghiệm thu |
| 8 | G. GSC Performance Sync | P2 |

**Lưu ý:** Có thể xây dựng Automation Engine và cơ chế xử lý sự kiện trước các chức năng phụ thuộc. Hạng mục H là hoạt động kiểm thử xuyên suốt, không chỉ thực hiện ở cuối dự án.

---

# VIII. ĐIỀU KIỆN HOÀN THÀNH ĐỢT 4

1. Người dùng không cần lưu bài viết thủ công.
2. Lịch sử phiên bản tự động hoạt động chính xác.
3. Nội dung tự động được phân tích sau khi thay đổi.
4. Hệ thống tự phát hiện vấn đề và cập nhật cảnh báo.
5. Lịch nội dung có khả năng phát hiện quá tải và đề xuất phương án.
6. Thông báo phản ánh đúng trạng thái dữ liệu.
7. GSC có thể đồng bộ tự động và xử lý lỗi an toàn.
8. Dữ liệu mẫu không ảnh hưởng đến dữ liệu thật.
9. Xuất nội dung không cần làm sạch thủ công.
10. Các chức năng vượt qua kiểm thử với dữ liệu thực tế.

**Định nghĩa thành công:** người dùng chủ yếu tập trung vào việc tạo, đánh giá và quyết định nội dung. Các công việc quản lý, kiểm tra, cập nhật và theo dõi thường xuyên được hệ thống tự động xử lý trong phạm vi quy tắc đã xác định.

**Kết luận:** Đợt 4 không hướng đến một hệ thống tự quyết định thay người dùng. Mục tiêu là một hệ thống chủ động làm phần việc vận hành, giúp giảm tối đa thao tác lặp lại nhưng vẫn giữ quyền kiểm soát chất lượng và dữ liệu cho người dùng.

---

# IX. ĐỐI CHIẾU VỚI MÃ NGUỒN (Claude viết, 16/12/2026)

## 1. Những gì app đã có — dùng lại, không xây mới

| Blueprint cần | Đã có trong code | Hướng làm |
|---|---|---|
| Automation Engine, lịch chạy, nhật ký | `src/autopilot.js` (Trợ lý vận hành): `due()` tính việc đến hạn, lịch theo chu kỳ/thứ/ngày, `pushLog` giữ 30 lần chạy, chỉ chạy khi app đang mở | **Mở rộng Trợ lý vận hành** thêm nhóm việc Nội dung, không tạo engine thứ hai |
| Tự đồng bộ GSC theo lịch | Trợ lý vận hành `gscDays` (mặc định 7 ngày, cần đã đăng nhập trong phiên) | G chỉ thêm phần lấy số liệu theo ngày cho URL bài |
| Phát hiện vấn đề → Action Plan | `planIssues`, `planSeoIssues` (tự tạo, tự đóng, tự mở lại; không xóa việc người dùng tạo) | Thêm `planContentIssues` cùng kiểu |
| Thông báo | Chuông "Việc cần làm" trên thanh trên cùng; Geno nhắc bài quá hạn, link bị gỡ | F gom về chuông, tính lại mỗi lần dữ liệu đổi |
| Phân tích khi gõ | Đợt 3: bảng kiểm 8 mục + lỗi văn AI chạy sau 0,5 giây | C thêm bảng thứ 3 vào cùng cơ chế |
| Phân biệt thiếu dữ liệu / bằng 0 | Quy luật dữ liệu đã áp: "Chưa đủ dữ liệu", không tính 0 | H kiểm theo bảng 6 trạng thái |

## 2. Giới hạn kỹ thuật cần biết

| Điểm | Giới hạn | Đề xuất |
|---|---|---|
| "Tự đồng bộ theo lịch" | App chạy trong trình duyệt, không có máy chủ: chỉ chạy được **khi app đang mở**; đăng nhập Google hết hạn theo phiên | Ghi rõ "Lần đồng bộ cuối", việc đến hạn chạy ngay khi mở app |
| Autosave + nhiều thao tác liên tiếp | IndexedDB một máy, một người; xung đột chỉ xảy ra khi mở **2 tab** cùng dự án | Ghi kèm `updated_at`; tab ghi sau thấy bản mới hơn thì hỏi, không ghi đè |
| Trạng thái Pending/Processing/Success/Failed cho mọi tác vụ | Phân tích nội dung chạy < 50 ms, lưu nhật ký từng lần sẽ phình dữ liệu | Chỉ lưu nhật ký cho tác vụ dài (đồng bộ GSC, quét, kiểm tra link); phân tích nội dung chỉ hiện trạng thái tại chỗ |
| E. "cùng chủ đề" | Bài chưa gắn cụm Topical Map | Gắn tự động theo từ khóa chính khớp cụm Topical Map (System Generated, người dùng sửa được) |
| E. "deadline đã được người dùng xác nhận", "mức độ quan trọng" | Bài chưa có các trường này | Thêm `due_locked` (bật khi người dùng tự đặt/sửa hạn) và `priority` (P1/P2/P3) |
| E. "ngày sản xuất và ngày xuất bản" | Hiện chỉ có một hạn | Thêm `due_write` (hạn viết xong) cạnh `due` (hạn đăng) |
| H. canonical / redirect | Cần dữ liệu quét trang (Crawled Pages) của URL bài | So URL bài với `finalUrl` và canonical trong dữ liệu quét; chưa quét → "Chưa xác minh" |
| G. 56 ngày, "dữ liệu hoàn chỉnh" | GSC trễ 2–3 ngày | Ngày cuối = hôm nay − 3 (giống `decay` hiện có) |
| G. Dung lượng | Mỗi URL 56 dòng/ngày | Chỉ lấy cho bài Đã đăng có URL, tối đa 50 URL/lần, đồng bộ tăng dần (chỉ lấy ngày còn thiếu) |

## 3. Dữ liệu mới (đều nằm trong `app_meta.content`, đi kèm sao lưu)

| Trường | Kiểu | Loại dữ liệu |
|---|---|---|
| `post.revs[]` | `{ at, body, src, words, score }`, tối đa 5 | System Generated |
| `post.saved_at` | thời điểm autosave thành công | System Generated |
| `post.due_locked`, `post.priority`, `post.due_write`, `post.topic` | xem bảng trên | User Input (topic: System Generated, người dùng sửa được) |
| `content.perf` | `{ url: { days: [{ k, c, i, p }], synced_at, status } }` | External Data |
| `content.notif_state` | `{ key: { first_at, resolved_at } }` để không lặp thông báo | System Generated |

Bài cũ không có các trường trên vẫn đọc bình thường (mặc định rỗng).

## 4. Các luồng đang ghi bài viết (rà code 16/12/2026, `src/app.js`)

Mọi luồng đều đi qua `csUpsert(p)` → `csSave(d)` → `R.setMeta("content", d)`, **trừ** khôi phục sao lưu. Mỗi luồng tự sao chép cả bài (`Object.assign({}, csPost(id))`) rồi ghi đè cả bài.

| Luồng | Chỗ trong code | Ghi `body`? | Nguồn (`src`) |
|---|---|---|---|
| Ngăn bài: Lưu / Tạo lệnh AI / Tạo lệnh làm mới | click `data-cssave`, `data-csgoprompt`, `data-csrefresh` | Có (đọc mọi ô `data-pf`) | `manual` |
| Tạo lệnh AI: Lưu vào bài | click `data-cssaveres` | Có; **đang tự chuyển Ý tưởng → Đang viết không điều kiện** | `ai` |
| Thêm từ Gợi ý ý tưởng | click `data-csadd` | Không (bài mới, body rỗng) | — |
| Kéo thẻ giữa cột / kéo trên lịch | `drop` (`data-cscol`, `data-csday`) | Không, nhưng ghi lại cả bài | — |
| Đổi loại trang, liên kết thêm (Tạo lệnh AI) | change `data-cstype`, `data-cslinks` | Không, nhưng ghi lại cả bài | — |
| Xóa bài | click `data-csdel` | Xóa cả bài (có hỏi xác nhận) | — |
| Khôi phục sao lưu | `src/backup.js`, khóa `content` | Thay toàn bộ `content` | `import` |
| Dự án mẫu | `CSMEM` trong phiên | Không lưu | — |

**Rủi ro khi thêm autosave:** autosave đang chờ 1,5 giây mà người dùng kéo thẻ → luồng kéo ghi bài cũ (chưa có chữ mới) → autosave ghi sau, lại mang trạng thái cũ → **mất một trong hai thay đổi**.

**Cách xử lý (bắt buộc trước khi làm A):**
1. Gom về **một hàm ghi duy nhất** `csPatch(id, fields, src)`: đọc bài mới nhất trong kho, chỉ thay các trường được truyền, rồi ghi. Mọi luồng trên chuyển sang `csPatch`; `csUpsert` chỉ còn dùng để tạo bài mới.
2. Phiên bản do `csPatch` tạo khi `fields.body` khác body đang lưu (một chỗ duy nhất → không thiếu, không trùng).
3. Ghi nối tiếp qua một hàng đợi (Promise chain) để hai lần ghi không chen nhau.
4. Khôi phục sao lưu: không tạo phiên bản (dữ liệu sao lưu đã có `revs` của nó); bài cũ không có `revs` → coi là `[]`.
5. Luồng "Lưu vào bài" bỏ việc tự chuyển trạng thái; quy tắc chuyển trạng thái chuyển về một chỗ (mục X.3).

## 5. Câu hỏi cần chốt trước khi code (đã chốt — xem mục X)

| # | Câu hỏi | Đề xuất của Claude |
|---|---|---|
| 1 | Autosave sau bao lâu ngừng gõ? Gộp phiên bản trong bao lâu? | Lưu sau 1,5 giây; gộp mọi lần sửa trong 10 phút thành 1 phiên bản |
| 2 | Bỏ nút "Lưu" trong ngăn bài? | Giữ nút nhưng đổi thành dòng trạng thái "Đã lưu lúc …"; nút chỉ hiện khi lưu lỗi |
| 3 | "Cập nhật trạng thái tự động khi đủ điều kiện" — điều kiện nào? | Ý tưởng → Đang viết khi bài có ≥ 100 chữ; **không** tự chuyển sang Chờ duyệt/Đã đăng |
| 4 | Dự án mẫu: blueprint nói "không tạo lại nếu đã sửa" — hiện dự án mẫu không lưu (chỉ trong phiên) | Giữ không lưu; mỗi lần mở mẫu có sẵn dữ liệu; bỏ nút "khởi tạo lại" |
| 5 | Ngưỡng dồn bài, khoảng cách bài cùng chủ đề | ≥ 3 bài/ngày; bài cùng cụm cách nhau ≥ 3 ngày |
| 6 | Biến động GSC đáng chú ý để báo | Clicks 28 ngày giảm ≥ 30% và kỳ trước ≥ 20 clicks (giống cờ Cần làm mới) |
| 7 | Thêm màn hình mới? | Không. Mọi thứ nằm ở Bảng bài viết, Lịch & chỉ tiêu, ngăn bài, chuông |
| 8 | Bắt đầu từ đâu? | Giai đoạn 1 = A + nền autosave; sau đó C, F, E như mục VII |

Bản đề xuất trước của Claude (cùng ngày, 8 hạng mục, có tên hàm cụ thể) được thay bằng bản này; các tên hàm `pushRev`, `readability`, `exportClean`, `spreadDue` vẫn dùng khi triển khai.

---

# X. QUYẾT ĐỊNH TRIỂN KHAI (người dùng chốt 16/12/2026)

## 1. Định hướng khóa

- Tái sử dụng **Trợ lý vận hành** hiện có; không tạo Automation Engine thứ hai, không lịch chạy nền độc lập, không dashboard mới, không màn hình mới.
- Chỉ lưu nhật ký chi tiết cho tác vụ dài hoặc có lỗi cần truy vết (đồng bộ GSC, quét, kiểm tra link); phân tích nội dung không ghi nhật ký.
- App chỉ chạy khi trình duyệt mở: việc đến hạn được **chạy bù khi mở app**; giao diện luôn hiện lần đồng bộ gần nhất và trạng thái tác vụ.
- Không tự thay đổi nội dung và quyết định biên tập.

```text
TRỢ LÝ VẬN HÀNH (ĐÃ CÓ)
  +-- Lịch chạy · Nhật ký 30 lần · Action Plan · GSC mỗi 7 ngày
  +-- MỞ RỘNG ĐỢT 4
        +-- Autosave            +-- Calendar Intelligence
        +-- Version History     +-- Smart Notification
        +-- Content Analyzer    +-- Daily GSC URL Metrics
```

## 2. Tám quyết định

| # | Hạng mục | Quyết định |
|---|---|---|
| 1 | Tự lưu, gộp phiên bản | Lưu sau 1,5 giây ngừng gõ; gộp phiên bản trong 10 phút |
| 2 | Nút Lưu | Thay bằng trạng thái lưu; chỉ hiện nút "Thử lưu lại" khi lỗi |
| 3 | Tự chuyển trạng thái | Ý tưởng → Đang viết khi đủ 100 chữ, có điều kiện (X.3) |
| 4 | Dự án mẫu | Giữ cơ chế hiện tại (chỉ trong phiên) |
| 5 | Ngưỡng lịch | Từ 3 bài/ngày cảnh báo; cùng cụm chủ đề cách nhau ≥ 3 ngày |
| 6 | Cảnh báo GSC | Clicks giảm ≥ 30% và kỳ trước ≥ 20 clicks |
| 7 | Màn hình mới | Không thêm |
| 8 | Bắt đầu | A (Version History) + autosave |

## 3. Logic chi tiết

### A. Autosave và Version History — hai cơ chế tách biệt

| | Autosave | Version History |
|---|---|---|
| Khi nào | 1,5 giây sau lần gõ cuối | Khi một **nhóm chỉnh sửa** kết thúc |
| Ghi gì | `body` (và các ô khác) vào bài, `saved_at` | Một bản trong `revs[]` đại diện cho cả nhóm |
| Số lượng | Không giới hạn, ghi đè bản đang lưu | Tối đa 5 bản |

**Nhóm chỉnh sửa:** bắt đầu ở lần sửa đầu tiên (`edit_start`, lưu kèm bản body **trước khi sửa**); kết thúc khi qua 10 phút kể từ `edit_start`, hoặc khi đóng ngăn bài / chuyển bài / rời trang, hoặc khi có thay đổi từ nguồn khác (AI, khôi phục). Khi kết thúc: nếu body cuối ≠ body trước khi sửa → đẩy **body trước khi sửa** vào `revs` (nguồn `manual`).

Ví dụ: 10:00:00 bắt đầu sửa → 10:00:02 tự lưu → 10:03:00 sửa tiếp, tự lưu → 10:10:00 kết thúc nhóm → **1 phiên bản lịch sử**.

**Đóng app/rời trang trước 10 phút:** body mới nhất đã nằm trong kho nhờ autosave (≤ 1,5 giây trước đó); `edit_start` và body trước khi sửa cũng được lưu ngay khi nhóm bắt đầu (`post.edit = { start, base }`). Lần mở sau, nhóm còn dở được đóng lại thành phiên bản → không mất. Thêm `beforeunload`/`pagehide` để ghi ngay phần đang chờ.

**Khác:**
- "Lưu vào bài" từ AI: đóng nhóm đang mở (nếu có), đẩy body hiện tại vào `revs` (nguồn `ai`), rồi ghi body mới.
- Khôi phục (cần xác nhận): đẩy body hiện tại vào `revs` (nguồn `restore`), rồi ghi bản được chọn → lịch sử không mất.
- Không tạo phiên bản khi body không đổi hoặc body cũ rỗng.
- Giữ 5 bản: chỉ bỏ bản cũ nhất **sau khi** ghi bản mới thành công.
- Lưu lỗi: giữ body trong ô soạn, hiện "Chưa lưu được · Thử lưu lại"; không ghi đè bản hợp lệ cuối cùng.
- Hai tab cùng mở một bài: trước khi ghi so `updated_at`; kho có bản mới hơn → hỏi, không ghi đè.

**Trạng thái hiển thị (một dòng dưới ô Nội dung, chữ màu, không nhãn viền):** Đang lưu… · Đã lưu lúc 10:03 · Chưa lưu được — Thử lưu lại.

### B. Tự chuyển trạng thái

Chỉ chuyển Ý tưởng → Đang viết khi **đủ cả** các điều kiện:
- Trạng thái hiện tại là Ý tưởng.
- Body đạt ≥ 100 chữ do người dùng soạn hoặc dán (nguồn `manual` hoặc `ai`), **không** do `import` hay dữ liệu mẫu.
- Người dùng chưa từng tự chọn trạng thái cho bài này: thêm `status_by: "user" | "system"`; người dùng đổi trạng thái (ô chọn, kéo thẻ) → `user`, từ đó hệ thống không tự đổi nữa.
- Không bao giờ tự chuyển ngược hoặc tự chuyển sang Chờ duyệt / Đã đăng.

### C. Lịch nội dung

- Chỉ tính bài **chưa xuất bản** có ngày đăng dự kiến (`due`); bài Đã đăng không tính.
- Dồn lịch: từ 3 bài cùng ngày `due`.
- Cùng chủ đề: theo trường `topic`; khoảng cách 3 ngày tính giữa các `due` (ngày đăng dự kiến).
- `topic` **dùng lại ID cụm của Topical Map** (`cluster.core.key`, khóa URL trang Core) — không tạo nguồn nhóm chủ đề thứ hai. Tự gán khi từ khóa chính khớp cụm (System Generated); người dùng sửa được (thành User Input, không bị gán lại). Chưa có Topical Map → để trống, bỏ qua kiểm tra cùng chủ đề và ghi "Chưa xác minh".

| Trường | Kiểu | Mục đích |
|---|---|---|
| `topic` | String (ID cụm Topical Map) | Nhóm chủ đề |
| `due_locked` | Boolean | Hạn đã khóa: không đưa vào đề xuất rải lịch |
| `priority` | Enum P1/P2/P3 | Mức ưu tiên |
| `due_write` | Date | Ngày dự kiến viết xong |
| `status_by` | Enum user/system | Ai đặt trạng thái hiện tại |

### D. Cảnh báo GSC

- Clicks giảm ≥ 30% **và** kỳ trước ≥ 20 clicks; so hai khoảng 28 ngày **hoàn chỉnh** (ngày cuối = hôm nay − 3, bỏ ngày GSC chưa chốt).
- Ví dụ: 100 → 65 clicks (−35%) → cảnh báo. 5 → 2 clicks → không cảnh báo (kỳ trước < 20).
- Chưa có số liệu theo ngày (chưa làm giai đoạn 4, hoặc nhập file) → dùng tạm so sánh 90/90 ngày hiện có và ghi rõ kỳ đang so.

## 4. Thứ tự triển khai

| Giai đoạn | Nội dung | Kiểm thử bắt buộc |
|---|---|---|
| **1 — Autosave & Version History** (bắt đầu) | Gom luồng ghi về `csPatch` + hàng đợi; autosave 1,5 giây; nhóm chỉnh sửa 10 phút; trạng thái lưu; xem, so sánh, khôi phục phiên bản; bỏ tự chuyển trạng thái ở "Lưu vào bài" | Không trùng phiên bản; khôi phục giữ lịch sử; kéo thẻ khi autosave đang chờ không mất dữ liệu; tải lại, đóng trang giữa nhóm; lỗi ghi IndexedDB; bài cũ không có `revs` |
| 2 — Content Intelligence | Độ dễ đọc 4/4 (+ mật độ từ khóa tham khảo); tự chuyển trạng thái (X.3.B); vấn đề nội dung → Action Plan qua Trợ lý vận hành | Không chạy lại khi không đổi; import không làm đổi trạng thái |
| 3 — Calendar Intelligence | Thêm trường mục X.3.C; phát hiện dồn lịch, cùng chủ đề; đề xuất rải hạn có xem trước | Bỏ bài đã đăng và `due_locked`; bỏ cuối tuần mặc định |
| 4 — GSC Performance | Số liệu theo ngày cho URL bài (56 ngày, tăng dần); cảnh báo biến động | Rỗng/lỗi API không ghi đè dữ liệu tốt; chưa đồng bộ ≠ 0 |
| 5 — Hoàn thiện | Clean Export; kiểm thử dữ liệu thật (mục H); tương thích dữ liệu cũ | 12 tình huống mục H |

Thông báo (F) làm dần theo từng giai đoạn: giai đoạn nào sinh vấn đề thì đưa vấn đề đó lên chuông ngay trong giai đoạn đó.
