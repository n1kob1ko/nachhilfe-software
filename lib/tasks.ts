import type { Difficulty, TaskType } from "./curriculum";
import type { Figur } from "./figur";
import type { Zeichnen } from "./zeichnen";
import { langform } from "./englisch-kurzformen";
import { checkFix, tokenize, type FixLabel } from "./fix-text";
import { checkMemorize, mistakeLabel } from "./memorize";
import type { PartSolution, PartView, ResultForm } from "./math-check";
import { gradeMathTask } from "./math-task";
import { pruefeVokabel, type VokabelSpec } from "./vokabeln-pruefen";
import { gleicheSchreibung, pruefeTerm, type TermSpec } from "./term-check";
import { pruefeEnglischAuswahl, pruefeEnglischLuecken, pruefeRichtigFalsch } from "./englisch-matura-pruefen";

export type AnswerSpec = {
  /** Multiple choice / reading: index of the correct option. */
  correct?: number;
  /**
   * Matura-Format „2 aus 5“ (lib/matura-formate.ts): die Indizes aller richtigen Antworten in data.options,
   * statt `correct`. Richtig ist die Antwort nur, wenn genau diese angekreuzt sind (alles oder nichts).
   */
  correctAll?: number[];
  /** Zuordnung: für jede Aussage in data.zuordnung der Index der passenden Antwort (0 = A). Alles oder nichts. */
  pairs?: number[];
  /** Short answers: accepted solutions. */
  accepted?: string[];
  /** value = numerically equal (fractions, decimals); exact = case sensitive; text = case insensitive. */
  mode?: "value" | "exact" | "text";
  /**
   * Terme (lib/term-check.ts): gleich als Polynom (2x + 7y = 7y + 2x) und in der verlangten Form; die abgeschriebene
   * Angabe ist also nicht „zusammengefasst“. Gilt für `accepted`.
   */
  term?: TermSpec;
  /** English: a contraction counts the same as its long form (doesn't = does not), lib/englisch-kurzformen.ts. */
  contractions?: boolean;
  /**
   * Direkte Rede: jedes Satzzeichen zählt, auch der Punkt am Ende. Leerzeichen und die Art der
   * Anführungszeichen („…“, "…", »…«) zählen nicht (lib/deutsch-satzlehre.ts).
   */
  satzzeichen?: boolean;
  /** Cloze: accepted alternatives per gap (gaps are written as ___ in the prompt). */
  blanks?: string[][];
  /**
   * Cloze: the gaps are the solutions of one equation (x₁, x₂). They count in any order: −1 and −9 is the same answer as
   * −9 and −1 (niko, 12.12.2026). Each solution still has to be there, a double solution twice. See `falscheLuecken`.
   */
  reihenfolgeEgal?: boolean;
  /**
   * Cloze: groups of gaps (indices from 0) whose answers count in any order among themselves, e.g. the three gaps after
   * „Adjektive: ___, ___, ___“ (niko, 15.12.2026: „klein, freundlich“ statt „freundlich, klein“ war falsch). A gap stays in its
   * group: an Adjektiv in the Nomen line is still wrong. Without this field `freieGruppen` finds such lines in the prompt.
   */
  gruppen?: number[][];
  /**
   * Cloze: the gaps are word endings (Adjektivdeklination). „en“ and „-en“ count the same, and an empty
   * gap or „-“ means „keine Endung“; the Solver then also takes an answer with empty gaps.
   */
  endings?: boolean;
  /** Free text: sample answer used for grading. */
  sample?: string;
  /** Order tasks: the steps in the right order. */
  steps?: string[];
  /** Fehler korrigieren: the described errors ("meinen" → "meinem": Dativ nach „mit“); the corrected text is in `accepted`. */
  fixes?: FixLabel[];
  /** What a good answer must contain (Bewertungskriterien), for the teacher and the print. */
  criteria?: string[];
  /** Rechenweg: unit the result needs ("€", "cm²", "%"). */
  unit?: string | null;
  /** Rechenweg: how the result has to be written (beliebig = every equal form, 1/2 = 0,5 = 50 %). */
  form?: ResultForm | null;
  /** Rechenweg: round the result to this many decimals. */
  round?: number | null;
  /** Rechenweg: false = only the result counts, the working is optional. */
  needWay?: boolean;
  /** Sachaufgabe: the solution of each part, in the order of data.parts. */
  parts?: PartSolution[];
  /** Leseverständnis: where in the reading text the answer stands (paragraph from 1, quoted word for word). */
  evidence?: { paragraph: number; quote: string }[];
  /**
   * Vokabeltrainer (lib/vokabeln.ts): a word of a list, written or in the gap of its sentence. The right
   * answers stay in accepted or blanks; this says how they are compared (lib/vokabeln-pruefen.ts).
   */
  vokabel?: VokabelSpec;
  /**
   * Englisch-Matura True or False (lib/englisch-matura-formate.ts): je Aussage der Satz aus data.passage, der die
   * Entscheidung belegt, Wort für Wort. Die Schülerin bzw. der Schüler schreibt seine ersten Wörter dazu.
   */
  belege?: string[];
  /** Englisch-Matura Short Answers: so viele Wörter darf eine Antwort höchstens haben (meist 4). */
  maxWords?: number;
  /**
   * Englisch-Matura (Open Gap Fill, Word Formation …): jede Lücke zählt für sich wie ein Punkt der Matura; im letzten
   * Versuch ist eine Antwort mit mindestens der Hälfte richtig „teilweise richtig“ (lib/englisch-matura-pruefen.ts).
   */
  teilpunkte?: boolean;
};

export type TaskDraft = {
  /** Answer format: how the task is answered and checked. */
  type: TaskType;
  /** Main skill; progress is tracked for it and for every id in skillIds. */
  skillId: string | null;
  /** All skills the task trains (includes skillId). */
  skillIds?: string[];
  /** Task type as teachers call it, per subject ("textaufgabe", "fehler" …), see CATEGORIES. */
  category?: string | null;
  difficulty: Difficulty;
  prompt: string;
  /**
   * steps: order tasks show the steps in this (shuffled) order. faulty: the text with errors of a
   * "Fehler korrigieren" task. lines: size of the answer field of a free answer (1 = one line).
   */
  data: {
    options?: string[];
    passage?: string;
    steps?: string[];
    faulty?: string;
    lines?: number;
    /** Rechenweg: the equation or term the student starts from ("3x + 7 = 22", "3/4 + 1/6"); empty = free calculation. */
    start?: string;
    /** Rechenweg: the unknown of an equation; also without a start (Gleichung aus einem Text aufstellen). */
    variable?: string;
    /** Sachaufgabe: the parts a), b), c) as the student sees them. */
    parts?: PartView[];
    /** Leseverständnis: the title of the reading text in passage (lib/lesen.ts). */
    passageTitle?: string;
    /** Leseverständnis: what the question practises (info, zusammenhang, schluss, wort, beleg, zusammenfassen, begruenden). */
    aspect?: string;
    /** Textinterpretation (lib/textinterpretation.ts): the passage is shown line by line with line numbers, as pasted. */
    zeilen?: boolean;
    /** … and its empty lines get a number too. */
    leerzeilen?: boolean;
    /** Teilübung: which part of an interpretation the task practises (einleitung, inhalt, form, sprache, figur, deutung, schluss),
     *  or of another Schreibauftrag (the part keys of lib/schreibauftrag.ts). */
    teil?: string;
    /** … and the kind of text it is about (Kurzgeschichte, Parabel, …; Kommentar, Bericht, … for a Textbeilage). */
    textsorte?: string;
    /** … and the Textsorte written (leserbrief, eroerterung, … as in lib/schreibauftrag.ts); missing: Textinterpretation. */
    schreibsorte?: string;
    /** KI-Aufgaben: what the teacher has to check before the task can be sent (e.g. a doubtful Wortart); never shown to students. */
    pruefen?: string[];
    /** Artikel-Aufgaben: das Genus des Nomens (m = maskulin, f = feminin, n = neutral), damit die Oberfläche
     *  es färben kann (D10, components/genus.ts). Die Farbe ist nie das einzige Signal. */
    genus?: "m" | "f" | "n";
    /** Eigene Probeschularbeit (lib/probe-extern.ts): die Nummer wie auf dem Blatt („1a“), für „Arbeit fotografieren“. */
    nummer?: string;
    /** Übungsheft zu den Fehlern (lib/uebungsheft.ts): Teil und Übung im Heft (Indizes in worksheets.settings.uebungsheft). */
    heft?: { teil: number; uebung: number };
    /** Vokabeltrainer: a key of the asked word that does not show it (lib/vokabeln.ts wortSchluessel); one word once on a sheet. */
    wort?: string;
    /** Test-Paket (lib/testpaket.ts): das Thema des Prüfungsstoffs, zu dem die Aufgabe gehört; daraus entsteht die Ampel je Thema. */
    thema?: string;
    /** Aufgabe mit Bild: Zahlenstrahl, Koordinatensystem oder Figur (lib/figur.ts). Die Antwort steht
     *  trotzdem in answer; das Bild enthält die Zahlen, aus denen sie berechnet wurde. Schülerinnen und
     *  Schüler bekommen nur das fertige SVG ohne Lösung, nie diese Angaben. */
    figure?: Figur;
    /**
     * Funktion zeichnen und erkennen (lib/zeichnen.ts): die Funktion, die x-Werte der Wertetabelle und der Ausschnitt des
     * Koordinatensystems. Im Heft am Tablet wird daraus die Vorlage zum Zeichnen; ans Gerät geht nie diese Angabe selbst.
     */
    zeichnen?: Zeichnen;
    /**
     * Lückentext zum Ankreuzen (Matura-Format): je Lücke die Satzteile zum Ankreuzen, in der Reihenfolge der
     * Lücken. Die richtigen stehen wie sonst in answer.blanks; die Antwort ist der gewählte Satzteil.
     */
    gapOptions?: string[][];
    /**
     * Zuordnung (Matura-Format): die Aussagen und die Antworten A, B, C, D. Die Lösung steht in answer.pairs.
     * art (Englisch-Matura, lib/englisch-matura-formate.ts): richtig-falsch = je Aussage True (0) oder False (1)
     * mit Beleg; fragen = Multiple Choice zum Text, je Frage die Antworten A bis D in choices (options leer);
     * ueberschriften und satzenden = Multiple Matching mit mehr Antworten als Aussagen. Ohne art: Mathematik.
     */
    zuordnung?: { statements: string[]; options: string[]; art?: ZuordnungsArt; choices?: string[][] };
    /** Englisch-Matura Banked Gap Fill: die Wörter im Kasten, alphabetisch, mit den Wörtern, die übrig bleiben. */
    wortliste?: string[];
    /** Englisch-Matura Editing: jede Zeile endet mit einer Lücke; darin das überflüssige Wort oder ✓. */
    editing?: boolean;
    /** Englisch-Matura Writing: die Textsorte und die Wortanzahl, um die es geht (±10 %). */
    schreibauftrag?: { textsorte: string; woerter: number };
  };
  answer: AnswerSpec;
  solution: string;
  hints: string[];
  /**
   * Typical wrong answers and what they reveal (for MC and „2 aus 5“: the option index as string; Zuordnung:
   * Aussage und Buchstabe, „2 → C“; Lückentext zum Ankreuzen: Lücke und Satzteil, „② nach unten offen“).
   */
  errorMap: { answer: string; label: string }[];
  /** Lösungsweg as separate steps (AI tasks); the text in `solution` stays the main form. */
  solutionSteps?: string[];
  /**
   * Erklärung für den Lehrer, von Hand geschrieben; leer = die App schreibt sie aus Fähigkeit und typischen
   * Fehlern (lib/loesungsdaten.ts). Schüler sehen sie nur bei der Freigabe „Alles“.
   */
  teacherNote?: string;
  /** Andere Wege zur selben Lösung, nur wo es sie wirklich gibt (Generatoren, Lehrer). Schüler: nur bei „Alles“. */
  altWays?: string[];
  /** Expected working time in seconds, if known. */
  estimatedTimeSec?: number | null;
  /** Origin: eigen (generators, teacher), ki, oer, lehrplan, demo. Licence data via sourceId (content_sources). */
  sourceType?: string;
  sourceId?: number | null;
  /** Quellenangabe einer übernommenen Aufgabe (Referenzsammlung, lib/referenz.ts): auf dem Blatt und beim Schüler „Quelle: …“. */
  quelle?: string | null;
};

/** Wie bei einer Zuordnung der Englisch-Matura zugeordnet wird (data.zuordnung.art). */
export type ZuordnungsArt = "richtig-falsch" | "fragen" | "ueberschriften" | "satzenden";

export type CheckResult = {
  /** null = cannot be decided automatically (free text: the teacher grades it). */
  correct: boolean | null;
  errorLabel: string | null;
  feedback: string;
  /** Lückentext: numbers (from 1) of the gaps that are still wrong. */
  wrongGaps?: number[];
  /** Fehler korrigieren, Rechenweg, Sachaufgabe: the Fehlerart the app suggests, if a rule fits. */
  errorType?: string | null;
  /**
   * Rechenweg, Sachaufgabe: what is stored when this answer is the last try: teilweise (half, e.g.
   * 2 of 3 parts or the unit missing) or offen (the teacher grades it).
   */
  onFinal?: "teilweise" | "offen" | null;
};

/** Teacher's grade of an answer the app cannot check (free answers) or that the teacher checks again. */
export const REVIEWS = { richtig: "richtig", teilweise: "teilweise richtig", falsch: "falsch" } as const;
export type Review = keyof typeof REVIEWS;
export const isReview = (x: unknown): x is Review => typeof x === "string" && x in REVIEWS;

/**
 * The result line at the end of a test (Minitest, Lernkontrolle, Probeschularbeit): only checked answers count. Answers the
 * teacher still grades are never shown as wrong: all open → „4 von 4 abgegeben“, some open → „Bisher 1 von 2 richtig“.
 */
export function testErgebnis(richtig: number, gesamt: number, wartet: number, abgegeben: number = gesamt): string {
  if (wartet <= 0) return `${richtig} von ${gesamt} richtig`;
  const geprueft = abgegeben - wartet;
  if (geprueft <= 0) return `${abgegeben} von ${gesamt} abgegeben`;
  return `Bisher ${richtig} von ${geprueft} richtig`;
}
/** Formats the teacher grades or may grade again after the app's check. */
export const TEACHER_GRADED = new Set<string>(["free", "fix", "rechenweg", "sachaufgabe"]);

export const GAP = "___";

/** Parses "3/4", "-1 1/2", "0,75", "2" into a number. */
export function parseNumber(raw: string): number | null {
  const s = raw.trim().replace(/\s+/g, " ").replace(/−/g, "-").replace(/:/g, "/");
  if (!s) return null;
  const mixed = s.match(/^(-?)(\d+) (\d+)\/(\d+)$/);
  if (mixed) {
    const [, sign, whole, num, den] = mixed;
    if (Number(den) === 0) return null;
    const v = Number(whole) + Number(num) / Number(den);
    return sign ? -v : v;
  }
  const frac = s.match(/^(-?\d+(?:[.,]\d+)?)\s*\/\s*(-?\d+(?:[.,]\d+)?)$/);
  if (frac) {
    const den = Number(frac[2].replace(",", "."));
    if (den === 0) return null;
    return Number(frac[1].replace(",", ".")) / den;
  }
  const cleaned = s.replace(/\s/g, "").replace(/%$/, "").replace(/€$/, "");
  // German thousands as in a school book: 3.000, 12.500, 1.250.000 (like lib/math-expr.ts); 0.125 stays a decimal
  if (/^-?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/.test(cleaned)) return Number(cleaned.replace(/\./g, "").replace(",", "."));
  if (/^-?\d+(?:[.,]\d+)?$/.test(cleaned)) return Number(cleaned.replace(",", "."));
  const eq = s.match(/^[a-z]\s*=\s*(.+)$/i);
  if (eq) return parseNumber(eq[1]);
  return null;
}

export function normalizeText(s: string, caseSensitive = false) {
  let out = s
    .trim()
    .replace(/[„“”"]/g, '"')
    .replace(/[‘’`´]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/[.!?]+$/, "")
    .trim();
  if (!caseSensitive) out = out.toLowerCase();
  return out;
}

/** Words and punctuation marks one by one, every kind of quotation mark the same, spaces left out. */
const mitSatzzeichen = (s: string, caseSensitive: boolean) =>
  tokenize(s)
    .map((t) => t.text.replace(/[„“”"«»‟]/g, '"'))
    .map((x) => (caseSensitive ? x : x.toLowerCase()))
    .join(" ");

export function sameAnswer(given: string, expected: string, mode: AnswerSpec["mode"], contractions = false, satzzeichen = false) {
  if (satzzeichen) return mitSatzzeichen(given, mode === "exact") === mitSatzzeichen(expected, mode === "exact");
  // a number in a gap or a short answer: 0,5 and 0.5 are the same
  if (mode === "value" || (/^\s*-?\d+([.,]\d+)?\s*$/.test(given) && /^\s*-?\d+([.,]\d+)?\s*$/.test(expected))) {
    const a = parseNumber(given);
    const b = parseNumber(expected);
    if (a !== null && b !== null) return Math.abs(a - b) < 1e-6;
  }
  const norm = (s: string) => (contractions ? langform(normalizeText(s, mode === "exact")) : normalizeText(s, mode === "exact"));
  return norm(given) === norm(expected);
}

/** Eine Endung ohne Bindestrich davor: „-en“ → „en“, „-“ und eine leere Lücke → „“ (keine Endung). */
export const endingOf = (s: string) => s.trim().replace(/^[-‐–—]+/, "").trim();

type Same = (given: string, expected: string, mode: AnswerSpec["mode"], contractions?: boolean, satzzeichen?: boolean) => boolean;
const sameEnding: Same = (given, expected, mode, contractions, satzzeichen) => sameAnswer(endingOf(given), endingOf(expected), mode, contractions, satzzeichen);

/** So stand es bis 12.12.2026 in den Aufgaben zu quadratischen Gleichungen; in gespeicherten Aufgaben nimmt lib/db.ts es heraus. */
export const ALT_KLEINERE_LOESUNG = "(die kleinere Lösung)";

/** Eine Lücke, die „x₁ = ___“ heißt (auch x1, x_2 …). */
const X_LUECKE = /x\s*_?[₁-₉1-9]\s*=\s*___/g;

/**
 * Ob die Lücken einer Aufgabe die Lösungen einer Gleichung sind und darum in jeder Reihenfolge zählen: so gekennzeichnet
 * (`answer.reihenfolgeEgal`, die Generatoren), oder jede Lücke heißt x₁, x₂ … (eine Aufgabe der KI oder der Lehrkraft, und
 * was vor dem 12.12.2026 gesendet wurde). „x = ___   y = ___“ behält seine Reihenfolge.
 */
export function reihenfolgeEgal(task: { answer: Pick<AnswerSpec, "blanks" | "reihenfolgeEgal">; prompt?: string }): boolean {
  if ((task.answer.blanks?.length ?? 0) < 2) return false;
  if (task.answer.reihenfolgeEgal === true) return true;
  const prompt = task.prompt ?? "";
  const luecken = prompt.split("___").length - 1;
  return luecken > 1 && (prompt.match(X_LUECKE)?.length ?? 0) === luecken;
}

/**
 * Eine Zeile, die nur eine Überschrift und mehrere Lücken hat: „Adjektive: ___, ___, ___“, „Nomen: ___; ___“. Die Überschrift
 * hat kein „=“ (x₁ = ___ ist eine eigene Lücke) und keine Lücke.
 */
const GRUPPEN_ZEILE = /^[^\n:_=]{1,40}:\s*___(?:\s*[,;]\s*___)+\s*\.?\s*$/;

/**
 * Eine Angabe, in der die Reihenfolge gefragt ist: der Größe nach, alphabetisch, zeitlich, „<“ … Nur „in der Reihenfolge, in der
 * sie in der Liste / im Satz stehen“ ist keine solche: so standen die Wortarten-Aufgaben bis 15.12.2026 da.
 */
const REIHENFOLGE_GEFRAGT = /größe nach|nach der größe|nach größe|aufsteigend|absteigend|alphabetisch|der reihe nach|zeitlich|zuerst|kleinste|größte|[<>≤≥]|reihenfolge(?!, in der sie)/i;

/** Die Wörter eines Texts, klein geschrieben (für „steht das Wort in der Angabe?“). */
const woerter = (text: string) => new Set(normalizeText(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean));

/**
 * Die Gruppen von Lücken (Stellen ab 0), deren Antworten untereinander in jeder Reihenfolge zählen:
 * - die Lösungen einer Gleichung (`reihenfolgeEgal`): alle Lücken eine Gruppe;
 * - so gekennzeichnet (`answer.gruppen`, die Wortarten-Generatoren);
 * - sonst jede Zeile „Überschrift: ___, ___, ___“, deren Antworten Wörter aus der Angabe sind (herausschreiben, sortieren: eine
 *   Aufgabe der KI, der Lehrkraft oder eine von vor dem 15.12.2026). Nicht, wenn die Angabe eine Reihenfolge verlangt
 *   (`REIHENFOLGE_GEFRAGT`), und nicht „go: ___, ___“ (went, gone stehen nicht in der Angabe: da zählt die Reihenfolge).
 * Eine Lücke außerhalb jeder Gruppe zählt nur an ihrer Stelle.
 */
export function freieGruppen(task: { answer: Pick<AnswerSpec, "blanks" | "reihenfolgeEgal" | "gruppen">; prompt?: string }): number[][] {
  const blanks = task.answer.blanks ?? [];
  if (blanks.length < 2) return [];
  if (reihenfolgeEgal(task)) return [blanks.map((_, i) => i)];
  if (task.answer.gruppen) return task.answer.gruppen.map((g) => g.filter((i) => i >= 0 && i < blanks.length)).filter((g) => g.length > 1);
  const prompt = task.prompt ?? "";
  if (REIHENFOLGE_GEFRAGT.test(prompt)) return [];
  const gruppen: number[][] = [];
  const zeilen = prompt.split("\n");
  let davor = 0;
  const kandidaten: { zeile: number; luecken: number[] }[] = [];
  zeilen.forEach((z, k) => {
    const n = z.split("___").length - 1;
    if (n > 1 && GRUPPEN_ZEILE.test(z.trim())) kandidaten.push({ zeile: k, luecken: Array.from({ length: n }, (_, i) => davor + i) });
    davor += n;
  });
  if (!kandidaten.length) return [];
  // die Wörter der Angabe ohne die Lückenzeilen: dort stehen nur die Überschriften
  const angabe = woerter(zeilen.filter((_, k) => !kandidaten.some((c) => c.zeile === k)).join("\n"));
  const stehtDa = (alt: string) => {
    const w = [...woerter(alt)];
    return w.length > 0 && w.every((x) => angabe.has(x));
  };
  for (const c of kandidaten) {
    if (c.luecken.every((i) => i < blanks.length && blanks[i].some(stehtDa))) gruppen.push(c.luecken);
  }
  return gruppen;
}

/**
 * Welche Lösung (Stelle in `blanks`) jede Lücke des Kindes abbekommt, oder -1. Mit fester Reihenfolge: jede Lücke ihre eigene.
 * In einer Gruppe (`freieGruppen`; `true` = alle Lücken eine Gruppe, die Lösungen einer Gleichung) wird jeder eingetragene Wert
 * einer noch freien Lösung derselben Gruppe zugeordnet, so dass möglichst viele passen (zweimal dasselbe Wort bekommt also nur
 * einmal eine Lösung).
 */
export function lueckenZuordnung(blanks: string[][], values: string[], passt: (given: string, alt: string) => boolean, egal: boolean | number[][]): number[] {
  const ok = (i: number, j: number) => blanks[j].some((alt) => passt(values[i] ?? "", alt));
  const gruppen = egal === true ? [blanks.map((_, i) => i)] : egal === false ? [] : egal;
  const gruppeVon = blanks.map((_, i) => gruppen.find((g) => g.includes(i)) ?? [i]);
  // hat[j]: welche Eingabe die Lösung j hat; ein Weg, der eine frühere Eingabe auf eine andere Lösung umlegt, zählt auch
  const hat: number[] = blanks.map(() => -1);
  const lege = (i: number, gesehen: Set<number>): boolean => {
    for (const j of gruppeVon[i]) {
      if (gesehen.has(j) || !ok(i, j)) continue;
      gesehen.add(j);
      if (hat[j] < 0 || lege(hat[j], gesehen)) {
        hat[j] = i;
        return true;
      }
    }
    return false;
  };
  blanks.forEach((_, i) => lege(i, new Set()));
  return blanks.map((_, i) => hat.indexOf(i));
}

/** Die falschen Lücken (ab 0), so wie das Kind sie ausgefüllt hat: die, die keine Lösung abbekommen (`lueckenZuordnung`). */
export function falscheLuecken(blanks: string[][], values: string[], passt: (given: string, alt: string) => boolean, egal: boolean | number[][]): number[] {
  return lueckenZuordnung(blanks, values, passt, egal)
    .map((j, i) => (j < 0 ? i : -1))
    .filter((i) => i >= 0);
}

/**
 * Die Lösungen einer Gleichung, so wie jemand sie hinschreibt, als einzelne Zahlen: „x₁ = −1, x₂ = −9“, „−9; −1“,
 * „x = −1 oder x = −9“, „L = {−9; −1}“. null, wenn etwas davon keine Zahl ist („x₁,₂ = −5 ± 4“, Worte).
 */
export function geleseneLoesungen(antwort: string): string[] | null {
  const teile = antwort
    .trim()
    // ein Gedankenstrich vor einer Zahl ist ein Minus (so liest die KI manchmal die Handschrift)
    .replace(/[–—](?=\s*\d)/g, "-")
    .replace(/^L\s*=\s*/i, "")
    .replace(/[{}]/g, "")
    .split(/\s*(?:;|\||\boder\b|\bund\b|,\s+|\s+(?=x\s*[_₀-₉0-9]*\s*=))\s*/)
    .map((x) => x.replace(/^.*=\s*/, "").trim())
    .filter(Boolean);
  return teile.length && teile.every((x) => parseNumber(x) !== null) ? teile : null;
}

/**
 * Eine hingeschriebene oder gelesene Antwort (`geleseneLoesungen`) gegen die Lösungen einer Gleichung, in jeder Reihenfolge:
 * alle da = richtig, keine = falsch, ein Teil = teilweise; nicht als Zahlen lesbar oder eine andere Anzahl = null. Eine
 * Doppellösung darf einmal dastehen („x = 3“).
 */
export function loesungenUrteil(task: { answer: Pick<AnswerSpec, "blanks" | "mode"> }, antwort: string): "richtig" | "teilweise" | "falsch" | null {
  const blanks = task.answer.blanks ?? [];
  let werte = geleseneLoesungen(antwort);
  if (!werte || !blanks.length) return null;
  const eineZahl = blanks.every((b) => b.every((alt) => blanks[0].some((x) => sameAnswer(alt, x, "value"))));
  if (werte.length === 1 && eineZahl) werte = blanks.map(() => werte![0]);
  if (werte.length !== blanks.length) return null;
  const falsch = falscheLuecken(blanks, werte, (g, alt) => sameAnswer(g, alt, task.answer.mode ?? "value"), true).length;
  return falsch === 0 ? "richtig" : falsch === blanks.length ? "falsch" : "teilweise";
}

/** Alle Reihenfolgen einer kurzen Liste (bis vier Einträge), die gegebene zuerst; eine längere nur so, wie sie ist. */
function reihenfolgen<T>(xs: T[]): T[][] {
  if (xs.length <= 1 || xs.length > 4) return [xs];
  return xs.flatMap((x, i) => reihenfolgen([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest])).sort((a, b) => Number(b.every((x, i) => x === xs[i])) - Number(a.every((x, i) => x === xs[i])));
}

function labelFor(task: Pick<TaskDraft, "errorMap" | "answer">, given: string, same: Same = sameAnswer) {
  for (const e of task.errorMap) {
    if (same(given, e.answer, task.answer.mode, task.answer.contractions, task.answer.satzzeichen)) return e.label;
  }
  return null;
}

/** ① ② ③ …: so heißen die Lücken eines Lückentexts zum Ankreuzen, wie auf dem Maturablatt. */
export const kreisZahl = (n: number) => (n >= 1 && n <= 20 ? String.fromCharCode(0x245f + n) : `(${n})`);
/** A, B, C, D: die Antworten einer Zuordnung. */
export const buchstabe = (i: number) => String.fromCharCode(65 + i);
const ZAHLWORT: Record<number, string> = { 2: "zwei", 3: "drei", 4: "vier" };

/** Eine Auswahl als JSON-Array von Indizes ("[0,3]", "[2,null]"), auch eine einzelne Zahl ("2"). null = nichts gewählt. */
function indizes(given: string): (number | null)[] {
  let v: unknown;
  try {
    v = JSON.parse(given);
  } catch {
    return [];
  }
  const index = (x: unknown) => (x !== null && x !== "" && Number.isInteger(Number(x)) && Number(x) >= 0 ? Number(x) : null);
  if (Array.isArray(v)) return v.map(index);
  return index(v) === null ? [] : [index(v)];
}

/** Ein Eintrag der Fehlerliste einer Zuordnung: „2 → C“, auch „2C“ oder „2 = c“. */
function zuordnungsFehler(answer: string): { aussage: number; antwort: number } | null {
  const m = answer.trim().match(/^(\d+)\s*(?:→|->|=|:)?\s*([A-Za-z])$/);
  return m ? { aussage: Number(m[1]) - 1, antwort: m[2].toUpperCase().charCodeAt(0) - 65 } : null;
}

/** Matura „2 aus 5“: ein Punkt nur, wenn alle richtigen und keine falsche angekreuzt sind. */
function checkMehrfachwahl(task: Pick<TaskDraft, "errorMap" | "answer">, given: string, richtig: number[]): CheckResult {
  const picked = [...new Set(indizes(given).filter((i): i is number => i !== null))];
  const need = richtig.length;
  const right = picked.filter((i) => richtig.includes(i));
  const wrong = picked.filter((i) => !richtig.includes(i));
  if (right.length === need && !wrong.length) return { correct: true, errorLabel: null, feedback: "Richtig!" };
  const n = ZAHLWORT[need] ?? String(need);
  const fehlen = need - right.length;
  const feedback = !picked.length
    ? `Kreuze ${n} Antworten an.`
    : picked.length > need
      ? `Du hast ${picked.length} Antworten angekreuzt. Genau ${n} sind richtig.`
      : !wrong.length
        ? fehlen === 1
          ? `Eine der ${n} richtigen Antworten fehlt.`
          : `${fehlen} der ${n} richtigen Antworten fehlen.`
        : right.length
          ? right.length === 1 && wrong.length === 1
            ? "Eine Antwort stimmt, die andere nicht."
            : "Nicht alle angekreuzten Antworten stimmen."
          : picked.length === 1
            ? `Die angekreuzte Antwort stimmt nicht. Genau ${n} sind richtig.`
            : "Keine der angekreuzten Antworten stimmt.";
  const errorLabel =
    (wrong.length ? labelFor(task, String(wrong[0])) : null) ??
    (picked.length > need ? `Mehr als ${n} Antworten angekreuzt` : picked.length && !wrong.length ? "Nicht alle richtigen Antworten angekreuzt" : null);
  return { correct: false, errorLabel, feedback };
}

/** Zuordnung: jede Aussage bekommt einen Buchstaben; ein Punkt nur, wenn alle stimmen. */
function checkZuordnung(task: Pick<TaskDraft, "errorMap">, given: string, pairs: number[]): CheckResult {
  const picked = indizes(given);
  const wrong = pairs.map((p, i) => (picked[i] === p ? -1 : i)).filter((i) => i >= 0);
  if (!wrong.length) return { correct: true, errorLabel: null, feedback: "Richtig!" };
  const offen = wrong.filter((i) => picked[i] == null);
  const falsch = wrong.filter((i) => picked[i] != null);
  const liste = (xs: number[]) => xs.map((i) => i + 1).join(" und ");
  // „bei 2“ statt „Aussage 2“: zugeordnet werden auch Terme, Funktionen und Stellen
  const feedback =
    offen.length === pairs.length
      ? "Wähle bei jeder Nummer einen Buchstaben."
      : falsch.length === pairs.length
        ? pairs.length === 2
          ? "Beide Buchstaben stimmen nicht."
          : "Kein Buchstabe stimmt."
        : [
            falsch.length ? `Bei ${liste(falsch)} ${falsch.length === 1 ? "stimmt der Buchstabe" : "stimmen die Buchstaben"} nicht.` : "",
            offen.length ? `Bei ${liste(offen)} fehlt noch ${offen.length === 1 ? "ein Buchstabe" : "der Buchstabe"}.` : "",
          ]
            .filter(Boolean)
            .join(" ");
  const label = falsch
    .map((i) => task.errorMap.find((e) => {
      const f = zuordnungsFehler(e.answer);
      return f !== null && f.aussage === i && f.antwort === picked[i];
    })?.label)
    .find(Boolean);
  return { correct: false, wrongGaps: wrong.map((i) => i + 1), errorLabel: label ?? (falsch.length ? "Falsch zugeordnet" : null), feedback };
}

/**
 * Checks an answer. `given` is the raw value: option index for MC, text for short answers,
 * a JSON array of strings for cloze tasks. Matura-Formate (lib/matura-formate.ts): „2 aus 5“ and Zuordnung
 * get a JSON array of option indices ("[1,4]"; Zuordnung in the order of the statements, null = no letter yet),
 * a Lückentext zum Ankreuzen the chosen phrases like any cloze task.
 */
export function checkAnswer(task: Pick<TaskDraft, "type" | "data" | "answer" | "errorMap"> & { prompt?: string }, given: string): CheckResult {
  const a = task.answer;
  const kuerzen = verlangtGekuerzt(task);
  // Auswendig schreiben: der Text steht in data.passage, verglichen wird Wort für Wort (lib/memorize.ts).
  // Die falschen Wörter sind das Fehler-Etikett des Versuchs — die einzige Spur, die der Lehrer sieht.
  if (task.type === "memorize") {
    const r = checkMemorize(task.data.passage ?? "", given);
    return { correct: r.correct, errorLabel: r.correct ? null : mistakeLabel(r.mistakes), feedback: r.feedback };
  }
  if (task.data.options && a.correctAll?.length) return checkMehrfachwahl(task, given, a.correctAll);
  if (task.type === "zuordnung" && a.pairs?.length) {
    // Englisch-Matura: True or False mit Beleg, Multiple Choice zum Text, Multiple Matching (lib/englisch-matura-pruefen.ts)
    const art = task.data.zuordnung?.art;
    if (art === "richtig-falsch") return pruefeRichtigFalsch(task, given);
    if (art) return pruefeEnglischAuswahl(task, given);
    return checkZuordnung(task, given, a.pairs);
  }
  if (task.data.options && typeof a.correct === "number") {
    const idx = Number(given);
    const correct = idx === a.correct;
    return {
      correct,
      errorLabel: correct ? null : labelFor(task, String(idx)),
      feedback: correct ? "Richtig!" : "Leider nicht richtig.",
    };
  }
  if (a.steps && task.data.steps) {
    // given: JSON array of indices into data.steps, in the order the student put them
    let order: number[] = [];
    try {
      order = (JSON.parse(given) as unknown[]).map(Number);
    } catch {
      order = [];
    }
    const placed = order.map((i) => task.data.steps![i]);
    const right = a.steps.filter((step, i) => placed[i] === step).length;
    const correct = right === a.steps.length && placed.length === a.steps.length;
    return {
      correct,
      errorLabel: correct ? null : labelFor(task, String(placed.findIndex((p, i) => p !== a.steps![i]) + 1)),
      feedback: correct ? "Richtige Reihenfolge!" : `${right} von ${a.steps.length} Schritten stehen an der richtigen Stelle.`,
    };
  }
  if (task.type === "rechenweg" || task.type === "sachaufgabe") return gradeMathTask(task, given).check;
  if (task.type === "fix" && task.data.faulty !== undefined) {
    const long = (s: string) => (a.contractions ? langform(s) : s);
    // in der Langform, und so wie geschrieben: ein Question Tag („doesn't they“) bleibt im Satz kurz
    const labels = a.contractions ? a.fixes?.flatMap((f) => [{ ...f, wrong: long(f.wrong), right: long(f.right) }, f]) : a.fixes;
    const r = checkFix(long(task.data.faulty), (a.accepted ?? []).map(long), long(given), { caseSensitive: a.mode !== "text", labels });
    if (r.correct) return { correct: true, errorLabel: null, feedback: r.total === 1 ? "Richtig verbessert!" : `Alle ${r.total} Fehler richtig verbessert!` };
    let first: FixLabel | undefined = r.missed[0];
    // English: a missing word ("is cleaned", "does not like") has no wrong word to find the label by
    if (a.contractions && first && !first.label) {
      const missing = first.right;
      first = r.missed.find((m) => m.label) ?? labels?.find((l) => l.label && missing && ` ${l.right} `.includes(` ${missing} `)) ?? first;
    }
    const parts = [
      r.total ? `${r.fixed} von ${r.total} ${r.total === 1 ? "Fehler" : "Fehlern"} verbessert.` : "",
      r.extra ? `${r.extra === 1 ? "Eine Stelle, die richtig war, hast" : `${r.extra} Stellen, die richtig waren, hast`} du verändert.` : "",
      !given.trim() ? "Schreib den Text verbessert in das Feld." : r.fixed === r.total && !r.extra ? "Achte auf Satzzeichen sowie Groß- und Kleinschreibung." : "",
    ];
    return { correct: false, errorLabel: first?.label || null, errorType: first?.errorType ?? null, feedback: parts.filter(Boolean).join(" ") };
  }
  // Vokabeln: Artikel, „to“, britisch/amerikanisch und Alternativen zählen; was nicht in der Liste steht, bewertet die Lehrkraft
  if (a.vokabel && (a.accepted?.length || a.blanks?.length === 1)) return pruefeVokabel(task, given);
  // Englisch-Matura: Short Answers, Editing und die Lückentexte der Language in Use, je Lücke bewertet
  if (a.blanks && (a.maxWords || task.data.editing || task.data.wortliste || a.teilpunkte)) return pruefeEnglischLuecken(task, given);
  if (a.blanks) {
    let values: string[] = [];
    try {
      values = JSON.parse(given);
    } catch {
      values = [given];
    }
    // Endungen: „-en“ wie „en“, eine leere Lücke wie „-“ (keine Endung)
    const same = a.endings ? sameEnding : sameAnswer;
    // die Lösungen einer Gleichung (x₁, x₂) zählen in jeder Reihenfolge, die Wörter einer Zeile „Adjektive: ___, ___“ auch
    const egal = reihenfolgeEgal(task);
    const wrong = falscheLuecken(a.blanks, values, (g, alt) => same(g, alt, a.mode ?? "text", a.contractions, a.satzzeichen), freieGruppen(task));
    const correct = wrong.length === 0;
    if (correct && kuerzen && values.some(nichtGekuerzt)) return NICHT_GEKUERZT;
    // genau verglichen (mode exact) und jedes falsche Wort stimmt bis auf Groß- und Kleinschreibung: das sagen
    const nurSchreibung = a.mode === "exact" && !correct && wrong.every((i) => a.blanks![i].some((alt) => same(values[i] ?? "", alt, "text", a.contractions, a.satzzeichen)));
    return {
      correct,
      wrongGaps: correct ? undefined : wrong.map((i) => i + 1),
      // Lückentext zum Ankreuzen: derselbe Satzteil kann in beiden Lücken stehen, die Fehlerliste nennt die Lücke („② 36“)
      errorLabel: correct
        ? null
        : ((egal ? reihenfolgen(values.slice(0, a.blanks.length)) : [values]).map((v) => labelFor(task, v.join(" | "))).find(Boolean) ??
          wrong.map((i) => (task.data.gapOptions ? labelFor(task, `${kreisZahl(i + 1)} ${values[i] ?? ""}`, same) : null) ?? labelFor(task, values[i] ?? "", same)).find(Boolean) ??
          null),
      feedback: task.data.gapOptions
        ? ankreuzFeedback(wrong, values, a.blanks.length)
        : correct
          ? "Alle Lücken richtig!"
          : `${wrong.length} von ${a.blanks.length} Lücken sind noch falsch (Lücke ${wrong.map((i) => i + 1).join(", ")}).${nurSchreibung ? " Achte auf die Groß- und Kleinschreibung." : ""}`,
    };
  }
  if (a.term && a.accepted?.length) return checkTerm(task, given, a.term);
  if (a.accepted && a.accepted.length > 0) {
    let correct = a.accepted.some((exp) => sameAnswer(given, exp, a.mode ?? "text", a.contractions, a.satzzeichen));
    // eine Rechnung, deren Ergebnis eine Zahl ist: „20 km/h“ statt „20“ ist richtig gerechnet. Vorher war das falsch („keine Zahl“),
    // und im Kurzcheck mit einem Versuch stand das Thema dann als nicht gekonnt da (Physik-Test mit echter KI, 10.12.2026).
    if (!correct && task.type === "calc" && a.mode === "value") {
      const zahl = zahlVorEinheit(given);
      correct = zahl !== null && a.accepted.some((exp) => parseNumber(exp) !== null && sameAnswer(zahl, exp, "value"));
    }
    if (correct && kuerzen && nichtGekuerzt(given)) return NICHT_GEKUERZT;
    let feedback = correct ? "Richtig!" : "Leider nicht richtig.";
    if (!correct && a.mode === "value" && parseNumber(given) === null && given.trim()) {
      feedback = "Die Eingabe ist keine Zahl. Schreib z. B. 3/4, 1 1/2 oder 0,75.";
    }
    return { correct, errorLabel: correct ? null : labelFor(task, given), feedback };
  }
  return { correct: null, errorLabel: null, feedback: "Wird bewertet." };
}

/**
 * „20 km/h“, „4 g/cm^3“, „70N“, „12,8 °C“: die Zahl vor einer dazugeschriebenen Einheit (ein Wort ohne Leerzeichen, höchstens
 * 10 Zeichen). Null, wenn da keine Einheit steht oder mehr als eine Zahl („20 30“, „1 1/2“, „3 + 4“).
 */
export function zahlVorEinheit(given: string): string | null {
  return /^\s*(-?\d+(?:[.,]\d+)?(?:\/\d+)?)\s*(?![\d\s;=+*·:,.\-−/])[^\s;=]{1,10}\s*$/u.exec(given.replace(/−/g, "-"))?.[1] ?? null;
}

/**
 * „Berechne und kürze das Ergebnis“: der Wert allein reicht nicht. Verlangt ist es mit `answer.form = "gekuerzt"` oder, für
 * schon gespeicherte und von der KI erstellte Aufgaben, wenn die Angabe „kürze“ sagt und nach dem Wert geprüft wird.
 * „Kürze den Bruch …“ prüft ohnehin genau (mode exact).
 */
function verlangtGekuerzt(task: Pick<TaskDraft, "answer"> & { prompt?: string }): boolean {
  if (task.answer.mode !== "value") return false;
  return task.answer.form === "gekuerzt" || /\bkürze\b|\bgekürzt/i.test(task.prompt ?? "");
}

const ggT = (x: number, y: number): number => (y === 0 ? x : ggT(y, x % y));

/** Ein Term als Antwort: gleich und in der Form, die die Aufgabe verlangt; sonst sagt das Feedback, was fehlt. */
function checkTerm(task: Pick<TaskDraft, "answer" | "errorMap">, given: string, spec: TermSpec): CheckResult {
  const urteile = (task.answer.accepted ?? []).map((exp) => pruefeTerm(given, exp, spec));
  if (urteile.some((u) => u.gleich && u.form)) return { correct: true, errorLabel: null, feedback: "Richtig!" };
  // ein typischer Fehler mit anderem Wert: gleich viel wert; einer mit dem richtigen Wert (nur nicht fertig): gleich geschrieben
  const richtig = task.answer.accepted?.[0] ?? "";
  const label = labelFor(task, given, (g, e) => (pruefeTerm(e, richtig, spec).gleich ? gleicheSchreibung(g, e, spec) : pruefeTerm(g, e, spec).gleich || g.trim() === e.trim()));
  if (urteile.some((u) => u.gleich)) {
    const was = spec.form === "faktorisiert" ? "Der Term ist gleich viel wert, aber noch nicht fertig herausgehoben: schreib ihn als ein Produkt, und in der Klammer darf kein gemeinsamer Faktor mehr stecken." : "Der Term ist gleich viel wert, aber noch nicht fertig: löse alle Klammern auf und fasse gleichartige Glieder zusammen.";
    return { correct: false, errorLabel: label ?? "Noch nicht fertig vereinfacht", errorType: "rechenfehler", feedback: was };
  }
  if (!urteile.some((u) => u.lesbar) && given.trim()) return { correct: false, errorLabel: label, feedback: `Den Term kann ich nicht lesen. Schreib ihn zum Beispiel so: 3x^2 + 2xy − 5.` };
  return { correct: false, errorLabel: label, feedback: label ? `Leider nicht richtig: ${label}.` : "Leider nicht richtig." };
}

/** Ein Bruch in der Antwort, der sich noch kürzen lässt: 14/48, 2 3/6. Dezimalzahlen und ganze Zahlen zählen nicht. */
export function nichtGekuerzt(given: string): boolean {
  for (const m of given.matchAll(/(\d+)\s*\/\s*(\d+)/g)) {
    const [z, n] = [Number(m[1]), Number(m[2])];
    if (n > 1 && ggT(z, n) > 1) return true;
  }
  return false;
}

/** Wert richtig, aber nicht gekürzt: noch ein Versuch; beim letzten Versuch zählt es halb (teilweise). */
const NICHT_GEKUERZT: CheckResult = {
  correct: false,
  errorLabel: "Ergebnis nicht gekürzt",
  errorType: "bruch",
  feedback: "Der Wert stimmt. Kürze das Ergebnis noch vollständig.",
  onFinal: "teilweise",
};

/** Lückentext zum Ankreuzen: die Lücken heißen ① ② wie auf dem Maturablatt; ein Punkt nur, wenn alle stimmen. */
function ankreuzFeedback(wrong: number[], values: string[], gaps: number): string {
  if (!wrong.length) return "Richtig!";
  const leer = wrong.filter((i) => !(values[i] ?? "").trim());
  const liste = (xs: number[]) => xs.map((i) => kreisZahl(i + 1)).join(" und ");
  if (leer.length === gaps) return "Kreuze bei jeder Lücke eine Möglichkeit an.";
  const falsch = wrong.filter((i) => !leer.includes(i));
  return [
    falsch.length === gaps && gaps === 2 ? "Beide Lücken stimmen nicht." : falsch.length ? `Lücke ${liste(falsch)} ${falsch.length === 1 ? "stimmt" : "stimmen"} nicht.` : "",
    leer.length ? `Kreuze bei Lücke ${liste(leer)} noch eine Möglichkeit an.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function gapCount(prompt: string) {
  return prompt.split(GAP).length - 1;
}

/** Graded hints: a nudge, the rule, the first step. More than three are just numbered. */
export const HINT_LABELS = ["Denkanstoß", "Regel", "Erster Schritt"];
export const hintLabel = (i: number) => `Hilfe ${i + 1}${HINT_LABELS[i] ? ` · ${HINT_LABELS[i]}` : ""}`;
