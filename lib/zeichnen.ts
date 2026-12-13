/**
 * **Funktion zeichnen und erkennen** (niko, 12.12.2026, mitten in einer Einheit zu quadratischen Gleichungen: „er bekommt eine
 * funktion und dann muss er die zeichnen und erklären ob es eine parabel ist oder eine hyperbel“).
 *
 * Eine Aufgabe trägt in `data.zeichnen` die Funktion, die x-Werte der Wertetabelle und den Ausschnitt des Koordinatensystems.
 * Daraus entsteht überall dasselbe:
 * - **im Heft am Tablet** (lib/heft.ts) eine Vorlage unter der Angabe: die Wertetabelle mit leeren y-Feldern, ein leeres
 *   Koordinatensystem und zwei Zeilen für „Der Graph ist eine …“ und die Begründung. Geschrieben und gezeichnet wird mit dem Stift.
 * - **beim Prüfen** liest die KI wie bei jedem Heft Tabelle, Kurvenname und Begründung; den gezeichneten Graphen **misst die App
 *   selbst nach** (`pruefeGraph`), aus den gespeicherten Strichen, ohne KI: liegt der Strich auf der Kurve, ist die ganze Kurve da?
 * - **zum Tippen** (ohne Stift, am Laptop, zu Hause) ist dieselbe Aufgabe ein Lückentext: die y-Werte und der Name der Kurve.
 *
 * Nur Rechnen und Typen, keine Datenbank und kein Browser: so läuft es am Server, am Tablet und im Test gleich.
 */
import type { Difficulty } from "./curriculum";
import type { TaskDraft } from "./tasks";

export const ZEICHNEN_SKILL = "mathe.os.funktionen.zeichnen";
/** Die Fähigkeit selbst oder eine ihrer Teilfähigkeiten. */
export const istZeichnenSkill = (id: string | null | undefined) => Boolean(id && (id === ZEICHNEN_SKILL || id.startsWith(`${ZEICHNEN_SKILL}.`)));

export type Funktion =
  /** f(x) = k · x + d */
  | { art: "gerade"; k: number; d: number }
  /** f(x) = a · x² + b · x + c; `scheitel`: so steht der Term da, als a · (x − xs)² + ys (wie im Schulheft) */
  | { art: "parabel"; a: number; b: number; c: number; scheitel?: boolean }
  /** f(x) = a / x + c */
  | { art: "hyperbel"; a: number; c: number }
  /** f(x) = a · √(x − u) + v: beginnt im Punkt (u | v) */
  | { art: "wurzel"; a: number; u: number; v: number };
export type KurvenArt = Funktion["art"];

export type Zeichnen = {
  f: Funktion;
  /** die x-Werte der Wertetabelle, aufsteigend */
  xs: number[];
  /** der sichtbare Ausschnitt in Einheiten (ganze Zahlen, 0 liegt darin) */
  x: [number, number];
  y: [number, number];
};

export const KURVE: Record<KurvenArt, string> = { gerade: "Gerade", parabel: "Parabel", hyperbel: "Hyperbel", wurzel: "Wurzelfunktion" };
const ARTEN: KurvenArt[] = ["gerade", "parabel", "hyperbel", "wurzel"];
/** Was als Name der Kurve zählt (im Lückentext). */
const NAMEN: Record<KurvenArt, string[]> = {
  gerade: ["Gerade", "eine Gerade", "lineare Funktion"],
  parabel: ["Parabel", "eine Parabel", "quadratische Funktion"],
  hyperbel: ["Hyperbel", "eine Hyperbel"],
  wurzel: ["Wurzelfunktion", "eine Wurzelfunktion", "Wurzel", "Wurzelkurve", "halbe Parabel", "liegende halbe Parabel"],
};

const endlich = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const rund = (n: number) => Math.round(n * 1e6) / 1e6;

/** Eine Zahl, wie sie in Österreich geschrieben wird: Komma, echtes Minus. */
export function zahl(n: number): string {
  const r = rund(n);
  return (r < 0 ? "−" : "") + String(Math.abs(r)).replace(".", ",");
}

/** Nur was hier steht, wird gespeichert und gezeichnet; alles andere ergibt null. */
export function leseZeichnen(raw: unknown): Zeichnen | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { f?: Record<string, unknown>; xs?: unknown; x?: unknown; y?: unknown };
  const f = r.f;
  if (!f || typeof f !== "object") return null;
  let fn: Funktion | null = null;
  if (f.art === "gerade" && endlich(f.k) && endlich(f.d) && f.k !== 0) fn = { art: "gerade", k: f.k, d: f.d };
  if (f.art === "parabel" && endlich(f.a) && endlich(f.b) && endlich(f.c) && f.a !== 0) fn = { art: "parabel", a: f.a, b: f.b, c: f.c, ...(f.scheitel === true ? { scheitel: true } : {}) };
  if (f.art === "wurzel" && endlich(f.a) && endlich(f.u) && endlich(f.v) && f.a !== 0) fn = { art: "wurzel", a: f.a, u: f.u, v: f.v };
  if (f.art === "hyperbel" && endlich(f.a) && endlich(f.c) && f.a !== 0) fn = { art: "hyperbel", a: f.a, c: f.c };
  const bereich = (b: unknown): [number, number] | null =>
    Array.isArray(b) && b.length === 2 && Number.isInteger(b[0]) && Number.isInteger(b[1]) && b[0] < 0 && b[1] > 0 && b[1] - b[0] <= 16 ? [b[0], b[1]] : null;
  const x = bereich(r.x);
  const y = bereich(r.y);
  const xs = Array.isArray(r.xs) ? r.xs.filter(endlich) : [];
  if (!fn || !x || !y || xs.length < 3 || xs.length > 9 || xs.length !== (r.xs as unknown[]).length) return null;
  if (xs.some((v, i) => (i > 0 && v <= xs[i - 1]) || v < x[0] || v > x[1])) return null;
  return { f: fn, xs: [...xs], x, y };
}

/**
 * Die Zeichen-Angabe einer Aufgabe, wenn sie noch zu ihrem Text passt: wer im Editor den Term in der Angabe ändert, bekommt
 * keine Vorlage und keine Messung zu einer anderen Funktion (die Aufgabe ist dann ein gewöhnlicher Lückentext).
 */
export function zeichnenDer(t: { prompt: string; data: { zeichnen?: unknown } } | null | undefined): Zeichnen | null {
  const z = t ? leseZeichnen(t.data.zeichnen) : null;
  return z && t!.prompt.includes(`f(x) = ${termText(z.f)}`) ? z : null;
}

/** f(x); null, wo die Funktion keinen Wert hat (Hyperbel bei x = 0). */
export function fWert(f: Funktion, x: number): number | null {
  if (f.art === "gerade") return rund(f.k * x + f.d);
  if (f.art === "parabel") return rund(f.a * x * x + f.b * x + f.c);
  if (f.art === "wurzel") return x < f.u ? null : rund(f.a * Math.sqrt(x - f.u) + f.v);
  return x === 0 ? null : rund(f.a / x + f.c);
}

/** Ein Glied eines Terms mit Vorzeichen: „−x²“ als erstes, „ + 2x“ oder „ − 4“ danach. */
function glied(wert: number, name: string, erstes: boolean): string {
  if (wert === 0) return "";
  const betrag = Math.abs(wert);
  const kern = name ? (betrag === 1 ? name : `${zahl(betrag)}${name}`) : zahl(betrag);
  return erstes ? (wert < 0 ? `−${kern}` : kern) : `${wert < 0 ? " − " : " + "}${kern}`;
}

/** Der Term, wie er im Heft steht: „x² − 4“, „−x² + 2x + 3“, „4/x“, „2x − 1“. */
export function termText(f: Funktion): string {
  if (f.art === "gerade") return glied(f.k, "x", true) + glied(f.d, "", false);
  if (f.art === "parabel" && f.scheitel) {
    const { xs, ys } = scheitelVon(f);
    const faktor = f.a === 1 ? "" : f.a === -1 ? "−" : `${zahl(f.a)} · `;
    const klammer = xs === 0 ? "x²" : `(x ${xs > 0 ? "−" : "+"} ${zahl(Math.abs(xs))})²`;
    return faktor + klammer + glied(ys, "", false);
  }
  if (f.art === "parabel") return glied(f.a, "x²", true) + glied(f.b, "x", false) + glied(f.c, "", false);
  if (f.art === "wurzel") {
    const faktor = f.a === 1 ? "" : f.a === -1 ? "−" : `${zahl(f.a)} · `;
    const innen = f.u === 0 ? "x" : `x ${f.u > 0 ? "−" : "+"} ${zahl(Math.abs(f.u))}`;
    return `${faktor}√(${innen})` + glied(f.v, "", false);
  }
  return `${f.a < 0 ? "−" : ""}${zahl(Math.abs(f.a))}/x` + glied(f.c, "", false);
}

/** Der Scheitel einer Parabel: xs = −b/(2a), ys = f(xs). */
export function scheitelVon(f: { a: number; b: number; c: number }): { xs: number; ys: number } {
  const xs = rund(-f.b / (2 * f.a));
  return { xs, ys: rund(f.a * xs * xs + f.b * xs + f.c) };
}

/** Die Parabel in allgemeiner Form (auch wenn sie in Scheitelform dasteht). */
export const allgemeineForm = (f: { a: number; b: number; c: number }) => termText({ art: "parabel", a: f.a, b: f.b, c: f.c });

/** Die Nullstelle einer Wurzelfunktion: a · √(x − u) + v = 0; null, wenn es keine gibt. */
export function wurzelNullstelle(f: { a: number; u: number; v: number }): number | null {
  const w = -f.v / f.a;
  return w < 0 ? null : rund(f.u + w * w);
}

/** Woran man die Kurve am Term erkennt. */
export function begruendung(f: Funktion): string {
  if (f.art === "gerade") return "x kommt nur ohne Hochzahl vor (lineare Funktion).";
  if (f.art === "parabel") return "x kommt zum Quadrat vor (x²): das ist eine quadratische Funktion.";
  if (f.art === "wurzel") return `x steht unter der Wurzel. Unter der Wurzel darf nichts Negatives stehen, darum gibt es erst ab x = ${zahl(f.u)} Werte.`;
  return "x steht im Nenner. Für x = 0 gibt es keinen Wert, darum hat der Graph zwei getrennte Äste.";
}

/** Wie die Kurve liegt, in einem Satz (für die Lösung). */
export function verlauf(f: Funktion): string {
  if (f.art === "gerade") return `Die Gerade ${f.k > 0 ? "steigt" : "fällt"} und schneidet die y-Achse bei ${zahl(f.d)}.`;
  if (f.art === "parabel") {
    const { xs, ys } = scheitelVon(f);
    return `Die Parabel ist nach ${f.a > 0 ? "oben" : "unten"} offen, ihr Scheitel ist S(${zahl(xs)} | ${zahl(ys)}).`;
  }
  if (f.art === "wurzel") return `Der Graph beginnt im Punkt (${zahl(f.u)} | ${zahl(f.v)}) und ${f.a > 0 ? "steigt" : "fällt"} dann immer langsamer.`;
  const wo = f.a > 0 ? "rechts oben und links unten" : "links oben und rechts unten";
  return `Die Äste liegen ${wo}. Sie kommen der y-Achse und der ${f.c === 0 ? "x-Achse" : `Geraden y = ${zahl(f.c)}`} immer näher, berühren sie aber nie.`;
}

/** Die Wertetabelle als Paare (x, f(x)). */
export const tabelle = (z: Zeichnen): { x: number; y: number | null }[] => z.xs.map((x) => ({ x, y: fWert(z.f, x) }));

/** Die Angabe im Heft: dort stehen Tabelle und Koordinatensystem als Vorlage darunter. */
export function heftAngabe(z: Zeichnen): string {
  return [
    `Gegeben ist die Funktion f(x) = ${termText(z.f)}.`,
    "a) Fülle die Wertetabelle aus.",
    "b) Zeichne die Punkte ein und verbinde sie zum Graphen.",
    `c) ${FRAGE_ART} Schreib es auf und begründe mit dem Term.`,
    ...zusatzFragen(z.f).map((q, i) => `${String.fromCharCode(100 + i)}) ${q.frage}`),
  ].join("\n");
}

export const FRAGE_ART = "Gerade, Parabel, Hyperbel oder Wurzelfunktion?";

/**
 * Was je nach Funktion noch gefragt ist, mit der Zeile, die im Heft dafür steht: bei der Parabel der Scheitel (aus der Scheitelform
 * abgelesen oder mit −b/(2a) berechnet) und, in Scheitelform, die allgemeine Form; bei der Wurzelfunktion Anfangspunkt und Nullstelle.
 */
export function zusatzFragen(f: Funktion): { frage: string; zeile: string; loesung: string }[] {
  if (f.art === "parabel") {
    const { xs, ys } = scheitelVon(f);
    const s = { frage: f.scheitel ? "Lies den Scheitel S aus der Scheitelform ab." : "Berechne den Scheitel S (xs = −b/(2a)).", zeile: "Scheitel: S =", loesung: `(${zahl(xs)} | ${zahl(ys)})` };
    return f.scheitel ? [s, { frage: "Rechne die Scheitelform in die allgemeine Form f(x) = ax² + bx + c um.", zeile: "Allgemeine Form: f(x) =", loesung: allgemeineForm(f) }] : [s];
  }
  if (f.art === "wurzel") {
    const n = wurzelNullstelle(f);
    return [
      { frage: "In welchem Punkt beginnt der Graph?", zeile: "Anfangspunkt:", loesung: `(${zahl(f.u)} | ${zahl(f.v)})` },
      { frage: "Berechne die Nullstelle (f(x) = 0).", zeile: "Nullstelle: x =", loesung: n === null ? "keine" : zahl(n) },
    ];
  }
  return [];
}

/** Die Lösung in Worten: Tabelle, Kurve, Begründung, Verlauf. */
export function loesungText(z: Zeichnen): string {
  const werte = tabelle(z).map((p) => `f(${zahl(p.x)}) = ${p.y === null ? "nicht definiert" : zahl(p.y)}`);
  return [`Wertetabelle: ${werte.join("; ")}`, `Der Graph ist eine ${KURVE[z.f.art]}: ${begruendung(z.f)}`, verlauf(z.f), ...zusatzFragen(z.f).map((q) => `${q.zeile} ${q.loesung}`)].join("\n");
}

/**
 * Was die KI beim Lesen eines Hefts zusätzlich erfährt: den Graphen misst die App aus den Strichen nach, die KI bewertet nur, was
 * geschrieben ist. So entscheidet nie ein Blick auf ein Bild darüber, ob eine Kurve „ungefähr passt“.
 */
export const KI_HINWEIS_HEFT =
  "Hinweis zum Bewerten: Den gezeichneten Graphen misst die App selbst nach, bewerte ihn nicht. Bewerte nur, was geschrieben ist: die y-Werte der Wertetabelle, den Namen der Kurve mit Begründung und die übrigen Zeilen (Scheitel, allgemeine Form, Anfangspunkt, Nullstelle), soweit gefragt. Richtig: alles davon stimmt. Teilweise: nur ein Teil stimmt. Gib als Antwort die gelesenen y-Werte und die gelesenen Zeilen an.";

// ---------- Vorlage im Heft ----------

/** Breite einer Heftseite (lib/heft.ts HEFT_BREITE) und ein Kästchen; eine Einheit im Koordinatensystem sind zwei Kästchen. */
const BREITE = 1000;
const K = 25;
const E = 2 * K;

export type VorlageTeil =
  | { art: "linie"; x1: number; y1: number; x2: number; y2: number; ton: "gitter" | "achse" | "rahmen" | "schreib" }
  | { art: "pfeil"; x: number; y: number; nach: "rechts" | "oben" }
  | { art: "text"; x: number; y: number; text: string; anker: "start" | "middle" | "end"; groesse: number; kursiv?: boolean; ton?: "zahl" };

export type Vorlage = {
  hoehe: number;
  teile: VorlageTeil[];
  /** Wo das Koordinatensystem liegt: der Punkt (x[0] | y[1]) ist links oben, `einheit` Heft-Einheiten je 1. */
  system: { links: number; oben: number; einheit: number; x: [number, number]; y: [number, number] };
};

const TABELLE_OBEN = K;
const ZEILE = 3 * K;
const KOPF_SPALTE = 4 * K;

/**
 * Die Vorlage unter der Angabe, in Heft-Einheiten, auf dem Kästchenraster des Hefts: oben die Wertetabelle (x vorgegeben, die
 * Zeile f(x) leer), darunter das Koordinatensystem (jede Einheit zwei Kästchen), rechts daneben bleibt kariertes Papier für
 * Nebenrechnungen, unten zwei Schreibzeilen. Enthält nichts von der Lösung.
 */
export function vorlage(z: Zeichnen): Vorlage {
  const teile: VorlageTeil[] = [];
  const linie = (x1: number, y1: number, x2: number, y2: number, ton: "gitter" | "achse" | "rahmen" | "schreib") => teile.push({ art: "linie", x1, y1, x2, y2, ton });
  // Wertetabelle
  const n = z.xs.length;
  const spalte = Math.max(3 * K, Math.min(4 * K, Math.floor((BREITE - 2 * K - KOPF_SPALTE) / n / K) * K));
  const tl = K;
  const tr = tl + KOPF_SPALTE + n * spalte;
  for (let r = 0; r <= 2; r++) linie(tl, TABELLE_OBEN + r * ZEILE, tr, TABELLE_OBEN + r * ZEILE, "rahmen");
  linie(tl, TABELLE_OBEN, tl, TABELLE_OBEN + 2 * ZEILE, "rahmen");
  for (let i = 0; i <= n; i++) linie(tl + KOPF_SPALTE + i * spalte, TABELLE_OBEN, tl + KOPF_SPALTE + i * spalte, TABELLE_OBEN + 2 * ZEILE, "rahmen");
  teile.push({ art: "text", x: tl + KOPF_SPALTE / 2, y: TABELLE_OBEN + ZEILE / 2 + 10, text: "x", anker: "middle", groesse: 30, kursiv: true });
  teile.push({ art: "text", x: tl + KOPF_SPALTE / 2, y: TABELLE_OBEN + ZEILE * 1.5 + 10, text: "f(x)", anker: "middle", groesse: 30, kursiv: true });
  z.xs.forEach((x, i) => teile.push({ art: "text", x: tl + KOPF_SPALTE + (i + 0.5) * spalte, y: TABELLE_OBEN + ZEILE / 2 + 10, text: zahl(x), anker: "middle", groesse: 30 }));

  // Koordinatensystem
  const oben = TABELLE_OBEN + 2 * ZEILE + 2 * K;
  const { py } = system(teile, z, 2 * K, oben);
  const [y0] = z.y;

  // Schreibzeilen: die Art der Kurve, die Begründung, dann was je nach Funktion noch gefragt ist
  const zeilen = ["Art der Funktion:", "Begründung:", ...zusatzFragen(z.f).map((q) => q.zeile)];
  let zy = py(y0) + 2 * K;
  for (const text of zeilen) {
    zy += 3 * K;
    teile.push({ art: "text", x: K, y: zy - 6, text, anker: "start", groesse: 26 });
    linie(K + Math.ceil(([...text].length * 26 * 0.56 + 20) / K) * K, zy, BREITE - K, zy, "schreib");
  }
  const hoehe = Math.ceil((zy + 2 * K) / K) * K;
  return { hoehe, teile, system: { links: 2 * K, oben, einheit: E, x: z.x, y: z.y } };
}

/** Das Koordinatensystem (Gitter, Achsen mit Pfeilen, Beschriftung) mit der Ecke (x[0] | y[1]) bei (links | oben). */
function system(teile: VorlageTeil[], z: Zeichnen, links: number, oben: number) {
  const linie = (x1: number, y1: number, x2: number, y2: number, ton: "gitter" | "achse" | "rahmen" | "schreib") => teile.push({ art: "linie", x1, y1, x2, y2, ton });
  const [x0, x1] = z.x;
  const [y0, y1] = z.y;
  const px = (x: number) => links + (x - x0) * E;
  const py = (y: number) => oben + (y1 - y) * E;
  for (let x = x0; x <= x1; x++) if (x !== 0) linie(px(x), py(y0), px(x), py(y1), "gitter");
  for (let y = y0; y <= y1; y++) if (y !== 0) linie(px(x0), py(y), px(x1), py(y), "gitter");
  linie(px(x0), py(0), px(x1) + 18, py(0), "achse");
  linie(px(0), py(y0), px(0), py(y1) - 18, "achse");
  teile.push({ art: "pfeil", x: px(x1) + 18, y: py(0), nach: "rechts" });
  teile.push({ art: "pfeil", x: px(0), y: py(y1) - 18, nach: "oben" });
  teile.push({ art: "text", x: px(x1) + 16, y: py(0) + 30, text: "x", anker: "middle", groesse: 24, kursiv: true });
  // rechts von der Achse, damit es nicht in der obersten Zahl steht
  teile.push({ art: "text", x: px(0) + 14, y: py(y1) - 4, text: "y", anker: "start", groesse: 24, kursiv: true });
  for (let x = x0; x <= x1; x++) if (x !== 0) teile.push({ art: "text", x: px(x), y: py(0) + 21, text: zahl(x), anker: "middle", groesse: 17, ton: "zahl" });
  for (let y = y0; y <= y1; y++) if (y !== 0) teile.push({ art: "text", x: px(0) - 7, y: py(y) + 6, text: zahl(y), anker: "end", groesse: 17, ton: "zahl" });
  teile.push({ art: "text", x: px(0) - 7, y: py(0) + 21, text: "0", anker: "end", groesse: 17, ton: "zahl" });
  return { px, py };
}

/**
 * Nur das Koordinatensystem, ohne Tabelle und Schreibzeilen: zum Üben in der Schüler-App (components/lernen/graphen), wo Tabelle
 * und Antworten Eingabefelder sind. `breite` ist so breit wie das System mit Rand, nicht die Heftseite.
 */
export function systemVorlage(z: Zeichnen): Vorlage & { breite: number } {
  const teile: VorlageTeil[] = [];
  const links = 2 * K;
  const oben = 2 * K;
  system(teile, z, links, oben);
  return { breite: links + (z.x[1] - z.x[0]) * E + 2 * K, hoehe: oben + (z.y[1] - z.y[0]) * E + 2 * K, teile, system: { links, oben, einheit: E, x: z.x, y: z.y } };
}

const FARBE: Record<"gitter" | "achse" | "rahmen" | "schreib", { farbe: string; breite: number }> = {
  gitter: { farbe: "#b9c6da", breite: 1.2 },
  achse: { farbe: "#1c2740", breite: 2.4 },
  rahmen: { farbe: "#44536f", breite: 2 },
  schreib: { farbe: "#8a97ad", breite: 1.6 },
};
const TEXT_FARBE = "#16213a";
const ZAHL_FARBE = "#51607a";
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const n1 = (v: number) => String(Math.round(v * 10) / 10);

/** Die Vorlage als SVG-Teile (ohne das <svg> darum), für die Lehrkraft und als Hintergrund am Tablet. */
export function vorlageSvg(v: Vorlage): string {
  return v.teile
    .map((t) => {
      if (t.art === "linie") return `<line x1="${n1(t.x1)}" y1="${n1(t.y1)}" x2="${n1(t.x2)}" y2="${n1(t.y2)}" stroke="${FARBE[t.ton].farbe}" stroke-width="${FARBE[t.ton].breite}"/>`;
      if (t.art === "pfeil") return `<path d="${t.nach === "rechts" ? `M${n1(t.x)} ${n1(t.y)}l-14 -7v14z` : `M${n1(t.x)} ${n1(t.y)}l-7 14h14z`}" fill="${FARBE.achse.farbe}"/>`;
      return `<text x="${n1(t.x)}" y="${n1(t.y)}" text-anchor="${t.anker}" font-size="${t.groesse}" font-family="${t.kursiv ? SERIF : SANS}"${t.kursiv ? ' font-style="italic"' : ""} fill="${t.ton === "zahl" ? ZAHL_FARBE : TEXT_FARBE}">${esc(t.text)}</text>`;
    })
    .join("");
}

/** Dieselbe Vorlage als ganzes SVG-Bild (Daten-Adresse), als Hintergrund des Feldes am Tablet. */
export function vorlageBild(v: Vorlage): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BREITE} ${v.hoehe}" width="${BREITE}" height="${v.hoehe}">${vorlageSvg(v)}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Was `maleVorlage` von einer Zeichenfläche braucht (der 2D-Kontext eines Canvas erfüllt es). */
type Flaeche2D = {
  strokeStyle: unknown;
  fillStyle: unknown;
  lineWidth: number;
  font: string;
  textAlign: string;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  stroke(): void;
  fill(): void;
  fillText(text: string, x: number, y: number): void;
};

/** Die Vorlage auf eine Zeichenfläche (die Seiten, die beim Abgeben an die KI gehen): dieselben Teile wie im SVG. */
export function maleVorlage(ctx: Flaeche2D, v: Vorlage) {
  for (const t of v.teile) {
    if (t.art === "linie") {
      ctx.strokeStyle = FARBE[t.ton].farbe;
      ctx.lineWidth = FARBE[t.ton].breite;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.stroke();
    } else if (t.art === "pfeil") {
      ctx.fillStyle = FARBE.achse.farbe;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      if (t.nach === "rechts") {
        ctx.lineTo(t.x - 14, t.y - 7);
        ctx.lineTo(t.x - 14, t.y + 7);
      } else {
        ctx.lineTo(t.x - 7, t.y + 14);
        ctx.lineTo(t.x + 7, t.y + 14);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = t.ton === "zahl" ? ZAHL_FARBE : TEXT_FARBE;
      ctx.font = `${t.kursiv ? "italic " : ""}${t.groesse}px ${t.kursiv ? SERIF : SANS}`;
      ctx.textAlign = t.anker === "middle" ? "center" : t.anker === "end" ? "right" : "left";
      ctx.fillText(t.text, t.x, t.y);
    }
  }
  ctx.textAlign = "left";
}

// ---------- Die richtige Kurve und das Nachmessen ----------

type P = [number, number];

/** Die Kurve im Ausschnitt als Linienzüge in Koordinaten (die Hyperbel hat zwei), fein genug zum Zeichnen und Messen. */
export function kurvenZuege(z: Zeichnen): P[][] {
  const [x0, x1] = z.x;
  const [y0, y1] = z.y;
  const zuege: P[][] = [];
  let zug: P[] = [];
  const ende = () => {
    if (zug.length > 1) zuege.push(zug);
    zug = [];
  };
  const SCHRITT = 0.02;
  for (let i = 0; i <= Math.round((x1 - x0) / SCHRITT); i++) {
    const x = rund(x0 + i * SCHRITT);
    const y = fWert(z.f, x);
    // außerhalb des Ausschnitts endet der Zug (mit etwas Rand, damit er bis an die Kante reicht)
    if (y === null || y < y0 - 0.3 || y > y1 + 0.3) ende();
    else zug.push([x, Math.min(y1, Math.max(y0, y))]);
  }
  ende();
  return zuege;
}

/** Die richtige Kurve als SVG-Pfad in Heft-Einheiten (nur für die Lehrkraft). */
export function kurvenPfad(z: Zeichnen, v: Vorlage = vorlage(z)): string {
  const s = v.system;
  return kurvenZuege(z)
    .map((zug) => zug.map(([x, y], i) => `${i ? "L" : "M"}${n1(s.links + (x - s.x[0]) * s.einheit)} ${n1(s.oben + (s.y[1] - y) * s.einheit)}`).join(""))
    .join("");
}

/** Die Punkte der Wertetabelle in Heft-Einheiten, soweit sie im Ausschnitt liegen (nur für die Lehrkraft). */
export function tabellenPunkte(z: Zeichnen, v: Vorlage = vorlage(z)): { x: number; y: number }[] {
  const s = v.system;
  return tabelle(z)
    .filter((p): p is { x: number; y: number } => p.y !== null && p.y >= s.y[0] && p.y <= s.y[1])
    .map((p) => ({ x: s.links + (p.x - s.x[0]) * s.einheit, y: s.oben + (s.y[1] - p.y) * s.einheit }));
}

function abstandZurStrecke(p: P, a: P, b: P): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function abstandZumZug(p: P, zug: P[]): number {
  if (zug.length === 1) return Math.hypot(p[0] - zug[0][0], p[1] - zug[0][1]);
  let min = Infinity;
  for (let i = 0; i + 1 < zug.length; i++) {
    // grob vorsortieren: eine Strecke weit weg in x kann nicht die nächste sein
    if (Math.min(Math.abs(p[0] - zug[i][0]), Math.abs(p[0] - zug[i + 1][0])) > min) continue;
    const d = abstandZurStrecke(p, zug[i], zug[i + 1]);
    if (d < min) min = d;
  }
  return min;
}

export type GraphUrteil = {
  /** passt: der Graph ist gezeichnet und liegt auf der Kurve; falsch: gezeichnet, passt aber nicht; fehlt: nichts gezeichnet */
  urteil: "passt" | "falsch" | "fehlt";
  /** ein Satz dazu, für Lehrkraft und Schüler; leer bei „passt“ */
  grund: string;
  /** Anteil der Kurve, an dem ein Strich liegt (0 bis 1) */
  abdeckung: number;
  /** Anteil des Gezeichneten, der auf der Kurve liegt (0 bis 1) */
  genau: number;
  /** wie viele Punkte der Wertetabelle getroffen sind, von wie vielen */
  punkte: number;
  punkteVon: number;
};

/** So nah (in Einheiten des Koordinatensystems, 1 = zwei Kästchen) muss ein Strich an der Kurve liegen: knapp ein Kästchen. */
const NAH = 0.45;
const PUNKT_NAH = 0.4;

/**
 * Misst den gezeichneten Graphen nach: die Striche im Koordinatensystem (Heft-Einheiten, `striche` wie in lib/heft.ts) gegen die
 * richtige Kurve. Großzügig, denn mit dem Stift gezeichnet ist keine Kurve genau: ein Kästchen daneben zählt noch. Verlangt wird,
 * dass der größere Teil der Kurve da ist (bei der Hyperbel beide Äste) und dass der größere Teil des Gezeichneten auf ihr liegt.
 * Schrift außerhalb des Koordinatensystems (Tabelle, Antwortzeilen, Nebenrechnung) zählt nicht mit.
 */
export function pruefeGraph(z: Zeichnen, striche: number[][], v: Vorlage = vorlage(z)): GraphUrteil {
  const s = v.system;
  const rand = 0.35;
  const gezeichnet: P[] = [];
  // kleine Zeichen (ein Kreuz, ein Punkt an einem Tabellenwert) markieren Punkte, sind aber noch kein Graph
  const marken: P[] = [];
  for (const st of striche) {
    const xsSt = st.filter((_, i) => i % 2 === 0);
    const ysSt = st.filter((_, i) => i % 2 === 1);
    const klein = Math.max(Math.max(...xsSt) - Math.min(...xsSt), Math.max(...ysSt) - Math.min(...ysSt)) / s.einheit < 0.7;
    const ziel = klein ? marken : gezeichnet;
    let vor: P | null = null;
    for (let i = 0; i + 1 < st.length; i += 2) {
      const p: P = [s.x[0] + (st[i] - s.links) / s.einheit, s.y[1] - (st[i + 1] - s.oben) / s.einheit];
      const drin = p[0] >= s.x[0] - rand && p[0] <= s.x[1] + rand && p[1] >= s.y[0] - rand && p[1] <= s.y[1] + rand;
      if (!drin) {
        vor = null;
        continue;
      }
      // ein schneller Strich hat weit auseinander liegende Punkte: dazwischen auffüllen
      if (vor) {
        const d = Math.hypot(p[0] - vor[0], p[1] - vor[1]);
        const teile = Math.min(200, Math.floor(d / 0.1));
        for (let k = 1; k <= teile; k++) ziel.push([vor[0] + ((p[0] - vor[0]) * k) / (teile + 1), vor[1] + ((p[1] - vor[1]) * k) / (teile + 1)]);
      }
      ziel.push(p);
      vor = p;
    }
  }
  const zuege = kurvenZuege(z);
  const soll = tabelle(z).filter((p): p is { x: number; y: number } => p.y !== null && p.y >= s.y[0] && p.y <= s.y[1]);
  const punkte = soll.filter((p) => [...gezeichnet, ...marken].some((g) => Math.hypot(g[0] - p.x, g[1] - p.y) <= PUNKT_NAH)).length;
  const leer: GraphUrteil = { urteil: "fehlt", grund: "Im Koordinatensystem ist kein Graph gezeichnet.", abdeckung: 0, genau: 0, punkte, punkteVon: soll.length };
  if (gezeichnet.length < 6) {
    if (soll.length && punkte >= Math.ceil(soll.length * 0.7)) return { ...leer, urteil: "falsch", grund: "Die Punkte sind eingezeichnet, aber nicht zum Graphen verbunden." };
    return leer;
  }

  // Abdeckung: jede zehnte Stützstelle der Kurve, je Zug
  const jeZug = zuege.map((zug) => {
    const stellen = zug.filter((_, i) => i % 5 === 0);
    const da = stellen.filter((p) => gezeichnet.some((g) => Math.abs(g[0] - p[0]) <= NAH && Math.abs(g[1] - p[1]) <= NAH && Math.hypot(g[0] - p[0], g[1] - p[1]) <= NAH)).length;
    return { da, von: stellen.length };
  });
  const von = jeZug.reduce((a, b) => a + b.von, 0);
  const abdeckung = von ? jeZug.reduce((a, b) => a + b.da, 0) / von : 0;
  const genau = gezeichnet.filter((g) => zuege.some((zug) => abstandZumZug(g, zug) <= NAH * 1.2)).length / gezeichnet.length;
  const mass = { abdeckung: Math.round(abdeckung * 100) / 100, genau: Math.round(genau * 100) / 100, punkte, punkteVon: soll.length };

  if (z.f.art === "hyperbel" && jeZug.length === 2) {
    const [a, b] = jeZug.map((j) => (j.von ? j.da / j.von : 0));
    if (Math.max(a, b) >= 0.6 && Math.min(a, b) < 0.25 && genau >= 0.5) return { urteil: "falsch", grund: "Nur ein Ast der Hyperbel ist gezeichnet. Eine Hyperbel hat zwei Äste.", ...mass };
  }
  if (abdeckung >= 0.6 && genau >= 0.55) return { urteil: "passt", grund: "", ...mass };
  // nur die Punkte eingetragen, aber nicht verbunden
  if (soll.length && punkte >= Math.ceil(soll.length * 0.7) && abdeckung < 0.6 && genau >= 0.55) return { urteil: "falsch", grund: "Die Punkte sind eingezeichnet, aber nicht zum Graphen verbunden.", ...mass };
  if (soll.length && punkte >= Math.ceil(soll.length * 0.7)) return { urteil: "falsch", grund: "Die Punkte stimmen, aber die Linie dazwischen passt nicht zur Funktion.", ...mass };
  // was da ist, liegt richtig, aber es fehlt ein großer Teil der Kurve
  if (genau >= 0.7 && abdeckung < 0.6) return { urteil: "falsch", grund: "Was gezeichnet ist, liegt richtig, aber der Graph ist noch nicht fertig. Zeichne ihn durch alle Punkte der Wertetabelle.", ...mass };
  return { urteil: "falsch", grund: "Der gezeichnete Graph passt nicht zur Funktion. Rechne die Wertetabelle nach und trag die Punkte noch einmal ein.", ...mass };
}

// ---------- Aufgaben ----------

type Rng = () => number;
const LEVEL: Record<Difficulty, number> = { "sehr leicht": 0, leicht: 1, "leicht bis mittel": 1, mittel: 2, schwer: 3, "sehr schwer": 3 };
const rint = (rng: Rng, min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;
const pick = <T,>(rng: Rng, arr: readonly T[]): T => arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
const reihe = (von: number, bis: number) => Array.from({ length: bis - von + 1 }, (_, i) => von + i);

function funktion(art: KurvenArt, lv: number, rng: Rng): { f: Funktion; xs: number[] } {
  if (art === "gerade") {
    const k = pick(rng, lv <= 1 ? [1, 2, -1] : [2, -2, 0.5, -0.5, 3, -1]);
    return { f: { art, k, d: rint(rng, -3, 3) }, xs: reihe(-3, 3) };
  }
  if (art === "parabel") {
    if (lv === 0) return { f: { art, a: 1, b: 0, c: rint(rng, -4, 2) }, xs: reihe(-3, 3) };
    // a · (x − u)² + v, wie im Schulheft in Scheitelform oder ausmultipliziert in allgemeiner Form
    const scheitel = rng() < 0.6;
    const a = lv <= 1 ? pick(rng, [1, 1, -1]) : lv === 2 ? pick(rng, [1, -1, 2, -2]) : pick(rng, [0.5, -0.5, 2, -2, -1]);
    const u = lv <= 1 ? rint(rng, -2, 2) : pick(rng, [-3, -2, -1, 1, 2, 3]);
    const v = rint(rng, -3, 3) - (a > 0 ? 1 : -1);
    const breit = Math.abs(a) === 0.5;
    // fünf Werte um den Scheitel, wie in der Wertetabelle im Schulheft (−2 bis 2 um xs); breite Parabeln in Zweierschritten
    const xs = breit ? [u - 4, u - 2, u, u + 2, u + 4] : reihe(u - 2, u + 2);
    return { f: { art, a, b: rund(-2 * a * u), c: rund(a * u * u + v), ...(scheitel ? { scheitel: true } : {}) }, xs };
  }
  if (art === "wurzel") {
    // Anfangspunkt (u | v) und eine ganze Nullstelle (wie √(x − 2) − 1 mit der Nullstelle 3)
    const u = rint(rng, -2, lv >= 2 ? 2 : 1);
    const [a, v] = pick(rng, lv <= 1 ? ([[1, -1], [1, -2]] as const) : ([[1, -1], [1, -2], [2, -2], [-1, 1], [-1, 2]] as const));
    return { f: { art, a, u, v }, xs: [u, u + 1, u + 4, u + 9] };
  }
  const a = pick(rng, lv === 0 ? [2, 4] : lv === 1 ? [1, 2, 4, -1, -2, -4] : [2, 3, 6, -6, -3, 4, -4, -2]);
  return { f: { art, a, c: lv >= 3 ? pick(rng, [-2, -1, 1, 2]) : 0 }, xs: [-4, -2, -1, 1, 2, 4] };
}

/** Der Ausschnitt um die Werte der Tabelle, mit einer Einheit Rand; null, wenn er zu groß für das Heft würde. */
function ausschnitt(f: Funktion, xs: number[]): Pick<Zeichnen, "x" | "y"> | null {
  const ys = xs.map((x) => fWert(f, x)).filter((y): y is number => y !== null);
  const x: [number, number] = [Math.min(-1, Math.floor(xs[0]) - 1), Math.max(1, Math.ceil(xs[xs.length - 1]) + 1)];
  const y: [number, number] = [Math.min(-1, Math.floor(Math.min(...ys)) - 1), Math.max(1, Math.ceil(Math.max(...ys)) + 1)];
  return x[1] - x[0] <= 14 && y[1] - y[0] <= 14 ? { x, y } : null;
}

/** Die Zeichen-Angabe zu einer Funktion (für eigene Aufgaben und Tests); null, wenn sie nicht ins Heft passt. */
export function zeichnenVon(f: Funktion, xs: number[]): Zeichnen | null {
  const a = ausschnitt(f, xs);
  return a ? leseZeichnen({ f, xs, ...a }) : null;
}

const FEHLER_NAME: Record<KurvenArt, Partial<Record<KurvenArt, string>>> = {
  parabel: { hyperbel: "Parabel und Hyperbel verwechselt", gerade: "Eine quadratische Funktion für eine Gerade gehalten", wurzel: "Parabel und Wurzelfunktion verwechselt" },
  hyperbel: { parabel: "Parabel und Hyperbel verwechselt", gerade: "Eine Funktion mit x im Nenner für eine Gerade gehalten", wurzel: "Hyperbel und Wurzelfunktion verwechselt" },
  gerade: { parabel: "Eine lineare Funktion für eine Parabel gehalten", hyperbel: "Eine lineare Funktion für eine Hyperbel gehalten", wurzel: "Eine lineare Funktion für eine Wurzelfunktion gehalten" },
  wurzel: { parabel: "Wurzelfunktion und Parabel verwechselt", hyperbel: "Wurzelfunktion und Hyperbel verwechselt", gerade: "Eine Wurzelfunktion für eine Gerade gehalten" },
};

/**
 * Eine Aufgabe „Funktion zeichnen und erkennen“, ohne KI. `art` legt die Kurve fest (sonst gemischt, mit mehr Parabeln und
 * Hyperbeln als Geraden). Zum Tippen ein Lückentext (die y-Werte, der Name der Kurve); im Heft kommt die Vorlage dazu.
 */
export function zeichnenAufgabe(skillId: string, difficulty: Difficulty, rng: Rng = Math.random, art?: KurvenArt): TaskDraft {
  const r = rng();
  const gewaehlt = art ?? (r < 0.4 ? "parabel" : r < 0.7 ? "hyperbel" : r < 0.85 ? "wurzel" : "gerade");
  return aufgabeAus(skillId, difficulty, zufallsZeichnen(gewaehlt, LEVEL[difficulty], rng));
}

/** Eine zufällige Funktion dieser Art auf Stufe `lv` (0 bis 3), die ins Heft passt. */
export function zufallsZeichnen(art: KurvenArt, lv: number, rng: Rng = Math.random): Zeichnen {
  let z: Zeichnen | null = null;
  for (let i = 0; i < 40 && !z; i++) {
    const { f, xs } = funktion(art, lv, rng);
    z = zeichnenVon(f, xs);
  }
  // passt immer: die Normalparabel um 4 nach unten, die Hyperbel 4/x, die Gerade x + 1
  return (
    z ??
    (art === "wurzel"
      ? zeichnenVon({ art: "wurzel", a: 1, u: 2, v: -1 }, [2, 3, 6, 11])!
      : zeichnenVon(art === "hyperbel" ? { art: "hyperbel", a: 4, c: 0 } : art === "gerade" ? { art: "gerade", k: 1, d: 1 } : { art: "parabel", a: 1, b: 0, c: -4 }, art === "hyperbel" ? [-4, -2, -1, 1, 2, 4] : reihe(-3, 3))!)
  );
}

/** Die Aufgabe zu einer festen Zeichen-Angabe. */
export function aufgabeAus(skillId: string, difficulty: Difficulty, z: Zeichnen): TaskDraft {
  const f = z.f;
  const werte = tabelle(z).filter((p): p is { x: number; y: number } => p.y !== null);
  const name = KURVE[f.art];
  const errorMap: { answer: string; label: string }[] = [];
  for (const andere of ARTEN) if (andere !== f.art) errorMap.push({ answer: KURVE[andere], label: FEHLER_NAME[f.art][andere]! });
  // (−3)² als −9 gerechnet: das Quadrat einer negativen Zahl mit Minus
  if (f.art === "parabel") {
    const richtig = new Set(werte.map((p) => p.y));
    for (const p of werte) {
      if (p.x >= 0) continue;
      const falsch = rund(-f.a * p.x * p.x + f.b * p.x + f.c);
      if (!richtig.has(falsch) && !errorMap.some((e) => e.answer === zahl(falsch))) errorMap.push({ answer: zahl(falsch), label: "Quadrat einer negativen Zahl falsch berechnet ((−3)² als −9)" });
    }
  }
  if (f.art === "hyperbel") {
    const richtig = new Set(werte.map((p) => p.y));
    for (const p of werte) {
      const falsch = rund(p.x / f.a + f.c);
      if (!richtig.has(falsch) && !errorMap.some((e) => e.answer === zahl(falsch))) errorMap.push({ answer: zahl(falsch), label: "Beim Einsetzen Zähler und Nenner vertauscht (x : a statt a : x)" });
    }
  }
  // was je nach Funktion noch gefragt ist (wie im Heft): Scheitel und allgemeine Form, Anfangspunkt und Nullstelle
  const zeilen: string[] = [];
  const luecken: string[][] = [];
  const alleRichtig = new Set(werte.map((p) => zahl(p.y)));
  if (f.art === "parabel") {
    const { xs, ys } = scheitelVon(f);
    zeilen.push("Scheitel: S = (___ | ___)");
    luecken.push([zahl(xs)], [zahl(ys)]);
    [xs, ys].forEach((w) => alleRichtig.add(zahl(w)));
    if (f.scheitel && xs !== 0 && !alleRichtig.has(zahl(-xs)) && !errorMap.some((e) => e.answer === zahl(-xs)))
      errorMap.push({ answer: zahl(-xs), label: "Vorzeichen in der Scheitelform falsch gelesen ((x − 2)² hat den Scheitel bei x = 2)" });
    if (f.scheitel) {
      // f(x) = ___x² + ___x + ___: eine 1 vor x² darf fehlen, ebenso eine 0
      const beiwert = (w: number) => [zahl(w), ...(w === 1 ? [""] : w === -1 ? ["−", "-"] : w === 0 ? [""] : [])];
      zeilen.push("Allgemeine Form: f(x) = ___x² + ___x + ___");
      luecken.push(beiwert(f.a), beiwert(f.b), beiwert(f.c));
    }
  }
  if (f.art === "wurzel") {
    const n = wurzelNullstelle(f);
    zeilen.push("Der Graph beginnt im Punkt (___ | ___).", "Nullstelle: x = ___");
    luecken.push([zahl(f.u)], [zahl(f.v)], n === null ? ["keine", "keine Nullstelle", "-"] : [zahl(n)]);
  }
  return {
    type: "cloze",
    skillId,
    skillIds: [skillId],
    category: "lueckentext",
    difficulty,
    prompt: [
      `Gegeben ist die Funktion f(x) = ${termText(f)}. Berechne die Werte und zeichne dann den Graphen in dein Heft.`,
      ...werte.map((p) => `f(${zahl(p.x)}) = ___`),
      "Art der Funktion: ___ (Gerade, Parabel, Hyperbel oder Wurzelfunktion)",
      ...zeilen,
    ].join("\n"),
    data: { zeichnen: z },
    // „value“: die Zahlen zählen als Zahlen (−3 = -3, 0,5 = 0.5); der Name der Kurve wird als Wort verglichen
    answer: { blanks: [...werte.map((p) => [zahl(p.y)]), NAMEN[f.art], ...luecken], mode: "value" },
    solution: loesungText(z),
    hints: [
      "Setz jeden x-Wert in den Term ein. Schreib negative Zahlen dabei in Klammern: (−3)² = 9.",
      "Schau auf das x im Term: steht es ohne Hochzahl da, zum Quadrat, im Nenner oder unter der Wurzel?",
      "x ohne Hochzahl ergibt eine Gerade, x² eine Parabel, x im Nenner eine Hyperbel, x unter der Wurzel eine Wurzelfunktion.",
      ...(f.art === "parabel" && f.scheitel ? ["In der Scheitelform a · (x − xs)² + ys steht der Scheitel S(xs | ys): das Vorzeichen in der Klammer dreht sich um."] : []),
      ...(f.art === "parabel" && !f.scheitel ? ["Den Scheitel findest du mit xs = −b/(2a); ys ist f(xs)."] : []),
    ],
    errorMap,
    estimatedTimeSec: f.art === "parabel" && f.scheitel ? 600 : 480,
  };
}
