"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { resendAction } from "@/app/device-actions";
import { requireTeacher } from "@/lib/auth";
import { datumLabel } from "@/lib/planung/zeit";
import * as repo from "@/lib/repo";
import { getStoffpaket, setzeNachschub, verschiebeTest } from "@/lib/stoffpaket";
import { nimmEinschaetzungZurueck, schaetzeEin } from "@/lib/testpaket";
import { kopiereTestpaket } from "@/lib/testpaket-kopie";
import { gibMit, nachschubLaeuft, starteNachschub } from "@/lib/testpaket-nachschub";
import { runningUnitForStudent } from "@/lib/units";

/** Wohin es danach zurückgeht: nur eine Seite der App (Einheit oder Schüler), nie eine fremde Adresse. */
const ziel = (zurueck: string, studentId: number, paketId: number) => (/^\/(einheiten|schueler)\/[\w\-/]+(#[\w-]+)?$/.test(zurueck) ? zurueck : `/schueler/${studentId}/stoff/${paketId}`);

async function paketFuer(paketId: number) {
  const t = await requireTeacher();
  const p = getStoffpaket(paketId);
  if (!p || p.art !== "test") redirect("/");
  return { t, p };
}

/**
 * Neue Aufgaben zu einem Thema (`thema`) oder die Übungsblätter für zu Hause (`thema` leer), lib/testpaket-nachschub.ts. Kommt
 * sofort zurück; die Karte zeigt, was entsteht. Geht es nicht, steht der Grund auf der Karte.
 */
export async function nachschubAction(paketId: number, thema: string, zurueck: string) {
  const { t, p } = await paketFuer(paketId);
  const out = starteNachschub(paketId, thema ? { art: "thema", thema } : { art: "tage" }, t.id);
  if ("fehler" in out) setzeNachschub(paketId, { status: "fehler", was: thema ? `Neue Aufgaben zu „${thema}“` : "Übungsblätter für zu Hause", seit: new Date().toISOString(), fehler: out.fehler });
  revalidatePath("/", "layout");
  redirect(ziel(zurueck, p.student_id, p.id));
}

/**
 * „Test verschoben?“ auf der Karte des Test-Fahrplans: nur das Datum der Prüfung ändert sich, Paket, Ampel und Antworten bleiben
 * (lib/stoffpaket.ts `verschiebeTest`). Was dabei weggeräumt wurde oder warum es nicht ging, steht danach auf der Karte.
 */
export async function verschiebeTestAction(paketId: number, zurueck: string, formData: FormData) {
  const { p } = await paketFuer(paketId);
  const out = verschiebeTest(paketId, String(formData.get("datum") ?? ""));
  const seit = new Date().toISOString();
  // die Zeile für neue Aufgaben trägt auch diese Meldung; läuft dort gerade etwas, bleibt dessen Stand stehen
  if (!nachschubLaeuft(p)) {
    if ("fehler" in out) setzeNachschub(paketId, { status: "fehler", was: "Test verschieben", seit, fehler: out.fehler });
    else if (out.weg) setzeNachschub(paketId, { status: "fertig", was: `Der Test ist jetzt am ${datumLabel(out.datum)}.`, seit, hinweis: `${out.weg === 1 ? "Ein Übungsblatt für zu Hause war für einen Tag, an dem der Test schon vorbei ist. Es ist weg" : `${out.weg} Übungsblätter für zu Hause waren für Tage, an denen der Test schon vorbei ist. Sie sind weg`}, auch als Hausübung.` });
  }
  revalidatePath("/", "layout");
  redirect(ziel(zurueck, p.student_id, p.id));
}

/** Die Meldung vom letzten Nachschub wegräumen. */
export async function nachschubGelesenAction(paketId: number, zurueck: string) {
  const { p } = await paketFuer(paketId);
  if (p.nachschub?.status !== "laeuft") setzeNachschub(paketId, null);
  redirect(ziel(zurueck, p.student_id, p.id));
}

/** „Mitgeben“: die Übungsblätter für zu Hause werden Hausübungen, fällig an ihrem Tag. */
export async function gibMitAction(paketId: number, zurueck: string) {
  const { p } = await paketFuer(paketId);
  const unit = runningUnitForStudent(p.student_id);
  gibMit(paketId, { unitId: unit?.id ?? null });
  revalidatePath("/", "layout");
  redirect(ziel(zurueck, p.student_id, p.id));
}

/** „Mündlich geübt“: so saß das Thema im Gespräch (sicher, wackelt, fehlt). Gilt, bis wieder Antworten dazu kommen. */
export async function einschaetzenAction(paketId: number, thema: string, farbe: string, zurueck: string) {
  const { t, p } = await paketFuer(paketId);
  const unit = runningUnitForStudent(p.student_id);
  schaetzeEin(paketId, thema, farbe, { unitId: unit?.id ?? null, teacherId: t.id });
  revalidatePath("/", "layout");
  redirect(ziel(zurueck, p.student_id, p.id));
}

export async function einschaetzungWegAction(paketId: number, thema: string, zurueck: string) {
  const { p } = await paketFuer(paketId);
  nimmEinschaetzungZurueck(paketId, thema);
  revalidatePath("/", "layout");
  redirect(ziel(zurueck, p.student_id, p.id));
}

/** Das Blatt des nächsten Schritts ist noch nicht am Gerät angekommen: dieselbe Übung noch einmal zeigen, keine Kopie. */
export async function erneutSendenAction(paketId: number, assignmentId: number, zurueck: string) {
  const { p } = await paketFuer(paketId);
  await resendAction(assignmentId);
  revalidatePath("/", "layout");
  redirect(ziel(zurueck, p.student_id, p.id));
}

/**
 * „Auch für einen weiteren Schüler“ (lib/testpaket-kopie.ts): das fertige Test-Paket wird kopiert, ohne die KI zu fragen.
 * `zielFest` = der Schüler steht schon fest (das Angebot bei „Test steht an“), sonst kommt er aus dem Formular. Danach die
 * Seite der Kopie; geht es nicht, die Seite, von der der Tipp kam, mit dem Grund.
 */
export async function kopiereTestpaketAction(paketId: number, zielFest: number | null, formData: FormData) {
  const { t, p } = await paketFuer(paketId);
  const zielId = zielFest ?? Number(formData.get("ziel"));
  const datum = String(formData.get("datum") ?? "");
  const out = kopiereTestpaket(paketId, zielId, t.id, { datum });
  if ("fehler" in out) redirect(`${zielFest ? `/schueler/${zielFest}/test-steht-an` : `/schueler/${p.student_id}/stoff/${p.id}`}?fehler=${encodeURIComponent(out.fehler)}`);
  revalidatePath("/", "layout");
  const von = repo.getStudent(p.student_id)?.name.split(" ")[0] ?? "";
  const text = out.neu ? `Das Test-Paket${von ? ` von ${von}` : ""} steht jetzt auch hier bereit, ohne neue KI-Kosten. Der Lernzettel ist in der Schüler-App.` : "Dieses Test-Paket war schon da.";
  redirect(`/schueler/${zielId}/stoff/${out.id}?ziel=${encodeURIComponent(text)}`);
}
