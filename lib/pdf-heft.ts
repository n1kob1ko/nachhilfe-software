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
import { leseProbeAngabe, leseProbeLoesung, ordneAufgabenFaehigkeitenZu } from "./ai";
import { faehigkeitenFuer } from "./blatt-einlesen";
import { db, json } from "./db";
import { alsHeft, pruefeHeft } from "./heft";
import { matchSkills } from "./lehrplan";
import { activeLaptop } from "./laptop";
import { getMaterial, hatDatei, materialFile, MAX_UPLOAD_BYTES, saveUpload, sniffType, uploadsDir } from "./materials";
import { PDF_HEFT_FRISCH_TAGE, PDF_HEFT_MAX_SEITEN, pdfHeftInfo, pngGroesse, SEITE_PX, seitenDatei, type PdfHeftInfo } from "./pdf-heft-info";
import { liesPdfText } from "./pdf-text";
import { papierTor } from "./papier-einheit";
import {
  aufgabenText,
  eindeutigeFaehigkeit,
  liesLoesungMitNummern,
  liesPunkteSchluessel,
  liesTextMitNummern,
  nachNummer,
  nummerText,
  nummerVon,
  ohneProbeWort,
  zeilenAusLesung,
  type AngabeGelesen,
  type LoesungGelesen,
  type ProbeZeile,
} from "./probe-extern-regeln";
import { faehigkeitenZurProbe, probeTor } from "./probe-extern";
import { ergebnis } from "./probeschularbeit";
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
function seitenAufgaben(n: number): PdfAufgabe[] {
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
    lage: { seite: i, y: 0.02 },
  }));
}

/** Eine Teilaufgabe des PDF-Hefts: wie in der eigenen Probeschularbeit, dazu wo sie auf welcher Seite beginnt (für die Korrektur). */
export type PdfAufgabe = ProbeZeile & { lage: { seite: number; y: number } | null };

/** Eine Zeile des Texts mit ihrer Seite (0 = erste) und wie weit unten sie steht (0–1, oder null). */
type TextZeile = { text: string; seite: number; y: number | null };

/**
 * Wo jede Teilaufgabe beginnt: der Reihe nach im Text die Zeile mit ihrer Nummer („2.)“, „Aufgabe 2“, „3.) a)“), dann die mit
 * ihrem Buchstaben („b)“). Was nicht zu finden ist, hat keine Lage (dann steht die Korrektur nur in der Liste, nicht auf der Seite).
 */
export function lagenDerAufgaben(zeilen: Pick<ProbeZeile, "aufgabe" | "teil">[], text: TextZeile[]): ({ seite: number; y: number } | null)[] {
  let ab = 0;
  let aufgabeZeile = -1;
  let letzte = "";
  return zeilen.map((z) => {
    const nr = z.aufgabe.replace(/[^0-9]/g, "");
    if (!nr) return null;
    if (z.aufgabe !== letzte) {
      letzte = z.aufgabe;
      const kopf = new RegExp(`^(?:(?:aufgabe|aufg\\.|beispiel|bsp\\.?|nr\\.)\\s*${nr}\\s*(?:[.:)]|\\s+(?=\\p{L}))|${nr}\\s*(?:\\.\\s*\\)|[.)]\\s|[.)]$|[a-h]\\)|\\.\\s*[a-h]\\)))`, "iu");
      const i = text.findIndex((t, k) => k >= ab && kopf.test(t.text.trim()));
      aufgabeZeile = i;
      if (i < 0) return null;
      ab = i;
    }
    if (aufgabeZeile < 0) return null;
    let k = aufgabeZeile;
    if (z.teil) {
      const teil = new RegExp(`(?:^|\\)\\s*|\\.\\s*)\\(?${z.teil}\\)`, "i");
      const j = text.findIndex((t, n) => n >= ab && (n === aufgabeZeile ? teil.test(t.text.trim().slice(0, 12)) : new RegExp(`^\\(?${z.teil}\\)`, "i").test(t.text.trim())));
      if (j < 0) return null;
      k = j;
      ab = j;
    }
    const t = text[k];
    return t.y == null ? null : { seite: t.seite, y: t.y };
  });
}

/**
 * Ob die aus dem Text gelesenen Aufgaben falsch aussehen (Lukas, 28.12.2026: drei „Aufgaben“ statt zwölf): eine Teilaufgabe, in der
 * weitere Nummern stecken, deutlich weniger Aufgaben als Nummern im Text oder in der Punktetabelle, oder ein sehr langer Text. Dann
 * liest die KI die Aufgaben (wenn sie darf). Sonst null; der Grund ist ein Satz für die Lehrkraft.
 */
export function aufgabenVerdaechtig(zeilen: Pick<ProbeZeile, "aufgabe" | "text" | "einleitung">[], text: string[], tabelle: Map<number, number> | null): string | null {
  const nummern = new Set(zeilen.map((z) => z.aufgabe).filter(Boolean));
  const imText = new Set(text.map((t) => /^(\d{1,2})\s*(?:\.\s*\)|[.)])\s*\S/.exec(t.trim())?.[1]).filter((x): x is string => Boolean(x)).map(Number).filter((n) => n <= 40));
  const reihe = [...imText].filter((n) => imText.has(n - 1) || n === 1).length;
  if (zeilen.some((z) => (`${z.einleitung} ${z.text}`.match(/(?:^|\s)\d{1,2}\s*\.?\s*\)\s/g)?.length ?? 0) >= 2)) return "In einer Aufgabe stecken weitere Nummern.";
  if (tabelle && nummern.size < tabelle.size) return `Auf dem Deckblatt stehen ${tabelle.size} Aufgaben, erkannt wurden ${nummern.size}.`;
  if (reihe >= 3 && nummern.size < reihe * 0.6) return `Im Text stehen ${reihe} Nummern, erkannt wurden ${nummern.size} Aufgaben.`;
  if (zeilen.some((z) => z.text.length + z.einleitung.length > 1500)) return "Eine Aufgabe ist ungewöhnlich lang.";
  return null;
}

/** Was aus einem PDF für das Heft gelesen wird: die Aufgaben, woher, der Notenschlüssel vom Blatt, Hinweise für die Lehrkraft. */
type Gelesen = { zeilen: PdfAufgabe[]; quelle: PdfHeftInfo["quelle"]; schluessel: [number, number, number, number] | null; hinweise: string[] };

/**
 * Die Aufgaben eines PDF-Hefts lesen: zuerst der Text des PDFs (ohne KI); sieht das falsch aus oder will es die Lehrkraft
 * (`ki`), liest die KI die Angabe; geht beides nicht, ist jede Seite eine Aufgabe. Dazu die Lösungen (Lösungsteil oder zweites
 * PDF), die Punkte (auch aus der Tabelle des Deckblatts), der Notenschlüssel des Blatts, wo jede Aufgabe auf der Seite steht und
 * eine Fähigkeit je Aufgabe (nur aus der Liste des Schülers bzw. der Prüfung; nie geraten).
 */
async function liesAufgaben(o: {
  student: repo.Student;
  fach: string;
  pdf: Buffer;
  loesung: Buffer | null;
  seitenZeilen: string[][] | null;
  seitenLagen: (number | null)[][] | null;
  seiten: number;
  loesungAb: number | null;
  test: repo.TestResult | null;
  meta: { teacherId: number; studentId: number; unitId?: number; trigger: string };
  ki?: boolean;
}): Promise<Gelesen> {
  const hinweise: string[] = [];
  const tor = probeTor(o.student.id);
  const skills = o.test ? faehigkeitenZurProbe(o.student, o.test) : faehigkeitenFuer(o.student, o.fach);
  const erlaubt = new Set(skills.map((x) => x.id));

  // the text, page by page, with how far down each line stands
  const text: TextZeile[] = o.seitenZeilen ? o.seitenZeilen.slice(0, o.seiten).flatMap((s, i) => [...s.map((t, k) => ({ text: t, seite: i, y: o.seitenLagen?.[i]?.[k] ?? null })), { text: "", seite: i, y: null }]) : [];
  const zeilenText = text.map((t) => t.text);

  let angabe: AngabeGelesen | null = null;
  let tabelle: Map<number, number> | null = null;
  let quelle: PdfHeftInfo["quelle"] = "seiten";
  if (o.seitenZeilen) {
    const a = liesTextMitNummern(zeilenText);
    tabelle = a.tabelle;
    if (a.aufgaben.length) {
      angabe = a;
      quelle = "text";
    }
  }
  const verdacht = angabe ? aufgabenVerdaechtig(zeilenAusLesung(angabe, null).zeilen, zeilenText, tabelle) : null;
  // the KI reads the Angabe when the text had no numbered tasks, when they look wrong, or when the teacher asks for it
  if ((!angabe || verdacht || o.ki) && tor.erlaubt) {
    try {
      const g = await leseProbeAngabe([{ mime: "application/pdf", base64: o.pdf.toString("base64") }], { fach: o.fach, skills }, o.meta);
      const kiZeilen = g?.aufgaben.length ? zeilenAusLesung(g, null, { erlaubt }).zeilen : [];
      const textZeilen = angabe ? zeilenAusLesung(angabe, null).zeilen : [];
      if (g && kiZeilen.length && (o.ki || !angabe || kiZeilen.length >= textZeilen.length)) {
        angabe = g;
        quelle = "ki";
      }
    } catch {
      // the text stays
    }
  }
  if (verdacht && quelle === "text") hinweise.push(`Die Aufgaben ließen sich nicht sicher erkennen (${verdacht.replace(/\.$/, "")}). Bitte unter „Aufgaben ansehen“ prüfen.`);

  // the solutions: the PDF's own solution pages or the second PDF (text), else the KI
  const bekannt = angabe ? new Set(angabe.aufgaben.map((x) => Number(nummerVon(x.nr)?.aufgabe ?? x.nr))) : undefined;
  let loesung: LoesungGelesen | null = null;
  if (o.loesungAb && o.seitenZeilen) {
    const l = liesLoesungMitNummern(o.seitenZeilen.slice(o.loesungAb - 1).flatMap((x) => [...x, ""]), bekannt);
    if (l.loesungen.length) loesung = l;
  }
  let loesungText = false;
  if (o.loesung) {
    try {
      const g = liesPdfText(o.loesung);
      loesungText = true;
      const l = liesLoesungMitNummern(g.zeilen, bekannt);
      if (l.loesungen.length) loesung = l;
    } catch {
      loesungText = false;
    }
  }
  if (o.loesung && !loesung && angabe && tor.erlaubt && !loesungText) {
    try {
      const nummern = nachNummer(zeilenAusLesung(angabe, null).zeilen).map(nummerText);
      const g = await leseProbeLoesung([{ mime: "application/pdf", base64: o.loesung.toString("base64") }], { fach: o.fach, nummern: [...new Set(nummern)] }, o.meta);
      if (g?.loesungen.length) loesung = g;
    } catch {
      loesung = null;
    }
  }
  let zeilen: PdfAufgabe[] = [];
  if (angabe) {
    const v = nachNummer(zeilenAusLesung(angabe, loesung, { erlaubt }).zeilen);
    const lagen = lagenDerAufgaben(v, text);
    zeilen = v.map((z, i) => ({ ...z, lage: lagen[i] }));
  }
  if (!zeilen.length) {
    zeilen = seitenAufgaben(o.seiten);
    quelle = "seiten";
    hinweise.push(tor.erlaubt ? "Im PDF waren keine nummerierten Aufgaben zu finden: jede Seite zählt als eine Aufgabe." : "Ohne KI waren keine Aufgaben zu lesen: jede Seite zählt als eine Aufgabe.");
  }
  if ((o.loesung || o.loesungAb) && !zeilen.some((z) => z.loesung.trim())) hinweise.push("Die Lösungen ließen sich keiner Aufgabe zuordnen: die KI bewertet ohne sie.");

  // a skill per task, so mistakes count in the Lernstand: from the KI's reading, else one small KI call, else only a clear word match
  if (quelle !== "seiten" && zeilen.some((z) => !z.skillId) && skills.length) {
    let ki: Map<string, string> | null = null;
    if (tor.erlaubt) {
      try {
        const g = await ordneAufgabenFaehigkeitenZu(
          zeilen.filter((z) => !z.skillId).map((z) => ({ nr: nummerText(z), text: [z.einleitung, z.text].filter(Boolean).join(" ") })),
          { fach: o.fach, skills },
          o.meta,
        );
        ki = new Map((g?.zuordnung ?? []).flatMap((x) => (x.faehigkeit && erlaubt.has(x.faehigkeit) ? [[x.nr.replace(/\s+/g, "").toLowerCase(), x.faehigkeit] as [string, string]] : [])));
      } catch {
        ki = null;
      }
    }
    const eigene = new Set(o.test ? o.test.skill_ids.filter((id) => erlaubt.has(id)) : erlaubt);
    zeilen = zeilen.map((z) => {
      if (z.skillId) return z;
      const id = ki?.get(nummerText(z).toLowerCase()) ?? eindeutigeFaehigkeit(matchSkills(`${z.einleitung} ${z.text}`, o.fach, { student: o.student, limit: 8 }).map((m) => ({ id: m.skill.id, score: m.score, via: m.via })), eigene);
      return id ? { ...z, skillId: id, skillVorschlag: true } : z;
    });
  }
  const schluessel = o.seitenZeilen ? liesPunkteSchluessel(o.seitenZeilen.slice(0, o.seiten).flat()) : null;
  return { zeilen, quelle, schluessel, hinweise };
}

export type PdfHeftErgebnis = {
  worksheetId: number;
  titel: string;
  aufgaben: number;
  seiten: number;
  quelle: PdfHeftInfo["quelle"];
  mitLoesung: boolean;
  hinweise: string[];
  /** die erkannten Teilaufgaben, zum Prüfen gleich nach dem Hochladen */
  liste: PdfAufgabeKurz[];
  /** Summe der Punkte, wenn jede Teilaufgabe welche hat */
  punkte: number | null;
  /** der Notenschlüssel vom Blatt (ab wie vielen Punkten Sehr gut … Genügend), sonst null */
  schluessel: [number, number, number, number] | null;
};

/** Eine Teilaufgabe, wie die Lehrkraft sie nach dem Hochladen sieht. */
export type PdfAufgabeKurz = { nr: string; text: string; punkte: number | null; loesung: boolean; faehigkeit: string | null; aufSeite: boolean };

const kurz = (zeilen: PdfAufgabe[]): PdfAufgabeKurz[] =>
  zeilen.map((z) => ({ nr: z.text.startsWith("Seite ") && !z.teil ? `Seite ${z.aufgabe}` : nummerText(z), text: [z.einleitung, z.text].filter(Boolean).join(" ").replace(/\s+/g, " ").slice(0, 140), punkte: z.punkte, loesung: Boolean(z.loesung.trim()), faehigkeit: z.skillId ? (repo.getSkill(z.skillId)?.name ?? null) : null, aufSeite: Boolean(z.lage) }));

/** Die Aufgaben als Entwürfe der Übung (eine freie Aufgabe je Teilaufgabe, die Nummer wie auf dem Blatt, die Lage auf der Seite). */
function entwuerfe(zeilen: PdfAufgabe[], quelle: PdfHeftInfo["quelle"], dateiName: string): TaskDraft[] {
  return zeilen.map((z) => ({
    type: "free",
    skillId: z.skillId,
    skillIds: z.skillId ? [z.skillId] : [],
    category: null,
    difficulty: "mittel",
    prompt: quelle === "seiten" ? z.text : aufgabenText(z),
    data: { lines: 4, nummer: quelle === "seiten" ? `Seite ${z.aufgabe}` : nummerText(z), ...(z.lage ? { lage: z.lage } : {}) },
    answer: { sample: z.loesung, criteria: [] },
    solution: z.loesung,
    hints: [],
    errorMap: [],
    sourceType: "eigen",
    quelle: `eigenes Blatt (${dateiName.slice(0, 80)})`,
  }));
}

/** Die Prüfung, zu der das Heft gehört: nur eine dieses Schülers. */
function pruefungDes(studentId: number, testId: number | null | undefined): repo.TestResult | null {
  if (!testId) return null;
  const t = repo.getTest(testId);
  return t && t.student_id === studentId ? t : null;
}

/**
 * Aus einem PDF ein Heft für einen Schüler: Seiten als Bilder, Aufgaben aus dem Text (sonst KI, sonst je Seite eine), die Lösungen
 * aus dem Lösungsteil oder dem zweiten PDF. Speichert erst, wenn alles geklappt hat. Wirft `PdfHeftFehler` mit einem Satz.
 * `testId`: die Prüfung (Schularbeit, Test), zu der das Heft gehört; ihr Ergebnis steht dann bei ihr.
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
  testId?: number | null;
}): Promise<PdfHeftErgebnis> {
  const student = repo.getStudent(o.studentId);
  if (!student) throw new PdfHeftFehler("Diesen Schüler gibt es nicht.");
  const fach = o.fach.trim().slice(0, 60);
  if (!fach) throw new PdfHeftFehler("Bitte das Fach wählen.");
  const test = pruefungDes(student.id, o.testId);
  if (o.testId && !test) throw new PdfHeftFehler("Diese Prüfung gehört zu einem anderen Schüler.");
  for (const d of [o.datei, o.loesung].filter((x): x is { name: string; data: Buffer } => Boolean(x))) {
    if (!d.data.length) throw new PdfHeftFehler("Die Datei ist leer.");
    if (d.data.length > MAX_UPLOAD_BYTES) throw new PdfHeftFehler(`Das PDF ist zu groß (höchstens ${MAX_UPLOAD_BYTES / 1024 / 1024} MB).`);
    if (sniffType(d.data)?.mime !== "application/pdf") throw new PdfHeftFehler("Bitte ein PDF wählen (Fotos gehen über „Gelöstes Blatt einlesen“).");
  }

  // der Text des PDFs, Seite für Seite (ein Scan hat keinen)
  let seitenZeilen: string[][] | null = null;
  let seitenLagen: (number | null)[][] | null = null;
  let pdfTitel = "";
  try {
    const g = liesPdfText(o.datei.data);
    seitenZeilen = g.seitenZeilen ?? null;
    seitenLagen = g.seitenLagen ?? null;
    // die Kopfzeile einer Punktetabelle („Aufgabe 1 2 3 …“) ist kein Titel
    pdfTitel = /^(aufgabe|aufg\.|beispiel|nr\.?)(\s+\d{1,2}){2,}/i.test(g.titel.trim()) ? "" : g.titel;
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
  const hinweise: string[] = [];
  if (!seitenZeilen && bilder.length >= PDF_HEFT_MAX_SEITEN) hinweise.push(`Nur die ersten ${PDF_HEFT_MAX_SEITEN} Seiten kommen ins Heft.`);
  if (seitenZeilen && !loesungAb && seitenZeilen.length > PDF_HEFT_MAX_SEITEN) hinweise.push(`Nur die ersten ${PDF_HEFT_MAX_SEITEN} Seiten kommen ins Heft.`);
  if (loesungAb) hinweise.push(`Ab Seite ${loesungAb} stehen die Lösungen: sie bleiben bei dir und gelten beim Prüfen, am Tablet sind nur Seite 1${bilder.length > 1 ? `–${bilder.length}` : ""}.`);

  const g = await liesAufgaben({
    student,
    fach,
    pdf: o.datei.data,
    loesung: o.loesung?.data ?? null,
    seitenZeilen,
    seitenLagen,
    seiten: bilder.length,
    loesungAb,
    test,
    meta: { teacherId: o.teacherId, studentId: student.id, unitId: o.unitId ?? undefined, trigger: "pdf-heft" },
  });
  hinweise.push(...g.hinweise);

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

  const info: PdfHeftInfo = {
    sha,
    datei,
    loesung: loesungId,
    seiten: bilder.map(({ b, h }) => ({ b, h })),
    loesungAb,
    quelle: g.quelle,
    ...(g.schluessel ? { schluessel: g.schluessel } : {}),
    ...(test ? { testId: test.id } : {}),
  };
  const first = student.name.split(" ")[0];
  const skillIds = [...new Set(g.zeilen.map((z) => z.skillId).filter((x): x is string => Boolean(x)))];
  const worksheetId = db().transaction(() => {
    const id = repo.createWorksheet(
      {
        title: `${first} – ${titel}`.slice(0, 120),
        subject: fach,
        grade: student.grade,
        school_type: student.school_type,
        klasse: student.klasse,
        topic: [...new Set(skillIds.map((x) => repo.getSkill(x)?.area ?? "").filter(Boolean))].join(", ").slice(0, 200),
        difficulty: "gemischt",
        task_type: "free",
        kind: "uebung",
        source: "manuell",
        skill_ids: skillIds,
        student_id: student.id,
        teacher_id: o.teacherId,
        status: "freigegeben",
        settings: JSON.stringify({ pdfHeft: info }),
      },
      entwuerfe(g.zeilen, g.quelle, o.datei.name),
    );
    const tasks = repo.listTasks(id);
    tasks.forEach((t, i) => db().prepare("UPDATE tasks SET points = ? WHERE id = ?").run(g.zeilen[i].punkte, t.id));
    return id;
  })();
  return ergebnisVon(worksheetId, titel, g, bilder.length, hinweise);
}

function ergebnisVon(worksheetId: number, titel: string, g: Gelesen, seiten: number, hinweise: string[]): PdfHeftErgebnis {
  const punkte = g.zeilen.length && g.zeilen.every((z) => z.punkte != null) ? g.zeilen.reduce((x, z) => x + (z.punkte ?? 0), 0) : null;
  return { worksheetId, titel, aufgaben: g.zeilen.length, seiten, quelle: g.quelle, mitLoesung: g.zeilen.some((z) => z.loesung.trim()), hinweise, liste: kurz(g.zeilen), punkte, schluessel: g.schluessel };
}

/** Die erkannten Teilaufgaben eines PDF-Hefts, wie gespeichert (für „Aufgaben ansehen“). */
export function aufgabenDesPdfHefts(worksheetId: number): PdfAufgabeKurz[] {
  return repo.listTasks(worksheetId).map((t) => {
    const p = db().prepare("SELECT points FROM tasks WHERE id = ?").pluck().get(t.id) as number | null;
    return {
      nr: t.data.nummer ?? "",
      text: t.prompt.replace(/\s+/g, " ").slice(0, 140),
      punkte: p,
      loesung: Boolean((t.solution ?? "").trim()),
      faehigkeit: t.skillId ? (repo.getSkill(t.skillId)?.name ?? null) : null,
      aufSeite: Boolean(t.data.lage),
    };
  });
}

/**
 * „Aufgaben neu lesen“: dasselbe PDF (beim Schüler gespeichert) noch einmal in Aufgaben zerlegen, mit der KI, wenn sie darf
 * (`ki`), sonst aus dem Text. Die Aufgaben der Übung werden ersetzt. Wurde das Heft schon abgegeben, wird es danach gegen die neuen
 * Aufgaben neu geprüft: die bisherigen Antworten dieses Hefts fallen dabei weg (sie gehörten zu den alten Aufgaben). Wirft
 * `PdfHeftFehler` mit einem Satz.
 */
export async function liesPdfHeftNeu(o: { worksheetId: number; teacherId: number; ki: boolean; testId?: number | null }): Promise<PdfHeftErgebnis & { neuGeprueft: number }> {
  const w = repo.getWorksheet(o.worksheetId);
  const info = w ? pdfHeftInfo(w.settings) : null;
  if (!w || !info || w.student_id == null) throw new PdfHeftFehler("Das ist kein PDF-Heft.");
  const student = repo.getStudent(w.student_id);
  if (!student) throw new PdfHeftFehler("Diesen Schüler gibt es nicht.");
  const lies = (id: number | null) => {
    const m = id ? getMaterial(id) : null;
    return m && hatDatei(m) ? fs.readFileSync(materialFile(m)) : null;
  };
  const pdf = lies(info.datei);
  if (!pdf) throw new PdfHeftFehler("Das PDF ist nicht mehr gespeichert. Bitte neu hochladen.");
  const test = pruefungDes(student.id, o.testId === undefined ? info.testId : o.testId);
  let seitenZeilen: string[][] | null = null;
  let seitenLagen: (number | null)[][] | null = null;
  try {
    const t = liesPdfText(pdf);
    seitenZeilen = t.seitenZeilen ?? null;
    seitenLagen = t.seitenLagen ?? null;
  } catch {
    seitenZeilen = null;
  }
  const g = await liesAufgaben({
    student,
    fach: w.subject,
    pdf,
    loesung: lies(info.loesung),
    seitenZeilen,
    seitenLagen,
    seiten: info.seiten.length,
    loesungAb: info.loesungAb,
    test,
    meta: { teacherId: o.teacherId, studentId: student.id, trigger: "pdf-heft" },
    ki: o.ki,
  });
  const datei = getMaterial(info.datei)?.file_name ?? "PDF";
  const { testId: _alt, ...ohneTest } = info;
  const neu: PdfHeftInfo = { ...ohneTest, quelle: g.quelle, ...(g.schluessel ? { schluessel: g.schluessel } : {}), ...(test ? { testId: test.id } : {}) };
  // die abgegebenen Hefte dieser Übung: sie werden gegen die neuen Aufgaben neu geprüft
  const hefte = db()
    .prepare("SELECT h.assignment_id FROM hefte h JOIN assignments a ON a.id = h.assignment_id WHERE a.worksheet_id = ? AND h.status IN ('geprueft', 'fehler', 'pruefen')")
    .pluck()
    .all(w.id) as number[];
  db().transaction(() => {
    const alt = repo.listTasks(w.id).map((t) => t.id);
    for (const a of hefte) {
      db().prepare("DELETE FROM papier_arbeiten WHERE assignment_id = ?").run(a);
      db().prepare("UPDATE assignments SET completed_at = NULL WHERE id = ?").run(a);
      db().prepare("UPDATE hefte SET status = 'pruefen', grund = '', papier_id = NULL, updated_at = datetime('now') WHERE assignment_id = ?").run(a);
    }
    db().prepare("UPDATE papier_lesungen SET uebernommen_at = COALESCE(uebernommen_at, datetime('now')) WHERE worksheet_id = ?").run(w.id);
    // die alten Aufgaben mit ihren Antworten gehen, die neuen kommen in der Reihenfolge des Blatts
    for (const id of alt) db().prepare("DELETE FROM tasks WHERE id = ?").run(id);
    for (const t of entwuerfe(g.zeilen, g.quelle, datei)) repo.addTask(w.id, t);
    repo.listTasks(w.id).forEach((t, i) => db().prepare("UPDATE tasks SET points = ? WHERE id = ?").run(g.zeilen[i].punkte, t.id));
    db()
      .prepare("UPDATE worksheets SET settings = ? WHERE id = ?")
      .run(JSON.stringify({ ...json<Record<string, unknown>>(w.settings ?? "", {}), pdfHeft: neu }), w.id);
  })();
  for (const a of hefte) await pruefeHeft(a);
  return { ...ergebnisVon(w.id, w.title, g, info.seiten.length, g.hinweise), neuGeprueft: hefte.length };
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
/**
 * Das Heft ans Tablet der laufenden Einheit. `test`: als Probe-Schularbeit (wie ein Test: leere Aufgaben zählen 0 Punkte, keine
 * Tipps, kein Verbessern); sonst als Übung.
 */
export function sendePdfHeft(unitId: number, worksheetId: number, o: { test?: boolean } = {}): { assignmentId: number } | { fehler: string } {
  const unit = getUnit(unitId);
  if (!unit || unit.status !== "gestartet") return { fehler: "Die Einheit läuft nicht mehr." };
  const w = repo.getWorksheet(worksheetId);
  if (!w || !pdfHeftInfo(w.settings) || w.student_id !== unit.student_id) return { fehler: "Dieses Heft gehört zu einem anderen Schüler." };
  const geht = pdfHeftGeht(unit);
  if (!geht.ok) return { fehler: geht.grund };
  const assignmentId = repo.assignWorksheet(w.id, unit.student_id, "", unit.id, o.test ? "test" : "normal");
  alsHeft(assignmentId);
  touchUnit(unit.id);
  zeigeUebung(getUnit(unit.id) ?? unit, assignmentId, { heft: true });
  return { assignmentId };
}

/** Ein PDF-Heft mit einer Prüfung des Schülers verknüpfen (oder mit null lösen). Wirft `PdfHeftFehler`. */
export function verknuepfePdfHeft(worksheetId: number, testId: number | null) {
  const w = repo.getWorksheet(worksheetId);
  const info = w ? pdfHeftInfo(w.settings) : null;
  if (!w || !info || w.student_id == null) throw new PdfHeftFehler("Das ist kein PDF-Heft.");
  const test = testId ? pruefungDes(w.student_id, testId) : null;
  if (testId && !test) throw new PdfHeftFehler("Diese Prüfung gehört zu einem anderen Schüler.");
  const { testId: _alt, ...rest } = info;
  const neu: PdfHeftInfo = { ...rest, ...(test ? { testId: test.id } : {}) };
  db().prepare("UPDATE worksheets SET settings = ? WHERE id = ?").run(JSON.stringify({ ...json<Record<string, unknown>>(w.settings ?? "", {}), pdfHeft: neu }), w.id);
}

/** Die PDF-Hefte, die zu dieser Prüfung gehören (`pdfHeft.testId`), mit dem Ergebnis des zuletzt gesendeten. */
export function pdfHefteZurPruefung(testId: number): { worksheetId: number; titel: string; assignmentId: number | null; ergebnis: ReturnType<typeof ergebnis> }[] {
  const rows = db().prepare(`SELECT id, title, settings, student_id FROM worksheets WHERE archived_at IS NULL AND settings LIKE '%"testId":${Math.trunc(testId)}%' ORDER BY id DESC`).all() as {
    id: number;
    title: string;
    settings: string;
    student_id: number | null;
  }[];
  return rows.flatMap((r) => {
    if (pdfHeftInfo(r.settings)?.testId !== testId) return [];
    const a = db().prepare("SELECT id FROM assignments WHERE worksheet_id = ? ORDER BY id DESC LIMIT 1").pluck().get(r.id) as number | undefined;
    const vorname = r.student_id ? (repo.getStudent(r.student_id)?.name.split(" ")[0] ?? "") : "";
    return [{ worksheetId: r.id, titel: vorname && r.title.startsWith(`${vorname} – `) ? r.title.slice(vorname.length + 3) : r.title, assignmentId: a ?? null, ergebnis: a ? ergebnis(a) : null }];
  });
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
