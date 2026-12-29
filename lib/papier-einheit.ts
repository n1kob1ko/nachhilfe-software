/**
 * **Arbeit fotografieren** im Unterricht (niko, Spezifikation Abschnitt 6: „Der Schüler darf am Tablet ODER auf Papier
 * arbeiten. Papierarbeit wird IN der laufenden Einheit fotografiert und wie digitale Arbeit bewertet.“). Kein zweites
 * Lesesystem: dieselben Seiten (Material des Schülers), dieselbe Route `/material/blatt`, dieselbe KI-Funktion `blatt`
 * und dieselbe Vorschau wie „Gelöstes Blatt einlesen“ (lib/blatt-einlesen.ts).
 *
 * - Welches Blatt: die Übungen dieser Einheit (gesendet, mit noch offenen Aufgaben), ihr gedruckter Minitest und Übungen, die
 *   während der Einheit für diesen Schüler erstellt und nicht gesendet wurden (`blaetterDerEinheit`). Nie das Blatt eines
 *   anderen Schülers. Ein Blatt, das die App nicht kennt („Ein anderes Blatt“), geht den Weg von „Gelöstes Blatt einlesen“.
 * - Gelesen wird gegen die ORIGINAL-Aufgaben: die Anfrage trägt Angabe, Lösung und Punkte je Aufgabe in ihrer Reihenfolge; die
 *   KI liest nur die Antwort je Nummer ab und schlägt richtig / teilweise / falsch / leer vor, „nicht lesbar“ ist nie falsch.
 *   Wo die App selbst prüfen kann (akzeptierte Antworten, Zahlen, Auswahl, Rechenweg), prüft sie die gelesene Antwort; sagt
 *   sie etwas anderes oder ist die Lesung unsicher, ist die Zeile gelb und ohne Vorwahl (`zusammenfuehren`).
 * - Nichts zählt vor „Übernehmen“, und solange eine Zeile gelb oder ohne Bewertung ist, geht „Übernehmen“ nicht: eine
 *   unsichere Lesung wird nie als Ergebnis gespeichert. Dann Antworten an DERSELBEN Zuweisung (unit_id der Einheit), wie am
 *   Gerät: Lernstand, Abschluss („Auf Papier: Übung „…“ 7 von 10, 2 unsicher geprüft“) und Dokumentation sehen sie.
 * - Ohne KI (aus, Budget, Grenze je Schüler, manueller Modus) dieselbe Vorschau zum Antippen. Die Kosten stehen vor dem Lesen
 *   neben dem Knopf; gelesen wird nur auf Tippen, nur mit „kein Name darauf“, und kein Name aus der App geht mit.
 *
 * Gemeinsame Bewertung (C3, lib/zu-bewerten.ts):
 * - Die Lesung wird auf dem Server gespeichert (`papier_lesungen`). „Übernehmen“ rechnet daraus und aus der eigenen Prüfung der
 *   App neu, welche Zeilen unsicher waren; was der Browser dazu schickt (gelb, unsicher, gelesen), zählt nicht.
 * - Eine unsichere Zeile, die die Lehrkraft noch nicht entschieden hat, sperrt „Übernehmen“ nicht mehr: sie wird als Antwort
 *   gespeichert, die auf die Lehrkraft wartet (`review = 'offen'`, zählt nirgends), mit dem Grund, und steht in „Zu bewerten“.
 *   Eine Zeile ohne Grund dafür muss bewertet sein.
 * - Eine Probeschularbeit auf Papier geht auch ohne laufende Einheit, von der Prüfungskarte aus (`unitId` null): dann ohne
 *   unit_id, das Ergebnis steht auf der Prüfungskarte und offene Antworten in „Zu bewerten“ des Schülers.
 */
import { leseBlattMitAufgaben, type BlattMitAufgabenGelesen } from "./ai";
import { budget, costOf, FUNCTIONS, isLocalModel, routeFor } from "./ai/config";
import { breakerState, budgetUsedUp, schuelerGestoppt } from "./ai/router";
import { grenzeErreichtText } from "./ai/schueler-kosten";
import { documentAssignment } from "./autodoc";
import { BLATT_TITEL, blattLesbar, PAPIER_ANTWORT, seitenFuerKi, speichereBlatt } from "./blatt-einlesen";
import { istBewertung, MAX_SEITEN, papierErgebnis, unsichereZuerst, zusammenfuehren, type AppUrteil, type Bewertung, type BlattVorschlag, type BlattZeile, type GelesenerWeg, type LesungUrteil, type PapierAufgabe, type PapierErgebnis } from "./blatt-regeln";
import { angabeText, loesungText } from "./cockpit";
import { levelOf } from "./curriculum";
import { db, json } from "./db";
import { dayOf } from "./exams";
import { getMaterial, hatDatei } from "./materials";
import { gradeMathTask } from "./math-task";
import { punkteDerAufgaben } from "./probeschularbeit";
import * as repo from "./repo";
import { ALT_KLEINERE_LOESUNG, checkAnswer, loesungenUrteil, reihenfolgeEgal, type TaskDraft } from "./tasks";
import { getUnit, touchUnit, type UnitView } from "./units";
import { heftAngabe, KI_HINWEIS_HEFT, zeichnenDer } from "./zeichnen";
import { pdfHeftInfo } from "./pdf-heft-info";

/** Für die Lesung eines PDF-Hefts: was gedruckt ist und was der Schüler geschrieben hat. */
export const PDF_HEFT_HINWEIS =
  "Die Seiten sind das gedruckte Blatt (schwarze Schrift, Linien, Grafiken) mit der Handschrift des Schülers darauf in Blau, am Tablet mit dem Stift geschrieben. Bewerte nur das Blaue: die gedruckten Lückenstriche, Kästchen und Beispiele sind keine Antworten. Unter einer Seite können Kästchen mit weiterer Rechnung folgen.";

/** Ein Blatt, das in dieser Einheit auf Papier gelöst worden sein kann. `key`: „z12“ (Zuweisung) oder „u34“ (Übung, nicht gesendet). */
export type PapierBlatt = {
  key: string;
  worksheetId: number;
  assignmentId: number | null;
  titel: string;
  /**
   * gesendet: an den Schüler gesendet; minitest: der gedruckte Minitest; gedruckt: aus einem Schritt gedruckt statt gesendet
   * (lib/cockpit.ts `druckeImSchritt`); erstellt: in der Einheit erstellt, nicht gesendet;
   * probe: eine Probeschularbeit dieses Schülers mit offenen Aufgaben (auch eine eigene, lib/probe-extern.ts), von wann auch immer;
   * hausuebung: eine Hausübung mit Übung und offenen Aufgaben (lib/hausuebung-zurueck.ts), auf Papier gemacht
   */
  art: "gesendet" | "minitest" | "gedruckt" | "erstellt" | "probe" | "hausuebung";
  /** nur bei einer Hausübung: ihre Id; ihre Antworten bekommen keine unit_id (Hausübung ist kein Unterricht) */
  homeworkId?: number;
  /** wann gesendet oder erstellt (wie gespeichert) */
  am: string;
  /** die Aufgaben ohne fertige Antwort, in der Reihenfolge des Blatts */
  aufgaben: PapierAufgabe[];
  /** so viele Aufgaben sind schon am Gerät fertig und fehlen deshalb */
  schonFertig: number;
};

/** Der Wert für „Ein anderes Blatt“ (nicht aus dieser Einheit): wie „Gelöstes Blatt einlesen“. */
export const ANDERES_BLATT = "anders";

const eineZeile = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Der Titel ohne den Vornamen davor („Mia – Brüche“ → „Brüche“), wie auf dem gedruckten Blatt. */
function blattTitel(w: repo.Worksheet, student: repo.Student) {
  const first = student.name.split(" ")[0];
  return w.title.startsWith(`${first} – `) ? w.title.slice(first.length + 3) : w.title;
}

/** Die Höchstpunkte je Aufgabe: eingetragen; bei einer Probeschularbeit sonst die üblichen; sonst keine. */
function punkteVon(w: repo.Worksheet, tasks: repo.Task[]): Map<number, number | null> {
  if (w.probe_test_id) return punkteDerAufgaben(w.id, tasks);
  const rows = db().prepare("SELECT id, points FROM tasks WHERE worksheet_id = ?").all(w.id) as { id: number; points: number | null }[];
  return new Map(rows.map((r) => [r.id, r.points]));
}

const REIHENFOLGE_EGAL = "Die Reihenfolge der Lösungen ist egal: beide Lösungen in jeder Reihenfolge sind richtig.";

/** Die Angabe einer Aufgabe für die Lesung und die Vorschau; eine ältere Aufgabe verlangt dabei nicht mehr „die kleinere Lösung“ zuerst. */
export function angabeFuerLesung(t: Pick<TaskDraft, "prompt" | "data">): string {
  return angabeText({ ...t, prompt: t.prompt.replace(` ${ALT_KLEINERE_LOESUNG}`, "").replace(ALT_KLEINERE_LOESUNG, "") });
}

/**
 * Die Lösung einer Aufgabe für die Lesung und die Vorschau. Sind die Lücken die Lösungen einer Gleichung, steht dabei, dass
 * ihre Reihenfolge egal ist: sonst liest die KI „x₁ = −1, x₂ = −9“ gegen „x₁ = −9, x₂ = −1“ als teilweise richtig (niko, 12.12.2026).
 */
export function loesungFuerLesung(t: Pick<TaskDraft, "prompt" | "answer" | "data" | "solution" | "solutionSteps">): string {
  const l = loesungText(t);
  return reihenfolgeEgal(t) ? `${l}\n${REIHENFOLGE_EGAL}` : l;
}

function blattAus(w: repo.Worksheet, student: repo.Student, art: PapierBlatt["art"], am: string, assignmentId: number | null): PapierBlatt | null {
  if (w.archived_at) return null;
  // never the sheet of another student
  if (w.student_id != null && w.student_id !== student.id) return null;
  const tasks = repo.listTasks(w.id);
  if (!tasks.length) return null;
  const fertig = new Set(assignmentId ? repo.listAttemptsForAssignment(assignmentId).filter((a) => a.final).map((a) => a.task_id) : []);
  const punkte = punkteVon(w, tasks);
  const aufgaben = tasks
    .map((t, i) => ({ t, nr: String(i + 1) }))
    .filter(({ t }) => !fertig.has(t.id))
    // an own Probeschularbeit keeps the numbers of its sheet („1a“), so the reading finds them on the photo
    .map(({ t, nr }) => ({ taskId: t.id, nr: t.data.nummer?.trim() || nr, aufgabe: angabeFuerLesung(t), loesung: loesungFuerLesung(t), max: punkte.get(t.id) ?? null, skillId: t.skillId }));
  if (!aufgaben.length) return null;
  return { key: assignmentId ? `z${assignmentId}` : `u${w.id}`, worksheetId: w.id, assignmentId, titel: blattTitel(w, student), art, am, aufgaben, schonFertig: fertig.size };
}

/**
 * Die Blätter, die in dieser Einheit auf Papier gelöst worden sein können, das neueste zuerst: die in der Einheit gesendeten
 * Übungen mit noch offenen Aufgaben, der gedruckte Minitest und Übungen, die während der Einheit für diesen Schüler erstellt
 * und nicht gesendet wurden. Nur Blätter dieses Schülers (oder ohne Schüler, aus dem Bestand); nie die eines anderen.
 */
export function blaetterDerEinheit(unitId: number): PapierBlatt[] {
  const unit = getUnit(unitId);
  const student = unit ? repo.getStudent(unit.student_id) : null;
  if (!unit || !student) return [];
  const out: PapierBlatt[] = [];
  const gesehen = new Set<number>();
  const zuweisungen = db()
    .prepare("SELECT id, worksheet_id, assigned_at FROM assignments WHERE unit_id = ? AND student_id = ? AND archived_at IS NULL ORDER BY assigned_at DESC, id DESC")
    .all(unit.id, student.id) as { id: number; worksheet_id: number; assigned_at: string }[];
  for (const a of zuweisungen) {
    gesehen.add(a.worksheet_id);
    const w = repo.getWorksheet(a.worksheet_id);
    const b = w ? blattAus(w, student, "gesendet", a.assigned_at, a.id) : null;
    if (b) out.push(b);
  }
  // printed, never sent: the unit's Minitest, exercises printed from a step, and exercises made for this student during the unit
  // without any assignment
  const gedruckt = db()
    .prepare(
      `SELECT w.id, w.created_at, (w.minitest_unit_id = ?) AS minitest, (w.gedruckt_unit_id = ?) AS gedruckt FROM worksheets w
       WHERE (w.minitest_unit_id = ? OR w.gedruckt_unit_id = ? OR (w.student_id = ? AND datetime(w.created_at) >= datetime(?)))
         AND NOT EXISTS (SELECT 1 FROM assignments a WHERE a.worksheet_id = w.id AND a.student_id = ?)
       ORDER BY w.created_at DESC, w.id DESC`,
    )
    .all(unit.id, unit.id, unit.id, unit.id, student.id, unit.started_at, student.id) as { id: number; created_at: string; minitest: number; gedruckt: number }[];
  for (const r of gedruckt) {
    if (gesehen.has(r.id)) continue;
    const w = repo.getWorksheet(r.id);
    const b = w && w.kind !== "bibliothek" ? blattAus(w, student, r.minitest ? "minitest" : w.probe_test_id ? "probe" : r.gedruckt ? "gedruckt" : "erstellt", r.created_at, null) : null;
    if (b) gesehen.add(r.id);
    if (b) out.push(b);
  }
  out.push(...probenDes(student, gesehen));
  out.push(...hausuebungenDes(student, gesehen));
  // newest first over both kinds (assigned_at and created_at are both UTC „YYYY-MM-DD HH:MM:SS“)
  return out.sort(neuesteZuerst);
}

const neuesteZuerst = (x: PapierBlatt, y: PapierBlatt) => (x.am < y.am ? 1 : x.am > y.am ? -1 : 0);

/**
 * A Probeschularbeit of this student (made in the app or uploaded, lib/probe-extern.ts) is often written on paper at any time:
 * with its assignment when it was sent (the open tasks go on there), else printed.
 */
function probenDes(student: repo.Student, gesehen = new Set<number>()): PapierBlatt[] {
  const out: PapierBlatt[] = [];
  const proben = db()
    .prepare("SELECT id, created_at FROM worksheets WHERE probe_test_id IS NOT NULL AND student_id = ? AND archived_at IS NULL ORDER BY created_at DESC, id DESC LIMIT 10")
    .all(student.id) as { id: number; created_at: string }[];
  for (const r of proben) {
    if (gesehen.has(r.id)) continue;
    const w = repo.getWorksheet(r.id);
    const a = db().prepare("SELECT id FROM assignments WHERE worksheet_id = ? AND student_id = ? AND archived_at IS NULL ORDER BY id DESC LIMIT 1").get(r.id, student.id) as { id: number } | undefined;
    const b = w ? blattAus(w, student, "probe", r.created_at, a?.id ?? null) : null;
    if (b) out.push(b);
  }
  return out;
}

/** So viele Hausübungen (die neuesten mit offenen Aufgaben) stehen zur Wahl. */
const HAUSUEBUNGEN = 3;

/**
 * Ein Übungsblatt für zu Hause aus einem Test-Paket (`settings.stoffpaket.rolle = "tag"`, lib/testpaket-nachschub.ts): bis zu sechs
 * davon gehen auf einmal mit, eines je Tag bis zum Test. Jedes muss fotografiert werden können, also zählen sie nicht zur Grenze.
 */
const istTagblatt = (w: repo.Worksheet) => json<{ stoffpaket?: { rolle?: string } }>(w.settings ?? "", {}).stoffpaket?.rolle === "tag";

/**
 * Hausübung zurück (E2, lib/hausuebung-zurueck.ts): die Hausübungen dieses Schülers mit Übung und noch offenen Aufgaben, die neuesten
 * zuerst. Auf Papier gemacht, wird das Blatt fotografiert und gegen seine Aufgaben gelesen wie jedes andere.
 */
function hausuebungenDes(student: repo.Student, gesehen = new Set<number>()): PapierBlatt[] {
  const rows = db()
    .prepare(
      `SELECT h.id AS homework_id, a.id AS assignment_id, a.worksheet_id, a.assigned_at FROM homework h JOIN assignments a ON a.id = h.assignment_id
       WHERE h.student_id = ? AND a.student_id = h.student_id AND a.archived_at IS NULL AND a.completed_at IS NULL ORDER BY a.assigned_at DESC, h.id DESC LIMIT 30`,
    )
    .all(student.id) as { homework_id: number; assignment_id: number; worksheet_id: number; assigned_at: string }[];
  const out: PapierBlatt[] = [];
  let andere = 0;
  for (const r of rows) {
    if (gesehen.has(r.worksheet_id)) continue;
    const w = repo.getWorksheet(r.worksheet_id);
    const tag = !!w && istTagblatt(w);
    if (!tag && andere >= HAUSUEBUNGEN) continue;
    const b = w ? blattAus(w, student, "hausuebung", r.assigned_at, r.assignment_id) : null;
    if (!b) continue;
    gesehen.add(r.worksheet_id);
    if (!tag) andere++;
    out.push({ ...b, homeworkId: r.homework_id });
  }
  return out;
}

/**
 * Ohne laufende Einheit (Gemeinsame Bewertung, C3): die Probeschularbeiten dieses Schülers mit offenen Aufgaben, die neueste
 * zuerst. Von der Prüfungskarte aus „Arbeit fotografieren“; nie ein anderes Blatt, nie das eines anderen Schülers. Dazu seine
 * Hausübungen mit offenen Aufgaben (E2, von der Hausübung im Profil aus).
 */
export function blaetterOhneEinheit(studentId: number): PapierBlatt[] {
  const student = repo.getStudent(studentId);
  if (!student) return [];
  const gesehen = new Set<number>();
  const proben = probenDes(student, gesehen);
  for (const b of proben) gesehen.add(b.worksheetId);
  return [...proben, ...hausuebungenDes(student, gesehen)].sort(neuesteZuerst);
}

/** Das Blatt der Einheit zu einer Übung (z. B. der eben gesendeten): das neueste mit dieser Übung, sonst null. */
export const blattZurUebung = (blaetter: PapierBlatt[], worksheetId: number | null) => (worksheetId ? (blaetter.find((b) => b.worksheetId === worksheetId) ?? null) : null);

// ---------- KI: Tor und Kosten ----------

/** Typische Größe einer Lesung: je Seite (Foto oder PDF-Seite), Aufgabenliste, Antwort mit Nachdenken. */
const TYPISCH_SEITE = 1_700;
const TYPISCH_TEXT = 2_500;
const TYPISCH_AUS = 4_000;

/**
 * Was das Lesen von `seiten` Seiten etwa kostet, in Dollar; null, wenn es nichts kostet (manuell, lokales Modell). F0b: mit der echten
 * Zahl der gewählten Seiten, nicht mehr immer zwei. Gibt es mindestens drei Lesungen der letzten 60 Tage, zählt ihr Schnitt, umgerechnet
 * auf diese Seitenzahl (Verhältnis der Schätzungen nach dem Preis des Modells); sonst die Schätzung allein.
 */
export function kostenPapierUsd(seiten: number, now = Date.now()): number | null {
  const route = routeFor("blatt");
  if (route.provider === "manual" || isLocalModel(route.provider)) return null;
  const n = Math.max(1, Math.round(seiten));
  const preis = (input: number, output: number) => costOf(route.model, FUNCTIONS.blatt.tier, { input, output, cacheWrite: 0, cacheRead: 0 });
  const schaetzung = preis(n * TYPISCH_SEITE + TYPISCH_TEXT, TYPISCH_AUS);
  const seit = new Date(now - 60 * 86_400_000).toISOString();
  const m = db()
    .prepare("SELECT COUNT(*) AS n, AVG(cost_usd) AS usd, AVG(input_tokens + cache_write_tokens + cache_read_tokens) AS ein, AVG(output_tokens) AS aus FROM ai_calls WHERE fn = 'blatt' AND status = 'ok' AND test = 0 AND cost_usd > 0 AND created_at >= ?")
    .get(seit) as { n: number; usd: number | null; ein: number | null; aus: number | null };
  const schnitt = m.n >= 3 && m.usd !== null && m.ein ? preis(m.ein, m.aus ?? TYPISCH_AUS) : 0;
  return schnitt > 0 ? m.usd! * (schaetzung / schnitt) : schaetzung;
}

/** „Lesen kostet ca. 3 Cent“ für `seiten` Seiten (lib/papier-einheit.ts `kostenPapierUsd`). */
export function kostenPapier(seiten: number, now = Date.now()): string {
  const route = routeFor("blatt");
  if (route.provider === "manual") return "Lesen kostet nichts (manueller Modus)";
  const usd = kostenPapierUsd(seiten, now);
  if (usd === null) return "Lesen kostet nichts (lokales Modell)";
  return `Lesen kostet ca. ${Math.max(1, Math.round((usd / budget().usdPerEur) * 100))} Cent`;
}

/** Die Kosten für 1 bis `MAX_SEITEN` Seiten, Index = Seitenzahl (0 wie 1): die Seite zeigt sie zur Zahl der gewählten Seiten. */
export const kostenJeSeiten = (now = Date.now()): string[] => Array.from({ length: MAX_SEITEN + 1 }, (_, i) => kostenPapier(Math.max(1, i), now));

/**
 * Darf die KI dieses Blatt jetzt lesen? Sonst der Grund in einem Satz, und die Lehrkraft trägt die Bewertung selbst ein:
 * KI aus oder ohne Fotos, Monatsbudget aufgebraucht, Grenze je Schüler erreicht, nach Ausfällen pausiert.
 */
export function papierTor(studentId: number): { erlaubt: true; kosten: string[] } | { erlaubt: false; grund: string } {
  const geht = blattLesbar();
  if (!geht.ok) return { erlaubt: false, grund: geht.grund.replace("Trag die Aufgaben selbst ein.", "Trag die Bewertung selbst ein.") };
  if (budgetUsedUp("blatt")) return { erlaubt: false, grund: "Das KI-Budget für diesen Monat ist aufgebraucht. Trag die Bewertung selbst ein." };
  if (schuelerGestoppt("blatt", studentId)) return { erlaubt: false, grund: `${grenzeErreichtText()} Trag die Bewertung selbst ein.` };
  if (breakerState().paused) return { erlaubt: false, grund: "Die KI war zuletzt nicht erreichbar und pausiert ein paar Minuten. Trag die Bewertung selbst ein." };
  return { erlaubt: true, kosten: kostenJeSeiten() };
}

// ---------- Lesen ----------

/** Name und Nachname des Schülers aus einem Text, falls eine Aufgabe ihn nennt: an die KI geht kein Name aus der App. */
export function ohneNamen(text: string, name: string): string {
  let out = text;
  for (const teil of name.split(/\s+/).filter((t) => t.length >= 3)) out = out.replace(new RegExp(`(?<![\\p{L}])${teil.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "giu"), "…");
  return out;
}

/** Ein Buchstabe („B“, „b)“) oder der Text einer Auswahl → ihr Index; sonst -1. */
function auswahlIndex(options: string[], antwort: string): number {
  const a = antwort.trim().toLowerCase();
  const buchstabe = /^([a-z])(\)|\.|:)?(\s|$)/.exec(a);
  if (buchstabe) {
    const i = buchstabe[1].charCodeAt(0) - 97;
    if (i < options.length) return i;
  }
  return options.findIndex((o) => o.trim().toLowerCase() === a);
}

/**
 * Was die App selbst zur gelesenen Antwort sagt, wo sie es kann: akzeptierte Antworten und Zahlen (wie am Gerät), eine
 * Auswahl, eine einzelne Lücke, die Lösungen einer Gleichung in jeder Reihenfolge, der Rechenweg (lib/math-task.ts mit den gelesenen Zeilen). Sonst null: dann zählt die Lesung,
 * und die Lehrkraft sieht sie in der Vorschau.
 */
export function appUrteil(task: Pick<TaskDraft, "type" | "data" | "answer" | "errorMap"> & { prompt?: string }, antwort: string, weg: string[] = []): AppUrteil {
  const a = task.answer;
  if (!antwort.trim() && !weg.some((z) => z.trim())) return null;
  const ja = (c: boolean | null | undefined): AppUrteil => (c === true ? "richtig" : c === false ? "falsch" : null);
  try {
    if (task.type === "rechenweg") {
      const r = gradeMathTask(task, JSON.stringify({ steps: weg.map((z) => z.trim()).filter(Boolean), result: antwort.trim() })).check;
      return r.correct === true ? "richtig" : r.correct === false ? (r.onFinal === "teilweise" ? "teilweise" : "falsch") : null;
    }
    if (task.type === "sachaufgabe" || task.type === "free" || task.type === "fix" || task.type === "memorize" || task.type === "zuordnung" || task.type === "order") return null;
    if (task.data.options?.length) {
      if (a.correctAll?.length || typeof a.correct !== "number") return null;
      const i = auswahlIndex(task.data.options, antwort);
      return i < 0 ? null : ja(checkAnswer(task, String(i)).correct);
    }
    if (a.blanks && reihenfolgeEgal(task)) return loesungenUrteil(task, antwort);
    if (a.blanks) return a.blanks.length === 1 && !a.maxWords && !task.data.editing && !task.data.wortliste && !a.teilpunkte ? ja(checkAnswer(task, JSON.stringify([antwort.trim()])).correct) : null;
    if (a.accepted?.length) return ja(checkAnswer(task, antwort.trim()).correct);
  } catch {
    return null;
  }
  return null;
}

/**
 * Aus der Lesung die Zeilen der Vorschau, genau eine je offener Aufgabe des Blatts (nie eine erfundene): die gelesene Antwort,
 * die eigene Prüfung der App, der Vorschlag und warum eine Zeile gelb ist. Unsichere Zeilen zuerst.
 */
export function vorschlagMitAufgaben(g: BlattMitAufgabenGelesen, blatt: Pick<PapierBlatt, "titel" | "aufgaben">, tasks: Map<number, Pick<TaskDraft, "type" | "data" | "answer" | "errorMap">>): BlattVorschlag {
  const fremd = g.aufgaben.some((x) => !(Math.round(x.nr) >= 1 && Math.round(x.nr) <= blatt.aufgaben.length));
  return vorschlagAusLesung(lesungZeilen(g, blatt), g.anderes_blatt, blatt, tasks, fremd);
}

/**
 * Dasselbe aus der gespeicherten Lesung (je Aufgabe, `LesungZeile`): beim Lesen und, ohne neue Anfrage, wenn die Seite neu geladen
 * wird (`offeneLesung`). `fremd`: die Lesung nannte Aufgaben, die nicht auf dem Blatt stehen (das weiß nur die frische Lesung).
 */
function vorschlagAusLesung(gelesen: LesungZeile[], anderesBlatt: boolean, blatt: Pick<PapierBlatt, "titel" | "aufgaben">, tasks: Map<number, Pick<TaskDraft, "type" | "data" | "answer" | "errorMap">>, fremd = false): BlattVorschlag {
  const hinweise: string[] = [];
  const zeilen: BlattZeile[] = blatt.aufgaben.map((a) => {
    const basis = { nr: a.nr, aufgabe: a.aufgabe, punkte: null, max: a.max, skillId: a.skillId, taskId: a.taskId, loesung: a.loesung };
    const l = gelesen.find((x) => x.taskId === a.taskId);
    const z = urteilAusLesung(l, tasks.get(a.taskId), anderesBlatt);
    const weg = gelesenerWeg(l, tasks.get(a.taskId));
    return { ...basis, antwort: z.antwort, bewertung: z.bewertung, pruefen: z.pruefen, offen: z.offen, warUnsicher: z.warUnsicher, grund: z.pruefen ? z.grund : "", fehler: !z.pruefen && z.bewertung !== "richtig" ? (z.grund ?? "") : "", ...(weg ? { weg } : {}) };
  });
  if (anderesBlatt) hinweise.push("Die Fotos zeigen vielleicht ein anderes Blatt. Bitte jede Zeile prüfen.");
  if (fremd) hinweise.push("Die Lesung nannte Aufgaben, die nicht auf diesem Blatt stehen. Sie sind weggelassen.");
  const gelb = zeilen.filter((z) => z.pruefen).length;
  if (gelb) hinweise.push(gelb === 1 ? "Eine Zeile ist unsicher und steht oben. Bitte prüfen, dann zählt sie." : `${gelb} Zeilen sind unsicher und stehen oben. Bitte prüfen, dann zählen sie.`);
  return { titel: blatt.titel, zeilen: unsichereZuerst(zeilen), gesamt: null, gesamtMax: null, note: null, hinweise };
}

/** Was die Lesung zu einer Aufgabe des Blatts sagt, so wie es auf dem Server gespeichert wird; `fehlt`: nicht gelesen. */
export type LesungZeile = {
  taskId: number;
  fehlt?: boolean;
  antwort: string;
  weg: string[];
  bewertung: LesungUrteil;
  unsicher: boolean;
  grund: string;
  /** die erste Zeile von `weg` (ab 1), in der laut Lesung ein Fehler passiert; fehlt bei älteren Lesungen */
  fehlerZeile?: number | null;
  /** PDF-Heft: die Punkte, die die KI vergeben hat (nur bei „teilweise“ zwischen 0 und dem Höchstwert); fehlt sonst */
  punkte?: number | null;
};

/** Die Lesung je Aufgabe des Blatts, in seiner Reihenfolge (Nummer i + 1 der Anfrage); eine Nummer, die nicht auf dem Blatt steht, fällt weg. */
function lesungZeilen(g: BlattMitAufgabenGelesen, blatt: Pick<PapierBlatt, "aufgaben">): LesungZeile[] {
  return blatt.aufgaben.map((a, i) => {
    const k = g.aufgaben.find((x) => Math.round(x.nr) === i + 1);
    if (!k) return { taskId: a.taskId, fehlt: true, antwort: "", weg: [], bewertung: "nicht_lesbar", unsicher: true, grund: "" };
    const weg = (k.rechenweg ?? []).map((z) => eineZeile(z, 200)).filter(Boolean).slice(0, 20);
    const fz = Math.round(Number(k.fehlerzeile));
    const fehlerZeile = (k.bewertung === "teilweise" || k.bewertung === "falsch") && fz >= 1 && fz <= weg.length ? fz : null;
    return { taskId: a.taskId, antwort: eineZeile(k.antwort, 200), weg, bewertung: k.bewertung, unsicher: k.unsicher, grund: eineZeile(k.grund, 200), fehlerZeile, punkte: teilPunkte(k.bewertung, k.punkte, a.max) };
  });
}

export type { GelesenerWeg };

/** Teilpunkte der Lesung: nur bei „teilweise“, auf halbe Punkte, mehr als 0 und weniger als alle; sonst null (dann gilt die Hälfte). */
export function teilPunkte(bewertung: string, punkte: number | null | undefined, max: number | null): number | null {
  if (bewertung !== "teilweise" || max == null || punkte == null || !Number.isFinite(punkte)) return null;
  const p = Math.round(punkte * 2) / 2;
  return p > 0 && p < max ? p : null;
}

/**
 * Die erste falsche Zeile im gelesenen Rechenweg (ab 1). Wo die App den Weg selbst nachrechnen kann (Rechenweg mit Angabe,
 * lib/math-task.ts), gilt ihre Zeile; sonst die der Lesung. Ohne gelesenen Weg null. Eine als richtig gelesene Aufgabe hat keine.
 */
export function gelesenerWeg(l: LesungZeile | undefined, task: Pick<TaskDraft, "type" | "data" | "answer" | "errorMap"> | undefined): GelesenerWeg | null {
  if (!l || l.fehlt || !l.weg.length) return null;
  let falsch: number | null = l.bewertung === "teilweise" || l.bewertung === "falsch" ? (l.fehlerZeile ?? null) : null;
  if (task?.type === "rechenweg" && l.bewertung !== "nicht_lesbar" && l.bewertung !== "leer") {
    try {
      const i = (gradeMathTask(task, JSON.stringify({ steps: l.weg, result: l.antwort })).view.steps ?? []).findIndex((s) => s.status === "fehler");
      if (i >= 0) falsch = i + 1;
    } catch {
      // die Zeile der Lesung bleibt
    }
  }
  if (falsch !== null && (falsch < 1 || falsch > l.weg.length)) falsch = null;
  return { zeilen: l.weg, falsch, grund: l.bewertung === "teilweise" || l.bewertung === "falsch" ? l.grund : "", ...(l.unsicher ? { unsicher: true } : {}) };
}

/** Die Lesung, aus der eine Papierarbeit (auch ein Heft) übernommen wurde, je Aufgabe. */
export function lesungDerArbeit(papierId: number): LesungZeile[] {
  const r = db().prepare("SELECT l.zeilen FROM papier_arbeiten p JOIN papier_lesungen l ON l.id = p.lesung_id WHERE p.id = ?").get(papierId) as { zeilen: string } | undefined;
  return r ? json<LesungZeile[]>(r.zeilen, []) : [];
}

/** Warum eine Zeile unsicher ist: die Lesung (unsicher, nicht lesbar, nicht gelesen) oder die App prüft anders. */
export type UnsicherArt = "ki" | "app";

/**
 * Lesung und eigene Prüfung der App zu einer Aufgabe, aus der gespeicherten Lesung neu gerechnet (beim Lesen für die Vorschau
 * und auf dem Server bei „Übernehmen“, mit denselben Regeln): Vorschlag, gelb, ohne Vorwahl, Grund und woher die Unsicherheit kommt.
 */
export function urteilAusLesung(l: LesungZeile | undefined, task: Pick<TaskDraft, "type" | "data" | "answer" | "errorMap"> | undefined, anderesBlatt: boolean) {
  if (!l || l.fehlt) return { antwort: "", bewertung: "falsch" as Bewertung, pruefen: true, offen: true, warUnsicher: true, grund: "Nicht gelesen", art: "ki" as UnsicherArt };
  const app = l.bewertung === "nicht_lesbar" || l.bewertung === "leer" || !task ? null : appUrteil(task, l.antwort, l.weg);
  const z = zusammenfuehren({ bewertung: l.bewertung, unsicher: l.unsicher || anderesBlatt, grund: l.grund }, app);
  // the app checks differently than the reading (the reading was neither unreadable nor marked unsure): the app's doubt
  const art: UnsicherArt | null = !z.pruefen ? null : app && l.bewertung !== "nicht_lesbar" && l.bewertung !== "leer" && app !== l.bewertung ? "app" : "ki";
  return { antwort: l.antwort, ...z, art };
}

/** Die laufende Einheit und ihr Schüler, oder ein Satz für die Lehrkraft. */
function laufend(unitId: number, beendetOk = false): { unit: UnitView; student: repo.Student } | { error: string } {
  const unit = getUnit(unitId);
  if (!unit) return { error: "Diese Einheit gibt es nicht." };
  if (unit.status !== "gestartet" && !beendetOk) return { error: "Die Einheit ist schon beendet." };
  const student = repo.getStudent(unit.student_id);
  if (!student) return { error: "Diesen Schüler gibt es nicht." };
  return { unit, student };
}

/**
 * Wohin die Papierarbeit gehört: die laufende Einheit (ihre Blätter), oder ohne Einheit der Schüler (nur seine
 * Probeschularbeiten, von der Prüfungskarte aus). Ein Satz für die Lehrkraft, wenn es nicht passt.
 */
function rahmen(o: { unitId: number | null; studentId?: number; beendetOk?: boolean }): { unit: UnitView | null; student: repo.Student; blaetter: PapierBlatt[] } | { error: string } {
  if (o.unitId) {
    // ein Heft am Tablet wird auch geprüft, wenn die Einheit inzwischen zu Ende ist (Biko beendet sie, „Neu prüfen“ später)
    const l = laufend(o.unitId, o.beendetOk);
    if ("error" in l) return l;
    if (o.studentId && o.studentId !== l.student.id) return { error: "Dieser Schüler gehört nicht zu dieser Einheit." };
    return { ...l, blaetter: blaetterDerEinheit(l.unit.id) };
  }
  const student = o.studentId ? repo.getStudent(o.studentId) : null;
  if (!student) return { error: "Diesen Schüler gibt es nicht." };
  return { unit: null, student, blaetter: blaetterOhneEinheit(student.id) };
}

const fremdesBlatt = (unit: UnitView | null) => (unit ? "Dieses Blatt gehört nicht zu dieser Einheit." : "Diese Probeschularbeit gehört nicht zu diesem Schüler, oder sie ist schon ganz bewertet.");

/**
 * Ob das Blatt (`blattKey`) zu dieser Einheit gehört, ohne Einheit zu den offenen Probeschularbeiten des Schülers: null, wenn ja,
 * sonst der Satz für die Lehrkraft. Die Route prüft das, bevor sie eine Seite speichert; eine abgelehnte Anfrage (ein fremdes Blatt)
 * legt so nichts als Material des Schülers ab.
 */
export function blattFehler(o: { unitId: number | null; studentId?: number; blattKey: string }): string | null {
  const r = rahmen(o);
  if ("error" in r) return r.error;
  return r.blaetter.some((b) => b.key === o.blattKey) ? null : fremdesBlatt(r.unit);
}

/**
 * Liest die gespeicherten Seiten gegen die Aufgaben eines Blatts der Einheit (`blattKey`), ohne Einheit gegen eine
 * Probeschularbeit des Schülers. Wirft einen Fehler mit einem Satz für die Lehrkraft; die Seiten bleiben dann gespeichert.
 * Speichert außer dem Protokoll der KI nur die Lesung selbst (`papier_lesungen`), nie ein Ergebnis.
 */
export async function liesPapier(o: { unitId: number | null; studentId?: number; blattKey: string; materialIds: number[]; teacherId: number; beendetOk?: boolean; hinweis?: string }): Promise<BlattVorschlag> {
  const r = rahmen(o);
  if ("error" in r) throw new Error(r.error);
  const blatt = r.blaetter.find((b) => b.key === o.blattKey);
  if (!blatt) throw new Error(fremdesBlatt(r.unit));
  const tor = papierTor(r.student.id);
  if (!tor.erlaubt) throw new Error(tor.grund);
  const seiten = seitenFuerKi(o.materialIds, r.student.id);
  const tasks = new Map(repo.listTasks(blatt.worksheetId).map((t) => [t.id, t] as const));
  const w = repo.getWorksheet(blatt.worksheetId)!;
  // Funktion zeichnen im Heft am Tablet (lib/zeichnen.ts): die Angabe, wie sie im Heft steht, und der Hinweis, dass die App den Graphen misst
  const heft = blatt.assignmentId !== null && Boolean(db().prepare("SELECT 1 FROM hefte WHERE assignment_id = ?").get(blatt.assignmentId));
  const aufgaben = blatt.aufgaben.map((a) => {
    const z = heft ? zeichnenDer(tasks.get(a.taskId)) : null;
    return { angabe: ohneNamen(z ? heftAngabe(z) : a.aufgabe, r.student.name), loesung: ohneNamen(z ? `${a.loesung}\n${KI_HINWEIS_HEFT}` : a.loesung, r.student.name), punkte: a.max, nummer: a.nr };
  });
  if (r.unit) touchUnit(r.unit.id);
  // ein eigenes PDF als Heft (lib/pdf-heft.ts): die gedruckte Seite und die Schrift des Schülers liegen auf demselben Bild
  const pdfHeft = heft && Boolean(pdfHeftInfo(w.settings));
  const hinweis = [pdfHeft ? PDF_HEFT_HINWEIS : "", o.hinweis ?? ""].filter(Boolean).join("\n\n") || undefined;
  // im PDF-Heft vergibt die KI die Punkte selbst, mit Teilpunkten, wenn das Blatt Punkte hat
  const punkteVergeben = pdfHeft && blatt.aufgaben.some((a) => a.max != null);
  const gelesen = await leseBlattMitAufgaben(seiten, { fach: r.unit?.subject || w.subject, aufgaben, hinweis, punkteVergeben }, { teacherId: o.teacherId, studentId: r.student.id, unitId: r.unit?.id, trigger: "papier" });
  if (!gelesen) throw new Error("Die KI hat das Blatt nicht gelesen. Trag die Bewertung bitte selbst ein.");
  // what the reading said stays on the server: „Übernehmen“ counts the unsure rows from it, never from the browser
  const lesungId = Number(
    db()
      .prepare("INSERT INTO papier_lesungen (student_id, unit_id, worksheet_id, material_ids, anderes_blatt, zeilen, teacher_id) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(r.student.id, r.unit?.id ?? null, blatt.worksheetId, JSON.stringify(nurEigene(o.materialIds, r.student.id)), gelesen.anderes_blatt ? 1 : 0, JSON.stringify(lesungZeilen(gelesen, blatt)), o.teacherId).lastInsertRowid,
  );
  return { ...vorschlagMitAufgaben(gelesen, blatt, tasks), lesungId };
}

/**
 * Die gespeicherte Lesung zu diesem Blatt, die noch nicht übernommen ist: die neueste dieser Einheit (seit ihrem Start), ohne
 * Einheit die neueste der letzten 24 Stunden. Der Browser kann sie weder wählen noch weglassen.
 */
function gespeicherteLesung(studentId: number, worksheetId: number, unit: UnitView | null): { id: number; anderes: boolean; zeilen: LesungZeile[]; materialIds: number[] } | null {
  const r = db()
    .prepare(
      `SELECT id, anderes_blatt, zeilen, material_ids FROM papier_lesungen WHERE student_id = ? AND worksheet_id = ? AND unit_id IS ? AND uebernommen_at IS NULL
         AND datetime(created_at) >= datetime(?) ORDER BY id DESC LIMIT 1`,
    )
    .get(studentId, worksheetId, unit?.id ?? null, unit ? unit.started_at : new Date(Date.now() - 86_400_000).toISOString()) as { id: number; anderes_blatt: number; zeilen: string; material_ids: string } | undefined;
  return r ? { id: r.id, anderes: Boolean(r.anderes_blatt), zeilen: json<LesungZeile[]>(r.zeilen, []), materialIds: json<number[]>(r.material_ids, []) } : null;
}

/**
 * Für das Neuladen von „Arbeit fotografieren“ (Test mit echter KI, 27.11.2026: nach dem Neuladen waren Fotos und Ergebnis weg): die
 * Lesung dieses Blatts, die noch nicht übernommen ist, als dieselbe Vorschau wie direkt nach dem Lesen, mit ihren Seiten. Keine
 * Anfrage an die KI, nichts wird gespeichert. null: nichts gelesen, schon übernommen, oder das Blatt gehört nicht hierher.
 */
export function offeneLesung(o: { unitId: number | null; studentId?: number; blattKey: string }): { vorschlag: BlattVorschlag; materialIds: number[] } | null {
  const r = rahmen(o);
  if ("error" in r) return null;
  const blatt = r.blaetter.find((b) => b.key === o.blattKey);
  if (!blatt) return null;
  const lesung = gespeicherteLesung(r.student.id, blatt.worksheetId, r.unit);
  if (!lesung) return null;
  const tasks = new Map(repo.listTasks(blatt.worksheetId).map((t) => [t.id, t] as const));
  return { vorschlag: { ...vorschlagAusLesung(lesung.zeilen, lesung.anderes, blatt, tasks), lesungId: lesung.id }, materialIds: nurEigene(lesung.materialIds, r.student.id) };
}

// ---------- Übernehmen ----------

export type PapierEingabe = {
  /** die laufende Einheit; null: eine Probeschularbeit ohne Einheit (dann `studentId`) */
  unitId: number | null;
  studentId?: number;
  teacherId: number;
  /** `PapierBlatt.key` oder `ANDERES_BLATT` */
  blatt: string;
  zeilen: BlattZeile[];
  materialIds: number[];
  /** nur bei „Ein anderes Blatt“: ki = aus der Lesung, hand = selbst eingetragen. Bei einem bekannten Blatt weiß es der Server selbst. */
  gelesen: "ki" | "hand";
  /** nur bei „Ein anderes Blatt“: Fach und Titel wie bei „Gelöstes Blatt einlesen“ */
  fach?: string;
  titel?: string;
  /**
   * Heft am Tablet (lib/heft.ts): eine nicht bearbeitete Aufgabe („leer“) bekommt keine Antwort und zählt nirgends, weder als richtig
   * noch als falsch; die Zuweisung ist trotzdem abgeschlossen. Auf Papier (Probeschularbeit, Übung) zählt „leer“ weiter als falsch.
   */
  leerZaehltNicht?: boolean;
  /** Heft am Tablet: auch wenn die Einheit inzwischen zu Ende ist */
  beendetOk?: boolean;
};

const nurEigene = (ids: number[], studentId: number) =>
  [...new Set(ids)].slice(0, MAX_SEITEN).filter((id) => {
    const m = getMaterial(id);
    return m && hatDatei(m) && m.student_id === studentId;
  });

function merke(
  o: { unit: UnitView | null; studentId: number; assignmentId: number; teacherId: number; bekannt: boolean; gelesen: "ki" | "hand"; taskIds: number[]; lesungId: number | null; homeworkId?: number | null },
  ergebnis: PapierErgebnis,
  materialIds: number[],
): number {
  const r = db()
    .prepare(
      `INSERT INTO papier_arbeiten (unit_id, assignment_id, student_id, titel, bekannt, gelesen, material_ids, von, richtig, teilweise, punkte, max_punkte, unsicher, teacher_id, task_ids, lesung_id, homework_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      o.unit?.id ?? null, o.assignmentId, o.studentId, ergebnis.titel, o.bekannt ? 1 : 0, o.gelesen, JSON.stringify(materialIds), ergebnis.von, ergebnis.richtig, ergebnis.teilweise, ergebnis.punkte, ergebnis.max, ergebnis.unsicher, o.teacherId,
      JSON.stringify(o.taskIds), o.lesungId, o.homeworkId ?? null,
    );
  for (const id of materialIds) db().prepare("UPDATE materials SET title = ? WHERE id = ? AND title = ?").run(`${BLATT_TITEL}: ${ergebnis.titel}`.slice(0, 120), id, BLATT_TITEL);
  return Number(r.lastInsertRowid);
}

/** Warum eine Antwort auf die Lehrkraft wartet (attempts.offen_info, lib/zu-bewerten.ts): „ki“ unsicher gelesen, „app“ prüft anders. */
export type OffenInfo = { grund: UnsicherArt; text: string; vorschlag: Bewertung | null };

/**
 * „Übernehmen“: die geprüften Zeilen als Antworten an derselben Zuweisung (in der Einheit mit ihrer unit_id; ein nicht gesendetes
 * Blatt bekommt jetzt eine, schon „angekommen“ und erledigt), mit der Bewertung der Lehrkraft (teilweise = halbe Punkte), dazu die
 * Zeile für den Abschluss. Welche Zeilen unsicher waren, rechnet der Server aus der gespeicherten Lesung und der eigenen Prüfung der
 * App neu. Eine unsichere Zeile ohne Entscheidung wird als offene Antwort gespeichert (zählt nirgends, steht in „Zu bewerten“); eine
 * Zeile ohne solchen Grund muss bewertet sein. Alles oder nichts.
 */
export function speicherePapier(e: PapierEingabe): { assignmentId: number; papierId: number } | { error: string } {
  const r = rahmen(e);
  if ("error" in r) return r;
  const { unit, student } = r;
  if (e.zeilen.some((z) => !istBewertung(z.bewertung))) return { error: "Unbekannte Bewertung." };
  const materialIds = nurEigene(e.materialIds, student.id);

  // ein Blatt, das die App nicht kennt: wie „Gelöstes Blatt einlesen“, aber in dieser Einheit (ohne Einheit gibt es das hier nicht)
  if (e.blatt === ANDERES_BLATT) {
    if (!unit) return { error: "Ohne laufende Einheit geht das über „Gelöstes Blatt einlesen“ im Profil." };
    if (e.zeilen.some((z) => z.pruefen)) return { error: "Bitte zuerst die gelb markierten Zeilen prüfen." };
    if (e.zeilen.some((z) => z.offen)) return { error: "Bitte jede Aufgabe bewerten." };
    const fach = eineZeile(e.fach || unit.subject, 60);
    const titel = eineZeile(e.titel, 100) || "Blatt auf Papier";
    const zeilen = e.zeilen.map((z) => ({ ...z, taskId: undefined }));
    const out = speichereBlatt({ studentId: student.id, teacherId: e.teacherId, fach, datum: dayOf(new Date()), titel, art: "probe", testId: null, note: null, gesamt: null, gesamtMax: null, zeilen, materialIds, unitId: unit.id });
    if ("error" in out) return out;
    const taskIds = repo.listTasks(out.worksheetId).map((t) => t.id);
    const papierId = merke(
      { unit, studentId: student.id, assignmentId: out.assignmentId, teacherId: e.teacherId, bekannt: false, gelesen: e.gelesen === "ki" ? "ki" : "hand", taskIds, lesungId: null },
      papierErgebnis(titel, zeilen.filter((z) => z.aufgabe.trim())),
      materialIds,
    );
    touchUnit(unit.id);
    return { assignmentId: out.assignmentId, papierId };
  }

  const blatt = r.blaetter.find((b) => b.key === e.blatt);
  if (!blatt) return { error: unit ? "Dieses Blatt gehört nicht zu dieser Einheit, oder es ist schon ganz bewertet." : "Diese Probeschularbeit gehört nicht zu diesem Schüler, oder sie ist schon ganz bewertet." };
  const offen = new Map(blatt.aufgaben.map((a) => [a.taskId, a]));
  const zeilen = e.zeilen.filter((z) => z.taskId != null);
  if (zeilen.length !== e.zeilen.length || zeilen.some((z) => !offen.has(z.taskId!)) || new Set(zeilen.map((z) => z.taskId)).size !== zeilen.length || zeilen.length !== offen.size)
    return { error: "Die Zeilen passen nicht mehr zum Blatt. Bitte die Seite neu laden." };
  const tasks = new Map(repo.listTasks(blatt.worksheetId).map((t) => [t.id, t] as const));
  const w = repo.getWorksheet(blatt.worksheetId)!;
  // what the reading said, from the server; the browser's yellow and unsure marks do not count
  const lesung = gespeicherteLesung(student.id, blatt.worksheetId, unit);
  // die Aufgabe und die Höchstpunkte kommen vom Blatt, nie aus dem Browser; teilweise = halbe Punkte
  const geprueft = blatt.aufgaben.map((a) => {
    const z = zeilen.find((x) => x.taskId === a.taskId)!;
    const task = tasks.get(a.taskId)!;
    const antwort = eineZeile(z.antwort, 200);
    const gelesen = lesung ? lesung.zeilen.find((l) => l.taskId === a.taskId) : undefined;
    const server = lesung ? urteilAusLesung(gelesen, task, lesung.anderes) : null;
    const entschieden = !z.offen && !z.pruefen;
    // an answer that is not the one read (typed or changed by the teacher): the app checks it again, and a grade that contradicts
    // the app's check counts as unsure; a Rechenweg typed without its lines is not checked again
    const neu = antwort !== (gelesen?.antwort ?? null);
    const ohneWeg = task.type === "rechenweg" || task.type === "sachaufgabe";
    const app = entschieden && neu && z.bewertung !== "leer" && !ohneWeg ? appUrteil(task, antwort) : null;
    const widerspruch = app !== null && app !== z.bewertung;
    const info: OffenInfo | null = !entschieden && server?.pruefen ? { grund: server.art ?? "ki", text: server.grund ?? "", vorschlag: server.offen ? null : server.bewertung } : null;
    return {
      ...z,
      nr: a.nr,
      aufgabe: a.aufgabe,
      max: a.max,
      punkte: null,
      antwort,
      fehler: z.bewertung === "richtig" ? "" : eineZeile(z.fehler, 200),
      entschieden,
      info,
      ausgelassen: Boolean(e.leerZaehltNicht) && entschieden && z.bewertung === "leer",
      teilpunkte: gelesen && gelesen.bewertung === z.bewertung && antwort === gelesen.antwort ? (gelesen.punkte ?? null) : null,
      offen: !entschieden,
      warUnsicher: Boolean(server?.pruefen) || widerspruch,
    };
  });
  if (geprueft.some((z) => !z.entschieden && !z.info)) return { error: "Bitte jede Aufgabe bewerten." };

  const out = db().transaction(() => {
    let assignmentId = blatt.assignmentId;
    if (assignmentId === null) {
      // printed, not sent: now an assignment (of this unit), already „arrived“, so it never pops up on the device
      assignmentId = repo.assignWorksheet(w.id, student.id, PAPIER_ANTWORT, unit?.id ?? null, blatt.art === "minitest" ? "test" : "normal");
      db().prepare("UPDATE assignments SET delivered_at = datetime('now') WHERE id = ?").run(assignmentId);
    }
    repo.markAssignmentStarted(assignmentId);
    const vorher = repo.listAttemptsForAssignment(assignmentId);
    for (const z of geprueft) {
      if (z.ausgelassen) continue;
      const t = tasks.get(z.taskId!)!;
      const review = z.bewertung === "leer" ? "falsch" : z.bewertung;
      const attemptId = repo.recordAttempt({
        assignment_id: assignmentId,
        task_id: t.id,
        student_id: student.id,
        skill_id: t.skillId,
        attempt_no: vorher.filter((a) => a.task_id === t.id).length + 1,
        answer: z.entschieden && z.bewertung === "leer" ? "(nicht bearbeitet)" : z.antwort || PAPIER_ANTWORT,
        correct: z.entschieden && review === "richtig" ? 1 : 0,
        final: 1,
        time_ms: 0,
        hints_used: 0,
        solution_viewed: 0,
        error_label: null,
        feedback: z.entschieden ? z.fehler : "",
        teacher_id: e.teacherId,
        level: t.level ?? levelOf(t.difficulty),
        // a homework is no lesson: its answers carry no unit, also when photographed in one (lib/hausuebung-zurueck.ts)
        unit_id: blatt.homeworkId ? null : (unit?.id ?? null),
        // unsure and not decided: waits for the teacher and counts nowhere until then (lib/zu-bewerten.ts)
        review: z.entschieden ? null : "offen",
      });
      if (z.entschieden) repo.setAttemptReview(attemptId, review, e.teacherId);
      else db().prepare("UPDATE attempts SET offen_info = ? WHERE id = ?").run(JSON.stringify(z.info), attemptId);
      // Teilpunkte der Lesung, wenn die Bewertung die der Lesung geblieben ist (teilweise)
      if (z.entschieden && review === "teilweise" && z.teilpunkte != null) db().prepare("UPDATE attempts SET punkte = ? WHERE id = ?").run(z.teilpunkte, attemptId);
    }
    repo.completeAssignmentIfDone(assignmentId);
    // nicht bearbeitete Aufgaben eines Hefts haben keine Antwort: abgegeben ist es trotzdem
    if (geprueft.some((z) => z.ausgelassen)) db().prepare("UPDATE assignments SET completed_at = COALESCE(completed_at, datetime('now')) WHERE id = ?").run(assignmentId);
    if (lesung) db().prepare("UPDATE papier_lesungen SET uebernommen_at = datetime('now') WHERE id = ?").run(lesung.id);
    const gezaehlt = geprueft.filter((z) => !z.ausgelassen);
    const papierId = merke(
      { unit, studentId: student.id, assignmentId, teacherId: e.teacherId, bekannt: true, gelesen: lesung ? "ki" : "hand", taskIds: gezaehlt.map((z) => z.taskId!), lesungId: lesung?.id ?? null, homeworkId: blatt.homeworkId ?? null },
      papierErgebnis(blatt.titel, gezaehlt),
      materialIds,
    );
    return { assignmentId, papierId };
  })();
  if (unit) touchUnit(unit.id);
  documentAssignment(out.assignmentId);
  return out;
}

// ---------- Abschluss ----------

type PapierRow = { id: number; assignment_id: number; titel: string; von: number; richtig: number; teilweise: number; punkte: number | null; max_punkte: number | null; unsicher: number; task_ids: string | null };

/**
 * Was eine übernommene Papierarbeit jetzt ergibt: aus den Antworten ihrer Aufgaben (eine später bewertete offene Antwort zählt
 * dann mit); „unsicher geprüft“ bleibt, wie der Server es beim Übernehmen gezählt hat. Ältere Zeilen ohne Aufgaben: wie gespeichert.
 */
function ergebnisVon(r: PapierRow): PapierErgebnis {
  const ids = json<number[]>(r.task_ids ?? "", []);
  const a = repo.getAssignment(r.assignment_id);
  const w = a ? repo.getWorksheet(a.worksheet_id) : null;
  const tasks = w ? repo.listTasks(w.id) : [];
  // ein Heft am Tablet (lib/heft.ts): heißt im Abschluss so, und was leer blieb, steht als „nicht bearbeitet“ da
  const heft = db().prepare("SELECT 1 FROM hefte WHERE papier_id = ?").get(r.id) ? { heft: true, ...(tasks.length > ids.length ? { leer: tasks.length - ids.length } : {}) } : {};
  if (!ids.length) return { titel: r.titel, von: r.von, richtig: r.richtig, teilweise: r.teilweise, punkte: r.punkte, max: r.max_punkte, unsicher: r.unsicher, assignmentId: r.assignment_id, ...heft };
  const punkte = w ? punkteVon(w, tasks) : new Map<number, number | null>();
  const finals = repo.listAttemptsForAssignment(r.assignment_id).filter((x) => x.final);
  const zeilen = ids.map((id) => {
    const f = [...finals].reverse().find((x) => x.task_id === id);
    const bewertung: Bewertung = f?.review === "teilweise" ? "teilweise" : f && f.review !== "offen" && f.correct ? "richtig" : "falsch";
    // Teilpunkte (PDF-Heft): nur solange die Bewertung „teilweise“ ist
    return { bewertung, punkte: bewertung === "teilweise" ? (f?.punkte ?? null) : null, max: punkte.get(id) ?? null, offen: !f || f.review === "offen" };
  });
  return { ...papierErgebnis(r.titel, zeilen), unsicher: r.unsicher, assignmentId: r.assignment_id, ...heft };
}

const PAPIER_SPALTEN = "id, assignment_id, titel, von, richtig, teilweise, punkte, max_punkte, unsicher, task_ids";

/**
 * Die auf Papier gelösten Übungen einer Einheit, wie der Abschluss sie nennt (nur übernommene). Eine Hausübung, die in der Einheit
 * fotografiert wurde, nicht: sie ist kein Unterricht und steht im Abschluss als „Hausübung vom …“ (lib/hausuebung-zurueck.ts).
 */
export function papierDerEinheit(unitId: number, nurId?: number): PapierErgebnis[] {
  const rows = db()
    .prepare(`SELECT ${PAPIER_SPALTEN} FROM papier_arbeiten WHERE unit_id = ?${nurId ? " AND id = ?" : " AND homework_id IS NULL"} ORDER BY id`)
    .all(...(nurId ? [unitId, nurId] : [unitId])) as PapierRow[];
  return rows.map(ergebnisVon);
}

/** Eine übernommene Papierarbeit dieser Einheit (für die Meldung nach „Übernehmen“). */
export function papierArbeit(id: number, unitId: number): PapierErgebnis | null {
  return papierDerEinheit(unitId, id)[0] ?? null;
}

/** Eine übernommene Papierarbeit ohne Einheit (Probeschularbeit von der Prüfungskarte), nur dieses Schülers. */
export function papierArbeitOhneEinheit(id: number, studentId: number): PapierErgebnis | null {
  const r = db().prepare(`SELECT ${PAPIER_SPALTEN} FROM papier_arbeiten WHERE id = ? AND student_id = ? AND unit_id IS NULL`).get(id, studentId) as PapierRow | undefined;
  return r ? ergebnisVon(r) : null;
}
