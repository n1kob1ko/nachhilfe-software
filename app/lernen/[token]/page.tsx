import Link from "next/link";
import { Frisch } from "@/components/Frisch";
import { ChevronRight, Presentation } from "lucide-react";
import { notFound } from "next/navigation";
import { SubjectArt } from "@/components/Art";
import { AppHinweis } from "@/components/AppHinweis";
import { EigeneTestsTeaser } from "@/components/lernen/EigeneTestsTeaser";
import { Hausuebungen } from "@/components/lernen/Hausuebungen";
import { ArenaTeaser } from "@/components/lernen/ArenaTeaser";
import { GeometrieTeaser } from "@/components/lernen/GeometrieTeaser";
import { GraphenTeaser } from "@/components/lernen/GraphenTeaser";
import { LernspielTeaser } from "@/components/lernen/LernspielTeaser";
import { LiveDuellRuf } from "@/components/lernen/LiveDuellRuf";
import { NaechsterTermin } from "@/components/lernen/NaechsterTermin";
import { VokabelTeaser } from "@/components/lernen/VokabelTeaser";
import { SchuelerNotizFrage } from "@/components/SchuelerNotizFrage";
import { termineFuerSchueler } from "@/lib/planung/schueler-termine";
import * as repo from "@/lib/repo";
import { activeMaterial, materialLabel } from "@/lib/current-material";
import { notizFuerSchueler } from "@/lib/schueler-notiz";
import { hausuebungen, ohneHausuebungen } from "@/lib/schuelerportal";
import { runningUnitForStudent } from "@/lib/units";
import { wartendesLiveDuell } from "@/lib/duelle";

/** Das Thema zum Bild der Bühne: der aktuelle Stoff des Schülers (Thema und Unterthema). */
const bildThema = (studentId: number) => {
  const m = activeMaterial(studentId)[0];
  return m ? `${m.topic} ${materialLabel(m)}` : null;
};

/**
 * Start der Schüler-App: nur, was jetzt zu tun ist (offene Übungen, Hausübungen), der nächste Termin und am Tag
 * der Einheit die Frage „Was war heute schwer?“. Alles andere hat seine eigene Seite (niko 2026-11-08: die eine
 * lange Seite war zu unübersichtlich): Termine, Prüfungen, Fortschritt (components/lernen/SchuelerNav.tsx).
 */
export default async function LearnHome({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const student = repo.getStudentByToken(token);
  if (!student) notFound();
  const open = repo.listAssignments(student.id).filter((a) => !a.completed_at);
  // the exercise of an open Hausübung is listed there („Zur Übung“), not a second time above
  const oben = ohneHausuebungen(open, hausuebungen(student.id).offen);
  const first = student.name.split(" ")[0];
  const unit = runningUnitForStudent(student.id);
  // wo und wann: nur veröffentlichte Plätze, ohne Namen (lib/planung/schueler-termine.ts)
  const { naechster } = termineFuerSchueler(student.id);
  // „Was war heute schwer?“ nur am Tag der Einheit und am Tag danach; danach steht die Notiz unter Fortschritt
  const notiz = notizFuerSchueler(student.id);
  const notizFrisch = notiz !== null && (notiz.wann === "heute" || notiz.wann === "gestern");

  return (
    <>
      <Frisch />
      <section className="buehne px-6 py-7 md:px-8 md:py-9">
        <div className="setzen relative z-10 sm:pr-[170px]">
          <h1 className="text-[30px] font-semibold tracking-[-0.02em] md:text-[34px]">Hallo {first}!</h1>
          <p className="buehne-meta mt-1 text-[17px]">
            {open.length === 0 ? "Gerade ist nichts offen. Gut gemacht!" : open.length === 1 ? "Eine Übung wartet auf dich." : `${open.length} Übungen warten auf dich.`}
          </p>
        </div>
        <SubjectArt subject={student.subjects[0]} topic={bildThema(student.id)} seed={student.id} className="bogen pointer-events-none absolute -right-4 -bottom-6 hidden h-[190px] w-[190px] sm:block" />
      </section>

      {/* der Lehrer hat im Unterricht ein Live-Duell gestartet (lib/duelle.ts): kommt von selbst */}
      <LiveDuellRuf token={token} anfang={wartendesLiveDuell(student.id)} />

      {/* wann und wo ist das Wichtigste für den Schüler: gleich unter der Begrüßung (niko 2026-11-08) */}
      {naechster && <NaechsterTermin naechster={naechster} token={token} alleLink />}

      {unit && (
        <Link href={`/lernen/${token}/tafel`} className="panel mt-8 flex items-center gap-4 border-accent-bright/60 bg-accent-wash px-5 py-5 transition-colors hover:border-accent-bright">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-on-fill">
            <Presentation size={24} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] font-semibold">Whiteboard öffnen</span>
            <span className="block text-[14px] text-ink-2">Deine Einheit läuft. Schreib und rechne gemeinsam mit {unit.teacher_name}.</span>
          </span>
          <ChevronRight size={20} className="shrink-0 text-accent" aria-hidden />
        </Link>
      )}

      {oben.length > 0 && (
        <ul className="staffel mt-8 space-y-3" data-testid="offene-uebungen">
          {oben.map((x) => (
            <li key={x.id}>
              <Link href={`/lernen/${token}/${x.id}`} className="panel flex items-center gap-4 px-5 py-4 transition-colors hover:border-accent">
                <div className="min-w-0 flex-1">
                  <p className="text-[17px] font-semibold">{x.title}</p>
                  <p className="text-[14px] text-ink-2">
                    {x.task_count} Aufgaben · {x.difficulty}
                    {x.done_count > 0 && ` · ${x.done_count} schon erledigt`}
                  </p>
                  {x.done_count > 0 && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bar-track)]">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${(x.done_count / x.task_count) * 100}%` }} />
                    </div>
                  )}
                </div>
                <span className="btn btn-primary">
                  {x.done_count > 0 ? "Weitermachen" : "Starten"} <ChevronRight size={16} aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Hausuebungen studentId={student.id} token={token} />

      {/* Tests, die die Lehrkraft freigeschaltet hat (lib/eigene-tests.ts) */}
      <EigeneTestsTeaser student={student} token={token} />

      {/* Lernspiel zum aktuellen Stoff (lib/lernspiele.ts): nach dem, was offen ist */}
      {/* alle Spiele und die Duelle stehen im Tab „Spiele“; hier nur das passende Spiel und ein Duell, das wartet */}
      {/* „Höhensatz und Kathetensatz“ zum Verstehen, solange es zum Stoff passt (lib/geometrie.ts) */}
      {/* „Funktionen zeichnen“: Erklärung und Übungen zu Parabel, Hyperbel, Wurzelfunktion (lib/graphen.ts) */}
      <GraphenTeaser student={student} token={token} />
      <GeometrieTeaser student={student} token={token} />
      <LernspielTeaser student={student} token={token} />
      <ArenaTeaser student={student} token={token} nurWennDran />

      {/* eigene Vokabellisten selbst üben (lib/vokabel-training.ts) */}
      <VokabelTeaser studentId={student.id} token={token} />

      {notizFrisch && (
        <SchuelerNotizFrage
          token={token}
          unitId={notiz.unitId}
          wann={notiz.wann}
          notiz={notiz.notiz && { auswahl: notiz.notiz.auswahl, text: notiz.notiz.text, uebersprungen: notiz.notiz.uebersprungen }}
        />
      )}

      <AppHinweis />
    </>
  );
}
