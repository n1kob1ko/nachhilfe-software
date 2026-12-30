/**
 * Was ein PDF-Heft an seiner Übung trägt (`worksheets.settings.pdfHeft`) und wo seine Seitenbilder liegen: ohne schwere Importe,
 * damit lib/heft.ts es lesen kann. Das Erstellen steht in lib/pdf-heft.ts.
 */
import path from "node:path";
import { MAX_SEITEN } from "./blatt-regeln";
import { json } from "./db";
import { uploadsDir } from "./materials";

/** So viele Seiten bekommt der Schüler höchstens (wie jedes Heft, lib/blatt-regeln.ts). */
export const PDF_HEFT_MAX_SEITEN = MAX_SEITEN;
/** So breit wird eine Seite gerendert (225 dpi bei A4): auch gezoomt am Tablet scharf. Ältere Hefte haben 1240 (150 dpi). */
export const SEITE_PX = 1860;
/** Breite einer Heftseite in Heft-Einheiten (wie lib/heft.ts HEFT_BREITE). */
const HEFT_BREITE = 1000;
/** So lange (Tage) wartet ein hochgeladenes PDF-Heft darauf, im Unterricht gesendet zu werden; älteres holt Biko nicht mehr von selbst. */
export const PDF_HEFT_FRISCH_TAGE = 7;

/**
 * `seiten`: je Seite des Hefts Breite und Höhe des Bildes in Pixeln; `loesungAb`: ab dieser Seite (1 = erste) die Lösungen;
 * `schluessel`: der Notenschlüssel vom Blatt, ab wie vielen Punkten es Sehr gut, Gut, Befriedigend und Genügend gibt.
 */
export type PdfHeftInfo = {
  sha: string;
  datei: number;
  loesung: number | null;
  seiten: { b: number; h: number }[];
  loesungAb: number | null;
  quelle: "text" | "ki" | "seiten";
  schluessel?: [number, number, number, number];
  /** die Prüfung (Schularbeit, Test), zu der das Heft gehört: dort steht sein Ergebnis */
  testId?: number;
};

export function pdfHeftInfo(settings: string | null | undefined): PdfHeftInfo | null {
  const p = json<{ pdfHeft?: PdfHeftInfo }>(settings ?? "", {}).pdfHeft;
  if (!p || typeof p.sha !== "string" || !/^[0-9a-f]{64}$/.test(p.sha) || !Array.isArray(p.seiten) || !p.seiten.length) return null;
  return p;
}

/** Wie hoch eine Seite im Heft ist, in Heft-Einheiten (1000 breit). */
export const seitenHoehe = (s: { b: number; h: number }) => Math.round((s.h * HEFT_BREITE) / Math.max(1, s.b));

/** Die Datei einer Seite (0 = erste). Nur über die Route des Hefts ausgeliefert. */
export const seitenDatei = (sha: string, i: number) => path.join(/*turbopackIgnore: true*/ uploadsDir(), `pdfheft-${sha}-${i + 1}.png`);

/** Breite und Höhe eines PNG aus seinem Kopf. */
export function pngGroesse(b: Buffer): { b: number; h: number } | null {
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47 || b.subarray(12, 16).toString("latin1") !== "IHDR") return null;
  return { b: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

/** Eine Seite (0 = erste) für die Lehrkraft (app/material/pdf-heft/[id]/seite/[n]): Vorschau der Übung und Ausdruck. */
export const lehrerSeitenUrl = (worksheetId: number, i: number) => `/material/pdf-heft/${worksheetId}/seite/${i + 1}`;
