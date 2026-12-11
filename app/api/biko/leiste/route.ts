import { revalidatePath } from "next/cache";
import { currentTeacher } from "@/lib/auth";
import { ablehnen, BEISPIELE, einloesen, fuehreAus, istWerkzeug, sagen, saubereArgs, type Antwort } from "@/lib/biko-leiste/werkzeuge";
import type { Offen } from "@/lib/biko-leiste/verstehen";

export const dynamic = "force-dynamic";

/**
 * Die Tür der Biko-Leiste (Chrome-Erweiterung, docs/biko-leiste.md). Sie gehört zur angemeldeten Lehrkraft: dieselbe
 * Sitzung wie die Seiten, kein eigener Schlüssel. Mit Bikos Server (`/api/biko`, BIKO_TOKEN) hat sie nichts zu tun.
 *
 * Schreiben geht nur mit dem Kopf `X-Biko-Leiste`: eine fremde Webseite kann ihn nicht setzen, ohne dass der Browser
 * vorher fragt (und die Sitzung ist `SameSite=Lax`, eine fremde Seite schickt sie bei POST gar nicht mit).
 */
const antwort = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function lehrkraft() {
  const t = await currentTeacher();
  return t && !t.must_change_password ? t : null;
}

const ANMELDEN = { fehler: "anmelden", text: "Bitte melde dich zuerst in DreamStudy an." };

export async function GET() {
  const t = await lehrkraft();
  if (!t) return antwort(401, ANMELDEN);
  return antwort(200, { ok: true, name: t.name, verwaltung: Boolean(t.is_admin), beispiele: BEISPIELE });
}

function offenAus(roh: unknown): Offen | null {
  const o = roh as { werkzeug?: unknown; args?: unknown } | null;
  return o && istWerkzeug(o.werkzeug) ? { werkzeug: o.werkzeug, args: saubereArgs(o.args) } : null;
}

export async function POST(request: Request) {
  if (request.headers.get("x-biko-leiste") !== "1") return antwort(400, { fehler: "kopf" });
  const t = await lehrkraft();
  if (!t) return antwort(401, ANMELDEN);
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return antwort(400, { fehler: "json" });
  }

  let a: Antwort;
  if (body.art === "sagen" && typeof body.text === "string") a = sagen(t, body.text, offenAus(body.offen));
  else if (body.art === "aufruf" && istWerkzeug(body.werkzeug)) a = fuehreAus(t, body.werkzeug, saubereArgs(body.args));
  else if (body.art === "ok" && typeof body.id === "string") a = einloesen(t, body.id);
  else if (body.art === "nein" && typeof body.id === "string") a = ablehnen(t, body.id);
  else return antwort(400, { fehler: "art" });

  // was Biko am Plan geändert hat, zeigen die Seiten sofort (wie app/planung-actions.ts)
  if (a.oeffnen?.startsWith("/planung")) {
    for (const p of ["/planung", "/planung/drucken", "/"]) revalidatePath(p);
    revalidatePath("/lernen/[token]", "page");
  }
  return antwort(200, a);
}
