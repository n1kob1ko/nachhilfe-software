/**
 * KI-Vorschlag für freie Antworten (lib/antwort-vorschlag.ts): die Liste „Zu bewerten“ bittet hier um die fehlenden Vorschläge.
 *
 * Ein Route-Handler und keine Server-Action, mit Absicht: Server-Actions laufen im Browser nacheinander, und ein Tipp auf
 * „Richtig“ soll nie hinter einer KI-Anfrage warten. Die Antwort sagt nur, dass fertig ist; die Liste lädt sich danach neu.
 */
import { NextResponse } from "next/server";
import { holeVorschlaege } from "@/lib/antwort-vorschlag";
import { requireTeacher } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const teacher = await requireTeacher();
  let body: { ids?: unknown; neu?: unknown };
  try {
    body = (await request.json()) as { ids?: unknown; neu?: unknown };
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
  await holeVorschlaege(ids, teacher.id, { neu: body.neu === true });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
