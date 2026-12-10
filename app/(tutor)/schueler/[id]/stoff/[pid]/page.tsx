import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, ClipboardCheck, FileText, Gamepad2, Loader2, Pencil, Presentation, Printer, RotateCcw, ShieldAlert, Gauge } from "lucide-react";
import { nochmalStoffpaketAction, uebernimmStoffpaketAction, verwirfStoffpaketAction } from "@/app/stoffpaket-actions";
import { AutoRefresh } from "@/components/AutoRefresh";
import { TabletSend } from "@/components/device/TabletSend";
import { FormKnopf } from "@/components/FormKnopf";
import { LernzettelInhalt } from "@/components/Lernzettel";
import { MathText } from "@/components/MathText";
import { FolieVorschau } from "@/components/praesentation/KiVorschlag";
import { TestAmpel } from "@/components/TestAmpel";
import { PaketFuerWeitere } from "@/components/test/PaketKopie";
import { TestAbschluss, TestFahrplan } from "@/components/test/TestFahrplan";
import { PageHeader, Pill, Reveal } from "@/components/ui";
import { budget } from "@/lib/ai/config";
import { requireTeacher } from "@/lib/auth";
import { getPraesEntwurf } from "@/lib/praesentation-ki";
import { getPraesentation } from "@/lib/praesentationen";
import * as repo from "@/lib/repo";
import { blaetterVon, getStoffpaket, kostenUsd } from "@/lib/stoffpaket";
import { ampelVon, FENSTER, MIN_SICHER, SICHER_AB, tageBis } from "@/lib/testpaket";
import { kopieVon, kopieZiele } from "@/lib/testpaket-kopie";
import { fahrplanVon } from "@/lib/testplan";
import { spielkartenVon } from "@/lib/spielkarten";
import { leseKarten } from "@/lib/spielkarten-text";
import { runningUnitForStudent } from "@/lib/units";

export const metadata = { title: "Stoff vorbereiten" };

const BLATT_HILFE = {
  vorbereitung: "Zum Einstieg: zeigt, was schon sitzt. Ein Versuch, keine Tipps.",
  uebung: "Zum Üben, mit Hilfen.",
  test: "Wie eine Schularbeit: ein Versuch, keine Tipps, mit Lösungen für dich.",
} as const;
/** Dieselben Blätter in einem Test-Paket („Test steht an“, lib/testpaket.ts). */
const TEST_BLATT_HILFE = {
  vorbereitung: "Zuerst am Tablet: zeigt je Thema, was schon sitzt. Ein Versuch, keine Tipps.",
  uebung: "Zum Üben, mit Hilfen. Jede Antwort zählt für die Ampel.",
  test: "Zum Schluss, wie der echte Test: ein Versuch, keine Tipps, mit Punkten und Note.",
  tag: "Für einen Tag zu Hause, 10 bis 15 Minuten auf Papier. Gelöst und fotografiert zählt es für die Ampel.",
} as const;

/**
 * Ein Lauf von „Stoff vorbereiten“ (lib/stoffpaket.ts): solange er läuft, was gerade passiert (die Seite lädt sich neu); dann
 * alles in einer Vorschau mit „Alles übernehmen“ oder „Verwerfen“; danach die Blätter zum Senden und Drucken.
 */
export default async function StoffpaketSeite({ params, searchParams }: { params: Promise<{ id: string; pid: string }>; searchParams: Promise<{ fehler?: string; ziel?: string }> }) {
  await requireTeacher();
  const { id, pid } = await params;
  const sp = await searchParams;
  const p = getStoffpaket(Number(pid));
  if (!p || p.student_id !== Number(id)) notFound();
  const student = repo.getStudent(p.student_id)!;
  const first = student.name.split(" ")[0];
  // ein Test-Paket: dieselbe Seite mit anderen Worten, dazu die Ampel je Thema
  const istTest = p.art === "test";
  const back = istTest ? { href: `/schueler/${student.id}/test-steht-an`, label: "Test steht an" } : { href: `/schueler/${student.id}/stoff`, label: "Stoff vorbereiten" };
  const kopf = istTest ? `Test steht an: ${student.name}` : `Stoff vorbereiten: ${student.name}`;

  if (p.status === "laeuft") {
    return (
      <>
        <PageHeader title={kopf} back={back} />
        <AutoRefresh seconds={4} />
        <section className="panel grid max-w-[720px] gap-3 px-5 py-6" aria-live="polite" data-testid="stoffpaket-laeuft">
          <p className="flex items-center gap-3 text-[17px] font-semibold">
            <Loader2 size={20} className="animate-spin text-accent" aria-hidden /> {istTest ? "Das Test-Paket wird gebaut" : "Wird erstellt"}: {p.schritt || "Unterlagen lesen"} …
          </p>
          <p className="text-[14.5px] text-ink-2">
            {istTest
              ? "Das dauert meist 3 bis 6 Minuten, weil jede Aufgabe ein zweites Mal geprüft wird. Du kannst die Seite schließen, es läuft weiter. Unter „Test steht an“ beim Schüler findest du es wieder."
              : "Das dauert meist 2 bis 5 Minuten. Du kannst die Seite schließen, es läuft weiter. Unter „Stoff vorbereiten“ beim Schüler findest du es wieder."}
          </p>
        </section>
      </>
    );
  }

  if (p.status === "fehler" || p.status === "verworfen") {
    return (
      <>
        <PageHeader title={kopf} back={back} />
        <section className="panel grid max-w-[720px] gap-3 px-5 py-5" data-testid="stoffpaket-fehler">
          <p className="text-[15.5px]">{p.status === "verworfen" ? "Verworfen. Beim Schüler ist nichts davon angekommen." : p.fehler || "Das hat nicht geklappt."}</p>
          {p.status === "fehler" && (
            <form action={nochmalStoffpaketAction.bind(null, p.id)}>
              <FormKnopf className="btn btn-primary" icon={<RotateCcw size={16} aria-hidden />}>
                Noch einmal mit denselben Fotos
              </FormKnopf>
            </form>
          )}
        </section>
      </>
    );
  }

  const blaetter = blaetterVon(p);
  const spielkarten = spielkartenVon(p.id);
  const entwurf = p.praes_entwurf_id ? getPraesEntwurf(p.praes_entwurf_id) : null;
  const praes = p.praesentation_id ? getPraesentation(p.praesentation_id) : null;
  const usd = kostenUsd(p);
  const cent = Math.round((usd / budget().usdPerEur) * 100);
  const unit = runningUnitForStudent(student.id);
  const targets = unit ? [{ unitId: unit.id, student: first }] : [];
  const fertig = p.status === "fertig";
  const pruefung = p.pruefung_id ? repo.getTest(p.pruefung_id) : null;
  const ampel = istTest ? ampelVon(p) : null;
  const tag = (d: string) => `${Number(d.slice(8, 10))}.${Number(d.slice(5, 7))}.`;
  const fahrplan = istTest ? fahrplanVon(p) : null;
  const hier = `/schueler/${student.id}/stoff/${p.id}`;
  // übernommen von einem anderen Schüler (lib/testpaket-kopie.ts): das steht oben, und Kosten gab es keine
  const uebernommenVon = istTest ? kopieVon(p) : null;

  return (
    <>
      <PageHeader
        title={p.thema || "Stoff"}
        back={back}
        subtitle={`${p.fach}${istTest && pruefung ? ` · ${pruefung.kind || "Test"} am ${tag(pruefung.date)} (${tageBis(pruefung.date).text})` : ""} · für ${student.name}${usd > 0 ? ` · hat ${cent < 1 ? "unter 1" : cent} Cent gekostet` : ""}${uebernommenVon ? ` · übernommen von ${uebernommenVon}` : ""}`}
      />
      <div className="grid max-w-[1000px] gap-6">
        {sp.fehler && (
          <p role="alert" className="rounded-2xl bg-red-wash px-4 py-3 text-[15px] text-red">
            {sp.fehler}
          </p>
        )}
        {fertig ? (
          <section className="panel grid gap-3 px-5 py-4" data-testid="stoffpaket-fertig">
            {istTest ? (
              <p className="text-[15.5px]">
                Das Test-Paket ist fertig, jede Aufgabe wurde ein zweites Mal geprüft. Schau es kurz durch. Mit <span className="font-semibold">„Alles übernehmen“</span> steht der Lernzettel{spielkarten.length ? " mit den Spielkarten" : ""} in {first}s App, und du schickst als Erstes den Kurzcheck aufs Tablet.
              </p>
            ) : (
              <p className="text-[15.5px]">
                Alles ist fertig. Schau es kurz durch. Mit <span className="font-semibold">„Alles übernehmen“</span> steht der Ablauf mit der Präsentation für die {unit ? "laufende" : "nächste"} Einheit bereit und der Lernzettel{spielkarten.length ? " und die Spielkarten" : ""} in {first}s App. Die Blätter schickst du dann aufs Tablet oder druckst sie.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <form action={uebernimmStoffpaketAction.bind(null, p.id)}>
                <FormKnopf className="btn btn-primary" icon={<CheckCircle2 size={16} aria-hidden />} data-testid="stoffpaket-uebernehmen">
                  Alles übernehmen
                </FormKnopf>
              </form>
              <form action={verwirfStoffpaketAction.bind(null, p.id)}>
                <FormKnopf className="btn btn-ghost">
                  Verwerfen
                </FormKnopf>
              </form>
            </div>
          </section>
        ) : (
          <section className="panel flex flex-wrap items-center gap-3 px-5 py-4" data-testid="stoffpaket-uebernommen">
            <CheckCircle2 size={18} className="shrink-0 text-green" aria-hidden />
            <p className="min-w-0 flex-1 text-[15px]">Übernommen. {sp.ziel || "Der Lernzettel steht in der Schüler-App."}</p>
            {unit && (
              <Link href={`/einheiten/${unit.id}`} className="btn btn-secondary btn-sm">
                Zur Einheit
              </Link>
            )}
          </section>
        )}

        {/* zwei Schüler, derselbe Stoff: das Paket mit einem Tipp auch für den zweiten, ohne die KI noch einmal zu fragen */}
        {istTest && <PaketFuerWeitere paketId={p.id} name={first} ziele={kopieZiele(p)} datum={pruefung?.date ?? null} />}

        {/* übernommen: der nächste Schritt bis zum Test, mit den Einheiten aus dem Stundenplan (lib/testplan.ts) */}
        {fahrplan && !fertig && <TestFahrplan f={fahrplan} name={first} unitId={unit?.id ?? null} zurueck={hier} voll stand={false} />}

        {ampel && (
          <section className="panel grid gap-3 px-5 py-5" aria-label="Ampel je Thema" data-testid="testpaket-ampel">
            <div className="flex flex-wrap items-center gap-2">
              <Gauge size={18} className="text-accent" aria-hidden />
              <h2 className="min-w-0 flex-1 text-[17px] font-semibold">Wo {first} steht</h2>
              <span className="num text-[13px] text-ink-3">
                {ampel.bearbeitet} von {ampel.aufgaben} Aufgaben beantwortet
              </span>
            </div>
            <TestAmpel ampel={ampel} ohneSchritt={Boolean(fahrplan)} />
            <p className="text-[13px] text-ink-3">Die Ampel rechnet nur aus dem, was {first} an den Aufgaben dieses Pakets beantwortet hat (am Tablet oder auf einem Blatt, das du fotografiert hast): je Thema die letzten {FENSTER} Aufgaben, bei jeder der erste Versuch. Sicher heißt mindestens {MIN_SICHER} Aufgaben und mindestens {Math.round(SICHER_AB * 100)} % richtig, von {FENSTER} Aufgaben also {Math.ceil(SICHER_AB * FENSTER)}.</p>
          </section>
        )}

        {fahrplan && !fertig && <TestAbschluss f={fahrplan} name={first} zurueck={hier} />}

        {p.unsicher.length > 0 && (
          <section className="grid gap-1.5 rounded-2xl bg-amber-wash px-5 py-4" aria-label="Bitte prüfen">
            <p className="flex items-center gap-2 text-[15px] font-semibold">
              <ShieldAlert size={17} aria-hidden /> Bitte prüfen
            </p>
            <ul className="grid list-disc gap-0.5 pl-6 text-[14.5px]">
              {p.unsicher.map((u, i) => (
                <li key={i}>{u}</li>
              ))}
            </ul>
          </section>
        )}

        {p.lernzettel && (
          <section className="panel grid gap-3 px-5 py-5" aria-label="Lernzettel">
            <div className="flex flex-wrap items-center gap-2">
              <FileText size={18} className="text-accent" aria-hidden />
              <h2 className="min-w-0 flex-1 text-[17px] font-semibold">Lernzettel</h2>
              <Link href={`/arbeitsblatt/lernzettel/${p.id}`} className="btn btn-secondary btn-sm">
                <Printer size={15} aria-hidden /> Drucken oder PDF
              </Link>
            </div>
            <Reveal label="Lernzettel ansehen">
              <div className="rounded-xl border border-line px-4 py-4 text-[15px]">
                <LernzettelInhalt z={p.lernzettel} />
              </div>
            </Reveal>
          </section>
        )}

        {spielkarten.map((satz) => {
          const karten = leseKarten(satz.text).karten;
          return (
            <section key={satz.id} className="panel grid gap-3 px-5 py-5" aria-label="Spielkarten" data-testid="stoffpaket-spielkarten">
              <div className="flex flex-wrap items-center gap-2">
                <Gamepad2 size={18} className="text-accent" aria-hidden />
                <h2 className="min-w-0 flex-1 text-[17px] font-semibold">
                  Spielkarten <span className="font-normal text-ink-3">· {karten.length} Karten</span>
                </h2>
                {satz.aktiv ? <Pill tone="green">im Spiel</Pill> : null}
                <Link href={`/schueler/${student.id}/spielkarten/${satz.id}`} className="btn btn-secondary btn-sm">
                  <Pencil size={15} aria-hidden /> Ansehen und ändern
                </Link>
              </div>
              <p className="text-[14px] text-ink-2">
                {satz.aktiv
                  ? `${first} spielt sie in der Schüler-App unter Spiele › Dein Stoff und im Blockwerk.`
                  : `Mit „Alles übernehmen“ spielt ${first} sie in der Schüler-App unter Spiele › Dein Stoff und im Blockwerk. Die richtige Antwort ist grün.`}
              </p>
              <ol className="grid gap-1.5 text-[14.5px]">
                {karten.slice(0, 6).map((k, i) => (
                  <li key={i} className="min-w-0">
                    <span className="line-clamp-2">
                      {k.frage}{" "}
                      {k.art === "wahl" ? (
                        <>
                          <b className="text-green">{k.richtig}</b>
                          <span className="text-ink-3"> · {k.falsch.join(" · ")}</span>
                        </>
                      ) : (
                        <span className="text-ink-2">{k.teile.join(" → ")}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
              {karten.length > 6 && <p className="text-[13.5px] text-ink-3">und {karten.length - 6} weitere</p>}
            </section>
          );
        })}

        {blaetter
          .filter((b) => b.verlangt)
          .map((b) => {
            const tasks = b.id ? repo.listTasks(b.id) : [];
            const w = b.id ? repo.getWorksheet(b.id) : null;
            // schon bearbeitet: das ausgefüllte Blatt (lib/blatt-druck.ts) und wie es ausging
            const bearbeitet = b.id ? repo.listAssignmentsForWorksheet(b.id).find((a) => a.student_id === p.student_id && a.done_count > 0) : undefined;
            return (
              <section key={b.key} className="panel grid gap-3 px-5 py-5" aria-label={b.titel} data-testid={`stoffpaket-blatt-${b.blatt}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <ClipboardCheck size={18} className="text-accent" aria-hidden />
                  <h2 className="min-w-0 flex-1 text-[17px] font-semibold">
                    {istTest ? b.titel : b.blatt === "test" && pruefung ? `Probeschularbeit zur ${pruefung.kind || "Prüfung"} am ${tag(pruefung.date)}` : b.titel}
                    {b.id && <span className="font-normal text-ink-3"> · {tasks.length} Aufgaben</span>}
                  </h2>
                  {bearbeitet ? (
                    <Pill tone="green">
                      {bearbeitet.correct_count} von {tasks.length} richtig
                    </Pill>
                  ) : (
                    w?.status === "freigegeben" && <Pill tone="green">gesendet</Pill>
                  )}
                </div>
                {!b.id ? (
                  <p className="text-[14.5px] text-ink-2">Dafür hat die KI keine brauchbaren Aufgaben geliefert.</p>
                ) : (
                  <>
                    <p className="text-[14px] text-ink-2">{istTest ? TEST_BLATT_HILFE[b.blatt] : b.blatt !== "tag" ? BLATT_HILFE[b.blatt] : ""}</p>
                    {(() => {
                      const liste = (
                        <ol className="grid list-decimal gap-1 pl-6 text-[14.5px]">
                          {tasks.map((t) => (
                            <li key={t.id} className="min-w-0">
                              <span className="line-clamp-2">
                                <MathText text={t.prompt} />
                                {istTest && t.data.thema && b.blatt !== "uebung" ? <span className="text-ink-3"> · {t.data.thema}</span> : null}
                              </span>
                            </li>
                          ))}
                        </ol>
                      );
                      // ein Test-Paket hat viele Blätter: die Aufgaben erst auf ein Tippen
                      return istTest ? <Reveal label="Aufgaben ansehen">{liste}</Reveal> : liste;
                    })()}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {bearbeitet && (
                        <Link href={`/arbeitsblatt/zuweisung/${bearbeitet.id}`} className="btn btn-primary btn-sm" data-testid="ausgefuellt-drucken">
                          <Printer size={15} aria-hidden /> Ausgefüllt drucken
                        </Link>
                      )}
                      {!fertig && targets.length > 0 && <TabletSend targets={targets} worksheetId={b.id} small />}
                      <Link href={`/uebungen/${b.id}`} className="btn btn-secondary btn-sm">
                        <Pencil size={15} aria-hidden /> Ansehen und ändern
                      </Link>
                      <Link href={`/arbeitsblatt/${b.id}`} className="btn btn-secondary btn-sm">
                        <Printer size={15} aria-hidden /> Drucken
                      </Link>
                      <Link href={`/arbeitsblatt/${b.id}?loesungen=seite`} className="btn btn-ghost btn-sm">
                        Mit Lösungen drucken
                      </Link>
                    </div>
                  </>
                )}
              </section>
            );
          })}

        {p.teile.includes("praesentation") && (
          <section className="panel grid gap-3 px-5 py-5" aria-label="Präsentation" data-testid="stoffpaket-praesentation">
            <div className="flex flex-wrap items-center gap-2">
              <Presentation size={18} className="text-accent" aria-hidden />
              <h2 className="min-w-0 flex-1 text-[17px] font-semibold">Präsentation{entwurf ? <span className="font-normal text-ink-3"> · {entwurf.deck.folien.length} Folien mit Sprechtext</span> : null}</h2>
              {praes && (
                <Link href={`/mehr/praesentationen/${praes.id}`} className="btn btn-secondary btn-sm">
                  Öffnen
                </Link>
              )}
              {p.paket_id && (
                <Link href={`/mehr/lernpakete/${p.paket_id}`} className="btn btn-ghost btn-sm">
                  Ablauf ansehen
                </Link>
              )}
            </div>
            {entwurf ? (
              <Reveal label="Folien ansehen">
                <div className="grid gap-3 sm:grid-cols-2">
                  {entwurf.deck.folien.map((f, i) => (
                    <div key={i} className="grid gap-1.5">
                      <FolieVorschau f={f} nr={i + 1} />
                      {/* der Vortragstext mischt Sprechtext und Regie („der Schüler arbeitet 10 Minuten allein“): darum nicht „Du sagst“ */}
                      {f.notiz && <p className="text-[13px] text-ink-2">Hinweis für dich: {f.notiz}</p>}
                    </div>
                  ))}
                </div>
              </Reveal>
            ) : (
              <p className="text-[14.5px] text-ink-2">Die Präsentation konnte nicht erstellt werden. Im Ablauf kannst du sie später mit „Präsentation erstellen“ nachholen.</p>
            )}
          </section>
        )}

        {p.weggelassen.length > 0 && (
          <Reveal label={`Weggelassen (${p.weggelassen.length})`}>
            <ul className="grid list-disc gap-0.5 pl-6 text-[13.5px] text-ink-2">
              {p.weggelassen.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </Reveal>
        )}
      </div>
    </>
  );
}
