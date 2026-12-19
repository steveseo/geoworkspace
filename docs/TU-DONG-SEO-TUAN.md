# Không gian làm việc tự động của SEO specialist (15/12/2026)

Bốn việc tự động, dùng dữ liệu Search Console đã lấy (`app_meta.webm.snaps`, tối đa 12 lần lấy, mới nhất đầu tiên).

| # | Việc | Quy tắc | Kết quả |
|---|---|---|---|
| 1 | Bản tin tuần | So lần lấy mới nhất với lần lấy cách ít nhất 6 ngày trước đó: clicks, hiển thị, số truy vấn mới vào top 10, số truy vấn tụt | Hiện trong khung AI Insight (tự chuyển) và ngăn "Bản tin & nhận định" (bấm Xem chi tiết) |
| 2 | Cảnh báo tụt hạng | Truy vấn có ≥ 10 clicks ở lần trước và: clicks còn ≤ 70%, **hoặc** vị trí xấu đi ≥ 3 bậc khi trước đó ở top 20. Xếp theo số clicks mất, tối đa 10 | Tạo việc "Tụt hạng: …" (ưu tiên Cao) cho 5 truy vấn đầu |
| 3 | Hàng đợi sắp lên top | Truy vấn vị trí 4–15 ở lần mới nhất, xếp theo lượt hiển thị, lấy 5 | Tạo việc "Sắp lên top: …" (ưu tiên Vừa), gợi ý sửa title/H1, thêm liên kết nội bộ |
| 7 | Tự đóng việc | Đã có sẵn (`closeIssues`): việc của tiêu chí tự đóng khi kiểm tra lại ra Pass, mở lại khi lỗi quay lại | Không đổi |

## Nguyên tắc
- Không trùng: đã có việc cùng tên chưa xong thì không tạo thêm.
- Chỉ tạo khi có đủ 2 lần lấy cách ≥ 6 ngày (riêng hàng đợi chỉ cần lần mới nhất).
- Bật/tắt riêng trong ngăn Chế độ tự động: `seoWatch` (tụt hạng), `strikeQueue` (sắp lên top). Mặc định bật.
- Việc do máy tạo ghi `created_by: "system"`, người dùng xóa hay sửa tự do.

Hàm thuần trong `src/autopilot.js`: `seoDigest(snaps)`, `planSeoIssues(digest, issues, cfg)`. Kiểm thử: tests/seo-tests.js mục 15.
