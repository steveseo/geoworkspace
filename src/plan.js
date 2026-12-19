/* GEO.Plan — thuật toán của không gian Kế hoạch (Quick Plan).
   Theo PLAN-DESIGN.md bản 2.3. Chỉ có hàm thuần: không đọc/ghi kho, không giao diện.
   Mỗi giá trị số: { v, src } với src = fact | input | ref | calc | none.
   Kết quả tính: { v, src: "calc", basis, missing: [...] }
   basis = verified | assumed | reference | missing (lấy mức yếu nhất của đầu vào). */
(function () {
  "use strict";
  var G = (window.GEO = window.GEO || {});

  /* ---------- 2.1 Nguồn và mức căn cứ ---------- */
  var RANK = { verified: 0, assumed: 1, reference: 2, missing: 3 };
  var FROM_SRC = { fact: "verified", input: "assumed", ref: "reference", none: "missing" };

  function V(v, src) { return { v: v, src: src || "input" }; }
  function ok(x) { return !!x && x.src !== "none" && typeof x.v === "number" && isFinite(x.v) && (x.src !== "calc" || x.basis !== "missing"); }
  function basisOf(x) {
    if (!x || x.src === "none" || typeof x.v !== "number" || !isFinite(x.v)) return "missing";
    if (x.src === "calc") return x.basis || "missing";
    return FROM_SRC[x.src] || "missing";
  }
  function weakest(list) {
    var b = "verified";
    list.forEach(function (x) { var k = basisOf(x); if (RANK[k] > RANK[b]) b = k; });
    return b;
  }
  /* inputs: { tên: {v,src} }; fn nhận các giá trị số. checks: { tên: hàm hợp lệ } */
  function calc(inputs, fn, checks) {
    var miss = [], bad = [], vals = {}, arr = [];
    Object.keys(inputs).forEach(function (k) {
      var x = inputs[k]; arr.push(x);
      if (!ok(x)) { miss.push(k); return; }
      if (checks && checks[k] && !checks[k](x.v)) { bad.push(k); return; }
      vals[k] = x.v;
    });
    if (miss.length || bad.length) return { v: null, src: "calc", basis: "missing", missing: miss, invalid: bad };
    return { v: fn(vals), src: "calc", basis: weakest(arr), missing: [] };
  }
  var isRate = function (v) { return v > 0 && v <= 1; };
  var isPos = function (v) { return v > 0; };
  var isNonNeg = function (v) { return v >= 0; };

  /* ---------- Ngày ---------- */
  function dn(s) { if (s == null) return null; var p = String(s).slice(0, 10).split("-"); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5); }
  function ds(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }

  /* ---------- 3.1 Bài toán kinh tế ---------- */
  /* Lãi đóng góp mỗi khách trong H tháng. Thiếu chi phí phục vụ → coi = 0, basis assumed. */
  function contribution(p) {
    var serve = ok(p.serve) ? p.serve : V(0, "input"), assumedServe = !ok(p.serve);
    var r = calc({ aov: p.aov, opcH: p.opcH || V(1, "input"), margin: p.margin, serve: serve },
      function (x) { return x.aov * x.opcH * x.margin - x.serve; },
      { aov: isPos, opcH: isPos, margin: isRate, serve: isNonNeg });
    r.serveAssumed = assumedServe;
    if (assumedServe && r.basis === "verified") r.basis = "assumed";
    r.H = p.H || 12;
    return r;
  }
  function cacBreakEven(p) { var r = contribution(p); r.kind = "breakEven"; return r; }
  function cacTarget(p) {
    var be = contribution(p);
    var r = calc({ be: be, keep: p.keep || V(0, "input") }, function (x) { return x.be * (1 - x.keep); }, { keep: function (v) { return v >= 0 && v < 1; } });
    r.H = be.H; r.serveAssumed = be.serveAssumed; return r;
  }
  /* Tổng chi phí thu hút của kỳ: quảng cáo + chi phí chiến dịch + cố định chia theo ngày. */
  function acqCost(p) {
    var days = p.days, md = p.monthDays || 30;
    var parts = { ad: p.ad, campaign: p.campaign || V(0, "input"), fixed: calc({ m: p.fixedMonthly }, function (x) { return x.m * days / md; }, { m: isNonNeg }) };
    var total = calc(parts, function (x) { return x.ad + x.campaign + x.fixed; }, { ad: isNonNeg, campaign: isNonNeg });
    total.parts = { ad: parts.ad && parts.ad.v, campaign: parts.campaign.v, fixed: parts.fixed.v };
    return total;
  }
  function cacActual(p) { /* p: chi phí như acqCost + newCustomers */
    var cost = acqCost(p);
    var r = calc({ cost: cost, n: p.newCustomers }, function (x) { return x.cost / x.n; }, { n: isPos });
    r.parts = cost.parts; return r;
  }
  function cacChannel(p) { /* không phân bổ chi phí cố định xuống kênh */
    return calc({ ad: p.ad, campaign: p.campaign || V(0, "input"), n: p.newCustomers }, function (x) { return (x.ad + x.campaign) / x.n; }, { n: isPos, ad: isNonNeg });
  }
  function roi(p) { /* p.contrib: lãi đóng góp của khách mới trong H; p.cost; p.monthsObserved */
    var r = calc({ c: p.contrib, cost: p.cost }, function (x) { return (x.c - x.cost) / x.cost; }, { cost: isPos });
    r.provisional = p.monthsObserved != null && p.monthsObserved < (p.H || 12);
    return r;
  }

  /* Khách mới theo mã khách; cần đủ lịch sử để xác minh đơn đầu tiên. */
  function customers(orders, o) {
    var from = dn(o.from), to = dn(o.to), hist = o.historyStart ? dn(o.historyStart) : null, look = o.lookbackDays == null ? 365 : o.lookbackDays;
    var histOk = hist != null && hist <= from - look, byC = {}, noCode = 0, inPeriod = 0;
    orders.forEach(function (x) {
      var d = dn(x.date);
      if (d >= from && d <= to) inPeriod++;
      if (!x.cust) { if (d >= from && d <= to) noCode++; return; }
      var c = byC[x.cust] || (byC[x.cust] = { first: d, marked: false, n: 0 });
      if (d < c.first) c.first = d;
      if (x.markedNew) c.marked = true;
      if (d >= from && d <= to) c.n++;
    });
    var nNew = 0, unknown = 0, newOrders = 0;
    Object.keys(byC).forEach(function (k) {
      var c = byC[k];
      if (c.first < from || c.first > to) return;
      if (histOk || c.marked) { nNew++; newOrders += c.n; } else unknown++;
    });
    return { newCustomers: nNew, unknown: unknown, noCode: noCode, orders: inPeriod,
      opc: nNew ? newOrders / nNew : null, historyOk: histOk };
  }

  /* Tỷ lệ chốt có chống đếm trùng: một khách nhiều lead → chỉ lead sớm nhất (trước hoặc bằng ngày đơn đầu) là won. */
  function closeRate(leads, orders) {
    var first = {};
    orders.forEach(function (x) { if (!x.cust) return; var d = dn(x.date); if (first[x.cust] == null || d < first[x.cust]) first[x.cust] = d; });
    var byC = {}, out = [];
    leads.forEach(function (l) { if (l.cust) (byC[l.cust] = byC[l.cust] || []).push(l); else out.push({ id: l.id, channel: l.channel, state: "open" }); });
    Object.keys(byC).forEach(function (c) {
      var ls = byC[c].slice().sort(function (a, b) { return dn(a.date) - dn(b.date); }), f = first[c];
      var keep = f == null ? ls[0] : ls.filter(function (l) { return dn(l.date) <= f; })[0];
      ls.forEach(function (l) { out.push({ id: l.id, channel: l.channel, state: l === keep ? (f == null ? "open" : "won") : "duplicate" }); });
    });
    var base = out.filter(function (x) { return x.state !== "duplicate"; }), won = base.filter(function (x) { return x.state === "won"; });
    var by = {};
    base.forEach(function (x) { var b = by[x.channel || "?"] = by[x.channel || "?"] || { base: 0, won: 0 }; b.base++; if (x.state === "won") b.won++; });
    return { won: won.length, base: base.length, rate: base.length ? won.length / base.length : null, leads: out, byChannel: by };
  }

  /* ---------- LeadWeek (nhóm tuần tạo lead) ---------- */
  var LW_ST = ["new", "qualified", "won", "lost"];
  function leadWeekValidate(row) {
    var e = [];
    if (!row || !row.week) e.push("week");
    if (!row || !row.channel) e.push("channel");
    if (!row || !row.counts || !LW_ST.some(function (s) { return row.counts[s] != null; })) e.push("status");
    else LW_ST.forEach(function (s) { var v = row.counts[s]; if (v != null && !(v >= 0)) e.push("count:" + s); });
    return e;
  }
  function leadWeekUpsert(rows, row) { /* sửa dòng của tuần tạo, không thêm dòng mới */
    if (leadWeekValidate(row).length) return { rows: rows, errors: leadWeekValidate(row) };
    var hit = false, next = rows.map(function (r) { if (r.week === row.week && r.channel === row.channel) { hit = true; return row; } return r; });
    if (!hit) next.push(row);
    return { rows: next, errors: [] };
  }
  function leadWeekTotals(rows, individualWeeks) {
    var t = { leads: 0, won: 0, byChannel: {}, conflicts: [] }, iw = individualWeeks || [];
    rows.forEach(function (r) {
      if (iw.indexOf(r.week) >= 0) { t.conflicts.push(r.week); return; }
      var n = LW_ST.reduce(function (s, k) { return s + (r.counts[k] || 0); }, 0), w = r.counts.won || 0;
      t.leads += n; t.won += w;
      var b = t.byChannel[r.channel] = t.byChannel[r.channel] || { leads: 0, won: 0 }; b.leads += n; b.won += w;
    });
    return t;
  }

  /* ---------- 3.2 Máy tính ngược ---------- */
  var FLOW = { revenue: ["orders", "customers", "leads"], orders: ["customers", "leads"], customers: ["leads"], leads: [] };
  function reverse(obj, inp, opts) {
    opts = opts || {};
    var res = { type: obj.type, steps: {}, channels: [], checks: [], warnings: [], stoppedAt: null };
    if (!FLOW[obj.type]) { res.warnings.push("badType"); return res; }
    if (obj.horizonH) res.horizonH = obj.horizonH; /* mục tiêu là doanh thu của nhóm khách mới trong H tháng; inp.opc phải là số đơn H tháng */
    var cur = calc({ target: obj.target }, function (x) { return x.target; }, { target: isPos });
    res.steps[obj.type] = cur;
    var need = { orders: ["aov", isPos], customers: ["opc", isPos], leads: ["close", isRate] };
    for (var i = 0; i < FLOW[obj.type].length; i++) {
      var step = FLOW[obj.type][i], k = need[step][0], src = inp[k] || (k === "opc" ? V(1, "input") : null), chk = {};
      chk[k] = need[step][1];
      var nx = calc({ prev: cur, f: src }, function (x) { return Math.ceil(x.prev / x.f - 1e-9); }, { f: need[step][1] });
      if (nx.basis === "missing") {
        nx.missing = nx.missing.map(function (m) { return m === "f" ? k : "prev"; });
        nx.invalid = (nx.invalid || []).map(function () { return k; });
        res.steps[step] = nx; res.stoppedAt = FLOW[obj.type][i - 1] || obj.type; break;
      }
      if (k === "opc" && !inp.opc) res.warnings.push("opcAssumed");
      res.steps[step] = cur = nx;
    }
    var leads = res.steps.leads;
    if (!leads || leads.basis === "missing") return res;

    var chs = (inp.channels || []).filter(function (c) { return c.on !== false; });
    var shareSum = 0, shareAll = true;
    chs.forEach(function (c) { if (ok(c.share)) shareSum += c.share.v; else shareAll = false; });
    if (chs.length && shareAll && Math.abs(shareSum - 1) > 1e-6) res.warnings.push("shareSum");
    var adTotal = 0, adOk = true, hasPaid = false;
    chs.forEach(function (c) {
      var L = calc({ leads: leads, share: c.share }, function (x) { return Math.ceil(x.leads * x.share - 1e-9); }, { share: function (v) { return v >= 0 && v <= 1; } });
      var row = { id: c.id, leads: L, sessions: null, adBudget: null, notes: [] };
      if (c.web) {
        if (ok(c.cvr)) row.sessions = calc({ l: L, cvr: c.cvr }, function (x) { return Math.ceil(x.l / x.cvr - 1e-9); }, { cvr: isRate });
        else row.notes.push("noCvr");
      }
      if (c.paid) {
        hasPaid = true;
        if (ok(c.cpl)) { row.adBudget = calc({ l: L, cpl: c.cpl }, function (x) { return x.l * x.cpl; }, { cpl: isPos }); row.adBudget.kind = "adBudget"; }
        else row.notes.push("noCpl");
        if (row.adBudget && row.adBudget.basis !== "missing") adTotal += row.adBudget.v; else adOk = false;
      }
      res.channels.push(row);
    });
    res.adBudgetTotal = hasPaid && adOk ? adTotal : null;

    /* Kiểm tra khả thi */
    if (!hasPaid) res.checks.push({ id: "budget", state: "na" });
    else if (!adOk || !ok(inp.adCap)) res.checks.push({ id: "budget", state: "unknown", missing: !adOk ? ["cpl"] : ["adCap"] });
    else res.checks.push({ id: "budget", state: adTotal > inp.adCap.v ? "fail" : "ok", need: adTotal, cap: inp.adCap.v });

    var cust = res.steps.customers;
    var tgt = inp.econ ? cacTarget(inp.econ) : null, be = inp.econ ? cacBreakEven(inp.econ) : null;
    var plannedCost = hasPaid && adOk && ok(inp.otherCost || V(0)) && ok(inp.fixedCost) ? adTotal + (inp.otherCost ? inp.otherCost.v : 0) + inp.fixedCost.v : null;
    if (!cust || !ok(cust) || !tgt || !ok(tgt) || plannedCost == null) res.checks.push({ id: "profit", state: "unknown" });
    else {
      var cac = plannedCost / cust.v;
      res.checks.push({ id: "profit", state: cac > be.v ? "loss" : cac > tgt.v ? "fail" : "ok", cac: cac, target: tgt.v, breakEven: be.v });
    }
    var f = opts.trafficFactor || 3;
    res.channels.forEach(function (row) {
      var c = chs.filter(function (x) { return x.id === row.id; })[0];
      if (!c.web) return;
      if (!row.sessions || !ok(row.sessions) || !ok(c.sessionsNow)) res.checks.push({ id: "traffic", channel: c.id, state: "unknown" });
      else res.checks.push({ id: "traffic", channel: c.id, state: row.sessions.v > c.sessionsNow.v * f ? "fail" : "ok", need: row.sessions.v, now: c.sessionsNow.v });
    });
    if (inp.sample && ((inp.sample.leads != null && inp.sample.leads < 30) || (inp.sample.customers != null && inp.sample.customers < 10))) res.warnings.push("smallSample");
    return res;
  }

  /* ---------- 3.3 Ba kịch bản ---------- */
  var DEF_F = { cvr: [0.8, 1, 1.2], close: [0.8, 1, 1.2], cpl: [1.25, 1, 0.8], aov: [1, 1, 1], opc: [1, 1, 1] };
  function scale(x, f) { return ok(x) ? Object.assign({}, x, { v: x.v * f }) : x; }
  function scenarios(obj, inp, factors, opts) {
    var F = Object.assign({}, DEF_F, factors || {}), out = { warnings: [] };
    var up = ["cvr", "close", "aov", "opc"];
    var unordered = up.some(function (k) { return !(F[k][0] <= F[k][1] && F[k][1] <= F[k][2]); }) || !(F.cpl[0] >= F.cpl[1] && F.cpl[1] >= F.cpl[2]);
    if (unordered) out.warnings.push("unordered");
    ["low", "base", "high"].forEach(function (lv, i) {
      var p = Object.assign({}, inp, {
        aov: scale(inp.aov, F.aov[i]), opc: inp.opc ? scale(inp.opc, F.opc[i]) : inp.opc, close: scale(inp.close, F.close[i]),
        channels: (inp.channels || []).map(function (c) { return Object.assign({}, c, { cvr: scale(c.cvr, F.cvr[i]), cpl: scale(c.cpl, F.cpl[i]) }); })
      });
      out[lv] = reverse(obj, p, opts);
    });
    return out;
  }

  /* ---------- 4. Trạng thái KPI ---------- */
  var TH = { on: 0.9, risk: 0.7 };
  function kpiStatus(k, ctx) {
    ctx = ctx || {};
    var R = function (st, why, extra) { return Object.assign({ status: st, why: why || null }, extra || {}); };
    if (!k.actual || !ok(k.actual)) return R("unverified", "noData");
    if (k.sources && k.sources.length > 1) {
      var ns = k.sources.map(dn);
      if (Math.max.apply(null, ns) - Math.min.apply(null, ns) > 7) return R("unverified", "unsynced");
    }
    var at = k.sources && k.sources.length ? Math.min.apply(null, k.sources.map(dn)) : dn(k.actual.at);
    var start = dn(k.start), end = dn(k.end), today = ctx.today ? dn(ctx.today) : at;
    if (k.measureDays && today - at > 2 * k.measureDays) return R("unverified", "stale");
    var ev = { evalDate: ds(at) };
    if (at - start < 14) return R("running", "early", ev);
    var mode = k.mode || "linear", B = ok(k.base) ? k.base.v : null, T = k.target.v, A = k.actual.v, E;
    if (mode === "end") { if (at < end) return R("running", "midPeriod", ev); E = T; }
    else if (mode === "milestone") {
      var ms = (k.milestones || []).filter(function (m) { return dn(m.date) <= at; }).sort(function (a, b) { return dn(b.date) - dn(a.date); })[0];
      if (!ms) return R("running", "noMilestone", ev);
      E = ms.target;
    } else {
      var fr = Math.min(1, Math.max(0, (at - start) / (end - start)));
      E = B != null ? B + (T - B) * fr : T * fr;
    }
    ev.expected = E;
    var down = k.dir === "down", r;
    function grade(x) { return x >= TH.on ? "on" : x >= TH.risk ? "risk" : "off"; }
    if (down && T === 0 && (B == null || B === 0)) {
      if (A === 0) return R("on", "zeroTarget", ev);
      if (k.tol != null && A <= k.tol) return R("risk", "zeroTarget", ev);
      return R("off", "zeroTarget", ev);
    }
    if (B != null && E !== B) r = (A - B) / (E - B);
    else if (B != null) {
      if (!(B > 0)) return R("unverified", "zeroDenominator", ev);
      var worse = down ? (A - B) / B : (B - A) / B;
      return R(worse <= 0.05 ? "on" : worse <= 0.15 ? "risk" : "off", "hold", ev);
    } else if (!down) { if (!(E > 0)) return R("unverified", "zeroDenominator", ev); r = A / E; }
    else { if (A === 0) return R("on", null, ev); r = E / A; }
    ev.ratio = r;
    return R(grade(r), null, ev);
  }

  /* Phụ thuộc: đổi một nút → nút đã duyệt gắn stale (giữ số, kèm đề xuất); nút nháp tính lại. */
  function propagate(nodes, changedId, recompute) {
    var map = {}, out = nodes.map(function (n) { var c = Object.assign({}, n); map[c.id] = c; return c; });
    var seen = {}, queue = [changedId];
    while (queue.length) {
      var id = queue.shift();
      out.forEach(function (n) {
        if (seen[n.id] || (n.deps || []).indexOf(id) < 0) return;
        seen[n.id] = true;
        var nv = recompute ? recompute(n, map) : n.value;
        if (n.approved) { n.stale = true; n.proposed = nv; } else { n.value = nv; n.stale = false; }
        queue.push(n.id);
      });
    }
    return out;
  }

  /* ---------- 5. Đo nội dung ---------- */
  function contentWindow(c, ctx) {
    var pub = dn(c.published), today = dn(ctx.today), lag = ctx.lag == null ? 3 : ctx.lag;
    if (!c.firstImp) return { state: today - pub >= 28 ? "not_seen" : "waiting" };
    var ps = Math.max(pub + 14, dn(c.firstImp) + 14), pe = ps + 27, ready = pe + lag;
    return { state: today >= ready ? "ready" : "waiting", postStart: ds(ps), postEnd: ds(pe), readyOn: ds(ready),
      preStart: c.type === "update" ? ds(pub - 28) : null, preEnd: c.type === "update" ? ds(pub - 1) : null };
  }
  function contentCompare(c, before, after, site) {
    var r = { kind: c.type, labels: [], after: after };
    var small = c.type === "new" ? (after.imp || 0) < 100 : (after.imp || 0) < 100 && (!before || (before.imp || 0) < 100);
    if (small) { r.labels.push("insufficient"); return r; }
    if (site && Math.abs(site.clickChange) >= 0.3) r.labels.push("siteWide");
    var hasKe = after.ke != null && (c.type === "new" || (before && before.ke != null));
    if (!hasKe) r.labels.push("noConvData");
    if (c.type === "update" && before) {
      r.before = before;
      r.clickChange = before.clicks ? (after.clicks - before.clicks) / before.clicks : null;
      if (hasKe && after.clicks > before.clicks && after.ke <= before.ke) r.labels.push("trafficNoConv");
    }
    return r;
  }
  function words(s) { return String(s || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean); }
  function titleSim(a, b) {
    var A = words(a), B = words(b); if (!A.length || !B.length) return 0;
    var sb = {}; B.forEach(function (w) { sb[w] = (sb[w] || 0) + 1; });
    var hit = 0; A.forEach(function (w) { if (sb[w]) { hit++; sb[w]--; } });
    return 2 * hit / (A.length + B.length);
  }
  function suggestMerge(orig, dest) { /* không bao giờ tự gộp; chỉ gợi ý */
    var s = titleSim(orig.title, dest.title);
    return { suggest: orig.redirectStatus === 301 && orig.redirectTo === dest.url && s > 0.8, similarity: s, autoMerge: false };
  }

  /* ---------- 6. Rà soát tuần ---------- */
  function dataQuality(d) {
    var w = [];
    if (d.ke && d.sessions && (d.ke.cur === 0 || d.ke.cur < d.ke.prev * 0.5) && d.ke.prev > 0 && d.sessions.cur >= d.sessions.prev * 0.9) w.push("tracking");
    if (d.ga4Org && d.gscClicks && d.ga4Org.prev && d.gscClicks.prev && d.gscClicks.cur) {
      var r0 = d.ga4Org.prev / d.gscClicks.prev, r1 = d.ga4Org.cur / d.gscClicks.cur;
      if (Math.abs(r1 - r0) / r0 > 0.4) w.push("ga4Setup");
    }
    if (d.sourceAges && d.sourceAges.some(function (a) { return a > 14; })) w.push("staleSource");
    return w;
  }
  function comparable(a, b) {
    var why = [];
    if (a.channel !== b.channel) why.push("channel");
    if (a.from !== b.from || a.to !== b.to) why.push("period");
    if ((a.scope || b.scope) && a.scope !== b.scope && a.metric !== "sessions" && b.metric !== "sessions") why.push("scope");
    if (b.metric === "leads" && !b.scope) why.push("scope");
    return why;
  }
  function bottleneck(x, dq) {
    var s = x.sessions, l = x.leads;
    if (s && l && s.status === "on" && (l.status === "off" || l.status === "risk")) {
      var why = comparable(s, l);
      if (why.length) return { id: "funnel", state: "notComparable", why: why };
      if ((dq || []).indexOf("tracking") >= 0) return { id: "funnel", state: "deferred", why: ["tracking"] };
      return { id: "funnel", state: "suggest", tip: "conversion" };
    }
    if (x.impressions && x.impressions.status === "off") {
      if (x.siteAgeMonths != null && x.siteAgeMonths < 6) return { id: "impressions", state: "insufficient", why: ["newSite"] };
      if (x.siteChange != null && Math.abs(x.siteChange) > 0.3) return { id: "impressions", state: "insufficient", why: ["siteWide"] };
      if (x.siteAgeMonths == null) return { id: "impressions", state: "insufficient", why: ["noHistory"] };
      return { id: "impressions", state: "suggest", tip: "decay" };
    }
    return null;
  }

  G.Plan = {
    V: V, basisOf: basisOf, weakest: weakest, calc: calc,
    contribution: contribution, cacBreakEven: cacBreakEven, cacTarget: cacTarget, acqCost: acqCost, cacActual: cacActual, cacChannel: cacChannel, roi: roi,
    customers: customers, closeRate: closeRate,
    leadWeekValidate: leadWeekValidate, leadWeekUpsert: leadWeekUpsert, leadWeekTotals: leadWeekTotals,
    reverse: reverse, scenarios: scenarios, DEFAULT_FACTORS: DEF_F,
    kpiStatus: kpiStatus, propagate: propagate,
    contentWindow: contentWindow, contentCompare: contentCompare, titleSim: titleSim, suggestMerge: suggestMerge,
    dataQuality: dataQuality, comparable: comparable, bottleneck: bottleneck
  };
})();
