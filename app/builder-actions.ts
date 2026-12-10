"use server";

import { onHint } from "@/lib/ai/realtime";
import { pushLive, showOnTablet } from "@/lib/live";
import { deliverIfRunning } from "@/lib/tafel-senden";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { ohneAusgeblendete } from "@/lib/bewertungen";
import {
  blankTask,
  checkTask,
  copyAsDraft,
  createDraft,
  draftFromTemplate,
  normalizeTask,
  regenerateTask,
  releaseWorksheet,
  saveTemplate,
  sendSingleTask,
  settingsFromForm,
} from "@/lib/builder";
import { DIFFICULTIES, type Difficulty, type TaskType, TASK_TYPES } from "@/lib/curriculum";
import { figurFehler } from "@/lib/figur";
import { mitBlatt } from "@/lib/blatt";
import { freigabeVon, isFreigabe, zeigtHilfen } from "@/lib/freigabe";
import { noteActivity } from "@/lib/learning";
import { readingSet, withText } from "@/lib/lesen";
import { fachHatFaehigkeiten } from "@/lib/lehrplan";
import { titleFromTask } from "@/lib/library";
import * as repo from "@/lib/repo";
import type { TaskDraft } from "@/lib/tasks";
import { canManageUnit, getUnit, runningUnitForStudent } from "@/lib/units";
import { ensureBoardForUnit, queueInsert } from "@/lib/whiteboard";
import { boardTaskForStudent } from "@/lib/whiteboard-content";

export type ActionResult = { ok?: string; error?: string; warning?: string; link?: { href: string; label: string } } | null;

const editable = (taskId: number) => {
  const t = repo.getTask(taskId);
  if (!t) return { error: "Aufgabe nicht gefunden." } as const;
  if (repo.worksheetAttemptCount(t.worksheet_id) > 0) return { error: "Diese Übung wurde schon bearbeitet. Mit „Anpassen“ entsteht eine Kopie, die du ändern kannst." } as const;
  return { task: t } as const;
};
const refresh = (worksheetId: number) => {
  revalidatePath(`/uebungen/${worksheetId}`);
  revalidatePath(`/uebungen/bibliothek/${worksheetId}`);
};

// ---------- builder ----------
export async function createDraftAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const teacher = await requireTeacher();
  const s = settingsFromForm(form);
  const empty = form.get("mode") === "leer";
  if (!s.subject) return { error: "Bitte ein Fach wählen." };
  if (!empty && !s.skillIds.length) return { error: "Bitte mindestens eine Fähigkeit wählen." };
  let out: Awaited<ReturnType<typeof createDraft>>;
  try {
    out = await createDraft(s, teacher.id, { empty });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Die Übung konnte nicht erstellt werden." };
  }
  revalidatePath("/uebungen");
  redirect(`/uebungen/${out.id}${hinweisQuery(out)}`);
}

/** Der Hinweis über der neuen Übung: KI nicht erreichbar, oder der gewählte Typ fehlt ohne KI. */
const hinweisQuery = (out: { aiError?: string; typFehlt?: number }) => (out.aiError ? "?hinweis=ki" : out.typFehlt ? `?hinweis=typ&anzahl=${out.typFehlt}` : "");

export async function useTemplateAction(form: FormData) {
  const teacher = await requireTeacher();
  const out = await draftFromTemplate(Number(form.get("template_id")), Number(form.get("student_id")) || null, teacher.id);
  if (!out.id) throw new Error(out.error ?? "Vorlage konnte nicht verwendet werden.");
  revalidatePath("/uebungen");
  redirect(`/uebungen/${out.id}${hinweisQuery(out)}`);
}

export async function deleteTemplateAction(id: number) {
  await requireTeacher();
  repo.deleteTemplate(id);
  revalidatePath("/uebungen", "layout");
}

// ---------- preview editor ----------
export async function saveTaskAction(taskId: number, draft: TaskDraft): Promise<ActionResult> {
  await requireTeacher();
  const e = editable(taskId);
  if ("error" in e) return { error: e.error };
  if (!(draft.type in TASK_TYPES) || draft.type === ("mixed" as TaskType)) return { error: "Unbekanntes Antwortformat." };
  // saved by the teacher = checked: the KI's „Bitte prüfen“ notes are done
  const { pruefen: _checked, ...data } = draft.data ?? {};
  void _checked;
  // ein Bild, das nicht stimmt, wird nicht still weggelassen: die Lehrkraft bekommt den Grund
  const bild = data.figure !== undefined ? figurFehler(data.figure) : null;
  if (bild) return { error: `Das Bild stimmt nicht: ${bild}` };
  // die Quellenangabe (Referenzsammlung) bleibt, wie sie gespeichert ist: Bearbeiten nimmt sie nicht weg
  const t = normalizeTask({ ...draft, data, prompt: String(draft.prompt ?? "").slice(0, 4000), quelle: e.task.quelle ?? null });
  repo.updateTask(taskId, t);
  titleFromTask(e.task.worksheet_id);
  refresh(e.task.worksheet_id);
  const blatt = repo.getWorksheet(e.task.worksheet_id);
  const problem = checkTask(t, { ohneFaehigkeit: blatt ? !fachHatFaehigkeiten(blatt.subject) : false });
  return problem ? { warning: `Gespeichert. Vor dem Freigeben noch: ${problem}` } : { ok: "Gespeichert." };
}

/** „Geprüft“: the teacher looked at what the app flagged (e.g. a doubtful Wortart) and keeps the task as it is. */
export async function confirmTaskAction(taskId: number): Promise<ActionResult> {
  await requireTeacher();
  const e = editable(taskId);
  if ("error" in e) return { error: e.error };
  const { id: _i, worksheet_id: _w, position: _p, level: _l, ...task } = e.task;
  void _i, void _w, void _p, void _l;
  const { pruefen: _checked, ...data } = task.data;
  void _checked;
  repo.updateTask(taskId, { ...task, data });
  refresh(e.task.worksheet_id);
  return { ok: "Als geprüft markiert." };
}

export async function deleteTaskAction(taskId: number): Promise<ActionResult> {
  await requireTeacher();
  const e = editable(taskId);
  if ("error" in e) return { error: e.error };
  repo.deleteTask(taskId);
  refresh(e.task.worksheet_id);
  return { ok: "Aufgabe gelöscht." };
}

export async function moveTaskAction(taskId: number, dir: -1 | 1): Promise<ActionResult> {
  await requireTeacher();
  const e = editable(taskId);
  if ("error" in e) return { error: e.error };
  repo.moveTask(taskId, dir === -1 ? -1 : 1);
  refresh(e.task.worksheet_id);
  return null;
}

export type NewTask = { format: TaskType; skillId: string | null; category: string | null; difficulty: Difficulty } | { copyFrom: number };

/** Adds a blank task of a format, or a copy of a task from another exercise, after a task (or at the end). */
export async function addTaskAction(worksheetId: number, what: NewTask, afterTaskId?: number): Promise<ActionResult & { id?: number }> {
  await requireTeacher();
  if (!repo.getWorksheet(worksheetId)) return { error: "Übung nicht gefunden." };
  if (repo.worksheetAttemptCount(worksheetId) > 0) return { error: "Diese Übung wurde schon bearbeitet. Mit „Anpassen“ entsteht eine Kopie, die du ändern kannst." };
  let draft: TaskDraft;
  if ("copyFrom" in what) {
    const src = repo.getTask(what.copyFrom);
    if (!src) return { error: "Aufgabe nicht gefunden." };
    const { id: _i, worksheet_id: _w, position: _p, ...rest } = src;
    void _i, void _w, void _p;
    draft = rest;
  } else {
    if (!(what.format in TASK_TYPES)) return { error: "Unbekanntes Antwortformat." };
    draft = blankTask(what.format, what.skillId, what.category, (DIFFICULTIES as readonly string[]).includes(what.difficulty) ? what.difficulty : "mittel");
    // in a reading exercise a new task is about the same text
    const shared = readingSet(repo.listTasks(worksheetId));
    if (shared) draft = withText([draft], shared)[0];
  }
  const id = repo.addTask(worksheetId, draft, afterTaskId);
  refresh(worksheetId);
  return { ok: "copyFrom" in what ? "Aufgabe übernommen." : "Neue Aufgabe angelegt.", id };
}

export async function regenerateTaskAction(taskId: number, difficulty?: Difficulty): Promise<ActionResult> {
  const teacher = await requireTeacher();
  const e = editable(taskId);
  if ("error" in e) return { error: e.error };
  const d = difficulty && (DIFFICULTIES as readonly string[]).includes(difficulty) ? difficulty : undefined;
  const out = await regenerateTask(taskId, { difficulty: d, teacherId: teacher.id });
  refresh(e.task.worksheet_id);
  if (!out.ok) return { error: out.aiError ?? "Für diese Fähigkeit konnte keine neue Aufgabe erstellt werden." };
  if (out.aiError) return { warning: "Die KI war nicht erreichbar, die neue Aufgabe kommt aus dem Generator." };
  return out.typFehlt ? { warning: "Diesen Aufgabentyp gibt es ohne KI für diese Fähigkeit nicht. Die neue Aufgabe hat einen anderen Typ." } : { ok: "Neue Aufgabe erstellt." };
}

export async function searchTasksAction(worksheetId: number, text: string) {
  await requireTeacher();
  const w = repo.getWorksheet(worksheetId);
  if (!w) return [];
  // schlecht bewertete Aufgaben (lib/bewertungen.ts) schlägt die Suche nicht vor
  return ohneAusgeblendete(repo.searchTasks({ skillIds: w.skill_ids, subject: w.subject, text, excludeWorksheetId: worksheetId, limit: 30 }))
    .slice(0, 12)
    .map((t) => ({ id: t.id, prompt: t.prompt, type: t.type, difficulty: t.difficulty, skillId: t.skillId, worksheetTitle: t.worksheet_title, library: t.worksheet_kind === "bibliothek" }));
}

export async function renameWorksheetAction(worksheetId: number, title: string): Promise<ActionResult> {
  await requireTeacher();
  if (!title.trim()) return { error: "Der Titel darf nicht leer sein." };
  repo.updateWorksheetMeta(worksheetId, { title: title.trim().slice(0, 120) });
  refresh(worksheetId);
  revalidatePath("/uebungen");
  return { ok: "Titel gespeichert." };
}

// ---------- release & reuse ----------
export async function releaseAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  await requireTeacher();
  const worksheetId = Number(form.get("worksheet_id"));
  const studentId = Number(form.get("student_id")) || null;
  // Schnellrunde: ohne Angabe gilt der Wunsch aus dem Builder; „aus“ heißt aus (lib/quick-round.ts)
  const quick = form.get("quick_round");
  const out = releaseWorksheet(worksheetId, studentId, { quickRound: quick === null ? undefined : quick === "on" });
  if (out.error) return { error: out.error };
  if (studentId) {
    noteActivity(studentId);
    deliverIfRunning(studentId, out.assignmentId);
  }
  revalidatePath("/", "layout");
  // during a unit the teacher goes back to it: that is where the results come in
  const unit = studentId ? runningUnitForStudent(studentId) : null;
  redirect(unit ? `/einheiten/${unit.id}?gesendet=${worksheetId}` : `/uebungen/${worksheetId}?gesendet=${studentId ?? 0}`);
}

export async function copyAsDraftAction(form: FormData) {
  const teacher = await requireTeacher();
  const id = copyAsDraft(Number(form.get("worksheet_id")), Number(form.get("student_id")) || null, teacher.id);
  if (!id) throw new Error("Übung nicht gefunden.");
  revalidatePath("/uebungen");
  redirect(`/uebungen/${id}`);
}

export async function saveTemplateAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const teacher = await requireTeacher();
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { error: "Bitte einen Namen für die Vorlage eingeben." };
  const id = saveTemplate(Number(form.get("worksheet_id")), name, form.get("with_tasks") === "on", teacher.id);
  if (!id) return { error: "Übung nicht gefunden." };
  revalidatePath("/uebungen", "layout");
  return { ok: `Vorlage „${name}“ gespeichert.` };
}

/** Freigabe in Stufen (lib/freigabe.ts): Nichts, Nur Hilfen, Hilfen und Lösung, Alles. */
export async function setFreigabeAction(assignmentId: number, freigabe: string) {
  await requireTeacher();
  const a = repo.getAssignment(assignmentId);
  if (!a || !isFreigabe(freigabe)) return;
  repo.setFreigabe(assignmentId, freigabe);
  // läuft gerade eine Einheit, sieht das Tablet die neue Stufe sofort
  const unit = runningUnitForStudent(a.student_id);
  if (unit) pushLive(unit.id);
  revalidatePath(`/uebungen/${a.worksheet_id}`);
  revalidatePath("/lernen", "layout");
}

/** Am Tablet als ganzes Blatt oder eine Aufgabe nach der anderen (lib/blatt.ts); gilt sofort, auch für schon gesendete. */
export async function setBlattAction(worksheetId: number, an: boolean) {
  await requireTeacher();
  const w = repo.getWorksheet(worksheetId);
  if (!w) return;
  repo.updateWorksheetMeta(worksheetId, { settings: mitBlatt(w.settings, an) });
  for (const a of repo.listAssignmentsForWorksheet(worksheetId)) {
    const unit = runningUnitForStudent(a.student_id);
    if (unit) pushLive(unit.id);
  }
  revalidatePath(`/uebungen/${worksheetId}`);
  revalidatePath("/lernen", "layout");
}

// ---------- single tasks ----------
export async function sendTaskToStudentAction(taskId: number, studentId: number): Promise<ActionResult> {
  const teacher = await requireTeacher();
  const out = sendSingleTask(taskId, studentId, teacher.id);
  if (out.error) return { error: out.error };
  noteActivity(studentId);
  deliverIfRunning(studentId, out.assignmentId);
  revalidatePath("/", "layout");
  return { ok: `An ${repo.getStudent(studentId)?.name ?? "den Schüler"} gesendet.` };
}

/** "Auf Whiteboard senden" for one task; without a unit id it uses the student's running unit. */
export async function sendTaskToBoardAction(taskId: number, unitId: number): Promise<ActionResult> {
  const teacher = await requireTeacher();
  const task = repo.getTask(taskId);
  const unit = getUnit(unitId);
  if (!task) return { error: "Aufgabe nicht gefunden." };
  if (!unit || unit.status !== "gestartet") return { error: "Diese Einheit läuft nicht mehr." };
  if (!canManageUnit(teacher, unit)) return { error: "Nur der Lehrer dieser Einheit kann auf dieses Whiteboard senden." };
  const board = ensureBoardForUnit(unit.id);
  if (!board) return { error: "Das Whiteboard konnte nicht geöffnet werden." };
  queueInsert(board.id, { kind: "tasks", title: repo.getWorksheet(task.worksheet_id)?.title ?? "Aufgabe", worksheetId: task.worksheet_id, tasks: [boardTaskForStudent(task)] });
  showOnTablet(unit, { kind: "tafel" });
  return { ok: `Auf dem Whiteboard von ${unit.student_name}.` };
}

// ---------- student side ----------
/** A student opened hint n (0-based) of a task. Stored once per hint, so the teacher sees which help was needed. */
export async function recordHintAction(token: string, assignmentId: number, taskId: number, hintIndex: number) {
  const student = repo.getStudentByToken(token);
  const a = repo.getAssignment(assignmentId);
  const t = repo.getTask(taskId);
  if (!student || !a || !t || a.student_id !== student.id || t.worksheet_id !== a.worksheet_id) return;
  if (!Number.isInteger(hintIndex) || hintIndex < 0 || hintIndex >= t.hints.length) return;
  // Freigabe „Nichts“: es gibt keine Hilfen, also wird auch keine gezählt
  if (!zeigtHilfen(freigabeVon(a))) return;
  const unit = runningUnitForStudent(student.id);
  repo.recordHintUse({ assignment_id: a.id, task_id: t.id, student_id: student.id, hint_index: hintIndex, unit_id: unit?.id ?? a.unit_id });
  if (unit) {
    pushLive(unit.id);
    onHint({ unitId: unit.id, teacherId: unit.teacher_id, taskId: t.id, assignmentId: a.id, hintIndex });
  }
}
