"use server";

import { revalidatePath } from "next/cache";
import { requireTeacher } from "@/lib/auth";
import { archiviere, archivSchueler, holeZurueck, setzeBehalten, type ArchivArt } from "@/lib/lernkarten-archiv";
import { getStudent } from "@/lib/repo";

/** Lehrer-Seiten des Schülers und seine Schüler-App laden neu (lib/lernkarten-archiv.ts). */
function neuLaden(studentId: number) {
  revalidatePath(`/schueler/${studentId}`, "layout");
  const token = getStudent(studentId)?.access_token;
  if (token) revalidatePath(`/lernen/${token}`, "layout");
}

const ART = (a: string): ArchivArt | null => (a === "spielkarten" || a === "vokabeln" ? a : null);

/** „Ins Archiv“: von Hand, sofort. */
export async function insArchivAction(art: string, id: number) {
  await requireTeacher();
  const a = ART(art);
  const sid = a && archivSchueler(a, id);
  if (!a || !sid) return;
  archiviere(a, id, "hand");
  neuLaden(sid);
}

/** „Zurückholen“: wieder in der Liste und in der Schüler-App, der nächste Monat beginnt heute. */
export async function ausArchivAction(art: string, id: number) {
  await requireTeacher();
  const a = ART(art);
  const sid = a && archivSchueler(a, id);
  if (!a || !sid) return;
  holeZurueck(a, id);
  neuLaden(sid);
}

/** „Behalten“ an oder aus: mit „Behalten“ kommt nichts automatisch ins Archiv. */
export async function behaltenAction(art: string, id: number, ja: boolean) {
  await requireTeacher();
  const a = ART(art);
  const sid = a && archivSchueler(a, id);
  if (!a || !sid) return;
  setzeBehalten(a, id, ja);
  neuLaden(sid);
}
