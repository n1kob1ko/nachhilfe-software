import { deviceContext } from "@/lib/device-context";
import { duellTeilnehmer } from "@/lib/duelle";
import { activeLaptop } from "@/lib/laptop";
import { parseView, showOnTablet, unitAssignment, unitText } from "@/lib/live";
import { uebungAufsWhiteboard } from "@/lib/tafel-senden";

/** The student switches between the exercises, a Textarbeit, the whiteboard and the Lernspiele on the tablet. */
export async function GET(request: Request) {
  // a prefetch is no tap: it must not switch the tablet
  if (request.headers.get("next-router-prefetch") || /prefetch/i.test(request.headers.get("sec-purpose") ?? request.headers.get("purpose") ?? "")) {
    return new Response(null, { status: 204 });
  }
  const ctx = await deviceContext();
  const view = parseView(new URL(request.url).searchParams.get("zu") ?? "");
  // a presentation only ever comes from the teacher (app/praesentation-actions.ts)
  // Lernspiele: jedes Spiel geht, gespielt wird für den Schüler der Einheit (app/lernspiel-actions.ts)
  // ein Live-Duell nur, wenn der Schüler dieses Tablets mitspielt
  const imDuell = (id: number) => {
    const z = duellTeilnehmer(id);
    return Boolean(ctx?.student && z && (z.von === ctx.student.id || z.gegen === ctx.student.id));
  };
  const allowed = view.kind === "praesentation" ? false : view.kind === "duell" ? imDuell(view.id) : view.kind === "aufgabe" ? unitAssignment(ctx?.unit?.id ?? 0, view.assignmentId) : view.kind === "text" ? ctx?.unit && unitText(ctx.unit, view.textId) : true;
  // while the student works on a laptop the tablet only opens and leaves the board, it never moves the laptop on
  const laptop = ctx?.unit ? activeLaptop(ctx.unit.id) : null;
  const tabletOnly = !laptop || view.kind === "tafel" || (view.kind === "start" && ctx?.unit?.device_view === "tafel");
  if (ctx?.unit && allowed && tabletOnly) {
    // „Ich rechne am Whiteboard · Whiteboard öffnen“ in einer Übung: ihre Aufgaben kommen mit aufs Whiteboard, sonst steht dort
    // keine Angabe (niko, 29.11.2026: „es ist nur ein whiteboard und ich weiß die angabe nicht mehr“)
    const vorher = parseView(ctx.unit.device_view);
    if (view.kind === "tafel" && vorher.kind === "aufgabe" && unitAssignment(ctx.unit.id, vorher.assignmentId)) uebungAufsWhiteboard(ctx.unit.id, vorher.assignmentId);
    showOnTablet(ctx.unit, view);
  }
  return new Response(null, { status: 303, headers: { Location: "/geraet", "Cache-Control": "no-store" } });
}
