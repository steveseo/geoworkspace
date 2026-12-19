/* Lá rơi vẽ bằng canvas — dựa trên "Falling Leaves Generator", agent skill @mengto/falling-leaves (MIT).
   Không dùng thư viện. Tự dừng khi tab ẩn hoặc canvas khuất; người dùng chọn giảm chuyển động thì chỉ vẽ một khung đứng yên.
   02/12/2026: đưa vào GEO Workspace cho hiệu ứng lá bạch quả (GEO.runLeaves). */
window.GEO = window.GEO || {};
GEO.runLeaves = function runLeaves(back, front, cfg) {
  "use strict";
  if (!back || !back.getContext) return null;
  var TAU = Math.PI * 2, win = window, doc = document;
  var reduce = !!(win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var still = !!cfg.still || reduce, seed = (Number(cfg.seed) >>> 0) || 1;
  function rnd() { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  function between(lo, hi) { return lo + (hi - lo) * rnd(); }
  function rgb(h) { var n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(c, d, t) { return [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, c[2] + (d[2] - c[2]) * t]; }
  function css(c, a) { return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (a == null ? 1 : a) + ")"; }
  var ALL = [
    { name: "far", scale: [0.3, 0.5], alpha: [0.22, 0.4], fall: 0.55, near: false },
    { name: "mid", scale: [0.5, 0.85], alpha: [0.46, 0.78], fall: 1, near: false },
    { name: "near", scale: [1.05, 1.9], alpha: [0.5, 0.82], fall: 1.6, near: true }
  ];
  var n = Math.max(1, Math.min(3, Math.round(cfg.layers) || 3));
  var layers = n === 1 ? [ALL[1]] : n === 2 ? [ALL[0], ALL[1]] : ALL;
  var share = n === 1 ? [1] : n === 2 ? [0.4, 0.6] : [0.35, 0.5, 0.15];
  var size = Math.max(4, Number(cfg.size) || 28), op = Math.max(0.05, Math.min(1, (Number(cfg.opacity) || 90) / 100));
  var fallPx = 20 + (Number(cfg.speed) || 0) * 1.2, windPx = (Number(cfg.wind) || 0) * 0.6;
  var spinBase = 0.4 + (Number(cfg.tumble) || 0) / 100 * 3.6, slipPx = (Number(cfg.slip) || 0) / 100 * 110;
  var tumbleOn = (Number(cfg.tumble) || 0) > 0;

  function outline(x, kind, r) {
    x.beginPath();
    if (kind === "ginkgo") {
      x.moveTo(0, 0.42 * r);
      x.arc(0, 0.42 * r, 1.22 * r, -Math.PI * 0.81, -Math.PI * 0.53);
      x.lineTo(0, -0.38 * r);
      x.arc(0, 0.42 * r, 1.22 * r, -Math.PI * 0.47, -Math.PI * 0.19);
      x.closePath();
    } else if (kind === "petal") {
      x.moveTo(0, 0.85 * r);
      x.bezierCurveTo(-0.95 * r, 0.2 * r, -0.75 * r, -0.95 * r, -0.14 * r, -0.82 * r);
      x.lineTo(0, -0.6 * r);
      x.lineTo(0.14 * r, -0.82 * r);
      x.bezierCurveTo(0.75 * r, -0.95 * r, 0.95 * r, 0.2 * r, 0, 0.85 * r);
    } else {
      x.arc(0, 0, 0.5 * r, 0, TAU);
    }
  }
  function veins(x, kind, r) {
    x.beginPath();
    if (kind === "ginkgo") {
      for (var i = -3; i <= 3; i++) { var a = -Math.PI / 2 + i * 0.13; x.moveTo(0, 0.42 * r); x.lineTo(Math.cos(a) * 1.1 * r, 0.42 * r + Math.sin(a) * 1.1 * r); }
      x.moveTo(0, 0.42 * r); x.lineTo(0, 0.95 * r);
    } else if (kind === "petal") {
      x.moveTo(0, 0.8 * r); x.lineTo(0, -0.2 * r);
    }
  }
  function bake(hex, isBack, px) {
    var c = doc.createElement("canvas"); c.width = px; c.height = px;
    var x = c.getContext("2d"), r = px * 0.48, base = rgb(hex), kind = cfg.shape;
    var gr = base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11;
    var col = isBack ? mix(mix(base, [gr, gr, gr], 0.45), [255, 255, 255], 0.18) : base; /* mặt dưới lá nhạt và xỉn hơn */
    x.translate(px / 2, px / 2);
    if (kind === "snow") { /* bông tuyết: chấm tròn mềm, sáng ở tâm và mờ dần ra mép */
      var g = x.createRadialGradient(0, 0, 0, 0, 0, 0.5 * r);
      g.addColorStop(0, css(col, isBack ? 0.85 : 1)); g.addColorStop(0.55, css(col, isBack ? 0.6 : 0.75)); g.addColorStop(1, css(col, 0));
      x.fillStyle = g; outline(x, kind, r); x.fill();
      return c;
    }
    x.fillStyle = css(col);
    outline(x, kind, r); x.fill();
    x.strokeStyle = css(mix(col, [0, 0, 0], isBack ? 0.14 : 0.32), isBack ? 0.55 : 0.8);
    x.lineWidth = Math.max(1, r * 0.035); x.lineCap = "round";
    veins(x, kind, r); x.stroke();
    return c;
  }
  var colors = (cfg.colors && cfg.colors.length ? cfg.colors : ["#c2361a"]).slice(0, 6), sprites = [];
  var spritePx = Math.min(256, Math.max(16, Math.ceil(size * (n === 3 ? 1.9 : 0.85) * 2)));
  var bctx = back.getContext("2d"), fctx = front && front.getContext ? front.getContext("2d") : null;
  var W = 0, H = 0, dpr = 1, leaves = [];
  var raf = 0, last = 0, running = false, visible = !doc.hidden, stopped = false;

  function spawn(l, L, anywhere) {
    var s = size * between(L.scale[0], L.scale[1]);
    l.L = L; l.s = s;
    l.x = between(-s, W + s);
    l.y = anywhere ? between(-s, H + s) : -s - between(0, H * 0.25);
    l.fall = fallPx * L.fall * between(0.75, 1.25);
    l.spin = between(0, TAU);
    l.spinRate = tumbleOn ? spinBase * between(0.6, 1.4) * (rnd() < 0.5 ? -1 : 1) : 0;
    l.roll = between(0, TAU);
    l.rollRate = between(-0.8, 0.8) * (0.25 + (Number(cfg.tumble) || 0) / 100);
    l.slip = slipPx * (L.near ? 1.3 : L.fall) * between(0.6, 1.4);
    l.wind = windPx * L.fall * between(0.8, 1.2);
    l.alpha = between(L.alpha[0], L.alpha[1]) * op;
    l.c = Math.floor(rnd() * sprites.length);
    return l;
  }
  function build() {
    leaves = [];
    var k = Math.max(0.5, Math.min(1.3, Math.sqrt((W * H) / (1440 * 900))));
    layers.forEach(function (L, i) {
      var count = Math.round((Number(cfg.count) || 0) * share[i] * k);
      if (L.near) count = Math.min(3, Math.max(1, count));
      for (var j = 0; j < count; j++) leaves.push(spawn({}, L, true));
    });
  }
  function fit() {
    var r = back.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
    if (w < 2 || h < 2) return false;
    dpr = Math.min(2, win.devicePixelRatio || 1);
    [back, front].forEach(function (c) { if (c && c.getContext) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } });
    var changed = w !== W || h !== H; W = w; H = h;
    return changed || !leaves.length;
  }
  function step(dt) {
    for (var i = 0; i < leaves.length; i++) {
      var l = leaves[i];
      l.spin += l.spinRate * dt;
      l.roll += l.rollRate * dt;
      l.x += (Math.sin(l.spin) * l.slip + l.wind) * dt; /* trượt ngang sinh ra từ chính cú lật */
      l.y += l.fall * dt;
      if (l.y - l.s > H) spawn(l, l.L, false);
      if (l.x < -l.s * 2) l.x += W + l.s * 4; else if (l.x > W + l.s * 2) l.x -= W + l.s * 4;
    }
  }
  function paint(x, near) {
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (near && cfg.blur) x.filter = "blur(1.5px)";
    for (var i = 0; i < leaves.length; i++) {
      var l = leaves[i];
      if (!!(l.L.near && fctx && cfg.front !== false) !== near) continue;
      var t = Math.cos(l.spin), sp = sprites[l.c];
      x.save();
      x.translate(l.x, l.y);
      x.rotate(l.roll);
      x.scale(tumbleOn ? t : 1, 1);
      x.globalAlpha = l.alpha;
      x.drawImage(tumbleOn && t < 0 ? sp.back : sp.face, -l.s / 2, -l.s / 2, l.s, l.s);
      x.restore();
    }
    if (near && cfg.blur) x.filter = "none";
  }
  function draw() {
    bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.clearRect(0, 0, back.width, back.height);
    if (fctx) { fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.clearRect(0, 0, front.width, front.height); }
    paint(bctx, false);
    if (fctx && cfg.front !== false) paint(fctx, true);
  }
  function frame(now) {
    raf = 0;
    if (!running) return;
    var dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    step(dt); draw();
    raf = win.requestAnimationFrame(frame);
  }
  function play() { if (still || running || stopped || !visible || !W) return; running = true; last = 0; raf = win.requestAnimationFrame(frame); }
  function pause() { running = false; if (raf) win.cancelAnimationFrame(raf); raf = 0; }
  function relayout() { if (stopped) return; if (fit()) build(); draw(); play(); }

  colors.forEach(function (h) { sprites.push({ face: bake(h, false, spritePx), back: bake(h, true, spritePx) }); });
  var ro = win.ResizeObserver ? new win.ResizeObserver(relayout) : null;
  if (ro) ro.observe(back); else win.addEventListener("resize", relayout);
  function onVis() { visible = !doc.hidden; if (visible) play(); else pause(); }
  doc.addEventListener("visibilitychange", onVis);
  relayout();
  return {
    stop: function () {
      stopped = true; pause();
      if (ro) ro.disconnect(); else win.removeEventListener("resize", relayout);
      doc.removeEventListener("visibilitychange", onVis);
    }
  };
};
