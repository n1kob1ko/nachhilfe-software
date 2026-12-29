/**
 * **Heft am Tablet** (niko, 26.11.2026: Mathe mit Stift; am Whiteboard „ist es nicht so frei, man ist so restriktiv“ und die KI
 * prüft „immer nur pro Aufgabe, also muss ich immer öfters drücken“). Eine Übung kommt am Schüler-Tablet als karierte Seite: die
 * Aufgaben untereinander, unter jeder Platz zum Rechnen, der Stift schreibt frei, der Finger blättert. Beim „Fertig“ gehen die
 * Seiten als Bilder an denselben Weg wie „Arbeit fotografieren“ (lib/papier-einheit.ts): die KI liest alle Aufgaben in einem
 * Lauf gegen die Original-Aufgaben, die App prüft nach, wo sie kann.
 *
 * - Anders als beim Foto übernimmt die App das Ergebnis selbst, damit der Lehrer nicht tippen muss: was sicher gelesen und
 *   nicht widersprochen ist, zählt gleich; was unsicher ist, wird eine offene Antwort, die auf den Lehrer wartet („Zu bewerten“,
 *   zählt nirgends), wie beim Übernehmen einer Papierarbeit.
 * - Gespeichert werden die Striche je Aufgabe (laufend, damit nichts verloren geht) und beim Abgeben die Seiten als Material
 *   des Schülers. Kein Name kommt auf die Seiten: oben steht nur der Titel der Übung ohne Vornamen und je Aufgabe die Nummer.
 * - Ohne KI (aus, Budget, Grenze je Schüler) wird keine Übung als Heft gesendet (`heftMoeglich`).
 */
import { BLATT_TITEL } from "./blatt-einlesen";
import { MAX_SEITEN, type BlattZeile } from "./blatt-regeln";
import { angabeText } from "./cockpit";
import { db, json } from "./db";
import { notifyUnitTablets, pushLive } from "./live";
import { saveUpload } from "./materials";
import { activeLaptop } from "./laptop";
import { gelesenerWeg, lesungDerArbeit, liesPapier, papierTor, speicherePapier, type GelesenerWeg } from "./papier-einheit";
import { pdfHeftInfo, seitenHoehe } from "./pdf-heft-info";
import { ergebnis } from "./probeschularbeit";
import * as repo from "./repo";
import { getUnit, touchUnit } from "./units";
import { abschnitte, auftragVon, heftInfo, ohneAuftrag, type Abschnitt } from "./uebungsheft-ansicht";
import { heftAngabe, kurvenPfad, pruefeGraph, tabellenPunkte, vorlage, zeichnenDer, type GraphUrteil, type Vorlage } from "./zeichnen";

/** Breite einer Heftseite in Heft-Einheiten; Höhen und Striche zählen in derselben Einheit. */
export const HEFT_BREITE = 1000;
/** So hoch ist der Platz unter einer Aufgabe zuerst, so viel bringt „Mehr Platz“, so hoch höchstens. */
export const HEFT_HOEHE = 520;
export const HEFT_MEHR = 360;
export const HEFT_MAX_HOEHE = 2600;
/** So klein darf ein Feld sein (ein Wort im Übungsheft, liniert). */
export const HEFT_MIN_HOEHE = 160;
/** Zahlen (x und y) höchstens je Strich und je Heft: ein voll geschriebenes Heft bleibt weit darunter. */
const MAX_JE_STRICH = 6000;
const MAX_ZAHLEN = 400_000;
/** Mehr Zeit zählt eine Aufgabe nicht (vier Stunden): was darüber liegt, ist ein liegen gelassenes Tablet. */
const MAX_MS = 4 * 3_600_000;
/** Seiten höchstens, und Bytes höchstens je Seite (PNG). */
export const HEFT_MAX_SEITEN = MAX_SEITEN;
const MAX_SEITE_BYTES = 4 * 1024 * 1024;

/** Ein Strich: x und y abwechselnd, in Heft-Einheiten. */
export type Strich = number[];
/** `ms`: wie lange an dieser Aufgabe geschrieben und überlegt wurde (das Tablet zählt mit); `radiert`: wie oft etwas wegradiert wurde. */
/** `alt`: in der Verbesserung eines PDF-Hefts die ersten so vielen Striche, die schon geprüft sind (bleiben blau, radieren geht nicht). */
export type HeftFeld = { taskId: number; hoehe: number; striche: Strich[]; ms?: number; radiert?: number; alt?: number };
export type HeftStatus = "schreibt" | "pruefen" | "geprueft" | "fehler";
export type HeftUrteil = "richtig" | "teilweise" | "falsch" | "offen";
/** `abschnitt`: beim Übungsheft zu den Fehlern (lib/uebungsheft.ts) der Teil (Merke) und die Übung vor ihrer ersten Aufgabe. */
/** `weg`: nach dem Prüfen der gelesene Rechenweg mit der ersten falschen Zeile (lib/papier-einheit.ts `gelesenerWeg`). */
/**
 * `vorlage`: Funktion zeichnen (lib/zeichnen.ts): Wertetabelle, Koordinatensystem und Schreibzeilen, die im Feld unter den Strichen
 * liegen (nichts von der Lösung). `hinweis`: nach dem Prüfen ein Satz dazu, was am Graphen oder an der Antwort nicht gepasst hat.
 */
/** `marke`: im PDF-Heft nach dem Prüfen die rote Korrektur am Rand der Seite (Seite 0 = erste, y in Heft-Einheiten), z. B. „✓ 3/3“. */
export type HeftMarke = { seite: number; y: number; text: string };
export type HeftAufgabe = { taskId: number; nr: string; text: string; urteil: HeftUrteil | null; abschnitt?: Abschnitt | null; weg?: GelesenerWeg | null; vorlage?: Vorlage; hinweis?: string; marke?: HeftMarke; punkte?: { erreicht: number | null; max: number } };
export type Heft = {
  assignmentId: number;
  unitId: number | null;
  studentId: number;
  titel: string;
  status: HeftStatus;
  grund: string;
  version: number;
  felder: HeftFeld[];
  aufgaben: HeftAufgabe[];
  materialIds: number[];
  /** liniert (Deutsch, Englisch …) statt kariert (Mathe) */
  linien: boolean;
  /** Übungsheft zu den Fehlern: was oben steht, und die Kontroll-Liste unten */
  vorweg: string;
  kontrolle: string[];
  /**
   * Eigenes PDF als Heft (lib/pdf-heft.ts): je Seite des PDFs ein Feld (`felder[i].taskId` = -(i + 1)), darunter das Bild der Seite.
   * Die Aufgaben stehen nur auf den Seiten; `aufgaben` trägt ihre Nummern und nach dem Prüfen ihr Ergebnis.
   */
  pdf?: PdfHeftAnsicht;
};

/**
 * Eigenes PDF am Tablet: die Seiten; `runde` 2 = Verbesserung (neue Striche grün); `verbessern`: der Knopf „Verbessern“ geht
 * (geprüft, keine Probe-Schularbeit, etwas falsch, noch nicht verbessert); `test`: als Probe-Schularbeit gesendet;
 * `ergebnis`: Punkte und Note, wenn das Blatt Punkte hat.
 */
export type PdfHeftAnsicht = {
  seiten: { url: string; hoehe: number }[];
  runde?: number;
  verbessern?: boolean;
  test?: boolean;
  ergebnis?: { erreicht: number; gesamt: number; note: string | null };
};

/** Das Feld der Seite i (0 = erste) eines PDF-Hefts: negative Schlüssel, damit sie nie eine Aufgabe treffen. */
export const pdfFeldId = (i: number) => -(i + 1);
/** Die Adresse des Bildes der Seite i (0 = erste) eines PDF-Hefts: nur für das Tablet der Einheit und ihre Lehrkraft. */
export const pdfSeitenUrl = (assignmentId: number, i: number) => `/geraet/heft/${assignmentId}/seite/${i + 1}`;

type Row = { assignment_id: number; unit_id: number | null; student_id: number; felder: string; version: number; status: HeftStatus; grund: string; material_ids: string; papier_id: number | null; runde?: number };

/** Ob gerade eine Übung als Heft gehen kann: nur mit KI, die Bilder liest (sonst prüft niemand die Seiten). */
export function heftMoeglich(studentId: number): boolean {
  return papierTor(studentId).erlaubt;
}

/**
 * Mathe am Tablet geht als Heft (beim Senden aus dem geführten Ablauf): nur mit KI, die Bilder liest, und nicht, wenn der Schüler
 * am eigenen Laptop arbeitet (dort gibt es keinen Stift). „Lieber tippen“ sendet dieselbe Übung mit Antwortfeldern.
 */
export const gehtAlsHeft = (unit: { id: number; student_id: number; subject: string | null }) => unit.subject === "Mathematik" && stiftGeht(unit);

/**
 * Ob der Schüler gerade mit dem Stift am Tablet schreiben kann (KI liest Bilder, kein eigener Laptop). Das Übungsheft zu den Fehlern
 * (lib/uebungsheft.ts) geht in jedem Fach so, mit Linien statt Kästchen; „Lieber tippen“ sendet es mit Antwortfeldern.
 */
export const stiftGeht = (unit: { id: number; student_id: number }) => !activeLaptop(unit.id) && heftMoeglich(unit.student_id);

/**
 * Die Angabe im Übungsheft: ohne die Anweisung (sie steht über der Übung) und der Satz mit Fehlern ohne „ “ darum, denn er hat oft
 * selbst eine direkte Rede („„Wo bist du?“ fragte Ben.“ wäre verwirrend).
 */
function heftText(t: repo.Task, auftrag: string | undefined): string {
  const angabe = ohneAuftrag(t.prompt, auftrag);
  const faulty = t.data.faulty?.trim();
  return angabeText({ ...t, prompt: faulty ? [angabe, faulty].filter(Boolean).join("\n") : angabe, data: { ...t.data, faulty: undefined } });
}

/** Wie viel Platz eine Aufgabe zuerst bekommt: Mathe immer gleich viel zum Rechnen; sonst nach der Art (Wort, Satz, Absatz, Text). */
function startHoehe(type: string, linien: boolean): number {
  if (!linien) return HEFT_HOEHE;
  if (type === "cloze" || type === "mc") return 200;
  if (type === "fix") return 380;
  if (type === "free") return 720;
  return 270;
}

/** Eine gesendete Übung wird ein Heft (vor dem ersten Anzeigen am Tablet). */
export function alsHeft(assignmentId: number) {
  const a = repo.getAssignment(assignmentId);
  if (!a) return;
  db().prepare("INSERT OR IGNORE INTO hefte (assignment_id, unit_id, student_id) VALUES (?, ?, ?)").run(a.id, a.unit_id, a.student_id);
}

export const istHeft = (assignmentId: number) => Boolean(db().prepare("SELECT 1 FROM hefte WHERE assignment_id = ?").get(assignmentId));

/** Aufgaben, die man rechnet: Kurzantwort als Zahl, Rechenweg, Sachaufgabe. */
const RECHNEN = new Set(["calc", "rechenweg", "sachaufgabe"]);

/** Die Rolle eines Blatts aus einem Test-Paket (lib/stoffpaket.ts, `settings.stoffpaket.rolle`), sonst null. */
const paketRolle = (settings: string | null) => json<{ stoffpaket?: { rolle?: string } }>(settings ?? "", {}).stoffpaket?.rolle ?? null;

/**
 * Ein Blatt zum Rechnen: mindestens die Hälfte seiner Aufgaben sind Rechnungen. Im Test-Fahrplan (niko, 9.12.2026: „es sollen auch
 * die Rechnungen am Tablet gemacht werden … wie ein whiteboard sein wo der schüler angenehm schreiben kann wie so eine notiz app“)
 * geht so ein Blatt in jedem Fach als Heft mit Kästchen, auch in Physik oder Chemie.
 */
export function rechenBlatt(worksheetId: number): boolean {
  const typen = (db().prepare("SELECT type FROM tasks WHERE worksheet_id = ?").all(worksheetId) as { type: string }[]).map((t) => t.type);
  return typen.length > 0 && typen.filter((t) => RECHNEN.has(t)).length * 2 >= typen.length;
}

/**
 * Ob eine Übung in einer Einheit als Heft gehen kann (niko, 29.11.2026, Bruchterme mit Victoria: die Übung aus seinem PDF kam über
 * den Lernpaket-Schritt mit Antwortfeldern zum Tippen, und „Ich rechne am Whiteboard“ öffnete eine leere Tafel ohne Angabe; gewollt
 * war das Heft zum Schreiben). Mathe, Stift möglich (`gehtAlsHeft`), eine normale Übung: kein Kurztest, keine Lernkontrolle, keine
 * Schnellrunde, keine Einzelaufgabe. Eine Probeschularbeit geht wie der Probetest (14.12.2026), wenn sie ein Blatt zum Rechnen ist.
 *
 * Dazu die Blätter eines Test-Pakets („Test steht an“), wenn sie zum Rechnen sind (`rechenBlatt`): die Übungen in jedem Fach, und
 * der Probetest (läuft sonst als Test mit einem Versuch; im Heft schreibt der Schüler ihn ganz und gibt einmal ab, also dasselbe).
 * Der Kurzcheck bleibt zum Antippen: er soll in ein paar Minuten zeigen, was sitzt.
 */
export function heftGeht(unit: { id: number; student_id: number; subject: string | null }, assignmentId: number): boolean {
  const a = repo.getAssignment(assignmentId);
  if (!a || a.student_id !== unit.student_id) return false;
  const w = db().prepare("SELECT subject, source_task_id, probe_test_id, settings FROM worksheets WHERE id = ?").get(a.worksheet_id) as
    | { subject: string; source_task_id: number | null; probe_test_id: number | null; settings: string | null }
    | undefined;
  if (!w || w.source_task_id !== null) return false;
  // ein eigenes PDF (lib/pdf-heft.ts) ist zum Hineinschreiben gemacht: in jedem Fach als Heft, wo der Stift geht
  if (pdfHeftInfo(w.settings)) return (a.mode === "normal" || a.mode === "test") && stiftGeht(unit);
  const rolle = paketRolle(w.settings);
  if (rolle === "uebung" || rolle === "tag" || rolle === "test") {
    const mathe = !w.subject || w.subject === "Mathematik";
    if (rolle === "test" ? a.mode !== "test" && a.mode !== "normal" : a.mode !== "normal") return false;
    // Mathe-Übungen wie bisher immer; sonst (anderes Fach, oder der Probetest) nur ein Blatt zum Rechnen
    if (rolle !== "test" && mathe) return gehtAlsHeft(unit);
    return rechenBlatt(a.worksheet_id) && stiftGeht(unit);
  }
  // eine Probeschularbeit geht wie der Probetest des Test-Pakets: ein Blatt zum Rechnen kommt als Heft, der Schüler schreibt es
  // ganz und gibt einmal ab (niko, 14.12.2026: „die Probe SA am Tablet machen und Biko kontrolliert es“)
  if (w.probe_test_id) return (a.mode === "test" || a.mode === "normal") && rechenBlatt(a.worksheet_id) && stiftGeht(unit);
  if (a.mode !== "normal") return false;
  if (w.subject && w.subject !== "Mathematik") return false;
  return gehtAlsHeft(unit);
}

/**
 * Beim Senden aufs Tablet (lib/tafel-senden.ts `zeigeUebung`): eine Mathe-Übung wird ein Heft zum Schreiben mit dem Stift, egal von wo
 * sie kommt (Ablauf, Lernpaket-Schritt, Stoff vorbereiten, Builder). Was schon Antworten hat, bleibt, wie es ist.
 */
export function heftBeimSenden(unit: { id: number; student_id: number; subject: string | null }, assignmentId: number): boolean {
  if (istHeft(assignmentId) || !heftGeht(unit, assignmentId)) return false;
  if (repo.listAttemptsForAssignment(assignmentId).length) return false;
  alsHeft(assignmentId);
  return true;
}

/** „Lieber tippen“ für eine Übung, die gerade als Heft läuft: nur solange sie nicht abgegeben ist. Das Geschriebene fällt weg. */
export function heftAufheben(assignmentId: number): boolean {
  return db().prepare("DELETE FROM hefte WHERE assignment_id = ? AND status = 'schreibt'").run(assignmentId).changes > 0;
}

/** Der Titel ohne den Vornamen davor („Mia – Brüche“ → „Brüche“): auf der Seite steht kein Name. */
function ohneVorname(titel: string, studentId: number) {
  const vorname = repo.getStudent(studentId)?.name.split(" ")[0] ?? "";
  return vorname && titel.startsWith(`${vorname} – `) ? titel.slice(vorname.length + 3) : titel;
}

/** Die Punkte einer Aufgabe nach ihrer letzten endgültigen Antwort: richtig alle, teilweise die Teilpunkte (sonst die Hälfte), sonst 0; offen = null. */
function erreichtVonVersuch(versuche: repo.Attempt[], taskId: number, max: number): number | null {
  const f = [...versuche].reverse().find((v) => v.task_id === taskId && v.final);
  if (!f || f.review === "offen") return f ? null : 0;
  if (f.review === "teilweise") return f.punkte != null && f.punkte < max ? f.punkte : Math.round(max) / 2;
  return f.correct ? max : 0;
}

const zahl = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","));

/** Die rote Korrektur am Rand: ✓, ✗ oder ½, dahinter die Punkte („2/3“), wenn das Blatt welche hat. */
export function markenText(urteil: HeftUrteil, punkte?: { erreicht: number | null; max: number }): string {
  const zeichen = urteil === "richtig" ? "✓" : urteil === "falsch" ? "✗" : urteil === "teilweise" ? "½" : "?";
  return punkte && punkte.erreicht != null ? `${zeichen} ${zahl(punkte.erreicht)}/${zahl(punkte.max)}` : zeichen;
}

/** Wie eine Aufgabe ausgegangen ist (die letzte endgültige Antwort): eine offene Antwort wartet auf den Lehrer. */
function urteilVon(versuche: repo.Attempt[], taskId: number): HeftUrteil | null {
  const f = [...versuche].reverse().find((v) => v.task_id === taskId && v.final);
  if (!f) return null;
  if (f.review === "offen") return "offen";
  if (f.review === "teilweise") return "teilweise";
  return f.correct ? "richtig" : "falsch";
}

export function getHeft(assignmentId: number): Heft | null {
  const r = db().prepare("SELECT * FROM hefte WHERE assignment_id = ?").get(assignmentId) as Row | undefined;
  const a = r ? repo.getAssignment(assignmentId) : null;
  const w = a ? repo.getWorksheet(a.worksheet_id) : null;
  if (!r || !a || !w) return null;
  const versuche = repo.listAttemptsForAssignment(a.id);
  const tasks = repo.listTasks(w.id);
  const info = heftInfo(w.settings);
  const kopf = abschnitte(info, tasks.map((t) => t.data.heft));
  // Kästchen für Mathe und für jedes Blatt zum Rechnen (Test-Paket in Physik, Chemie …), sonst Linien zum Schreiben
  const linien = w.subject !== "Mathematik" && !(paketRolle(w.settings) && tasks.filter((t) => RECHNEN.has(t.type)).length * 2 >= tasks.length && tasks.length > 0);
  const lesung = r.status === "geprueft" && r.papier_id ? lesungDerArbeit(r.papier_id) : [];
  // Funktion zeichnen: die Angabe für das Heft (ohne Lücken zum Tippen) und die Vorlage unter den Strichen
  const zeichnen = tasks.map((t) => (info ? null : zeichnenDer(t)));
  const vorlagen = zeichnen.map((z) => (z ? vorlage(z) : null));
  // Hinweise zum Heft, die die Lehrkraft freigegeben hat (lib/biko-heft-tipps.ts): am Tablet als „Tipp“ bei der Aufgabe
  const tipps = new Map((db().prepare("SELECT task_id, text FROM heft_tipps WHERE assignment_id = ? AND status = 'frei'").all(a.id) as { task_id: number; text: string }[]).map((x) => [x.task_id, x.text]));
  const aufgaben: HeftAufgabe[] = tasks.map((t, i) => {
    const urteil = urteilVon(versuche, t.id);
    const gezeichnet = zeichnen[i] && (urteil === "teilweise" || urteil === "falsch") ? ([...versuche].reverse().find((v) => v.task_id === t.id && v.final)?.feedback ?? "").trim() : "";
    const hinweis = gezeichnet || (tipps.has(t.id) ? `Tipp: ${tipps.get(t.id)}` : "");
    return {
      taskId: t.id,
      nr: t.data.nummer?.trim() || String(i + 1),
      // im Übungsheft steht die Anweisung einmal über der Übung, nicht über jeder Aufgabe
      text: info ? heftText(t, auftragVon(info, t.data.heft)) : zeichnen[i] ? heftAngabe(zeichnen[i]!) : angabeText(t),
      urteil,
      ...(lesung.length ? { weg: gelesenerWeg(lesung.find((l) => l.taskId === t.id), t) } : {}),
      ...(info ? { abschnitt: kopf[i] } : {}),
      ...(vorlagen[i] ? { vorlage: vorlagen[i]! } : {}),
      ...(hinweis ? { hinweis } : {}),
    };
  });
  const felder = json<HeftFeld[]>(r.felder, []);
  const pdf = pdfHeftInfo(w.settings);
  if (pdf) {
    const seiten = pdf.seiten.map((x, i) => ({ url: pdfSeitenUrl(a.id, i), hoehe: seitenHoehe(x) }));
    // die rote Korrektur am Rand: wo die Aufgabe auf ihrer Seite beginnt, ✓/✗ und die Punkte
    const max = new Map((db().prepare("SELECT id, points FROM tasks WHERE worksheet_id = ?").all(w.id) as { id: number; points: number | null }[]).map((x) => [x.id, x.points]));
    const pdfAufgaben = aufgaben.map((x, i) => {
      const t = tasks[i];
      const m = max.get(t.id) ?? null;
      const punkte = x.urteil && m != null ? { erreicht: erreichtVonVersuch(versuche, t.id, m), max: m } : undefined;
      const lage = t.data.lage;
      const marke = x.urteil && lage && lage.seite < seiten.length ? { seite: lage.seite, y: Math.round(lage.y * seiten[lage.seite].hoehe), text: markenText(x.urteil, punkte) } : undefined;
      return { ...x, ...(punkte ? { punkte } : {}), ...(marke ? { marke } : {}) };
    });
    const test = a.mode === "test";
    const runde = r.runde ?? 1;
    const pe = r.status === "geprueft" ? ergebnis(a.id) : null;
    return {
      assignmentId: a.id,
      unitId: r.unit_id,
      studentId: r.student_id,
      titel: ohneVorname(w.title, a.student_id),
      status: r.status,
      grund: r.grund,
      version: r.version,
      // je Seite ein Feld, mindestens so hoch wie die Seite („Mehr Platz“ hängt Kästchen darunter)
      felder: seiten.map((x, i) => {
        const f = felder.find((y) => y.taskId === pdfFeldId(i)) ?? { taskId: pdfFeldId(i), hoehe: x.hoehe, striche: [] };
        return f.hoehe < x.hoehe ? { ...f, hoehe: x.hoehe } : f;
      }),
      aufgaben: pdfAufgaben.map(({ vorlage: _v, abschnitt: _a, ...x }) => x),
      materialIds: json<number[]>(r.material_ids, []),
      linien: false,
      vorweg: "",
      kontrolle: [],
      pdf: {
        seiten,
        runde,
        test,
        verbessern: r.status === "geprueft" && !test && runde < 2 && pdfAufgaben.some((x) => x.urteil === "falsch" || x.urteil === "teilweise"),
        ...(pe && pe.gesamt > 0 ? { ergebnis: { erreicht: pe.erreicht, gesamt: pe.gesamt, note: pe.note ? `${pe.note.note} (${pe.note.label})` : null } } : {}),
      },
    };
  }
  return {
    assignmentId: a.id,
    unitId: r.unit_id,
    studentId: r.student_id,
    titel: ohneVorname(w.title, a.student_id),
    status: r.status,
    grund: r.grund,
    version: r.version,
    // je Aufgabe ein Feld, in der Reihenfolge des Blatts
    // ein Feld mit Vorlage ist mindestens so hoch wie sie
    felder: aufgaben.map((x, i) => {
      const f = felder.find((y) => y.taskId === x.taskId) ?? { taskId: x.taskId, hoehe: startHoehe(tasks[i].type, linien), striche: [] };
      const mindestens = vorlagen[i]?.hoehe ?? 0;
      return f.hoehe < mindestens ? { ...f, hoehe: mindestens } : f;
    }),
    aufgaben,
    materialIds: json<number[]>(r.material_ids, []),
    linien,
    vorweg: info?.vorweg ?? "",
    kontrolle: info?.kontrolle ?? [],
  };
}

const runde = (n: number) => Math.round(n * 10) / 10;

/** Was der Browser schickt, auf die Aufgaben dieses Hefts gebracht: unbekannte Aufgaben fallen weg, Zahlen bleiben auf der Seite. */
export function bereinige(roh: unknown, taskIds: number[]): HeftFeld[] | null {
  if (!Array.isArray(roh)) return null;
  let zahlen = 0;
  const out: HeftFeld[] = [];
  for (const id of taskIds) {
    const f = roh.find((x) => x && typeof x === "object" && (x as HeftFeld).taskId === id) as Partial<HeftFeld> | undefined;
    const hoehe = Math.min(HEFT_MAX_HOEHE, Math.max(HEFT_MIN_HOEHE, Math.round(Number(f?.hoehe) || HEFT_HOEHE)));
    const striche: Strich[] = [];
    for (const s of Array.isArray(f?.striche) ? f.striche : []) {
      if (!Array.isArray(s) || s.length < 2) continue;
      const p: number[] = [];
      for (let i = 0; i + 1 < Math.min(s.length, MAX_JE_STRICH); i += 2) {
        const x = Number(s[i]);
        const y = Number(s[i + 1]);
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        p.push(runde(Math.min(HEFT_BREITE, Math.max(0, x))), runde(Math.min(hoehe, Math.max(0, y))));
      }
      zahlen += p.length;
      if (zahlen > MAX_ZAHLEN) return null;
      if (p.length) striche.push(p);
    }
    const ms = Math.min(MAX_MS, Math.max(0, Math.round(Number(f?.ms) || 0)));
    const radiert = Math.min(999, Math.max(0, Math.round(Number(f?.radiert) || 0)));
    out.push({ taskId: id, hoehe, striche, ...(ms ? { ms } : {}), ...(radiert ? { radiert } : {}) });
  }
  return out;
}

/**
 * Verbesserung eines PDF-Hefts: die schon geprüften Striche (`alt`) bleiben, wie der Server sie hat, was immer das Tablet schickt;
 * nur was danach kommt, ist neu.
 */
export function mitAlterSchrift(felder: HeftFeld[], gespeichert: HeftFeld[]): HeftFeld[] {
  return felder.map((f) => {
    const g = gespeichert.find((x) => x.taskId === f.taskId);
    if (!g?.alt) return f;
    const alt = g.striche.slice(0, g.alt);
    const schon = new Set(alt.map((x) => x.join(",")));
    return { ...f, striche: [...alt, ...f.striche.filter((x) => !schon.has(x.join(",")))], alt: alt.length };
  });
}

/** Die Schlüssel der Felder: je Aufgabe ihre id, im PDF-Heft je Seite (`pdfFeldId`). */
const feldIds = (h: Heft) => h.felder.map((f) => f.taskId);

/** Das Heft gehört zu einer laufenden Einheit des Lehrers, dem das Tablet gehört. */
export function heftAmGeraet(assignmentId: number, deviceTeacherId: number): Heft | null {
  const h = getHeft(assignmentId);
  const unit = h?.unitId ? getUnit(h.unitId) : null;
  if (!h || !unit || unit.teacher_id !== deviceTeacherId || unit.status !== "gestartet" || unit.student_id !== h.studentId) return null;
  return h;
}

/** Laufend speichern, solange der Schüler schreibt. */
export function speichereHeft(h: Heft, roh: unknown): { version: number } | { fehler: string } {
  if (h.status !== "schreibt") return { fehler: "Das Heft ist schon abgegeben." };
  const roheFelder = bereinige(roh, feldIds(h));
  if (!roheFelder) return { fehler: "Das Heft ist zu voll." };
  const felder = mitAlterSchrift(roheFelder, h.felder);
  db().prepare("UPDATE hefte SET felder = ?, version = version + 1, updated_at = datetime('now') WHERE assignment_id = ? AND status = 'schreibt'").run(JSON.stringify(felder), h.assignmentId);
  // Schreiben ist Unterricht: sonst hält ein Update eine Einheit, in der 20 Minuten nur im Heft gerechnet wird, für eine Pause.
  if (h.unitId) touchUnit(h.unitId);
  return { version: h.version + 1 };
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

/**
 * „Fertig“: die Striche und die Seiten (PNG) speichern, dann prüfen (im Hintergrund; die Einheit zeigt „wird geprüft“). Die Seiten
 * werden Material des Schülers, wie fotografierte Seiten.
 */
export function gibAb(h: Heft, roh: unknown, seiten: Buffer[]): { ok: true } | { fehler: string } {
  if (h.status !== "schreibt") return { fehler: "Das Heft ist schon abgegeben." };
  const roheFelder = bereinige(roh, feldIds(h));
  if (!roheFelder) return { fehler: "Das Heft ist zu voll." };
  const felder = mitAlterSchrift(roheFelder, h.felder);
  if (!seiten.length || seiten.length > HEFT_MAX_SEITEN || seiten.some((s) => s.length > MAX_SEITE_BYTES || !s.subarray(0, 4).equals(PNG))) return { fehler: "Die Seiten sind nicht angekommen. Bitte noch einmal „Fertig“." };
  const unit = h.unitId ? getUnit(h.unitId) : null;
  if (!unit) return { fehler: "Die Einheit läuft nicht mehr." };
  const ids = [...new Set(seiten.map((data, i) => saveUpload({ name: `heft-${h.assignmentId}-${i + 1}.png`, data }, { title: BLATT_TITEL, subject: unit.subject ?? "", studentId: h.studentId, teacherId: unit.teacher_id }).id))];
  const r = db()
    .prepare("UPDATE hefte SET felder = ?, version = version + 1, status = 'pruefen', grund = '', material_ids = ?, abgegeben_at = datetime('now'), updated_at = datetime('now') WHERE assignment_id = ? AND status = 'schreibt'")
    .run(JSON.stringify(felder), JSON.stringify(ids), h.assignmentId);
  if (!r.changes) return { fehler: "Das Heft ist schon abgegeben." };
  repo.markAssignmentStarted(h.assignmentId);
  pushLive(unit.id);
  laufend.set(h.assignmentId, pruefeHeft(h.assignmentId).finally(() => laufend.delete(h.assignmentId)));
  return { ok: true };
}

const laufend = new Map<number, Promise<void>>();

/** Für Tests: warten, bis die Prüfung eines Hefts fertig ist. */
export const warteAufHeft = (assignmentId: number) => laufend.get(assignmentId) ?? Promise.resolve();

/**
 * Die Seiten lesen (eine Anfrage für alle Aufgaben) und das Ergebnis übernehmen: sicher gelesen zählt, unsicher wartet auf den
 * Lehrer. Geht das nicht (KI aus, Fehler), steht der Grund am Heft und der Lehrer kann es noch einmal prüfen lassen.
 */
export async function pruefeHeft(assignmentId: number): Promise<void> {
  const h = getHeft(assignmentId);
  const unit = h?.unitId ? getUnit(h.unitId) : null;
  if (!h || !unit || (h.status !== "pruefen" && h.status !== "fehler")) return;
  const a = repo.getAssignment(assignmentId);
  const w = a ? repo.getWorksheet(a.worksheet_id) : null;
  const pdf = w ? pdfHeftInfo(w.settings) : null;
  const tasks = w ? repo.listTasks(w.id) : [];
  const runde = (db().prepare("SELECT runde FROM hefte WHERE assignment_id = ?").pluck().get(assignmentId) as number | undefined) ?? 1;
  // die Verbesserung: nur die Aufgaben ohne endgültige Antwort (die falschen von vorhin) werden gelesen
  const fertig = new Set(repo.listAttemptsForAssignment(assignmentId).filter((x) => x.final).map((x) => x.task_id));
  const zuVerbessern = pdf && runde >= 2 ? tasks.filter((t) => !fertig.has(t.id)) : [];
  db().prepare("UPDATE hefte SET status = 'pruefen', grund = '', updated_at = datetime('now') WHERE assignment_id = ?").run(assignmentId);
  const fehler = (grund: string) => {
    db().prepare("UPDATE hefte SET status = 'fehler', grund = ?, updated_at = datetime('now') WHERE assignment_id = ?").run(grund.slice(0, 300), assignmentId);
    pushLive(unit.id);
    notifyUnitTablets(unit, "heft");
  };
  try {
    const blatt = `z${assignmentId}`;
    const hinweis = zuVerbessern.length
      ? `Das ist die Verbesserung: Zuerst hat der Schüler in Blau geschrieben, was in Grün steht, hat er danach verbessert. Bewerte die Aufgaben (${zuVerbessern.map((t) => t.data.nummer || t.position).join(", ")}) mit der grünen Verbesserung, wo sie etwas Blaues ersetzt oder ergänzt.`
      : undefined;
    const v = await liesPapier({ unitId: unit.id, blattKey: blatt, materialIds: h.materialIds, teacherId: unit.teacher_id, beendetOk: true, hinweis });
    // Ein Feld ohne Strich ist nicht bearbeitet, was immer die Lesung dazu sagt; ebenso eine Aufgabe, die die Lesung sicher als leer
    // sieht. Solche Aufgaben zählen weder als richtig noch als falsch (Test mit echter KI, 27.11.2026: die leere Aufgabe galt als Fehler).
    // Im PDF-Heft ist ein Feld eine Seite: leer ist dann jede Aufgabe auf einer Seite ohne (neuen) Strich.
    const ohneStrich = pdf ? pdfOhneStrich(h, tasks) : new Set(h.felder.filter((f) => !f.striche.length).map((f) => f.taskId));
    const zeilen = v.zeilen.map((z) => (z.taskId != null && (ohneStrich.has(z.taskId) || (z.bewertung === "leer" && !z.pruefen && !z.offen)) ? { ...z, antwort: "", bewertung: "leer" as const, pruefen: false, offen: false, grund: "", fehler: "" } : z));
    // im Probetest zählt eine nicht bearbeitete Aufgabe wie bei jedem Test als falsch; in einer Übung zählt sie nirgends
    const test = repo.getAssignment(assignmentId)?.mode === "test";
    // Funktion zeichnen: den Graphen misst die App aus den Strichen nach, die Lesung bewertet nur das Geschriebene
    const graphen = heftGraphen(h);
    const mitGraph = zeilen.map((z) => (z.taskId != null && graphen.has(z.taskId) ? zeileMitGraph(z, graphen.get(z.taskId)!.mass) : z));
    const out = speicherePapier({ unitId: unit.id, teacherId: unit.teacher_id, blatt, zeilen: mitGraph, materialIds: h.materialIds, gelesen: "ki", leerZaehltNicht: !test, beendetOk: true });
    if ("error" in out) return fehler(out.error);
    // wie lange an jeder Aufgabe geschrieben wurde (vom Tablet mitgezählt), an ihre eben gespeicherte Antwort; im PDF-Heft zählt das
    // Tablet je Seite, die Zeit geht dann zu gleichen Teilen an die Aufgaben dieser Seite (Lukas, 28.12.2026: „Zeit gesamt 0 s“)
    const zeit = db().prepare("UPDATE attempts SET time_ms = time_ms + ?, active_ms = COALESCE(active_ms, 0) + ? WHERE id = (SELECT MAX(id) FROM attempts WHERE assignment_id = ? AND task_id = ?)");
    const zeiten = pdf ? pdfZeiten(h, runde >= 2 ? zuVerbessern : tasks) : new Map(h.felder.filter((f) => f.ms && f.striche.length).map((f) => [f.taskId, f.ms!] as const));
    for (const [taskId, ms] of zeiten) if (ms > 0) zeit.run(ms, ms, assignmentId, taskId);
    // die Verbesserung: was nicht neu bewertet wurde (keine neue Antwort), behält sein Ergebnis von vorhin
    if (zuVerbessern.length) {
      const jetzt = new Set(repo.listAttemptsForAssignment(assignmentId).filter((x) => x.final).map((x) => x.task_id));
      for (const t of zuVerbessern)
        if (!jetzt.has(t.id)) db().prepare("UPDATE attempts SET final = 1 WHERE id = (SELECT MAX(id) FROM attempts WHERE assignment_id = ? AND task_id = ?)").run(assignmentId, t.id);
    }
    db().prepare("UPDATE hefte SET status = 'geprueft', papier_id = ?, updated_at = datetime('now') WHERE assignment_id = ?").run(out.papierId, assignmentId);
    pushLive(unit.id);
    // das Tablet zeigt jetzt je Aufgabe, wie sie ausgegangen ist
    notifyUnitTablets(unit, "heft");
  } catch (e) {
    // ein Satz für den Lehrer, ohne die technische Antwort des Anbieters dahinter
    const satz = (e instanceof Error ? e.message : "").replace(/\s*\(.*$/s, "").trim();
    fehler(`${satz || "Das Heft konnte nicht geprüft werden"}${/[.!?]$/.test(satz) ? "" : "."} Tippe auf „Noch einmal prüfen“.`);
  }
}

/**
 * PDF-Heft: die Aufgaben, die auf einer Seite ohne Strich stehen (in der Verbesserung: ohne neuen Strich). Ohne bekannte Lage
 * gilt eine Aufgabe nur dann als leer, wenn das ganze Heft leer ist.
 */
export function pdfOhneStrich(h: Pick<Heft, "felder">, tasks: Pick<repo.Task, "id" | "data">[]): Set<number> {
  const leer = (f: HeftFeld | undefined) => !f || f.striche.length <= (f.alt ?? 0);
  const allesLeer = h.felder.every(leer);
  return new Set(tasks.filter((t) => (t.data.lage ? leer(h.felder.find((f) => f.taskId === pdfFeldId(t.data.lage!.seite))) : allesLeer)).map((t) => t.id));
}

/**
 * PDF-Heft: die Zeit je Aufgabe aus der Zeit je Seite (das Tablet zählt je Feld, und ein Feld ist eine Seite): zu gleichen Teilen an
 * die Aufgaben dieser Seite; ohne bekannte Lage geht die ganze Zeit zu gleichen Teilen an alle Aufgaben.
 */
export function pdfZeiten(h: Pick<Heft, "felder">, tasks: Pick<repo.Task, "id" | "data">[]): Map<number, number> {
  const out = new Map<number, number>();
  const ohneLage = tasks.filter((t) => !t.data.lage);
  let rest = 0;
  h.felder.forEach((f, i) => {
    const ms = f.ms ?? 0;
    if (!ms) return;
    const hier = tasks.filter((t) => t.data.lage?.seite === i);
    if (!hier.length || ohneLage.length === tasks.length) {
      rest += ms;
      return;
    }
    for (const t of hier) out.set(t.id, (out.get(t.id) ?? 0) + Math.round(ms / hier.length));
  });
  const alle = ohneLage.length ? ohneLage : tasks;
  if (rest && alle.length) for (const t of alle) out.set(t.id, (out.get(t.id) ?? 0) + Math.round(rest / alle.length));
  return out;
}

/**
 * „Verbessern“ am Tablet (PDF-Heft, nicht als Probe-Schularbeit): das geprüfte Heft geht noch einmal auf. Die falschen und teilweise
 * richtigen Aufgaben werden wieder offen, alles Geschriebene bleibt (blau, nicht radierbar), Neues kommt grün dazu. Beim nächsten
 * „Fertig“ liest die KI nur die offenen Aufgaben, mit der grünen Verbesserung. Einmal je Heft.
 */
export function starteVerbesserung(assignmentId: number): { ok: true } | { fehler: string } {
  const h = getHeft(assignmentId);
  if (!h?.pdf) return { fehler: "Nur ein eigenes PDF als Heft lässt sich so verbessern." };
  if (!h.pdf.verbessern) return { fehler: h.pdf.test ? "Eine Probe-Schularbeit wird nicht verbessert." : "Hier gibt es nichts mehr zu verbessern." };
  const falsch = h.aufgaben.filter((x) => x.urteil === "falsch" || x.urteil === "teilweise").map((x) => x.taskId);
  // die Zeit zählt ab jetzt neu (sie geht beim nächsten Prüfen zur Zeit von vorhin dazu)
  const felder = h.felder.map(({ ms: _ms, ...f }) => ({ ...f, alt: f.striche.length }));
  db().transaction(() => {
    for (const id of falsch) db().prepare("UPDATE attempts SET final = 0 WHERE assignment_id = ? AND task_id = ? AND final = 1").run(assignmentId, id);
    db()
      .prepare("UPDATE hefte SET status = 'schreibt', runde = 2, felder = ?, version = version + 1, grund = '', updated_at = datetime('now') WHERE assignment_id = ? AND status = 'geprueft'")
      .run(JSON.stringify(felder), assignmentId);
    db().prepare("UPDATE assignments SET completed_at = NULL WHERE id = ?").run(assignmentId);
  })();
  if (h.unitId) {
    touchUnit(h.unitId);
    pushLive(h.unitId);
  }
  return { ok: true };
}

/** Was die Lehrkraft zu einer Zeichen-Aufgabe sieht: die richtige Kurve, die Punkte der Tabelle und die Messung des Gezeichneten. */
export type HeftGraph = { pfad: string; punkte: { x: number; y: number }[]; mass: GraphUrteil };

/**
 * Je Zeichen-Aufgabe eines Hefts (lib/zeichnen.ts) die richtige Kurve in Heft-Einheiten und die Messung der Striche. **Nur für die
 * Lehrkraft und den Server**: ans Tablet geht davon nichts (dort liegt nur die leere Vorlage, `HeftAufgabe.vorlage`).
 */
export function heftGraphen(h: Heft): Map<number, HeftGraph> {
  const out = new Map<number, HeftGraph>();
  const a = repo.getAssignment(h.assignmentId);
  if (!a) return out;
  for (const t of repo.listTasks(a.worksheet_id)) {
    const v = h.aufgaben.find((x) => x.taskId === t.id)?.vorlage;
    const z = v ? zeichnenDer(t) : null;
    if (!z || !v) continue;
    out.set(t.id, { pfad: kurvenPfad(z, v), punkte: tabellenPunkte(z, v), mass: pruefeGraph(z, h.felder.find((f) => f.taskId === t.id)?.striche ?? [], v) });
  }
  return out;
}

const GRAPH_KURZ: Record<GraphUrteil["urteil"], string> = { passt: "Graph richtig gezeichnet", falsch: "Graph passt nicht", fehlt: "Graph nicht gezeichnet" };

/**
 * Lesung und Messung zusammen: die Lesung sagt, ob Wertetabelle, Name und Begründung stimmen, die Messung, ob der Graph stimmt.
 * Beides richtig ist richtig; eines von beiden ist teilweise. Eine unsichere Zeile bleibt bei der Lehrkraft, eine leere bleibt leer
 * (außer der Graph ist da). Vorne in der Antwort steht, was die App gemessen hat.
 */
export function zeileMitGraph(z: BlattZeile, g: GraphUrteil): BlattZeile {
  const antwort = [GRAPH_KURZ[g.urteil], z.antwort].filter(Boolean).join(" · ");
  if (z.bewertung === "leer") return g.urteil === "passt" ? { ...z, antwort, bewertung: "teilweise", fehler: "Der Graph stimmt. Die Wertetabelle und die Antwort fehlen noch." } : z;
  if (z.pruefen || z.offen) return { ...z, antwort };
  if (z.bewertung === "richtig" && g.urteil !== "passt") return { ...z, antwort, bewertung: "teilweise", fehler: g.grund };
  if (z.bewertung === "falsch" && g.urteil === "passt") return { ...z, antwort, bewertung: "teilweise", fehler: [z.fehler, "Der Graph ist richtig gezeichnet."].filter(Boolean).join(" ") };
  if (z.bewertung === "teilweise" && g.urteil !== "passt") return { ...z, antwort, fehler: [z.fehler, g.grund].filter(Boolean).join(" ") };
  return { ...z, antwort };
}

/** Das Heft dieser Einheit, das gerade läuft oder zuletzt geprüft wurde (für die Karte „Üben“). */
export function heftDerEinheit(unitId: number): Heft | null {
  const r = db().prepare("SELECT assignment_id FROM hefte WHERE unit_id = ? ORDER BY assignment_id DESC LIMIT 1").get(unitId) as { assignment_id: number } | undefined;
  return r ? getHeft(r.assignment_id) : null;
}
