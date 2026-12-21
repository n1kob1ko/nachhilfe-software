"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { sendePdfHeft } from "@/lib/pdf-heft";
import { canManageUnit, getUnit } from "@/lib/units";

/** Ein bereitgelegtes PDF-Heft (lib/pdf-heft.ts) in der laufenden Einheit ans Tablet; danach zurück in den Unterricht. */
export async function pdfHeftSendenAction(unitId: number, worksheetId: number) {
  const teacher = await requireTeacher();
  const unit = getUnit(unitId);
  if (!unit || !canManageUnit(teacher, unit)) redirect("/");
  const out = sendePdfHeft(unit.id, worksheetId);
  if ("fehler" in out) redirect(`/heft-aus-pdf?einheit=${unit.id}&fehler=${encodeURIComponent(out.fehler)}`);
  revalidatePath(`/einheiten/${unit.id}`);
  redirect(`/einheiten/${unit.id}`);
}
