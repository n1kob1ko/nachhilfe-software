import type { Strich } from "./heft";

/**
 * Das Heft als Bild aus den gespeicherten Strichen, für die Lehrkraft, während noch geschrieben wird
 * (components/einheit/HeftLive.tsx). Nur Rechnen, keine Datenbank: so lässt es sich ohne Browser prüfen.
 */

/** Stiftbreite und Raster wie am Tablet (components/device/Heft.tsx), damit das Bild aussieht wie das Heft. */
export const BILD_STIFT = 2.8;
export const BILD_KAESTCHEN = 25;
export const BILD_LINIE = 48;
const RAND = 30;
const MIN_HOEHE = 90;

const zahl = (n: number) => String(Math.round(n * 10) / 10);

/** Ein Strich als SVG-Pfad. Ein einzelner Punkt (zwei Zahlen) und kaputte Striche ergeben "" (Punkte zeichnet `bildPunkte`). */
export function strichPfad(s: Strich): string {
  if (s.length < 4 || s.some((n) => !Number.isFinite(n))) return "";
  let d = `M${zahl(s[0])} ${zahl(s[1])}`;
  for (let i = 2; i + 1 < s.length; i += 2) d += `L${zahl(s[i])} ${zahl(s[i + 1])}`;
  return d;
}

/** Alle Striche eines Feldes als ein Pfad (ein Element statt hunderter: die Seite lädt sich alle paar Sekunden neu). */
export function bildPfad(striche: Strich[]): string {
  return striche.map(strichPfad).filter(Boolean).join("");
}

/** Die einzelnen Punkte (ein Tipp mit dem Stift, z. B. ein Komma oder ein i-Punkt). */
export function bildPunkte(striche: Strich[]): { x: number; y: number }[] {
  return striche.filter((s) => s.length === 2 && s.every((n) => Number.isFinite(n))).map((s) => ({ x: s[0], y: s[1] }));
}

/**
 * So hoch, wie geschrieben wurde (mit etwas Rand), nicht so hoch wie das ganze Feld: sonst wäre viel leeres Papier zu sehen.
 * Nie höher als das Feld und nie niedriger als eine Zeile.
 */
export function bildHoehe(striche: Strich[], feldHoehe: number): number {
  let max = 0;
  for (const s of striche) for (let i = 1; i < s.length; i += 2) if (Number.isFinite(s[i]) && s[i] > max) max = s[i];
  const feld = Math.max(Number.isFinite(feldHoehe) ? feldHoehe : 0, MIN_HOEHE);
  return Math.max(MIN_HOEHE, Math.min(feld, Math.ceil(max) + RAND));
}
