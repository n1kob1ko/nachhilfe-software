/* Federwacht – Glückskugel: Bonus nach jeder Boss-Welle */
(function () {
  "use strict";
  const A = window.Art, SX = window.Sfx;
  const TAU = Math.PI * 2;
  const BW = 300, BH = 440; // Brett in eigenen Einheiten
  let cv, ctx, el, W, H, sc, dpr, raf = 0, last = 0;
  let pegs = [], bumpers = [], slots = [], balls = [], pops = [], onDone = null, ended = false, glowT = 0, O = null;
  const imgs = {};
  const left = () => O.balls();

  function build() {
    pegs = [];
    const rows = 9;
    for (let r = 0; r < rows; r++) {
      const n = r % 2 ? 7 : 8, y = 70 + r * 30;
      for (let i = 0; i < n; i++) {
        const x = (r % 2 ? 37 : 18) + i * 38;
        if (Math.hypot(x - 80, y - 170) < 30 || Math.hypot(x - 220, y - 170) < 30) continue;
        pegs.push({ x, y, r: 5, hit: 0 });
      }
    }
    bumpers = [{ x: 80, y: 170, r: 20, hit: 0, kind: "egg" }, { x: 220, y: 170, r: 20, hit: 0, kind: "star" }];
    slots = O.slots;
  }
  const SLOT_TOP = 365, SLOT_W = BW / 5;

  function open(opts, done) {
    el = document.getElementById("plinko"); cv = document.getElementById("plCv"); ctx = cv.getContext("2d");
    O = opts; onDone = done; balls = []; pops = []; ended = false;
    build(); resize(); upd();
    el.classList.add("on");
    document.getElementById("plDone").classList.add("on");
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function resize() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    sc = Math.min(W / (BW + 22), H / (BH + 22));
  }
  function upd() {
    document.getElementById("plLeft").textContent = left();
    document.getElementById("plLoot").textContent = left() > 0 ? "Tippe oben, um eine Kugel fallen zu lassen" : "Keine Kugeln mehr: neue gibt es für Bosse und Wellen";
  }
  function drop(sx) {
    if (left() <= 0) { SX.S.error(); return; }
    const r = cv.getBoundingClientRect();
    const ox = (W - BW * sc) / 2;
    let x = (sx - r.left - ox) / sc; x = Math.max(14, Math.min(BW - 14, x));
    O.use(); balls.push({ x, y: 20, vx: (Math.random() - 0.5) * 30, vy: 0, r: 8, done: false, trail: [] });
    SX.S.pick(); SX.haptic(); upd();
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    glowT += dt;
    const sub = 5, h = dt / sub;
    for (const b of balls) {
      if (b.done) continue;
      for (let k = 0; k < sub; k++) step(b, h);
      b.trail.push([b.x, b.y]); if (b.trail.length > 8) b.trail.shift();
    }
    for (const p of pegs) p.hit = Math.max(0, p.hit - dt * 4);
    for (const p of bumpers) p.hit = Math.max(0, p.hit - dt * 3);
    for (const p of pops) { p.t += dt; }
    pops = pops.filter((p) => p.t < 1.6);
    draw();

  }
  function step(b, h) {
    b.vy += 900 * h; b.x += b.vx * h; b.y += b.vy * h;
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.6; }
    if (b.x > BW - b.r) { b.x = BW - b.r; b.vx = -Math.abs(b.vx) * 0.6; }
    for (const p of pegs) collide(b, p, 0.55, false);
    for (const p of bumpers) collide(b, p, 1.15, true);
    // Trennwände der Fächer
    if (b.y > SLOT_TOP - 6) {
      for (let i = 1; i < 5; i++) {
        const wx = i * SLOT_W;
        if (Math.abs(b.x - wx) < b.r + 2) { b.x = wx + (b.x < wx ? -(b.r + 2) : b.r + 2); b.vx = -b.vx * 0.5; }
      }
    }
    if (b.y > BH - 22 - b.r) {
      b.y = BH - 22 - b.r; b.vy = -b.vy * 0.3; b.vx *= 0.8;
      if (Math.abs(b.vy) < 40 && !b.done) land(b);
    }
  }
  function collide(b, p, rest, bump) {
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy), m = b.r + p.r;
    if (d >= m || d === 0) return;
    const nx = dx / d, ny = dy / d;
    b.x = p.x + nx * m; b.y = p.y + ny * m;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      b.vx -= (1 + rest) * vn * nx; b.vy -= (1 + rest) * vn * ny;
      b.vx += (Math.random() - 0.5) * 25;
      if (bump) { const sp = Math.max(380, Math.hypot(b.vx, b.vy)); const a = Math.atan2(b.vy, b.vx); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; }
      if (p.hit < 0.5) { p.hit = 1; bump ? (SX.S.hit(true), SX.haptic()) : tick(p.y); }
    }
  }
  let lastTick = 0;
  function tick(y) {
    const n = performance.now(); if (n - lastTick < 40) return; lastTick = n;
    SX.S.tapPitch ? SX.S.tapPitch(1400 - y * 1.5) : SX.S.tap();
  }
  function land(b) {
    b.done = true;
    const i = Math.max(0, Math.min(4, Math.floor(b.x / SLOT_W)));
    const s = slots[i];
    const res = O.land(s) || { txt: "" };
    if (s.k === "feather") { SX.S.coin(); setTimeout(() => SX.S.coin(), 90); } else SX.S.hatch();
    if (res.sp && !imgs[res.sp]) { const im = new Image(); im.src = O.img(res.sp); imgs[res.sp] = im; }
    pops.push({ x: (i + 0.5) * SLOT_W, y: SLOT_TOP - 16, t: 0, s, res });
    SX.haptic("big"); upd();
  }
  function draw() {
    const c = ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const ox = (W - BW * sc) / 2, oy = (H - BH * sc) / 2;
    c.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);
    // Brett
    A.rr(c, -8, -8, BW + 16, BH + 16, 26); c.fillStyle = A.lg(c, 0, 0, 0, BH, [[0, "#5b8cff"], [1, "#3047c8"]]); c.fill(); A.line(c, 5);
    A.rr(c, 0, 0, BW, BH, 20); c.fillStyle = A.lg(c, 0, 0, 0, BH, [[0, "#2a2a8f"], [1, "#3d2fa8"]]); c.fill();
    // Sternenmuster
    c.fillStyle = "rgba(255,255,255,0.06)";
    for (let i = 0; i < 18; i++) { const x = (i * 71) % BW, y = 40 + ((i * 113) % 320); star(c, x, y, 9); c.fill(); }
    // Lichterkette oben
    for (let i = 0; i < 12; i++) { const x = 14 + i * 25.6, on = Math.floor(glowT * 4 + i) % 2; A.ell(c, x, 10, 4, 4); c.fillStyle = on ? "#bff4ff" : "#6f7fe0"; c.fill(); }
    // Einwurf-Zone
    c.fillStyle = "rgba(255,255,255,0.06)"; c.fillRect(0, 18, BW, 32);
    c.font = "800 12px " + FONT; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "rgba(255,255,255,0.55)";
    if (left() > 0) c.fillText("▼ hier antippen ▼", BW / 2, 36);
    // Stifte
    for (const p of pegs) {
      A.ell(c, p.x, p.y + 1.5, p.r, p.r); c.fillStyle = "rgba(0,0,0,0.35)"; c.fill();
      A.ell(c, p.x, p.y, p.r + p.hit * 2, p.r + p.hit * 2); c.fillStyle = p.hit > 0 ? "#ffffff" : A.rg(c, p.x - 1.5, p.y - 1.5, 0, p.r, [[0, "#ffffff"], [1, "#9aa8c8"]]); c.fill();
      A.line(c, 1.4);
    }
    // Bumper
    for (const p of bumpers) {
      const rr0 = p.r + p.hit * 4;
      A.ell(c, p.x, p.y, rr0 + 6, rr0 + 6); c.fillStyle = "rgba(160,220,255," + (0.2 + p.hit * 0.4) + ")"; c.fill();
      A.ell(c, p.x, p.y, rr0, rr0); c.fillStyle = A.rg(c, p.x - 6, p.y - 6, 0, rr0, p.kind === "egg" ? [[0, "#e9fbff"], [1, "#3f8cff"]] : [[0, "#efe6ff"], [1, "#7a4cff"]]); c.fill(); A.line(c, 3);
      if (p.kind === "egg") A.drawEgg(c, p.x, p.y, 9, 1, 0, false); else { star(c, p.x, p.y, 10); c.fillStyle = "#fff"; c.fill(); A.line(c, 1.5); }
    }
    // Fächer
    for (let i = 0; i < 5; i++) {
      const s = slots[i], x = i * SLOT_W;
      A.rr(c, x + 3, SLOT_TOP, SLOT_W - 6, BH - SLOT_TOP - 4, 10);
      c.fillStyle = s.k === "rare" ? A.lg(c, 0, SLOT_TOP, 0, BH, [[0, "#ffe7a3"], [1, "#e0a92e"]]) : s.k === "card" ? A.lg(c, 0, SLOT_TOP, 0, BH, [[0, "#7fc4ff"], [1, "#3a78e0"]]) : A.lg(c, 0, SLOT_TOP, 0, BH, [[0, "#6f63e8"], [1, "#4a3bc0"]]);
      c.fill(); A.line(c, 2.5);
      const cx = x + SLOT_W / 2, cy = SLOT_TOP + 26;
      if (s.k === "feather") { c.save(); c.translate(cx, cy); c.rotate(-0.6); A.drawFeather(c, 13, "#bfe3ff"); c.restore(); }
      else { // Karte
        c.save(); c.translate(cx, cy); c.rotate(s.k === "rare" ? 0.12 : -0.08);
        A.rr(c, -11, -15, 22, 30, 5); c.fillStyle = s.k === "rare" ? "#fff3c4" : "#e8f4ff"; c.fill(); A.line(c, 2.2);
        if (s.k === "rare") { star(c, 0, 0, 8); c.fillStyle = "#e0a92e"; c.fill(); A.line(c, 1.2); }
        else { c.font = "900 16px " + FONT; c.fillStyle = "#3a78e0"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", 0, 1); }
        c.restore();
      }
      c.font = "900 13px " + FONT; c.lineWidth = 3; c.strokeStyle = "#1a2b4c"; c.strokeText(s.lbl, cx, BH - 18); c.fillStyle = "#fff"; c.fillText(s.lbl, cx, BH - 18);
    }
    for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(i * SLOT_W, SLOT_TOP - 6); c.lineTo(i * SLOT_W, BH - 4); A.line(c, 4, "#1a2b4c"); c.beginPath(); c.moveTo(i * SLOT_W, SLOT_TOP - 6); c.lineTo(i * SLOT_W, BH - 4); A.line(c, 2, "#dfe7f5"); }
    // Kugeln
    for (const b of balls) {
      b.trail.forEach((t, k) => { A.ell(c, t[0], t[1], b.r * (k / 8), b.r * (k / 8)); c.fillStyle = "rgba(190,240,255," + (k / 8) * 0.35 + ")"; c.fill(); });
      A.ell(c, b.x, b.y, b.r, b.r); c.fillStyle = A.rg(c, b.x - 3, b.y - 3, 0, b.r, [[0, "#ffffff"], [0.6, "#cfeeff"], [1, "#6fb0ff"]]); c.fill(); A.line(c, 2);
    }
    // Gewinn-Popups
    for (const p of pops) {
      const u = p.t / 1.6, y = p.y - u * 60;
      c.globalAlpha = Math.max(0, 1 - u * u);
      const im = p.res.sp && imgs[p.res.sp];
      if (im && im.complete) c.drawImage(im, p.x - 26, y - 62, 52, 52);
      c.font = "900 15px " + FONT; c.lineWidth = 4; c.strokeStyle = "#1a2b4c"; c.textAlign = "center";
      const x = Math.max(60, Math.min(BW - 60, p.x));
      c.strokeText(p.res.txt, x, y); c.fillStyle = p.s.k === "feather" ? "#bfe3ff" : "#ffffff"; c.fillText(p.res.txt, x, y);
      c.globalAlpha = 1;
    }
  }
  function star(c, x, y, s) {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.45 : s, a = i / 10 * TAU - Math.PI / 2; i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath();
  }
  const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, sans-serif';
  function close() {
    cancelAnimationFrame(raf);
    el.classList.remove("on");
    const cb = onDone; onDone = null;
    if (cb) cb();
  }
  function init() {
    const c = document.getElementById("plCv");
    c.addEventListener("pointerdown", (e) => { SX.init(); drop(e.clientX); });
    document.getElementById("plDone").addEventListener("click", () => { SX.S.tap(); close(); });
    window.addEventListener("resize", () => { if (el && el.classList.contains("on")) resize(); });
  }
  init();
  window.Plinko = { open };
})();
