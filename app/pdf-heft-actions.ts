"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { liesPdfHeftNeu, PdfHeftFehler, sendePdfHeft, verknuepfePdfHeft } from "@/lib/pdf-heft";
import * as repo from "@/lib/repo";
import { canManageUnit, getUnit } from "@/lib/units";

/** Ein bereitgelegtes PDF-Heft (lib/pdf-heft.ts) in der laufenden Einheit ans Tablet; danach zurück in den Unterricht. */
export async function pdfHeftSendenAction(unitId: number, worksheetId: number, formData?: FormData) {
  const teacher = await requireTeacher();
  const unit = getUnit(unitId);
  if (!unit || !canManageUnit(teacher, unit)) redirect("/");
  // „Als Probe-Schularbeit“: wie ein Test (leere Aufgaben 0 Punkte, keine Tipps, kein Verbessern)
  const out = sendePdfHeft(unit.id, worksheetId, { test: formData?.get("test") === "1" });
  if ("fehler" in out) redirect(`/heft-aus-pdf?einheit=${unit.id}&fehler=${encodeURIComponent(out.fehler)}`);
  revalidatePath(`/einheiten/${unit.id}`);
  redirect(`/einheiten/${unit.id}`);
}

/** Darf diese Lehrkraft das PDF-Heft ändern: es gehört einem Schüler, den sie sehen darf (wie die Seite der Übung). */
async function pdfHeftDerLehrkraft(worksheetId: number) {
  const teacher = await requireTeacher();
  const w = repo.getWorksheet(worksheetId);
  if (!w || w.student_id == null) redirect("/");
  return { teacher, w };
}

/**
 * „Aufgaben neu lesen“ auf der Seite der Übung (lib/pdf-heft.ts `liesPdfHeftNeu`): die Aufgaben noch einmal aus dem PDF, mit der KI
 * (`ki` = 1) oder aus dem Text; ein abgegebenes Heft wird danach neu geprüft. Dazu die Prüfung, zu der es gehört.
 */
export async function pdfHeftNeuLesenAction(worksheetId: number, formData: FormData) {
  const { teacher, w } = await pdfHeftDerLehrkraft(worksheetId);
  let meldung = "";
  try {
    const out = await liesPdfHeftNeu({ worksheetId: w.id, teacherId: teacher.id, ki: formData.get("ki") === "1", testId: Number(formData.get("pruefung")) || null });
    meldung = `Neu gelesen: ${out.aufgaben} Aufgaben${out.punkte != null ? `, ${String(out.punkte).replace(".", ",")} Punkte` : ""}.${out.neuGeprueft ? ` ${out.neuGeprueft === 1 ? "Das abgegebene Heft wurde" : `${out.neuGeprueft} abgegebene Hefte wurden`} neu geprüft.` : ""}`;
  } catch (e) {
    const satz = e instanceof PdfHeftFehler ? e.message : "Das Neu-Lesen hat nicht geklappt. Bitte noch einmal.";
    if (!(e instanceof PdfHeftFehler)) console.error("pdf-heft neu lesen", e);
    redirect(`/uebungen/${w.id}?fehler=${encodeURIComponent(satz)}#pdf-heft-aufgaben`);
  }
  revalidatePath(`/uebungen/${w.id}`);
  revalidatePath(`/schueler/${w.student_id}`);
  redirect(`/uebungen/${w.id}?meldung=${encodeURIComponent(meldung)}#pdf-heft-aufgaben`);
}

/** Die Prüfung eines PDF-Hefts wählen oder lösen, ohne neu zu lesen. */
export async function pdfHeftPruefungAction(worksheetId: number, formData: FormData) {
  const { w } = await pdfHeftDerLehrkraft(worksheetId);
  try {
    verknuepfePdfHeft(w.id, Number(formData.get("pruefung")) || null);
  } catch (e) {
    redirect(`/uebungen/${w.id}?fehler=${encodeURIComponent(e instanceof PdfHeftFehler ? e.message : "Das hat nicht geklappt.")}#pdf-heft-aufgaben`);
  }
  revalidatePath(`/uebungen/${w.id}`);
  redirect(`/uebungen/${w.id}?meldung=${encodeURIComponent("Gespeichert.")}#pdf-heft-aufgaben`);
}
