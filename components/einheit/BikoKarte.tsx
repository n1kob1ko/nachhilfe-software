import { Camera, ClipboardCheck, ExternalLink, Eye, Hand, Info, MessageCircle, PenLine, Play, Presentation, Send, TriangleAlert, User } from "lucide-react";
import Link from "next/link";
import { bikoAnAction, bikoArbeitAction, bikoAusAction, bikoNeuerStoffAction, bikoPraesentationAction, bikoSchreibAction, bikoTippAction, bikoWunschWahlAction } from "@/app/biko-unterricht-actions";
import { AutoRefresh } from "@/components/AutoRefresh";
import { BikoFigur } from "@/components/biko/BikoFigur";
import { FormKnopf } from "@/components/FormKnopf";
import { SchuelerDeck } from "@/components/praesentation/SchuelerDeck";
import { euroKlein } from "@/lib/ai/einheit-budget";
import { aiEnabled } from "@/lib/ai";
import { lehrerSicht, type Eintrag } from "@/lib/biko-unterricht";
import { deckUrl, praesentationsOrigin } from "@/lib/praesentation-host";
import { dateienDa, getPraesentation, listPraesentationen } from "@/lib/praesentationen";
import type { UnitView } from "@/lib/units";

/** Aufträge zum Antippen, ohne zu schreiben (dieselben Worte versteht Biko auch getippt und ohne KI). */
const KURZ = ["Wie läuft es?", "Weiter", "Noch einmal erklären", "Zu den Übungen", "Lernspiele"];

const uhr = (iso: string) => new Date(iso).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" });

/**
 * „Biko unterrichtet“ in der laufenden Einheit (lib/biko-unterricht.ts). Aus: eine ruhige Zeile mit dem Schalter; hat Biko von
 * selbst aufgehört (die Zeit war um), steht das darüber. An: was Biko gerade tut, „Biko stoppen“, das Feld „Schreib Biko, was zu
 * tun ist“ mit kurzen Aufträgen zum Antippen, darunter das Protokoll als Gespräch (das Neueste oben: was Biko meldet, wo es
 * hängt, was du geschrieben hast) und in einem Satz, wie man Biko bedient. Alles hier sieht nur die Lehrkraft. Braucht Biko die Lehrkraft, steht der Grund oben in Gelb, und die Karte des geführten Ablaufs darunter
 * zeigt den Knopf dazu.
 */
export function BikoKarte({ unit, darf = true }: { unit: UnitView; darf?: boolean }) {
  const s = lehrerSicht(unit);
  const name = unit.student_name.split(" ")[0];
  if (!s.an) {
    const geht = "ok" in s.moeglich;
    return (
      <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line px-4 py-3" aria-label="Biko unterrichtet" data-testid="biko-aus">
        {s.aufgehoert && (
          <p className="flex basis-full gap-2.5 rounded-xl bg-accent-wash px-4 py-3 text-[15.5px] font-medium" role="status" data-testid="biko-aufgehoert">
            <Info size={19} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            <span>
              Biko hat aufgehört: {s.aufgehoert} Die Einheit läuft weiter. Du beendest sie selbst mit „Einheit beenden“, wenn ihr fertig seid.
            </span>
          </p>
        )}
        <BikoFigur groesse={52} />
        <div className="min-w-0 flex-1 basis-[240px]">
          <p className="text-[15.5px] font-semibold">Biko unterrichten lassen</p>
          <p className="text-[14px] text-ink-2">
            {geht
              ? `Biko führt die Einheit für dich und beginnt gleich von selbst: mit der Übung, die schon am Tablet ist, mit dem Stoff von heute oder mit dem, was für den nächsten Test fehlt. ${name} merkt nichts von Biko, das Tablet sieht aus wie immer. Biko meldet dir laufend, wie es läuft und wo es hängt, du schreibst Biko, was zu tun ist, und kannst jederzeit stoppen. Die Einheit beendest du selbst.${aiEnabled("biko_antwort") ? "" : " Die KI ist aus: Biko beurteilt Antworten dann nur nach Stichwörtern."}`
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
        <BikoFigur lage={s.lage} sagt={s.sagt} groesse={84} />
        <div className="min-w-0 flex-1 basis-[220px]">
          <h2 className="text-[22px] leading-tight font-semibold tracking-[-0.01em]">Biko unterrichtet</h2>
          <p className="mt-0.5 text-[15.5px] text-ink-2" aria-live="polite" data-testid="biko-status">
            {s.status}
          </p>
        </div>
        <form action={bikoAusAction.bind(null, unit.id)}>
          <FormKnopf icon={<Hand size={18} aria-hidden />} className="btn btn-primary btn-lg" data-testid="biko-uebernehmen">
            Biko stoppen
          </FormKnopf>
        </form>
      </div>
      {s.braucht && (
        <p className="flex gap-2.5 rounded-xl bg-amber-wash px-4 py-3 text-[15.5px] font-medium text-amber" role="status" data-testid="biko-braucht">
          <TriangleAlert size={19} className="mt-0.5 shrink-0" aria-hidden /> {s.braucht}
        </p>
      )}
      {s.schreiben && <TextVonHeute t={s.schreiben} name={name} />}
      {darf && s.tipps.length > 0 && <HeftTipps unitId={unit.id} tipps={s.tipps} name={name} />}
      {s.erklaert && <AmTablet e={s.erklaert} name={name} />}
      {darf && (
      <>
      <form action={bikoSchreibAction.bind(null, unit.id)} className="grid gap-2" data-testid="biko-schreiben">
        <label htmlFor={`biko-schreiben-${unit.id}`} className="text-[15px] font-semibold">
          Schreib Biko, was zu tun ist
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id={`biko-schreiben-${unit.id}`}
            name="nachricht"
            className="input min-h-[48px] min-w-0 flex-1 basis-[240px]"
            maxLength={400}
            placeholder="z. B. mehr present perfect · bis 12:30 · wo hängt er?"
            autoComplete="off"
            enterKeyHint="send"
            data-testid="biko-schreiben-feld"
          />
          <FormKnopf icon={<Send size={17} aria-hidden />} className="btn btn-secondary min-h-[48px]" data-testid="biko-schreiben-senden">
            Senden
          </FormKnopf>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Kurze Aufträge">
          {KURZ.map((k) => (
            <button key={k} name="kurz" value={k} className="inline-flex min-h-[44px] items-center rounded-full border border-line-strong bg-surface px-4 text-[14.5px] font-medium text-ink hover:border-accent" data-testid="biko-kurz">
              {k}
            </button>
          ))}
        </div>
        <p className="text-[13.5px] text-ink-3">
          Nur du siehst das, am Tablet von {name} steht davon nichts. Ein Thema reicht („present perfect“): Biko schickt dazu die nächsten Übungen. Biko antwortet gleich hier darunter
          {aiEnabled("biko_auftrag") ? " (die KI liest deine Nachricht)." : ". Die KI ist aus: Biko versteht nur Themen und die kurzen Aufträge."}
        </p>
      </form>
      <Schularbeit unit={unit} arbeit={s.arbeit} name={name} />
      {s.stoffMoeglich && (
        <form action={bikoNeuerStoffAction.bind(null, unit.id)} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <FormKnopf icon={<Camera size={17} aria-hidden />} className="btn btn-ghost min-h-[44px]" data-testid="biko-neuer-stoff">
            Neuen Stoff hochladen
          </FormKnopf>
          <span className="min-w-0 flex-1 basis-[220px] text-[13.5px] text-ink-3">Fotos oder ein Satz, was {name} lernen muss. Biko erklärt ihn dann am Tablet und übt dazu.</span>
        </form>
      )}
      <PraesWahl unit={unit} name={name} laeuft={s.erklaert?.praesId ?? null} />
      {s.wuensche.length > 0 && (
        <p className="text-[14.5px] text-ink-2" data-testid="biko-wunsch-dran">
          Kommt als Nächstes dran: <span className="font-semibold text-ink">{s.wuensche.join(", ")}</span>
        </p>
      )}
      {s.wunschOffen.map((o) => (
        <div key={o.wort} className="grid gap-2 rounded-xl bg-amber-wash px-4 py-3" data-testid="biko-wunsch-offen">
          <p className="text-[15px] font-medium">Welches Thema meinst du mit „{o.wort}“?</p>
          <div className="flex flex-wrap gap-2">
            {o.vorschlaege.map((v) => (
              <form key={v.id} action={bikoWunschWahlAction.bind(null, unit.id, o.wort, v.id)}>
                <button className="inline-flex min-h-[44px] items-center rounded-full border border-line-strong bg-surface px-4 text-[15px] font-semibold text-ink hover:border-accent" data-testid="biko-wunsch-vorschlag">
                  {v.name}
                </button>
              </form>
            ))}
            <form action={bikoWunschWahlAction.bind(null, unit.id, o.wort, "")}>
              <button className="inline-flex min-h-[44px] items-center rounded-full px-3 text-[15px] font-medium text-ink-2 hover:text-ink" data-testid="biko-wunsch-keines">
                Keines davon
              </button>
            </form>
          </div>
        </div>
      ))}
      {s.wunschOhne.length > 0 && (
        <p className="text-[14.5px] text-ink-2" data-testid="biko-wunsch-ohne">
          Zu {s.wunschOhne.map((w) => `„${w}“`).join(", ")} hat die App keine fertigen Aufgaben. Dafür „Neuen Stoff hochladen“ tippen und es dort hineinschreiben: daraus entstehen Erklärung und Übungen, und Biko nimmt sie von selbst.
        </p>
      )}
      </>
      )}
      {!darf && (
        <p className="text-[14.5px] text-ink-2" data-testid="biko-nur-verwaltung">
          Die Verwaltung hat Biko in dieser Einheit eingeschaltet. Mit „Biko stoppen“ führst du wieder selbst.
        </p>
      )}
      <Protokoll eintraege={s.protokoll} />
      <p className="text-[13.5px] text-ink-3">
        {s.endeUm ? `Biko arbeitet bis zum geplanten Ende um ${uhr(s.endeUm)} und hört dann auf.` : "Biko hört auf, wenn alles von heute geübt ist."} Die Einheit beendest du selbst. „Biko stoppen“ hält Biko sofort an, die Einheit läuft
        weiter und du führst wieder selbst. KI-Kosten dieser Einheit bisher:{" "}
        <span className="num" data-testid="biko-kosten">
          {euroKlein(s.kostenEur)}
        </span>
        .
      </p>
    </section>
  );
}

/**
 * Die korrigierte Schularbeit (lib/biko-arbeit.ts): ist eine eingelesen, ein Knopf, der ihre Fehler zum Stoff macht (eine heute
 * eingelesene nimmt Biko auch von selbst); sonst der Weg zum Einlesen im Profil.
 */
function Schularbeit({ unit, arbeit, name }: { unit: UnitView; arbeit: ReturnType<typeof lehrerSicht>["arbeit"]; name: string }) {
  if (arbeit?.genommen) return null;
  if (!arbeit) {
    return (
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-ink-3" data-testid="biko-arbeit-einlesen">
        <Link href={`/schueler/${unit.student_id}/blatt`} className="btn btn-ghost min-h-[44px]">
          <ClipboardCheck size={17} aria-hidden /> Korrigierte Schularbeit einlesen
        </Link>
        <span className="min-w-0 flex-1 basis-[220px]">Fotos der Arbeit mit den Korrekturen der Lehrerin. Danach nimmt Biko die Fehler von selbst: Erklärung und Übungen dazu.</span>
      </p>
    );
  }
  return (
    <form action={bikoArbeitAction.bind(null, unit.id)} className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="biko-arbeit">
      <FormKnopf icon={<ClipboardCheck size={17} aria-hidden />} className="btn btn-secondary min-h-[44px]" data-testid="biko-arbeit-nehmen">
        Fehler aus der Schularbeit üben
      </FormKnopf>
      <span className="min-w-0 flex-1 basis-[220px] text-[13.5px] text-ink-3">
        Eingelesen: {arbeit.nennung}, {arbeit.fehler === 1 ? "1 Fehlerthema" : `${arbeit.fehler} Fehlerthemen`}. Biko macht daraus Erklärung und Übungen für {name}.
      </span>
    </form>
  );
}

/**
 * Was gerade am Tablet steht, während Biko erklärt: die Folie des Schritts (dieselbe wie am Tablet; der Spiegel des Tablets
 * zeigt keine Folien), die Frage und die Antwort, die der Stoff erwartet. Dazu der Weg zur ganzen Präsentation.
 */
/**
 * „Biko nimmt diese Präsentation“: eine fertige Präsentation aus Mehr › Präsentationen wählen, Biko geht sie am Tablet Folie für
 * Folie durch (lib/praesentation-schritte.ts). Die des Fachs dieser Einheit stehen oben. Gibt es keine, steht hier nichts.
 */
function PraesWahl({ unit, name, laeuft }: { unit: UnitView; name: string; laeuft: number | null }) {
  const alle = listPraesentationen().slice(0, 80);
  if (!alle.length) return null;
  const vom = alle.filter((p) => p.fach === unit.subject);
  const andere = alle.filter((p) => p.fach !== unit.subject);
  const zeile = (p: (typeof alle)[number]) => (
    <option key={p.id} value={p.id}>
      {p.title}
      {p.fach && p.fach !== unit.subject ? ` (${p.fach})` : ""}
    </option>
  );
  return (
    <form action={bikoPraesentationAction.bind(null, unit.id)} className="grid gap-2" data-testid="biko-praes">
      <label htmlFor={`biko-praes-${unit.id}`} className="text-[15px] font-semibold">
        Fertige Präsentation zeigen
      </label>
      <div className="flex flex-wrap gap-2">
        <select id={`biko-praes-${unit.id}`} name="praes" defaultValue={laeuft ?? vom[0]?.id ?? andere[0]?.id} className="input min-h-[48px] min-w-0 flex-1 basis-[240px]" data-testid="biko-praes-wahl">
          {vom.length > 0 && andere.length > 0 ? (
            <>
              <optgroup label={unit.subject}>{vom.map(zeile)}</optgroup>
              <optgroup label="Andere Fächer">{andere.map(zeile)}</optgroup>
            </>
          ) : (
            alle.map(zeile)
          )}
        </select>
        <FormKnopf icon={<Presentation size={17} aria-hidden />} className="btn btn-secondary min-h-[48px]" data-testid="biko-praes-nehmen">
          Biko nimmt diese Präsentation
        </FormKnopf>
      </div>
      <p className="text-[13.5px] text-ink-3">
        Aus Mehr › Präsentationen. {name} sieht am Tablet Folie für Folie mit dem Vortragstext zum Lesen; steht auf einer Folie eine Frage, tippt {name} die Antwort. Das Tablet beginnt bei der ersten Folie.
      </p>
    </form>
  );
}

/**
 * Der Text von heute, solange Biko seinetwegen nichts schickt (lib/biko-schreiben.ts): wie weit er ist (Wörter, Teil des
 * Schreibplans, Zitate mit Zeile) und die Hinweise der App zum Nachsehen. Dazu der eine Knopf, den die Lehrkraft jetzt braucht.
 */
function TextVonHeute({ t, name }: { t: NonNullable<ReturnType<typeof lehrerSicht>["schreiben"]>; name: string }) {
  const korrektur = `/texte/${t.textId}/korrektur`;
  const knopf =
    t.stand === "abgegeben"
      ? { label: "Korrigieren", href: korrektur, haupt: true }
      : t.stand === "korrigiert"
        ? { label: `Korrektur ansehen und ${name} zeigen`, href: korrektur, haupt: true }
        : t.stand === "wird_korrigiert"
          ? { label: "Korrektur ansehen", href: korrektur, haupt: false }
          : { label: t.amGeraet ? "Mitlesen" : "Text öffnen", href: `/texte/${t.textId}`, haupt: false };
  return (
    <div className="grid gap-2 rounded-xl border border-line px-4 py-3" data-testid="biko-text">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <PenLine size={18} className="shrink-0 text-accent" aria-hidden />
        <p className="min-w-0 flex-1 basis-[220px] text-[15.5px] font-semibold">
          Text von heute: {t.nennung}
          <span className="block text-[14px] font-normal text-ink-2" data-testid="biko-text-stand">
            {t.zeile}
          </span>
        </p>
        <Link href={knopf.href} className={`btn ${knopf.haupt ? "btn-secondary" : "btn-ghost"} min-h-[44px]`} data-testid="biko-text-knopf">
          {knopf.label}
        </Link>
      </div>
      {t.teil?.naechster && t.stand === "schreibt" && <p className="text-[13.5px] text-ink-3">Danach im Schreibplan: {t.teil.naechster}.</p>}
      {t.tipps.length > 0 && t.stand === "schreibt" && (
        <ul className="grid gap-1 text-[14px] text-ink-2" aria-label="Zum Nachsehen" data-testid="biko-text-tipps">
          {t.tipps.map((x) => (
            <li key={x} className="flex gap-2">
              <Info size={15} className="mt-0.5 shrink-0 text-ink-3" aria-hidden /> {x}
            </li>
          ))}
        </ul>
      )}
      {t.stand !== "schreibt" && t.fehler > 0 && (
        <p className="text-[14px] text-ink-2">
          {t.fehler} Fehler{t.bereiche.length ? `: ${t.bereiche.join(", ")}` : ""}
        </p>
      )}
    </div>
  );
}

/**
 * Hinweise zum Heft (lib/biko-heft-tipps.ts): je falscher Aufgabe der Hinweis, den Biko vorschlägt, zum Ändern, Freigeben oder
 * Weglassen; darüber, was beim Lesen falsch war. Erst ein freigegebener steht am Tablet bei der Aufgabe, als „Tipp“.
 */
function HeftTipps({ unitId, tipps, name }: { unitId: number; tipps: ReturnType<typeof lehrerSicht>["tipps"]; name: string }) {
  const hefte = [...new Set(tipps.map((t) => t.assignmentId))];
  return (
    <div className="grid gap-3 rounded-xl bg-accent-wash px-4 py-3" data-testid="biko-tipps">
      <p className="text-[15.5px] font-semibold">Hinweise zum Heft: freigeben?</p>
      <p className="-mt-2 text-[13.5px] text-ink-2">Ein freigegebener Hinweis steht bei {name} am Tablet unter der Aufgabe, als „Tipp“. Du kannst ihn vorher ändern.</p>
      {tipps.map((t) => (
        <form key={`${t.assignmentId}-${t.taskId}`} action={bikoTippAction.bind(null, unitId, t.assignmentId, t.taskId, "frei")} className="grid gap-1.5" data-testid="biko-tipp">
          <label htmlFor={`tipp-${t.assignmentId}-${t.taskId}`} className="text-[14px] text-ink-2">
            <span className="font-semibold text-ink">Aufgabe {t.nr}</span> {t.aufgabe}
            {t.fehler && <span className="block">Gelesen: {t.fehler}</span>}
          </label>
          <div className="flex flex-wrap gap-2">
            <input id={`tipp-${t.assignmentId}-${t.taskId}`} name="text" defaultValue={t.text} maxLength={300} className="input min-h-[44px] min-w-0 flex-1 basis-[240px]" autoComplete="off" />
            <FormKnopf icon={<Send size={16} aria-hidden />} className="btn btn-secondary min-h-[44px]" data-testid="biko-tipp-frei">
              Freigeben
            </FormKnopf>
            <button formAction={bikoTippAction.bind(null, unitId, t.assignmentId, t.taskId, "weg")} className="btn btn-ghost min-h-[44px]" data-testid="biko-tipp-weg">
              Weglassen
            </button>
          </div>
        </form>
      ))}
      {tipps.length > 1 &&
        hefte.map((a) => (
          <form key={a} action={bikoTippAction.bind(null, unitId, a, null, "frei")}>
            <FormKnopf className="btn btn-ghost min-h-[44px]" data-testid="biko-tipps-alle">
              Alle so freigeben
            </FormKnopf>
          </form>
        ))}
    </div>
  );
}

function AmTablet({ e, name }: { e: NonNullable<ReturnType<typeof lehrerSicht>["erklaert"]>; name: string }) {
  const praes = e.folie ? getPraesentation(e.folie.praesId) : null;
  const src = praes && dateienDa(praes) ? deckUrl(praes.token, praes.start_pfad) : null;
  return (
    <div className="grid gap-3 rounded-2xl border border-line px-4 py-4" data-testid="biko-am-tablet">
      <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-[12.5px] font-semibold tracking-wide text-ink-3 uppercase">Gerade am Tablet von {name}</span>
        <span className="num text-[13.5px] text-ink-2">
          Schritt {e.nr} von {e.von}
        </span>
      </p>
      <p className="text-[17px] leading-snug font-semibold" data-testid="biko-am-tablet-titel">
        {e.titel}
      </p>
      {praes && src && e.folie && (
        // klein genug, dass das Feld zum Schreiben und das Protokoll darunter am Bildschirm bleiben; „Vollbild“ zeigt sie groß
        <div className="max-w-[520px]">
          <SchuelerDeck praesId={praes.id} title={praes.title} src={src} deckOrigin={praesentationsOrigin()} folie={e.folie.folie} alles />
        </div>
      )}
      {e.frage && (
        <p className="text-[15px] leading-relaxed" data-testid="biko-am-tablet-frage">
          <span className="font-semibold">Frage:</span> {e.frage}
          {e.erwartet && (
            <>
              <br />
              <span className="font-semibold">Erwartet:</span> <span className="text-ink-2">{e.erwartet}</span>
            </>
          )}
        </p>
      )}
      {e.praesId && (
        <Link href={`/mehr/praesentationen/${e.praesId}`} target="_blank" className="treffer inline-flex min-h-[44px] items-center gap-1.5 justify-self-start text-[14.5px] font-medium text-accent hover:underline" data-testid="biko-praesentation">
          <ExternalLink size={15} aria-hidden /> Ganze Präsentation in einem neuen Tab
        </Link>
      )}
    </div>
  );
}

export function Protokoll({ eintraege, zu = false }: { eintraege: Eintrag[]; zu?: boolean }) {
  const liste = (
    <ol className="grid max-h-[340px] gap-1.5 overflow-y-auto pr-1" data-testid="biko-protokoll">
      {eintraege.map((e) => (
        <li key={e.id} className={`flex gap-2.5 rounded-xl px-3 py-2 text-[14.5px] leading-snug ${e.art === "kind" ? "bg-accent-wash" : e.art === "braucht" || e.art === "hinweis" ? "bg-amber-wash" : e.art === "lehrer" ? "border border-line" : "bg-panel"}`} data-art={e.art}>
          <span className="num w-[42px] shrink-0 pt-px text-[13px] text-ink-3">{uhr(e.at)}</span>
          {e.art === "kind" ? (
            <User size={16} className="mt-0.5 shrink-0 text-accent" aria-label="Kind" />
          ) : e.art === "lehrer" ? (
            <PenLine size={16} className="mt-0.5 shrink-0 text-ink-3" aria-label="Du" />
          ) : e.art === "braucht" ? (
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber" aria-label="Biko braucht dich" />
          ) : e.art === "hinweis" ? (
            <Eye size={16} className="mt-0.5 shrink-0 text-amber" aria-label="Hier hängt es" />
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
