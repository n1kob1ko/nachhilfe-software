import { Hand, MessageCircle, Play, TriangleAlert, User } from "lucide-react";
import { bikoAnAction, bikoAusAction } from "@/app/biko-unterricht-actions";
import { AutoRefresh } from "@/components/AutoRefresh";
import { FormKnopf } from "@/components/FormKnopf";
import { euroKlein } from "@/lib/ai/einheit-budget";
import { aiEnabled } from "@/lib/ai";
import { lehrerSicht, type Eintrag } from "@/lib/biko-unterricht";
import type { UnitView } from "@/lib/units";

const uhr = (iso: string) => new Date(iso).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" });

/**
 * „Biko unterrichtet“ in der laufenden Einheit (lib/biko-unterricht.ts). Aus: eine ruhige Zeile mit dem Schalter. An: was Biko
 * gerade tut, das Protokoll (das Neueste oben) und „Übernehmen“. Braucht Biko die Lehrkraft, steht der Grund oben in Gelb, und
 * die Karte des geführten Ablaufs darunter zeigt den Knopf dazu.
 */
export function BikoKarte({ unit }: { unit: UnitView }) {
  const s = lehrerSicht(unit);
  const name = unit.student_name.split(" ")[0];
  if (!s.an) {
    const geht = "ok" in s.moeglich;
    return (
      <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line px-4 py-3" aria-label="Biko unterrichtet" data-testid="biko-aus">
        <img src="/brand/biko.svg" width={44} height={44} alt="" className="shrink-0 select-none" draggable={false} />
        <div className="min-w-0 flex-1 basis-[240px]">
          <p className="text-[15.5px] font-semibold">Biko unterrichten lassen</p>
          <p className="text-[14px] text-ink-2">
            {geht
              ? `Biko führt die Einheit für dich: Erklärung und Fragen am Tablet, Übungen, Abschluss. ${name} merkt nichts von Biko, das Tablet sieht aus wie immer. Du schaust zu und kannst jederzeit übernehmen.${aiEnabled("biko_antwort") ? "" : " Die KI ist aus: Biko beurteilt Antworten dann nur nach Stichwörtern."}`
              : "fehler" in s.moeglich
                ? s.moeglich.fehler
                : ""}
          </p>
        </div>
        {geht && (
          <form action={bikoAnAction.bind(null, unit.id)}>
            <FormKnopf icon={<Play size={17} aria-hidden />} className="btn btn-secondary" data-testid="biko-an">
              Biko starten
            </FormKnopf>
          </form>
        )}
        {s.protokoll.length > 0 && <Protokoll eintraege={s.protokoll} zu />}
      </section>
    );
  }
  return (
    <section className="panel grid gap-4 px-5 py-5 sm:px-7 sm:py-6" aria-label="Biko unterrichtet" data-testid="biko-karte">
      <AutoRefresh seconds={4} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <img src="/brand/biko.svg" width={56} height={56} alt="" className="shrink-0 select-none" draggable={false} />
        <div className="min-w-0 flex-1 basis-[220px]">
          <h2 className="text-[22px] leading-tight font-semibold tracking-[-0.01em]">Biko unterrichtet</h2>
          <p className="mt-0.5 text-[15.5px] text-ink-2" aria-live="polite" data-testid="biko-status">
            {s.status}
          </p>
        </div>
        <form action={bikoAusAction.bind(null, unit.id)}>
          <FormKnopf icon={<Hand size={18} aria-hidden />} className="btn btn-primary btn-lg" data-testid="biko-uebernehmen">
            Übernehmen
          </FormKnopf>
        </form>
      </div>
      {s.braucht && (
        <p className="flex gap-2.5 rounded-xl bg-amber-wash px-4 py-3 text-[15.5px] font-medium text-amber" role="status" data-testid="biko-braucht">
          <TriangleAlert size={19} className="mt-0.5 shrink-0" aria-hidden /> {s.braucht}
        </p>
      )}
      <Protokoll eintraege={s.protokoll} />
      <p className="text-[13.5px] text-ink-3">
        {s.endeUm ? `Biko unterrichtet bis etwa ${uhr(s.endeUm)} und beendet dann die Einheit.` : "Biko hört auf, wenn alles von heute geübt ist, und beendet dann die Einheit."} KI-Kosten dieser Einheit bisher:{" "}
        <span className="num" data-testid="biko-kosten">
          {euroKlein(s.kostenEur)}
        </span>
        .
      </p>
    </section>
  );
}

function Protokoll({ eintraege, zu = false }: { eintraege: Eintrag[]; zu?: boolean }) {
  const liste = (
    <ol className="grid max-h-[340px] gap-1.5 overflow-y-auto pr-1" data-testid="biko-protokoll">
      {eintraege.map((e) => (
        <li key={e.id} className={`flex gap-2.5 rounded-xl px-3 py-2 text-[14.5px] leading-snug ${e.art === "kind" ? "bg-accent-wash" : e.art === "braucht" ? "bg-amber-wash" : "bg-panel"}`}>
          <span className="num w-[42px] shrink-0 pt-px text-[13px] text-ink-3">{uhr(e.at)}</span>
          {e.art === "kind" ? (
            <User size={16} className="mt-0.5 shrink-0 text-accent" aria-label="Kind" />
          ) : e.art === "lehrer" ? (
            <Hand size={16} className="mt-0.5 shrink-0 text-ink-3" aria-label="Du" />
          ) : e.art === "braucht" ? (
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber" aria-label="Biko braucht dich" />
          ) : (
            <MessageCircle size={16} className="mt-0.5 shrink-0 text-ink-3" aria-label="Biko" />
          )}
          <span className="min-w-0 flex-1">{e.text}</span>
        </li>
      ))}
    </ol>
  );
  if (!zu) return eintraege.length ? liste : <p className="text-[14.5px] text-ink-2">Noch nichts passiert.</p>;
  return (
    <details className="reveal basis-full">
      <summary className="text-[14px] text-ink-2">Was Biko in dieser Einheit schon gemacht hat</summary>
      <div className="pt-2">{liste}</div>
    </details>
  );
}
