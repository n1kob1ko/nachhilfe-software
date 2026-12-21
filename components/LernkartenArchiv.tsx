import { Archive, Pin, PinOff } from "lucide-react";
import Link from "next/link";
import { ausArchivAction, behaltenAction, insArchivAction } from "@/app/lernkarten-archiv-actions";
import { ArchivKnopf, WiederherstellenKnopf } from "@/components/Archiv";
import { Aufklappen, formatDate } from "@/components/ui";
import { ARCHIV_TAGE, archivHinweis, type ArchivArt, type ArchivPlan } from "@/lib/lernkarten-archiv";

const kurz = (d: string) => formatDate(d, { day: "numeric", month: "short" });

/**
 * Unter einem Satz oder einer Liste (lib/lernkarten-archiv.ts): wann sie ins Archiv kommt, „Behalten“ an/aus und
 * „Ins Archiv“ von Hand.
 */
export function ArchivZeile({ art, id, plan }: { art: ArchivArt; id: number; plan: ArchivPlan }) {
  const behalten = plan.art === "behalten";
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-[13px] text-ink-3" data-testid="archiv-zeile">
      <span className="mr-1 inline-flex items-center gap-1">
        {behalten ? <Pin size={13} aria-hidden /> : <Archive size={13} aria-hidden />} {archivHinweis(plan, kurz)}
      </span>
      <form action={behaltenAction.bind(null, art, id, !behalten)}>
        <button className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 font-semibold text-ink-2 hover:bg-panel">
          {behalten ? <PinOff size={13} aria-hidden /> : <Pin size={13} aria-hidden />} {behalten ? "Nicht mehr behalten" : "Behalten"}
        </button>
      </form>
      <ArchivKnopf action={insArchivAction.bind(null, art, id)} label="Ins Archiv" className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 font-semibold text-ink-2 hover:bg-panel" />
    </div>
  );
}

export type ArchivEintrag = { id: number; titel: string; info: string; archiviert_at: string; archiv_grund: string; href: string };

/** Unten auf der Seite: was im Archiv liegt, zum Ansehen und Wiederherstellen. Nichts im Archiv: nichts. */
export function ArchivListe({ art, eintraege, first }: { art: ArchivArt; eintraege: ArchivEintrag[]; first: string }) {
  if (!eintraege.length) return null;
  const was = art === "spielkarten" ? "Karten" : "Listen";
  return (
    <section className="mt-10 max-w-[900px]" data-testid="lernkarten-archiv">
      <Aufklappen label={`Archiv (${eintraege.length})`} icon={<Archive size={15} aria-hidden />}>
        <p className="mb-3 text-[14px] text-ink-2">
          {was} kommen {ARCHIV_TAGE} Tage nach der letzten Änderung hierher, damit {first}s App nicht voll wird; solange ein Test im selben Fach ansteht, warten sie bis danach. {first} sieht sie nicht mehr. Was {first} damit
          geübt hat, bleibt gespeichert. „Wiederherstellen“ macht sie wieder wie vorher.
        </p>
        <ul className="grid gap-2">
          {eintraege.map((e) => (
            <li key={e.id} className="panel flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold [overflow-wrap:anywhere]">{e.titel}</p>
                <p className="text-[13px] text-ink-3">
                  {e.info} · im Archiv seit {formatDate(e.archiviert_at)}
                  {e.archiv_grund === "auto" ? " (automatisch)" : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={e.href} className="btn btn-ghost btn-sm">
                  Ansehen
                </Link>
                <WiederherstellenKnopf action={ausArchivAction.bind(null, art, e.id)} className="btn btn-secondary btn-sm" />
              </div>
            </li>
          ))}
        </ul>
      </Aufklappen>
    </section>
  );
}
