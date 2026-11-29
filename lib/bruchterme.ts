/**
 * **Bruchterme als Rechenweg** (niko, 29.11.2026, Victoria 4. Klasse: „Bruchterme vereinfachen“ fand keine Übungen, nur
 * Ankreuz-Fragen aus der Quiz-Bank). Eigene Aufgaben ohne KI, wie im Schulbuch: kürzen mit Bedingung (Nenner ≠ 0), addieren
 * und subtrahieren mit gemeinsamem Nenner, multiplizieren und dividieren. Jede Zeile des Musterwegs hat denselben Wert wie die
 * Angabe; die App prüft Zeilen und Ergebnis an mehreren Stellen für x (lib/math-check.ts), im Heft liest die KI.
 *
 * Schreibweise wie in den anderen Mathe-Aufgaben: x^2 für x², ein Nenner mit Variable steht in Klammern („3/(4x)“), Minus als „−“.
 */
import type { Difficulty } from "./curriculum";
import { STUFE, gcd, pick, rint, type Rng } from "./schulbuch-zahlen";
import type { TaskDraft } from "./tasks";

export const BRUCHTERME_KUERZEN = "mathe.os.terme.bruchterme-kuerzen";
export const BRUCHTERME_RECHNEN = "mathe.os.terme.bruchterme-rechnen";
const WRITE = "Schreib jeden Rechenschritt in eine eigene Zeile.";

const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

/** k·x^e als Text: „4x“, „6x^2“, „x“, „−x^3“, „5“. */
export function mono(k: number, e: number): string {
  const v = e === 0 ? "" : e === 1 ? "x" : `x^${e}`;
  if (!v) return k < 0 ? `−${-k}` : String(k);
  const z = Math.abs(k) === 1 ? "" : String(Math.abs(k));
  return `${k < 0 ? "−" : ""}${z}${v}`;
}

/** Ein Zähler oder Nenner in Klammern, sobald er mehr als eine Zahl ist („(4x)“, „(x + 3)“), eine Zahl ohne. */
const teil = (t: string) => (/^(−?\d+|x)$/.test(t) ? t : `(${t})`);
const bruch = (z: string, n: string) => (n === "1" ? z : `${teil(z)}/${teil(n)}`);

/** a·x + b als Text: „3x + 2“, „x − 5“, „−2x + 1“, „4“, „3x“. */
function linear(a: number, b: number): string {
  if (a === 0) return b < 0 ? `−${-b}` : String(b);
  // „15 − 8x“ statt „−8x + 15“
  if (a < 0 && b > 0) return `${b} − ${mono(-a, 1)}`;
  const ax = mono(a, 1);
  return b === 0 ? ax : `${ax} ${b < 0 ? "−" : "+"} ${Math.abs(b)}`;
}

type Bau = { prompt: string; start: string; steps: string[]; result: string; bedingung: string; hints: string[]; errors: { answer: string; label: string }[]; time: number };

function aufgabe(skillId: string, difficulty: Difficulty, b: Bau): TaskDraft {
  return {
    type: "rechenweg",
    skillId,
    skillIds: [skillId],
    category: "rechenweg",
    difficulty,
    prompt: `${b.prompt} ${WRITE}`,
    data: { start: b.start },
    answer: { accepted: [b.result], unit: null, form: null, needWay: true },
    solution: `${b.start} = ${b.steps.join(" = ")}\nBedingung: ${b.bedingung}`,
    solutionSteps: b.steps,
    hints: b.hints,
    errorMap: b.errors.filter((e) => e.answer !== b.result),
    estimatedTimeSec: b.time,
  };
}

// ---------- Kürzen ----------

/** (12x^3)/(18x) = (2x^2)/3, Bedingung x ≠ 0. */
function kuerzenMonom(rng: Rng, lv: number): Bau {
  for (;;) {
    const g = pick(rng, lv === 0 ? [2, 3, 4, 5] : [2, 3, 4, 6, 7]);
    const p = rint(rng, 1, lv === 0 ? 4 : 7);
    const q = rint(rng, 2, lv === 0 ? 5 : 9);
    if (gcd(p, q) !== 1) continue;
    const m = rint(rng, 1, lv === 0 ? 3 : 5);
    const n = rint(rng, 1, lv === 0 ? 2 : 4);
    if (m === n) continue;
    const d = m - n;
    const z = mono(p, Math.max(d, 0));
    const nn = mono(q, Math.max(-d, 0));
    const start = bruch(mono(g * p, m), mono(g * q, n));
    const result = bruch(z, nn);
    const zerlegt = bruch(`${g} · ${mono(p, Math.max(d, 0))}${Math.min(m, n) ? ` · ${mono(1, Math.min(m, n))}` : ""}`, `${g} · ${mono(q, Math.max(-d, 0))}${Math.min(m, n) ? ` · ${mono(1, Math.min(m, n))}` : ""}`);
    return {
      prompt: "Kürze den Bruchterm und gib die Bedingung an (Nenner ≠ 0).",
      start,
      steps: [zerlegt, result],
      result,
      bedingung: "x ≠ 0",
      hints: [`Schreib Zahl und Potenz als Faktoren: ${mono(g * p, m)} = ${g} · ${mono(p, Math.max(d, 0))} · ${mono(1, Math.min(m, n))}.`, `Gemeinsam sind ${g} und ${mono(1, Math.min(m, n))}: diese Faktoren kürzt du.`, "Der Nenner darf nicht 0 sein: x ≠ 0."],
      errors: [{ answer: bruch(mono(p, m), mono(q, n)), label: "Nur die Zahlen gekürzt, nicht die Potenzen von x" }],
      time: 120,
    };
  }
}

/** (x^2 − 9)/(2x + 6) = (x − 3)/2 oder (3x + 12)/(x^2 + 4x) = 3/x: zuerst faktorisieren, dann kürzen. */
function kuerzenFaktor(rng: Rng, lv: number): Bau {
  const c = rint(rng, 1, lv >= 4 ? 9 : 6);
  const k = rint(rng, 2, 6);
  const art = rint(rng, 0, lv >= 3 ? 2 : 1);
  if (art === 0) {
    // (x^2 − c^2)/(kx + kc) = (x − c)/k, Bedingung x ≠ −c
    const start = bruch(`x^2 − ${c * c}`, linear(k, k * c));
    const result = bruch(linear(1, -c), String(k));
    return {
      prompt: "Vereinfache den Bruchterm: zuerst faktorisieren, dann kürzen. Gib die Bedingung an (Nenner ≠ 0).",
      start,
      steps: [bruch(`(x + ${c}) · (x − ${c})`, `${k} · (x + ${c})`), result],
      result,
      bedingung: `x ≠ −${c}`,
      hints: [`x^2 − ${c * c} ist eine binomische Formel: (x + ${c}) · (x − ${c}).`, `Im Nenner hebst du ${k} heraus: ${k} · (x + ${c}).`, `Kürzen darfst du nur ganze Faktoren, hier (x + ${c}). Bedingung: x + ${c} ≠ 0, also x ≠ −${c}.`],
      errors: [{ answer: bruch(linear(1, c), String(k)), label: "Den falschen Faktor gekürzt" }],
      time: 180,
    };
  }
  if (art === 1) {
    // (kx + kc)/(x^2 + cx) = k/x, Bedingung x ≠ 0, x ≠ −c
    const start = bruch(linear(k, k * c), `x^2 + ${mono(c, 1)}`);
    const result = bruch(String(k), "x");
    return {
      prompt: "Vereinfache den Bruchterm: zuerst herausheben, dann kürzen. Gib die Bedingung an (Nenner ≠ 0).",
      start,
      steps: [bruch(`${k} · (x + ${c})`, `x · (x + ${c})`), result],
      result,
      bedingung: `x ≠ 0 und x ≠ −${c}`,
      hints: [`Im Zähler hebst du ${k} heraus, im Nenner x.`, `Gemeinsamer Faktor: (x + ${c}).`, `Der Nenner x · (x + ${c}) ist 0 bei x = 0 und bei x = −${c}.`],
      errors: [{ answer: bruch(String(k * c), `${c}x`), label: "Aus einer Summe gekürzt" }],
      time: 180,
    };
  }
  // (x^2 − 2cx + c^2)/(kx − kc) = (x − c)/k, Bedingung x ≠ c
  const start = bruch(`x^2 − ${2 * c}x + ${c * c}`, linear(k, -k * c));
  const result = bruch(linear(1, -c), String(k));
  return {
    prompt: "Vereinfache den Bruchterm: zuerst faktorisieren, dann kürzen. Gib die Bedingung an (Nenner ≠ 0).",
    start,
    steps: [bruch(`(x − ${c})^2`, `${k} · (x − ${c})`), result],
    result,
    bedingung: `x ≠ ${c}`,
    hints: [`Der Zähler ist eine binomische Formel: (x − ${c})^2.`, `Im Nenner hebst du ${k} heraus.`, `Bedingung: x − ${c} ≠ 0, also x ≠ ${c}.`],
    errors: [{ answer: bruch(linear(1, c), String(k)), label: "Vorzeichen in der binomischen Formel verwechselt" }],
    time: 200,
  };
}

// ---------- Rechnen ----------

type Glied = { z: number; k: number; e: number; op: "+" | "−" };

/** 3/(4x) − 5/(6x^2) + 1/(2x): auf den gemeinsamen Nenner erweitern, Zähler zusammenfassen. */
function addieren(rng: Rng, lv: number): Bau {
  for (;;) {
    const n = lv <= 1 ? 2 : 3;
    const glieder: Glied[] = Array.from({ length: n }, (_, i) => ({
      z: rint(rng, 1, lv <= 1 ? 5 : 9),
      k: pick(rng, lv === 0 ? [1, 2, 3] : [1, 2, 3, 4, 6]),
      e: lv === 0 ? 1 : rint(rng, 1, 2),
      op: i === 0 ? "+" : pick(rng, ["+", "−"] as const),
    }));
    if (lv >= 1 && glieder.every((g) => g.e === glieder[0].e)) continue;
    // jeder Bruch schon gekürzt (nicht 4/(4x) oder 6/(2x))
    if (glieder.some((g) => gcd(g.z, g.k) > 1)) continue;
    if (new Set(glieder.map((g) => `${g.k}x${g.e}`)).size < n && lv > 0) continue;
    const L = glieder.reduce((a, g) => lcm(a, g.k), 1);
    const E = Math.max(...glieder.map((g) => g.e));
    // Zähler: Summe von z · (L/k) · x^(E − e), als a·x + b (E ≤ 2, e ≥ 1, also Hochzahl 0 oder 1)
    let a = 0;
    let b = 0;
    const erweitert = glieder.map((g) => {
      const f = g.z * (L / g.k);
      const s = g.op === "−" ? -1 : 1;
      if (E - g.e === 1) a += s * f;
      else b += s * f;
      return { f, h: E - g.e, op: g.op };
    });
    if (a === 0 && b === 0) continue;
    const nenner = mono(L, E);
    const start = glieder.map((g, i) => `${i ? ` ${g.op} ` : ""}${bruch(String(g.z), mono(g.k, g.e))}`).join("");
    const zeile1 = erweitert.map((x, i) => `${i ? ` ${x.op} ` : ""}${bruch(mono(x.f, x.h), nenner)}`).join("");
    const zaehler = linear(a, b);
    const roh = bruch(zaehler, nenner);
    // gemeinsamen Faktor kürzen (nur Zahlen), x nur, wenn der Zähler kein x-freies Glied hat
    const t = gcd(gcd(Math.abs(a), Math.abs(b)), L);
    let result = roh;
    const steps = [zeile1, roh];
    if (b === 0 && E >= 1) {
      const g2 = gcd(Math.abs(a), L);
      result = bruch(mono(a / g2, 0), mono(L / g2, E - 1));
    } else if (t > 1) result = bruch(linear(a / t, b / t), mono(L / t, E));
    if (result !== roh) steps.push(result);
    return {
      prompt: "Fasse zu einem Bruchterm zusammen und gib die Bedingung an (Nenner ≠ 0).",
      start,
      steps,
      result,
      bedingung: "x ≠ 0",
      hints: [`Der gemeinsame Nenner ist ${nenner}: das kleinste Vielfache der Zahlen und die höchste Potenz von x.`, `Erweitere jeden Bruch auf ${nenner}: ${zeile1}`, "Dann die Zähler mit ihren Rechenzeichen zusammenfassen. Bedingung: x ≠ 0."],
      errors: [{ answer: bruch(String(glieder.reduce((s, g) => s + (g.op === "−" ? -g.z : g.z), 0)), mono(glieder.reduce((s, g) => s + g.k, 0), E)), label: "Zähler und Nenner einzeln addiert" }],
      time: lv <= 1 ? 180 : 260,
    };
  }
}

/** (4x)/9 · 3/(2x^2) oder 5/(6x) : 10/(3x^2): Zähler mal Zähler, Nenner mal Nenner (Dividieren: mit dem Kehrwert), dann kürzen. */
function malGeteilt(rng: Rng, lv: number): Bau {
  for (;;) {
    const geteilt = rng() < 0.5;
    const z1 = { k: rint(rng, 1, 9), e: rint(rng, 0, lv >= 2 ? 2 : 1) };
    const n1 = { k: rint(rng, 2, 9), e: rint(rng, 0, 2) };
    const z2 = { k: rint(rng, 1, 9), e: rint(rng, 0, 1) };
    const n2 = { k: rint(rng, 2, 9), e: rint(rng, 0, 2) };
    if (n1.e === 0 && n2.e === 0) continue;
    // jeder Bruch der Angabe schon gekürzt: nicht (x)/(5x), nicht (9x^2)/(7x^2), nicht 6/9
    if ([[z1, n1], [z2, n2]].some(([z, n]) => gcd(z.k, n.k) > 1 || (z.e > 0 && n.e > 0))) continue;
    if (z1.e === 0 && z2.e === 0 && !geteilt) continue;
    // Produkt: (z1 · z2')/(n1 · n2'), beim Teilen ist der zweite Bruch umgedreht
    const b2 = geteilt ? { z: n2, n: z2 } : { z: z2, n: n2 };
    if (geteilt && z2.e === 0 && n1.e === 0) continue;
    const zk = z1.k * b2.z.k;
    const nk = n1.k * b2.n.k;
    const ze = z1.e + b2.z.e;
    const ne = n1.e + b2.n.e;
    const g = gcd(zk, nk);
    const d = ze - ne;
    if (g === 1 && Math.min(ze, ne) === 0) continue;
    const s1 = bruch(mono(z1.k, z1.e), mono(n1.k, n1.e));
    const s2 = bruch(mono(z2.k, z2.e), mono(n2.k, n2.e));
    const start = `${s1} ${geteilt ? ":" : "·"} ${s2}`;
    const kehr = bruch(mono(b2.z.k, b2.z.e), mono(b2.n.k, b2.n.e));
    const produkt = bruch(`${mono(z1.k, z1.e)} · ${mono(b2.z.k, b2.z.e)}`, `${mono(n1.k, n1.e)} · ${mono(b2.n.k, b2.n.e)}`);
    const roh = bruch(mono(zk, ze), mono(nk, ne));
    const result = bruch(mono(zk / g, Math.max(d, 0)), mono(nk / g, Math.max(-d, 0)));
    const steps = [...(geteilt ? [`${s1} · ${kehr}`] : []), produkt, roh, ...(result !== roh ? [result] : [])];
    const nullstellen = [n1.e, n2.e, ...(geteilt ? [z2.e] : [])].some((e) => e > 0);
    return {
      prompt: `${geteilt ? "Dividiere" : "Multipliziere"} und kürze so weit wie möglich. Gib die Bedingung an (Nenner ≠ 0).`,
      start,
      steps,
      result,
      bedingung: nullstellen ? "x ≠ 0" : "keine",
      hints: geteilt
        ? [`Durch einen Bruch dividierst du, indem du mit seinem Kehrwert multiplizierst: ${s1} · ${kehr}.`, "Dann Zähler mal Zähler und Nenner mal Nenner.", "Kürze Zahlen und Potenzen von x. Bedingung: x ≠ 0."]
        : ["Zähler mal Zähler, Nenner mal Nenner.", `Dann kürzen: ${roh} hat den gemeinsamen Faktor ${g > 1 ? g : ""}${g > 1 && Math.min(ze, ne) ? " · " : ""}${Math.min(ze, ne) ? mono(1, Math.min(ze, ne)) : ""}.`, "Bedingung: kein Nenner darf 0 werden."],
      errors: geteilt ? [{ answer: bruch(mono(z1.k * z2.k, z1.e + z2.e), mono(n1.k * n2.k, n1.e + n2.e)), label: "Multipliziert statt mit dem Kehrwert" }] : [],
      time: 180,
    };
  }
}

/** Eine Rechenweg-Aufgabe zu den Bruchtermen, oder null für eine andere Fähigkeit. */
export function bruchtermAufgabe(skillId: string, difficulty: Difficulty, rng: Rng = Math.random): TaskDraft | null {
  const lv = STUFE[difficulty];
  if (skillId === BRUCHTERME_KUERZEN || skillId.startsWith(`${BRUCHTERME_KUERZEN}.`)) return aufgabe(skillId, difficulty, lv <= 1 && rng() < 0.6 ? kuerzenMonom(rng, lv) : kuerzenFaktor(rng, lv));
  if (skillId === BRUCHTERME_RECHNEN || skillId.startsWith(`${BRUCHTERME_RECHNEN}.`)) return aufgabe(skillId, difficulty, rng() < 0.55 ? addieren(rng, lv) : malGeteilt(rng, lv));
  return null;
}
