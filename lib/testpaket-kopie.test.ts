/**
 * Ein Test-Paket für einen weiteren Schüler übernehmen (lib/testpaket-kopie.ts): keine zweite Anfrage an die KI, eigene Blätter
 * und eigene Ampel je Schüler. Kein Schlüssel, kein Aufruf nach außen; alle Namen erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { AIRequest } from "./ai/providers";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "testpaket-kopie-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER"]) delete process.env[k];

const basis = (o: Record<string, unknown>) => ({
  category: "mc", format: "mc", skill_ids: [], topic: "", difficulty: "mittel", passage: null, options: null, correct_option: null, accepted_answers: null, numeric: false, blanks: null,
  sample_answer: null, steps: null, case_sensitive: null, faulty_text: null, corrected_text: null, text_errors: null, answer_lines: null, math_start: null, variable: null, result_unit: null,
  result_form: null, round_to: null, parts: null, criteria: [], solution: "", solution_steps: [], estimated_time_sec: 60, hints: ["Lies genau."], common_errors: [], ...o,
});
let nr = 0;
const frage = (thema: string) => {
  const k = ++nr;
  return basis({ prompt: `(${thema}) Frage ${k}: Was stimmt?`, options: [`Richtig ${k}`, `Falsch A ${k}`, `Falsch B ${k}`], correct_option: 0, solution: `Richtig ${k}`, thema });
};
const THEMEN = ["Klima", "Bevölkerung"];

/** Eine leere App mit zwei Schülern derselben Schulstufe, einem dritten in einer anderen, und der nachgestellten KI. */
async function welt() {
  const { resetForTests, db } = await import("./db");
  resetForTests();
  const router = await import("./ai/router");
  const repo = await import("./repo");
  const sp = await import("./stoffpaket");
  const kopie = await import("./testpaket-kopie");
  const { wienerDatum, tagAddieren } = await import("./planung/zeit");
  const gefragt: AIRequest[] = [];
  router.resetRouter();
  router.setTransport(async (req) => {
    gefragt.push(req);
    const text = (req.content as { type: string; text?: string }[]).filter((t) => t.type === "text").map((t) => t.text).join("\n");
    let parsed: unknown;
    if (req.fn === "aufgabenpruefung") {
      const n = Number(/Die (\d+) Aufgaben:/.exec(text)?.[1] ?? 0);
      parsed = { urteile: Array.from({ length: n }, (_, i) => ({ nr: i + 1, eigene_loesung: "", urteil: "stimmt", grund: "" })) };
    } else {
      const mk = (n: number) => Array.from({ length: n }, (_, i) => frage(THEMEN[i % THEMEN.length]));
      parsed = {
        thema: "Österreich", themen: THEMEN, skill_ids: [], unsicher: [],
        lernzettel: { titel: "Lernzettel", einleitung: "Das Wichtigste.", abschnitte: THEMEN.map((t) => ({ ueberschrift: t, text: `Erklärung zu ${t}.`, merke: "Merke.", beispiele: [] })), typische_fehler: [] },
        unterricht: null, uebungsblatt: mk(12), test: mk(6), vorbereitungstest: mk(6), spielkarten: [{ frage: "Hauptstadt von Österreich?", richtig: "Wien", falsch: ["Graz", "Linz"] }, { frage: "Längster Fluss in Österreich?", richtig: "Donau", falsch: ["Inn", "Mur"] }, { frage: "Höchster Berg?", richtig: "Großglockner", falsch: ["Dachstein", "Ortler"] }, { frage: "Größtes Bundesland?", richtig: "Niederösterreich", falsch: ["Tirol", "Wien"] }],
      };
    }
    return { parsed, refusal: false, model: req.model, usage: { input: 9_000, output: 5_000, cacheWrite: 0, cacheRead: 0, reasoning: 1_000 } };
  });
  const teacher = repo.listTeachers()[0];
  const neu = (name: string, klasse: number) =>
    repo.createStudent({ name, grade: 4 + klasse, klasse, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Geografie"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const a = neu("Nora Testfrau", 3);
  const b = neu("Mira Simfrau", 3);
  const c = neu("Sara Simfrau", 1);
  const heute = wienerDatum();
  const tag = (d: number) => tagAddieren(heute, d);
  const r = sp.starteStoffpaket({ studentId: a, teacherId: teacher.id, fach: "Geografie", anweisung: "Stoff: Klima, Bevölkerung", materialIds: [], teile: [], keinName: false, test: { datum: tag(4) } });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  assert.equal(sp.getStoffpaket(r.id)!.status, "fertig", sp.getStoffpaket(r.id)!.fehler);
  assert.ok("ok" in sp.uebernimmStoffpaket(r.id, teacher.id));
  return { db, repo, sp, kopie, teacher, a, b, c, pid: r.id, heute, tag, gefragt };
}

test("a finished Test-Paket goes to a second student without a KI request: own sheets, own test in the calendar, taken over at once", async () => {
  const w = await welt();
  const anfragen = w.gefragt.length;
  const quelle = w.sp.getStoffpaket(w.pid)!;
  const out = w.kopie.kopiereTestpaket(w.pid, w.b, w.teacher.id);
  assert.ok("id" in out && out.neu, JSON.stringify(out));
  assert.equal(w.gefragt.length, anfragen, "no request to the KI");
  const k = w.sp.getStoffpaket(out.id)!;
  assert.equal(k.student_id, w.b);
  assert.equal(k.status, "uebernommen");
  assert.equal(k.art, "test");
  assert.equal(k.kopie_von, w.pid);
  assert.deepEqual(k.themen, quelle.themen);
  assert.deepEqual(k.lernzettel, quelle.lernzettel);
  assert.equal(w.sp.kostenUsd(k), 0, "the copy costs nothing");
  assert.equal(w.kopie.kopieVon(k), "Nora Testfrau");

  // the same sheets with the same tasks, but as rows of the second student
  const form = (p: typeof k) => w.sp.paketBlaetter(p).map((b) => `${b.rolle}:${b.thema}:${w.repo.listTasks(b.id).map((t) => t.prompt).join("|")}`);
  assert.deepEqual(form(k), form(quelle));
  const seine = w.sp.paketBlaetter(k);
  const ihre = w.sp.paketBlaetter(quelle);
  assert.equal(seine.filter((b) => ihre.some((x) => x.id === b.id)).length, 0, "no sheet is shared");
  for (const b of seine) {
    const ws = w.repo.getWorksheet(b.id)!;
    assert.equal(ws.student_id, w.b);
    assert.equal(ws.status, "entwurf");
    assert.ok(ws.title.startsWith("Mira – "), ws.title);
    assert.ok(w.repo.listTasks(b.id).every((t) => t.data.thema), "the topic of each task came along");
  }
  assert.equal(k.vorbereitung_id, seine.find((b) => b.rolle === "vorbereitung")!.id);
  assert.equal(k.test_id, seine.find((b) => b.rolle === "test")!.id);

  // her own test in the calendar, same day and kind, and the Probetest belongs to it
  const t = w.repo.getTest(k.pruefung_id!)!;
  assert.equal(t.student_id, w.b);
  assert.equal(t.date, w.tag(4));
  assert.equal(t.subject, "Geografie");
  assert.equal(t.status, "geplant");
  assert.notEqual(t.id, quelle.pruefung_id);
  assert.equal(w.repo.getWorksheet(k.test_id!)!.probe_test_id, t.id);
  assert.equal(w.repo.getWorksheet(quelle.test_id!)!.probe_test_id, quelle.pruefung_id, "the first student's Probetest is untouched");

  // the cards are in her game, the first student's set is still his
  const { spielkartenVon } = await import("./spielkarten");
  assert.equal(spielkartenVon(k.id).length, 1);
  assert.equal(spielkartenVon(k.id)[0].student_id, w.b);
  assert.equal(spielkartenVon(k.id)[0].aktiv, 1);
  assert.equal(spielkartenVon(w.pid).length, 1);

  // Fahrplan and Heute find it like a package that was built for her
  const { testpaketZu } = await import("./testpaket");
  assert.equal(testpaketZu(t.id)!.id, k.id);
  const { fahrplanVon } = await import("./testplan");
  assert.ok(fahrplanVon(k));
});

test("answers stay apart: the first student's Kurzcheck does not colour the second student's Ampel", async () => {
  const w = await welt();
  const out = w.kopie.kopiereTestpaket(w.pid, w.b, w.teacher.id);
  assert.ok("id" in out);
  const { releaseWorksheet } = await import("./builder");
  const { submitAnswer } = await import("./service");
  const { ampelVon } = await import("./testpaket");
  const quelle = w.sp.getStoffpaket(w.pid)!;
  const r = releaseWorksheet(quelle.vorbereitung_id!, w.a);
  assert.equal(r.error, undefined);
  const a = w.repo.listAssignmentsForWorksheet(quelle.vorbereitung_id!)[0];
  for (const t of w.repo.listTasks(quelle.vorbereitung_id!)) {
    await submitAnswer({ token: w.repo.getStudent(w.a)!.access_token, assignmentId: a.id, taskId: t.id, answer: String(t.answer.correct), timeMs: 10_000, hintsUsed: 0 });
  }
  assert.ok(ampelVon(quelle).bearbeitet > 0);
  assert.equal(ampelVon(w.sp.getStoffpaket(out.id)!).bearbeitet, 0);
});

test("a second tap creates nothing twice, and a copy of the copy points to the package that was built", async () => {
  const w = await welt();
  const eins = w.kopie.kopiereTestpaket(w.pid, w.b, w.teacher.id);
  const zwei = w.kopie.kopiereTestpaket(w.pid, w.b, w.teacher.id);
  assert.ok("id" in eins && "id" in zwei);
  assert.equal(zwei.id, eins.id);
  assert.equal(zwei.neu, false);
  assert.equal((w.db().prepare("SELECT COUNT(*) AS n FROM stoffpakete WHERE student_id = ?").get(w.b) as { n: number }).n, 1);
  assert.equal(w.repo.listTests(w.b).length, 1);
  // from the copy on to a third student, with her own date
  const drei = w.kopie.kopiereTestpaket(eins.id, w.c, w.teacher.id, { datum: w.tag(9) });
  assert.ok("id" in drei && drei.neu);
  assert.equal(w.sp.getStoffpaket(drei.id)!.kopie_von, w.pid);
  assert.equal(w.repo.getTest(w.sp.getStoffpaket(drei.id)!.pruefung_id!)!.date, w.tag(9));
  // back to the first student: he has it already
  const zurueck = w.kopie.kopiereTestpaket(eins.id, w.a, w.teacher.id);
  assert.ok("id" in zurueck);
  assert.equal(zurueck.id, w.pid);
  assert.equal(zurueck.neu, false);
});

test("a test that is already entered for the second student on that day is used, not doubled", async () => {
  const w = await welt();
  const eigen = w.repo.addTest({ student_id: w.b, date: w.tag(4), subject: "Geografie", kind: "Test", topic: "", grade: null, points: null, max_points: null, notes: "", skill_ids: [], status: "geplant", teacher_id: w.teacher.id });
  const out = w.kopie.kopiereTestpaket(w.pid, w.b, w.teacher.id);
  assert.ok("id" in out);
  assert.equal(w.sp.getStoffpaket(out.id)!.pruefung_id, eigen);
  assert.equal(w.repo.listTests(w.b).length, 1);
  assert.equal(w.repo.getTest(eigen)!.topic, "Österreich", "the entered test gets its topic");
});

test("what cannot be copied says why", async () => {
  const w = await welt();
  const f = (x: unknown) => (x as { fehler?: string }).fehler ?? "";
  assert.match(f(w.kopie.kopiereTestpaket(w.pid, w.a, w.teacher.id, { datum: w.tag(4) })), /hat dieses Test-Paket schon/);
  assert.match(f(w.kopie.kopiereTestpaket(w.pid, 9999, w.teacher.id)), /für wen/);
  assert.match(f(w.kopie.kopiereTestpaket(w.pid, w.b, w.teacher.id, { datum: w.tag(-1) })), /Vergangenheit/);
  assert.match(f(w.kopie.kopiereTestpaket(w.pid, w.b, w.teacher.id, { datum: "morgen" })), /Tag wählen/);
  assert.match(f(w.kopie.kopiereTestpaket(9999, w.b, w.teacher.id)), /nicht fertig/);
  // the first student's test is over: without a date there is nothing to take
  w.db().prepare("UPDATE tests SET date = ? WHERE id = ?").run(w.tag(-2), w.sp.getStoffpaket(w.pid)!.pruefung_id);
  assert.match(f(w.kopie.kopiereTestpaket(w.pid, w.b, w.teacher.id)), /schon vorbei/);
  assert.equal((w.db().prepare("SELECT COUNT(*) AS n FROM stoffpakete WHERE student_id = ?").get(w.b) as { n: number }).n, 0);
});

test("who is offered: same Schulstufe first, a student who sits in a lesson right now before that; nobody who has it already", async () => {
  const w = await welt();
  const p = w.sp.getStoffpaket(w.pid)!;
  assert.deepEqual(w.kopie.kopieZiele(p).map((z) => `${z.name}:${z.gruppe}`), ["Mira Simfrau:stufe", "Sara Simfrau:andere"]);
  // „Test steht an“ at the second student offers the package, at the student of another Schulstufe not
  assert.deepEqual(w.kopie.kopieAngebote(w.repo.getStudent(w.b)!).map((x) => `${x.vonName}:${x.fach}:${x.thema}:${x.datum}`), [`Nora Testfrau:Geografie:Österreich:${w.tag(4)}`]);
  assert.deepEqual(w.kopie.kopieAngebote(w.repo.getStudent(w.c)!), []);
  assert.deepEqual(w.kopie.kopieAngebote(w.repo.getStudent(w.a)!), [], "not his own package");
  // both sit in a lesson now: the other Schulstufe is offered too, and first
  const { startUnit } = await import("./units");
  startUnit(w.teacher.id, w.a);
  startUnit(w.teacher.id, w.c);
  assert.deepEqual(w.kopie.kopieZiele(p).map((z) => `${z.name}:${z.gruppe}`), ["Sara Simfrau:jetzt", "Mira Simfrau:stufe"]);
  assert.equal(w.kopie.kopieAngebote(w.repo.getStudent(w.c)!).length, 1);
  // taken: no longer offered, in neither direction
  assert.ok("id" in w.kopie.kopiereTestpaket(w.pid, w.b, w.teacher.id));
  assert.deepEqual(w.kopie.kopieZiele(p).map((z) => z.name), ["Sara Simfrau"]);
  assert.deepEqual(w.kopie.kopieAngebote(w.repo.getStudent(w.b)!), []);
  // the copy was made while the third student sat in a lesson: it belongs to her unit
  const drei = w.kopie.kopiereTestpaket(w.pid, w.c, w.teacher.id);
  assert.ok("id" in drei);
  const { runningUnitForStudent } = await import("./units");
  assert.equal(w.sp.getStoffpaket(drei.id)!.unit_id, runningUnitForStudent(w.c)!.id);
});
