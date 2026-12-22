/* Xuất Excel 17 sheet (Blueprint mục 8). Excel dùng để đọc, phân tích, lưu trữ; KHÔNG dùng để khôi phục.
   Dòng 1 luôn là tiêu đề. Sheet không có bản ghi: dòng 2 là "Chưa có dữ liệu" (không phải dữ liệu).
   Ô không có dữ liệu để trống, không ghi 0. Ngày giờ là ngày giờ thật của Excel. */
window.GEO = window.GEO || {};
/* 02/12/2026: thư viện ExcelJS (~1 MB) không tải lúc mở ứng dụng — chỉ tải khi cần xuất/đọc Excel (và tải sẵn lúc rảnh) */
GEO.needExcel = (function () {
  var p = null;
  return function () {
    if (window.ExcelJS) return Promise.resolve();
    if (p) return p;
    p = new Promise(function (ok, no) {
      var s = document.createElement("script"); s.src = "src/vendor/exceljs.min.js";
      s.onload = function () { window.ExcelJS ? ok() : no(new Error("Thiếu thư viện ExcelJS.")); };
      s.onerror = function () { p = null; no(new Error("Không tải được thư viện ExcelJS (src/vendor/exceljs.min.js).")); };
      document.head.appendChild(s);
    });
    return p;
  };
})();
(function () {
  "use strict";
  var MAX_CELL = 32767;
  var EMPTY = "Chưa có dữ liệu";
  var LABEL = { pass: "Pass", fail: "Fail", partial: "Partial", unverified: "Unverified", na: "N/A", not_checked: "Not checked", observed: "Observed", not_observed: "Not observed",
    open: "Mở", in_progress: "Đang làm", done: "Xong", valid: "Valid", invalid: "Invalid", no_response: "No response", incomplete: "Incomplete", draft: "Draft", confirmed: "Confirmed",
    verified: "Đã xác minh", user_entered: "Người dùng nhập", assessment: "Nhận định", direct: "Trực tiếp", indirect: "Gián tiếp", supports: "Hỗ trợ / xác nhận", contradicts: "Mâu thuẫn",
    app_detected: "Ứng dụng gợi ý", accurate: "Chính xác", partly: "Đúng một phần", inaccurate: "Không chính xác", own: "Của mình", competitor: "Đối thủ", other: "Khác",
    single_url: "1 URL", origin: "Cả tên miền", tool: "Công cụ kiểm tra", website: "Trang của website", official: "Tài liệu chính thức", third_party: "Nguồn bên thứ ba", ai_answer: "Câu trả lời AI", user_note: "Ghi chú của người dùng" };
  var LVW = { V: "Chính thức", R: "Khuyến nghị", H: "Giả thuyết" };
  function LVL(v) { return v ? (LVW[v] || v) : null; }
  function L(v) { return v == null || v === "" ? null : (LABEL[v] || v); }
  function D(v) { if (!v) return null; var t = Date.parse(v.length === 16 ? v + ":00" : v); return isNaN(t) ? null : new Date(t); }
  /* Ngày không có giờ (yyyy-mm-dd) giữ nguyên ngày, không lệch múi giờ */
  function DAY(v) { if (!v) return null; var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : D(v); }
  function T(v) { if (v == null || v === "") return null; if (typeof v !== "string") return v; return v; }

  /* 22/12/2026: dòng cuối báo cáo và chân trang khi in mọi sheet: "<tên dự án> · <người thực thi, nếu có> · Bản quyền thuộc về GEOXSPACE"; không có đầu trang */
  function brandLine(name, by) { return [name, by, "Bản quyền thuộc về GEOXSPACE"].map(function (x) { return String(x || "").trim(); }).filter(Boolean).join(" · "); }
  function stamp(wb, org, by) {
    var t = brandLine(org, by).replace(/&/g, "&&");
    wb.worksheets.forEach(function (w) { w.headerFooter = { oddHeader: "", evenHeader: "", oddFooter: "&L&8" + t + "&R&8Trang &P/&N", evenFooter: "&L&8" + t + "&R&8Trang &P/&N" }; });
  }
  /* 02/12/2026: lời thường (src/plain.js) — kết luận dễ hiểu, nghĩa là gì, tóm tắt một câu của bằng chứng */
  function PLAINX(code, st) { var p = GEO.PLAIN && GEO.PLAIN[code]; if (!p) return null; return st === "pass" || st === "observed" ? "✓ " + p.ok : st === "fail" ? "✕ " + p.bad : st === "partial" ? "! " + p.bad : null; }
  function PWHY(code) { var p = GEO.PLAIN && GEO.PLAIN[code]; return p && p.why || null; }
  function SUMX(t) {
    t = String(t || "").replace(/^Máy tự nhận định \([^)]*\):\s*(Pass|Fail|Partial),\s*độ chắc[^.]*\.\s*/i, "").trim(); if (!t) return null;
    var s = t.split(/(?<=[.!?])\s+(?=[A-ZĐÀ-Ỹ0-9“"(])/).filter(function (x) { return !/^(Đã quét|Phạm vi:|Thuật toán|Chưa tự áp dụng|Chi tiết quét|Điều kiện:|URL bị ảnh hưởng|Ghi chú:)/.test(x); })[0] || t;
    var cut = s.search(/:\s*https?:\/\//); if (cut > 0) s = s.slice(0, cut) + ".";
    return s.length > 300 ? s.slice(0, 297) + "…" : s;
  }
  function sheet(wb, name, cols, rows, opt) {
    var ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = cols.map(function (c) { return { header: c[0], key: c[1], width: c[2] || 18, style: c[3] === "dt" ? { numFmt: "yyyy-mm-dd hh:mm" } : c[3] === "d" ? { numFmt: "yyyy-mm-dd" } : {} }; });
    var head = ws.getRow(1);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16845B" } };
    head.alignment = { vertical: "middle", wrapText: true };
    if (rows.length) rows.forEach(function (r) { ws.addRow(r); });
    else { ws.addRow([EMPTY]); ws.getRow(2).font = { italic: true, color: { argb: "FF78847D" } }; }
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
    (opt && opt.wrap || []).forEach(function (k) { ws.getColumn(k).alignment = { wrapText: true, vertical: "top" }; });
    return rows.length;
  }

  /* data: dump.data (gồm cả bản ghi đã xóa); val: kết quả kiểm tra dữ liệu; meta: app_meta */
  function build(data, val, meta, opts) {
    var wb = new ExcelJS.Workbook();
    wb.creator = "GEO Intelligence Workspace"; wb.created = new Date();
    function live(t) { return (data[t] || []).filter(function (r) { return !r.deleted_at; }); }
    var project = live("projects")[0];
    var audits = live("audits").sort(function (a, b) { return a.started_at < b.started_at ? -1 : 1; });
    var aName = {}; audits.forEach(function (a) { aName[a.id] = a.name; });
    var latest = audits[audits.length - 1];
    var crit = live("criteria"), cById = {}; crit.forEach(function (c) { cById[c.id] = c; });
    var finds = live("findings"), fById = {}; finds.forEach(function (f) { fById[f.id] = f; });
    var ents = live("entities"), eById = {}; ents.forEach(function (e) { eById[e.id] = e; });
    var comps = live("competitors"), compById = {}; comps.forEach(function (c) { compById[c.id] = c; });
    var prompts = data.prompts || [], pById = {}; prompts.forEach(function (p) { pById[p.id] = p; });
    /* Nhóm prompt (app_meta.pgroups; thành viên = thẻ "g:<id>" trong prompt.tags) */
    var pgName = {}; ((meta && meta.pgroups) || []).forEach(function (g) { if (g && g.id) pgName[g.id] = g.name || g.id; });
    function pGroups(p) { if (!p) return null; var n = (p.tags || []).filter(function (t) { return /^g:/.test(t) && pgName[String(t).slice(2)]; }).map(function (t) { return pgName[String(t).slice(2)]; }); return n.length ? n.join(", ") : null; }
    var runs = live("ai_runs"), rById = {}; runs.forEach(function (r) { rById[r.id] = r; });
    var issues = live("issues"), iById = {}; issues.forEach(function (i) { iById[i.id] = i; });
    var links = live("evidence_links"), evs = live("evidence");
    var ment = live("ai_mentions"), cites = live("ai_citations"), mis = live("misconceptions");
    var counts = {};
    var GROUP = opts.groups;

    /* 2. Project Info: thuộc tính (danh sách cố định) + tên miền */
    var pi = [["Thuộc tính", "Tên dự án", project.name, project.id], ["Thuộc tính", "Website (tên miền chính)", project.domain, null], ["Thuộc tính", "Lĩnh vực", T(project.industry), null],
      ["Thuộc tính", "Thị trường", T(project.market), null], ["Thuộc tính", "Ngôn ngữ", T(project.language), null], ["Thuộc tính", "Mục tiêu", T(project.goals), null],
      ["Thuộc tính", "Nền tảng AI theo dõi", (project.ai_platforms || []).join(", ") || null, null], ["Thuộc tính", "Tạo lúc", D(project.created_at), null]];
    var doms = live("project_domains").map(function (d) { return ["Tên miền", d.domain, (d.is_primary ? "Tên miền chính" : "Tên miền phụ") + (d.include_subdomains ? ", gồm subdomain" : ""), d.id]; });

    var wsInfo = {}; // đặt README sau cùng nhưng vẫn là sheet đầu: tạo trước, điền sau
    var readme = wb.addWorksheet("README");

    counts["Project Info"] = sheet(wb, "Project Info", [["Loại", "a", 14], ["Tên", "b", 28], ["Giá trị", "c", 50], ["ID", "d", 38]], pi.concat(doms), { wrap: ["c"] });
    counts["Project Info"] = { attrs: pi.length, domains: doms.length };

    /* 3. GEO Criteria */
    counts["GEO Criteria"] = sheet(wb, "GEO Criteria", [["ID", "id", 38], ["Lần audit", "a", 22], ["Mã", "code", 10], ["Nhóm", "g", 26], ["Nhóm con", "sg", 16], ["Tiêu chí", "t", 60], ["Cơ sở", "l", 14], ["Ưu tiên", "p", 8],
      ["Cơ sở", "b", 40], ["Phương pháp", "m", 40], ["Hướng xử lý", "f", 40], ["Bằng chứng cần thu thập", "ge", 36], ["Hạn hiệu lực bằng chứng (ngày)", "fd", 14], ["Phiên bản bộ tiêu chí", "v", 24]],
      crit.sort(function (a, b) { return (aName[a.audit_id] || "") < (aName[b.audit_id] || "") ? -1 : a.group_code === b.group_code ? a.sort - b.sort : a.group_code < b.group_code ? -1 : 1; })
        .map(function (c) { return [c.id, aName[c.audit_id] || null, c.code, GROUP[c.group_code] || c.group_code, T(c.subgroup), c.title, LVL(c.level), c.priority, T(c.basis), T(c.method), T(c.fix), T(c.guide_evidence), c.freshness_days || null, c.criteria_version]; }), { wrap: ["t", "b", "m", "f", "ge"] });

    /* 4. GEO Audit: mỗi dòng một kết luận */
    var evN = {}; links.forEach(function (l) { if (l.finding_id) evN[l.finding_id] = (evN[l.finding_id] || 0) + 1; });
    counts["GEO Audit"] = sheet(wb, "GEO Audit", [["ID", "id", 38], ["Lần audit", "a", 22], ["Mã", "code", 10], ["Nhóm", "g", 26], ["Tiêu chí", "t", 50], ["Cơ sở", "l", 14], ["Trạng thái", "s", 14], ["Kết luận (lời thường)", "pl", 44], ["Nghĩa là gì", "pw", 50], ["Độ tin cậy", "c", 12],
      ["Độ tin cậy gợi ý", "cs", 12], ["Lý do chọn cao hơn gợi ý", "cr", 30], ["Ảnh hưởng", "i", 10], ["Nhận định", "n", 40], ["Phương pháp đã dùng", "mn", 40], ["Ngày kiểm tra", "d", 18, "dt"], ["Số bằng chứng", "e", 10], ["ID tiêu chí", "cid", 38], ["Cách sửa", "fx", 40]],
      finds.map(function (f) { var c = cById[f.criterion_id] || {}; return { _o: (aName[f.audit_id] || "") + (c.group_code || "") + String(1000 + (c.sort || 0)), row: [f.id, aName[f.audit_id] || null, c.code || null, GROUP[c.group_code] || null, c.title || null, LVL(c.level), L(f.status), PLAINX(c.code, f.status), (f.status === "fail" || f.status === "partial") ? PWHY(c.code) : null, T(f.confidence), T(f.confidence_suggested), T(f.confidence_reason), T(f.impact), T(f.note), T(f.method_note), D(f.checked_at), evN[f.id] || null, f.criterion_id, (f.status === "fail" || f.status === "partial") ? T(c.fix) : null] }; })
        .sort(function (a, b) { return a._o < b._o ? -1 : 1; }).map(function (x) { return x.row; }), { wrap: ["t", "pl", "pw", "n", "mn", "fx"] });

    /* 5. Evidence: mỗi dòng một liên kết bằng chứng–đối tượng; bằng chứng chưa gắn: một dòng, cột đối tượng trống */
    var linked = {}, evRows = [];
    function target(l) {
      if (l.finding_id) { var f = fById[l.finding_id], c = f && cById[f.criterion_id]; return ["Kết luận", c ? c.code + " (" + (aName[f.audit_id] || "") + ")" : null]; }
      if (l.entity_id) return ["Thực thể", eById[l.entity_id] ? eById[l.entity_id].name : null];
      if (l.issue_id) return ["Việc", iById[l.issue_id] ? iById[l.issue_id].title : null];
      if (l.ai_run_id) return ["Lần chạy AI", l.ai_run_id];
      return [null, null];
    }
    var evById = {}; evs.forEach(function (e) { evById[e.id] = e; });
    links.forEach(function (l) {
      var e = evById[l.evidence_id]; if (!e) return; linked[e.id] = true; var tg = target(l);
      evRows.push([e.id, l.id, tg[0], tg[1], e.title, L(e.source_type), T(e.url), T(e.reference), DAY(e.observed_at), SUMX(e.content), T(e.content), L(e.evidence_class), L(e.verification_status), L(l.stance), DAY(e.valid_until), L(e.scope)]);
    });
    evs.forEach(function (e) { if (!linked[e.id]) evRows.push([e.id, null, null, null, e.title, L(e.source_type), T(e.url), T(e.reference), DAY(e.observed_at), SUMX(e.content), T(e.content), L(e.evidence_class), L(e.verification_status), null, DAY(e.valid_until), L(e.scope)]); });
    counts["Evidence"] = sheet(wb, "Evidence", [["ID bằng chứng", "id", 38], ["ID liên kết", "lid", 38], ["Gắn với", "tt", 12], ["Đối tượng", "tn", 26], ["Tên bằng chứng", "t", 36], ["Loại nguồn", "s", 18], ["URL", "u", 40], ["Tham chiếu", "r", 30],
      ["Thời điểm thu thập", "o", 14, "d"], ["Tóm tắt", "sum", 50], ["Nội dung đầy đủ", "c", 60], ["Trực tiếp / gián tiếp", "ec", 14], ["Trạng thái xác minh", "v", 16], ["Quan hệ", "st", 16], ["Hiệu lực đến", "vu", 14, "d"], ["Phạm vi", "sc", 12]], evRows, { wrap: ["t", "sum", "c"] });
    counts["Evidence"] = { links: links.filter(function (l) { return evById[l.evidence_id]; }).length, unlinked: evs.filter(function (e) { return !linked[e.id]; }).length, total: evRows.length };

    /* 6. Entity & Brand */
    var srcN = {}; links.forEach(function (l) { if (l.entity_id) srcN[l.entity_id] = (srcN[l.entity_id] || 0) + 1; });
    counts["Entity & Brand"] = sheet(wb, "Entity & Brand", [["ID", "id", 38], ["Tên", "n", 30], ["Loại", "t", 16], ["URL chuẩn", "u", 36], ["sameAs", "s", 50], ["Thuộc tính", "a", 50], ["Mô tả", "d", 40], ["Trạng thái xác minh", "v", 16], ["Số nguồn xác minh", "sn", 12], ["Tạo lúc", "c", 18, "dt"]],
      ents.map(function (e) { return [e.id, e.name, e.type, T(e.canonical_url), (e.same_as || []).join("\n") || null, (e.attributes || []).map(function (a) { return a.key + ": " + a.value; }).join("\n") || null, T(e.description), e.verified ? "Đã xác minh" : "Chưa xác minh", srcN[e.id] || null, D(e.created_at)]; }), { wrap: ["s", "a", "d"] });

    /* 7. AI Visibility: mỗi dòng một lần chạy */
    var aiRows = runs.sort(function (a, b) { return a.run_at < b.run_at ? -1 : 1; }).map(function (r) {
      var own = ment.filter(function (m) { return m.ai_run_id === r.id && m.subject_key === "own"; })[0];
      var oc = cites.filter(function (c) { return c.ai_run_id === r.id && c.match === "own"; }).length;
      var ans = r.answer_text || "", cut = ans.length > MAX_CELL;
      var counted = r.status === "valid" && r.verification_status === "confirmed";
      return [r.id, D(r.run_at), r.period_key, r.platform, T(r.model_name), L(r.model_source), r.prompt_text_snapshot, L(r.relevance_snapshot), T(r.topic_snapshot), pGroups(pById[r.prompt_id]), T(r.language), T(r.market), T(r.location), T(r.account_state),
        L(r.status), L(r.verification_status), counted ? "Có" : "Không", own ? (own.mentioned ? "Có" : "Không") : null, own && own.mentioned ? L(own.accuracy) : null, oc || null,
        cut ? ans.slice(0, MAX_CELL - 20) : (ans || null), cut ? "Có" : null];
    });
    counts["AI Visibility"] = sheet(wb, "AI Visibility", [["ID", "id", 38], ["Thời điểm hỏi", "at", 18, "dt"], ["Kỳ", "pk", 9], ["Nền tảng", "p", 14], ["Model", "m", 14], ["Nguồn tên model", "ms", 16], ["Prompt", "pr", 40], ["Loại prompt", "rl", 12], ["Chủ đề", "tp", 18], ["Nhóm prompt", "pg", 18],
      ["Ngôn ngữ", "lg", 9], ["Thị trường", "mk", 12], ["Vị trí", "lc", 12], ["Tài khoản", "ac", 12], ["Trạng thái lần chạy", "s", 14], ["Xác nhận", "v", 12], ["Được tính vào chỉ số", "cnt", 12],
      ["Thương hiệu được nhắc", "om", 12], ["Mô tả chính xác", "acc", 14], ["Số citation của mình", "oc", 12], ["Câu trả lời gốc", "ans", 80], ["Bị cắt bớt", "cut", 10]], aiRows, { wrap: ["pr", "ans"] });

    /* 8. Competitors */
    counts["Competitors"] = sheet(wb, "Competitors", [["ID", "id", 38], ["Tên", "n", 26], ["Website", "d", 26], ["Gồm subdomain", "s", 12], ["Ghi chú", "nt", 30]],
      comps.map(function (c) { return [c.id, c.name, T(c.domain), c.include_subdomains === false ? "Không" : "Có", T(c.notes)]; }));

    /* 9. Action Plan */
    counts["Action Plan"] = sheet(wb, "Action Plan", [["ID", "id", 38], ["Việc", "t", 40], ["Nguồn", "src", 22], ["Ưu tiên", "p", 8], ["Ảnh hưởng", "i", 10], ["Trạng thái", "s", 12], ["Người phụ trách", "o", 16], ["Hạn", "d", 12, "d"],
      ["Mô tả", "ds", 40], ["Hướng giải quyết", "sl", 40], ["Bắt đầu", "sa", 18, "dt"], ["Hoàn thành", "ca", 18, "dt"], ["Ngày kiểm tra lại", "ra", 12, "d"], ["Kết quả kiểm tra lại", "rr", 40], ["Tạo lúc", "c", 18, "dt"]],
      issues.map(function (i) {
        var src = "Tự thêm"; if (i.finding_id) { var f = fById[i.finding_id], c = f && cById[f.criterion_id]; src = "Audit " + (c ? c.code : ""); } else if (i.misconception_id) src = "Thông tin sai (AI)";
        return [i.id, i.title, src, i.priority, T(i.impact), L(i.status), T(i.owner_name), DAY(i.due_date), T(i.description), T(i.solution), D(i.started_at), D(i.completed_at), DAY(i.recheck_at), T(i.recheck_result), D(i.created_at)];
      }), { wrap: ["t", "ds", "sl", "rr"] });

    /* 10. Experiment Log (Optional, chưa triển khai trong MVP) */
    counts["Experiment Log"] = sheet(wb, "Experiment Log", [["ID", "id", 38], ["Thử nghiệm", "n", 30], ["Giả thuyết", "h", 40], ["Ngày", "d", 12, "d"], ["Quan sát", "o", 40], ["Ghi chú", "nt", 40]], []);

    /* 11. Report: bảng tổng hợp bằng công thức (chỉ đếm dòng có ID) */
    var rep = wb.addWorksheet("Report", { views: [{ state: "frozen", ySplit: 1 }] });
    rep.columns = [{ header: "Mục", key: "a", width: 34 }, { header: "Giá trị", key: "b", width: 16 }, { header: "Pass", key: "c", width: 10 }, { header: "Partial", key: "d", width: 10 }, { header: "Fail", key: "e", width: 10 }, { header: "Unverified", key: "f", width: 12 }, { header: "N/A", key: "g", width: 8 }, { header: "Observed / Not observed", key: "h", width: 14 }, { header: "Not checked", key: "i", width: 14 }];
    rep.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }; rep.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16845B" } };
    rep.addRow(["Lần audit dùng để tổng hợp", latest ? latest.name : EMPTY]);
    var sc = opts.score;
    rep.addRow(["GEO Score tổng", sc && sc.level !== "none" ? sc.score : EMPTY, sc ? (sc.level === "provisional" ? "Tạm tính" : sc.level === "none" ? "Chưa đủ dữ liệu" : "") : "", sc ? "Độ phủ " + Math.round(sc.coverage * 100) + "%" : ""]);
    rep.addRow(["Nhóm GEO", "Số tiêu chí", "Pass", "Partial", "Fail", "Unverified", "N/A", "Observed / Not observed", "Not checked"]);
    rep.getRow(4).font = { bold: true };
    var A = "'GEO Audit'!";
    Object.keys(GROUP).forEach(function (g, k) {
      var r = 5 + k, nm = GROUP[g];
      function cf(st) { return "COUNTIFS(" + A + "$B:$B,$B$2," + A + "$D:$D,$A" + r + "," + A + "$G:$G,\"" + st + "\")"; }
      rep.addRow([nm, { formula: "COUNTIFS(" + A + "$B:$B,$B$2," + A + "$D:$D,$A" + r + ")" }, { formula: cf("Pass") }, { formula: cf("Partial") }, { formula: cf("Fail") }, { formula: cf("Unverified") }, { formula: cf("N/A") },
        { formula: cf("Observed") + "+" + cf("Not observed") }, { formula: cf("Not checked") }]);
    });
    var r0 = 5 + Object.keys(GROUP).length + 1;
    rep.addRow([]); rep.addRow(["AI Visibility"]); rep.getRow(r0 + 1).font = { bold: true };
    rep.addRow(["Lần chạy được tính (Valid và Confirmed)", { formula: "COUNTIFS('AI Visibility'!$P:$P,\"Có\")" }]);
    rep.addRow(["Trong đó có nhắc thương hiệu", { formula: "COUNTIFS('AI Visibility'!$P:$P,\"Có\",'AI Visibility'!$Q:$Q,\"Có\")" }]);
    rep.addRow(["Trong đó có citation của mình", { formula: "COUNTIFS('AI Visibility'!$P:$P,\"Có\",'AI Visibility'!$S:$S,\">0\")" }]);
    rep.addRow(["Tỷ lệ chỉ nên đọc khi số lần chạy được tính từ 10 trở lên."]);
    rep.addRow([]); rep.addRow(["Action Plan"]); rep.getRow(r0 + 7).font = { bold: true };
    ["Mở", "Đang làm", "Xong"].forEach(function (s) { rep.addRow(["Việc " + s.toLowerCase(), { formula: "COUNTIFS('Action Plan'!$F:$F,\"" + s + "\")" }]); });
    rep.addRow([]); rep.addRow(["Kiểm tra dữ liệu khi xuất"]); rep.getRow(r0 + 12).font = { bold: true };
    rep.addRow(["Cần sửa", val.fix.length]); rep.addRow(["Nên xem", val.should.length]); rep.addRow(["Chưa thu thập", val.missing.length]);
    counts["Report"] = null;

    /* 12–17. Dữ liệu chi tiết */
    counts["Data – AI Prompts"] = sheet(wb, "Data – AI Prompts", [["ID", "id", 38], ["Prompt", "t", 50], ["Chủ đề", "tp", 20], ["Nhóm", "g", 20], ["Loại", "r", 12], ["Ý định", "i", 14], ["Ngôn ngữ", "l", 9], ["Thị trường", "m", 12], ["Đang theo dõi", "a", 12], ["Đã xóa", "del", 10], ["Tạo lúc", "c", 18, "dt"]],
      prompts.map(function (p) { return [p.id, p.text, T(p.topic), pGroups(p), T(p.brand_relevance), T(p.intent), T(p.language), T(p.market), p.is_active === false ? "Không" : "Có", p.deleted_at ? "Có" : null, D(p.created_at)]; }), { wrap: ["t"] });
    counts["Data – AI Mentions"] = sheet(wb, "Data – AI Mentions", [["ID", "id", 38], ["ID lần chạy", "r", 38], ["Thương hiệu", "s", 24], ["Loại", "st", 12], ["Được nhắc", "m", 10], ["Số lần", "n", 8], ["Vị trí đầu tiên (ký tự)", "fp", 12], ["Mô tả chính xác", "a", 14], ["Nguồn gốc", "o", 16], ["Đã xác nhận", "c", 12]],
      ment.map(function (m) { return [m.id, m.ai_run_id, m.subject_key === "own" ? project.name : (compById[m.competitor_id] ? compById[m.competitor_id].name : m.subject_key), L(m.subject_type || (m.subject_key === "own" ? "own" : "competitor")), m.mentioned ? "Có" : "Không", m.mention_count || null, m.first_position, L(m.accuracy), L(m.origin), m.confirmed ? "Có" : "Không"]; }));
    counts["Data – AI Citations"] = sheet(wb, "Data – AI Citations", [["ID", "id", 38], ["ID lần chạy", "r", 38], ["URL", "u", 50], ["Tên miền", "h", 24], ["Thuộc về", "m", 12], ["Đối thủ", "c", 20], ["Thứ tự", "p", 8], ["Nguồn gốc", "o", 16], ["Đã xác nhận", "cf", 12]],
      cites.map(function (c) { return [c.id, c.ai_run_id, c.url, T(c.host), L(c.match), compById[c.competitor_id] ? compById[c.competitor_id].name : null, c.position || null, L(c.origin), c.confirmed ? "Có" : "Không"]; }));
    counts["Data – Misconceptions"] = sheet(wb, "Data – Misconceptions", [["ID", "id", 38], ["ID lần chạy", "r", 38], ["Nền tảng", "p", 14], ["Thông tin sai", "c", 40], ["Sự thật đúng", "f", 40], ["Trạng thái", "s", 12], ["Việc liên quan", "i", 36]],
      mis.map(function (m) { return [m.id, m.ai_run_id, rById[m.ai_run_id] ? rById[m.ai_run_id].platform : null, m.claim_text, T(m.correct_fact), L(m.status), iById[m.issue_id] ? iById[m.issue_id].title : null]; }), { wrap: ["c", "f"] });
    counts["Data – Entity Relations"] = sheet(wb, "Data – Entity Relations", [["ID", "id", 38], ["Thực thể", "a", 28], ["Quan hệ", "r", 16], ["Thực thể liên quan", "b", 28], ["ID thực thể", "ai", 38], ["ID thực thể liên quan", "bi", 38]],
      live("entity_relations").map(function (r) { return [r.id, eById[r.from_entity_id] ? eById[r.from_entity_id].name : null, r.relation, eById[r.to_entity_id] ? eById[r.to_entity_id].name : null, r.from_entity_id, r.to_entity_id]; }));
    counts["Data – Change Log"] = sheet(wb, "Data – Change Log", [["ID", "id", 38], ["Thời điểm", "at", 18, "dt"], ["Bảng", "t", 16], ["Hành động", "a", 10], ["ID bản ghi", "r", 38], ["Trước", "b", 40], ["Sau", "af", 40]],
      (data.activity_logs || []).slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; }).map(function (x) {
        function js(v) { if (v == null) return null; var s = JSON.stringify(v); return s.length > MAX_CELL ? s.slice(0, MAX_CELL - 20) + "…" : s; }
        return [x.id, D(x.at), x.table_name, x.action, x.record_id, js(x.before), js(x.after)];
      }));

    /* 18. Data – Crawl Pages: kết quả quét toàn site (kho kỹ thuật, không có trong file sao lưu) */
    var crow = (opts.crawlRows || []).slice().sort(function (a, b) { return a.seq - b.seq; }).map(function (r) {
      var p = r.result || {}, ST = { done: "Đã quét", error: "Lỗi", blocked: "robots.txt chặn", skipped: "Không quét (ngoài giới hạn)", queued: "Chưa quét" };
      return [r.url, ST[r.state] || r.state, r.inSitemap ? "Có" : null, r.group, r.depth === 9 ? null : r.depth, p.status || null, p.finalStatus || null, p.hops || null, T(p.finalUrl && p.finalUrl !== r.url ? p.finalUrl : null),
        T(p.title), p.description ? p.description.length : null, p.h1 != null ? p.h1 : null, T(p.canonical), p.noindex ? "Có" : (p.noindex === false ? "Không" : null), p.words != null ? p.words : null,
        (p.ldTypes || []).join(", ") || null, p.ldErrors || null, p.imgs != null ? p.imgs : null, p.imgNoAlt || null, p.jsLinks || null, (p.links || []).length || null, T(p.error), D(r.crawled_at),
        r.tier ? ({ 1: "Cốt lõi", 2: "Quan trọng", 3: "Phạm vi" })[r.tier] : null, (r.sources || []).map(function (x) { return ({ home: "Trang chủ", menu: "Menu", footer: "Chân trang", sitemap: "Sitemap", ai: "AI trích dẫn" })[x] || x; }).join(", ") || null];
    });
    counts["Data – Crawl Pages"] = sheet(wb, "Data – Crawl Pages", [["URL", "u", 50], ["Trạng thái quét", "st", 18], ["Trong sitemap", "sm", 10], ["Nhóm URL", "g", 16], ["Độ sâu", "dp", 8], ["Mã đầu", "s0", 8], ["Mã cuối", "s1", 8],
      ["Số bước chuyển hướng", "h", 10], ["URL cuối", "fu", 40], ["Title", "t", 40], ["Độ dài description", "dl", 10], ["Số H1", "h1", 8], ["Canonical", "c", 40], ["noindex", "ni", 8], ["Số từ (HTML)", "w", 10],
      ["Loại JSON-LD", "lt", 26], ["Khối JSON-LD lỗi", "le", 10], ["Số ảnh", "im", 8], ["Ảnh thiếu alt", "ia", 10], ["Liên kết chỉ JS", "js", 10], ["Liên kết nội bộ", "li", 10], ["Lỗi", "e", 24], ["Quét lúc", "at", 18, "dt"], ["Mức quan trọng", "tier", 14], ["Nguồn phát hiện", "src", 24]], crow, { wrap: ["t"] });

    /* 1. README (điền sau khi biết số dòng) */
    var now = new Date();
    readme.columns = [{ header: "Mục", key: "a", width: 34 }, { header: "Nội dung", key: "b", width: 100 }];
    readme.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }; readme.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16845B" } };
    readme.views = [{ state: "frozen", ySplit: 1 }];
    function rr(a, b) { readme.addRow([a, b]); }
    rr("Dự án", project.name); rr("Website", project.domain);
    rr("Thời điểm xuất", now); readme.getCell("B4").numFmt = "yyyy-mm-dd hh:mm";
    rr("Múi giờ", Intl.DateTimeFormat().resolvedOptions().timeZone || ""); rr("Phiên bản ứng dụng / dữ liệu", opts.appVersion + " / schema " + opts.schemaVersion);
    rr("Lưu ý quan trọng", "File Excel dùng để đọc, phân tích, lưu trữ. Không dùng để khôi phục dự án; muốn khôi phục hãy dùng bản sao lưu .json.");
    rr("Cách đọc", "Dòng 1 mỗi sheet là tiêu đề. Sheet không có dữ liệu có dòng 2 ghi “Chưa có dữ liệu” (không phải dữ liệu). Ô trống nghĩa là chưa có thông tin, không phải 0.");
    rr("Nhóm sheet chính (11)", "README, Project Info, GEO Criteria, GEO Audit, Evidence, Entity & Brand, AI Visibility, Competitors, Action Plan, Experiment Log, Report");
    rr("Nhóm sheet dữ liệu chi tiết (7)", "Data – AI Prompts, Data – AI Mentions, Data – AI Citations, Data – Misconceptions, Data – Entity Relations, Data – Change Log, Data – Crawl Pages");
    rr("Data – Crawl Pages", opts.crawlState ? "Kết quả quét toàn site lúc " + String(opts.crawlState.finishedAt || opts.crawlState.startedAt || "").replace("T", " ").slice(0, 16) + ", chế độ " + ({ quick: "Nhanh", group: "Theo nhóm trang", full: "Toàn bộ" }[opts.crawlState.mode] || "") + ". Dữ liệu này không có trong file sao lưu JSON; quét lại được." : "Chưa quét toàn site.");
    rr("Experiment Log", "Tính năng Optional, chưa triển khai trong bản MVP; sheet luôn ghi “Chưa có dữ liệu”.");
    rr("Cơ sở của tiêu chí", "Chính thức: có cơ sở trong tài liệu chính thức. Khuyến nghị: thực hành tốt, chưa có tài liệu chính thức xác nhận tác động. Giả thuyết: chưa kiểm chứng, chỉ ghi Observed / Not observed, không có Pass/Fail.");
    rr("Trạng thái", "Pass, Fail, Partial, Unverified (có kết luận nhưng thiếu bằng chứng), N/A, Not checked (chưa kiểm tra; không phải lỗi, không tính là Fail).");
    rr("Độ tin cậy (Data Confidence)", "High, Medium, Low theo bằng chứng; trống = không đủ dữ liệu.");
    rr("GEO Score tổng", (opts.score && opts.score.level !== "none" ? opts.score.score + "/100" + (opts.score.level === "provisional" ? " (tạm tính)" : "") : "Chưa đủ dữ liệu") + ". " + (opts.scoreTip || ""));
    rr("AI Visibility", "Chỉ lần chạy Valid và Confirmed được tính. Mention, Citation, Referral Traffic là ba chỉ số khác nhau. Tỷ lệ chỉ nên đọc khi mẫu số từ 10 trở lên.");
    rr("Kiểm tra dữ liệu khi xuất", "Cần sửa: " + val.fix.length + "; Nên xem: " + val.should.length + "; Chưa thu thập: " + val.missing.length + (val.fix.length ? ". Các mục cần sửa: " + val.fix.slice(0, 10).map(function (x) { return x.text; }).join("; ") : ""));
    rr("Chưa thu thập", val.missing.map(function (x) { return x.text; }).join("; ") || "Không có");
    rr("Số dòng dữ liệu theo sheet", "Không tính dòng tiêu đề và dòng “Chưa có dữ liệu”. README và Report không đếm.");
    var cr = counts;
    var lines = [["Project Info", cr["Project Info"].attrs + " thuộc tính + " + cr["Project Info"].domains + " tên miền"], ["GEO Criteria", cr["GEO Criteria"]], ["GEO Audit", cr["GEO Audit"]],
      ["Evidence", cr.Evidence.total + " (" + cr.Evidence.links + " liên kết + " + cr.Evidence.unlinked + " bằng chứng chưa gắn)"], ["Entity & Brand", cr["Entity & Brand"]], ["AI Visibility", cr["AI Visibility"]],
      ["Competitors", cr.Competitors], ["Action Plan", cr["Action Plan"]], ["Experiment Log", 0], ["Data – AI Prompts", cr["Data – AI Prompts"]], ["Data – AI Mentions", cr["Data – AI Mentions"]],
      ["Data – AI Citations", cr["Data – AI Citations"]], ["Data – Misconceptions", cr["Data – Misconceptions"]], ["Data – Entity Relations", cr["Data – Entity Relations"]], ["Data – Change Log", cr["Data – Change Log"]], ["Data – Crawl Pages", cr["Data – Crawl Pages"]]];
    lines.forEach(function (x) { rr("   " + x[0], typeof x[1] === "number" ? String(x[1]) : x[1]); });
    readme.getColumn(2).alignment = { wrapText: true, vertical: "top" };
    /* 18/11/2026: bản gọn (mặc định) chỉ giữ 7 sheet cần đọc; dữ liệu chi tiết nằm ở bản đầy đủ, kết quả quét có file riêng */
    if (opts.compact) {
      var KEEP = ["README", "Report", "GEO Audit", "Evidence", "Entity & Brand", "AI Visibility", "Action Plan"];
      wb.worksheets.slice().forEach(function (w) { if (KEEP.indexOf(w.name) < 0) wb.removeWorksheet(w.id); });
      var order = {}; KEEP.forEach(function (n, i) { order[n] = i; }); wb.worksheets.forEach(function (w) { w.orderNo = order[w.name]; });
      var pi = project, extra = [["Thông tin dự án", [pi.industry, pi.country, pi.market].filter(Boolean).join(" · ") || ""], ["Đối thủ", live("competitors").map(function (c) { return c.name + (c.domain ? " (" + c.domain + ")" : ""); }).join("; ") || "Chưa có"],
        ["Bản gọn", "File này gồm 7 sheet cần đọc. Muốn đủ 18 sheet dữ liệu chi tiết: chọn “Xuất Excel đầy đủ”. Kết quả quét website xuất riêng ở GEO Audit › Kiểm tra tự động › Xuất Excel kết quả quét."]];
      var keepRows = [], skip = /^(Nhóm sheet|Data – Crawl Pages|Experiment Log|   Data –|   Experiment Log|   Project Info|   GEO Criteria|   Competitors)/;
      readme.eachRow(function (row, n) { if (n > 1) keepRows.push([row.getCell(1).value, row.getCell(2).value]); });
      wb.removeWorksheet(readme.id);
      var rd = wb.addWorksheet("README", { views: [{ state: "frozen", ySplit: 1 }] });
      rd.columns = [{ header: "Mục", key: "a", width: 34 }, { header: "Nội dung", key: "b", width: 100 }];
      rd.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }; rd.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16845B" } };
      keepRows.filter(function (r) { return !skip.test(String(r[0])); }).concat(extra.filter(function (r) { return r[1]; })).forEach(function (r) { rd.addRow(r); });
      rd.getCell("B4").numFmt = "yyyy-mm-dd hh:mm"; rd.getColumn(2).alignment = { wrapText: true, vertical: "top" };
      wb.worksheets.forEach(function (w) { w.orderNo = order[w.name]; });
    }
    var orgName = (opts.orgName || (project && project.name) || "");
    (wb.getWorksheet("README")).addRow([]); (wb.getWorksheet("README")).addRow(["© " + new Date().getFullYear(), brandLine(orgName, opts.by)]);
    stamp(wb, orgName, opts.by);
    return { wb: wb, counts: counts };
  }
  function download(wb, name) {
    return wb.xlsx.writeBuffer().then(function (buf) {
      var blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    });
  }
  /* File Excel riêng cho kết quả quét toàn site */
  function buildCrawl(rows, st, items, project, can, orgName, by) {
    var wb = new ExcelJS.Workbook(); wb.creator = "GEO Intelligence Workspace"; wb.created = new Date();
    st = st || {}; items = items || [];
    var done = rows.filter(function (r) { return r.state === "done"; }), pages = done.map(function (r) { return r.result || {}; });
    var by = function (f) { return pages.filter(f).length; };
    var RES = { pass: "Pass", fail: "Fail", partial: "Partial", info: "Cần xem lại", na: "N/A" };
    var sum = wb.addWorksheet("Tóm tắt"); sum.columns = [{ header: "Mục", key: "a", width: 36 }, { header: "Giá trị", key: "b", width: 90 }];
    [["Website", project ? project.domain : st.root], ["Thời điểm quét", String(st.finishedAt || st.startedAt || "").replace("T", " ").slice(0, 16)],
     ["Kiểu quét", st.depth === "fast" ? "Fast Crawl: HTML, SEO Technical, liên kết, Indexability" : "Deep Crawl: render JavaScript, nội dung, Schema, cấu trúc trang" + (st.depth && !st.render ? " (không render được JavaScript: quét qua máy quét Cloudflare)" : "")],
     ["Phạm vi", ({ quick: "Nhanh", group: "Theo nhóm trang", full: "Toàn bộ", important: "Trang quan trọng" })[st.mode] || st.mode || ""],
     ["URL đã biết / đã quét", rows.length + " / " + done.length], ["Trả 200", by(function (p) { return p.finalStatus === 200; })],
     ["Lỗi 4xx", by(function (p) { return p.finalStatus >= 400 && p.finalStatus < 500; })], ["Lỗi 5xx", by(function (p) { return p.finalStatus >= 500; })],
     ["Có chuyển hướng", by(function (p) { return p.hops > 0; })], ["Có noindex", by(function (p) { return p.noindex; })], ["Thiếu H1", by(function (p) { return p.finalStatus === 200 && p.title !== undefined && !p.h1; })],
     ["Thiếu title", by(function (p) { return p.finalStatus === 200 && p.title === ""; })], ["JSON-LD lỗi", by(function (p) { return p.ldErrors && (p.ldErrors.length || p.ldErrors > 0); })],
     ["Số vấn đề cần sửa (Fail)", items.filter(function (x) { return x.result === "fail"; }).length], ["Số mục cần xem lại", items.filter(function (x) { return x.result === "info" || x.result === "partial"; }).length],
     ["Lưu ý", "Kết quả từ công cụ, ghi “Chưa kiểm chứng thực tế” cho tới khi bạn mở trang thật xác nhận. Sheet “Vấn đề” sắp theo mức: Fail trước, rồi Cần xem lại, rồi Pass."]
    ].forEach(function (r) { sum.addRow(r); });
    sum.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }; sum.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16845B" } };
    sum.getColumn(2).alignment = { wrapText: true, vertical: "top" };
    var RANK = { fail: 0, partial: 1, info: 2, pass: 3 };
    var iss = items.slice().sort(function (a, b) { return (RANK[a.result] == null ? 4 : RANK[a.result]) - (RANK[b.result] == null ? 4 : RANK[b.result]) || (a.code < b.code ? -1 : 1); });
    sheet(wb, "Vấn đề", [["Mã", "c", 10], ["Kết luận công cụ", "r", 14], ["Kết luận dễ hiểu", "pl", 44], ["Gợi ý trạng thái", "s", 14], ["Chi tiết, URL ví dụ", "d", 110], ["Bạn xác nhận", "ok", 14], ["Ghi chú", "n", 30]],
      iss.map(function (x) { return [x.code, RES[x.result] || x.result || null, PLAINX(x.code, x.result === "info" ? "partial" : x.result), x.status ? (RES[x.status] || x.status) : null, T(String(x.detail || "").slice(0, MAX_CELL)), null, null]; }), { wrap: ["d", "pl"] });
    var ws = wb.getWorksheet("Vấn đề");
    ["Fail", "Cần xem lại", "Partial"].forEach(function (v, k) {
      ws.addConditionalFormatting({ ref: "B2:B" + (iss.length + 1), rules: [{ type: "containsText", operator: "containsText", text: v, style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: ["FFFBD5D5", "FFFCE8C3", "FFFCE8C3"][k] } } } }] });
    });
    ws.dataValidations && ws.dataValidations.add("E2:E" + Math.max(2, iss.length + 1), { type: "list", allowBlank: true, formulae: ['"Đúng,Báo nhầm lỗi,Sai mức độ,Không rõ"'] });
    function pageRow(r) { var p = r.result || {}; return [r.url, p.finalStatus || null, p.hops || null, T(p.finalUrl && p.finalUrl !== r.url ? p.finalUrl : null), T(p.title), p.description ? p.description.length : null, p.h1 != null ? p.h1 : null, p.noindex ? "Có" : null, T(p.canonical), p.words != null ? p.words : null, (p.ldTypes || []).join(", ") || null, Array.isArray(p.ldErrors) ? p.ldErrors.join(" | ") || null : p.ldErrors || null, p.imgNoAlt || null, r.inSitemap ? "Có" : null, T(p.error)]; }
    var PC = [["URL", "u", 50], ["Mã HTTP", "s", 9], ["Chuyển hướng", "h", 9], ["URL cuối", "f", 36], ["Title", "t", 40], ["Độ dài description", "dl", 10], ["Số H1", "h1", 7], ["noindex", "ni", 8], ["Canonical", "c", 36], ["Số từ", "w", 8], ["Loại JSON-LD", "lt", 24], ["JSON-LD lỗi", "le", 30], ["Ảnh thiếu alt", "ia", 9], ["Trong sitemap", "sm", 9], ["Lỗi tải", "e", 24]];
    var sorted = rows.slice().sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); });
    var bad = sorted.filter(function (r) { var p = r.result || {}; return r.state === "error" || (p.finalStatus && p.finalStatus !== 200) || p.hops > 1 || p.noindex || (p.finalStatus === 200 && p.title !== undefined && (!p.h1 || !p.title)) || (Array.isArray(p.ldErrors) ? p.ldErrors.length : p.ldErrors); });
    sheet(wb, "Trang có vấn đề", PC, bad.map(pageRow), { wrap: [] });
    sheet(wb, "Tất cả trang", PC, sorted.filter(function (r) { return r.state === "done" || r.state === "error"; }).map(pageRow), { wrap: [] });
    if (can && can.pairs) {
      var DST = { issue: "Đã tạo việc", ignored: "Không phải lỗi" };
      /* 10/12/2026: mức mới, độ tin cậy, lý do từng cặp; URL ưu tiên chỉ ghi khi đủ dữ liệu */
      var LVN = { real: "Tranh truy vấn", suspect: "Dấu hiệu trùng", low: "Nghi trùng thấp", nodata: "Chưa đủ dữ liệu" }, CFN = { high: "Cao", medium: "Trung bình", low: "Thấp" };
      sheet(wb, "Cannibalization", [["Mức", "lv", 14], ["Tin cậy", "cf", 10], ["URL ưu tiên xem xét", "a", 46], ["URL còn lại", "b", 46], ["Lý do", "r", 60], ["Độ giống", "s", 9], ["Nguồn", "src", 16], ["Trạng thái", "st", 14]],
        can.pairs.map(function (p) { var sure = p.keepSure, main = p.keep === "b" ? p.b : p.a, other = p.keep === "b" ? p.a : p.b, d = can.dec[p.key] || {};
          return [LVN[p.level] || p.level, CFN[p.conf] || "", sure ? main : "Chưa đủ dữ liệu để chọn: " + main, other, (p.reasons || []).join("; ") + (p.queries.length ? ". Truy vấn: " + p.queries.slice(0, 5).map(function (q) { return q.q + " (" + q.total + " hiển thị" + (q.low ? ", thiếu dữ liệu" : "") + ")"; }).join("; ") : ""), p.score != null ? p.score / 100 : null,
            { crawl: "Dữ liệu quét", gsc: "Search Console", both: "Quét + Search Console" }[p.source], DST[d.st] || "Chưa xử lý"]; }), { wrap: ["r"] });
      var cw = wb.getWorksheet("Cannibalization"); cw.getColumn(6).numFmt = "0%";
    }
    wb.worksheets.forEach(function (w) { if (w.name !== "Tóm tắt") w.autoFilter = { from: "A1", to: { row: 1, column: w.columnCount } }; });
    var on = orgName || (project && project.name) || "";
    sum.addRow([]); sum.addRow(["© " + new Date().getFullYear(), brandLine(on, by)]);
    stamp(wb, on, by);
    return wb;
  }
  /* File Excel giống báo cáo (một sheet): tiêu đề, đoạn chữ, bảng; chữ ký (tùy chọn) và chân trang thương hiệu */
  function buildReport(blocks, o) {
    o = o || {};
    var wb = new ExcelJS.Workbook(); wb.creator = "GEO Intelligence Workspace"; wb.created = new Date();
    var ws = wb.addWorksheet("Báo cáo", { pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.7, header: 0, footer: 0.3 } } });
    var maxC = 1; blocks.forEach(function (b) { if (b.t === "table") b.rows.forEach(function (r) { maxC = Math.max(maxC, r.length); }); });
    maxC = Math.max(maxC, 4);
    ws.columns = Array.from({ length: maxC }, function (_, i) { return { width: i === 0 ? 30 : i === 1 ? 34 : 14 }; });
    var thin = { style: "thin", color: { argb: "FFBFC5C2" } }, box = { top: thin, left: thin, bottom: thin, right: thin };
    function merged(text, font, h) { var r = ws.addRow([text]); ws.mergeCells(r.number, 1, r.number, maxC); r.getCell(1).font = font || {}; r.getCell(1).alignment = { wrapText: true, vertical: "top" }; if (h) r.height = h; return r; }
    blocks.forEach(function (b) {
      if (b.t === "title") { merged(b.text, { bold: true, size: 18 }, 28); }
      else if (b.t === "h2") { ws.addRow([]); var r = merged(b.text, { bold: true, size: 13, color: { argb: "FF16845B" } }, 20); r.getCell(1).border = { bottom: { style: "medium", color: { argb: "FF16845B" } } }; }
      else if (b.t === "p") { var len = b.text.length; merged(b.text, { size: 10, color: { argb: "FF444444" } }, Math.min(90, 15 * Math.ceil(len / 120))); }
      else if (b.t === "table") {
        b.rows.forEach(function (cells, i) {
          var r = ws.addRow(cells.map(function (x) { var n = x.replace(",", "."); return /^-?\d+(\.\d+)?$/.test(n) ? +n : x; }));
          for (var c = 1; c <= cells.length; c++) { var cell = r.getCell(c); cell.border = box; cell.alignment = { wrapText: true, vertical: "top" }; if (i === 0) { cell.font = { bold: true }; cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F3F1" } }; } }
        });
        ws.addRow([]);
      }
    });
    if (o.sign) {
      var d = new Date(); ws.addRow([]); ws.addRow([]);
      var col = Math.max(1, maxC - 2);
      function right(text, font) { var r = ws.addRow([]); ws.mergeCells(r.number, col, r.number, maxC); var c = r.getCell(col); c.value = text; c.font = font || {}; c.alignment = { horizontal: "center" }; return r; }
      right((o.sign.place ? o.sign.place + ", " : "") + "ngày " + d.getDate() + " tháng " + (d.getMonth() + 1) + " năm " + d.getFullYear(), { italic: true, size: 10 });
      if (o.sign.title) right(o.sign.title, { bold: true });
      var imgRow = ws.addRow([]); imgRow.height = 60; ws.mergeCells(imgRow.number, col, imgRow.number, maxC);
      if (o.sign.img) { try { var id = wb.addImage({ base64: o.sign.img, extension: "png" }); ws.addImage(id, { tl: { col: col - 1 + 0.3, row: imgRow.number - 1 + 0.05 }, ext: { width: 150, height: 70 } }); } catch (e) { /* bỏ qua ảnh lỗi */ } }
      if (o.sign.name) right(o.sign.name, { bold: true });
    }
    ws.addRow([]); merged("© " + new Date().getFullYear() + " · " + brandLine(o.orgName, o.by), { size: 9, color: { argb: "FF777777" } });
    stamp(wb, o.orgName, o.by);
    return wb;
  }
  GEO.Excel = { buildReport: buildReport, build: build, buildCrawl: buildCrawl, download: download, brandLine: brandLine };
})();
