import { Copy, Users } from "lucide-react";
import { kopiereTestpaketAction } from "@/app/testpaket-actions";
import { FormKnopf } from "@/components/FormKnopf";
import { datumLabel, tagAddieren, wienerDatum } from "@/lib/planung/zeit";
import type { KopieAngebot, KopieZiel } from "@/lib/testpaket-kopie";

const GRUPPE: Record<KopieZiel["gruppe"], string> = { jetzt: "Gerade in einer Einheit", stufe: "Gleiche Schulstufe", andere: "Alle anderen" };

/**
 * Am fertigen Test-Paket: „Auch für einen weiteren Schüler“ (lib/testpaket-kopie.ts). Wer gerade in einer Einheit sitzt, steht
 * zuerst und ist schon gewählt, dann die gleiche Schulstufe. Das Datum ist das des ersten Schülers und lässt sich ändern.
 */
export function PaketFuerWeitere({ paketId, name, ziele, datum }: { paketId: number; name: string; ziele: KopieZiel[]; datum: string | null }) {
  if (!ziele.length) return null;
  const heute = wienerDatum();
  const gruppen = (["jetzt", "stufe", "andere"] as const).map((g) => ({ g, liste: ziele.filter((z) => z.gruppe === g) })).filter((x) => x.liste.length);
  return (
    <section className="panel grid gap-3 px-5 py-4" aria-label="Auch für einen weiteren Schüler" data-testid="paket-kopie">
      <div className="flex items-center gap-2">
        <Users size={18} className="shrink-0 text-accent" aria-hidden />
        <h2 className="text-[16px] font-semibold">Lernt noch jemand denselben Stoff?</h2>
      </div>
      <form action={kopiereTestpaketAction.bind(null, paketId, null)} className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-[13rem] flex-1 gap-1">
          <span className="text-[13.5px] font-medium">Schüler</span>
          <select name="ziel" required defaultValue={ziele[0].id} className="input" style={{ minHeight: 44 }} data-testid="paket-kopie-ziel">
            {gruppen.map(({ g, liste }) => (
              <optgroup key={g} label={GRUPPE[g]}>
                {liste.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                    {z.klasse ? ` (${z.klasse})` : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-[13.5px] font-medium">Tag des Tests</span>
          <input type="date" name="datum" required defaultValue={datum && datum >= heute ? datum : ""} min={heute} max={tagAddieren(heute, 365)} className="input num" style={{ minHeight: 44 }} data-testid="paket-kopie-datum" />
        </label>
        <FormKnopf className="btn btn-secondary" icon={<Copy size={16} aria-hidden />} data-testid="paket-kopie-knopf">
          Auch für diesen Schüler
        </FormKnopf>
      </form>
      <p className="text-[13.5px] text-ink-3">
        Das Test-Paket von {name} wird kopiert, ohne neue KI-Kosten und in ein paar Sekunden. Antworten, Ampel und Plan bleiben je Schüler getrennt.
      </p>
    </section>
  );
}

/** Bei „Test steht an“ des zweiten Schülers: Test-Pakete anderer Schüler mit demselben Stoff, mit einem Tipp übernommen. */
export function PaketAngebote({ studentId, name, angebote }: { studentId: number; name: string; angebote: KopieAngebot[] }) {
  if (!angebote.length) return null;
  return (
    <section className="panel grid gap-3 px-5 py-4" aria-label="Gleicher Stoff wie bei einem anderen Schüler" data-testid="paket-angebote">
      <div className="flex items-center gap-2">
        <Users size={18} className="shrink-0 text-accent" aria-hidden />
        <h2 className="text-[16px] font-semibold">Gleicher Stoff wie bei einem anderen Schüler?</h2>
      </div>
      <ul className="grid gap-2">
        {angebote.map((a) => (
          <li key={a.paketId} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line px-4 py-3">
            <p className="min-w-0 flex-1 text-[15px]">
              <span className="font-medium">{a.thema || a.fach}</span>
              <span className="text-ink-2">
                {" "}
                · {a.fach} · {a.art} am {datumLabel(a.datum)} · von {a.vonName}
              </span>
            </p>
            <form action={kopiereTestpaketAction.bind(null, a.paketId, studentId)}>
              <input type="hidden" name="datum" value={a.datum} />
              <FormKnopf className="btn btn-primary" icon={<Copy size={16} aria-hidden />} data-testid="paket-angebot-knopf">
                Für {name} übernehmen
              </FormKnopf>
            </form>
          </li>
        ))}
      </ul>
      <p className="text-[13.5px] text-ink-3">Das fertige Test-Paket wird kopiert: keine neuen KI-Kosten, kein Warten. Hat {name} den Test an einem anderen Tag, änderst du das Datum danach unter „Test verschoben?“.</p>
    </section>
  );
}
