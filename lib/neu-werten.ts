/**
 * **Einmal neu werten** (niko, 12.12.2026, Karte „Mergen, alte neu werten“): die Lösungen einer Gleichung zählen jetzt in jeder
 * Reihenfolge (lib/tasks.ts `reihenfolgeEgal`). Antworten von davor, die nur wegen der Reihenfolge falsch oder teilweise
 * richtig waren („x₁ = −1, x₂ = −9“ zu x² + 10x + 9 = 0), zählen nachträglich als richtig.
 *
 * - Nur die Antwort, die zählt (endgültig, Lösung nicht angesehen), und nur, wenn sie genau die richtigen Lösungen sind: jede
 *   Lösung da, keine andere Zahl. Getippt (die Lücken als Liste) oder im Heft und auf Papier gelesen („x₁ = −1, x₂ = −9“).
 * - Eine Antwort, die auf die Lehrkraft wartet („Zu bewerten“), bleibt bei ihr. Ein früherer Versuch, nach dem das Kind die
 *   Zahlen umgedreht hat, bleibt auch: dort zählt die spätere, richtige Antwort wie bisher.
 * - Genau einmal je Datenbank (`app_settings`): was die Lehrkraft danach anders bewertet, bleibt so.
 * - Jede geänderte Antwort steht mit ihrem Stand davor in `neu_gewertet`; `zuruecknehmen` stellt ihn wieder her.
 * - Der Lernstand rechnet aus den Antworten und stimmt damit von selbst. Die automatische Dokumentation einer Übung außerhalb
 *   einer Einheit wird neu geschrieben; der Text einer schon beendeten Einheit bleibt, wie er ist.
 */
import { documentAssignment } from "./autodoc";
import { db, json } from "./db";
import * as repo from "./repo";
import { falscheLuecken, loesungenUrteil, reihenfolgeEgal, sameAnswer } from "./tasks";

const SCHLUESSEL = "neu_gewertet_reihenfolge";
const GRUND = "reihenfolge";
const FELDER = ["correct", "review", "error_label", "feedback", "error_type", "error_type_source", "error_type_suggested", "error_type_suggested_source"] as const;
type Vorher = Record<(typeof FELDER)[number], string | number | null>;

/** Ob die gespeicherte Antwort genau die Lösungen der Aufgabe sind, in irgendeiner Reihenfolge. */
function alleLoesungen(task: repo.Task, answer: string): boolean {
  const blanks = task.answer.blanks ?? [];
  let werte: unknown = null;
  try {
    werte = JSON.parse(answer);
  } catch {
    // keine Liste: eine gelesene Antwort aus dem Heft oder vom Papier
  }
  if (Array.isArray(werte)) return werte.length === blanks.length && falscheLuecken(blanks, werte.map((w) => String(w ?? "")), (g, alt) => sameAnswer(g, alt, task.answer.mode ?? "value"), true).length === 0;
  return loesungenUrteil(task, answer) === "richtig";
}

/**
 * Wertet einmal neu, was nur wegen der Reihenfolge der Lösungen nicht richtig war. Gibt zurück, wie viele Antworten sich
 * geändert haben; bei jedem späteren Aufruf 0.
 */
export function werteVertauschteNeu(): number {
  const conn = db();
  if (conn.prepare("SELECT 1 FROM app_settings WHERE key = ?").get(SCHLUESSEL)) return 0;
  const zuweisungen = new Set<number>();
  const n = conn.transaction(() => {
    const zeilen = conn
      .prepare(
        `SELECT a.* FROM attempts a JOIN tasks t ON t.id = a.task_id
         WHERE t.type = 'cloze' AND a.final = 1 AND a.solution_viewed = 0 AND a.correct = 0 AND (a.review IS NULL OR a.review IN ('teilweise', 'falsch'))`,
      )
      .all() as repo.Attempt[];
    const merke = conn.prepare("INSERT OR IGNORE INTO neu_gewertet (attempt_id, grund, vorher) VALUES (?, ?, ?)");
    const setze = conn.prepare(
      `UPDATE attempts SET correct = 1, review = CASE WHEN review IS NULL THEN NULL ELSE 'richtig' END, error_label = NULL, feedback = '',
         error_type = NULL, error_type_source = NULL, error_type_suggested = NULL, error_type_suggested_source = NULL WHERE id = ?`,
    );
    let geaendert = 0;
    for (const a of zeilen) {
      const task = repo.getTask(a.task_id);
      if (!task || !reihenfolgeEgal(task) || !alleLoesungen(task, a.answer)) continue;
      const vorher = Object.fromEntries(FELDER.map((f) => [f, (a as unknown as Vorher)[f] ?? null]));
      merke.run(a.id, GRUND, JSON.stringify(vorher));
      setze.run(a.id);
      zuweisungen.add(a.assignment_id);
      geaendert++;
    }
    conn.prepare("INSERT INTO app_settings (key, value) VALUES (?, ?)").run(SCHLUESSEL, new Date().toISOString());
    return geaendert;
  })();
  for (const id of zuweisungen) {
    try {
      documentAssignment(id);
    } catch {
      // die Bewertung steht; die automatische Dokumentation schreibt sich beim nächsten Anlass neu
    }
  }
  // für das Protokoll des Servers: so ist nachzulesen, wie viele es waren
  if (process.env.NODE_ENV === "production") console.log(`[Neu gewertet] ${n} ${n === 1 ? "Antwort zählt" : "Antworten zählen"} jetzt als richtig (Lösungen in anderer Reihenfolge).`);
  return n;
}

/** Stellt jede neu gewertete Antwort wieder so her, wie sie war. Gibt zurück, wie viele es waren. Neu gewertet wird danach nicht noch einmal. */
export function zuruecknehmen(): number {
  const conn = db();
  const zuweisungen = new Set<number>();
  const n = conn.transaction(() => {
    const zeilen = conn.prepare("SELECT n.attempt_id, n.vorher, a.assignment_id FROM neu_gewertet n JOIN attempts a ON a.id = n.attempt_id WHERE n.grund = ?").all(GRUND) as { attempt_id: number; vorher: string; assignment_id: number }[];
    const setze = conn.prepare(`UPDATE attempts SET ${FELDER.map((f) => `${f} = ?`).join(", ")} WHERE id = ?`);
    for (const z of zeilen) {
      const v = json<Partial<Vorher>>(z.vorher, {});
      setze.run(...FELDER.map((f) => v[f] ?? null), z.attempt_id);
      zuweisungen.add(z.assignment_id);
    }
    conn.prepare("DELETE FROM neu_gewertet WHERE grund = ?").run(GRUND);
    return zeilen.length;
  })();
  for (const id of zuweisungen) {
    try {
      documentAssignment(id);
    } catch {
      // wie oben
    }
  }
  return n;
}
