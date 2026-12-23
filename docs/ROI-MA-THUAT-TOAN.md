# Rối mã + rút gọn (bản .min) — 19/12/2026

Hai mục đích, cùng một công cụ (esbuild):
1. **Giấu thuật toán** (`algo.js`): tool khác khó chép logic (Topical Map, Cannibalization, chấm điểm).
2. **Giảm lag khi tải lại** (`app.js`, `styles.css`): file nhẹ hơn → máy dựng trang nhanh hơn. Không chậm thêm vì chỉ rút gọn + đổi tên biến, không mã hoá nặng.

## Bản gốc vs bản rút gọn
| Bản gốc (để sửa + kiểm thử) | Bản rút gọn (app thật nạp) |
|---|---|
| `src/algo.js` | `src/algo.min.js` |
| `src/app.js` | `src/app.min.js` |
| `assets/styles.css` | `assets/styles.min.css` |

- `index.html` nạp cả 3 bản `.min`. Các trang kiểm thử (`tests/*.html`) vẫn nạp bản gốc.
- esbuild chỉ đổi tên biến/hàm bên trong; GIỮ NGUYÊN tên API công khai (`GEO.Algo`), ID phần tử, tên lớp CSS → app vẫn chạy.
- `app.js` và `algo.js` đều là IIFE khép kín (không để hàm toàn cục) nên rút gọn an toàn.

## BẮT BUỘC: sau mỗi lần sửa `algo.js`, `app.js` hoặc `styles.css` → tạo lại bản `.min`
Nếu quên, app thật chạy CODE CŨ.

1. Tải esbuild (Windows, một lần; ~9 MB) từ npm chính thức:
   `curl -s -o pkg.tgz https://registry.npmjs.org/@esbuild/win32-x64/-/win32-x64-0.28.2.tgz`
   rồi giải nén lấy `package/esbuild.exe`.
2. Chạy script build (Git Bash), trỏ đường dẫn esbuild qua biến `ESBUILD`:
   `ESBUILD="/đường/dẫn/esbuild.exe" bash tools/build-min.sh`
   (hoặc để `esbuild` trong PATH rồi chạy `bash tools/build-min.sh`)
3. Kiểm chứng: trang `tests/edge-cases.html` phải ĐẠT TOÀN BỘ; mở app bấm thử các trang, không lỗi console.

Không sửa tay các file `.min`.

- Dòng đầu `src/algo.js` là chữ ký tác giả `/*! stevenguyen - 23/12/2026 */` (người dùng yêu cầu). Dấu `!` để bản nén giữ lại; không xóa.
