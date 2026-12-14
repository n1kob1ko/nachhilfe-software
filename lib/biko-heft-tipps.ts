/**
 * **Hinweise zum Heft** (niko, 14.12.2026, über die Koordination: „Heft-Rückmeldung: Biko schlägt gezielte Hinweise vor, die
 * Lehrkraft gibt frei“). Ist ein Heft am Tablet geprüft, schlägt Biko zu jeder falschen oder teilweise richtigen Aufgabe den ersten
 * Hinweis der Aufgabe vor (den Denkanstoß, nie die Lösung) und zeigt der Lehrkraft daneben, was beim Lesen falsch war. Erst wenn die
 * Lehrkraft ihn freigibt (auch geändert), steht er am Tablet bei der Aufgabe, als „Tipp“ wie jeder andere Text der App; von Biko
 * steht dort nichts. Ohne KI: die Hinweise stehen schon an den Aufgaben.
 */
import { db } from "./db";
import { getHeft } from "./heft";
import * as repo from "./repo";

/** So lange hält Biko die nächste Übung zurück, solange Hinweise auf die Lehrkraft warten. */
export const TIPP_WARTE_S = 180;
/** Höchstens so viele Zeichen hat ein Hinweis am Tablet. */
export const TIPP_MAX = 300;

export type HeftTipp = { assignmentId: number; taskId: number; nr: string; aufgabe: string; text: string; fehler: string; status: "vorschlag" | "frei" | "weg"; at: string };

type Zeile = { assignment_id: number; task_id: number; text: string; fehler: string; status: HeftTipp["status"]; at: string };

const kurz = (s: string, n: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

/**
 * Was Biko zu einem geprüften Heft vorschlagen würde: je falscher oder teilweise richtiger Aufgabe ihr erster Hinweis. Eine Aufgabe
 * ohne Hinweis, oder mit einem eigenen Satz am Tablet (Funktion zeichnen), bekommt keinen.
 */
export function tippVorschlaege(assignmentId: number): { taskId: number; text: string; fehler: string }[] {
  const h = getHeft(assignmentId);
  if (!h || h.status !== "geprueft") return [];
  const a = repo.getAssignment(assignmentId);
  if (!a) return [];
  const tasks = new Map(repo.listTasks(a.worksheet_id).map((t) => [t.id, t]));
  const versuche = repo.listAttemptsForAssignment(assignmentId);
  const out: { taskId: number; text: string; fehler: string }[] = [];
  for (const x of h.aufgaben) {
    if (x.urteil !== "falsch" && x.urteil !== "teilweise") continue;
    if (x.hinweis) continue;
    const t = tasks.get(x.taskId);
    const tipp = (t?.hints ?? []).map((s) => s.trim()).find(Boolean);
    if (!tipp) continue;
    const v = [...versuche].reverse().find((y) => y.task_id === x.taskId && y.final);
    out.push({ taskId: x.taskId, text: kurz(tipp, TIPP_MAX), fehler: kurz(v?.feedback || v?.error_label || "", 200) });
  }
  return out;
}

/** Die Vorschläge speichern (je Aufgabe einmal; was die Lehrkraft schon entschieden hat, bleibt). Wie viele neu sind. */
export function schlageTippsVor(assignmentId: number, now = Date.now()): number {
  const ins = db().prepare("INSERT INTO heft_tipps (assignment_id, task_id, text, fehler, status, at) VALUES (?, ?, ?, ?, 'vorschlag', ?) ON CONFLICT DO NOTHING");
  let n = 0;
  for (const v of tippVorschlaege(assignmentId)) n += ins.run(assignmentId, v.taskId, v.text, v.fehler, new Date(now).toISOString()).changes;
  return n;
}

function tippsVon(where: string, ...args: (number | string)[]): HeftTipp[] {
  const rows = db().prepare(`SELECT h.* FROM heft_tipps h JOIN assignments a ON a.id = h.assignment_id WHERE ${where} ORDER BY h.assignment_id, h.task_id`).all(...args) as Zeile[];
  const heft = new Map<number, ReturnType<typeof getHeft>>();
  return rows.map((r) => {
    if (!heft.has(r.assignment_id)) heft.set(r.assignment_id, getHeft(r.assignment_id));
    const x = heft.get(r.assignment_id)?.aufgaben.find((y) => y.taskId === r.task_id);
    return { assignmentId: r.assignment_id, taskId: r.task_id, nr: x?.nr ?? "", aufgabe: kurz(x?.text ?? "", 90), text: r.text, fehler: r.fehler, status: r.status, at: r.at };
  });
}

/** Die Hinweise, die in dieser Einheit auf die Lehrkraft warten. */
export const offeneTipps = (unitId: number) => tippsVon("a.unit_id = ? AND h.status = 'vorschlag'", unitId);

/** Wie es um die Hinweise eines Hefts steht: wie viele warten, seit wann, und wann zuletzt einer freigegeben wurde (ms). */
export function tippStand(assignmentId: number): { offen: number; seit: number | null; zuletztFrei: number | null } {
  const r = db()
    .prepare("SELECT SUM(status = 'vorschlag') AS offen, MIN(CASE WHEN status = 'vorschlag' THEN at END) AS seit, MAX(CASE WHEN status = 'frei' THEN at END) AS frei FROM heft_tipps WHERE assignment_id = ?")
    .get(assignmentId) as { offen: number | null; seit: string | null; frei: string | null };
  return { offen: r.offen ?? 0, seit: r.seit ? Date.parse(r.seit) : null, zuletztFrei: r.frei ? Date.parse(r.frei) : null };
}

/**
 * Die Lehrkraft entscheidet: freigeben (mit ihrem Text, wenn sie ihn geändert hat) oder weglassen. `taskId` null: alle, die noch
 * warten, mit ihrem vorgeschlagenen Text. Wie viele sich geändert haben.
 */
export function entscheideTipp(assignmentId: number, taskId: number | null, was: "frei" | "weg", text?: string, now = Date.now()): number {
  const at = new Date(now).toISOString();
  if (taskId === null) return db().prepare("UPDATE heft_tipps SET status = ?, at = ? WHERE assignment_id = ? AND status = 'vorschlag'").run(was, at, assignmentId).changes;
  const neu = text !== undefined ? kurz(text, TIPP_MAX) : null;
  if (was === "frei" && neu === "") return 0;
  return db().prepare("UPDATE heft_tipps SET status = ?, at = ?, text = COALESCE(?, text) WHERE assignment_id = ? AND task_id = ?").run(was, at, neu, assignmentId, taskId).changes;
}
