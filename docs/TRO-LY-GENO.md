# Bé Geno — trợ lý nội bộ (16/12/2026, bản thử)

**Bật/tắt (16/12/2026):** mặc định bật. Cài đặt (chân thanh bên) › **Trợ lý Geno: Đang bật / Đang tắt** — bấm để đổi, nhớ trong localStorage `geno-on`. Tắt thì ẩn bé và bong bóng, không nhắc; bật lại thì hiện ngay ở trang đang mở.

Bé Geno là linh vật nổi ở góc phải dưới, đổi tư thế theo trang và sự kiện, nhắc việc bằng bong bóng. Chạy hoàn toàn trong app, không gửi dữ liệu ra ngoài.

## Ảnh
- `assets/geno/NN-ten.webp`: 24 tư thế, giữ kích thước gốc (~180–210 px, không phóng to), WebP không nén mất dữ liệu, nền trong suốt; thân bé tô đặc (lấp lỗ, thu vào 3 px), bỏ hẳn quầng sáng mờ ngoài thân (chỉ giữ phần alpha ≥ 0,42: vòng sáng, ngôi sao, đạo cụ), làm nét nhẹ. Đường dẫn có `?v=3` để tránh ảnh cũ trong bộ nhớ đệm. Cắt từ 2 ảnh ghép trong `assets/` (script cắt nằm ngoài dự án; xóa nền xanh đậm theo khoảng cách màu, bỏ chữ, chỉ giữ phần dính với thân bé).
- Chỉ tải ảnh của tư thế đang dùng.

- **01–12 (16/12/2026):** cắt lại từ `assets/geno-sheet-1-12.webp` (bảng nền trong suốt do người dùng gửi): cắt trong khung nét đứt (thu 3 px), bỏ 26 px chữ ở đáy, bỏ điểm alpha < 18, giữ quầng sáng gốc, kích thước gốc 171–210 px, WebP lossless. 13–24 vẫn là bản cắt từ ảnh nền tối. Ảnh `?v=4`.

- **02–12 (16/12/2026, bản neon):** cắt lại từ `assets/geno-sheet-neon.webp` (nền đen đặc, ô ~170 px), bỏ ô 01 (giữ Original bản nền trong suốt). Ngoài thân: tách nền đen theo độ sáng (alpha = độ sáng lớn nhất, chia lại màu), bỏ alpha < 0,1; thân: tô đặc (lấp lỗ có đệm 1 px để vật chạm mép ô không làm hỏng), chỉ giữ mảng > 400 điểm. Ảnh `?v=5`.

- **Geno 2.0 (16/12/2026, đang dùng):** cả 11 bé (01–04, 06–12) cắt lại từ `assets/Geno2.0.png` (nền trong suốt, cùng bố cục bảng đầu): không cắt cứng theo lưới: mỗi bé lấy vùng rộng thêm 70 px hai bên, mép trên ngay dưới dòng chữ hàng trên (y 257 / 492), mép dưới trên dòng chữ tên; giữ mảng hình dính với thân bé (kể cả phần lấn sang ô bên như trăng, vòng xoáy) và các mảnh nhỏ (sao, hạt lấp lánh) có tâm nằm trong ô của bé; xóa dấu ✦ góc; tự kiểm tra không ảnh nào chạm mép vùng cắt. Kích thước gốc 175–211 px, WebP lossless. Ảnh `?v=8`. Các ghi chú cắt từ bảng neon/bảng nền trong suốt trước đó không còn áp dụng.

## Chọn bé (18/12/2026: ngẫu nhiên toàn app, không gắn bé với trang)
Không còn bảng bé theo trang. Mọi trang dùng chung túi 47 bé (trừ Sleepy), xem mục "48 bé" bên dưới.

## Ưu tiên tư thế (`pose(area, st, now)`)
1. Đang chạy việc (`st.busy`): Tech-bot.
2. Sự kiện còn hiệu lực: good → Celebration, done → Super, bad → Original kèm lắc buồn.
3. Không thao tác ≥ 3 phút: Sleepy. Đã ngủ thì thao tác khác trong app (bấm, gõ, cuộn) không đánh thức; chỉ bấm vào Geno mới thức (đổi bé, nói "Mình dậy rồi!", không mở khung chat ở lần bấm đó). Ảnh 07-sleepy không có chữ zzz; chữ z bay là hiệu ứng CSS.
4. Còn lại: bé ngẫu nhiên đang có (`st.cur`, lấy từ túi khi đổi trang).
## Lời nhắc (`tips(facts)`)
Lấy từ dữ liệu đang có, theo thứ tự: link bị gỡ (→ Backlinks, mood bad) · bài quá hạn (→ Bảng bài viết, bad) · việc cần làm (→ Action Plan) · không có gì gấp (cozy). Tối đa 3 mục.
- Bong bóng tự hiện: khi mở app (lời chào theo giờ + mục đầu tiên) và khi có sự kiện; tối đa 3 lần mỗi phiên, cách nhau ≥ 90 giây (`canNudge`). Tự tắt sau 7 giây.
- Bấm bé: bong bóng có lời chào + các mục nhắc (nút Đi tới) + Thu nhỏ.

## Chuyển động (CSS, ảnh tĩnh)
Lơ lửng + bóng co giãn; thở; đổi tư thế "bụp"; vui (nhảy xoay) / buồn (lắc); kéo thả (nhớ vị trí, thả ra lắc lư); ngủ có chữ z bay. Tắt khi máy bật giảm chuyển động. Thu nhỏ thành chấm tròn 44px, bấm để hiện lại (nhớ giữa các lần mở).

## Chưa làm
Trợ lý hỏi đáp trong ngăn; bay tới nút cần chú ý; nghiêng theo chuột; tùy chọn trong Cài đặt.


## 24 bé, ngẫu nhiên không trùng (16/12/2026)
- Ảnh: 01–12 từ `assets/Geno2.0.png` (khôi phục 05 Geodetic), 13–24 từ `assets/Geno2.02.png` (Musician, Detective, Sports, Scientist, Builder, Photographer, Painter, Gamer, Cozy tea, Rain, Gardener, Pilot); cùng cách cắt theo mảng hình, lọc hạt nhiễu (mảnh nhỏ cần ≥ 25 điểm alpha > 60). Ảnh `?v=10`.
- Bỏ bảng bé theo trang. Mỗi lần đổi trang lấy bé kế tiếp trong `túi` 23 bé (trừ Sleepy) đã xáo ngẫu nhiên (`nextPick`); hết túi mới xáo lại, bé đầu túi mới khác bé vừa hiện. Túi và bé cuối lưu ở localStorage `geno-bag`, `geno-last` nên tải lại trang vẫn không lặp.
- Trạng thái đặc biệt giữ nguyên: bận → Tech-bot, vui → Celebration, buồn → Original, xong → Super, rảnh 3 phút → Sleepy.

## 48 bé — thêm 25–48 (18/12/2026)
- Ảnh 25–36 từ `assets/Geno2.03.webp`: Doctor, Firefighter, Baking, Magician, Scuba, Officer, Surfer, Camping, Farmer, Astronomer, Bookworm, Drummer. 37–48 từ `assets/Geno2.04.webp`: Barista, Athlete, Sherlock (Detective/Sherlock), Ninja, Fisherman, Safari, Nurse (Nurse/Medic), Rocker, Postman, Soccer, Ballerina, Inventor.
- Cắt như 13–24 (mảng hình theo ô, bỏ chữ tên, bỏ dấu ✦, lọc hạt < 25 điểm alpha > 60); thêm luật bỏ mảnh nằm xa thân bé > 40 px (tránh dính bong bóng ô bên). Kích thước gốc 137–205 px, WebP lossless, ảnh `?v=11`.
- Túi ngẫu nhiên giờ có 47 bé (trừ Sleepy). Trạng thái đặc biệt không đổi; bé mới chỉ xuất hiện khi đổi trang.

## Bỏ nút Thu nhỏ, công tắc trong Cài đặt (16/12/2026)
- Khung lời nhắc của bé không còn nút "Thu nhỏ bé".
- Cài đặt → "Trợ lý Geno" là công tắc bật/tắt (role=switch, aria-checked), bấm không đóng menu, ẩn ở bản dùng thử. Tắt thì bé ẩn trên mọi trang cho tới khi bật lại (localStorage `geno-on`).

## Khung chat Geno (16/12/2026)
Bấm bé → mở khung 360×480 cạnh bé (tự né mép màn hình). Đầu khung: ảnh bé đang hiện, "Geno", nút đóng. Hai tab:

### Tab "Đang xử lý"
- Việc chạy trong app báo cho Geno qua `GEO.Geno.job(id, {name, total, go, stop})`, `jobTick(id, done, total)`, `jobEnd(id, {ok, text, go})`. Hàm thuần `jobsApply(list, action, now)` giữ danh sách.
- Thẻ việc: tên, thanh tiến độ `done/total` (không có total → thanh chạy vô định), thời gian còn lại `eta(job, now)` = (now − bắt đầu) / done × (total − done), chỉ hiện khi done ≥ 3; nút Dừng nếu có `stop`.
- Có việc chạy: bé Tech-bot, nhắn "Geno đang {tên}, bạn đợi chút nhé!". Khung đang đóng → bong bóng nhỏ "Đang xử lý N việc…" trên bé, bấm vào mở tab này.
- Xong: bé Celebration, tin kết quả + nút "Xem kết quả". Lỗi: bé Original buồn, lý do + nút "Thử lại" (nếu việc có `retry`).
- Lịch sử: 10 việc gần nhất (mới nhất trên cùng).
- Việc nối lần này: kiểm tra backlink (`links`), quét trang (`crawl`, theo `GEO.Crawler.onChange`), xuất Excel (`export`, không có total).

### Tab "Hỏi Geno" (nội bộ, theo từ khóa, không AI ngoài)
- `answer(q, ctx)` → `{text, links:[{t, go}]}`. Bỏ dấu, chữ thường rồi so ý theo thứ tự:
  1. Việc hôm nay ("hom nay", "lam gi", "viec") → việc cần làm, bài quá hạn, link bị gỡ.
  2. Số liệu: "diem"/"geo score" → điểm GEO; "go"/"mat"/"lost" + "link" → link bị gỡ; "qua han"/"tre" → bài quá hạn; "backlink" → số link sống.
  3. Giải thích: "la gi"/"nghia"/"giai thich" + thuật ngữ trong bảng `GLOSS` (anchor, nofollow, cannibalization, entity, geo, schema, backlink, topical map, striking distance, e-e-a-t).
  4. Tìm đường: tên trang hoặc từ khóa trang (`NAV` app truyền vào bằng `setNav`) → nút "Đi tới …" (tối đa 3).
  5. Không hiểu → "Mình chưa hiểu…" + gợi ý.
- Gợi ý nhanh: `suggest(area)` 3–4 câu theo trang (mặc định: Hôm nay làm gì?, Điểm GEO bao nhiêu?, Backlink nào bị gỡ?, Anchor là gì?).
- Geno không tự thao tác; chỉ đưa nút để người dùng bấm.
- Lịch sử chat lưu localStorage `geno-chat-{dự án}` (tối đa 40 tin); nút "Xóa lịch sử".
- Khung lời nhắc cũ (lời chào, nhắc việc) vẫn là bong bóng nhỏ; bấm bé giờ mở khung chat.
## Kho kiến thức SEO/GEO (16/12/2026, đợt 1)
- File `src/geno-kb.js` → `GEO.GenoKB = [{id, g, q, k, a, go, rel, upd}]`: g = nhóm, q = câu hỏi chuẩn, k = từ khóa/đồng nghĩa (không dấu), a = trả lời 2–4 câu, go = trang app liên quan (tùy chọn), rel = id mục liên quan, upd = ngày cập nhật.
- Nhóm đợt 1: `geo` (GEO / AI Search), `tech` (Kỹ thuật), `app` (Cách dùng app). Đợt sau: cơ bản, on-page, nội dung, off-page, local, đo lường.
- Tìm: `kbSearch(q, kb)` bỏ dấu, tách từ; điểm = từ khóa k khớp nguyên cụm ×3 + từ trong q chuẩn ×1; bỏ từ dừng (la, gi, cua, the, nao, sao, co, khong, nen, lam…). Lấy mục điểm cao nhất nếu ≥ 3; trả thêm tối đa 3 mục liên quan (rel) làm gợi ý bấm.
- Thứ tự trong `answer`: việc hôm nay → số liệu dự án → kho kiến thức → bảng GLOSS cũ → tìm trang → không hiểu. Không có trong kho thì nói không biết, không bịa.
- File duyệt: `docs/GENO-KIEN-THUC.md` sinh từ kho (nhóm → câu hỏi → trả lời) để người dùng duyệt nội dung.
- **Đợt 2 (16/12/2026):** thêm nhóm `onpage` (On-page) và `content` (Nội dung), khoảng 40 mục. Kiểm thử yêu cầu mỗi nhóm ≥ 15 mục và tổng ≥ 100.
- **Đợt 3 (16/12/2026):** thêm nhóm `basic` (SEO cơ bản), `offpage` (Off-page), `local` (Local SEO), `measure` (Đo lường). Kiểm thử yêu cầu mỗi nhóm ≥ 12 mục, đủ 9 nhóm, tổng ≥ 150.

## Tìm theo từ khóa, câu liên quan thành nút (16/12/2026)
- `kbSearch` chấm điểm mỗi cụm từ khóa k: khớp liền cụm +3 (cụm ≥ 2 từ thêm +1); không liền nhưng câu hỏi có đủ mọi từ của cụm (≥ 2 từ) +2; từ trong câu bắt đầu bằng từ khóa một chữ dài ≥ 4 (backlinks → backlink) +2. Cộng thêm 1 cho mỗi từ (bỏ từ dừng) trùng câu hỏi chuẩn. Ngưỡng ≥ 3.
- Câu hỏi liên quan không hiện trong tin nhắn nữa; sau câu trả lời của Geno, hàng gợi ý phía dưới hiện các câu liên quan (tối đa 4, có nhãn "Liên quan"). Hỏi câu khác không có liên quan → quay về gợi ý theo trang.
## Câu hỏi có sẵn và ghi chú giới hạn (16/12/2026)
- Không nối AI ngoài; chỉ nhập chữ. Khung chat có 3 tab: **Hỏi Geno**, **Câu hỏi có sẵn**, **Đang xử lý**.
- Tab Câu hỏi có sẵn: `catalog()` trả danh sách nhóm theo thứ tự `GenoKB.GROUPS` (SEO cơ bản, GEO / AI Search, Kỹ thuật, On-page, Nội dung, Off-page, Local SEO, Đo lường, Cách dùng app), mỗi nhóm kèm số câu và các câu hỏi chuẩn. Hiển thị dạng mục xổ xuống (mở một nhóm một lúc), có ô lọc nhanh theo chữ. Bấm câu → chuyển sang tab Hỏi Geno và trả lời.
- Ghi chú `NOTE` = "Geno chỉ có thể giúp bạn nội dung liên quan đến nội bộ tool, không thể thay thế tác vụ của 1 AI agent." hiện một dòng chữ nhỏ dưới thanh tab (tab Hỏi Geno và Câu hỏi có sẵn) và nối vào câu trả lời khi Geno không hiểu.- Tìm trang chỉ khi câu có từ chỉ đường (mở, đi tới, trang, xem, ở đâu, vào, tìm) hoặc chứa nguyên tên trang; tránh hiểu nhầm câu ngoài phạm vi ("viết giúp mình một bài thơ") thành nút đi tới trang.

## Bỏ tab Đang xử lý (16/12/2026)
- Khung chat còn 2 tab: Hỏi Geno, Câu hỏi có sẵn. Bỏ bong bóng "Đang xử lý N việc… Xem".
- Vẫn giữ theo dõi việc ngầm: đang chạy → bé Tech-bot, dòng phụ đầu khung "Đang xử lý, bạn đợi chút nhé"; xong → Celebration + bong bóng kết quả; lỗi → Original buồn + lý do.

## Báo chờ, khen khi dùng lâu, trả lời chậm, nút góc trên (16/12/2026)
- Khi một việc dài bắt đầu (quét trang, kiểm tra backlink, xuất Excel): bong bóng "Geno đang {tên việc}, bạn đợi chút nhé!" (không tính vào giới hạn 3 lần nhắc), bé Tech-bot.
- Thời gian dùng: cộng dồn mỗi phút khi tab đang hiện (`document.visibilityState === "visible"`), lưu theo ngày ở localStorage `geno-use` ({d, m}). `praise(m, said)` trả lời khen ở mốc 60, 120, 180 phút (mỗi mốc một lần/ngày, `said` = danh sách mốc đã khen): 60 → khen chăm chỉ; 120 → khen + nhắc nghỉ mắt; 180 → nhắc nghỉ ngơi. Kèm bé Celebration nhảy.
- Trả lời chậm: sau khi gửi câu hỏi, hiện bong bóng "Geno đang gõ…" (3 chấm nhảy) `typeDelay(text)` = 500 ms + 12 ms/ký tự, tối đa 1.600 ms, rồi mới hiện câu trả lời. Không gửi câu mới khi đang gõ.
- Đầu khung chat: nút "Xóa lịch sử" (biểu tượng thùng rác, có chữ gợi ý) và nút × "Kết thúc trò chuyện" ở góc phải; bỏ nút Xóa lịch sử cuối danh sách tin nhắn.
## Kiến thức V2 đợt 1–2 (16/12/2026)
- Mục 1–79 (SEO cơ bản, GEO/AI Search, Kỹ thuật, On-page) thay bằng nội dung đã kiểm định: bỏ quy tắc cứng (3–6 tháng, 50–60 ký tự, 40–60 chữ, 1 H1), phân biệt crawl/index/ranking, robots.txt/noindex, canonical là tín hiệu, 404 không mặc định là lỗi, Googlebot khác bot AI, schema không bảo đảm rich result.
- Thêm biến thể cách hỏi (từ khóa không dấu) cho cả 79 mục; bản duyệt docs/GENO-KIEN-THUC.md có dòng 'Cách hỏi Geno nhận ra' cho mọi mục.

## Kiến thức V2 đợt 3 – hoàn tất 157 mục (16/12/2026)
- Mục 80–157 thay theo bản kiểm định (Content, Off-page, Local, Đo lường, Cách dùng app). Mục app đối chiếu code: 156 đổi thành 'Geno báo đang xử lý thế nào?' (tab đã bỏ), 157 chỉ đúng công tắc Trợ lý Geno trong Cài đặt; 137 nói rõ app không tự nối Looker Studio.
- Chấm điểm tìm kiếm: cụm từ khóa liền nhiều chữ được điểm 2×số chữ (trước là 4) để cụm dài, cụ thể thắng cụm ngắn chung.

## Khung chat gọn hơn (16/12/2026)
- Hàng Gợi ý/Liên quan: 1 dòng, cuộn ngang (lăn chuột cũng cuộn ngang), nhãn bên trái bấm để thu gọn/mở (nhớ ở geno-sugfold).
- Ghi chú giới hạn chỉ tự hiện lần đầu mở chat (geno-noteseen); sau đó ẩn, xem lại bằng nút i ở cuối thanh tab.
- Chiều cao khung chat tối đa 600 px (trước 480), vẫn trừ 24 px nếu màn thấp hơn.

## Đọc và phân tích số liệu (16/12/2026)
- Xem docs/GENO-SO-LIEU.md. Module src/geno-data.js (GEO.GenoData: detect, period, analyze); answer() gọi trước kho kiến thức, câu kiến thức đi tiếp xuống kho.
- Biểu tượng tab trình duyệt đổi sang logo GEOXSPACE (assets/favicon.png, 128×128, cắt từ logo-geoxspace-icon.png).

## Số liệu đợt C + D (16/12/2026)
- Thêm 4 ý định: bài trùng từ khóa, chủ đề thiếu bài, liên kết nội bộ, tỉ lệ anchor. Dự án mẫu báo không có dữ liệu quét.
- Mở dự án: Geno tự nhắc biến động (click 7 ngày ±30%, backlink vừa bị gỡ, bài quá hạn), mỗi loại 1 lần/ngày/dự án. Chi tiết: docs/GENO-SO-LIEU.md.

## Số liệu đợt E (16/12/2026)
- 4 ý định: dữ liệu và độ tin cậy, tra 1 từ khóa / URL, chẩn đoán biến động (quan sát, giả thuyết, cách kiểm tra), nhiều hiển thị ít click. Giá trị kinh doanh của trang = phiên + chuyển đổi GA4. Chi tiết: docs/GENO-SO-LIEU.md.

## Khen theo kết quả, nhắc nghỉ (16/12/2026) — thay khen theo mốc 60/120/180 phút
Lý do: app để tiết kiệm thời gian; khen vì ngồi lâu là ngược mục tiêu.

| Khi nào | Geno nói | Số lần |
|---|---|---|
| Xong 3 việc trong ngày (đếm từ lúc mở app, theo dự án) | "Xong 3 việc rồi, nhanh gọn ghê! 👏" | 1 lần/ngày/dự án |
| Việc P1 cuối cùng chuyển sang Xong | "Hết việc P1 rồi 🎉 …" | 1 lần/ngày/dự án |
| Việc tạo hôm nay, xong hôm nay | "Tạo hôm nay, xong luôn hôm nay. Nhanh ghê!" | 1 lần/ngày/dự án |
| Điểm GEO tăng so với lần Geno thấy trước | "Điểm GEO lên 71 → 75! 🎉" | mỗi lần tăng |
| Mở app được 90 phút (**tính cả khi tab chạy nền**, miễn tab còn mở) | "Bạn mở app 90 phút rồi. Nghỉ mắt chút, nhìn xa 20 giây nhé." | 1 lần/ngày; nếu lúc đó tab đang ẩn thì nói khi quay lại tab |

- Cách nhận biết: Geno so ảnh chụp Action Plan (id, trạng thái, ưu tiên, ngày tạo) và điểm GEO giữa các lần làm mới (15 giây/lần). Lần đầu thấy dự án chỉ ghi nhận, không khen.
- Mỗi lần chỉ 1 bong bóng; khen mạnh nhất được ưu tiên (Hết P1 > 3 việc > nhanh gọn); không hiện khi khung chat đang mở hoặc Geno thu nhỏ.
- Hàm thuần: `GEO.Geno.wins(prev, now, seen, today)`, `GEO.Geno.breakDue(minutes, seen, today)`.

## Tóm tắt đầu ngày, nhắc lịch định kỳ, thêm việc từ câu trả lời (18/12/2026)

### Nhắc lịch định kỳ — `GEO.Geno.dueList(s, today)`
`s = { crawlAt, linksAt, linksN, gscLast }` (ngày ISO hoặc null). Trả danh sách `{key, text, go}` theo thứ tự:

| key | Điều kiện | Câu | Đi tới |
|---|---|---|---|
| crawl | Đã từng quét (`crawlAt`) và cách hôm nay > 30 ngày | "Đã N ngày chưa quét lại website." | #pages |
| links | Có ≥ 1 backlink và chưa kiểm tra lần nào hoặc lần cuối > 7 ngày | "Đã N ngày chưa kiểm tra lại backlink." / "Chưa kiểm tra backlink lần nào." | #cs_links |
| gsc | Có dữ liệu GSC và ngày cuối của dữ liệu cách hôm nay > 7 ngày | "Dữ liệu Search Console mới tới DD/MM, nên cập nhật." | #webm |

Chưa từng quét / chưa có GSC → không nhắc (thiếu dữ liệu không phải lỗi). Mốc 30/7/7 ngày là mặc định của app, chưa có cài đặt riêng.

### Tóm tắt đầu ngày — `GEO.Geno.brief(alerts, c, due, seen, today)`
- Lần mở dự án đầu tiên mỗi ngày (lưu `geno-brief-{dự án}` = ngày), thay cho bong bóng nhắc biến động.
- Thứ tự dòng: biến động (`GenoData.alerts`: click ±30%, backlink vừa bị gỡ, bài quá hạn) → việc cần làm hôm nay ("Hôm nay có N việc cần làm, đầu tiên: …", lấy `data.tasksN`, `data.tasks[0]`) → nhắc lịch. Tối đa 3 dòng, mỗi dòng có nút "Xem →" riêng.
- Không có dòng nào → không hiện. Đã hiện hôm nay → trả null (các lần sau trong ngày dùng nhắc biến động như cũ).
- Có biến động xấu (drop, lost) → Geno buồn; còn lại → vui.

### Thêm việc từ câu trả lời — `GEO.Geno.taskFrom(intentId, r)`
- Chỉ với câu trả lời số liệu thuộc 8 ý định: striking (Đẩy từ khóa gần top), decay (Xử lý trang đang tụt), cannibal (Xử lý bài trùng từ khóa), gaps (Viết bài cho chủ đề còn thiếu), ilinks (Bổ sung liên kết nội bộ), anchor (Cân lại tỉ lệ anchor), diagnose (Kiểm tra nguyên nhân biến động), lowctr (Cải thiện CTR trang nhiều hiển thị).
- Bỏ qua khi câu trả lời báo thiếu dữ liệu (bắt đầu bằng "Chưa", "Không có", "Dự án mẫu").
- Trả `{title: "Geno: " + tên việc, description: câu trả lời}`. Dưới tin nhắn có nút "+ Thêm vào Action Plan"; bấm → app tạo việc (P3, nguồn thủ công), nút thành chữ "✓ Đã thêm vào Action Plan". Đã có việc mở cùng tên → báo "Việc này đã có trong Action Plan", không tạo trùng.
- Dự án mẫu và tab chỉ xem: không hiện nút.
## Hỏi thăm, an ủi, chúc (18/12/2026)
Người dùng làm **thứ Hai – thứ Bảy**, nghỉ **Chủ nhật** (chốt 19/12/2026); thứ Hai là đầu tuần. Xưng "mình – bạn", tối đa 1 biểu tượng cảm xúc mỗi câu. Mỗi loại có 3–5 câu, chọn ngẫu nhiên.

### Lời chào trong ngày — `GEO.Geno.careOf(now, lastSeen, said, rnd)`
Thay lời chào lúc mở app; mỗi loại tối đa 1 lần/ngày (localStorage `geno-care` = {d, said}). Ưu tiên:

| key | Khi nào | Bé |
|---|---|---|
| holiday | 01/01, 30/04, 02/09, 24–25/12; Tết âm mùng 1–3 (2027: 06/02, 2028: 26/01, 2029: 13/02, 2030: 03/02) | Celebration |
| rest | Chủ nhật (ngày nghỉ) | bé đang có |
| back | Lần mở trước cách ≥ 3 ngày (`geno-seen`) | Celebration |
| week | Thứ Hai (đầu tuần) | Celebration |
| eve | Thứ Bảy từ 14h (mai nghỉ) | Celebration |
| late | Từ 21h đến trước 5h | Sleepy |
| morning | Trước 11h | bé đang có |

Không khớp loại nào hoặc đã nói hôm nay → lời chào cũ (chào theo giờ + việc đầu tiên). Câu chào giữ nối "Có N việc…" phía sau nếu có việc.

### An ủi — ghép sau câu báo tin, không thêm bong bóng
| key | Khi nào |
|---|---|
| comfort_drop | Tóm tắt / nhắc biến động có click giảm hoặc backlink bị gỡ |
| comfort_err | Việc chạy bị lỗi (`jobEnd` ok = false) |
| comfort_busy | Bài quá hạn ≥ 3 |

### Chúc may mắn
- `luck`: khi bắt đầu việc dài (quét, kiểm tra backlink, xuất file), ghép sau "Geno đang …, bạn đợi chút nhé!".

Hàm thuần: `GEO.Geno.CARE` (kho câu), `GEO.Geno.careLine(key, rnd)`, `GEO.Geno.careOf(...)`, `GEO.Geno.holiday(dateStr)`.
## Hiểu câu hỏi tốt hơn (23/12/2026)
Người dùng: "vấn đề là geno không nhận định được câu hỏi". Đo bằng 120 câu kiểu người dùng thật (`tests/geno-bank.js`, soạn trước khi sửa, nửa B giữ kín): bản cũ đúng 38/60 ở mỗi nửa. Không dùng AI, không gọi mạng. File `src/geno-nlu.js` (`GEO.GenoNLU`).
1. **Chuẩn hóa** (`clean`): bỏ dấu, đổi chữ viết tắt (ko, đc, j, ntn, gg, kw…), sửa lỗi gõ của thuật ngữ (backlik → backlink). Chỉ sửa về danh sách thuật ngữ, không sửa tiếng Việt thường để khỏi đổi nghĩa.
2. **Cách nói đời thường** (`MORE`): thêm cách hỏi cho từng câu trong kho và từng ý định số liệu.
3. **Xếp hạng** (`rank`): so câu hỏi với mọi câu trong kho và ý định, từ hiếm nặng hơn từ phổ biến, từ lạ kéo điểm xuống.
4. **Chưa chắc thì hỏi lại**: "Ý bạn là câu nào dưới đây?" kèm 2–3 nút. Không đủ gần câu nào thì nói chưa hiểu, không đoán bừa.
5. **Câu nối tiếp** ("Vì sao?", "Cách sửa?"): ghép với câu ngay trước.
- Khớp cụm từ chắc chắn của bản cũ vẫn được ưu tiên.
6. **Đồng nghĩa và từ vùng miền** (`SYN`): đổi cả câu hỏi lẫn kho về một cách viết (vô → vào, tiệm/quán → cửa hàng, bản đồ → map…). Câu nhiều vế: chấm cả câu và từng vế.
7. Lựa chọn khi hỏi lại hiện thành nút chữ ngay trong tin nhắn (`opts`).

Đo khách quan: bộ D (80 câu, người viết không xem thuật toán), chấm trước khi chỉnh theo nó: bản cũ đúng 32/80; bản mới đúng 42/80, thêm 18/80 hỏi lại có đáp án đúng, sai 13, chưa hiểu 7. Sau đó mới thêm lớp đồng nghĩa, nên con số 47 + 26 hiện nay không còn là đo khách quan. Muốn tốt hơn: gom câu thật Geno không hiểu, hoặc thử mô hình hiểu nghĩa nhỏ trong trình duyệt.

## Quy tắc viết câu trả lời (23/12/2026)
Người dùng: "Geno trình bày khó hiểu và dài dòng".
- Dòng đầu trả lời thẳng câu hỏi (in đậm, ≤ 120 ký tự). Sau đó tối đa 3 ý, mỗi ý một dòng `- `. Cả câu ≤ 240 ký tự. Dùng từ thường, thuật ngữ thì giải thích.
- Không bảo đảm quá mức: giữ các giới hạn quan trọng của bản kiểm định V2. Bản đầy đủ nằm ở trường `more`, hiện khi bấm "Xem thêm".
- Câu số liệu (`geno-data.js`): dòng đầu là kết luận; nguồn, khoảng thời gian, cách lọc đặt sau dòng trống (`\n\n`) để vào "Xem thêm".
- `fmtMsg(text, more)` dựng tin nhắn.
