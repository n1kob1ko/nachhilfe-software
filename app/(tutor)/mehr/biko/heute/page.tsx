import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { BikoFigur } from "@/components/biko/BikoFigur";
import { Protokoll } from "@/components/einheit/BikoKarte";
import { Empty, PageHeader, Pill } from "@/components/ui";
import { euroKlein } from "@/lib/ai/einheit-budget";
import { requireAdmin } from "@/lib/auth";
import { einheitenAmTag, tagSumme, type EinheitImTag } from "@/lib/biko-heute";
import { datumKurz } from "@/lib/datum";
import { aktivitaetDauer, aktivitaetErgebnis, aktivitaetName, dauerText, uhrzeit } from "@/lib/einheit-aktivitaeten";
import { istDatum, tagAddieren, wienerDatum } from "@/lib/planung/zeit";

export const metadata = { title: "Biko heute" };
export const dynamic = "force-dynamic";

/**
 * **Biko heute** (lib/biko-heute.ts, niko 14.12.2026): ein Tag Einheit für Einheit, zum Nachlesen nach dem Unterricht. Nur die
 * Verwaltung, wie alles von Biko. `?tag=YYYY-MM-DD` blättert zu einem anderen Tag.
 */
export default async function BikoHeutePage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const heute = wienerDatum();
  const tag = sp.tag && istDatum(sp.tag) ? sp.tag : heute;
  const xs = einheitenAmTag(tag);
  const s = tagSumme(xs);
  const bewertet = s.bearbeitet - s.offen;
  const titel = tag === heute ? "Biko heute" : `Biko am ${datumKurz(tag, { wochentag: "kurz" })}`;

  return (
    <>
      <PageHeader
        title={titel}
        back={{ href: "/mehr/biko", label: "Biko" }}
        info="Jede Einheit des Tages: wann sie lief und geplant war, was Biko getan hat, was der Schüler gemacht hat, richtig und falsch, Hefte, die längste Zeit ohne erfasste Tätigkeit und die KI-Kosten. Nur gespeicherte Werte, keine KI."
        actions={
          <nav className="flex items-center gap-1" aria-label="Tag wählen">
            <Link href={`/mehr/biko/heute?tag=${tagAddieren(tag, -1)}`} className="btn btn-ghost btn-sm" aria-label="Tag davor" data-testid="tag-davor">
              <ChevronLeft size={16} aria-hidden />
            </Link>
            {tag !== heute && (
              <Link href="/mehr/biko/heute" className="btn btn-ghost btn-sm">
                Heute
              </Link>
            )}
            {tag < heute && (
              <Link href={`/mehr/biko/heute?tag=${tagAddieren(tag, 1)}`} className="btn btn-ghost btn-sm" aria-label="Tag danach" data-testid="tag-danach">
                <ChevronRight size={16} aria-hidden />
              </Link>
            )}
          </nav>
        }
      />

      {xs.length === 0 ? (
        <Empty title="An diesem Tag gab es keine Einheit">Mit den Pfeilen oben blätterst du zu einem anderen Tag.</Empty>
      ) : (
        <>
          <section aria-label="Der Tag in Zahlen" className="mb-8 grid max-w-[860px] grid-cols-2 gap-3 sm:grid-cols-4" data-testid="tag-summe">
            <Zahl wert={String(s.einheiten)} was={s.einheiten === 1 ? "Einheit" : "Einheiten"} dazu={s.mitBiko ? `${s.mitBiko} mit Biko` : "ohne Biko"} />
            <Zahl wert={bewertet > 0 ? `${s.richtig}/${bewertet}` : "–"} was="Aufgaben richtig" dazu={s.offen ? `${s.offen} noch zu bewerten` : undefined} />
            <Zahl wert={String(s.hefte)} was={s.hefte === 1 ? "Heft am Tablet" : "Hefte am Tablet"} />
            <Zahl wert={euroKlein(s.kostenEur)} was="KI-Kosten" />
          </section>
          <ol className="grid max-w-[860px] gap-6">
            {xs.map((e) => (
              <li key={e.unit.id}>
                <EinheitKarte e={e} />
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}

function Zahl({ wert, was, dazu }: { wert: string; was: string; dazu?: string }) {
  return (
    <div className="panel px-4 py-3">
      <p className="num text-[22px] font-semibold leading-tight">{wert}</p>
      <p className="text-[13.5px] text-ink-2">{was}</p>
      {dazu && <p className="text-[12.5px] text-ink-3">{dazu}</p>}
    </div>
  );
}

function EinheitKarte({ e }: { e: EinheitImTag }) {
  const a = e.aufgaben;
  const bewertet = a.bearbeitet - a.offen;
  const ueber = e.geplant?.ueberMin ?? null;
  return (
    <article className="panel px-5 py-4" data-testid="biko-heute-einheit" data-unit={e.unit.id}>
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-[17px] font-semibold">
          <Link href={`/einheiten/${e.unit.id}`} className="hover:underline">
            {e.unit.student_name}
          </Link>
        </h2>
        {e.unit.subject && <span className="text-[14px] text-ink-2">{e.unit.subject}</span>}
        <span className="num text-[14px] text-ink-2">
          {uhrzeit(e.start)}–{e.ende ? uhrzeit(e.ende) : "läuft"}
        </span>
        {e.geplant && (
          <span className="num text-[13.5px] text-ink-3">
            geplant {e.geplant.label}
            {ueber !== null && ueber >= 10 && <span className="text-amber"> · {ueber} min darüber</span>}
            {ueber !== null && ueber <= -10 && <span> · {-ueber} min früher</span>}
          </span>
        )}
        <span className="ml-auto flex flex-wrap gap-1.5">
          {e.biko ? <Pill tone="accent">Biko{e.biko.anSeit ? ` ab ${uhrzeit(Date.parse(e.biko.anSeit))}` : ""}</Pill> : <Pill>ohne Biko</Pill>}
          {!e.ende && <Pill tone="green">läuft</Pill>}
        </span>
      </header>

      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[14.5px]">
        {e.biko && (
          <Wert was="Biko">
            {e.biko.uebungen} {e.biko.uebungen === 1 ? "Übung" : "Übungen"} geschickt, {e.biko.antworten} {e.biko.antworten === 1 ? "Antwort" : "Antworten"}
            {e.biko.hinweise > 0 && `, ${e.biko.hinweise} ${e.biko.hinweise === 1 ? "Hinweis" : "Hinweise"}`}
            {e.biko.braucht > 0 && `, ${e.biko.braucht}× brauchte dich`}
          </Wert>
        )}
        <Wert was="Aufgaben">{a.bearbeitet ? `${a.richtig} von ${bewertet} richtig${a.offen ? `, ${a.offen} noch zu bewerten` : ""}` : "keine"}</Wert>
        {e.hefte > 0 && <Wert was="Hefte">{e.hefte}</Wert>}
        <Wert was="KI">{euroKlein(e.kostenEur)}</Wert>
      </dl>

      {e.stille && (
        <p className="mt-3 rounded-xl bg-amber-wash px-3 py-2 text-[14.5px]" data-testid="biko-heute-stille">
          <span className="font-semibold">
            {uhrzeit(e.stille.von)}–{uhrzeit(e.stille.bis)}
          </span>{" "}
          ({dauerText(e.stille.ms)}) ohne erfasste Tätigkeit: keine Antwort, kein Heft, kein Spiel und kein Text in der App.
        </p>
      )}

      {e.aktivitaeten.length > 0 && (
        <ol className="mt-3 divide-y divide-line rounded-xl border border-line">
          {e.aktivitaeten.map((x, i) => {
            const dauer = aktivitaetDauer(x);
            return (
              <li key={i} className="grid grid-cols-[3.25rem_1fr_auto] items-baseline gap-x-3 px-3 py-2 text-[14.5px]">
                <span className="num text-[13px] text-ink-3">{uhrzeit(x.start)}</span>
                <span className="min-w-0">
                  <span className="font-medium">{aktivitaetName(x)}</span>
                  <span className="text-ink-2"> · {aktivitaetErgebnis(x)}</span>
                </span>
                <span className="num text-[13.5px] whitespace-nowrap text-ink-2">{dauer || "–"}</span>
              </li>
            );
          })}
        </ol>
      )}

      {e.biko && e.biko.protokoll.length > 0 && (
        <details className="reveal mt-3">
          <summary className="flex items-center gap-2 text-[14px] text-ink-2">
            <BikoFigur groesse={28} lage="hoert-zu" /> Was Biko gemacht hat ({e.biko.protokoll.length})
          </summary>
          <div className="pt-2">
            <Protokoll eintraege={e.biko.protokoll} />
          </div>
        </details>
      )}
    </article>
  );
}

function Wert({ was, children }: { was: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-ink-3">{was}:</dt>
      <dd>{children}</dd>
    </div>
  );
}
