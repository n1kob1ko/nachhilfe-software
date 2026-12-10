"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import * as repo from "@/lib/repo";
import { getStoffpaket, starteStoffpaket, uebernimmStoffpaket, verwirfStoffpaket } from "@/lib/stoffpaket";

const seite = (studentId: number, id: number, q = "") => `/schueler/${studentId}/stoff/${id}${q ? `?${q}` : ""}`;

/** „Alles übernehmen“ (lib/stoffpaket.ts uebernimmStoffpaket). */
export async function uebernimmStoffpaketAction(id: number) {
  const t = await requireTeacher();
  const p = getStoffpaket(id);
  if (!p) redirect("/");
  const out = uebernimmStoffpaket(id, t.id);
  revalidatePath(`/schueler/${p.student_id}`);
  revalidatePath("/");
  if ("fehler" in out) redirect(seite(p.student_id, id, `fehler=${encodeURIComponent(out.fehler)}`));
  redirect(seite(p.student_id, id, out.ziel ? `ziel=${encodeURIComponent(out.ziel)}` : ""));
}

/** „Verwerfen“: Entwürfe weg, nichts beim Schüler. */
export async function verwirfStoffpaketAction(id: number) {
  await requireTeacher();
  const p = getStoffpaket(id);
  if (!p) redirect("/");
  verwirfStoffpaket(id);
  revalidatePath(`/schueler/${p.student_id}`);
  // ein Test-Paket kam von „Test steht an“; die eingetragene Prüfung bleibt im Kalender
  redirect(`/schueler/${p.student_id}/${p.art === "test" ? "test-steht-an" : "stoff"}?verworfen=1`);
}

/** „Noch einmal“ nach einem Fehler: dieselben Fotos, derselbe Text, dieselben Teile (kein Name war schon bestätigt). */
export async function nochmalStoffpaketAction(id: number) {
  const t = await requireTeacher();
  const p = getStoffpaket(id);
  if (!p) redirect("/");
  // ein Test-Paket bleibt eines, für dieselbe Prüfung
  const pruefung = p.art === "test" && p.pruefung_id ? repo.getTest(p.pruefung_id) : null;
  const out = starteStoffpaket({
    studentId: p.student_id,
    teacherId: t.id,
    unitId: p.unit_id,
    fach: p.fach,
    anweisung: p.anweisung,
    materialIds: p.dateien,
    teile: p.teile,
    keinName: true,
    ...(pruefung ? { test: { pruefungId: pruefung.id, datum: pruefung.date, art: pruefung.kind } } : {}),
  });
  if ("fehler" in out) redirect(seite(p.student_id, id, `fehler=${encodeURIComponent(out.fehler)}`));
  redirect(seite(p.student_id, out.id));
}
