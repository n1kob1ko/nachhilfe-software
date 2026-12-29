import { revalidatePath } from "next/cache";
import { currentTeacher } from "@/lib/auth";
import { keinNameGilt } from "@/lib/kein-name";
import { MAX_UPLOAD_BYTES } from "@/lib/materials";
import { erstellePdfHeft, PdfHeftFehler, sendePdfHeft } from "@/lib/pdf-heft";
import { foreignRequest, notAllowed } from "@/lib/picture-story-routes";
import * as repo from "@/lib/repo";
import { canManageUnit, getUnit } from "@/lib/units";

export const dynamic = "force-dynamic";
// pdftoppm und, bei einem Scan, die KI: ein großes PDF braucht ein paar Sekunden
export const maxDuration = 120;

const fail = (error: string, status = 400) => Response.json({ error }, { status });

/**
 * Eigenes PDF als Heft (lib/pdf-heft.ts): das PDF (und auf Wunsch die Lösungen) kommen herein, die App macht daraus ein Heft für
 * den Schüler. In einer laufenden Einheit (`einheit`) geht es mit `senden` = 1 gleich ans Tablet; sonst liegt es bereit, und in
 * der nächsten Einheit bietet „Üben“ es zuerst an (Biko schickt es selbst). Ein Route Handler, weil PDFs größer sein können als
 * die Grenze einer Server Action; außerhalb des Proxys, darum prüft er die Anmeldung selbst.
 */
export async function POST(request: Request) {
  const teacher = await currentTeacher();
  if (!teacher || teacher.must_change_password) return notAllowed(401);
  if (foreignRequest(request)) return notAllowed();
  if (Number(request.headers.get("content-length") ?? 0) > 2 * MAX_UPLOAD_BYTES + 1024 * 1024) return fail("Das PDF ist zu groß.", 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Das PDF kam nicht vollständig an. Bitte noch einmal versuchen.");
  }
  const unit = form.get("einheit") ? getUnit(Number(form.get("einheit"))) : null;
  if (form.get("einheit") && (!unit || unit.status !== "gestartet")) return fail("Die Einheit läuft nicht mehr.", 404);
  if (unit && !canManageUnit(teacher, unit)) return notAllowed();
  const student = repo.getStudent(unit ? unit.student_id : Number(form.get("schueler")));
  if (!student) return fail("Bitte den Schüler wählen.", 404);
  const fach = String(form.get("fach") ?? "").trim() || unit?.subject || "";
  if (!fach) return fail("Bitte das Fach wählen.");
  const datei = form.get("datei");
  if (!(datei instanceof File) || !datei.size) return fail("Bitte das PDF wählen.");
  const loesung = form.get("loesung");
  // die Seiten gehen beim Prüfen an die KI: kein Name darauf (in der Einheit einmal je Einheit, lib/kein-name.ts)
  if (!keinNameGilt({ unitId: unit?.id ?? null, studentId: student.id, teacher, haken: form.get("keine_namen") === "1" })) return fail("Bitte bestätigen, dass auf dem Blatt kein Name steht.");
  try {
    const e = await erstellePdfHeft({
      studentId: student.id,
      teacherId: teacher.id,
      fach,
      titel: String(form.get("titel") ?? ""),
      datei: { name: datei.name, data: Buffer.from(await datei.arrayBuffer()) },
      loesung: loesung instanceof File && loesung.size ? { name: loesung.name, data: Buffer.from(await loesung.arrayBuffer()) } : null,
      unitId: unit?.id ?? null,
      testId: Number(form.get("pruefung")) || null,
    });
    let gesendet = false;
    let nichtGesendet = "";
    if (unit && form.get("senden") === "1") {
      const s = sendePdfHeft(unit.id, e.worksheetId, { test: form.get("test") === "1" });
      if ("fehler" in s) nichtGesendet = s.fehler;
      else gesendet = true;
      revalidatePath(`/einheiten/${unit.id}`);
    }
    revalidatePath(`/schueler/${student.id}`);
    return Response.json({ ...e, gesendet, nichtGesendet });
  } catch (err) {
    if (err instanceof PdfHeftFehler) return fail(err.message);
    console.error("pdf-heft", err);
    return fail("Aus dem PDF konnte kein Heft werden. Bitte noch einmal versuchen.", 500);
  }
}
