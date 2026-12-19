# Đợt 1 — Tách nguồn trong So sánh năm (19/12/2026, phiên bản 20261219d)

Phạm vi: chỉ tab Web Analytics › So sánh năm. Không sửa Tổng quan, báo cáo GSC/GA4 hiện có, công thức mùa vụ, dự báo, ngưỡng.

## 1. `src/gsc.js` — thêm 1 truy vấn GA4 (sau truy vấn Organic Search của Tổng quan, không sửa truy vấn đó)

```diff
     }).then(function () {
+      /* 19/12/2026: So sánh năm — phiên google / organic theo ngày (đối chiếu với GSC); không thay orgDates của Tổng quan */
+      return call("ga", "https://analyticsdata.googleapis.com/v1beta/" + prop.id + ":runReport", {
+        dateRanges: [{ startDate: d[0], endDate: d[1] }], dimensions: [{ name: "date" }], metrics: [{ name: "sessions" }], limit: 1000,
+        dimensionFilter: { filter: { fieldName: "sessionSourceMedium", stringFilter: { matchType: "EXACT", value: "google / organic" } } }
+      }).then(function (r) {
+        ga.gooDates = (r.rows || []).map(function (x) { var k = x.dimensionValues[0].value; return { k: k.slice(0, 4) + "-" + k.slice(4, 6) + "-" + k.slice(6), s: +x.metricValues[0].value || 0 }; }).sort(function (a, b) { return a.k < b.k ? -1 : 1; });
+        got.push("ga_goo");
+      }).catch(function () { });
+    }).then(function () {
```

Truy vấn lỗi → không có `gooDates` (không tạo mảng rỗng giả, không lấy số khác thay).

## 2. `src/algo.js` — hàm chọn nguồn GA4, không có nhánh dự phòng sang Sessions tổng

```diff
+  /* 19/12/2026: GA4 Organic Sessions (google / organic) cho So sánh năm — không bao giờ thay bằng Sessions tổng */
+  function yoGaOrg(gaList, hist) { return yoMerge((gaList || []).map(function (g) { return g && g.gooDates; }).concat([hist && hist.gaGoo])); }
...
-  yoMerge: yoMerge, yoTable
+  yoMerge: yoMerge, yoGaOrg: yoGaOrg, yoTable
```

## 3. `src/app.js`

Lưu trữ (chỉ **thêm** `hist.gaGoo`, không đổi `hist.gsc`, `hist.ga`):

```diff
       if (r.ga && r.ga.dates && r.ga.dates.length) m.hist.ga = GEO.Algo.yoMerge([r.ga.dates, m.hist.ga]).slice(-1100);
+      if (r.ga && r.ga.gooDates && r.ga.gooDates.length) m.hist.gaGoo = GEO.Algo.yoMerge([r.ga.gooDates, m.hist.gaGoo]).slice(-1100); /* 19/12/2026: google / organic */
```

Nguồn GA4 của So sánh năm:

```diff
-    ..., ga = A.yoMerge(m.ga.map(function (g) { return g.dates; }).concat([H.ga]));
+    ..., ga = A.yoGaOrg(m.ga, H); /* 19/12/2026: chỉ google / organic, không dùng Sessions tổng */
-    ["s", "Sessions", "GA4", ga]];
+    ["s", "Organic Sessions", "GA4", ga]];
```

Thiếu dữ liệu Organic → báo, không thay thế:

```diff
-    if (!D.length) return ... "Chưa có số liệu " + cur[2] + " theo ngày. Kết nối và lấy số liệu (...) để so sánh năm." ...
+    if (!D.length) return ... (key === "s"
+      ? "Chưa có số liệu GA4 phiên google / organic theo ngày" + (m.ga.length ? " (các lần lấy trước chưa có phần này)" : "") + ". Bấm “Cập nhật dữ liệu” (nên chọn GA4 2 năm). App không dùng Sessions tất cả kênh thay thế."
+      : "Chưa có số liệu Search Console theo ngày. Kết nối và lấy số liệu (chọn 16 tháng) để so sánh năm.") ...
```

Đọc nhanh và bảng nhóm trang chỉ theo nguồn đang chọn:

```diff
-    var snapY = m.snaps.filter(function (s) { return s.yoyPages; })[0], GR = snapY ? A.yoGroups(...) : null;
+    var isGsc = key !== "s", snapY = isGsc ? m.snaps.filter(function (s) { return s.yoyPages; })[0] : null, GR = snapY ? A.yoGroups(...) : null;
...
-    return chart + quick + grp + tbl;
+    return chart + quick + (isGsc ? grp : "") + tbl;
```

Tiêu đề biểu đồ GA4 ghi rõ bộ lọc: `Organic Sessions google / organic: 12 tháng…`.

## 4. Kiểm thử thêm (`tests/edge-cases.js`, mục 28)

| Ca | Kỳ vọng |
|---|---|
| Lần lấy chỉ có Sessions tổng (`dates`), không có `gooDates` | Rỗng: không dùng tổng thay thế |
| Gộp `gooDates` nhiều lần lấy + kho `hist.gaGoo` (kho có `hist.ga` tổng) | Chỉ lấy google / organic, bản mới thắng khi trùng ngày |
| Không có dữ liệu | Rỗng |

## 5. Đã kiểm tra

- Dự án tạm (đã xóa), GA4 chỉ có Sessions tổng → hiện thông báo, không vẽ biểu đồ.
- Thêm `gooDates` 240/ngày (tổng 900/ngày, Organic Search kênh 500/ngày) → tháng 11 = 7.200 (= 240 × 30), không lẫn số khác; bảng nhóm trang GSC ẩn; Đọc nhanh chỉ câu GA4.
- Chọn Clicks → vẫn có câu nhóm trang và bảng nhóm trang GSC.
- 1440 và 1024: bảng vừa khung, không lỗi console. Kiểm thử: edge 318/318, plan 49/49, seo 201/201.

## 6. Lưu ý

Số liệu GA4 đã lưu trước bản này chưa có `gooDates`: phải bấm “Cập nhật dữ liệu” một lần.
