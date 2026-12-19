/* Tùy chỉnh giao diện: màu, chữ, bo góc, mật độ, ảnh nền.
   Cài đặt nhỏ lưu trong localStorage; ảnh nền lưu trong IndexedDB (app_meta) vì có thể lớn.
   Đây là tùy chọn giao diện, không phải dữ liệu dự án: không vào file sao lưu, không xuất Excel. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var KEY = "geo-ui-custom";
  /* 05/12/2026: giao diện mặc định mới theo phong cách FreeDash (nền sáng, thẻ trắng không viền, xanh tím #5f76e8) */
  /* 05/12/2026 (v2): giao diện "Trời xanh" — nền gradient xanh trời, thẻ trắng bo lớn, menu chọn dạng viên thuốc xanh đen */
  var FD_VER = 6; /* 15/12/2026: bảng màu GEOXSPACE */
  var DEFAULTS = { preset: "neutral", primary: "#2F6BFF", top: "#FFFFFF", side: "#0B1530", bgLight: "#F4F6FB", bgDark: "", font: "segoe", size: 14, radius: 18, density: "normal",
    bgImage: false, overlay: 55, blur: 0, glass: true, textMode: "auto", badge: "minimal", inkLight: "", mutedLight: "", inkDark: "", mutedDark: "", effect: "", gA: "", gB: "", gAng: 120, effN: 2 };
  /* 02/12/2026: bộ mẫu màu mới có gradient — g: [màu đầu, màu cuối] cho thanh trên cùng và nút chính; sg: gradient thanh bên */
  var PRESETS = {
    /* 02/12/2026 (v2): màu hai đầu gần nhau trên bánh xe màu, độ đậm vừa phải → dịu mắt, chữ trắng luôn đọc được */
    /* 02/12/2026 (v3): tươi sáng hơn — màu đầu đủ đậm cho chữ trắng, màu cuối sáng rực; thanh bên cũng sáng hơn */
    /* 15/12/2026: Kiểu 2 · Trung tính (docs/DESIGN-SYSTEM.md) — menu xám ấm nhạt, xanh lá đậm chỉ ở mục đang chọn, màu đơn */
    neutral: { label: "GEOXSPACE (mặc định)", primary: "#2F6BFF", top: "#FFFFFF", side: "#0B1530", bgLight: "#F4F6FB", bgDark: "" },
    glass: { label: "Kính xanh", primary: "#2563EB", g: ["#3B82F6", "#2563EB"], sg: ["#FFFFFF", "#FFFFFF"], top: "#FFFFFF", side: "#FFFFFF", bgLight: "", bgDark: "" },
    freedash: { label: "FreeDash", primary: "#5F76E8", g: ["#8971EA", "#5F76E8"], sg: ["#FFFFFF", "#FFFFFF"], top: "#FFFFFF", side: "#FFFFFF", bgLight: "#F9FBFD", bgDark: "" },
    green: { label: "Rừng xanh", primary: "#16845B", g: ["#0E9F6E", "#34D399"], sg: ["#0F2A20", "#14463A"], top: "", side: "", bgLight: "", bgDark: "" },
    ocean: { label: "Biển sâu", primary: "#2563EB", g: ["#2563EB", "#38BDF8"], sg: ["#0F1E45", "#123A66"], top: "#1D4ED8", side: "#0A1430", bgLight: "#EEF3FA", bgDark: "#0A1020" },
    aurora: { label: "Cực quang", primary: "#0D9488", g: ["#0D9488", "#22D3EE"], sg: ["#0C2A2C", "#103A4A"], top: "#0D9488", side: "#0A1A1C", bgLight: "#EDF5F4", bgDark: "#0A1416" },
    violet: { label: "Tím mộng", primary: "#7C3AED", g: ["#7C3AED", "#E879F9"], sg: ["#22103F", "#3A1448"], top: "#6D28D9", side: "#160C2B", bgLight: "#F4F1FB", bgDark: "#110B1E" },
    dusk: { label: "Chạng vạng", primary: "#4F46E5", g: ["#4F46E5", "#A78BFA"], sg: ["#16143A", "#2A2152"], top: "#3730A3", side: "#0E0D24", bgLight: "#F1F1FA", bgDark: "#0D0C1C" },
    sunset: { label: "Hoàng hôn", primary: "#EA580C", g: ["#F97316", "#FB7185"], sg: ["#2E160F", "#3F1A22"], top: "#C2410C", side: "#1F0F0B", bgLight: "#FAF3EF", bgDark: "#160D0B" },
    amber: { label: "Hổ phách", primary: "#D97706", g: ["#F59E0B", "#FCD34D"], sg: ["#2A1D0A", "#3A2A0E"], top: "#B45309", side: "#1C1408", bgLight: "#F9F5EC", bgDark: "#15100A" },
    graphite: { label: "Xám than", primary: "#475569", g: ["#475569", "#94A3B8"], sg: ["#141A22", "#243042"], top: "#1E293B", side: "#0B0F14", bgLight: "#F1F3F6", bgDark: "#0B0F14" }
  };
  var OLD_PRESET = { blue: "ocean", purple: "violet", orange: "sunset", teal: "aurora", slate: "graphite", rose: "violet", tet: "green", noel: "green" };
  /* Gợi ý theo mùa: Giáng sinh 1/12–26/12; Tết khoảng 15/1–25/2 (dương lịch, xấp xỉ) */
  function seasonNow(d) { d = d || new Date(); var m = d.getMonth() + 1, day = d.getDate();
    if (m === 12 && day <= 26) return "snow";
    /* 02/12/2026: bỏ hiệu ứng hoa mai, đào rơi — dịp Tết không gợi ý hiệu ứng */
    return null; }
  var FONTS = {
    rubik: { label: "Rubik (nếu máy có), không thì chữ hệ thống", css: 'Rubik,"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif' },
    arial: { label: "Arial", css: 'Arial,"Helvetica Neue",Helvetica,sans-serif' },
    segoe: { label: "Segoe UI (Windows)", css: '"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif' },
    system: { label: "Chữ hệ thống", css: 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif' },
    vietnam: { label: "Be Vietnam Pro (cần mạng)", css: '"Be Vietnam Pro",Arial,sans-serif', google: "Be+Vietnam+Pro:wght@400;500;600;700" },
    inter: { label: "Inter (cần mạng)", css: 'Inter,Arial,sans-serif', google: "Inter:wght@400;500;600;700" },
    serif: { label: "Times New Roman (có chân)", css: '"Times New Roman",Times,serif' }
  };
  var cfg = null, bgData = null;

  function load() {
    try { cfg = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { cfg = Object.assign({}, DEFAULTS); }
    /* 02/12/2026: mẫu cũ → mẫu gradient mới gần nhất; bỏ hiệu ứng hoa mai, đào */
    if (OLD_PRESET[cfg.preset]) { var np = PRESETS[OLD_PRESET[cfg.preset]]; Object.assign(cfg, { preset: OLD_PRESET[cfg.preset], primary: np.primary, top: np.top, side: np.side, bgLight: np.bgLight, bgDark: np.bgDark }); }
    cfg.effect = ""; cfg.bgImage = false; cfg.gA = ""; cfg.gB = ""; cfg.fill = "solid"; cfg.primary = DEFAULTS.primary; cfg.side = DEFAULTS.side; cfg.top = DEFAULTS.top; cfg.bgLight = DEFAULTS.bgLight; cfg.bgDark = ""; cfg.preset = "neutral"; /* bỏ màu tự chọn;  15/12/2026: bỏ hiệu ứng rơi, ảnh nền, gradient tự chọn */
    /* 15/12/2026 bản chính thức GEOXSPACE: chỉ còn một bộ màu (sáng + tối); bộ cũ tự chuyển về GEOXSPACE (docs/DESIGN-SYSTEM.md mục 10.4) */
    if (cfg.preset !== "neutral") { var gx = PRESETS.neutral; Object.assign(cfg, { preset: "neutral", primary: gx.primary, top: gx.top, side: gx.side, bgLight: gx.bgLight, bgDark: "", gA: "", gB: "" }); }
    /* 05/12/2026: chuyển một lần sang giao diện FreeDash (người dùng yêu cầu thay hẳn); giữ ảnh nền, cỡ chữ, mật độ */
    /* 15/12/2026 (FD_VER 4): chuyển một lần sang Kiểu 2 · Trung tính theo lựa chọn của người dùng; sau đó vẫn đổi được trong Tùy chỉnh */
    if (cfg.fd !== FD_VER) { var fd = PRESETS.neutral; Object.assign(cfg, { fd: FD_VER, preset: "neutral", primary: fd.primary, top: fd.top, side: fd.side, bgLight: fd.bgLight, bgDark: "", font: "segoe", radius: 12, gA: "", gB: "", fill: "solid", inkLight: "", mutedLight: "" }); try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { } }
    return cfg;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* bỏ qua */ } }
  function hex(h) { h = String(h || "").replace("#", ""); if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join(""); var n = parseInt(h, 16); return isNaN(n) ? null : [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function toHex(r) { return "#" + r.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return ("0" + v.toString(16)).slice(-2); }).join(""); }
  function mix(a, b, t) { var x = hex(a), y = hex(b); if (!x || !y) return a; return toHex([0, 1, 2].map(function (i) { return x[i] * (1 - t) + y[i] * t; })); }
  function lum(h) { var c = hex(h); if (!c) return 0; var f = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }
  function contrast(a, b) { var l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
  /* 02/12/2026: chữ trên thanh trên cùng (tiêu đề to, đậm): ưu tiên trắng khi đủ tương phản cho chữ lớn (≥ 3:1) — tránh chữ đen trên nền cam/xanh rực */
  function topInk(bg) { return contrast(bg, "#FFFFFF") >= 3 ? "#FFFFFF" : "#111111"; }
  /* Gradient thanh trên: đậm dần hai đầu (tối đa 5 bước) đến khi chữ trắng đủ đọc — giữ màu tươi mà chữ vẫn rõ */
  var darkened = false;
  function legible(a, b) { for (var i = 0; i < 5 && contrast(mix(a, b, 0.35), "#FFFFFF") < 3; i++) { a = mix(a, "#000000", 0.1); b = mix(b, "#000000", 0.1); } if (i) darkened = true; return [a, b]; }
  /* 02/12/2026: nút chính (chữ nhỏ, đậm): đậm dần cả hai đầu đến khi chữ trắng đủ 3,5:1 ở cả hai đầu */
  function btnLegible(a, b) { for (var i = 0; i < 8 && Math.min(contrast(a, "#FFFFFF"), contrast(b, "#FFFFFF")) < 3.5; i++) { a = mix(a, "#000000", 0.08); b = mix(b, "#000000", 0.08); } return [a, b]; }
  function onColor(bg) { return contrast(bg, "#FFFFFF") >= contrast(bg, "#111111") ? "#FFFFFF" : "#111111"; }

  function apply() {
    if (!cfg) load();
    var root = document.documentElement, dark = root.dataset.theme === "dark", s = root.style;
    ["--ink", "--muted", "--bg-ink", "--bg-muted", "--tile2", "--tile1-ink", "--tile2-ink", "--primary", "--primary-strong", "--primary-light", "--on-primary", "--c1", "--tile1", "--top", "--top-ink", "--side", "--side-2", "--side-ink", "--side-muted", "--bg", "--font", "--fs", "--fs-sm", "--fs-xs", "--fs-lg", "--r", "--r-lg", "--r-sm", "--surface"].forEach(function (k) { s.removeProperty(k); });
    var p = cfg.primary;
    if (p && p.toUpperCase() !== DEFAULTS.primary || cfg.preset !== "green") {
      var pr = dark ? mix(p, "#FFFFFF", 0.25) : p;
      s.setProperty("--primary", pr); s.setProperty("--c1", pr);
      s.setProperty("--primary-strong", dark ? mix(p, "#FFFFFF", 0.4) : mix(p, "#000000", 0.18));
      s.setProperty("--primary-light", dark ? mix(p, "#000000", 0.7) : mix(p, "#FFFFFF", 0.88));
      s.setProperty("--on-primary", topInk(pr)); /* 02/12/2026: nút màu cam/xanh rực: ưu tiên chữ trắng như thanh trên cùng */
      /* 18/11/2026: màu chính sáng (vàng, xanh nhạt…) làm thẻ màu lóa và chữ trắng khó đọc: tự đậm thẻ lại cho đủ tương phản */
      var t1 = dark ? mix(p, "#000000", 0.25) : lum(p) > 0.6 ? mix(p, "#B45309", 0.12) : p, t2 = lum(p) > 0.4 ? mix(p, "#18181B", dark ? 0.82 : 0.8) : mix(p, dark ? "#000000" : "#0B1E2D", 0.45); /* màu chính sáng: thẻ thứ hai đậm hẳn để tách khỏi thẻ thứ nhất */
      s.setProperty("--tile1", t1); s.setProperty("--tile2", t2);
      /* Chữ trên thẻ màu: trắng hoặc gần đen, chọn bên nào tương phản cao hơn */
      s.setProperty("--tile1-ink", onColor(t1)); s.setProperty("--tile2-ink", onColor(t2));
    }
    /* 05/12/2026: nền tối bỏ qua màu thanh trên/thanh bên quá sáng (vd FreeDash dùng trắng) → dùng màu tối mặc định, chữ không chìm */
    ["--top", "--top-ink", "--side", "--side-2", "--side-ink", "--side-muted"].forEach(function (k) { s.removeProperty(k); });
    var topC = cfg.top && !(dark && lum(cfg.top) > 0.6) ? cfg.top : "", sideC = cfg.side && !(dark && lum(cfg.side) > 0.6) ? cfg.side : "";
    /* 05/12/2026: thanh trên không còn chỉnh màu riêng — theo màu chính (đặt ở dưới) */

    if (sideC) {
      s.setProperty("--side", sideC); s.setProperty("--side-2", lum(sideC) < 0.2 ? mix(sideC, "#FFFFFF", 0.08) : mix(sideC, "#000000", 0.08));
      var ink = onColor(sideC); s.setProperty("--side-ink", ink); s.setProperty("--side-muted", mix(ink, sideC, 0.35));
    }
    /* 02/12/2026: gradient của mẫu màu (thanh trên cùng, nút chính, thanh bên); bỏ qua phần người dùng đã tự đổi màu */
    ["--grad", "--grad-pri", "--side-grad"].forEach(function (k) { s.removeProperty(k); }); darkened = false;
    var P0 = PRESETS[cfg.preset];
    /* 04/12/2026: kiểu màu — "solid" (màu đơn) bỏ mọi gradient, dùng màu chính của mẫu */
    var solid = cfg.fill === "solid"; root.dataset.fill = solid ? "solid" : "grad";
    root.dataset.preset = cfg.preset || ""; /* 05/12/2026: CSS riêng cho từng bộ (vd "sky") */
    if (P0 && P0.g && !solid) {
      var gl2 = legible(dark ? mix(P0.g[0], "#000000", 0.18) : P0.g[0], dark ? mix(P0.g[1], "#000000", 0.18) : P0.g[1]), ga = gl2[0], gb = gl2[1];

      if ((cfg.primary || "").toUpperCase() === P0.primary.toUpperCase()) { var bp = btnLegible(ga, gb); s.setProperty("--grad-pri", "linear-gradient(120deg," + bp[0] + "," + bp[1] + ")"); s.setProperty("--on-primary", "#FFFFFF"); } /* 02/12/2026: nút chính dùng cùng màu đã chỉnh cho chữ trắng đọc rõ */
      if ((cfg.side || "") === (P0.side || "") && !(dark && lum(P0.sg[0]) > 0.6)) s.setProperty("--side-grad", "linear-gradient(180deg," + P0.sg[0] + "," + P0.sg[1] + ")");
    }
    /* 02/12/2026: gradient tự chọn (2 màu + góc) — ghi đè gradient của mẫu cho thanh trên cùng và nút chính */
    if (hex(cfg.gA) && hex(cfg.gB) && !solid) {
      var ang = isNaN(+cfg.gAng) ? 120 : +cfg.gAng, cl2 = legible(dark ? mix(cfg.gA, "#000000", 0.18) : cfg.gA, dark ? mix(cfg.gB, "#000000", 0.18) : cfg.gB), ca = cl2[0], cb = cl2[1];

      var bq = btnLegible(ca, cb); s.setProperty("--grad-pri", "linear-gradient(" + ang + "deg," + bq[0] + "," + bq[1] + ")"); s.setProperty("--on-primary", "#FFFFFF");
    }
    var bg = dark ? cfg.bgDark : cfg.bgLight; if (bg) s.setProperty("--bg", bg);
    /* 05/12/2026: đánh dấu màu người dùng tự chọn để CSS áp đúng chỗ (nền trang, thanh bên) — kể cả trên bộ "glass" và nền tối */
    root.dataset.cbg = bg && bg.toUpperCase() !== (DEFAULTS.bgLight || "").toUpperCase() ? "1" : ""; root.dataset.cpri = p && p.toUpperCase() !== DEFAULTS.primary.toUpperCase() ? "1" : ""; /* 15/12/2026: đánh dấu màu chính tự chọn */ root.dataset.cside = sideC && !(P0 && (P0.side || "").toUpperCase() === sideC.toUpperCase()) ? "1" : "";
    /* Thanh trên cùng màu với màu chính (nền tối: đậm hơn để chữ dễ đọc) */
    if (p) { var tp = dark ? mix(p, "#000000", 0.35) : p; s.setProperty("--top", tp); s.setProperty("--top-ink", topInk(tp)); }
    /* 15/12/2026: Hướng 2 (docs/DESIGN-SYSTEM.md mục 5) — bộ Trung tính, nền sáng: thanh trên trắng, chữ than chì */
    if (cfg.preset === "neutral" && !dark) { s.setProperty("--top", "#FFFFFF"); s.setProperty("--top-ink", "#2C2C2A"); }
    /* Màu chữ: Tự động (tự chọn đen hoặc trắng theo nền cho dễ đọc) hoặc Tự chọn */
    var effBg = bg || (dark ? "#141B17" : "#F6F8F7");
    if (cfg.bgImage && bgData) effBg = mix(effBg, dark ? "#0A0E0C" : "#FFFFFF", Math.max(0.3, (cfg.overlay || 0) / 100));
    if (cfg.textMode === "custom") {
      var ink = dark ? cfg.inkDark : cfg.inkLight, mu = dark ? cfg.mutedDark : cfg.mutedLight;
      if (ink) { s.setProperty("--ink", ink); s.setProperty("--bg-ink", ink); }
      if (mu) { s.setProperty("--muted", mu); s.setProperty("--bg-muted", mu); }
    } else {
      var bi = lum(effBg) > 0.32 ? "#1A211D" : "#EEF4F0";
      s.setProperty("--bg-ink", bi); s.setProperty("--bg-muted", mix(bi, effBg, 0.38));
    }
    var f = FONTS[cfg.font] || FONTS.arial; s.setProperty("--font", f.css);
    if (f.google && !document.getElementById("gfont-" + cfg.font)) { var l = document.createElement("link"); l.id = "gfont-" + cfg.font; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=" + f.google + "&display=swap"; document.head.appendChild(l); }
    var z = +cfg.size || 14; s.setProperty("--fs", z + "px"); s.setProperty("--fs-sm", (z - 1) + "px"); s.setProperty("--fs-xs", (z - 2) + "px"); s.setProperty("--fs-lg", (z + 2) + "px");
    var r = +cfg.radius; if (!isNaN(r)) { s.setProperty("--r-lg", r + "px"); s.setProperty("--r", Math.round(r * 0.72) + "px"); s.setProperty("--r-sm", Math.round(r * 0.45) + "px"); }
    root.dataset.density = cfg.density === "compact" ? "compact" : "normal";
    /* 17/11/2026: kiểu nhãn mặc định mới "Tối giản" (chấm + chữ, không khung); chuyển một lần cho cấu hình cũ */
    if (!cfg.badgeV2) { cfg.badge = "minimal"; cfg.badgeV2 = true; try { save && save(); } catch (e) {} }
    root.dataset.badge = cfg.badge || "minimal";
    /* Ảnh nền */
    var layer = document.getElementById("bgimg");
    var on = cfg.bgImage && bgData;
    if (layer) {
      layer.hidden = !on;
      if (on) {
        layer.style.backgroundImage = "url(" + bgData + ")";
        layer.style.filter = cfg.blur ? "blur(" + cfg.blur + "px)" : "";
        var ov = document.getElementById("bgover"); ov.style.background = dark ? "rgba(10,14,12," + cfg.overlay / 100 + ")" : "rgba(255,255,255," + cfg.overlay / 100 + ")";
      }
    }
    root.dataset.bgimg = on ? (cfg.glass ? "glass" : "on") : "";
    decorate();
  }
  /* Hiệu ứng rơi (độc lập với màu): tuyết hoặc hoa mai, đào. Không bắt chuột, ẩn khi in, tắt khi hệ điều hành giảm chuyển động. */
  /* Cánh hoa đào: một cánh có khía ở đầu, hồng nhạt chuyển hồng đậm ở gốc */
  var PETAL = '<svg viewBox="0 0 24 24"><defs><linearGradient id="skg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE4EC"/><stop offset="1" stop-color="#F38BAA"/></linearGradient></defs><path d="M12 23C6 18 4 11 6.5 5.5 8 2.5 10 2 11 4.5L12 6.5l1-2C14 2 16 2.5 17.5 5.5 20 11 18 18 12 23Z" fill="url(#skg)"/><path d="M12 22V9" stroke="#E07595" stroke-width=".6" opacity=".5"/></svg>';
  /* Lá rẻ quạt (bạch quả): hình quạt có khía giữa, gân tỏa, cuống dài, vàng thu */
  var GINKGO = ['<svg viewBox="0 0 40 40"><defs><radialGradient id="gka" cx="50%" cy="20%" r="85%"><stop offset="0" stop-color="#FFF3A0"/><stop offset=".55" stop-color="#FFD43B"/><stop offset="1" stop-color="#E9A81B"/></radialGradient><clipPath id="gca"><path d="M20 28C16 25 7 19.5 2.5 14C3.5 10 6.5 7 10 5.6C11.6 5.9 12.6 5 14.3 5.1C16 5.2 17.6 5.7 19.3 6.6L20 9.2L20.7 6.6C22.4 5.7 24 5.2 25.7 5.1C27.4 5 28.4 5.9 30 5.6C33.5 7 36.5 10 37.5 14C33 19.5 24 25 20 28Z"/></clipPath></defs><path d="M20 28C16 25 7 19.5 2.5 14C3.5 10 6.5 7 10 5.6C11.6 5.9 12.6 5 14.3 5.1C16 5.2 17.6 5.7 19.3 6.6L20 9.2L20.7 6.6C22.4 5.7 24 5.2 25.7 5.1C27.4 5 28.4 5.9 30 5.6C33.5 7 36.5 10 37.5 14C33 19.5 24 25 20 28Z" fill="url(#gka)" stroke="#E9A81B" stroke-width=".35"/><path d="M20 28L-3.8 17.4M20 28L-1.8 13.8M20 28L0.7 10.6M20 28L3.6 7.8M20 28L7.0 5.5M20 28L10.7 3.7M20 28L14.6 2.6M20 28L22.7 2.1M20 28L26.7 2.9M20 28L30.6 4.2M20 28L34.2 6.2M20 28L37.4 8.7M20 28L40.2 11.6M20 28L42.5 15.0" clip-path="url(#gca)" stroke="#E9A81B" stroke-width=".28" opacity=".5" fill="none"/><path d="M6 12C10 8.5 14 8 17.5 9.5" stroke="#fff" stroke-width=".8" opacity=".35" fill="none" stroke-linecap="round"/><path d="M20 28C20.4 31.5 21.2 34.5 23 38.5" stroke="#9A7B2C" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>', '<svg viewBox="0 0 40 40"><defs><radialGradient id="gkb" cx="50%" cy="20%" r="85%"><stop offset="0" stop-color="#FFE57A"/><stop offset=".55" stop-color="#F6B820"/><stop offset="1" stop-color="#D98B0C"/></radialGradient><clipPath id="gcb"><path d="M20 28C16 25 7 19.5 2.5 14C3.5 10 6.5 7 10 5.6C11.6 5.9 12.6 5 14.3 5.1C16 5.2 17.6 5.7 19.3 6.6L20 9.2L20.7 6.6C22.4 5.7 24 5.2 25.7 5.1C27.4 5 28.4 5.9 30 5.6C33.5 7 36.5 10 37.5 14C33 19.5 24 25 20 28Z"/></clipPath></defs><path d="M20 28C16 25 7 19.5 2.5 14C3.5 10 6.5 7 10 5.6C11.6 5.9 12.6 5 14.3 5.1C16 5.2 17.6 5.7 19.3 6.6L20 9.2L20.7 6.6C22.4 5.7 24 5.2 25.7 5.1C27.4 5 28.4 5.9 30 5.6C33.5 7 36.5 10 37.5 14C33 19.5 24 25 20 28Z" fill="url(#gkb)" stroke="#D98B0C" stroke-width=".35"/><path d="M20 28L-3.8 17.4M20 28L-1.8 13.8M20 28L0.7 10.6M20 28L3.6 7.8M20 28L7.0 5.5M20 28L10.7 3.7M20 28L14.6 2.6M20 28L22.7 2.1M20 28L26.7 2.9M20 28L30.6 4.2M20 28L34.2 6.2M20 28L37.4 8.7M20 28L40.2 11.6M20 28L42.5 15.0" clip-path="url(#gcb)" stroke="#D98B0C" stroke-width=".28" opacity=".5" fill="none"/><path d="M6 12C10 8.5 14 8 17.5 9.5" stroke="#fff" stroke-width=".8" opacity=".35" fill="none" stroke-linecap="round"/><path d="M20 28C20.4 31.5 21.2 34.5 23 38.5" stroke="#8A6420" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>', '<svg viewBox="0 0 40 40"><defs><radialGradient id="gkc" cx="50%" cy="20%" r="85%"><stop offset="0" stop-color="#FFF8C4"/><stop offset=".55" stop-color="#F2E05A"/><stop offset="1" stop-color="#C9B023"/></radialGradient><clipPath id="gcc"><path d="M20 28C16 25 7 19.5 2.5 14C3.5 10 6.5 7 10 5.6C11.6 5.9 12.6 5 14.3 5.1C16 5.2 17.6 5.7 19.3 6.6L20 9.2L20.7 6.6C22.4 5.7 24 5.2 25.7 5.1C27.4 5 28.4 5.9 30 5.6C33.5 7 36.5 10 37.5 14C33 19.5 24 25 20 28Z"/></clipPath></defs><path d="M20 28C16 25 7 19.5 2.5 14C3.5 10 6.5 7 10 5.6C11.6 5.9 12.6 5 14.3 5.1C16 5.2 17.6 5.7 19.3 6.6L20 9.2L20.7 6.6C22.4 5.7 24 5.2 25.7 5.1C27.4 5 28.4 5.9 30 5.6C33.5 7 36.5 10 37.5 14C33 19.5 24 25 20 28Z" fill="url(#gkc)" stroke="#C9B023" stroke-width=".35"/><path d="M20 28L-3.8 17.4M20 28L-1.8 13.8M20 28L0.7 10.6M20 28L3.6 7.8M20 28L7.0 5.5M20 28L10.7 3.7M20 28L14.6 2.6M20 28L22.7 2.1M20 28L26.7 2.9M20 28L30.6 4.2M20 28L34.2 6.2M20 28L37.4 8.7M20 28L40.2 11.6M20 28L42.5 15.0" clip-path="url(#gcc)" stroke="#C9B023" stroke-width=".28" opacity=".5" fill="none"/><path d="M6 12C10 8.5 14 8 17.5 9.5" stroke="#fff" stroke-width=".8" opacity=".35" fill="none" stroke-linecap="round"/><path d="M20 28C20.4 31.5 21.2 34.5 23 38.5" stroke="#7D8A2E" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>'];
  /* Lá bạch quả v2: phiến hình quạt, mép trên lượn sóng, khía sâu ở giữa chia hai thùy, gân mảnh tỏa từ gốc, cuống dài hơi cong */
  var GK_COLORS = [["#FFF6B0", "#FFD23F", "#E8A317", "#8C6A1C"], ["#FFE98A", "#F5B828", "#D98A0B", "#7E5717"], ["#FBF6C8", "#E9DA55", "#BFA526", "#6F7A2A"], ["#FFE2A0", "#F0A531", "#C9721A", "#7A4A16"]];
  var GK_D = "M20 25C15 22.5 6.5 17.5 2.6 12.6C3.6 8.4 7.6 5.2 11.8 4.3C13.6 5 15.2 4.1 16.8 4.7C18.3 5.3 19.4 6.6 20 9.6C20.6 6.6 21.7 5.3 23.2 4.7C24.8 4.1 26.4 5 28.2 4.3C32.4 5.2 36.4 8.4 37.4 12.6C33.5 17.5 25 22.5 20 25Z";
  function ginkgoSvg(k) {
    var c = GK_COLORS[k], id = "gk" + k, veins = "";
    for (var a = -78; a <= 78; a += 8) { var r = a * Math.PI / 180; veins += "M20 25L" + (20 + Math.sin(r) * 26).toFixed(1) + " " + (25 - Math.cos(r) * 26).toFixed(1); }
    return '<svg viewBox="0 0 40 44"><defs><radialGradient id="' + id + 'f" cx="50%" cy="100%" r="100%" fx="50%" fy="95%"><stop offset="0" stop-color="' + c[2] + '"/><stop offset=".45" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[0] + '"/></radialGradient><clipPath id="' + id + 'c"><path d="' + GK_D + '"/></clipPath></defs>' +
      '<path d="M20 24.5C20.3 29 20.8 34 22.6 42.5" stroke="' + c[3] + '" stroke-width="1.05" fill="none" stroke-linecap="round"/>' +
      '<path d="' + GK_D + '" fill="url(#' + id + 'f)"/>' +
      '<path d="' + veins + '" clip-path="url(#' + id + 'c)" stroke="' + c[2] + '" stroke-width=".26" opacity=".55" fill="none"/>' +
      '<path d="' + GK_D + '" fill="none" stroke="' + c[2] + '" stroke-width=".4" opacity=".8"/>' +
      '<path d="M5.5 12C9 8 13 6.6 17 7.6" stroke="#fff" stroke-width=".9" opacity=".4" fill="none" stroke-linecap="round"/></svg>';
  }
  var LEAF = null, sideRO = null;
  /* 02/12/2026: hiệu ứng rơi không rơi trên menu trái — canvas bắt đầu từ mép phải menu (theo dõi khi thu gọn/mở menu) */
  function sideFit() {
    /* đo mép trái vùng nội dung (.main) — .side có thể giữ bề rộng cũ khi thu gọn */
    var side = document.querySelector(".main"), r = side ? side.getBoundingClientRect() : null;
    var x = r && r.width ? Math.max(0, Math.round(r.left)) : 0;
    document.documentElement.style.setProperty("--deco-left", x + "px");
    if (side && !sideRO && window.ResizeObserver) {
      sideRO = new ResizeObserver(sideFit); sideRO.observe(side); window.addEventListener("resize", sideFit);
      /* thu gọn/mở menu đổi lớp .collapsed trên .app và có hiệu ứng chuyển: đo lại sau khi chuyển xong */
      var app = document.getElementById("app");
      if (app && window.MutationObserver) new MutationObserver(function () { sideFit(); setTimeout(sideFit, 120); setTimeout(sideFit, 400); }).observe(app, { attributes: true, attributeFilter: ["class"] });
      side.addEventListener("transitionend", sideFit);
    }
  }
  function killDeco() { if (LEAF) { LEAF.stop(); LEAF = null; } ["deco", "decofront"].forEach(function (id) { var x = document.getElementById(id); if (x) x.remove(); }); }
  function decorate() {
    if (PRESETS[cfg.preset] === undefined) cfg.preset = "neutral"; /* cấu hình cũ */
    var kind = /^(snow|sakura|ginkgo)$/.test(cfg.effect === "autumn" ? (cfg.effect = "ginkgo") : cfg.effect || "") ? cfg.effect : "";
    var el = document.getElementById("deco"), dens = [1, 2, 3].indexOf(+cfg.effN) >= 0 ? +cfg.effN : 2;
    if (!kind) { killDeco(); return; }
    if (el && el.dataset.kind === kind && el.dataset.n === String(dens)) return;
    if (!document.body) { document.addEventListener("DOMContentLoaded", decorate, { once: true }); return; }
    killDeco(); sideFit();
    if ((kind === "ginkgo" || kind === "snow") && GEO.runLeaves) {
      /* 02/12/2026 (v3): lá bạch quả vẽ bằng canvas (src/leaves.js). Lớp xa và giữa nằm sau nội dung;
         1–3 lá gần (to, mờ nhẹ) bay phía trước, không bắt chuột. Màu lá 244,196,48. */
      el = document.createElement("div"); el.id = "deco"; el.dataset.kind = kind; el.dataset.n = String(dens); el.setAttribute("aria-hidden", "true");
      el.innerHTML = '<canvas class="lf-back"></canvas>';
      var fr = document.createElement("canvas"); fr.id = "decofront"; fr.setAttribute("aria-hidden", "true");
      document.body.appendChild(el); document.body.appendChild(fr);
      sideFit();
      LEAF = GEO.runLeaves(el.firstChild, fr, kind === "snow"
        ? { shape: "snow", colors: ["#ffffff", "#f1f5f9", "#e2e8f0"], count: [160, 260, 380][dens - 1], size: 14, speed: 22, wind: 6, tumble: 10, slip: 15, layers: 3, opacity: 85, front: true, blur: true, seed: 5 }
        : { shape: "ginkgo", colors: ["#F4C430"], count: [30, 56, 90][dens - 1], size: 30, speed: 40, wind: -10, tumble: 60, slip: 55, layers: 3, opacity: 90, front: true, blur: true, seed: 33 });
      return;
    }
    el = document.createElement("div"); el.id = "deco"; el.dataset.kind = kind; el.dataset.n = String(dens); el.setAttribute("aria-hidden", "true");
    var h = "";
    if (kind === "ginkgo") {
      /* 02/12/2026: lá bạch quả v2 — 3 lớp độ sâu (xa: nhỏ, mờ, chậm; gần: to, rõ), lật 3D quanh cuống, gió thổi xiên theo đợt */
      var cnt = [10, 18, 28][dens - 1];
      h = '<div class="wind">';
      for (var q = 0; q < cnt; q++) {
        var layer = q % 3 === 0 ? "far" : q % 3 === 1 ? "mid" : "near", base = { far: 14, mid: 22, near: 32 }[layer], sz2 = base + Math.round(Math.random() * base * 0.4);
        var dur = { far: 26, mid: 19, near: 14 }[layer] + Math.random() * 8;
        h += '<span class="gk ' + layer + '" style="left:' + (Math.random() * 100).toFixed(1) + "%;width:" + sz2 + "px;height:" + Math.round(sz2 * 1.1) + "px;animation-duration:" + dur.toFixed(1) + "s;animation-delay:-" + (Math.random() * dur).toFixed(1) + 's"><i style="animation-duration:' + (2.4 + Math.random() * 2.8).toFixed(1) + "s;animation-delay:-" + (Math.random() * 3).toFixed(1) + 's">' + ginkgoSvg(q % GK_COLORS.length) + "</i></span>";
      }
      h += "</div>";
    } else if (kind === "sakura") {
      /* Cánh hoa đào và lá rẻ quạt (bạch quả) vẽ bằng SVG: rơi chéo, đong đưa, lật nghiêng như thật */
      var n = [10, 18, 26][dens - 1];
      for (var j = 0; j < n; j++) {
        var leaf = false, sz = leaf ? 18 + Math.round(Math.random() * 16) : 10 + Math.round(Math.random() * 8);
        h += '<span class="' + (leaf ? "gk" : "sk") + '" style="left:' + Math.round(Math.random() * 100) + "%;width:" + sz + "px;height:" + sz + "px;animation-duration:" + (leaf ? 14 + Math.random() * 10 : 10 + Math.random() * 8).toFixed(1) + "s;animation-delay:-" + (Math.random() * 20).toFixed(1) + 's"><i style="animation-duration:' + (2.2 + Math.random() * 2.6).toFixed(1) + "s;animation-delay:-" + (Math.random() * 3).toFixed(1) + 's">' + (leaf ? GINKGO[j % 3] : PETAL) + "</i></span>";
      }
    } else {
      var glyph = ["❄", "❅", "•", "❆"];
      for (var i = 0; i < 18; i++) {
        h += '<span style="left:' + Math.round(Math.random() * 100) + "%;animation-duration:" + (9 + Math.random() * 10).toFixed(1) + "s;animation-delay:-" + (Math.random() * 18).toFixed(1) + "s;font-size:" + (10 + Math.round(Math.random() * 10)) + 'px">' + glyph[i % 4] + "</span>";
      }
    }
    el.innerHTML = h; document.body.appendChild(el);
  }
  /* Ảnh: thu nhỏ còn tối đa 1920 px, nén JPEG để nhẹ */
  function prepareImage(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\//.test(file.type)) { reject(new Error("File không phải ảnh.")); return; }
      if (file.size > 25 * 1024 * 1024) { reject(new Error("Ảnh lớn hơn 25 MB.")); return; }
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var k = Math.min(1, 1920 / Math.max(img.width, img.height)), c = document.createElement("canvas");
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = function () { reject(new Error("Không đọc được ảnh.")); };
        img.src = fr.result;
      };
      fr.onerror = function () { reject(new Error("Không đọc được file.")); };
      fr.readAsDataURL(file);
    });
  }
  GEO.Theme = {
    PRESETS: PRESETS, FONTS: FONTS, DEFAULTS: DEFAULTS,
    get: function () { return cfg || load(); },
    set: function (patch) { cfg = Object.assign(cfg || load(), patch); save(); apply(); return cfg; },
    seasonNow: seasonNow,
    preset: function (k) { if (k !== "neutral") return; var p = PRESETS[k]; if (!p) return; cfg = Object.assign(cfg || load(), { preset: k, gA: "", gB: "", primary: p.primary, top: p.top, side: p.side, bgLight: p.bgLight, bgDark: p.bgDark }); save(); apply(); },
    reset: function () { cfg = Object.assign({}, DEFAULTS); save(); apply(); },
    apply: apply,
    loadImage: function () { return GEO.Repo.getMeta().then(function (m) { bgData = m.ui_bg_image || null; apply(); }).catch(function () {}); },
    setImage: function (file) { return prepareImage(file).then(function (d) { return GEO.Repo.setMeta("ui_bg_image", d).then(function () { bgData = d; cfg.bgImage = true; save(); apply(); return d.length; }); }); },
    removeImage: function () { return GEO.Repo.setMeta("ui_bg_image", null).then(function () { bgData = null; cfg.bgImage = false; save(); apply(); }); },
    hasImage: function () { return !!bgData; },
    imageUrl: function () { return bgData; },
    contrast: contrast,
    topDarkened: function () { return darkened; },
    /* Kiểm tra độ tương phản chữ trên nền hiện tại (chuẩn WCAG: chữ thường ≥ 4,5) */
    check: function () {
      var cs = getComputedStyle(document.documentElement), v = function (k) { return cs.getPropertyValue(k).trim(); };
      var ink = v("--ink"), mu = v("--muted"), sf = v("--surface"), bg = v("--bg"), bi = v("--bg-ink") || ink;
      function ok(c) { return /^#[0-9a-f]{6}$/i.test(c); }
      var rows = [];
      if (ok(ink) && ok(sf)) rows.push(["Chữ chính trên thẻ", contrast(ink, sf)]);
      if (ok(mu) && ok(sf)) rows.push(["Chữ phụ trên thẻ", contrast(mu, sf)]);
      if (ok(bi) && ok(bg) && !(cfg.bgImage && bgData)) rows.push(["Tiêu đề trang trên nền", contrast(bi, bg)]);
      return rows;
    }
  };
  load(); apply();
})();
