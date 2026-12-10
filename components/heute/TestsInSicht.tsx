import Link from "next/link";
import { CalendarClock, Loader2, TriangleAlert } from "lucide-react";
import { TestAmpel } from "@/components/TestAmpel";
import { datumLabel } from "@/lib/planung/zeit";
import type { TestInSicht } from "@/lib/testplan";

const firstName = (n: string) => n.split(" ")[0];

/**
 * „Tests in den nächsten 14 Tagen“ auf Heute (lib/testplan.ts `testsInSicht`): je Test eine Zeile mit Schüler, Fach, Tag, der
 * Ampel je Thema (wenn es ein Test-Paket gibt) und den Einheiten, die bis dahin noch bleiben. Eine Zeile führt zum Test-Paket,
 * ohne Paket zu „Test steht an“ mit diesem Test schon gewählt.
 */
export function TestsInSichtListe({ tests }: { tests: TestInSicht[] }) {
  return (
    <ul className="-mx-5 -mb-4 grid divide-y divide-line border-t border-line" data-testid="tests-in-sicht">
      {tests.map((t) => {
        const href = t.paket ? `/schueler/${t.studentId}/stoff/${t.paket.id}` : `/schueler/${t.studentId}/test-steht-an?pruefung=${t.pruefung.id}`;
        const n = t.einheiten.length;
        return (
          <li key={t.pruefung.id} data-testid="test-in-sicht">
            <Link href={href} className="grid gap-2 px-5 py-3 hover:bg-panel/60 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:items-center sm:gap-4">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 text-[15.5px] font-semibold">
                  <CalendarClock size={16} className="shrink-0 text-accent" aria-hidden />
                  {firstName(t.name)} <span className="font-normal text-ink-2">· {t.pruefung.subject}</span>
                </p>
                <p className="num mt-0.5 text-[13.5px] text-ink-2">
                  {t.pruefung.kind || "Test"} am {datumLabel(t.pruefung.date)} · <span className={t.tage.tage <= 2 ? "font-semibold text-amber" : ""}>{t.tage.text}</span>
                </p>
              </div>
              <div className="grid min-w-0 gap-1.5">
                {t.ampel ? (
                  <TestAmpel ampel={t.ampel} kurz />
                ) : t.paket?.status === "laeuft" ? (
                  <p className="flex items-center gap-2 text-[14px] text-ink-2">
                    <Loader2 size={15} className="animate-spin" aria-hidden /> Das Test-Paket wird gerade gebaut.
                  </p>
                ) : t.paket ? (
                  <p className="text-[14px] text-ink-2">Das Test-Paket ist fertig und wartet auf „Alles übernehmen“.</p>
                ) : (
                  <p className="text-[14px] text-ink-2">Noch kein Test-Paket. Tippen, dann Fotos vom Stoff: die App baut es.</p>
                )}
                {t.warnung ? (
                  <p className={`flex items-start gap-1.5 text-[13.5px] ${t.warnung.stufe === "rot" ? "font-semibold text-red" : "text-amber"}`} data-testid="test-in-sicht-warnung">
                    <TriangleAlert size={14} className="mt-0.5 shrink-0" aria-hidden /> {t.warnung.text}
                  </p>
                ) : (
                  t.tage.tage > 0 && (
                    <p className="num text-[13.5px] text-ink-3">
                      {n === 0 ? "keine Einheit mehr bis dahin" : n === 1 ? `noch eine Einheit: ${t.einheiten[0].heute ? "heute" : datumLabel(t.einheiten[0].datum)}` : `noch ${n} Einheiten, die nächste ${t.einheiten[0].heute ? "heute" : datumLabel(t.einheiten[0].datum)}`}
                    </p>
                  )
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
