/**
 * „Funktionen verstehen“ (niko 2026-12-09): kein Spiel mit Punkten, sondern Kapitel zum Begreifen. niko: „es soll
 * wirklich nur zum Verstehen dienen, also jedes Thema getrennt“ und „ich möchte es jahrelang verwenden, es soll
 * qualitativ hochwertig sein“. Darum je Thema ein eigenes Modul (hier: die lineare Funktion), und jedes Kapitel läuft
 * gleich ab: selbst an der Geraden ziehen und sehen, wie sich Term, Tabelle und Graph gemeinsam ändern (`tun`), dann
 * „Verstanden?“ (`wahl`, `einstellen`), am Ende die Merksätze. Keine Zeit, keine Punkte, keine Bestenliste.
 *
 * Rein (ohne Datenbank), damit es auch im Browser läuft: components/lernen/funktionen/. Am Server (lib/lernspiele.ts)
 * ist jede „Verstanden?“-Frage eine Karte `fv:<thema>:<kapitel>:<schritt>`, „ja“ = beim ersten Versuch, „fast“ =
 * später geschafft. Ein Kapitel gilt als verstanden, wenn in einer Runde alle seine Fragen geschafft sind.
 *
 * Schreibweise wie in Österreich: y = k · x + d, k heißt Steigung, d der Abschnitt auf der y-Achse.
 * Mathe im Text steht zwischen Dollarzeichen („$y = 2x − 1$“), components/lernen/funktionen/teile.tsx setzt es.
 */
import type { SpielKarte } from "./lernspiele-typen";

export const FV_TITEL = "Funktionen verstehen";
export const GLEICH = "ja";
export const SPAETER = "fast";

export type Rng = () => number;

/** Was man an der Figur verstellen kann: Steigung, Abschnitt, die Stelle x, zwei Stellen fürs Steigungsdreieck. */
export type Stand = { k: number; d: number; x: number; a: number; b: number };
export type Griff = "d" | "k" | "x" | "a" | "b";
export type Fenster = { x0: number; x1: number; y0: number; y1: number };
export type Gerade = { k: number; d: number };

/** Was die Figur in einem Schritt zeigt und was man anfassen darf. */
export type Bild = {
  fenster: Fenster;
  /** Einheiten an den Achsen („km“, „€“) */
  achsen?: { x: string; y: string };
  grenzen: { k: [number, number]; d: [number, number]; x: [number, number] };
  /** in welchen Schritten k und d einrasten */
  raster: { k: number; d: number };
  /** die eigene Gerade (aus k und d) */
  gerade: boolean;
  /** eine vorgegebene Gerade, zum Ablesen oder Vergleichen */
  vorgabe?: Gerade;
  /** vorgegebene Punkte */
  punkte?: [number, number][];
  /**
   * Die Zeile über der Figur: `live` = y = k · x + d mit den eigenen Zahlen, `luecken` = dieselben Zahlen als Kästchen
   * zum Einstellen, `fest` = ein vorgegebener Term, `dreieck` = k = Δy : Δx ausgerechnet, `dreieck-offen` = ohne
   * Ergebnis.
   */
  term: "live" | "luecken" | "fest" | "dreieck" | "dreieck-offen" | "aus";
  festTerm?: Gerade;
  /** x → · k → + d → y, mit den Zahlen der Stelle x */
  maschine: boolean;
  /** `live` = aus der eigenen Geraden, `spur` = nur die Stellen, die man schon besucht hat, `fest` = vorgegeben */
  tabelle: "live" | "spur" | "fest" | "aus";
  tabelleX: number[];
  tabelleVon?: Gerade;
  /** die Schritte von einem y zum nächsten in der Tabelle („+2“) */
  tabelleSchritte: boolean;
  /** `eins` = 1 nach rechts, k nach oben (am Abschnitt), `frei` = zwischen den Stellen a und b */
  dreieck: "eins" | "frei" | "aus";
  /** die Klammer an der y-Achse von 0 bis d */
  dMarke: boolean;
  /** der Punkt an der Stelle x mit seinen Hilfslinien */
  xPunkt: boolean;
  griffe: Griff[];
  /** Knöpfe unter der Figur: weniger und mehr */
  regler: ("k" | "d")[];
};

type Basis = {
  id: string;
  text: string;
  /** ändert die Figur für diesen Schritt */
  bild?: Partial<Bild>;
  /** kommt dazu, sobald der Schritt geschafft ist */
  nachBild?: Partial<Bild>;
  /** stellt die Figur zu Beginn des Schritts */
  setze?: Partial<Stand>;
  /** dorthin gleitet die Figur, wenn der Schritt geschafft ist */
  zeige?: Partial<Stand>;
  /** die Erklärung danach */
  danach: string | ((s: Stand) => string);
};
export type Schritt =
  | (Basis & { art: "tun"; fertig: (s: Stand, spur: number[]) => boolean })
  | (Basis & { art: "wahl"; optionen: string[]; richtig: string; tipp: string; tipps?: Record<string, string> })
  | (Basis & { art: "einstellen"; ziel: Gerade; modus: "zeichnen" | "ablesen" | "tabelle" });

/** „Verstanden?“-Schritte zählen (eine Karte am Server), Ausprobieren nicht. */
export const zaehlt = (s: Schritt) => s.art !== "tun";

export type Kapitel = {
  id: string;
  nr: number;
  titel: string;
  kurz: string;
  start: Stand;
  bild: Bild;
  merke: string[];
  baue: (rng: Rng) => Schritt[];
};
export type ThemaId = "linear";
export type Thema = {
  id: ThemaId;
  titel: string;
  /** der allgemeine Term */
  term: string;
  kurz: string;
  /** die Fähigkeit im Lernstand (lib/themen) */
  skill: string;
  kapitel: Kapitel[];
};

// ---------- Schreibweise ----------

/** Zahl wie im Heft: Komma, echtes Minus. */
export function zahl(n: number): string {
  const r = Math.round(n * 100) / 100;
  const s = String(Math.abs(r)).replace(".", ",");
  return r < 0 ? `−${s}` : s;
}

/** Der Term einer Geraden, wie man ihn schreibt: „y = 2x − 3“, „y = −x + 2“, „y = 4“. */
export function termText(k: number, d: number): string {
  if (k === 0) return `y = ${zahl(d)}`;
  const kx = k === 1 ? "x" : k === -1 ? "−x" : `${zahl(k)}x`;
  if (d === 0) return `y = ${kx}`;
  return `y = ${kx} ${d > 0 ? "+" : "−"} ${zahl(Math.abs(d))}`;
}

/** Die Rechnung für eine Stelle: „2 · 3 − 1 = 5“. */
export function rechnung(k: number, d: number, x: number): string {
  const xs = x < 0 ? `(${zahl(x)})` : zahl(x);
  const teil = d === 0 ? "" : ` ${d > 0 ? "+" : "−"} ${zahl(Math.abs(d))}`;
  return `${zahl(k)} · ${xs}${teil} = ${zahl(k * x + d)}`;
}

export const wert = (g: Gerade, x: number) => g.k * x + g.d;
export const punkt = (x: number, y: number) => `(${zahl(x)}|${zahl(y)})`;
const eins = <T>(liste: T[], rng: Rng): T => liste[Math.min(liste.length - 1, Math.floor(rng() * liste.length))];
/** Mischt, ohne die Liste zu ändern. */
export function mische<T>(liste: T[], rng: Rng): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const klemme = (x: number, [min, max]: [number, number]) => Math.min(max, Math.max(min, x));
export const raste = (x: number, schritt: number) => Math.round(x / schritt) * schritt;
export const gleich = (a: number, b: number) => Math.abs(a - b) < 1e-9;
export const trifft = (s: Gerade, ziel: Gerade) => gleich(s.k, ziel.k) && gleich(s.d, ziel.d);

/** Der Hinweis, wenn die eingestellte Gerade nicht stimmt: zuerst d, dann das Vorzeichen von k, dann die Größe. */
export function geradenTipp(ziel: Gerade, ist: Gerade, modus: "zeichnen" | "ablesen" | "tabelle"): string {
  if (!gleich(ist.d, ziel.d)) {
    if (modus === "zeichnen") return `Fang mit $d$ an: Die Gerade muss die y-Achse bei ${zahl(ziel.d)} schneiden, deine schneidet sie bei ${zahl(ist.d)}.`;
    if (modus === "ablesen") return "Schau zuerst auf die y-Achse: Wo schneidet die Gerade sie? Das ist $d$.";
    return "Such zuerst $d$: Welches $y$ gehört zu $x = 0$? Wenn es nicht in der Tabelle steht, geh einen Schritt zurück.";
  }
  if (ziel.k !== 0 && Math.sign(ist.k) !== Math.sign(ziel.k)) {
    if (modus === "tabelle") return "$d$ stimmt. Werden die y-Werte in der Tabelle größer oder kleiner? Danach richtet sich das Vorzeichen von $k$.";
    return ziel.k < 0 ? "$d$ stimmt. Aber die Gerade fällt von links nach rechts: $k$ ist negativ." : "$d$ stimmt. Aber die Gerade steigt von links nach rechts: $k$ ist positiv.";
  }
  if (modus === "zeichnen") return `$d$ stimmt. Jetzt die Steigung: vom Punkt auf der y-Achse 1 nach rechts und ${zahl(Math.abs(ziel.k))} nach ${ziel.k < 0 ? "unten" : "oben"}.`;
  if (modus === "ablesen") return "$d$ stimmt. Für $k$: Geh von einem Gitterpunkt der Geraden 1 nach rechts. Wie weit geht es bis zur Geraden hinauf oder hinunter?";
  return "$d$ stimmt. Für $k$: Um wie viel ändert sich $y$, wenn $x$ um 1 größer wird?";
}

// ---------- Lineare Funktion ----------

const GANZ: Bild = {
  fenster: { x0: -5, x1: 5, y0: -5, y1: 5 },
  grenzen: { k: [-2, 2], d: [-3, 3], x: [-5, 5] },
  raster: { k: 0.5, d: 1 },
  gerade: true,
  term: "live",
  maschine: false,
  tabelle: "aus",
  tabelleX: [-2, -1, 0, 1, 2],
  tabelleSchritte: false,
  dreieck: "aus",
  dMarke: false,
  xPunkt: false,
  griffe: [],
  regler: [],
};
const NULL: Stand = { k: 1, d: 0, x: 0, a: 0, b: 2 };
/** Für eine Frage: nichts zum Anfassen, nichts verrät die Antwort. */
const STILL: Partial<Bild> = { gerade: false, term: "aus", tabelle: "aus", dreieck: "aus", dMarke: false, xPunkt: false, maschine: false, griffe: [], regler: [] };

const zuordnung: Kapitel = {
  id: "zuordnung",
  nr: 1,
  titel: "Jedem x sein y",
  kurz: "Was eine Funktion macht",
  start: { ...NULL, k: 2, d: -1 },
  bild: { ...GANZ, fenster: { x0: -6, x1: 6, y0: -6, y1: 6 }, grenzen: { k: [2, 2], d: [-1, -1], x: [-2, 3] }, gerade: false, term: "fest", festTerm: { k: 2, d: -1 }, maschine: true, tabelle: "spur", tabelleX: [-2, -1, 0, 1, 2, 3], xPunkt: true, griffe: ["x"] },
  merke: ["Eine Funktion ordnet jedem $x$ genau ein $y$ zu.", "Das $y$ rechnest du aus, indem du $x$ in den Term einsetzt.", "Bei einer linearen Funktion liegen alle Punkte auf einer Geraden. Die Gerade ist der Graph der Funktion."],
  baue: (rng) => {
    const g = { k: 2, d: -1 };
    const x0 = eins([-2, -1, 3], rng);
    const y0 = wert(g, x0);
    // typische Fehler als falsche Antworten: das Mal 2 vergessen, plus statt minus, das Minus 1 vergessen
    const daneben = [x0 - 1, 2 * x0 + 1, 2 * x0].filter((w, i, alle) => w !== y0 && alle.indexOf(w) === i).slice(0, 2);
    const p = eins(
      [
        { x: 1, y: 3, drauf: false },
        { x: 3, y: 5, drauf: true },
        { x: 2, y: 4, drauf: false },
        { x: -1, y: -3, drauf: true },
      ],
      rng,
    );
    return [
      { id: "stelle", art: "tun", text: "Schieb den Punkt auf der x-Achse auf $x = 2$.", fertig: (s) => s.x === 2, danach: "Setz $x = 2$ ein: $y = 2 · 2 − 1 = 3$. Zu $x = 2$ gehört $y = 3$, das ist der Punkt $(2|3)$." },
      { id: "mehr", art: "tun", text: "Probier noch drei andere Stellen aus. Schau, wo die Punkte landen.", fertig: (_s, spur) => new Set(spur).size >= 4, nachBild: { gerade: true }, danach: "Alle Punkte liegen auf einer Geraden. Diese Gerade ist der Graph der Funktion." },
      {
        id: "wert",
        art: "wahl",
        text: `Welches $y$ gehört zu $x = ${zahl(x0)}$?`,
        bild: { ...STILL, term: "fest", gerade: true },
        optionen: [y0, ...daneben].map(zahl),
        richtig: zahl(y0),
        tipp: `Setz $x = ${zahl(x0)}$ in den Term ein: $2 · ${x0 < 0 ? `(${zahl(x0)})` : zahl(x0)} − 1$.`,
        tipps: {
          [zahl(x0 - 1)]: "Du hast das Mal 2 vergessen: zuerst $2 · x$, dann 1 abziehen.",
          ...(daneben.includes(2 * x0 + 1) ? { [zahl(2 * x0 + 1)]: "Achte auf das Vorzeichen: Am Ende wird 1 abgezogen, nicht dazugezählt." } : {}),
          ...(daneben.includes(2 * x0) ? { [zahl(2 * x0)]: "Fast: Nach dem Mal 2 kommt noch das $− 1$." } : {}),
        },
        zeige: { x: x0 },
        nachBild: { xPunkt: true, maschine: true },
        danach: `$y = ${rechnung(2, -1, x0)}$. Am Graphen: bei $x = ${zahl(x0)}$ hinauf oder hinunter bis zur Geraden.`,
      },
      {
        id: "punkt",
        art: "wahl",
        text: `Liegt der Punkt $${punkt(p.x, p.y)}$ auf dem Graphen?`,
        bild: { ...STILL, term: "fest", gerade: true },
        optionen: ["Ja", "Nein"],
        richtig: p.drauf ? "Ja" : "Nein",
        tipp: `Setz $x = ${zahl(p.x)}$ ein und vergleich das Ergebnis mit ${zahl(p.y)}.`,
        zeige: { x: p.x },
        nachBild: { xPunkt: true, punkte: [[p.x, p.y]] },
        danach: p.drauf ? `Ja: $${rechnung(2, -1, p.x)}$. Der Punkt erfüllt den Term, also liegt er auf der Geraden.` : `Nein: Zu $x = ${zahl(p.x)}$ gehört $y = ${zahl(wert(g, p.x))}$, nicht ${zahl(p.y)}. Der Punkt liegt neben der Geraden.`,
      },
    ];
  },
};

const abschnitt: Kapitel = {
  id: "d",
  nr: 2,
  titel: "d verschiebt die Gerade",
  kurz: "Der Abschnitt auf der y-Achse",
  start: { ...NULL },
  bild: { ...GANZ, grenzen: { k: [1, 1], d: [-4, 4], x: [-5, 5] }, tabelle: "live", dMarke: true, griffe: ["d"] },
  merke: ["$d$ ist der Abschnitt auf der y-Achse: Die Gerade geht durch $(0|d)$.", "Ändert sich nur $d$, wandert die Gerade nach oben oder unten. Sie bleibt gleich steil.", "Setzt du $x = 0$ ein, bleibt genau $d$ übrig."],
  baue: (rng) => {
    const dz = eins([4, 2, -3], rng);
    const dz2 = eins([-2, 3, -4].filter((x) => x !== dz), rng);
    return [
      { id: "hoch", art: "tun", text: "Zieh den grünen Punkt auf der y-Achse nach oben auf 3.", fertig: (s) => s.d === 3, danach: "Die ganze Gerade ist um 3 nach oben gewandert. Im Term steht jetzt $+ 3$, und in der Tabelle sind alle $y$ um 3 größer." },
      { id: "tief", art: "tun", text: "Jetzt zieh ihn unter die x-Achse.", fertig: (s) => s.d < 0, danach: (s) => `$d = ${zahl(s.d)}$: Die Gerade schneidet die y-Achse jetzt unter 0. Steil ist sie wie vorher.` },
      {
        id: "schnitt",
        art: "wahl",
        text: `Wo schneidet $${termText(1, dz)}$ die y-Achse?`,
        bild: STILL,
        optionen: [`$${punkt(0, dz)}$`, `$${punkt(dz, 0)}$`, `$${punkt(0, -dz)}$`],
        richtig: `$${punkt(0, dz)}$`,
        tipp: "Auf der y-Achse ist $x = 0$. Setz das ein.",
        tipps: { [`$${punkt(dz, 0)}$`]: "Das wäre ein Punkt auf der x-Achse. Auf der y-Achse ist $x = 0$.", [`$${punkt(0, -dz)}$`]: "Achte auf das Vorzeichen von $d$." },
        zeige: { d: dz },
        nachBild: { gerade: true, dMarke: true, term: "live" },
        danach: `Setzt du $x = 0$ ein, bleibt nur $d$ übrig: $y = ${zahl(dz)}$.`,
      },
      { id: "stellen", art: "einstellen", modus: "zeichnen", text: `Stell die Gerade $${termText(1, dz2)}$ ein.`, bild: { term: "aus", tabelle: "aus", dMarke: false }, ziel: { k: 1, d: dz2 }, nachBild: { term: "live", dMarke: true }, danach: `Genau: $d = ${zahl(dz2)}$, die Gerade geht durch $${punkt(0, dz2)}$.` },
    ];
  },
};

const steigung: Kapitel = {
  id: "k",
  nr: 3,
  titel: "k macht steil oder flach",
  kurz: "Die Steigung",
  start: { ...NULL },
  bild: { ...GANZ, fenster: { x0: -4, x1: 4, y0: -4, y1: 4 }, grenzen: { k: [-3, 3], d: [0, 0], x: [-4, 4] }, tabelle: "live", tabelleX: [0, 1, 2, 3], tabelleSchritte: true, dreieck: "eins", griffe: ["k"] },
  merke: ["$k$ ist die Steigung: 1 nach rechts, $k$ nach oben.", "$k > 0$: die Gerade steigt. $k < 0$: sie fällt. $k = 0$: sie ist waagrecht.", "Je größer der Betrag von $k$, desto steiler ist die Gerade."],
  baue: (rng) => {
    const paar = eins(
      [
        { a: 3, b: 0.5 },
        { a: -3, b: 2 },
        { a: 2, b: 1 },
      ],
      rng,
    );
    const lage = eins(
      [
        { k: -2, d: 1 },
        { k: 2, d: -1 },
        { k: -1, d: 2 },
      ],
      rng,
    );
    const wort = lage.k > 0 ? "steigt" : "fällt";
    return [
      { id: "steil", art: "tun", text: "Zieh den orangen Punkt nach oben auf 3.", fertig: (s) => s.k === 3, danach: "$k = 3$: 1 nach rechts, 3 nach oben. Die Gerade ist steiler geworden, und in der Tabelle wächst $y$ jetzt immer um 3." },
      { id: "flach", art: "tun", text: "Mach sie flacher: Stell $k = 0,5$ ein.", fertig: (s) => s.k === 0.5, danach: "1 nach rechts, nur ein halbes nach oben. Kleines $k$, flache Gerade." },
      { id: "faellt", art: "tun", text: "Zieh den Punkt jetzt unter die x-Achse.", fertig: (s) => s.k < 0, danach: (s) => `$k = ${zahl(s.k)}$ ist negativ: Die Gerade fällt. 1 nach rechts, ${zahl(-s.k)} nach unten.` },
      { id: "null", art: "tun", text: "Und jetzt genau $k = 0$.", fertig: (s) => s.k === 0, danach: "Waagrecht: $y$ bleibt immer gleich. So eine Funktion heißt konstant." },
      {
        id: "steiler",
        art: "wahl",
        text: "Welche Gerade ist steiler?",
        bild: STILL,
        optionen: [`$${termText(paar.a, 0)}$`, `$${termText(paar.b, 0)}$`, "Beide gleich steil"],
        richtig: `$${termText(paar.a, 0)}$`,
        tipp: "Vergleich, wie weit es bei 1 nach rechts hinauf oder hinunter geht. Das Vorzeichen sagt nur die Richtung.",
        zeige: { k: paar.a },
        nachBild: { gerade: true, dreieck: "eins", vorgabe: { k: paar.b, d: 0 }, term: "live" },
        danach: `Bei $${termText(paar.a, 0)}$ geht es je Schritt um ${zahl(Math.abs(paar.a))} ${paar.a < 0 ? "hinunter" : "hinauf"}, bei $${termText(paar.b, 0)}$ nur um ${zahl(Math.abs(paar.b))}. Es zählt der Betrag von $k$.`,
      },
      {
        id: "richtung",
        art: "wahl",
        text: `Die Gerade $${termText(lage.k, lage.d)}$ …`,
        bild: STILL,
        optionen: ["steigt", "fällt", "ist waagrecht"],
        richtig: wort,
        tipp: "Schau nur auf $k$, die Zahl vor dem $x$: Ist sie positiv oder negativ?",
        zeige: { k: lage.k, d: lage.d },
        nachBild: { gerade: true, dreieck: "eins", term: "live" },
        danach: `$k = ${zahl(lage.k)}$ ist ${lage.k > 0 ? "positiv" : "negativ"}, also ${wort} die Gerade. Das $d$ verschiebt sie nur.`,
      },
    ];
  },
};

const dreieck: Kapitel = {
  id: "dreieck",
  nr: 4,
  titel: "Das Steigungsdreieck",
  kurz: "k aus zwei Punkten",
  start: { ...NULL, k: 0.5, d: 1, a: 0, b: 2 },
  bild: { ...GANZ, fenster: { x0: -6, x1: 6, y0: -6, y1: 6 }, grenzen: { k: [-2, 2], d: [-3, 3], x: [-4, 4] }, term: "dreieck", dreieck: "frei", griffe: ["a", "b"] },
  merke: ["Steigung aus zwei Punkten: $k = Δy : Δx$, also Höhenunterschied durch Längenunterschied.", "Die Größe des Steigungsdreiecks ist egal: Das Verhältnis bleibt gleich.", "Geht es nach rechts hinunter, ist $Δy$ negativ und damit auch $k$."],
  baue: (rng) => {
    const neu = eins(
      [
        { k: 2, d: -1, falsch: [0.5, -2] },
        { k: -1, d: 2, falsch: [1, -2] },
        { k: 1.5, d: 0, falsch: [3, 0.5] },
      ],
      rng,
    );
    const zwei = eins(
      [
        { p: [1, 1], q: [3, 5], k: 2, d: -1, falsch: [4, 0.5] },
        { p: [0, 4], q: [2, 0], k: -2, d: 4, falsch: [2, -0.5] },
        { p: [-1, 1], q: [3, 3], k: 0.5, d: 1.5, falsch: [2, 4] },
      ] as { p: [number, number]; q: [number, number]; k: number; d: number; falsch: number[] }[],
      rng,
    );
    const dy = zwei.q[1] - zwei.p[1];
    const dx = zwei.q[0] - zwei.p[0];
    return [
      { id: "gross", art: "tun", text: "Zieh die zwei Punkte auf der Geraden weit auseinander.", fertig: (s) => Math.abs(s.b - s.a) >= 4, danach: (s) => `Das Dreieck ist größer, aber $Δy : Δx = ${zahl(0.5 * (s.b - s.a))} : ${zahl(s.b - s.a)} = 0,5$. Die Steigung ist überall dieselbe.` },
      {
        id: "messen",
        art: "wahl",
        text: "Eine neue Gerade. Miss mit dem Dreieck: Wie groß ist $k$?",
        setze: { k: neu.k, d: neu.d, a: 0, b: 2 },
        bild: { term: "dreieck-offen" },
        optionen: [neu.k, ...neu.falsch].map(zahl),
        richtig: zahl(neu.k),
        tipp: "Rechne $Δy : Δx$, also Höhe durch Länge. Geht es nach rechts hinunter, ist $Δy$ negativ.",
        nachBild: { term: "dreieck" },
        danach: `$k = ${zahl(neu.k)}$: Bei 1 nach rechts geht es ${zahl(Math.abs(neu.k))} nach ${neu.k < 0 ? "unten" : "oben"}.`,
      },
      {
        id: "punkte",
        art: "wahl",
        text: `Eine Gerade geht durch $${punkt(...zwei.p)}$ und $${punkt(...zwei.q)}$. Wie groß ist $k$?`,
        bild: { ...STILL, punkte: [zwei.p, zwei.q] },
        optionen: [zwei.k, ...zwei.falsch].map(zahl),
        richtig: zahl(zwei.k),
        tipp: "$Δy$ ist der Unterschied der y-Werte, $Δx$ der Unterschied der x-Werte. Dann $Δy : Δx$.",
        zeige: { k: zwei.k, d: zwei.d, a: zwei.p[0], b: zwei.q[0] },
        nachBild: { gerade: true, dreieck: "frei", term: "dreieck", punkte: [zwei.p, zwei.q] },
        danach: `$Δy = ${zahl(dy)}$ und $Δx = ${zahl(dx)}$, also $k = ${zahl(dy)} : ${zahl(dx)} = ${zahl(zwei.k)}$.`,
      },
    ];
  },
};

const zeichnen: Kapitel = {
  id: "zeichnen",
  nr: 5,
  titel: "Vom Term zum Graphen",
  kurz: "Eine Gerade zeichnen",
  start: { ...NULL, k: 0, d: 0 },
  bild: { ...GANZ, term: "aus", dreieck: "eins", dMarke: true, griffe: ["d", "k"] },
  merke: ["Gerade zeichnen: zuerst $d$ auf der y-Achse markieren.", "Dann von dort 1 nach rechts und $k$ nach oben, bei negativem $k$ nach unten.", "Zwei Punkte reichen: Durch sie geht genau eine Gerade."],
  baue: (rng) => {
    const z1 = eins(
      [
        { k: -1, d: 2 },
        { k: -2, d: 1 },
        { k: 1, d: -2 },
      ],
      rng,
    );
    const z2 = eins(
      [
        { k: 0.5, d: -1 },
        { k: -0.5, d: 2 },
        { k: 1.5, d: -2 },
      ],
      rng,
    );
    return [
      { id: "erst-d", art: "tun", text: "Wir zeichnen $y = 2x − 3$. Zuerst $d$: Zieh den grünen Punkt auf der y-Achse auf −3.", bild: { griffe: ["d"], dreieck: "aus" }, fertig: (s) => s.d === -3, danach: "Der erste Punkt der Geraden steht: $(0|−3)$." },
      { id: "dann-k", art: "tun", text: "Jetzt $k = 2$: vom grünen Punkt 1 nach rechts und 2 nach oben. Zieh den orangen Punkt dorthin.", bild: { griffe: ["k"] }, fertig: (s) => s.k === 2 && s.d === -3, nachBild: { term: "live" }, danach: "Fertig. Das ist der Graph von $y = 2x − 3$." },
      { id: "allein", art: "einstellen", modus: "zeichnen", text: `Jetzt allein: Zeichne $${termText(z1.k, z1.d)}$.`, setze: { k: 0, d: 0 }, bild: { dreieck: "aus", dMarke: false }, ziel: z1, nachBild: { term: "live", dreieck: "eins", dMarke: true }, danach: `Stimmt: Die Gerade schneidet die y-Achse bei ${zahl(z1.d)} und geht je Schritt um ${zahl(Math.abs(z1.k))} ${z1.k < 0 ? "hinunter" : "hinauf"}.` },
      { id: "halb", art: "einstellen", modus: "zeichnen", text: `Und eine mit Komma: Zeichne $${termText(z2.k, z2.d)}$.`, setze: { k: 0, d: 0 }, bild: { dreieck: "aus", dMarke: false }, ziel: z2, nachBild: { term: "live", dreieck: "eins", dMarke: true }, danach: `Stimmt. Tipp für solche Steigungen: 2 nach rechts und ${zahl(Math.abs(z2.k) * 2)} nach ${z2.k < 0 ? "unten" : "oben"} landet wieder auf einem Gitterpunkt.` },
    ];
  },
};

const ablesen: Kapitel = {
  id: "ablesen",
  nr: 6,
  titel: "Vom Graphen zum Term",
  kurz: "k und d ablesen",
  start: { ...NULL },
  bild: { ...GANZ, gerade: false, term: "aus", grenzen: { k: [-3, 3], d: [-5, 5], x: [-5, 5] } },
  merke: ["Term ablesen: $d$ steht dort, wo die Gerade die y-Achse schneidet.", "$k$ liest du am Steigungsdreieck ab: 1 nach rechts, wie weit hinauf oder hinunter?", "Dann einsetzen: $y = k · x + d$."],
  baue: (rng) => {
    const v = eins(
      [
        { k: 2, d: 1, kFalsch: [1, 0.5] },
        { k: 1, d: -2, kFalsch: [-2, 2] },
        { k: 2, d: -1, kFalsch: [-1, 0.5] },
      ],
      rng,
    );
    const z1 = eins(
      [
        { k: -1, d: 3 },
        { k: -2, d: 2 },
        { k: -1, d: -1 },
      ],
      rng,
    );
    const z2 = eins(
      [
        { k: 0.5, d: 1 },
        { k: -0.5, d: -2 },
        { k: 1.5, d: -1 },
      ],
      rng,
    );
    const frage: Partial<Bild> = { term: "luecken", regler: ["k", "d"] };
    return [
      {
        id: "d",
        art: "wahl",
        text: "Lies ab: Bei welchem $y$ schneidet die Gerade die y-Achse? Das ist $d$.",
        setze: { k: 0, d: 0 },
        bild: { vorgabe: v },
        optionen: [v.d, -v.d, v.k].map(zahl),
        richtig: zahl(v.d),
        tipp: "Die y-Achse ist die senkrechte Achse. Such den Punkt, an dem die Gerade sie kreuzt.",
        zeige: { d: v.d },
        nachBild: { dMarke: true },
        danach: `Die Gerade geht durch $${punkt(0, v.d)}$, also $d = ${zahl(v.d)}$.`,
      },
      {
        id: "k",
        art: "wahl",
        text: "Jetzt $k$: Geh vom Schnittpunkt 1 nach rechts. Wie weit geht es bis zur Geraden hinauf?",
        setze: { k: 0, d: v.d },
        bild: { vorgabe: v, dMarke: true },
        optionen: [v.k, ...v.kFalsch].map(zahl),
        richtig: zahl(v.k),
        tipp: "Zähl die Kästchen: vom Punkt auf der y-Achse 1 nach rechts, dann hinauf bis zur Geraden.",
        zeige: { k: v.k },
        nachBild: { gerade: true, dreieck: "eins", term: "live" },
        danach: `1 nach rechts, ${zahl(v.k)} nach oben: $k = ${zahl(v.k)}$. Der Term heißt $${termText(v.k, v.d)}$.`,
      },
      { id: "allein", art: "einstellen", modus: "ablesen", text: "Eine neue Gerade. Stell $k$ und $d$ so ein, dass der Term zu ihr passt.", setze: { k: 1, d: 0 }, bild: { ...frage, vorgabe: z1 }, ziel: z1, nachBild: { gerade: true, dreieck: "eins", dMarke: true }, danach: `Richtig: $${termText(z1.k, z1.d)}$. Die Gerade fällt, darum ist $k$ negativ.` },
      { id: "halb", art: "einstellen", modus: "ablesen", text: "Und noch eine. Schau genau: Hier hilft ein Dreieck mit 2 nach rechts.", setze: { k: 1, d: 0 }, bild: { ...frage, vorgabe: z2 }, ziel: z2, nachBild: { gerade: true, dreieck: "eins", dMarke: true }, danach: `Richtig: $${termText(z2.k, z2.d)}$. 2 nach rechts und ${zahl(Math.abs(z2.k) * 2)} nach ${z2.k < 0 ? "unten" : "oben"} heißt $k = ${zahl(z2.k)}$.` },
    ];
  },
};

const tabelle: Kapitel = {
  id: "tabelle",
  nr: 7,
  titel: "Von der Tabelle zum Term",
  kurz: "Wertetabellen lesen",
  start: { ...NULL },
  bild: { ...GANZ, fenster: { x0: -4, x1: 8, y0: -5, y1: 7 }, gerade: false, term: "aus", tabelle: "fest", tabelleX: [0, 1, 2, 3], grenzen: { k: [-3, 3], d: [-5, 5], x: [-4, 8] } },
  merke: ["In der Tabelle ist $d$ der Wert bei $x = 0$.", "$k$ ist der Schritt von einem $y$ zum nächsten, wenn $x$ um 1 wächst.", "Wächst $y$ immer um gleich viel, ist die Funktion linear."],
  baue: (rng) => {
    const v = eins(
      [
        { k: 2, d: 1 },
        { k: 3, d: -2 },
        { k: 2, d: -3 },
      ],
      rng,
    );
    const z1 = eins(
      [
        { k: -1, d: 4 },
        { k: -2, d: 3 },
        { k: 0.5, d: 2 },
      ],
      rng,
    );
    const z2 = eins(
      [
        { k: 2, d: -3 },
        { k: 1, d: -4 },
        { k: -1, d: 5 },
      ],
      rng,
    );
    const punkteVon = (g: Gerade, xs: number[]) => xs.map((x) => [x, wert(g, x)] as [number, number]);
    const xs = [0, 1, 2, 3];
    const spaet = [2, 3, 4, 5];
    const frage: Partial<Bild> = { term: "luecken", regler: ["k", "d"] };
    return [
      {
        id: "schritt",
        art: "wahl",
        text: "Um wie viel wächst $y$, wenn $x$ um 1 größer wird?",
        setze: { k: 0, d: 0 },
        bild: { tabelleVon: v, punkte: punkteVon(v, xs) },
        optionen: [v.k, v.d, v.k + v.d].map(zahl),
        richtig: zahl(v.k),
        tipp: "Zieh zwei benachbarte $y$ voneinander ab, zum Beispiel das zweite minus das erste.",
        nachBild: { tabelleSchritte: true },
        danach: `Von einem $y$ zum nächsten sind es immer ${zahl(v.k)}. Dieser Schritt ist die Steigung: $k = ${zahl(v.k)}$.`,
      },
      {
        id: "null",
        art: "wahl",
        text: "Und welches $y$ gehört zu $x = 0$?",
        setze: { k: v.k, d: 0 },
        bild: { tabelleVon: v, punkte: punkteVon(v, xs), tabelleSchritte: true },
        optionen: [v.d, v.k + v.d, v.k].map(zahl),
        richtig: zahl(v.d),
        tipp: "Such in der Tabelle die Spalte mit $x = 0$.",
        zeige: { d: v.d },
        nachBild: { gerade: true, term: "live", dMarke: true },
        danach: `Das ist $d = ${zahl(v.d)}$. Zusammen: $${termText(v.k, v.d)}$, und die Punkte der Tabelle liegen auf dieser Geraden.`,
      },
      { id: "allein", art: "einstellen", modus: "tabelle", text: "Eine neue Tabelle. Wie heißt der Term dazu?", setze: { k: 1, d: 0 }, bild: { ...frage, tabelleVon: z1, punkte: punkteVon(z1, xs) }, ziel: z1, nachBild: { gerade: true, tabelleSchritte: true }, danach: `Richtig: $${termText(z1.k, z1.d)}$. Bei $x = 0$ steht ${zahl(z1.d)}, der Schritt ist ${zahl(z1.k)}.` },
      {
        id: "ohne-null",
        art: "einstellen",
        modus: "tabelle",
        text: "Hier fehlt $x = 0$. Geh in der Tabelle in Gedanken zurück, bis du bei 0 bist.",
        setze: { k: 1, d: 0 },
        bild: { ...frage, tabelleX: spaet, tabelleVon: z2, punkte: punkteVon(z2, spaet) },
        ziel: z2,
        nachBild: { gerade: true, tabelleSchritte: true },
        danach: `Richtig: $${termText(z2.k, z2.d)}$. Von $x = 2$ zwei Schritte zurück: ${zahl(wert(z2, 2))}, ${zahl(wert(z2, 1))}, ${zahl(z2.d)}.`,
      },
    ];
  },
};

const alltag: Kapitel = {
  id: "alltag",
  nr: 8,
  titel: "Im Alltag",
  kurz: "Grundgebühr und Preis pro Einheit",
  start: { ...NULL, k: 1, d: 0, x: 0 },
  bild: { ...GANZ, fenster: { x0: 0, x1: 8, y0: 0, y1: 20 }, achsen: { x: "km", y: "€" }, grenzen: { k: [0, 4], d: [0, 8], x: [0, 8] }, dreieck: "eins", dMarke: true, griffe: ["d", "k"], regler: ["k", "d"] },
  merke: ["Im Alltag ist $d$ der Startwert: was es schon bei 0 kostet (die Grundgebühr).", "$k$ ist die Änderung pro Einheit: der Preis für jeden weiteren Kilometer.", "Wo sich zwei Geraden schneiden, sind beide Angebote gleich teuer."],
  baue: () => [
    { id: "taxi", art: "tun", text: "Ein Taxi kostet 4 € Grundgebühr und dann 2 € für jeden Kilometer. Stell das ein.", fertig: (s) => s.k === 2 && s.d === 4, danach: "$y = 2x + 4$: $x$ sind die gefahrenen Kilometer, $y$ ist der Preis in Euro." },
    { id: "fuenf", art: "tun", text: "Schieb den Punkt auf der x-Achse auf 5 km und lies den Preis ab.", bild: { griffe: ["x"], regler: [], xPunkt: true, dreieck: "aus", dMarke: false }, fertig: (s) => s.x === 5, danach: "5 km kosten $2 · 5 + 4 = 14$ €." },
    {
      id: "bedeutung",
      art: "wahl",
      text: "Was bedeutet $d = 4$ in dieser Geschichte?",
      bild: { griffe: [], regler: [], dreieck: "aus" },
      optionen: ["Die Grundgebühr", "Der Preis pro Kilometer", "Die gefahrenen Kilometer"],
      richtig: "Die Grundgebühr",
      tipp: "$d$ ist der Wert bei $x = 0$, also bei 0 Kilometern.",
      danach: "Schon bei 0 km zahlst du 4 €. Das ist die Grundgebühr, im Term das $d$. Die 2 € pro Kilometer sind das $k$.",
    },
    {
      id: "term",
      art: "wahl",
      text: "Ein zweites Taxi: 2 € Grundgebühr und 3 € pro Kilometer. Welcher Term passt?",
      bild: { griffe: [], regler: [], dreieck: "aus", dMarke: false, term: "aus" },
      optionen: ["$y = 3x + 2$", "$y = 2x + 3$", "$y = 5x$"],
      richtig: "$y = 3x + 2$",
      tipp: "Was pro Kilometer dazukommt, steht vor dem $x$. Was du schon am Anfang zahlst, steht allein.",
      tipps: { "$y = 2x + 3$": "Vertauscht: Die 3 € kommen pro Kilometer dazu, sie gehören vor das $x$." },
      zeige: { k: 3, d: 2 },
      nachBild: { vorgabe: { k: 2, d: 4 }, term: "live", dMarke: true, dreieck: "eins" },
      danach: "$k = 3$ (pro Kilometer) und $d = 2$ (Grundgebühr). Die graue Gerade ist das erste Taxi.",
    },
    {
      id: "billiger",
      art: "wahl",
      text: "Welches Taxi ist für 6 km billiger?",
      setze: { k: 3, d: 2, x: 0 },
      bild: { griffe: ["x"], regler: [], dreieck: "aus", dMarke: false, vorgabe: { k: 2, d: 4 }, xPunkt: true },
      optionen: ["Das erste (4 € und 2 € pro km)", "Das zweite (2 € und 3 € pro km)", "Beide kosten gleich viel"],
      richtig: "Das erste (4 € und 2 € pro km)",
      tipp: "Schieb den Punkt auf 6 km und vergleich die zwei Geraden. Oder setz $x = 6$ in beide Terme ein.",
      zeige: { x: 6 },
      danach: "Erstes Taxi: $2 · 6 + 4 = 16$ €. Zweites: $3 · 6 + 2 = 20$ €. Bei 2 km kosten beide 8 €, dort schneiden sich die Geraden.",
    },
  ],
};

export const THEMEN: Thema[] = [
  {
    id: "linear",
    titel: "Lineare Funktion",
    term: "y = k · x + d",
    kurz: "Geraden: Steigung k und Abschnitt d",
    skill: "mathe.funktionen.linear",
    kapitel: [zuordnung, abschnitt, steigung, dreieck, zeichnen, ablesen, tabelle, alltag],
  },
];

export const themaVon = (id: string) => THEMEN.find((t) => t.id === id);
export const kapitelVon = (thema: string, id: string) => themaVon(thema)?.kapitel.find((k) => k.id === id);
export const istThema = (x: unknown): x is ThemaId => typeof x === "string" && THEMEN.some((t) => t.id === x);

/** Das Bild eines Schritts: das des Kapitels, darüber das des Schritts, darüber (wenn geschafft) das Danach. */
export function bildVon(kapitel: Kapitel, schritt: Schritt, geschafft: boolean): Bild {
  return { ...kapitel.bild, ...schritt.bild, ...(geschafft ? schritt.nachBild : null) };
}

// ---------- Karten und Stand (für den Server) ----------

/**
 * Die Schritte eines Kapitels, wie man sie spielt: die Antworten gemischt (im Kapitel selbst steht die richtige der
 * Übersicht halber vorne). „Ja“ und „Nein“ bleiben in ihrer Reihenfolge.
 */
export function baueKapitel(kapitel: Kapitel, rng: Rng): Schritt[] {
  return kapitel.baue(rng).map((s) => (s.art === "wahl" && s.optionen.length > 2 ? { ...s, optionen: mische(s.optionen, rng) } : s));
}

export const fvKey = (thema: string, kapitel: string, schritt: string) => `fv:${thema}:${kapitel}:${schritt}`;
export function vonFvKey(key: string): { thema: string; kapitel: string; schritt: string } | null {
  const m = /^fv:([a-z-]+):([a-z-]+):([a-z-]+)$/.exec(key);
  return m ? { thema: m[1], kapitel: m[2], schritt: m[3] } : null;
}

/** Die Schritte eines Kapitels, die zählen (immer dieselben, egal welche Zahlen gewürfelt werden). */
export const fragenVon = (kapitel: Kapitel) =>
  kapitel
    .baue(() => 0)
    .filter(zaehlt)
    .map((s) => s.id);

/** Die Karten eines Kapitels (eine je „Verstanden?“-Frage), für den Server. */
export function kapitelKarten(themaId: string, kapitelId: string): SpielKarte[] {
  const thema = themaVon(themaId);
  const kapitel = thema?.kapitel.find((k) => k.id === kapitelId);
  if (!thema || !kapitel) return [];
  return fragenVon(kapitel).map((id) => ({ key: fvKey(thema.id, kapitel.id, id), skill: thema.skill, vor: "", nach: "", faecher: [], richtig: GLEICH, loesung: `${thema.titel}: ${kapitel.titel}`, regel: kapitel.merke[0] }));
}

export type FvStand = {
  /** Kapitel, bei denen in einer Runde alle Fragen geschafft wurden: „linear:d“ */
  verstanden: string[];
  /** Kapitel mit mindestens einer geschafften Frage, aber noch nicht allen */
  begonnen: string[];
};

/** Stand aus den beendeten Runden. */
export function fvStand(runden: { antworten: { key: string; wahl: string }[] }[]): FvStand {
  const verstanden = new Set<string>();
  const begonnen = new Set<string>();
  for (const r of runden) {
    const je = new Map<string, Set<string>>();
    for (const a of r.antworten) {
      const k = vonFvKey(a.key);
      if (!k || (a.wahl !== GLEICH && a.wahl !== SPAETER)) continue;
      const id = `${k.thema}:${k.kapitel}`;
      je.set(id, (je.get(id) ?? new Set()).add(k.schritt));
    }
    for (const [id, geschafft] of je) {
      const [thema, kap] = id.split(":");
      const kapitel = kapitelVon(thema, kap);
      if (!kapitel) continue;
      if (fragenVon(kapitel).every((f) => geschafft.has(f))) verstanden.add(id);
      else begonnen.add(id);
    }
  }
  return { verstanden: [...verstanden], begonnen: [...begonnen].filter((id) => !verstanden.has(id)) };
}
