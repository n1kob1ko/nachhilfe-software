"use client";

import { spaeter } from "@/components/Meldung";
import { AlertTriangle, ArrowDown, ArrowUp, BookmarkPlus, Check, Library, Pencil, Plus, Presentation, RefreshCw, Send, Trash2, X, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import {
  addTaskAction,
  deleteTaskAction,
  moveTaskAction,
  confirmTaskAction,
  regenerateTaskAction,
  saveTaskAction,
  searchTasksAction,
  sendTaskToBoardAction,
  sendTaskToStudentAction,
  type ActionResult,
} from "@/app/builder-actions";
import { saveToLibraryAction } from "@/app/library-actions";
import { AufgabeBewertung } from "@/components/AufgabeBewertung";
import type { BewertungInfo } from "@/lib/bewertung-regeln";
import { setzePunkteAction } from "@/app/probeschularbeit-actions";
import { AddReadingQuestion, ReadingIssues, ReadingQuestionFields, ReadingTextPanel } from "@/components/ReadingEditor";
import { TaskBody } from "@/components/TaskPreview";
import { FigurEditor } from "@/components/FigurEditor";
import { TabletSend, type SendTarget } from "@/components/device/TabletSend";
import { shortNames } from "@/lib/vornamen";
import { categoriesFor, DIFFICULTIES, TASK_TYPES, type Difficulty, type TaskType } from "@/lib/curriculum";
import type { Task } from "@/lib/repo";
import { expectedFixes } from "@/lib/fix-text";
import { buchstabe, GAP, gapCount, hintLabel, kreisZahl, type TaskDraft } from "@/lib/tasks";
import { istMaturaKategorie, maturaFormat, maturaLeer, MATURA_FORM, type MaturaKategorie } from "@/lib/matura-formate";
import { englischFormat, englischLeer, ENGLISCH_TEIL, istEnglischMatura, type EnglischMaturaFormat } from "@/lib/englisch-matura-formate";
import { EnglischMaturaFelder } from "./EnglischMaturaEditor";
import { isResultForm, PART_KINDS, RESULT_FORMS, wayMode, type PartKind } from "@/lib/math-check";
import { checkOwnSolution } from "@/lib/math-task";
import { readingIssues, readingSet, type ReadingText } from "@/lib/lesen";
import { lehrerErklaerung } from "@/lib/loesungsdaten";
import { PUNKTE_MAX, punkteText } from "@/lib/probeschularbeit-regeln";
import { MathText } from "./MathText";

type Skill = { id: string; name: string; area: string; parent_id: string | null };
type Unit = { unit_id: number; student_id: number; student_name: string };
type Props = {
  worksheetId: number;
  subject: string;
  editable: boolean;
  tasks: Task[];
  skills: Skill[];
  students: { id: number; name: string }[];
  defaultStudentId: number | null;
  units: Unit[];
  /**
   * where „An Anna senden“ goes: the running unit of the exercise's student, else the teacher's running
   * units (two at once, D26: one button each). Empty: no unit runs, the student is chosen.
   */
  targets?: SendTarget[];
  showSolutions: boolean;
  aiEnabled: boolean;
  /** Aufgabenbibliothek: one task, no adding, reordering or regenerating, no "In Bibliothek" */
  library?: boolean;
  /** task that opens in the editor right away (a new library task) */
  initialEditing?: number | null;
  /** Probeschularbeit (lib/probeschularbeit.ts): Punkte je Aufgabe, im Editor änderbar */
  punkte?: Record<number, number>;
  /** Aufgaben bewerten (lib/bewertungen.ts): Stand und eigene Bewertung je Aufgabe (task id) */
  bewertungen?: Record<number, BewertungInfo>;
};

/** Punkte zur Auswahl: halbe bis 5, dann ganze, und die aktuelle, falls sie nicht dabei ist */
const PUNKTE_WAHL = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 12, 15, PUNKTE_MAX];

const FORMATS = (Object.keys(TASK_TYPES) as (keyof typeof TASK_TYPES)[]).filter((k): k is TaskType => k !== "mixed");

function Note({ r }: { r: ActionResult }) {
  if (!r) return null;
  const text = r.error ?? r.warning ?? r.ok;
  const cls = r.error ? "text-red" : r.warning ? "text-amber" : "text-green";
  return (
    <p className={`text-[13px] ${cls}`} role={r.error ? "alert" : "status"}>
      {text}
      {r.link && (
        <>
          {" "}
          <Link href={r.link.href} className="link font-medium">
            {r.link.label}
          </Link>
        </>
      )}
    </p>
  );
}

export function WorksheetEditor(p: Props) {
  const [editing, setEditing] = useState<number | null>(p.initialEditing ?? null);
  const passages = new Set<string>();
  // a Leseverständnis: one text for all questions, shown and edited once above them (lib/lesen.ts)
  const reading = p.library ? null : readingSet(p.tasks);
  const skillName = (id: string | null) => {
    const s = p.skills.find((x) => x.id === id);
    if (!s) return undefined;
    const parent = s.parent_id ? p.skills.find((x) => x.id === s.parent_id) : null;
    return parent ? `${parent.name} › ${s.name}` : s.name;
  };
  return (
    <div className="grid gap-3">
      {reading && <ReadingTextPanel key={reading.title + reading.text} worksheetId={p.worksheetId} reading={reading} tasks={p.tasks} editable={p.editable} subject={p.subject} />}
      {p.tasks.length === 0 && <p className="panel px-5 py-6 text-[15px] text-ink-2">Noch keine Aufgaben. Leg unten die erste an oder übernimm eine aus der Aufgabenbibliothek.</p>}
      <ol className="grid gap-3" aria-label="Aufgaben">
        {p.tasks.map((t, i) => {
          const shown = t.data.passage ? passages.has(t.data.passage) : false;
          if (t.data.passage) passages.add(t.data.passage);
          return (
            <li key={t.id} id={`aufgabe-${t.id}`} data-zeile={`aufgabe-${t.id}`} className="panel scroll-mt-6 px-5 py-4">
              {editing === t.id ? (
                <TaskForm task={t} index={i + 1} subject={p.subject} skills={p.skills} reading={reading} onDone={() => setEditing(null)} />
              ) : (
                <TaskCard
                  {...p}
                  task={t}
                  index={i + 1}
                  first={i === 0}
                  last={i === p.tasks.length - 1}
                  skillName={skillName(t.skillId)}
                  passageShown={shown || Boolean(reading)}
                  issues={reading ? readingIssues(t, reading.text, p.tasks) : []}
                  onEdit={() => setEditing(t.id)}
                />
              )}
            </li>
          );
        })}
      </ol>
      {p.editable && !p.library && (reading && !reading.zeilen ? <AddReadingQuestion worksheetId={p.worksheetId} afterId={p.tasks.at(-1)?.id} onAdded={(id) => setEditing(id)} /> : <AddTask {...p} afterId={p.tasks.at(-1)?.id} onAdded={(id) => setEditing(id)} />)}
    </div>
  );
}

function TaskCard(p: Props & { task: Task; index: number; first: boolean; last: boolean; skillName?: string; passageShown: boolean; issues?: string[]; onEdit: () => void }) {
  const { task: t } = p;
  const [pending, start] = useTransition();
  const [note, setNote] = useState<ActionResult>(null);
  const [panel, setPanel] = useState<"none" | "send">("none");
  // nur „Bearbeiten“ und „Einzeln senden“ sind immer sichtbar; der Rest kommt hinter „Mehr“ (kürzere Seite)
  const [more, setMore] = useState(false);
  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      setNote(null);
      setNote(await fn());
    });
  return (
    <div className={pending ? "opacity-60 transition-opacity" : ""} aria-busy={pending}>
      <div className="grid grid-cols-[32px_minmax(0,1fr)] gap-3">
        <span className="num pt-0.5 text-[15px] font-semibold text-ink-3">
          {p.index}.
          {p.punkte && p.punkte[t.id] !== undefined && <span className="mt-1 block text-[12px] font-medium whitespace-nowrap text-ink-3">{punkteText(p.punkte[t.id])} P.</span>}
        </span>
        <div className="min-w-0">
          <TaskBody task={t} showSolution={p.showSolutions} skillName={p.skillName} subject={p.subject} passageShown={p.passageShown} />
          {p.editable && <ReadingIssues issues={p.issues ?? []} />}
          {p.editable && (t.data.pruefen?.length ?? 0) > 0 && (
            <div className="no-print mt-3 rounded-lg bg-amber-wash px-3 py-2 text-[13px] text-amber" role="note">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle size={14} aria-hidden /> Bitte prüfen, bevor du die Aufgabe sendest
              </p>
              <ul className="mt-0.5 list-disc pl-5">
                {t.data.pruefen!.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => run(() => confirmTaskAction(t.id))}>
                  <Check size={14} aria-hidden /> Geprüft, passt
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={p.onEdit}>
                  <Pencil size={14} aria-hidden /> Verbessern
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="no-print mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3 pl-[44px]">
        {p.editable && (
          <>
            <button type="button" className="btn btn-ghost btn-sm" onClick={p.onEdit}>
              <Pencil size={14} aria-hidden /> Bearbeiten
            </button>
            {/* a library task is curated: it changes only in the editor (difficulty included), never replaced at a click */}
            {!p.library && more && (
              <>
                {/* Auswendig schreiben: den Text schreibt die Lehrkraft, „Neu erstellen“ würde ihn leeren */}
                {t.type !== "memorize" && (
                  <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => run(() => regenerateTaskAction(t.id))} title={p.aiEnabled ? "Die KI erstellt eine neue Aufgabe für dieselbe Fähigkeit" : "Der Generator erstellt eine neue Aufgabe für dieselbe Fähigkeit"}>
                    <RefreshCw size={14} aria-hidden /> Neu erstellen
                  </button>
                )}
                {t.type !== "memorize" && (
                  <label className="flex items-center gap-1.5 text-[13px] text-ink-2">
                    {/* visible: a lone „mittel“ said nothing (niko, 19.10.2026) */}
                    <span>Schwierigkeit</span>
                    <select
                      className="input input-sm"
                      value={(DIFFICULTIES as readonly string[]).includes(t.difficulty) ? t.difficulty : ""}
                      disabled={pending}
                      onChange={(e) => run(() => regenerateTaskAction(t.id, e.target.value as Difficulty))}
                      aria-label="Schwierigkeit ändern (erstellt die Aufgabe neu)"
                      title="Schwierigkeit ändern: die Aufgabe wird in dieser Schwierigkeit neu erstellt"
                    >
                      {!(DIFFICULTIES as readonly string[]).includes(t.difficulty) && <option value="">{t.difficulty}</option>}
                      {DIFFICULTIES.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {p.punkte && p.punkte[t.id] !== undefined && (
                  <label className="flex items-center gap-1.5 text-[13px] text-ink-2">
                    <span>Punkte</span>
                    <select
                      className="input input-sm"
                      value={p.punkte[t.id]}
                      disabled={pending}
                      onChange={(e) =>
                        run(async () => {
                          const r = await setzePunkteAction(t.id, Number(e.target.value));
                          return r.error ? { error: r.error } : null;
                        })
                      }
                      aria-label={`Punkte für Aufgabe ${p.index}`}
                    >
                      {[...new Set([...PUNKTE_WAHL, p.punkte[t.id]])]
                        .sort((a, b) => a - b)
                        .map((x) => (
                          <option key={x} value={x}>
                            {punkteText(x)}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <span className="mx-1 h-5 w-px bg-line" aria-hidden />
                <button type="button" className="btn btn-ghost btn-sm" disabled={pending || p.first} onClick={() => run(() => moveTaskAction(t.id, -1))} aria-label={`Aufgabe ${p.index} nach oben`} title="Nach oben">
                  <ArrowUp size={14} aria-hidden />
                </button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={pending || p.last} onClick={() => run(() => moveTaskAction(t.id, 1))} aria-label={`Aufgabe ${p.index} nach unten`} title="Nach unten">
                  <ArrowDown size={14} aria-hidden />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-red"
                  disabled={pending}
                  onClick={() => spaeter({ zeile: `aufgabe-${t.id}`, text: `Aufgabe ${p.index} gelöscht`, aktion: () => deleteTaskAction(t.id) })}
                  aria-label={`Aufgabe ${p.index} löschen`}
                  title="Löschen"
                >
                  <Trash2 size={14} aria-hidden />
                </button>
              </>
            )}
          </>
        )}
        {!p.library && (more || !p.editable) && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => run(() => saveToLibraryAction(t.id))} title="Eine Kopie dieser Aufgabe in der Aufgabenbibliothek speichern">
            <BookmarkPlus size={14} aria-hidden /> In Bibliothek
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={panel === "send"} onClick={() => setPanel(panel === "send" ? "none" : "send")} title="Nur diese eine Aufgabe an einen Schüler oder aufs Whiteboard senden">
          <Send size={14} aria-hidden /> Einzeln senden
        </button>
        {p.editable && !p.library && (
          <button type="button" className="btn btn-ghost btn-sm" aria-expanded={more} onClick={() => setMore(!more)} title="Neu erstellen, Schwierigkeit, Reihenfolge, Bibliothek, Löschen">
            <ChevronDown size={14} aria-hidden className={`transition-transform ${more ? "rotate-180" : ""}`} /> {more ? "Weniger" : "Mehr"}
          </button>
        )}
        {p.bewertungen?.[t.id] && <AufgabeBewertung key={p.bewertungen[t.id].schluessel} ziel={{ art: "aufgabe", id: t.id }} info={p.bewertungen[t.id]} className="sm:ml-auto" />}
      </div>
      {panel === "send" && <SendPanel {...p} run={run} pending={pending} />}
      <div className="mt-2 pl-[44px]">
        <Note r={note} />
      </div>
    </div>
  );
}

/** "An Schüler senden" and "Auf Whiteboard senden" for one task. */
function SendPanel(p: Props & { task: Task; run: (fn: () => Promise<ActionResult>) => void; pending: boolean }) {
  const [studentId, setStudentId] = useState<number | "">(p.defaultStudentId ?? "");
  // the board of the exercise's student first (D26: never simply the first unit started)
  const own = p.units.find((u) => u.student_id === p.defaultStudentId);
  const boards = own ? [own, ...p.units.filter((u) => u !== own)] : p.units;
  const names = shortNames(boards.map((u) => u.student_name));
  return (
    <div className="mt-3 ml-[44px] grid gap-3 rounded-lg bg-paper px-4 py-3 sm:grid-cols-2">
      {p.targets?.length ? (
        <div className="grid content-start gap-2">
          <span className="label">An Schüler senden</span>
          <TabletSend targets={p.targets} taskId={p.task.id} small />
        </div>
      ) : (
      <div className="grid gap-2">
        <span className="label">An Schüler senden</span>
        <div className="flex gap-2">
          <select className="input min-w-0 flex-1" value={studentId} onChange={(e) => setStudentId(e.target.value ? Number(e.target.value) : "")} aria-label="Schüler">
            <option value="">Schüler wählen</option>
            {p.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-secondary btn-sm" disabled={!studentId || p.pending} onClick={() => studentId && p.run(() => sendTaskToStudentAction(p.task.id, studentId))}>
            <Send size={14} aria-hidden /> Senden
          </button>
        </div>
        <p className="text-[12px] text-ink-3">Kommt als einzelne Aufgabe in die Schüler-App.</p>
      </div>
      )}
      <div className="grid gap-2">
        <span className="label flex items-center gap-1.5">
          <Presentation size={14} aria-hidden /> Auf Whiteboard senden
        </span>
        {p.units.length === 0 ? (
          <p className="text-[13px] text-ink-3">Nur während einer laufenden Einheit.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {boards.map((u, i) => (
              <button key={u.unit_id} type="button" className="btn btn-secondary btn-sm" disabled={p.pending} onClick={() => p.run(() => sendTaskToBoardAction(p.task.id, u.unit_id))}>
                <Presentation size={14} aria-hidden /> {boards.length > 1 ? `Whiteboard von ${names[i]}` : "Aufs Whiteboard"}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- adding ----------
function AddTask(p: Props & { afterId?: number; onAdded: (id: number) => void }) {
  const [open, setOpen] = useState<"none" | "neu" | "sammlung">("none");
  const [pending, start] = useTransition();
  const [note, setNote] = useState<ActionResult>(null);
  const cats = categoriesFor(p.subject);
  const main = p.tasks.at(-1)?.skillId ?? p.skills.find((s) => !s.parent_id)?.id ?? null;
  const [skillId, setSkillId] = useState<string | null>(main);
  const [category, setCategory] = useState(cats[0]?.key ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>((p.tasks.at(-1)?.difficulty as Difficulty) ?? "mittel");
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Awaited<ReturnType<typeof searchTasksAction>> | null>(null);
  const add = (what: Parameters<typeof addTaskAction>[1]) =>
    start(async () => {
      const r = await addTaskAction(p.worksheetId, what, p.afterId);
      setNote(r);
      if (r?.id && !("copyFrom" in what)) {
        setOpen("none");
        p.onAdded(r.id);
      }
    });
  const search = (q: string) => start(async () => setFound(await searchTasksAction(p.worksheetId, q)));
  const cat = cats.find((c) => c.key === category);

  return (
    <div className="no-print rounded-xl border border-dashed border-line-strong px-5 py-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`btn btn-sm ${open === "neu" ? "btn-primary" : "btn-secondary"}`} onClick={() => setOpen(open === "neu" ? "none" : "neu")}>
          <Plus size={14} aria-hidden /> Neue Aufgabe
        </button>
        <button
          type="button"
          className={`btn btn-sm ${open === "sammlung" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => {
            setOpen(open === "sammlung" ? "none" : "sammlung");
            if (!found) search("");
          }}
        >
          <Library size={14} aria-hidden /> Aus Bibliothek und früheren Übungen
        </button>
      </div>
      {open === "neu" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="field">
            <span className="label">Aufgabentyp</span>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {cats.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="label">Fähigkeit</span>
            <SkillSelect skills={p.skills} value={skillId} onChange={setSkillId} />
          </label>
          <label className="field">
            <span className="label">Schwierigkeit</span>
            <select className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
              {DIFFICULTIES.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-3 sm:col-span-3">
            <button type="button" className="btn btn-primary btn-sm" disabled={pending || !cat} onClick={() => cat && add({ format: cat.formats[0], skillId, category, difficulty })}>
              Anlegen und bearbeiten
            </button>
            {cat && <span className="text-[13px] text-ink-3">{cat.hint}</span>}
          </div>
        </div>
      )}
      {open === "sammlung" && (
        <div className="mt-4 grid gap-3">
          <form
            className="flex max-w-[420px] gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              search(query);
            }}
          >
            <input className="input" type="search" placeholder="Text in der Aufgabe" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Aufgaben durchsuchen" />
            <button className="btn btn-secondary btn-sm" disabled={pending}>
              Suchen
            </button>
          </form>
          <p className="text-[12px] text-ink-3">Aufgaben zu denselben Fähigkeiten stehen oben, Bibliotheksaufgaben zuerst.</p>
          {found && found.length === 0 && <p className="text-[14px] text-ink-3">Keine passenden Aufgaben gefunden.</p>}
          <ul className="grid max-h-[360px] gap-1.5 overflow-y-auto">
            {found?.map((t) => (
              <li key={t.id} className="flex items-start gap-3 rounded-lg border border-line bg-surface px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[14px]"><MathText text={t.prompt.replaceAll(GAP, "…")} /></p>
                  <p className="mt-0.5 text-[12px] text-ink-3">
                    {TASK_TYPES[t.type]} · {t.difficulty} · {t.library ? "aus der Bibliothek" : `aus „${t.worksheetTitle}“`}
                  </p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm shrink-0" disabled={pending} onClick={() => add({ copyFrom: t.id })}>
                  Übernehmen
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-2">
        <Note r={note} />
      </div>
    </div>
  );
}

function SkillSelect({ skills, value, onChange }: { skills: Skill[]; value: string | null; onChange: (id: string | null) => void }) {
  const areas = [...new Set(skills.map((s) => s.area))];
  return (
    <select className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">Keine</option>
      {areas.map((a) => (
        <optgroup key={a} label={a}>
          {skills
            .filter((s) => s.area === a && !s.parent_id)
            .flatMap((s) => [s, ...skills.filter((x) => x.parent_id === s.id)])
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.parent_id ? `  › ${s.name}` : s.name}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

// ---------- editing ----------
/** Switches the answer format and keeps what still fits (prompt, solution, hints). */
function reshape(t: TaskDraft, format: TaskType): TaskDraft {
  const base = reshapeBase(t, format);
  // Aufgabe mit Bild: das Bild bleibt bei jedem Antwortformat dabei
  const r = t.data.figure ? { ...base, data: { ...base.data, figure: t.data.figure } } : base;
  // a question about a shared reading text keeps the text, what it practises and its Beleg
  if (t.data.aspect === undefined && t.data.passageTitle === undefined) return r;
  const interp = t.data.zeilen ? { zeilen: true, leerzeilen: t.data.leerzeilen, teil: t.data.teil, textsorte: t.data.textsorte, schreibsorte: t.data.schreibsorte } : {};
  return { ...r, data: { ...r.data, passage: t.data.passage, passageTitle: t.data.passageTitle, aspect: t.data.aspect, ...interp }, answer: { ...r.answer, evidence: t.answer.evidence ?? [] } };
}
function reshapeBase(t: TaskDraft, format: TaskType): TaskDraft {
  const keep = { ...t, type: format };
  const opts = t.data.options ?? ["", "", ""];
  switch (format) {
    case "mc":
      return { ...keep, data: { options: opts }, answer: { correct: t.answer.correct ?? 0 } };
    case "reading":
      return { ...keep, data: { passage: t.data.passage ?? "", options: opts }, answer: { correct: t.answer.correct ?? 0 } };
    case "cloze":
      return { ...keep, data: {}, prompt: t.prompt.includes(GAP) ? t.prompt : `${t.prompt} ${GAP}`.trim(), answer: { blanks: t.answer.blanks ?? [[t.answer.accepted?.[0] ?? ""]], mode: t.answer.mode ?? "text", ...(t.answer.endings ? { endings: true } : {}), ...(t.answer.satzzeichen ? { satzzeichen: true } : {}), ...(t.answer.reihenfolgeEgal ? { reihenfolgeEgal: true } : {}), ...(t.answer.gruppen ? { gruppen: t.answer.gruppen } : {}) } };
    case "free":
      return { ...keep, data: { passage: t.data.passage, lines: t.data.lines ?? 5 }, answer: { sample: t.answer.sample ?? t.answer.accepted?.[0] ?? "", criteria: t.answer.criteria ?? [] } };
    case "fix":
      return {
        ...keep,
        data: { faulty: t.data.faulty ?? "" },
        answer: { accepted: t.type === "fix" ? (t.answer.accepted ?? [""]) : [""], mode: t.answer.mode === "text" ? "text" : "exact", fixes: t.answer.fixes ?? [], criteria: t.answer.criteria ?? [] },
      };
    case "order":
      return { ...keep, data: {}, answer: { steps: t.answer.steps ?? ["", "", ""] } };
    // Auswendig schreiben: der Text steht in data.passage, geprüft wird Wort für Wort (lib/memorize.ts)
    case "memorize":
      return { ...keep, data: { passage: t.data.passage ?? "" }, answer: {} };
    case "grammar":
      return { ...keep, data: {}, answer: { accepted: t.answer.accepted ?? [""], mode: t.answer.mode === "exact" ? "exact" : "text", ...(t.answer.satzzeichen ? { satzzeichen: true } : {}) } };
    case "rechenweg":
      return {
        ...keep,
        data: { start: t.data.start ?? "", variable: t.data.variable },
        answer: { accepted: t.answer.accepted ?? [""], unit: t.answer.unit ?? null, form: t.answer.form ?? null, round: t.answer.round ?? null, needWay: t.answer.needWay ?? true },
        solutionSteps: t.solutionSteps ?? [],
      };
    case "sachaufgabe":
      return {
        ...keep,
        data: { parts: t.data.parts ?? [{ label: "a)", prompt: "", kind: "zahl" }, { label: "b)", prompt: "", kind: "zahl" }] },
        answer: { parts: t.answer.parts ?? [{ accepted: [""] }, { accepted: [""] }] },
      };
    // Zuordnung (Matura-Format): zwei Aussagen, vier Antworten A bis D
    case "zuordnung": {
      const leer = maturaLeer("matura-zuordnung");
      // ohne die Art der Englisch-Matura (True or False, Fragen, Matching): die übliche Zuordnung
      const z = t.data.zuordnung ? { statements: t.data.zuordnung.statements, options: t.data.zuordnung.options } : leer.data.zuordnung;
      return { ...keep, data: { zuordnung: z }, answer: { pairs: t.answer.pairs ?? leer.answer.pairs } };
    }
    default:
      return { ...keep, data: {}, answer: { accepted: t.answer.accepted ?? [""], mode: "value" } };
  }
}

/**
 * Eine Aufgabe in ein Matura-Format bringen (lib/matura-formate.ts): Aufgabenstellung, Lösungsweg, Hilfen und
 * Bild bleiben, die Antworten, soweit sie passen; der Rest ist leer zum Ausfüllen.
 */
function maturaUmbau(t: TaskDraft, k: MaturaKategorie): TaskDraft {
  const leer = maturaLeer(k);
  const bild = t.data.figure ? { figure: t.data.figure } : {};
  const fuenf = Array.from({ length: MATURA_FORM.antworten }, (_, i) => t.data.options?.[i] ?? "");
  const erste = Math.min(t.answer.correct ?? t.answer.correctAll?.[0] ?? 0, MATURA_FORM.antworten - 1);
  const base = { ...t, category: k, type: leer.type };
  switch (k) {
    case "matura-1aus5":
      return { ...base, data: { ...bild, options: fuenf }, answer: { correct: erste } };
    case "matura-2aus5": {
      const zweite = t.answer.correctAll?.find((i) => i !== erste && i < MATURA_FORM.antworten) ?? (erste === 0 ? 1 : 0);
      return { ...base, data: { ...bild, options: fuenf }, answer: { correctAll: [erste, zweite].sort((a, b) => a - b) } };
    }
    case "matura-lueckentext":
      return {
        ...base,
        prompt: t.prompt.trim() ? t.prompt : leer.prompt!,
        data: { ...bild, gapOptions: t.data.gapOptions ?? leer.data.gapOptions },
        answer: t.data.gapOptions && t.answer.blanks ? { blanks: t.answer.blanks, mode: "text" } : leer.answer,
      };
    case "matura-zuordnung":
      return { ...base, data: { ...bild, zuordnung: t.data.zuordnung ?? leer.data.zuordnung }, answer: { pairs: t.answer.pairs ?? leer.answer.pairs } };
  }
}

/**
 * Eine Aufgabe in ein Format der Englisch-Matura bringen (lib/englisch-matura-formate.ts): die leere Form des Formats;
 * Lesetext und Titel bleiben bei Reading, Lösungsweg und Hilfen immer.
 */
function englischUmbau(t: TaskDraft, k: EnglischMaturaFormat): TaskDraft {
  const leer = englischLeer(k);
  const text = ENGLISCH_TEIL[k] === "reading" ? { passage: t.data.passage ?? "", passageTitle: t.data.passageTitle ?? "" } : {};
  return { ...t, category: k, type: leer.type, prompt: leer.prompt, data: { ...leer.data, ...text }, answer: leer.answer, errorMap: [] };
}

/** Ein anderer Aufgabentyp im Editor: ein Matura-Format bekommt seine feste Form, weg davon fallen dessen Felder weg. */
function kategorieWechsel(cur: TaskDraft, key: string, formats: TaskType[] | undefined): TaskDraft {
  if (istMaturaKategorie(key)) return maturaUmbau(cur, key);
  if (istEnglischMatura(key)) return englischUmbau(cur, key);
  const category = key || null;
  // von der Englisch-Matura zurück: die übliche Form (ohne Wörter im Kasten, Wortgrenze, Schreibauftrag)
  if (englischFormat(cur)) return { ...reshape(cur, formats && !formats.includes(cur.type) ? formats[0] : cur.type), category };
  if (formats && !formats.includes(cur.type)) return { ...reshape(cur, formats[0]), category };
  // vom Matura-Format zurück: die übliche Form desselben Antwortformats (eine richtige Antwort, Lücken zum Schreiben)
  if (maturaFormat(cur) && cur.type !== "zuordnung") return { ...reshape(cur, cur.type), category };
  return { ...cur, category };
}

const BILD_STIMMT_NICHT = "Das Bild stimmt noch nicht:";

function TaskForm({ task, index, subject, skills, reading, onDone }: { task: Task; index: number; subject: string; skills: Skill[]; reading?: ReadingText | null; onDone: () => void }) {
  const { id: _id, worksheet_id: _w, position: _p, ...initial } = task;
  void _id, void _w, void _p;
  const [t, setT] = useState<TaskDraft>({ ...initial, hints: initial.hints.length ? initial.hints : ["", "", ""] });
  const [pending, start] = useTransition();
  const [note, setNote] = useState<ActionResult>(null);
  // ein Bild, das im Formular gerade nicht stimmt: gespeichert wird erst, wenn es passt
  const [bildFehler, setBildFehler] = useState<string | null>(null);
  const set = (patch: Partial<TaskDraft>) => setT((cur) => ({ ...cur, ...patch }));
  const setAnswer = (patch: Partial<TaskDraft["answer"]>) => setT((cur) => ({ ...cur, answer: { ...cur.answer, ...patch } }));
  const setData = (patch: Partial<TaskDraft["data"]>) => setT((cur) => ({ ...cur, data: { ...cur.data, ...patch } }));
  const cats = categoriesFor(subject);
  const gaps = gapCount(t.prompt);
  const blanks = t.answer.blanks ?? [];
  const save = () => {
    if (bildFehler) return setNote({ error: `${BILD_STIMMT_NICHT} ${bildFehler}` });
    start(async () => {
      const r = await saveTaskAction(task.id, t);
      setNote(r);
      if (r?.ok) onDone();
    });
  };
  const list = (
    items: string[],
    onChange: (next: string[]) => void,
    label: (i: number) => string,
    opts: { min?: number; max?: number; correct?: number; onCorrect?: (i: number) => void; checked?: number[]; onCheck?: (i: number) => void; movable?: boolean; addLabel: string },
  ) => (
    <div className="grid gap-1.5">
      {items.map((v, i) => (
        <div key={i} className="flex items-center gap-2">
          {opts.onCorrect && <input type="radio" name={`correct-${task.id}`} checked={opts.correct === i} onChange={() => opts.onCorrect!(i)} className="h-4 w-4 accent-[var(--green)]" aria-label={`${label(i)} ist richtig`} title="Richtige Antwort" />}
          {/* Matura „2 aus 5“: mehrere richtige Antworten zum Ankreuzen */}
          {opts.onCheck && <input type="checkbox" checked={opts.checked?.includes(i) ?? false} onChange={() => opts.onCheck!(i)} className="h-4 w-4 accent-[var(--green)]" aria-label={`${label(i)} ist richtig`} title="Richtige Antwort" />}
          <span className="num w-6 shrink-0 text-[13px] text-ink-3">{label(i)}</span>
          <input className="input" value={v} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} aria-label={label(i)} />
          {opts.movable && (
            <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => onChange(items.map((x, j) => (j === i - 1 ? items[i] : j === i ? items[i - 1] : x)))} aria-label={`${label(i)} nach oben`}>
              <ArrowUp size={14} aria-hidden />
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" disabled={items.length <= (opts.min ?? 1)} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`${label(i)} entfernen`}>
            <X size={14} aria-hidden />
          </button>
        </div>
      ))}
      {items.length < (opts.max ?? Infinity) && (
        <button type="button" className="justify-self-start text-[13px] font-semibold text-accent hover:underline" onClick={() => onChange([...items, ""])}>
          + {opts.addLabel}
        </button>
      )}
    </div>
  );
  // Matura-Formate: die Zahl der Antworten, Lücken und Aussagen ist fest (lib/matura-formate.ts)
  const matura = istMaturaKategorie(t.category) ? t.category : null;
  // Englisch-Matura: eigene Felder (components/EnglischMaturaEditor.tsx)
  const en = englischFormat(t);
  const z = t.type === "zuordnung" ? t.data.zuordnung : undefined;
  const setZuordnung = (patch: Partial<NonNullable<TaskDraft["data"]["zuordnung"]>>) =>
    setT((cur) => ({ ...cur, data: { ...cur.data, zuordnung: { statements: [], options: [], ...cur.data.zuordnung, ...patch } } }));
  // Lückentext zum Ankreuzen: der richtige Satzteil steht als Text in answer.blanks; ändert sich sein Text, ändert sich die Lösung mit
  const setSatzteil = (i: number, j: number, v: string) =>
    setT((cur) => {
      const g = (cur.data.gapOptions ?? []).map((x) => [...x]);
      const b = (cur.answer.blanks ?? []).map((x) => [...x]);
      const richtig = g[i].findIndex((x) => (b[i] ?? []).includes(x));
      g[i][j] = v;
      if (richtig === j) b[i] = [v];
      return { ...cur, data: { ...cur.data, gapOptions: g }, answer: { ...cur.answer, blanks: b } };
    });

  return (
    <div className="grid gap-4" aria-label={`Aufgabe ${index} bearbeiten`}>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Aufgabe {index} bearbeiten</h3>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
          Abbrechen
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="field">
          <span className="label">Aufgabentyp</span>
          <select
            className="input"
            value={t.category ?? ""}
            onChange={(e) => {
              const c = cats.find((x) => x.key === e.target.value);
              setT((cur) => kategorieWechsel(cur, e.target.value, c?.formats));
            }}
          >
            <option value="">–</option>
            {cats.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="label">Antwortformat</span>
          {/* ein Matura-Format legt das Antwortformat fest */}
          <select className="input" value={t.type} disabled={Boolean(matura || en)} title={matura || en ? "Das Matura-Format legt das Antwortformat fest." : undefined} onChange={(e) => setT((cur) => reshape(cur, e.target.value as TaskType))}>
            {FORMATS.map((f) => (
              <option key={f} value={f}>
                {TASK_TYPES[f]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="label">Fähigkeit</span>
          <SkillSelect skills={skills} value={t.skillId} onChange={(id) => set({ skillId: id, skillIds: [...new Set([id, ...(t.skillIds ?? []).filter((x) => x !== t.skillId)].filter((x): x is string => Boolean(x)))] })} />
        </label>
        <label className="field">
          <span className="label">Schwierigkeit</span>
          <select className="input" value={t.difficulty} onChange={(e) => set({ difficulty: e.target.value as Difficulty })}>
            {!(DIFFICULTIES as readonly string[]).includes(t.difficulty) && <option>{t.difficulty}</option>}
            {DIFFICULTIES.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
      </div>
      <details className="text-[13px]">
        <summary className="cursor-pointer text-ink-2">Weitere Fähigkeiten, die diese Aufgabe trainiert ({Math.max(0, (t.skillIds ?? []).filter((x) => x !== t.skillId).length)})</summary>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {skills
            .filter((s) => s.id !== t.skillId)
            .map((s) => (
              <label key={s.id} className="flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 has-checked:border-accent has-checked:bg-accent-wash">
                <input
                  type="checkbox"
                  checked={(t.skillIds ?? []).includes(s.id)}
                  onChange={(e) => set({ skillIds: e.target.checked ? [...(t.skillIds ?? []), s.id] : (t.skillIds ?? []).filter((x) => x !== s.id) })}
                  className="accent-[var(--accent)]"
                />
                {s.name}
              </label>
            ))}
        </div>
      </details>

      {reading && !t.data.teil && <ReadingQuestionFields t={t} setT={setT} subject={subject} text={reading.text} />}
      {!reading && !en && (t.type === "reading" || t.type === "memorize" || (t.type === "free" && t.data.passage !== undefined)) && (
        <label className="field">
          <span className="label">{t.type === "memorize" ? "Text zum Auswendiglernen (die Lösung ist dieser Text)" : "Lesetext"}</span>
          <textarea className="input min-h-[120px]" value={t.data.passage ?? ""} onChange={(e) => setData({ passage: e.target.value })} />
          {t.type === "memorize" && <span className="text-[12px] text-ink-3">Der Schüler sieht den Text zuerst ganz, blendet ihn dann Stufe für Stufe aus und schreibt ihn aus dem Gedächtnis auf. Geprüft wird Wort für Wort.</span>}
        </label>
      )}
      <label className="field">
        <span className="label">Aufgabenstellung</span>
        <textarea className="input min-h-[84px]" value={t.prompt} onChange={(e) => set({ prompt: e.target.value })} />
        {t.type === "cloze" && (
          <span className="text-[12px] text-ink-3">
            {t.data.gapOptions ? `Genau zwei Lücken ① ② mit ${GAP} (drei Unterstriche) markieren.` : `Lücken mit ${GAP} (drei Unterstriche) markieren.`} Jetzt: {gaps} {gaps === 1 ? "Lücke" : "Lücken"}.
          </span>
        )}
      </label>
      {en && <EnglischMaturaFelder t={t} setT={setT} geteilterText={Boolean(reading)} />}
      {/* Aufgabe mit Bild: Vorschau mit den gesuchten Werten, auf Wunsch ändern (geprüft wie beim Speichern) oder entfernen */}
      {t.data.figure ? (
        <FigurEditor
          figure={t.data.figure}
          onChange={(figur, fehler) => {
            setBildFehler(fehler);
            if (figur) setData({ figure: figur });
            // stimmt das Bild wieder, verschwindet der Hinweis vom gesperrten Speichern
            if (!fehler) setNote((n) => (n?.error?.startsWith(BILD_STIMMT_NICHT) ? null : n));
          }}
          onRemove={() => {
            setBildFehler(null);
            setData({ figure: undefined });
          }}
        />
      ) : null}

      {(t.type === "mc" || t.type === "reading") && !t.answer.correctAll &&
        list(t.data.options ?? [], (next) => setT((cur) => ({ ...cur, data: { ...cur.data, options: next }, answer: { ...cur.answer, correct: Math.min(cur.answer.correct ?? 0, next.length - 1) } })), (i) => `${String.fromCharCode(97 + i)})`, {
          min: matura ? MATURA_FORM.antworten : 2,
          max: matura ? MATURA_FORM.antworten : undefined,
          correct: t.answer.correct,
          onCorrect: (i) => setAnswer({ correct: i }),
          addLabel: "Antwortmöglichkeit",
        })}
      {t.type === "mc" && t.answer.correctAll && (
        <div className="grid gap-1.5">
          <span className="label">Fünf Antworten, die zwei richtigen ankreuzen</span>
          {list(
            t.data.options ?? [],
            (next) => setT((cur) => ({ ...cur, data: { ...cur.data, options: next }, answer: { ...cur.answer, correctAll: (cur.answer.correctAll ?? []).filter((i) => i < next.length) } })),
            (i) => `${String.fromCharCode(97 + i)})`,
            {
              min: MATURA_FORM.antworten,
              max: MATURA_FORM.antworten,
              checked: t.answer.correctAll,
              onCheck: (i) => {
                const r = t.answer.correctAll ?? [];
                setAnswer({ correctAll: (r.includes(i) ? r.filter((x) => x !== i) : [...r, i]).sort((a, b) => a - b) });
              },
              addLabel: "Antwortmöglichkeit",
            },
          )}
        </div>
      )}
      {(t.type === "calc" || t.type === "grammar") && (
        <div className="grid gap-1.5">
          <span className="label">Richtige Antwort{t.type === "calc" ? " (Zahl, Bruch oder Text)" : ""}</span>
          {list(t.answer.accepted ?? [""], (next) => setAnswer({ accepted: next }), (i) => (i === 0 ? "✓" : "oder"), { addLabel: "Weitere richtige Schreibweise" })}
          {t.type === "grammar" && (
            <label className="flex items-center gap-2 text-[13px] text-ink-2">
              <input type="checkbox" checked={t.answer.mode === "exact"} onChange={(e) => setAnswer({ mode: e.target.checked ? "exact" : "text" })} className="accent-[var(--accent)]" />
              Groß- und Kleinschreibung beachten
            </label>
          )}
        </div>
      )}
      {t.type === "cloze" && t.data.gapOptions && (
        <div className="grid gap-3 sm:grid-cols-2">
          {t.data.gapOptions.map((g, i) => {
            const richtig = g.findIndex((x) => (blanks[i] ?? []).includes(x));
            return (
              <div key={i} className="grid content-start gap-1.5">
                <span className="label">Lücke {kreisZahl(i + 1)}: drei Satzteile, den richtigen markieren</span>
                {g.map((o, j) => (
                  <div key={j} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`luecke-${task.id}-${i}`}
                      checked={richtig === j}
                      onChange={() => setAnswer({ blanks: (t.data.gapOptions ?? []).map((x, k) => (k === i ? [o] : (blanks[k] ?? [""]))) })}
                      className="h-4 w-4 accent-[var(--green)]"
                      aria-label={`Lücke ${i + 1}, Satzteil ${j + 1} ist richtig`}
                      title="Richtiger Satzteil"
                    />
                    <input className="input" value={o} onChange={(e) => setSatzteil(i, j, e.target.value)} aria-label={`Lücke ${i + 1}, Satzteil ${j + 1}`} />
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
      {t.type === "zuordnung" && z && !en && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid content-start gap-1.5">
            <span className="label">Aussagen und ihr richtiger Buchstabe</span>
            {z.statements.map((st, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="num w-6 shrink-0 text-[13px] text-ink-3">{i + 1}</span>
                <input className="input" value={st} onChange={(e) => setZuordnung({ statements: z.statements.map((x, j) => (j === i ? e.target.value : x)) })} aria-label={`Aussage ${i + 1}`} />
                <select
                  className="input w-20 shrink-0"
                  value={t.answer.pairs?.[i] ?? 0}
                  onChange={(e) => setAnswer({ pairs: z.statements.map((_, j) => (j === i ? Number(e.target.value) : (t.answer.pairs?.[j] ?? 0))) })}
                  aria-label={`Richtiger Buchstabe für Aussage ${i + 1}`}
                >
                  {z.options.map((_, k) => (
                    <option key={k} value={k}>
                      {buchstabe(k)}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <div className="grid content-start gap-1.5">
            <span className="label">Antworten A bis D</span>
            {z.options.map((o, k) => (
              <div key={k} className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-[13px] font-semibold text-ink-3">{buchstabe(k)}</span>
                <input className="input" value={o} onChange={(e) => setZuordnung({ options: z.options.map((x, j) => (j === k ? e.target.value : x)) })} aria-label={`Antwort ${buchstabe(k)}`} />
              </div>
            ))}
          </div>
        </div>
      )}
      {t.type === "cloze" && !t.data.gapOptions && (
        <div className="grid gap-1.5">
          <span className="label">Lösungen der Lücken (weitere richtige Antworten mit | trennen)</span>
          {Array.from({ length: Math.max(gaps, blanks.length) }, (_, i) => (
            <label key={i} className={`flex items-center gap-2 ${i >= gaps ? "opacity-50" : ""}`}>
              <span className="num w-16 shrink-0 text-[13px] text-ink-3">Lücke {i + 1}</span>
              <input
                className="input"
                value={(blanks[i] ?? []).join(" | ")}
                onChange={(e) => {
                  const next = Array.from({ length: Math.max(gaps, blanks.length) }, (_, j) => blanks[j] ?? [""]);
                  next[i] = e.target.value.split("|").map((x) => x.trim());
                  setAnswer({ blanks: next.slice(0, Math.max(gaps, 1)) });
                }}
              />
            </label>
          ))}
          {t.answer.mode !== "value" && (
            <label className="flex min-h-[44px] items-center gap-2 text-[13px] text-ink-2">
              <input type="checkbox" checked={t.answer.mode === "exact"} onChange={(e) => setAnswer({ mode: e.target.checked ? "exact" : "text" })} className="accent-[var(--accent)]" />
              Groß- und Kleinschreibung beachten
            </label>
          )}
        </div>
      )}
      {t.type === "fix" && <FixFields t={t} setT={setT} />}
      {t.type === "rechenweg" && <RechenwegFields t={t} setT={setT} list={list} />}
      {t.type === "sachaufgabe" && <PartFields t={t} setT={setT} />}
      {(t.type === "rechenweg" || t.type === "sachaufgabe") && <MathCheckNote t={t} />}
      {t.type === "free" && (
        <>
          {!en && (
            <label className="field">
              <span className="label">Antwortfeld für den Schüler</span>
              <select className="input max-w-[320px]" value={String(t.data.lines ?? 5)} onChange={(e) => setData({ lines: Number(e.target.value) })}>
                <option value="1">Einzeilig (kurze Antwort)</option>
                <option value="3">Ein paar Sätze</option>
                <option value="5">Mehrere Sätze</option>
                <option value="9">Längerer Text</option>
              </select>
            </label>
          )}
          <label className="field">
            <span className="label">Musterlösung</span>
            <textarea className="input min-h-[72px]" value={t.answer.sample ?? ""} onChange={(e) => setAnswer({ sample: e.target.value })} />
            <span className="text-[12px] text-ink-3">Der Schüler sieht sie nach dem Abgeben. Du bewertest die Antwort als richtig, teilweise richtig oder falsch.</span>
          </label>
        </>
      )}
      {(t.type === "free" || t.type === "fix") && (
        <div className="grid gap-1.5">
          <span className="label">Erwartung: darauf kommt es an</span>
          {list(t.answer.criteria ?? [], (next) => setAnswer({ criteria: next }), (i) => `${i + 1}.`, { min: 0, addLabel: "Punkt" })}
        </div>
      )}
      {t.type === "order" && (
        <div className="grid gap-1.5">
          <span className="label">Schritte in der richtigen Reihenfolge</span>
          {list(t.answer.steps ?? [], (next) => setAnswer({ steps: next }), (i) => `${i + 1}.`, { min: 2, movable: true, addLabel: "Schritt" })}
          <span className="text-[12px] text-ink-3">Der Schüler sieht die Schritte gemischt.</span>
        </div>
      )}

      <label className="field">
        <span className="label">Lösungsweg</span>
        <textarea className="input min-h-[84px]" value={t.solution} onChange={(e) => set({ solution: e.target.value })} />
      </label>
      <div className="grid gap-1.5">
        <span className="label">Hilfestufen (der Schüler öffnet sie nacheinander)</span>
        {list(t.hints, (next) => set({ hints: next }), (i) => String(i + 1), { min: 0, addLabel: "Hilfe" })}
        <span className="text-[12px] text-ink-3">{[0, 1, 2].map(hintLabel).join(" · ")}</span>
      </div>
      {/* Lösungsdaten (lib/loesungsdaten.ts): Schüler sehen sie nur bei der Freigabe „Alles“ */}
      <div className="grid gap-1.5">
        <span className="label">Andere Wege</span>
        {list(t.altWays ?? [], (next) => set({ altWays: next }), (i) => `${i + 1}.`, { min: 0, addLabel: "Weg" })}
        <span className="text-[12px] text-ink-3">Nur wenn es wirklich einen anderen Weg zur selben Lösung gibt.</span>
      </div>
      <label className="field">
        <span className="label">Erklärung für dich</span>
        <textarea className="input min-h-[64px]" value={t.teacherNote ?? ""} placeholder={lehrerErklaerung({ ...t, teacherNote: "" }).erklaerung || "Worum es bei der Aufgabe geht"} onChange={(e) => set({ teacherNote: e.target.value })} />
        <span className="text-[12px] text-ink-3">Leer lassen, dann gilt die Erklärung der Fähigkeit.</span>
      </label>
      <div className="grid gap-1.5">
        <span className="label">Typische Fehler</span>
        {t.errorMap.map((e, i) => (
          <div key={i} className="flex items-center gap-2">
            <input className="input w-36" placeholder={t.data.options ? "Option (0, 1 …)" : z ? "z. B. 1 → C" : t.data.gapOptions ? "z. B. ② Satzteil" : "falsche Antwort"} value={e.answer} onChange={(ev) => set({ errorMap: t.errorMap.map((x, j) => (j === i ? { ...x, answer: ev.target.value } : x)) })} aria-label="Falsche Antwort" />
            <input className="input" placeholder="Was dahintersteckt, z. B. Kehrwert vergessen" value={e.label} onChange={(ev) => set({ errorMap: t.errorMap.map((x, j) => (j === i ? { ...x, label: ev.target.value } : x)) })} aria-label="Fehler" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ errorMap: t.errorMap.filter((_, j) => j !== i) })} aria-label="Fehler entfernen">
              <X size={14} aria-hidden />
            </button>
          </div>
        ))}
        <button type="button" className="justify-self-start text-[13px] font-semibold text-accent hover:underline" onClick={() => set({ errorMap: [...t.errorMap, { answer: "", label: "" }] })}>
          + Typischer Fehler
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <button type="button" className="btn btn-primary" disabled={pending} onClick={save}>
          {pending ? "Speichert …" : "Speichern"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onDone}>
          Abbrechen
        </button>
        <Note r={note} />
      </div>
    </div>
  );
}

type SetT = (f: (cur: TaskDraft) => TaskDraft) => void;
type ListFn = (items: string[], onChange: (next: string[]) => void, label: (i: number) => string, opts: { min?: number; movable?: boolean; addLabel: string }) => React.ReactNode;

/** Whether the app can check the task as written: the same check the AI's tasks go through (lib/math-task.ts). */
function MathCheckNote({ t }: { t: TaskDraft }) {
  const problem = checkOwnSolution(t);
  const mode = t.type === "rechenweg" ? wayMode(t.data.start, t.data.variable) : null;
  return (
    <p role="status" className={`rounded-lg px-3 py-2 text-[13px] ${problem ? "bg-amber-wash text-amber" : "bg-green-wash text-green"}`}>
      {problem ??
        (mode === "gleichung"
          ? "Die App prüft jede Zeile: Sie muss für die Lösung stimmen. Auch andere richtige Wege zählen."
          : mode === "term"
            ? "Die App prüft jede Zeile: Sie muss gleich viel wert sein wie die Angabe. Auch andere richtige Wege zählen."
            : "Die App prüft jede Rechnung für sich und das Ergebnis. Was sie nicht sicher prüfen kann, bewertest du.")}
    </p>
  );
}

/** Rechenweg: the equation or term, the result (with unit, form, rounding) and a sample working. */
function RechenwegFields({ t, setT, list }: { t: TaskDraft; setT: SetT; list: ListFn }) {
  const setAnswer = (patch: Partial<TaskDraft["answer"]>) => setT((cur) => ({ ...cur, answer: { ...cur.answer, ...patch } }));
  return (
    <div className="grid gap-3">
      <label className="field">
        <span className="label">Gleichung oder Term (Angabe)</span>
        <input className="input text-[16px]" value={t.data.start ?? ""} placeholder="z. B. 3x + 7 = 22 oder 3/4 + 1/6" onChange={(e) => setT((cur) => ({ ...cur, data: { ...cur.data, start: e.target.value } }))} />
        <span className="text-[12px] text-ink-3">
          Leer lassen, wenn die Aufgabe nur aus Text besteht (z. B. „Berechne 15 % von 480 €“). So schreibst du: 3/4 für Brüche, x^2 oder x² für Potenzen, sqrt(2) oder √2 für Wurzeln.
          {t.data.start && /[/^²√]|sqrt/.test(t.data.start) && (
            <>
              {" "}
              Vorschau: <MathText text={t.data.start} />
            </>
          )}
        </span>
      </label>
      <div className="grid gap-1.5">
        <span className="label">Richtiges Ergebnis</span>
        {list(t.answer.accepted ?? [""], (next) => setAnswer({ accepted: next }), (i) => (i === 0 ? "✓" : "oder"), { addLabel: "Weitere richtige Schreibweise" })}
        <span className="text-[12px] text-ink-3">Zahl, Bruch, Prozent oder Term, z. B. 5, 3/4, 72 €, 2; 3 (zwei Lösungen). Gleichwertige Schreibweisen (1/2 = 0,5) erkennt die App selbst.</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="field">
          <span className="label">Einheit</span>
          <input className="input" value={t.answer.unit ?? ""} placeholder="z. B. €, cm², %" onChange={(e) => setAnswer({ unit: e.target.value || null })} />
        </label>
        <label className="field">
          <span className="label">Form des Ergebnisses</span>
          <select className="input" value={t.answer.form ?? "beliebig"} onChange={(e) => setAnswer({ form: isResultForm(e.target.value) && e.target.value !== "beliebig" ? e.target.value : null })}>
            {Object.entries(RESULT_FORMS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="label">Runden</span>
          <select className="input" value={t.answer.round ?? ""} onChange={(e) => setAnswer({ round: e.target.value === "" ? null : Number(e.target.value) })}>
            <option value="">nicht nötig</option>
            <option value="0">auf Ganze</option>
            <option value="1">auf 1 Kommastelle</option>
            <option value="2">auf 2 Kommastellen</option>
          </select>
        </label>
      </div>
      <label className="flex min-h-[44px] items-center gap-2 text-[14px] text-ink-2">
        <input type="checkbox" checked={t.answer.needWay !== false} onChange={(e) => setAnswer({ needWay: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" />
        Rechenweg verlangt (ohne Rechenweg bewertest du ein richtiges Ergebnis)
      </label>
      <div className="grid gap-1.5">
        <span className="label">Musterlösung Zeile für Zeile</span>
        {list(t.solutionSteps ?? [], (next) => setT((cur) => ({ ...cur, solutionSteps: next })), (i) => `${i + 1}.`, { min: 0, movable: true, addLabel: "Zeile" })}
        <span className="text-[12px] text-ink-3">Für den Ausdruck mit Lösungen und zum Prüfen der Aufgabe. Schüler dürfen auch anders rechnen.</span>
      </div>
    </div>
  );
}

/** Sachaufgabe: the parts a), b), c), each with a number answer or an answer in words. */
function PartFields({ t, setT }: { t: TaskDraft; setT: SetT }) {
  const views = t.data.parts ?? [];
  const sols = t.answer.parts ?? [];
  const setPart = (i: number, view: Partial<(typeof views)[number]>, sol: Partial<(typeof sols)[number]> = {}) =>
    setT((cur) => {
      const v = [...(cur.data.parts ?? [])];
      const a = [...(cur.answer.parts ?? [])];
      v[i] = { ...v[i], ...view };
      a[i] = { ...(a[i] ?? {}), ...sol };
      return { ...cur, data: { ...cur.data, parts: v }, answer: { ...cur.answer, parts: a } };
    });
  const add = () =>
    setT((cur) => {
      const n = cur.data.parts?.length ?? 0;
      return { ...cur, data: { ...cur.data, parts: [...(cur.data.parts ?? []), { label: `${String.fromCharCode(97 + n)})`, prompt: "", kind: "zahl" }] }, answer: { ...cur.answer, parts: [...(cur.answer.parts ?? []), { accepted: [""] }] } };
    });
  const remove = (i: number) =>
    setT((cur) => ({ ...cur, data: { ...cur.data, parts: (cur.data.parts ?? []).filter((_, j) => j !== i) }, answer: { ...cur.answer, parts: (cur.answer.parts ?? []).filter((_, j) => j !== i) } }));
  const earlier = (i: number) => views.slice(0, i).filter((v) => v.kind === "zahl").map((v, k) => (v.label.match(/[a-z]/i)?.[0] ?? String.fromCharCode(97 + k)).toLowerCase());
  return (
    <div className="grid gap-3">
      <span className="label">Teilfragen</span>
      {views.map((v, i) => {
        const sol = sols[i] ?? {};
        const letters = earlier(i);
        return (
          <fieldset key={i} className="grid gap-2 rounded-lg border border-line bg-paper px-3 py-3">
            <legend className="sr-only">Teilfrage {v.label}</legend>
            <div className="flex flex-wrap items-center gap-2">
              <input className="input w-16" value={v.label} onChange={(e) => setPart(i, { label: e.target.value })} aria-label="Bezeichnung" />
              <input className="input min-w-0 flex-1" value={v.prompt} placeholder="Frage, z. B. Wie viel Euro beträgt der Rabatt?" onChange={(e) => setPart(i, { prompt: e.target.value })} aria-label={`Frage ${v.label}`} />
              <select className="input w-auto" value={v.kind} onChange={(e) => setPart(i, { kind: e.target.value as PartKind, lines: e.target.value === "text" ? 3 : undefined })} aria-label={`Antwortart ${v.label}`}>
                {Object.entries(PART_KINDS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-ghost btn-sm min-h-[44px]" disabled={views.length <= 1} onClick={() => remove(i)} aria-label={`Teilfrage ${v.label} entfernen`}>
                <X size={14} aria-hidden />
              </button>
            </div>
            {v.kind === "text" ? (
              <input className="input" value={sol.sample ?? ""} placeholder="Musterantwort (du bewertest die Antwort)" onChange={(e) => setPart(i, {}, { sample: e.target.value })} aria-label={`Musterantwort ${v.label}`} />
            ) : (
              <div className="grid gap-2 sm:grid-cols-[1fr_120px_1fr]">
                <input
                  className="input"
                  value={(sol.accepted ?? []).join(" | ")}
                  placeholder="Ergebnis, z. B. 72 €"
                  onChange={(e) => setPart(i, {}, { accepted: e.target.value.split("|").map((x) => x.trim()) })}
                  aria-label={`Ergebnis ${v.label} (weitere mit | trennen)`}
                />
                <input className="input" value={sol.unit ?? ""} placeholder="Einheit" onChange={(e) => setPart(i, {}, { unit: e.target.value || null })} aria-label={`Einheit ${v.label}`} />
                <input
                  className="input"
                  value={sol.follow ?? ""}
                  disabled={!letters.length}
                  placeholder={letters.length ? `Folgefehler: Rechnung mit ${letters.join(", ")}, z. B. 480 - ${letters[letters.length - 1]}` : "Folgefehler: erst ab der zweiten Teilfrage"}
                  onChange={(e) => setPart(i, {}, { follow: e.target.value || null })}
                  aria-label={`Rechnung für Folgefehler ${v.label}`}
                />
              </div>
            )}
            <input className="input" value={sol.solution ?? ""} placeholder="Lösungsweg dieser Teilfrage (für dich und den Ausdruck)" onChange={(e) => setPart(i, {}, { solution: e.target.value })} aria-label={`Lösungsweg ${v.label}`} />
          </fieldset>
        );
      })}
      <button type="button" className="justify-self-start text-[13px] font-semibold text-accent hover:underline" onClick={add} disabled={views.length >= 8}>
        + Teilfrage
      </button>
      <span className="text-[12px] text-ink-3">
        Folgefehler: Wer in a) falsch rechnet, aber in b) mit seinem eigenen Ergebnis richtig weiterrechnet, bekommt b) als richtig angerechnet. Dafür steht hier, wie b) aus a) entsteht.
      </span>
    </div>
  );
}

/** Fehler korrigieren: the text with errors, the corrected text (and other right versions), the errors it finds. */
function FixFields({ t, setT }: { t: TaskDraft; setT: (f: (cur: TaskDraft) => TaskDraft) => void }) {
  const faulty = t.data.faulty ?? "";
  const accepted = t.answer.accepted ?? [""];
  const setAccepted = (next: string[]) => setT((cur) => ({ ...cur, answer: { ...cur.answer, accepted: next } }));
  const cs = t.answer.mode !== "text";
  const found = faulty.trim() && accepted[0]?.trim() ? expectedFixes(faulty, accepted[0], cs) : [];
  const labelOf = (f: { wrong: string; right: string }) => t.answer.fixes?.find((x) => x.wrong === f.wrong && x.right === f.right)?.label ?? "";
  const setLabel = (f: { wrong: string; right: string }, label: string) =>
    setT((cur) => ({
      ...cur,
      answer: {
        ...cur.answer,
        fixes: found.map((x) => (x.wrong === f.wrong && x.right === f.right ? { ...x, label } : { ...x, label: labelOf(x), errorType: cur.answer.fixes?.find((o) => o.wrong === x.wrong && o.right === x.right)?.errorType ?? null })),
      },
    }));
  return (
    <div className="grid gap-3">
      <label className="field">
        <span className="label">Text mit Fehlern (das sieht der Schüler)</span>
        <textarea className="input min-h-[96px]" value={faulty} onChange={(e) => setT((cur) => ({ ...cur, data: { ...cur.data, faulty: e.target.value }, answer: { ...cur.answer, accepted: cur.answer.accepted?.[0] ? cur.answer.accepted : [e.target.value] } }))} />
      </label>
      <div className="grid gap-1.5">
        <span className="label">Verbesserter Text</span>
        {accepted.map((v, i) => (
          <div key={i} className="flex items-start gap-2">
            <span className="w-10 shrink-0 pt-2.5 text-[13px] text-ink-3">{i === 0 ? "✓" : "oder"}</span>
            <textarea
              className="input min-h-[72px]"
              value={v}
              aria-label={i === 0 ? "Verbesserter Text" : `Weitere richtige Fassung ${i}`}
              onChange={(e) => setAccepted(accepted.map((x, j) => (j === i ? e.target.value : x)))}
            />
            <button type="button" className="btn btn-ghost btn-sm" disabled={accepted.length <= 1} onClick={() => setAccepted(accepted.filter((_, j) => j !== i))} aria-label={`${i === 0 ? "Verbesserten Text" : `Fassung ${i}`} entfernen`}>
              <X size={14} aria-hidden />
            </button>
          </div>
        ))}
        <button type="button" className="justify-self-start text-[13px] font-semibold text-accent hover:underline" onClick={() => setAccepted([...accepted, accepted[0] ?? ""])}>
          + Weitere richtige Fassung
        </button>
        <label className="flex min-h-[44px] items-center gap-2 text-[13px] text-ink-2">
          <input type="checkbox" checked={cs} onChange={(e) => setT((cur) => ({ ...cur, answer: { ...cur.answer, mode: e.target.checked ? "exact" : "text" } }))} className="accent-[var(--accent)]" />
          Groß- und Kleinschreibung beachten
        </label>
      </div>
      <div className="grid gap-1.5" aria-live="polite">
        <span className="label">Gefundene Fehler ({found.length})</span>
        {found.length === 0 ? (
          <p className="text-[13px] text-ink-3">{faulty.trim() && accepted[0]?.trim() ? "Die beiden Texte sind gleich. Verbessere den Text oben." : "Schreib beide Texte, dann erscheinen hier die Fehler."}</p>
        ) : (
          found.map((f, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <span className="min-w-[180px] text-[14px]">
                <span className="fx-wrong">{f.wrong || "(fehlt)"}</span> → <span className="fx-fixed">{f.right || "(weg)"}</span>
              </span>
              <input className="input min-w-0 flex-1" placeholder="Was ist falsch? z. B. Dativ nach „mit“" value={labelOf(f)} onChange={(e) => setLabel(f, e.target.value)} aria-label={`Fehler ${i + 1}: was ist falsch`} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
