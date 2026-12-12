/**
 * Regeln für components/NeueVersion.tsx (ohne Browser, damit sie testbar sind).
 */
export type Bereich = "schueler" | "lehrer";

/**
 * Darf die Seite von selbst neu laden, nachdem eine neue Version da ist? Nur bei Schülern (Tablet, Schüler-App,
 * Laptop), nur wenn niemand schreibt und `leerlaufGrenzeMs` lang niemand getippt hat. Lehrer laden selbst oder
 * beim Zurückkommen zum Tab.
 */
export function sollSelbstNeuLaden(z: { bereich: Bereich; leerlaufMs: number; schreibt: boolean }, leerlaufGrenzeMs = 30_000): boolean {
  return z.bereich === "schueler" && !z.schreibt && z.leerlaufMs >= leerlaufGrenzeMs;
}

/** Ist dieser Fehler ein Klick auf eine Server Action, die der Server nach einem Update nicht mehr kennt? */
export function istVeralteteAktion(grund: unknown): boolean {
  const text = grund instanceof Error ? grund.message : typeof grund === "string" ? grund : "";
  return /failed-to-find-server-action|Server Action ".*" was not found on the server/i.test(text);
}

/** Fensterereignis: eine Abfrage im Hintergrund hat bemerkt, dass die Seite veraltet ist (components/NeueVersion.tsx hört zu). */
export const VERALTET_EREIGNIS = "dreamstudy-veraltet";

/**
 * Für Abfragen, die von selbst alle paar Sekunden laufen (Live-Duell am Tablet): Kennt der Server die Aktion nach
 * einem Update nicht mehr, sagt das die Abfrage der Seite einmal und hört auf (`true`). Am 12.12.2026 fragte ein
 * Tablet sonst zehn Minuten lang alle 3 Sekunden ins Leere, weil das Kind gerade schrieb und die Seite darum
 * noch nicht neu laden durfte. Ein Hinweis „Seite veraltet“ gehört zu einem Klick, nicht zu einer stillen Abfrage.
 */
export function meldeVeraltet(grund: unknown): boolean {
  if (!istVeralteteAktion(grund)) return false;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(VERALTET_EREIGNIS));
  return true;
}

/**
 * Schreibt gerade jemand? Ja, wenn ein Feld mit Inhalt den Fokus hat oder die letzte Eingabe keine Minute her ist.
 * Ein leeres Feld mit Fokus zählt nicht: das Antwortfeld einer Aufgabe hat ihn von selbst, und beim Neuladen geht
 * dort nichts verloren. Vorher blieb ein Tablet mit so einem Feld nach einem Update beliebig lange auf der alten Seite.
 */
export function schreibtJemand(z: { feld: boolean; leer: boolean; seitEingabeMs: number }, grenzeMs = 60_000): boolean {
  return (z.feld && !z.leer) || z.seitEingabeMs < grenzeMs;
}
