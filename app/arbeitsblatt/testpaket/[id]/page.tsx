import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageStyle, Sheet } from "@/components/arbeitsblatt/Sheet";
import { PrintButton } from "@/components/PrintButton";
import { buildSheet, readOptions } from "@/lib/arbeitsblatt";
import { requireTeacher } from "@/lib/auth";
import { datumLang, wienerDatum } from "@/lib/planung/zeit";
import * as repo from "@/lib/repo";
import { klassenLabel, stufeLabel } from "@/lib/school";
import { getStoffpaket, paketBlaetter } from "@/lib/stoffpaket";

type Params = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = { title: { absolute: "Übungsblätter bis zum Test" } };

/**
 * Alle **Übungsblätter für zu Hause** eines Test-Pakets in einem Ausdruck (lib/testpaket-nachschub.ts): jedes Blatt beginnt auf
 * einer neuen Seite und trägt seinen Tag im Titel. Ohne Namensfeld, denn die gelösten Blätter werden fotografiert und gehen als
 * Foto an die KI (wie lib/arbeitsblatt.ts `druckLinkZumFotografieren`). `?alle=1` druckt auch die Blätter vergangener Tage.
 */
export default async function TestpaketBlaetterPage({ params, searchParams }: Params) {
  await requireTeacher();
  const p = getStoffpaket(Number((await params).id));
  if (!p || p.art !== "test") notFound();
  const sp = await searchParams;
  const student = repo.getStudent(p.student_id);
  const heute = wienerDatum();
  const blaetter = paketBlaetter(p).filter((b) => b.rolle === "tag" && (sp.alle === "1" || !b.datum || b.datum >= heute));
  const names = new Map<string, string | null>();
  const skillName = (sid: string) => {
    if (!names.has(sid)) names.set(sid, repo.getSkill(sid)?.name ?? null);
    return names.get(sid)!;
  };
  const docs = blaetter
    .map((b) => {
      const w = repo.getWorksheet(b.id);
      if (!w) return null;
      const title = b.datum ? `Übungsblatt für ${datumLang(b.datum)}` : "Übungsblatt für zu Hause";
      const o = readOptions({ ...sp, name: "0" }, title);
      const doc = buildSheet({ title, subject: w.subject, klasseLabel: w.klasse ? klassenLabel(w.school_type, w.klasse) : stufeLabel(w.grade), topic: p.thema || w.topic, studentName: null, tasks: repo.listTasks(w.id) }, skillName, o);
      return { id: b.id, doc, o };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  const zurueck = `/schueler/${p.student_id}/stoff/${p.id}`;
  return (
    <div className="ab-screen" style={{ display: "block" }}>
      <PageStyle o={{ pages: false, title: "Übungsblätter bis zum Test" }} />
      <div className="no-print flex flex-wrap items-center gap-3 border-b border-line bg-surface px-5 py-3" data-testid="tagblaetter-kopf">
        <Link href={zurueck} className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} aria-hidden /> Zum Test-Paket
        </Link>
        <p className="min-w-0 flex-1 text-[15px]">
          {docs.length === 1 ? "Ein Übungsblatt" : `${docs.length} Übungsblätter`} für {student?.name.split(" ")[0] ?? "zu Hause"}, jedes auf einer eigenen Seite. Ohne Namensfeld, weil die gelösten Blätter fotografiert werden.
        </p>
        <PrintButton label="Alle drucken" />
      </div>
      <main className="ab-preview">
        {docs.length ? (
          docs.map((d, i) => (
            <div key={d.id} style={i < docs.length - 1 ? { breakAfter: "page", marginBottom: 24 } : undefined} data-testid="tagblatt-seite">
              <Sheet doc={{ ...d.doc, probe: null, heft: null }} o={d.o} />
            </div>
          ))
        ) : (
          <p className="ab-empty no-print">Es gibt kein Übungsblatt für heute oder später. Im Test-Paket kannst du welche erstellen.</p>
        )}
      </main>
    </div>
  );
}
