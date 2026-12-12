import type { Strich } from "./heft";

/**
 * Die Striche des Hefts als SVG, für die Schicht, die „Bildschirm von …“ der Lehrkraft zeigt (components/device/Heft.tsx
 * `SpiegelSchicht`). Nur Rechnen, keine Datenbank: so lässt es sich ohne Browser prüfen.
 */

const zahl = (n: number) => String(Math.round(n * 10) / 10);

/** Ein Strich als SVG-Pfad. Ein einzelner Punkt (zwei Zahlen) und kaputte Striche ergeben "" (Punkte sind Kreise). */
export function strichPfad(s: Strich): string {
  if (s.length < 4 || s.some((n) => !Number.isFinite(n))) return "";
  let d = `M${zahl(s[0])} ${zahl(s[1])}`;
  for (let i = 2; i + 1 < s.length; i += 2) d += `L${zahl(s[i])} ${zahl(s[i + 1])}`;
  return d;
}
