/**
 * „Geometrie verstehen“ (niko 2026-12-09, Victoria 4. Klasse: „muss das lernen aber versteht es ganz und gar nicht,
 * mach es in ein Spiel und einfacher“). Erstes Thema: Höhensatz und Kathetensatz. Gebaut wie „Funktionen verstehen“
 * (lib/funktionen.ts): kein Spiel mit Punkten, sondern Kapitel zum Begreifen. Zuerst am Dreieck ziehen und zusehen
 * (`tun`), dann „Verstanden?“ (`wahl`, `tippe`, `eingabe`), am Ende die Merksätze. Keine Zeit, keine Bestenliste.
 *
 * Die Idee hinter den Bildern: h², a² und b² sind Flächen von Quadraten, p · q und c · p sind Flächen von Rechtecken.
 * Wer am Fußpunkt der Höhe zieht, sieht, dass Quadrat und Rechteck immer gleich groß bleiben. Die Rechenkapitel
 * schreiben wie im Heft mit: Formel, einsetzen, Wurzel.
 *
 * Rein (ohne Datenbank), damit es auch im Browser läuft: components/lernen/geometrie/. Am Server (lib/lernspiele.ts)
 * ist jede „Verstanden?“-Frage eine Karte `gv:<thema>:<kapitel>:<schritt>`, „ja“ = beim ersten Versuch, „fast“ =
 * später geschafft. Ein Kapitel gilt als verstanden, wenn in einer Runde alle seine Fragen geschafft sind.
 *
 * Bezeichnungen wie im Schulbuch: rechter Winkel bei C, Hypotenuse c, Katheten a (bei B) und b (bei A), Höhe h,
 * Abschnitte p (unter a) und q (unter b). Mathe im Text steht zwischen Dollarzeichen („$h² = p · q$“), eine Wurzel als
 * „√(36)“; components/lernen/geometrie/teile.tsx setzt es.
 */
import { mische, zahl } from "./funktionen";
import type { SpielKarte } from "./lernspiele-typen";

export { zahl };
export const GV_TITEL = "Geometrie verstehen";
export const GLEICH = "ja";
export const SPAETER = "fast";

export type Rng = () => number;
export type Teil = "a" | "b" | "c" | "h" | "p" | "q";
export const TEILE: Teil[] = ["a", "b", "c", "h", "p", "q"];
export const TEIL_NAME: Record<Teil, string> = { a: "Kathete a", b: "Kathete b", c: "Hypotenuse c", h: "Höhe h", p: "Abschnitt p", q: "Abschnitt q" };
/** Quadrate und Rechtecke am Dreieck: h² und p · q (Höhensatz), a² und c · p, b² und c · q (Kathetensatz). */
export type Flaeche = "h2" | "pq" | "a2" | "cp" | "b2" | "cq";

/**
 * Das Dreieck: `c` ist die Hypotenuse, `q` der Abschnitt bei A (wo die Höhe auftrifft); daraus folgt alles andere.
 * `w` ist die Verwandlung des Quadrats über a in das Rechteck c · p: 0 Quadrat, 1 geschert, 2 gedreht, 3 Rechteck.
 */
export type Stand = { c: number; q: number; w: number };
/** Was an einem Stück steht: nur der Buchstabe, Buchstabe mit Zahl, „= ?“ (gesucht) oder nichts (Stück verborgen). */
export type Marke = "name" | "wert" | "frage" | "aus";
export type Feld = { x0: number; x1: number; y0: number; y1: number };

/** Was die Figur in einem Schritt zeigt und was man anfassen darf. */
export type Bild = {
  /** der Ausschnitt in Zeichen-Einheiten (die Hypotenuse ist immer 10 breit gezeichnet) */
  feld: Feld;
  /** der Ausschnitt richtet sich nach dem Dreieck und seinen Flächen (für Aufgaben, wo nichts gezogen wird) */
  eng: boolean;
  /** der Griff zum Ziehen: an der Ecke C (wandert auf dem Halbkreis) oder am Fußpunkt H */
  griff: "C" | "H" | null;
  /** in welchen Schritten q einrastet, und wie weit man ziehen darf */
  raster: number;
  grenzen: [number, number];
  marken: Partial<Record<Teil, Marke>>;
  /** diese Stücke treten hervor, die anderen zurück (leer: alle gleich) */
  betont: Teil[];
  /** alles in einer Farbe: die Farbe soll die Antwort nicht verraten */
  farblos: boolean;
  flaechen: Flaeche[];
  /** Kästchen in den Flächen, wenn ihre Seiten ganze Zahlen sind */
  kaestchen: boolean;
  /** in den Flächen steht, wie groß sie sind („h² = 16“); sonst nur ihr Name */
  flaechenZahl: boolean;
  /** der Halbkreis über der Hypotenuse, auf dem C wandert */
  halbkreis: boolean;
  /** gespiegelt gezeichnet: a steht links */
  spiegel: boolean;
  /** die Zeile über der Figur: die Formel mit den Zahlen von jetzt */
  leiste: "aus" | "summe" | "hoehe" | "kathete-a" | "kathete-b" | "pythagoras";
  /** ein Knopf unter der Figur */
  knopf: "verwandeln" | null;
  /** Stücke, auf die man tippen kann (für `tippe`) */
  tippbar: Teil[];
};

/** Eine Rechenaufgabe, die wie im Heft mitgeschrieben wird. */
export type Aufgabe = {
  titel: string;
  gegeben: string;
  gesucht: string;
  /** Zeilen, die schon dastehen (die Rechnung eines anderen bei der Fehlersuche) */
  fremd?: string[];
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
  /** mit diesem Schritt beginnt eine neue Aufgabe im Heft */
  aufgabe?: Aufgabe;
  /** das kommt ins Heft, wenn der Schritt geschafft ist */
  zeilen?: string[];
};
export type Schritt =
  | (Basis & {
      art: "tun";
      /** `spur`: alle Stellen q, an denen der Griff in diesem Schritt schon war */
      fertig: (s: Stand, spur: number[]) => boolean;
      /** Stellen q, die man der Reihe nach anfährt, damit der Schritt geschafft ist (für Test und Probelauf) */
      probe: number[];
    })
  | (Basis & {
      art: "wahl";
      optionen: string[];
      richtig: string;
      tipp: string;
      tipps?: Record<string, string>;
      /** die Antworten bleiben in dieser Reihenfolge */
      fest?: boolean;
    })
  | (Basis & { art: "tippe"; ziel: Teil; tipp: string; tipps?: Partial<Record<Teil, string>> })
  | (Basis & {
      art: "eingabe";
      /** was vor dem Kästchen steht: „$h² = 3 · 12 =$“ */
      vor: string;
      loesung: number;
      einheit?: string;
      tipp: string;
      /** typische falsche Ergebnisse mit ihrem eigenen Tipp */
      fehler?: { wert: number; tipp: string }[];
    });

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
export type ThemaId = "hoehensatz";
export type Thema = {
  id: ThemaId;
  titel: string;
  /** die Formeln des Themas */
  terme: string[];
  kurz: string;
  /** die Fähigkeit im Lernstand (lib/themen) */
  skill: string;
  kapitel: Kapitel[];
};

// ---------- Rechnen ----------

/** Alle sechs Stücke des Dreiecks. */
export function masse(s: { c: number; q: number }): Record<Teil, number> {
  const p = s.c - s.q;
  return { c: s.c, q: s.q, p, h: Math.sqrt(p * s.q), a: Math.sqrt(s.c * p), b: Math.sqrt(s.c * s.q) };
}

const eins = <T>(liste: T[], rng: Rng): T => liste[Math.min(liste.length - 1, Math.floor(rng() * liste.length))];
/** Ganze Zahlen ohne Schwanz („40“ statt „40,000000001“). */
const glatt = (x: number) => Math.round(x * 1e6) / 1e6;

/** Eine getippte Zahl („6,32“, „6.32“). null: keine Zahl. */
export function leseZahl(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

/** Stimmt die Eingabe? Gerundete Ergebnisse gelten auf zwei Nachkommastellen. */
export const eingabeStimmt = (wert: number, loesung: number) => Math.abs(wert - loesung) < 0.0051;

/** Der Tipp zu einer falschen Eingabe: der zum typischen Fehler, zu grobes Runden, sonst der allgemeine. */
export function eingabeTipp(s: Extract<Schritt, { art: "eingabe" }>, wert: number | null): string {
  if (wert === null) return "Tipp eine Zahl ein.";
  const typisch = s.fehler?.find((f) => eingabeStimmt(wert, f.wert));
  if (typisch) return typisch.tipp;
  if (Math.abs(wert - s.loesung) < 0.06 && !Number.isInteger(glatt(s.loesung))) return "Fast. Runde genau auf zwei Nachkommastellen.";
  return s.tipp;
}

// ---------- Bilder ----------

/** Nur das Dreieck, mit dem Maß für c darunter. */
const DREIECK: Feld = { x0: -1.3, x1: 11.3, y0: -2.3, y1: 6.1 };
/** Platz für das Quadrat über h (rechts) und das Rechteck p · q (unten). */
const MIT_HOEHE: Feld = { x0: -1.5, x1: 13.3, y0: -10.1, y1: 6.1 };
/** Platz für die Quadrate über a und b und die Rechtecke c · p und c · q. */
const MIT_KATHETEN: Feld = { x0: -5.9, x1: 15.9, y0: -10.9, y1: 12.7 };
/** nur das Quadrat über a (oder b) mit seinem Rechteck: gleicher Maßstab in der Höhe, aber ohne den leeren Rand */
const NUR_A: Feld = { ...MIT_KATHETEN, x0: -1.7 };
const NUR_B: Feld = { ...MIT_KATHETEN, x1: 11.7 };

const GANZ: Bild = {
  feld: DREIECK,
  eng: false,
  griff: null,
  raster: 0.5,
  grenzen: [1.5, 8.5],
  marken: {},
  betont: [],
  farblos: false,
  flaechen: [],
  kaestchen: false,
  flaechenZahl: true,
  halbkreis: false,
  spiegel: false,
  leiste: "aus",
  knopf: null,
  tippbar: [],
};
const NULL: Stand = { c: 10, q: 6.4, w: 0 };
/** Nur Katheten und Hypotenuse: die Höhe ist noch nicht eingezeichnet. */
const OHNE_HOEHE: Partial<Record<Teil, Marke>> = { h: "aus", p: "aus", q: "aus" };
/** Für eine Aufgabe: gegebene Stücke mit Zahl, das gesuchte mit Fragezeichen, der Rest nur mit Buchstaben. */
function aufgabeMarken(gegeben: Teil[], gesucht: Teil[], rest: Marke = "name"): Partial<Record<Teil, Marke>> {
  const m: Partial<Record<Teil, Marke>> = {};
  for (const t of TEILE) m[t] = gegeben.includes(t) ? "wert" : gesucht.includes(t) ? "frage" : rest;
  return m;
}

const H_SATZ = "$h² = p · q$";
const A_SATZ = "$a² = c · p$";
const B_SATZ = "$b² = c · q$";

// ---------- 1 Das rechtwinklige Dreieck ----------

const teile: Kapitel = {
  id: "teile",
  nr: 1,
  titel: "Das rechtwinklige Dreieck",
  kurz: "Katheten, Hypotenuse, Höhe",
  start: { ...NULL },
  bild: { ...GANZ, griff: "C", raster: 0.1, halbkreis: true },
  merke: [
    "Die zwei Seiten am rechten Winkel heißen Katheten ($a$ und $b$). Die Seite gegenüber ist die Hypotenuse $c$, sie ist die längste.",
    "Die Höhe $h$ geht von C senkrecht hinunter auf die Hypotenuse.",
    "Sie teilt die Hypotenuse in zwei Abschnitte: $p + q = c$.",
  ],
  baue: (rng) => {
    const p = eins([3, 4, 2], rng);
    return [
      {
        id: "ziehen",
        art: "tun",
        text: "Zieh die Ecke C weit nach links und nach rechts. Schau dabei auf den Winkel bei C.",
        bild: { marken: OHNE_HOEHE },
        fertig: (_s, spur) => Math.max(...spur) - Math.min(...spur) >= 3,
        probe: [3, 7],
        danach: "Der Winkel bei C bleibt immer ein rechter Winkel. Die zwei Seiten, die ihn bilden, heißen Katheten: $a$ und $b$. Die Seite gegenüber heißt Hypotenuse: $c$.",
      },
      {
        id: "hypotenuse",
        art: "tippe",
        text: "Tipp auf die Hypotenuse.",
        bild: { marken: OHNE_HOEHE, farblos: true, griff: null, halbkreis: false },
        ziel: "c",
        tipp: "Die Hypotenuse liegt gegenüber vom rechten Winkel. Sie ist die längste Seite.",
        tipps: { a: "Das ist eine Kathete: Sie berührt den rechten Winkel. Die Hypotenuse liegt ihm gegenüber.", b: "Das ist eine Kathete: Sie berührt den rechten Winkel. Die Hypotenuse liegt ihm gegenüber." },
        nachBild: { farblos: false, betont: ["c"] },
        danach: "Genau: $c$ ist die Hypotenuse, die längste Seite. $a$ und $b$ sind die Katheten.",
      },
      {
        id: "hoehe",
        art: "tun",
        text: "Jetzt kommt die Höhe $h$ dazu: von C senkrecht hinunter auf $c$. Zieh C weit nach rechts.",
        bild: { betont: ["h", "p", "q"] },
        fertig: (s) => s.q >= 8,
        probe: [8.2],
        danach: "Die Höhe teilt $c$ in zwei Stücke: links $q$, rechts $p$. Sie heißen Hypotenusenabschnitte. Jetzt ist rechts wenig Platz, darum ist $p$ kurz.",
      },
      {
        id: "summe",
        art: "wahl",
        text: `$c$ ist 10 lang, $p$ ist ${p} lang. Wie lang ist $q$?`,
        setze: { q: 10 - p },
        bild: { griff: null, halbkreis: false, marken: aufgabeMarken(["c", "p"], ["q"]) },
        optionen: [10 - p, 10 + p, 10 * p].map(zahl),
        richtig: zahl(10 - p),
        tipp: "$p$ und $q$ ergeben zusammen die ganze Hypotenuse: $p + q = c$.",
        tipps: { [zahl(10 + p)]: "$q$ ist nur ein Teil von $c$, also kleiner als 10. Zieh $p$ von $c$ ab.", [zahl(10 * p)]: "Hier wird nicht multipliziert: $p + q = c$, also $q = c − p$." },
        nachBild: { marken: aufgabeMarken(["c", "p", "q"], []), leiste: "summe" },
        danach: `$q = c − p = 10 − ${p} = ${10 - p}$. Kennst du $c$ und einen Abschnitt, hast du auch den anderen.`,
      },
      {
        id: "hoehe-finden",
        art: "tippe",
        text: "Diesmal ohne Buchstaben: Tipp auf die Höhe.",
        setze: { q: 3.6 },
        bild: { griff: null, halbkreis: false, farblos: true, marken: { a: "aus", b: "aus", c: "aus", h: "aus", p: "aus", q: "aus" }, tippbar: ["a", "b", "h", "p", "q"] },
        ziel: "h",
        tipp: "Die Höhe geht von der Ecke C senkrecht hinunter auf die Hypotenuse.",
        tipps: { a: "Das ist eine Kathete. Die Höhe geht von C senkrecht hinunter.", b: "Das ist eine Kathete. Die Höhe geht von C senkrecht hinunter.", p: "Das ist ein Stück der Hypotenuse. Die Höhe steht senkrecht darauf.", q: "Das ist ein Stück der Hypotenuse. Die Höhe steht senkrecht darauf." },
        nachBild: { farblos: false, marken: {}, betont: ["h"] },
        danach: "Richtig, das ist die Höhe $h$. Sie steht senkrecht auf der Hypotenuse, darum ist auch unten ein rechter Winkel.",
      },
    ];
  },
};

// ---------- 2 Wer gehört zu wem? ----------

const paare: Kapitel = {
  id: "paare",
  nr: 2,
  titel: "Wer gehört zu wem?",
  kurz: "Jede Kathete hat ihren Abschnitt",
  start: { ...NULL, q: 5 },
  bild: { ...GANZ, griff: "C", raster: 0.5, halbkreis: true },
  merke: [
    "Jede Kathete hat ihren Abschnitt: das Stück der Hypotenuse direkt unter ihr, wie ein Schatten.",
    "$a$ gehört zu $p$ (beide enden bei B). $b$ gehört zu $q$ (beide enden bei A).",
    "Die Höhe $h$ steht genau zwischen $p$ und $q$.",
  ],
  baue: () => [
    {
      id: "blau",
      art: "tun",
      text: "Schau nur auf Blau: die Kathete $a$ und das Stück $p$ darunter. Zieh C nach rechts, bis $p = 2$ ist.",
      bild: { betont: ["a", "p"], marken: { a: "wert", p: "wert" } },
      fertig: (s) => s.q === 8,
      probe: [8],
      danach: "Wird $a$ kürzer, wird auch $p$ kürzer. Stell dir vor, die Sonne scheint genau von oben: Dann ist $p$ der Schatten von $a$. Beide enden in der Ecke B.",
    },
    {
      id: "orange",
      art: "tun",
      text: "Jetzt Orange: Zieh C nach links, bis $q = 2$ ist.",
      bild: { betont: ["b", "q"], marken: { b: "wert", q: "wert" } },
      fertig: (s) => s.q === 2,
      probe: [2],
      danach: "$q$ ist der Schatten von $b$. Beide enden in der Ecke A. Merk dir die Paare: $a$ mit $p$, $b$ mit $q$.",
    },
    {
      id: "zu-a",
      art: "tippe",
      text: "Tipp auf den Abschnitt, der zu $a$ gehört.",
      setze: { q: 6.5 },
      bild: { griff: null, halbkreis: false, farblos: true, marken: { p: "aus", q: "aus" }, tippbar: ["a", "b", "h", "p", "q"] },
      ziel: "p",
      tipp: "Gesucht ist ein Stück der Hypotenuse: das, das direkt unter $a$ liegt.",
      tipps: { q: "Dieses Stück liegt unter $b$. Such den Schatten von $a$: direkt unter $a$, bei der Ecke B." },
      nachBild: { farblos: false, marken: {}, betont: ["a", "p"] },
      danach: "Richtig: Zu $a$ gehört $p$.",
    },
    {
      id: "zu-q",
      art: "tippe",
      text: "Tipp auf die Kathete, die zu $q$ gehört.",
      setze: { q: 3.5 },
      bild: { griff: null, halbkreis: false, farblos: true, marken: { a: "aus", b: "aus" }, tippbar: ["a", "b", "h", "p", "q"] },
      ziel: "b",
      tipp: "Gesucht ist die Kathete, die genau über $q$ steht.",
      tipps: { a: "Diese Kathete steht über $p$. Über $q$ steht die andere." },
      nachBild: { farblos: false, marken: {}, betont: ["b", "q"] },
      danach: "Richtig: Zu $q$ gehört $b$.",
    },
    {
      id: "gespiegelt",
      art: "tippe",
      text: "Achtung, das Dreieck ist jetzt umgedreht gezeichnet. Tipp wieder auf den Abschnitt, der zu $a$ gehört.",
      setze: { q: 6 },
      bild: { griff: null, halbkreis: false, farblos: true, spiegel: true, marken: { p: "aus", q: "aus" }, tippbar: ["a", "b", "h", "p", "q"] },
      ziel: "p",
      tipp: "Such $a$ und nimm das Stück der Hypotenuse direkt darunter.",
      tipps: { q: "Hier steht $a$ links. Der Abschnitt gehört zu der Kathete, unter der er liegt." },
      nachBild: { farblos: false, marken: {}, betont: ["a", "p"] },
      danach: "Auch umgedreht gilt: Der Abschnitt liegt direkt unter seiner Kathete. Verlass dich auf die Lage, nicht auf links und rechts.",
    },
  ],
};

// ---------- 3 Der Höhensatz ----------

const hoehe: Kapitel = {
  id: "hoehe",
  nr: 3,
  titel: "Der Höhensatz",
  kurz: "Quadrat über der Höhe = Rechteck aus p und q",
  start: { ...NULL, q: 5 },
  bild: { ...GANZ, feld: MIT_HOEHE, griff: "H", raster: 1, grenzen: [1, 9], kaestchen: true, marken: { a: "aus", b: "aus", c: "aus", h: "wert", p: "wert", q: "wert" } },
  merke: ["Höhensatz: $h² = p · q$.", "Das Quadrat über der Höhe ist genauso groß wie das Rechteck aus den beiden Abschnitten.", "$h²$ ist erst die Fläche. Die Höhe selbst bekommst du mit der Wurzel: $h = √(p · q)$."],
  baue: (rng) => {
    const z = eins(
      [
        { p: 4, q: 9 },
        { p: 2, q: 8 },
        { p: 3, q: 12 },
      ],
      rng,
    );
    const fl = z.p * z.q;
    const h = Math.sqrt(fl);
    const frage: Partial<Bild> = { griff: null, flaechen: [], leiste: "aus", marken: { a: "aus", b: "aus", c: "aus", h: "frage", p: "wert", q: "wert" } };
    return [
      {
        id: "quadrat",
        art: "tun",
        text: "Über der Höhe steht ein grünes Quadrat. Jede Seite ist so lang wie $h$. Schieb den Punkt H nach rechts, bis $q = 8$ ist.",
        bild: { flaechen: ["h2"] },
        fertig: (s) => s.q === 8,
        probe: [8],
        danach: "Jetzt ist $h = 4$. Im Quadrat liegen $4 · 4 = 16$ Kästchen. Diese Fläche schreibt man $h²$, gesprochen „h hoch 2“.",
      },
      {
        id: "rechteck",
        art: "tun",
        text: "Dazu kommt ein Rechteck aus den zwei Abschnitten: $q$ breit und $p$ hoch. Schieb H langsam nach links bis $q = 2$ und vergleich die zwei Flächen.",
        bild: { flaechen: ["h2", "pq"], leiste: "hoehe" },
        fertig: (s, spur) => s.q <= 2 && new Set(spur).size >= 4,
        probe: [7, 6, 4, 2],
        danach: (s) => `Quadrat und Rechteck sind immer gleich groß, hier beide ${zahl(glatt(s.q * (s.c - s.q)))}. Das ist der Höhensatz: $h² = p · q$.`,
      },
      {
        id: "flaeche",
        art: "wahl",
        text: `$p = ${z.p}$ und $q = ${z.q}$. Wie groß ist $h²$, die Fläche des Quadrats?`,
        setze: { c: z.p + z.q, q: z.q },
        bild: frage,
        optionen: [fl, z.p + z.q, h].map(zahl),
        richtig: zahl(fl),
        tipp: "Höhensatz: $h² = p · q$. Multiplizier die zwei Abschnitte.",
        tipps: { [zahl(z.p + z.q)]: "Nicht zusammenzählen: Die Abschnitte werden multipliziert.", [zahl(h)]: `${zahl(h)} ist schon die Höhe selbst. Gefragt ist $h²$, die Fläche des Quadrats.` },
        nachBild: { flaechen: ["h2", "pq"], leiste: "hoehe" },
        danach: `$h² = p · q = ${z.p} · ${z.q} = ${fl}$.`,
      },
      {
        id: "wurzel",
        art: "wahl",
        text: `Das Quadrat hat die Fläche $h² = ${fl}$. Wie lang ist seine Seite $h$?`,
        bild: { ...frage, flaechen: ["h2"] },
        optionen: [h, fl, fl / 2].map(zahl),
        richtig: zahl(h),
        tipp: `Welche Zahl ergibt mit sich selbst multipliziert ${fl}? Das ist die Wurzel.`,
        tipps: { [zahl(fl)]: `${fl} ist die Fläche. Die Seite bekommst du mit der Wurzel.`, [zahl(fl / 2)]: `Nicht halbieren. Gesucht ist die Wurzel: Welche Zahl mal sich selbst ergibt ${fl}?` },
        nachBild: { flaechen: ["h2", "pq"], marken: { a: "aus", b: "aus", c: "aus", h: "wert", p: "wert", q: "wert" } },
        danach: `$h = √(${fl}) = ${zahl(h)}$, denn $${zahl(h)} · ${zahl(h)} = ${fl}$. Am Ende immer die Wurzel ziehen: Gefragt ist die Länge, nicht die Fläche.`,
      },
      {
        id: "formel",
        art: "wahl",
        text: "Wie heißt der Höhensatz?",
        bild: { griff: null, flaechen: ["h2", "pq"], marken: { a: "aus", b: "aus", c: "aus", h: "name", p: "name", q: "name" } },
        optionen: [H_SATZ, "$h² = p + q$", "$h = p · q$"],
        richtig: H_SATZ,
        tipp: "Denk an das Bild: Quadrat über der Höhe = Rechteck aus den Abschnitten.",
        tipps: { "$h² = p + q$": "Eine Rechteckfläche ist Seite mal Seite, nicht plus.", "$h = p · q$": "$p · q$ ist eine Fläche. Links muss darum auch eine Fläche stehen: $h²$." },
        danach: "Höhe hoch 2 = die beiden Abschnitte miteinander multipliziert.",
      },
    ];
  },
};

// ---------- 4 Der Kathetensatz ----------

const kathete: Kapitel = {
  id: "kathete",
  nr: 4,
  titel: "Der Kathetensatz",
  kurz: "Quadrat über der Kathete = Rechteck unter ihr",
  start: { ...NULL, q: 6 },
  bild: { ...GANZ, feld: MIT_KATHETEN, griff: "H", raster: 1, grenzen: [2, 8], marken: { h: "name", a: "name", b: "name", p: "wert", q: "wert", c: "wert" } },
  merke: ["Kathetensatz: $a² = c · p$ und $b² = c · q$.", "In Worten: Kathete hoch 2 = ganze Hypotenuse mal der Abschnitt unter der Kathete.", "Beide zusammen ergeben den Satz des Pythagoras: $a² + b² = c²$."],
  baue: (rng) => {
    const z = eins(
      [
        { c: 25, p: 9 },
        { c: 16, p: 4 },
        { c: 9, p: 4 },
      ],
      rng,
    );
    const fl = z.c * z.p;
    const a = Math.sqrt(fl);
    const frage: Partial<Bild> = { feld: DREIECK, eng: true, griff: null, flaechen: [], leiste: "aus", marken: aufgabeMarken(["c", "p"], ["a"]) };
    return [
      {
        id: "a",
        art: "tun",
        text: "Über der Kathete $a$ steht ein blaues Quadrat mit der Fläche $a²$. Unter ihrem Abschnitt $p$ hängt ein Rechteck: $p$ breit und so hoch, wie $c$ lang ist. Schieb H hin und her und vergleich die Flächen.",
        bild: { feld: NUR_A, flaechen: ["a2", "cp"], leiste: "kathete-a", betont: ["a", "p", "c"] },
        fertig: (_s, spur) => new Set(spur).size >= 3,
        probe: [5, 7, 4],
        danach: (s) => `Wieder immer gleich groß, hier beide ${zahl(glatt(s.c * (s.c - s.q)))}. Das ist der Kathetensatz: $a² = c · p$.`,
      },
      {
        id: "warum",
        art: "tun",
        text: "Warum ist das so? Tipp auf „Verwandeln“ und schau zu, was mit dem Quadrat passiert.",
        setze: { w: 0 },
        bild: { feld: NUR_A, griff: null, flaechen: ["a2", "cp"], leiste: "kathete-a", betont: ["a", "p", "c"], knopf: "verwandeln" },
        fertig: (s) => s.w === 3,
        probe: [],
        danach: "Das Quadrat wird schräg geschoben, gedreht und noch einmal schräg geschoben. Dabei geht keine Fläche verloren. Am Ende liegt es genau als Rechteck unter $p$.",
      },
      {
        id: "b",
        art: "tun",
        text: "Links ist es genauso: Quadrat über $b$, Rechteck unter $q$. Schieb H, bis $q = 4$ ist.",
        setze: { q: 7, w: 0 },
        bild: { feld: NUR_B, flaechen: ["b2", "cq"], leiste: "kathete-b", betont: ["b", "q", "c"] },
        fertig: (s) => s.q === 4,
        probe: [4],
        danach: "$b² = c · q = 10 · 4 = 40$. Zu $b$ gehört ihr eigener Abschnitt $q$.",
      },
      {
        id: "formel-b",
        art: "wahl",
        text: "Welche Formel stimmt für die Kathete $b$?",
        bild: { griff: null, flaechen: [], farblos: true, marken: {} },
        optionen: [B_SATZ, "$b² = c · p$", "$b² = p · q$"],
        richtig: B_SATZ,
        tipp: "Kathete hoch 2 = ganze Hypotenuse mal der Abschnitt unter dieser Kathete.",
        tipps: { "$b² = c · p$": "Falscher Abschnitt: $p$ liegt unter $a$. Unter $b$ liegt $q$.", "$b² = p · q$": "$p · q$ gehört zum Höhensatz und ergibt $h²$." },
        nachBild: { farblos: false, flaechen: ["b2", "cq"], betont: ["b", "q", "c"] },
        danach: "$b² = c · q$: die ganze Hypotenuse mal der Abschnitt unter $b$.",
      },
      {
        id: "a-quadrat",
        art: "wahl",
        text: `$c = ${z.c}$ und $p = ${z.p}$. Wie groß ist $a²$?`,
        setze: { c: z.c, q: z.c - z.p },
        bild: frage,
        optionen: [fl, z.c + z.p, z.c * (z.c - z.p)].map(zahl),
        richtig: zahl(fl),
        tipp: "Kathetensatz: $a² = c · p$.",
        tipps: { [zahl(z.c + z.p)]: "Nicht zusammenzählen: $a² = c · p$, also mal.", [zahl(z.c * (z.c - z.p))]: `Du hast mit $q = ${z.c - z.p}$ gerechnet. Zu $a$ gehört aber $p = ${z.p}$.` },
        danach: `$a² = c · p = ${z.c} · ${z.p} = ${fl}$.`,
      },
      {
        id: "a-wurzel",
        art: "wahl",
        text: `$a² = ${fl}$. Wie lang ist $a$?`,
        bild: frage,
        optionen: [a, fl, fl / 2].map(zahl),
        richtig: zahl(a),
        tipp: `Zieh die Wurzel: Welche Zahl mal sich selbst ergibt ${fl}?`,
        tipps: { [zahl(fl)]: `${fl} ist $a²$, die Fläche des Quadrats. Die Seite bekommst du mit der Wurzel.`, [zahl(fl / 2)]: "Nicht halbieren, sondern die Wurzel ziehen." },
        nachBild: { marken: aufgabeMarken(["c", "p", "a"], []) },
        danach: `$a = √(${fl}) = ${zahl(a)}$.`,
      },
      {
        id: "beide",
        art: "tun",
        text: "Zum Schluss beide Katheten zugleich. Schieb H und schau auf die zwei Rechtecke unten.",
        setze: { c: 10, q: 6, w: 0 },
        bild: { flaechen: ["a2", "cp", "b2", "cq"], leiste: "pythagoras" },
        fertig: (_s, spur) => new Set(spur).size >= 3,
        probe: [4, 7, 5],
        danach: "Die zwei Rechtecke füllen zusammen immer das Quadrat über $c$. Darum gilt $a² + b² = c²$: Das ist der Satz des Pythagoras.",
      },
    ];
  },
};

// ---------- 5 Welcher Satz passt? ----------

const welcher: Kapitel = {
  id: "welcher",
  nr: 5,
  titel: "Welcher Satz passt?",
  kurz: "Die richtige Formel finden",
  start: { ...NULL },
  bild: { ...GANZ, eng: true },
  merke: [
    "Schau zuerst, welche drei Stücke im Spiel sind: zwei gegebene und das gesuchte.",
    "$h$, $p$ und $q$: Höhensatz. Eine Kathete, $c$ und ihr Abschnitt: Kathetensatz.",
    "Fehlt dir ein Abschnitt, hilft $p + q = c$.",
  ],
  baue: () => {
    const H = `Höhensatz: ${H_SATZ}`;
    const A = `Kathetensatz: ${A_SATZ}`;
    const B = `Kathetensatz: ${B_SATZ}`;
    const drei = [H, A, B];
    const frage = (id: string, gegeben: [Teil, Teil], gesucht: Teil, stand: { c: number; q: number }, richtig: string, danach: string): Schritt => ({
      id,
      art: "wahl",
      fest: true,
      text: `Gegeben sind $${gegeben[0]}$ und $${gegeben[1]}$, gesucht ist $${gesucht}$. Welche Formel brauchst du?`,
      setze: stand,
      bild: { marken: aufgabeMarken(gegeben, [gesucht], "aus") },
      optionen: drei,
      richtig,
      tipp: `Such die Formel, in der genau diese drei Stücke vorkommen: $${gegeben[0]}$, $${gegeben[1]}$ und $${gesucht}$.`,
      danach,
    });
    return [
      frage("h", ["p", "q"], "h", { c: 13, q: 9 }, H, "Im Höhensatz stehen genau $h$, $p$ und $q$."),
      frage("a", ["c", "p"], "a", { c: 16, q: 12 }, A, "Kathete $a$, Hypotenuse $c$ und der Abschnitt $p$ unter $a$: Kathetensatz für $a$."),
      frage("b", ["c", "q"], "b", { c: 20, q: 5 }, B, "Kathete $b$, Hypotenuse $c$ und der Abschnitt $q$ unter $b$: Kathetensatz für $b$."),
      frage("q", ["h", "p"], "q", { c: 13, q: 9 }, H, "Wieder $h$, $p$ und $q$, also der Höhensatz. Diesmal ist ein Abschnitt gesucht: Du formst um zu $q = h² : p$."),
      frage("p", ["a", "c"], "p", { c: 16, q: 7 }, A, "$a$, $c$ und $p$ stehen im Kathetensatz für $a$. Umgeformt: $p = a² : c$."),
      {
        id: "umweg",
        art: "wahl",
        fest: true,
        text: "Eine Falle: Gegeben sind $c$ und $p$, gesucht ist aber die Kathete $b$. Was machst du?",
        setze: { c: 10, q: 6 },
        bild: { marken: aufgabeMarken(["c", "p"], ["b"], "aus") },
        optionen: ["Zuerst $q = c − p$, dann $b² = c · q$", "Gleich $b² = c · p$", `Höhensatz: ${H_SATZ}`],
        richtig: "Zuerst $q = c − p$, dann $b² = c · q$",
        tipp: "Zu $b$ gehört der Abschnitt $q$. Den hast du noch nicht, aber du kannst ihn ausrechnen.",
        tipps: { "Gleich $b² = c · p$": "Das ist der häufigste Fehler: $p$ gehört zu $a$, nicht zu $b$." },
        nachBild: { marken: aufgabeMarken(["c", "p", "q"], ["b"], "aus") },
        danach: "$b$ braucht ihren eigenen Abschnitt $q$. Der ist schnell gefunden: $q = c − p = 10 − 4 = 6$.",
      },
    ];
  },
};

// ---------- 6 Rechnen in drei Schritten ----------

const cm = "cm";

const rechnen: Kapitel = {
  id: "rechnen",
  nr: 6,
  titel: "Rechnen in drei Schritten",
  kurz: "Formel, einsetzen, Wurzel",
  start: { ...NULL },
  bild: { ...GANZ, eng: true },
  merke: ["Immer gleich: 1. Formel aufschreiben. 2. Zahlen einsetzen und ausrechnen. 3. Wurzel ziehen.", "Nach Schritt 2 hast du erst die Fläche ($h²$, $a²$ oder $b²$). Die Länge kommt mit der Wurzel.", "Geht die Wurzel nicht schön auf: Taschenrechner nehmen und auf 2 Nachkommastellen runden."],
  baue: (rng) => {
    const eine = eins(
      [
        { p: 3, q: 12 },
        { p: 2, q: 8 },
        { p: 4, q: 16 },
        { p: 2, q: 18 },
      ],
      rng,
    );
    const h2 = eine.p * eine.q;
    const h = Math.sqrt(h2);
    const zwei = eins(
      [
        { c: 25, p: 16 },
        { c: 16, p: 4 },
        { c: 18, p: 8 },
        { c: 12, p: 3 },
      ],
      rng,
    );
    const a2 = zwei.c * zwei.p;
    const a = Math.sqrt(a2);
    const drei = eins(
      [
        { c: 10, q: 4 },
        { c: 12, q: 5 },
        { c: 10, q: 7 },
      ],
      rng,
    );
    const b2 = drei.c * drei.q;
    const b = Math.sqrt(b2);
    const schritte: Schritt[] = [
      {
        id: "h-formel",
        art: "wahl",
        text: "Schritt 1: Welche Formel passt zu dieser Aufgabe?",
        aufgabe: { titel: "Aufgabe 1", gegeben: `$p = ${eine.p}$ cm, $q = ${eine.q}$ cm`, gesucht: "$h$" },
        setze: { c: eine.p + eine.q, q: eine.q },
        bild: { marken: aufgabeMarken(["p", "q"], ["h"], "aus") },
        optionen: [H_SATZ, A_SATZ, "$h² = p + q$"],
        richtig: H_SATZ,
        tipp: "Im Spiel sind $h$, $p$ und $q$.",
        tipps: { [A_SATZ]: "Hier kommt keine Kathete vor. Im Spiel sind $h$, $p$ und $q$.", "$h² = p + q$": "Im Höhensatz wird multipliziert: Rechteck aus $p$ und $q$." },
        zeilen: [H_SATZ],
        danach: "$h$, $p$ und $q$: Das ist der Höhensatz. Die Formel steht jetzt im Heft.",
      },
      {
        id: "h-quadrat",
        art: "eingabe",
        text: "Schritt 2: Setz die Zahlen ein und rechne aus.",
        bild: { marken: aufgabeMarken(["p", "q"], ["h"], "aus") },
        vor: `$h² = ${eine.p} · ${eine.q} =$`,
        loesung: h2,
        tipp: `Rechne $${eine.p} · ${eine.q}$.`,
        fehler: [{ wert: eine.p + eine.q, tipp: `Mal, nicht plus: $${eine.p} · ${eine.q}$.` }],
        zeilen: [`$h² = ${eine.p} · ${eine.q} = ${h2}$`],
        danach: `$h² = ${h2}$. Das ist erst die Fläche des Quadrats über der Höhe.`,
      },
      {
        id: "h-wurzel",
        art: "eingabe",
        text: "Schritt 3: Zieh die Wurzel.",
        bild: { marken: aufgabeMarken(["p", "q"], ["h"], "aus") },
        vor: `$h = √(${h2}) =$`,
        loesung: h,
        einheit: cm,
        tipp: `Welche Zahl mal sich selbst ergibt ${h2}?`,
        fehler: [
          { wert: h2, tipp: `${h2} ist $h²$. Welche Zahl mal sich selbst ergibt ${h2}?` },
          { wert: h2 / 2, tipp: `Nicht halbieren. Die Wurzel: Welche Zahl mal sich selbst ergibt ${h2}?` },
        ],
        zeilen: [`$h = √(${h2}) = ${zahl(h)}$ cm`],
        nachBild: { marken: aufgabeMarken(["p", "q", "h"], [], "aus") },
        danach: `$h = ${zahl(h)}$ cm. Probe: $${zahl(h)} · ${zahl(h)} = ${h2}$.`,
      },
      {
        id: "a-formel",
        art: "wahl",
        text: "Neue Aufgabe, wieder Schritt 1: Welche Formel passt?",
        aufgabe: { titel: "Aufgabe 2", gegeben: `$c = ${zwei.c}$ cm, $p = ${zwei.p}$ cm`, gesucht: "$a$" },
        setze: { c: zwei.c, q: zwei.c - zwei.p },
        bild: { marken: aufgabeMarken(["c", "p"], ["a"], "aus") },
        optionen: [A_SATZ, "$a² = c · q$", H_SATZ],
        richtig: A_SATZ,
        tipp: "Im Spiel sind die Kathete $a$, die Hypotenuse $c$ und der Abschnitt $p$.",
        tipps: { "$a² = c · q$": "$q$ ist gar nicht gegeben, und es liegt unter $b$. Zu $a$ gehört $p$.", [H_SATZ]: "Im Höhensatz kommt keine Kathete vor. Gesucht ist aber $a$." },
        zeilen: [A_SATZ],
        danach: "Kathete $a$ mit ihrem Abschnitt $p$: Kathetensatz.",
      },
      {
        id: "a-quadrat",
        art: "eingabe",
        text: "Schritt 2: einsetzen und ausrechnen.",
        bild: { marken: aufgabeMarken(["c", "p"], ["a"], "aus") },
        vor: `$a² = ${zwei.c} · ${zwei.p} =$`,
        loesung: a2,
        tipp: `Rechne $${zwei.c} · ${zwei.p}$.`,
        fehler: [{ wert: zwei.c + zwei.p, tipp: `Mal, nicht plus: $${zwei.c} · ${zwei.p}$.` }],
        zeilen: [`$a² = ${zwei.c} · ${zwei.p} = ${a2}$`],
        danach: `$a² = ${a2}$.`,
      },
      {
        id: "a-wurzel",
        art: "eingabe",
        text: "Schritt 3: die Wurzel.",
        bild: { marken: aufgabeMarken(["c", "p"], ["a"], "aus") },
        vor: `$a = √(${a2}) =$`,
        loesung: a,
        einheit: cm,
        tipp: `Welche Zahl mal sich selbst ergibt ${a2}?`,
        fehler: [
          { wert: a2, tipp: `${a2} ist $a²$. Zieh noch die Wurzel.` },
          { wert: a2 / 2, tipp: "Nicht halbieren, sondern die Wurzel ziehen." },
        ],
        zeilen: [`$a = √(${a2}) = ${zahl(a)}$ cm`],
        nachBild: { marken: aufgabeMarken(["c", "p", "a"], [], "aus") },
        danach: `$a = ${zahl(a)}$ cm.`,
      },
      {
        id: "b-quadrat",
        art: "eingabe",
        text: "Dritte Aufgabe, jetzt ohne Hilfe bei der Formel: Wie groß ist $b²$?",
        aufgabe: { titel: "Aufgabe 3", gegeben: `$c = ${drei.c}$ cm, $q = ${drei.q}$ cm`, gesucht: "$b$" },
        setze: { c: drei.c, q: drei.q },
        bild: { marken: aufgabeMarken(["c", "q"], ["b"], "aus") },
        vor: "$b² =$",
        loesung: b2,
        tipp: `Kathetensatz für $b$: ${B_SATZ}.`,
        fehler: [
          { wert: drei.c + drei.q, tipp: `Mal, nicht plus: ${B_SATZ}.` },
          { wert: drei.c * (drei.c - drei.q), tipp: "Du hast mit $p$ gerechnet. Zu $b$ gehört $q$." },
          { wert: drei.q * (drei.c - drei.q), tipp: `Das wäre der Höhensatz. Für die Kathete $b$ gilt ${B_SATZ}.` },
        ],
        zeilen: [B_SATZ, `$b² = ${drei.c} · ${drei.q} = ${b2}$`],
        danach: `$b² = c · q = ${drei.c} · ${drei.q} = ${b2}$.`,
      },
      {
        id: "b-wurzel",
        art: "eingabe",
        text: `Diesmal geht die Wurzel nicht schön auf. Tipp $√(${b2})$ in den Taschenrechner und runde auf 2 Nachkommastellen.`,
        bild: { marken: aufgabeMarken(["c", "q"], ["b"], "aus") },
        vor: `$b = √(${b2}) ≈$`,
        loesung: b,
        einheit: cm,
        tipp: `Am Taschenrechner: die Wurzeltaste, dann ${b2}. Das Ergebnis liegt zwischen ${Math.floor(b)} und ${Math.floor(b) + 1}.`,
        fehler: [
          { wert: b2, tipp: `${b2} ist $b²$. Zieh noch die Wurzel.` },
          { wert: b2 / 2, tipp: "Nicht halbieren, sondern die Wurzel ziehen." },
        ],
        zeilen: [`$b = √(${b2}) ≈ ${zahl(b)}$ cm`],
        nachBild: { marken: aufgabeMarken(["c", "q", "b"], [], "aus") },
        danach: `$b ≈ ${zahl(b)}$ cm. Das Zeichen ≈ heißt „ungefähr“, weil gerundet wurde.`,
      },
    ];
    return schritte;
  },
};

// ---------- 7 Den Abschnitt suchen ----------

const umformen: Kapitel = {
  id: "umformen",
  nr: 7,
  titel: "Den Abschnitt suchen",
  kurz: "Dividieren statt Wurzel ziehen",
  start: { ...NULL },
  bild: { ...GANZ, eng: true },
  merke: ["Ist ein Abschnitt oder $c$ gesucht, wird am Ende dividiert, nicht die Wurzel gezogen.", "Denk an das Rechteck: Fläche durch die bekannte Seite ergibt die andere Seite. $q = h² : p$ und $p = a² : c$.", "Den zweiten Abschnitt gibt es dazu: $q = c − p$."],
  baue: (rng) => {
    const eine = eins(
      [
        { h: 6, p: 4 },
        { h: 6, p: 3 },
        { h: 8, p: 4 },
        { h: 10, p: 5 },
      ],
      rng,
    );
    const h2 = eine.h * eine.h;
    const q = h2 / eine.p;
    const zwei = eins(
      [
        { a: 6, c: 9 },
        { a: 8, c: 16 },
        { a: 10, c: 20 },
        { a: 6, c: 12 },
      ],
      rng,
    );
    const a2 = zwei.a * zwei.a;
    const p2 = a2 / zwei.c;
    const drei = eins(
      [
        { a: 6, p: 4 },
        { a: 4, p: 2 },
        { a: 10, p: 4 },
        { a: 8, p: 4 },
      ],
      rng,
    );
    const a3 = drei.a * drei.a;
    const c3 = a3 / drei.p;
    const bild1: Partial<Bild> = { flaechen: ["h2", "pq"], marken: aufgabeMarken(["h", "p"], ["q"], "aus") };
    return [
      {
        id: "q-quadrat",
        art: "eingabe",
        text: "Diesmal ist ein Abschnitt gesucht. Fang trotzdem gleich an: Wie groß ist $h²$?",
        aufgabe: { titel: "Aufgabe 1", gegeben: `$h = ${eine.h}$ cm, $p = ${eine.p}$ cm`, gesucht: "$q$" },
        setze: { c: eine.p + q, q },
        bild: { ...bild1, flaechenZahl: false },
        vor: `$h² = ${eine.h} · ${eine.h} =$`,
        loesung: h2,
        tipp: `$h²$ heißt $h · h$: Rechne $${eine.h} · ${eine.h}$.`,
        fehler: [{ wert: eine.h * 2, tipp: `$h²$ heißt $h · h$, nicht $h · 2$.` }],
        zeilen: [H_SATZ, `$${h2} = ${eine.p} · q$`],
        danach: `Das grüne Quadrat hat die Fläche ${h2}. Das Rechteck daneben ist genauso groß, und seine eine Seite kennst du: $p = ${eine.p}$.`,
      },
      {
        id: "q-weg",
        art: "wahl",
        text: `Das Rechteck hat die Fläche ${h2} und ist ${eine.p} hoch. Wie findest du seine Breite $q$?`,
        bild: bild1,
        optionen: [`$${h2} : ${eine.p}$`, `$${h2} − ${eine.p}$`, `$√(${h2})$`],
        richtig: `$${h2} : ${eine.p}$`,
        tipp: "Fläche = Seite mal Seite. Kennst du die Fläche und eine Seite, findest du die andere mit der Umkehrung von mal.",
        tipps: { [`$√(${h2})$`]: `Die Wurzel gibt die Seite eines Quadrats, das wäre wieder $h$. Hier ist die Seite eines Rechtecks gesucht.` },
        zeilen: [`$q = ${h2} : ${eine.p}$`],
        danach: "Fläche durch eine Seite ergibt die andere Seite. Diesmal brauchst du keine Wurzel.",
      },
      {
        id: "q",
        art: "eingabe",
        text: "Rechne $q$ aus.",
        bild: bild1,
        vor: `$q = ${h2} : ${eine.p} =$`,
        loesung: q,
        einheit: cm,
        tipp: `Wie oft passt ${eine.p} in ${h2}?`,
        fehler: [{ wert: h2 - eine.p, tipp: "Dividieren, nicht abziehen." }],
        zeilen: [`$q = ${zahl(q)}$ cm`],
        nachBild: { marken: aufgabeMarken(["h", "p", "q"], [], "aus"), leiste: "hoehe" },
        danach: `$q = ${zahl(q)}$ cm. Probe: $p · q = ${eine.p} · ${zahl(q)} = ${h2} = h²$.`,
      },
      {
        id: "p-quadrat",
        art: "eingabe",
        text: "Neue Aufgabe: $a$ und $c$ sind gegeben. Im Kathetensatz $a² = c · p$ fehlt dann nur $p$. Zuerst: Wie groß ist $a²$?",
        aufgabe: { titel: "Aufgabe 2", gegeben: `$a = ${zwei.a}$ cm, $c = ${zwei.c}$ cm`, gesucht: "$p$ und $q$" },
        setze: { c: zwei.c, q: zwei.c - p2 },
        bild: { marken: aufgabeMarken(["a", "c"], ["p", "q"], "aus") },
        vor: `$a² = ${zwei.a} · ${zwei.a} =$`,
        loesung: a2,
        tipp: `$a²$ heißt $a · a$: Rechne $${zwei.a} · ${zwei.a}$.`,
        fehler: [{ wert: zwei.a * 2, tipp: "$a²$ heißt $a · a$, nicht $a · 2$." }],
        zeilen: [A_SATZ, `$${a2} = ${zwei.c} · p$`],
        danach: `$a² = ${a2}$. Das Rechteck unter $p$ ist genauso groß und ${zwei.c} hoch.`,
      },
      {
        id: "p",
        art: "eingabe",
        text: "Wieder: Fläche durch die bekannte Seite. Wie lang ist $p$?",
        bild: { marken: aufgabeMarken(["a", "c"], ["p", "q"], "aus") },
        vor: `$p = ${a2} : ${zwei.c} =$`,
        loesung: p2,
        einheit: cm,
        tipp: `Wie oft passt ${zwei.c} in ${a2}?`,
        fehler: [{ wert: zwei.a, tipp: "Keine Wurzel: Gesucht ist die Seite eines Rechtecks. Dividiere." }],
        zeilen: [`$p = ${a2} : ${zwei.c} = ${zahl(p2)}$ cm`],
        nachBild: { marken: aufgabeMarken(["a", "c", "p"], ["q"], "aus") },
        danach: `$p = ${zahl(p2)}$ cm.`,
      },
      {
        id: "q-rest",
        art: "eingabe",
        text: "Und $q$? Dafür brauchst du keinen Satz mehr.",
        bild: { marken: aufgabeMarken(["a", "c", "p"], ["q"], "aus") },
        vor: "$q = c − p =$",
        loesung: zwei.c - p2,
        einheit: cm,
        tipp: `$p$ und $q$ ergeben zusammen $c$: Rechne $${zwei.c} − ${zahl(p2)}$.`,
        fehler: [{ wert: zwei.c + p2, tipp: "Abziehen, nicht dazuzählen: $q$ ist der Rest von $c$." }],
        zeilen: [`$q = ${zwei.c} − ${zahl(p2)} = ${zahl(zwei.c - p2)}$ cm`],
        nachBild: { marken: aufgabeMarken(["a", "c", "p", "q"], [], "aus"), leiste: "summe" },
        danach: `$q = ${zahl(zwei.c - p2)}$ cm. Ein Abschnitt und $c$ reichen immer für den anderen.`,
      },
      {
        id: "c",
        art: "eingabe",
        text: "Letzte Aufgabe: Diesmal fehlt die Hypotenuse. Es gilt wieder $a² = c · p$. Wie lang ist $c$?",
        aufgabe: { titel: "Aufgabe 3", gegeben: `$a = ${drei.a}$ cm, $p = ${drei.p}$ cm`, gesucht: "$c$" },
        setze: { c: c3, q: c3 - drei.p },
        bild: { marken: aufgabeMarken(["a", "p"], ["c"], "aus") },
        vor: "$c = a² : p =$",
        loesung: c3,
        einheit: cm,
        tipp: `Zuerst $a² = ${drei.a} · ${drei.a} = ${a3}$, dann $${a3} : ${drei.p}$.`,
        fehler: [
          { wert: a3, tipp: `${a3} ist $a²$. Teil es noch durch $p = ${drei.p}$.` },
          { wert: a3 * drei.p, tipp: "Dividieren, nicht multiplizieren: Fläche durch die bekannte Seite." },
        ],
        zeilen: [A_SATZ, `$${a3} = c · ${drei.p}$`, `$c = ${a3} : ${drei.p} = ${zahl(c3)}$ cm`],
        nachBild: { marken: aufgabeMarken(["a", "p", "c"], [], "aus") },
        danach: `$c = ${zahl(c3)}$ cm. Dieselbe Idee wie vorher: Fläche $a²$ durch die bekannte Seite.`,
      },
    ];
  },
};

// ---------- 8 Alle Stücke berechnen ----------

const alles: Kapitel = {
  id: "alles",
  nr: 8,
  titel: "Alle Stücke berechnen",
  kurz: "Aus zwei Stücken das ganze Dreieck",
  start: { ...NULL },
  bild: { ...GANZ, eng: true },
  merke: ["Aus zwei Stücken bekommst du alle anderen: zuerst $c$ oder den fehlenden Abschnitt, dann $h$, $a$ und $b$.", "Der häufigste Fehler ist der falsche Abschnitt: $a$ rechnet mit $p$, $b$ rechnet mit $q$.", "Probe am Schluss: $a² + b² = c²$ muss stimmen."],
  baue: (rng) => {
    const z = eins(
      [
        { p: 16, q: 9 },
        { p: 2, q: 8 },
        { p: 4, q: 9 },
      ],
      rng,
    );
    const c = z.p + z.q;
    const m = masse({ c, q: z.q });
    const f = eins(
      [
        { c: 18, p: 2 },
        { c: 16, p: 4 },
        { c: 27, p: 3 },
      ],
      rng,
    );
    const fq = f.c - f.p;
    const fa = Math.sqrt(f.c * f.p);
    const wurzel = (x: number, name: string) => (Number.isInteger(glatt(Math.sqrt(x))) ? `$${name} = √(${x}) = ${zahl(Math.sqrt(x))}$ cm` : `$${name} = √(${x}) ≈ ${zahl(Math.sqrt(x))}$ cm`);
    const runden = Number.isInteger(glatt(m.a)) ? "" : " Runde auf 2 Nachkommastellen.";
    return [
      {
        id: "c",
        art: "eingabe",
        text: "Aus $p$ und $q$ kannst du alle anderen Stücke ausrechnen. Fang mit der Hypotenuse an.",
        aufgabe: { titel: "Aufgabe 1", gegeben: `$p = ${z.p}$ cm, $q = ${z.q}$ cm`, gesucht: "$c$, $h$, $a$ und $b$" },
        setze: { c, q: z.q },
        bild: { marken: aufgabeMarken(["p", "q"], ["c"]) },
        vor: "$c = p + q =$",
        loesung: c,
        einheit: cm,
        tipp: "Die zwei Abschnitte ergeben zusammen die Hypotenuse.",
        fehler: [{ wert: z.p * z.q, tipp: "Hier zusammenzählen: $c = p + q$. Das Produkt $p · q$ kommt gleich beim Höhensatz." }],
        zeilen: [`$c = ${z.p} + ${z.q} = ${c}$ cm`],
        nachBild: { marken: aufgabeMarken(["p", "q", "c"], []) },
        danach: `$c = ${c}$ cm.`,
      },
      {
        id: "h",
        art: "eingabe",
        text: "Jetzt die Höhe $h$. Welcher Satz verbindet $h$ mit $p$ und $q$? Denk an die Wurzel.",
        bild: { marken: aufgabeMarken(["p", "q", "c"], ["h"]) },
        vor: "$h =$",
        loesung: m.h,
        einheit: cm,
        tipp: `Höhensatz: $h² = p · q = ${z.p} · ${z.q}$. Dann die Wurzel.`,
        fehler: [
          { wert: z.p * z.q, tipp: `${z.p * z.q} ist $h²$. Zieh noch die Wurzel.` },
          { wert: c, tipp: "Das ist $p + q$, also $c$. Für die Höhe: $h² = p · q$." },
        ],
        zeilen: [`$h² = ${z.p} · ${z.q} = ${z.p * z.q}$`, wurzel(z.p * z.q, "h")],
        nachBild: { marken: aufgabeMarken(["p", "q", "c", "h"], []) },
        danach: `$h² = ${z.p * z.q}$, also $h = ${zahl(m.h)}$ cm.`,
      },
      {
        id: "a",
        art: "eingabe",
        text: `Die Kathete $a$: Sie liegt über $p$.${runden}`,
        bild: { marken: aufgabeMarken(["p", "q", "c", "h"], ["a"]) },
        vor: "$a =$",
        loesung: m.a,
        einheit: cm,
        tipp: `Kathetensatz: $a² = c · p = ${c} · ${z.p}$. Dann die Wurzel.`,
        fehler: [
          { wert: c * z.p, tipp: `${c * z.p} ist $a²$. Zieh noch die Wurzel.` },
          { wert: m.b, tipp: "Das ist $b$: Du hast mit $q$ gerechnet. Zu $a$ gehört $p$." },
        ],
        zeilen: [`$a² = ${c} · ${z.p} = ${c * z.p}$`, wurzel(c * z.p, "a")],
        nachBild: { marken: aufgabeMarken(["p", "q", "c", "h", "a"], []) },
        danach: `$a² = c · p = ${c * z.p}$, also $a = ${zahl(m.a)}$ cm.`,
      },
      {
        id: "b",
        art: "eingabe",
        text: `Und die Kathete $b$.${runden}`,
        bild: { marken: aufgabeMarken(["p", "q", "c", "h", "a"], ["b"]) },
        vor: "$b =$",
        loesung: m.b,
        einheit: cm,
        tipp: `Kathetensatz: $b² = c · q = ${c} · ${z.q}$. Dann die Wurzel.`,
        fehler: [
          { wert: c * z.q, tipp: `${c * z.q} ist $b²$. Zieh noch die Wurzel.` },
          { wert: m.a, tipp: "Das ist $a$. Zu $b$ gehört der Abschnitt $q$." },
        ],
        zeilen: [`$b² = ${c} · ${z.q} = ${c * z.q}$`, wurzel(c * z.q, "b")],
        nachBild: { marken: aufgabeMarken(["p", "q", "c", "h", "a", "b"], []) },
        danach: `Alle sechs Stücke sind da. Probe mit Pythagoras: $a² + b² = ${c * z.p} + ${c * z.q} = ${c * c} = c²$.`,
      },
      {
        id: "fehler",
        art: "wahl",
        text: "Fehlersuche: Jonas hat diese Aufgabe gerechnet, aber sein Ergebnis stimmt nicht. Was hat er falsch gemacht?",
        aufgabe: { titel: "Aufgabe 2: Jonas rechnet", gegeben: `$c = ${f.c}$ cm, $p = ${f.p}$ cm`, gesucht: "$a$", fremd: [`$q = ${f.c} − ${f.p} = ${fq}$`, `$a² = c · q = ${f.c} · ${fq} = ${f.c * fq}$`, `$a ≈ ${zahl(Math.sqrt(f.c * fq))}$ cm`] },
        setze: { c: f.c, q: fq },
        bild: { marken: aufgabeMarken(["c", "p"], ["a"]) },
        optionen: ["Er hat mit $q$ gerechnet statt mit $p$", "Er hat die Wurzel vergessen", "Er hat $q$ falsch ausgerechnet"],
        richtig: "Er hat mit $q$ gerechnet statt mit $p$",
        tipp: "Schau auf seine zweite Zeile: Welcher Abschnitt gehört zur Kathete $a$?",
        tipps: { "Er hat die Wurzel vergessen": `Die Wurzel hat er gezogen: $√(${f.c * fq}) ≈ ${zahl(Math.sqrt(f.c * fq))}$. Der Fehler passiert früher.`, "Er hat $q$ falsch ausgerechnet": `$q = ${f.c} − ${f.p} = ${fq}$ stimmt. Aber braucht er $q$ überhaupt?` },
        danach: "Zu $a$ gehört $p$. Jonas hat zuerst $q$ ausgerechnet und dann damit weitergerechnet. So bekommt er $b$ statt $a$.",
      },
      {
        id: "richtig",
        art: "eingabe",
        text: "Rechne es richtig: Wie lang ist $a$?",
        bild: { marken: aufgabeMarken(["c", "p"], ["a"]) },
        vor: "$a =$",
        loesung: fa,
        einheit: cm,
        tipp: `$a² = c · p = ${f.c} · ${f.p}$. Dann die Wurzel.`,
        fehler: [{ wert: f.c * f.p, tipp: `${f.c * f.p} ist $a²$. Zieh noch die Wurzel.` }],
        zeilen: ["Richtig ist:", `$a² = c · p = ${f.c} · ${f.p} = ${f.c * f.p}$`, `$a = √(${f.c * f.p}) = ${zahl(fa)}$ cm`],
        nachBild: { marken: aufgabeMarken(["c", "p", "a"], []) },
        danach: `$a = ${zahl(fa)}$ cm, nicht ${zahl(Math.sqrt(f.c * fq))} cm.`,
      },
    ];
  },
};

// ---------- 9 Im Alltag ----------

const m = "m";

const text: Kapitel = {
  id: "text",
  nr: 9,
  titel: "Im Alltag",
  kurz: "Textaufgabe: das Zelt",
  start: { ...NULL },
  bild: { ...GANZ, eng: true },
  merke: ["Textaufgabe: zuerst eine Skizze machen, dann die Wörter in Buchstaben übersetzen.", "„Wie hoch“ ist die Höhe $h$. Der Punkt „genau unter der Spitze“ ist der Fußpunkt H: Er teilt den Boden in $p$ und $q$.", "Am Ende die Einheit dazuschreiben und einen Antwortsatz."],
  baue: (rng) => {
    const z = eins(
      [
        { h: 2, q: 1 },
        { h: 3, q: 1 },
        { h: 6, q: 3 },
      ],
      rng,
    );
    const h2 = z.h * z.h;
    const p = h2 / z.q;
    const c = p + z.q;
    const b = Math.sqrt(c * z.q);
    const a = Math.sqrt(c * p);
    const stand = { c, q: z.q };
    return [
      {
        id: "lesen",
        art: "wahl",
        text: `Ein Zelt ist von vorne ein rechtwinkliges Dreieck, der rechte Winkel ist oben an der Spitze. Die Spitze ist ${z.h} m über dem Boden. Der Punkt am Boden genau unter der Spitze ist ${z.q} m vom linken Rand entfernt. Welche Stücke kennst du?`,
        aufgabe: { titel: "Das Zelt", gegeben: `Spitze ${z.h} m hoch, ${z.q} m vom linken Rand`, gesucht: "Breite und beide Zeltseiten" },
        setze: stand,
        bild: { marken: {} },
        optionen: [`$h = ${z.h}$ und $q = ${z.q}$`, `$a = ${z.h}$ und $b = ${z.q}$`, `$c = ${z.h}$ und $p = ${z.q}$`],
        richtig: `$h = ${z.h}$ und $q = ${z.q}$`,
        tipp: "Wie hoch die Spitze über dem Boden ist, misst man senkrecht. Welches Stück im Dreieck steht senkrecht auf dem Boden?",
        tipps: { [`$a = ${z.h}$ und $b = ${z.q}$`]: "$a$ und $b$ sind die schrägen Zeltseiten. Die sind gesucht. „Über dem Boden“ misst man senkrecht.", [`$c = ${z.h}$ und $p = ${z.q}$`]: "$c$ ist der ganze Boden, also die Breite. Die ist gesucht." },
        zeilen: [`$h = ${z.h}$ m, $q = ${z.q}$ m`],
        nachBild: { marken: aufgabeMarken(["h", "q"], []) },
        danach: `Die Höhe der Spitze ist $h = ${z.h}$ m. Vom linken Rand bis unter die Spitze ist der Abschnitt $q = ${z.q}$ m.`,
      },
      {
        id: "p",
        art: "eingabe",
        text: "Du kennst $h$ und $q$. Welcher Satz verbindet sie mit $p$? Rechne $p$ aus.",
        bild: { marken: aufgabeMarken(["h", "q"], ["p"]) },
        vor: "$p =$",
        loesung: p,
        einheit: m,
        tipp: `Höhensatz: $h² = p · q$, also $${h2} = p · ${z.q}$. Dividiere.`,
        fehler: [{ wert: z.h * z.q, tipp: `Zuerst $h² = ${z.h} · ${z.h} = ${h2}$, dann durch $q$ dividieren.` }],
        zeilen: [H_SATZ, `$${h2} = p · ${z.q}$`, `$p = ${h2} : ${z.q} = ${zahl(p)}$ m`],
        nachBild: { marken: aufgabeMarken(["h", "q", "p"], []) },
        danach: `$p = h² : q = ${h2} : ${z.q} = ${zahl(p)}$ m.`,
      },
      {
        id: "breite",
        art: "eingabe",
        text: "Wie breit ist das Zelt am Boden?",
        bild: { marken: aufgabeMarken(["h", "q", "p"], ["c"]) },
        vor: "$c = p + q =$",
        loesung: c,
        einheit: m,
        tipp: "Die Breite ist die ganze Hypotenuse: beide Abschnitte zusammen.",
        zeilen: [`$c = ${zahl(p)} + ${z.q} = ${zahl(c)}$ m`],
        nachBild: { marken: aufgabeMarken(["h", "q", "p", "c"], []) },
        danach: `Das Zelt ist ${zahl(c)} m breit.`,
      },
      {
        id: "links",
        art: "eingabe",
        text: "Wie lang ist die linke Zeltseite $b$? Runde auf 2 Nachkommastellen.",
        bild: { marken: aufgabeMarken(["h", "q", "p", "c"], ["b"]) },
        vor: "$b =$",
        loesung: b,
        einheit: m,
        tipp: `Kathetensatz: $b² = c · q = ${zahl(c)} · ${z.q}$. Dann die Wurzel.`,
        fehler: [
          { wert: c * z.q, tipp: `${zahl(c * z.q)} ist $b²$. Zieh noch die Wurzel.` },
          { wert: a, tipp: "Das ist die rechte Seite $a$. Zur linken Seite $b$ gehört $q$." },
        ],
        zeilen: [`$b² = ${zahl(c)} · ${z.q} = ${zahl(c * z.q)}$`, `$b = √(${zahl(c * z.q)}) ≈ ${zahl(b)}$ m`],
        nachBild: { marken: aufgabeMarken(["h", "q", "p", "c", "b"], []) },
        danach: `$b ≈ ${zahl(b)}$ m.`,
      },
      {
        id: "rechts",
        art: "eingabe",
        text: "Und die rechte Zeltseite $a$?",
        bild: { marken: aufgabeMarken(["h", "q", "p", "c", "b"], ["a"]) },
        vor: "$a =$",
        loesung: a,
        einheit: m,
        tipp: `Kathetensatz: $a² = c · p = ${zahl(c)} · ${zahl(p)}$. Dann die Wurzel.`,
        fehler: [
          { wert: c * p, tipp: `${zahl(c * p)} ist $a²$. Zieh noch die Wurzel.` },
          { wert: b, tipp: "Das ist die linke Seite $b$. Zur rechten Seite $a$ gehört $p$." },
        ],
        zeilen: [`$a² = ${zahl(c)} · ${zahl(p)} = ${zahl(c * p)}$`, `$a = √(${zahl(c * p)}) ≈ ${zahl(a)}$ m`],
        nachBild: { marken: aufgabeMarken(["h", "q", "p", "c", "b", "a"], []) },
        danach: `Geschafft. Antwort: Das Zelt ist ${zahl(c)} m breit, die Zeltseiten sind ${zahl(b)} m und ${zahl(a)} m lang.`,
      },
    ];
  },
};

export const THEMEN: Thema[] = [
  {
    id: "hoehensatz",
    titel: "Höhensatz und Kathetensatz",
    terme: ["h² = p · q", "a² = c · p"],
    kurz: "Rechtwinkliges Dreieck: Quadrate, die zu Rechtecken werden",
    skill: "mathe.pythagoras.hoehensatz",
    kapitel: [teile, paare, hoehe, kathete, welcher, rechnen, umformen, alles, text],
  },
];

/**
 * Der Ausschnitt, den die Figur zeigt. Mit `eng` gerade so groß wie das Dreieck mit seinen Flächen und Schildern:
 * In den Rechenkapiteln bleibt so am Handy Platz für Heft und Ziffernblock.
 */
export function feldVon(bild: Bild, stand: Stand): Feld {
  if (!bild.eng) return bild.feld;
  const qn = (stand.q * 10) / stand.c;
  const pn = 10 - qn;
  const hn = Math.sqrt(Math.max(0, qn * pn));
  const hat = (f: Flaeche) => bild.flaechen.includes(f);
  const unten = hat("pq") || hat("cp") || hat("cq");
  const feld = { x0: -1.3, x1: 11.3, y0: unten ? -1.2 : -2.3, y1: hn + 0.9 };
  if (hat("h2")) feld.x1 = Math.max(feld.x1, qn + hn + 0.6);
  if (hat("pq")) feld.y0 = Math.min(feld.y0, -pn - 0.5);
  if (hat("cp") || hat("cq")) feld.y0 = -10.6;
  if (hat("a2")) {
    feld.x1 = Math.max(feld.x1, 10 + hn + 0.6);
    feld.y1 = Math.max(feld.y1, hn + pn + 0.6);
  }
  if (hat("b2")) {
    feld.x0 = Math.min(feld.x0, -hn - 0.6);
    feld.y1 = Math.max(feld.y1, hn + qn + 0.6);
  }
  return feld;
}

export const themaVon = (id: string) => THEMEN.find((t) => t.id === id);
export const kapitelVon = (thema: string, id: string) => themaVon(thema)?.kapitel.find((k) => k.id === id);

/** Das Bild eines Schritts: das des Kapitels, darüber das des Schritts, darüber (wenn geschafft) das Danach. */
export function bildVon(kapitel: Kapitel, schritt: Schritt, geschafft: boolean): Bild {
  const bild = { ...kapitel.bild, ...schritt.bild, ...(geschafft ? schritt.nachBild : null) };
  // bei „Tipp auf …“ ohne eigene Liste: alles, was man sieht
  if (schritt.art === "tippe" && !geschafft && !bild.tippbar.length) bild.tippbar = TEILE.filter((t) => sichtbar(bild, t));
  if (geschafft) bild.tippbar = [];
  return bild;
}

/** Ist das Stück in diesem Bild gezeichnet? Ohne Höhe gibt es auch keine Abschnitte; c ist dann die ganze Hypotenuse. */
export function sichtbar(bild: Bild, t: Teil): boolean {
  const hoehe = bild.marken.h !== "aus" || bild.marken.p !== "aus" || bild.marken.q !== "aus" || bild.tippbar.includes("h");
  if (t === "h" || t === "p" || t === "q") return hoehe;
  if (t === "c") return !hoehe || bild.marken.c !== "aus";
  return true;
}

// ---------- Karten und Stand (für den Server) ----------

/** Die Schritte eines Kapitels, wie man sie spielt: die Antworten gemischt (im Kapitel steht die richtige vorne). */
export function baueKapitel(kapitel: Kapitel, rng: Rng): Schritt[] {
  return kapitel.baue(rng).map((s) => (s.art === "wahl" && !s.fest ? { ...s, optionen: mische(s.optionen, rng) } : s));
}

export const gvKey = (thema: string, kapitel: string, schritt: string) => `gv:${thema}:${kapitel}:${schritt}`;
export function vonGvKey(key: string): { thema: string; kapitel: string; schritt: string } | null {
  const m = /^gv:([a-z-]+):([a-z-]+):([a-z0-9-]+)$/.exec(key);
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
  return fragenVon(kapitel).map((id) => ({ key: gvKey(thema.id, kapitel.id, id), skill: thema.skill, vor: "", nach: "", faecher: [], richtig: GLEICH, loesung: `${thema.titel}: ${kapitel.titel}`, regel: kapitel.merke[0].replaceAll("$", "") }));
}

export type GvStand = {
  /** Kapitel, bei denen in einer Runde alle Fragen geschafft wurden: „hoehensatz:hoehe“ */
  verstanden: string[];
  /** Kapitel mit mindestens einer geschafften Frage, aber noch nicht allen */
  begonnen: string[];
};

/** Stand aus den beendeten Runden. */
export function gvStand(runden: { antworten: { key: string; wahl: string }[] }[]): GvStand {
  const verstanden = new Set<string>();
  const begonnen = new Set<string>();
  for (const r of runden) {
    const je = new Map<string, Set<string>>();
    for (const a of r.antworten) {
      const k = vonGvKey(a.key);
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

/** Wie viele Kapitel es gibt (für die Kachel). */
export const GV_KAPITEL = THEMEN.reduce((n, t) => n + t.kapitel.length, 0);
