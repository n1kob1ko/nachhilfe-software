/**
 * Textinterpretation (Oberstufe, SRDP): the student interprets a whole story of about 100 lines in about
 * 500 words, quoting with line numbers („…“ (Z. 12)). The assignment is a Textarbeit (lib/texts.ts, Textsorte
 * "Textinterpretation"); the story the teacher pasted lives in lib/textinterpretation-store.ts.
 *
 * Everything here is pure and works without KI, in the browser and on the server: the line numbering, the
 * Schreibplan with its word budget, the default Arbeitsauftrag, the Hinweise on a written text and the short
 * Teilübungen the builder makes for one part of an interpretation.
 *
 * The Hinweise are hints, never a grade. Anything that could be right is never called wrong: a quote that
 * is not found word for word (shortened, adapted to the sentence) is simply not checked.
 */
import { blockText, countWords, type TextDoc } from "./text-doc";
import type { TaskDraft } from "./tasks";
import { BEISPIEL_GESCHICHTE, BEISPIEL_QUELLE } from "./textinterpretation-beispiel";

export const INTERPRETATION_KIND = "Textinterpretation";
export const TEXTINTERPRETATION_SKILL = "deutsch.os.matura.textinterpretation";
/** The skill itself or one of its Teilfähigkeiten. */
export const isInterpretationSkill = (id: string | null | undefined) => Boolean(id && (id === TEXTINTERPRETATION_SKILL || id.startsWith(`${TEXTINTERPRETATION_SKILL}.`)));

export const DEFAULT_TARGET = 500;
export const MIN_TARGET = 150;
export const MAX_TARGET = 1500;
export const MAX_STORY_CHARS = 40_000;
export const MAX_STORY_LINES = 400;
/** Below this the story is too short for an interpretation with line numbers. */
export const MIN_STORY_LINES = 5;

/** Kinds of text that are interpreted, with the forms the Arbeitsauftrag needs. */
export const STORY_KINDS = {
  Kurzgeschichte: { zu: "zur", des: "der Kurzgeschichte", nom: "Die Kurzgeschichte" },
  Erzählung: { zu: "zur", des: "der Erzählung", nom: "Die Erzählung" },
  Parabel: { zu: "zur", des: "der Parabel", nom: "Die Parabel" },
  Anekdote: { zu: "zur", des: "der Anekdote", nom: "Die Anekdote" },
  Fabel: { zu: "zur", des: "der Fabel", nom: "Die Fabel" },
  Märchen: { zu: "zum", des: "des Märchens", nom: "Die Geschichte" },
  Romanauszug: { zu: "zum", des: "des Romanauszugs", nom: "Die Geschichte" },
  Gedicht: { zu: "zum", des: "des Gedichts", nom: "Das Gedicht" },
  Ballade: { zu: "zur", des: "der Ballade", nom: "Die Ballade" },
} as const;
export type StoryKind = keyof typeof STORY_KINDS;
export const isStoryKind = (x: unknown): x is StoryKind => typeof x === "string" && x in STORY_KINDS;

/** Gedicht and Ballade are quoted by verse: „…“ (V. 12) instead of (Z. 12) (niko, 12.12.2026). */
export const istVers = (k: unknown): boolean => k === "Gedicht" || k === "Ballade";
/** The words for a place in the text: Zeile or Vers. */
export const stelleWort = (vers: boolean) =>
  vers
    ? ({ kurz: "V.", ein: "Vers", mehr: "Verse", mit: "Versen", angabe: "Versangabe", angaben: "Versangaben" } as const)
    : ({ kurz: "Z.", ein: "Zeile", mehr: "Zeilen", mit: "Zeilen", angabe: "Zeilenangabe", angaben: "Zeilenangaben" } as const);
/** What to look at in the form of a poem; a Ballade tells a story. */
const versForm = (k: StoryKind) =>
  k === "Ballade"
    ? "Strophen, Verse, Reimschema und Rhythmus. Merkmale der Ballade: erzählendes Gedicht, wörtliche Rede, Spannung, dramatisches Ende"
    : "Strophen, Verse, Reimschema, Metrum oder Rhythmus, lyrisches Ich, Enjambement, Refrain";

// ---------- the story and its line numbers ----------

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F­​]/g;

/**
 * The story as pasted: line breaks stay exactly where they were. Only Windows line ends, control
 * characters, spaces at the end of a line and empty lines before the first and after the last line go.
 */
export function cleanStory(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL, "")
    .replace(/\t/g, "    ")
    .split("\n")
    .map((l) => l.replace(/\s+$/u, ""))
    .join("\n")
    .replace(/^\n+|\n+$/g, "");
}

/** One printed line: its number (null for an empty line that is not counted) and whether the number is shown. */
export type StoryLine = { n: number | null; text: string; shown: boolean };

/**
 * The lines of the story with their numbers. Empty lines are not counted unless `countBlank` (then they
 * get a number like every other line). A number is shown every 5 lines (5, 10, 15, …), as on a school sheet.
 */
export function numberedLines(text: string, countBlank = false): StoryLine[] {
  const clean = cleanStory(text);
  if (!clean) return [];
  let n = 0;
  return clean.split("\n").map((line) => {
    if (!line.trim() && !countBlank) return { n: null, text: "", shown: false };
    n++;
    return { n, text: line, shown: n % 5 === 0 };
  });
}

/** The number of the last line. */
export const lastLine = (lines: StoryLine[]) => lines.reduce((m, l) => (l.n !== null && l.n > m ? l.n : m), 0);

/** "Z. 5", "Z. 38f.", "Z. 11–13"; for a poem "V. 5". */
export function lineLabel(from: number, to = from, vers = false): string {
  const z = vers ? "V." : "Z.";
  if (to <= from) return `${z} ${from}`;
  if (to === from + 1) return `${z} ${from}f.`;
  return `${z} ${from}–${to}`;
}

// ---------- Schreibplan and word budget ----------

export type TeilKey = "einleitung" | "inhalt" | "form" | "sprache" | "figur" | "deutung" | "schluss";
/** The parts of the Aufbau „Einleitung und vier Operatoren“. */
export type OpKey = "einleitung" | "op1" | "op2" | "op3" | "op4";
/** The parts of the Aufbau „Arbeitsaufträge mit Satzbudget“. */
export type SatzKey = "einleitung" | "inhalt" | "formsprache" | "deuten" | "aktualitaet" | "schluss";
/** `saetze`: how many sentences the part has, only with the Satzbudget. */
export type PlanPart = { key: TeilKey | OpKey | SatzKey; title: string; hint: string; words: number; saetze?: string };

/**
 * How the interpretation is built: the seven parts of the SRDP ("teile", the default), or a short Einleitung and the
 * four Operatoren many schools use (niko, 17.11.2026, from a Professorin of an HTL): OP1 Inhalt, OP2 Form und Sprache,
 * OP3 Deuten, OP4 Aktualität und Stellungnahme, about 550 words.
 *
 * "saetze" (niko, 12.12.2026, from the Gesamtüberblick of a Lehrkraft): for someone who does not know how to reach the
 * length, the plan counts sentences instead of words. Einleitung 1–2 sentences, Inhalt 6, each of the three other
 * Arbeitsaufträge two paragraphs of 5 sentences (the 5-Satz-Kette), Schluss 3: about 41 sentences for 600 words, the
 * 540 to 660 words of a Schularbeit.
 */
export type Aufbau = "teile" | "operatoren" | "saetze";
export const AUFBAU_NAMEN: Record<Aufbau, string> = { teile: "Sieben Teile (Matura)", operatoren: "Einleitung und 4 Operatoren", saetze: "Arbeitsaufträge mit Satzbudget" };
export const isAufbau = (x: unknown): x is Aufbau => x === "teile" || x === "operatoren" || x === "saetze";
export const cleanAufbau = (x: unknown): Aufbau => (isAufbau(x) ? x : "teile");
/** The word target an Aufbau starts with. */
export const AUFBAU_TARGET: Record<Aufbau, number> = { teile: 500, operatoren: 550, saetze: 600 };

/** The seven parts of a school interpretation, with their share of the words. */
const PARTS: { key: TeilKey; title: string; share: number; hint: (k: StoryKind) => string }[] = [
  { key: "einleitung", title: "Einleitung", share: 0.1, hint: () => "Autor oder Autorin, Titel, Textsorte, Thema, wenn bekannt das Erscheinungsjahr. Am Ende deine Deutungshypothese: Was will der Text wohl zeigen?" },
  { key: "inhalt", title: "Inhaltsangabe", share: 0.15, hint: () => "Kurz und im Präsens. Nur das Wichtigste, ohne Zitate und ohne Wertung." },
  { key: "form", title: "Form und Aufbau", share: 0.15, hint: (k) => (istVers(k) ? `${versForm(k)}. Abschnitte mit Versen, z. B. V. 1–8, V. 9–16.` : `Erzählform und Aufbau (z. B. kreisförmig: Anfang und Ende spiegeln sich). Merkmale ${STORY_KINDS[k].des}. Abschnitte mit Zeilen, z. B. Z. 1–23, Z. 24–40, Z. 41 ff.`) },
  { key: "sprache", title: "Sprache", share: 0.2, hint: (k) => `Wortwahl (z. B. Dialekt, veraltete Wörter), Satzbau (lange und kurze Sätze), Stilmittel. Immer: Zitat, ${stelleWort(istVers(k)).ein} und Wirkung.` },
  { key: "figur", title: "Figur", share: 0.15, hint: (k) => (k === "Gedicht" ? "Wer spricht (das lyrische Ich), in welcher Stimmung und zu wem? Belege mit Zitaten und Versen." : `Charakterisiere die Hauptfigur: Wie ist sie, was tut sie, warum? Belege mit Zitaten und ${stelleWort(istVers(k)).mit}.`) },
  { key: "deutung", title: "Deutung", share: 0.15, hint: () => "Was will der Text aussagen? Welche Kritik steckt darin? Was bedeutet der Titel?" },
  { key: "schluss", title: "Schluss", share: 0.1, hint: () => "Fasse deine Deutung zusammen und nimm begründet Stellung: Wie wirkt der Text auf dich?" },
];
export const TEIL_TITLES: Record<TeilKey, string> = Object.fromEntries(PARTS.map((p) => [p.key, p.title])) as Record<TeilKey, string>;
export const TEIL_KEYS = PARTS.map((p) => p.key);
export const isTeil = (x: unknown): x is TeilKey => typeof x === "string" && (TEIL_KEYS as string[]).includes(x);

/** A word budget: rounded to 5, at least 10. */
export const round5 = (n: number) => Math.max(10, Math.round(n / 5) * 5);

/** The target in words within the limits; anything unreadable is the default (500, or the one of another Textsorte). */
export function cleanTarget(v: unknown, fallback = DEFAULT_TARGET): number {
  const n = Math.round(Number(String(v ?? "").trim()));
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.max(MIN_TARGET, Math.min(MAX_TARGET, n));
}

/** Einleitung and the four Operatoren: 30, 80, 180, 180 and 80 of 550 words. */
const OP_PARTS: { key: OpKey; title: string; share: number; hint: (k: StoryKind) => string }[] = [
  { key: "einleitung", title: "Einleitung", share: 30 / 550, hint: (k) => `Ein Satz: „${STORY_KINDS[k].nom} „Titel“ von … behandelt die Thematik …“ oder „… beschäftigt sich mit der Problematik …“. Kein Zitat.` },
  { key: "op1", title: "OP1 Inhalt", share: 80 / 550, hint: () => "Kurz und im Präsens, ohne Zitate und ohne Wertung. Was vorher passiert ist, im Perfekt." },
  { key: "op2", title: "OP2 Form und Sprache", share: 180 / 550, hint: (k) => (istVers(k) ? `${versForm(k)}. Aufbau mit Versen (z. B. V. 1–8), Sprache (Satzbau, Wortwahl) und 3–4 Stilmittel. Immer: Zitat mit Vers, dann „Dadurch wird deutlich, dass …“.` : `Merkmale ${STORY_KINDS[k].des}, Aufbau mit Zeilen (z. B. Z. 1–15), Sprache (Satzbau, Wortwahl) und 3–4 Stilmittel. Immer: Zitat mit Zeile, dann „Dadurch wird deutlich, dass …“.`) },
  { key: "op3", title: "OP3 Deuten", share: 180 / 550, hint: (k) => `${k === "Gedicht" ? "Die Aussage des Gedichts und der Titel" : "Das Verhalten aller Figuren aus der Aufgabe, nicht nur der Hauptfigur, und der Titel"}. Jede Aussage mit Beleg: Behauptung, Zitat mit ${stelleWort(istVers(k)).ein}, Wirkung, Bedeutung.` },
  { key: "op4", title: "OP4 Aktualität und Stellungnahme", share: 80 / 550, hint: () => "1–2 Parallelen zu heute: Wo gibt es das Problem noch? Dann deine begründete Meinung, sachlich." },
];

/** The 5-Satz-Kette every paragraph of a deutender Arbeitsauftrag follows. */
export const kette = (kind: StoryKind = "Kurzgeschichte") => `Behauptung, Zitat mit ${stelleWort(istVers(kind)).ein}, Erklärung, Wirkung, Bedeutung`;

/** The Satzbudget: sentences per part (2, 6, three times 2 × 5, 3). The words follow the sentences. */
const SATZ_PARTS: { key: SatzKey; title: string; n: number; saetze: string; hint: (k: StoryKind) => string }[] = [
  { key: "einleitung", title: "Einleitung", n: 2, saetze: "1–2 Sätze", hint: (k) => `„${STORY_KINDS[k].nom} „Titel“ von … behandelt die Thematik …“ oder „… beschäftigt sich mit der Problematik …“. Kein Zitat.` },
  { key: "inhalt", title: "Inhalt", n: 6, saetze: "6 Sätze", hint: (k) => (k === "Gedicht" ? "Im Präsens, ohne Zitate und ohne Wertung: Worum geht es, Strophe für Strophe?" : "Im Präsens, ohne Zitate und ohne Wertung. Ein Satz für jeden Schritt der Handlung.") },
  {
    key: "formsprache",
    title: "Form und Sprache",
    n: 10,
    saetze: "2 Absätze mit je 5 Sätzen",
    hint: (k) => `Absatz 1: ${istVers(k) ? `${versForm(k)}, Abschnitte mit Versen (z. B. V. 1–8)` : `Aufbau und Merkmale ${STORY_KINDS[k].des}, Abschnitte mit Zeilen (z. B. Z. 1–15)`}. Absatz 2: Sprache und 2–3 Stilmittel. Jeder Absatz ist die Kette: ${kette(k)}.`,
  },
  {
    key: "deuten",
    title: "Deuten",
    n: 10,
    saetze: "2 Absätze mit je 5 Sätzen",
    hint: (k) => `Absatz 1: ${k === "Gedicht" ? "Was will das Gedicht sagen?" : "das Verhalten der Figuren aus der Aufgabe."} Absatz 2: der Titel oder ein Symbol. Jeder Absatz ist die Kette: ${kette(k)}.`,
  },
  { key: "aktualitaet", title: "Aktualität", n: 10, saetze: "2 Absätze mit je 5 Sätzen", hint: () => "1–2 Parallelen zu heute, je ein Absatz: Wo gibt es das noch? Ein Beispiel, die Erklärung und der Vergleich mit dem Text." },
  { key: "schluss", title: "Schluss", n: 3, saetze: "3 Sätze", hint: () => "Fasse deine Deutung in einem Satz zusammen und sag sachlich deine begründete Meinung. Nichts Neues mehr." },
];
const SATZ_SUMME = SATZ_PARTS.reduce((s, p) => s + p.n, 0);

/** About how many sentences a text of this length has with the Satzbudget: 41 for 600 words. */
export const satzZiel = (target: number) => Math.round((cleanTarget(target) * SATZ_SUMME) / AUFBAU_TARGET.saetze);

/**
 * The parts with a rough word budget each (rounded to 5): the seven parts, Einleitung and the four Operatoren, or the
 * Arbeitsaufträge with their Satzbudget.
 */
export function schreibplan(target = DEFAULT_TARGET, kind: StoryKind = "Kurzgeschichte", aufbau: Aufbau = "teile"): PlanPart[] {
  const t = cleanTarget(target);
  if (aufbau === "saetze") return SATZ_PARTS.map((p) => ({ key: p.key, title: p.title, hint: p.hint(kind), words: round5((t * p.n) / SATZ_SUMME), saetze: p.saetze }));
  const parts = aufbau === "operatoren" ? OP_PARTS : PARTS;
  return parts.map((p) => ({ key: p.key, title: p.title, hint: p.hint(kind), words: round5(t * p.share) }));
}

/**
 * „Vor der Abgabe“: what to check before handing in, as at the Schularbeit. The student ticks it off; nothing is
 * saved or graded.
 */
export function abgabeCheckliste(aufbau: Aufbau = "teile", kind: StoryKind = "Kurzgeschichte"): string[] {
  const basis = [
    "Alle Arbeitsaufträge bearbeitet?",
    aufbau !== "teile" ? "Einleitung ein Satz mit „Thematik“ oder „Problematik“?" : "Einleitung mit Autor oder Autorin, Titel, Textsorte und Thema?",
    "Inhalt im Präsens, ohne Zitate und ohne Wertung?",
    "Autor oder Autorin richtig?",
    `Jedes Zitat mit ${stelleWort(istVers(kind)).ein}, nach jedem Zitat die Wirkung erklärt?`,
    "Sachlicher Ton, keine Umgangssprache?",
  ];
  // the Korrekturdurchgang: read the text three times, each time with one question only
  if (aufbau === "saetze")
    return [
      ...basis,
      "Lange Sätze geteilt? Faustregel: höchstens ein Beistrich pro Satz.",
      "1. Lesen, nur Endungen und Fälle: unterstützen + Akkusativ, helfen + Dativ, wirkt sich auf … aus?",
      "2. Lesen, nur die Zeit: Inhalt im Präsens, kein Wechsel ins Präteritum?",
      "3. Lesen, nur die Verben: Hat jeder Satz sein Verb, und stimmt die Form (hat gelesen, wird gezeigt)?",
    ];
  return [...basis, "Fälle geprüft: unterstützen + Akkusativ, helfen + Dativ, wirkt sich auf … aus?"];
}

/** The range the Arbeitsauftrag names: 10 % below and above the target, in tens (500: 450 to 550). */
export function wordRange(target = DEFAULT_TARGET): { min: number; max: number } {
  const t = cleanTarget(target);
  return { min: Math.round((t * 0.9) / 10) * 10, max: Math.round((t * 1.1) / 10) * 10 };
}

/** A story to interpret as the writing view, the print and the hints need it (lib/textinterpretation-store.ts). */
export type InterpretationView = { title: string; author: string; year: string; kind: StoryKind; text: string; countBlank: boolean; target: number };

// ---------- the Arbeitsauftrag ----------

export type StoryInfo = { title: string; author: string; year: string; kind: StoryKind; target: number; aufbau?: Aufbau };

/** „Sieben Uhr zwölf“ von Ida Brunnhofer (2026) */
export function storyReference(s: Pick<StoryInfo, "title" | "author" | "year">): string {
  return [`„${s.title.trim()}“`, s.author.trim() ? `von ${s.author.trim()}` : "", s.year.trim() ? `(${s.year.trim()})` : ""].filter(Boolean).join(" ");
}

/**
 * The Arbeitsauftrag in the style of a Schularbeit or the SRDP: the Textsorte, the text it is about, four
 * Arbeitsaufträge and the word range. The teacher can change it before and after the text is created.
 */
export function defaultArbeitsauftrag(s: StoryInfo): string {
  const k = STORY_KINDS[s.kind] ?? STORY_KINDS.Kurzgeschichte;
  const { min, max } = wordRange(s.target);
  const angaben = stelleWort(istVers(s.kind)).angaben;
  const deute = s.kind === "Gedicht" ? "Deute die Aussage des Gedichts und den Titel" : "Deute das Verhalten der Figuren und den Titel";
  if (s.aufbau === "saetze") {
    return [
      `Verfasse eine Textinterpretation ${k.zu} ${s.kind} ${storyReference(s)}.`,
      "Beginne mit einer Einleitung in einem Satz, bearbeite dann die folgenden Arbeitsaufträge und schließ mit einem kurzen Schluss:",
      `• Gib den Inhalt ${k.des} im Präsens wieder.`,
      `• Untersuche Form und Sprache. Belege deine Aussagen mit Zitaten und ${angaben} und erkläre ihre Wirkung.`,
      `• ${deute}. Belege deine Aussagen mit Zitaten.`,
      "• Begründe die Aktualität des Textes mit ein bis zwei Parallelen zu heute.",
      `Schreib zwischen ${min} und ${max} Wörter.`,
    ].join("\n");
  }
  if (s.aufbau === "operatoren") {
    return [
      `Verfasse eine Textinterpretation ${k.zu} ${s.kind} ${storyReference(s)}.`,
      "Beginne mit einer Einleitung in einem Satz und bearbeite dann die folgenden Arbeitsaufträge:",
      `• OP1: Fasse den Inhalt ${k.des} kurz zusammen.`,
      `• OP2: Untersuche Form und Sprache. Belege deine Aussagen mit Zitaten und ${angaben} und erkläre ihre Wirkung.`,
      `• OP3: ${deute}.`,
      "• OP4: Zeige, was der Text mit unserer Zeit zu tun hat, und nimm begründet Stellung.",
      `Schreib zwischen ${min} und ${max} Wörter.`,
    ].join("\n");
  }
  return [
    `Verfasse eine Textinterpretation ${k.zu} ${s.kind} ${storyReference(s)}.`,
    "Bearbeite dabei die folgenden Arbeitsaufträge:",
    `• Fasse den Inhalt ${k.des} kurz zusammen.`,
    `• Untersuche den Aufbau und die sprachliche Gestaltung. Belege deine Aussagen mit Zitaten und ${angaben}.`,
    s.kind === "Gedicht" ? "• Deute die Aussageabsicht des Gedichts, auch mit Blick auf den Titel." : "• Charakterisiere die Hauptfigur und deute die Aussageabsicht des Textes, auch mit Blick auf den Titel.",
    "• Nimm begründet Stellung zur Wirkung des Textes.",
    `Schreib zwischen ${min} und ${max} Wörter.`,
  ].join("\n");
}

// ---------- finding quotes in the story ----------

const isWordChar = (c: string) => /[\p{L}\p{N}]/u.test(c);

/** Lower case, letters and digits only, one space between words: how a quote and the story are compared. */
export function bareText(s: string): string {
  let out = "";
  for (const c of s.normalize("NFC").toLowerCase().replace(CONTROL, "")) {
    if (isWordChar(c)) out += c;
    else if (out && !out.endsWith(" ")) out += " ";
  }
  return out.trim();
}

type StoryIndex = { text: string; line: number[] };

/**
 * The story as one long bare string with the line of every character, once with the lines simply joined
 * and once with a word that is split at the end of a line ("Haltestel-" / "le") joined again.
 */
function storyIndexes(lines: StoryLine[]): StoryIndex[] {
  const numbered = lines.filter((l) => l.n !== null);
  const build = (dehyphen: boolean): StoryIndex => {
    let text = "";
    const line: number[] = [];
    // the line before ended with a split word: this one goes on without a space
    let glue = false;
    numbered.forEach((l, i) => {
      let raw = l.text;
      const next = numbered[i + 1]?.text.trimStart() ?? "";
      const split = dehyphen && /\p{L}-$/u.test(raw) && /^\p{Ll}/u.test(next);
      if (split) raw = raw.slice(0, -1);
      const bare = bareText(raw);
      if (!bare) {
        glue = false;
        return;
      }
      if (text && !glue) {
        text += " ";
        line.push(l.n!);
      }
      text += bare;
      for (let k = 0; k < bare.length; k++) line.push(l.n!);
      glue = split;
    });
    return { text, line };
  };
  return [build(false), build(true)];
}

/** Every place a quote stands in the story word for word, as line ranges; empty when it is not found. */
export function findInStory(lines: StoryLine[], quote: string): { from: number; to: number }[] {
  const q = bareText(quote);
  if (q.length < 3) return [];
  const out: { from: number; to: number }[] = [];
  for (const idx of storyIndexes(lines)) {
    let at = idx.text.indexOf(q);
    while (at >= 0) {
      // whole words only: "er" is not found inside "aber"
      const before = at === 0 || idx.text[at - 1] === " ";
      const after = at + q.length === idx.text.length || idx.text[at + q.length] === " ";
      if (before && after) {
        const r = { from: idx.line[at], to: idx.line[at + q.length - 1] };
        if (!out.some((o) => o.from === r.from && o.to === r.to)) out.push(r);
      }
      at = idx.text.indexOf(q, at + 1);
    }
  }
  return out.sort((a, b) => a.from - b.from);
}

// ---------- quotes and line references in the student's text ----------

export type LineRef = { from: number; to: number | "ff" };
export type Quote = { text: string; paragraph: number; refs: LineRef[]; hasRef: boolean };

const CLOSERS: Record<string, string[]> = { "„": ["“", "”", '"'], "“": ["”", "“", '"'], '"': ['"', "“", "”"], "»": ["«"], "«": ["»"] };
const MAX_QUOTE = 600;

/** Line references in a piece of text: "Z. 12", "Z. 100f.", "Z. 12 ff.", "Z. 11–13", "Zeile 5 bis 7", "Z. 20, 61"; verses too: "V. 12", "Vers 3 bis 5". */
export function parseLineRefs(s: string): LineRef[] {
  const start = s.search(/\b(?:Z|Zl|Zeilen?|V|Vers(?:en?)?)\.?\s*(?=\d)/i);
  if (start < 0) return [];
  const out: LineRef[] = [];
  const rest = s.slice(start).replace(/^(?:Z|Zl|Zeilen?|V|Vers(?:en?)?)\.?\s*/i, "");
  for (const m of rest.matchAll(/(\d{1,4})\s*(?:(ff\.?)|(f\.)|(?:[-–]|bis)\s*(?:[ZV]\.\s*|Zeile\s*|Vers\s*)?(\d{1,4}))?/g)) {
    const from = Number(m[1]);
    if (m[2]) out.push({ from, to: "ff" });
    else if (m[3]) out.push({ from, to: from + 1 });
    else if (m[4]) out.push({ from, to: Math.max(from, Number(m[4])) });
    else out.push({ from, to: from });
    // stop after the reference: "(Z. 12) und 3 Sätze" does not make 3 a line
    const after = rest.slice((m.index ?? 0) + m[0].length);
    if (!/^\s*(?:,|und|u\.)\s*(?:[ZV]\.\s*)?\d/.test(after)) break;
  }
  return out;
}

const REF_MARK = /\b(?:Z|Zl|Zeilen?|V|Vers|Verse)\.?\s*\d|\bebd\.?/i;

/** The quotes of one paragraph with the line references right after (or just before) them. */
function quotesIn(p: string, paragraph: number): Quote[] {
  const out: Quote[] = [];
  let i = 0;
  while (i < p.length) {
    const c = p[i];
    const closers = CLOSERS[c];
    if (!closers) {
      i++;
      continue;
    }
    let end = -1;
    for (let j = i + 1; j < Math.min(p.length, i + 1 + MAX_QUOTE); j++) {
      if (closers.includes(p[j])) {
        end = j;
        break;
      }
    }
    if (end < 0) {
      i++;
      continue;
    }
    const text = p.slice(i + 1, end).trim();
    const after = p.slice(end + 1, end + 70);
    const paren = after.match(/^\s*[,.;:!?]?\s*\(([^()]{0,60})\)/);
    const bare = after.match(/^\s*[,;:]?\s*(?:in\s+|vgl\.\s*)?((?:Z|Zl|Zeilen?|V|Vers(?:en?)?)\.?\s*\d{1,4}(?:\s*(?:ff?\.|[-–]\s*\d{1,4}|bis\s*\d{1,4}))?)/i);
    const before = p.slice(Math.max(0, i - 60), i).match(/((?:Z|Zl|Zeilen?|V|Vers(?:en?)?)\.?\s*\d{1,4}(?:\s*(?:ff?\.|[-–]\s*\d{1,4}))?)[^„“”"»«()]{0,40}$/i);
    const refText = paren && REF_MARK.test(paren[1]) ? paren[1] : bare ? bare[1] : before ? before[1] : "";
    if (text) out.push({ text, paragraph, refs: parseLineRefs(refText), hasRef: Boolean(refText) });
    i = end + 1;
  }
  return out;
}

/** All quotes of a text, paragraph by paragraph. */
export function quotesOf(doc: TextDoc): Quote[] {
  return doc.flatMap((b, i) => quotesIn(blockText(b), i + 1));
}

// ---------- Hinweise ----------

export type HinweisTone = "gut" | "tipp" | "info";
export type Hinweis = { key: "umfang" | "einleitung" | "thema" | "zitate" | "zeilen" | "stelle" | "wirkung" | "zitatort" | "ton" | "autor" | "absaetze" | "saetze" | "kette" | "langsatz"; tone: HinweisTone; text: string };

export type HinweisInfo = { title: string; author: string; target: number; lines: StoryLine[]; aufbau?: Aufbau; kind?: StoryKind };

export const short = (s: string, n = 40) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
export const plural = (n: number, one: string, many: string) => `${n.toLocaleString("de-AT")} ${n === 1 ? one : many}`;

/** The paragraphs a reader sees: blocks with text, headings included. */
export const paragraphs = (doc: TextDoc) => doc.map(blockText).filter((t) => t.trim());

/** The surname of an author ("Ida Brunnhofer" → "brunnhofer"); empty without author. */
function surname(author: string): string {
  const parts = bareText(author.replace(/\(.*?\)/g, "")).split(" ").filter(Boolean);
  return parts.at(-1) ?? "";
}
const STOP = new Set(["der", "die", "das", "ein", "eine", "einer", "und", "the", "a", "an", "of", "von", "vom", "zum", "zur", "im", "am", "in"]);

/** Does the text name the title: word for word, or with all its content words? */
export function namesTitle(text: string, title: string): boolean {
  const t = bareText(title);
  if (!t) return true;
  const hay = ` ${bareText(text)} `;
  if (hay.includes(` ${t} `)) return true;
  const words = t.split(" ").filter((w) => w.length >= 3 && !STOP.has(w));
  return words.length > 0 && words.every((w) => hay.includes(` ${w} `) || hay.includes(` ${w}s `));
}
export function namesAuthor(text: string, author: string): boolean {
  const name = surname(author);
  if (!name) return true;
  const hay = ` ${bareText(text)} `;
  // the genitive too: "Brunnhofers Kurzgeschichte"
  return hay.includes(` ${name} `) || hay.includes(` ${name}s `);
}

/** The opening of the text: up to and including the first paragraph with some substance (a heading line before it counts too). */
export function opening(doc: TextDoc): string {
  const ps = paragraphs(doc);
  const out: string[] = [];
  for (const p of ps) {
    out.push(p);
    if (countWords(p) >= 15) break;
  }
  return out.join("\n");
}

/** Umfang: the words against the range of the Arbeitsauftrag (every Schreibauftrag, lib/schreibauftrag.ts too). */
export function umfangHinweis(words: number, target: number): Hinweis {
  const { min, max } = wordRange(cleanTarget(target));
  if (!words) return { key: "umfang", tone: "info", text: `Noch nichts geschrieben. Ziel: ${min} bis ${max} Wörter.` };
  if (words < min) return { key: "umfang", tone: "info", text: `${plural(words, "Wort", "Wörter")} von ${min} bis ${max}. Es fehlen noch etwa ${(min - words).toLocaleString("de-AT")}.` };
  if (words <= max) return { key: "umfang", tone: "gut", text: `Der Umfang passt: ${plural(words, "Wort", "Wörter")} (Ziel ${min} bis ${max}).` };
  return { key: "umfang", tone: "tipp", text: `${plural(words, "Wort", "Wörter")}, etwas mehr als ${max}. Schau, ob du an einer Stelle kürzen kannst.` };
}

/**
 * Zitate, Zeilen, Stelle: how many quotes have a line number, line numbers the text does not have, and quotes found
 * word for word at another place than given. A quote that is not found word for word is never questioned. `title`
 * (and `medium`, the newspaper of a Textbeilage) in quotation marks is no quote.
 */
export function zitatHinweise(doc: TextDoc, words: number, info: { title: string; medium?: string; lines: StoryLine[]; vers?: boolean }): Hinweis[] {
  const out: Hinweis[] = [];
  const vers = Boolean(info.vers);
  const w = stelleWort(vers);
  const last = lastLine(info.lines);
  const names = [info.title, info.medium ?? ""].map(bareText).filter(Boolean);
  const quotes = quotesOf(doc).filter((q) => bareText(q.text) && !names.includes(bareText(q.text)));
  const withRef = quotes.filter((q) => q.hasRef);
  if (!quotes.length) {
    if (words >= 100) out.push({ key: "zitate", tone: "tipp", text: `Noch keine Zitate. Belege deine Aussagen mit Zitat und ${w.ein}, z. B. „…“ (${w.kurz} 12).` });
  } else if (withRef.length === quotes.length) {
    out.push({ key: "zitate", tone: "gut", text: quotes.length === 1 ? `Dein Zitat hat eine ${w.angabe}.` : `Alle ${quotes.length} Zitate haben eine ${w.angabe}.` });
  } else {
    const missing = quotes.filter((q) => !q.hasRef);
    out.push({
      key: "zitate",
      tone: "tipp",
      text: `${withRef.length} von ${quotes.length} Zitaten haben eine ${w.angabe}. Ohne Angabe: ${missing.slice(0, 3).map((q) => `„${short(q.text)}“`).join(", ")}${missing.length > 3 ? " …" : ""}`,
    });
  }

  if (last > 0) {
    // line numbers the story does not have (anywhere in the text, not only after quotes)
    const all = paragraphs(doc).join("\n");
    const tooHigh = new Set<number>();
    for (const m of all.matchAll(/\b(?:Z|Zl|Zeilen?|V|Vers(?:en?)?)\.?\s*\d{1,4}[^„“”"»«()\n]{0,30}/gi)) {
      for (const r of parseLineRefs(m[0])) {
        if (r.from > last) tooHigh.add(r.from);
        else if (r.to !== "ff" && r.to > last) tooHigh.add(r.to);
      }
    }
    if (tooHigh.size) {
      const list = [...tooHigh].sort((a, b) => a - b).slice(0, 3);
      out.push({ key: "zeilen", tone: "tipp", text: `${vers ? "Das Gedicht" : "Der Text"} hat ${last} ${w.mehr}. Prüf ${list.length === 1 ? "die Angabe" : "die Angaben"} ${list.map((n) => `${w.kurz} ${n}`).join(", ")}.` });
    }

    // a quote found word for word, but not where the line number says (one line either way is fine)
    const moved: string[] = [];
    for (const q of withRef) {
      if (!q.refs.length || bareText(q.text).length < 8 || /\[|\(\s*\.\.\.|\.\.\.|…/.test(q.text)) continue;
      const found = findInStory(info.lines, q.text);
      if (!found.length) continue;
      const near = q.refs.some((r) => {
        const to = r.to === "ff" ? last : r.to;
        return found.some((f) => f.to >= r.from - 1 && f.from <= to + 1);
      });
      if (near || q.refs.every((r) => r.from > last)) continue;
      const where = found.slice(0, 2).map((f) => lineLabel(f.from, f.to, vers)).join(" und ");
      moved.push(`„${short(q.text, 40)}“ steht in ${where}`);
    }
    if (moved.length) out.push({ key: "stelle", tone: "tipp", text: `Schau bei diesen ${w.angaben} noch einmal nach: ${moved.slice(0, 3).join("; ")}.` });
  }
  return out;
}

/** Absätze: is the Schreibplan to be seen in paragraphs? `min` paragraphs from 60 % of the target on. */
export function absaetzeHinweis(doc: TextDoc, words: number, target: number, min = 5): Hinweis {
  const ps = paragraphs(doc).length;
  if (words >= cleanTarget(target) * 0.6 && ps < min) return { key: "absaetze", tone: "tipp", text: `Dein Text hat ${plural(ps, "Absatz", "Absätze")}. Ein eigener Absatz für jeden Teil des Schreibplans macht den Aufbau sichtbar.` };
  return { key: "absaetze", tone: ps >= min ? "gut" : "info", text: `${plural(ps, "Absatz", "Absätze")}${ps >= min ? ": Der Aufbau ist gut zu sehen." : "."}` };
}

// ---------- Hinweise for the Kette: Behauptung → Zitat mit Zeile → Wirkung → Bedeutung ----------

/** A Beleg: a line reference in brackets, „…“ (Z. 12) or (vgl. Z. 37–40). */
const BELEG = /\((?:[^()]{0,20}?\b)?(?:vgl\.\s*)?(?:Z|Zl|Zeilen?|V|Vers(?:en?)?)\.?\s*\d[^()]{0,30}\)/gi;
/** The text without what stands in quotation marks: quoted words are not the writer's own. */
const ohneZitate = (s: string) => s.replace(/[„“"»«][^„“”"»«]{0,600}[“”"«»]/g, " ");
const eigeneWoerter = (s: string) => (ohneZitate(s).match(/[\p{L}\p{N}]+/gu) ?? []).length;
/** The paragraphs that are no heading. */
const absaetze = (doc: TextDoc) => doc.filter((b) => b.t !== "h").map(blockText).filter((t) => t.trim());

/** A quote in a paragraph, with the line reference that follows it: „…“ (Z. 12), „…“ (vgl. Z. 3), „…“ (ebd.). */
const ZITAT_MIT_BELEG = /[„“"»«]([^„“”"»«]{1,600})[“”"«»](?:[.,;:!?]?\s*\((?:[^()]{0,20}?\b)?(?:vgl\.\s*)?(?:(?:Z|Zl|Zeilen?|V|Vers(?:en?)?)\.?\s*\d[^()]{0,30}|ebd\.?)\))?/g;

/**
 * Wirkung: after the last quote of a paragraph comes a sentence that explains it („Dadurch wird deutlich, dass …“).
 * A paragraph that ends with a quote and its line (fewer than five own words after it) is pointed at. Lines without
 * a quote, like the sections of the Aufbau (Z. 1–24), need no Wirkung; the title in quotation marks is no quote.
 */
export function wirkungHinweis(doc: TextDoc, words: number, title = ""): Hinweis | null {
  if (words < 100) return null;
  const name = bareText(title);
  const offen: string[] = [];
  let mitZitat = 0;
  for (const p of absaetze(doc)) {
    const zitate = [...p.matchAll(ZITAT_MIT_BELEG)].filter((m) => bareText(m[1]) && bareText(m[1]) !== name);
    if (!zitate.length) continue;
    mitZitat++;
    const last = zitate.at(-1)!;
    if (eigeneWoerter(p.slice(last.index! + last[0].length)) >= 5) continue;
    offen.push(`„${short(last[1].trim().replace(/[.!?,;:]+$/, ""), 40)}“`);
  }
  if (!mitZitat) return null;
  if (!offen.length) return { key: "wirkung", tone: "gut", text: "Nach deinen Zitaten erklärst du weiter, was sie zeigen." };
  return {
    key: "wirkung",
    tone: "tipp",
    text: `${offen.length === 1 ? "Nach diesem Zitat kommt" : "Nach diesen Zitaten kommt"} kein erklärender Satz: ${offen.slice(0, 3).join(", ")}${offen.length > 3 ? " …" : ""}. Erklär die Wirkung, z. B. „Dadurch wird deutlich, dass …“.`,
  };
}

/** Zitatort: Einleitung and Inhalt (the first two paragraphs) have no quotes and no lines, when the text has four paragraphs or more. */
export function zitatortHinweis(doc: TextDoc, title: string, vers = false): Hinweis | null {
  const ps = absaetze(doc);
  if (ps.length < 4) return null;
  const name = bareText(title);
  const mit = ps.slice(0, 2).filter((p) => {
    if (p.match(BELEG)) return true;
    return [...p.matchAll(/[„“"»«]([^„“”"»«]{1,600})[“”"«»]/g)].some((m) => bareText(m[1]) !== name && bareText(m[1]).split(" ").length >= 3);
  });
  if (!mit.length) return null;
  return { key: "zitatort", tone: "tipp", text: `In Einleitung und Inhalt stehen keine Zitate und keine ${stelleWort(vers).mehr}. Heb sie dir für Form, Sprache und Deutung auf.` };
}

/** Words of everyday speech, with what fits an interpretation better. `klein`: only written small (Halt, Ur… are other words). */
const UMGANGSSPRACHE: { re: RegExp; wort: string; besser: string }[] = [
  { re: /\bego(?:s)?\b/i, wort: "Ego", besser: "Eitelkeit oder Selbstwertgefühl" },
  { re: /\blächerlich\w*/i, wort: "lächerlich", besser: "z. B. unangemessen oder übertrieben" },
  { re: /\bmega\b/i, wort: "mega", besser: "sehr" },
  { re: /\bkrass\w*/i, wort: "krass", besser: "sehr, auffällig" },
  { re: /\btotal\b/i, wort: "total", besser: "völlig" },
  { re: /\bcool\w*/i, wort: "cool", besser: "gelassen" },
  { re: /\bgeil\w*/i, wort: "geil", besser: "sehr gut" },
  { re: /\bsuper\b/i, wort: "super", besser: "sehr gut" },
  { re: /\bheftig\w*/i, wort: "heftig", besser: "stark" },
  { re: /\birgendwie\b/i, wort: "irgendwie", besser: "weglassen oder genau sagen, wie" },
  { re: /\b(?:checkt|checken|gecheckt|kapier\w*)\b/i, wort: "checken/kapieren", besser: "verstehen" },
  { re: /\bchill\w*/i, wort: "chillen", besser: "sich entspannen" },
  { re: /\bnervig\w*/i, wort: "nervig", besser: "störend, belastend" },
  { re: /\b(?:Zeug|Kram)\b/, wort: "Zeug", besser: "Dinge" },
  { re: /\b(?:kriegt|kriegen|gekriegt|krieg)\b/, wort: "kriegen", besser: "bekommen" },
  { re: /\b(?:guckt|gucken|geguckt)\b/i, wort: "gucken", besser: "sehen, betrachten" },
  { re: /\bblöd\w*/i, wort: "blöd", besser: "unklug, ungeschickt" },
  { re: /\bBock\b/, wort: "Bock", besser: "Lust" },
  { re: /\b(?:okay|ok)\b/i, wort: "okay", besser: "in Ordnung, angemessen" },
  { re: /(?<![\p{L}])halt(?![\p{L}])/u, wort: "halt", besser: "weglassen" },
  { re: /(?<![\p{L}])eh(?![\p{L}])/u, wort: "eh", besser: "ohnehin" },
  { re: /(?<![\p{L}])ur(?![\p{L}])/u, wort: "ur", besser: "sehr" },
];

/** Ton: words of everyday speech outside quotes. Only a hint: in a quote or in direct speech they can be right. */
export function tonHinweis(doc: TextDoc, words: number): Hinweis | null {
  if (words < 40) return null;
  const text = ohneZitate(absaetze(doc).join("\n"));
  const treffer = UMGANGSSPRACHE.filter((u) => u.re.test(text));
  if (!treffer.length) return { key: "ton", tone: "gut", text: "Der Ton ist sachlich, ich finde keine Alltagswörter." };
  return {
    key: "ton",
    tone: "tipp",
    text: `Das klingt nach Alltagssprache: ${treffer.slice(0, 3).map((u) => `„${u.wort}“ (besser: ${u.besser})`).join(", ")}${treffer.length > 3 ? " …" : ""}. In einer Interpretation schreibst du sachlich.`,
  };
}

/** Autor oder Autorin: both forms in one text, so one of them is wrong. */
export function autorHinweis(doc: TextDoc): Hinweis | null {
  const text = ohneZitate(absaetze(doc).join("\n"));
  if (/\bAutorin\b/.test(text) && /\bAutors?\b/.test(text)) return { key: "autor", tone: "tipp", text: "Du schreibst einmal „Autor“ und einmal „Autorin“. Prüf, wer den Text geschrieben hat, und bleib dabei." };
  return null;
}

/** Thema: the one-sentence Einleitung of the Operatoren names the Thematik or Problematik. */
export function themaHinweis(doc: TextDoc): Hinweis {
  const first = absaetze(doc)[0] ?? "";
  if (/\b(?:Thematik|Problematik|Thema|beschäftigt\s+sich|behandelt|handelt\s+von|thematisiert|setzt\s+sich)\b/i.test(first)) return { key: "thema", tone: "gut", text: "Die Einleitung nennt das Thema." };
  return { key: "thema", tone: "tipp", text: "Nenn in der Einleitung das Thema: „… behandelt die Thematik …“ oder „… beschäftigt sich mit der Problematik …“." };
}

// ---------- Hinweise for the Satzbudget: sentences, the 5-Satz-Kette, long sentences ----------

const ABKUERZUNG = /\b(?:z\.\s?B\.|d\.\s?h\.|u\.\s?a\.|o\.\s?Ä\.|(?:vgl|bzw|ca|usw|etc|Nr|Abs|evtl|ggf|Jh|Zl|ebd|Z|V|S|ff|f)\.)/g;
const FUELL = "¤";

/**
 * A paragraph with everything hidden that is not the writer's own sentence structure: what stands in quotation marks
 * or brackets, the dots of abbreviations („Z. 12“, „z. B.“) and of ordinals („am 3. Mai“). Same length as the paragraph.
 */
function maske(p: string): string {
  const zu = (m: string) => m[0] + FUELL.repeat(Math.max(0, m.length - 2)) + (m.length > 1 ? m[m.length - 1] : "");
  return p
    .replace(/[„“"»«][^„“”"»«]{0,600}[“”"«»]/g, zu)
    .replace(/\([^()]{0,80}\)/g, zu)
    .replace(ABKUERZUNG, (m) => m.replace(/\./g, FUELL))
    .replace(/(\d)\.(?=\s+\p{Ll})/gu, `$1${FUELL}`);
}

type Satz = { text: string; beistriche: number; woerter: number };

/** The sentences of one paragraph: a sentence ends with . ! ? outside quotes and brackets. */
function saetzeVon(p: string): Satz[] {
  const m = maske(p);
  const out: Satz[] = [];
  let from = 0;
  const nimm = (to: number) => {
    const roh = m.slice(from, to);
    if (/\p{L}{2}/u.test(roh)) out.push({ text: p.slice(from, to).trim(), beistriche: (roh.match(/,/g) ?? []).length, woerter: (roh.match(/[\p{L}\p{N}]+/gu) ?? []).length });
    from = to;
  };
  for (const e of m.matchAll(/[.!?…]+(?=\s|$)/g)) nimm(e.index! + e[0].length);
  if (from < m.length) nimm(m.length);
  return out;
}

/** How many sentences the text has (headings do not count). */
export const satzZahl = (doc: TextDoc) => absaetze(doc).reduce((n, p) => n + saetzeVon(p).length, 0);

/** Sätze: the sentences against the Satzbudget (about 41 for 600 words). */
export function satzHinweis(doc: TextDoc, target: number): Hinweis {
  const n = satzZahl(doc);
  const ziel = satzZiel(target);
  if (n >= Math.round(ziel * 0.9)) return { key: "saetze", tone: "gut", text: `${n} von etwa ${ziel} Sätzen: Das Satzbudget ist erreicht.` };
  return { key: "saetze", tone: "info", text: `${n} von etwa ${ziel} Sätzen. Rechne in Sätzen: Einleitung 1–2, Inhalt 6, je Arbeitsauftrag 2 Absätze mit 5 Sätzen, Schluss 3.` };
}

/**
 * Kette: a paragraph after Einleitung and Inhalt that quotes but has fewer than four sentences only names or describes.
 * The hint names the paragraph and the whole 5-Satz-Kette. The title in quotation marks is no quote.
 */
export function ketteHinweis(doc: TextDoc, title = "", kind: StoryKind = "Kurzgeschichte"): Hinweis | null {
  const name = bareText(title);
  const kurz: number[] = [];
  let mit = 0;
  absaetze(doc).forEach((p, i) => {
    if (i < 2) return;
    const zitate = [...p.matchAll(ZITAT_MIT_BELEG)].filter((m) => bareText(m[1]) && bareText(m[1]) !== name);
    if (!zitate.length) return;
    mit++;
    if (saetzeVon(p).length < 4) kurz.push(i + 1);
  });
  if (!mit) return null;
  if (!kurz.length) return { key: "kette", tone: "gut", text: "Deine Absätze mit Zitat haben genug Sätze für die ganze Kette." };
  return {
    key: "kette",
    tone: "tipp",
    text: `${kurz.length === 1 ? `Absatz ${kurz[0]} hat` : `Die Absätze ${kurz.slice(0, 4).join(", ")} haben`} ein Zitat, aber weniger als vier Sätze. Die Kette hat fünf: ${kette(kind)}.`,
  };
}

/** Lange Sätze: three commas or more, or more than 35 words, outside quotes. Long sentences are where the verb gets lost. */
export function langsatzHinweis(doc: TextDoc): Hinweis | null {
  const lang = absaetze(doc).flatMap(saetzeVon).filter((s) => s.beistriche >= 3 || s.woerter > 35);
  if (!lang.length) return null;
  return {
    key: "langsatz",
    tone: "tipp",
    text: `${lang.length === 1 ? "Ein Satz ist sehr lang oder hat viele Beistriche" : `${lang.length} Sätze sind sehr lang oder haben viele Beistriche`}: ${lang.slice(0, 2).map((s) => `„${short(s.text, 40)}“`).join(", ")}${lang.length > 2 ? " …" : ""}. Teil ${lang.length === 1 ? "ihn" : "sie"}. Faustregel: höchstens ein Beistrich pro Satz.`,
  };
}

/**
 * Hinweise on a written interpretation, without KI. They only point at things to look at again: the
 * length against the target, whether the opening names author and title (and, with the Operatoren, the Thema),
 * how many quotes have a line number, line numbers the story does not have, quotes found word for word at another
 * place than given, a Beleg without an explaining sentence after it, quotes in Einleitung and Inhalt, words of
 * everyday speech, „Autor“ and „Autorin“ in one text, and the number of paragraphs. A quote that is not found word for word is never questioned.
 * With the Satzbudget also: the sentences against the budget, paragraphs with a quote but too few sentences for the
 * 5-Satz-Kette, and very long sentences. A Gedicht or a Ballade is quoted by verse (V. 12).
 */
export function hinweise(doc: TextDoc, info: HinweisInfo): Hinweis[] {
  const words = countWords(doc);
  const target = cleanTarget(info.target);
  const out: Hinweis[] = [umfangHinweis(words, target)];
  if (words < 20) return out;

  // Einleitung: author and title in the opening
  const intro = opening(doc);
  const author = namesAuthor(intro, info.author);
  const title = namesTitle(intro, info.title);
  const name = info.author.trim();
  if (author && title) out.push({ key: "einleitung", tone: "gut", text: name ? "Die Einleitung nennt Autor oder Autorin und Titel." : "Die Einleitung nennt den Titel." });
  else if (!author && !title) out.push({ key: "einleitung", tone: "tipp", text: `Im ersten Absatz finde ich weder ${name} noch den Titel „${info.title.trim()}“. Nenn beides gleich am Anfang.` });
  else if (!author) out.push({ key: "einleitung", tone: "tipp", text: `Im ersten Absatz finde ich den Namen ${name} nicht. Nenn ihn in der Einleitung.` });
  else out.push({ key: "einleitung", tone: "tipp", text: `Im ersten Absatz finde ich den Titel „${info.title.trim()}“ nicht. Nenn ihn in der Einleitung.` });

  const satzbudget = info.aufbau === "saetze";
  const vers = istVers(info.kind);
  if (info.aufbau === "operatoren" || satzbudget) out.push(themaHinweis(doc));
  if (satzbudget) out.push(satzHinweis(doc, target));

  out.push(...zitatHinweise(doc, words, { title: info.title, lines: info.lines, vers }));
  for (const h of [wirkungHinweis(doc, words, info.title), satzbudget ? ketteHinweis(doc, info.title, info.kind) : null, zitatortHinweis(doc, info.title, vers), satzbudget ? langsatzHinweis(doc) : null, tonHinweis(doc, words), autorHinweis(doc)]) if (h) out.push(h);
  // with the Satzbudget every Arbeitsauftrag has two paragraphs: nine in all
  out.push(absaetzeHinweis(doc, words, target, satzbudget ? 8 : 5));
  return out;
}

// ---------- Teilübungen: one part of an interpretation at a time ----------

/** What a Teilübung is about: the story with its numbered lines and, for the example, the model answers. */
export type TeilSource = { title: string; author: string; year: string; kind: StoryKind; text: string; countBlank: boolean; samples?: Partial<Record<TeilKey, string>> };

const TEIL_PROMPTS: Record<TeilKey, ((s: TeilSource, ref: string) => string)[]> = {
  einleitung: [
    (_s, ref) => `Schreib die Einleitung zu einer Interpretation von ${ref}: Autor oder Autorin, Titel, Textsorte und Thema. Schließ mit einer Deutungshypothese ab. (3 bis 4 Sätze)`,
    (_s, ref) => `Formuliere eine Deutungshypothese zu ${ref}: Was will der Text zeigen? Bette sie in eine kurze Einleitung mit Autor, Titel und Thema ein.`,
  ],
  inhalt: [
    (s) => `Fasse den Inhalt von „${s.title}“ in 4 bis 6 Sätzen zusammen. Schreib im Präsens, ohne Zitate und ohne Wertung.`,
    (s) => `Schreib eine kurze Inhaltsangabe zu „${s.title}“ (höchstens 80 Wörter, Präsens). Was passiert, wer handelt, wie endet es?`,
  ],
  form: [
    (s) => `Gliedere „${s.title}“ in drei oder vier Abschnitte. Gib für jeden Abschnitt die Zeilen an (z. B. Z. 1–12) und fasse ihn in einem Satz zusammen.`,
    (s) => `Welche Merkmale ${STORY_KINDS[s.kind].des} findest du in „${s.title}“? Nenne drei und belege jedes mit einer Zeilenangabe.`,
  ],
  sprache: [
    () => "Such zwei Stilmittel im Text. Schreib zu jedem die Kette: Behauptung (welches Stilmittel), Zitat mit Zeilenangabe, Wirkung („Dadurch wird deutlich, dass …“) und was das für den Text bedeutet.",
    () => "Untersuche den Satzbau: Wo stehen lange, verschachtelte Sätze, wo kurze Hauptsätze? Zitiere je ein Beispiel mit Zeile und erkläre die Wirkung.",
  ],
  figur: [
    () => "Charakterisiere die Hauptfigur in 4 bis 5 Sätzen. Für jede Eigenschaft die Kette: Behauptung, Zitat mit Zeile, dann ein Satz, was das über die Figur zeigt.",
    () => "Wie verändert sich die Hauptfigur oder ihre Lage im Lauf des Textes? Belege mit zwei Zitaten und Zeilen.",
  ],
  deutung: [
    (s) => `Was will der Text aussagen? Erkläre auch, was der Titel „${s.title}“ bedeutet. (4 bis 5 Sätze)`,
    () => "Welche Kritik an der Gesellschaft steckt im Text? Begründe mit zwei Textstellen und Zeilen.",
  ],
  schluss: [
    () => "Schreib einen Schluss: Fasse deine Deutung in einem Satz zusammen und nimm begründet Stellung, wie der Text auf dich wirkt.",
    () => "Wie wirkt das Ende des Textes auf dich? Nimm in 3 bis 4 Sätzen begründet Stellung.",
  ],
};

const TEIL_CRITERIA: Record<TeilKey, string[]> = {
  einleitung: ["Autor oder Autorin, Titel und Textsorte genannt", "Thema in einem Satz", "Deutungshypothese am Ende"],
  inhalt: ["Präsens", "nur das Wichtigste, in der richtigen Reihenfolge", "keine Zitate, keine Wertung"],
  form: ["Abschnitte mit Zeilenangaben", "jeder Abschnitt in einem Satz zusammengefasst", "Merkmale der Textsorte erkannt"],
  sprache: ["Zitat wörtlich, mit Zeilenangabe", "Stilmittel richtig benannt", "nach jedem Zitat ein Satz zur Wirkung, nicht nur genannt"],
  figur: ["Eigenschaften genannt", "jede Eigenschaft mit Zitat und Zeile belegt", "nach jedem Zitat erklärt, was es über die Figur zeigt"],
  deutung: ["Aussageabsicht formuliert", "Bedeutung des Titels erklärt", "mit Textstellen begründet"],
  schluss: ["Gesamtdeutung in einem Satz", "eigene Meinung begründet", "keine neuen Inhalte"],
};
const TEIL_LINES: Record<TeilKey, number> = { einleitung: 6, inhalt: 8, form: 8, sprache: 10, figur: 8, deutung: 8, schluss: 6 };
/** The order Teilübungen come in: the three the school asks most for first. */
export const TEIL_ORDER: TeilKey[] = ["einleitung", "inhalt", "sprache", "form", "figur", "deutung", "schluss"];
export const TEIL_VARIANTS = 2;

/** The wording of a Teilübung about a Gedicht or a Ballade: verses instead of lines. */
const versWorte = (t: string, vers: boolean) =>
  vers
    ? t
        .replace(/Zeilenangabe/g, "Versangabe")
        .replace(/die Zeilen an/g, "die Verse an")
        .replace(/\bZeilen\b/g, "Versen")
        .replace(/\bZeile\b/g, "Vers")
        .replace(/\bZ\. (?=\d)/g, "V. ")
    : t;

/**
 * One Teilübung: a free answer about one part of an interpretation, with the story as shared text with
 * line numbers (data.passage, data.zeilen). Its Erwartungshorizont says what a good answer has; for the
 * example story the model interpretation gives the sample answer.
 */
export function teiluebung(s: TeilSource, teil: TeilKey, variant = 0, o: { skillId?: string; difficulty?: TaskDraft["difficulty"] } = {}): TaskDraft {
  const prompts = TEIL_PROMPTS[teil];
  const ref = [`„${s.title}“`, s.author ? `von ${s.author}` : ""].filter(Boolean).join(" ");
  const vers = istVers(s.kind);
  const prompt = versWorte(prompts[((variant % prompts.length) + prompts.length) % prompts.length](s, ref), vers);
  const skillId = o.skillId ?? TEXTINTERPRETATION_SKILL;
  const sample = s.samples?.[teil]?.trim() ?? "";
  return {
    type: "free",
    skillId,
    skillIds: [skillId],
    category: "offen",
    difficulty: o.difficulty ?? "mittel",
    prompt,
    data: { passage: cleanStory(s.text), passageTitle: storyReference(s), lines: TEIL_LINES[teil], zeilen: true, ...(s.countBlank ? { leerzeilen: true } : {}), teil, textsorte: s.kind },
    answer: { sample, criteria: TEIL_CRITERIA[teil].map((c) => versWorte(c, vers)) },
    solution: "",
    hints: [schreibplan(DEFAULT_TARGET, s.kind).find((p) => p.key === teil)!.hint],
    errorMap: [],
    sourceType: "eigen",
  };
}

/** n Teilübungen in the usual order, the second round with the other wording. */
export function teiluebungen(s: TeilSource, n: number, o: { skillId?: string; difficulty?: TaskDraft["difficulty"]; start?: number } = {}): TaskDraft[] {
  const start = o.start ?? 0;
  return Array.from({ length: Math.max(0, n) }, (_, i) => {
    const k = start + i;
    return teiluebung(s, TEIL_ORDER[k % TEIL_ORDER.length], Math.floor(k / TEIL_ORDER.length), o);
  });
}
/** At most this many Teilübungen per exercise: every part twice. */
export const MAX_TEILUEBUNGEN = TEIL_ORDER.length * TEIL_VARIANTS;

/** The story of a Teilübung, read back from the task (title, author and year from its heading). */
export function teilSourceFromTask(t: Pick<TaskDraft, "data">): TeilSource | null {
  const text = t.data.passage?.trim();
  if (!text || !isTeil(t.data.teil)) return null;
  const ref = t.data.passageTitle?.trim() ?? "";
  const title = ref.match(/^„(.+?)“/)?.[1] ?? ref;
  const author = ref.match(/“\s+von\s+(.+?)(?:\s+\([^()]*\))?$/)?.[1] ?? "";
  const year = ref.match(/\(([^()]+)\)$/)?.[1] ?? "";
  const example = cleanStory(text) === cleanStory(BEISPIEL_GESCHICHTE);
  return { title, author, year, kind: isStoryKind(t.data.textsorte) ? t.data.textsorte : "Kurzgeschichte", text, countBlank: Boolean(t.data.leerzeilen), ...(example ? { samples: BEISPIEL_QUELLE.samples } : {}) };
}

/** "Neu erstellen" on a Teilübung: the other wording for the same part, about the same story. */
export function nextTeiluebung(t: Pick<TaskDraft, "data" | "prompt" | "skillId" | "difficulty">): TaskDraft | null {
  const source = teilSourceFromTask(t);
  if (!source || !isTeil(t.data.teil)) return null;
  const teil = t.data.teil;
  const now = Array.from({ length: TEIL_VARIANTS }, (_, v) => teiluebung(source, teil, v).prompt).indexOf(t.prompt);
  return teiluebung(source, teil, now + 1, { skillId: t.skillId ?? undefined, difficulty: t.difficulty });
}
