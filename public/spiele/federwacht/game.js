/* Federwacht – Spiel-Logik und Darstellung */
(function () {
  "use strict";
  const A = window.Art, SX = window.Sfx;
  const TAU = Math.PI * 2;
  const $ = (id) => document.getElementById(id);

  // ---------- In DreamStudy (host.js): eigener Speicher je Schüler, der Spielstand liegt am Server der Schüler-App ----------
  const HOST = window.FWHost || null;
  const LS = HOST ? HOST.speicher : localStorage;

  // ---------- Welt (Einheit = 1 Feld) ----------
  const GC = 4, GR = 5, GX = 0.95, GY = 1.95;
  const ROADW = 0.9;
  const WORLD = { x0: -0.25, x1: 6.35, y0: -0.1, y1: 8.62 };
  // Gebiete: alle 10 Wellen ein neues, mit eigenem Weg
  const MAPS = [
    { name: "Federwald", theme: "forest", path: [[1.45, 0.2], [1.45, 1.25], [5.6, 1.25], [5.6, 7.65], [1.25, 7.65]] },
    { name: "Sonnenbucht", theme: "beach", path: [[5.6, 0.2], [5.6, 7.65], [0.3, 7.65], [0.3, 1.25], [3.2, 1.25]] },
    { name: "Frostgipfel", theme: "snow", path: [[6.25, 4.45], [5.6, 4.45], [5.6, 1.25], [0.3, 1.25], [0.3, 7.65], [4.4, 7.65]] },
    { name: "Wolkenreich", theme: "sky", path: [[2.95, 0.2], [2.95, 1.25], [0.3, 1.25], [0.3, 7.65], [5.6, 7.65], [5.6, 2.65]] },
  ];
  let MAP = MAPS[0], PATH = MAP.path, NEST = { x: 0, y: 0 }, MAPI = -1;
  let segs = [], PLEN = 0;
  function setMap(i) {
    if (i === MAPI) return false;
    MAPI = i; MAP = MAPS[i]; PATH = MAP.path; segs = []; PLEN = 0;
    SX.theme(MAP.theme, false);
    for (let k = 0; k < PATH.length - 1; k++) {
      const [x0, y0] = PATH[k], [x1, y1] = PATH[k + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      segs.push({ x0, y0, x1, y1, len, d0: PLEN, dx: (x1 - x0) / len, dy: (y1 - y0) / len });
      PLEN += len;
    }
    const ls = segs[segs.length - 1];
    NEST = { x: ls.x1 + ls.dx * 0.75, y: ls.y1 + ls.dy * 0.75 + (Math.abs(ls.dy) > 0.5 ? 0 : 0.07) };
    return true;
  }
  const mapForWave = (w) => Math.floor(Math.max(0, w - 1) / 10) % MAPS.length;
  setMap(0);
  function pathPos(d) {
    d = Math.max(0, Math.min(PLEN, d));
    for (const s of segs) if (d <= s.d0 + s.len) { const u = d - s.d0; return { x: s.x0 + s.dx * u, y: s.y0 + s.dy * u, dx: s.dx, dy: s.dy }; }
    const s = segs[segs.length - 1]; return { x: s.x1, y: s.y1, dx: s.dx, dy: s.dy };
  }
  function distToPath(x, y) {
    let m = 1e9;
    for (const s of segs) {
      const t = Math.max(0, Math.min(s.len, (x - s.x0) * s.dx + (y - s.y0) * s.dy));
      m = Math.min(m, Math.hypot(x - (s.x0 + s.dx * t), y - (s.y0 + s.dy * t)));
    }
    return m;
  }
  const cellCenter = (i) => ({ x: GX + (i % GC) + 0.5, y: GY + Math.floor(i / GC) + 0.5 });
  function cellAt(x, y, tol) {
    const c = Math.floor(x - GX), r = Math.floor(y - GY);
    if (c >= 0 && c < GC && r >= 0 && r < GR) return r * GC + c;
    if (tol) { // knapp daneben: nächstes Feld
      let best = -1, bd = tol;
      for (let i = 0; i < GC * GR; i++) { const p = cellCenter(i), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = i; } }
      return best;
    }
    return -1;
  }

  // ---------- Werte ----------
  const UPG = [
    { id: "dmg", name: "Scharfe Schnäbel", desc: "+10 % Schaden aller Vögel", max: 15, base: 10, k: 1.42 },
    { id: "rate", name: "Flinke Flügel", desc: "+4 % Angriffstempo", max: 10, base: 12, k: 1.45 },
    { id: "coins", name: "Kriegskasse", desc: "+20 Startmünzen", max: 10, base: 8, k: 1.4 },
    { id: "loot", name: "Beutejäger", desc: "+8 % Münzen von Krabblern", max: 10, base: 12, k: 1.45 },
    { id: "cheap", name: "Eierrabatt", desc: "−4 % Eipreis", max: 8, base: 14, k: 1.5 },
    { id: "golden", name: "Glückseier", desc: "+4 % Chance auf Stufe-2-Küken", max: 10, base: 15, k: 1.5 },
    { id: "lives", name: "Dicker Nestbaum", desc: "+2 Leben", max: 10, base: 10, k: 1.45 },
    { id: "wind", name: "Windmeister", desc: "Windstoß lädt 12 % schneller", max: 5, base: 18, k: 1.6 },
  ];
  const upCost = (u, l) => Math.round(u.base * Math.pow(u.k, l));

  let meta = loadMeta();
  function loadMeta() {
    let m = null;
    try { m = JSON.parse(LS.getItem("fw_meta") || "null"); } catch (e) { /* neu */ }
    m = m || {};
    m.feathers = m.feathers || 0; m.best = m.best || 0; m.up = m.up || {}; m.seen = m.seen || [1];
    m.birds = m.birds || { meise: { lvl: 1, cards: 0 }, specht: { lvl: 1, cards: 0 } };
    m.team = (m.team || ["meise", "specht"]).filter((k) => m.birds[k]);
    if (!m.team.length) m.team = ["meise"];
    if (m.balls == null) m.balls = 3;
    m.tut = !!m.tut; m.set = m.set || { sound: true, music: true, haptic: true }; m.runs = m.runs || 0;
    recInit(m);
    m.nest = m.nest || { lvl: 1, t: Date.now() }; m.inv = m.inv || []; m.gear = m.gear || {}; m.skin = m.skin || {}; m.board = m.board || "classic";
    return m;
  }
  function saveMeta() { try { LS.setItem("fw_meta", JSON.stringify(meta)); LS.setItem("fw_t", Date.now()); } catch (e) { /* voll */ } syncSoon(); }

  // ---------- In der Keto-App (/fw/): Spielstand am Server, Glückskugeln für echte Ziele ----------
  const KETO = /^\/fw(\/|$)/.test(location.pathname);
  let bonus = [], carbLimit = 20, syncT = 0, ketoState = KETO ? "laden" : "aus";
  function syncNow(keep) {
    if (HOST) { clearTimeout(syncT); syncT = 0; HOST.merken({ meta, run: loadRun(), t: +LS.getItem("fw_t") || Date.now() }, !!keep); return; }
    if (!KETO || ketoState !== "ok") return;
    clearTimeout(syncT); syncT = 0;
    const t = +LS.getItem("fw_t") || Date.now();
    fetch("/api/kv/fw", { method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "same-origin", keepalive: !!keep, body: JSON.stringify({ value: { meta, run: loadRun(), t } }) }).catch(() => {});
  }
  function syncSoon() { if (!KETO && !HOST) return; clearTimeout(syncT); syncT = setTimeout(syncNow, 1500); }
  async function ketoBoot() {
    $("ketoBack").style.display = ""; $("menu").classList.add("keto");
    try {
      const r = await fetch("/api/fw", { credentials: "same-origin", cache: "no-store" });
      if (r.status === 401) { ketoState = "login"; renderBonus(); return; }
      const j = await r.json();
      ketoState = "ok";
      bonus = j.bonus || []; carbLimit = j.carb || 20;
      if (j.ach) { ach = j.ach; }
      const s = j.save, localT = +LS.getItem("fw_t") || 0;
      if (s && s.meta && (s.t || 0) > localT) {
        LS.setItem("fw_meta", JSON.stringify(s.meta));
        if (s.run) LS.setItem("fw_run", JSON.stringify(s.run)); else LS.removeItem("fw_run");
        LS.setItem("fw_t", s.t);
        meta = loadMeta(); applySkins();
        Object.keys(meta.set).forEach((k) => SX.set(k, meta.set[k])); syncToggles();
        if (G && G.mode === "menu") toMenu();
      } else if (!s || localT > (s.t || 0)) syncNow();
      if (ach) { meta.ach = ach; saveMeta(); }
      renderMenu();
    } catch (e) { ketoState = "offline"; renderBonus(); }
  }
  function dayLabel(d) {
    const t = new Date(), y = new Date(Date.now() - 864e5), f = (x) => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
    if (d === f(t)) return "Heute"; if (d === f(y)) return "Gestern";
    return ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(d + "T12:00:00").getDay()];
  }
  function renderBonus() {
    const el = $("kBonus");
    if (!KETO) { el.style.display = "none"; return; }
    el.style.display = "";
    if (ketoState === "login") { el.innerHTML = '<b>Nicht angemeldet</b><span>Melde dich in der Keto-App an, dann wird dein Spielstand gespeichert und du bekommst Boni.</span><a class="btn alt" href="/">Zur Anmeldung</a>'; return; }
    if (ketoState !== "ok") { el.innerHTML = '<b>Keto-Bonus</b><span>' + (ketoState === "laden" ? "Wird geladen …" : "Gerade offline. Dein Spielstand wird später gespeichert.") + "</span>"; return; }
    meta.claimed = meta.claimed || {};
    const open = bonus.filter((b) => !meta.claimed[b.key]);
    if (!open.length) { el.innerHTML = '<b>Keto-Bonus</b><span>Unter ' + carbLimit + " g KH am Tag, Proteinziel und Wasserziel bringen dir je eine Glückskugel.</span>"; return; }
    const balls = open.reduce((a, b) => a + (b.balls || 0), 0), fe = open.reduce((a, b) => a + (b.feathers || 0), 0);
    const list = open.slice(0, 3).map((b) => dayLabel(b.date) + ": " + b.n).join(" · ") + (open.length > 3 ? " · +" + (open.length - 3) : "");
    el.innerHTML = '<b>Keto-Bonus</b><span>' + list + '</span><button class="btn ball" id="kClaim"><span class="ballIco"></span>+' + balls + (balls === 1 ? " Kugel" : " Kugeln") + (fe ? " & +" + fe + " Federn" : "") + " holen</button>";
    $("kClaim").addEventListener("click", claimBonus);
  }
  function claimBonus() {
    SX.init();
    meta.claimed = meta.claimed || {};
    const open = bonus.filter((b) => !meta.claimed[b.key]);
    if (!open.length) return;
    let balls = 0, fe = 0;
    open.forEach((b) => { meta.claimed[b.key] = 1; balls += b.balls || 0; fe += b.feathers || 0; });
    // alte Einträge aufräumen (Boni gibt es nur für die letzten 7 Tage)
    const cut = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
    Object.keys(meta.claimed).forEach((k) => { if (k.slice(0, 10) < cut) delete meta.claimed[k]; });
    meta.balls += balls; meta.feathers += fe;
    saveMeta(); syncNow();
    SX.S.unlock(); SX.haptic("big");
    toast("+" + balls + (balls === 1 ? " Glückskugel" : " Glückskugeln") + (fe ? " und +" + fe + " Federn" : "") + " für deine Keto-Ziele");
    renderMenu();
  }
  const U = (id) => meta.up[id] || 0;

  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const SPC = (sp) => A.SPECIES[sp] || A.SPECIES.meise;
  // ======================= Fortschritt =======================
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const strHash = (t) => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; };
  function isoWeek(d) {
    d = d || new Date();
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), dn = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - dn);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + "-W" + String(Math.ceil(((t - y0) / 864e5 + 1) / 7)).padStart(2, "0");
  }
  // --- Tagesauftrag ---
  const QUESTS = [
    { id: "wave", ev: "wave", max: true, goal: () => Math.max(6, Math.min(45, Math.round(meta.best * 0.8))), n: (g) => "Erreiche Welle " + g },
    { id: "boss", ev: "boss", goal: () => (meta.best >= 15 ? 3 : 1), n: (g) => g === 1 ? "Besiege einen Boss" : "Besiege " + g + " Bosse" },
    { id: "merge", ev: "merge", goal: () => 40, n: (g) => "Verschmelze " + g + " Mal" },
    { id: "kills", ev: "kill", goal: () => 200, n: (g) => "Besiege " + g + " Krabbler" },
    { id: "tier", ev: "tier", max: true, goal: () => Math.min(9, Math.max(4, Math.max(...meta.seen) - 1)), n: (g) => "Erreiche Rang " + g + " in einer Runde" },
    { id: "ball", ev: "ball", goal: () => 1, n: () => "Öffne eine Glückskugel" },
  ];
  const QREW = { balls: 2, feathers: 30 };
  function daily() {
    const d = today();
    if (!meta.daily || meta.daily.date !== d) {
      let pool = QUESTS; if (meta.balls < 1 && !KETO) pool = QUESTS.filter((q) => q.id !== "ball");
      const q = pool[strHash(d) % pool.length];
      meta.daily = { date: d, id: q.id, goal: q.goal(), prog: 0, done: false, claimed: false };
    }
    return meta.daily;
  }
  function questEv(ev, v) {
    const D = daily(); if (D.done) return;
    const q = QUESTS.find((x) => x.id === D.id); if (!q || q.ev !== ev) return;
    D.prog = q.max ? Math.max(D.prog, v) : D.prog + (v || 1);
    if (D.prog >= D.goal) { D.prog = D.goal; D.done = true; saveMeta(); setTimeout(() => toast("Tagesauftrag geschafft! Belohnung im Menü"), 300); SX.S.unlock(); }
  }
  function renderDaily() {
    const D = daily(), q = QUESTS.find((x) => x.id === D.id), el = $("mDaily");
    const pct = Math.min(100, D.prog / D.goal * 100);
    el.className = "daily" + (D.done && !D.claimed ? " ready" : "") + (D.claimed ? " claimed" : "");
    el.innerHTML = '<div class="dq-h"><b>Tagesauftrag</b><small>' + (D.claimed ? "Erledigt · morgen gibt es einen neuen" : "+" + QREW.balls + " Kugeln · +" + QREW.feathers + " Federn") + '</small></div>' +
      '<div class="dq-t">' + esc(q.n(D.goal)) + '</div><div class="dq-bar"><i style="width:' + pct + '%"></i><em>' + D.prog + "/" + D.goal + "</em></div>" +
      (D.done && !D.claimed ? '<button class="btn ball" id="dqClaim">Belohnung holen</button>' : "");
    const b = $("dqClaim");
    if (b) b.addEventListener("click", () => {
      SX.init(); D.claimed = true; meta.balls += QREW.balls; meta.feathers += QREW.feathers; saveMeta();
      SX.S.unlock(); SX.haptic("big"); toast("+" + QREW.balls + " Glückskugeln und +" + QREW.feathers + " Federn"); renderMenu();
    });
  }
  // --- Rekorde und Wochenbestwert ---
  function recInit(m) {
    m.rec = m.rec || {}; const r = m.rec;
    r.wave = Math.max(r.wave || 0, m.best || 0); r.kills = r.kills || 0; r.tier = r.tier || 1; r.boss = r.boss || 0; r.runs = r.runs || []; r.bossTot = r.bossTot || 0;
    m.week = m.week || { k: isoWeek(), best: 0, prev: null };
  }
  function weekBest(w) {
    const k = isoWeek();
    if (meta.week.k !== k) meta.week = { k, best: 0, prev: { k: meta.week.k, best: meta.week.best } };
    if (w > meta.week.best) { meta.week.best = w; return true; }
    return false;
  }
  function recordRun() {
    const r = meta.rec;
    r.wave = Math.max(r.wave, G.wave); r.kills = Math.max(r.kills, G.kills); r.tier = Math.max(r.tier, G.bestTier);
    r.runs.push({ w: G.wave, k: G.kills, t: G.bestTier, d: today() });
    r.runs.sort((a, b) => b.w - a.w || b.k - a.k); r.runs = r.runs.slice(0, 10);
    weekBest(G.wave);
  }
  function renderRecords() {
    const r = meta.rec, wk = meta.week; weekBest(0);
    const fmtD = (d) => d.slice(8) + "." + d.slice(5, 7) + ".";
    const box = (v, l) => '<div><b>' + v + '</b><small>' + l + "</small></div>";
    $("recBody").innerHTML =
      '<div class="recgrid">' + box("Welle " + Math.max(r.wave, meta.best), "Rekord") + box("Welle " + wk.best, "Diese Woche") + box(wk.prev && wk.prev.best ? "Welle " + wk.prev.best : "–", "Letzte Woche") +
      box(r.kills, "Meiste Siege in einer Runde") + box("Rang " + Math.max(r.tier, ...meta.seen), "Stärkster Vogel") + box(r.boss ? r.boss.toFixed(1).replace(".", ",") + " s" : "–", "Schnellster Boss") +
      box(meta.runs, "Runden gespielt") + box(r.bossTot, "Bosse besiegt") + box(meta.best > 40 ? "Ja" : "ab Welle 41", "Endlos-Modus") + "</div>" +
      '<h3 class="rech">Deine besten Runden</h3>' +
      (r.runs.length ? '<div class="reclist">' + r.runs.slice(0, 5).map((x, i) => '<div class="recrow" style="--i:' + i + '"><span class="rk">' + (i + 1) + '</span><b>Welle ' + x.w + '</b><small>' + x.k + " besiegt · Rang " + x.t + "</small><em>" + fmtD(x.d) + "</em></div>").join("") + "</div>"
        : '<p class="sheetsub">Spiel eine Runde, dann steht sie hier.</p>');
  }
  // --- Nest: wartet auf dich und sammelt Federn, auch wenn du nicht spielst ---
  const NEST_MAX = 10, NEST_CAP_H = 12;
  const nestRate = () => 3 * meta.nest.lvl; // Federn pro Stunde
  const nestCostF = () => Math.round(40 * Math.pow(1.8, meta.nest.lvl - 1));
  const nestMul = () => 1 + 0.02 * (meta.nest.lvl - 1);
  function nestWaiting() { const h = Math.min(NEST_CAP_H, Math.max(0, (Date.now() - meta.nest.t) / 36e5)); return Math.floor(h * nestRate()); }
  function nestCollect() {
    const n = nestWaiting(); if (n < 1) { toast("Noch keine Federn im Nest"); return; }
    meta.feathers += n; meta.nest.t = Date.now(); saveMeta(); SX.S.buy(); SX.haptic(); toast("+" + n + " Federn aus dem Nest"); renderUpgrades(); renderMenu();
  }
  function nestUp() {
    if (meta.nest.lvl >= NEST_MAX) return;
    const c = nestCostF(); if (meta.feathers < c) { SX.S.error(); toast("Zu wenig Federn"); return; }
    const w = nestWaiting(); meta.feathers += w; meta.nest.t = Date.now();
    meta.feathers -= c; meta.nest.lvl++; saveMeta(); SX.S.unlock(); SX.haptic("big"); toast("Nest Stufe " + meta.nest.lvl + (w ? " · +" + w + " Federn eingesammelt" : "")); renderUpgrades(); renderMenu();
  }
  function renderNest() {
    const n = meta.nest, w = nestWaiting(), full = n.lvl >= NEST_MAX, c = nestCostF();
    const h = Math.min(NEST_CAP_H, (Date.now() - n.t) / 36e5);
    $("nestCard").innerHTML = '<div class="nc-top"><div class="nc-ico">' + ICONS.nest + '</div><div class="nc-txt"><b>Nest Stufe ' + n.lvl + '</b><span>' + nestRate() + " Federn pro Stunde, auch wenn du nicht spielst (bis " + NEST_CAP_H + " h) · " + (n.lvl > 1 ? "+" + Math.round((nestMul() - 1) * 100) + " % Schaden" : "jede Stufe +2 % Schaden") + "</span></div></div>" +
      '<div class="nc-bar"><i style="width:' + (h / NEST_CAP_H * 100) + '%"></i><em>' + w + " Federn warten</em></div>" +
      '<div class="row2"><button class="btn small" id="ncGet">Einsammeln</button><button class="btn small alt ' + (full ? "off" : meta.feathers < c ? "poor" : "") + '" id="ncUp">' + (full ? "Max" : "Ausbauen " + FEATHER_SVG + c) + "</button></div>";
    $("ncGet").onclick = () => { SX.S.tap(); nestCollect(); };
    $("ncUp").onclick = () => { SX.S.tap(); nestUp(); };
  }
  // --- Ausrüstung mit Seltenheit ---
  const SLOTS = [{ id: "helm", n: "Helm" }, { id: "ruestung", n: "Rüstung" }, { id: "waffe", n: "Waffe" }];
  const GK = {
    dmg: { n: "Schaden", v: [5, 10, 16, 25], u: " %" },
    rate: { n: "Tempo", v: [4, 8, 13, 20], u: " %" },
    crit: { n: "Volltreffer", v: [3, 5, 8, 12], u: " %" },
  };
  const SELL = [3, 6, 12, 25], INV_MAX = 40;
  const RAR_ADJ = [["Einfacher", "Einfache", "Einfache"], ["Seltener", "Seltene", "Seltene"], ["Epischer", "Epische", "Epische"], ["Legendärer", "Legendäre", "Legendäre"]];
  const itemName = (it) => RAR_ADJ[it.r][SLOTS.findIndex((s) => s.id === it.s)] + " " + SLOTS.find((s) => s.id === it.s).n;
  const itemBonus = (it) => "+" + it.v + GK[it.k].u + " " + GK[it.k].n;
  function gearOf(sp) { return (meta.gear && meta.gear[sp]) || {}; }
  function gearItem(id) { return meta.inv.find((x) => x.id === id); }
  function gearMul(sp, k) {
    const g = gearOf(sp); let s = 0;
    for (const sl in g) { const it = gearItem(g[sl]); if (it && it.k === k) s += it.v; }
    return 1 + s / 100;
  }
  function equippedBy(id) { for (const sp in meta.gear) for (const sl in meta.gear[sp]) if (meta.gear[sp][sl] === id) return sp; return null; }
  function rollItem(boss) {
    const w = boss ? [20, 45, 27, 8] : [62, 27, 9, 2];
    let x = Math.random() * 100, r = 0; for (; r < 3; r++) { if ((x -= w[r]) < 0) break; }
    const s = SLOTS[Math.floor(Math.random() * 3)].id, ks = Object.keys(GK), k = ks[Math.floor(Math.random() * ks.length)];
    meta.nid = (meta.nid || 0) + 1;
    return { id: meta.nid, s, r, k, v: GK[k].v[r] };
  }
  function dropLoot(boss, x, y) {
    const it = rollItem(boss);
    meta.inv.push(it);
    if (meta.inv.length > INV_MAX) { // schwächstes freies Stück automatisch zu Federn
      const free = meta.inv.filter((z) => !equippedBy(z.id)).sort((a, b) => a.r - b.r || a.v - b.v)[0];
      if (free) { meta.inv = meta.inv.filter((z) => z !== free); meta.feathers += SELL[free.r]; }
    }
    saveMeta();
    const R = A.RARITY[it.r];
    if (x != null) { ftext(x, y - 0.6, itemName(it), R.c, 16, 1.4); burst(x, y - 0.2, 10, [R.c, "#ffffff"], 2.2, "dot", 0.07, 0.6); }
    setTimeout(() => toast("Beute: " + itemName(it) + " (" + itemBonus(it) + ")"), boss ? 1300 : 200);
    G.loot = (G.loot || 0) + 1;
  }
  const GEAR_SVG = {
    helm: '<path d="M4 15a8 8 0 0 1 16 0v3H4z" fill="currentColor" stroke="#1a2b4c" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 7v11" stroke="#1a2b4c" stroke-width="1.6"/>',
    ruestung: '<path d="M6 4l3 2h6l3-2 3 4-3 2v10H6V10L3 8z" fill="currentColor" stroke="#1a2b4c" stroke-width="1.8" stroke-linejoin="round"/>',
    waffe: '<path d="M18 3l3 0 0 3-10 10-3-3z" fill="currentColor" stroke="#1a2b4c" stroke-width="1.8" stroke-linejoin="round"/><path d="M5 14l5 5M4 20l3-3" stroke="#1a2b4c" stroke-width="2.2" stroke-linecap="round"/>',
  };
  const gearIco = (s, r) => '<svg viewBox="0 0 24 24" class="gico" style="color:' + (r == null ? "rgba(255,255,255,.35)" : A.RARITY[r].c) + '">' + GEAR_SVG[s] + "</svg>";
  let gearPick = null;
  function renderGear(sp) {
    const box = $("dtGear"); if (!box) return;
    const g = gearOf(sp);
    let h = '<div class="dt-rlbl">Ausrüstung (gilt für diese Vogelart)</div><div class="gslots">' + SLOTS.map((s) => {
      const it = gearItem(g[s.id]);
      return '<button class="gslot' + (gearPick === s.id ? " sel" : "") + '" data-s="' + s.id + '">' + gearIco(s.id, it ? it.r : null) + "<b>" + (it ? itemBonus(it) : s.n) + "</b><small>" + (it ? A.RARITY[it.r].n : "leer") + "</small></button>";
    }).join("") + "</div>";
    if (gearPick) {
      const cur = g[gearPick];
      const list = meta.inv.filter((it) => it.s === gearPick).sort((a, b) => b.r - a.r || b.v - a.v);
      h += '<div class="gpick">' + (list.length ? list.map((it) => {
        const by = equippedBy(it.id), mine = it.id === cur;
        return '<div class="gitem" style="--rc:' + A.RARITY[it.r].c + '">' + gearIco(it.s, it.r) + '<div><b>' + itemName(it) + '</b><small>' + itemBonus(it) + (by && !mine ? " · trägt " + SPC(by).name : "") + '</small></div>' +
          (mine ? '<button class="btn small alt" data-off="' + it.id + '">Ablegen</button>' : '<button class="btn small" data-on="' + it.id + '">Anlegen</button>') +
          (!by ? '<button class="btn small alt gsell" data-sell="' + it.id + '">' + FEATHER_SVG + SELL[it.r] + "</button>" : "") + "</div>";
      }).join("") : '<p class="gempty">Noch nichts gefunden. Bosse lassen immer etwas fallen, andere Wellen manchmal.</p>') + "</div>";
    }
    box.innerHTML = h;
    box.querySelectorAll(".gslot").forEach((b) => b.onclick = () => { SX.S.tap(); gearPick = gearPick === b.dataset.s ? null : b.dataset.s; renderGear(sp); });
    box.querySelectorAll("[data-on]").forEach((b) => b.onclick = () => {
      const id = +b.dataset.on, it = gearItem(id), by = equippedBy(id);
      if (by) delete meta.gear[by][it.s];
      meta.gear[sp] = meta.gear[sp] || {}; meta.gear[sp][it.s] = id; saveMeta(); SX.S.buy(); SX.haptic(); gearPick = null; renderGear(sp); renderDetailStats(sp);
    });
    box.querySelectorAll("[data-off]").forEach((b) => b.onclick = () => { const it = gearItem(+b.dataset.off); delete meta.gear[sp][it.s]; saveMeta(); SX.S.tap(); renderGear(sp); renderDetailStats(sp); });
    box.querySelectorAll("[data-sell]").forEach((b) => b.onclick = () => {
      const it = gearItem(+b.dataset.sell); meta.inv = meta.inv.filter((z) => z !== it); meta.feathers += SELL[it.r]; saveMeta(); SX.S.buy();
      toast("+" + SELL[it.r] + " Federn"); renderGear(sp); $("aFeathers").textContent = meta.feathers;
    });
  }
  // --- Stil: Farben der Vögel und Spielbretter, freigeschaltet über Erfolge ---
  let ach = null; // Keto-Erfolge vom Server
  const SKINS = [
    { id: "ozean", keto: ["water", 7, "7 Tage Wasserziel"], game: ["best", 15, "Welle 15 erreichen"] },
    { id: "polar", keto: ["carb", 7, "7 Tage unter dem KH-Limit"], game: ["bossTot", 10, "10 Bosse besiegen"] },
    { id: "nacht", keto: ["protein", 14, "14 Tage Proteinziel"], game: ["best", 30, "Welle 30 erreichen"] },
    { id: "bluete", keto: ["perfect", 3, "3 perfekte Keto-Tage"], game: ["runs", 25, "25 Runden spielen"] },
  ];
  const BOARDS = [
    { id: "classic", n: "Klassisch" },
    { id: "nacht", n: "Sternennacht", keto: ["days", 30, "30 Tage in der Keto-App eingetragen"], game: ["best", 25, "Welle 25 erreichen"], board: ["#3a4a9e", "#26306e", "#141b48"], tiles: ["#34428f", "#2e3a82"], mark: "rgba(200,220,255,0.35)", stars: true },
    { id: "kristall", n: "Kristall", keto: ["kg", 2, "2 kg leichter als am Anfang"], game: ["tier", 9, "Rang 9 erreichen"], board: ["#d4f7ff", "#9fdcf2", "#2a7fa8"], tiles: ["#effdff", "#dcf6ff"], mark: "rgba(40,140,190,0.35)", shine: true },
  ];
  function gameStat(k) { return k === "best" ? meta.best : k === "bossTot" ? meta.rec.bossTot : k === "runs" ? meta.runs : k === "tier" ? Math.max(...meta.seen) : 0; }
  function reqOf(x) {
    if (!x.keto) return { ok: true, have: 0, need: 0, txt: "" };
    const useKeto = KETO && (ach || meta.ach);
    const [k, need, txt] = useKeto ? x.keto : x.game;
    const have = useKeto ? +((ach || meta.ach)[k] || 0) : gameStat(k);
    return { ok: have >= need, have: Math.floor(have * 10) / 10, need, txt };
  }
  function applySkins() { Object.keys(A.SKIN).forEach((k) => delete A.SKIN[k]); Object.assign(A.SKIN, meta.skin || {}); A.clearSprites(); for (const k in urlCache) delete urlCache[k]; }
  let stilSp = null;
  function renderStil() {
    const owned = SP_ORDER.filter((sp) => meta.birds[sp]);
    if (!stilSp || !meta.birds[stilSp]) stilSp = meta.team[0] || owned[0];
    const cur = meta.skin[stilSp] || "";
    let h = '<p class="sheetsub">' + (KETO ? "Freigeschaltet durch deine echten Keto-Erfolge." : "Freigeschaltet durch Erfolge im Spiel.") + "</p>";
    h += '<div class="stsp">' + owned.map((sp) => '<button class="' + (sp === stilSp ? "sel" : "") + '" data-sp="' + sp + '"><img src="' + spriteURL(1, 70, false, sp) + '" alt=""></button>').join("") + "</div>";
    h += '<h3 class="rech">Farben für ' + esc(SPC(stilSp).name) + '</h3><div class="stgrid">';
    const opts = [{ id: "", n: "Original" }].concat(SKINS.map((s) => Object.assign({ n: A.PAL[s.id].n }, s)));
    opts.forEach((o, i) => {
      const rq = reqOf(o), sel = cur === o.id;
      h += '<button class="stcard' + (sel ? " sel" : "") + (rq.ok ? "" : " locked") + '" style="--i:' + i + '" data-skin="' + o.id + '"><img src="' + spriteURL(Math.min(6, Math.max(...meta.seen)), 120, false, stilSp, o.id) + '" alt=""><b>' + o.n + "</b>" +
        (rq.ok ? "<small>" + (sel ? "Aktiv" : "Antippen") + "</small>" : '<small>' + esc(rq.txt) + '</small><div class="abar"><i style="width:' + Math.min(100, rq.have / rq.need * 100) + '%"></i><em>' + rq.have + "/" + rq.need + "</em></div>") + "</button>";
    });
    h += '</div><h3 class="rech">Spielbrett</h3><div class="stgrid">';
    BOARDS.forEach((o, i) => {
      const rq = reqOf(o), sel = (meta.board || "classic") === o.id, TH = THEMES.forest;
      const b = o.board || TH.board, t = o.tiles || TH.tiles;
      h += '<button class="stcard' + (sel ? " sel" : "") + (rq.ok ? "" : " locked") + '" style="--i:' + (i + 5) + '" data-board="' + o.id + '"><div class="bprev" style="background:' + b[0] + ";border-color:" + b[2] + '">' + Array.from({ length: 6 }, (_, k) => '<i style="background:' + t[k % 2] + '"></i>').join("") + "</div><b>" + o.n + "</b>" +
        (rq.ok ? "<small>" + (sel ? "Aktiv" : "Antippen") + "</small>" : '<small>' + esc(rq.txt) + '</small><div class="abar"><i style="width:' + Math.min(100, rq.have / rq.need * 100) + '%"></i><em>' + rq.have + "/" + rq.need + "</em></div>") + "</button>";
    });
    h += "</div>";
    $("stilBody").innerHTML = h;
    $("stilBody").querySelectorAll("[data-sp]").forEach((b) => b.onclick = () => { SX.S.tap(); stilSp = b.dataset.sp; renderStil(); });
    $("stilBody").querySelectorAll("[data-skin]").forEach((b) => b.onclick = () => {
      const o = opts.find((x) => x.id === b.dataset.skin); if (!reqOf(o).ok) { SX.S.error(); toast(reqOf(o).txt); return; }
      if (o.id) meta.skin[stilSp] = o.id; else delete meta.skin[stilSp];
      saveMeta(); applySkins(); SX.S.buy(); SX.haptic(); renderStil(); renderMenu();
    });
    $("stilBody").querySelectorAll("[data-board]").forEach((b) => b.onclick = () => {
      const o = BOARDS.find((x) => x.id === b.dataset.board); if (!reqOf(o).ok) { SX.S.error(); toast(reqOf(o).txt); return; }
      meta.board = o.id; saveMeta(); SX.S.buy(); SX.haptic(); if (W) buildBg(); renderStil();
    });
  }
  function stilNew() { // gibt es etwas Neues freizuschalten, das noch nicht angesehen wurde?
    const n = SKINS.filter((s) => reqOf(s).ok).length + BOARDS.filter((b) => b.keto && reqOf(b).ok).length;
    return n > (meta.stilSeen || 0) ? n : 0;
  }
  const lvlOf = (sp) => (meta.birds[sp] ? meta.birds[sp].lvl : 1);
  const dmgOf = (t, sp, lvl) => 5 * Math.pow(2.3, t - 1) * (1 + 0.1 * U("dmg")) * SPC(sp).dmg * (1 + 0.12 * ((lvl || lvlOf(sp)) - 1)) * nestMul();
  const ivOf = (t, sp) => (0.9 - 0.03 * (t - 1)) / (1 + 0.04 * U("rate")) / SPC(sp).rate;
  const rangeOf = (t, sp) => 2.35 + 0.1 * t + SPC(sp).range;
  const bname = (sp, t) => SPC(sp).name + "-" + A.TIERS[t].name;
  const needCards = (l) => [0, 1, 2, 3, 5, 7, 10, 14, 18, 24, 30][l] || 99;
  const lvlCost = (l) => 10 * l;
  const MAXLVL = 10;
  const EGGMAX = 7;
  const eggCost = () => Math.round((8 + G.bought * 1.5 + Math.pow(G.bought, 1.3) * 0.3) * Math.pow(1.8, G.eggLvl - 1) * (1 - 0.04 * U("cheap")));
  const nestCost = () => Math.round(45 * Math.pow(3, G.eggLvl - 1) * (1 - 0.04 * U("cheap")));
  const hpBase = (w) => 10 * Math.pow(1.17, w - 1) * (1 + (w - 1) * 0.07);

  // ---------- Zustand ----------
  let G = null;
  function newGame() {
    G = {
      mode: "play", paused: false, speed: 1, time: 0,
      wave: 0, waveOn: false, queue: [], spawnT: 0, breakT: 0, waveTotal: 0, waveDone: 0, bossWave: false,
      coins: 40 + 20 * U("coins"), coinsShown: 0, lives: 20 + 2 * U("lives"), maxLives: 20 + 2 * U("lives"), bought: 0, eggLvl: 1, autoT: 0, movers: [],
      birds: new Array(GC * GR).fill(null),
      enemies: [], projs: [], parts: [], texts: [], drops: [], flyEggs: [], bolts: [],
      wind: 0, undo: null, kills: 0, bosses: 0, bestTier: 1,
      shakeT: 0, shakeA: 0, hurtT: 0, nestHurt: 0, tut: meta.tut ? -1 : 0,
    };
    G.coinsShown = G.coins;
    if (setMap(0) && W) buildBg();
  }

  // ---------- Leinwand ----------
  const cv = $("cv"), ctx = cv.getContext("2d");
  let W = 0, H = 0, DPR = 1, S = 50, OX = 0, OY = 0, VIEW = null;
  let bg = null, safeEl = null;
  function layout() {
    W = window.innerWidth; H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    if (!safeEl) { safeEl = document.createElement("div"); safeEl.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)"; document.body.appendChild(safeEl); }
    const cs = getComputedStyle(safeEl);
    const sat = parseFloat(cs.paddingTop) || 0, sab = parseFloat(cs.paddingBottom) || 0;
    const top = sat + 74, bot = sab + 160;
    const availH = H - top - bot;
    const ww = WORLD.x1 - WORLD.x0, wh = WORLD.y1 - WORLD.y0;
    S = Math.min((W - 6) / ww, availH / wh);
    OX = (W - ww * S) / 2 - WORLD.x0 * S;
    OY = top + (availH - wh * S) / 2 - WORLD.y0 * S;
    VIEW = { x0: -OX / S, y0: -OY / S, x1: (W - OX) / S, y1: (H - OY) / S };
    A.clearSprites();
    buildBg();
  }
  const toWorld = (sx, sy) => ({ x: (sx - OX) / S, y: (sy - OY) / S });
  const toScreen = (x, y) => ({ x: OX + x * S, y: OY + y * S });

  // Zufall mit Startwert, damit der Wald immer gleich aussieht
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  const THEMES = {
    forest: { ground: ["#4fae5f", "#62bd63", "#4aa65a"], spot: ["rgba(140,220,120,0.22)", "rgba(30,110,60,0.14)"], tuft: "rgba(30,100,50,0.55)", road: ["#8a6233", "#e9c788", "rgba(255,240,200,0.35)"], pebble: ["rgba(140,100,50,0.45)", "rgba(255,255,255,0.35)"], board: ["#86d27e", "#6fc06d", "#2e7a45"], tiles: ["#9ade8c", "#a6e396"], mark: "rgba(60,140,80,0.35)", vign: "rgba(0,20,40,0.28)" },
    beach: { ground: ["#f6e2a6", "#f1d58c", "#e9c97c"], spot: ["rgba(255,255,255,0.25)", "rgba(200,150,60,0.15)"], tuft: "rgba(90,150,60,0.5)", road: ["#7a5530", "#c99a62", "rgba(255,230,190,0.25)"], pebble: ["rgba(90,60,30,0.35)", "rgba(255,255,255,0.3)"], board: ["#8fe0d2", "#6fcfc0", "#2f8f86"], tiles: ["#b2efe4", "#a2e8dc"], mark: "rgba(40,140,130,0.35)", vign: "rgba(60,40,0,0.22)" },
    snow: { ground: ["#f2f8ff", "#e3effd", "#d5e6fa"], spot: ["rgba(255,255,255,0.7)", "rgba(120,170,230,0.15)"], tuft: "rgba(120,160,210,0.45)", road: ["#4f86c0", "#a9d6f5", "rgba(255,255,255,0.45)"], pebble: ["rgba(255,255,255,0.7)", "rgba(80,130,190,0.3)"], board: ["#bcdcff", "#a2c9f5", "#3a6db0"], tiles: ["#dcecff", "#d0e5ff"], mark: "rgba(60,110,180,0.3)", vign: "rgba(10,30,80,0.25)" },
    sky: { ground: ["#9fd4ff", "#bfe2ff", "#d9efff"], spot: ["rgba(255,255,255,0.5)", "rgba(255,255,255,0.3)"], tuft: "rgba(0,0,0,0)", road: ["#7d6fe0", "#e3ddff", "rgba(255,255,255,0.6)"], pebble: ["rgba(255,255,255,0.8)", "rgba(140,120,230,0.3)"], board: ["#d6ccff", "#b9abf5", "#5a4cc0"], tiles: ["#ece6ff", "#e2dbff"], mark: "rgba(110,90,210,0.3)", vign: "rgba(30,20,90,0.22)" },
  };
  function buildBg() {
    bg = document.createElement("canvas"); bg.width = cv.width; bg.height = cv.height;
    const c = bg.getContext("2d");
    c.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);
    const v = VIEW, th = MAP.theme, BO = BOARDS.find((b) => b.id === meta.board && b.board && reqOf(b).ok);
    const TH = BO ? Object.assign({}, THEMES[th], { board: BO.board, tiles: BO.tiles, mark: BO.mark }) : THEMES[th];
    c.fillStyle = A.lg(c, 0, v.y0, 0, v.y1, [[0, TH.ground[0]], [0.5, TH.ground[1]], [1, TH.ground[2]]]);
    c.fillRect(v.x0 - 1, v.y0 - 1, v.x1 - v.x0 + 2, v.y1 - v.y0 + 2);
    const R = rng(7 + MAPI * 31);
    for (let i = 0; i < 70; i++) {
      const x = v.x0 + R() * (v.x1 - v.x0), y = v.y0 + R() * (v.y1 - v.y0);
      A.ell(c, x, y, 0.4 + R() * 0.8, 0.25 + R() * 0.4); c.fillStyle = R() < 0.5 ? TH.spot[0] : TH.spot[1]; c.fill();
    }
    if (th === "sky") for (let i = 0; i < 14; i++) A.drawCloud(c, v.x0 + R() * (v.x1 - v.x0), v.y0 + R() * (v.y1 - v.y0), 0.5 + R() * 0.5, 0.55);
    for (let i = 0; i < 160 && th !== "sky"; i++) {
      const x = v.x0 + R() * (v.x1 - v.x0), y = v.y0 + R() * (v.y1 - v.y0);
      if (distToPath(x, y) < 0.6) continue;
      c.beginPath(); c.moveTo(x - 0.05, y); c.lineTo(x - 0.08, y - 0.1); c.moveTo(x, y); c.lineTo(x, y - 0.13); c.moveTo(x + 0.05, y); c.lineTo(x + 0.09, y - 0.09);
      A.line(c, 0.022, TH.tuft);
    }
    // Weg
    const s0 = segs[0];
    const roadPath = () => { c.beginPath(); c.moveTo(PATH[0][0] - s0.dx * 4, PATH[0][1] - s0.dy * 4); PATH.forEach((p, i) => { if (i) c.lineTo(p[0], p[1]); }); c.lineTo(NEST.x, NEST.y); };
    c.lineJoin = "round"; c.lineCap = "round";
    roadPath(); c.lineWidth = ROADW + 0.12; c.strokeStyle = TH.road[0]; c.stroke();
    c.lineWidth = ROADW; c.strokeStyle = TH.road[1]; c.stroke();
    c.lineWidth = ROADW * 0.55; c.strokeStyle = TH.road[2]; c.stroke();
    if (th === "beach") { // Holzsteg-Bretter
      for (let d = 0; d < PLEN; d += 0.22) { const p = pathPos(d); c.beginPath(); c.moveTo(p.x - p.dy * 0.42, p.y + p.dx * 0.42); c.lineTo(p.x + p.dy * 0.42, p.y - p.dx * 0.42); A.line(c, 0.018, "rgba(90,55,25,0.45)"); }
    }
    for (let i = 0; i < 90; i++) {
      const d = R() * PLEN, p = pathPos(d), off = (R() - 0.5) * ROADW * 0.8;
      const x = p.x + (-p.dy) * off, y = p.y + p.dx * off;
      A.ell(c, x, y, 0.03 + R() * 0.04, 0.02 + R() * 0.03); c.fillStyle = R() < 0.5 ? TH.pebble[0] : TH.pebble[1]; c.fill();
    }
    // Spielbrett
    const bx = GX - 0.14, by = GY - 0.14;
    c.fillStyle = "rgba(20,40,60,0.22)"; A.rr(c, bx + 0.05, by + 0.12, GC + 0.28, GR + 0.28, 0.3); c.fill();
    A.rr(c, bx, by, GC + 0.28, GR + 0.28, 0.3); c.fillStyle = A.lg(c, 0, by, 0, by + GR, [[0, TH.board[0]], [1, TH.board[1]]]); c.fill(); A.line(c, 0.05, TH.board[2]);
    for (let i = 0; i < GC * GR; i++) {
      const p = cellCenter(i);
      A.rr(c, p.x - 0.44, p.y - 0.44, 0.88, 0.88, 0.16);
      c.fillStyle = ((i % GC) + Math.floor(i / GC)) % 2 ? TH.tiles[0] : TH.tiles[1]; c.fill();
      A.line(c, 0.025, TH.mark);
      c.save(); c.translate(p.x, p.y + 0.06); c.rotate(-0.25);
      c.beginPath(); c.moveTo(0, 0.18); c.lineTo(0, -0.02); c.moveTo(0, -0.02); c.lineTo(-0.13, -0.18); c.moveTo(0, -0.02); c.lineTo(0, -0.22); c.moveTo(0, -0.02); c.lineTo(0.13, -0.18);
      A.line(c, 0.05, TH.mark);
      c.restore();
      if (BO && BO.stars) for (let k = 0; k < 3; k++) { const sx = p.x + (R() - 0.5) * 0.7, sy = p.y + (R() - 0.5) * 0.7; A.ell(c, sx, sy, 0.025, 0.025); c.fillStyle = "rgba(255,255,255," + (0.4 + R() * 0.5) + ")"; c.fill(); }
      if (BO && BO.shine) { c.beginPath(); c.moveTo(p.x - 0.36, p.y - 0.1); c.lineTo(p.x - 0.1, p.y - 0.36); A.line(c, 0.04, "rgba(255,255,255,0.8)"); }
    }
    // Deko je Gebiet
    const items = [];
    const free = (x, y, r) => distToPath(x, y) > ROADW / 2 + r &&
      !(x > GX - 0.3 - r && x < GX + GC + 0.3 + r && y > GY - 0.3 - r && y < GY + GR + 0.3 + r) &&
      Math.hypot(x - NEST.x, y - NEST.y + 0.4) > 0.9 + r && Math.hypot(x - PATH[0][0], y - PATH[0][1]) > 0.7;
    const table = {
      forest: [["pine", 0.45, 0.3], ["tree", 0.62, 0.3], ["bush", 0.78, 0.2], ["rock", 0.84, 0.1], ["mush", 0.88, 0.1], ["flower", 0.94, 0.05], ["stump", 0.96, 0.2]],
      beach: [["palm", 0.22, 0.3], ["bush", 0.34, 0.2], ["pool", 0.4, 0.4], ["rock", 0.5, 0.1], ["shell", 0.6, 0.05], ["star", 0.66, 0.05], ["flower", 0.7, 0.05]],
      snow: [["spine", 0.5, 0.3], ["crystal", 0.6, 0.15], ["rock", 0.68, 0.1], ["snowman", 0.71, 0.2], ["pine", 0.76, 0.3]],
      sky: [["cloud", 0.3, 0.3], ["island", 0.38, 0.3], ["cloud2", 0.5, 0.15]],
    }[th];
    for (let y = v.y0 - 0.3; y < v.y1 + 1; y += 0.55) {
      for (let x = v.x0 - 0.3; x < v.x1 + 0.4; x += 0.6) {
        const jx = x + (R() - 0.5) * 0.4, jy = y + (R() - 0.5) * 0.35, roll = R();
        for (const [k, lim, r] of table) {
          if (roll < lim) { if (free(jx, jy, r)) items.push({ k, x: jx, y: jy, s: (k === "pine" || k === "spine" ? 0.75 : k === "tree" ? 0.7 : k === "palm" ? 0.75 : k === "bush" ? 0.42 : k === "cloud" ? 0.45 : k === "cloud2" ? 0.3 : k === "island" ? 0.6 : k === "pool" ? 0.45 : k === "snowman" ? 0.5 : k === "crystal" ? 0.4 : k === "rock" ? 0.25 : k === "stump" ? 0.4 : k === "mush" ? 0.25 : 0.14) * (0.85 + R() * 0.45), h: Math.floor(R() * 3), col: ["#ffffff", "#ffd1e8", "#cde8ff"][Math.floor(R() * 3)] }); break; }
        }
      }
    }
    for (let i = 0; i < 26; i++) {
      const x = v.x0 + R() * (v.x1 - v.x0), y = v.y0 + R() * (v.y1 - v.y0);
      if (distToPath(x, y) > ROADW / 2 + 0.05 && !(x > GX - 0.2 && x < GX + GC + 0.2 && y > GY - 0.2 && y < GY + GR + 0.2)) items.push({ k: th === "beach" ? "shell" : th === "snow" ? "crystal" : th === "sky" ? "cloud2" : "flower", x, y, s: th === "snow" ? 0.18 : th === "sky" ? 0.2 : 0.11, col: ["#ffffff", "#ffd1e8", "#cde8ff"][i % 3] });
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      switch (it.k) {
        case "pine": A.drawPine(c, it.x, it.y, it.s, it.h); break;
        case "tree": A.drawRoundTree(c, it.x, it.y, it.s, it.h === 1); break;
        case "bush": A.drawBush(c, it.x, it.y, it.s, it.h === 1 ? 1 : 0); break;
        case "rock": A.drawRock(c, it.x, it.y, it.s); break;
        case "mush": A.drawMushroom(c, it.x, it.y, it.s); break;
        case "flower": A.drawFlower(c, it.x, it.y, it.s, it.col); break;
        case "stump": A.drawStump(c, it.x, it.y, it.s); break;
        case "palm": A.drawPalm(c, it.x, it.y, it.s); break;
        case "pool": A.drawPool(c, it.x, it.y, it.s); break;
        case "shell": A.drawShell(c, it.x, it.y, it.s, it.col === "#ffffff" ? "#fff3e0" : it.col); break;
        case "star": A.drawStarfish(c, it.x, it.y, it.s * 1.3, it.h); break;
        case "spine": A.drawSnowPine(c, it.x, it.y, it.s); break;
        case "crystal": A.drawCrystal(c, it.x, it.y, it.s); break;
        case "snowman": A.drawSnowman(c, it.x, it.y, it.s); break;
        case "cloud": A.drawCloud(c, it.x, it.y, it.s); break;
        case "cloud2": A.drawCloud(c, it.x, it.y, it.s, 0.9); break;
        case "island": A.drawIsland(c, it.x, it.y, it.s); break;
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    const vg = c.createRadialGradient(bg.width / 2, bg.height / 2, bg.height * 0.35, bg.width / 2, bg.height / 2, bg.height * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, TH.vign);
    c.fillStyle = vg; c.fillRect(0, 0, bg.width, bg.height);
  }

  // ---------- Wellen ----------
  function buildWave(w) {
    const q = [];
    const boss = w % 5 === 0;
    let n = Math.min(5 + Math.floor(w * 1.15), 30);
    if (boss) n = Math.floor(n * 0.55);
    const pool = [["raupe", 10]];
    if (w >= 3) pool.push(["kaefer", 5 + w * 0.3]);
    if (w >= 4) pool.push(["wespe", 4 + w * 0.2]);
    if (w >= 7) pool.push(["schnecke", 2 + w * 0.15]);
    if (w >= 5) pool.push(["huepfer", 3 + w * 0.2]);
    if (w >= 9) pool.push(["assel", 2 + w * 0.15]);
    if (w >= 12) pool.push(["schleim", 2 + w * 0.12]);
    const tot = pool.reduce((s, p) => s + p[1], 0);
    for (let i = 0; i < n; i++) {
      let r = Math.random() * tot, k = "raupe";
      for (const [kk, wt] of pool) { if ((r -= wt) <= 0) { k = kk; break; } }
      if (w === 1) k = "raupe";
      const carry = w <= 3 ? i % 4 === 1 : Math.random() < 0.11;
      q.push({ k, carry });
    }
    if (boss) {
      const bk = ["boss_kaefer", "boss_hornisse", "boss_wurm"][(w / 5 - 1) % 3];
      q.push({ k: bk, carry: true, boss: true });
    }
    return { q, boss };
  }
  function startWave() {
    G.wave++;
    if (setMap(mapForWave(G.wave))) {
      buildBg(); fadeFlash();
      G.drops.forEach((d) => launchEgg(d.x, d.y, d.tier, d.sp)); G.drops = [];
      setTimeout(() => banner("Neues Gebiet", MAP.name, false, 1800), 50);
      G.queue = []; G.waveOn = false; G.breakT = 2.2; G.wave--; G.mapPause = true;
      return;
    }
    const { q, boss } = buildWave(G.wave);
    G.queue = q; G.waveTotal = q.length; G.waveDone = 0; G.bossWave = boss; G.waveOn = true; G.spawnT = 0.6;
    G.weather = G.wave >= 6 && Math.random() < 0.4 ? ["rain", "wind", "sun"][Math.floor(Math.random() * 3)] : null;
    const wx = G.weather ? WEATHER[G.weather] : null;
    if (G.wave === 41) setTimeout(() => toast("Endlos-Modus! Ab jetzt zählt jede Welle für deinen Wochenbestwert"), 1600);
    banner(boss ? "Boss-Welle " + G.wave : (G.wave > 40 ? "Endlos · Welle " : "Welle ") + G.wave, boss ? A.ENEMIES[q[q.length - 1].k].name + " kommt!" + (wx ? " · " + wx.n : "") : wx ? wx.n + ": " + wx.d : "", boss);
    SX.S.wave(boss); if (boss) SX.haptic("big");
    SX.theme(MAP.theme, boss);
    saveRun();
  }
  const WEATHER = {
    rain: { n: "Regen", d: "Krabbler sind langsamer" },
    wind: { n: "Rückenwind", d: "Geschosse fliegen schneller" },
    sun: { n: "Sonnenschein", d: "mehr Volltreffer" },
  };
  function spawnEnemy(spec) {
    const T = A.ENEMIES[spec.k], w = G.wave;
    const hp = hpBase(w) * T.hp;
    G.enemies.push({
      kind: spec.k, d: spec.d || 0, born: G.time, abT: 3, frozT: 0, shieldT: 0, x: PATH[0][0], y: PATH[0][1], hp, max: hp, speed: T.speed * (1 + Math.min(0.25, w * 0.006)),
      carry: spec.carry, boss: !!spec.boss, seed: Math.random() * 100, dir: 1, hitT: 0, slowT: 0, burnT: 0, burnD: 0, scale: 0.2, id: Math.random(),
    });
  }

  // ---------- Partikel / Texte ----------
  function part(o) { if (G.parts.length > 520) G.parts.shift(); G.parts.push(Object.assign({ life: 0.6, max: 0.6, vx: 0, vy: 0, g: 0, size: 0.06, rot: 0, vr: 0, col: "#fff", k: "dot", drag: 0.9 }, o, { max: o.life || 0.6 })); }
  function burst(x, y, n, col, sp, k, size, life) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.4 + Math.random() * 0.8); part({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, g: 3, col: Array.isArray(col) ? col[i % col.length] : col, k: k || "dot", size: (size || 0.06) * (0.6 + Math.random() * 0.8), life: (life || 0.6) * (0.7 + Math.random() * 0.6), rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12 }); }
  }
  function ftext(x, y, txt, col, size, life) { if (G.texts.length > 70) G.texts.shift(); G.texts.push({ x, y, txt, col: col || "#fff", size: size || 15, life: life || 0.8, max: life || 0.8, vy: -0.9 }); }
  function shake(a, t) { G.shakeA = Math.max(G.shakeA, a); G.shakeT = Math.max(G.shakeT, t || 0.2); }
  const fmt = (n) => n < 1000 ? String(Math.ceil(n)) : n < 1e6 ? (n / 1000).toFixed(n < 1e4 ? 1 : 0).replace(".0", "") + "K" : (n / 1e6).toFixed(1).replace(".0", "") + "M";

  // ---------- Vögel ----------
  function newBird(t, sp) { return { t, sp: sp || "meise", cd: 0.3 + Math.random() * 0.4, hatchT: 0, pop: 1, flip: 1, flipT: 1, lunge: 0, blinkT: 2 + Math.random() * 3, aura: 0 }; }
  function freeCells() { const f = []; G.birds.forEach((b, i) => { if (!b) f.push(i); }); return f; }
  function reserveCell() {
    const f = freeCells().filter((i) => !G.flyEggs.some((e) => e.cell === i));
    return f.length ? f[Math.floor(Math.random() * f.length)] : -1;
  }
  function launchEgg(fromX, fromY, tier, sp) {
    const cell = reserveCell();
    if (cell < 0) return false;
    const to = cellCenter(cell);
    G.flyEggs.push({ x: fromX, y: fromY, fx: fromX, fy: fromY, tx: to.x, ty: to.y, t: 0, dur: 0.55, cell, tier, sp });
    return true;
  }
  function hatch(cell, tier, sp) {
    if (!sp) sp = meta.team[Math.floor(Math.random() * meta.team.length)];
    const b = newBird(tier, sp); b.hatchT = 0.55; b.pop = 0; G.birds[cell] = b;
    const p = cellCenter(cell);
    burst(p.x, p.y + 0.1, 6, ["#ffffff", "#d6f0ff"], 1.4, "dot", 0.05, 0.4);
    SX.S.drop();
  }
  function finishHatch(cell) {
    const b = G.birds[cell], p = cellCenter(cell);
    burst(p.x, p.y, 10, ["#ffffff", "#cfeeff", "#9fd8ff"], 2.4, "shell", 0.09, 0.6);
    part({ x: p.x, y: p.y, k: "ring", size: 0.1, life: 0.35, col: "rgba(255,255,255,0.9)" });
    SX.S.hatch(); SX.haptic();
    discover(b.t, b.sp);
    if (G.tut === 0 || G.tut === 1) tutNext();
  }
  function buyEgg() {
    if (G.mode !== "play" || G.paused) return;
    const cost = eggCost();
    if (G.coins < cost) { SX.S.error(); pulse($("buy")); toast("Zu wenig Münzen"); return; }
    if (reserveCell() < 0) { SX.S.error(); toast("Kein Platz: verschmelze Vögel!"); return; }
    G.coins -= cost; G.bought++;
    const r = $("buy").getBoundingClientRect(), p = toWorld(r.left + r.width / 2, r.top);
    const tier = G.eggLvl + (Math.random() < 0.04 * U("golden") ? 1 : 0);
    launchEgg(p.x, p.y, tier);
    SX.S.buy(); SX.haptic();
    if (G.tut === 3) tutNext();
  }
  function buyNest() {
    if (G.mode !== "play" || G.paused) return;
    if (G.tut >= 0 && G.tut < 5) return;
    if (G.eggLvl >= EGGMAX) { toast("Eier sind schon auf höchster Stufe"); return; }
    const cost = nestCost();
    if (G.coins < cost) { SX.S.error(); pulse($("nestBtn")); toast("Zu wenig Münzen"); return; }
    G.coins -= cost; G.eggLvl++;
    const p = NEST;
    burst(p.x, p.y - 0.4, 16, ["#ffffff", "#bfe6ff", "#ffe9a8"], 3, "star", 0.1, 0.8);
    part({ x: p.x, y: p.y - 0.4, k: "ring", size: 0.2, life: 0.6, col: "rgba(255,255,255,0.95)" });
    banner("Brutstufe " + G.eggLvl, "Eier schlüpfen jetzt als Stufe " + G.eggLvl, false, 1300);
    SX.S.unlock(); SX.haptic("big");
    pulse($("nestBtn"));
  }
  function setAuto(on) {
    meta.autoMerge = on; saveMeta();
    $("autoBtn").classList.toggle("on", on);
    toast(on ? "Auto-Verschmelzen an" : "Auto-Verschmelzen aus");
  }
  function autoMerge(dt) {
    if (!meta.autoMerge || !(G.tut === -1 || G.tut >= 5)) return;
    G.autoT -= dt; if (G.autoT > 0) return;
    G.autoT = 0.3;
    const ok = (i) => { const b = G.birds[i]; return b && !b.busy && b.hatchT <= 0 && b.pop > 0.6 && b.t < A.MAXT && !(drag && drag.from === i) && !G.flyEggs.some((f) => f.cell === i); };
    let bi = -1, bj = -1, bt = 99;
    for (let i = 0; i < G.birds.length; i++) {
      if (!ok(i) || G.birds[i].t >= bt) continue;
      for (let j = i + 1; j < G.birds.length; j++) {
        if (ok(j) && G.birds[j].t === G.birds[i].t && G.birds[j].sp === G.birds[i].sp) { bi = i; bj = j; bt = G.birds[i].t; break; }
      }
    }
    if (bi < 0) return;
    // der untere Vogel fliegt zum oberen
    const b = G.birds[bj], tb = G.birds[bi];
    G.birds[bj] = null; tb.busy = true; G.undo = null;
    const a = cellCenter(bj);
    G.movers.push({ b, tb, x0: a.x, y0: a.y, t: 0, dur: 0.24 });
    SX.S.pick();
  }
  function moverUpdate(dt) {
    for (const m of G.movers) {
      m.t += dt;
      if (m.t < m.dur) continue;
      m.done = true;
      m.tb.busy = false;
      const to = G.birds.indexOf(m.tb);
      if (to >= 0 && m.tb.t === m.b.t) mergeInto(to);
      else { const f = freeCells(); if (f.length) { G.birds[f[0]] = m.b; m.b.pop = 0.6; } }
    }
    if (G.movers.length) G.movers = G.movers.filter((m) => !m.done);
  }
  function discover(t, sp) {
    if (t > G.bestTier) G.bestTier = t;
    if (!meta.seen.includes(t)) {
      meta.seen.push(t); saveMeta();
      if (t > 1) unlockCard({ k: "tier", t, sp });
    }
  }

  // Verschmelzen
  function merge(from, to) {
    G.birds[from] = null;
    mergeInto(to);
  }
  function mergeInto(to) {
    const b = G.birds[to];
    const nt = b.t + 1;
    const nb = newBird(nt, b.sp); nb.pop = 0; nb.flip = b.flip; nb.flipT = b.flipT; nb.cd = 0.2; nb.boost = 1;
    G.birds[to] = nb;
    if (G.tut < 0 || G.tut >= 5) { questEv("merge", 1); questEv("tier", nt); }
    const p = cellCenter(to), T = { body: SPC(b.sp).body, wing: SPC(b.sp).wing };
    part({ x: p.x, y: p.y, k: "flash", size: 1.3, life: 0.25 });
    part({ x: p.x, y: p.y, k: "rays", size: 0.9 + nt * 0.05, life: 0.7 });
    part({ x: p.x, y: p.y, k: "ring", size: 0.15, life: 0.45, col: "rgba(255,255,255,0.95)" });
    part({ x: p.x, y: p.y, k: "ring", size: 0.1, life: 0.6, col: "rgba(150,210,255,0.8)", delay: 0.08 });
    burst(p.x, p.y, 14, ["#ffffff", T.body, "#bfe6ff", "#ffe9a8"], 3.2, "star", 0.1, 0.7);
    burst(p.x, p.y, 6, [T.body, T.wing], 2, "feather", 0.09, 1.0);
    shake(0.06 + nt * 0.006, 0.18);
    ftext(p.x, p.y - 0.55, "Stufe " + nt + "!", "#ffffff", 16 + nt, 1.0);
    SX.S.merge(nt); SX.haptic("big");
    discover(nt, b.sp);
    if (G.tut === 2) tutNext();
  }

  function birdUpdate(dt) {
    for (let i = 0; i < G.birds.length; i++) {
      const b = G.birds[i]; if (!b) continue;
      if (b.pop < 1) b.pop = Math.min(1, b.pop + dt / 0.38);
      b.blinkT -= dt; if (b.blinkT < -0.13) b.blinkT = 2 + Math.random() * 4;
      b.lunge = Math.max(0, b.lunge - dt * 5);
      if (b.boost > 0) b.boost = Math.max(0, b.boost - dt * 2.2);
      b.puff = (b.puff == null ? -Math.random() * 6 : b.puff) - dt; if (b.puff < -7) b.puff = 0.5;
      b.flipT += (b.flip - b.flipT) * Math.min(1, dt * 14);
      if (b.t >= 8 && Math.random() < dt * (b.t - 6) * 1.2) {
        const p = cellCenter(i);
        part({ x: p.x + (Math.random() - 0.5) * 0.6, y: p.y + (Math.random() - 0.3) * 0.5, vy: -0.6, k: "spark", size: 0.05, life: 0.7, col: b.t >= 9 ? "#bff4ff" : "#cfe2ff", g: 0, drag: 1 });
      }
      if (b.hatchT > 0) { b.hatchT -= dt; if (b.hatchT <= 0) { b.pop = 0; finishHatch(i); } continue; }
      if (b.frozT > 0) { b.frozT -= dt; continue; }
      if (b.frenzy > 0) b.frenzy -= dt;
      abilityTick(b, i, dt);
      if (drag && drag.from === i) continue;
      b.cd -= dt;
      if (b.cd > 0) continue;
      const p = cellCenter(i), rg = rangeOf(b.t, b.sp) + ((b.syn && b.syn.range) || 0);
      let tgt = null, best = -1;
      for (const e of G.enemies) {
        if (e.dead || e.d < 0.05) continue;
        const dd = Math.hypot(e.x - p.x, e.y - p.y);
        if (dd <= rg && e.d > best) { best = e.d; tgt = e; }
      }
      if (!tgt) { b.cd = 0.08; b.aim = 0; continue; }
      b.aim = 1;
      b.cd = ivOf(b.t, b.sp) / (1 + ((b.syn && b.syn.rate) || 0)) / gearMul(b.sp, "rate") * (b.frenzy > 0 ? 0.5 : 1);
      if (Math.abs(tgt.x - p.x) > 0.3) b.flip = tgt.x < p.x ? -1 : 1;
      b.lunge = 1;
      fire(b, p, tgt);
    }
  }
  function fire(b, p, tgt) {
    const t = b.t, T = A.TIERS[t], SP = SPC(b.sp), sy = b.syn || {};
    let dmg = dmgOf(t, b.sp) * (1 + (sy.dmg || 0)) * gearMul(b.sp, "dmg");
    const crit = Math.random() < (SP.crit || 0.1) + (sy.crit || 0) + (G.weather === "sun" ? 0.1 : 0) + gearMul(b.sp, "crit") - 1; if (crit) dmg *= SP.crit ? 3 : 2;
    b.shots = (b.shots || 0) + 1;
    if (t >= ABIL_T) abilityOnFire(b, p, tgt, dmg, crit);
    SX.S.shoot(t);
    if (T.proj === "bolt" || SP.chain) { // Kettenblitz
      let cur = tgt; const hit = new Set(); let px = p.x + b.flip * 0.2, py = p.y - 0.3;
      const jumps = SP.chain ? 2 + Math.floor(t / 3) : 3;
      for (let k = 0; k < jumps && cur; k++) {
        hit.add(cur);
        G.bolts.push({ x0: px, y0: py, x1: cur.x, y1: cur.y - 0.15, life: 0.16, seed: Math.random() * 99 });
        damage(cur, dmg * (k === 0 ? 1 : 0.7), crit, t);
        px = cur.x; py = cur.y - 0.15;
        let nx = null, nd = 1.6;
        for (const e of G.enemies) { if (e.dead || hit.has(e)) continue; const d = Math.hypot(e.x - px, e.y - py); if (d < nd) { nd = d; nx = e; } }
        cur = nx;
      }
      burst(tgt.x, tgt.y - 0.15, 6, ["#ffffff", "#bff4ff", "#fff6a8"], 2.5, "spark", 0.06, 0.3);
      return;
    }
    G.projs.push({ slow: !!SP.slow || !!sy.slow, k: T.proj, x: p.x + b.flip * 0.25, y: p.y - 0.15, tgt, tx: tgt.x, ty: tgt.y, dmg, crit, tier: t, rot: Math.random() * TAU, sp: (T.proj === "hammer" ? 6 : 8.5) * (G.weather === "wind" ? 1.35 : 1), life: 2,
      freeze: b.sp === "eisvogel" && t >= ABIL_T && Math.random() < 0.2, pierce: b.sp === "falke" && t >= ABIL_T, coin: b.sp === "pfau" && t >= ABIL_T });
  }
  function inRange(p, rg) { return G.enemies.filter((e) => !e.dead && e.d > 0.05 && Math.hypot(e.x - p.x, e.y - p.y) <= rg); }
  function abilityOnFire(b, p, tgt, dmg, crit) {
    if (b.sp === "meise" && b.shots % 5 === 0) {
      inRange(p, rangeOf(b.t, b.sp)).filter((e) => e !== tgt).slice(0, 2).forEach((e) => G.projs.push({ k: A.TIERS[b.t].proj, x: p.x, y: p.y - 0.15, tgt: e, tx: e.x, ty: e.y, dmg: dmg * 0.8, crit, tier: b.t, rot: 0, sp: 9, life: 2 }));
      ftext(p.x, p.y - 0.6, "Federsturm!", "#dff0ff", 12, 0.7);
    }
  }
  function abilityTick(b, i, dt) {
    if (b.t < ABIL_T || b.frozT > 0) return;
    b.abT = (b.abT == null ? 4 : b.abT) - dt;
    const p = cellCenter(i);
    if (b.sp === "specht") { if (b.abT <= 0) { b.abT = 8; b.frenzy = 3; ftext(p.x, p.y - 0.6, "Trommelwirbel!", "#ffd0d0", 12, 0.8); burst(p.x, p.y, 8, ["#ff9d9d", "#ffffff"], 2, "star", 0.06, 0.4); } }
    else if (b.sp === "eule") {
      if (b.abT > 0) return;
      const list = inRange(p, rangeOf(b.t, b.sp) * 1.5).sort((a, c) => c.hp - a.hp).slice(0, 3);
      if (!list.length) { b.abT = 0.5; return; }
      b.abT = 10; const dmg = dmgOf(b.t, b.sp) * 2.5;
      list.forEach((e) => { G.bolts.push({ x0: e.x + 0.2, y0: e.y - 3, x1: e.x, y1: e.y - 0.1, life: 0.3, seed: Math.random() * 99 }); damage(e, dmg, true, b.t); });
      ftext(p.x, p.y - 0.6, "Gewitter!", "#fff6a8", 13, 0.8); shake(0.06, 0.2); SX.S.hit(true);
    } else if (b.sp === "pfau") {
      if (b.abT > 0) return;
      const list = inRange(p, rangeOf(b.t, b.sp));
      if (!list.length) { b.abT = 0.5; return; }
      b.abT = 12; const dmg = dmgOf(b.t, b.sp) * 1.5;
      list.forEach((e) => { burst(e.x, e.y - 0.6, 5, ["#fff6a8", "#7ff0d8"], 1.5, "star", 0.07, 0.5); damage(e, dmg, false, b.t); });
      ftext(p.x, p.y - 0.6, "Sternenregen!", "#bffff0", 13, 0.8);
    }
  }
  function damage(e, dmg, crit, tier, pierce) {
    if (e.dead) return;
    if (e.shieldT > 0) { if (G.texts.length < 40 && Math.random() < 0.3) ftext(e.x, e.y - 0.7, "Schild!", "#bfe6ff", 13, 0.5); return; }
    const ET = A.ENEMIES[e.kind];
    if (ET.armor && !crit && !pierce) { dmg *= 1 - ET.armor; if (Math.random() < 0.25) burst(e.x, e.y - 0.2, 3, ["#e6f0ff", "#9fb0cc"], 1.6, "spark", 0.05, 0.25); }
    e.hp -= dmg; e.hitT = 0.12;
    // Rückstoß: kleine Krabbler werden spürbar zurückgeschubst
    if (!(e.kbT > 0)) { e.kbT = 0.3; e.d = Math.max(0, e.d - (e.boss ? 0.01 : Math.min(0.08, 0.025 + dmg / e.max * 0.1))); }
    if (crit) {
      ftext(e.x + (Math.random() - 0.5) * 0.2, e.y - 0.55, fmt(dmg) + "!", "#ffd94a", 19, 0.85);
      burst(e.x, e.y - 0.15, 5, ["#fff6a8", "#ffd94a"], 2.2, "star", 0.07, 0.35);
    } else if (G.texts.length < 45) ftext(e.x + (Math.random() - 0.5) * 0.25, e.y - 0.45, fmt(dmg), ET.armor && !pierce ? "#c9d4e6" : "#ffffff", 12, 0.55);
    if (e.hp <= 0) kill(e);
    void tier;
  }
  function kill(e) {
    e.dead = true; G.kills++; G.waveDone++;
    if (G.tut < 0 || G.tut >= 5) questEv("kill", 1);
    const T = A.ENEMIES[e.kind];
    if (T.split) { for (const o of [-0.18, 0.12]) { spawnEnemy({ k: T.split, d: Math.max(0, e.d + o) }); G.enemies[G.enemies.length - 1].scale = 0.7; } G.waveTotal += 2; }
    const col = e.kind === "assel" ? ["#d6deeb", "#56627c"] : e.kind.startsWith("schleim") ? ["#e9d8ff", "#8a5cf0"] : e.kind.includes("kaefer") ? ["#c79bff", "#6a35b0"] : e.kind.includes("wespe") || e.kind.includes("hornisse") ? ["#ffe27a", "#2a2a3a"] : e.kind === "schnecke" ? ["#ffc9e2", "#a8e6c8"] : e.kind === "boss_wurm" ? ["#ffb36b", "#c2451f"] : ["#d8f57a", "#6fb52c"];
    burst(e.x, e.y, e.boss ? 30 : 12, col, e.boss ? 3.5 : 2.4, "dot", e.boss ? 0.1 : 0.07, 0.6);
    burst(e.x, e.y - 0.1, e.boss ? 14 : 5, ["#ffffff", col[0]], e.boss ? 2.6 : 1.8, "feather", 0.1, 1.1);
    part({ x: e.x, y: e.y, k: "ring", size: 0.12, life: 0.3, col: "rgba(255,255,255,0.85)", grow: e.boss ? 1.6 : 0.6 });
    part({ x: e.x, y: e.y, k: "smoke", size: e.boss ? 0.7 : 0.35, life: 0.5, col: "rgba(255,255,255,0.8)" });
    const coins = Math.max(1, Math.round(T.reward * (1.6 + G.wave * 0.4) * (1 + 0.08 * U("loot"))));
    G.coins += coins;
    const nCoin = Math.min(e.boss ? 18 : 3, coins);
    for (let i = 0; i < nCoin; i++) part({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 2.5, vy: -1.5 - Math.random() * 1.5, g: 7, k: "coin", size: 0.12, life: 0.45 + Math.random() * 0.2, home: true, drag: 0.96 });
    ftext(e.x, e.y - 0.35, "+" + fmt(coins), "#ffe27a", e.boss ? 18 : 13, 0.8);
    G.wind = Math.min(1, G.wind + (e.boss ? 0.25 : 0.035) * (1 + 0.12 * U("wind")));
    if (e.carry) {
      const n = e.boss ? 2 : 1;
      for (let i = 0; i < n; i++) dropEgg(e.x, e.y, e.boss ? 2 : 1);
    }
    if (e.boss) {
      meta.balls++; meta.rec.bossTot++; const bt = G.time - (e.born || 0); if (bt > 1 && (!meta.rec.boss || bt < meta.rec.boss)) meta.rec.boss = Math.round(bt * 10) / 10;
      questEv("boss", 1); dropLoot(true, e.x, e.y);
      saveMeta(); setTimeout(() => toast("+1 Glückskugel"), 600); G.bosses++; shake(0.32, 0.7);
      G.slowT = 1.3; part({ x: e.x, y: e.y, k: "flash", size: 3, life: 0.45 }); part({ x: e.x, y: e.y, k: "rays", size: 2.2, life: 1.4 }); SX.S.hit(true); SX.haptic("big"); ftext(e.x, e.y - 0.9, "Boss besiegt!", "#bfe6ff", 22, 1.5); }
    else SX.S.pop();
  }
  // ---------- Boss-Angriffe ----------
  function bossAbility(e, dt) {
    e.abT -= dt; if (e.abT > 0) return;
    const second = G.wave >= 20;
    if (e.kind === "boss_kaefer" || (second && Math.random() < 0.3)) { // ruft Diener
      e.abT = 5;
      for (const o of [-0.35, -0.65]) spawnEnemy({ k: G.wave >= 12 ? "huepfer" : "raupe", d: Math.max(0, e.d + o) });
      G.waveTotal += 2;
      ftext(e.x, e.y - 1, "Diener!", "#ffd0f0", 17, 1); burst(e.x, e.y, 10, ["#c79bff", "#ffffff"], 2, "dot", 0.07, 0.5); SX.S.wave(false);
    } else if (e.kind === "boss_hornisse") { // Schild
      e.abT = 8; e.shieldT = 2.2;
      ftext(e.x, e.y - 1, "Schild!", "#bfe6ff", 18, 1); part({ x: e.x, y: e.y, k: "ring", size: 0.3, life: 0.5, col: "rgba(190,230,255,0.9)", grow: 0.8 }); SX.S.unlock();
    } else { // Tausendbein friert einen Vogel ein
      e.abT = 7;
      const list = []; G.birds.forEach((b, i) => { if (b && b.hatchT <= 0 && !(b.frozT > 0)) list.push(i); });
      if (!list.length) return;
      list.sort((a, b) => G.birds[b].t - G.birds[a].t);
      const i = list[Math.floor(Math.random() * Math.min(3, list.length))], b = G.birds[i], p = cellCenter(i);
      b.frozT = 3;
      G.bolts.push({ x0: e.x, y0: e.y - 0.2, x1: p.x, y1: p.y, life: 0.25, seed: Math.random() * 99, ice: true });
      ftext(p.x, p.y - 0.6, "Eingefroren!", "#bff4ff", 15, 1.1); burst(p.x, p.y, 12, ["#ffffff", "#bff4ff"], 2, "spark", 0.06, 0.6); SX.S.hit(false);
    }
  }

  // ---------- Fähigkeiten der Arten ab Rang 5 ----------
  const ABIL = {
    meise: { n: "Federsturm", d: "Jeder 5. Angriff trifft zusätzlich zwei weitere Krabbler." },
    specht: { n: "Trommelwirbel", d: "Alle 8 Sekunden 3 Sekunden lang doppelt so schnell." },
    eisvogel: { n: "Frostschlag", d: "20 % Chance, einen Krabbler kurz einzufrieren." },
    falke: { n: "Durchschuss", d: "Pfeile durchschlagen Panzer und treffen den Krabbler dahinter." },
    eule: { n: "Gewitter", d: "Alle 10 Sekunden schlagen Blitze in die drei stärksten Krabbler." },
    pfau: { n: "Sternenregen", d: "Alle 12 Sekunden Sternenregen auf alle Krabbler in Reichweite. Volltreffer bringen Münzen." },
  };
  const ABIL_T = 5;
  // ---------- Synergien: zwei Arten nebeneinander ----------
  const SYN = [
    { a: "meise", b: "specht", n: "Schwarm", d: "+15 % Tempo", rate: 0.15 },
    { a: "eisvogel", b: "eule", n: "Schock", d: "+25 % Schaden", dmg: 0.25 },
    { a: "falke", b: "pfau", n: "Adlerauge", d: "+15 % Volltreffer", crit: 0.15 },
    { a: "eisvogel", b: "falke", n: "Eispfeil", d: "Treffer verlangsamen", slow: true },
    { a: "specht", b: "eule", n: "Donnerschnabel", d: "+15 % Schaden", dmg: 0.15 },
    { a: "meise", b: "pfau", n: "Glanz", d: "+10 % Volltreffer", crit: 0.1 },
    { a: "meise", b: "eisvogel", n: "Frostfeder", d: "+10 % Schaden, +10 % Tempo", dmg: 0.1, rate: 0.1 },
    { a: "specht", b: "falke", n: "Jagdtrupp", d: "+0,3 Reichweite", range: 0.3 },
  ];
  function synFor(x, y) { return SYN.find((s) => (s.a === x && s.b === y) || (s.a === y && s.b === x)); }
  function calcSyn() {
    G.links = [];
    G.birds.forEach((b) => { if (b) b.syn = { dmg: 0, rate: 0, crit: 0, range: 0, slow: false }; });
    for (let i = 0; i < G.birds.length; i++) {
      const b = G.birds[i]; if (!b || b.hatchT > 0) continue;
      const c = i % GC, r = Math.floor(i / GC);
      for (const j of [c < GC - 1 ? i + 1 : -1, r < GR - 1 ? i + GC : -1]) {
        const o = j >= 0 ? G.birds[j] : null; if (!o || o.hatchT > 0 || o.sp === b.sp) continue;
        const sy = synFor(b.sp, o.sp); if (!sy) continue;
        for (const q of [b, o]) { q.syn.dmg += sy.dmg || 0; q.syn.rate += sy.rate || 0; q.syn.crit += sy.crit || 0; q.syn.range += sy.range || 0; if (sy.slow) q.syn.slow = true; }
        G.links.push({ i, j, n: sy.n });
        G.synSeen = G.synSeen || {};
        if (!G.synSeen[sy.n]) { G.synSeen[sy.n] = 1; const p = cellCenter(i), q = cellCenter(j); ftext((p.x + q.x) / 2, (p.y + q.y) / 2 - 0.5, "Synergie: " + sy.n, "#bfffe9", 15, 1.6); toast("Synergie " + sy.n + ": " + sy.d); SX.S.unlock(); }
      }
    }
  }

  function dropEgg(x, y, tier, sp) {
    const off = (Math.random() - 0.5) * 0.6;
    G.drops.push({ x: x + off, y, z: 0.1, vz: 2.4 + Math.random(), tier, sp, t: 0, seed: Math.random() * 10 });
    if (G.drops.length > 5) { const d = G.drops.shift(); if (!launchEgg(d.x, d.y - d.z, d.tier, d.sp)) G.drops.unshift(d); }
  }
  function collectDrop(d) {
    if (!launchEgg(d.x, d.y - d.z, d.tier, d.sp)) { SX.S.error(); toast("Kein Platz: verschmelze Vögel!"); return false; }
    G.drops.splice(G.drops.indexOf(d), 1);
    part({ x: d.x, y: d.y, k: "ring", size: 0.1, life: 0.3, col: "rgba(255,255,255,0.9)" });
    SX.S.pick(); SX.haptic();
    return true;
  }

  // ---------- Windstoß ----------
  function useWind() {
    if (G.mode !== "play" || G.paused || G.wind < 1) { if (G.wind < 1) { SX.S.error(); toast("Windstoß lädt noch"); } return; }
    G.wind = 0;
    let top = 1, topSp = "meise"; G.birds.forEach((b) => { if (b && b.t > top) { top = b.t; topSp = b.sp; } });
    for (const e of G.enemies) {
      if (e.dead) continue;
      e.d = Math.max(0, e.d - (e.boss ? 0.8 : 1.8)); e.slowT = 2.5;
      damage(e, dmgOf(top, topSp) * 1.5, false, top);
    }
    for (let i = 0; i < 60; i++) {
      const p = pathPos(Math.random() * PLEN);
      part({ x: p.x + (Math.random() - 0.5) * 0.6, y: p.y + (Math.random() - 0.5) * 0.6, vx: -p.dx * 4, vy: -p.dy * 4, k: Math.random() < 0.5 ? "leaf" : "wind", size: 0.08, life: 0.7, g: 0, drag: 0.97, rot: Math.random() * TAU, vr: 8 });
    }
    shake(0.1, 0.35); SX.S.wind(); SX.haptic("big");
    banner("Windstoß!", "Alle Krabbler zurückgeweht", false, 900);
  }

  // ---------- Update ----------
  function update(dt) {
    G.time += dt;
    // Tutorial: keine Wellen bis fertig
    if (G.tut === -1 || G.tut >= 5) {
      if (!G.waveOn) {
        G.breakT -= dt;
        if (G.breakT <= 0 && !G.over) startWave();
      } else {
        G.spawnT -= dt;
        if (G.queue.length && G.spawnT <= 0) {
          const s = G.queue.shift(); spawnEnemy(s);
          const k = s.k;
          G.spawnT = (k === "wespe" ? 0.45 : Math.max(0.45, 0.95 - G.wave * 0.015)) * (s.boss ? 1.5 : 1);
          if (G.queue.length && G.queue[0].boss) G.spawnT = 2.2;
        }
        if (!G.queue.length && !G.enemies.some((e) => !e.dead)) waveCleared();
      }
    }
    // Gegner
    for (const e of G.enemies) {
      if (e.dead) continue;
      e.scale = Math.min(1, e.scale + dt * 4);
      e.hitT = Math.max(0, e.hitT - dt); e.kbT = (e.kbT || 0) - dt;
      if (e.burnT > 0) { e.burnT -= dt; e.hp -= e.burnD * dt; if (Math.random() < dt * 10) part({ x: e.x + (Math.random() - 0.5) * 0.3, y: e.y - 0.1, vy: -1, k: "spark", col: "#9fc0ff", size: 0.05, life: 0.4, g: 0 }); if (e.hp <= 0) { kill(e); continue; } }
      let sp = e.speed;
      if (e.slowT > 0) { e.slowT -= dt; sp *= 0.55; }
      if (e.frozT > 0) { e.frozT -= dt; sp = 0; }
      if (e.shieldT > 0) e.shieldT -= dt;
      if (G.weather === "rain") sp *= 0.85;
      if (e.boss) bossAbility(e, dt);
      e.d += sp * dt;
      const p = pathPos(e.d);
      e.x = p.x; e.y = p.y;
      if (Math.abs(p.dx) > 0.5) e.dir = p.dx;
      if (e.d >= PLEN) leak(e);
    }
    G.enemies = G.enemies.filter((e) => !e.dead);
    G.synT = (G.synT || 0) - dt; if (G.synT <= 0) { G.synT = 0.4; calcSyn(); }
    birdUpdate(dt);
    autoMerge(dt);
    moverUpdate(dt);
    // Geschosse
    for (const pr of G.projs) {
      if (pr.tgt && !pr.tgt.dead) { pr.tx = pr.tgt.x; pr.ty = pr.tgt.y - 0.12; }
      const dx = pr.tx - pr.x, dy = pr.ty - pr.y, dd = Math.hypot(dx, dy);
      const step = pr.sp * dt;
      pr.rot += dt * (pr.k === "hammer" || pr.k === "pebble" || pr.k === "seed" || pr.k === "feather" ? 14 : 0);
      pr.ang = Math.atan2(dy, dx);
      if (pr.k === "ice" || pr.k === "blade" || pr.k === "fire" || pr.k === "dart") {
        if (Math.random() < 0.8) part({ x: pr.x, y: pr.y, k: pr.k === "fire" ? "fire" : "spark", col: pr.k === "fire" ? "#8fb2ff" : pr.k === "ice" ? "#bff4ff" : "#dfeaff", size: pr.k === "fire" ? 0.12 : 0.05, life: 0.3, g: 0 });
      }
      if (dd <= step + 0.08) {
        pr.done = true;
        impact(pr);
      } else { pr.x += dx / dd * step; pr.y += dy / dd * step; }
      pr.life -= dt; if (pr.life <= 0) pr.done = true;
    }
    G.projs = G.projs.filter((p) => !p.done);
    // Blitze
    for (const b of G.bolts) b.life -= dt;
    G.bolts = G.bolts.filter((b) => b.life > 0);
    // Eier am Boden
    for (const d of G.drops) {
      d.t += dt;
      if (d.z > 0 || d.vz > 0) { d.vz -= 12 * dt; d.z += d.vz * dt; if (d.z <= 0) { d.z = 0; if (d.vz < -1.5) { d.vz = -d.vz * 0.4; SX.S.tap(); } else d.vz = 0; } }
    }
    // fliegende Eier
    for (const f of G.flyEggs) {
      f.t += dt / f.dur;
      const u = Math.min(1, f.t), e = 1 - Math.pow(1 - u, 2);
      f.x = f.fx + (f.tx - f.fx) * e; f.y = f.fy + (f.ty - f.fy) * e - Math.sin(u * Math.PI) * 1.2;
      if (u >= 1) { f.done = true; if (!G.birds[f.cell]) hatch(f.cell, f.tier, f.sp); else { const c2 = reserveCell(); if (c2 >= 0) hatch(c2, f.tier, f.sp); } }
    }
    G.flyEggs = G.flyEggs.filter((f) => !f.done);
    // Partikel
    const coinTarget = coinTargetWorld();
    for (const p of G.parts) {
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.life -= dt;
      if (p.home && p.life < 0.25) { // Münze fliegt zum Zähler
        const dx = coinTarget.x - p.x, dy = coinTarget.y - p.y, d = Math.hypot(dx, dy);
        p.vx += dx / d * 60 * dt; p.vy += dy / d * 60 * dt; p.vx *= 0.9; p.vy *= 0.9; p.g = 0;
        p.life = Math.max(p.life, 0.05);
        if (d < 0.35) { p.life = 0; coinPing(); }
      }
      p.vy += p.g * dt; p.vx *= Math.pow(p.drag, dt * 60); p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
    G.parts = G.parts.filter((p) => p.life > 0);
    for (const t of G.texts) { t.life -= dt; t.y += t.vy * dt; t.vy *= 0.94; }
    G.texts = G.texts.filter((t) => t.life > 0);
    if (G.shakeT > 0) { G.shakeT -= dt; if (G.shakeT <= 0) G.shakeA = 0; }
    G.hurtT = Math.max(0, G.hurtT - dt); G.nestHurt = Math.max(0, G.nestHurt - dt);
    if (!G.over) G.wind = Math.min(1, G.wind + dt * 0.006 * (1 + 0.12 * U("wind")));
  }
  function impact(pr) {
    const e = pr.tgt, T = pr.k;
    const col = { feather: "#ffffff", pebble: "#c9d3df", seed: "#d9a266", dart: "#bfe0ff", ice: "#bff4ff", crescent: "#e6f3ff", hammer: "#dfe7f5", blade: "#9cc8ff", fire: "#9fb4ff" }[T] || "#fff";
    burst(pr.tx, pr.ty, T === "fire" || T === "hammer" ? 10 : 5, [col, "#ffffff"], T === "hammer" ? 3 : 2, "spark", 0.06, 0.3);
    SX.S.hit(T === "hammer" || T === "fire");
    if (T === "hammer" || T === "fire") {
      const rad = T === "fire" ? 1.0 : 0.8, f = T === "fire" ? 0.6 : 0.5;
      part({ x: pr.tx, y: pr.ty, k: "ring", size: 0.1, life: 0.35, col: T === "fire" ? "rgba(150,170,255,0.9)" : "rgba(255,255,255,0.9)", grow: rad });
      for (const o of G.enemies) {
        if (o.dead || o === e) continue;
        if (Math.hypot(o.x - pr.tx, o.y - pr.ty) < rad) { damage(o, pr.dmg * f, false, pr.tier); if (T === "fire") { o.burnT = 3; o.burnD = pr.dmg * 0.15; } }
      }
      shake(0.03, 0.1);
    }
    if (e && !e.dead) {
      if (T === "ice" || pr.slow) e.slowT = 1.6;
      if (pr.freeze && !e.boss) { e.frozT = 1.1; burst(e.x, e.y, 6, ["#ffffff", "#bff4ff"], 1.6, "spark", 0.05, 0.4); }
      if (T === "fire") { e.burnT = 3; e.burnD = pr.dmg * 0.2; }
      if (pr.coin && pr.crit) { G.coins += 1; part({ x: e.x, y: e.y, vx: 0, vy: -2, g: 6, k: "coin", size: 0.1, life: 0.5, home: true, drag: 0.96 }); }
      damage(e, pr.dmg, pr.crit, pr.tier, pr.pierce);
      if (pr.pierce) { // Durchschuss: der nächste Krabbler dahinter
        let nx = null, nd = 1.3;
        for (const o of G.enemies) { if (o.dead || o === e || o.d >= e.d) continue; const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < nd) { nd = d; nx = o; } }
        if (nx) { G.bolts.push({ x0: e.x, y0: e.y - 0.1, x1: nx.x, y1: nx.y - 0.1, life: 0.12, seed: 1, arrow: true }); damage(nx, pr.dmg * 0.6, pr.crit, pr.tier, true); }
      }
    }
  }
  function leak(e) {
    e.dead = true; G.waveDone++;
    const T = A.ENEMIES[e.kind];
    G.lives = Math.max(0, G.lives - T.lives);
    G.hurtT = 0.45; G.nestHurt = 0.4;
    shake(e.boss ? 0.25 : 0.12, 0.3);
    burst(NEST.x + 0.2, NEST.y - 0.3, 10, ["#ffffff", "#ffd1dc"], 2.5, "dot", 0.07, 0.5);
    ftext(NEST.x + 0.3, NEST.y - 1.2, "−" + T.lives + " ♥", "#ff9db0", 18, 1);
    SX.S.leak(); SX.haptic("big");
    if (G.lives <= 0) gameOver();
  }
  function waveCleared() {
    G.waveOn = false;
    SX.theme(MAP.theme, false);
    const bonus = Math.round((5 + G.wave * 1.5) * (1 + 0.08 * U("loot")));
    G.coins += bonus;
    G.breakT = 2.6;
    if (G.wave > meta.best) meta.best = G.wave;
    const wkRec = weekBest(G.wave) && G.wave > 3;
    questEv("wave", G.wave);
    if (!G.bossWave && G.wave >= 3 && Math.random() < 0.12) dropLoot(false, NEST.x, NEST.y - 0.8);
    saveMeta();
    banner("Welle " + G.wave + " geschafft!", "+" + bonus + " Münzen" + (wkRec && meta.week.prev && G.wave === meta.week.prev.best + 1 ? " · besser als letzte Woche!" : ""), false, 1500);
    SX.S.clear();
    saveRun(true);
  }
  function gameOver() {
    if (G.over) return;
    G.over = true; G.waveOn = false;
    const earned = Math.max(1, (G.wave - 1) * 3 + G.bosses * 10 + Math.floor(G.bestTier * G.bestTier / 2));
    const balls = Math.floor(G.wave / 4);
    meta.feathers += earned; meta.runs++; meta.balls += balls;
    const rec = G.wave > meta.rec.wave && G.wave > 1; if (G.wave > meta.best) meta.best = G.wave;
    recordRun();
    saveMeta(); clearRun();
    SX.S.over();
    burst(NEST.x, NEST.y - 0.6, 30, ["#ffffff", "#9fd8ff", "#c58a52"], 3, "feather", 0.1, 1.4);
    setTimeout(() => showOver(earned, rec, balls + G.bosses), 1100);
  }

  // ---------- Speichern ----------
  function saveRun(after) {
    if (!G || G.over || G.tut >= 0 && G.tut < 5) return;
    const birds = G.birds.map((b) => (b ? [b.sp, b.t] : 0));
    G.flyEggs.forEach((f) => { birds[f.cell] = [f.sp || meta.team[0], f.tier]; });
    const data = { wave: after ? G.wave : G.wave - 1, coins: G.coins, lives: G.lives, maxLives: G.maxLives, bought: G.bought, eggLvl: G.eggLvl, birds, wind: G.wind, kills: G.kills, bosses: G.bosses, bestTier: G.bestTier };
    try { LS.setItem("fw_run", JSON.stringify(data)); LS.setItem("fw_t", Date.now()); } catch (e) { /* egal */ }
    syncSoon();
  }
  function loadRun() { try { return JSON.parse(LS.getItem("fw_run") || "null"); } catch (e) { return null; } }
  function clearRun() { LS.removeItem("fw_run"); LS.setItem("fw_t", Date.now()); syncSoon(); }
  function resumeRun(r) {
    newGame();
    G.tut = -1;
    Object.assign(G, { wave: r.wave, coins: r.coins, lives: r.lives, maxLives: r.maxLives, bought: r.bought, eggLvl: r.eggLvl || 1, wind: r.wind || 0, kills: r.kills || 0, bosses: r.bosses || 0, bestTier: r.bestTier || 1 });
    G.coinsShown = G.coins;
    r.birds.forEach((v, i) => { if (v) { const b = Array.isArray(v) ? newBird(v[1], v[0]) : newBird(v, "meise"); b.pop = 0; G.birds[i] = b; } });
    if (setMap(mapForWave(r.wave + 1))) buildBg();
    G.breakT = 1.5;
  }

  // ---------- Zeichnen ----------
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (G && G.mode === "play" && !G.paused && !G.evo && !G.bonus && !document.hidden) {
      const steps = G.speed;
      let k = 1;
      if (G.slowT > 0) { G.slowT -= dt; k = G.slowT > 0.35 ? 0.25 : 0.25 + (0.35 - G.slowT) / 0.35 * 0.75; }
      for (let i = 0; i < steps; i++) update(dt * k);
    } else if (G) { G.time += dt * 0.3; }
    draw(now / 1000);
    hud(dt);
  }
  function draw(rt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (bg) ctx.drawImage(bg, 0, 0); else { ctx.fillStyle = "#5bb562"; ctx.fillRect(0, 0, cv.width, cv.height); }
    if (!G) return;
    const time = G.time;
    let sx = 0, sy = 0;
    if (G.shakeT > 0) { sx = (Math.random() - 0.5) * G.shakeA * 2; sy = (Math.random() - 0.5) * G.shakeA * 2; }
    const wt = () => ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * (OX + sx * S), DPR * (OY + sy * S));
    wt();
    A.drawBurrow(ctx, PATH[0][0], PATH[0][1] - 0.05, time);
    // Ziel-Hervorhebung beim Ziehen
    if (drag && drag.moved) {
      const tgt = cellAt(drag.x, drag.y - 0.35, 0.75);
      const db = G.birds[drag.from];
      G.birds.forEach((b, i) => {
        if (!b || i === drag.from || b.hatchT > 0) return;
        if (b.t === db.t && b.sp === db.sp && b.t < A.MAXT) {
          const p = cellCenter(i), a = 0.35 + Math.sin(rt * 8) * 0.2;
          A.rr(ctx, p.x - 0.44, p.y - 0.44, 0.88, 0.88, 0.16); ctx.fillStyle = "rgba(255,255,255," + a + ")"; ctx.fill();
        }
      });
      if (tgt >= 0) {
        const p = cellCenter(tgt);
        A.rr(ctx, p.x - 0.46, p.y - 0.46, 0.92, 0.92, 0.17); A.line(ctx, 0.06, "rgba(255,255,255,0.95)");
      }
    }
    // Nestbaum
    A.drawNestTree(ctx, NEST.x, NEST.y - 0.1, G.nestHurt, time);
    // Vögel (Schatten + Sprite)
    const px = Math.round(S * DPR);
    for (let i = 0; i < G.birds.length; i++) {
      const b = G.birds[i]; if (!b) continue;
      if (drag && drag.from === i && drag.moved) continue;
      const p = cellCenter(i);
      drawBirdAt(b, p.x, p.y, time, px, i);
    }
    // Synergie-Verbindungen: leuchtendes Glied zwischen den Feldern
    for (const l of G.links || []) {
      const a = cellCenter(l.i), c = cellCenter(l.j), mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2 + 0.12, al = 0.7 + Math.sin(rt * 4 + l.i) * 0.25;
      ctx.fillStyle = A.rg(ctx, mx, my, 0, 0.22, [[0, "rgba(160,255,225," + al * 0.8 + ")"], [1, "rgba(160,255,225,0)"]]); A.ell(ctx, mx, my, 0.22, 0.22); ctx.fill();
      ctx.save(); ctx.translate(mx, my); if (a.y === c.y) ctx.rotate(Math.PI / 2);
      A.rr(ctx, -0.045, -0.1, 0.09, 0.12, 0.045); A.line(ctx, 0.028, "rgba(255,255,255," + al + ")");
      A.rr(ctx, -0.045, -0.02, 0.09, 0.12, 0.045); A.line(ctx, 0.028, "rgba(255,255,255," + al + ")");
      ctx.restore();
    }
    // fliegende Eier
    for (const f of G.flyEggs) { A.drawEgg(ctx, f.x, f.y, 0.2, f.tier, 0, true); }
    // Gegner nach y sortiert
    const es = G.enemies.slice().sort((a, b) => a.y - b.y);
    for (const e of es) {
      A.drawEnemy(ctx, e, time);
      if (e.carry) drawCarryBubble(e, time);
    }
    // Eier am Boden
    for (const d of G.drops) {
      ctx.fillStyle = "rgba(20,40,30,0.3)"; A.ell(ctx, d.x, d.y + 0.2, 0.18, 0.06); ctx.fill();
      const wob = Math.sin(d.t * 6 + d.seed) * 0.12;
      ctx.save(); ctx.translate(d.x, d.y - d.z); ctx.rotate(wob);
      const s = 1 + Math.sin(d.t * 5) * 0.06;
      ctx.scale(s, s);
      A.drawEgg(ctx, 0, 0, 0.21, d.tier, 0, true);
      ctx.restore();
      if (Math.random() < 0.05) part({ x: d.x + (Math.random() - 0.5) * 0.4, y: d.y - 0.2, vy: -0.5, k: "spark", col: "#ffffff", size: 0.04, life: 0.5, g: 0 });
    }
    // Geschosse
    for (const pr of G.projs) drawProj(pr);
    // Blitze
    for (const b of G.bolts) {
      const R = rng(Math.floor(b.seed * 1000 + rt * 30));
      if (b.arrow) { ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); A.line(ctx, 0.05, "rgba(255,240,200," + b.life * 7 + ")"); continue; }
      ctx.beginPath(); ctx.moveTo(b.x0, b.y0);
      const n = 6;
      for (let k = 1; k < n; k++) { const u = k / n; ctx.lineTo(b.x0 + (b.x1 - b.x0) * u + (R() - 0.5) * 0.25, b.y0 + (b.y1 - b.y0) * u + (R() - 0.5) * 0.25); }
      ctx.lineTo(b.x1, b.y1);
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.lineWidth = 0.14; ctx.strokeStyle = (b.ice ? "rgba(190,245,255," : "rgba(120,200,255,") + b.life * 4 + ")"; ctx.stroke();
      ctx.lineWidth = 0.05; ctx.strokeStyle = "rgba(255,255,255," + b.life * 6 + ")"; ctx.stroke();
    }
    // Auto-Verschmelzen: fliegende Vögel
    for (const m of G.movers) {
      const to = G.birds.indexOf(m.tb); if (to < 0) continue;
      const c2 = cellCenter(to), u = Math.min(1, m.t / m.dur), e = u * u * (3 - 2 * u);
      drawBirdAt(m.b, m.x0 + (c2.x - m.x0) * e, m.y0 + (c2.y - m.y0) * e - Math.sin(u * Math.PI) * 0.35, time, px, -1, 1.05 - u * 0.2);
    }
    // Partikel
    for (const p of G.parts) drawPart(p);
    drawWeather(time);
    // gezogener Vogel
    if (drag && drag.moved) {
      const b = G.birds[drag.from];
      if (b) {
        ctx.save(); ctx.globalAlpha = 1;
        drawBirdAt(b, drag.x, drag.y - 0.35, time, px, -1, 1.18);
        ctx.restore();
      }
    }
    // Bildschirm-Ebene: HP-Zahlen, Abzeichen, Texte
    ctx.setTransform(DPR, 0, 0, DPR, DPR * sx * S, DPR * sy * S);
    for (let i = 0; i < G.birds.length; i++) {
      const b = G.birds[i]; if (!b || b.hatchT > 0 || (drag && drag.from === i && drag.moved)) continue;
      const p = cellCenter(i); badge(p.x - 0.28, p.y + 0.36, b.t);
    }
    if (drag && drag.moved && G.birds[drag.from]) badge(drag.x - 0.3, drag.y - 0.35 + 0.36, G.birds[drag.from].t);
    for (const e of es) {
      if (e.scale < 0.6) continue;
      const T = A.ENEMIES[e.kind];
      const s = toScreen(e.x, e.y - T.size * A.ESC * (T.fly ? 1.9 : 1.25) - (e.carry ? 0.42 : 0));
      hpPill(s.x, s.y, e);
    }
    // Herz-Anzeige am Nestbaum
    {
      const s = toScreen(NEST.x + 0.25, NEST.y + 0.42);
      heartPill(s.x, s.y, G.lives);
    }
    for (const t of G.texts) {
      const s = toScreen(t.x, t.y), a = Math.min(1, t.life / t.max * 2.5);
      const sc = 1 + Math.max(0, (t.life - t.max + 0.12)) * 4;
      ctx.font = "800 " + Math.round(t.size * sc) + "px " + FONT;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.globalAlpha = a; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(20,30,60,0.85)"; ctx.lineJoin = "round";
      ctx.strokeText(t.txt, s.x, s.y); ctx.fillStyle = t.col; ctx.fillText(t.txt, s.x, s.y); ctx.globalAlpha = 1;
    }
    // Schaden-Vignette
    if (G.hurtT > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const g = ctx.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.3, cv.width / 2, cv.height / 2, cv.height * 0.7);
      g.addColorStop(0, "rgba(255,80,120,0)"); g.addColorStop(1, "rgba(255,80,120," + G.hurtT * 0.9 + ")");
      ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
    }
    tutDraw(rt);
  }
  function drawWeather(time) {
    if (!G.weather || !G.waveOn) return;
    const v = VIEW;
    if (G.weather === "rain") {
      ctx.beginPath();
      for (let i = 0; i < 70; i++) {
        const x = v.x0 + ((i * 0.6131 + time * 0.8) % 1) * (v.x1 - v.x0), y = v.y0 + ((i * 0.3779 + time * 2.6) % 1) * (v.y1 - v.y0);
        ctx.moveTo(x, y); ctx.lineTo(x - 0.06, y + 0.3);
      }
      A.line(ctx, 0.025, "rgba(220,240,255,0.55)");
      ctx.fillStyle = "rgba(40,70,120,0.08)"; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    } else if (G.weather === "wind") {
      for (let i = 0; i < 14; i++) {
        const x = v.x0 + ((i * 0.417 + time * 0.45) % 1) * (v.x1 - v.x0), y = v.y0 + ((i * 0.7213) % 1) * (v.y1 - v.y0) + Math.sin(time * 3 + i) * 0.3;
        ctx.save(); ctx.translate(x, y); ctx.rotate(time * 4 + i); A.ell(ctx, 0, 0, 0.09, 0.045); ctx.fillStyle = i % 2 ? "rgba(120,200,110,0.8)" : "rgba(240,210,120,0.8)"; ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.moveTo(x - 0.9, y + 0.15); ctx.quadraticCurveTo(x - 0.45, y, x - 0.15, y + 0.12); A.line(ctx, 0.02, "rgba(255,255,255,0.4)");
      }
    } else if (G.weather === "sun") {
      ctx.fillStyle = A.rg(ctx, v.x1 - 0.5, v.y0 + 0.5, 0, 6, [[0, "rgba(255,240,180,0.35)"], [1, "rgba(255,240,180,0)"]]);
      ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    }
  }
  const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, -apple-system, sans-serif';

  function drawBirdAt(b, x, y, time, px, idx, extra) {
    // Schatten
    ctx.fillStyle = "rgba(20,50,30,0.28)"; A.ell(ctx, x, y + 0.34, 0.36, 0.1); ctx.fill();
    if (b.hatchT > 0) { // Ei wackelt und bekommt Risse
      const k = 1 - b.hatchT / 0.55;
      ctx.save(); ctx.translate(x, y + 0.05); ctx.rotate(Math.sin(time * 40) * 0.12 * k);
      A.drawEgg(ctx, 0, 0, 0.24, 1, k * 1.2, false); ctx.restore();
      return;
    }
    const pop = b.pop < 1 ? easeOutBack(b.pop) : 1;
    const bob = Math.sin(time * 3.2 + idx * 1.3) * 0.025;
    const lu = b.lunge * b.lunge;
    let sqx = 1 + lu * 0.08, sqy = 1 - lu * 0.06;
    if (b.puff > 0) { const q = Math.sin((0.5 - b.puff) / 0.5 * Math.PI); sqx *= 1 + 0.08 * q; sqy *= 1 + 0.05 * q; }
    if (b.aim && b.cd < 0.14 && b.cd > 0) { const q = 1 - b.cd / 0.14; sqx *= 1 + 0.05 * q; sqy *= 1 - 0.06 * q; } // ausholen
    const sc = pop * (extra || 1) * (1 + 0.3 * Math.sin((b.boost || 0) * Math.PI) * (b.boost || 0));
    const spr = A.birdSprite(b.t, b.blinkT < 0, px, b.sp);
    const sz = 1.7 * 1.28;
    ctx.save();
    ctx.translate(x + b.flipT * lu * 0.08, y + bob + (1 - sqy) * 0.3);
    ctx.scale(sc * sqx * b.flipT, sc * sqy);
    ctx.drawImage(spr, -sz / 2, -sz / 2 - 0.1, sz, sz);
    ctx.restore();
    if (b.frozT > 0) { ctx.save(); ctx.globalAlpha = 0.55; A.rr(ctx, x - 0.36, y - 0.42, 0.72, 0.74, 0.16); ctx.fillStyle = "#d8f6ff"; ctx.fill(); A.line(ctx, 0.04, "#7fd8ff"); ctx.restore(); }
    if (b.frenzy > 0) { ctx.save(); ctx.globalAlpha = 0.5 + Math.sin(time * 20) * 0.2; A.ell(ctx, x, y + 0.3, 0.38, 0.1); A.line(ctx, 0.04, "#ff9d9d"); ctx.restore(); }
  }
  function easeOutBack(t) { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }

  function drawCarryBubble(e, time) {
    const T = A.ENEMIES[e.kind];
    const y = e.y - T.size * A.ESC * (T.fly ? 1.9 : 1.25) - 0.08, x = e.x;
    const bob = Math.sin(time * 4 + e.seed) * 0.03;
    ctx.beginPath(); ctx.moveTo(x - 0.06, y + 0.16 + bob); ctx.lineTo(x, y + 0.26 + bob); ctx.lineTo(x + 0.06, y + 0.16 + bob); ctx.fillStyle = "#ffffff"; ctx.fill();
    A.ell(ctx, x, y + bob, 0.22, 0.22); ctx.fillStyle = A.rg(ctx, x - 0.07, y - 0.07 + bob, 0, 0.25, [[0, "#ffffff"], [1, "#d8ecff"]]); ctx.fill(); A.line(ctx, 0.03);
    A.drawEgg(ctx, x, y + bob + 0.01, 0.12, e.boss ? 2 : 1, 0, false);
  }
  function badge(wx, wy, t) {
    const s = toScreen(wx, wy);
    const w = 22, h = 16;
    ctx.fillStyle = "rgba(20,30,60,0.85)";
    ctx.beginPath(); ctx.roundRect(s.x - w / 2, s.y - h / 2, w, h, 8); ctx.fill();
    // kleines Schwert
    ctx.save(); ctx.translate(s.x - 5, s.y); ctx.rotate(-0.78);
    ctx.fillStyle = "#e6f0ff"; ctx.fillRect(-1, -5, 2, 7); ctx.fillStyle = "#8fc2ff"; ctx.fillRect(-3, 1.5, 6, 1.6);
    ctx.restore();
    ctx.font = "800 11px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#ffffff";
    ctx.fillText(String(t), s.x + 5, s.y + 0.5);
  }
  function hpPill(x, y, e) {
    const txt = fmt(Math.max(0, e.hp));
    ctx.font = "800 " + (e.boss ? 13 : 11) + "px " + FONT;
    const w = Math.max(e.boss ? 34 : 22, ctx.measureText(txt).width + 10), h = e.boss ? 18 : 15;
    ctx.fillStyle = "rgba(20,30,60,0.9)";
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
    const f = Math.max(0, e.hp / e.max);
    ctx.fillStyle = e.boss ? "#a77bff" : "#ff7a8a";
    ctx.beginPath(); ctx.roundRect(x - w / 2 + 2, y + h / 2 - 4, (w - 4) * f, 2.5, 1.2); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, y - 1);
  }
  function heartPill(x, y, n) {
    const w = 52, h = 24;
    ctx.fillStyle = "rgba(20,30,60,0.9)"; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 12); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
    heartPath(x - 12, y, 8); ctx.fillStyle = "#ff6f8e"; ctx.fill();
    ctx.font = "800 14px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff"; ctx.fillText(String(n), x + 8, y + 1);
  }
  function heartPath(x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.7);
    ctx.bezierCurveTo(x - s * 1.2, y - s * 0.1, x - s * 0.6, y - s * 0.95, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.6, y - s * 0.95, x + s * 1.2, y - s * 0.1, x, y + s * 0.7);
  }
  function drawProj(pr) {
    ctx.save(); ctx.translate(pr.x, pr.y);
    const k = pr.k;
    if (k === "feather") { ctx.rotate(pr.rot); A.drawFeather(ctx, 0.1, "#ffffff"); }
    else if (k === "pebble") { ctx.rotate(pr.rot); A.ell(ctx, 0, 0, 0.07, 0.06); ctx.fillStyle = "#c9d3df"; ctx.fill(); A.line(ctx, 0.025); }
    else if (k === "seed") { ctx.rotate(pr.rot); A.ell(ctx, 0, 0, 0.09, 0.07); ctx.fillStyle = "#c88a52"; ctx.fill(); A.line(ctx, 0.025); A.ell(ctx, -0.03, -0.06, 0.06, 0.03); ctx.fillStyle = "#6b3f1c"; ctx.fill(); }
    else if (k === "dart") { ctx.rotate(pr.ang); A.drawFeather(ctx, 0.13, "#8fc8ff"); }
    else if (k === "ice") { ctx.rotate(pr.ang); ctx.beginPath(); ctx.moveTo(0.2, 0); ctx.lineTo(-0.05, -0.07); ctx.lineTo(-0.15, 0); ctx.lineTo(-0.05, 0.07); ctx.closePath(); ctx.fillStyle = "#cff6ff"; ctx.fill(); A.line(ctx, 0.025); }
    else if (k === "crescent") { ctx.rotate(pr.ang); ctx.beginPath(); ctx.arc(-0.05, 0, 0.2, -1.2, 1.2); ctx.arc(-0.12, 0, 0.17, 1.1, -1.1, true); ctx.closePath(); ctx.fillStyle = "rgba(230,243,255,0.95)"; ctx.fill(); A.line(ctx, 0.02, "#5a8ae8"); }
    else if (k === "hammer") { ctx.rotate(pr.rot); ctx.fillStyle = "#6b4a2c"; ctx.fillRect(-0.02, -0.02, 0.04, 0.2); A.rr(ctx, -0.12, -0.12, 0.24, 0.12, 0.03); ctx.fillStyle = "#dfe7f5"; ctx.fill(); A.line(ctx, 0.025); }
    else if (k === "blade") { ctx.rotate(pr.ang); ctx.fillStyle = "rgba(120,180,255,0.4)"; A.ell(ctx, 0, 0, 0.3, 0.1); ctx.fill(); ctx.beginPath(); ctx.moveTo(0.25, 0); ctx.lineTo(-0.15, -0.05); ctx.lineTo(-0.15, 0.05); ctx.closePath(); ctx.fillStyle = "#eaf4ff"; ctx.fill(); A.line(ctx, 0.02, "#3d6cf0"); }
    else if (k === "fire") { ctx.fillStyle = A.rg(ctx, 0, 0, 0, 0.22, [[0, "#ffffff"], [0.4, "#9fc0ff"], [1, "rgba(120,100,255,0)"]]); A.ell(ctx, 0, 0, 0.22, 0.22); ctx.fill(); }
    ctx.restore();
  }
  function drawPart(p) {
    if (p.delay > 0) return;
    const a = Math.max(0, Math.min(1, p.life / p.max * 1.5));
    ctx.globalAlpha = a;
    const k = p.k;
    if (k === "dot" || k === "spark") { A.ell(ctx, p.x, p.y, p.size, p.size); ctx.fillStyle = p.col; ctx.fill(); }
    else if (k === "star") { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); star(p.size); ctx.fillStyle = p.col; ctx.fill(); ctx.restore(); }
    else if (k === "feather") { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); A.drawFeather(ctx, p.size, p.col); ctx.restore(); p.vy = Math.min(p.vy, 0.8); }
    else if (k === "shell") { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.lineTo(0, -p.size * 0.8); ctx.lineTo(p.size, 0.02); ctx.closePath(); ctx.fillStyle = p.col; ctx.fill(); A.line(ctx, 0.015); ctx.restore(); }
    else if (k === "ring") { const u = 1 - p.life / p.max, r = p.size + u * (p.grow || 0.9); A.ell(ctx, p.x, p.y, r, r * 0.85); A.line(ctx, 0.06 * (1 - u) + 0.01, p.col); }
    else if (k === "rays") {
      const u = 1 - p.life / p.max, a = Math.min(1, (1 - u) * 1.6) * 0.75;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(u * 1.2 + (p.x * 3));
      ctx.fillStyle = A.rg(ctx, 0, 0, 0, p.size, [[0, "rgba(255,255,240," + a + ")"], [1, "rgba(200,230,255,0)"]]);
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const w = i * TAU / 10; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(w - 0.13) * p.size, Math.sin(w - 0.13) * p.size); ctx.lineTo(Math.cos(w + 0.13) * p.size, Math.sin(w + 0.13) * p.size); ctx.closePath(); }
      ctx.fill(); ctx.restore();
    }
    else if (k === "flash") { const u = 1 - p.life / p.max; ctx.fillStyle = A.rg(ctx, p.x, p.y, 0, p.size, [[0, "rgba(255,255,255," + (1 - u) + ")"], [1, "rgba(255,255,255,0)"]]); A.ell(ctx, p.x, p.y, p.size, p.size); ctx.fill(); }
    else if (k === "smoke") { const u = 1 - p.life / p.max; A.ell(ctx, p.x, p.y, p.size * (0.6 + u), p.size * (0.5 + u * 0.8)); ctx.fillStyle = p.col; ctx.globalAlpha = a * 0.6; ctx.fill(); }
    else if (k === "coin") { A.drawCoin(ctx, p.x, p.y, p.size); }
    else if (k === "fire") { const u = 1 - p.life / p.max; A.ell(ctx, p.x, p.y, p.size * (1 - u * 0.6), p.size * (1 - u * 0.6)); ctx.fillStyle = u < 0.4 ? "#e8f0ff" : p.col; ctx.fill(); }
    else if (k === "leaf") { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); A.ell(ctx, 0, 0, p.size, p.size * 0.5); ctx.fillStyle = "#8fe08e"; ctx.fill(); A.line(ctx, 0.015); ctx.restore(); }
    else if (k === "wind") { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.08, p.y - p.vy * 0.08); A.line(ctx, 0.035, "rgba(255,255,255,0.8)"); }
    ctx.globalAlpha = 1;
  }
  function star(s) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.45 : s, a = i / 10 * TAU - Math.PI / 2; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath();
  }

  // ---------- HUD ----------
  let coinTargetCache = { x: 0, y: 0 };
  function coinTargetWorld() { return coinTargetCache; }
  function updCoinTarget() { const r = $("coinIco").getBoundingClientRect(); coinTargetCache = toWorld(r.left + r.width / 2, r.top + r.height / 2); }
  let coinPingT = 0;
  function coinPing() { coinPingT = 0.15; SX.S.coin(); }
  function hud(dt) {
    if (!G) return;
    G.coinsShown += (G.coins - G.coinsShown) * Math.min(1, dt * 10);
    if (Math.abs(G.coins - G.coinsShown) < 0.5) G.coinsShown = G.coins;
    $("coins").textContent = fmt(Math.round(G.coinsShown));
    coinPingT = Math.max(0, coinPingT - dt);
    $("coinPill").style.transform = coinPingT > 0 ? "scale(1.08)" : "";
    $("lives").textContent = G.lives;
    $("waveLbl").textContent = G.wave ? (G.bossWave ? "Boss-Welle " : G.wave > 40 ? "Endlos · Welle " : "Welle ") + G.wave : "Bereit";
    const prog = G.waveTotal ? G.waveDone / G.waveTotal : 0;
    $("waveFill").style.width = (G.waveOn ? prog * 100 : G.wave ? 100 : 0) + "%";
    $("waveBoss").style.display = G.bossWave && G.waveOn ? "block" : "none";
    const cost = eggCost();
    $("eggCost").textContent = fmt(cost);
    const full = reserveCell() < 0;
    $("buy").classList.toggle("off", G.coins < cost || full);
    $("buyLbl").textContent = full ? "Brett voll" : G.eggLvl > 1 ? "Ei Stufe " + G.eggLvl : "Ei kaufen";
    const nc = nestCost(), maxed = G.eggLvl >= EGGMAX;
    $("nestLvl").textContent = maxed ? "Brutstufe max" : "Brutstufe " + (G.eggLvl + 1);
    $("nestCost").textContent = fmt(nc);
    $("nestCostW").style.display = maxed ? "none" : "";
    $("nestBtn").classList.toggle("off", maxed || G.coins < nc);
    $("nestBtn").classList.toggle("ready", !maxed && G.coins >= nc);
    $("autoBtn").classList.toggle("on", !!meta.autoMerge);
    const wf = $("windFill"); wf.style.setProperty("--p", (G.wind * 100).toFixed(1));
    $("wind").classList.toggle("ready", G.wind >= 1);
    $("undo").classList.toggle("off", !G.undo);
    $("speed").textContent = G.speed + "×";
    if (G.mode === "play" && (!tipEl.dataset.on || G.tut < 0)) tutPos();
  }
  function fadeFlash() { const f = $("fade"); f.classList.remove("on"); void f.offsetWidth; f.classList.add("on"); }
  function pulse(el) { el.classList.remove("pulse"); void el.offsetWidth; el.classList.add("pulse"); }
  let toastT = 0;
  function toast(msg) {
    const t = $("toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1400);
  }
  let banT = 0;
  function banner(a, b, boss, ms) {
    const el = $("banner");
    el.querySelector("b").textContent = a; el.querySelector("span").textContent = b || "";
    el.classList.toggle("boss", !!boss);
    el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
    clearTimeout(banT); banT = setTimeout(() => el.classList.remove("on"), ms || 1700);
  }
  const SKILL = {
    1: "Wirft weiche Federn.", 2: "Schleudert Kiesel.", 3: "Wirft harte Nüsse.", 4: "Schnelle Federpfeile.",
    5: "Eislanzen verlangsamen getroffene Krabbler.", 6: "Schwerthiebe fliegen als Lichtsichel.", 7: "Hammerschläge treffen auch Krabbler daneben.",
    8: "Saphirklingen mit enormer Wucht.", 9: "Kettenblitz: springt auf weitere Krabbler über.", 10: "Blaues Phönixfeuer trifft alle ringsum und verbrennt sie.",
  };
  // Entwicklungs-Szene: k = "tier" (neue Rangstufe), "level" (Art aufgelevelt), "new" (neue Art)
  const evoQ = [];
  function unlockCard(item) { evoQ.push(item); if (!$("evo").classList.contains("on")) nextEvo(); }
  function nextEvo() {
    const it = evoQ.shift(); if (!it) return;
    const el = $("evo"), sp = it.sp || "meise", SP = SPC(sp);
    let title, oldImg, newImg, name, sub, vals, skill;
    const f2 = (v) => v.toFixed(2).replace(".", ",");
    if (it.k === "tier") {
      const t = it.t;
      title = bname(sp, t - 1) + " hat sich zu " + bname(sp, t) + " entwickelt!";
      oldImg = spriteURL(t - 1, 300, false, sp); newImg = spriteURL(t, 300, false, sp);
      name = bname(sp, t); sub = "Stufe " + t + " · " + A.TIERS[t].title;
      vals = [[dmgOf(t - 1, sp), dmgOf(t, sp), fmt, "Schaden"], [1 / ivOf(t - 1, sp), 1 / ivOf(t, sp), f2, "Angriffe/s"], [rangeOf(t - 1, sp), rangeOf(t, sp), f2, "Reichweite"]];
      skill = t === ABIL_T && ABIL[sp] ? "Neue Fähigkeit " + ABIL[sp].n + ": " + ABIL[sp].d : SKILL[t];
    } else if (it.k === "level") {
      const l = it.lvl;
      title = SP.name + " ist jetzt Level " + l + "!";
      oldImg = spriteURL(Math.min(10, l), 300, false, sp); newImg = oldImg;
      name = SP.name; sub = "Level " + l + " · " + A.RARITY[SP.rar].n;
      vals = [[dmgOf(1, sp, l - 1), dmgOf(1, sp, l), (v) => v.toFixed(1).replace(".", ","), "Grundschaden"], [(l - 2) * 12, (l - 1) * 12, (v) => v + " %", "Bonus"], [l - 1, l, String, "Level"]];
      skill = SP.skill;
    } else {
      title = "Neue Vogelart freigeschaltet!";
      oldImg = spriteURL(1, 300, true, sp); newImg = spriteURL(1, 300, false, sp);
      name = SP.name; sub = A.RARITY[SP.rar].n + " · " + SP.el;
      vals = [[0, dmgOf(1, sp), fmt, "Schaden"], [0, 1 / ivOf(1, sp), f2, "Angriffe/s"], [0, rangeOf(1, sp), f2, "Reichweite"]];
      skill = SP.skill;
    }
    el.querySelector(".evo-title").textContent = title;
    el.querySelector(".evo-old").src = oldImg;
    el.querySelector(".evo-new").src = newImg;
    el.querySelector(".evo-name").textContent = name;
    el.querySelector(".evo-sub").textContent = sub;
    el.querySelectorAll(".chip").forEach((c, i) => {
      const [x, y, f, lbl] = vals[i];
      c.querySelector("b").textContent = f(y); c.querySelector("small").textContent = lbl;
      c.querySelector(".up").textContent = it.k === "new" ? "" : "+" + f(y - x).replace(" %", "") + (lbl === "Bonus" ? " %" : "");
    });
    el.querySelector(".evo-skill span").textContent = skill;
    const sp2 = el.querySelector(".evo-spark"); sp2.innerHTML = "";
    for (let i = 0; i < 18; i++) { const z = document.createElement("i"); z.style.left = Math.random() * 100 + "%"; z.style.top = Math.random() * 100 + "%"; z.style.animationDelay = (Math.random() * 1.6) + "s"; const q = 6 + Math.random() * 14; z.style.width = z.style.height = q + "px"; sp2.appendChild(z); }
    el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
    if (G) G.evo = true;
    SX.S.unlock(); setTimeout(() => { SX.S.merge(it.t || 6); SX.haptic("big"); }, 950);
  }
  function closeEvo() {
    $("evo").classList.remove("on");
    if (evoQ.length) setTimeout(nextEvo, 250); else if (G) G.evo = false;
    if ($("album").classList.contains("on")) renderAlbum();
  }
  const urlCache = {};
  function spriteURL(t, size, dark, sp, skin) {
    sp = sp || "meise";
    const sk = skin === undefined ? (A.SKIN[sp] || "") : skin;
    const key = sp + ":" + sk + ":" + t + ":" + size + ":" + (dark ? 1 : 0);
    if (urlCache[key]) return urlCache[key];
    const old = A.SKIN[sp]; if (sk) A.SKIN[sp] = sk; else delete A.SKIN[sp];
    const c = document.createElement("canvas"); c.width = size; c.height = size;
    const x = c.getContext("2d");
    const box = 0.8 + t * 0.06;
    x.setTransform(size / box, 0, 0, size / box, size / 2 + 0.03 * size / box, size / 2 + 0.06 * size / box);
    A.drawBird(x, t, A.birdR(t), false, sp);
    if (dark) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "source-atop"; x.fillStyle = "#1a2b4c"; x.fillRect(0, 0, size, size); }
    if (old) A.SKIN[sp] = old; else delete A.SKIN[sp];
    return (urlCache[key] = c.toDataURL());
  }

  // ---------- Eingabe ----------
  let drag = null;
  cv.addEventListener("pointerdown", (ev) => {
    SX.init();
    if (!G || G.mode !== "play" || G.paused || G.evo || G.bonus) return;
    const p = toWorld(ev.clientX, ev.clientY);
    // Ei am Boden?
    let bestD = null, bd = 0.5;
    for (const d of G.drops) { const dd = Math.hypot(d.x - p.x, d.y - d.z - p.y); if (dd < bd) { bd = dd; bestD = d; } }
    if (bestD) { collectDrop(bestD); return; }
    const c = cellAt(p.x, p.y);
    if (c >= 0 && G.birds[c] && !G.birds[c].busy && G.birds[c].hatchT <= 0 && G.birds[c].pop > 0.6) {
      drag = { from: c, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, id: ev.pointerId };
      try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* egal */ }
      SX.S.pick();
    }
  });
  cv.addEventListener("pointermove", (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const p = toWorld(ev.clientX, ev.clientY);
    drag.x = p.x; drag.y = p.y;
    if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 0.15) { drag.moved = true; SX.haptic(); }
  });
  function endDrag(ev, cancel) {
    if (!drag || (ev && ev.pointerId !== drag.id)) return;
    const d = drag; drag = null;
    const b = G.birds[d.from]; if (!b) return;
    if (!d.moved) { // Tippen: Info
      const p = cellCenter(d.from);
      ftext(p.x, p.y - 0.6, bname(b.sp, b.t) + " · " + fmt(dmgOf(b.t, b.sp)) + " Schaden", "#ffffff", 13, 1.4);
      return;
    }
    if (cancel) return;
    const to = cellAt(d.x, d.y - 0.35, 0.75);
    if (to < 0 || to === d.from) { SX.S.drop(); return; }
    const o = G.birds[to];
    if (o && (o.hatchT > 0 || o.busy)) { SX.S.error(); return; }
    if (G.flyEggs.some((f) => f.cell === to)) { SX.S.error(); return; }
    G.undo = G.birds.map((x) => (x ? [x.sp, x.t] : 0));
    if (!o) { G.birds[to] = b; G.birds[d.from] = null; b.pop = 0.75; SX.S.drop(); }
    else if (o.t === b.t && o.sp === b.sp && b.t < A.MAXT) { G.birds[d.from] = null; o.busy = true; G.movers.push({ b, tb: o, x0: d.x, y0: d.y - 0.35, t: 0, dur: 0.12 }); SX.S.pick(); }
    else if (o.t === b.t && o.sp !== b.sp) { G.birds[to] = b; G.birds[d.from] = o; b.pop = 0.75; o.pop = 0.75; SX.S.drop(); toast("Nur gleiche Vogelart verschmilzt"); }
    else { G.birds[to] = b; G.birds[d.from] = o; b.pop = 0.75; o.pop = 0.75; SX.S.drop(); SX.haptic(); }
  }
  cv.addEventListener("pointerup", (ev) => endDrag(ev));
  cv.addEventListener("pointercancel", (ev) => endDrag(ev, true));
  function doUndo() {
    if (!G || !G.undo || G.paused) return;
    const u = G.undo; G.undo = null;
    // aktuelle Vögel in fliegenden Eiern/geschlüpften Zellen behalten, die nach dem Schnappschuss kamen
    const now = G.birds.map((x) => (x ? [x.sp, x.t] : 0));
    const extra = []; now.forEach((t, i) => { if (t && !u[i]) { /* evtl. neu geschlüpft */ } });
    void extra;
    // Zählen: wieviele Vögel je Stufe gab es? Nur wiederherstellen, wenn seitdem nichts dazugekommen ist
    const sum = (arr) => arr.reduce((s, v) => s + (v ? Math.pow(2, v[1] - 1) : 0), 0);
    if (sum(now) !== sum(u)) { toast("Rückgängig geht nur direkt nach dem Zug"); SX.S.error(); return; }
    G.birds = u.map((v, i) => { if (!v) return null; const old = G.birds[i]; if (old && old.t === v[1] && old.sp === v[0]) return old; const b = newBird(v[1], v[0]); b.pop = 0.6; return b; });
    SX.S.drop(); SX.haptic();
    toast("Rückgängig gemacht");
  }

  // ---------- Tutorial ----------
  const tipEl = $("tip"), handEl = $("hand");
  let tutTarget = null;
  function tutStart() {
    G.tut = 0;
    dropEgg(2.6, 1.25, 1, "meise"); dropEgg(4.2, 1.25, 1, "meise");
    G.drops.forEach((d) => { d.z = 2.5; d.vz = 0; });
    tutShow();
  }
  function tutNext() {
    if (G.tut === 0) { if (G.drops.length === 0 && G.flyEggs.length === 0) { G.tut = 1; } else { tutShow(); return; } }
    if (G.tut === 1) {
      const n = G.birds.filter((b) => b && b.hatchT <= 0).length;
      if (n >= 2) G.tut = 2; else { tutShow(); return; }
    } else if (G.tut === 2) { G.tut = 3; G.coins = Math.max(G.coins, eggCost()); }
    else if (G.tut === 3) { G.tut = 4; setTimeout(() => { if (G.tut === 4) tutNext(); }, 2600); }
    else if (G.tut === 4) { G.tut = 5; meta.tut = true; saveMeta(); G.breakT = 0.6; }
    tutShow();
  }
  function tutShow() {
    const t = G.tut;
    let msg = "";
    if (t === 0 || t === 1) msg = "<b>Tippe das Ei an</b>, damit ein Küken für dich kämpft!";
    else if (t === 2) msg = "<b>Ziehe zwei gleiche Vögel aufeinander.</b> Sie verschmelzen zu einem stärkeren Krieger!";
    else if (t === 3) msg = "<b>Kaufe Eier</b> mit Münzen. Besiegte Krabbler bringen Münzen und manchmal ein Ei.";
    else if (t === 4) msg = "<b>Beschütze den Nestbaum!</b> Kommen Krabbler durch, verlierst du Leben.";
    if (!msg || t >= 5) { tipEl.classList.remove("on"); handEl.classList.remove("on"); tipEl.dataset.on = ""; return; }
    tipEl.innerHTML = msg; tipEl.classList.add("on"); tipEl.dataset.on = "1";
    handEl.classList.toggle("on", t !== 4);
  }
  function tutPos() { /* Position wird in tutDraw gesetzt */ }
  function tutDraw(rt) {
    if (!G || G.tut < 0 || G.tut >= 5) { handEl.classList.remove("on"); tipEl.classList.remove("on"); return; }
    let hx = null, hy = null, tipY = null;
    const t = G.tut;
    if (t === 0 || t === 1) {
      const d = G.drops[0];
      if (d) { const s = toScreen(d.x, d.y - d.z); hx = s.x; hy = s.y; tipY = s.y + 70; }
      else { handEl.classList.remove("on"); }
    } else if (t === 2) {
      const idx = []; G.birds.forEach((b, i) => { if (b && b.t === 1 && b.sp === "meise" && b.hatchT <= 0) idx.push(i); });
      if (idx.length >= 2) {
        const a = cellCenter(idx[0]), b = cellCenter(idx[1]);
        const u = (rt % 1.8) / 1.8, e = u < 0.2 ? 0 : u > 0.8 ? 1 : (u - 0.2) / 0.6;
        const ee = e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;
        const s = toScreen(a.x + (b.x - a.x) * ee, a.y + (b.y - a.y) * ee); hx = s.x; hy = s.y;
        tipY = toScreen(0, GY + GR + 0.3).y;
      }
    } else if (t === 3) {
      const r = $("buy").getBoundingClientRect(); hx = r.left + r.width * 0.6; hy = r.top + r.height * 0.4; tipY = r.top - 120;
    } else if (t === 4) { tipY = toScreen(0, GY + 2).y; }
    if (hx != null) {
      handEl.classList.add("on");
      const tap = (t === 0 || t === 1 || t === 3) ? Math.abs(Math.sin(rt * 4)) * 8 : 0;
      handEl.style.transform = "translate(" + (hx - 8) + "px," + (hy + 4 + tap) + "px)";
    }
    if (tipY != null) tipEl.style.top = Math.max(90, Math.min(H - 200, tipY)) + "px";
  }

  // ---------- Bildschirme ----------
  function show(id, on) { $(id).classList.toggle("on", on); }
  function toMenu() {
    if (G && G.mode === "play" && !G.over) saveRun();
    newGame(); G.mode = "menu";
    show("menu", true); show("over", false); show("pause", false); show("hudTop", false); show("hudBot", false);
    const r = loadRun();
    $("btnCont").style.display = r && r.wave > 0 ? "" : "none";
    if (r) $("btnCont").querySelector("small").textContent = "ab Welle " + (r.wave + 1);
    renderMenu();
    const best = Math.max(...meta.seen);
    const pool = meta.team;
    [[5, 1], [6, 2], [9, 3], [10, Math.min(6, best)], [13, 2], [14, 1]].forEach(([i, t], k) => { G.birds[i] = newBird(t, pool[k % pool.length]); });
  }
  function renderMenu() {
    $("mFeathers").textContent = meta.feathers;
    $("mBest").textContent = meta.best;
    $("mBalls").textContent = meta.balls;
    $("btnBall").classList.toggle("glow", meta.balls > 0);
    const best = Math.max(...meta.seen);
    $("menuBird").src = spriteURL(Math.min(10, best), 260, false, meta.team[0]);
    $("mTeam").innerHTML = meta.team.map((sp) => '<img src="' + spriteURL(1, 90, false, sp) + '" alt="">').join("") + '<span>Team</span>';
    const canLvl = Object.keys(meta.birds).some((sp) => { const b = meta.birds[sp]; return b.lvl < MAXLVL && b.cards >= needCards(b.lvl) && meta.feathers >= lvlCost(b.lvl); });
    $("btnAlbum").classList.toggle("dot", canLvl);
    $("btnUp").classList.toggle("dot", nestWaiting() >= 5);
    $("btnStil").classList.toggle("dot", !!stilNew());
    renderBonus(); renderDaily();
  }
  function play(resume) {
    SX.init();
    const r = resume ? loadRun() : null;
    if (r) resumeRun(r); else { clearRun(); newGame(); G.breakT = 1.2; }
    show("menu", false); show("over", false); show("hudTop", true); show("hudBot", true);
    updCoinTarget();
    if (!r && !meta.tut) tutStart();
  }
  function showOver(earned, rec, balls) {
    show("hudBot", false);
    $("oWave").textContent = G.wave;
    $("oFeathers").textContent = "+" + earned;
    $("oBalls").textContent = "+" + balls;
    $("oRec").style.display = rec ? "" : "none";
    $("oKills").textContent = G.kills;
    $("oWeek").innerHTML = "Wochenbestwert: Welle " + meta.week.best + (meta.week.prev && meta.week.prev.best ? " · letzte Woche " + meta.week.prev.best : "") + (G.loot ? " · " + G.loot + (G.loot === 1 ? " Beutestück" : " Beutestücke") : "");
    let bb = null; G.birds.forEach((b) => { if (b && (!bb || b.t > bb.t)) bb = b; });
    const bt = bb ? bb.t : G.bestTier, bs = bb ? bb.sp : meta.team[0];
    $("oTier").src = spriteURL(bt, 160, false, bs);
    $("oTierName").textContent = bname(bs, bt);
    show("over", true);
  }
  function setPause(on) {
    if (!G || G.mode !== "play" || G.over) return;
    G.paused = on; show("pause", on);
    if (on) { saveRun(); $("pArea").textContent = MAP.name + " · Welle " + Math.max(1, G.wave); }
  }
  function renderUpgrades() {
    $("uFeathers").textContent = meta.feathers;
    renderNest();
    const list = $("upList"); list.innerHTML = "";
    UPG.forEach((u, i) => {
      const l = U(u.id), maxed = l >= u.max, cost = upCost(u, l);
      const row = document.createElement("div"); row.className = "uprow"; row.style.setProperty("--i", i);
      row.innerHTML = '<div class="upico">' + ICONS[u.id] + '</div><div class="uptxt"><b>' + u.name + '</b><span>' + u.desc + '</span><div class="dots">' +
        Array.from({ length: u.max }, (_, k) => '<i class="' + (k < l ? "f" : "") + '"></i>').join("") + '</div></div>' +
        '<button class="btn small ' + (maxed ? "off" : meta.feathers < cost ? "poor" : "") + '">' + (maxed ? "Max" : FEATHER_SVG + cost) + "</button>";
      row.querySelector("button").onclick = () => {
        if (maxed) return;
        if (meta.feathers < cost) { SX.S.error(); toast("Zu wenig Federn"); return; }
        meta.feathers -= cost; meta.up[u.id] = l + 1; saveMeta(); SX.S.buy(); SX.haptic();
        renderUpgrades(); renderMenu();
      };
      list.appendChild(row);
    });
  }
  // Sammlung: Vogelarten, Level, Team
  const SP_ORDER = ["meise", "specht", "eisvogel", "falke", "eule", "pfau"];
  function renderAlbum() {
    $("aFeathers").textContent = meta.feathers;
    const g = $("albumGrid"); g.innerHTML = "";
    $("teamInfo").textContent = "Team " + meta.team.length + "/3 · Eier schlüpfen als Vögel aus deinem Team";
    SP_ORDER.forEach((sp, i) => {
      const SP = SPC(sp), own = meta.birds[sp], R = A.RARITY[SP.rar];
      const d = document.createElement("button"); d.className = "acard" + (own ? "" : " locked") + (meta.team.includes(sp) ? " inteam" : ""); d.style.setProperty("--i", i); d.style.setProperty("--rc", R.c);
      if (own) {
        const need = needCards(own.lvl), full = own.lvl >= MAXLVL, ready = !full && own.cards >= need;
        d.innerHTML = '<div class="alv">Lvl ' + own.lvl + '</div><div class="ael">' + SP.el + '</div>' +
          '<img src="' + spriteURL(1, 150, false, sp) + '" alt=""><b>' + SP.name + '</b><span>' + R.n + (meta.team.includes(sp) ? ' · <i class="ateam">Im Team</i>' : '') + '</span>' +
          '<div class="abar' + (ready ? " ready" : "") + '"><i style="width:' + (full ? 100 : Math.min(100, own.cards / need * 100)) + '%"></i><em>' + (full ? "Max" : own.cards + "/" + need) + '</em></div>';
      } else {
        d.innerHTML = '<img src="' + spriteURL(1, 150, true, sp) + '" alt=""><b>???</b><span>' + R.n + '</span><div class="abar"><em>Glückskugel</em></div>';
      }
      d.onclick = () => { SX.S.tap(); if (own) openDetail(sp); else toast("Finde ihn in der Glückskugel"); };
      g.appendChild(d);
    });
  }
  function openDetail(sp) {
    const SP = SPC(sp), own = meta.birds[sp], el = $("detail"), R = A.RARITY[SP.rar];
    const need = needCards(own.lvl), cost = lvlCost(own.lvl), full = own.lvl >= MAXLVL;
    el.querySelector(".dt-img").src = spriteURL(Math.min(10, Math.max(1, Math.max(...meta.seen))), 240, false, sp);
    el.querySelector(".dt-name").textContent = SP.name;
    el.querySelector(".dt-sub").textContent = "Level " + own.lvl + " · " + R.n + " · " + SP.el;
    const syn = SYN.filter((x) => x.a === sp || x.b === sp).map((x) => SPC(x.a === sp ? x.b : x.a).name + " daneben: " + x.n + " (" + x.d + ")");
    el.querySelector(".dt-skill").innerHTML = esc(SP.skill) + (ABIL[sp] ? "<br><b>Ab Rang " + ABIL_T + ": " + esc(ABIL[sp].n) + "</b> · " + esc(ABIL[sp].d) : "") + (syn.length ? "<br><small>Synergien: " + syn.map(esc).join(" · ") + "</small>" : "");
    renderDetailStats(sp); gearPick = null; renderGear(sp);
    el.querySelector(".dt-ranks").innerHTML = Array.from({ length: 10 }, (_, k) => { const t = k + 1, seen = meta.seen.includes(t); return '<div class="rk' + (seen ? "" : " no") + '"><img src="' + spriteURL(t, 80, !seen, sp) + '" alt=""><span>' + t + "</span></div>"; }).join("");
    const lb = el.querySelector(".dt-lvl");
    lb.innerHTML = full ? "Maximales Level" : "Level " + (own.lvl + 1) + " · " + own.cards + "/" + need + " Karten · " + FEATHER_SVG + cost;
    lb.classList.toggle("poor", full || own.cards < need || meta.feathers < cost);
    lb.onclick = () => {
      if (full) return;
      if (own.cards < need) { SX.S.error(); toast("Noch " + (need - own.cards) + " Karten nötig"); return; }
      if (meta.feathers < cost) { SX.S.error(); toast("Zu wenig Federn"); return; }
      own.cards -= need; meta.feathers -= cost; own.lvl++; saveMeta();
      el.classList.remove("on"); renderAlbum(); renderMenu();
      unlockCard({ k: "level", sp, lvl: own.lvl });
    };
    const tb = el.querySelector(".dt-team"), inT = meta.team.includes(sp);
    tb.textContent = inT ? "Aus dem Team nehmen" : "Ins Team nehmen";
    tb.onclick = () => {
      if (inT) { if (meta.team.length <= 1) { SX.S.error(); toast("Mindestens ein Vogel im Team"); return; } meta.team = meta.team.filter((k) => k !== sp); }
      else { if (meta.team.length >= 3) { SX.S.error(); toast("Team ist voll (3)"); return; } meta.team.push(sp); }
      saveMeta(); SX.S.buy(); openDetail(sp); renderAlbum(); renderMenu();
    };
    el.classList.add("on");
  }
  function renderDetailStats(sp) {
    const gd = gearMul(sp, "dmg"), gr = gearMul(sp, "rate"), gc = Math.round((gearMul(sp, "crit") - 1) * 100);
    $("detail").querySelector(".dt-stats").innerHTML = '<div><b>' + (dmgOf(1, sp) * gd).toFixed(1).replace(".", ",") + '</b><small>Schaden</small></div><div><b>' + (gr / ivOf(1, sp)).toFixed(2).replace(".", ",") + '</b><small>Angriffe/s</small></div><div><b>' + rangeOf(1, sp).toFixed(1).replace(".", ",") + '</b><small>Reichweite</small></div>' +
      (gc ? '<div class="dt-crit">+' + gc + " % Volltreffer durch Ausrüstung</div>" : "");
  }
  // Glückskugel: Karten und Federn
  function drawCard(minRar) {
    const w = [50, 30, 15, 5];
    let pool = SP_ORDER.filter((k) => SPC(k).rar >= (minRar || 0));
    const tot = pool.reduce((s2, k) => s2 + w[SPC(k).rar], 0);
    let r = Math.random() * tot;
    for (const k of pool) { if ((r -= w[SPC(k).rar]) <= 0) return k; }
    return pool[0];
  }
  function openBall() {
    window.Plinko.open({
      balls: () => meta.balls,
      use: () => { meta.balls--; questEv("ball", 1); saveMeta(); },
      slots: [
        { k: "feather", v: 15, lbl: "+15" },
        { k: "card", v: 0, lbl: "Karte" },
        { k: "rare", v: 1, lbl: "Selten+" },
        { k: "card", v: 0, lbl: "Karte" },
        { k: "feather", v: 15, lbl: "+15" },
      ],
      img: (sp) => spriteURL(1, 90, false, sp),
      land: (slot) => {
        if (slot.k === "feather") { meta.feathers += slot.v; saveMeta(); return { txt: "+" + slot.v + " Federn" }; }
        const sp = drawCard(slot.k === "rare" ? 1 : 0);
        let isNew = false;
        if (!meta.birds[sp]) { meta.birds[sp] = { lvl: 1, cards: 0 }; isNew = true; if (meta.team.length < 3) meta.team.push(sp); }
        else meta.birds[sp].cards++;
        saveMeta();
        if (isNew) setTimeout(() => unlockCard({ k: "new", sp }), 400);
        return { txt: isNew ? "NEU: " + SPC(sp).name : SPC(sp).name + " +1", sp };
      },
    }, () => { renderMenu(); });
  }
  const FEATHER_SVG = '<svg viewBox="0 0 24 24" class="fsvg"><path d="M20 3C12 4 6 9 5 17l-2 4 2-1c1-1 2-2 3-2 6-1 11-6 12-15z" fill="#bfe3ff" stroke="#1a2b4c" stroke-width="1.8" stroke-linejoin="round"/><path d="M5 19L15 9" stroke="#1a2b4c" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const ic = (p) => '<svg viewBox="0 0 24 24">' + p + "</svg>";
  const ICONS = {
    dmg: ic('<path d="M5 19l9-9 1-5 4-1-1 4-5 1-9 9z" fill="#dfe7f5" stroke="#1a2b4c" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 16l4 4" stroke="#1a2b4c" stroke-width="2.2" stroke-linecap="round"/>'),
    rate: ic('<path d="M3 13c4-1 7-4 9-9 1 4 0 7-2 9h9c-3 4-8 6-14 5z" fill="#9fd8ff" stroke="#1a2b4c" stroke-width="1.6" stroke-linejoin="round"/>'),
    coins: ic('<circle cx="12" cy="12" r="8" fill="#ffcc3d" stroke="#8a5a10" stroke-width="1.8"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="#c48a12" stroke-width="1.4"/>'),
    loot: ic('<path d="M5 9h14l-1.5 10h-11z" fill="#c88a52" stroke="#1a2b4c" stroke-width="1.6" stroke-linejoin="round"/><circle cx="9" cy="7" r="3" fill="#ffcc3d" stroke="#8a5a10" stroke-width="1.4"/><circle cx="15" cy="6" r="3" fill="#ffcc3d" stroke="#8a5a10" stroke-width="1.4"/>'),
    cheap: ic('<path d="M12 3c4 0 6 6 6 10a6 6 0 0 1-12 0c0-4 2-10 6-10z" fill="#e8f6ff" stroke="#1a2b4c" stroke-width="1.6"/><path d="M8 17l8-8" stroke="#ff7a8a" stroke-width="2" stroke-linecap="round"/>'),
    golden: ic('<path d="M12 3c4 0 6 6 6 10a6 6 0 0 1-12 0c0-4 2-10 6-10z" fill="#c8b8ff" stroke="#1a2b4c" stroke-width="1.6"/><path d="M10 10l1.2 2.4 2.6.4-1.9 1.8.5 2.6L10 16l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z" fill="#fff" />'),
    lives: ic('<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" fill="#ff8aa3" stroke="#1a2b4c" stroke-width="1.6" stroke-linejoin="round"/>'),
    wind: ic('<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7" fill="none" stroke="#1a2b4c" stroke-width="2" stroke-linecap="round"/>'),
    nest: ic('<path d="M3 12c2 6 16 6 18 0z" fill="#c88a52" stroke="#1a2b4c" stroke-width="1.6" stroke-linejoin="round"/><path d="M5 14c4 1 10 1 14 0" stroke="#8a5a2c" stroke-width="1.2"/><ellipse cx="9.5" cy="10" rx="2.4" ry="3" fill="#e8f6ff" stroke="#1a2b4c" stroke-width="1.4"/><ellipse cx="14.5" cy="9.5" rx="2.4" ry="3" fill="#bfe3ff" stroke="#1a2b4c" stroke-width="1.4"/>'),
  };

  // Knöpfe
  function on(id, fn) { $(id).addEventListener("click", (e) => { SX.init(); SX.S.tap(); fn(e); }); }
  on("btnPlay", () => play(false));
  on("btnCont", () => play(true));
  on("btnUp", () => { renderUpgrades(); show("upgrades", true); });
  on("btnAlbum", () => { renderAlbum(); show("album", true); });
  on("btnBall", openBall);
  on("btnRec", () => { renderRecords(); show("records", true); });
  on("recClose", () => show("records", false));
  on("btnStil", () => { meta.stilSeen = SKINS.filter((x) => reqOf(x).ok).length + BOARDS.filter((b) => b.keto && reqOf(b).ok).length; saveMeta(); renderStil(); show("stil", true); });
  on("stilClose", () => { show("stil", false); renderMenu(); });
  on("dtClose", () => $("detail").classList.remove("on"));
  on("upClose", () => show("upgrades", false));
  on("albClose", () => { show("album", false); renderMenu(); });
  on("buy", buyEgg);
  on("wind", useWind);
  on("undo", doUndo);
  on("nestBtn", buyNest);
  on("autoBtn", () => setAuto(!meta.autoMerge));
  on("speed", () => { G.speed = G.speed === 1 ? 2 : 1; });
  on("pauseBtn", () => setPause(true));
  on("pResume", () => setPause(false));
  on("pMenu", () => { setPause(false); toMenu(); });
  on("pRestart", () => { setPause(false); clearRun(); play(false); });
  on("oAgain", () => play(false));
  on("oUp", () => { toMenu(); renderUpgrades(); show("upgrades", true); });
  on("oMenu", () => toMenu());
  on("evoOk", closeEvo);
  function syncToggles() {
    document.querySelectorAll("[data-set]").forEach((b) => {
      const k = b.dataset.set; b.classList.toggle("off", !meta.set[k]);
    });
  }
  document.querySelectorAll("[data-set]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.set; meta.set[k] = !meta.set[k]; SX.set(k, meta.set[k]); saveMeta(); syncToggles(); SX.init(); SX.S.tap();
  }));
  Object.keys(meta.set).forEach((k) => SX.set(k, meta.set[k]));
  syncToggles();

  document.addEventListener("visibilitychange", () => { if (document.hidden && G && G.mode === "play" && !G.over) setPause(true); });
  window.addEventListener("resize", () => { layout(); if (G) updCoinTarget(); });
  document.addEventListener("gesturestart", (e) => e.preventDefault());
  document.addEventListener("touchmove", (e) => { if (e.target === cv) e.preventDefault(); }, { passive: false });

  applySkins();
  layout();
  toMenu();
  requestAnimationFrame(frame);
  if (HOST) {
    // zurück in die Schüler-App: erst speichern, dann schließt die App das Spiel
    const back = $("ketoBack");
    back.style.display = ""; back.removeAttribute("href"); back.setAttribute("role", "button"); back.setAttribute("tabindex", "0"); back.setAttribute("aria-label", "Zurück zu den Spielen");
    back.lastChild.textContent = "Zurück"; back.style.cursor = "pointer";
    $("menu").classList.add("keto");
    const leave = (e) => { e.preventDefault(); if (G && G.mode === "play" && !G.over) saveRun(); syncNow(true); HOST.schliessen(); };
    back.addEventListener("click", leave);
    back.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") leave(e); });
    // der Stand am Gerät ist neuer als der am Server (zuletzt ohne Netz gespielt): gleich hochladen
    if (HOST.lokalNeuer) syncNow();
    window.addEventListener("pagehide", () => { if (syncT) syncNow(true); });
    document.addEventListener("visibilitychange", () => { if (document.hidden && syncT) syncNow(true); });
  } else if (KETO) {
    ketoBoot();
    // beim Verlassen sofort speichern
    window.addEventListener("pagehide", () => { if (syncT) syncNow(true); });
    document.addEventListener("visibilitychange", () => { if (document.hidden && syncT) syncNow(true); });
  } else if ("serviceWorker" in navigator && !/\/spiele\//.test(location.pathname)) navigator.serviceWorker.register("sw.js").catch(() => {});

  // für Tests
  window.__fw = { get G() { return G; }, get meta() { return meta; }, dropLoot, gearMul, nestWaiting, daily, reqOf, renderStil, applySkins, get keto() { return { state: ketoState, bonus }; }, collect: (d) => collectDrop(d), play, merge, buyEgg, buyNest, setAuto, nestCost, useWind, startWave, cellCenter, toScreen, layout };
})();
