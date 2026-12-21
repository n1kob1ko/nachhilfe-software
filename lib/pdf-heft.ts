/**
 * **Eigenes PDF als Heft am Tablet** (niko, 21.12.2026: „wenn ein PDF jetzt erstellt wird in Claude oder irgendwo anders, dass
 * ich das hochladen kann und das wird als Heft sozusagen genommen, damit der Schüler drin schreiben kann. Und Biko soll das auch
 * kontrollieren können“). Bisher hat er solche Blätter ausgedruckt und selbst korrigiert.
 *
 * - **Hochladen** (Lehrkraft): das PDF, dazu auf Wunsch die Lösungen. Die Seiten werden Bilder (pdftoppm, ohne KI), am Tablet ist
 *   jede Seite ein Blatt im Heft: der Schüler schreibt mit dem Stift direkt hinein, blau wie mit einer Füllfeder; „Mehr Platz“
 *   hängt Kästchen unter die Seite. Stehen am Ende des PDFs die Lösungen („Lösungen“ oben auf einer Seite), bleiben diese Seiten
 *   bei der Lehrkraft und gelten als Lösung.
 * - **Aufgaben**: aus dem Text des PDFs (lib/pdf-text.ts, wie bei der eigenen Probeschularbeit, lib/probe-extern-regeln.ts), je
 *   Teilaufgabe eine; ein eingescanntes PDF liest die KI (ein paar Cent). Geht beides nicht, ist jede Seite eine Aufgabe.
 * - **Prüfen** wie jedes Heft (lib/heft.ts): beim „Fertig“ gehen die Seiten mit der Schrift an die KI, gegen die Aufgaben und,
 *   wenn es sie gibt, die Lösungen; sicher Gelesenes zählt, Unsicheres wartet auf die Lehrkraft. Biko schickt ein vorbereitetes
 *   PDF-Heft im Unterricht selbst (`offenesPdfHeft`) und liest das Ergebnis wie bei jeder Übung.
 * - **Kein Name**: an die KI gehen nur Seiten ohne Namen; die Lehrkraft bestätigt das beim Hochladen, und ein PDF, in dessen Text
 *   der Name des Schülers steht, nimmt die App gar nicht.
 *
 * Gespeichert: das PDF (und das Lösungs-PDF) als Material des Schülers, die Seitenbilder als Dateien im Upload-Ordner
 * (`pdfheft-<sha>-<n>.png`, nur über die Route des Hefts zu sehen), die Übung mit `settings.pdfHeft`.
 */
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { leseProbeAngabe, leseProbeLoesung } from "./ai";
import { db } from "./db";
import { alsHeft } from "./heft";
import { activeLaptop } from "./laptop";
import { MAX_UPLOAD_BYTES, saveUpload, sniffType, uploadsDir } from "./materials";
import { PDF_HEFT_FRISCH_TAGE, PDF_HEFT_MAX_SEITEN, pdfHeftInfo, pngGroesse, SEITE_PX, seitenDatei, type PdfHeftInfo } from "./pdf-heft-info";
import { liesPdfText } from "./pdf-text";
import { papierTor } from "./papier-einheit";
import {
  aufgabenText,
  liesLoesungMitNummern,
  liesTextMitNummern,
  nachNummer,
  nummerText,
  ohneProbeWort,
  zeilenAusLesung,
  type AngabeGelesen,
  type LoesungGelesen,
  type ProbeZeile,
} from "./probe-extern-regeln";
import { probeTor } from "./probe-extern";
import * as repo from "./repo";
import { zeigeUebung } from "./tafel-senden";
import type { TaskDraft } from "./tasks";
import { getUnit, touchUnit } from "./units";

const run = promisify(execFile);

export * from "./pdf-heft-info";

/** Seiten des ganzen PDFs mit Lösungsteil höchstens (ohne Textebene: so viele, wie ins Heft passen). */
const MAX_PDF_SEITEN = PDF_HEFT_MAX_SEITEN;

export class PdfHeftFehler extends Error {}

/**
 * Die Seiten eines PDFs als PNG (pdftoppm aus poppler-utils, im Docker-Bild installiert). `bis`: so viele Seiten höchstens.
 * Eine Seite, die viel länger als breit ist (kein Blatt), wird abgelehnt.
 */
export async function rendereSeiten(pdf: Buffer, bis: number): Promise<{ png: Buffer; b: number; h: number }[]> {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "pdfheft-"));
  try {
    const ein = path.join(ordner, "ein.pdf");
    fs.writeFileSync(ein, pdf);
    try {
      await run("pdftoppm", ["-png", "-f", "1", "-l", String(bis), "-scale-to-x", String(SEITE_PX), "-scale-to-y", "-1", ein, path.join(ordner, "s")], { timeout: 90_000, maxBuffer: 1024 * 1024 });
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "ENOENT") throw new PdfHeftFehler("Auf dem Server fehlt das Programm zum Umwandeln von PDFs (pdftoppm). Bitte Bescheid geben.");
      throw new PdfHeftFehler("Die Seiten des PDFs ließen sich nicht umwandeln. Ist es ein gültiges, nicht geschütztes PDF?");
    }
    const dateien = fs
      .readdirSync(ordner)
      .filter((f) => /^s-\d+\.png$/.test(f))
      .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
    if (!dateien.length) throw new PdfHeftFehler("Im PDF wurde keine Seite gefunden.");
    return dateien.map((f) => {
      const png = fs.readFileSync(path.join(ordner, f));
      const g = pngGroesse(png);
      if (!g || g.h > g.b * 2.5) throw new PdfHeftFehler("Eine Seite des PDFs hat kein übliches Format (zu lang). Bitte als A4 erstellen.");
      return { png, ...g };
    });
  } finally {
    fs.rmSync(ordner, { recursive: true, force: true });
  }
}

/** Steht oben auf der Seite „Lösungen“, „Lösung“, „Musterlösung“, „Lösungsschlüssel“: ab hier ist es nicht mehr für den Schüler. */
const LOESUNG_KOPF = /^(?:teil\s+\S+\s*[:–-]\s*)?(?:muster)?l(?:ö|oe)sung(?:en|steil|sschl(?:ü|ue)ssel|sblatt)?(?:\s|$|[:–-])/i;

/** Die erste Seite (1 = erste), deren erste Zeilen mit „Lösungen“ beginnen; nie die erste Seite. Sonst null. */
export function loesungsSeite(seitenZeilen: string[][]): number | null {
  for (let i = 1; i < seitenZeilen.length; i++) {
    const oben = seitenZeilen[i]
      .map((z) => z.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .slice(0, 3);
    if (oben.some((z) => LOESUNG_KOPF.test(z))) return i + 1;
  }
  return null;
}

/** Steht ein Teil des Namens (ab 3 Buchstaben) im Text? Dann geht das PDF nicht an die KI. */
export function nameImText(zeilen: string[], name: string): string | null {
  const text = zeilen.join(" ");
  for (const teil of name.split(/\s+/).filter((t) => t.length >= 3)) {
    if (new RegExp(`(?<![\\p{L}])${teil.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "iu").test(text)) return teil;
  }
  return null;
}

/** Je Seite eine Aufgabe, wenn das PDF keine erkennbaren Nummern hat: die KI liest beim „Fertig“ die ganze Seite. */
function seitenAufgaben(n: number): ProbeZeile[] {
  return Array.from({ length: n }, (_, i) => ({
    aufgabe: String(i + 1),
    teil: "",
    einleitung: "",
    text: `Seite ${i + 1}: alle Aufgaben auf dieser Seite.`,
    punkte: null,
    loesung: "",
    skillId: null,
    unsicher: false,
    grund: "",
  }));
}

export type PdfHeftErgebnis = { worksheetId: number; titel: string; aufgaben: number; seiten: number; quelle: PdfHeftInfo["quelle"]; mitLoesung: boolean; hinweise: string[] };

/**
 * Aus einem PDF ein Heft für einen Schüler: Seiten als Bilder, Aufgaben aus dem Text (sonst KI, sonst je Seite eine), die Lösungen
 * aus dem Lösungsteil oder dem zweiten PDF. Speichert erst, wenn alles geklappt hat. Wirft `PdfHeftFehler` mit einem Satz.
 */
export async function erstellePdfHeft(o: {
  studentId: number;
  teacherId: number;
  fach: string;
  titel?: string;
  datei: { name: string; data: Buffer };
  loesung?: { name: string; data: Buffer } | null;
  /** die Einheit, in der es entsteht (nur fürs Protokoll der KI) */
  unitId?: number | null;
}): Promise<PdfHeftErgebnis> {
  const student = repo.getStudent(o.studentId);
  if (!student) throw new PdfHeftFehler("Diesen Schüler gibt es nicht.");
  const fach = o.fach.trim().slice(0, 60);
  if (!fach) throw new PdfHeftFehler("Bitte das Fach wählen.");
  for (const d of [o.datei, o.loesung].filter((x): x is { name: string; data: Buffer } => Boolean(x))) {
    if (!d.data.length) throw new PdfHeftFehler("Die Datei ist leer.");
    if (d.data.length > MAX_UPLOAD_BYTES) throw new PdfHeftFehler(`Das PDF ist zu groß (höchstens ${MAX_UPLOAD_BYTES / 1024 / 1024} MB).`);
    if (sniffType(d.data)?.mime !== "application/pdf") throw new PdfHeftFehler("Bitte ein PDF wählen (Fotos gehen über „Gelöstes Blatt einlesen“).");
  }
  const hinweise: string[] = [];

  // der Text des PDFs, Seite für Seite (ein Scan hat keinen)
  let seitenZeilen: string[][] | null = null;
  let pdfTitel = "";
  try {
    const g = liesPdfText(o.datei.data);
    seitenZeilen = g.seitenZeilen ?? null;
    pdfTitel = g.titel;
  } catch {
    seitenZeilen = null;
  }
  if (seitenZeilen) {
    const name = nameImText(seitenZeilen.flat(), student.name);
    if (name) throw new PdfHeftFehler(`Im PDF steht der Name „${name}“. Bitte das Blatt ohne Namen erstellen: es geht beim Prüfen an die KI.`);
  }
  const loesungAb = seitenZeilen ? loesungsSeite(seitenZeilen) : null;
  const angabeSeiten = Math.min(loesungAb ? loesungAb - 1 : (seitenZeilen?.length ?? MAX_PDF_SEITEN), PDF_HEFT_MAX_SEITEN);

  const bilder = await rendereSeiten(o.datei.data, Math.max(1, angabeSeiten));
  if (!seitenZeilen && bilder.length >= PDF_HEFT_MAX_SEITEN) hinweise.push(`Nur die ersten ${PDF_HEFT_MAX_SEITEN} Seiten kommen ins Heft.`);
  if (seitenZeilen && !loesungAb && seitenZeilen.length > PDF_HEFT_MAX_SEITEN) hinweise.push(`Nur die ersten ${PDF_HEFT_MAX_SEITEN} Seiten kommen ins Heft.`);
  if (loesungAb) hinweise.push(`Ab Seite ${loesungAb} stehen die Lösungen: sie bleiben bei dir und gelten beim Prüfen, am Tablet sind nur Seite 1${bilder.length > 1 ? `–${bilder.length}` : ""}.`);

  // die Aufgaben: zuerst der Text des PDFs (ohne KI)
  let angabe: AngabeGelesen | null = null;
  let quelle: PdfHeftInfo["quelle"] = "seiten";
  if (seitenZeilen) {
    const text = seitenZeilen.slice(0, bilder.length).flatMap((s) => [...s, ""]);
    const a = liesTextMitNummern(text);
    if (a.aufgaben.length) {
      angabe = a;
      quelle = "text";
    }
  }
  // die Lösungen: der Lösungsteil des PDFs oder das zweite PDF (Text), sonst später die KI
  const bekannt = angabe ? new Set(angabe.aufgaben.map((x) => Number(x.nr))) : undefined;
  let loesung: LoesungGelesen | null = null;
  if (loesungAb && seitenZeilen) {
    const l = liesLoesungMitNummern(seitenZeilen.slice(loesungAb - 1).flatMap((s) => [...s, ""]), bekannt);
    if (l.loesungen.length) loesung = l;
  }
  let loesungText: string[] | null = null;
  if (o.loesung) {
    try {
      const g = liesPdfText(o.loesung.data);
      loesungText = g.zeilen;
      const l = liesLoesungMitNummern(g.zeilen, bekannt);
      if (l.loesungen.length) loesung = l;
    } catch {
      loesungText = null;
    }
  }

  // eingescannt oder ohne erkennbare Nummern: die KI liest die Angabe (und die Lösung), wenn sie darf
  const tor = probeTor(student.id);
  const meta = { teacherId: o.teacherId, studentId: student.id, unitId: o.unitId ?? undefined, trigger: "pdf-heft" };
  if (!angabe && tor.erlaubt) {
    try {
      const g = await leseProbeAngabe([{ mime: "application/pdf", base64: o.datei.data.toString("base64") }], { fach, skills: [] }, meta);
      if (g?.aufgaben.length) {
        angabe = g;
        quelle = "ki";
      }
    } catch {
      angabe = null;
    }
  }
  if (o.loesung && !loesung && angabe && tor.erlaubt && !loesungText) {
    try {
      const nummern = nachNummer(zeilenAusLesung(angabe, null).zeilen).map(nummerText);
      const g = await leseProbeLoesung([{ mime: "application/pdf", base64: o.loesung.data.toString("base64") }], { fach, nummern: [...new Set(nummern)] }, meta);
      if (g?.loesungen.length) loesung = g;
    } catch {
      loesung = null;
    }
  }
  let zeilen = angabe ? nachNummer(zeilenAusLesung(angabe, loesung).zeilen) : [];
  if (!zeilen.length) {
    zeilen = seitenAufgaben(bilder.length);
    quelle = "seiten";
    hinweise.push(tor.erlaubt ? "Im PDF waren keine nummerierten Aufgaben zu finden: jede Seite zählt als eine Aufgabe." : "Ohne KI waren keine Aufgaben zu lesen: jede Seite zählt als eine Aufgabe.");
  }
  const mitLoesung = zeilen.some((z) => z.loesung.trim());
  if ((o.loesung || loesungAb) && !mitLoesung) hinweise.push("Die Lösungen ließen sich keiner Aufgabe zuordnen: die KI bewertet ohne sie.");

  // jetzt speichern: das PDF beim Schüler, die Seiten als Bilder, die Übung
  const titel = (ohneProbeWort(o.titel?.trim() || "") || o.titel?.trim() || pdfTitel || o.datei.name.replace(/\.pdf$/i, "")).replace(/\s+/g, " ").slice(0, 100) || "Eigenes Blatt";
  const sha = crypto.createHash("sha256").update(o.datei.data).digest("hex");
  let datei: number;
  let loesungId: number | null = null;
  try {
    datei = saveUpload(o.datei, { title: `PDF-Heft: ${titel}`.slice(0, 120), subject: fach, studentId: student.id, teacherId: o.teacherId }).id;
    if (o.loesung) loesungId = saveUpload(o.loesung, { title: `PDF-Heft, Lösung: ${titel}`.slice(0, 120), subject: fach, studentId: student.id, teacherId: o.teacherId }).id;
  } catch (e) {
    throw new PdfHeftFehler(e instanceof Error ? e.message : "Das PDF konnte nicht gespeichert werden.");
  }
  fs.mkdirSync(/*turbopackIgnore: true*/ uploadsDir(), { recursive: true });
  bilder.forEach((s, i) => fs.writeFileSync(/*turbopackIgnore: true*/ seitenDatei(sha, i), s.png, { mode: 0o600 }));

  const info: PdfHeftInfo = { sha, datei, loesung: loesungId, seiten: bilder.map(({ b, h }) => ({ b, h })), loesungAb, quelle };
  const drafts: TaskDraft[] = zeilen.map((z) => ({
    type: "free",
    skillId: null,
    skillIds: [],
    category: null,
    difficulty: "mittel",
    prompt: quelle === "seiten" ? z.text : aufgabenText(z),
    data: { lines: 4, nummer: quelle === "seiten" ? `Seite ${z.aufgabe}` : nummerText(z) },
    answer: { sample: z.loesung, criteria: [] },
    solution: z.loesung,
    hints: [],
    errorMap: [],
    sourceType: "eigen",
    quelle: `eigenes Blatt (${o.datei.name.slice(0, 80)})`,
  }));
  const first = student.name.split(" ")[0];
  const worksheetId = db().transaction(() => {
    const id = repo.createWorksheet(
      {
        title: `${first} – ${titel}`.slice(0, 120),
        subject: fach,
        grade: student.grade,
        school_type: student.school_type,
        klasse: student.klasse,
        topic: "",
        difficulty: "gemischt",
        task_type: "free",
        kind: "uebung",
        source: "manuell",
        skill_ids: [],
        student_id: student.id,
        teacher_id: o.teacherId,
        status: "freigegeben",
        settings: JSON.stringify({ pdfHeft: info }),
      },
      drafts,
    );
    const tasks = repo.listTasks(id);
    tasks.forEach((t, i) => db().prepare("UPDATE tasks SET points = ? WHERE id = ?").run(zeilen[i].punkte, t.id));
    return id;
  })();
  return { worksheetId, titel, aufgaben: zeilen.length, seiten: bilder.length, quelle, mitLoesung, hinweise };
}

/** Ob diese Übung ein PDF-Heft ist. */
export const istPdfHeft = (worksheetId: number) => Boolean(pdfHeftInfo((db().prepare("SELECT settings FROM worksheets WHERE id = ?").pluck().get(worksheetId) as string | null) ?? null));

/**
 * Ob der Schüler gerade im PDF-Heft schreiben kann: Tablet (kein eigener Laptop) und KI, die Bilder liest (sonst prüft niemand
 * die Seiten). Sonst der Grund in einem Satz.
 */
export function pdfHeftGeht(unit: { id: number; student_id: number }): { ok: true } | { ok: false; grund: string } {
  if (activeLaptop(unit.id)) return { ok: false, grund: "Am eigenen Laptop gibt es keinen Stift: ein PDF-Heft geht nur am Tablet." };
  const tor = papierTor(unit.student_id);
  return tor.erlaubt ? { ok: true } : { ok: false, grund: tor.grund.replace(" Trag die Bewertung selbst ein.", "") };
}

export type OffenesPdfHeft = { worksheetId: number; titel: string; aufgaben: number; seiten: number };

/**
 * Das vorbereitete PDF-Heft für diese Einheit: das neueste dieses Schülers aus den letzten Tagen, das in keiner Einheit gesendet
 * wurde. Der geführte Ablauf bietet es in „Üben“ zuerst an, Biko schickt es selbst.
 */
export function offenesPdfHeft(unit: { id: number; student_id: number }, now = Date.now()): OffenesPdfHeft | null {
  const seit = new Date(now - PDF_HEFT_FRISCH_TAGE * 86_400_000).toISOString();
  const r = db()
    .prepare(
      `SELECT w.id, w.title, w.settings FROM worksheets w WHERE w.student_id = ? AND w.archived_at IS NULL AND w.settings LIKE '%"pdfHeft"%'
         AND datetime(w.created_at) >= datetime(?) AND NOT EXISTS (SELECT 1 FROM assignments a WHERE a.worksheet_id = w.id AND a.unit_id IS NOT NULL)
       ORDER BY w.id DESC LIMIT 1`,
    )
    .get(unit.student_id, seit) as { id: number; title: string; settings: string } | undefined;
  const info = r ? pdfHeftInfo(r.settings) : null;
  if (!r || !info) return null;
  const vorname = repo.getStudent(unit.student_id)?.name.split(" ")[0] ?? "";
  return { worksheetId: r.id, titel: vorname && r.title.startsWith(`${vorname} – `) ? r.title.slice(vorname.length + 3) : r.title, aufgaben: repo.listTasks(r.id).length, seiten: info.seiten.length };
}

/**
 * Ein PDF-Heft in der laufenden Einheit ans Tablet: eine Zuweisung in dieser Einheit, als Heft zum Schreiben. Biko (wenn er
 * führt) wartet dann, bis es abgegeben ist, und liest das Ergebnis wie bei jeder Übung.
 */
export function sendePdfHeft(unitId: number, worksheetId: number): { assignmentId: number } | { fehler: string } {
  const unit = getUnit(unitId);
  if (!unit || unit.status !== "gestartet") return { fehler: "Die Einheit läuft nicht mehr." };
  const w = repo.getWorksheet(worksheetId);
  if (!w || !pdfHeftInfo(w.settings) || w.student_id !== unit.student_id) return { fehler: "Dieses Heft gehört zu einem anderen Schüler." };
  const geht = pdfHeftGeht(unit);
  if (!geht.ok) return { fehler: geht.grund };
  const assignmentId = repo.assignWorksheet(w.id, unit.student_id, "", unit.id);
  alsHeft(assignmentId);
  touchUnit(unit.id);
  zeigeUebung(getUnit(unit.id) ?? unit, assignmentId, { heft: true });
  return { assignmentId };
}

export type PdfHeftZeile = { worksheetId: number; titel: string; erstellt: string; aufgaben: number; seiten: number; gesendetIn: number[] };

/** Die PDF-Hefte eines Schülers, neueste zuerst: zum Wiederfinden und, in der Einheit, zum Senden. */
export function listePdfHefte(studentId: number, max = 8): PdfHeftZeile[] {
  const rows = db()
    .prepare(`SELECT id, title, settings, created_at FROM worksheets WHERE student_id = ? AND archived_at IS NULL AND settings LIKE '%"pdfHeft"%' ORDER BY id DESC LIMIT ?`)
    .all(studentId, max) as { id: number; title: string; settings: string; created_at: string }[];
  const vorname = repo.getStudent(studentId)?.name.split(" ")[0] ?? "";
  return rows.flatMap((r) => {
    const info = pdfHeftInfo(r.settings);
    if (!info) return [];
    const einheiten = db().prepare("SELECT DISTINCT unit_id FROM assignments WHERE worksheet_id = ? AND unit_id IS NOT NULL ORDER BY id").pluck().all(r.id) as number[];
    return [{ worksheetId: r.id, titel: vorname && r.title.startsWith(`${vorname} – `) ? r.title.slice(vorname.length + 3) : r.title, erstellt: r.created_at, aufgaben: repo.listTasks(r.id).length, seiten: info.seiten.length, gesendetIn: einheiten }];
  });
}
