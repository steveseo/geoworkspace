#!/usr/bin/env bash
# Tạo bản rút gọn cho app thật (docs/ROI-MA-THUAT-TOAN.md).
# Chạy SAU mỗi lần sửa src/algo.js, src/app.js hoặc assets/styles.css.
# Cần esbuild (Windows). Đặt đường dẫn qua biến ESBUILD, hoặc để esbuild trong PATH.
set -e
cd "$(dirname "$0")/.."
EB="${ESBUILD:-esbuild}"
"$EB" src/algo.js      --minify --charset=utf8 --legal-comments=inline --outfile=src/algo.min.js
"$EB" src/app.js       --minify --charset=utf8 --legal-comments=none --outfile=src/app.min.js
"$EB" assets/styles.css --minify --charset=utf8 --outfile=assets/styles.min.css
echo "Done: algo.min.js, app.min.js, styles.min.css"
