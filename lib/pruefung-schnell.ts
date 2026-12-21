/**
 * Prüfungen schnell von „Heute“ aus (niko, 21.12.2026: „wie ich das eintrage, das ist einfach irgendwie schwer zu finden …
 * vielleicht am Dashboard, dass ich es dort direkt eintragen kann“). Bisher ging das nur im Profil des Schülers unter
 * Prüfungen › „Prüfung eintragen“, und nach dem Termin verschwand eine Prüfung ohne Note still aus allen Listen.
 *
 * - `pruefungSchnellEintragen`: eine Prüfung in einem Schritt, entweder „Kommt noch“ (Datum ab heute) oder „Schon
 *   geschrieben“ (Datum bis heute, Note und Punkte dürfen fehlen und kommen später). Der Stoff wird wie im Formular des
 *   Profils mit den sicheren Fähigkeiten verknüpft (lib/lehrplan.ts stoffVorschlag, nur `best`). Steht dieselbe Prüfung
 *   schon drin (Schüler, Fach, Art, Tag), entsteht keine zweite: ein Ergebnis kommt zur vorhandenen.
 * - `noteFehlt`: geplante Prüfungen der eigenen Schüler, deren Tag vorbei ist und die noch kein Ergebnis haben, die
 *   letzten NOTE_FEHLT_TAGE Tage, die jüngste zuerst. Auf Heute mit Note 1–5 zum Antippen, „Verschoben“ und „Fand nicht statt“.
 * - `schnellSchueler`: die Auswahl im Formular, die eigenen Schüler zuerst.
 *
 * „Eigene Schüler“ wie bei „Tests in den nächsten 14 Tagen“ (lib/testplan.ts): zugeteilt oder in den letzten 60 Tagen
 * unterrichtet; die Verwaltung ohne eigene Schüler sieht alle.
 */
import { db } from "./db";
import { alleFachNamen } from "./faecher";
import { splitTopics, stoffVorschlag, STOFF_THEMEN_MAX } from "./lehrplan";
import { tagAddieren, wienerDatum } from "./planung/zeit";
import { PRUEFUNGSARTEN } from "./pruefungsarten";
import * as repo from "./repo";
import { fachAus } from "./school";

/** So weit zurück fragt „Note fehlt“ nach einem Ergebnis; ältere Prüfungen stehen weiter im Profil. */
export const NOTE_FEHLT_TAGE = 60;
const EIGEN_TAGE = 60;

/** Die Schüler, die dieser Lehrer hat: zugeteilt oder in den letzten 60 Tagen unterrichtet. `alle` für die Verwaltung ohne eigene. */
export function eigeneSchueler(teacherId: number, now: Date = new Date()): { ids: Set<number>; alle: boolean } {
  const seit = new Date(now.getTime() - EIGEN_TAGE * 86_400_000).toISOString();
  const unterrichtet = new Set(
    (db().prepare("SELECT DISTINCT student_id FROM units WHERE teacher_id = ? AND started_at >= ? AND status <> 'abgebrochen'").all(teacherId, seit) as { student_id: number }[]).map((r) => r.student_id),
  );
  const ids = new Set(repo.listStudents().filter((s) => s.teacher_id === teacherId || unterrichtet.has(s.id)).map((s) => s.id));
  return { ids, alle: ids.size === 0 && Boolean(repo.getTeacher(teacherId)?.is_admin) };
}

export type SchnellSchueler = { id: number; name: string; faecher: string[]; eigen: boolean };

/** Alle Schüler fürs Formular: die eigenen zuerst, dann die anderen, je nach Name. */
export function schnellSchueler(teacherId: number, now: Date = new Date()): SchnellSchueler[] {
  const { ids, alle } = eigeneSchueler(teacherId, now);
  return repo
    .listStudents()
    .map((s) => ({ id: s.id, name: s.name, faecher: s.subjects, eigen: alle || ids.has(s.id) }))
    .sort((a, b) => Number(b.eigen) - Number(a.eigen) || a.name.localeCompare(b.name, "de"));
}

export type NoteFehlt = { id: number; studentId: number; name: string; kind: string; subject: string; title: string; date: string; tageHer: number };

/** Geplante Prüfungen der eigenen Schüler, deren Tag vorbei ist, ohne Note und ohne Punkte; die jüngste zuerst. */
export function noteFehlt(teacherId: number, now: Date = new Date()): NoteFehlt[] {
  const heute = wienerDatum(now);
  const { ids, alle } = eigeneSchueler(teacherId, now);
  const rows = db()
    .prepare(
      `SELECT t.id, t.student_id, s.name, t.kind, t.subject, COALESCE(t.title, '') AS title, t.date FROM tests t JOIN students s ON s.id = t.student_id
       WHERE t.status = 'geplant' AND t.grade IS NULL AND t.points IS NULL AND t.date < @heute AND t.date >= @seit
       ORDER BY t.date DESC, s.name`,
    )
    .all({ heute, seit: tagAddieren(heute, -NOTE_FEHLT_TAGE) }) as { id: number; student_id: number; name: string; kind: string; subject: string; title: string; date: string }[];
  return rows
    .filter((r) => alle || ids.has(r.student_id))
    .map((r) => ({
      id: r.id, studentId: r.student_id, name: r.name, kind: r.kind, subject: r.subject, title: r.title, date: r.date,
      tageHer: Math.round((Date.parse(`${heute}T12:00:00Z`) - Date.parse(`${r.date}T12:00:00Z`)) / 86_400_000),
    }));
}

export type SchnellEingabe = {
  studentId: number;
  wann: "kommt" | "geschrieben";
  kind: string;
  subject: string;
  date: string;
  topics?: string;
  grade?: number | null;
  points?: number | null;
  maxPoints?: number | null;
};
export type SchnellErgebnis = { ok: true; testId: number; studentId: number; text: string; vorhanden: boolean } | { ok: false; error: string };

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const gueltigesDatum = (d: string) => DATUM.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;

/** Eine Prüfung von Heute aus: prüft die Angaben, legt sie an oder ergänzt die schon eingetragene. */
export function pruefungSchnellEintragen(e: SchnellEingabe, teacherId: number, now: Date = new Date()): SchnellErgebnis {
  const student = repo.getStudent(e.studentId);
  if (!student) return { ok: false, error: "Bitte einen Schüler wählen." };
  const heute = wienerDatum(now);
  if (!gueltigesDatum(e.date)) return { ok: false, error: "Bitte das Datum eintragen." };
  if (e.wann === "kommt" && e.date < heute) return { ok: false, error: "Das Datum ist schon vorbei. Schon geschrieben? Dann oben „Schon geschrieben“ wählen." };
  if (e.wann === "geschrieben" && e.date > heute) return { ok: false, error: "Das Datum liegt in der Zukunft. Kommt die Prüfung noch? Dann oben „Kommt noch“ wählen." };
  if (e.date > tagAddieren(heute, 400)) return { ok: false, error: "Das Datum ist mehr als ein Jahr weg. Bitte prüfen." };
  const subject = fachAus(e.subject, student.subjects, alleFachNamen());
  if (!subject) return { ok: false, error: "Bitte das Fach wählen." };
  const kind = (PRUEFUNGSARTEN as readonly string[]).includes(e.kind) ? e.kind : "Schularbeit";

  // nur bei „Schon geschrieben“ zählt ein Ergebnis
  const grade = e.wann === "geschrieben" ? (e.grade ?? null) : null;
  const points = e.wann === "geschrieben" ? (e.points ?? null) : null;
  const maxPoints = e.wann === "geschrieben" ? (e.maxPoints ?? null) : null;
  if (grade !== null && (!Number.isInteger(grade) || grade < 1 || grade > 5)) return { ok: false, error: "Die Note ist 1 bis 5." };
  for (const [n, wort] of [[points, "Punkte"], [maxPoints, "Höchstpunkte"]] as const) {
    if (n !== null && (!Number.isFinite(n) || n < 0 || n > 10_000)) return { ok: false, error: `Bitte bei ${wort} eine Zahl eintragen.` };
  }
  if (points !== null && maxPoints !== null && points > maxPoints) return { ok: false, error: "Es sind mehr Punkte als möglich. Bitte prüfen." };
  const mitErgebnis = grade !== null || points !== null;

  const wer = student.name.split(" ")[0];
  const vorhanden = repo
    .listTests(student.id)
    .find((t) => t.status !== "abgesagt" && t.date === e.date && t.subject === subject && t.kind === kind);
  if (vorhanden) {
    if (mitErgebnis && vorhanden.grade == null && vorhanden.points == null) {
      repo.setTestResult(vorhanden.id, { grade, points, max_points: maxPoints });
      return { ok: true, testId: vorhanden.id, studentId: student.id, vorhanden: true, text: `Ergebnis bei ${kind} ${subject} von ${wer} eingetragen.` };
    }
    return { ok: false, error: `${kind} ${subject} am ${e.date.split("-").reverse().join(".")} steht bei ${wer} schon drin.` };
  }

  const topics = splitTopics(e.topics ?? "").slice(0, STOFF_THEMEN_MAX);
  // wie im Formular des Profils ohne geänderte Haken: die sicheren Fähigkeiten je Thema
  const skillIds = topics.length ? [...new Set(stoffVorschlag(topics, subject, student).flatMap((v) => v.best))].filter((id) => repo.getSkill(id)) : [];
  const testId = repo.addTest({
    student_id: student.id,
    date: e.date,
    subject,
    kind,
    title: "",
    topic: topics.join(", "),
    topics,
    grade,
    points,
    max_points: maxPoints,
    notes: "",
    skill_ids: skillIds,
    teacher_id: teacherId,
    material_id: null,
    // ohne Ergebnis bleibt sie geplant, auch wenn der Tag heute oder vorbei ist: dann fragt „Note fehlt“ danach
    status: mitErgebnis ? "geschrieben" : "geplant",
  });
  return { ok: true, testId, studentId: student.id, vorhanden: false, text: mitErgebnis ? `${kind} ${subject} von ${wer} mit Ergebnis eingetragen.` : `${kind} ${subject} für ${wer} eingetragen.` };
}

/** „Verschoben“: neuer Tag, die Prüfung ist wieder geplant. */
export function verschiebePruefung(testId: number, datum: string, now: Date = new Date()): { ok: true } | { ok: false; error: string } {
  if (!gueltigesDatum(datum)) return { ok: false, error: "Bitte das neue Datum eintragen." };
  if (datum < wienerDatum(now)) return { ok: false, error: "Das neue Datum ist schon vorbei." };
  db().prepare("UPDATE tests SET date = ?, status = 'geplant' WHERE id = ?").run(datum, testId);
  return { ok: true };
}
