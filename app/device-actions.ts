"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { newExerciseForUnit, onHint } from "@/lib/ai/realtime";
import { requireTeacher } from "@/lib/auth";
import { sendSingleTask, releaseWorksheet } from "@/lib/builder";
import { clientIp } from "@/lib/client-ip";
import { deviceContext } from "@/lib/device-context";
import { canManageDevice, createPairCode, getDevice, pairDevice, renameDevice, revokeDevice, setDeviceCookie } from "@/lib/devices";
import { freigabeVon, hoehere, zeigtHilfen } from "@/lib/freigabe";
import { noteActivity } from "@/lib/learning";
import { moveTablet, resendUnit, nextTaskAfter, notifyDevice, notifyStudent, parseView, pushLive, pushTabletPresence, showOnTablet, unitAssignment, unitAssignments, unitText, type Delivery } from "@/lib/live";
import { getPraesentation } from "@/lib/praesentationen";
import * as repo from "@/lib/repo";
import { submitAnswer, type SubmitInput } from "@/lib/service";
import { canManageUnit, getUnit, unitForSend } from "@/lib/units";
import { alsHeft, heftAufheben, heftGeht, istHeft } from "@/lib/heft";
import { uebungAufsWhiteboard, zeigeUebung } from "@/lib/tafel-senden";

// ---------- tablet side ----------

export type PairState = { error?: string } | null;

/** The tablet enters the code shown on the teacher's laptop. */
export async function pairDeviceAction(_prev: PairState, form: FormData): Promise<PairState> {
  const out = pairDevice(String(form.get("code") ?? ""), clientIp(await headers()));
  if ("error" in out) return { error: out.error };
  await setDeviceCookie(out.token);
  pushTabletPresence(out.device.teacher_id);
  revalidatePath("/mehr/geraete");
  redirect("/geraet");
}

/**
 * „Wer arbeitet an diesem Gerät?“ (D26): two units of the tablet's teacher run, the student taps their
 * name. Only a running unit of the tablet's own teacher can be chosen. `unit_id` empty: ask again.
 */
export async function chooseDeviceUnitAction(form: FormData) {
  const ctx = await deviceContext();
  if (!ctx) redirect("/geraet");
  const raw = Number(form.get("unit_id"));
  moveTablet(ctx.device.id, Number.isInteger(raw) && raw > 0 ? raw : null);
  redirect("/geraet");
}

/** The exercise must belong to the unit the tablet shows (a running unit of its teacher). */
async function tabletAssignment(assignmentId: number) {
  const ctx = await deviceContext();
  if (!ctx?.unit || !ctx.student) throw new Error("Gerade läuft keine Einheit.");
  const a = unitAssignment(ctx.unit.id, assignmentId);
  if (!a) throw new Error("Aufgabe nicht gefunden.");
  return { ...ctx, unit: ctx.unit, student: ctx.student, assignment: a };
}

export async function deviceSubmitAnswerAction(input: Omit<SubmitInput, "token">) {
  const { student, unit } = await tabletAssignment(input.assignmentId);
  const res = await submitAnswer({ ...input, token: student.access_token });
  pushLive(unit.id);
  return res;
}

export async function deviceRecordHintAction(assignmentId: number, taskId: number, hintIndex: number) {
  const { student, unit, assignment } = await tabletAssignment(assignmentId);
  const t = repo.getTask(taskId);
  if (!t || t.worksheet_id !== assignment.worksheet_id || !Number.isInteger(hintIndex) || hintIndex < 0 || hintIndex >= t.hints.length) return;
  // Freigabe „Nichts“: es gibt keine Hilfen, also wird auch keine gezählt
  if (!zeigtHilfen(freigabeVon(assignment))) return;
  repo.recordHintUse({ assignment_id: assignment.id, task_id: t.id, student_id: student.id, hint_index: hintIndex, unit_id: unit.id });
  pushLive(unit.id);
  onHint({ unitId: unit.id, teacherId: unit.teacher_id, taskId: t.id, assignmentId: assignment.id, hintIndex });
}

// ---------- teacher side: devices ----------

/** "Neues Tablet verbinden": a one-time code; admins may create one for a colleague. */
export async function createPairCodeAction(form: FormData) {
  const t = await requireTeacher();
  const forId = Number(form.get("teacher_id")) || t.id;
  const target = t.is_admin ? (repo.getTeacher(forId) ?? t) : t;
  createPairCode(target.id, t.id);
  redirect(`/mehr/geraete?code=${target.id}`);
}

async function manageableDevice(id: number) {
  const t = await requireTeacher();
  const d = getDevice(id);
  if (!d || !canManageDevice(t, d)) redirect("/mehr/geraete");
  return d;
}

export async function renameDeviceAction(id: number, form: FormData) {
  await manageableDevice(id);
  renameDevice(id, String(form.get("name") ?? ""));
  revalidatePath("/mehr/geraete");
}

export async function revokeDeviceAction(id: number) {
  const d = await manageableDevice(id);
  revokeDevice(id);
  // the tablet reloads and finds its cookie no longer valid
  notifyDevice(d.id, "getrennt");
  pushTabletPresence(d.teacher_id);
  revalidatePath("/mehr/geraete");
}

// ---------- teacher side: sending to the tablet ----------

/** worksheetId: das gesendete Blatt, damit es ohne Schülergerät „Zum Drucken öffnen“ gibt. */
export type SendState = (Delivery & { assignmentId?: number; worksheetId?: number; unitId?: number; student?: string }) | { status: "fehler"; error: string } | null;

/**
 * "An Anna senden": the exercise goes to the student of a running unit of the teacher, on the tablet
 * of that unit (or the student's laptop). With two units at once (D26) the button names the unit; it is
 * the unit of the exercise's student when there is one. An offline tablet (or, without a tablet, the
 * student's link) gets it as soon as it is opened, but the send does not count as delivered until then.
 */
export async function sendToTabletAction(_prev: SendState, form: FormData): Promise<SendState> {
  const t = await requireTeacher();
  const worksheetId = Number(form.get("worksheet_id"));
  const taskId = Number(form.get("task_id"));
  const sheet = taskId ? repo.getWorksheet(repo.getTask(taskId)?.worksheet_id ?? 0) : repo.getWorksheet(worksheetId);
  const unit = unitForSend(t.id, Number(form.get("unit_id")) || null, sheet?.student_id ?? null);
  if ("error" in unit) return { status: "fehler", error: unit.error };
  const out = taskId ? sendSingleTask(taskId, unit.student_id, t.id) : releaseWorksheet(worksheetId, unit.student_id);
  if (out.error || !out.assignmentId) return { status: "fehler", error: out.error ?? "Senden fehlgeschlagen." };
  noteActivity(unit.student_id);
  const sent = zeigeUebung(unit, out.assignmentId);
  revalidatePath("/", "layout");
  return { ...sent, assignmentId: out.assignmentId, worksheetId: repo.getAssignment(out.assignmentId)?.worksheet_id, unitId: unit.id, student: unit.student_name.split(" ")[0] };
}

/** "Erneut senden" after the tablet was offline: shows the same exercise again, no copy, in the unit it was sent in. */
export async function resendAction(assignmentId: number): Promise<SendState> {
  const t = await requireTeacher();
  const unit = resendUnit(t.id, assignmentId);
  if (!unit) return { status: "fehler", error: "Diese Übung gehört nicht zur laufenden Einheit." };
  return { ...showOnTablet(unit, { kind: "aufgabe", assignmentId }), assignmentId, unitId: unit.id, student: unit.student_name.split(" ")[0] };
}

async function managedRunningUnit(unitId: number) {
  const t = await requireTeacher();
  const unit = getUnit(unitId);
  if (!unit || unit.status !== "gestartet" || !canManageUnit(t, unit)) throw new Error("Diese Einheit läuft nicht.");
  return { t, unit };
}

/**
 * „Tablet für Anna“ on the unit page (D26): the teacher puts one of their tablets on one of their
 * running units, or back to „Wer arbeitet an diesem Gerät?“ (unitId null).
 */
export async function assignTabletAction(deviceId: number, unitId: number | null) {
  const t = await requireTeacher();
  const d = getDevice(deviceId);
  if (!d || !canManageDevice(t, d)) return;
  if (unitId !== null) {
    const unit = getUnit(unitId);
    if (!unit || unit.teacher_id !== d.teacher_id || !canManageUnit(t, unit)) return;
  }
  moveTablet(d.id, unitId);
}

/** Teacher switches what the tablet shows: overview, whiteboard or an exercise of this unit. */
export async function tabletViewAction(unitId: number, view: string) {
  const { unit } = await managedRunningUnit(unitId);
  const v = parseView(view);
  if (v.kind === "aufgabe" && !unitAssignment(unit.id, v.assignmentId)) return;
  if (v.kind === "text" && !unitText(unit, v.textId)) return;
  if (v.kind === "praesentation" && !getPraesentation(v.id)) return;
  // to the whiteboard: the exercise the tablet showed comes along with all its tasks
  if (v.kind === "tafel") {
    const a = currentAssignment(unit.id, unit.device_view);
    if (a && parseView(unit.device_view).kind === "aufgabe") uebungAufsWhiteboard(unit.id, a.id);
  }
  showOnTablet(unit, v);
}

/** The exercise the tablet shows (or the latest of the unit). */
function currentAssignment(unitId: number, deviceView: string) {
  const v = parseView(deviceView);
  const list = unitAssignments(unitId);
  return (v.kind === "aufgabe" && list.find((a) => a.id === v.assignmentId)) || list.at(-1) || null;
}

/** After a single task: the next task of the same exercise. */
export async function sendNextTaskAction(unitId: number) {
  const { t, unit } = await managedRunningUnit(unitId);
  const a = currentAssignment(unit.id, unit.device_view);
  const next = a?.source_task_id ? nextTaskAfter(a.source_task_id) : null;
  if (!next) return;
  const out = sendSingleTask(next.id, unit.student_id, t.id);
  if (out.assignmentId) zeigeUebung(unit, out.assignmentId);
  revalidatePath(`/einheiten/${unit.id}`);
}

/** "Nochmal versuchen": the same task once more, as a fresh copy (the first try stays documented). */
export async function retryTaskAction(unitId: number) {
  const { t, unit } = await managedRunningUnit(unitId);
  const a = currentAssignment(unit.id, unit.device_view);
  if (!a) return;
  const taskId = a.source_task_id ?? repo.listTasks(a.worksheet_id)[0]?.id;
  const out = taskId ? sendSingleTask(taskId, unit.student_id, t.id) : null;
  if (out?.assignmentId) zeigeUebung(unit, out.assignmentId);
  revalidatePath(`/einheiten/${unit.id}`);
}

/** "Lösung zeigen" for the exercise on the tablet: at least „Hilfen und Lösung“, an „Alles“ stays. */
export async function showSolutionAction(unitId: number) {
  const { unit } = await managedRunningUnit(unitId);
  const a = currentAssignment(unit.id, unit.device_view);
  if (!a) return;
  repo.setFreigabe(a.id, hoehere(freigabeVon(a), "loesung"));
  notifyStudent(unit, "loesung");
  pushLive(unit.id);
}

/**
 * „Im Heft schreiben“ (Mathe, niko 29.11.2026): die Übung, die das Tablet gerade mit Antwortfeldern zeigt, wird ein Heft zum Schreiben
 * mit dem Stift; beim „Fertig“ liest die KI alle Aufgaben. Schon getippte Antworten bleiben gezählt.
 */
export async function alsHeftAction(unitId: number): Promise<{ fehler?: string }> {
  const { unit } = await managedRunningUnit(unitId);
  const a = currentAssignment(unit.id, unit.device_view);
  if (!a) return { fehler: "Gerade läuft keine Übung." };
  if (!istHeft(a.id)) {
    if (!heftGeht(unit, a.id)) return { fehler: "Diese Übung geht nicht als Heft: nur Mathe-Übungen und Blätter zum Rechnen aus einem Test-Paket, und nur, wenn die KI Bilder lesen kann." };
    alsHeft(a.id);
  }
  showOnTablet(unit, { kind: "aufgabe", assignmentId: a.id });
  pushLive(unit.id);
  revalidatePath(`/einheiten/${unit.id}`);
  return {};
}

/** „Lieber tippen“: die Übung, die gerade als Heft läuft, kommt mit Antwortfeldern (solange sie nicht abgegeben ist). */
export async function lieberTippenAction(unitId: number): Promise<{ fehler?: string }> {
  const { unit } = await managedRunningUnit(unitId);
  const a = currentAssignment(unit.id, unit.device_view);
  if (!a || !heftAufheben(a.id)) return { fehler: "Das Heft ist schon abgegeben." };
  showOnTablet(unit, { kind: "aufgabe", assignmentId: a.id });
  pushLive(unit.id);
  revalidatePath(`/einheiten/${unit.id}`);
  return {};
}

/**
 * "Auf Whiteboard": the current exercise goes onto the board with all its tasks (not only the open one; what is
 * already there stays once) and the tablet switches to it. The teacher's page then opens the board.
 */
export async function currentTaskToBoardAction(unitId: number) {
  const { unit } = await managedRunningUnit(unitId);
  const a = currentAssignment(unit.id, unit.device_view);
  if (a) uebungAufsWhiteboard(unit.id, a.id);
  showOnTablet(unit, { kind: "tafel" });
}

/**
 * „Passende Aufgaben erstellen“ im KI-Hinweis: zwei neue Aufgaben zu dem, was die KI zuletzt sah. Sie kommen als Vorschau in den
 * Hinweis (lib/ki-nachschub.ts); an den Schüler gehen sie erst mit „Senden“ dort. Eigene Vokabeln (ohne KI) gehen gleich.
 */
export async function newExerciseAction(unitId: number): Promise<{ ok?: string; error?: string }> {
  const { t, unit } = await managedRunningUnit(unitId);
  const out = await newExerciseForUnit(unit.id, t.id);
  revalidatePath(`/einheiten/${unit.id}`);
  if (!out.ok) return { error: out.error };
  if ("vorschau" in out) return {};
  noteActivity(unit.student_id);
  return { ok: "Neue Aufgaben aus den eigenen Vokabeln gesendet." };
}
