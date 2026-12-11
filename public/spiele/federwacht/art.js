/* Federwacht – gezeichnete Grafik (Vögel, Krabbler, Nestbaum, Wald).
   Alles in Welt-Einheiten gezeichnet: 1 = eine Feldbreite. */
(function () {
  "use strict";
  const TAU = Math.PI * 2;
  const OL = "#1a2b4c"; // Umrissfarbe

  // ---------- Stufen der Vögel ----------
  // Rangstufen (gelten für jede Vogelart)
  const TIERS = [
    null,
    { name: "Küken", title: "Flauschküken", proj: "feather" },
    { name: "Knirps", title: "erste Waffe", proj: "pebble" },
    { name: "Knappe", title: "Lederkappe", proj: "seed" },
    { name: "Wache", title: "Eisenhelm", proj: "dart" },
    { name: "Lanzer", title: "Kettenhemd", proj: "ice" },
    { name: "Ritter", title: "Plattenrüstung", proj: "crescent" },
    { name: "Paladin", title: "Umhang und Schulterplatten", proj: "hammer" },
    { name: "Kommandant", title: "Flügelhelm und Saphir", proj: "blade" },
    { name: "Sturmherr", title: "Kristallrüstung", proj: "bolt" },
    { name: "Himmelskönig", title: "Krone und blaues Feuer", proj: "fire" },
  ];
  // Vogelarten
  const SPECIES = {
    meise: { acc: "#5fa8ff", name: "Blaumeise", rar: 0, el: "Allround", body: "#4f9be8", dark: "#2a6fc0", belly: "#ffe36b", wing: "#3f8bdc", feet: "#7d8db0",
      form: { bx: 1, by: 0.95, tail: "round", beak: "small", gear: "knight" }, dmg: 1, rate: 1, range: 0, skill: "Ausgewogen. Bekommt mit jeder Stufe neue Kräfte: Eis, Hammer, Blitz und Feuer." },
    specht: { acc: "#ff7b7b", name: "Grünspecht", rar: 0, el: "Tempo", body: "#5cc98a", dark: "#2a8a5a", belly: "#eef8c8", wing: "#3fae72", feet: "#8d97a8", crest: "specht",
      form: { bx: 0.86, by: 1.06, tail: "spike", beak: "chisel", gear: "spear" }, dmg: 0.55, rate: 1.75, range: -0.1, skill: "Hackt blitzschnell: fast doppelt so viele Angriffe." },
    eisvogel: { acc: "#ffb070", name: "Eisvogel", rar: 1, el: "Eis", body: "#1f9ee6", dark: "#1662a8", belly: "#ff9f52", wing: "#1f7fcc", feet: "#ff7a4a", crest: "eisvogel",
      form: { bx: 1.02, by: 0.86, tail: "stub", beak: "dagger", gear: "trident" }, dmg: 0.9, rate: 1, range: 0, slow: true, skill: "Jeder Treffer verlangsamt Krabbler." },
    falke: { acc: "#ffd166", name: "Wanderfalke", rar: 1, el: "Fernschuss", body: "#7487aa", dark: "#3f4e70", belly: "#f6f7fb", wing: "#56688e", feet: "#ffd23f", crest: "falke",
      form: { bx: 0.9, by: 1.03, tail: "long", beak: "hook", gear: "bow" }, dmg: 1.35, rate: 0.75, range: 1.3, skill: "Riesige Reichweite und harte Treffer." },
    eule: { acc: "#c49bff", name: "Sturmeule", rar: 2, el: "Blitz", body: "#8b7fd6", dark: "#55479e", belly: "#ece6ff", wing: "#7062c4", feet: "#ffcf6b", crest: "eule",
      form: { bx: 1.1, by: 0.97, tail: "owl", beak: "owl", gear: "staff" }, dmg: 0.8, rate: 0.9, range: 0.2, chain: true, skill: "Jeder Angriff ist ein Kettenblitz, der auf weitere Krabbler überspringt." },
    pfau: { acc: "#2fd1b0", name: "Sternenpfau", rar: 3, el: "Glück", body: "#2a72d6", dark: "#173f8c", belly: "#bff3e6", wing: "#22a08e", feet: "#9aa6bd", crest: "pfau",
      form: { bx: 0.92, by: 1.0, tail: "fan", beak: "pale", gear: "scepter" }, dmg: 1, rate: 1, range: 0.1, crit: 0.3, skill: "30 % Chance auf dreifachen Volltreffer." },
  };
  // Farbvarianten (Skins), freigeschaltet über Erfolge
  const PAL = {
    ozean: { n: "Ozean", body: "#2bb3c9", dark: "#16708a", wing: "#1f95b0", acc: "#6fe8ff" },
    polar: { n: "Polar", body: "#dfeaf8", dark: "#8aa3c8", wing: "#c3d4ee", acc: "#9fd8ff" },
    nacht: { n: "Nachtflug", body: "#3c4a9e", dark: "#1d2560", wing: "#2e3a86", acc: "#9fb4ff" },
    bluete: { n: "Blüte", body: "#b49cf0", dark: "#7a5cc8", wing: "#9a82e6", acc: "#ffb3d9" },
  };
  const SKIN = {};
  const RARITY = [{ n: "Gewöhnlich", c: "#8fd0ff" }, { n: "Selten", c: "#7fe3a8" }, { n: "Episch", c: "#c49bff" }, { n: "Legendär", c: "#ffd166" }];
  let curAcc = "#5fa8ff";
  function mix(a, b, u) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - u) + ((pb >> sh) & 255) * u);
    return "#" + ((1 << 24) + (ch(16) << 16) + (ch(8) << 8) + ch(0)).toString(16).slice(1);
  }
  const MAXT = 10;
  const ESC = 1.3; // Gegner-Größe

  function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function line(c, w, col) { c.lineWidth = w; c.strokeStyle = col || OL; c.lineJoin = "round"; c.lineCap = "round"; c.stroke(); }
  function fill(c, col) { c.fillStyle = col; c.fill(); }
  function rg(c, x, y, r0, r1, stops) { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach((s, i) => g.addColorStop(s[0], s[1])); return g; }
  function lg(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s) => g.addColorStop(s[0], s[1])); return g; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

  // Metall leicht in der Farbe der Vogelart getönt, damit jede Art ihre eigene Rüstung hat
  const METAL = (c, x0, y0, x1, y1) => lg(c, x0, y0, x1, y1, [[0, "#f4f8ff"], [0.45, mix("#b9c7dc", curAcc, 0.28)], [1, mix("#7486a3", curAcc, 0.32)]]);
  const STEEL_DARK = "#5b6c88";

  // ---------- Vogel ----------
  // zeichnet einen Vogel mit Körperradius r um (0,0), Blick nach rechts
  function drawBird(c, t, r, blink, spId) {
    let SP = SPECIES[spId] || SPECIES.meise; const F = SP.form;
    if (SKIN[spId] && PAL[SKIN[spId]]) SP = Object.assign({}, SP, PAL[SKIN[spId]]);
    curAcc = SP.acc;
    const sh = Math.min(0.35, (t - 1) * 0.035);
    const T = { body: mix(SP.body, SP.dark, sh), dark: mix(SP.dark, "#14213d", sh * 0.6), belly: SP.belly, wing: mix(SP.wing, SP.dark, sh) };
    const lw = r * 0.1;
    const bx = r * F.bx, by = r * F.by;
    const top = -by; // Scheitel

    // Aura
    if (t >= 9) {
      c.fillStyle = rg(c, 0, 0, r * 0.4, r * 1.75, t === 10
        ? [[0, "rgba(120,200,255,0.55)"], [0.6, "rgba(140,120,255,0.25)"], [1, "rgba(140,120,255,0)"]]
        : [[0, "rgba(150,230,255,0.5)"], [1, "rgba(120,200,255,0)"]]);
      ell(c, 0, 0, r * 1.75, r * 1.75); c.fill();
    }
    // Umhang
    if (t === 7 || t === 8) {
      c.beginPath();
      c.moveTo(-r * 0.2, -r * 0.55);
      c.bezierCurveTo(-r * 1.2, -r * 0.4, -r * 1.35, r * 0.6, -r * 1.05, r * 1.05);
      c.lineTo(-r * 0.55, r * 0.85); c.lineTo(-r * 0.3, r * 1.05);
      c.bezierCurveTo(0, r * 0.5, r * 0.1, 0, -r * 0.2, -r * 0.55);
      c.fillStyle = lg(c, -r, -r, -r * 0.3, r, t === 8 ? [[0, mix(SP.acc, "#2a3fa8", 0.55)], [1, "#2a3fa8"]] : [[0, mix(SP.acc, "#2e6ad0", 0.5)], [1, "#2e6ad0"]]);
      c.fill(); line(c, lw);
    }
    // Phönix-Flammenflügel
    if (t === 10) {
      for (let i = 0; i < 3; i++) {
        const a = -0.5 + i * 0.45;
        c.save(); c.rotate(a);
        c.beginPath(); c.moveTo(-r * 0.6, 0);
        c.bezierCurveTo(-r * 1.3, -r * 0.4, -r * 1.7, -r * 0.1, -r * 2.0, -r * 0.35);
        c.bezierCurveTo(-r * 1.6, r * 0.15, -r * 1.2, r * 0.3, -r * 0.6, r * 0.2);
        c.closePath();
        c.fillStyle = lg(c, -r * 2, 0, -r * 0.6, 0, [[0, "rgba(160,120,255,0.2)"], [0.5, "#7d8cff"], [1, "#9fe6ff"]]);
        c.fill(); line(c, lw * 0.8);
        c.restore();
      }
    }
    drawTail(c, F.tail, t, r, lw, T, bx);
    // Füße
    c.fillStyle = SP.feet;
    for (const fx of [-r * 0.22, r * 0.22]) {
      ell(c, fx, by * 0.97, r * 0.2, r * 0.1); c.fill(); line(c, lw * 0.8);
      if (F.beak === "hook" || F.beak === "owl") { for (const k of [-0.12, 0, 0.12]) { ell(c, fx + r * k + r * 0.03, by * 0.97 + r * 0.08, r * 0.035, r * 0.03); fill(c, OL); } }
    }
    // Körper
    ell(c, 0, 0, bx, by);
    c.fillStyle = rg(c, -r * 0.3, -r * 0.45, r * 0.1, r * 1.25, t === 10
      ? [[0, "#e6f6ff"], [0.5, T.body], [1, T.dark]]
      : [[0, lighten(T.body, 0.35)], [0.55, T.body], [1, T.dark]]);
    c.fill();
    c.save(); ell(c, 0, 0, bx, by); c.clip();
    // Bauch
    ell(c, r * 0.28, r * 0.45, bx * 0.68, by * 0.62);
    c.fillStyle = rg(c, r * 0.2, r * 0.2, r * 0.05, r * 0.85, [[0, lighten(T.belly, 0.55)], [1, T.belly]]); c.fill();
    drawMarks(c, spId, t, r, lw, T, bx, by);
    if (t >= 5) drawChest(c, t, r, lw);
    c.restore();
    ell(c, 0, 0, bx, by); line(c, lw);

    // Schild nur beim Ritter (Blaumeise)
    if (F.gear === "knight") {
      if (t === 4) drawRoundShield(c, -r * 0.55, r * 0.35, r * 0.48, lw);
      if (t === 6) drawKiteShield(c, -r * 0.58, r * 0.28, r * 0.5, lw);
    }
    drawWing(c, F.tail, t, r, lw, T);
    // Schulterplatten
    if (t >= 7 && t <= 9) {
      c.save(); c.translate(-r * 0.2, -r * 0.05);
      c.beginPath(); c.arc(0, 0, r * 0.32, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(0, r * 0.18, -r * 0.31, -r * 0.03);
      c.fillStyle = t === 9 ? lg(c, 0, -r * 0.3, 0, r * 0.1, [[0, "#e6fdff"], [1, "#5fd2f0"]]) : METAL(c, 0, -r * 0.3, 0, r * 0.1);
      c.fill(); line(c, lw);
      if (t === 8) { ell(c, 0, -r * 0.12, r * 0.06, r * 0.06); fill(c, SP.acc); line(c, lw * 0.5); }
      c.restore();
    }

    // Gesicht
    const owl = F.beak === "owl";
    const eyY = -r * 0.2;
    const eyes = owl ? [[r * 0.04, r * 0.25], [r * 0.6, r * 0.23]] : F.beak === "dagger" ? [[r * 0.06, r * 0.21], [r * 0.5, r * 0.19]] : [[r * 0.1, r * 0.23], [r * 0.56, r * 0.2]];
    for (const [ex, er] of eyes) {
      if (blink) {
        c.beginPath(); c.moveTo(ex - er * 0.8, eyY + er * 0.1); c.quadraticCurveTo(ex, eyY + er * 0.7, ex + er * 0.8, eyY + er * 0.1); line(c, lw * 0.9);
      } else {
        if (owl) { ell(c, ex, eyY, er * 1.32, er * 1.38); fill(c, "#ffb347"); line(c, lw * 0.6); }
        if (F.beak === "hook") { ell(c, ex, eyY, er * 1.18, er * 1.26); fill(c, "#ffd23f"); line(c, lw * 0.5); }
        ell(c, ex, eyY, er, er * 1.12); fill(c, "#ffffff"); line(c, lw * 0.75);
        ell(c, ex + er * 0.2, eyY + er * 0.12, er * 0.62, er * 0.7); fill(c, "#14213d");
        ell(c, ex + er * 0.35, eyY - er * 0.18, er * 0.24, er * 0.24); fill(c, "#ffffff");
        ell(c, ex + er * 0.02, eyY + er * 0.4, er * 0.12, er * 0.12); fill(c, "rgba(255,255,255,0.8)");
      }
    }
    // Brauen: Falke immer grimmig, sonst ab Stufe 4
    if (((t >= 4 && t <= 9) || F.beak === "hook") && !blink) {
      const [e1, e2] = eyes;
      c.beginPath(); c.moveTo(e1[0] - r * 0.18, eyY - r * 0.33); c.lineTo(e1[0] + r * 0.14, eyY - r * 0.25);
      c.moveTo(e2[0] - r * 0.12, eyY - r * 0.24); c.lineTo(e2[0] + r * 0.16, eyY - r * 0.32); line(c, lw * 0.9);
    }
    // Bäckchen
    if (!owl && F.beak !== "hook") {
      ell(c, -r * 0.08, r * 0.08, r * 0.11, r * 0.065); fill(c, "rgba(255,140,170,0.45)");
      ell(c, r * 0.8, r * -0.02, r * 0.07, r * 0.05); fill(c, "rgba(255,140,170,0.45)");
    }
    drawBeak(c, F.beak, r, lw);

    if (owl) drawEars(c, r, lw, T);
    drawCrest(c, SP.crest, t, r, lw);
    c.save(); c.translate(0, -r * 0.1 - (by - r * 0.95));
    if (owl && t >= 2 && t <= 9) drawWizardHat(c, t, r, lw); else drawHead(c, t, r, lw);
    c.restore();
    if (F.gear === "knight") drawWeapon(c, t, r, lw); else drawGear(c, F.gear, t, r, lw);

    // Küken: Flaumbüschel
    if (t === 1 && !SP.crest) {
      c.beginPath(); c.moveTo(r * 0.05, top + r * 0.05); c.quadraticCurveTo(r * 0.1, top - r * 0.3, r * 0.3, top - r * 0.25);
      c.moveTo(r * 0.1, top + r * 0.03); c.quadraticCurveTo(-r * 0.15, top - r * 0.3, -r * 0.05, top - r * 0.35); line(c, lw * 0.9);
    }
  }

  // Schwanz je Art
  function drawTail(c, kind, t, r, lw, T, bx) {
    const feather = (a, len, wid, col, tip) => {
      c.save(); c.rotate(a);
      c.beginPath(); c.moveTo(-bx * 0.6, -r * wid);
      if (tip) { c.lineTo(-r * len, -r * wid * 0.2); c.lineTo(-r * (len + 0.12), 0); c.lineTo(-r * len, r * wid * 0.2); }
      else { c.quadraticCurveTo(-r * (len - 0.1), -r * (wid + 0.08), -r * len, 0); c.quadraticCurveTo(-r * (len - 0.1), r * (wid + 0.08), -bx * 0.6, r * wid); }
      c.lineTo(-bx * 0.6, r * wid); c.closePath(); fill(c, col); line(c, lw * 0.9);
      c.restore();
    };
    if (kind === "fan") {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = -1.45 + i * (1.65 / (n - 1));
        c.save(); c.rotate(Math.PI + a);
        c.beginPath(); c.moveTo(0, -r * 0.14); c.quadraticCurveTo(r * 1.15, -r * 0.36, r * 1.7, 0); c.quadraticCurveTo(r * 1.15, r * 0.36, 0, r * 0.14); c.closePath();
        c.fillStyle = lg(c, 0, 0, r * 1.7, 0, [[0, "#17508f"], [0.7, "#22a08e"], [1, "#5fe6c8"]]); c.fill(); line(c, lw * 0.8);
        ell(c, r * 1.38, 0, r * 0.16, r * 0.13); fill(c, "#7ff0d8"); line(c, lw * 0.5);
        ell(c, r * 1.38, 0, r * 0.1, r * 0.085); fill(c, "#ffd166");
        ell(c, r * 1.39, 0, r * 0.055, r * 0.05); fill(c, "#1b3f8a");
        c.restore();
      }
      return;
    }
    if (kind === "spike") { for (const a of [-0.55, -0.3, -0.05]) feather(a - 0.15, 1.3 + t * 0.02, 0.1, T.dark, true); return; }
    if (kind === "stub") { for (const a of [-0.15, 0.12]) feather(a, 1.0, 0.11, T.dark, false); return; }
    if (kind === "long") {
      for (const a of [-0.18, 0.06]) {
        feather(a, 1.65 + t * 0.03, 0.12, T.dark, false);
        c.save(); c.rotate(a);
        for (let k = 0; k < 3; k++) { c.beginPath(); const x = -r * (1.0 + k * 0.2); c.moveTo(x, -r * 0.1); c.lineTo(x - r * 0.04, r * 0.1); line(c, lw * 0.6, "rgba(255,255,255,0.55)"); }
        c.restore();
      }
      return;
    }
    if (kind === "owl") { for (let i = 0; i < 5; i++) feather(-0.45 + i * 0.22, 1.08, 0.13, T.dark, false); return; }
    // round (Meise)
    const n = t >= 6 ? 4 : 3;
    for (let i = 0; i < n; i++) feather(-0.35 + i * (0.7 / (n - 1)), 1.35 + t * 0.03, 0.12, T.dark, false);
  }

  // Muster und Gesichtszeichnung (im Körper-Clip)
  function drawMarks(c, sp, t, r, lw, T, bx, by) {
    if (sp === "meise") {
      ell(c, r * 0.36, -r * 0.2, r * 0.56, r * 0.36); fill(c, "#ffffff");
      c.beginPath(); c.moveTo(r * 0.95, -r * 0.12); c.quadraticCurveTo(r * 0.35, -r * 0.3, -r * 0.4, -r * 0.18); line(c, lw * 1.5, "#1f2f5c");
      c.beginPath(); c.moveTo(-r * 0.2, r * 0.12); c.quadraticCurveTo(r * 0.4, r * 0.2, r * 0.95, r * 0.08); line(c, lw * 1.3, "#1f2f5c");
      c.beginPath(); c.moveTo(-r * 0.7, -r * 0.5); c.quadraticCurveTo(r * 0.2, -r * 0.62, r * 0.98, -r * 0.42); line(c, lw * 0.8, "rgba(255,255,255,0.7)");
    } else if (sp === "specht") {
      ell(c, r * 0.42, -r * 0.2, r * 0.42, r * 0.22); fill(c, "#1d2a3a");
      c.beginPath(); c.moveTo(r * 0.45, r * 0.02); c.quadraticCurveTo(r * 0.2, r * 0.3, -r * 0.05, r * 0.28); line(c, lw * 2.1, "#ff5a5a");
      ell(c, -bx * 0.85, r * 0.35, r * 0.22, r * 0.3); fill(c, "#e8f25c");
      for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(r * (0.05 + k * 0.22), r * 0.6); c.lineTo(r * (0.15 + k * 0.22), r * 0.68); line(c, lw * 0.6, "rgba(60,120,60,0.45)"); }
    } else if (sp === "eisvogel") {
      ell(c, -r * 0.2, -r * 0.08, r * 0.24, r * 0.17); fill(c, "#ff9f52");
      ell(c, -r * 0.05, -r * 0.08, r * 0.1, r * 0.08); fill(c, "#ffffff");
      ell(c, r * 0.62, r * 0.18, r * 0.24, r * 0.12); fill(c, "#ffffff");
      ell(c, -bx * 0.78, 0, r * 0.18, by * 0.7); fill(c, "#7fe6ff");
      for (const [x, y] of [[-0.3, -0.62], [0, -0.7], [0.3, -0.62], [-0.15, -0.5], [0.15, -0.5], [-0.45, -0.45]]) { ell(c, r * x, r * y, r * 0.045, r * 0.045); fill(c, "rgba(190,245,255,0.9)"); }
    } else if (sp === "falke") {
      c.beginPath(); c.moveTo(-bx, -r * 0.15); c.quadraticCurveTo(-r * 0.2, -r * 0.42, r * 0.25, -r * 0.42); c.quadraticCurveTo(r * 0.7, -r * 0.42, r * 0.95, -r * 0.3);
      c.lineTo(r * 1.2, -r * 1.3); c.lineTo(-r * 1.2, -r * 1.3); c.closePath(); fill(c, "#2c3854");
      c.beginPath(); c.moveTo(r * 0.38, -r * 0.08); c.quadraticCurveTo(r * 0.5, r * 0.15, r * 0.36, r * 0.34); c.quadraticCurveTo(r * 0.22, r * 0.15, r * 0.24, -r * 0.08); c.closePath(); fill(c, "#2c3854");
      for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) {
        const x = r * (-0.05 + k * 0.22 + (row % 2) * 0.1), y = r * (0.42 + row * 0.16);
        c.beginPath(); c.moveTo(x - r * 0.06, y); c.quadraticCurveTo(x, y + r * 0.05, x + r * 0.06, y); line(c, lw * 0.7, "rgba(50,62,95,0.65)");
      }
    } else if (sp === "eule") {
      c.fillStyle = "#f3eeff";
      ell(c, r * 0.04, -r * 0.18, r * 0.4, r * 0.42); c.fill();
      ell(c, r * 0.6, -r * 0.16, r * 0.38, r * 0.4); c.fill();
      c.beginPath(); c.moveTo(-r * 0.36, -r * 0.4); c.quadraticCurveTo(r * 0.32, -r * 0.75, r * 0.98, -r * 0.4); line(c, lw * 0.9, T.dark);
      for (const [x, y] of [[0.05, 0.4], [0.35, 0.48], [0.65, 0.4], [0.2, 0.68], [0.5, 0.7]]) {
        c.beginPath(); c.moveTo(r * (x - 0.06), r * y); c.lineTo(r * x, r * (y + 0.07)); c.lineTo(r * (x + 0.06), r * y); line(c, lw * 0.6, "rgba(90,70,170,0.6)");
      }
    } else if (sp === "pfau") {
      c.beginPath(); c.moveTo(r * 0.0, -r * 0.42); c.quadraticCurveTo(r * 0.35, -r * 0.52, r * 0.75, -r * 0.42); line(c, lw * 1.1, "#ffffff");
      c.beginPath(); c.moveTo(r * 0.0, r * 0.02); c.quadraticCurveTo(r * 0.3, r * 0.08, r * 0.6, r * 0.04); line(c, lw * 0.9, "rgba(255,255,255,0.85)");
      for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) {
        const x = r * (-0.1 + k * 0.24 + (row % 2) * 0.12), y = r * (0.36 + row * 0.18);
        c.beginPath(); c.arc(x, y, r * 0.1, 0.2, Math.PI - 0.2); line(c, lw * 0.6, "rgba(34,160,142,0.6)");
      }
    }
  }

  function drawWing(c, kind, t, r, lw, T) {
    c.save(); c.translate(-r * 0.3, r * 0.28); c.rotate(-0.45);
    if (kind === "long") { // spitzer Falkenflügel
      c.beginPath(); c.moveTo(r * 0.35, -r * 0.18); c.quadraticCurveTo(-r * 0.2, -r * 0.35, -r * 0.95, r * 0.1); c.quadraticCurveTo(-r * 0.3, r * 0.28, r * 0.35, r * 0.15); c.closePath();
    } else if (kind === "owl") {
      ell(c, 0, 0, r * 0.46, r * 0.3);
    } else {
      ell(c, 0, 0, r * 0.42, r * 0.27);
    }
    c.fillStyle = lg(c, 0, -r * 0.3, 0, r * 0.3, [[0, lighten(T.wing, 0.2)], [1, T.dark]]); c.fill(); line(c, lw);
    if (kind === "long") { for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-r * (0.1 + k * 0.22), -r * 0.12); c.lineTo(-r * (0.05 + k * 0.22), r * 0.14); line(c, lw * 0.5, "rgba(26,43,76,0.45)"); } }
    else if (kind === "owl") { for (const [x, y] of [[-0.2, -0.05], [0.05, 0.05], [0.25, -0.08]]) { ell(c, r * x, r * y, r * 0.05, r * 0.04); fill(c, "rgba(255,255,255,0.6)"); } }
    else { c.beginPath(); c.moveTo(-r * 0.2, r * 0.05); c.quadraticCurveTo(0, r * 0.15, r * 0.25, r * 0.06); line(c, lw * 0.6, "rgba(26,43,76,0.45)"); }
    c.restore();
  }

  function drawBeak(c, kind, r, lw) {
    c.beginPath();
    if (kind === "chisel") {
      c.moveTo(r * 0.28, -r * 0.02); c.lineTo(r * 1.08, r * 0.07); c.lineTo(r * 0.3, r * 0.17); c.closePath();
      c.fillStyle = lg(c, 0, -r * 0.05, 0, r * 0.17, [[0, "#c3cbd8"], [1, "#6d7889"]]);
    } else if (kind === "dagger") {
      c.moveTo(r * 0.22, -r * 0.03); c.quadraticCurveTo(r * 0.8, -r * 0.02, r * 1.4, r * 0.1); c.quadraticCurveTo(r * 0.8, r * 0.2, r * 0.24, r * 0.18); c.closePath();
      c.fillStyle = lg(c, 0, -r * 0.05, 0, r * 0.2, [[0, "#3d4660"], [1, "#151b2b"]]);
    } else if (kind === "hook") {
      c.moveTo(r * 0.3, -r * 0.04); c.quadraticCurveTo(r * 0.68, -r * 0.06, r * 0.72, r * 0.16); c.quadraticCurveTo(r * 0.7, r * 0.28, r * 0.6, r * 0.28); c.quadraticCurveTo(r * 0.6, r * 0.18, r * 0.32, r * 0.16); c.closePath();
      c.fillStyle = lg(c, 0, -r * 0.05, 0, r * 0.28, [[0, "#6f7f9f"], [1, "#27324d"]]);
      c.fill(); line(c, lw * 0.85);
      c.beginPath(); c.moveTo(r * 0.3, -r * 0.05); c.quadraticCurveTo(r * 0.42, -r * 0.1, r * 0.45, r * 0.06); c.quadraticCurveTo(r * 0.38, r * 0.17, r * 0.31, r * 0.15); c.closePath();
      c.fillStyle = "#ffd23f"; c.fill(); line(c, lw * 0.6);
      return;
    } else if (kind === "owl") {
      c.moveTo(r * 0.24, -r * 0.08); c.quadraticCurveTo(r * 0.34, -r * 0.12, r * 0.42, -r * 0.08); c.quadraticCurveTo(r * 0.4, r * 0.12, r * 0.33, r * 0.2); c.quadraticCurveTo(r * 0.26, r * 0.08, r * 0.24, -r * 0.08); c.closePath();
      c.fillStyle = lg(c, 0, -r * 0.1, 0, r * 0.2, [[0, "#ffe2a8"], [1, "#d99a3a"]]);
    } else if (kind === "pale") {
      c.moveTo(r * 0.26, r * 0.0); c.quadraticCurveTo(r * 0.55, -r * 0.06, r * 0.8, r * 0.08); c.quadraticCurveTo(r * 0.5, r * 0.22, r * 0.28, r * 0.16); c.closePath();
      c.fillStyle = lg(c, 0, -r * 0.05, 0, r * 0.2, [[0, "#f3ecd8"], [1, "#b9ab86"]]);
    } else { // klein (Meise)
      c.moveTo(r * 0.3, r * 0.0); c.quadraticCurveTo(r * 0.5, -r * 0.03, r * 0.64, r * 0.08); c.quadraticCurveTo(r * 0.48, r * 0.2, r * 0.31, r * 0.15); c.closePath();
      c.fillStyle = lg(c, 0, -r * 0.05, 0, r * 0.2, [[0, "#5a6684"], [1, "#2a334a"]]);
    }
    c.fill(); line(c, lw * 0.85);
  }

  // Zauberhut der Eule
  function drawWizardHat(c, t, r, lw) {
    const h = r * (0.75 + t * 0.07);
    const col = t <= 3 ? ["#b3a6ff", "#6f5fd6"] : t <= 6 ? ["#6f86ff", "#2c3da8"] : t <= 8 ? ["#4a5fd8", "#1c2470"] : ["rgba(235,255,255,0.97)", "rgba(80,150,255,0.95)"];
    c.beginPath(); c.moveTo(-r * 0.55, -r * 0.72);
    c.quadraticCurveTo(-r * 0.2, -r * 0.8 - h * 0.6, -r * 0.45, -r * 0.8 - h);
    c.quadraticCurveTo(r * 0.25, -r * 0.8 - h * 0.7, r * 0.6, -r * 0.72); c.closePath();
    c.fillStyle = lg(c, -r * 0.5, -r - h, r * 0.5, -r * 0.7, [[0, col[0]], [1, col[1]]]); c.fill(); line(c, lw);
    ell(c, r * 0.03, -r * 0.7, r * 0.85, r * 0.15); c.fillStyle = lg(c, 0, -r * 0.85, 0, -r * 0.55, [[0, col[0]], [1, col[1]]]); c.fill(); line(c, lw);
    c.beginPath(); c.moveTo(-r * 0.52, -r * 0.8); c.quadraticCurveTo(r * 0.05, -r * 0.92, r * 0.58, -r * 0.8); line(c, lw * 1.6, t >= 4 ? "#dfe8ff" : "#ffd166");
    if (t >= 5) {
      for (const [x, y, s] of [[-0.12, -1.05, 0.09], [0.18, -1.2, 0.07], [-0.3, -1.35, 0.06]]) {
        if (-r * y > r * 0.8 + h * 0.9) continue;
        c.save(); c.translate(r * x, r * y); c.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * s * 0.45 : r * s; c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
        c.closePath(); fill(c, t >= 9 ? "#ffffff" : "#fff3a8"); c.restore();
      }
    }
    if (t >= 7) { ell(c, -r * 0.45, -r * 0.8 - h, r * 0.09, r * 0.09); fill(c, t >= 9 ? "#bff4ff" : "#fff3a8"); line(c, lw * 0.5); }
  }

  // Waffen der anderen Arten (Speer, Dreizack, Bogen, Stab, Zepter)
  function matOf(t) {
    if (t <= 3) return { a: "#e2b17a", b: "#a8703c", shaft: "#b4793f", gem: "#7fd0ff" };
    if (t <= 6) return { a: "#f4f8ff", b: "#7486a3", shaft: t === 6 ? "#40507a" : "#8a5a2c", gem: curAcc };
    if (t <= 8) return { a: "#e9f5ff", b: "#3d6cf0", shaft: "#283a6e", gem: "#bfe0ff" };
    if (t === 9) return { a: "#ffffff", b: "#4fc3ff", shaft: "#8aa0d8", gem: "#fff6a8" };
    return { a: "#e6fbff", b: "#7a8cff", shaft: "#dce6f8", gem: "#d7c9ff" };
  }
  function drawGear(c, kind, t, r, lw) {
    if (t < 2) return;
    const M = matOf(t), L = 0.9 + t * 0.07;
    c.save(); c.translate(r * 1.0, r * 0.42); c.rotate(0.5);
    const glow = (x, y, s, col) => { c.fillStyle = rg(c, x, y, 0, s, [[0, col], [1, "rgba(150,200,255,0)"]]); ell(c, x, y, s, s); c.fill(); };
    const shaft = (y0, y1) => { c.beginPath(); c.moveTo(0, y0); c.lineTo(0, y1); line(c, lw * 2.2); line(c, lw * 1.2, M.shaft); };
    if (kind === "spear") {
      c.rotate(-0.35);
      shaft(r * 0.4, -r * L);
      if (t >= 8) glow(0, -r * (L + 0.25), r * 0.45, "rgba(170,220,255,0.7)");
      c.beginPath(); c.moveTo(0, -r * (L + 0.5)); c.quadraticCurveTo(r * 0.16, -r * (L + 0.15), 0, -r * (L - 0.05)); c.quadraticCurveTo(-r * 0.16, -r * (L + 0.15), 0, -r * (L + 0.5));
      c.fillStyle = lg(c, -r * 0.1, 0, r * 0.1, 0, [[0, M.a], [1, M.b]]); c.fill(); line(c, lw * 0.7);
      if (t >= 6) { c.beginPath(); c.moveTo(r * 0.02, -r * (L - 0.05)); c.quadraticCurveTo(r * 0.38, -r * (L + 0.05), r * 0.34, -r * (L - 0.35)); c.quadraticCurveTo(r * 0.2, -r * (L - 0.2), r * 0.02, -r * (L - 0.3)); c.closePath(); c.fillStyle = lg(c, 0, -r * L, r * 0.3, 0, [[0, M.a], [1, M.b]]); c.fill(); line(c, lw * 0.7); }
      if (t >= 4) { c.beginPath(); c.moveTo(0, -r * (L - 0.1)); c.lineTo(-r * 0.4, -r * (L - 0.22)); c.lineTo(0, -r * (L - 0.36)); c.closePath(); fill(c, t >= 7 ? curAcc : "#7fd0ff"); line(c, lw * 0.6); }
    } else if (kind === "trident") {
      c.rotate(-0.3);
      shaft(r * 0.4, -r * (L - 0.1));
      if (t >= 6) glow(0, -r * (L + 0.1), r * 0.5, "rgba(190,245,255,0.75)");
      const prongs = t <= 2 ? [0] : [-0.17, 0, 0.17];
      if (prongs.length > 1) { c.beginPath(); c.moveTo(-r * 0.17, -r * (L - 0.1)); c.quadraticCurveTo(0, -r * (L - 0.25), r * 0.17, -r * (L - 0.1)); line(c, lw * 1.6); line(c, lw * 0.8, M.b); }
      for (const px of prongs) {
        const h = px === 0 ? 0.48 : 0.36;
        c.beginPath(); c.moveTo(r * px - r * 0.05, -r * (L - 0.12)); c.lineTo(r * px, -r * (L + h)); c.lineTo(r * px + r * 0.05, -r * (L - 0.12)); c.closePath();
        c.fillStyle = lg(c, 0, -r * (L + h), 0, -r * L, [[0, t >= 5 ? "#e8fdff" : M.a], [1, t >= 5 ? "#5fd2f0" : M.b]]); c.fill(); line(c, lw * 0.6);
      }
      if (t >= 4) { ell(c, 0, -r * (L - 0.16), r * 0.07, r * 0.07); fill(c, "#bff4ff"); line(c, lw * 0.5); }
    } else if (kind === "bow") {
      c.rotate(-0.5);
      const R = r * (0.55 + t * 0.04);
      if (t >= 8) glow(0, -r * 0.3, R * 1.1, "rgba(170,220,255,0.55)");
      c.beginPath(); c.arc(-R * 0.55, -r * 0.3, R, -1.05, 1.05);
      line(c, lw * 2.4); line(c, lw * 1.3, t <= 3 ? M.shaft : M.b);
      const ex = -R * 0.55 + Math.cos(1.05) * R, ey = Math.sin(1.05) * R;
      c.beginPath(); c.moveTo(ex, -r * 0.3 - ey); c.lineTo(ex - r * 0.18, -r * 0.3); c.lineTo(ex, -r * 0.3 + ey); line(c, lw * 0.45, "#eef4ff");
      if (t >= 4) { // Pfeil
        c.beginPath(); c.moveTo(ex - r * 0.18, -r * 0.3); c.lineTo(R * 0.75, -r * 0.3); line(c, lw * 0.8, "#6b4a2c");
        c.beginPath(); c.moveTo(R * 0.92, -r * 0.3); c.lineTo(R * 0.72, -r * 0.38); c.lineTo(R * 0.72, -r * 0.22); c.closePath(); fill(c, t >= 7 ? "#bfe0ff" : "#dfe7f5"); line(c, lw * 0.5);
      }
      if (t >= 6) { ell(c, -R * 0.55 + R, -r * 0.3, r * 0.08, r * 0.09); fill(c, curAcc); line(c, lw * 0.5); }
    } else if (kind === "staff") {
      c.rotate(-0.25);
      shaft(r * 0.45, -r * (L - 0.15));
      const oy = -r * (L + 0.08), os = r * (0.14 + t * 0.012);
      glow(0, oy, os * 3.2, t >= 9 ? "rgba(255,255,220,0.9)" : "rgba(210,190,255,0.85)");
      if (t >= 5) { c.beginPath(); c.arc(0, oy, os * 1.7, Math.PI * 0.15, Math.PI * 0.85, true); line(c, lw * 1.2); line(c, lw * 0.6, M.a); }
      ell(c, 0, oy, os, os); c.fillStyle = rg(c, -os * 0.3, oy - os * 0.3, 0, os, [[0, "#ffffff"], [1, t >= 9 ? "#4fc3ff" : "#a78bff"]]); c.fill(); line(c, lw * 0.6);
      if (t >= 3) { c.beginPath(); c.moveTo(os * 1.2, oy - os * 1.4); c.lineTo(os * 1.6, oy - os * 0.6); c.lineTo(os * 1.2, oy - os * 0.5); c.lineTo(os * 1.7, oy + os * 0.3); line(c, lw * 0.6, "#fff6a8"); }
    } else if (kind === "scepter") {
      c.rotate(-0.4);
      shaft(r * 0.35, -r * (L - 0.25));
      const oy = -r * (L - 0.05), s = r * (0.16 + t * 0.012);
      glow(0, oy, s * 3, "rgba(150,255,230,0.6)");
      c.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? s * 0.5 : s * 1.25; c.lineTo(Math.cos(a) * rr2, oy + Math.sin(a) * rr2); }
      c.closePath(); c.fillStyle = lg(c, 0, oy - s, 0, oy + s, [[0, "#e8fffa"], [1, t >= 7 ? "#2fd1b0" : "#9fe6d6"]]); c.fill(); line(c, lw * 0.6);
      if (t >= 4) { ell(c, 0, -r * (L - 0.3), r * 0.12, r * 0.05); c.fillStyle = METAL(c, 0, -r * L, 0, -r * (L - 0.3)); c.fill(); line(c, lw * 0.5); }
    }
    c.restore();
  }

  function drawCrest(c, kind, t, r, lw) {
    if (kind === "specht") { // rote Kappe mit Schopf
      c.beginPath(); c.moveTo(-r * 0.5, -r * 0.7); c.quadraticCurveTo(-r * 0.1, -r * 1.25, r * 0.45, -r * 0.85);
      c.lineTo(r * 0.1, -r * 1.05); c.lineTo(-r * 0.2, -r * 1.25); c.lineTo(-r * 0.35, -r * 1.02); c.lineTo(-r * 0.7, -r * 1.1); c.closePath();
      fill(c, "#ff6b6b"); line(c, lw * 0.9);
    } else if (kind === "pfau") { // Federkrone
      for (const a of [-0.35, 0, 0.35]) {
        c.save(); c.translate(r * 0.05, -r * 0.85); c.rotate(a);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r * 0.45); line(c, lw * 0.8);
        ell(c, 0, -r * 0.5, r * 0.09, r * 0.11); fill(c, "#2fae9a"); line(c, lw * 0.6);
        ell(c, 0, -r * 0.5, r * 0.04, r * 0.05); fill(c, "#1b4f9e");
        c.restore();
      }
    } else if (kind === "eisvogel" && t <= 4) { // Schopf
      c.beginPath(); c.moveTo(-r * 0.3, -r * 0.85); c.quadraticCurveTo(-r * 0.6, -r * 1.15, -r * 0.85, -r * 1.0); c.quadraticCurveTo(-r * 0.55, -r * 0.9, -r * 0.5, -r * 0.75); fill(c, "#1b68b0"); line(c, lw * 0.8);
    } else if (kind === "falke" && t <= 2) {
      c.beginPath(); c.moveTo(-r * 0.6, -r * 0.6); c.quadraticCurveTo(0, -r * 1.05, r * 0.7, -r * 0.55); c.quadraticCurveTo(0, -r * 0.8, -r * 0.6, -r * 0.6); fill(c, "#4a5a7c");
    }
  }
  function drawEars(c, r, lw, T) {
    for (const s of [-1, 1]) {
      c.beginPath(); const x = s < 0 ? -r * 0.55 : r * 0.62;
      c.moveTo(x - r * 0.18, -r * 0.78); c.lineTo(x + s * r * 0.12, -r * 1.3); c.lineTo(x + r * 0.2, -r * 0.82); c.closePath();
      fill(c, T.dark); line(c, lw * 0.9);
    }
  }
  function drawChest(c, t, r, lw) {
    // Brustpanzer im Bauchbereich (innerhalb clip)
    c.save();
    c.beginPath();
    c.moveTo(-r * 0.25, r * 0.05);
    c.quadraticCurveTo(r * 0.3, -r * 0.05, r * 0.95, r * 0.1);
    c.lineTo(r * 1, r * 1); c.lineTo(-r * 0.3, r * 1); c.closePath();
    if (t === 5) { // Kettenhemd
      c.fillStyle = lg(c, 0, 0, 0, r, [[0, "#d7dfeb"], [1, "#8796ae"]]); c.fill(); line(c, lw * 0.8);
      c.clip(); c.fillStyle = "rgba(60,75,100,0.45)";
      for (let y = 0.1; y < 1; y += 0.13) for (let x = -0.3; x < 1; x += 0.13) { ell(c, r * (x + ((y * 10) % 2 ? 0.06 : 0)), r * (y + 0.06), r * 0.035, r * 0.035); c.fill(); }
    } else if (t === 9) {
      c.fillStyle = lg(c, 0, 0, r, r, [[0, "rgba(220,255,255,0.95)"], [0.5, "rgba(120,220,255,0.9)"], [1, "rgba(80,140,255,0.95)"]]); c.fill(); line(c, lw * 0.8);
      c.beginPath(); c.moveTo(r * 0.1, r * 0.1); c.lineTo(r * 0.35, r * 0.55); c.lineTo(r * 0.7, r * 0.15); line(c, lw * 0.6, "rgba(255,255,255,0.9)");
    } else if (t === 10) {
      // Phönix: keine Platte, nur ein Saphir-Amulett
      c.restore();
      ell(c, r * 0.4, r * 0.32, r * 0.13, r * 0.15); c.fillStyle = rg(c, r * 0.36, r * 0.27, 0, r * 0.15, [[0, "#e9fbff"], [1, "#3a6dff"]]); c.fill(); line(c, lw * 0.7);
      return;
    } else {
      c.fillStyle = METAL(c, 0, 0, r * 0.4, r); c.fill(); line(c, lw * 0.8);
      // Kante / Zierde
      c.beginPath(); c.moveTo(-r * 0.25, r * 0.05); c.quadraticCurveTo(r * 0.3, -r * 0.05, r * 0.95, r * 0.1);
      line(c, lw * 1.3, t === 8 ? "#4d7dff" : t === 7 ? "#5a8ae8" : STEEL_DARK);
      c.beginPath(); c.moveTo(r * 0.36, r * 0.1); c.lineTo(r * 0.36, r * 0.95); line(c, lw * 0.5, "rgba(40,55,85,0.35)");
      for (const [x, y] of [[0.05, 0.25], [0.66, 0.25], [0.05, 0.6], [0.66, 0.6]]) { ell(c, r * x, r * y, r * 0.035, r * 0.035); fill(c, "#55657f"); }
      if (t === 8) { // Saphir-Emblem
        c.beginPath(); c.moveTo(r * 0.36, r * 0.22); c.lineTo(r * 0.5, r * 0.4); c.lineTo(r * 0.36, r * 0.6); c.lineTo(r * 0.22, r * 0.4); c.closePath();
        c.fillStyle = lg(c, 0, r * 0.2, 0, r * 0.6, [[0, "#a9d4ff"], [1, "#2b5cff"]]); c.fill(); line(c, lw * 0.6);
      }
      if (t === 7) { // Feder-Wappen
        c.beginPath(); c.moveTo(r * 0.36, r * 0.25); c.quadraticCurveTo(r * 0.55, r * 0.45, r * 0.36, r * 0.65); c.quadraticCurveTo(r * 0.2, r * 0.45, r * 0.36, r * 0.25); fill(c, "#4f86e8"); line(c, lw * 0.5);
      }
    }
    c.restore();
  }

  function drawRoundShield(c, x, y, s, lw) {
    ell(c, x, y, s * 0.62, s * 0.66);
    c.fillStyle = rg(c, x - s * 0.15, y - s * 0.2, 0, s * 0.7, [[0, "#d9a266"], [1, "#9c6230"]]); c.fill(); line(c, lw);
    ell(c, x, y, s * 0.62, s * 0.66); line(c, lw * 1.6, "#8f9cb3"); ell(c, x, y, s * 0.62, s * 0.66); line(c, lw * 0.6);
    ell(c, x, y, s * 0.17, s * 0.17); c.fillStyle = METAL(c, x, y - s * 0.2, x, y + s * 0.2); c.fill(); line(c, lw * 0.7);
    c.beginPath(); c.moveTo(x - s * 0.3, y - s * 0.4); c.lineTo(x - s * 0.3, y + s * 0.4); c.moveTo(x + s * 0.28, y - s * 0.4); c.lineTo(x + s * 0.28, y + s * 0.4); line(c, lw * 0.4, "rgba(60,30,10,0.45)");
  }
  function drawKiteShield(c, x, y, s, lw) {
    c.beginPath(); c.moveTo(x - s * 0.55, y - s * 0.55); c.lineTo(x + s * 0.55, y - s * 0.55);
    c.quadraticCurveTo(x + s * 0.6, y + s * 0.3, x, y + s * 0.85); c.quadraticCurveTo(x - s * 0.6, y + s * 0.3, x - s * 0.55, y - s * 0.55); c.closePath();
    c.fillStyle = lg(c, x - s, y, x + s, y, [[0, "#4f8df0"], [1, "#1f4fae"]]); c.fill(); line(c, lw * 1.5, "#c9d4e6"); line(c, lw * 0.6);
    // Feder-Emblem
    c.beginPath(); c.moveTo(x, y - s * 0.35); c.quadraticCurveTo(x + s * 0.28, y + s * 0.05, x, y + s * 0.45); c.quadraticCurveTo(x - s * 0.22, y + s * 0.05, x, y - s * 0.35);
    fill(c, "#eaf3ff"); line(c, lw * 0.5);
  }

  function drawHead(c, t, r, lw) {
    if (t === 2) { // Stirnband
      c.beginPath(); c.moveTo(-r * 0.62, -r * 0.62); c.quadraticCurveTo(r * 0.2, -r * 0.85, r * 0.82, -r * 0.52);
      c.lineTo(r * 0.78, -r * 0.38); c.quadraticCurveTo(r * 0.2, -r * 0.7, -r * 0.68, -r * 0.48); c.closePath();
      fill(c, "#ff8f5e"); line(c, lw * 0.8);
      c.beginPath(); c.moveTo(-r * 0.62, -r * 0.55); c.quadraticCurveTo(-r * 0.95, -r * 0.7, -r * 1.12, -r * 0.45); c.lineTo(-r * 1.02, -r * 0.36); c.quadraticCurveTo(-r * 0.86, -r * 0.5, -r * 0.62, -r * 0.48);
      fill(c, "#ff8f5e"); line(c, lw * 0.7);
      return;
    }
    if (t === 3) { // Lederkappe
      c.beginPath(); c.moveTo(-r * 0.75, -r * 0.48); c.bezierCurveTo(-r * 0.6, -r * 1.15, r * 0.6, -r * 1.2, r * 0.8, -r * 0.5);
      c.quadraticCurveTo(r * 0.05, -r * 0.66, -r * 0.75, -r * 0.48); c.closePath();
      c.fillStyle = lg(c, 0, -r * 1.1, 0, -r * 0.5, [[0, "#c88a52"], [1, "#8a5428"]]); c.fill(); line(c, lw);
      c.beginPath(); c.moveTo(r * 0.02, -r * 1.05); c.quadraticCurveTo(r * 0.06, -r * 0.8, r * 0.04, -r * 0.6); line(c, lw * 0.5, "rgba(255,230,200,0.7)");
      return;
    }
    if (t === 4) { // Eisenhut
      c.beginPath(); c.moveTo(-r * 0.7, -r * 0.5); c.bezierCurveTo(-r * 0.6, -r * 1.2, r * 0.65, -r * 1.25, r * 0.75, -r * 0.52); c.closePath();
      c.fillStyle = METAL(c, 0, -r * 1.2, 0, -r * 0.5); c.fill(); line(c, lw);
      ell(c, r * 0.03, -r * 0.52, r * 0.95, r * 0.14); c.fillStyle = METAL(c, 0, -r * 0.66, 0, -r * 0.38); c.fill(); line(c, lw);
      ell(c, -r * 0.1, -r * 0.92, r * 0.12, r * 0.06, -0.3); fill(c, "rgba(255,255,255,0.8)");
      return;
    }
    if (t >= 5 && t <= 7) { // Helm mit Busch
      const plumeCol = t === 7 ? "#ffffff" : curAcc;
      // Federbusch
      c.beginPath(); c.moveTo(-r * 0.05, -r * 1.0);
      c.bezierCurveTo(-r * 0.3, -r * (1.6 + t * 0.04), -r * 0.95, -r * (1.45 + t * 0.03), -r * 1.15, -r * 1.0);
      c.bezierCurveTo(-r * 0.8, -r * 1.15, -r * 0.45, -r * 1.0, -r * 0.3, -r * 0.85); c.closePath();
      c.fillStyle = lg(c, 0, -r * 1.6, 0, -r * 0.9, [[0, lighten(plumeCol, 0.3)], [1, plumeCol === "#ffffff" ? "#c9d8f0" : plumeCol]]); c.fill(); line(c, lw * 0.9);
      // Helmkuppel
      c.beginPath(); c.moveTo(-r * 0.78, -r * 0.4); c.bezierCurveTo(-r * 0.72, -r * 1.22, r * 0.7, -r * 1.3, r * 0.84, -r * 0.45);
      c.quadraticCurveTo(r * 0.05, -r * 0.62, -r * 0.78, -r * 0.4); c.closePath();
      c.fillStyle = METAL(c, -r * 0.3, -r * 1.2, r * 0.2, -r * 0.4); c.fill(); line(c, lw);
      // Mittelgrat und Nieten
      c.beginPath(); c.moveTo(r * 0.0, -r * 1.06); c.quadraticCurveTo(r * 0.05, -r * 0.8, r * 0.03, -r * 0.56); line(c, lw * 0.6, STEEL_DARK);
      ell(c, -r * 0.35, -r * 0.88, r * 0.14, r * 0.06, -0.5); fill(c, "rgba(255,255,255,0.85)");
      if (t >= 6) { // Wangenschutz
        c.beginPath(); c.moveTo(-r * 0.78, -r * 0.42); c.quadraticCurveTo(-r * 0.86, -r * 0.05, -r * 0.6, r * 0.05); c.lineTo(-r * 0.5, -r * 0.45); c.closePath();
        c.fillStyle = METAL(c, -r, -r * 0.4, -r * 0.5, 0); c.fill(); line(c, lw * 0.9);
      }
      if (t === 7) { // Stirnband mit Saphir
        c.beginPath(); c.moveTo(-r * 0.74, -r * 0.47); c.quadraticCurveTo(r * 0.05, -r * 0.66, r * 0.83, -r * 0.5); line(c, lw * 1.6, "#4f86e8");
        ell(c, r * 0.05, -r * 0.6, r * 0.07, r * 0.08); fill(c, "#bfe0ff"); line(c, lw * 0.5);
      }
      return;
    }
    if (t === 8) { // Flügelhelm
      for (const s of [-1, 1]) {
        c.save(); c.translate(s < 0 ? -r * 0.72 : r * 0.7, -r * 0.8); c.scale(s, 1);
        c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(r * 0.3, -r * 0.5, r * 0.55, -r * 0.65, r * 0.75, -r * 0.6);
        c.quadraticCurveTo(r * 0.5, -r * 0.4, r * 0.62, -r * 0.3); c.quadraticCurveTo(r * 0.35, -r * 0.2, r * 0.45, -r * 0.05); c.quadraticCurveTo(r * 0.2, 0, 0, r * 0.1); c.closePath();
        fill(c, mix("#ffffff", curAcc, 0.3)); line(c, lw * 0.8);
        c.restore();
      }
      c.beginPath(); c.moveTo(-r * 0.8, -r * 0.4); c.bezierCurveTo(-r * 0.75, -r * 1.25, r * 0.72, -r * 1.32, r * 0.86, -r * 0.45);
      c.quadraticCurveTo(r * 0.05, -r * 0.62, -r * 0.8, -r * 0.4); c.closePath();
      c.fillStyle = METAL(c, -r * 0.3, -r * 1.2, r * 0.2, -r * 0.4); c.fill(); line(c, lw);
      c.beginPath(); c.moveTo(-r * 0.76, -r * 0.46); c.quadraticCurveTo(r * 0.05, -r * 0.66, r * 0.84, -r * 0.5); line(c, lw * 1.6, "#3d6cf0");
      c.beginPath(); c.moveTo(r * 0.05, -r * 1.12); c.lineTo(r * 0.16, -r * 0.92); c.lineTo(r * 0.05, -r * 0.74); c.lineTo(-r * 0.06, -r * 0.92); c.closePath();
      c.fillStyle = lg(c, 0, -r * 1.1, 0, -r * 0.74, [[0, "#d2ecff"], [1, "#2b5cff"]]); c.fill(); line(c, lw * 0.6);
      return;
    }
    if (t === 9) { // Kristallhelm mit Blitzkamm
      c.beginPath(); c.moveTo(-r * 0.1, -r * 1.0); c.lineTo(-r * 0.3, -r * 1.45); c.lineTo(-r * 0.1, -r * 1.35); c.lineTo(-r * 0.25, -r * 1.75); c.lineTo(r * 0.25, -r * 1.2); c.lineTo(r * 0.05, -r * 1.28); c.lineTo(r * 0.2, -r * 0.98); c.closePath();
      c.fillStyle = lg(c, 0, -r * 1.7, 0, -r, [[0, "#fff6a8"], [1, "#7fe3ff"]]); c.fill(); line(c, lw * 0.8);
      c.beginPath(); c.moveTo(-r * 0.8, -r * 0.42); c.lineTo(-r * 0.6, -r * 1.0); c.lineTo(-r * 0.05, -r * 1.18); c.lineTo(r * 0.55, -r * 1.02); c.lineTo(r * 0.86, -r * 0.47);
      c.quadraticCurveTo(r * 0.05, -r * 0.62, -r * 0.8, -r * 0.42); c.closePath();
      c.fillStyle = lg(c, -r, -r * 1.1, r, -r * 0.4, [[0, "rgba(235,255,255,0.97)"], [0.5, "rgba(130,225,255,0.95)"], [1, "rgba(70,130,255,0.95)"]]); c.fill(); line(c, lw);
      c.beginPath(); c.moveTo(-r * 0.6, -r * 1.0); c.lineTo(-r * 0.2, -r * 0.58); c.lineTo(-r * 0.05, -r * 1.18); c.moveTo(-r * 0.2, -r * 0.58); c.lineTo(r * 0.55, -r * 1.02); line(c, lw * 0.5, "rgba(255,255,255,0.8)");
      return;
    }
    if (t === 10) { // Flammenkamm + Krone
      for (let i = 0; i < 3; i++) {
        c.beginPath(); const x = -r * 0.25 + i * r * 0.22;
        c.moveTo(x - r * 0.12, -r * 0.85); c.quadraticCurveTo(x - r * 0.25, -r * (1.35 + i * 0.1), x + r * 0.05, -r * (1.65 - i * 0.12)); c.quadraticCurveTo(x, -r * 1.2, x + r * 0.15, -r * 0.88); c.closePath();
        c.fillStyle = lg(c, 0, -r * 1.6, 0, -r * 0.85, [[0, "#c9b8ff"], [0.5, "#7aa8ff"], [1, "#9ff0ff"]]); c.fill(); line(c, lw * 0.7);
      }
      c.beginPath(); c.moveTo(-r * 0.5, -r * 0.72); c.lineTo(-r * 0.55, -r * 1.08); c.lineTo(-r * 0.3, -r * 0.9); c.lineTo(-r * 0.05, -r * 1.2); c.lineTo(r * 0.2, -r * 0.9); c.lineTo(r * 0.45, -r * 1.08); c.lineTo(r * 0.42, -r * 0.7); c.quadraticCurveTo(-r * 0.05, -r * 0.8, -r * 0.5, -r * 0.72); c.closePath();
      c.fillStyle = lg(c, 0, -r * 1.2, 0, -r * 0.7, [[0, "#ffffff"], [1, "#a8bede"]]); c.fill(); line(c, lw * 0.9);
      for (const [x, y, cc] of [[-r * 0.05, -r * 0.86, "#3a6dff"], [-r * 0.33, -r * 0.8, "#7fd8ff"], [r * 0.25, -r * 0.8, "#7fd8ff"]]) { ell(c, x, y, r * 0.06, r * 0.07); fill(c, cc); line(c, lw * 0.4); }
    }
  }

  function drawWeapon(c, t, r, lw) {
    c.save(); c.translate(r * 1.0, r * 0.42); c.rotate(0.5);
    if (t === 2) { // Schleuder
      c.rotate(-0.25);
      c.beginPath(); c.moveTo(0, r * 0.25); c.lineTo(0, -r * 0.1); c.lineTo(-r * 0.18, -r * 0.42); c.moveTo(0, -r * 0.1); c.lineTo(r * 0.18, -r * 0.42);
      line(c, lw * 2.6); line(c, lw * 1.5, "#b4793f");
      c.beginPath(); c.moveTo(-r * 0.18, -r * 0.42); c.quadraticCurveTo(0, -r * 0.2, r * 0.18, -r * 0.42); line(c, lw * 0.7, "#ff8f5e");
    } else if (t === 3) { // Holzschwert
      c.rotate(-0.6);
      rr(c, -r * 0.07, -r * 0.95, r * 0.14, r * 0.85, r * 0.06); c.fillStyle = lg(c, -r * 0.07, 0, r * 0.07, 0, [[0, "#e2b17a"], [1, "#a8703c"]]); c.fill(); line(c, lw * 0.8);
      rr(c, -r * 0.22, -r * 0.13, r * 0.44, r * 0.1, r * 0.04); fill(c, "#8a5428"); line(c, lw * 0.7);
      rr(c, -r * 0.05, -r * 0.04, r * 0.1, r * 0.25, r * 0.04); fill(c, "#6b3f1c"); line(c, lw * 0.6);
    } else if (t === 4 || t === 6) { // Schwert
      c.rotate(-0.55);
      const L = t === 6 ? 1.15 : 0.85;
      c.beginPath(); c.moveTo(-r * 0.08, -r * 0.1); c.lineTo(-r * 0.08, -r * L); c.lineTo(0, -r * (L + 0.15)); c.lineTo(r * 0.08, -r * L); c.lineTo(r * 0.08, -r * 0.1); c.closePath();
      c.fillStyle = METAL(c, -r * 0.08, 0, r * 0.08, 0); c.fill(); line(c, lw * 0.8);
      rr(c, -r * 0.26, -r * 0.14, r * 0.52, r * 0.1, r * 0.04); fill(c, t === 6 ? "#3d6cf0" : "#7b8aa4"); line(c, lw * 0.7);
      rr(c, -r * 0.05, -r * 0.05, r * 0.1, r * 0.25, r * 0.04); fill(c, "#40507a"); line(c, lw * 0.6);
    } else if (t === 5) { // Lanze mit Wimpel
      c.rotate(-0.35);
      c.beginPath(); c.moveTo(0, r * 0.4); c.lineTo(0, -r * 1.25); line(c, lw * 2.2); line(c, lw * 1.2, "#b4793f");
      c.beginPath(); c.moveTo(0, -r * 1.6); c.lineTo(r * 0.12, -r * 1.2); c.lineTo(-r * 0.12, -r * 1.2); c.closePath(); c.fillStyle = METAL(c, -r * 0.1, 0, r * 0.1, 0); c.fill(); line(c, lw * 0.7);
      c.beginPath(); c.moveTo(0, -r * 1.15); c.lineTo(-r * 0.45, -r * 1.02); c.lineTo(0, -r * 0.88); c.closePath(); fill(c, "#7fd0ff"); line(c, lw * 0.6);
    } else if (t === 7) { // Kriegshammer
      c.rotate(-0.5);
      c.beginPath(); c.moveTo(0, r * 0.3); c.lineTo(0, -r * 0.9); line(c, lw * 2.2); line(c, lw * 1.2, "#6b4a2c");
      rr(c, -r * 0.36, -r * 1.22, r * 0.72, r * 0.38, r * 0.08); c.fillStyle = METAL(c, 0, -r * 1.22, 0, -r * 0.84); c.fill(); line(c, lw);
      rr(c, -r * 0.36, -r * 1.1, r * 0.72, r * 0.1, r * 0.03); fill(c, "#4f86e8");
      ell(c, -r * 0.18, -r * 1.14, r * 0.08, r * 0.04); fill(c, "rgba(255,255,255,0.8)");
    } else if (t === 8) { // Saphirklinge
      c.rotate(-0.55);
      c.fillStyle = "rgba(120,180,255,0.35)"; ell(c, 0, -r * 0.8, r * 0.3, r * 0.85); c.fill();
      c.beginPath(); c.moveTo(-r * 0.11, -r * 0.1); c.lineTo(-r * 0.12, -r * 1.3); c.lineTo(0, -r * 1.55); c.lineTo(r * 0.12, -r * 1.3); c.lineTo(r * 0.11, -r * 0.1); c.closePath();
      c.fillStyle = lg(c, -r * 0.1, 0, r * 0.1, 0, [[0, "#e9f5ff"], [0.5, "#8cc4ff"], [1, "#3d6cf0"]]); c.fill(); line(c, lw * 0.8);
      c.beginPath(); c.moveTo(0, -r * 0.2); c.lineTo(0, -r * 1.35); line(c, lw * 0.5, "rgba(255,255,255,0.9)");
      c.beginPath(); c.moveTo(-r * 0.32, -r * 0.08); c.quadraticCurveTo(0, -r * 0.24, r * 0.32, -r * 0.08); c.lineTo(r * 0.3, -r * 0.0); c.quadraticCurveTo(0, -r * 0.12, -r * 0.3, 0); c.closePath(); c.fillStyle = METAL(c, 0, -r * 0.2, 0, 0); c.fill(); line(c, lw * 0.7);
      rr(c, -r * 0.05, -r * 0.02, r * 0.1, r * 0.26, r * 0.04); fill(c, "#283a6e"); line(c, lw * 0.6);
    } else if (t === 9) { // Kristallstab
      c.rotate(-0.25);
      c.beginPath(); c.moveTo(0, r * 0.45); c.lineTo(0, -r * 0.95); line(c, lw * 2.2); line(c, lw * 1.2, "#8aa0d8");
      c.fillStyle = rg(c, 0, -r * 1.15, 0, r * 0.55, [[0, "rgba(255,255,220,0.9)"], [1, "rgba(120,220,255,0)"]]); ell(c, 0, -r * 1.15, r * 0.55, r * 0.55); c.fill();
      c.beginPath(); c.moveTo(0, -r * 1.45); c.lineTo(r * 0.18, -r * 1.15); c.lineTo(0, -r * 0.9); c.lineTo(-r * 0.18, -r * 1.15); c.closePath();
      c.fillStyle = lg(c, 0, -r * 1.45, 0, -r * 0.9, [[0, "#ffffff"], [1, "#4fc3ff"]]); c.fill(); line(c, lw * 0.7);
    } else if (t === 10) { // Flammenzepter
      c.rotate(-0.25);
      c.beginPath(); c.moveTo(0, r * 0.4); c.lineTo(0, -r * 0.85); line(c, lw * 2.2); line(c, lw * 1.2, "#dce6f8");
      c.fillStyle = rg(c, 0, -r * 1.1, 0, r * 0.6, [[0, "rgba(200,240,255,0.95)"], [0.4, "rgba(120,150,255,0.6)"], [1, "rgba(140,110,255,0)"]]); ell(c, 0, -r * 1.1, r * 0.6, r * 0.6); c.fill();
      c.beginPath(); c.moveTo(0, -r * 1.55); c.quadraticCurveTo(r * 0.3, -r * 1.2, r * 0.12, -r * 0.92); c.quadraticCurveTo(0, -r * 0.85, -r * 0.12, -r * 0.92); c.quadraticCurveTo(-r * 0.3, -r * 1.2, 0, -r * 1.55);
      c.fillStyle = lg(c, 0, -r * 1.55, 0, -r * 0.9, [[0, "#d7c9ff"], [0.5, "#7aa8ff"], [1, "#e6fbff"]]); c.fill(); line(c, lw * 0.7);
    }
    c.restore();
  }

  function lighten(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.round(r + (255 - r) * a); g = Math.round(g + (255 - g) * a); b = Math.round(b + (255 - b) * a);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function birdR(t) { return 0.25 + t * 0.007; }

  // Sprite-Zwischenspeicher: pro Stufe offen + geblinzelt
  const spriteCache = new Map();
  const SPR = 1.7; // Sprite-Kantenlänge in Feldern
  function birdSprite(t, blink, px, sp) {
    const key = (sp || "meise") + ":" + (SKIN[sp || "meise"] || "") + ":" + t + ":" + (blink ? 1 : 0) + ":" + px;
    let s = spriteCache.get(key);
    if (s) return s;
    const size = Math.ceil(SPR * px);
    s = document.createElement("canvas"); s.width = size; s.height = size;
    const c = s.getContext("2d");
    c.setTransform(px, 0, 0, px, size / 2, size / 2 + 0.06 * px);
    drawBird(c, t, birdR(t), blink, sp);
    spriteCache.set(key, s);
    return s;
  }
  function clearSprites() { spriteCache.clear(); }

  // ---------- Ei ----------
  function drawEgg(c, x, y, s, tier, crack, glow) {
    c.save(); c.translate(x, y);
    if (glow) {
      c.fillStyle = rg(c, 0, 0, 0, s * 1.6, [[0, "rgba(160,230,255,0.75)"], [1, "rgba(160,230,255,0)"]]);
      ell(c, 0, 0, s * 1.6, s * 1.6); c.fill();
    }
    c.beginPath(); c.moveTo(0, -s);
    c.bezierCurveTo(s * 0.75, -s, s * 0.85, s * 0.2, s * 0.78, s * 0.45);
    c.bezierCurveTo(s * 0.65, s * 0.95, -s * 0.65, s * 0.95, -s * 0.78, s * 0.45);
    c.bezierCurveTo(-s * 0.85, s * 0.2, -s * 0.75, -s, 0, -s); c.closePath();
    const gold = tier >= 2;
    c.fillStyle = rg(c, -s * 0.3, -s * 0.4, s * 0.05, s * 1.2, gold ? [[0, "#ffffff"], [0.5, "#c8b8ff"], [1, "#7d6ae0"]] : [[0, "#ffffff"], [0.55, "#cfeeff"], [1, "#7cc3f2"]]);
    c.fill(); line(c, s * 0.12);
    c.fillStyle = gold ? "rgba(90,70,200,0.35)" : "rgba(40,110,190,0.3)";
    for (const [px, py, pr] of [[-0.3, -0.2, 0.12], [0.25, 0.1, 0.15], [-0.1, 0.45, 0.1], [0.35, -0.45, 0.08]]) { ell(c, px * s, py * s, pr * s, pr * s * 0.8); c.fill(); }
    ell(c, -s * 0.3, -s * 0.5, s * 0.18, s * 0.1, -0.6); fill(c, "rgba(255,255,255,0.9)");
    if (crack > 0) {
      c.beginPath(); c.moveTo(-s * 0.7, -s * 0.05);
      const pts = [[-0.45, -0.25], [-0.2, 0.05], [0.05, -0.25], [0.3, 0.02], [0.55, -0.2], [0.75, 0.0]];
      const n = Math.ceil(pts.length * Math.min(1, crack));
      for (let i = 0; i < n; i++) c.lineTo(pts[i][0] * s, pts[i][1] * s);
      line(c, s * 0.1);
    }
    c.restore();
  }

  // ---------- Krabbler (Gegner) ----------
  const ENEMIES = {
    raupe: { name: "Raupi", hp: 1, speed: 0.8, size: 0.26, reward: 1, lives: 1 },
    kaefer: { name: "Panzerkäfer", hp: 2.1, speed: 0.6, size: 0.28, reward: 2, lives: 1 },
    wespe: { name: "Stechwespe", hp: 0.6, speed: 1.35, size: 0.22, reward: 1, lives: 1, fly: true },
    schnecke: { name: "Schleimschnecke", hp: 3.4, speed: 0.42, size: 0.3, reward: 3, lives: 2 },
    huepfer: { name: "Flinkhüpfer", hp: 0.55, speed: 1.75, size: 0.24, reward: 1, lives: 1 },
    assel: { name: "Panzerassel", hp: 2.6, speed: 0.5, size: 0.3, reward: 3, lives: 2, armor: 0.5 },
    schleim: { name: "Schleimling", hp: 1.6, speed: 0.6, size: 0.3, reward: 2, lives: 1, split: "schleimchen" },
    schleimchen: { name: "Schleimchen", hp: 0.45, speed: 0.95, size: 0.19, reward: 1, lives: 1 },
    boss_kaefer: { name: "Hirschkäfer-König", hp: 24, speed: 0.4, size: 0.5, reward: 25, lives: 8, boss: true },
    boss_hornisse: { name: "Königin Hornissa", hp: 17, speed: 0.62, size: 0.44, reward: 25, lives: 8, boss: true, fly: true },
    boss_wurm: { name: "Tausendbein", hp: 30, speed: 0.36, size: 0.46, reward: 30, lives: 10, boss: true },
  };

  function drawEnemy(c, e, time) {
    const k = e.kind, s = ENEMIES[k].size * ESC * (e.scale || 1);
    const lw = 0.03 + s * 0.04;
    c.save(); c.translate(e.x, e.y);
    // Schatten
    c.fillStyle = "rgba(20,40,30,0.25)"; ell(c, 0, s * 0.75, s * 0.9, s * 0.3); c.fill();
    const fly = ENEMIES[k].fly;
    const bob = fly ? Math.sin(time * 9 + e.seed) * 0.05 : 0;
    c.translate(0, bob - (fly ? s * 0.45 : 0));
    const face = e.dir < 0 ? -1 : 1; // nach links/rechts schauen
    c.scale(face, 1);
    if (k === "raupe" || k === "boss_wurm") drawWorm(c, s, time, e, lw, k === "boss_wurm");
    else if (k === "kaefer" || k === "boss_kaefer") drawBeetle(c, s, time, e, lw, k === "boss_kaefer");
    else if (k === "wespe" || k === "boss_hornisse") drawWasp(c, s, time, e, lw, k === "boss_hornisse");
    else if (k === "schnecke") drawSnail(c, s, time, e, lw);
    else if (k === "huepfer") drawHopper(c, s, time, e, lw);
    else if (k === "assel") drawPillbug(c, s, time, e, lw);
    else if (k === "schleim" || k === "schleimchen") drawSlime(c, s, time, e, lw);
    if (e.shieldT > 0) { const a = 0.35 + Math.sin(time * 10) * 0.1; c.globalAlpha = a; ell(c, 0, -s * 0.1, s * 1.35, s * 1.2); fill(c, "#bfe6ff"); c.globalAlpha = 0.9; ell(c, 0, -s * 0.1, s * 1.35, s * 1.2); line(c, lw * 0.8, "#ffffff"); c.globalAlpha = 1; }
    if (e.frozT > 0) { c.globalAlpha = 0.6; c.beginPath(); c.moveTo(-s, s * 0.6); c.lineTo(-s * 0.8, -s * 0.7); c.lineTo(0, -s * 1.0); c.lineTo(s * 0.85, -s * 0.6); c.lineTo(s, s * 0.6); c.closePath(); fill(c, "#d8f6ff"); line(c, lw * 0.7, "#7fd8ff"); c.globalAlpha = 1; }
    if (e.hitT > 0) { c.globalAlpha = Math.min(1, e.hitT * 8) * 0.55; ell(c, 0, 0, s * 0.95, s * 0.8); fill(c, "#ffffff"); c.globalAlpha = 1; }
    if (e.slowT > 0) { c.globalAlpha = 0.45; ell(c, 0, 0, s * 1.05, s * 0.9); fill(c, "#bff0ff"); c.globalAlpha = 1; }
    c.restore();
  }
  function eyes(c, x, y, s, lw, angry) {
    for (const dx of [-s * 0.16, s * 0.16]) {
      ell(c, x + dx, y, s * 0.15, s * 0.17); fill(c, "#fff"); line(c, lw * 0.6);
      ell(c, x + dx + s * 0.04, y + s * 0.03, s * 0.08, s * 0.09); fill(c, "#1a1a2e");
      ell(c, x + dx + s * 0.06, y - s * 0.03, s * 0.03, s * 0.03); fill(c, "#fff");
    }
    if (angry) { c.beginPath(); c.moveTo(x - s * 0.32, y - s * 0.22); c.lineTo(x - s * 0.06, y - s * 0.12); c.moveTo(x + s * 0.32, y - s * 0.22); c.lineTo(x + s * 0.06, y - s * 0.12); line(c, lw * 0.9); }
  }
  function drawWorm(c, s, time, e, lw, boss) {
    const n = boss ? 7 : 4;
    const ph = time * 8 + e.seed;
    for (let i = n - 1; i >= 0; i--) {
      const x = -i * s * 0.55, y = Math.sin(ph - i * 0.9) * s * 0.12;
      const rr0 = s * (i === 0 ? 0.62 : 0.5 - i * 0.02);
      if (boss) { // Beinchen
        c.beginPath(); c.moveTo(x - s * 0.1, y + rr0 * 0.6); c.lineTo(x - s * 0.15 + Math.sin(ph + i) * s * 0.1, y + rr0 * 1.1); line(c, lw * 0.8);
      }
      ell(c, x, y, rr0, rr0 * 0.92);
      c.fillStyle = rg(c, x - rr0 * 0.3, y - rr0 * 0.4, 0, rr0 * 1.2, boss ? [[0, "#ffb36b"], [1, "#c2451f"]] : [[0, "#d8f57a"], [1, "#6fb52c"]]);
      c.fill(); line(c, lw);
      if (i > 0) { ell(c, x, y - rr0 * 0.35, rr0 * 0.25, rr0 * 0.15); fill(c, boss ? "rgba(255,230,170,0.7)" : "rgba(255,255,200,0.6)"); }
    }
    // Fühler
    c.beginPath(); c.moveTo(s * 0.05, -s * 0.5); c.quadraticCurveTo(s * 0.1, -s * 0.95, s * 0.35, -s * 0.9);
    c.moveTo(s * 0.25, -s * 0.45); c.quadraticCurveTo(s * 0.4, -s * 0.85, s * 0.6, -s * 0.72); line(c, lw * 0.8);
    ell(c, s * 0.35, -s * 0.9, s * 0.07, s * 0.07); fill(c, boss ? "#ffe07a" : "#ff8fb0"); ell(c, s * 0.6, -s * 0.72, s * 0.07, s * 0.07); fill(c, boss ? "#ffe07a" : "#ff8fb0");
    eyes(c, s * 0.18, -s * 0.12, s, lw, boss);
    c.beginPath(); c.arc(s * 0.22, s * 0.2, s * 0.12, 0.2, Math.PI - 0.2); line(c, lw * 0.7);
  }
  function drawBeetle(c, s, time, e, lw, boss) {
    const ph = time * 10 + e.seed;
    for (let i = 0; i < 3; i++) { // Beine
      const x = -s * 0.4 + i * s * 0.4;
      c.beginPath(); c.moveTo(x, s * 0.3); c.lineTo(x + Math.sin(ph + i * 2) * s * 0.12, s * 0.72); line(c, lw * 1.1);
    }
    if (boss) { // Geweih
      c.beginPath(); c.moveTo(s * 0.55, -s * 0.2); c.quadraticCurveTo(s * 1.15, -s * 0.5, s * 1.0, -s * 1.05); c.quadraticCurveTo(s * 0.9, -s * 0.7, s * 0.75, -s * 0.75);
      c.moveTo(s * 0.55, -s * 0.05); c.quadraticCurveTo(s * 1.2, -s * 0.05, s * 1.25, -s * 0.6);
      line(c, lw * 3); line(c, lw * 1.6, "#8b5a3c");
    }
    ell(c, -s * 0.05, 0, s * 0.72, s * 0.58);
    c.fillStyle = rg(c, -s * 0.3, -s * 0.35, 0, s * 0.9, boss ? [[0, "#c79bff"], [1, "#4a2380"]] : [[0, "#d9a8ff"], [1, "#6a35b0"]]); c.fill(); line(c, lw);
    c.beginPath(); c.moveTo(-s * 0.05, -s * 0.56); c.lineTo(-s * 0.05, s * 0.56); line(c, lw * 0.8);
    ell(c, -s * 0.3, -s * 0.28, s * 0.18, s * 0.08, -0.4); fill(c, "rgba(255,255,255,0.7)");
    for (const [x, y] of [[-0.35, 0.15], [0.2, 0.25], [0.25, -0.2]]) { ell(c, x * s, y * s, s * 0.08, s * 0.08); fill(c, "rgba(60,20,110,0.55)"); }
    ell(c, s * 0.62, 0, s * 0.33, s * 0.3); fill(c, boss ? "#3a1c66" : "#4b2a7a"); line(c, lw);
    eyes(c, s * 0.68, -s * 0.05, s * 0.85, lw, true);
    if (boss) { // Krone
      c.beginPath(); c.moveTo(s * 0.42, -s * 0.32); c.lineTo(s * 0.4, -s * 0.62); c.lineTo(s * 0.55, -s * 0.46); c.lineTo(s * 0.66, -s * 0.7); c.lineTo(s * 0.77, -s * 0.46); c.lineTo(s * 0.92, -s * 0.62); c.lineTo(s * 0.88, -s * 0.3); c.closePath();
      fill(c, "#ffd45a"); line(c, lw * 0.8);
    }
  }
  function drawHopper(c, s, time, e, lw) {
    const hop = Math.abs(Math.sin(time * 9 + e.seed)) * s * 0.35;
    c.translate(0, -hop);
    // Sprungbeine
    c.beginPath(); c.moveTo(-s * 0.2, 0); c.lineTo(-s * 0.55, -s * 0.55); c.lineTo(-s * 0.85, s * 0.35); line(c, lw * 2.2); line(c, lw * 1.1, "#7fd04a");
    ell(c, -s * 0.05, 0, s * 0.75, s * 0.38); c.fillStyle = lg(c, 0, -s * 0.4, 0, s * 0.4, [[0, "#b8f06a"], [1, "#4fa52c"]]); c.fill(); line(c, lw);
    ell(c, -s * 0.15, -s * 0.12, s * 0.5, s * 0.16, -0.1); fill(c, "rgba(40,110,40,0.45)");
    ell(c, s * 0.55, -s * 0.1, s * 0.32, s * 0.3); c.fillStyle = rg(c, s * 0.5, -s * 0.2, 0, s * 0.35, [[0, "#d5ff8a"], [1, "#5fbf34"]]); c.fill(); line(c, lw);
    c.beginPath(); c.moveTo(s * 0.55, -s * 0.35); c.quadraticCurveTo(s * 0.7, -s * 0.9, s * 1.05, -s * 0.85); line(c, lw * 0.7);
    eyes(c, s * 0.62, -s * 0.12, s * 0.7, lw, false);
  }
  function drawPillbug(c, s, time, e, lw) {
    const w = Math.sin(time * 6 + e.seed) * 0.04;
    for (let i = 0; i < 4; i++) { c.beginPath(); const x = -s * 0.5 + i * s * 0.33; c.moveTo(x, s * 0.35); c.lineTo(x + s * 0.06 * (i % 2 ? 1 : -1) + w * s, s * 0.62); line(c, lw * 1.2); }
    c.beginPath(); c.ellipse(0, 0, s * 0.95, s * 0.62, 0, Math.PI, 0); c.lineTo(s * 0.95, s * 0.35); c.lineTo(-s * 0.95, s * 0.35); c.closePath();
    c.fillStyle = lg(c, 0, -s * 0.6, 0, s * 0.35, [[0, "#d6deeb"], [0.5, "#8d9ab3"], [1, "#56627c"]]); c.fill(); line(c, lw);
    for (let i = 1; i < 5; i++) { c.beginPath(); const x = -s * 0.95 + i * s * 0.38; c.moveTo(x, s * 0.33); c.quadraticCurveTo(x + s * 0.05, -s * 0.2, x, -s * 0.55 + Math.abs(x) * 0.2); line(c, lw * 0.7, "#3f4a62"); }
    ell(c, -s * 0.3, -s * 0.38, s * 0.3, s * 0.08, -0.2); fill(c, "rgba(255,255,255,0.6)");
    ell(c, s * 0.9, s * 0.1, s * 0.25, s * 0.22); fill(c, "#6c7894"); line(c, lw);
    eyes(c, s * 0.95, s * 0.04, s * 0.55, lw, true);
    // Schild-Symbol: gepanzert
    c.save(); c.translate(0, -s * 0.85); c.beginPath(); c.moveTo(-s * 0.18, -s * 0.15); c.lineTo(s * 0.18, -s * 0.15); c.quadraticCurveTo(s * 0.18, s * 0.1, 0, s * 0.22); c.quadraticCurveTo(-s * 0.18, s * 0.1, -s * 0.18, -s * 0.15); c.closePath(); fill(c, "#e6f0ff"); line(c, lw * 0.6); c.restore();
  }
  function drawSlime(c, s, time, e, lw) {
    const wob = Math.sin(time * 7 + e.seed);
    c.beginPath(); c.moveTo(-s * 0.9, s * 0.45);
    c.bezierCurveTo(-s * (1 + wob * 0.05), -s * 0.4, -s * 0.4, -s * (0.95 - wob * 0.08), 0, -s * (0.9 - wob * 0.08));
    c.bezierCurveTo(s * 0.4, -s * (0.95 - wob * 0.08), s * (1 + wob * 0.05), -s * 0.4, s * 0.9, s * 0.45); c.closePath();
    c.fillStyle = rg(c, -s * 0.2, -s * 0.4, 0, s, [[0, "#e9d8ff"], [0.5, "#b48cff"], [1, "#7a4fe0"]]); c.globalAlpha = 0.92; c.fill(); c.globalAlpha = 1; line(c, lw);
    ell(c, -s * 0.35, -s * 0.45, s * 0.16, s * 0.1, -0.5); fill(c, "rgba(255,255,255,0.75)");
    ell(c, s * 0.1, s * 0.15, s * 0.1, s * 0.1); fill(c, "rgba(90,50,170,0.35)");
    eyes(c, s * 0.25, -s * 0.2, s * 0.75, lw, false);
  }
  function drawWasp(c, s, time, e, lw, boss) {
    const flap = Math.sin(time * 40 + e.seed) * 0.5 + 0.5;
    // Flügel
    c.globalAlpha = 0.75;
    for (const dx of [-s * 0.15, s * 0.15]) {
      ell(c, dx, -s * 0.6, s * 0.28, s * (0.45 + flap * 0.15), dx < 0 ? -0.5 : 0.3); fill(c, "#e9f8ff"); line(c, lw * 0.6);
    }
    c.globalAlpha = 1;
    // Stachel
    c.beginPath(); c.moveTo(-s * 0.85, s * 0.08); c.lineTo(-s * 1.15, s * 0.22); c.lineTo(-s * 0.8, s * 0.25); c.closePath(); fill(c, "#2a2a3a"); line(c, lw * 0.6);
    ell(c, -s * 0.3, s * 0.1, s * 0.62, s * 0.45);
    c.fillStyle = rg(c, -s * 0.4, -s * 0.1, 0, s * 0.7, [[0, "#ffe27a"], [1, "#e6a514"]]); c.fill();
    c.save(); ell(c, -s * 0.3, s * 0.1, s * 0.62, s * 0.45); c.clip();
    c.fillStyle = "#2a2a3a"; for (const x of [-0.6, -0.3, 0.0]) { c.fillRect(x * s, -s, s * 0.13, s * 2); }
    c.restore();
    ell(c, -s * 0.3, s * 0.1, s * 0.62, s * 0.45); line(c, lw);
    ell(c, s * 0.42, -s * 0.05, s * 0.34, s * 0.32); c.fillStyle = rg(c, s * 0.35, -s * 0.15, 0, s * 0.4, [[0, "#ffe27a"], [1, "#e6a514"]]); c.fill(); line(c, lw);
    eyes(c, s * 0.48, -s * 0.07, s * 0.8, lw, true);
    if (boss) {
      c.beginPath(); c.moveTo(s * 0.22, -s * 0.3); c.lineTo(s * 0.22, -s * 0.6); c.lineTo(s * 0.36, -s * 0.46); c.lineTo(s * 0.46, -s * 0.68); c.lineTo(s * 0.56, -s * 0.46); c.lineTo(s * 0.7, -s * 0.6); c.lineTo(s * 0.66, -s * 0.28); c.closePath(); fill(c, "#ff7aa8"); line(c, lw * 0.8);
    }
  }
  function drawSnail(c, s, time, e, lw) {
    const st = Math.sin(time * 3 + e.seed) * 0.05;
    c.beginPath(); c.moveTo(-s * 0.9, s * 0.45); c.quadraticCurveTo(0, s * (0.35 + st), s * 0.75, s * 0.3); c.quadraticCurveTo(s * 0.9, -s * 0.2, s * 0.65, -s * 0.35);
    c.lineTo(s * 0.4, s * 0.1); c.lineTo(-s * 0.9, s * 0.6); c.closePath();
    c.fillStyle = "#a8e6c8"; c.fill(); line(c, lw);
    c.beginPath(); c.moveTo(s * 0.62, -s * 0.3); c.lineTo(s * 0.55, -s * 0.75); c.moveTo(s * 0.75, -s * 0.25); c.lineTo(s * 0.88, -s * 0.66); line(c, lw * 0.9);
    ell(c, s * 0.55, -s * 0.78, s * 0.12, s * 0.12); fill(c, "#fff"); line(c, lw * 0.5); ell(c, s * 0.57, -s * 0.77, s * 0.06, s * 0.06); fill(c, "#1a1a2e");
    ell(c, s * 0.9, -s * 0.7, s * 0.12, s * 0.12); fill(c, "#fff"); line(c, lw * 0.5); ell(c, s * 0.92, -s * 0.69, s * 0.06, s * 0.06); fill(c, "#1a1a2e");
    ell(c, -s * 0.2, -s * 0.12, s * 0.58, s * 0.55);
    c.fillStyle = rg(c, -s * 0.35, -s * 0.35, 0, s * 0.7, [[0, "#ffc9e2"], [1, "#d0628f"]]); c.fill(); line(c, lw);
    c.beginPath();
    for (let a = 0; a < 9; a += 0.2) { const rr0 = s * 0.5 * (1 - a / 10); const px = -s * 0.2 + Math.cos(a) * rr0, py = -s * 0.12 + Math.sin(a) * rr0; a === 0 ? c.moveTo(px, py) : c.lineTo(px, py); }
    line(c, lw * 0.7, "rgba(120,30,70,0.6)");
  }

  // ---------- Nestbaum (Basis) ----------
  function drawNestTree(c, x, y, hurtT, time) {
    c.save(); c.translate(x, y);
    const sh = hurtT > 0 ? Math.sin(time * 60) * 0.03 : 0;
    c.translate(sh, 0);
    c.fillStyle = "rgba(20,40,30,0.3)"; ell(c, 0.05, 0.55, 0.75, 0.22); c.fill();
    // Stamm
    c.beginPath(); c.moveTo(-0.22, 0.55); c.quadraticCurveTo(-0.15, 0, -0.18, -0.5); c.lineTo(0.18, -0.5); c.quadraticCurveTo(0.15, 0, 0.26, 0.55); c.closePath();
    c.fillStyle = lg(c, -0.2, 0, 0.2, 0, [[0, "#a86b3c"], [1, "#6d4020"]]); c.fill(); line(c, 0.04);
    // Krone
    for (const [cx, cy, cr] of [[-0.45, -0.75, 0.38], [0.45, -0.75, 0.38], [0, -1.0, 0.45], [-0.25, -0.5, 0.33], [0.3, -0.5, 0.33]]) {
      ell(c, cx, cy, cr, cr * 0.9); c.fillStyle = rg(c, cx - cr * 0.3, cy - cr * 0.4, 0, cr * 1.2, [[0, "#7fdc8a"], [1, "#2f9a63"]]); c.fill(); line(c, 0.04);
    }
    // Nest in der Krone
    ell(c, 0, -0.55, 0.5, 0.2); c.fillStyle = lg(c, 0, -0.75, 0, -0.35, [[0, "#c58a52"], [1, "#7a4a22"]]); c.fill(); line(c, 0.04);
    for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-0.45 + i * 0.16, -0.5 + (i % 2) * 0.06); c.lineTo(-0.3 + i * 0.16, -0.62 - (i % 2) * 0.04); line(c, 0.02, "rgba(70,40,15,0.6)"); }
    // Eier
    for (const [ex, ey] of [[-0.18, -0.7], [0.0, -0.76], [0.18, -0.7]]) drawEggSmall(c, ex, ey, 0.11, time);
    c.restore();
  }
  function drawEggSmall(c, x, y, s) {
    ell(c, x, y, s * 0.78, s); c.fillStyle = rg(c, x - s * 0.3, y - s * 0.4, 0, s * 1.2, [[0, "#ffffff"], [1, "#7cc3f2"]]); c.fill(); line(c, 0.025);
  }

  // ---------- Wald-Deko ----------
  function drawPine(c, x, y, s, hue) {
    c.save(); c.translate(x, y);
    c.fillStyle = "rgba(10,40,30,0.28)"; ell(c, s * 0.1, s * 0.05, s * 0.55, s * 0.18); c.fill();
    c.fillStyle = "#6d4020"; c.fillRect(-s * 0.08, -s * 0.2, s * 0.16, s * 0.25);
    const cols = hue === 1 ? ["#3bb07a", "#1f7a55"] : hue === 2 ? ["#4bbf9a", "#1d7c6a"] : ["#56c26f", "#23834a"];
    for (let i = 0; i < 3; i++) {
      const w = s * (0.62 - i * 0.14), yy = -s * (0.15 + i * 0.32), h = s * 0.5;
      c.beginPath(); c.moveTo(0, yy - h);
      c.quadraticCurveTo(w * 0.3, yy - h * 0.6, w, yy); c.quadraticCurveTo(0, yy + h * 0.18, -w, yy); c.quadraticCurveTo(-w * 0.3, yy - h * 0.6, 0, yy - h); c.closePath();
      c.fillStyle = lg(c, -w, yy - h, w, yy, [[0, cols[0]], [1, cols[1]]]); c.fill(); line(c, s * 0.05);
      c.beginPath(); c.moveTo(-w * 0.15, yy - h * 0.7); c.quadraticCurveTo(-w * 0.45, yy - h * 0.25, -w * 0.6, yy - h * 0.05); line(c, s * 0.03, "rgba(255,255,255,0.35)");
    }
    c.restore();
  }
  function drawBush(c, x, y, s, hue) {
    c.save(); c.translate(x, y);
    c.fillStyle = "rgba(10,40,30,0.25)"; ell(c, 0, s * 0.3, s * 0.7, s * 0.2); c.fill();
    const col = hue ? ["#8fe08e", "#3aa65e"] : ["#7fd6a8", "#2f9670"];
    for (const [bx, by, br] of [[-0.32, 0, 0.36], [0.32, 0, 0.36], [0, -0.22, 0.42]]) {
      ell(c, bx * s, by * s, br * s, br * s * 0.9); c.fillStyle = rg(c, (bx - 0.1) * s, (by - 0.15) * s, 0, br * s * 1.2, [[0, col[0]], [1, col[1]]]); c.fill(); line(c, s * 0.05);
    }
    if (hue) for (const [fx, fy] of [[-0.25, -0.1], [0.2, -0.3], [0.35, 0.05]]) { ell(c, fx * s, fy * s, s * 0.07, s * 0.07); fill(c, "#ffffff"); ell(c, fx * s, fy * s, s * 0.03, s * 0.03); fill(c, "#ffd35a"); }
    c.restore();
  }
  function drawRock(c, x, y, s) {
    c.save(); c.translate(x, y);
    c.beginPath(); c.moveTo(-s * 0.5, s * 0.2); c.lineTo(-s * 0.4, -s * 0.2); c.lineTo(-s * 0.05, -s * 0.35); c.lineTo(s * 0.4, -s * 0.2); c.lineTo(s * 0.5, s * 0.2); c.closePath();
    c.fillStyle = lg(c, 0, -s * 0.35, 0, s * 0.2, [[0, "#c9d3df"], [1, "#7d8a9c"]]); c.fill(); line(c, s * 0.08);
    c.restore();
  }
  function drawMushroom(c, x, y, s) {
    c.save(); c.translate(x, y);
    rr(c, -s * 0.12, -s * 0.2, s * 0.24, s * 0.35, s * 0.08); fill(c, "#f4f1e6"); line(c, s * 0.08);
    c.beginPath(); c.arc(0, -s * 0.2, s * 0.35, Math.PI, 0); c.closePath(); fill(c, "#5aa8ff"); line(c, s * 0.08);
    ell(c, -s * 0.12, -s * 0.36, s * 0.06, s * 0.05); fill(c, "#fff"); ell(c, s * 0.14, -s * 0.3, s * 0.05, s * 0.04); fill(c, "#fff");
    c.restore();
  }
  function drawFlower(c, x, y, s, col) {
    c.save(); c.translate(x, y);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ell(c, Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3, s * 0.22, s * 0.22); fill(c, col); }
    ell(c, 0, 0, s * 0.18, s * 0.18); fill(c, "#ffd35a");
    c.restore();
  }
  function drawStump(c, x, y, s) {
    c.save(); c.translate(x, y);
    rr(c, -s * 0.35, -s * 0.15, s * 0.7, s * 0.4, s * 0.1); fill(c, "#8a5428"); line(c, s * 0.07);
    ell(c, 0, -s * 0.15, s * 0.35, s * 0.14); fill(c, "#d9a266"); line(c, s * 0.07);
    ell(c, 0, -s * 0.15, s * 0.18, s * 0.07); line(c, s * 0.04, "rgba(110,60,20,0.6)");
    c.restore();
  }
  function drawBurrow(c, x, y, time) { // Krabbler-Höhle (Eingang)
    c.save(); c.translate(x, y);
    ell(c, 0, 0, 0.62, 0.36); c.fillStyle = lg(c, 0, -0.36, 0, 0.36, [[0, "#9a6a43"], [1, "#6b4527"]]); c.fill(); line(c, 0.04);
    ell(c, 0, 0.04, 0.44, 0.24); c.fillStyle = rg(c, 0, 0.05, 0, 0.45, [[0, "#140a1f"], [1, "#3c2540"]]); c.fill(); line(c, 0.03);
    const g = 0.5 + Math.sin(time * 3) * 0.5;
    ell(c, -0.12, 0.02, 0.04, 0.03); fill(c, "rgba(255,220,120," + (0.5 + g * 0.5) + ")");
    ell(c, 0.1, 0.02, 0.04, 0.03); fill(c, "rgba(255,220,120," + (0.5 + g * 0.5) + ")");
    c.restore();
  }


  // ---------- weitere Deko für die Gebiete ----------
  function drawRoundTree(c, x, y, s, hue) {
    c.save(); c.translate(x, y);
    c.fillStyle = "rgba(10,40,30,0.28)"; ell(c, s * 0.1, s * 0.08, s * 0.6, s * 0.2); c.fill();
    rr(c, -s * 0.09, -s * 0.35, s * 0.18, s * 0.42, s * 0.05); fill(c, "#7a4a22"); line(c, s * 0.05);
    const cols = hue ? ["#9be37e", "#3f9e4f"] : ["#7fd6a0", "#2b8a62"];
    for (const [bx, by, br] of [[-0.28, -0.55, 0.32], [0.28, -0.55, 0.32], [0, -0.8, 0.4]]) {
      ell(c, bx * s, by * s, br * s, br * s * 0.92); c.fillStyle = rg(c, (bx - 0.1) * s, (by - 0.15) * s, 0, br * s * 1.3, [[0, cols[0]], [1, cols[1]]]); c.fill(); line(c, s * 0.05);
    }
    ell(c, -s * 0.12, -s * 0.95, s * 0.12, s * 0.06, -0.4); fill(c, "rgba(255,255,255,0.35)");
    c.restore();
  }
  function drawPalm(c, x, y, s) {
    c.save(); c.translate(x, y);
    c.fillStyle = "rgba(120,80,20,0.25)"; ell(c, s * 0.2, s * 0.05, s * 0.6, s * 0.18); c.fill();
    c.beginPath(); c.moveTo(-s * 0.06, 0); c.quadraticCurveTo(-s * 0.12, -s * 0.6, s * 0.12, -s * 1.1); c.lineTo(s * 0.22, -s * 1.08); c.quadraticCurveTo(s * 0.02, -s * 0.6, s * 0.08, 0); c.closePath();
    c.fillStyle = lg(c, -s * 0.1, 0, s * 0.2, 0, [[0, "#d9a266"], [1, "#9c6230"]]); c.fill(); line(c, s * 0.05);
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.55;
      c.save(); c.translate(s * 0.17, -s * 1.1); c.rotate(a);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * 0.3, -s * 0.18, s * 0.62, s * 0.08); c.quadraticCurveTo(s * 0.3, s * 0.02, 0, 0);
      c.fillStyle = i % 2 ? "#4fc36a" : "#3aa65e"; c.fill(); line(c, s * 0.04);
      c.restore();
    }
    for (const [cx, cy] of [[0.1, -1.02], [0.24, -1.0]]) { ell(c, cx * s, cy * s, s * 0.07, s * 0.07); fill(c, "#7a4a22"); }
    c.restore();
  }
  function drawShell(c, x, y, s, col) {
    c.save(); c.translate(x, y);
    c.beginPath(); c.moveTo(0, s * 0.3); c.lineTo(-s * 0.4, -s * 0.15); c.quadraticCurveTo(0, -s * 0.5, s * 0.4, -s * 0.15); c.closePath();
    fill(c, col || "#ffd1e8"); line(c, s * 0.1);
    c.beginPath(); c.moveTo(0, s * 0.28); c.lineTo(0, -s * 0.3); c.moveTo(0, s * 0.28); c.lineTo(-s * 0.2, -s * 0.25); c.moveTo(0, s * 0.28); c.lineTo(s * 0.2, -s * 0.25); line(c, s * 0.06, "rgba(26,43,76,0.4)");
    c.restore();
  }
  function drawStarfish(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    c.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.18 : s * 0.45, a = i / 10 * TAU - Math.PI / 2; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); fill(c, "#ff9f7a"); line(c, s * 0.08);
    c.restore();
  }
  function drawPool(c, x, y, s) {
    c.save(); c.translate(x, y);
    ell(c, 0, 0, s, s * 0.55); c.fillStyle = "#e0c07a"; c.fill();
    ell(c, 0, 0, s * 0.9, s * 0.47); c.fillStyle = lg(c, 0, -s * 0.5, 0, s * 0.5, [[0, "#7fd8ff"], [1, "#2f8fd8"]]); c.fill(); line(c, s * 0.06);
    ell(c, -s * 0.3, -s * 0.15, s * 0.25, s * 0.06); fill(c, "rgba(255,255,255,0.6)");
    ell(c, s * 0.25, s * 0.12, s * 0.15, s * 0.04); fill(c, "rgba(255,255,255,0.45)");
    c.restore();
  }
  function drawSnowPine(c, x, y, s) {
    drawPine(c, x, y, s, 2);
    c.save(); c.translate(x, y);
    for (let i = 0; i < 3; i++) {
      const w = s * (0.62 - i * 0.14), yy = -s * (0.15 + i * 0.32), h = s * 0.5;
      c.beginPath(); c.moveTo(0, yy - h); c.quadraticCurveTo(w * 0.25, yy - h * 0.62, w * 0.55, yy - h * 0.3);
      c.quadraticCurveTo(w * 0.3, yy - h * 0.38, w * 0.1, yy - h * 0.3); c.quadraticCurveTo(-w * 0.15, yy - h * 0.42, -w * 0.5, yy - h * 0.3);
      c.quadraticCurveTo(-w * 0.25, yy - h * 0.62, 0, yy - h); c.closePath();
      fill(c, "#ffffff"); line(c, s * 0.03);
    }
    c.restore();
  }
  function drawCrystal(c, x, y, s) {
    c.save(); c.translate(x, y);
    c.fillStyle = "rgba(40,80,140,0.2)"; ell(c, 0, s * 0.05, s * 0.45, s * 0.12); c.fill();
    for (const [dx, h, w, a] of [[-0.18, 0.55, 0.14, -0.3], [0.05, 0.85, 0.18, 0.05], [0.25, 0.5, 0.13, 0.35]]) {
      c.save(); c.translate(dx * s, 0); c.rotate(a);
      c.beginPath(); c.moveTo(-w * s, 0); c.lineTo(-w * s, -h * s * 0.75); c.lineTo(0, -h * s); c.lineTo(w * s, -h * s * 0.75); c.lineTo(w * s, 0); c.closePath();
      c.fillStyle = lg(c, -w * s, 0, w * s, 0, [[0, "#e9fbff"], [0.5, "#9fe0ff"], [1, "#5aa8e8"]]); c.fill(); line(c, s * 0.05);
      c.restore();
    }
    c.restore();
  }
  function drawSnowman(c, x, y, s) {
    c.save(); c.translate(x, y);
    c.fillStyle = "rgba(40,80,140,0.2)"; ell(c, 0, s * 0.05, s * 0.4, s * 0.12); c.fill();
    ell(c, 0, -s * 0.22, s * 0.3, s * 0.27); fill(c, "#ffffff"); line(c, s * 0.05);
    ell(c, 0, -s * 0.62, s * 0.21, s * 0.2); fill(c, "#ffffff"); line(c, s * 0.05);
    ell(c, -s * 0.07, -s * 0.66, s * 0.03, s * 0.03); fill(c, OL); ell(c, s * 0.07, -s * 0.66, s * 0.03, s * 0.03); fill(c, OL);
    c.beginPath(); c.moveTo(0, -s * 0.6); c.lineTo(s * 0.2, -s * 0.56); c.lineTo(0, -s * 0.54); c.closePath(); fill(c, "#ff9d42");
    rr(c, -s * 0.22, -s * 0.47, s * 0.44, s * 0.07, s * 0.03); fill(c, "#4f86e8"); line(c, s * 0.03);
    c.restore();
  }
  function drawCloud(c, x, y, s, a) {
    c.save(); c.translate(x, y); c.globalAlpha = a == null ? 1 : a;
    c.fillStyle = "rgba(90,130,200,0.18)"; ell(c, 0, s * 0.35, s * 0.9, s * 0.18); c.fill();
    for (const [bx, by, br] of [[-0.5, 0.05, 0.32], [0.5, 0.05, 0.34], [-0.15, -0.15, 0.42], [0.22, -0.2, 0.36], [0, 0.12, 0.4]]) {
      ell(c, bx * s, by * s, br * s, br * s * 0.85); c.fillStyle = rg(c, (bx - 0.1) * s, (by - 0.2) * s, 0, br * s * 1.2, [[0, "#ffffff"], [1, "#dcebff"]]); c.fill();
    }
    c.beginPath(); c.moveTo(-s * 0.8, s * 0.2); c.quadraticCurveTo(0, s * 0.38, s * 0.82, s * 0.2); line(c, s * 0.04, "rgba(120,150,210,0.6)");
    c.restore();
  }
  function drawIsland(c, x, y, s) {
    c.save(); c.translate(x, y);
    c.beginPath(); c.moveTo(-s * 0.5, 0); c.quadraticCurveTo(-s * 0.3, s * 0.6, 0, s * 0.75); c.quadraticCurveTo(s * 0.3, s * 0.6, s * 0.5, 0); c.closePath();
    c.fillStyle = lg(c, 0, 0, 0, s * 0.75, [[0, "#b98d5c"], [1, "#7a5530"]]); c.fill(); line(c, s * 0.05);
    ell(c, 0, 0, s * 0.52, s * 0.16); fill(c, "#7fdc8a"); line(c, s * 0.05);
    c.restore();
    drawRoundTree(c, x, y, s * 0.55, 1);
  }

  // ---------- Kleinkram ----------
  function drawCoin(c, x, y, s) {
    ell(c, x, y, s, s); c.fillStyle = rg(c, x - s * 0.3, y - s * 0.3, 0, s * 1.2, [[0, "#fff3b0"], [0.6, "#ffcc3d"], [1, "#e29a12"]]); c.fill(); line(c, s * 0.22, "#8a5a10");
    ell(c, x, y, s * 0.55, s * 0.55); line(c, s * 0.14, "rgba(160,100,10,0.6)");
  }
  function drawFeather(c, s, col) {
    c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.55, s, 0); c.quadraticCurveTo(0, s * 0.55, -s, 0); c.closePath();
    fill(c, col); line(c, s * 0.18);
    c.beginPath(); c.moveTo(-s * 1.15, 0); c.lineTo(s * 0.9, 0); line(c, s * 0.12);
  }

  window.Art = {
    TIERS, SPECIES, RARITY, PAL, SKIN, MAXT, ESC, ENEMIES, OL, birdR, birdSprite, clearSprites, drawBird, drawEgg, drawEnemy, drawNestTree,
    drawPine, drawBush, drawRock, drawRoundTree, drawPalm, drawShell, drawStarfish, drawPool, drawSnowPine, drawCrystal, drawSnowman, drawCloud, drawIsland, drawMushroom, drawFlower, drawStump, drawBurrow, drawCoin, drawFeather,
    lighten, ell, line, fill, rg, lg, rr,
  };
})();
