# App .exe + Cổng đăng nhập + Đồng bộ nhóm (BẢN THIẾT KẾ — CHỜ DUYỆT)

Ngày: 21/12/2026. Trạng thái: Đợt 1 xong (src/auth.js, cấu hình nhóm gắn sẵn). Đợt 2 chưa code.

## 1. Vấn đề
Dữ liệu (dự án, số liệu GSC/GA4, site/property đã chọn) chỉ nằm trong trình duyệt từng máy.
Cùng email nhưng máy 2 không thấy gì của máy 1. Nhóm không xem chung được.

## 2. Đã chốt với người dùng
| Mục | Chốt |
|---|---|
| Người dùng | Mình và nhóm (không bán, không gói trả phí) |
| Dạng app | App .exe riêng (vẫn giữ bản web steveseo.github.io) |
| Đăng nhập | Google + email/mật khẩu |
| Lưu dữ liệu | Firebase gói Spark miễn phí (Auth + Firestore) |
| Dùng chung | Cần: nhiều tài khoản xem/sửa chung một dự án |

Đo thực tế máy 1 (21/12/2026): IndexedDB 41,5 MB → nén còn ước ~5–8 MB, dưới 1% gói 1 GB.

## 3. Cấu trúc
| Phần | Cách làm |
|---|---|
| .exe | Tauri (nhẹ, miễn phí) bọc nguyên app web hiện tại. Không mua chữ ký số → Windows cảnh báo lần đầu (More info → Run anyway). Bản mới đặt trên GitHub Releases, app tự báo cập nhật. |
| Đăng nhập | Firebase Auth: Google, email/mật khẩu, quên mật khẩu. Mật khẩu do Firebase giữ, app không lưu. |
| Dữ liệu trên mây | Firestore. Mỗi dự án = 1 tài liệu chính + các gói con (GSC, GA4, quét, kết luận), nén gzip, chia mảnh < 900 KB. |
| Trên máy | Vẫn giữ IndexedDB làm bản sao: mất mạng vẫn xem/sửa, có mạng thì đẩy lên. |
| Không lên mây | API key, Client ID, token Google, tùy chọn giao diện riêng của máy. |

## 3b. Tách dữ liệu theo tài khoản (chốt 21/12/2026)
| Việc | Cách làm |
|---|---|
| Mỗi tài khoản chỉ thấy dữ liệu của mình | Đăng nhập Công ty A → chỉ dự án của A; đổi sang B → chỉ dự án của B |
| Kho trên máy | Tách theo tài khoản: IndexedDB `geo-workspace` + hậu tố uid; localStorage dự án (`geo-projects`, `geo-current`) cũng theo uid. "Dùng không đăng nhập" giữ kho hiện tại (không hậu tố) |
| Dữ liệu cũ | Lần đầu đăng nhập: hỏi "Đưa N dự án vào tài khoản …?". Không → vẫn ở chế độ không đăng nhập. Không tự xóa |
| Đăng xuất | Ẩn dữ liệu tài khoản đó (giữ kho trên máy để mở nhanh lần sau) |
| Thanh trên cùng | Hiện tài khoản đang dùng |
| Client ID / API key | Lưu theo tài khoản trên máy (A và B dùng Client ID khác nhau được). Không lên mây |
| Firestore Security Rules | Chỉ chủ/thành viên dự án đọc ghi; thử thẳng API bằng tài khoản khác phải bị từ chối |
| Khách ngoài nhóm | Dùng chung project Firebase nhóm; riêng tư nhờ Security Rules. Chủ Firebase vẫn xem được qua trang quản trị. Mã hóa đầu-cuối (khách tự đặt mật khẩu dữ liệu) để đợt sau |

## 4. Nhóm & quyền
| Vai trò | Quyền |
|---|---|
| Chủ dự án | Mọi quyền, mời/xóa thành viên, xóa dự án |
| Biên tập | Lấy số liệu, sửa kết luận, quét |
| Người xem | Chỉ xem |

- Mời bằng email; người được mời đăng nhập đúng email đó là thấy dự án.
- Quyền kiểm tra bằng Firestore Security Rules (phía máy chủ), không chỉ ẩn nút.
- Số liệu GSC/GA4 người A lấy về thì người B xem được, không cần B có quyền GSC/GA4.

## 5. Đồng bộ
| Lúc | Hành vi |
|---|---|
| Mở app / đăng nhập | Tải danh sách dự án mình có quyền; gói nào trên mây mới hơn thì tải về |
| Sau khi sửa | Gom 30 giây rồi đẩy lên |
| Đang mở mà người khác sửa | Nhận thay đổi tự động (lắng nghe Firestore), hiện "Ngọc vừa cập nhật GSC" |
| Hai người sửa cùng gói | Gói số liệu: giữ bản lấy sau. Kết luận người dùng: gộp theo từng cặp/URL; trùng đúng một mục thì hỏi, không tự xóa |
| Thanh trên cùng | Chữ màu: ✓ Đã đồng bộ 10:32 · ! Chưa đồng bộ · ✕ Mất mạng |

## 6. Chuyển dữ liệu cũ
Lần đầu đăng nhập: hỏi "Đưa N dự án trên máy này lên tài khoản?". Đưa lên xong vẫn giữ bản trên máy. Trùng tên dự án đã có trên mây → hỏi gộp hay tạo bản riêng.

## 7. Giao diện thêm
- Màn đăng nhập (trước khi vào app). Có nút "Dùng không đăng nhập" để chạy như hiện nay.
- Mục "Tài khoản" gộp vào menu cài đặt có sẵn (không thêm mục menu trái mới).
- Trong dự án: nút "Chia sẻ" → danh sách thành viên + vai trò.

## 8. Chia đợt
| Đợt | Nội dung | Kiểm thử |
|---|---|---|
| 1 | Firebase Auth + màn đăng nhập + chế độ không đăng nhập | Đăng nhập Google/email, đăng xuất, quên mật khẩu |
| 2 | Tách kho theo tài khoản + đẩy/tải dự án của 1 người, nén + chia mảnh, chuyển dữ liệu cũ, Security Rules cơ bản | 2 trình duyệt cùng tài khoản thấy giống nhau; mất mạng rồi có mạng lại |
| 3 | Chia sẻ nhóm, vai trò, Security Rules | Người xem không ghi được (thử thẳng API) |
| 4 | Đóng gói .exe Tauri + tự cập nhật | Cài trên Windows sạch |

## 9. Người dùng phải tự làm (mình hướng dẫn từng bước)
1. Tạo project Firebase (miễn phí, không cần thẻ).
2. Bật Authentication: Google + Email/Password.
3. Tạo Firestore.
4. Gửi mình đoạn cấu hình web (apiKey Firebase là mã công khai, không phải bí mật).

## 10. Rủi ro
| Rủi ro | Xử lý |
|---|---|
| Vượt 20.000 lượt ghi/ngày | Gom ghi 30 giây; ước nhóm nhỏ chỉ vài nghìn lượt/ngày |
| Gói > 1 MB | Nén + chia mảnh |
| Firebase dừng phục vụ khi vượt hạn mức | App vẫn chạy bằng bản trên máy, đồng bộ lại ngày hôm sau |
| Lộ dữ liệu khách | Security Rules theo thành viên dự án; kiểm thử bằng tài khoản không có quyền |

## 11. Đợt 2 — đã làm (21/12/2026)
| Phần | Cách làm |
|---|---|
| Kho theo tài khoản | `projects.js`: hậu tố `-u<12 ký tự uid>` cho IndexedDB và danh sách dự án. `auth.js` ghi `geo-acct` rồi tải lại trang khi đăng nhập/đăng xuất. Chưa đăng nhập → kho cũ |
| Nội dung đồng bộ | Đúng file sao lưu (`GEO.Backup.build`) → gzip → base64 → mảnh 700 KB. Tải về kiểm tra mã SHA-256 bằng `GEO.Backup.inspect` rồi mới thay |
| Firestore | `projects/{project_id}` {owner, email, name, domain, hash, n, size, at, by} + `projects/{id}/chunks/{i}` {d} |
| Khi nào đẩy | Bắt mọi lệnh ghi của Repo (và `setMeta` cho mục cài đặt dự án) → gom 30 giây; ẩn tab cũng đẩy. Hash không đổi thì không ghi |
| Khi mở app | Thêm dự án trên mây vào danh sách; dự án đang mở: `decide()` → đẩy / tải / hỏi |
| Hai nơi cùng sửa | Khung hỏi "Giữ bản trên máy này" / "Dùng bản trên mây" |
| Máy khác vừa lưu | Lắng nghe tài liệu dự án đang mở → báo "Có bản mới hơn" + nút Tải bản mới (không tự thay khi đang làm) |
| Dự án cũ | Lần đầu đăng nhập: hỏi đưa vào tài khoản; Có → lần lượt mở từng dự án ở kho cũ, đẩy lên, xong chuyển sang kho tài khoản (tự tải về). Bản cũ trên máy giữ nguyên |
| Client ID Google | `pref("gsc_cid")` lưu riêng theo tài khoản |
| Security Rules | `tools/firebase/firestore.rules` (chủ sở hữu mới đọc/ghi) |
| Chưa làm | Xóa dự án trên mây khi xóa trên máy; dự án trùng id ở 2 tài khoản (khôi phục cùng file sao lưu) sẽ báo từ chối quyền; kết quả quét tạm không đồng bộ (giống file sao lưu) |

## 12. Tài khoản bằng tên đăng nhập (không cần email) — 21/12/2026

- Ô "Email" đổi thành "Email hoặc tên đăng nhập". Có `@` → coi là email. Không có `@` → tên đăng nhập.
- Tên đăng nhập hợp lệ: 3–30 ký tự, chữ thường a–z, số, `.` `_` `-`, bắt đầu bằng chữ hoặc số. Chữ hoa tự đổi thành chữ thường.
- Bên trong đổi thành email ảo `<tên>@geo.invalid` (đuôi `.invalid` không bao giờ nhận thư) để dùng chung đăng nhập email/mật khẩu miễn phí của Firebase.
- Tài khoản tên đăng nhập: không gửi thư xác minh; "Quên mật khẩu" báo "Liên hệ quản trị nhóm để đặt lại" (quản trị đặt lại trong Firebase Console → Authentication).
- Hiển thị: tên đăng nhập (không hiện đuôi ảo), nguồn "Tên đăng nhập".

## 13. Cùng một dự án ở 2 tài khoản — 21/12/2026

- Lỗi thật: tài khoản B đưa lên dự án mà tài khoản A đã đưa (cùng mã dự án) → Firebase từ chối vì mỗi tài liệu chỉ có 1 chủ.
- Sửa: tài liệu mới trên mây có mã `<acct>_<mã dự án>` (acct = 12 ký tự đầu của uid) và lưu trường `pid` = mã dự án. Mỗi tài khoản có bản riêng, không chạm nhau.
- Tài liệu cũ (mã = mã dự án, tạo trước bản này) vẫn dùng tiếp: khi mở app, danh sách dự án của tài khoản ghi lại tài liệu nào ứng với mã dự án nào.

## 14. Rà phụ thuộc trước khi làm .exe (Đợt 4) — 21/12/2026

| Phụ thuộc | Dùng ở đâu | Trong .exe (Tauri) |
|---|---|---|
| Tiện ích Chrome: `load` (tải trang không vướng CORS, chuỗi chuyển hướng, IP) | Mọi chức năng quét qua `GEO.Fetcher` | Thay bằng lệnh tải trang viết trong Rust (dễ) |
| Tiện ích Chrome: `render` (mở tab đọc trang JavaScript) | Deep Crawl, "Đọc nội dung do JavaScript tạo ra", kiểm tra link | Thay bằng cửa sổ ẩn của app (vừa) |
| Máy quét Cloudflare | Dự phòng khi không có tiện ích | Dùng nguyên |
| Đăng nhập Google (Firebase) | Tài khoản | Phải mở trình duyệt ngoài (khó) |
| Kết nối GSC/GA4 (`google.accounts.oauth2` trong gsc.js) | Web Analytics | Cùng vấn đề: Google chặn trong app → cần đăng nhập qua trình duyệt ngoài, có thể cần tạo Client ID loại "Desktop" (khó) |

Kết luận: chỉ phải thay 1 chỗ (`GEO.Fetcher`) cho tiện ích; phần khó là 2 luồng đăng nhập Google.

## 15. Bản thử .exe (Đợt 4a) — 21/12/2026 — ĐÃ BỎ

> 21/12/2026: người dùng chốt bỏ hướng app .exe (giữ bản web làm chính). Đã gỡ code nhận app trong bản web, xóa `desktop/`, `tools/build-desktop.ps1`, bản phát hành v0.2.0 và công cụ ở `D:\dev`. Mục 15–16 chỉ để tra lịch sử (code còn trong git trước commit gỡ).

- Thư mục `desktop/` (Tauri 2). Công cụ dựng cài ở `D:\dev` (Build Tools, Rust). Dựng bằng `tools/build-desktop.ps1`: chép index.html, assets, src, manifest.json, sw.js, changelog.json, notices.json vào `desktop/dist` rồi `cargo tauri build`.
- Tải trang: lệnh Rust `geo_load(url, head)` thay tiện ích, trả cùng dạng `{url, finalUrl, urls, chain, status, contentType, xRobots, text, truncated, error, blocked}`: tự theo chuyển hướng (tối đa 10) để ghi chuỗi, chặn địa chỉ nội bộ, chờ tối đa 20 giây, cắt ở 3 MB.
- `GEO.Fetcher`: khi chạy trong app (`window.__TAURI__`) coi như đã có "tiện ích" bản `app`, đã kết nối; tải qua `geo_load`. Yêu cầu đọc JavaScript (render): lệnh `geo_render` tải trang trước (lấy mã trạng thái), rồi mở cửa sổ ẩn, chờ tải xong + 1,5 giây, lấy `outerHTML` qua WebView2 ExecuteScript, đóng cửa sổ. Lần lượt từng trang, chờ tối đa 30 giây; chặn điều hướng vào địa chỉ nội bộ. Chữ trong app: khi chạy .exe ghi "app GEO Workspace" thay "tiện ích GEO Helper".
- Đăng nhập: tên đăng nhập / email. Đăng nhập Google và kết nối GSC/GA4 chưa hỗ trợ trong bản thử (dùng bản web).

## 16. Cập nhật bản .exe (Đợt 4b) — ĐÃ BỎ

| Phần | Cách cập nhật | Người dùng phải làm |
|---|---|---|
| Web tool (giao diện, thuật toán) | App mở `boot.html` → tải `https://steveseo.github.io/geoworkspace/` (chờ tối đa 8 giây). Đẩy GitHub là mọi máy nhận bản mới ở lần mở sau | Không |
| Mất mạng / web không phản hồi | Dùng bản đóng gói sẵn trong .exe (có thể cũ hơn) | Không |
| Vỏ .exe (đọc trang, render) | Tauri Updater: khi mở app kiểm tra `releases/latest/download/latest.json` trên GitHub; có bản mới thì hỏi "Cập nhật / Để sau" | Bấm "Cập nhật" |

- Lệnh `geo_load`, `geo_render` chỉ cho trang trong app và `https://steveseo.github.io/*` gọi (capabilities `remote`).
- Bản cập nhật vỏ ký bằng khóa riêng ở `D:\dev\keys\geo-updater.key` (không đưa vào git, không chia sẻ). Mất khóa thì máy đã cài không nhận cập nhật tự động được nữa, phải cài tay.
- Phát hành vỏ mới: tăng `version` trong `tauri.conf.json` + `Cargo.toml` → `tools/build-desktop.ps1` → đăng GitHub Release kèm `GEO-Workspace-setup.exe` và `latest.json` trong `desktop/release/` (chỉ khi người dùng bảo).
- Dữ liệu trên máy (localStorage) theo địa chỉ trang: bản web nạp từ GitHub và bản đóng gói dùng 2 vùng riêng; dữ liệu chung nhờ đồng bộ Firebase sau khi đăng nhập.

## 17. Báo khi tiện ích GEO Helper cần cập nhật — 21/12/2026

Tiện ích cài từ ZIP không tự cập nhật được (Chrome chỉ tự cập nhật tiện ích từ cửa hàng). Nên: giữ tiện ích "mỏng" (ít khi đổi) và báo rõ khi có bản mới.

| Chỗ | Hiện gì |
|---|---|
| Dòng "Nguồn tải: tiện ích GEO Helper 1.8" | thêm chữ màu "Có bản mới 1.9" (nhãn `partial`, không viền/nền) |
| Hộp nguồn tải (mở "Đổi") | 1 dòng + 3 bước: tải ZIP → giải nén, chép thư mục `extension` đè lên thư mục cũ → `chrome://extensions` bấm ↻ (Tải lại) ở GEO Helper |

- So phiên bản theo từng số (`1.10` mới hơn `1.9`). Phiên bản lạ (`?`) thì không báo.
- Bản mới nhất ghi ở `GEO.Fetcher.EXT_LATEST` trong `src/fetcher.js`. **Mỗi lần đổi `version` trong `extension/manifest.json` phải đổi cả số này.**
- Bản file trên máy (file:// / localhost): bước 1 là lấy thư mục `extension` của bản ứng dụng mới.

## 18. Giao diện đăng nhập mới + Geno — 21/12/2026 (người dùng duyệt qua bản vẽ)

- Thẻ 2 cột (chỉ cổng đăng nhập thường; màn chuyển dữ liệu / chọn bản giữ nguyên 1 cột). Rộng tối đa 860 px; dưới 760 px xếp 1 cột, ẩn cột trái.
- Cột trái: nền chuyển màu theo logo (navy #0F1B3D → xanh #1F3FA8 → tím #6B2FC9), logo `assets/logo-geoxspace-icon.png` + chữ GEO**X**SPACE (X cyan #12C0F5), đúng 1 câu "Optimize Your Workspace — tối ưu website cho thời AI Search." (không có dòng ✓, người dùng chốt), Geno cỡ lớn (~160 px) + bong bóng lời nói + tên tư thế. Cột phải: form cũ (không đổi chức năng).
- Cập nhật 21/12/2026 (người dùng gửi ảnh mẫu sóng ánh sáng): nền cột trái tối hơn (#060A1A → #0F1B3D → #1E0F3F) + lớp sóng SVG tự vẽ (`waveSvg()`: 2 dải, mỗi dải 14 đường sin mảnh lệch pha, nét chuyển xanh #12C0F5 → #1F6BFF → tím #A855F7, có quầng sáng nhẹ), nằm dưới chữ, không bắt chuột. Logo, câu giới thiệu, Geno và bong bóng căn giữa.
- Cột phải căn lại (người dùng: "chưa cân đối"): nút Google thành nút viền (không còn 2 nút chính), "Quên mật khẩu" là link nhỏ ngang hàng nhãn Mật khẩu, nút "Đăng nhập"/"Tạo tài khoản" là nút chính rộng hết cột, dòng "Chưa có tài khoản?" căn giữa, "Dùng không đăng nhập" căn giữa dưới đường kẻ. Dòng báo lỗi/thông báo nằm ngay dưới nút chính. Chỉ áp cho cổng đăng nhập; khung Tài khoản trong app giữ nguyên.
- Phần đầu cột trái to, đầy hơn (người dùng: "hơi trống"): logo xếp dọc (biểu tượng 96 px có quầng sáng, chữ GEOXSPACE 20 px), câu giới thiệu 14 px; nền thêm 24 chấm sao nhỏ ở nửa trên (vị trí cố định, không ngẫu nhiên). Không thêm nội dung chữ.
- Câu giới thiệu đổi thành danh sách 3 dòng (người dùng chốt ý, nhờ viết lại): "Optimize your workspace" · "Save your time" · "Get every task done with ease"; mỗi dòng 1 chấm tròn nhỏ màu cyan / xanh / tím, căn giữa cả khối.
- Tiêu đề trên danh sách (người dùng chọn): "Work with ease, grow with peace." chữ trắng 15 px, đậm 500.
- Geno chọn theo hàm thuần `GEO.Auth.genoMood({ev, busy, err, note, mode, hour})` → `{pose, say}`; ưu tiên: thành công > lỗi > đang bận > sự kiện > chế độ tạo tài khoản > lời chào.

| Lúc | Tư thế (ảnh `assets/geno/`) | Câu |
|---|---|---|
| Mở trang | wave: vẫy tay, chớp mắt; mỗi 7 giây thay phiên với 24-pilot bay vào (người dùng đổi 22/12/2026) | Chào buổi sáng/trưa/chiều/tối (giờ < 11 / < 13 / < 18 / còn lại)! Geno chờ bạn nãy giờ đó. |
| Ô tên đăng nhập | 14-detective | Geno đang nhớ tên bạn… |
| Ô mật khẩu | cover: che mắt, từ `assets/geno2.05.webp` | Geno che mắt rồi, không nhìn đâu! |
| Bấm Google (busy google) | 24-pilot | Mở cửa sổ Google rồi, bạn chọn tài khoản nhé. |
| Đang xử lý (busy khác) | 03-techbot | Đợi Geno một chút… |
| Có lỗi | 01-original, rung nhẹ | Hình như có gì chưa đúng, bạn xem dòng báo bên cạnh nhé. |
| Có thông báo (vd. đã gửi thư đặt lại) | 39-sherlock | Geno gửi thư rồi, bạn kiểm tra hộp thư nhé. |
| Quên mật khẩu (bấm) | 39-sherlock | Geno giúp bạn tìm lại mật khẩu. |
| Chế độ Tạo tài khoản | 17-builder | Cùng Geno tạo tài khoản mới nào! |
| Dùng không đăng nhập | 32-camping | Ok, dữ liệu chỉ ở máy này thôi nha. (giữ ~0,9 giây rồi đóng) |
| Đăng nhập xong | 12-celebration | Chào mừng trở lại! Vào việc thôi! (giữ ~1,2 giây rồi đóng) |

- 22/12/2026: bỏ dòng tên "Geno · …" dưới hình. Hình nhiều lớp, chuyển động bằng CSS: `login-body`, `login-eyes`, `login-arm` tách từ `01-original` (tay trái xoay quanh vai, mắt chớp); `login-cover`, `login-cover-stars` cắt từ Geno 2.05 (không lấy hình sao mờ ở góc phải dưới). Bé khác nhún nhẹ và nảy khi đổi dáng.
- Đổi tư thế khi bấm vào ô chỉ cập nhật phần Geno, không vẽ lại form (không mất con trỏ). Rời ô (không có lỗi/bận) → về lời chào.
- Ảnh có `alt=""`; bong bóng có `aria-live="polite"`. Chuyển động tắt khi `prefers-reduced-motion`.

## 19. Màn chọn dự án theo kiểu đăng nhập — 21/12/2026 (người dùng: "Đổi giao diện cái này luôn")

- Màn chọn dự án (`#w-main`) dùng lại thẻ 2 cột của trang đăng nhập: cột trái giống hệt (sóng, logo, tiêu đề, 3 dòng, Geno chào theo giờ); cột phải: tiêu đề "Chọn dự án", 1 câu giới thiệu, 3 nút (Tạo dự án · Xem dự án mẫu · Mở bản sao lưu), danh sách "Dự án đã có trên máy này", dòng chú thích.
- `GEO.Auth.sideHtml(gid)`: có `gid` → khối Geno mang id đó (cổng đăng nhập dùng `au-gbox` để Geno phản ứng); không có → không gắn id (màn chọn dự án, tránh trùng id khi cổng còn mở).
- Chú thích dưới cùng sửa cho đúng hiện tại: "Đã đăng nhập: dự án tự đồng bộ giữa các máy. Dùng không đăng nhập: dữ liệu chỉ nằm trong trình duyệt này." (câu cũ "không đồng bộ lên mạng" đã sai từ khi có đồng bộ).
- Form "Tạo dự án" giữ 1 cột như cũ. Dưới 760 px xếp 1 cột, ẩn cột trái.

### 19b. Đổi sang hướng A (người dùng: "Nhìn cho khác so với đăng nhập", xem ảnh 3 hướng rồi chọn A)

- Bỏ thẻ 2 cột ở màn chọn dự án. Trên: dải ngang tối (nền + sóng như trang đăng nhập, cao ~96 px): logo nhỏ 40 px · lời chào `GEO.Auth.hello(giờ, user)` 15 px trắng + câu phụ "Hôm nay mình làm dự án nào nhỉ?" · Geno phi công 64 px bên phải.
- `hello(h, u)`: 5–10 giờ "Chào buổi sáng", 11–12 "Chào buổi trưa", 13–17 "Chào buổi chiều", còn lại "Chào buổi tối"; có tài khoản → thêm ", <tên>" (tên hiển thị; không có thì phần trước @ của email / tên đăng nhập); không đăng nhập → không thêm tên.
- Dưới (nền sáng): hàng tiêu đề "Dự án của bạn" + 2 link bên phải "Xem dự án mẫu" · "Mở bản sao lưu (.json)". Lưới thẻ tự xếp theo bề rộng (thẻ tối thiểu 180 px; thẻ rộng 860 px → 4 cột ở cả 1440 và 1024): mỗi thẻ có vòng tròn chữ cái đầu (`GEO.Auth.initial(tên)`: chữ cái đầu viết hoa, rỗng → "?"), tên dự án 14 px đậm 500, tên miền 12 px mờ; bấm cả thẻ để mở. Thẻ cuối viền nét đứt "+ Tạo dự án". Chưa có dự án → chỉ còn thẻ "+ Tạo dự án".
- Chú thích đồng bộ giữ nguyên ở cuối. Rộng tối đa 860 px.
- Nền dải trên đổi (người dùng gửi ảnh mẫu dải lụa sóng xanh-tím, có watermark pngtree → không dùng ảnh, tự vẽ SVG theo phong cách): `GEO.Auth.ribbonSvg()` — nền gần đen #050818 → #0B1030, một bó 22 sợi sóng chạy chéo từ dưới trái lên trên phải, màu xanh #1F6BFF → cyan #12C0F5 → tím #A855F7, mờ dần sang trái (bên trái tối để chữ dễ đọc); 4 sợi sáng dày có quầng; 36 hạt sáng dọc dải. Vị trí tính cố định (không ngẫu nhiên) để lần nào cũng giống nhau. `aria-hidden`, không bắt chuột.
- Dùng nền dải lụa cho cả cột trái trang đăng nhập (người dùng: "Dùng cho cả hai"): `ribbonSvg(w, h)` nhận khung (mặc định 960×120 cho dải ngang; cột trái dùng 430×580, độ uốn sóng tăng theo chiều cao; khung dọc thì dải chạy thoai thoải ở nửa dưới — từ 100% cao bên trái lên 50% bên phải — để không đè lên chữ). Nền cột trái đổi cùng màu radial với dải trên. `waveSvg()` cũ giữ lại nhưng không còn dùng ở giao diện.

## 17. Xóa, tạo, đổi dự án khi đã đăng nhập (22/12/2026)
Lỗi đã tái hiện: (a) xóa rồi tải lại trang → dự án được tải về lại và nhân thành hai; (b) "+ Tạo dự án mới" → bị đưa về dự án đầu tiên trên mây; (c) đổi sang dự án chưa có trên máy → hiện màn chọn dự án, không báo đang tải hay lỗi.
- **Xóa = xóa khỏi máy này.** Bản trên tài khoản và máy khác giữ nguyên. Máy ghi `geo-sync-gone<ed>` = {mã dự án: {name, domain, at}}, bỏ liên kết kho, nên không tự tải lại. Màn chọn dự án có dòng "Đã xóa khỏi máy này, vẫn còn trên tài khoản: … (Tải lại)". Tải lại hoặc phục hồi bản sao lưu của dự án đó → bỏ đánh dấu.
- **Tự mở dự án đầu tiên** chỉ khi máy chưa từng chọn dự án (`geo-current` chưa có).
- Màn chọn dự án hiện cả dự án đang tải, kèm trạng thái đang tải / lỗi / nút Thử lại.
- Bản nhân đôi do lỗi cũ: chỉ gỡ mục chưa từng tải dữ liệu (hash null, không có thay đổi) và đã có kho khác cùng mã. Kho có dữ liệu không đụng tới.
- Đổi dự án chờ lưu xong rồi mới chuyển.

## 19. Nút Google bị chặn cửa sổ (22/12/2026)

- Nguyên nhân: lần bấm đầu, Firebase SDK tải thêm phần cửa sổ rồi mới gọi `window.open`. Mạng chậm thì đã quá thời gian trình duyệt cho phép sau cú bấm → `auth/popup-blocked`.
- Cách sửa: tải sẵn khi cổng đăng nhập hiện ra (`warm()` trong auth.js, dùng hàm nội bộ của SDK 10.14.1; nâng SDK phải thử lại). Nút Google bấm lại được khi đang chờ. Báo lỗi ghi rõ cách cho phép cửa sổ.
- Không dùng cách chuyển trang (redirect): web chạy ở github.io, khác tên miền xác thực, trình duyệt mới chặn lưu trữ chéo nên redirect không tin cậy.
- Đăng nhập khi đang dùng không đăng nhập: bấm Đăng nhập trong ngăn Tài khoản và dự án → hiện lại trang đăng nhập (một biểu mẫu duy nhất).

## 21. Màn Tạo dự án theo kiểu đăng nhập (23/12/2026, người dùng: "Sửa lại phần này gần như phần đăng nhập")

- Thẻ 2 cột cùng khung với trang đăng nhập (`au-split`, `sideHtml("c-gbox", ...)`): trái là dải lụa, logo, 3 dòng, Geno; phải là form. Bỏ biểu tượng ô xanh cũ.
- Tên dự án, Website mỗi ô một dòng; Lĩnh vực và Thị trường chung một hàng, ghi "Không bắt buộc". Nút Tạo dự án rộng hết cột; Quay lại là link dưới đường kẻ, giống "Dùng không đăng nhập".
- Geno (`projMood`): mở form → thợ xây; gõ tên → thám tử; gõ website → phi hành ngắm sao; thiếu hoặc sai ô → rung, chỉ dòng báo; đang tạo → robot. Thay câu mục 19 "Form giữ 1 cột".
- Mỗi lần gọi `ribbonSvg` dùng mã màu (id gradient) riêng; hình vẫn giống nhau. Trùng mã với dải nằm trong màn đang ẩn thì dải đang hiện mất màu.
