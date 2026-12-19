# Xu hướng từ khóa từ Search Console (giống Google Trends) — dùng cho Kế hoạch

Bản nháp ngày 11/12/2026. **Đã duyệt.** Đã code phần tính (`GEO.Algo.tr*`, kiểm thử mục 16) và phần kéo chạy nền (`GEO.GSC.trendPull`, lưu `meta.kw_trend`). **Giao diện:** đặt trong Keyword Research (người dùng chọn 11/12/2026, vì màn Kế hoạch đã gỡ 10/12): thẻ "Xu hướng & mùa vụ" gồm tổng Tăng/Giảm/Ổn định (nhu cầu thật), Lịch mùa vụ (Toàn bộ + 12 cụm nhiều hiển thị nhất), Đang lên (tối đa 10).

## 1. Mục tiêu

Biết từ khóa của website đang **tăng hay giảm nhu cầu** và **mùa cao điểm rơi vào tháng nào**, để màn **Kế hoạch** gợi ý thời điểm đăng hoặc cập nhật bài.

Yêu cầu:

- Miễn phí và tự động: dùng Search Console API mà app đã kết nối.
- Không cần Google Trends hay BigQuery.

## 2. Dữ liệu

| Mục | Chi tiết |
|---|---|
| Nguồn | Search Console API, chiều `query × date`, tối đa 16 tháng gần nhất |
| Phạm vi | **Mọi từ khóa Search Console trả về** (11/12/2026: bạn chọn "càng nhiều càng tốt"), bỏ từ khóa thương hiệu. Kéo **từng tháng một** và lật trang 25.000 dòng mỗi lần, cho tới khi hết dữ liệu hoặc chạm giới hạn của Google (khoảng 50.000 dòng mỗi ngày dữ liệu). Từ khóa có tổng dưới 100 lượt hiển thị vẫn được lưu nhưng ghi "Chưa đủ dữ liệu". |
| Khi nào kéo | Lần đầu kéo 16 tháng, **chạy nền** có thanh tiến độ; tùy website có thể mất vài phút đến vài chục phút, đóng tab thì lần sau kéo tiếp. Các lần sau chỉ kéo những tuần mới, cùng lúc với lần kéo Search Console theo lịch. |
| Dung lượng | Gộp theo tuần trước khi lưu: mỗi từ khóa tối đa khoảng 70 tuần × 2 số. Khoảng 100.000 từ khóa ≈ vài chục MB trong trình duyệt. Hiện dung lượng đã dùng và có nút xóa. |
| Lưu | Gộp theo **tuần**: lượt hiển thị và vị trí trung bình. Chỉ lưu trên máy, không đưa vào file sao lưu (kéo lại được). |
| Giới hạn | Chỉ có từ khóa website đã có lượt hiển thị. Từ khóa chưa từng xuất hiện thì không có xu hướng. |

## 3. Cách tính

| Chỉ số | Cách tính | Khi nào ghi "Chưa đủ dữ liệu" |
|---|---|---|
| **Mức quan tâm 0–100** | Lượt hiển thị theo tuần; tuần cao nhất trong 16 tháng = 100 | Tổng dưới 100 lượt hiển thị trong 16 tháng |
| **Xu hướng** | Tổng 8 tuần gần nhất so với cùng 8 tuần năm trước: **Tăng** nếu ≥ +20%, **Giảm** nếu ≤ −20%, còn lại **Ổn định** | Chưa có đủ dữ liệu cùng kỳ năm trước |
| **Nhu cầu thật hay do thứ hạng** | Vị trí trung bình hai kỳ chênh ≤ 2 bậc → **nhu cầu thật**. Vị trí tốt lên > 2 bậc mà lượt hiển thị tăng → **"tăng do thứ hạng"**. Vị trí xấu đi > 2 bậc mà lượt hiển thị giảm → **"giảm do thứ hạng"**. | Vị trí thay đổi ngược chiều, không tách được |
| **Mùa vụ** | Trung bình lượt hiển thị theo tháng. Tháng **cao điểm** ≥ 1,3 × trung bình năm; tháng **thấp điểm** ≤ 0,7 × trung bình năm. | Dưới 12 tháng dữ liệu |
| **Đang lên** | 4 tuần gần nhất so với 4 tuần trước đó tăng ≥ 50%, vị trí không đổi quá 2 bậc, tối thiểu 50 lượt hiển thị | Dưới 50 lượt hiển thị |

**Gộp theo nhóm:** dùng lại chủ đề của Topical Map hoặc Keyword Research. Mùa vụ của nhóm là tổng của các từ khóa trong nhóm, nên ổn định hơn từng từ lẻ.

## 4. Hiển thị ở màn Kế hoạch

| Thành phần | Nội dung |
|---|---|
| **Thẻ "Lịch mùa vụ"** | Bảng 12 tháng × các nhóm chủ đề. Ô có màu chữ đậm hay nhạt theo mức 0–100 (không có nền màu, theo quy luật nhãn). Tháng hiện tại được đánh dấu. |
| **Gợi ý thời điểm** | "Nhóm *Máy xúc mini* cao điểm tháng 3–4 → nên đăng hoặc cập nhật bài trước **giữa tháng 1**." Mốc này lấy **6–8 tuần trước** cao điểm, vì bài mới cần thời gian để được lập chỉ mục và lên hạng. |
| **Khi tạo việc nội dung** | Nếu chủ đề của việc có mùa vụ, hiện một dòng gợi ý hạn hoàn thành. Bạn tự chọn có dùng hay không; máy không tự đổi hạn. |
| **Đang lên** | Danh sách ngắn (tối đa 10 từ) kèm nút "Tạo việc" |

Màn Keyword Research và Bài đang tụt có thể dùng lại số liệu này ở bước sau; đợt này chưa làm.

## 5. Kiểm thử sẽ thêm (trước khi code)

| Ca | Kỳ vọng |
|---|---|
| 8 tuần gần nhất +30% so cùng kỳ, vị trí không đổi | Tăng, nhu cầu thật |
| Lượt hiển thị +40%, vị trí từ 15 lên 6 | Tăng do thứ hạng |
| Chỉ có 9 tháng dữ liệu | Mùa vụ: Chưa đủ dữ liệu |
| Tháng 3 = 1,5 × trung bình năm | Tháng 3 là cao điểm; gợi ý đăng trước giữa tháng 1 |
| Từ khóa có 40 lượt hiển thị trong 16 tháng | Chưa đủ dữ liệu |
| Từ khóa thương hiệu | Bị bỏ |
| Tuần chưa đủ 7 ngày (tuần hiện tại) | Không tính vào xu hướng |

## 6. Ngoài phạm vi

- Google Trends, BigQuery, API trả phí.
- Không tự đổi hạn việc, không tự tạo việc.

## Bổ sung 12/12/2026 (người dùng chọn mục 1, 2, 5)

| Mục | Nội dung |
|---|---|
| 1. Tất cả nhóm | Lịch mùa vụ hiện mọi cụm Keyword Research có dữ liệu, 15 nhóm/trang, ô tìm (tên nhóm hoặc từ khóa), lọc Tất cả / Có mùa rõ / Đang tăng (nhu cầu thật) / Sắp tới mùa (sắp theo mốc gần nhất). Dòng **Toàn bộ từ khóa** luôn ở đầu. |
| 2. Xem từng từ khóa | Bấm tên nhóm: tối đa 30 từ nhiều lượt hiển thị nhất, mỗi từ có tổng hiển thị 16 tháng, biểu đồ nhỏ theo tháng, xu hướng, tháng cao điểm. |
| 5. Sắp tới mùa — nên chuẩn bị | Nhóm có mốc đăng trong 56 ngày tới (soon) hoặc mốc đã qua mà chưa vào mùa (late, ghi 'đã tới lúc'). Tối đa 15 dòng. Nút **Tạo việc** sang Action Plan: hạn = mốc đăng, mô tả gồm tháng cao điểm và 10 từ khóa chính; ghi meta.kw_trend_dec để không tạo trùng. |
| Sửa: thiếu ≠ 0 | Mùa vụ và xu hướng tính từ tuần đầu tiên nhóm/từ có lượt hiển thị; chưa đủ 52 tuần → 'Chưa đủ 12 tháng dữ liệu'. |
| Sửa: tháng đang diễn ra | Cột tháng hiện tại có dấu * và chú thích 'chưa đủ tháng'. |
| Sửa: ẩn nhóm | Nút Ẩn mỗi dòng (meta.kw_trend_hide, có trong bản sao lưu); 'Nhóm đã ẩn (N)' để xem và hiện lại. Nhóm ẩn không vào mục chuẩn bị. |
