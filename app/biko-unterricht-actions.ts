"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { bikoAn, kindAntwort, kindNichtVerstanden, kindWeiter, schalteAus, schalteEin, takt } from "@/lib/biko-unterricht";
import { deviceContext } from "@/lib/device-context";
import { canManageUnit, getUnit } from "@/lib/units";

/**
 * „Biko unterrichtet“ (lib/biko-unterricht.ts): der Schalter der Lehrkraft in der laufenden Einheit, und was das Kind auf
 * Bikos Bildschirm am Tablet tippt. Das Tablet erreicht immer nur die laufende Einheit seines Lehrers (lib/device-context.ts).
 */
async function meineEinheit(unitId: number) {
  const t = await requireTeacher();
  const unit = getUnit(unitId);
  if (!unit) redirect("/einheiten");
  if (!canManageUnit(t, unit)) redirect(`/einheiten/${unitId}?fremd=1`);
  return unit;
}

/** „Biko unterrichten lassen“: Biko beginnt dort, wo der geführte Ablauf steht. */
export async function bikoAnAction(unitId: number) {
  await meineEinheit(unitId);
  // Stufe 1: den Schalter hat vorerst nur die Verwaltung (components/einheit/Gefuehrt.tsx)
  const t = await requireTeacher();
  const out = t.is_admin ? schalteEin(unitId) : { fehler: "Biko unterrichten lassen kann vorerst nur die Verwaltung." };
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
