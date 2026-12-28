import fs from "node:fs";
import { currentTeacher } from "@/lib/auth";
import { pdfHeftInfo, seitenDatei } from "@/lib/pdf-heft-info";
import * as repo from "@/lib/repo";

export const dynamic = "force-dynamic";

const nein = (status = 404, text = "Nicht gefunden.") =>
  new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

/**
 * Eine Seite eines PDF-Hefts (lib/pdf-heft.ts) für die Lehrkraft: die Übung zeigt damit das Blatt so, wie es am Tablet steht,
 * und der Ausdruck (app/arbeitsblatt) druckt die echten Seiten. Wie jedes Material nur für angemeldete Lehrkräfte.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const teacher = await currentTeacher();
  if (!teacher || teacher.must_change_password) return nein(401, "Nicht angemeldet.");
  const p = await params;
  const n = Number(p.n);
  const info = pdfHeftInfo(repo.getWorksheet(Number(p.id))?.settings);
  if (!info || !Number.isInteger(n) || n < 1 || n > info.seiten.length) return nein();
  let data: Buffer;
  try {
    data = fs.readFileSync(seitenDatei(info.sha, n - 1));
  } catch {
    return nein();
  }
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=86400", "Content-Security-Policy": "default-src 'none'" } });
}
