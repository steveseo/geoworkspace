/* Cách chấm của từng tiêu chí (30/11/2026) — chỉ để HIỂN THỊ, không đổi phương pháp hay bộ tiêu chí.
   - auto:  máy đo được và có thể tự ghi kết quả (Quét toàn site, CRW, PageSpeed/Lighthouse, judge). Một số kết luận Pass vẫn vào "Cần xem".
   - semi:  máy hoặc AI chỉ đưa gợi ý, bạn quyết định (Phân tích AI qua prompt, so khớp BM25, đối chiếu thực thể, quy tắc judge không tự áp dụng).
   - manual: chưa có công cụ, bạn tự kiểm tra và chấm.
   Thêm quy tắc tự chấm mới: thêm mã vào AUTO/SEMI dưới đây (quy tắc trong GEO.Judge được tự cộng vào). */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  /* Mã có module đặt trạng thái: crawler.js, crwplus.js, crw.js, autocheck.js (PSI/CrUX/máy quét), lighthouse.js */
  /* 11/12/2026: "Tự động" chỉ còn mã mà kết luận Đạt cũng tự ghi được (có module trả Pass với phạm vi toàn site, DET_PASS, hoặc quy tắc judge không passNeedsHuman).
     Mã mà máy chỉ tự ghi Chưa đạt, còn Đạt luôn chờ duyệt → chuyển sang SEMI ("Máy gợi ý"). */
  var AUTO = ["ACC-01", "ACC-04", "ACC-05", "CRW-01", "CRW-02", "CRW-03", "CRW-04", "CRW-05", "CRW-07",
    "LNK-01", "LNK-02", "LNK-03", "LNK-04", "LNK-06", "LOC-01", "ORG-01", "ORG-03",
    "PRF-01", "PRF-02", "PRF-03", "QLT-03", "STR-01", "STR-02", "STR-04", "STR-05",
    "SD-02", "PRD-02", "SVC-03", "AUT-02", "INT-03", "AIM-01" /* 11/12/2026 đợt 1 */, "PRD-04", "BRD-03", "REL-02" /* 12/12/2026 đợt 2 */];
  /* Chỉ gợi ý: aiprompt.js (EEA-02, QLT-02, QLT-04, INT-01), BM25 (INT-01), đối chiếu thực thể (BRD-01), PRF-04 (người dùng chọn không tự áp dụng 17/11) */
  /* 11/12/2026: ORG-02 chuyển sang gợi ý — máy chỉ thấy thiếu name/url/logo và tên có hiện trên trang, không so được logo; Pass không bao giờ tự ghi */
  var SEMI = ["EEA-02", "QLT-02", "QLT-04", "INT-01", "BRD-01", "PRF-04", "ORG-02",
    /* 11/12/2026: máy tự ghi Chưa đạt nhưng Đạt luôn cần bạn duyệt (chỉ có ghi chú, hoặc judge passNeedsHuman) */
    "CRW-06", "ACC-03", "SD-01", "SD-04", "SD-05", "QLT-01", "EEA-01", "INT-02", "SOC-01", "STR-03",
    "ORG-04", "AUT-01", "AUT-03", "PRD-01", "SOC-03", "LOC-02", "INT-04", "LNK-05", "SVC-01",
    /* 12/12/2026 đợt 2: chỉ gợi ý (docs/TU-DONG-DOT-2.md) */ "ORG-05", "PER-01", "PER-03", "SVC-02", "EEA-03", "ACC-02"];
  var MAP = null;
  function build() {
    MAP = {};
    SEMI.forEach(function (c) { MAP[c] = "semi"; });
    ((GEO.Judge && GEO.Judge.RULES) || []).forEach(function (r) { if (!MAP[r.code]) MAP[r.code] = r.semi ? "semi" : "auto"; });
    AUTO.forEach(function (c) { MAP[c] = "auto"; }); /* AUTO và SEMI không trùng mã */
    return MAP;
  }
  var INFO = {
    auto: { label: "Tự động", short: "Tự động", tip: "Máy đo được và tự ghi kết quả khi chạy Kiểm tra tự động hoặc Quét toàn site. Một số kết luận Pass cần bạn duyệt ở “Cần xem”." },
    semi: { label: "Máy gợi ý", short: "Gợi ý", tip: "Máy hoặc AI chỉ đưa đề xuất (Phân tích AI, so khớp, đối chiếu). Bạn xem và tự chấm." },
    manual: { label: "Thủ công", short: "Thủ công", tip: "Chưa có công cụ đo. Bạn tự kiểm tra theo hướng dẫn và chấm." }
  };
  function methodOf(code) { return (MAP || build())[code] || "manual"; }
  GEO.METHOD = { of: methodOf, INFO: INFO, rebuild: build };
})();
