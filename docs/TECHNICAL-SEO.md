# Technical SEO — bản 2 (22/12/2026)

Người dùng góp ý bản 1 "có thực sự là technical SEO không", duyệt "Làm lại". Bản 1 lẫn việc on-page, trùng Internal Links và thiếu tình trạng index thật.

Màn trả lời: **Google vào được, index được và đã index trang nào; trang rơi ở bước nào.**

- Menu: Kiểm tra › Technical SEO (`techseo`). Logic: `src/tech.js` (`GEO.Tech.scan`), hỏi index: `src/gindex.js` (`GEO.GIndex`). Không đổi kết luận Audit, không đổi Technical health.
- Trên cùng: 4 bước **Quét được → Cho phép index → Google đã index → Có click**. Dưới: thanh Hỏi Google, lọc 6 nhóm, bảng vấn đề, dòng dẫn sang Crawled Pages và Internal Links.

## 4 bước
| Bước | Đếm gì |
|---|---|
| Quét được | Trang HTML trả 200 (mỗi trang một lần) trên tổng URL đã quét |
| Cho phép index | Trong số đó: không noindex, canonical về chính nó |
| Google đã index | Kết quả hỏi Google (URL Inspection), trên số trang ĐÃ HỎI. Chưa hỏi thì ghi "Chưa đủ dữ liệu" |
| Có click | Trang có click trong kỳ Search Console gần nhất. Không có số liệu GSC thì "Chưa đủ dữ liệu" |

## 6 nhóm
| Nhóm | Vấn đề |
|---|---|
| Thu thập | Sitemap hỏng hoặc không có · Sitemap chứa trang không nên có (gồm trang bị robots.txt chặn) · robots.txt lỗi máy chủ · 404/410/4xx · Vòng lặp chuyển hướng · Chuyển hướng nhiều bước · Chưa tải được (Cần kiểm tra lại) |
| Lập chỉ mục | Từ Google: đã quét chưa index · biết nhưng chưa quét · chưa biết · chọn canonical khác · soft 404 · gặp lỗi · bị robots.txt chặn · còn thấy noindex/chuyển hướng · lý do khác. Từ lần quét: canonical sang tên miền khác, sang trang khác, noindex, thiếu canonical |
| Tốc độ | LCP, CLS, TBT, phản hồi máy chủ theo lần PageSpeed gần nhất của từng URL (đo thử, ưu tiên di động; không phải số thực tế, không có INP) · Phản hồi chậm lúc quét |
| JavaScript | H1 chỉ có sau khi chạy JavaScript · Phần lớn chữ chỉ có sau JavaScript · Schema chỉ có sau JavaScript |
| Bảo mật và ngôn ngữ | Chưa HTTPS · Tài nguyên HTTP trong trang HTTPS · Thiếu khai báo ngôn ngữ · hreflang thiếu x-default |
| Schema | JSON-LD lỗi · Trang sản phẩm thiếu Product · Trang không có schema |

Mức: Lỗi · Cảnh báo · Cần kiểm tra lại · Đạt · Chưa đủ dữ liệu (không tính là đạt).

- On-page (title, mô tả, H1, tiêu đề, ít chữ) xem ở Crawled Pages; bản 2 thêm Title trùng, Mô tả trùng, Thiếu mô tả vào màn đó (chỉ hiển thị, không tính vào Technical health).
- Link hỏng, trang mồ côi xem ở Internal Links.

## Hỏi Google (URL Inspection API)
- Dùng đăng nhập Search Console sẵn có (quyền chỉ đọc) và site đã chọn ở Web Analytics.
- Chỉ hỏi trang cho phép index và thuộc site đã chọn. Thứ tự: chưa hỏi mà chưa có hiển thị trên Google → chưa hỏi → hỏi đã lâu nhất. Kết quả dưới 7 ngày không hỏi lại, trừ khi bấm "Hỏi lại" ở một vấn đề.
- Trần 2.000 lượt mỗi ngày mỗi site; app tự đếm và dừng khi Google báo hết lượt. Chạy 4 trang cùng lúc, lưu mỗi 20 trang, dừng được, chạy tiếp được.
- Lỗi của một URL không ghi thành "chưa index".
- Lưu meta `gidx` { site, day:{d,n}, map }, không vào file sao lưu, không đồng bộ (hỏi lại được). Xóa được ở Xóa dữ liệu quét.
- API chỉ đọc: không gửi yêu cầu lập chỉ mục được. Mỗi URL có link mở thẳng Search Console để tự bấm.

## Tạo việc
Một vấn đề một việc, tên `Technical SEO: <vấn đề>`. Còn việc chưa xong cùng tên thì không tạo thêm.
