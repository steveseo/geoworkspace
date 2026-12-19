/* 19/12/2026: Diagnostic Engine giai đoạn 3 (docs/DIAGNOSTIC-ENGINE.md mục 3, 5). Hàm thuần, gắn vào GEO.Algo.
   Nguyên tắc: thiếu dữ liệu không thành 0; mỗi nhận định có Vì sao (evidence), Giới hạn (limits), Điều chưa xác minh (unverified).
   component (#2, #3 site, #4) cộng được với nhau; lens (#3 nhóm, #5–#9) không cộng; context (#1, sự kiện, ổn định) không có impact w28. */
(function (G) {
  "use strict";
  var A = G.Algo;
  var DXC = { pos: 1, ctr: 0.15, seas: 0.10, grp: 0.15, trk: 0.25, conv: 0.20, stable: 0.10, share: 0.10, crawlAge: 30 };
  function cfgOf(c) { return Object.assign({}, DXC, c || {}); }
  function rat(n, d) {
    if (n == null || d == null || !isFinite(n) || !isFinite(d)) return { v: null, state: "not_comparable" };
    if (d === 0) return { v: null, state: "undefined_ratio" };
    return { v: n / d, state: "ok" };
  }
  function band(p) { p = +p; return !(p > 0) ? null : p <= 3 ? "1-3" : p <= 10 ? "4-10" : p <= 20 ? "11-20" : ">20"; }
  function pc(v) { return v == null ? "—" : String(Math.round(v * 1000) / 10).replace(".", ",").replace("-", "−") + "%"; }
  function nf(v) { return v == null ? "—" : (v < 0 && Math.round(v) !== 0 ? "−" : "") + Math.abs(Math.round(v)).toLocaleString("vi-VN"); }
  /* mức trần theo coverage (2.4) */
  function dxCap(cov) {
    var v = cov == null ? null : typeof cov === "number" ? cov : cov.v;
    if (v == null) return { max: "none", conf: null, v: null };
    if (v >= 0.7) return { max: "suspected", conf: "ro", v: v };
    if (v >= 0.5) return { max: "suspected", conf: "cothe", v: v };
    return { max: "unverified", conf: null, v: v };
  }
  function F(o) {
    return Object.assign({ rule: null, kind: "lens", reason: null, period: "w28", scope: "site", status: "detected", impact: null, unit: "clicks", share: null, confidence: null, title: "", finding: "", evidence: [], hypothesis: "", limits: [], unverified: [], checks: [] }, o);
  }
  function applyCap(f, cap) {
    if (!f || !cap) return f;
    if (cap.max === "none" || cap.max === "unverified") {
      if (f.status === "suspected") { f.status = "unverified"; f.unverified.push(cap.v == null ? "Không có số liệu coverage (tổng clicks bằng 0)" : "Truy vấn công bố chỉ chiếm " + pc(cap.v) + " clicks"); }
    } else if (cap.conf === "cothe" && f.confidence === "ro") f.confidence = "cothe";
    if (f.status !== "suspected") f.confidence = null;
    if (cap.v != null && f.status === "suspected" && !f.limits.some(function (l) { return /truy vấn công bố/.test(l); })) f.limits.push("Dựa trên truy vấn công bố, chiếm " + pc(cap.v) + " clicks");
    return f;
  }

  /* ---------- ghép 2 kỳ theo khóa; vị trí gộp theo trọng số hiển thị ---------- */
  function qPairs(now, prev, kf) {
    kf = kf || function (r) { return r.k; };
    var M = {}, order = [], allI = 0;
    var add = function (rows, f) {
      (rows || []).forEach(function (r) {
        var k = kf(r); if (k == null) return;
        var x = M[k]; if (!x) { x = M[k] = { k: k, c0: 0, i0: 0, w0: 0, s0: 0, n0: 0, c1: 0, i1: 0, w1: 0, s1: 0, n1: 0, r: r }; order.push(k); }
        var i = +r.i || 0, p = +r.p || 0; x["c" + f] += +r.c || 0; x["i" + f] += i; x["w" + f] += p * i; x["s" + f] += p; x["n" + f]++; allI += i;
      });
    };
    add(prev, 0); add(now, 1);
    var pairs = [], nowOnly = { c: 0, i: 0, n: 0 }, prevOnly = { c: 0, i: 0, n: 0 };
    order.forEach(function (k) {
      var x = M[k];
      x.p0 = x.n0 ? (x.i0 ? x.w0 / x.i0 : x.s0 / x.n0) : null; x.p1 = x.n1 ? (x.i1 ? x.w1 / x.i1 : x.s1 / x.n1) : null;
      if (x.n0 && x.n1) pairs.push(x);
      else if (x.n1) { nowOnly.c += x.c1; nowOnly.i += x.i1; nowOnly.n++; }
      else { prevOnly.c += x.c0; prevOnly.i += x.i0; prevOnly.n++; }
    });
    return { pairs: pairs, nowOnly: nowOnly, prevOnly: prevOnly, allI: allI };
  }
  /* posMatched (5.3): Δ = Σ (p₁ − p₀) × w ÷ Σ w, w = (i₀ + i₁) ÷ 2; dương là tụt hạng */
  function posOf(pairs, allI) {
    var sw = 0, sd = 0, mi = 0;
    pairs.forEach(function (p) { var w = (p.i0 + p.i1) / 2; sw += w; sd += (p.p1 - p.p0) * w; mi += p.i0 + p.i1; });
    var r = rat(sd, sw);
    return { v: r.v, state: r.state, impShare: rat(mi, allI).v, n: pairs.length };
  }
  function posMatched(now, prev, opt) {
    opt = opt || {};
    var flt = opt.filter || function () { return true; };
    var Q = qPairs((now || []).filter(flt), (prev || []).filter(flt), opt.key);
    return posOf(Q.pairs, Q.allI);
  }
  /* ctrExpected (5.4): CTR theo khoảng vị trí × thương hiệu lấy từ kỳ trước; CTRe = Σ (I₁ ô × CTR₀ ô) ÷ I₁ */
  function ctrTable(rows, seg) {
    var T = {}, S = {};
    rows.forEach(function (r) { var b = band(r.p), s = seg(r), k = b + "|" + s; if (!b) return; (T[k] = T[k] || { c: 0, i: 0 }); T[k].c += r.c; T[k].i += r.i; (S[s] = S[s] || { c: 0, i: 0 }); S[s].c += r.c; S[s].i += r.i; });
    var ctr = function (b, s) { var t = T[b + "|" + s]; if (t && t.i) return { v: t.c / t.i, fb: false }; var z = S[s]; return { v: z && z.i ? z.c / z.i : null, fb: true }; };
    return ctr;
  }
  function ctrExpected(prev, now, brandFn) {
    var seg = brandFn || function () { return "all"; }, ctr = ctrTable((prev || []).map(function (r) { return { p: r.p, c: +r.c || 0, i: +r.i || 0, k: r.k }; }), seg);
    var I = 0, E = 0, fb = false;
    (now || []).forEach(function (r) { var i = +r.i || 0, x = ctr(band(r.p), seg(r)); if (x.v == null) return; if (x.fb) fb = true; I += i; E += i * x.v; });
    var v = rat(E, I);
    return { v: v.v, state: v.state, exp: E, limits: fb ? ["Ô không có dữ liệu kỳ trước dùng CTR chung của phân đoạn"] : [] };
  }
  function ctrDev(actual, exp) { return rat(actual - exp, exp); }

  /* clkDecomp (5.2): trên cặp truy vấn có ở cả 2 kỳ; ô = khoảng vị trí hiện tại × thương hiệu */
  function clkDecomp(pairs, brandFn) {
    var seg = brandFn || function () { return "all"; };
    var ctr = ctrTable(pairs.map(function (p) { return { p: p.p0, c: p.c0, i: p.i0, k: p.k }; }), seg);
    var C = {}, keys = [], fb = false;
    pairs.forEach(function (p) {
      var b = band(p.p1) || band(p.p0) || ">20", s = seg(p), k = b + "|" + s, c = C[k];
      if (!c) { c = C[k] = { band: b, seg: s, I0: 0, C0: 0, I1: 0, C1: 0, sw: 0, sd: 0 }; keys.push(k); }
      c.I0 += p.i0; c.C0 += p.c0; c.I1 += p.i1; c.C1 += p.c1; var w = (p.i0 + p.i1) / 2; c.sw += w; c.sd += (p.p1 - p.p0) * w;
    });
    var segCtr = {}; pairs.forEach(function (p) { var s = seg(p), z = segCtr[s] || (segCtr[s] = { c: 0, i: 0 }); z.c += p.c0; z.i += p.i0; });
    var out = { vis: 0, pos: 0, ctr: 0, dCq: 0, gComp: 0, cells: [], limits: [] };
    keys.forEach(function (k) {
      var c = C[k], z = segCtr[c.seg], sc = z && z.i ? z.c / z.i : 0;
      var c0 = c.I0 ? c.C0 / c.I0 : (fb = true, sc), e = ctr(c.band, c.seg); if (e.fb) fb = true; var ce = e.v == null ? c0 : e.v;
      var vis = (c.I1 - c.I0) * c0, pos = c.I1 * (ce - c0), ct = c.C1 - c.I1 * ce;
      if (!c.I0) vis = c.C1 - c.C0 - pos - ct; /* I₀ = 0: giữ đúng tổng C₁ − C₀ */
      out.cells.push({ band: c.band, seg: c.seg, I0: c.I0, C0: c.C0, I1: c.I1, C1: c.C1, vis: vis, pos: pos, ctr: ct, ctre: ce, dev: rat(c.C1 - c.I1 * ce, c.I1 * ce), dpos: rat(c.sd, c.sw).v });
      out.vis += vis; out.pos += pos; out.ctr += ct; out.dCq += c.C1 - c.C0; out.gComp += Math.abs(vis) + Math.abs(pos) + Math.abs(ct);
    });
    if (fb) out.limits.push("Ô không có dữ liệu kỳ trước dùng CTR chung của phân đoạn");
    return out;
  }

  /* phần chưa giải thích, mẫu số D (3.4) */
  function dxResid(o) {
    var churn = o.churn || 0, hidden = o.hidden != null ? o.hidden : (o.dC - o.dCq - churn);
    var uq = o.uq != null ? o.uq : o.dCq - (o.comps || []).filter(function (c) { return c.status === "suspected" && c.kind === "component"; }).reduce(function (s, c) { return s + (c.impact || 0); }, 0);
    var D = Math.max(Math.abs(o.dC || 0), (o.gComp || 0) + Math.abs(churn) + Math.abs(hidden));
    if (!D) return { hidden: hidden, uq: uq, churn: churn, D: { v: null, state: "undefined_ratio" }, ratio: null, r10: false, gross: false };
    var ratio = (Math.abs(uq) + Math.abs(churn) + Math.abs(hidden)) / D;
    return { hidden: hidden, uq: uq, churn: churn, D: { v: D, state: "ok" }, ratio: ratio, r10: ratio > 0.5, gross: D !== Math.abs(o.dC || 0) };
  }
  /* ổn định và dịch chuyển giữa nhóm (3.6) */
  function dxStable(o) {
    var Np = Math.max(50, 0.05 * (o.prevPage || 0)), Nq = Math.max(50, 0.05 * (o.prevProp || 0));
    var stable = !!o.ok && o.gSite < Np && Math.abs(o.dC) < Nq;
    return { stable: stable, shift: !stable && o.gSite > 0 && Math.abs(o.dC) < 0.1 * o.gSite, N: Np };
  }
  function day(s) { return Date.parse(String(s).slice(0, 10) + "T00:00:00Z") / 864e5; }
  function dShift(s, n) { return new Date((day(s) + n) * 864e5).toISOString().slice(0, 10); }
  /* evWindow (6): trung bình/ngày trước 14 ngày, trong, sau 14 ngày */
  function evWindow(series, ev) {
    var avg = function (a, b) { var x = (series || []).filter(function (d) { var k = String(d.k).slice(0, 10); return k >= a && k <= b; }); return x.length ? x.reduce(function (s, d) { return s + (+d.c || 0); }, 0) / x.length : null; };
    return { before: avg(dShift(ev.start, -14), dShift(ev.start, -1)), during: avg(ev.start, ev.end || "9999-12-31"), after: ev.end ? avg(dShift(ev.end, 1), dShift(ev.end, 14)) : null };
  }

  /* ---------- quy tắc ---------- */
  function R1(o, c) {
    c = cfgOf(c);
    if (!o.full) return null;
    var base = { rule: 1, kind: "context", period: "month:" + o.k, scope: "site", title: "Mùa vụ", impact: o.cPrevMonth != null && o.lmom != null ? Math.round(o.cPrevMonth * o.lmom) : null };
    if (!(o.prev >= 30)) return F(Object.assign(base, { status: "unverified", finding: "Mẫu nhỏ: tháng năm trước dưới 30 clicks", unverified: ["Mẫu nhỏ (năm trước " + nf(o.prev) + " clicks)"] }));
    if (o.mom == null || o.lmom == null || !(Math.abs(o.mom - o.lmom) < c.seas)) return null;
    var M = o.monQ, ev = [{ k: "So với tháng trước", v: pc(o.mom), src: "gsc" }, { k: "Năm trước cùng lúc", v: pc(o.lmom), src: "gsc" }];
    if (!M || M.pos == null || M.cov == null || M.cov < 0.5) return F(Object.assign(base, { status: "unverified", finding: "Nhịp giống năm trước, chưa đủ điều kiện xác minh thứ hạng", evidence: ev, unverified: [!M ? "Chưa có truy vấn của đúng tháng này và cùng tháng năm trước" : "Coverage truy vấn tháng " + pc(M.cov) + " (< 50%)"], limits: ["Vị trí trung bình toàn site không dùng để kết luận vì đổi theo cơ cấu truy vấn"] }));
    ev.push({ k: "Δ vị trí truy vấn khớp (tháng)", v: (M.pos >= 0 ? "+" : "") + String(Math.round(M.pos * 10) / 10).replace(".", ",").replace("-", "−"), src: "gsc" });
    if (Math.abs(M.pos) >= c.pos) return F(Object.assign(base, { status: "detected", finding: "Nhịp khác, thứ hạng truy vấn khớp thay đổi", evidence: ev, checks: ["Xem khối 28 ngày để biết nhóm trang / truy vấn nào đổi thứ hạng"] }));
    return F(Object.assign(base, { status: "suspected", confidence: M.cov >= 0.7 ? "ro" : "cothe", finding: "Giống nhịp năm trước", evidence: ev, hypothesis: "Biến động chủ yếu theo mùa vụ", limits: ["Dựa trên truy vấn công bố của tháng (coverage " + pc(M.cov) + "); có thể che biến động giữa các nhóm trang."] }));
  }
  function R2(o, c) {
    c = cfgOf(c);
    if (o.share == null || o.share < c.share) return null;
    var f = F({ rule: 2, kind: "component", title: "Nhu cầu tìm kiếm thay đổi", impact: Math.round(o.impact), share: o.share, evidence: [{ k: "Hiệu ứng hiển thị", v: nf(o.impact) + " clicks", src: "gsc" }, { k: "Δ vị trí truy vấn khớp", v: o.dpos == null ? "—" : String(Math.round(o.dpos * 10) / 10).replace(".", ",").replace("-", "−"), src: "gsc" }], unverified: ["Chưa xác minh bằng dữ liệu thị trường (Google Trends, Keyword Planner)"] });
    if (o.dpos == null || Math.abs(o.dpos) >= c.pos) { f.status = "detected"; f.finding = "Hiển thị thay đổi nhưng thứ hạng cũng đổi; không tách được nhu cầu"; return f; }
    f.status = "suspected"; f.confidence = "cothe"; f.finding = "Có thể do nhu cầu tìm kiếm thay đổi"; f.hypothesis = "Số lượt tìm kiếm của các truy vấn thay đổi trong khi thứ hạng giữ";
    return applyCap(f, dxCap(o.cov));
  }
  function R3(o, c) {
    c = cfgOf(c);
    if (o.share == null || o.share < c.share) return null;
    var P = o.posM || {}, f = F({ rule: 3, kind: "component", title: "Cơ cấu vị trí / thứ hạng", impact: Math.round(o.impact), share: o.share, evidence: [{ k: "Hiệu ứng cơ cấu vị trí", v: nf(o.impact) + " clicks", src: "gsc" }, { k: "Δ vị trí truy vấn khớp", v: P.v == null ? "—" : String(Math.round(P.v * 10) / 10).replace(".", ",").replace("-", "−"), src: "gsc" }, { k: "Tỷ lệ hiển thị của truy vấn khớp", v: pc(P.impShare), src: "gsc" }], checks: ["Xem 10 truy vấn tụt nhiều nhất theo ảnh hưởng", "Đối chiếu đối thủ và sự kiện (chỉ “trùng thời điểm”)"] });
    if (P.impShare == null || P.impShare < 0.5 || o.cov == null || o.cov < 0.5) { f.status = "unverified"; f.finding = "Cơ cấu vị trí thay đổi, chưa đủ dữ liệu khớp để xác minh"; f.unverified.push(P.impShare != null && P.impShare < 0.5 ? "Truy vấn khớp chỉ chiếm " + pc(P.impShare) + " hiển thị" : "Coverage truy vấn thấp"); return f; }
    var same = P.v != null && Math.abs(P.v) >= c.pos && (o.impact < 0 ? P.v > 0 : P.v < 0);
    if (same) { f.status = "suspected"; f.finding = "Thứ hạng thay đổi"; f.hypothesis = "Thứ hạng truy vấn khớp " + (P.v > 0 ? "giảm" : "tăng") + " " + String(Math.abs(Math.round(P.v * 10) / 10)).replace(".", ",") + " bậc"; f.confidence = o.dImp != null && (o.impact < 0 ? o.dImp < 0 : o.dImp > 0) ? "ro" : "cothe"; f.limits.push("Trùng thời điểm, không chứng minh nhân quả"); return applyCap(f, dxCap(o.cov)); }
    f.status = "detected"; f.finding = "Cơ cấu hiển thị giữa các khoảng vị trí thay đổi" + (o.topBand ? " (nhiều nhất ở vị trí " + o.topBand + ")" : ""); return f;
  }
  function R3g(o, c) {
    c = cfgOf(c);
    if (!o.pq) return [];
    if (o.truncated) return [F({ rule: 3, kind: "lens", scope: "group", status: "unverified", title: "Thứ hạng theo nhóm trang", finding: "Không đánh giá thứ hạng theo nhóm trang", unverified: ["Dữ liệu trang × truy vấn bị cắt"] })];
    return (o.groups || []).filter(function (g) { return g.dpos != null && Math.abs(g.dpos) >= c.pos && g.share != null && g.share >= c.share && (g.impact < 0 ? g.dpos > 0 : g.dpos < 0); }).map(function (g) {
      return F({ rule: 3, kind: "lens", scope: "group:" + g.g, status: "suspected", confidence: "cothe", title: "Thứ hạng nhóm " + g.g, impact: g.impact, share: g.share, finding: "Thứ hạng nhóm " + g.g + (g.dpos > 0 ? " giảm " : " tăng ") + String(Math.abs(Math.round(g.dpos * 10) / 10)).replace(".", ",") + " bậc", evidence: [{ k: "Δ vị trí cặp trang × truy vấn khớp", v: String(Math.round(g.dpos * 10) / 10).replace(".", ",").replace("-", "−"), src: "gsc" }, { k: "Δ clicks nhóm", v: nf(g.impact), src: "gsc" }], limits: ["Góc nhìn: có thể trùng với các nhận định khác"] });
    });
  }
  function R4(cells, cov, c) {
    c = cfgOf(c);
    return (cells || []).filter(function (x) { return x.I0 >= 500 && x.dev && x.dev.v != null && Math.abs(x.dev.v) >= c.ctr && x.dpos != null && Math.abs(x.dpos) < c.pos; }).map(function (x) {
      var nm = "vị trí " + x.band + (x.seg === "brand" ? ", thương hiệu" : x.seg === "nonbrand" ? ", không thương hiệu" : "");
      return applyCap(F({ rule: 4, kind: "component", scope: "pos:" + x.band + (x.seg !== "all" ? ":" + x.seg : ""), status: "suspected", confidence: "cothe", title: "CTR thay đổi khi vị trí giữ", impact: Math.round(x.ctr), finding: "CTR ở " + nm + " " + (x.dev.v < 0 ? "thấp" : "cao") + " hơn kỳ vọng " + pc(Math.abs(x.dev.v)), evidence: [{ k: "CTR thực / kỳ vọng", v: pc(x.I1 ? x.C1 / x.I1 : null) + " / " + pc(x.ctre), src: "gsc" }, { k: "Δ vị trí ô", v: String(Math.round(x.dpos * 10) / 10).replace(".", ",").replace("-", "−"), src: "gsc" }, { k: "Hiển thị kỳ trước", v: nf(x.I0), src: "gsc" }], unverified: ["Chưa xác định do giao diện kết quả (AI Overview, quảng cáo, đoạn trích) hay do tiêu đề / mô tả"], checks: ["Xem trang kết quả của vài truy vấn chính", "Kiểm tra tiêu đề / mô tả có đổi không"] }), dxCap(cov));
    });
  }
  /* nhóm trang cho #5 (chỉ trang observed cả 2 kỳ vào Δ, G_site) */
  function grpOf(k) { var s = String(k).split(/[?#]/)[0].split("/").filter(Boolean); return !s.length ? "Trang chủ" : s.length === 1 ? "Trang cấp 1" : "/" + s[0] + "/"; }
  function dxGroups(pages, home) {
    var P = {}, order = [], mN = pages.meta && pages.meta.now, mP = pages.meta && pages.meta.prev;
    var add = function (rows, f) { (rows || []).forEach(function (r) { var x = A.lpKey(r.k, home); if (x.out || x.invalid) return; var p = P[x.k]; if (!p) { p = P[x.k] = { k: x.k, g: grpOf(x.k), now: 0, prev: 0, hn: false, hp: false }; order.push(x.k); } p[f] += +r.c || 0; p[f === "now" ? "hn" : "hp"] = true; }); };
    add(pages.now, "now"); add(pages.prev, "prev");
    var Gs = {}, gl = [], S = { now: 0, prev: 0 }, trunc = (mN && mN.state === "truncated") || (mP && mP.state === "truncated");
    order.forEach(function (k) {
      var p = P[k], sN = A.valState(mN, p.hn), sP = A.valState(mP, p.hp), g = Gs[p.g];
      if (!g) { g = Gs[p.g] = { g: p.g, now: 0, prev: 0, prevOnly: 0, nowOnly: 0, pages: [] }; gl.push(p.g); }
      if (sN === "observed" && sP === "observed") { g.now += p.now; g.prev += p.prev; S.now += p.now; S.prev += p.prev; g.pages.push({ k: k, now: p.now, prev: p.prev, d: p.now - p.prev }); }
      else if (sP === "observed" && sN === "not_reported") g.prevOnly += p.prev;
      else if (sN === "observed" && sP === "not_reported") g.nowOnly += p.now;
    });
    var gSite = 0, groups = gl.map(function (k) { var g = Gs[k]; g.d = g.now - g.prev; gSite += Math.abs(g.d); g.basePrev = g.prev + g.prevOnly; g.baseNow = g.now + g.nowOnly; g.pages.sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); }); return g; });
    groups.forEach(function (g) { g.share = rat(Math.abs(g.d), gSite).v; });
    return { groups: groups, gSite: gSite, site: S, sitePct: rat(S.now - S.prev, S.prev).v, truncated: !!trunc, pages: P };
  }
  function R5(Gr, c) {
    c = cfgOf(c);
    var out = [];
    Gr.groups.forEach(function (g) {
      if (Math.max(g.baseNow, g.basePrev) < 50) return;
      var base = { rule: 5, kind: "lens", scope: "group:" + g.g, title: "Nhóm trang " + g.g + " lệch so với toàn site", impact: g.d, share: g.share };
      var rP = rat(g.prevOnly, g.basePrev), rN = rat(g.nowOnly, g.baseNow);
      if (rP.state !== "ok" || rN.state !== "ok") { out.push(F(Object.assign(base, { status: "unverified", finding: "Nhóm không đánh giá được", unverified: ["Nhóm không có dữ liệu trang ở kỳ " + (rP.state !== "ok" ? "trước" : "này")] }))); return; }
      var pct = rat(g.d, g.prev).v; if (pct == null || Gr.sitePct == null) return;
      var dev = pct - Gr.sitePct; if (Math.abs(dev) < c.grp || g.share == null || g.share < c.share) return;
      var f = F(Object.assign(base, { status: "suspected", confidence: "cothe", finding: "Nhóm " + g.g + " " + pc(pct) + " so với toàn site " + pc(Gr.sitePct), evidence: [{ k: "Δ clicks nhóm (trang có ở 2 kỳ)", v: nf(g.d), src: "gsc" }].concat(g.pages.slice(0, 3).map(function (p) { return { k: p.k, v: (p.d >= 0 ? "+" : "") + nf(p.d), src: "gsc" }; })), limits: ["Góc nhìn: có thể trùng với các nhận định khác"], checks: ["Xem các trang đóng góp nhiều nhất trong nhóm"] }));
      if (g.prevOnly || g.nowOnly) f.limits.push("Trang chỉ có trong báo cáo 1 kỳ: +" + nf(g.nowOnly) + " (kỳ này) / −" + nf(g.prevOnly) + " (kỳ trước)");
      var hiP = rP.v >= 0.3, hiN = rN.v >= 0.3;
      if (hiP || hiN) { f.status = "unverified"; f.confidence = null; f.unverified.push("Nhiều trang vắng mặt trong báo cáo một kỳ (" + (hiP && hiN ? "cả hai kỳ" : hiP ? "kỳ trước" : "kỳ này") + ")"); }
      else if (Gr.truncated) { f.status = "unverified"; f.confidence = null; f.unverified.push("Dữ liệu trang bị cắt dòng"); }
      out.push(f);
    });
    return out;
  }
  /* #6: phân loại tín hiệu quét; sig = { s, n, to, toSig, hops, loop, same } */
  function techClass(sig, k) {
    if (!sig) return null;
    if (sig.s >= 400) return { t: "bad", why: "trả mã " + sig.s };
    if (sig.n) return { t: "bad", why: "noindex" };
    if (sig.to && sig.to !== k) {
      if (sig.loop || sig.hops > 2) return { t: "bad", why: "chuỗi chuyển hướng dài hoặc vòng lặp" };
      var T = sig.toSig; if (!T) return { t: "need", why: "cần kiểm tra URL đích" };
      if (T.s >= 400 || T.n) return { t: "bad", why: "URL đích lỗi" };
      if (T.out) return { t: "bad", why: "URL đích khác domain dự án" };
      if (sig.to === "/") return { t: "bad", why: "trỏ về trang chủ" };
      if (grpOf(sig.to) !== grpOf(k)) return { t: "bad", why: "trỏ sang trang không liên quan (khác thư mục)" };
      if (sig.same) return { t: "intended", to: sig.to };
      return { t: "need", why: "chưa có lần quét trước để biết đã như vậy từ trước" };
    }
    return { t: "ok" };
  }
  function R6(pg, snaps, win, c) {
    c = cfgOf(c);
    var start = win.now[0], end = win.now[1], base = { rule: 6, kind: "lens", scope: "page:" + pg.k, title: "Dấu hiệu kỹ thuật " + pg.k, impact: pg.impact, share: pg.share };
    var L = (snaps || []).filter(function (s) { return s && s.at; }).slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; }).map(function (s) { return { at: String(s.at).slice(0, 10), c: techClass(s.sig, pg.k) }; }).filter(function (s) { return s.c; });
    var U = function (why) { return F(Object.assign(base, { status: "unverified", finding: "Cần kiểm tra kỹ thuật trang " + pg.k, unverified: [why], limits: ["Kết quả quét là trạng thái tại thời điểm quét, không cho biết lỗi xuất hiện từ ngày nào."] })); };
    if (!L.length) return U("Cần quét lại");
    var bs = L.filter(function (s) { return s.at < start; }).pop(), inn = L.filter(function (s) { return s.at >= start && s.at <= end; }), aft = L.filter(function (s) { return s.at > end; });
    var inBad = inn.filter(function (s) { return s.c.t === "bad"; }).pop();
    if (inBad) {
      if (!bs) return U("Không biết lỗi có từ trước kỳ không");
      if (bs.c.t === "bad") return U("Lỗi có từ trước kỳ, không giải thích biến động trong kỳ");
      if (day(start) - day(bs.at) > c.crawlAge) return U("Ảnh quét nền quá cũ");
      return F(Object.assign(base, { status: "suspected", confidence: "cothe", finding: "Trang " + pg.k + " " + inBad.c.why + " trong kỳ", evidence: [{ k: "Ảnh quét trước kỳ (" + bs.at + ")", v: "bình thường", src: "crawl" }, { k: "Ảnh quét trong kỳ (" + inBad.at + ")", v: inBad.c.why, src: "crawl" }, { k: "Δ clicks trang", v: nf(pg.impact), src: "gsc" }], limits: ["Không biết lỗi xuất hiện từ ngày nào trong kỳ", "Kết quả quét là trạng thái tại thời điểm quét, không cho biết lỗi xuất hiện từ ngày nào."], checks: ["Mở trang kiểm tra mã trả về, noindex, canonical"] }));
    }
    if (aft.some(function (s) { return s.c.t === "bad"; })) return U("Lỗi thấy sau kỳ phân tích, không suy ngược");
    if (bs && bs.c.t === "bad") return U("Lỗi có từ trước kỳ, không giải thích biến động trong kỳ");
    var need = L.filter(function (s) { return s.c.t === "need"; }).pop(); if (need) return U(need.c.why === "cần kiểm tra URL đích" ? "Cần kiểm tra URL đích" : "Cần kiểm tra URL đích (" + need.c.why + ")");
    var it = L.filter(function (s) { return s.c.t === "intended"; }).pop();
    if (it) return F({ rule: null, kind: "note", scope: "page:" + pg.k, status: "detected", title: "Chuyển hướng có chủ đích", to: it.c.to, finding: "Clicks có thể đã chuyển sang " + it.c.to, impact: pg.impact });
    return null;
  }
  function R7(o, c) {
    c = cfgOf(c);
    if (!o.terms || !o.terms.length) return F({ rule: 7, kind: "lens", scope: "brand", status: "unverified", title: "Nhu cầu thương hiệu", finding: "Chưa đánh giá nhu cầu thương hiệu", unverified: ["Chưa xác nhận danh sách thương hiệu"] });
    if (o.share == null || o.share < c.share) return null;
    var f = F({ rule: 7, kind: "lens", scope: "brand", title: "Nhu cầu thương hiệu thay đổi", impact: o.impact, share: o.share, evidence: [{ k: "Δ clicks truy vấn thương hiệu", v: nf(o.impact), src: "gsc" }, { k: "Δ vị trí truy vấn thương hiệu", v: o.dpos == null ? "—" : String(Math.round(o.dpos * 10) / 10).replace(".", ",").replace("-", "−"), src: "gsc" }, { k: "Từ thương hiệu", v: o.terms.join(", "), src: "user" }], limits: ["Truy vấn ẩn danh có thể chứa tên thương hiệu.", "Góc nhìn: có thể trùng với các nhận định khác"] });
    if (o.dpos == null || Math.abs(o.dpos) >= c.pos) return null;
    f.status = "suspected"; f.confidence = "cothe"; f.finding = "Clicks truy vấn thương hiệu " + (o.impact < 0 ? "giảm" : "tăng") + " khi thứ hạng giữ";
    return applyCap(f, dxCap(o.cov));
  }
  function R8(o, c) {
    c = cfgOf(c);
    var r0 = rat(o.a0, o.g0), r1 = rat(o.a1, o.g1), rr = r0.v === 0 ? { v: null, state: "undefined_ratio" } : rat(r1.v, r0.v);
    var res = { r0: r0, r1: r1, rr: rr, f: null };
    if (rr.state !== "ok") return res;
    var dg = rat(o.g1 - o.g0, o.g0).v, da = rat(o.a1 - o.a0, o.a0).v;
    if (Math.abs(rr.v - 1) >= c.trk && (Math.abs(dg) < c.stable || (dg > 0) !== (da > 0))) res.f = F({ rule: 8, kind: "lens", title: "Hai nguồn lệch biến động", status: "suspected", confidence: "cothe", unit: "sessions", impact: Math.round(o.a1 - o.a0), finding: "Phiên GA4 google / organic " + pc(da) + " trong khi clicks GSC " + pc(dg), evidence: [{ k: "Phiên ÷ clicks kỳ trước → kỳ này", v: String(Math.round(r0.v * 100) / 100).replace(".", ",") + " → " + String(Math.round(r1.v * 100) / 100).replace(".", ","), src: "ga4" }], limits: ["Lệch biến động không chứng minh lỗi tracking. GSC và GA4 đo khác nhau (canonical, chặn theo dõi, múi giờ).", "Góc nhìn: có thể trùng với các nhận định khác"], checks: ["Kiểm tra thẻ GA4 trên các trang lệch nhiều", "Xem có ngày nào GA4 mất dữ liệu"] });
    return res;
  }
  function R9(o, c) {
    c = cfgOf(c);
    var res = { d0: rat(o.e0, o.s0), d1: rat(o.e1, o.s1), rr: null, f: null };
    var base = { rule: 9, kind: "lens", unit: "keyEvents", title: "Key Events / phiên", impact: o.e1 != null && o.e0 != null ? o.e1 - o.e0 : null };
    var lim = ["Không phải tỷ lệ chuyển đổi. Định nghĩa Key Event trong GA4 có thể đã thay đổi giữa 2 kỳ."];
    if (!(o.e0 >= 20)) { res.rr = { v: null, state: res.d0.v === 0 ? "undefined_ratio" : "ok" }; res.f = F(Object.assign(base, { status: "unverified", finding: "Chưa đánh giá Key Events / phiên", unverified: ["Mẫu nhỏ (Key Events kỳ trước " + nf(o.e0) + ")"], limits: lim })); return res; }
    if (res.d1.state !== "ok" || res.d0.state !== "ok") { res.rr = { v: null, state: "undefined_ratio" }; return res; }
    res.rr = res.d0.v === 0 ? { v: null, state: "undefined_ratio" } : rat(res.d1.v, res.d0.v); if (res.rr.state !== "ok") return res;
    var ds = rat(o.s1 - o.s0, o.s0).v;
    if (Math.abs(ds) >= c.stable) { if ((o.e1 - o.e0) * (o.s1 - o.s0) > 0) res.f = F(Object.assign(base, { kind: "context", status: "detected", finding: "Key Events đổi cùng chiều phiên", limits: lim })); return res; }
    if (Math.abs(res.rr.v - 1) < c.conv) return res;
    var kr = o.k0 != null && o.k1 != null ? rat(rat(o.k1, o.s1).v, rat(o.k0, o.s0).v) : null, ro = kr && kr.state === "ok" && Math.abs(kr.v - 1) >= c.conv && (kr.v > 1) === (res.rr.v > 1);
    res.f = F(Object.assign(base, { status: "suspected", confidence: ro ? "ro" : "cothe", finding: "Key Events / phiên " + pc(res.rr.v - 1) + " khi phiên giữ", evidence: [{ k: "Key Events / phiên", v: String(Math.round(res.d0.v * 100) / 100).replace(".", ",") + " → " + String(Math.round(res.d1.v * 100) / 100).replace(".", ","), src: "ga4" }].concat(kr && kr.state === "ok" ? [{ k: "Tỷ lệ phiên có Key Event", v: pc(o.k0 / o.s0) + " → " + pc(o.k1 / o.s1), src: "ga4" }] : []), limits: lim.concat(["Góc nhìn: có thể trùng với các nhận định khác"]) }));
    return res;
  }
  /* thứ tự hiển thị (5.6) */
  function dxRank(f) {
    if (f.rule === 10) return 5;
    if (f.status === "unverified") return 4;
    if (f.status === "detected") return 1;
    return f.kind === "component" ? 2 : 3;
  }
  function dxOrder(list) {
    return list.filter(Boolean).map(function (f, i) { return { f: f, i: i }; }).sort(function (a, b) {
      var ra = dxRank(a.f), rb = dxRank(b.f); if (ra !== rb) return ra - rb;
      if (ra === 2) return Math.abs(b.f.impact || 0) - Math.abs(a.f.impact || 0);
      if (ra === 3) return (b.f.share || 0) - (a.f.share || 0) || Math.abs(b.f.impact || 0) - Math.abs(a.f.impact || 0);
      return a.i - b.i;
    }).map(function (x) { return x.f; });
  }

  /* ---------- điều phối: dữ liệu đã lưu → { status, list } ---------- */
  function sumWin(dates, w, f) { var s = 0, n = 0; (dates || []).forEach(function (d) { var k = String(d.k).slice(0, 10); if (k >= w[0] && k <= w[1]) { s += +d[f] || 0; n++; } }); return n ? { v: s, n: n } : null; }
  function rng(s) { var m = String(s || "").match(/(\d{4}-\d{2}-\d{2}).*?(\d{4}-\d{2}-\d{2})/); return m ? [m[1], m[2]] : null; }
  function ok2(x) { return !!(x && !x.failed && x.now && x.prev); }
  function diagnose(D, cfg) {
    var c = cfgOf(cfg), list = [], miss = [], st = { missing: miss, stable: false };
    var P = D.pages, Q = D.queries, PQ = D.pq, L = D.land, home = D.home || null;
    if (!ok2(P)) miss.push("Clicks theo trang 28 ngày và cùng kỳ năm trước (Search Console)");
    if (!ok2(Q)) miss.push("Truy vấn 28 ngày và cùng kỳ năm trước (Search Console)");
    if (!ok2(PQ)) miss.push("Trang × truy vấn 28 ngày và cùng kỳ năm trước (Search Console)");
    if (!ok2(L)) miss.push("GA4 trang đích google / organic 2 kỳ");
    var win = ok2(P) ? { now: rng(P.rNow), prev: rng(P.rPrev) } : null; st.win = win;
    var tn = win && win.now && sumWin(D.dates, win.now, "c"), tp = win && win.prev && sumWin(D.dates, win.prev, "c");
    if (win && (!tn || !tp || tn.n < 28 || tp.n < 28)) miss.push("Clicks theo ngày đủ 2 kỳ 28 ngày (Search Console)");
    var insuf = function (extra) { return F({ rule: 10, kind: "context", reason: "insufficient", status: "unverified", title: "Chưa đủ dữ liệu để đánh giá", finding: "Chưa đủ dữ liệu để đánh giá", unverified: miss.concat(extra || []), checks: ["Bấm “Cập nhật dữ liệu” cho Search Console (16 tháng) và GA4"] }); };
    if (!ok2(P) || !tn || !tp || tn.n < 28 || tp.n < 28) { st.ok = false; return { status: st, list: [insuf()] }; }
    var dC = tn.v - tp.v; st.dC = dC; st.cNow = tn.v; st.cPrev = tp.v;
    var Gr = dxGroups(P, home); st.gSite = Gr.gSite; st.groups = Gr;
    var okQ = ok2(Q) && ok2(PQ), S = dxStable({ ok: okQ, gSite: Gr.gSite, dC: dC, prevPage: Gr.site.prev, prevProp: tp.v });
    st.ok = okQ;
    if (S.stable) { st.stable = true; return { status: st, list: [F({ rule: null, kind: "context", reason: "stable", status: "detected", title: "Ổn định", finding: "Ổn định: không có biến động đáng kể" })] }; }
    list.push(F({ rule: null, kind: "total", status: "detected", title: "Biến động tổng", impact: dC, finding: "Clicks 28 ngày " + (dC >= 0 ? "tăng " : "giảm ") + nf(Math.abs(dC)) + " (" + pc(rat(dC, tp.v).v) + ") so với cùng kỳ năm trước", evidence: [{ k: "Kỳ này / năm trước", v: nf(tn.v) + " / " + nf(tp.v), src: "gsc" }] }));
    if (S.shift) { var gs = Gr.groups.slice().sort(function (a, b) { return a.d - b.d; }); list.push(F({ rule: null, kind: "shift", status: "detected", title: "Dịch chuyển giữa các nhóm", finding: "Tổng gần như không đổi nhưng có dịch chuyển giữa các nhóm", evidence: [gs[gs.length - 1], gs[0]].filter(Boolean).map(function (g) { return { k: g.g, v: (g.d >= 0 ? "+" : "") + nf(g.d), src: "gsc" }; }) })); }
    var terms = D.brand || [], bf = terms.length ? function (r) { return A.waIntent(r.k != null ? r.k : r.q, terms) === "brand" ? "brand" : "nonbrand"; } : null;
    var cov = null;
    if (okQ) {
      var cN = A.qCoverage(Q.now, tn.v), cP = A.qCoverage(Q.prev, tp.v); cov = cN.v == null || cP.v == null ? null : Math.min(cN.v, cP.v); st.cov = cov;
      var QP = qPairs(Q.now, Q.prev), churn = QP.nowOnly.c - QP.prevOnly.c, dec = clkDecomp(QP.pairs, bf), pm = posOf(QP.pairs, QP.allI);
      st.churn = churn; st.dCq = dec.dCq; st.gComp = dec.gComp; st.dec = dec;
      var dImp = QP.pairs.reduce(function (s, p) { return s + p.i1 - p.i0; }, 0);
      var comps = [];
      if (dec.gComp >= S.N) {
        var tb = dec.cells.slice().sort(function (a, b) { return Math.abs(b.pos) - Math.abs(a.pos); })[0];
        comps.push(R2({ share: rat(Math.abs(dec.vis), dec.gComp).v, impact: dec.vis, dpos: pm.v, cov: cov }, c));
        comps.push(R3({ share: rat(Math.abs(dec.pos), dec.gComp).v, impact: dec.pos, posM: pm, cov: cov, dImp: dImp, topBand: tb && tb.band }, c));
        R4(dec.cells, cov, c).forEach(function (f) { f.share = rat(Math.abs(f.impact), dec.gComp).v; comps.push(f); });
      }
      comps = comps.filter(Boolean); list = list.concat(comps);
      var Rz = dxResid({ dC: dC, dCq: dec.dCq, churn: churn, gComp: dec.gComp, comps: comps }); st.resid = Rz; st.hidden = Rz.hidden;
      /* #7 thương hiệu */
      if (terms.length) {
        var bp = QP.pairs.filter(function (p) { return bf(p) === "brand"; }), np = QP.pairs.filter(function (p) { return bf(p) !== "brand"; });
        var db = bp.reduce(function (s, p) { return s + p.c1 - p.c0; }, 0), dn = np.reduce(function (s, p) { return s + p.c1 - p.c0; }, 0), gB = Math.abs(db) + Math.abs(dn);
        list.push(gB >= S.N ? R7({ terms: terms, share: rat(Math.abs(db), gB).v, impact: db, dpos: posOf(bp, QP.allI).v, cov: cov }, c) : null);
      } else list.push(R7({ terms: [] }, c));
      /* #3 theo nhóm trang từ yoyPQ */
      var pqT = PQ.meta && ((PQ.meta.now && PQ.meta.now.state === "truncated") || (PQ.meta.prev && PQ.meta.prev.state === "truncated"));
      var pk = function (r) { var x = A.lpKey(r.page, home); return x.out || x.invalid ? null : x.k + "\u0001" + r.q; };
      var gpos = Gr.groups.map(function (g) { var pm2 = posMatched(PQ.now, PQ.prev, { key: pk, filter: function (r) { var x = A.lpKey(r.page, home); return !x.out && !x.invalid && grpOf(x.k) === g.g; } }); return { g: g.g, dpos: pm2.v, share: g.share, impact: g.d }; });
      var pcN = A.qCoverage(PQ.now, tn.v).v, pcP = A.qCoverage(PQ.prev, tp.v).v, pqCov = pcN == null || pcP == null ? null : Math.min(pcN, pcP); st.pqCov = pqCov;
      list = list.concat(R3g({ pq: true, truncated: pqT, groups: gpos }, c).map(function (f) { return f.status === "suspected" ? applyCap(f, dxCap(pqCov)) : f; }));
    } /* thiếu truy vấn: #2–#4, #7, #3 nhóm không chạy; #10 insufficient bên dưới ghi rõ */
    /* #5 */
    if (Gr.gSite >= S.N) list = list.concat(R5(Gr, c));
    /* #6: trang giảm nhiều nhất ghép ảnh quét */
    if (D.crawl && win) {
      var dec6 = Object.keys(Gr.pages).map(function (k) { var p = Gr.pages[k]; return { k: k, impact: p.now - p.prev, hn: p.hn, hp: p.hp }; }).filter(function (p) { return p.hp && p.impact < 0; }).sort(function (a, b) { return a.impact - b.impact; });
      var top = dec6.filter(function (p, i) { return i < 20 || (Gr.gSite && Math.abs(p.impact) / Gr.gSite >= c.share); }), notes = [], TU = D.techUser || {};
      top.forEach(function (p) {
        p.share = rat(Math.abs(p.impact), Gr.gSite).v;
        var sn = (D.crawl.snapsOf && D.crawl.snapsOf(p.k)) || [];
        var f = sn.length ? R6(p, sn, win, c) : F({ rule: 6, kind: "lens", scope: "page:" + p.k, status: "unverified", title: "Dấu hiệu kỹ thuật " + p.k, impact: p.impact, share: p.share, finding: "Chưa có ảnh quét trang này", unverified: ["Cần quét lại"] });
        if (!f) return;
        if (f.kind === "note") { var t = Gr.pages[f.to]; f.evidence = [{ k: "Δ clicks " + f.to, v: t ? nf(t.now - t.prev) : "—", src: "gsc" }]; notes.push(f); return; }
        f.page = p.k; var u = TU[p.k];
        if (u && u.v === "ok") { notes.push(F({ rule: null, kind: "note", scope: "page:" + p.k, status: "detected", page: p.k, user: "ok", title: "Người dùng đã kiểm tra", finding: "Bạn đã xác nhận " + p.k + " không lỗi" })); return; }
        if (u && u.v === "bad") { f.status = "suspected"; f.confidence = "cothe"; f.user = "bad"; f.finding = "Bạn đã xác nhận trang " + p.k + " có lỗi"; f.evidence.push({ k: "Người dùng kiểm tra" + (u.at ? " (" + String(u.at).slice(0, 10) + ")" : ""), v: "có lỗi", src: "user" }); f.unverified = []; f.limits = ["Không biết lỗi xuất hiện từ ngày nào trong kỳ", "Góc nhìn: có thể trùng với các nhận định khác"]; }
        list.push(f);
      });
      st.notes = notes;
    }
    /* #8, #9 */
    if (ok2(L)) {
      var J = A.lpJoin(P, L, home), cr = J.rows.filter(function (r) { return r.type === "comparable"; });
      var sm = function (f) { return cr.reduce(function (s, r) { return s + (f(r) || 0); }, 0); };
      var r8 = R8({ g0: sm(function (r) { return r.gsc.prev; }), g1: sm(function (r) { return r.gsc.now; }), a0: sm(function (r) { return r.ga.prev; }), a1: sm(function (r) { return r.ga.now; }) }, c); list.push(r8.f);
      var su = function (rows, f) { return (rows || []).reduce(function (s, r) { return s + (+r[f] || 0); }, 0); };
      var k = function (rows) { return (rows || []).reduce(function (s, r) { return s + (+r.ser || 0) * (+r.s || 0); }, 0); };
      list.push(R9({ s0: su(L.prev, "s"), s1: su(L.now, "s"), e0: su(L.prev, "e"), e1: su(L.now, "e"), k0: k(L.prev), k1: k(L.now) }, c).f);
    }
    /* sự kiện (Core Update thủ công): chỉ bối cảnh */
    (D.events || []).forEach(function (ev) {
      if (!ev || !ev.start || ev.start > win.now[1] || (ev.end && ev.end < win.now[0])) return;
      var w = evWindow(D.dates, ev);
      list.push(F({ rule: null, kind: "context", status: "detected", title: "Sự kiện " + (ev.name || ""), finding: "Biến động trong thời gian " + (ev.name || "sự kiện") + ": trước " + nf(w.before) + " → trong " + nf(w.during) + " → sau " + (w.after == null ? "—" : nf(w.after)) + " clicks/ngày", unverified: ["Trùng thời điểm, chưa phải bằng chứng nguyên nhân"] }));
    });
    /* #10 */
    if (!okQ || cov == null || cov < 0.5) list.push(insuf(okQ ? ["Truy vấn công bố chỉ chiếm " + pc(cov) + " clicks"] : []));
    else if (st.resid && st.resid.r10) list.push(F({ rule: 10, kind: "context", reason: "unexplained", status: "unverified", title: "Phần lớn biến động chưa giải thích được", finding: "Đủ dữ liệu, phần lớn biến động chưa giải thích được (" + pc(st.resid.ratio) + (st.resid.gross ? " trên tổng biến động gộp, không phải biến động ròng" : "") + ")", evidence: [{ k: "Chưa giải thích (truy vấn công bố)", v: nf(st.resid.uq), src: "gsc" }, { k: "Truy vấn mới / mất khỏi báo cáo", v: nf(st.resid.churn), src: "gsc" }, { k: "Truy vấn ẩn danh", v: (st.resid.hidden > 0 ? "+" : "") + nf(st.resid.hidden), src: "gsc" }] }));
    return { status: st, list: dxOrder(list) };
  }

  Object.assign(A, { DXC: DXC, dxRat: rat, dxBand: band, dxCap: dxCap, qPairs: qPairs, posMatched: posMatched, ctrExpected: ctrExpected, ctrDev: ctrDev, clkDecomp: clkDecomp, dxResid: dxResid, dxStable: dxStable, evWindow: evWindow, dxR1: R1, dxR2: R2, dxR3: R3, dxR3g: R3g, dxR4: R4, dxGroups: dxGroups, dxR5: R5, techClass: techClass, dxR6: R6, dxR7: R7, dxR8: R8, dxR9: R9, dxOrder: dxOrder, diagnose: diagnose });
})(window.GEO = window.GEO || {});
