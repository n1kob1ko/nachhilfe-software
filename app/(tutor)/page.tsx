import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Plus } from "lucide-react";
import { loadDemoData } from "@/app/actions";
import { Frisch } from "@/components/Frisch";
import { AlteAnker } from "@/components/heute/AlteAnker";
import { SchuelerKarte } from "@/components/heute/SchuelerKarte";
import { SchuelerWahl } from "@/components/heute/SchuelerWahl";
import { NoteFehltListe, PruefungEintragen } from "@/components/heute/Pruefungen";
import { TestsInSichtListe } from "@/components/heute/TestsInSicht";
import { TodoListe } from "@/components/heute/TodoListe";
import { Avatar } from "@/components/Art";
import { BikoBriefing } from "@/components/biko/BikoBriefing";
import { bikoFuer, briefingHeute } from "@/lib/biko";
import { Restzeit } from "@/components/Elapsed";
import { Empty, MasteryBar, TrendBadge, formatTime } from "@/components/ui";
import { requireTeacher } from "@/lib/auth";
import { meineWoche, schuelerFortschritt, type PlanTag, type SchuelerFortschritt } from "@/lib/dashboard";
import { heuteKarten, naechsterPunkt, tagesplan } from "@/lib/heute";
import { expectedSubject } from "@/lib/learning";
import { bisBeginnLabel, zeitfenster } from "@/lib/planung/heute";
import { ZEITZONE, wienerDatum, wienerMinuten } from "@/lib/planung/zeit";
import * as repo from "@/lib/repo";
import { fachNamen } from "@/lib/faecher";
import { noteFehlt, schnellSchueler } from "@/lib/pruefung-schnell";
import { offeneAbschluesse } from "@/lib/situation";
import { SICHT_TAGE, testsInSicht } from "@/lib/testplan";
import { listUnits, platzFuerEinheit, runningUnits } from "@/lib/units";
import { zuErledigen } from "@/lib/zu-erledigen";
import { zuHauseSeitGestern } from "@/lib/zu-hause";

export const metadata = { title: "Heute" };

const firstName = (n: string) => n.split(" ")[0];

/**
 * **Heute** als Dashboard (niko, 01.11.2026: „Die Heute-Seite soll wie ein Dashboard aussehen“, mit meiner Woche, wie
 * sich die Schüler verbessert haben und den Dingen zu erledigen; die Farben bleiben). Oben vier Kennzahlen (heute, diese
 * Woche, zu erledigen, verbessert), darunter Karten:
 *
 * - **Heute**: die heutigen Schüler, jeder auf einer kurzen Karte aus der automatischen Vorbereitung (lib/heute.ts):
 *   Zeit, Name, Fach, Thema, nahe Prüfung und „Einheit starten“, der Rest zugeklappt unter „Mehr“; erledigte Einheiten
 *   nur als Zeile. Ohne Plan die Schülerwahl. Fehlende KI-Briefings bereitet die App im Hintergrund vor.
 * - **Zu erledigen** (lib/zu-erledigen.ts): die ersten fünf offenen Punkte mit Abhaken, offene Abschlüsse zuerst.
 * - **Meine Woche** (lib/dashboard.ts): der Wochenplan des angemeldeten Lehrers, je Tag die Termine. Die Kennzahl
 *   „Diese Woche“ zählt genau diese Termine (gehalten, geplant, ohne Einheit).
 * - **Fortschritt deiner Schüler** (lib/dashboard.ts): Lernstand und Veränderung der letzten vier Wochen.
 *
 * Läuft eine Einheit, steht sie ganz oben auf der Bühne mit „Zum Unterricht“. Heute leitet nie um; wohin die Lehrkraft
 * gehört, entscheidet `/jetzt`. Die volle Liste „Zu erledigen“, die Vorbereitung der nächsten Tage und der Wochenplan
 * bleiben unter Erweitert › Übersicht (`/mehr/uebersicht`).
 */
export default async function HeutePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const teacher = await requireTeacher();
  const sp = await searchParams;
  // „Meine Woche“ ist umgezogen; alte Links (auch die Terminanfragen) kommen mit allen Angaben an
  if (sp.tab === "woche") {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) for (const x of [v ?? []].flat()) q.append(k, x);
    redirect(`/mehr/uebersicht?${q.toString()}`);
  }
  const now = new Date();
  const students = repo.listStudents();
  if (students.length === 0) {
    return (
      <>
        <Frisch />
        <Greeting name={teacher.name} date={now} />
        <Empty
          title="Noch keine Schüler angelegt"
          action={
            <>
              <Link href="/schueler/neu" className="btn btn-primary btn-lg">
                <Plus size={18} aria-hidden /> Ersten Schüler anlegen
              </Link>
              <form action={loadDemoData}>
                <button className="btn btn-secondary btn-lg">Mit Beispiel-Schülern ausprobieren</button>
              </form>
            </>
          }
        >
          Lege einen Schüler an. Danach startest du hier mit einem Klick die erste Einheit.
        </Empty>
      </>
    );
  }

  const byId = new Map(students.map((s) => [s.id, s]));
  const running = runningUnits(teacher.id);
  const punkte = tagesplan(teacher.id, now);
  const karten = heuteKarten(teacher.id, punkte, now, { kiVorbereiten: true });
  // der nächste Schüler: sein Knopf ist der Hauptknopf, solange keine Einheit läuft
  const naechster = naechsterPunkt(punkte, now);
  const jetzt = wienerMinuten(now);
  const heute = new Set(punkte.map((p) => p.studentId));
  // „Anderen Schüler starten“: wer heute keinen Platz hat, die zuletzt unterrichteten zuerst
  const zuletzt = [...new Set(listUnits({ teacherId: teacher.id }).map((u) => u.student_id))];
  const andere = [...new Set([...zuletzt, ...students.map((s) => s.id)])].filter((id) => byId.has(id) && !heute.has(id) && !running.some((u) => u.student_id === id)).map((id) => byId.get(id)!);

  // offene Abschlüsse der letzten 14 Tage, auch automatisch beendete (lib/situation.ts): oben in „Zu erledigen“
  const abschluesse = offeneAbschluesse(teacher.id, { now });
  const offen = zuErledigen(teacher.id, wienerDatum(now), now).offen;
  const ueberfaellig = offen.filter((p) => p.zustand === "ueberfaellig").length;
  const woche = meineWoche(teacher.id, now);
  const fortschritt = schuelerFortschritt(teacher.id, now.getTime());
  const tests = testsInSicht(teacher.id, now);
  const noten = noteFehlt(teacher.id, now);
  // das Tagesbriefing von Biko (lib/biko.ts), nur für die Verwaltung und nur wenn es für heute fertig ist
  const biko = bikoFuer(teacher) ? briefingHeute(teacher.id, now) : null;
  // Teil des Morgen-Briefings (niko 14.12.2026, Biko Punkt 4): wer seit gestern zu Hause geübt hat, ohne KI
  const zuHause = bikoFuer(teacher)
    ? zuHauseSeitGestern(
        [...new Set([...heute, ...zuletzt, ...students.filter((s) => s.teacher_id === teacher.id).map((s) => s.id)])].flatMap((id) => (byId.has(id) ? [{ id, name: byId.get(id)!.name }] : [])),
        now.getTime(),
      )
    : [];

  return (
    <>
      <Frisch />
      <AlteAnker />
      <Greeting name={teacher.name} date={now} />

      {running.length > 0 && (
        <div className="mb-8 grid gap-3">
          {running.map((u) => {
            // der Platz im Wochenplan liefert das geplante Ende: „09:40–11:20 · noch 38 min“
            const platz = platzFuerEinheit(u);
            const fenster = platz ? zeitfenster(platz, now) : null;
            return (
              <section key={u.id} className="buehne px-5 py-5 md:px-7" aria-label="Laufende Einheit" data-testid="laeuft-karte">
                <div className="relative z-10 flex flex-wrap items-center gap-x-6 gap-y-4">
                  <div className="setzen min-w-0 flex-1">
                    <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold text-white">
                      <span className="h-2 w-2 rounded-full bg-white" aria-hidden /> läuft
                    </p>
                    <h2 className="mt-2 text-[24px] leading-tight font-semibold md:text-[28px]">Unterricht mit {firstName(u.student_name)}</h2>
                    <p className="buehne-meta mt-1 text-[15px]">
                      {fenster ? <span className="num">{fenster.label}</span> : <>seit <span className="num">{formatTime(u.started_at)}</span></>}
                      {fenster?.restMinuten !== null && fenster?.restMinuten !== undefined && (
                        <>
                          {" · "}
                          <Restzeit rest={fenster.restMinuten} ab={now.getTime()} />
                        </>
                      )}
                      {u.subject && ` · ${u.subject}`}
                    </p>
                  </div>
                  <Link href={`/einheiten/${u.id}`} className="btn btn-primary btn-lg w-full sm:w-auto">
                    Zum Unterricht <ArrowRight size={18} aria-hidden />
                  </Link>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <ul className="staffel mb-6 grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Auf einen Blick" data-testid="kennzahlen">
        <Kennzahl
          voll={running.length === 0}
          wort="Heute"
          wert={String(punkte.length)}
          zusatz={naechster ? `als Nächstes ${naechster.zeit.split("–")[0]} ${firstName(naechster.studentName)}` : punkte.length > 0 ? (punkte.length === 1 ? "Einheit" : "Einheiten") : "niemand eingeplant"}
          href="#heute"
        />
        <Kennzahl
          wort="Diese Woche"
          wert={String(woche.termine)}
          zusatz={
            [woche.gehalten > 0 && `${woche.gehalten} gehalten`, woche.geplant > 0 && `${woche.geplant} geplant`, woche.ohneEinheit > 0 && `${woche.ohneEinheit} ohne Einheit`].filter(Boolean).join(" · ") ||
            "nichts geplant"
          }
          href="#woche"
        />
        <Kennzahl
          wort="Zu erledigen"
          wert={String(offen.length + abschluesse.length)}
          zusatz={offen.length + abschluesse.length === 0 ? "nichts offen" : ueberfaellig ? `davon ${ueberfaellig} überfällig` : abschluesse.length ? `davon ${abschluesse.length} Abschluss` : "offen"}
          href="#zu-erledigen"
        />
        <Kennzahl wort="Verbessert" wert={String(fortschritt.besser)} zusatz={`von ${fortschritt.liste.length} Schülern · 4 Wochen`} href="#fortschritt" />
      </ul>

      <div className="staffel grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Karte id="heute" titel={heute.size > 0 ? `Heute: ${heute.size} Schüler` : "Heute"} className="md:col-span-2">
          {punkte.length === 0 ? (
            <>
              <p className="text-[15px] text-ink-2">Heute ist niemand eingeplant. Mit wem arbeitest du jetzt?</p>
              <SchuelerWahl students={andere} offen />
            </>
          ) : (
            <>
              <ul className="grid gap-3">
                {punkte.map((p) => (
                  <SchuelerKarte
                    key={p.key}
                    p={p}
                    student={byId.get(p.studentId)}
                    karte={karten.get(p.key)}
                    fach={p.fach || expectedSubject(p.studentId, now.getTime(), karten.get(p.key)?.fach)}
                    haupt={running.length === 0 && naechster?.key === p.key}
                    oben={running.some((u) => u.id === p.einheitId)}
                    wann={naechster?.key === p.key && p.startMin > jetzt ? bisBeginnLabel(p.startMin - jetzt) : null}
                  />
                ))}
              </ul>
              {andere.length > 0 && (
                <div className="mt-4">
                  <SchuelerWahl students={andere} />
                </div>
              )}
            </>
          )}
        </Karte>

        <Karte
          id="zu-erledigen"
          titel="Zu erledigen"
          action={
            offen.length > 5 ? (
              <Link href="/mehr/uebersicht#offen" className="link text-[14px] font-medium">
                Alle {offen.length}
              </Link>
            ) : null
          }
          testid="heute-hinweise"
        >
          {offen.length === 0 && abschluesse.length === 0 ? (
            <p className="flex items-center gap-2 text-[15px] text-ink-2">
              <CheckCircle2 size={18} className="text-green" aria-hidden /> Nichts offen.
            </p>
          ) : (
            <div className="-mx-5 -mb-4">
              {abschluesse.length > 0 && (
                <Link href="/abschluss" className="flex min-h-[52px] items-center gap-3 border-b border-line px-5 py-2 text-[14px] font-medium text-accent hover:bg-panel/60">
                  <CheckCircle2 size={19} className="shrink-0" aria-hidden />
                  {abschluesse.length === 1 ? `Abschluss mit ${firstName(abschluesse[0].studentName)} offen` : `${abschluesse.length} Abschlüsse offen`}
                </Link>
              )}
              <TodoListe punkte={offen.slice(0, 5)} rahmen={false} />
            </div>
          )}
        </Karte>

        {/* Prüfungen (niko 21.12.2026: direkt am Dashboard eintragen): „Prüfung eintragen“, „Note fehlt“ für vorbei ohne
            Ergebnis (lib/pruefung-schnell.ts) und die Tests der nächsten 14 Tage mit Ampel (lib/testplan.ts) */}
        <Karte
          id="tests"
          titel="Prüfungen"
          className="md:col-span-2 xl:col-span-3"
          testid="heute-tests"
          action={<PruefungEintragen schueler={schnellSchueler(teacher.id, now)} faecher={fachNamen()} heute={wienerDatum(now)} />}
        >
          {noten.length > 0 && (
            <div className="mb-4" data-testid="heute-note-fehlt">
              <h3 className="mb-2 text-[14px] font-semibold text-amber">Note fehlt</h3>
              <NoteFehltListe punkte={noten} heute={wienerDatum(now)} />
            </div>
          )}
          {tests.length > 0 ? (
            <>
              <h3 className="mb-2 text-[14px] font-semibold text-ink-2">In den nächsten {SICHT_TAGE} Tagen</h3>
              <TestsInSichtListe tests={tests} />
            </>
          ) : (
            <p className="text-[15px] text-ink-2">In den nächsten {SICHT_TAGE} Tagen steht keine Prüfung an.</p>
          )}
        </Karte>

        {biko?.status === "fertig" && (
          <Karte
            id="biko"
            titel="Briefing von Biko"
            className="md:col-span-2 xl:col-span-3"
            testid="biko-karte"
            action={
              <Link href="/mehr/biko" className="link text-[14px] font-medium">
                Alles ansehen
              </Link>
            }
          >
            <BikoBriefing a={biko} kompakt />
          </Karte>
        )}

        {zuHause.length > 0 && (
          <Karte id="zu-hause" titel="Seit gestern zu Hause geübt" className="md:col-span-2 xl:col-span-3" testid="heute-zu-hause">
            <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {zuHause.map((z) => (
                <li key={z.studentId} className="min-w-0 text-[15px]">
                  <Link href={`/schueler/${z.studentId}`} className="font-medium hover:underline">
                    {z.name}
                  </Link>
                  <span className="num text-ink-2">
                    {" "}
                    · {z.geuebt.minuten >= 1 ? `${z.geuebt.minuten} min, ` : ""}
                    {z.geuebt.anzahl} {z.geuebt.anzahl === 1 ? "Aufgabe" : "Aufgaben"}, {Math.round((z.geuebt.richtig / z.geuebt.anzahl) * 100)}&nbsp;% richtig
                  </span>
                  {z.geuebt.was.length > 0 && <span className="block truncate text-[13.5px] text-ink-3">{z.geuebt.was.map((w) => w.titel).join(", ")}</span>}
                </li>
              ))}
            </ul>
          </Karte>
        )}

        <Karte
          id="woche"
          titel="Meine Woche"
          className="md:col-span-2 xl:col-span-3"
          action={
            <Link href="/mehr/uebersicht?tab=woche" className="link text-[14px] font-medium">
              Ganzer Wochenplan
            </Link>
          }
        >
          <WochenPlan plan={woche.plan} label={woche.label} />
        </Karte>

        <Karte
          id="fortschritt"
          titel={fortschritt.alle ? "Fortschritt aller Schüler" : "Fortschritt deiner Schüler"}
          className="md:col-span-2 xl:col-span-3"
          action={
            <Link href="/schueler" className="link text-[14px] font-medium">
              Alle Schüler
            </Link>
          }
        >
          <Fortschritt f={fortschritt} />
        </Karte>
      </div>
    </>
  );
}

function Greeting({ name, date }: { name: string; date: Date }) {
  return (
    <header className="mb-6">
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em] md:text-[32px]">Hallo, {firstName(name)}</h1>
      <p className="mt-1 text-[15px] text-ink-2">{date.toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "long", timeZone: ZEITZONE })}</p>
    </header>
  );
}

/** Eine Kennzahl oben; `voll`: die erste Karte in Blau (nur ohne laufende Einheit, damit es eine Bühne bleibt). */
function Kennzahl({ wort, wert, zusatz, href, voll = false }: { wort: string; wert: string; zusatz: string; href: string; voll?: boolean }) {
  return (
    <li className="min-w-0">
      <Link href={href} className={`kennzahl drueck block h-full transition-colors hover:border-line-strong ${voll ? "kennzahl-voll" : ""}`}>
        <span className="kennzahl-wort">{wort}</span>
        <span className="kennzahl-wert">{wert}</span>
        <span className="kennzahl-zusatz">{zusatz}</span>
      </Link>
    </li>
  );
}

/** Eine Karte des Dashboards: Titel links, eine leise Aktion rechts, darunter der Inhalt. */
function Karte({ id, titel, action, className = "", testid, children }: { id: string; titel: string; action?: React.ReactNode; className?: string; testid?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={`panel min-w-0 scroll-mt-4 px-5 pt-4 pb-4 ${className}`} aria-label={titel} data-testid={testid}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{titel}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// Audit 2026-11-07: „keine Einheit“ statt „ausgefallen“, denn die App weiß nicht, ob die Stunde ausfiel oder nur nicht dokumentiert ist
const STAND_TEXT = { gehalten: "gehalten", ausgefallen: "keine Einheit", vorbei: "vorbei", geplant: "" } as const;

/**
 * Meine Woche (niko, 01.11.2026: „der Plan für die Woche für den Lehrer, der angemeldet ist“): je Tag eine Spalte mit
 * den eigenen Terminen (Uhrzeit, Schüler, Raum), heute blau umrandet. Gehaltene Termine mit Häkchen, vergangene ohne
 * Einheit grau mit „keine Einheit“. Am Handy stehen die Tage untereinander. Ein Termin führt zum Schüler.
 */
function WochenPlan({ plan, label }: { plan: PlanTag[]; label: string }) {
  const leer = plan.every((t) => t.eintraege.length === 0);
  return (
    <div data-testid="wochen-plan">
      <p className="mb-3 text-[13px] text-ink-3">{label}</p>
      {leer ? (
        <p className="text-[15px] text-ink-2">Für dich ist diese Woche nichts geplant. Sobald die Verwaltung den Plan veröffentlicht, steht er hier.</p>
      ) : (
        <ol className="staffel grid gap-2 md:grid-cols-[repeat(var(--tage),minmax(0,1fr))]" style={{ "--tage": plan.length } as React.CSSProperties}>
          {plan.map((t) => (
            <li key={t.datum} className={`min-w-0 rounded-2xl border p-2.5 ${t.heute ? "border-accent-bright bg-accent-wash/40" : "border-line bg-paper/60"}`} aria-label={`${t.kurz} ${t.tagNr}`}>
              <p className="mb-2 flex items-baseline justify-between gap-2 px-0.5">
                <span className={`text-[14px] font-semibold ${t.heute ? "text-accent" : ""}`}>
                  {t.kurz} <span className="num font-normal text-ink-2">{t.tagNr}</span>
                </span>
                {t.heute ? <span className="rounded-full bg-accent px-2 text-[12px] font-semibold text-on-fill">heute</span> : t.eintraege.length > 0 && <span className="num text-[12.5px] text-ink-3">{t.eintraege.length}</span>}
              </p>
              {t.eintraege.length === 0 ? (
                <p className="px-0.5 pb-1 text-[13px] text-ink-3">frei</p>
              ) : (
                <ul className="grid gap-1.5">
                  {t.eintraege.map((e) => (
                    <li key={e.key}>
                      <Link
                        href={`/schueler/${e.studentId}`}
                        className={`block rounded-xl border border-line bg-surface px-2.5 py-1.5 transition-colors hover:border-line-strong ${e.stand === "geplant" ? "border-l-[3px] border-l-accent-bright" : ""}`}
                      >
                        <span className={`num block text-[12.5px] font-semibold ${e.stand === "geplant" ? "text-ink" : "text-ink-3"}`}>
                          {e.zeit}
                          {e.stand === "gehalten" && <CheckCircle2 size={13} className="ml-1 inline align-[-2px] text-green" aria-label="gehalten" />}
                        </span>
                        <span className={`block truncate text-[14px] font-medium ${e.stand === "ausgefallen" ? "text-ink-3" : e.stand === "geplant" ? "" : "text-ink-2"}`}>{e.name}</span>
                        {(e.ort || e.stand === "ausgefallen" || e.stand === "vorbei") && (
                          <span className="block truncate text-[12px] text-ink-3">{e.stand === "ausgefallen" || e.stand === "vorbei" ? STAND_TEXT[e.stand] : e.ort}</span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/**
 * Wie sich die Schüler verbessert haben: oben die Summe (besser, stabil, gesunken in vier Wochen), darunter die ersten
 * sechs mit Lernstand, Veränderung und der Fähigkeit mit dem größten Plus; der Rest aufgeklappt.
 */
function Fortschritt({ f }: { f: ReturnType<typeof schuelerFortschritt> }) {
  if (f.liste.length === 0) return <p className="text-[15px] text-ink-2">Du hast noch keine eigenen Schüler. Sobald dir jemand zugeteilt ist oder du eine Einheit hältst, steht der Fortschritt hier.</p>;
  const zeile = (s: SchuelerFortschritt) => (
    <li key={s.id}>
      <Link href={`/schueler/${s.id}?tab=fortschritt`} className="-mx-2 flex min-h-[56px] flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl px-2 py-2 hover:bg-panel/60">
        <span className="flex min-w-0 flex-1 basis-[12rem] items-center gap-3">
          <Avatar name={s.name} size={36} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{s.name}</span>
            <span className="block truncate text-[13px] text-ink-2">
              {s.besserIn ? (
                <>
                  besser in <span className="font-medium text-ink">{s.besserIn.name}</span> <span className="num text-green">+{s.besserIn.delta}</span>
                </>
              ) : s.trend === "none" ? (
                <span className="text-ink-3">noch zu wenig Daten</span>
              ) : s.trend === "down" ? (
                "zuletzt schwächer"
              ) : s.trend === "flat" ? (
                "stabil"
              ) : (
                "verbessert sich"
              )}
            </span>
          </span>
        </span>
        <span className="flex w-full items-center gap-3 sm:w-[240px]">
          <span className="min-w-0 flex-1">
            <MasteryBar value={s.stand} size="sm" />
          </span>
          <span className="w-[58px] shrink-0 text-right">{s.trend !== "none" ? <TrendBadge trend={s.trend} delta={s.delta} compact /> : <span className="text-[13px] text-ink-3">–</span>}</span>
        </span>
      </Link>
    </li>
  );
  return (
    <>
      <p className="mb-2 flex flex-wrap gap-2 text-[13px]" data-testid="fortschritt-summe">
        <span className="rounded-full bg-[var(--green-wash)] px-2.5 py-0.5 font-semibold text-green">{f.besser} verbessert</span>
        <span className="rounded-full bg-panel px-2.5 py-0.5 font-semibold text-ink-2">{f.gleich} stabil</span>
        {f.schlechter > 0 && <span className="rounded-full bg-[var(--red-wash)] px-2.5 py-0.5 font-semibold text-red">{f.schlechter} gesunken</span>}
        <span className="self-center text-ink-3">in den letzten 4 Wochen</span>
      </p>
      <ul className="divide-y divide-line">{f.liste.slice(0, 6).map(zeile)}</ul>
      {f.liste.length > 6 && (
        <details className="group mt-1">
          <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center gap-1.5 text-[14px] font-medium text-accent">Noch {f.liste.length - 6} weitere</summary>
          <ul className="divide-y divide-line">{f.liste.slice(6).map(zeile)}</ul>
        </details>
      )}
    </>
  );
}
