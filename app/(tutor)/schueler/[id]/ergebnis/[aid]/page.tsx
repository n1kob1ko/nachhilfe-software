import Link from "next/link";
import { notFound } from "next/navigation";
import { runningUnitForStudent } from "@/lib/units";
import { CheckCircle2, CircleDashed, Lightbulb, Plus, Printer, XCircle } from "lucide-react";
import { deleteAssignmentAction } from "@/app/actions";
import { archiveAssignmentAction, restoreAssignmentAction, restoreWorksheetAction } from "@/app/archiv-actions";
import { ArchivBanner, ArchivKnopf, ArchivMeldung } from "@/components/Archiv";
import { LoeschenMitWarnung } from "@/components/LoeschenMitWarnung";
import { answerText } from "@/components/TaskPreview";
import { ErrorTypeSelect } from "@/components/ErrorTypeSelect";
import { ErgebnisGesehen } from "@/components/ErgebnisGesehen";
import { FixCompare } from "@/components/FixMarks";
import { closestVersion } from "@/lib/fix-text";
import { ReviewButtons } from "@/components/ReviewButtons";
import { KiFehlerListe } from "@/components/ZuBewerten";
import { gespeicherteVorschlaege } from "@/lib/antwort-vorschlag";
import { AufgabeBewertung } from "@/components/AufgabeBewertung";
import { requireTeacher } from "@/lib/auth";
import { bewertungenJeAufgabe } from "@/lib/bewertungen";
import { PageHeader, formatDate, formatDuration } from "@/components/ui";
import { englischFormat, ENGLISCH_TEIL } from "@/lib/englisch-matura-formate";
import { antwortAnzeige as shownAnswer } from "@/lib/antwort-text";
import { noteFolgt } from "@/lib/abschluss";
import { ergebnis, punkteText } from "@/lib/probeschularbeit";
import { pdfHeftInfo } from "@/lib/pdf-heft-info";
import * as repo from "@/lib/repo";
import { buchstabe, GAP, HINT_LABELS, REVIEWS, TEACHER_GRADED, isReview, kreisZahl } from "@/lib/tasks";
import { MathText } from "@/components/MathText";
import { FigurBild } from "@/components/Figur";
import { MathWork } from "@/components/MathWork";
import { readMathAnswer } from "@/lib/math-check";
import { gradeMathTask } from "@/lib/math-task";
import { ASPECT_SHORT, isAspect, OPEN_ASPECTS, readingSet, wordCount, severalNoted } from "@/lib/lesen";
import { ReadingTextView } from "@/components/ReadingText";

const isMath = (t: repo.Task) => t.type === "rechenweg" || t.type === "sachaufgabe";

export default async function ResultPage({ params, searchParams }: { params: Promise<{ id: string; aid: string }>; searchParams: Promise<{ archiv?: string; fehler?: string }> }) {
  const { id, aid } = await params;
  const sp = await searchParams;
  const student = repo.getStudent(Number(id));
  const assignment = repo.getAssignment(Number(aid));
  if (!student || !assignment || assignment.student_id !== student.id) notFound();
  const w = repo.getWorksheet(assignment.worksheet_id)!;
  // Archiv (lib/archiv.ts): this copy, or the whole exercise
  const archivedAt = assignment.archived_at ?? w.archived_at ?? null;
  const here = `/schueler/${student.id}/ergebnis/${assignment.id}`;
  const tasks = repo.listTasks(w.id);
  // Aufgaben bewerten (lib/bewertungen.ts): die Aufgabe, nie die Antwort des Schülers
  const bewertungen = bewertungenJeAufgabe(tasks, (await requireTeacher()).id);
  const attempts = repo.listAttemptsForAssignment(assignment.id);
  // KI-Vorschlag für freie Antworten (lib/antwort-vorschlag.ts): was „Zu bewerten“ dazu schon geholt hat, steht auch hier
  // die einzelnen Fehler bleiben auch nach „Teilweise“ oder „Falsch“ stehen
  const kiVorschlaege = gespeicherteVorschlaege(attempts.filter((a) => a.final && (a.review === "offen" || a.review === "teilweise" || a.review === "falsch")).map((a) => a.id));
  const finals = attempts.filter((a) => a.final);
  const hintUses = repo.hintUsesForAssignment(assignment.id);
  const correct = finals.filter((a) => a.correct).length;
  const toReview = finals.filter((a) => a.review === "offen").length;
  const totalSec = Math.round(attempts.reduce((s, a) => s + a.time_ms, 0) / 1000);
  const withHelp = finals.filter((a) => a.hints_used > 0 || a.solution_viewed).length;
  const unit = runningUnitForStudent(student.id);
  const reading = readingSet(tasks);
  // Probeschularbeit (lib/probeschularbeit.ts): Punkte und Note statt Hilfen (sie läuft ohne Tipps)
  const probe = w.probe_test_id ? repo.getTest(w.probe_test_id) : null;
  // ein eigenes PDF als Heft mit Punkten auf dem Blatt (lib/pdf-heft.ts): Punkte und Note wie bei einer Schularbeit
  const pdfMitPunkten = !probe && pdfHeftInfo(w.settings) ? ergebnis(assignment.id) : null;
  const pe = probe ? ergebnis(assignment.id) : pdfMitPunkten && pdfMitPunkten.gesamt > 0 ? pdfMitPunkten : null;
  const metrics: [string, string][] = [
    ...(pe
      ? ([
          // die Note zuerst; solange etwas offen ist, sind die Punkte ein Zwischenstand
          ["Note", pe.note ? `${pe.note.note} · ${pe.note.label}` : pe.offen ? noteFolgt(pe.offen) : "noch offen"],
          [pe.note ? "Punkte" : "Punkte bisher", `${punkteText(pe.erreicht)} von ${punkteText(pe.gesamt)}`],
        ] as [string, string][])
      : []),
    ["Richtig", `${correct} von ${tasks.length}`],
    ...(toReview ? ([["Zu bewerten", `${toReview}`]] as [string, string][]) : []),
    ["Bearbeitet", `${finals.length} von ${tasks.length}`],
    ["Zeit gesamt", formatDuration(totalSec)],
    ...(pe ? [] : ([["Mit Hilfe gelöst", `${withHelp}`]] as [string, string][])),
  ];
  const cols: Record<number, string> = { 4: "sm:grid-cols-4", 5: "sm:grid-cols-5", 6: "sm:grid-cols-3 lg:grid-cols-6" };

  return (
    <>
      {assignment.completed_at && <ErgebnisGesehen assignmentId={assignment.id} />}
      <PageHeader
        back={probe ? { href: `/schueler/${student.id}/pruefung/${probe.id}#probeschularbeit`, label: "Vorbereitung" } : { href: `/schueler/${student.id}?tab=uebungen`, label: student.name }}
        title={w.title}
        subtitle={`${student.name} · gesendet am ${formatDate(assignment.assigned_at)}${assignment.completed_at ? ` · fertig am ${formatDate(assignment.completed_at)}` : ""}`}
      />
      <div className="no-print -mt-2 mb-8 flex flex-wrap gap-3">
        <Link href={`/uebungen/neu?schueler=${student.id}`} className="btn btn-primary btn-lg">
          <Plus size={18} aria-hidden /> Nächste Übung erstellen
        </Link>
        {finals.length > 0 && (
          <Link href={`/arbeitsblatt/zuweisung/${assignment.id}`} className="btn btn-secondary btn-lg" data-testid="ausgefuellt-drucken">
            <Printer size={18} aria-hidden /> Ausgefülltes Blatt drucken
          </Link>
        )}
        {w.kind === "diagnose" && (
          <Link href={`/diagnose/${assignment.id}`} className="btn btn-secondary btn-lg">
            Diagnose-Auswertung
          </Link>
        )}
        {unit && (
          <Link href={`/einheiten/${unit.id}`} className="btn btn-secondary btn-lg">
            Zurück zur Einheit
          </Link>
        )}
      </div>
      <ArchivMeldung archiv={sp.archiv} fehler={sp.fehler} archiviert="Archiviert." wiederhergestellt={`Wiederhergestellt. ${student.name.split(" ")[0]} sieht die Übung wieder.`} />
      {archivedAt && (
        <ArchivBanner
          seit={archivedAt}
          text={
            w.archived_at
              ? "Die ganze Übung ist archiviert, für alle Schüler. Antworten, Dokumentation und Lernstand bleiben."
              : `${student.name.split(" ")[0]} sieht die Übung nicht mehr als offen. Antworten, Dokumentation und Lernstand bleiben.`
          }
          restore={w.archived_at ? restoreWorksheetAction.bind(null, w.id, here) : restoreAssignmentAction.bind(null, assignment.id, here)}
        />
      )}
      {assignment.note && <p className="-mt-4 mb-6 text-[14px] text-ink-2">{assignment.note}</p>}
      {pe && pe.offen > 0 && (
        <p className="-mt-4 mb-6 text-[14px] text-ink-2">
          Die Note steht fest, sobald du {pe.offen === 1 ? "die offene Aufgabe" : `die ${pe.offen} offenen Aufgaben`} bewertet hast. „Teilweise richtig“ zählt die halben Punkte.
        </p>
      )}
      <dl className={`mb-8 grid grid-cols-2 gap-4 ${cols[metrics.length] ?? "sm:grid-cols-4"}`}>
        {metrics.map(([k, v]) => (
          <div key={k} className="panel px-4 py-3">
            <dt className="text-[12px] font-semibold text-ink-3">{k}</dt>
            <dd className="num mt-0.5 text-[20px] font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {reading && (
        <details className="panel group mb-6 px-5 py-1">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold">
            Lesetext ansehen
            <span className="num text-[13px] font-normal text-ink-3">{wordCount(reading.text)} Wörter</span>
          </summary>
          <div className="pt-2 pb-5">
            <ReadingTextView title={reading.title} text={reading.text} lang={w.subject === "Englisch" ? "en" : "de"} zeilen={reading.zeilen} leerzeilen={reading.leerzeilen} />
          </div>
        </details>
      )}
      <ol className="staffel panel divide-y divide-line">
        {tasks.map((t, i) => {
          const tries = attempts.filter((a) => a.task_id === t.id);
          const fin = tries.find((a) => a.final);
          const status = !fin
            ? { icon: CircleDashed, cls: "text-ink-3", text: "nicht bearbeitet" }
            : fin.solution_viewed
              ? { icon: XCircle, cls: "text-red", text: "Lösung angesehen" }
              : fin.review === "offen"
                ? { icon: CircleDashed, cls: "text-amber", text: "wartet auf deine Bewertung" }
                : isReview(fin.review)
                  ? { icon: fin.review === "richtig" ? CheckCircle2 : fin.review === "teilweise" ? CircleDashed : XCircle, cls: fin.review === "richtig" ? "text-green" : fin.review === "teilweise" ? "text-amber" : "text-red", text: `${fin.review_by ? "von dir bewertet" : "automatisch"}: ${REVIEWS[fin.review]}` }
                  : fin.correct
                ? { icon: CheckCircle2, cls: "text-green", text: fin.attempt_no === 1 ? "im 1. Versuch richtig" : `richtig nach ${fin.attempt_no} Versuchen` }
                : { icon: XCircle, cls: "text-red", text: "falsch" };
          const Icon = status.icon;
          const time = Math.round(tries.reduce((s, a) => s + a.time_ms, 0) / 1000);
          return (
            <li key={t.id} className="grid gap-3 px-5 py-4 md:grid-cols-[32px_1fr_220px]">
              <span className="num font-semibold text-ink-3">{i + 1}.</span>
              <div className="min-w-0">
                {isAspect(t.data.aspect) && <p className="mb-0.5 text-[12px] font-semibold text-ink-3">{ASPECT_SHORT[t.data.aspect]}</p>}
                {/* Lückentext zum Ankreuzen: die Lücken heißen ① ②, so wie in der Antwort des Schülers */}
                <p className="max-w-[70ch] whitespace-pre-line"><MathText text={t.data.gapOptions ? t.prompt.split(GAP).reduce((a, b, k) => `${a}${kreisZahl(k)}${b}`) : t.prompt.split(GAP).join("____")} /></p>
                {/* Englisch-Matura, Reading: der Text der Aufgabe zum Nachlesen (bei einem Text für das ganze Blatt steht er oben) */}
                {!reading && t.data.passage && englischFormat(t) && ENGLISCH_TEIL[englischFormat(t)!] === "reading" && (
                  <details className="no-print mt-1 max-w-[70ch] text-[14px]">
                    <summary className="cursor-pointer font-semibold text-ink-2">Lesetext</summary>
                    <div className="mt-2 rounded-lg bg-paper px-4 py-3">
                      <ReadingTextView title={t.data.passageTitle?.trim() ?? ""} text={t.data.passage} lang="en" />
                    </div>
                  </details>
                )}
                {/* Zuordnung: die Aussagen, damit „1 → C“ lesbar ist; Englisch-Matura: auch die Antworten A bis D je Frage oder die Buchstaben */}
                {t.data.zuordnung && (
                  <ol className="mt-1 max-w-[70ch] space-y-0.5 text-[14px] text-ink-2">
                    {t.data.zuordnung.statements.map((st, k) => (
                      <li key={k}>
                        <span className="num font-semibold text-ink-3">{k + 1}</span> <MathText text={st} />
                        {t.data.zuordnung!.choices?.[k] && (
                          <span className="block pl-4 text-[13px] text-ink-3">{t.data.zuordnung!.choices[k].map((c, j) => `${buchstabe(j)} ${c}`).join(" · ")}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
                {t.data.zuordnung && englischFormat(t) === "matura-matching" && (
                  <ul className="mt-1 max-w-[70ch] space-y-0.5 text-[13px] text-ink-3">
                    {t.data.zuordnung.options.map((o, k) => (
                      <li key={k}>
                        <span className="font-semibold">{buchstabe(k)}</span> {o}
                      </li>
                    ))}
                  </ul>
                )}
                {/* Aufgabe mit Bild: klein und mit den gesuchten Werten, damit „C“ oder „B“ als Antwort lesbar ist */}
                {t.data.figure ? <FigurBild figure={t.data.figure} loesung groesser={0.8} /> : null}
                {t.type === "rechenweg" && t.data.start && (
                  <p className="mt-1 text-[17px] font-semibold">
                    <MathText text={t.data.start} />
                  </p>
                )}
                {tries.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[14px]">
                    {tries.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-ink-3">Versuch {a.attempt_no}:</span>
                        <span className={a.review === "offen" ? "whitespace-pre-line text-ink" : a.review === "teilweise" ? "text-amber" : a.correct ? "text-green" : "text-red"}>{a.solution_viewed ? "aufgegeben" : <MathText text={shownAnswer(t, a.answer) || "–"} />}</span>
                        {a.error_label && <span className="text-ink-2">→ {a.error_label}</span>}
                        {!a.correct && !a.solution_viewed && a.review !== "offen" && (
                          <span className="no-print">
                            <ErrorTypeSelect attemptId={a.id} type={a.error_type ?? null} source={a.error_type_source ?? null} suggested={a.error_type_suggested ?? null} suggestedSource={a.error_type_suggested_source ?? null} />
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {isMath(t) && tries.length > 0 && !(fin ?? tries[tries.length - 1]).solution_viewed && (() => {
                  const last = fin ?? tries[tries.length - 1];
                  return <MathWork task={t} view={gradeMathTask(t, last.answer).view} board={readMathAnswer(last.answer).board} />;
                })()}
                {isMath(t) && t.solution && (
                  <details className="no-print mt-2 max-w-[70ch] text-[13px]">
                    <summary className="cursor-pointer font-semibold text-ink-2">Lösungsweg</summary>
                    <p className="mt-1 whitespace-pre-line text-ink-2">
                      <MathText text={t.solution} />
                    </p>
                  </details>
                )}
                {t.type === "fix" && fin && !fin.solution_viewed && t.data.faulty && t.answer.accepted?.[0] && (
                  <FixCompare faulty={t.data.faulty} given={fin.answer} expected={fin.correct && t.answer.contractions ? fin.answer : (closestVersion(t.answer.accepted, fin.answer, t.answer.mode !== "text") ?? t.answer.accepted[0])} caseSensitive={t.answer.mode !== "text"} className="mt-3 max-w-[90ch]" />
                )}
                {(t.type !== "fix" || !fin || Boolean(fin.solution_viewed)) && answerText(t) && <p className="mt-1 text-[13px] text-ink-3">Richtige Lösung: <MathText text={answerText(t)} /></p>}
                {(t.answer.sample || t.answer.criteria?.length || t.answer.evidence?.length) && (!answerText(t) || t.answer.evidence?.length) ? (
                  <div className="mt-2 max-w-[70ch] rounded-lg bg-paper px-3 py-2 text-[13px] text-ink-2">
                    {isAspect(t.data.aspect) && OPEN_ASPECTS.has(t.data.aspect) && !severalNoted(t.answer.criteria) && <p className="mb-1">Mehrere Antworten sind richtig, wenn sie zum Text passen.</p>}
                    {t.answer.sample && (
                      <p>
                        <span className="font-semibold">Musterlösung:</span> <MathText text={t.answer.sample} />
                      </p>
                    )}
                    {t.answer.criteria && t.answer.criteria.length > 0 && (
                      <>
                        <p className="mt-1 font-semibold">{isAspect(t.data.aspect) ? "Erwartungshorizont:" : "Darauf kommt es an:"}</p>
                        <ul className="list-disc pl-5">
                          {t.answer.criteria.map((c, k) => (
                            <li key={k}>{c}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {t.answer.evidence && t.answer.evidence.length > 0 && (
                      <>
                        <p className="mt-1 font-semibold">Beleg im Text:</p>
                        <ul className="list-disc pl-5">
                          {t.answer.evidence.map((e, k) => (
                            <li key={k}>
                              <span className="num">Abschnitt {e.paragraph}:</span> „{e.quote}“
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                ) : null}
                {fin && !fin.solution_viewed && (TEACHER_GRADED.has(t.type) || fin.review) && (
                  <div className="mt-3">
                    {(() => {
                      const ki = kiVorschlaege.get(fin.id);
                      if (ki?.stand !== "fertig") return <ReviewButtons attemptId={fin.id} review={fin.review ?? null} />;
                      if (fin.review !== "offen")
                        return (
                          <>
                            <ReviewButtons attemptId={fin.id} review={fin.review ?? null} />
                            {ki.fehler.length > 0 && (
                              <div className="mt-2 max-w-[640px]">
                                <KiFehlerListe fehler={ki.fehler} />
                              </div>
                            )}
                          </>
                        );
                      return (
                        <>
                          <p className="no-print mb-2 max-w-[640px] rounded-lg bg-accent-wash px-3 py-2 text-[14px] leading-snug" data-testid="ki-vorschlag">
                            <span className="font-semibold">{ki.bewertung === "unklar" ? "KI ist unsicher." : `KI-Vorschlag: ${REVIEWS[ki.bewertung]}.`}</span> {ki.grund}
                          </p>
                          {ki.fehler.length > 0 && (
                            <div className="mb-2 max-w-[640px] px-3">
                              <KiFehlerListe fehler={ki.fehler} />
                            </div>
                          )}
                          <ReviewButtons attemptId={fin.id} review={fin.review ?? null} vorschlag={ki.bewertung === "unklar" ? null : ki.bewertung} />
                        </>
                      );
                    })()}
                  </div>
                )}
                <div className="no-print mt-2 flex flex-wrap items-center gap-1.5">
                  <AufgabeBewertung ziel={{ art: "aufgabe", id: t.id }} info={bewertungen[t.id]} className="-ml-3" />
                </div>
              </div>
              <div className="space-y-1 text-[13px] md:text-right">
                <p className={`inline-flex items-center gap-1.5 font-semibold ${status.cls}`}>
                  <Icon size={15} aria-hidden /> {status.text}
                </p>
                {fin && <p className="num text-ink-2">{formatDuration(time)}</p>}
                {(() => {
                  // which hints were opened (stored per hint), older answers only have the count
                  const used = [...new Set(hintUses.filter((h) => h.task_id === t.id).map((h) => h.hint_index))].sort();
                  const n = used.length || fin?.hints_used || 0;
                  if (!n) return null;
                  return (
                    <p className="inline-flex items-center gap-1 text-amber" title={used.map((h) => `Hilfe ${h + 1}: ${t.hints[h] ?? ""}`).join("\n")}>
                      <Lightbulb size={13} aria-hidden />
                      {used.length ? used.map((h) => `Hilfe ${h + 1}${HINT_LABELS[h] ? ` (${HINT_LABELS[h]})` : ""}`).join(", ") : `${n} ${n === 1 ? "Hilfe" : "Hilfen"}`}
                    </p>
                  );
                })()}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="no-print mt-8 grid gap-3 border-t border-line pt-6" data-testid="archivieren-loeschen">
        <p className="max-w-[80ch] text-[14px] text-ink-2">
          Archivieren nimmt die Übung aus der Liste, und {student.name.split(" ")[0]} sieht sie nicht mehr als offen. Antworten, Dokumentation und Lernstand bleiben.
          Entfernen löscht sie beim Schüler ganz, mit allen Antworten und der Dokumentation dazu.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {!archivedAt && <ArchivKnopf action={archiveAssignmentAction.bind(null, assignment.id, `/schueler/${student.id}?tab=lernverlauf`)} />}
          <LoeschenMitWarnung
            action={deleteAssignmentAction.bind(null, assignment.id)}
            label="Beim Schüler entfernen (mit Ergebnissen)"
            className="btn btn-danger btn-sm"
            text={`„${w.title}“ bei ${student.name.split(" ")[0]} entfernt`}
            zeile={`zuweisung-${assignment.id}`}
            danach={`/schueler/${student.id}?tab=uebungen`}
          />
        </div>
      </div>
    </>
  );
}
