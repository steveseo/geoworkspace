/* 15/12/2026: Hai không gian Audit · Operations (trước là SEO · GEO) và chọn "Việc làm hôm nay" (docs/DESIGN-SYSTEM.md mục 3–4). Chỉ quy tắc, không đụng giao diện. */
(function () {
  var GEO = window.GEO = window.GEO || {};
  /* [mục, chế độ, nhóm menu] theo đúng thứ tự hiển thị */
  var MAP = [
    ["overview", "both", ""],
    /* 15/12/2026 bản chính thức: xếp theo quy trình (docs/DESIGN-SYSTEM.md mục 10.2) */
    ["webm", "ops", "Đo lường"], ["ai", "audit", "Đo lường"],
    ["audit", "audit", "Kiểm tra"], ["techseo", "audit", "Kiểm tra"], ["pages", "audit", "Kiểm tra"], ["links", "audit", "Kiểm tra"],
    ["keywords", "audit", "Nội dung"], ["topicmap", "audit", "Nội dung"], ["cannibal", "audit", "Nội dung"], ["opp", "audit", "Nội dung"],
    ["entity", "audit", "Thương hiệu"], ["rival", "audit", "Thương hiệu"],
    ["action", "ops", "Thực thi"], ["reports", "ops", "Thực thi"]];
  var NAME = { audit: "Audit Workspace", ops: "Operations Workspace" };
  var BY = {}; MAP.forEach(function (r, i) { BY[r[0]] = { mode: r[1], group: r[2], i: i }; });
  function norm(m) { return m === "ops" ? "ops" : "audit"; }
  function areaMode(a) { return BY[a] ? BY[a].mode : "both"; }
  function inMode(a, m) { var x = areaMode(a); return x === "both" || x === norm(m); }
  /* Các mục của chế độ, theo thứ tự chuẩn; có danh sách "có" (vd bản dùng thử) thì chỉ giữ mục trong đó */
  function areasFor(m, have) { return MAP.filter(function (r) { return inMode(r[0], m) && (!have || have.indexOf(r[0]) >= 0); }).map(function (r) { return r[0]; }); }
  function group(a) { return BY[a] ? BY[a].group : ""; }
  /* Mở một mục: thuộc chế độ kia thì chuyển chế độ */
  function resolve(a, m) { m = norm(m); var x = areaMode(a); if (x !== "both" && x !== m) return { mode: x, area: a, switched: true }; return { mode: m, area: a, switched: false }; }
  /* Bấm nút chuyển: mục hiện tại không có ở chế độ mới thì về Tổng quan */
  function afterSwitch(a, m) { return inMode(a, m) ? a : "overview"; }
  var PR = { P1: 0, P2: 1, P3: 2 }, IM = { High: 0, Med: 1, Medium: 1, Low: 2 }, LV = { High: "Cao", Med: "Trung bình", Medium: "Trung bình", Low: "Thấp" };
  function rank(o, k) { return o[k] == null ? 9 : o[k]; }
  function dueOf(i) { return String(i.due || i.due_date || ""); }
  function todayJobs(issues, m, n) {
    var all = m === "all"; m = norm(m); n = n || 3;
    return (issues || []).filter(function (i) { return i && i.status !== "done" && (all || i.mode !== "audit" && i.mode !== "ops" || i.mode === m); })
      .slice().sort(function (a, b) {
        return rank(PR, a.priority) - rank(PR, b.priority) || rank(IM, a.impact) - rank(IM, b.impact) ||
          (dueOf(a) ? 0 : 1) - (dueOf(b) ? 0 : 1) || dueOf(a).localeCompare(dueOf(b)) ||
          String(a.title || "").localeCompare(String(b.title || ""));
      }).slice(0, n);
  }
  function level(im) { return LV[im] || "—"; }
  /* "2026-12-18" → "18/12"; giá trị khác giữ nguyên */
  function dueText(i) { var d = dueOf(i), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d); return m ? m[3] + "/" + m[2] : d; }
  GEO.Modes = { MAP: MAP, NAME: NAME, dueOf: dueOf, dueText: dueText, norm: norm, areaMode: areaMode, inMode: inMode, areasFor: areasFor, group: group, resolve: resolve, afterSwitch: afterSwitch, todayJobs: todayJobs, level: level };
})();
