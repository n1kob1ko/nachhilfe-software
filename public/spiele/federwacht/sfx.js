/* Federwacht – Töne (Web Audio, alles synthetisch) und Vibration */
(function () {
  "use strict";
  let ac = null, master = null, sfxGain = null, musGain = null;
  const st = { sound: true, music: true };
  const last = {};

  function init() {
    if (ac) { if (ac.state === "suspended") ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
    sfxGain = ac.createGain(); sfxGain.gain.value = st.sound ? 0.7 : 0; sfxGain.connect(comp);
    musGain = ac.createGain(); musGain.gain.value = st.music ? 0.22 : 0; musGain.connect(comp);
    // iOS: stummen Puffer abspielen, um Audio freizuschalten
    const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0);
    startMusic();
  }
  function throttle(name, ms) {
    const n = performance.now();
    if (last[name] && n - last[name] < ms) return true;
    last[name] = n; return false;
  }
  function tone(o) {
    if (!ac || (!st.sound && o.bus !== musGain)) return;
    const t0 = ac.currentTime + (o.delay || 0);
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.d);
    const v = o.v == null ? 0.3 : o.v;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (o.a || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.d);
    let node = osc;
    if (o.lp) { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.lp; osc.connect(f); node = f; }
    node.connect(g); g.connect(o.bus || sfxGain);
    osc.start(t0); osc.stop(t0 + o.d + 0.05);
  }
  let noiseBuf = null;
  function noise(o) {
    if (!ac || (!st.sound && o.bus !== musGain)) return;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 1, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = ac.currentTime + (o.delay || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = o.ft || "bandpass"; f.frequency.setValueAtTime(o.f, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.d);
    f.Q.value = o.q || 1;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t0 + (o.a || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.d);
    s.connect(f); f.connect(g); g.connect(o.bus || sfxGain); s.start(t0); s.stop(t0 + o.d + 0.05);
  }

  const S = {
    shoot(tier) {
      if (throttle("shoot", 55)) return;
      const f = 700 + tier * 60 + Math.random() * 80;
      if (tier >= 9) { noise({ f: 2500, f2: 600, d: 0.12, v: 0.12, q: 2 }); return; }
      tone({ f, f2: f * 0.55, d: 0.09, v: 0.07, type: "triangle" });
    },
    hit(big) {
      if (throttle("hit", 40)) return;
      noise({ f: big ? 900 : 1800, d: big ? 0.12 : 0.06, v: big ? 0.18 : 0.08, q: 1.5 });
      if (big) tone({ f: 160, f2: 70, d: 0.18, v: 0.25, type: "sine" });
    },
    pop() {
      if (throttle("pop", 30)) return;
      tone({ f: 420, f2: 180, d: 0.12, v: 0.18, type: "sine" });
      noise({ f: 3000, d: 0.05, v: 0.06 });
    },
    coin() {
      if (throttle("coin", 45)) return;
      const f = 1320 + Math.random() * 120;
      tone({ f, d: 0.08, v: 0.09, type: "square", lp: 4000 });
      tone({ f: f * 1.5, d: 0.16, v: 0.08, type: "square", lp: 4000, delay: 0.06 });
    },
    buy() {
      tone({ f: 520, f2: 780, d: 0.12, v: 0.2, type: "triangle" });
      tone({ f: 1040, d: 0.12, v: 0.1, type: "sine", delay: 0.08 });
    },
    hatch() {
      noise({ f: 4000, d: 0.08, v: 0.15, q: 3 });
      tone({ f: 880, f2: 1320, d: 0.15, v: 0.15, type: "sine", delay: 0.04 });
      tone({ f: 1760, d: 0.1, v: 0.07, type: "sine", delay: 0.12 });
    },
    pick() { tone({ f: 600, f2: 900, d: 0.07, v: 0.1, type: "sine" }); },
    drop() { tone({ f: 500, f2: 300, d: 0.08, v: 0.12, type: "sine" }); },
    merge(tier) {
      const base = 392 * Math.pow(1.06, tier * 2);
      [0, 4, 7, 12].forEach((s, i) => tone({ f: base * Math.pow(2, s / 12), d: 0.22, v: 0.16, type: "triangle", delay: i * 0.06 }));
      noise({ f: 6000, f2: 2000, d: 0.35, v: 0.08, q: 0.7, delay: 0.1 });
      tone({ f: base / 2, d: 0.35, v: 0.2, type: "sine" });
    },
    unlock() {
      [0, 4, 7, 11, 14].forEach((s, i) => tone({ f: 523 * Math.pow(2, s / 12), d: 0.4, v: 0.13, type: "triangle", delay: i * 0.09 }));
    },
    wave(boss) {
      if (boss) {
        tone({ f: 110, d: 0.9, v: 0.25, type: "sawtooth", lp: 600 });
        tone({ f: 165, d: 0.9, v: 0.18, type: "sawtooth", lp: 700, delay: 0.05 });
        tone({ f: 98, d: 1.0, v: 0.2, type: "sawtooth", lp: 500, delay: 0.5 });
      } else {
        tone({ f: 392, d: 0.25, v: 0.12, type: "triangle" });
        tone({ f: 523, d: 0.35, v: 0.12, type: "triangle", delay: 0.12 });
      }
    },
    clear() {
      [0, 4, 7, 12].forEach((s, i) => tone({ f: 659 * Math.pow(2, s / 12), d: 0.25, v: 0.1, type: "sine", delay: i * 0.07 }));
    },
    leak() {
      tone({ f: 220, f2: 110, d: 0.3, v: 0.25, type: "square", lp: 900 });
    },
    wind() { noise({ f: 300, f2: 2400, d: 0.9, v: 0.3, q: 0.8, a: 0.15 }); },
    error() { tone({ f: 200, d: 0.12, v: 0.15, type: "square", lp: 800 }); },
    over() {
      [0, -3, -7, -12].forEach((s, i) => tone({ f: 392 * Math.pow(2, s / 12), d: 0.4, v: 0.14, type: "triangle", delay: i * 0.18 }));
    },
    tapPitch(f) { if (throttle("tp", 35)) return; tone({ f: Math.max(500, f), d: 0.06, v: 0.06, type: "sine" }); },
    tap() { tone({ f: 900, d: 0.04, v: 0.06, type: "sine" }); },
  };

  // ---------- leise Hintergrundmusik ----------
  // Jedes Gebiet hat eigene Tonart, Tempo und Klangfarbe, bei Boss-Wellen wird es schneller und bekommt Trommeln
  let musT = 0, step = 0, musTimer = null, theme = "forest", boss = false;
  const THEMES = {
    forest: { root: 261.63, beat: 0.42, pad: "triangle", lead: "sine", prog: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], mel: [12, 14, 16, 19, 16, 14, 12, 9, 11, 12, 14, 11, 7, 9, 11, 14], p: 0.55 },
    beach: { root: 349.23, beat: 0.36, pad: "triangle", lead: "triangle", prog: [[0, 4, 7], [5, 9, 12], [-3, 0, 4], [-5, -1, 2]], mel: [7, 9, 12, 9, 14, 12, 9, 7, 4, 7, 9, 7, 12, 14, 16, 14], p: 0.7, swing: true },
    snow: { root: 220.0, beat: 0.5, pad: "sine", lead: "sine", prog: [[0, 3, 7], [-4, 0, 3], [-7, -4, 0], [-2, 2, 5]], mel: [15, 19, 22, 19, 24, 22, 19, 15, 14, 15, 19, 17, 15, 12, 14, 15], p: 0.45, hi: true },
    sky: { root: 293.66, beat: 0.44, pad: "sine", lead: "triangle", prog: [[0, 4, 7], [2, 6, 9], [-3, 0, 4], [-5, -1, 2]], mel: [12, 16, 18, 19, 18, 16, 14, 12, 11, 14, 16, 18, 19, 21, 19, 16], p: 0.5 },
  };
  const BOSSPROG = [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 2]];
  function startMusic() {
    if (musTimer) return;
    musT = ac.currentTime + 0.2;
    musTimer = setInterval(sched, 100);
  }
  function sched() {
    if (!ac || document.hidden) return;
    const M = THEMES[theme] || THEMES.forest;
    const beat = M.beat * (boss ? 0.72 : 1);
    while (musT < ac.currentTime + 0.5) {
      if (st.music) {
        const prog = boss ? BOSSPROG : M.prog;
        const bar = Math.floor(step / 8) % 4, chord = prog[bar];
        const root = M.root, dl = musT - ac.currentTime + (M.swing && step % 2 ? beat * 0.18 : 0);
        if (step % 8 === 0) chord.forEach((s) => tone({ f: root * Math.pow(2, s / 12) / 2, d: beat * 7.5, v: 0.05, type: M.pad, a: 0.3, bus: musGain, delay: dl, lp: 1200 }));
        if (step % 2 === 0) tone({ f: root * Math.pow(2, chord[0] / 12) / 4, d: beat * 1.6, v: 0.08, type: "sine", bus: musGain, delay: dl });
        if (Math.random() < (boss ? 0.75 : M.p)) {
          const n = M.mel[(step + bar * 3) % M.mel.length] + (boss ? -12 + (chord[1] - chord[0] === 3 ? 0 : 0) : 0);
          tone({ f: root * Math.pow(2, n / 12) * (M.hi && !boss ? 1 : 1), d: beat * (M.swing ? 0.6 : 0.9), v: 0.035, type: boss ? "square" : M.lead, bus: musGain, delay: dl, lp: boss ? 1800 : 0 });
          if (M.hi && !boss && step % 4 === 2) tone({ f: root * Math.pow(2, (n + 12) / 12), d: beat * 1.2, v: 0.018, type: "sine", bus: musGain, delay: dl + beat * 0.5 });
        }
        if (boss) {
          if (step % 4 === 0) tone({ f: 110, f2: 45, d: 0.22, v: 0.22, type: "sine", bus: musGain, delay: dl });
          if (step % 4 === 2) noise({ f: 2200, d: 0.12, v: 0.09, bus: musGain, delay: dl });
          if (step % 2 === 1) noise({ f: 7000, d: 0.04, v: 0.035, ft: "highpass", bus: musGain, delay: dl });
        } else if (M.swing && step % 4 === 2) noise({ f: 5000, d: 0.05, v: 0.03, ft: "highpass", bus: musGain, delay: dl });
      }
      musT += beat; step++;
    }
  }
  function setTheme(t, b) { if (THEMES[t]) theme = t; boss = !!b; }

  // ---------- Vibration ----------
  // Android: navigator.vibrate. iPhone (Safari 18+): Umschalter-Trick für ein haptisches Ticken.
  let hapLabel = null;
  function haptic(kind) {
    if (!st.haptic) return;
    if (navigator.vibrate) { navigator.vibrate(kind === "big" ? [18, 30, 18] : 10); return; }
    try {
      if (!hapLabel) {
        hapLabel = document.createElement("label");
        const inp = document.createElement("input"); inp.type = "checkbox"; inp.setAttribute("switch", "");
        hapLabel.appendChild(inp); hapLabel.style.cssText = "position:fixed;left:-99px;top:-99px;opacity:0;pointer-events:none";
        document.body.appendChild(hapLabel);
      }
      hapLabel.click();
      if (kind === "big") setTimeout(() => hapLabel.click(), 90);
    } catch (e) { /* egal */ }
  }

  st.haptic = true;
  window.Sfx = {
    init, S, haptic,
    get state() { return st; },
    theme: setTheme,
    set(k, v) {
      st[k] = v;
      if (!ac) return;
      if (k === "sound") sfxGain.gain.value = v ? 0.7 : 0;
      if (k === "music") musGain.gain.value = v ? 0.22 : 0;
    },
  };
})();
