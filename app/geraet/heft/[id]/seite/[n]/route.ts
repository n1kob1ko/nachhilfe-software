import fs from "node:fs";
import { currentTeacher } from "@/lib/auth";
import { currentDevice } from "@/lib/devices";
import { getHeft, heftAmGeraet } from "@/lib/heft";
import { pdfHeftInfo, seitenDatei } from "@/lib/pdf-heft-info";
import * as repo from "@/lib/repo";
import { canManageUnit, getUnit } from "@/lib/units";

export const dynamic = "force-dynamic";

const nein = () => new Response("Nicht gefunden.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

/**
 * Das Bild einer Seite eines PDF-Hefts (lib/pdf-heft.ts): für das Tablet der laufenden Einheit und für die Lehrkraft, die die
 * Einheit führt (ihr „Bildschirm von …“ lädt dieselbe Adresse). Sonst niemand; die Datei selbst hat keine öffentliche Adresse.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const p = await params;
  const assignmentId = Number(p.id);
  const n = Number(p.n);
  if (!Number.isInteger(assignmentId) || !Number.isInteger(n) || n < 1) return nein();
  const device = await currentDevice();
  let h = device ? heftAmGeraet(assignmentId, device.teacher_id) : null;
  if (!h) {
    const teacher = await currentTeacher();
    const heft = teacher ? getHeft(assignmentId) : null;
    const unit = heft?.unitId ? getUnit(heft.unitId) : null;
    if (teacher && heft && unit && canManageUnit(teacher, unit)) h = heft;
  }
  if (!h?.pdf || n > h.pdf.seiten.length) return nein();
  const a = repo.getAssignment(h.assignmentId);
  const info = a ? pdfHeftInfo(repo.getWorksheet(a.worksheet_id)?.settings) : null;
  if (!info) return nein();
  let data: Buffer;
  try {
    data = fs.readFileSync(seitenDatei(info.sha, n - 1));
  } catch {
    return nein();
  }
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=86400", "Content-Security-Policy": "default-src 'none'" } });
}
