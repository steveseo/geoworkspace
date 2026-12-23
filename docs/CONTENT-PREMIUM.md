# Content là tính năng Premium (23/12/2026)

Người dùng chốt: **mã riêng từng người** · chưa có mã thì **khóa toàn bộ** (kể cả dự án mẫu và người đã có bài cũ). Dữ liệu cũ không bị xóa, mở khóa là hiện lại.

## Cách hoạt động
| Tình huống | Màn hình Content |
|---|---|
| Chưa đăng nhập | Khóa, nút Đăng nhập |
| Đã đăng nhập, chưa có mã | Khóa, ô nhập mã |
| Mã đúng, chưa ai dùng | Gắn mã với tài khoản, mở ngay; đăng nhập máy khác cũng mở |
| Mã đã thuộc tài khoản khác / sai / hết hạn / bị tắt | Báo đúng lý do, vẫn khóa |
| Mất mạng | Máy đã mở trước đó dùng tiếp tối đa 7 ngày kể từ lần kiểm tra gần nhất, không quá hạn của mã |
| Đang khóa | Không tự kiểm tra backlink; Geno không đọc bài viết và backlink |

- Trang Phân tích không đổi. Sao lưu và đồng bộ vẫn giữ bài viết, backlink.
- Lưu trên máy: `geo-prem|<tài khoản>` = {ok, exp, at}. Không nằm trong bản sao lưu. Không lưu mã.

## Dữ liệu trên Firestore
| Tài liệu | Trường | Ai tạo |
|---|---|---|
| `codes/<MÃ>` | `on` (true/false), `exp` (timestamp, không bắt buộc), `note` (không bắt buộc); app thêm `uid`, `at` | Chủ web tạo trong Firebase Console |
| `premium/<uid>` | `code`, `at` | App ghi khi nhập mã |

- Mã dạng `GEOX-XXXX-XXXX-XXXX`, chữ hoa và số, bỏ 0 O 1 I L. Nhập thường, thiếu gạch hay thừa dấu cách đều nhận. Mã phải ngẫu nhiên, không tự nghĩ (dễ đoán).
- Quy tắc: `tools/firebase/firestore.rules`. Người dùng không liệt kê được mã, không tự tạo hay sửa hạn, không lấy mã đã có chủ.

## Việc của chủ web
1. Firebase Console → Firestore Database → Rules → dán toàn bộ `tools/firebase/firestore.rules` → Publish. **Làm trước khi đẩy bản mới lên web**, nếu không Content khóa với tất cả mọi người.
2. Tab Data → Start collection `codes` → Document ID = mã → trường `on`, kiểu boolean, true. Muốn có hạn thì thêm `exp`, kiểu timestamp.
3. Thu hồi: sửa `on` thành false. Chuyển người khác: xóa trường `uid`.

## Cơ hội SEO và Competitors (thêm 23/12/2026)
Dùng chung một ACCESS KEY với Content. Khác Content: chưa có mã vẫn thấy số lượng và bản xem thử.

| Nơi | Chưa có mã | Có mã |
|---|---|---|
| Cơ hội SEO | Ba lợi ích (phân tích, dự đoán, lời khuyên) kèm số của dự án: trang gần lên top, bài đang tụt, lượt nhấp có thể thêm; xem thử 3 dòng | Đủ |
| Competitors | Ba lợi ích; nếu đã quét đối thủ thì có số chủ đề bạn thiếu, số việc nên làm và xem thử 3 chủ đề. Không thêm, không quét được đối thủ | Đủ |
| Web Analytics, báo cáo tháng | Danh sách Cơ hội và Rủi ro 3 dòng đầu, kể cả khi sao chép | Đủ |

- Thiếu dữ liệu thì ghi "Chưa đủ dữ liệu", không ghi 0.
- Đánh dấu, việc đã tạo, danh sách và dữ liệu quét đối thủ vẫn giữ nguyên khi khóa.
- Cannibalization không khóa (người dùng chốt 23/12/2026), gồm cả Excel và câu trả lời của Geno. Danh sách đối thủ ở AI Visibility cũng không khóa.
- Bản dùng thử (TRIAL) không khóa. Danh sách mục bị khóa: `GEO.Premium.gated` trong `src/premium.js`.

## Giới hạn
Web tĩnh, code công khai, bài viết nằm trên máy người dùng: khóa này chặn người dùng thông thường, không chặn được người rành kỹ thuật. Khóa thật cần đưa tính năng lên máy chủ.
