Bắt đầu dự án SEO Intelligence Workspace (Quy trình SEO A–Z) trong app GEO Workspace.

Đọc theo thứ tự, không đọc lịch sử dài khác:
1. CLAUDE.md và .claude/skills/quy-trinh-geo/SKILL.md (quy tắc bắt buộc).
2. docs/seo-flow/BLUEPRINT.md — định hướng đã chốt (mục 0–18) và đối chiếu code (mục 19).
3. HANDOFF.md: chỉ phần đầu, mục "Quy trình, quy luật dữ liệu, lỗi đã mắc" và 3 dòng cuối.
4. Khi cần chi tiết code: src/db.js (GEO.Repo, 17 bảng, activity_logs, issues), src/backup.js, src/gsc.js, src/webm.js, src/autopilot.js, src/excel.js, src/projects.js (mỗi dự án một kho IndexedDB).

Đã chốt:
- Một người vận hành nhiều dự án; sau mở rộng nhóm.
- Nguồn: GSC, GA4, Semrush, Ahrefs, Import Excel/CSV. Mọi nguồn có 2 cách: API và Import thủ công.
- Tự động hóa tối đa theo trục Thu thập → Chuẩn hóa → Phân tích → Phát hiện → Đề xuất → Phê duyệt → Thực thi → Đánh giá. Người dùng chỉ phê duyệt quyết định quan trọng; không tự thay đổi website.
- Mở rộng app hiện có, không làm app riêng. Code mới ở file riêng (src/seo-*.js), dùng lại bảng và module sẵn có theo mục 19.1.

Việc của phiên này (CHƯA CODE):
1. Viết docs/seo-flow/du-lieu-chung.md — hợp đồng dữ liệu chi tiết: từng loại dữ liệu (tên bảng, trường, kiểu, khóa chống trùng, bên ghi, bên đọc, Raw/Derived/Manual, phiên bản), map vào bảng có sẵn (activity_logs, issues, competitors, app_meta, crawl_pages); ưu tiên seo.kw, seo.pages, seo.kw_page, seo.rank, Action, Change Log, Sync; cách nâng DB_VERSION và chuyển đổi bản sao lưu cũ; chỉ mục nhẹ cho nhiều dự án.
2. Viết docs/seo-flow/tu-dong-hoa.md — từng luồng tự động: điều kiện kích hoạt, đầu vào, thuật toán, đầu ra, điều kiện xác nhận, xử lý lỗi; lưu ý lịch chỉ chạy khi app mở (bù kỳ lỡ), nâng cấp từ autopilot.js.
3. Tạo docs/seo-flow/tien-do.md và ghi một dòng HANDOFF.

Cách làm việc: trả lời tiếng Việt, ngắn, ưu tiên bảng. Thiếu dữ liệu thực tế hoặc kiến thức thì hỏi trước. Viết xong gửi file cho mình duyệt; chỉ code đợt 0 khi mình duyệt cả 2 tài liệu.
