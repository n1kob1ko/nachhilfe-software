import { db } from "./db";

/** So lange darf das Schüler-Tablet einer laufenden Einheit stumm sein und gilt doch noch als „im Unterricht“. */
export const TABLET_AKTIV_MIN = 3;
/** Eine Einheit, die länger läuft, hält ein Update über das Tablet allein nicht mehr auf (vergessen, Tablet blieb an). */
export const TABLET_HOECHSTENS_H = 5;

/**
 * Läuft gerade Unterricht? Für das Warten vor einem Update (scripts/warte-auf-pause.mjs): ein Update startet den
 * Server neu, die Seiten sind dann gut eine Minute weg (502), und offene Tablets zeigen die alte Version.
 *
 * Unterricht = eine gestartete Einheit, in der in den letzten `aktivMin` Minuten etwas passiert ist. Eine vergessene
 * Einheit ohne Aktivität hält ein Update also nicht auf. Als „etwas passiert“ zählt (Sonntag 13.12.2026: das Update ging um
 * 13:22 mitten in zwei Einheiten live, weil der Schüler am Tablet Lernspiele spielte und den Lernzettel las):
 *
 * - jede Aktivität, die die Einheit selbst vermerkt (`units.last_activity_at`: Antworten, Heft, Text, Biko, Lehreraktionen);
 * - ein Schüler-Tablet des Lehrers der Einheit, das sich in den letzten TABLET_AKTIV_MIN Minuten gemeldet hat (es hält eine
 *   Verbindung offen, solange es eine Seite zeigt: Spiele, Lernzettel, Warten), solange die Einheit nicht länger als
 *   TABLET_HOECHSTENS_H Stunden läuft;
 * - eine Lernspiel- oder Vokabelrunde des Schülers in den letzten `aktivMin` Minuten (am Tablet oder in der Schüler-App).
 */
export function unterrichtLaeuft(jetzt = Date.now(), aktivMin = 20): boolean {
  const seit = new Date(jetzt - aktivMin * 60_000).toISOString();
  const seitSql = seit.slice(0, 19).replace("T", " ");
  const tabletSeit = new Date(jetzt - TABLET_AKTIV_MIN * 60_000).toISOString();
  const startNach = new Date(jetzt - TABLET_HOECHSTENS_H * 3_600_000).toISOString();
  const r = db()
    .prepare(
      `SELECT COUNT(*) AS n FROM units u WHERE u.status = 'gestartet' AND (
         u.last_activity_at >= @seit
         OR (u.started_at >= @startNach AND EXISTS (SELECT 1 FROM student_devices d WHERE d.teacher_id = u.teacher_id AND d.revoked_at IS NULL AND d.last_seen_at >= @tabletSeit))
         OR EXISTS (SELECT 1 FROM spielrunden s WHERE s.student_id = u.student_id AND (s.created_at >= @seitSql OR s.beendet_at >= @seitSql))
         OR EXISTS (SELECT 1 FROM vokabelrunden v WHERE v.student_id = u.student_id AND (v.created_at >= @seitSql OR v.beendet_at >= @seitSql))
       )`,
    )
    .get({ seit, seitSql, tabletSeit, startNach }) as { n: number };
  return r.n > 0;
}
