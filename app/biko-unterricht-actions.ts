"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { NUR_VERWALTUNG, bikoFuer } from "@/lib/biko";
import { bikoAn, kindAntwort, kindNichtVerstanden, kindWeiter, neuerStoff, nimmArbeitJetzt, nimmPraesentation, schalteAus, schalteEin, schreibBiko, takt, waehleWunsch } from "@/lib/biko-unterricht";
import { entscheideTipp } from "@/lib/biko-heft-tipps";
import { deviceContext } from "@/lib/device-context";
import { notifyUnitTablets, pushLive } from "@/lib/live";
import * as repo from "@/lib/repo";
import { canManageUnit, getUnit } from "@/lib/units";

/**
 * „Biko unterrichtet“ (lib/biko-unterricht.ts): der Schalter der Lehrkraft in der laufenden Einheit, was sie Biko schreibt, und
 * was das Kind am Tablet in der Erklärung tippt (dort steht nichts von Biko). Das Tablet erreicht immer nur die laufende Einheit seines Lehrers (lib/device-context.ts).
 */
async function meineEinheit(unitId: number) {
  const t = await requireTeacher();
  const unit = getUnit(unitId);
  if (!unit) redirect("/einheiten");
  if (!canManageUnit(t, unit)) redirect(`/einheiten/${unitId}?fremd=1`);
  return unit;
}

/**
 * Biko gibt es nur für die Verwaltung (niko, 12.12.2026: „Biko nur Verwalter Profil“; lib/biko.ts `bikoFuer`): einschalten,
 * Biko schreiben, eine Präsentation geben, neuen Stoff hochladen. „Biko stoppen“ darf jede Lehrkraft der Einheit.
 */
async function meineEinheitMitBiko(unitId: number) {
  const unit = await meineEinheit(unitId);
  const t = await requireTeacher();
  if (!bikoFuer(t)) redirect(`/einheiten/${unitId}?ablauf=${encodeURIComponent(NUR_VERWALTUNG)}`);
  return unit;
}

/** „Biko unterrichten lassen“: Biko beginnt dort, wo der geführte Ablauf steht. */
export async function bikoAnAction(unitId: number) {
  await meineEinheitMitBiko(unitId);
  const out = schalteEin(unitId);
  if ("ok" in out) await takt(unitId);
  revalidatePath(`/einheiten/${unitId}`);
  redirect("fehler" in out ? `/einheiten/${unitId}?ablauf=${encodeURIComponent(out.fehler)}` : `/einheiten/${unitId}`);
}

/** „Übernehmen“: Biko hört sofort auf; der geführte Ablauf steht, wo Biko war. */
export async function bikoAusAction(unitId: number) {
  await meineEinheit(unitId);
  schalteAus(unitId);
  revalidatePath(`/einheiten/${unitId}`);
  redirect(`/einheiten/${unitId}`);
}

/**
 * Die Lehrkraft schreibt Biko in der Karte (`nachricht`) oder tippt einen der kurzen Aufträge darunter (`kurz`): ein Thema zum
 * Üben, „weiter“, „wie läuft es?“ … Biko antwortet im Protokoll der Karte; am Tablet erscheint davon nichts.
 */
export async function bikoSchreibAction(unitId: number, formData: FormData) {
  await meineEinheitMitBiko(unitId);
  const t = await requireTeacher();
  const text = String(formData.get("kurz") || formData.get("nachricht") || "").trim();
  if (text && bikoAn(unitId)) await schreibBiko(unitId, text, t.id);
  revalidatePath(`/einheiten/${unitId}`);
  redirect(`/einheiten/${unitId}`);
}

/**
 * „Biko nimmt diese Präsentation“ auf Bikos Karte: eine hochgeladene Präsentation (Mehr › Präsentationen) wird der Stoff dieser
 * Einheit, Biko geht sie am Tablet Folie für Folie durch.
 */
export async function bikoPraesentationAction(unitId: number, formData: FormData) {
  await meineEinheitMitBiko(unitId);
  const t = await requireTeacher();
  const id = Number(formData.get("praes"));
  if (Number.isInteger(id) && id > 0 && bikoAn(unitId)) await nimmPraesentation(unitId, id, t.id);
  revalidatePath(`/einheiten/${unitId}`);
  redirect(`/einheiten/${unitId}`);
}

/** „Neuen Stoff hochladen“ auf Bikos Karte: darunter erscheint die Karte zum Hochladen; Biko nimmt den Stoff, sobald er fertig ist. */
export async function bikoNeuerStoffAction(unitId: number) {
  await meineEinheitMitBiko(unitId);
  if (bikoAn(unitId)) await neuerStoff(unitId);
  revalidatePath(`/einheiten/${unitId}`);
  redirect(`/einheiten/${unitId}#ablauf-stoff`);
}

/**
 * „Fehler aus der Schularbeit üben“ auf Bikos Karte (lib/biko-arbeit.ts): die Fehler der eingelesenen Schularbeit werden der Stoff
 * dieser Einheit, mit Erklärung und Übungen.
 */
export async function bikoArbeitAction(unitId: number) {
  await meineEinheitMitBiko(unitId);
  if (bikoAn(unitId)) await nimmArbeitJetzt(unitId);
  revalidatePath(`/einheiten/${unitId}`);
  redirect(`/einheiten/${unitId}`);
}

/** Ein Vorschlag zu einem unsicheren Wunsch ist angetippt; `skillId` leer = „keines davon“. */
export async function bikoWunschWahlAction(unitId: number, wort: string, skillId: string) {
  await meineEinheitMitBiko(unitId);
  const t = await requireTeacher();
  if (bikoAn(unitId)) await waehleWunsch(unitId, wort, skillId || null, t.id);
  revalidatePath(`/einheiten/${unitId}`);
  redirect(`/einheiten/${unitId}`);
}

/** Die Einheit, die dieses Tablet zeigt, wenn Biko dort unterrichtet. */
async function amTablet(): Promise<number | null> {
  const ctx = await deviceContext();
  return ctx?.unit && bikoAn(ctx.unit.id) ? ctx.unit.id : null;
}

export async function bikoWeiterAction() {
  const unitId = await amTablet();
  if (unitId) await kindWeiter(unitId);
  revalidatePath("/geraet");
}

export async function bikoAntwortAction(antwort: string) {
  const unitId = await amTablet();
  if (unitId) await kindAntwort(unitId, String(antwort ?? ""));
  revalidatePath("/geraet");
}

export async function bikoNichtVerstandenAction() {
  const unitId = await amTablet();
  if (unitId) await kindNichtVerstanden(unitId);
  revalidatePath("/geraet");
}

/**
 * Hinweise zum Heft (lib/biko-heft-tipps.ts): einen freigeben (mit dem Text aus dem Feld, wenn die Lehrkraft ihn geändert hat) oder
 * weglassen; `taskId` null: alle, die noch warten. Ein freigegebener steht sofort am Tablet bei der Aufgabe, als „Tipp“.
 */
export async function bikoTippAction(unitId: number, assignmentId: number, taskId: number | null, was: "frei" | "weg", formData?: FormData) {
  const unit = await meineEinheitMitBiko(unitId);
  const a = repo.getAssignment(assignmentId);
  if (a && a.unit_id === unit.id) {
    const text = formData?.get("text");
    if (entscheideTipp(assignmentId, taskId, was, typeof text === "string" ? text : undefined)) {
      notifyUnitTablets(unit, "heft");
      pushLive(unit.id);
    }
  }
  revalidatePath(`/einheiten/${unitId}`);
  redirect(`/einheiten/${unitId}`);
}
