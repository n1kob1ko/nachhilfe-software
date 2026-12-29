import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Archive, ArrowRight, CheckCircle2, Copy, ExternalLink, Eye, EyeOff, FileCheck2, Printer, Send, Sparkles } from "lucide-react";
import { runningUnitForStudent, sendTargets } from "@/lib/units";
import { SendResult, TabletSend } from "@/components/device/TabletSend";
import type { SendState } from "@/app/device-actions";
import { studentDevice, studentDeviceOnline } from "@/lib/live";
import { assignWorksheetAction, deleteWorksheetAction } from "@/app/actions";
import { archiveWorksheetAction, restoreWorksheetAction } from "@/app/archiv-actions";
import { ArchivBanner, ArchivKnopf, ArchivMeldung, WiederherstellenKnopf } from "@/components/Archiv";
import { LoeschenMitWarnung } from "@/components/LoeschenMitWarnung";
import { copyAsDraftAction, setBlattAction, setFreigabeAction } from "@/app/builder-actions";
import { alsBlatt } from "@/lib/blatt";
import { FREIGABE_INFO, FREIGABE_LABEL, FREIGABEN, freigabeVon, type Freigabe } from "@/lib/freigabe";
import { isMinitest, quickRoundProblem } from "@/lib/quick-round";
import { BoardSendButton, SendToBoard } from "@/components/SendToBoard";
import { FlowSteps } from "@/components/FlowSteps";
import { PageHeader, Pill, Reveal, formatDate } from "@/components/ui";
import { WorksheetEditor } from "@/components/WorksheetEditor";
import { ReleasePanel, SaveTemplatePanel, type QuickRoundChoice } from "@/components/WorksheetPanels";
import { aiEnabled } from "@/lib/ai";
import { bewertungenJeAufgabe } from "@/lib/bewertungen";
import { settingsOf } from "@/lib/builder";
import { getMaterial } from "@/lib/materials";
import { punkteDerAufgaben, punkteText, stoffHinweis } from "@/lib/probeschularbeit";
import { ohneFaehigkeitText } from "@/lib/probe-extern-regeln";
import * as repo from "@/lib/repo";
import { isSorte, SORTEN, type SorteKey } from "@/lib/schreibauftrag";
import { requireTeacher } from "@/lib/auth";
import { klassenLabel, stufeLabel } from "@/lib/school";
import { GAP } from "@/lib/tasks";
import { heftInfo } from "@/lib/uebungsheft-ansicht";
import { lehrerSeitenUrl, pdfHeftInfo } from "@/lib/pdf-heft-info";
import { aufgabenDesPdfHefts } from "@/lib/pdf-heft";
import { ErkannteAufgaben } from "@/components/PdfHeftHochladen";
import { pdfHeftNeuLesenAction, pdfHeftPruefungAction } from "@/app/pdf-heft-actions";
import { HeftAbschnitt, HeftKontrolle, HeftVorweg } from "@/components/HeftAbschnitt";
import { wordRange } from "@/lib/textinterpretation";
import { shortNames } from "@/lib/vornamen";
import { ownBoardFor, runningBoardsFor } from "@/lib/whiteboard";

export default async function WorksheetPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ loesungen?: string; hinweis?: string; gesendet?: string; ausgelassen?: string; anzahl?: string; archiv?: string; fehler?: string; zeilen?: string; aufgaben?: string; ersetzt?: string; ki?: string; grund?: string; meldung?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const teacher = await requireTeacher();
  const w = repo.getWorksheet(Number(id));
  if (!w) notFound();
  if (w.kind === "bibliothek") redirect(`/uebungen/bibliothek/${w.id}`);
  const tasks = repo.listTasks(w.id);
  // Teilübungen of a Schreibauftrag: the Textsorte of the first one (none written down: the Textinterpretation)
  const teil = tasks.find((t) => t.data.teil);
  const teilSorte: SorteKey | null = teil ? (isSorte(teil.data.schreibsorte) ? teil.data.schreibsorte : "textinterpretation") : null;
  const skills = repo.listSkills().filter((s) => s.subject === w.subject);
  const students = repo.listStudents().map(({ id, name }) => ({ id, name }));
  const draft = w.status === "entwurf";
  const heft = heftInfo(w.settings);
  // eigenes PDF als Heft (lib/pdf-heft.ts): am Tablet stehen die echten Seiten, die Aufgaben unten braucht nur die KI zum Prüfen
  const pdf = pdfHeftInfo(w.settings);
  const pdfListe = pdf ? aufgabenDesPdfHefts(w.id) : [];
  const pdfPunkte = pdfListe.length && pdfListe.every((x) => x.punkte != null) ? pdfListe.reduce((a, x) => a + (x.punkte ?? 0), 0) : null;
  const editable = repo.worksheetAttemptCount(w.id) === 0;
  // drafts are checked with solutions in view; printed sheets usually without
  const showSolutions = sp.loesungen ? sp.loesungen !== "0" : true;
  const assignments = repo.listAssignmentsForWorksheet(w.id);
  const units = runningBoardsFor(teacher.id);
  // whose exercise this is: the student it was made for, else the one who got it
  const owner = w.student_id ?? assignments[0]?.student_id ?? null;
  // during a unit everything goes to its student on that unit's tablet: no student to choose. With two units at
  // once (D26) it is the unit of the exercise's student; only an exercise of neither student offers both.
  const targetUnits = sendTargets(teacher.id, owner);
  const targetNames = shortNames(targetUnits.map((u) => u.student_name));
  const targets = targetUnits.map((u, i) => ({ unitId: u.id, student: targetNames[i] }));
  const two = targets.length > 1;
  const inTarget = assignments.find((x) => targetUnits.some((u) => u.id === x.unit_id));
  const sentUnit = inTarget ? targetUnits.find((u) => u.id === inTarget.unit_id) : undefined;
  // after "An Max senden": did it reach the tablet? (from the database, so a reload shows the same)
  const device = sentUnit ? studentDevice(sentUnit) : null;
  const delivery: SendState =
    sentUnit && inTarget
      ? {
          status: !device ? "kein-geraet" : inTarget.delivered_at || inTarget.started_at || studentDeviceOnline(sentUnit) ? "gesendet" : "offline",
          device: device ?? undefined,
          assignmentId: inTarget.id,
          unitId: sentUnit.id,
          student: sentUnit.student_name.split(" ")[0],
        }
      : null;
  // „Auf Whiteboard senden“: the board of the exercise's student is preselected
  const ownBoard = ownBoardFor(teacher.id, owner);
  const boardButtons = targets.map((t) => <BoardSendButton key={t.unitId} worksheetId={w.id} unitId={t.unitId} student={two ? t.student : undefined} />);
  // Schnellrunde: dieselbe Prüfung wie auf der Schülerseite, über die fertigen Aufgaben (lib/quick-round.ts).
  // Der Haken im Builder (Schritt 6) ist nur der Wunsch; hier sieht der Lehrer, ob es wirklich geht.
  const quickProblem = quickRoundProblem(tasks);
  const quickRound: QuickRoundChoice = { eligible: quickProblem === null, reason: quickProblem, wished: settingsOf(w).quickRound === true };
  const quickWished = !w.probe_test_id && quickRound.eligible && quickRound.wished;
  // „Foto vom Stoff“ (lib/foto-uebung.ts): the photo next to the preview, to compare the tasks with it
  const fotoId = settingsOf(w).materialId;
  const foto = draft && fotoId ? getMaterial(fotoId) : null;

  // Probeschularbeit (lib/probeschularbeit.ts): Punkte je Aufgabe, zurück zur Vorbereitung der Schularbeit
  const probe = w.probe_test_id ? repo.getTest(w.probe_test_id) : null;
  // während einer Einheit dieses Schülers geht es zurück in den Unterricht (so kam die Lehrkraft meist her: „Was steht heute an?“)
  const probeEinheit = probe ? runningUnitForStudent(probe.student_id) : null;
  const punkte = probe ? punkteDerAufgaben(w.id, tasks) : null;
  const gesamt = punkte ? [...punkte.values()].reduce((s, p) => s + p, 0) : 0;

  const forStudent = w.student_id ? students.find((s) => s.id === w.student_id) : null;
  const first = forStudent?.name.split(" ")[0];
  const baseTitle = first && w.title.startsWith(`${first} – `) ? w.title.slice(first.length + 3) : w.title;

  const sentTo = sp.gesendet ? students.find((x) => x.id === Number(sp.gesendet)) : null;
  // the next step, depending on where the exercise stands
  const mainAssignment = assignments.find((x) => x.student_id === w.student_id) ?? assignments[0];
  const unit = mainAssignment ? runningUnitForStudent(mainAssignment.student_id) : null;
  const mainName = mainAssignment?.student_name.split(" ")[0];
  const finished = mainAssignment ? mainAssignment.done_count >= tasks.length && tasks.length > 0 : false;

  return (
    <>
      <PageHeader
        back={
          probeEinheit
            ? { href: `/einheiten/${probeEinheit.id}`, label: "Zurück zum Unterricht" }
            : probe
              ? { href: `/schueler/${probe.student_id}/pruefung/${probe.id}#probeschularbeit`, label: `Vorbereitung: ${probe.title || `${probe.kind} ${probe.subject}`}` }
              : forStudent
                ? { href: `/schueler/${forStudent.id}?tab=uebungen`, label: forStudent.name }
                : { href: "/uebungen", label: "Übungen" }
        }
        title={w.title}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {draft ? <Pill tone="amber">Entwurf</Pill> : assignments.length ? <Pill tone="green">gesendet</Pill> : <Pill>freigegeben</Pill>}
            {w.kind === "diagnose" && <Pill tone="accent">Diagnose</Pill>}
            {probe && (
              <Pill tone="accent">
                <FileCheck2 size={11} aria-hidden /> Probeschularbeit
              </Pill>
            )}
            {w.subject} · {w.klasse ? klassenLabel(w.school_type, w.klasse) : stufeLabel(w.grade)} · {w.difficulty} · {tasks.length} Aufgaben
            {punkte && <span className="num">· {punkteText(gesamt)} Punkte</span>}
            {w.source === "ki" && (
              <Pill tone="accent">
                <Sparkles size={11} aria-hidden /> mit KI erstellt
              </Pill>
            )}
            {quickWished && <Pill tone="accent">Schnellrunde</Pill>}
          </span>
        }
      />
      <ArchivMeldung archiv={sp.archiv} fehler={sp.fehler} archiviert="Übung archiviert." wiederhergestellt="Wiederhergestellt. Die Übung steht wieder in der Liste." />
      {w.archived_at && (
        <ArchivBanner
          seit={w.archived_at}
          text="Sie steht nicht in der Übungsliste, und Schüler sehen sie nicht mehr als offen. Antworten, Dokumentation und Lernstand bleiben. Wer sie wieder sendet, holt sie zurück."
          restore={restoreWorksheetAction.bind(null, w.id, `/uebungen/${w.id}`)}
        />
      )}
      {sp.hinweis === "fach" && (
        <p className="no-print mb-6 rounded-2xl bg-amber-wash px-4 py-3 text-[14px] text-amber">
          {Number(sp.ausgelassen) === 1 ? "Eine Aufgabe" : `${Number(sp.ausgelassen) || "Einige"} Aufgaben`} aus einem anderen Fach {Number(sp.ausgelassen) === 1 ? "wurde" : "wurden"} nicht übernommen.
        </p>
      )}
      {sp.hinweis === "ki" && (
        <p className="no-print mb-6 rounded-2xl bg-amber-wash px-4 py-3 text-[14px] text-amber" data-testid="hinweis-ki">
          {/* Übungspaket: der genaue Grund (lib/uebungspaket.ts), z. B. welche Aufgaben fehlen */}
          {sp.grund ? `Nicht alles kam von der KI: ${sp.grund.slice(0, 400)}` : "Die KI war nicht erreichbar. Die Aufgaben stammen aus den eingebauten Generatoren."}
        </p>
      )}
      {sp.hinweis === "stoff" &&
        (() => {
          // Probeschularbeit vom Stoffzettel (lib/probeschularbeit.ts): jede Zeile ist dabei, und was die App statt der KI machte
          const h = stoffHinweis({ zeilen: Number(sp.zeilen) || 0, aufgaben: Number(sp.aufgaben) || 0, ersetzt: Number(sp.ersetzt) || 0, erklaeren: Number(sp.anzahl) || 0, ki: sp.ki !== "0" });
          return (
            <p className={`no-print mb-6 rounded-2xl px-4 py-3 text-[14px] ${h.gut ? "bg-green-wash text-green" : "bg-amber-wash text-amber"}`} data-testid="hinweis-stoff">
              {h.text}
            </p>
          );
        })()}
      {sp.hinweis === "typ" && (
        <p className="no-print mb-6 rounded-2xl bg-amber-wash px-4 py-3 text-[14px] text-amber">
          {Number(sp.anzahl) === 1 ? "Eine Aufgabe hat" : `${Number(sp.anzahl) || "Einige"} Aufgaben haben`} einen anderen Typ, weil es den gewählten Typ ohne KI für diese Fähigkeit nicht gibt. Ändere sie unten mit „Bearbeiten“.
        </p>
      )}
      {sp.hinweis === "erklaeren" && (
        <p className="no-print mb-6 rounded-2xl bg-amber-wash px-4 py-3 text-[14px] text-amber">
          {Number(sp.anzahl) === 1 ? "Eine Aufgabe ist" : `${Number(sp.anzahl) || "Einige"} Aufgaben sind`} nur eine Erklär-Aufgabe, weil es zu diesem Thema keine eingebauten Aufgaben gibt. Ändere sie unten mit „Bearbeiten“.
        </p>
      )}
      {sp.hinweis === "lesenki" && (
        <p className="no-print mb-6 rounded-2xl bg-amber-wash px-4 py-3 text-[14px] text-amber">Die KI hat keine passenden Fragen geliefert. Die Fragen stammen aus Vorlagen, bitte prüfen und anpassen.</p>
      )}
      {draft && teilSorte && (
        // Teilübungen of a Schreibauftrag (lib/schreibauftrag.ts): the whole text is a Schreibauftrag of its own
        <p className="no-print mb-6 rounded-2xl bg-accent-wash px-4 py-3 text-[14px]" data-testid="hinweis-teiluebungen">
          Kurze Teilübungen {teilSorte === "textinterpretation" ? "zur Textinterpretation" : `für ${SORTEN[teilSorte].einen}`}: Jede übt einen Teil, der Text mit Zeilennummern steht daneben.
          {w.student_id ? (
            <>
              {" "}
              Der ganze Text mit {wordRange(SORTEN[teilSorte].target).min} bis {wordRange(SORTEN[teilSorte].target).max} Wörtern ist ein eigener{" "}
              <Link href={`/schueler/${w.student_id}/schreibauftrag?sorte=${teilSorte}`} className="font-semibold text-accent hover:underline">
                Schreibauftrag
              </Link>
              .
            </>
          ) : null}
        </p>
      )}
      {sp.hinweis === "eigene" && probe && (
        // Eigene Probeschularbeit (lib/probe-extern.ts), eben übernommen
        <p className="no-print mb-6 rounded-2xl bg-green-wash px-4 py-3 text-[14px] text-green" data-testid="hinweis-eigene">
          Übernommen: {tasks.length} {tasks.length === 1 ? "Teilaufgabe" : "Teilaufgaben"} mit {punkteText(gesamt)} Punkten. Am Gerät läuft sie wie eine Schularbeit, ohne Tipps und ohne
          Lösung. Auf Papier gibst du deine Angabe aus und bewertest danach mit „Arbeit fotografieren“, im Unterricht oder auf der Prüfungskarte.
          {tasks.some((t) => !t.skillId) && ` ${ohneFaehigkeitText(tasks.filter((t) => !t.skillId).length)}`}
        </p>
      )}
      {sp.hinweis === "lesenweniger" && (
        <p className="no-print mb-6 rounded-2xl bg-amber-wash px-4 py-3 text-[14px] text-amber">
          Nur {Number(sp.anzahl) || "einige"} Fragen passten sicher zum Text. Weitere Fragen kannst du unten beim Text ergänzen.
        </p>
      )}

      {heft && (
        // Übungsheft zu den Fehlern (lib/uebungsheft.ts): Teile und Merke stehen am Tablet und im Ausdruck vor ihren Aufgaben
        <section className="no-print mb-6 rounded-2xl border border-line bg-surface px-5 py-4" data-testid="uebungsheft-vorschau">
          <p className="text-[15px] font-semibold">
            Übungsheft zu den Fehlern: {heft.teile.length} {heft.teile.length === 1 ? "Teil" : "Teile"}, {tasks.length} Aufgaben
          </p>
          <p className="mt-0.5 text-[14px] text-ink-2">{heft.teile.map((t, i) => `${String.fromCharCode(65 + i)} ${t.titel}`).join(" · ")}</p>
          {heft.pruefen.length > 0 && <p className="mt-2 rounded-xl bg-amber-wash px-3 py-2 text-[14px] text-amber">Bitte prüfen: {heft.pruefen.join(" · ")}</p>}
          <Reveal label="Merke-Kästen ansehen" className="mt-2">
            <HeftVorweg text={heft.vorweg} />
            {heft.teile.map((t, i) => (
              <HeftAbschnitt key={i} a={{ teil: { buchstabe: String.fromCharCode(65 + i), titel: t.titel, merke: t.merke, beispiele: t.beispiele } }} />
            ))}
            <HeftKontrolle punkte={heft.kontrolle} />
          </Reveal>
        </section>
      )}
      <FlowSteps current={draft ? 2 : !mainAssignment ? 3 : 4} />
      <section className="no-print mb-10 rounded-[24px] bg-accent-wash px-5 py-5 md:px-6" aria-label="Nächster Schritt">
        {draft ? (
          <>
            <h2 className="mb-1 text-[18px] font-semibold">{probe ? "Vorschau prüfen, dann drucken oder senden" : "Vorschau prüfen, dann senden"}</h2>
            <p className="mb-4 text-[14px] text-ink-2">{probe ? "Aufgaben und Punkte unten bei Bedarf ändern." : "Aufgaben unten bei Bedarf ändern."}</p>
            {foto && (
              <a
                href={`/material/${foto.id}/datei`}
                target="_blank"
                rel="noreferrer"
                className="mb-4 flex max-w-[520px] items-center gap-3 rounded-xl bg-surface px-3 py-2 shadow-[var(--shadow-card)] transition-colors hover:bg-panel"
                data-testid="aus-foto"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- the teacher's own photo, served by our own route */}
                <img src={`/material/${foto.id}/datei`} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-panel object-cover" />
                <span className="min-w-0 flex-1 text-[14px]">
                  <span className="block font-semibold">Aus dem Foto vom Stoff</span>
                  <span className="block truncate text-ink-2">{foto.analysis?.topic || "Foto ansehen"}</span>
                </span>
                <ExternalLink size={16} className="shrink-0 text-ink-3" aria-label="Foto groß ansehen" />
              </a>
            )}
            {targets.length ? (
              <>
                <div className="flex flex-wrap items-start gap-3">
                  <TabletSend targets={targets} worksheetId={w.id} />
                  {tasks.length > 0 && boardButtons}
                </div>
                {quickWished && <p className="mt-1 text-[13px] text-ink-2">Wird als Schnellrunde gesendet: ein Tipp pro Aufgabe, automatisch weiter.</p>}
                {probe && <p className="mt-1 text-[13px] text-ink-2">Läuft wie eine Schularbeit: ohne Tipps, ein Versuch je Aufgabe.</p>}
                <Reveal label="An jemand anderen senden" className="mt-4">
                  <ReleasePanel worksheetId={w.id} students={students} defaultStudentId={null} taskCount={tasks.length} quickRound={quickRound} probe={Boolean(probe)} />
                </Reveal>
              </>
            ) : (
              <ReleasePanel worksheetId={w.id} students={students} defaultStudentId={w.student_id} taskCount={tasks.length} quickRound={quickRound} probe={Boolean(probe)} />
            )}
          </>
        ) : mainAssignment ? (
          <>
            {sentTo !== undefined && sp.gesendet !== undefined && (
              <p className="mb-2 inline-flex items-center gap-1.5 text-[14px] font-semibold text-green" role="status">
                <CheckCircle2 size={16} aria-hidden /> {sentTo ? `An ${sentTo.name} gesendet.` : "Fertiggestellt."}
              </p>
            )}
            <h2 className="mb-1 text-[18px] font-semibold">
              {finished ? `${mainName} ist fertig` : `${mainName} bearbeitet die Übung`}
            </h2>
            <p className="num mb-4 text-[15px] text-ink-2">
              {mainAssignment.done_count} von {tasks.length} Aufgaben bearbeitet · {mainAssignment.correct_count} richtig
            </p>
            {targets.length > 0 && (
              <div className="mb-4">
                {/* Status und Knopf auf einer Linie, die Rückmeldung des Knopfs darunter über die ganze Breite (niko, 21.10.2026) */}
                <div className="flex flex-wrap items-center gap-3">
                  {sentUnit ? <SendResult state={delivery} unitId={sentUnit.id} unitLink={false} /> : <TabletSend targets={targets} worksheetId={w.id} />}
                  {tasks.length > 0 && boardButtons}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              {unit && !finished ? (
                <Link href={`/einheiten/${unit.id}`} className="btn btn-primary btn-lg">
                  Zurück zur Einheit <ArrowRight size={18} aria-hidden />
                </Link>
              ) : (
                <Link href={`/schueler/${mainAssignment.student_id}/ergebnis/${mainAssignment.id}`} className="btn btn-primary btn-lg">
                  Ergebnis ansehen <ArrowRight size={18} aria-hidden />
                </Link>
              )}
              {mainAssignment.done_count > 0 && (
                <Link href={`/arbeitsblatt/zuweisung/${mainAssignment.id}`} className="btn btn-secondary btn-lg">
                  <Printer size={18} aria-hidden /> Ausgefüllt drucken
                </Link>
              )}
            </div>
          </>
        ) : (
          <>
            <h2 className="mb-1 text-[18px] font-semibold">Noch an niemanden gesendet</h2>
            {targets.length > 0 && (
              <div className="mb-4 flex flex-wrap items-start gap-3">
                <TabletSend targets={targets} worksheetId={w.id} />
                {tasks.length > 0 && boardButtons}
              </div>
            )}
            <p className="mb-4 text-[14px] text-ink-2">{targets.length ? "Oder an jemand anderen:" : "Wähle, wer die Übung bekommt."}</p>
            <form action={assignWorksheetAction} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="worksheet_id" value={w.id} />
              <label className="field min-w-[220px]">
                <span className="label">An wen senden?</span>
                {/* the sheet's own student is preselected when no running unit offers a device */}
                <select className="input" name="student_id" required defaultValue={!targets.length && forStudent ? String(forStudent.id) : ""}>
                  <option value="" disabled>
                    Schüler wählen
                  </option>
                  {students.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn btn-primary btn-lg">
                <Send size={18} aria-hidden /> Senden
              </button>
            </form>
          </>
        )}
        {tasks.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-accent/15 pt-4">
            <Link href={`/arbeitsblatt/${w.id}`} className="btn btn-secondary">
              <Printer size={15} aria-hidden /> PDF / Drucken
            </Link>
            <span className="text-[13px] text-ink-3">{pdf ? "Die Seiten deines PDFs, genau wie am Tablet" : probe ? "Als A4 mit Punkten und Notenschlüssel" : "Als A4-Arbeitsblatt, mit oder ohne Lösungen"}</span>
          </div>
        )}
        {!pdf && tasks.length > 1 && !tasks.some((t) => t.type === "reading") && <BlattWahl worksheetId={w.id} an={alsBlatt(w.settings)} />}
      </section>

      {pdf && (
        <section className="no-print mb-8" aria-label="Seiten am Tablet" data-testid="pdf-heft-seiten">
          <h2 className="mb-1 text-[18px] font-semibold">So sieht es am Tablet aus</h2>
          <p className="mb-3 max-w-[80ch] text-[14px] text-ink-2">
            Dein PDF, Seite für Seite. Der Schüler schreibt mit dem Stift direkt darauf.
            {pdf.loesungAb ? ` Die Lösungen ab Seite ${pdf.loesungAb} bleiben bei dir.` : ""}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {pdf.seiten.map((_, i) => (
              <Link key={i} href={`/arbeitsblatt/${w.id}`} className="block overflow-hidden rounded-xl border border-line bg-white shadow-sm" aria-label={`Seite ${i + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- die Seite ist schon ein fertiges Bild */}
                <img src={lehrerSeitenUrl(w.id, i)} alt={`Seite ${i + 1}`} loading="lazy" className="block w-full" />
              </Link>
            ))}
          </div>
          <h2 id="pdf-heft-aufgaben" className="mt-8 mb-1 text-[18px] font-semibold">Aufgaben zum Prüfen</h2>
          <p className="mb-3 max-w-[80ch] text-[14px] text-ink-2">
            So hat die App die Aufgaben aus deinem PDF gelesen. Der Schüler sieht diese Liste nicht. Beim „Fertig“ liest die KI die Seiten mit der
            Handschrift und ordnet sie diesen Aufgaben zu, mit deinen Punkten und Lösungen.
          </p>
          {sp.meldung && (
            <p role="status" className="mb-3 rounded-lg bg-green-wash px-3 py-2 text-[14px] font-medium text-green" data-testid="pdf-heft-meldung">
              {sp.meldung}
            </p>
          )}
          <ErkannteAufgaben liste={pdfListe} punkte={pdfPunkte} schluessel={pdf.schluessel ?? null} />
          {w.student_id != null && (
            <div className="mt-4 grid gap-3 rounded-xl border border-line px-4 py-3">
              <form action={pdfHeftPruefungAction.bind(null, w.id)} className="flex flex-wrap items-end gap-2">
                <label className="grid min-w-[240px] flex-1 gap-1">
                  <span className="text-[13.5px] font-semibold">Gehört zur Prüfung</span>
                  <select name="pruefung" className="input" defaultValue={pdf.testId ?? ""} data-testid="pdf-heft-pruefung-wahl">
                    <option value="">keiner</option>
                    {repo
                      .listTests(w.student_id)
                      .filter((t) => t.status !== "abgesagt")
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {`${t.title || t.kind || "Prüfung"} ${t.subject} am ${formatDate(t.date, { day: "numeric", month: "short" })}`}
                        </option>
                      ))}
                  </select>
                </label>
                <button className="btn btn-secondary btn-sm">Speichern</button>
              </form>
              <details>
                <summary className="cursor-pointer text-[14px] font-medium text-accent">Aufgaben stimmen nicht? Neu aus dem PDF lesen</summary>
                <form action={pdfHeftNeuLesenAction.bind(null, w.id)} className="mt-2 grid gap-2 text-[14px]">
                  <input type="hidden" name="pruefung" value={pdf.testId ?? ""} />
                  <label className="flex items-start gap-2">
                    <input type="checkbox" name="ki" value="1" defaultChecked className="mt-1 h-4 w-4" />
                    <span>Von der KI lesen lassen (ein paar Cent)</span>
                  </label>
                  <p className="text-ink-3">
                    Die Aufgaben dieser Übung werden ersetzt.{assignments.length ? " Ein schon abgegebenes Heft wird danach gegen die neuen Aufgaben neu geprüft (die bisherige Bewertung fällt weg)." : ""}
                  </p>
                  <button className="btn btn-secondary btn-sm w-fit" data-testid="pdf-heft-neu-lesen">
                    Neu lesen{assignments.length ? " und neu prüfen" : ""}
                  </button>
                </form>
              </details>
            </div>
          )}
        </section>
      )}

      {!editable && (
        <p className="no-print mb-6 max-w-[80ch] text-[14px] text-ink-2">
          Schon bearbeitet, Aufgaben bleiben fix. Zum Ändern: „Weitere Aktionen“ › Kopie anlegen.
        </p>
      )}

      <WorksheetEditor
        worksheetId={w.id}
        subject={w.subject}
        editable={editable}
        tasks={tasks}
        skills={skills.map(({ id, name, area, parent_id }) => ({ id, name, area, parent_id }))}
        students={students}
        defaultStudentId={w.student_id}
        units={units}
        targets={targets}
        showSolutions={showSolutions}
        aiEnabled={aiEnabled()}
        punkte={punkte ? Object.fromEntries(punkte) : undefined}
        bewertungen={bewertungenJeAufgabe(tasks, teacher.id)}
      />

      <details className="no-print group mt-12 rounded-2xl border border-line bg-surface px-5 py-1">
        <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-[15px] font-semibold">
          Weitere Aktionen
          <span className="text-[13px] font-normal text-ink-3 group-open:hidden">Lösungen, PDF, Whiteboard, Kopieren, Vorlage, Archivieren</span>
        </summary>
        <div className="grid gap-8 pt-3 pb-6 lg:grid-cols-2">
          <div className="grid content-start gap-3">
            <span className="label">Ansicht</span>
            <div className="flex flex-wrap gap-2">
              <Link href={`/uebungen/${w.id}?loesungen=${showSolutions ? "0" : "1"}`} className="btn btn-secondary">
                {showSolutions ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
                {showSolutions ? "Lösungen ausblenden" : "Lösungen zeigen"}
              </Link>
              <Link href={`/arbeitsblatt/${w.id}`} className="btn btn-secondary">
                <Printer size={15} aria-hidden /> PDF / Drucken
              </Link>
            </div>
          </div>
          {!draft && (
            <div className="grid content-start gap-3">
              <span className="label">Gesendet an</span>
              {assignments.length === 0 && <p className="text-[13px] text-ink-3">Noch niemanden.</p>}
              <ul className="grid gap-2.5">
                {assignments.map((x) => (
                  <li key={x.id} className="grid gap-1">
                    <div className="flex items-baseline justify-between gap-2 text-[14px]">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Link href={`/schueler/${x.student_id}/ergebnis/${x.id}`} className="font-medium hover:text-accent">
                          {x.student_name}
                        </Link>
                        {x.archived_at && <Pill>archiviert</Pill>}
                      </span>
                      <span className="num text-[12px] text-ink-3">
                        {x.done_count}/{tasks.length} · {x.correct_count} richtig
                      </span>
                    </div>
                    {isMinitest(x.mode) ? (
                      <p className="text-[12.5px] text-ink-3">{w.probe_test_id ? "Probeschularbeit" : "Kurztest"}: ohne Hilfen und ohne Lösung</p>
                    ) : (
                      <FreigabeWahl assignmentId={x.id} student={x.student_name} current={freigabeVon(x)} />
                    )}
                  </li>
                ))}
              </ul>
              <form action={assignWorksheetAction} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="worksheet_id" value={w.id} />
                <label className="field min-w-[180px] flex-1">
                  <span className="label">An weiteren Schüler senden</span>
                  <select className="input" name="student_id" required defaultValue="">
                    <option value="" disabled>
                      Schüler wählen
                    </option>
                    {students.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="btn btn-secondary">Senden</button>
              </form>
            </div>
          )}
          {tasks.length > 0 && units.length > 0 && <SendToBoard worksheetId={w.id} tasks={tasks.map((t) => ({ id: t.id, label: t.prompt.replaceAll(GAP, "…") }))} units={units} defaultUnitId={ownBoard} />}
          <div className="grid content-start gap-3">
            <span className="label flex items-center gap-1.5">
              <Copy size={14} aria-hidden /> Wiederverwenden
            </span>
            <form action={copyAsDraftAction} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="worksheet_id" value={w.id} />
              <select className="input min-w-[180px] flex-1" name="student_id" defaultValue="" aria-label="Für Schüler">
                <option value="">Für Schüler wählen …</option>
                {students
                  .filter((x) => x.id !== w.student_id)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </select>
              <button className="btn btn-secondary">Kopie für anderen Schüler</button>
            </form>
            {!draft && (
              <form action={copyAsDraftAction}>
                <input type="hidden" name="worksheet_id" value={w.id} />
                {w.student_id && <input type="hidden" name="student_id" value={w.student_id} />}
                <button className="btn btn-secondary">Kopie zum Ändern anlegen</button>
              </form>
            )}
            <div className="border-t border-line pt-3">
              <SaveTemplatePanel worksheetId={w.id} suggestion={`${baseTitle} · ${tasks.length} Aufgaben`} />
            </div>
          </div>
          <div className="grid content-start gap-3 border-t border-line pt-4 lg:col-span-2" data-testid="archivieren-loeschen">
            <span className="label flex items-center gap-1.5">
              <Archive size={14} aria-hidden /> Archivieren oder löschen
            </span>
            <p className="max-w-[80ch] text-[14px] text-ink-2">
              Archivieren nimmt die Übung aus der Liste, Schüler sehen sie nicht mehr als offen. Antworten, Dokumentation und Lernstand bleiben, und du kannst sie
              jederzeit wiederherstellen. Löschen entfernt die Übung ganz, mit allen Antworten der Schüler und der Dokumentation dazu.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {w.archived_at ? (
                <WiederherstellenKnopf action={restoreWorksheetAction.bind(null, w.id, `/uebungen/${w.id}`)} />
              ) : (
                <ArchivKnopf action={archiveWorksheetAction.bind(null, w.id, "/uebungen")} label="Übung archivieren" />
              )}
              <LoeschenMitWarnung action={deleteWorksheetAction.bind(null, w.id)} label="Übung löschen" text={`„${w.title}“ gelöscht`} zeile={`uebung-${w.id}`} danach="/uebungen" />
            </div>
          </div>
        </div>
      </details>
    </>
  );
}

/**
 * Freigabe in Stufen je zugewiesener Übung (lib/freigabe.ts): was der Schüler sieht. Jede Stufe ist ein eigener
 * Knopf, damit es mit einem Tipp geht; die gewählte ist gefüllt.
 */
function FreigabeWahl({ assignmentId, student, current }: { assignmentId: number; student: string; current: Freigabe }) {
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Freigabe für ${student}`}>
        {FREIGABEN.map((f) => (
          <form key={f} action={setFreigabeAction.bind(null, assignmentId, f)}>
            <button
              aria-pressed={f === current}
              title={FREIGABE_INFO[f]}
              className={`treffer inline-flex min-h-[36px] items-center rounded-full px-3 text-[12.5px] font-semibold ${f === current ? "bg-accent text-on-fill" : "bg-panel text-ink-2 hover:text-accent"}`}
            >
              {FREIGABE_LABEL[f]}
            </button>
          </form>
        ))}
      </div>
      <p className="text-[12px] text-ink-3">{FREIGABE_INFO[current]}</p>
    </div>
  );
}

/** Am Tablet: das ganze Blatt wie auf Papier oder eine Aufgabe nach der anderen (lib/blatt.ts). */
function BlattWahl({ worksheetId, an }: { worksheetId: number; an: boolean }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-accent/15 pt-4" data-testid="blatt-wahl">
      <span className="text-[14px] font-medium">Am Tablet:</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Am Tablet zeigen">
        {([true, false] as const).map((x) => (
          <form key={String(x)} action={setBlattAction.bind(null, worksheetId, x)}>
            <button
              aria-pressed={x === an}
              className={`treffer inline-flex min-h-[36px] items-center rounded-full px-3 text-[13px] font-semibold ${x === an ? "bg-accent text-on-fill" : "bg-surface text-ink-2 hover:text-accent"}`}
            >
              {x ? "Ganzes Blatt" : "Eine Aufgabe nach der anderen"}
            </button>
          </form>
        ))}
      </div>
      <span className="text-[13px] text-ink-3">{an ? "Alle Aufgaben untereinander, wie auf Papier." : "Immer nur eine Aufgabe zu sehen."}</span>
    </div>
  );
}
