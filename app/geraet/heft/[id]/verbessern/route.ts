import { currentDevice } from "@/lib/devices";
import { heftAmGeraet, starteVerbesserung } from "@/lib/heft";

export const dynamic = "force-dynamic";

/** „Verbessern“ im geprüften PDF-Heft am Tablet (lib/heft.ts `starteVerbesserung`): die falschen Aufgaben gehen wieder auf. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const device = await currentDevice();
  if (!device) return Response.json({ error: "Dieses Tablet ist nicht verbunden." }, { status: 401 });
  const h = heftAmGeraet(Number((await params).id), device.teacher_id);
  if (!h) return Response.json({ error: "Dieses Heft gibt es hier nicht." }, { status: 404 });
  const out = starteVerbesserung(h.assignmentId);
  return "fehler" in out ? Response.json({ error: out.fehler }, { status: 409 }) : Response.json(out);
}
