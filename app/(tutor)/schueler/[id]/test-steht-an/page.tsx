import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Loader2 } from "lucide-react";
import { StoffpaketForm } from "@/components/StoffpaketForm";
import { TestAmpel } from "@/components/TestAmpel";
import { PaketAngebote } from "@/components/test/PaketKopie";
import { PageHeader, Pill } from "@/components/ui";
import { requireTeacher } from "@/lib/auth";
import { einheitFuerKeinName, keinNameBestaetigt } from "@/lib/kein-name";
import { PRUEFUNGSARTEN } from "@/lib/pruefungsarten";
import * as repo from "@/lib/repo";
import { faecherZurWahl, kostenSchaetzung, stoffpaketMoeglich, vorschlagFach } from "@/lib/stoffpaket";
import { ampelVon, eingetrageneTests, tageBis, testpaketeVon } from "@/lib/testpaket";
import { kopieAngebote } from "@/lib/testpaket-kopie";
import { wienerDatum } from "@/lib/planung/zeit";
import { runningUnitForStudent } from "@/lib/units";
import { materialZurWahl } from "@/lib/vorgabe";

export const metadata = { title: "Test steht an" };

/** Die Arten für einen neuen Test: „Test“ zuerst, dann die übrigen echten Prüfungen (ohne Mitarbeit und Zeugnis). */
const ARTEN = ["Test", ...PRUEFUNGSARTEN.filter((a) => a !== "Test" && a !== "Mitarbeit" && a !== "Zeugnis")];

/**
 * „Test steht an“ (lib/testpaket.ts): Fach, Datum und Fotos vom Stoff, daraus baut die App das Test-Paket. Das Datum ist frei
 * wählbar; ist im Fach schon ein Test eingetragen, steht sein Datum schon da. Darunter die Test-Pakete des Schülers mit Ampel.
 */
export default async function TestStehtAnPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pruefung?: string; verworfen?: string; fehler?: string }> }) {
  const teacher = await requireTeacher();
  const student = repo.getStudent(Number((await params).id));
  if (!student) notFound();
  const sp = await searchParams;
  const laufend = runningUnitForStudent(student.id);
  const unit = laufend ? einheitFuerKeinName(laufend.id, student.id, teacher) : null;
  const geht = stoffpaketMoeglich({ studentId: student.id, dateien: 0 });
  const eingetragen = eingetrageneTests(student.id);
  const pakete = testpaketeVon(student.id);
  const first = student.name.split(" ")[0];
  const heute = wienerDatum();
  return (
    <>
      <PageHeader
        title={`Test steht an: ${student.name}`}
        back={{ href: laufend ? `/einheiten/${laufend.id}` : `/schueler/${student.id}`, label: laufend ? "Einheit" : student.name }}
        subtitle={`Fach und Datum wählen, den Stoff fotografieren. Die App baut daraus Lernzettel, Kurzcheck, Übungen, Probetest und Spielkarten und zeigt danach je Thema, wo ${first} steht.`}
      />
      <div className="grid max-w-[900px] grid-cols-1 gap-6">
        {sp.verworfen && <p className="rounded-2xl bg-panel px-4 py-3 text-[15px] text-ink-2">Verworfen. Beim Schüler ist nichts davon angekommen. Der Test bleibt bei den Prüfungen eingetragen.</p>}
        {sp.fehler && (
          <p role="alert" className="rounded-2xl bg-red-wash px-4 py-3 text-[15px] text-red">
            {sp.fehler}
          </p>
        )}
        {/* ein anderer Schüler derselben Schulstufe hat das Paket schon: übernehmen statt noch einmal bauen */}
        <PaketAngebote studentId={student.id} name={first} angebote={kopieAngebote(student)} />
        <section className="panel px-5 py-5">
          <StoffpaketForm
            studentId={student.id}
            unitId={unit?.id ?? null}
            faecher={faecherZurWahl(student)}
            fach={vorschlagFach(student)}
            material={materialZurWahl(student.id).map(({ id, titel, art, datum }) => ({ id, titel, art, datum }))}
            keinNameBestaetigt={keinNameBestaetigt(unit)}
            kosten={kostenSchaetzung({ test: true })}
            gesperrt={geht.ok ? null : geht.grund}
            test={{ heute, eingetragen, arten: ARTEN, pruefungId: Number(sp.pruefung) || null }}
          />
        </section>
        {pakete.length > 0 && (
          <section className="grid grid-cols-1 gap-2" aria-label="Test-Pakete" data-testid="test-pakete">
            <h2 className="text-[16px] font-semibold">Test-Pakete von {first}</h2>
            <ul className="panel divide-y divide-line">
              {pakete.map(({ paket: p, pruefung }) => {
                const wann = pruefung ? tageBis(pruefung.date, heute) : null;
                return (
                  <li key={p.id}>
                    <Link href={`/schueler/${student.id}/stoff/${p.id}`} className="treffer grid gap-2 px-4 py-3 hover:bg-panel">
                      <span className="flex min-h-[28px] items-center gap-3">
                        {p.status === "laeuft" && <Loader2 size={16} className="shrink-0 animate-spin text-accent" aria-hidden />}
                        <span className="min-w-0 flex-1 truncate text-[15px]">
                          <span className="font-medium">{p.thema || "Test-Paket"}</span>
                          <span className="text-ink-3">
                            {" "}
                            · {p.fach}
                            {pruefung ? ` · ${pruefung.kind || "Prüfung"} am ${Number(pruefung.date.slice(8, 10))}.${Number(pruefung.date.slice(5, 7))}.` : ""}
                          </span>
                        </span>
                        {p.status === "laeuft" ? (
                          <Pill tone="accent">wird gebaut</Pill>
                        ) : p.status === "fehler" ? (
                          <Pill tone="red">nicht fertig</Pill>
                        ) : p.status === "fertig" ? (
                          <Pill tone="amber">zum Ansehen</Pill>
                        ) : (
                          wann && <Pill tone={wann.tage < 0 ? "neutral" : wann.tage <= 2 ? "amber" : "accent"}>{wann.text}</Pill>
                        )}
                        <ChevronRight size={16} className="shrink-0 text-ink-3" aria-hidden />
                      </span>
                      {(p.status === "fertig" || p.status === "uebernommen") && <TestAmpel ampel={ampelVon(p)} kurz />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
