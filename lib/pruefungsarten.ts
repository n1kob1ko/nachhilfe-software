/** The kinds of a Schularbeit entry, in the order of the form (components/ExamForm.tsx, lib/stoffzettel.ts). */
export const PRUEFUNGSARTEN = ["Schularbeit", "Test", "Vokabeltest", "Mündliche Prüfung", "Referat", "Sonstige Prüfung", "Mitarbeit", "Zeugnis"] as const;

/** Die Art einer Prüfung mit Artikel im Akkusativ: „für den Test“, „für die Schularbeit“, „für das Referat“. */
export function fuerPruefung(kind: string | null | undefined): string {
  const k = (kind ?? "").trim() || "Test";
  if (/test$/i.test(k)) return `den ${k}`;
  if (/^(Referat|Zeugnis)$/i.test(k)) return `das ${k}`;
  return `die ${k}`;
}
