/* Kiểm thử GEO.Plan theo PLAN-DESIGN.md bản 2.3, mục 8 (ca 1–49).
   Mỗi ca: [số ca, mô tả, kỳ vọng, hàm trả về thực tế]. So sánh bằng JSON. */
(function () {
  var P = GEO.Plan, V = P.V, C = [];
  function t(no, name, exp, fn) { C.push([no, name, exp, fn]); }
  function N(v) { return { v: null, src: "none" }; }
  function lead(o) { return Object.assign({ type: "leads", target: V(100) }, o || {}); }
  var CH = function (o) { return Object.assign({ id: "seo", share: V(1), web: true, cvr: V(0.02, "fact"), sessionsNow: V(3000, "fact") }, o || {}); };

  /* ---------- Bài toán kinh tế và máy tính ngược ---------- */
  t(1, "Mục tiêu 20 khách mới, chưa có tỷ lệ chốt → dừng ở khách mới", { stoppedAt: "customers", leads: null, miss: ["close"] }, function () {
    var r = P.reverse({ type: "customers", target: V(20) }, { close: N() });
    return { stoppedAt: r.stoppedAt, leads: r.steps.leads.v, miss: r.steps.leads.missing };
  });
  t(2, "Mục tiêu là lead: không hỏi AOV, tỷ lệ chốt", { steps: ["leads"], seoLeads: 100 }, function () {
    var r = P.reverse(lead(), { channels: [CH()] });
    return { steps: Object.keys(r.steps), seoLeads: r.channels[0].leads.v };
  });
  t(3, "Tỷ lệ chốt bạn nhập → calc, assumed", { src: "calc", basis: "assumed", v: 100 }, function () {
    var x = P.reverse({ type: "customers", target: V(20, "fact") }, { close: V(0.2, "input") }).steps.leads;
    return { src: x.src, basis: x.basis, v: x.v };
  });
  t(4, "Tỷ lệ chốt tham chiếu → reference", "reference", function () {
    return P.reverse({ type: "customers", target: V(20) }, { close: V(0.2, "ref") }).steps.leads.basis;
  });
  t(5, "Tỷ lệ = 0, âm, > 100% → không hợp lệ, không chia", [["close"], ["close"], ["close"]], function () {
    return [0, -0.1, 1.5].map(function (v) { return P.reverse({ type: "customers", target: V(20) }, { close: V(v) }).steps.leads.invalid; });
  });
  t(6, "Kênh Zalo không có CVR: có lead, không có phiên", { leads: 40, sessions: null, notes: ["noCvr"] }, function () {
    var r = P.reverse(lead(), { channels: [CH({ share: V(0.6) }), { id: "zalo", share: V(0.4), web: true }] });
    var z = r.channels[1]; return { leads: z.leads.v, sessions: z.sessions, notes: z.notes };
  });
  t(7, "Kênh trả phí có CPL → ngân sách quảng cáo (không phải tổng ngân sách)", { kind: "adBudget", v: 5000000 }, function () {
    var r = P.reverse(lead(), { channels: [{ id: "ads", share: V(1), paid: true, cpl: V(50000) }] });
    return { kind: r.channels[0].adBudget.kind, v: r.adBudgetTotal };
  });
  t(8, "Thiếu biên lợi nhuận → CAC hòa vốn, mục tiêu, ROI missing; kiểm tra lãi unknown", ["missing", "missing", "missing", "unknown"], function () {
    var e = { aov: V(10e6), margin: N() };
    var r = P.reverse({ type: "customers", target: V(10) }, { close: V(0.2), econ: e, channels: [{ id: "ads", share: V(1), paid: true, cpl: V(1e5) }], adCap: V(1e9), fixedCost: V(0) });
    return [P.cacBreakEven(e).basis, P.cacTarget(e).basis, P.roi({ contrib: P.contribution(e), cost: V(1e6) }).basis, r.checks.filter(function (c) { return c.id === "profit"; })[0].state];
  });
  t(9, "Chưa nhập chi phí phục vụ → coi = 0, ghi rõ giả định", { v: 3000000, serveAssumed: true, basis: "assumed" }, function () {
    var r = P.cacBreakEven({ aov: V(10e6, "fact"), margin: V(0.3, "fact") }); return { v: r.v, serveAssumed: r.serveAssumed, basis: r.basis };
  });
  t(10, "Đơn điệu: đổi riêng từng biến theo hướng tốt → lead, phiên, ngân sách không tăng", true, function () {
    var base = { aov: V(5e6), opc: V(1), close: V(0.2), channels: [{ id: "web", share: V(0.5), web: true, cvr: V(0.02) }, { id: "ads", share: V(0.5), paid: true, cpl: V(1e5) }] };
    function m(p) { var r = P.reverse({ type: "revenue", target: V(500e6) }, p); return [r.steps.leads.v, r.channels[0].sessions.v, r.adBudgetTotal]; }
    var b = m(base), tweaks = [
      Object.assign({}, base, { aov: V(6e6) }), Object.assign({}, base, { opc: V(1.5) }), Object.assign({}, base, { close: V(0.25) }),
      Object.assign({}, base, { channels: [Object.assign({}, base.channels[0], { cvr: V(0.03) }), base.channels[1]] }),
      Object.assign({}, base, { channels: [base.channels[0], Object.assign({}, base.channels[1], { cpl: V(8e4) })] })];
    return tweaks.every(function (p) { var x = m(p); return x[0] <= b[0] && x[1] <= b[1] && x[2] <= b[2]; });
  });
  t(11, "Hệ số kịch bản ngược chiều → cảnh báo", [[], ["unordered"]], function () {
    var inp = { close: V(0.2), channels: [CH()] };
    return [P.scenarios(lead(), inp).warnings, P.scenarios(lead(), inp, { cvr: [1.2, 1, 0.8] }).warnings];
  });
  t(12, "Tổng tỷ trọng kênh 90% → cảnh báo, không tự chuẩn hóa", { w: ["shareSum"], leads: [50, 40] }, function () {
    var r = P.reverse(lead(), { channels: [CH({ share: V(0.5) }), CH({ id: "b", share: V(0.4) })] });
    return { w: r.warnings, leads: r.channels.map(function (c) { return c.leads.v; }) };
  });

  /* ---------- Trạng thái KPI ---------- */
  var K = function (o) { return Object.assign({ dir: "up", mode: "linear", start: "2026-01-01", end: "2026-03-02" }, o); };
  t(13, "E = B (giữ nguyên): không chia 0; 97/100 → Đúng hướng, 90 → Có rủi ro, 80 → Lệch", ["on", "risk", "off"], function () {
    return [97, 90, 80].map(function (a) { return P.kpiStatus(K({ base: V(100), target: V(100), actual: { v: a, src: "fact", at: "2026-02-01" } })).status; });
  });
  t(14, "KPI mới không có ban đầu: A/E (tăng), E/A (giảm)", [0.8, 0.8], function () {
    var up = P.kpiStatus(K({ target: V(120), actual: { v: 48, src: "fact", at: "2026-01-31" } })); /* E = 60 */
    var dn = P.kpiStatus(K({ dir: "down", mode: "end", end: "2026-01-31", target: V(200), actual: { v: 250, src: "fact", at: "2026-01-31" } }));
    return [Math.round(up.ratio * 100) / 100, Math.round(dn.ratio * 100) / 100];
  });
  t(15, "KPI tăng là tốt có E = 0 → Chưa xác minh", { status: "unverified", why: "zeroDenominator" }, function () {
    var r = P.kpiStatus(K({ mode: "end", end: "2026-01-31", target: V(0), actual: { v: 5, src: "fact", at: "2026-01-31" } }));
    return { status: r.status, why: r.why };
  });
  t(16, "CPL 300k → 200k, E = 250k, A = 260k → 80% → Có rủi ro", { status: "risk", ratio: 0.8 }, function () {
    var r = P.kpiStatus(K({ dir: "down", base: V(300000), target: V(200000), actual: { v: 260000, src: "fact", at: "2026-01-31" } }));
    return { status: r.status, ratio: Math.round(r.ratio * 100) / 100 };
  });
  t(17, "Chỉ cuối kỳ, giữa kỳ → Đang chạy", "running", function () {
    return P.kpiStatus(K({ mode: "end", target: V(100), actual: { v: 10, src: "fact", at: "2026-02-01" } })).status;
  });
  t(18, "Theo mốc, chưa tới mốc đầu → Đang chạy", "running", function () {
    return P.kpiStatus(K({ mode: "milestone", milestones: [{ date: "2026-02-28", target: 50 }], target: V(100), actual: { v: 10, src: "fact", at: "2026-02-01" } })).status;
  });
  t(19, "Search Console trễ 3 ngày: thời điểm đánh giá = ngày cuối có dữ liệu", "2026-02-06", function () {
    return P.kpiStatus(K({ target: V(100), actual: { v: 40, src: "fact", at: "2026-02-06" } }), { today: "2026-02-09" }).evalDate;
  });
  t(20, "Hai nguồn lệch nhau 10 ngày → Chưa xác minh", { status: "unverified", why: "unsynced" }, function () {
    var r = P.kpiStatus(K({ target: V(100), actual: { v: 40, src: "fact", at: "2026-02-10" }, sources: ["2026-02-10", "2026-01-31"] }));
    return { status: r.status, why: r.why };
  });
  t(21, "Đổi mục tiêu lead: KPI đã duyệt giữ số + stale + đề xuất; nháp tự tính lại", [{ v: 500, stale: true, proposed: 600 }, { v: 600, stale: false }], function () {
    var n = P.propagate([{ id: "obj" }, { id: "k1", deps: ["obj"], approved: true, value: 500 }, { id: "k2", deps: ["k1"], approved: false, value: 500 }], "obj", function () { return 600; });
    return [{ v: n[1].value, stale: n[1].stale, proposed: n[1].proposed }, { v: n[2].value, stale: n[2].stale }];
  });

  /* ---------- Đo nội dung (dữ liệu Search Console giả lập) ---------- */
  t(22, "Bài mới: không có % tăng", { clickChange: undefined, kind: "new" }, function () {
    var r = P.contentCompare({ type: "new" }, null, { clicks: 50, imp: 2000, ke: 2 }, { clickChange: 0 });
    return { clickChange: r.clickChange, kind: r.kind };
  });
  t(23, "28 ngày sau ngày đăng chưa có hiển thị → Chưa thấy trên Google", "not_seen", function () {
    return P.contentWindow({ type: "new", published: "2026-01-01", firstImp: null }, { today: "2026-01-29" }).state;
  });
  t(24, "Hiển thị đầu tiên ở ngày +20 → kỳ sau bắt đầu ngày +34", "2026-02-04", function () {
    return P.contentWindow({ type: "new", published: "2026-01-01", firstImp: "2026-01-21" }, { today: "2026-03-30" }).postStart;
  });
  t(25, "Bài cập nhật, toàn site giảm 35% → Có thể do biến động chung", true, function () {
    return P.contentCompare({ type: "update" }, { clicks: 100, imp: 3000, ke: 3 }, { clicks: 80, imp: 2800, ke: 3 }, { clickChange: -0.35 }).labels.indexOf("siteWide") >= 0;
  });
  t(26, "Dưới 100 hiển thị cả hai kỳ → Chưa đủ dữ liệu", ["insufficient"], function () {
    return P.contentCompare({ type: "update" }, { clicks: 2, imp: 60 }, { clicks: 3, imp: 90 }, { clickChange: 0 }).labels;
  });
  t(27, "Click tăng, key events không đổi → Có thêm truy cập, chưa thấy thêm chuyển đổi", ["trafficNoConv"], function () {
    return P.contentCompare({ type: "update" }, { clicks: 100, imp: 3000, ke: 4 }, { clicks: 160, imp: 4000, ke: 4 }, { clickChange: 0.05 }).labels;
  });
  t(28, "301 sang slug mới: không tự gộp; gợi ý khi title giống > 80%", [{ suggest: true, autoMerge: false }, { suggest: false, autoMerge: false }], function () {
    var d = { url: "https://ex.vn/may-cat-laser-fiber", title: "Máy cắt laser fiber công nghiệp giá tốt" };
    return [{ title: "Máy cắt laser fiber công nghiệp giá tốt 2026" }, { title: "Bảng giá dịch vụ" }].map(function (o) {
      var r = P.suggestMerge(Object.assign({ redirectStatus: 301, redirectTo: d.url }, o), d); return { suggest: r.suggest, autoMerge: r.autoMerge };
    });
  });

  /* ---------- Rà soát tuần ---------- */
  var S = { metric: "sessions", channel: "organic", from: "2026-02-01", to: "2026-02-28", status: "on" };
  var L = { metric: "leads", channel: "organic", from: "2026-02-01", to: "2026-02-28", scope: "form_submit", status: "off" };
  t(29, "Key events về 0, phiên giữ nguyên → cảnh báo đo lường, hoãn gợi ý chuyển đổi", [["tracking"], "deferred"], function () {
    var dq = P.dataQuality({ ke: { cur: 0, prev: 20 }, sessions: { cur: 1000, prev: 1000 } });
    return [dq, P.bottleneck({ sessions: S, leads: L }, dq).state];
  });
  t(30, "Hiển thị lệch, website dưới 6 tháng → chưa đủ dữ liệu", { state: "insufficient", why: ["newSite"] }, function () {
    var r = P.bottleneck({ impressions: { status: "off" }, siteAgeMonths: 4, siteChange: 0 }); return { state: r.state, why: r.why };
  });
  t(31, "Một lead nhiều đơn, một lead không có đơn → tỷ lệ chốt 1/2; số đơn mỗi khách 2", { rate: 0.5, opc: 2 }, function () {
    var orders = [{ cust: "K1", date: "2026-02-03" }, { cust: "K1", date: "2026-02-20" }];
    var cr = P.closeRate([{ id: 1, cust: "K1", date: "2026-02-01", channel: "seo" }, { id: 2, date: "2026-02-02", channel: "seo" }], orders);
    var cu = P.customers(orders, { from: "2026-02-01", to: "2026-02-28", historyStart: "2024-01-01" });
    return { rate: cr.rate, opc: cu.opc };
  });
  t(32, "Không kênh trả phí, chưa có GSC/GA4 → không lỗi, kiểm tra phù hợp", [{ id: "budget", state: "na" }, { id: "traffic", channel: "seo", state: "unknown" }], function () {
    var r = P.reverse(lead(), { channels: [{ id: "seo", share: V(1), web: true }] });
    return r.checks.filter(function (c) { return c.id !== "profit"; });
  });
  t(33, "Đầu vào có cả input và ref → reference", "reference", function () {
    return P.calc({ a: V(1, "input"), b: V(2, "ref"), c: V(3, "fact") }, function (x) { return x.a + x.b + x.c; }).basis;
  });
  t(34, "Có biên lợi nhuận, chưa có chi phí marketing → có CAC hòa vốn/mục tiêu, không có CAC thực tế/ROI", [3000000, 1800000, null, null], function () {
    var e = { aov: V(10e6), margin: V(0.3), serve: V(0), keep: V(0.4) };
    return [P.cacBreakEven(e).v, Math.round(P.cacTarget(e).v), P.cacActual({ ad: N(), fixedMonthly: N(), days: 30, newCustomers: V(5) }).v, P.roi({ contrib: P.contribution(e), cost: N() }).v];
  });
  t(35, "Một mã khách 3 đơn → khách mới 1, số đơn 3", { newCustomers: 1, orders: 3 }, function () {
    var r = P.customers([{ cust: "K7", date: "2026-02-02" }, { cust: "K7", date: "2026-02-10" }, { cust: "K7", date: "2026-02-25" }], { from: "2026-02-01", to: "2026-02-28", historyStart: "2024-01-01" });
    return { newCustomers: r.newCustomers, orders: r.orders };
  });
  t(36, "Đơn không có mã khách → không tính khách mới, báo số đơn chưa gắn", { newCustomers: 1, noCode: 2 }, function () {
    var r = P.customers([{ cust: "K1", date: "2026-02-02" }, { date: "2026-02-05" }, { date: "2026-02-06" }], { from: "2026-02-01", to: "2026-02-28", historyStart: "2024-01-01" });
    return { newCustomers: r.newCustomers, noCode: r.noCode };
  });
  t(37, "Số lỗi: E = 0, chưa có B; A = 0 / 1 (ngưỡng 2) / 5", ["on", "risk", "off"], function () {
    return [0, 1, 5].map(function (a) { return P.kpiStatus(K({ dir: "down", tol: 2, target: V(0), actual: { v: a, src: "fact", at: "2026-02-01" } })).status; });
  });
  t(38, "Số lỗi: B = 10, E = 0, A = 3 giữa kỳ (E tới hôm nay = 5) → 140% Đúng hướng", { status: "on", ratio: 1.4 }, function () {
    var r = P.kpiStatus(K({ dir: "down", start: "2026-01-01", end: "2026-03-02", base: V(10), target: V(0), actual: { v: 3, src: "fact", at: "2026-01-31" } }));
    return { status: r.status, ratio: Math.round(r.ratio * 100) / 100 };
  });
  t(39, "Phiên tự nhiên đúng hướng, lead tổng mọi kênh lệch → không cùng kênh", { state: "notComparable", why: ["channel"] }, function () {
    var r = P.bottleneck({ sessions: S, leads: Object.assign({}, L, { channel: "all" }) }); return { state: r.state, why: r.why };
  });
  t(40, "LeadWeek chỉ có tổng, thiếu kênh → không cho lưu", ["channel", "status"], function () {
    return P.leadWeekValidate({ week: "2026-W05", total: 10 });
  });
  t(41, "Khách mới chưa đủ H tháng → ROI tạm tính", true, function () {
    return P.roi({ contrib: V(30e6), cost: V(10e6), monthsObserved: 4, H: 12 }).provisional;
  });
  t(42, "LeadWeek: tuần 1 có 10 lead, sau đó 2 lead chuyển won → sửa dòng tuần 1, tổng vẫn 10", { leads: 10, won: 2, rows: 1 }, function () {
    var rows = P.leadWeekUpsert([], { week: "2026-W01", channel: "seo", counts: { new: 10 } }).rows;
    rows = P.leadWeekUpsert(rows, { week: "2026-W01", channel: "seo", counts: { new: 8, won: 2 } }).rows;
    var tt = P.leadWeekTotals(rows); return { leads: tt.leads, won: tt.won, rows: rows.length };
  });
  t(43, "Dữ liệu đơn bắt đầu 01/11, mua lần đầu 05/11 → unknown; đánh dấu khách mới thì tính", [{ n: 0, u: 1 }, { n: 1, u: 0 }], function () {
    var o = { from: "2026-11-01", to: "2026-11-30", historyStart: "2026-11-01" };
    var a = P.customers([{ cust: "K1", date: "2026-11-05" }], o), b = P.customers([{ cust: "K1", date: "2026-11-05", markedNew: true }], o);
    return [{ n: a.newCustomers, u: a.unknown }, { n: b.newCustomers, u: b.unknown }];
  });
  t(44, "Một khách 3 lead, 1 đơn → lead sớm nhất won, 2 duplicate; tỷ lệ 1/1", { states: ["won", "duplicate", "duplicate"], rate: 1 }, function () {
    var r = P.closeRate([{ id: "b", cust: "K1", date: "2026-02-05" }, { id: "a", cust: "K1", date: "2026-02-01" }, { id: "c", cust: "K1", date: "2026-02-08" }], [{ cust: "K1", date: "2026-02-10" }]);
    var m = {}; r.leads.forEach(function (l) { m[l.id] = l.state; }); return { states: [m.a, m.b, m.c], rate: r.rate };
  });
  t(45, "Mục tiêu doanh thu tháng, chưa bật khung H → số đơn mỗi khách trong kỳ = 1 (giả định)", { customers: 50, warn: true }, function () {
    var r = P.reverse({ type: "revenue", target: V(500e6) }, { aov: V(10e6), close: V(0.2) });
    return { customers: r.steps.customers.v, warn: r.warnings.indexOf("opcAssumed") >= 0 };
  });
  t(46, "Bật khung H → dùng số đơn mỗi khách H tháng (2,5); kết quả ghi khung 12 tháng", { customers: 20, H: 12 }, function () {
    var r = P.reverse({ type: "revenue", target: V(500e6), horizonH: 12 }, { aov: V(10e6), opc: V(2.5), close: V(0.2) });
    return { customers: r.steps.customers.v, H: r.horizonH };
  });
  t(47, "GA4 có key events nhưng chưa ánh xạ lead → CVR missing, không tính phiên", { sessions: null, notes: ["noCvr"] }, function () {
    var r = P.reverse(lead(), { channels: [CH({ cvr: N() })] }); return { sessions: r.channels[0].sessions, notes: r.channels[0].notes };
  });
  t(48, "Cố định 30 triệu/tháng, kỳ 15 ngày → cộng 15 triệu vào CAC toàn bộ; CAC kênh không gồm", { total: 25e6, fixed: 15e6, cac: 2.5e6, ch: 1e6 }, function () {
    var p = { ad: V(10e6), fixedMonthly: V(30e6), days: 15, newCustomers: V(10) };
    var c = P.cacActual(p); return { total: P.acqCost(p).v, fixed: c.parts.fixed, cac: c.v, ch: P.cacChannel(p).v };
  });
  t(49, "Tính CAC hai lần cùng dữ liệu → cùng kết quả", true, function () {
    var p = { ad: V(7e6), campaign: V(1e6), fixedMonthly: V(20e6), days: 31, newCustomers: V(9) };
    return JSON.stringify(P.cacActual(p)) === JSON.stringify(P.cacActual(p));
  });

  var out = document.getElementById("out"), ok = 0, fail = [];
  C.forEach(function (c) {
    var act, pass;
    try { act = c[3](); pass = JSON.stringify(act) === JSON.stringify(c[2]); } catch (e) { act = "LỖI: " + e.message; pass = false; }
    if (pass) ok++; else fail.push(c[0] + ". " + c[1] + " | kỳ vọng " + JSON.stringify(c[2]) + " | thực tế " + JSON.stringify(act));
    var tr = document.createElement("tr");
    tr.innerHTML = "<td>" + c[0] + "</td><td>" + c[1] + "</td><td><code></code></td><td><code></code></td><td class='" + (pass ? "ok'>Đạt" : "no'>Không đạt") + "</td>";
    tr.children[2].firstChild.textContent = JSON.stringify(c[2]); tr.children[3].firstChild.textContent = JSON.stringify(act);
    out.appendChild(tr);
  });
  document.getElementById("sum").textContent = ok + "/" + C.length + " ca đạt";
  window.PLAN_RESULT = { ok: ok, total: C.length, fail: fail };
})();
