import Link from "next/link";
import { CalendarClock, Camera, Check, FileText, Home, Loader2, Printer, Sparkles, TriangleAlert } from "lucide-react";
import { einschaetzenAction, einschaetzungWegAction, erneutSendenAction, gibMitAction, nachschubAction, nachschubGelesenAction, verschiebeTestAction } from "@/app/testpaket-actions";
import { AutoRefresh } from "@/components/AutoRefresh";
import { TabletSend } from "@/components/device/TabletSend";
import { FormKnopf } from "@/components/FormKnopf";
import { AmpelMarke, TestAmpel } from "@/components/TestAmpel";
import { NACHSCHUB_TAG, NACHSCHUB_THEMA, TAGE_MAX } from "@/lib/ai/nachschub";
import { datumLabel, tagAddieren, wienerDatum } from "@/lib/planung/zeit";
import { fuerPruefung } from "@/lib/pruefungsarten";
import { FARBE_WORT, type Farbe } from "@/lib/testpaket";
import { blaetterFuer, nachschubKosten, nachschubLaeuft, nachschubMoeglich, spaeterMehr, zumMitgeben } from "@/lib/testpaket-nachschub";
import type { Fahrplan } from "@/lib/testplan";

const tagKurz = (d: string) => `${Number(d.slice(8, 10))}.${Number(d.slice(5, 7))}.`;

/** Was gerade für das Paket entsteht, oder was beim letzten Mal schiefging. Lädt die Seite neu, solange etwas entsteht. */
function NachschubStand({ f, zurueck }: { f: Fahrplan; zurueck: string }) {
  const n = f.paket.nachschub;
  if (!n) return null;
  if (nachschubLaeuft(f.paket)) {
    return (
      <p className="flex items-center gap-2.5 rounded-2xl bg-accent-wash px-4 py-3 text-[15px]" aria-live="polite" data-testid="nachschub-laeuft">
        <Loader2 size={18} className="shrink-0 animate-spin text-accent" aria-hidden />
        <span>{n.was}: entsteht gerade, meist in ein bis zwei Minuten. Jede Aufgabe wird ein zweites Mal geprüft. Du kannst inzwischen weitermachen.</span>
        <AutoRefresh seconds={4} />
      </p>
    );
  }
  if (n.status === "fehler" || n.status === "laeuft") {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-red-wash px-4 py-3 text-[15px]" data-testid="nachschub-fehler">
        <span className="min-w-0 flex-1 text-red">
          {n.was}: {n.status === "laeuft" ? "Das Erstellen wurde unterbrochen. Bitte noch einmal starten." : n.fehler || "Das hat nicht geklappt."}
        </span>
        <form action={nachschubGelesenAction.bind(null, f.paket.id, zurueck)}>
          <button className="btn btn-ghost btn-sm">Ausblenden</button>
        </form>
      </div>
    );
  }
  // ein Satz mit Punkt steht für sich („Der Test ist jetzt am …“), sonst ist `was` das, was entstanden ist
  return n.hinweis ? (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-wash px-4 py-3 text-[14.5px]" data-testid="nachschub-hinweis">
      <span className="min-w-0 flex-1">
        {/[.!?]$/.test(n.was) ? n.was : `${n.was}: fertig.`} {n.hinweis}
      </span>
      <form action={nachschubGelesenAction.bind(null, f.paket.id, zurueck)}>
        <button className="btn btn-ghost btn-sm">Ausblenden</button>
      </form>
    </div>
  ) : null;
}

/**
 * Der **Test-Fahrplan** in der laufenden Einheit und auf der Seite des Test-Pakets (lib/testplan.ts): wann der Test ist, der eine
 * nächste Schritt mit seinem Knopf, die Ampel in einer Zeile und was in welcher Einheit bis zum Test drankommt.
 * `unitId`: die laufende Einheit mit diesem Schüler; ohne sie gibt es keinen Knopf zum Senden. `voll`: auf der Seite des
 * Pakets steht die Ampel schon groß daneben, dann hier nicht noch einmal. `stand`: false, wenn darunter der Abschluss steht, der
 * schon zeigt, was gerade entsteht.
 */
export function TestFahrplan({ f, name, unitId, zurueck, voll = false, stand = true }: { f: Fahrplan; name: string; unitId: number | null; zurueck: string; voll?: boolean; stand?: boolean }) {
  const { paket: p, pruefung, schritt } = f;
  const targets = unitId ? [{ unitId, student: name }] : [];
  const kann = nachschubMoeglich(p.student_id);
  const entsteht = nachschubLaeuft(p);
  return (
    <section className="panel grid grid-cols-1 gap-4 px-5 py-5 sm:px-7 sm:py-6" aria-label="Test-Fahrplan" data-testid="test-fahrplan">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <CalendarClock size={20} className="shrink-0 text-accent" aria-hidden />
        <h2 className="min-w-0 flex-1 text-[19px] leading-tight font-semibold sm:text-[21px]">
          {pruefung.subject}: {pruefung.kind || "Test"} am {datumLabel(pruefung.date)}
        </h2>
        <span className={`rounded-full px-3 py-1 text-[13.5px] font-semibold ${f.tage.tage <= 2 ? "bg-amber-wash text-amber" : "bg-accent-wash text-accent"}`} data-testid="fahrplan-tage">
          {f.tage.text}
        </span>
      </div>

      {/* Tests werden oft verschoben: das Datum lässt sich hier ändern, ohne ein neues Test-Paket zu bauen */}
      <details className="group/ver -mt-2 text-[14px]" data-testid="fahrplan-verschieben">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-ink-2 underline decoration-line-strong underline-offset-4 [&::-webkit-details-marker]:hidden">Test verschoben?</summary>
        <form action={verschiebeTestAction.bind(null, p.id, zurueck)} className="mt-1 flex flex-wrap items-end gap-3">
          <label className="grid gap-1">
            <span className="text-[13.5px] font-medium">Neues Datum des Tests</span>
            <input type="date" name="datum" required defaultValue={pruefung.date} min={wienerDatum()} max={tagAddieren(wienerDatum(), 365)} className="input" data-testid="fahrplan-neues-datum" />
          </label>
          <FormKnopf className="btn btn-secondary" data-testid="fahrplan-datum-speichern">
            Datum speichern
          </FormKnopf>
          <span className="basis-full text-[13.5px] text-ink-3">Das Test-Paket, die Ampel und alle Antworten bleiben. Der Plan rechnet danach mit dem neuen Datum.</span>
        </form>
      </details>

      {f.warnung && (
        <p role="alert" className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 text-[15px] ${f.warnung.stufe === "rot" ? "bg-red-wash text-red" : "bg-amber-wash"}`} data-testid="fahrplan-warnung">
          <TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden /> <span>{f.warnung.text}</span>
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line-strong px-4 py-4" data-testid="fahrplan-schritt" data-art={schritt.art}>
        <p className="text-[12.5px] font-semibold tracking-wide text-ink-3 uppercase">Nächster Schritt</p>
        <p className="text-[17px] leading-relaxed">{schritt.text}</p>
        {(schritt.art === "kurzcheck" || schritt.art === "thema" || schritt.art === "probetest") &&
          (targets.length ? (
            <TabletSend targets={targets} worksheetId={schritt.blattId} label={schritt.knopf} />
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 text-[14.5px] text-ink-2">Aufs Tablet schicken geht, sobald die Einheit mit {name} läuft.</p>
              <Link href={`/arbeitsblatt/${schritt.blattId}`} className="btn btn-secondary btn-sm">
                <Printer size={15} aria-hidden /> Drucken
              </Link>
            </div>
          ))}
        {schritt.art === "laeuft" && (
          <>
            <AutoRefresh seconds={5} />
            {!schritt.angekommen && unitId && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-wash px-3.5 py-2.5 text-[14.5px]" data-testid="fahrplan-nicht-angekommen">
                <span className="min-w-0 flex-1">Noch nicht am Tablet angekommen. Ist das Tablet verbunden?</span>
                <form action={erneutSendenAction.bind(null, p.id, schritt.assignmentId, zurueck)}>
                  <FormKnopf className="btn btn-secondary btn-sm">Erneut senden</FormKnopf>
                </form>
                <Link href={`/arbeitsblatt/${schritt.blattId}`} className="btn btn-ghost btn-sm">
                  <Printer size={15} aria-hidden /> Drucken
                </Link>
              </div>
            )}
          </>
        )}
        {schritt.art === "nachschub" && !entsteht && (
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <form action={nachschubAction.bind(null, p.id, schritt.thema, zurueck)}>
                <FormKnopf className="btn btn-primary btn-lg" icon={<Sparkles size={18} aria-hidden />} disabled={!kann.ok} data-testid="fahrplan-neue-aufgaben">
                  {schritt.knopf}
                </FormKnopf>
              </form>
              <span className="text-[13.5px] text-ink-3">
                {NACHSCHUB_THEMA} neue Aufgaben, {nachschubKosten(NACHSCHUB_THEMA)}
              </span>
            </div>
            {!kann.ok && <p className="text-[14px] text-ink-2">{kann.grund}</p>}
            {/* beim Wiederholen ist das Thema schon sicher: da gibt es nichts einzuschätzen */}
            {!schritt.wiederholen && <SchnellEinschaetzen paketId={p.id} thema={schritt.thema} zurueck={zurueck} />}
          </div>
        )}
      </div>

      {stand && <NachschubStand f={f} zurueck={zurueck} />}

      {!voll && (
        <div className="grid gap-1.5">
          <TestAmpel ampel={f.ampel} kurz />
          <Link href={`/schueler/${p.student_id}/stoff/${p.id}`} className="w-fit text-[14px] font-medium text-accent hover:underline" data-testid="fahrplan-zum-paket">
            Test-Paket mit Lernzettel und allen Blättern ansehen
          </Link>
        </div>
      )}

      {f.plan.length > 0 && (
        <div className="grid gap-1.5" data-testid="fahrplan-plan">
          <p className="text-[14.5px] font-semibold">
            {f.plan.length === 1 ? "Noch eine Einheit bis zum Test" : `Noch ${f.plan.length} Einheiten bis zum Test`}
          </p>
          <ol className="grid divide-y divide-line rounded-xl border border-line">
            {f.plan.map((z) => (
              <li key={z.datum} className="flex flex-wrap gap-x-3 gap-y-0.5 px-3.5 py-2 text-[14.5px]">
                <span className={`num w-[5.5rem] shrink-0 ${z.heute ? "font-semibold text-accent" : "font-medium"}`}>{z.label}</span>
                <span className="min-w-0 flex-1">{z.text}</span>
                {!z.sicher && <span className="text-[13px] text-ink-3">voraussichtlich, die Woche ist noch nicht veröffentlicht</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

const WAHL: Exclude<Farbe, "offen">[] = ["sicher", "wackelt", "fehlt"];

/** Unter „neue Aufgaben“: wenn das Thema im Gespräch geklärt wurde, genügt ein Tippen. */
function SchnellEinschaetzen({ paketId, thema, zurueck }: { paketId: number; thema: string; zurueck: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-[14px] text-ink-2">
      <span>Oder mündlich geklärt? Dann sitzt es jetzt:</span>
      {WAHL.map((w) => (
        <form key={w} action={einschaetzenAction.bind(null, paketId, thema, w, zurueck)}>
          <button className="inline-flex min-h-[40px] items-center rounded-full border border-line-strong bg-surface px-3.5 text-[14px] font-semibold text-ink-2 hover:text-ink" data-testid={`schnell-${w}`}>
            {FARBE_WORT[w]}
          </button>
        </form>
      ))}
    </div>
  );
}

/**
 * Der **Abschluss** einer Einheit vor einem Test: die Ampel nach der Stunde, je Thema drei Knöpfe für das, was nur mündlich geübt
 * wurde, und die Übungsblätter für jeden Tag bis zum Test (erstellen, drucken, mitgeben, das gelöste Blatt fotografieren).
 */
export function TestAbschluss({ f, name, zurueck }: { f: Fahrplan; name: string; zurueck: string }) {
  const p = f.paket;
  const tage = f.blaetter.filter((b) => b.rolle === "tag");
  const fehlen = blaetterFuer(p, { art: "tage" }, { ampel: f.ampel, testDatum: f.pruefung.date });
  const mitgeben = zumMitgeben(p);
  const kann = nachschubMoeglich(p.student_id);
  const entsteht = nachschubLaeuft(p);
  return (
    <section className="panel grid grid-cols-1 gap-5 px-5 py-5 sm:px-7 sm:py-6" aria-label="Abschluss vor dem Test" data-testid="test-abschluss">
      <div className="grid gap-3">
        <h2 className="text-[19px] leading-tight font-semibold">
          Nach der Stunde: wo {name} für {fuerPruefung(f.pruefung.kind)} am {datumLabel(f.pruefung.date)} steht
        </h2>
        <p className="text-[14.5px] text-ink-2">Die Farbe kommt aus den Antworten am Tablet und auf den Blättern. Was ihr nur besprochen habt, tippst du hier an. Das gilt, bis {name} zu dem Thema wieder Aufgaben beantwortet.</p>
        <ul className="grid gap-2">
          {f.ampel.themen.map((t) => (
            <li key={t.thema} className="grid gap-2 rounded-xl border border-line px-3.5 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" data-testid="abschluss-thema">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 text-[15px] font-medium">{t.thema}</span>
                <AmpelMarke farbe={t.farbe} />
                <span className="num text-[13px] text-ink-3">{t.muendlich ? "mündlich eingeschätzt" : t.gezaehlt ? `${t.richtig} von ${t.gezaehlt} richtig` : "noch keine Antwort"}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Mündlich: ${t.thema}`}>
                {WAHL.map((w) => {
                  const an = t.muendlich && t.farbe === w;
                  return (
                    <form key={w} action={einschaetzenAction.bind(null, p.id, t.thema, w, zurueck)}>
                      <button
                        aria-pressed={an}
                        className={`inline-flex min-h-[44px] items-center gap-1 rounded-full border px-3.5 text-[14px] font-semibold ${an ? "border-accent bg-accent-wash text-accent" : "border-line-strong bg-surface text-ink-2 hover:text-ink"}`}
                        data-testid={`muendlich-${w}`}
                      >
                        {an && <Check size={14} aria-hidden />}
                        {FARBE_WORT[w]}
                      </button>
                    </form>
                  );
                })}
                {t.muendlich && (
                  <form action={einschaetzungWegAction.bind(null, p.id, t.thema, zurueck)}>
                    <button className="treffer min-h-[44px] px-2 text-[13.5px] text-ink-3 hover:text-ink hover:underline">zurücknehmen</button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-3 border-t border-line pt-4" data-testid="abschluss-blaetter">
        <div className="flex flex-wrap items-center gap-2">
          <Home size={18} className="text-accent" aria-hidden />
          <h3 className="min-w-0 flex-1 text-[17px] font-semibold">Übungsblätter für zu Hause</h3>
        </div>
        <p className="text-[14.5px] text-ink-2">
          Ein Blatt für jeden Tag bis zum Test, 10 bis 15 Minuten, zu den Themen, die noch nicht sitzen. Am Tag vor dem Test ein kleiner Probetest. {name} braucht dafür kein Handy: du druckst die Blätter und gibst sie mit. In der nächsten Einheit fotografierst du die gelösten Blätter, dann zählen sie in der Ampel.
        </p>
        {tage.length > 0 && (
          <ul className="grid divide-y divide-line rounded-xl border border-line">
            {tage.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5 text-[14.5px]" data-testid="abschluss-tagblatt">
                <FileText size={16} className="shrink-0 text-ink-3" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{b.datum ? datumLabel(b.datum) : "Zu Hause"}</span>
                  <span className="text-ink-3"> · {b.aufgaben} Aufgaben</span>
                </span>
                <span className="text-[13px] text-ink-2">{b.fertig ? `gelöst, ${b.richtig} von ${b.aufgaben} richtig` : b.bearbeitet ? `${b.bearbeitet} von ${b.aufgaben} gemacht` : b.hausuebungId ? "mitgegeben" : "noch nicht mitgegeben"}</span>
                {b.hausuebungId && !b.fertig && (
                  <Link href={`/schueler/${p.student_id}/hausuebung/${b.hausuebungId}/papier`} className="btn btn-secondary btn-sm" data-testid="tagblatt-foto">
                    <Camera size={15} aria-hidden /> Gelöstes Blatt fotografieren
                  </Link>
                )}
                <Link href={`/arbeitsblatt/${b.id}`} className="btn btn-ghost btn-sm">
                  <Printer size={15} aria-hidden /> Drucken
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {mitgeben.length > 0 && (
            <>
              <Link href={`/arbeitsblatt/testpaket/${p.id}`} className="btn btn-primary" data-testid="tagblaetter-drucken">
                <Printer size={16} aria-hidden /> {mitgeben.length === 1 ? "Blatt drucken" : `Alle ${mitgeben.length} Blätter drucken`}
              </Link>
              <form action={gibMitAction.bind(null, p.id, zurueck)}>
                <FormKnopf className="btn btn-secondary" icon={<Check size={16} aria-hidden />} data-testid="tagblaetter-mitgeben">
                  Mitgegeben
                </FormKnopf>
              </form>
            </>
          )}
          {fehlen.length > 0 && !entsteht && (
            <>
              <form action={nachschubAction.bind(null, p.id, "", zurueck)}>
                <FormKnopf className={`btn ${mitgeben.length ? "btn-secondary" : "btn-primary"}`} icon={<Sparkles size={16} aria-hidden />} disabled={!kann.ok} data-testid="tagblaetter-erstellen">
                  {fehlen.length === 1 ? `Übungsblatt für ${tagKurz(fehlen[0].datum!)} erstellen` : `Übungsblätter für ${fehlen.length} Tage erstellen`}
                </FormKnopf>
              </form>
              <span className="text-[13.5px] text-ink-3">{nachschubKosten(fehlen.length * NACHSCHUB_TAG)}</span>
            </>
          )}
        </div>
        {mitgeben.length > 0 && <p className="text-[13.5px] text-ink-3">„Mitgegeben“ trägt jedes Blatt als Hausübung für seinen Tag ein. Wer ein Handy hat, kann es auch in der Schüler-App lösen.</p>}
        {fehlen.length > 0 && !kann.ok && <p className="text-[14px] text-ink-2">{kann.grund}</p>}
        {!fehlen.length && tage.length > 0 && spaeterMehr(f.pruefung.date) && (
          <p className="text-[13.5px] text-ink-3" data-testid="tagblaetter-spaeter">
            Blätter entstehen immer für die nächsten {TAGE_MAX} Tage. Für die Tage danach kannst du sie in einer späteren Einheit erstellen, dann passen sie zum Stand von dann.
          </p>
        )}
        {!fehlen.length && !tage.length && <p className="text-[14.5px] text-ink-2">{f.tage.tage <= 0 ? "Der Test ist heute oder vorbei: keine Blätter mehr." : "Für alle Tage bis zum Test gibt es ein Blatt."}</p>}
        <NachschubStand f={f} zurueck={zurueck} />
      </div>
    </section>
  );
}
