import { FileText, Send } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PdfHeftHochladen } from "@/components/PdfHeftHochladen";
import { formatDate, PageHeader } from "@/components/ui";
import { pdfHeftSendenAction } from "@/app/pdf-heft-actions";
import { requireTeacher } from "@/lib/auth";
import { keinNameBestaetigt } from "@/lib/kein-name";
import { listePdfHefte, pdfHeftGeht } from "@/lib/pdf-heft";
import * as repo from "@/lib/repo";
import { canManageUnit, getUnit } from "@/lib/units";

export const metadata = { title: "Eigenes PDF als Heft" };

/** Die Prüfungen des Schülers, zu denen ein Heft gehören kann: geplante und die der letzten zwei Monate, die nächste zuerst. */
function pruefungenZurWahl(studentId: number): { id: number; label: string }[] {
  const ab = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);
  return repo
    .listTests(studentId)
    .filter((t) => t.status !== "abgesagt" && t.date >= ab)
    .sort((x, y) => (x.date < y.date ? -1 : 1))
    .map((t) => ({ id: t.id, label: `${t.title || t.kind || "Prüfung"} ${t.subject} am ${formatDate(t.date, { day: "numeric", month: "short" })}`.replace(/\s+/g, " ") }));
}

/**
 * **Eigenes PDF als Heft** (lib/pdf-heft.ts; niko, 21.12.2026): ein Blatt aus Claude oder von anderswo hochladen, der Schüler
 * schreibt am Tablet mit dem Stift direkt hinein, die KI prüft beim „Fertig“. Aus der laufenden Einheit (`einheit`) geht es gleich
 * ans Tablet, aus dem Profil (`schueler`) liegt es bereit, ohne beides wählt die Lehrkraft den Schüler. Darunter die letzten
 * PDF-Hefte des Schülers.
 */
export default async function HeftAusPdfPage({ searchParams }: { searchParams: Promise<{ schueler?: string; einheit?: string; fehler?: string }> }) {
  const teacher = await requireTeacher();
  const sp = await searchParams;
  const unit = sp.einheit ? getUnit(Number(sp.einheit)) : null;
  if (sp.einheit && !unit) notFound();
  if (unit && !canManageUnit(teacher, unit)) redirect(`/einheiten/${unit.id}?fremd=1`);
  const laeuft = unit?.status === "gestartet" ? unit : null;
  const student = repo.getStudent(unit ? unit.student_id : Number(sp.schueler)) ?? null;
  if (sp.schueler && !student) notFound();
  const vorname = student?.name.split(" ")[0] ?? "";
  const geht = laeuft ? pdfHeftGeht(laeuft) : null;
  const hefte = student ? listePdfHefte(student.id) : [];
  const faecher = student?.subjects.length ? student.subjects : ["Mathematik", "Deutsch", "Englisch"];
  const back = laeuft ? { href: `/einheiten/${laeuft.id}`, label: "Unterricht" } : student ? { href: `/schueler/${student.id}`, label: student.name } : { href: "/mehr", label: "Erweitert" };

  return (
    <div className="max-w-[760px]">
      <PageHeader
        title="Eigenes PDF als Heft"
        back={back}
        subtitle={student ? `Für ${student.name}` : undefined}
        info="Ein Blatt, das du in Claude oder woanders als PDF gemacht hast. Am Tablet schreibt der Schüler mit dem Stift direkt auf die Seiten, wie auf Papier. Beim „Fertig“ liest die KI alles und prüft es, mit deinen Lösungen, wenn es welche gibt; Unsicheres landet bei dir unter „Zu bewerten“. Biko schickt ein bereitgelegtes Heft im Unterricht selbst und meldet dir das Ergebnis."
      />
      {sp.fehler && (
        <p className="mb-4 rounded-xl bg-red-wash px-4 py-3 text-[15px] font-semibold text-red" role="alert">
          {sp.fehler}
        </p>
      )}
      <PdfHeftHochladen
        schueler={student ? { id: student.id, name: student.name } : null}
        schuelerListe={student ? [] : repo.listStudents().map((s) => ({ id: s.id, name: s.name, faecher: s.subjects }))}
        faecher={faecher}
        fach={laeuft?.subject ?? faecher[0] ?? ""}
        einheit={laeuft ? { id: laeuft.id, keinName: keinNameBestaetigt(laeuft), stiftGrund: geht && !geht.ok ? geht.grund : null } : null}
        pruefungen={student ? pruefungenZurWahl(student.id) : []}
      />
      {hefte.length > 0 && (
        <section className="mt-8" data-testid="pdf-hefte-liste">
          <h2 className="mb-2 text-[17px] font-semibold">PDF-Hefte von {vorname}</h2>
          <ul className="panel divide-y divide-line px-4">
            {hefte.map((h) => {
              const hier = laeuft ? h.gesendetIn.includes(laeuft.id) : false;
              return (
                <li key={h.worksheetId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                  <FileText size={18} className="shrink-0 text-accent" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <Link href={`/uebungen/${h.worksheetId}`} className="font-medium hover:underline">
                      {h.titel}
                    </Link>
                    <span className="block text-[13.5px] text-ink-3">
                      {formatDate(h.erstellt, { day: "numeric", month: "short" })} · {h.seiten === 1 ? "1 Seite" : `${h.seiten} Seiten`} · {h.aufgaben} Aufgaben ·{" "}
                      {hier ? "in dieser Einheit gesendet" : h.gesendetIn.length ? "schon im Unterricht gemacht" : "liegt bereit"}
                    </span>
                  </span>
                  {laeuft && geht?.ok && !hier && (
                    <form action={pdfHeftSendenAction.bind(null, laeuft.id, h.worksheetId)} className="flex flex-wrap gap-2">
                      <button className="btn btn-secondary btn-sm" data-testid="pdf-heft-senden">
                        <Send size={15} aria-hidden /> Ans Tablet
                      </button>
                      <button className="btn btn-ghost btn-sm" name="test" value="1" data-testid="pdf-heft-senden-test" title="Leere Aufgaben zählen 0 Punkte, keine Tipps, kein Verbessern">
                        Als Probe-Schularbeit
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
