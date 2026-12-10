/**
 * Was die Simulationen vor dem Live-Schalten gefunden haben (niko, 10.12.2026: „vor dem live mach einige simulationen“), als
 * Tests festgehalten: Fächer ohne Lehrplan in der App (Geografie, Physik …), Rechnungen dort, ein verschobener Test, ein
 * verworfenes und ein zweites Test-Paket, zwei Tests eines Schülers. Kein Schlüssel, kein Aufruf nach außen; alle Namen erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { AIRequest } from "./ai/providers";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "testpaket-sim-"));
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
const rechnung = (thema: string) => {
  const k = ++nr;
  return basis({ category: "rechnung", format: "calc", prompt: `(${thema}) Ein Auto fährt ${k * 10} km in 2 Stunden. Wie schnell ist es in km/h?`, accepted_answers: [String(k * 5)], numeric: true, solution: `${k * 10} : 2 = ${k * 5}`, thema });
};

/** Eine leere App mit einem Schüler, der nachgestellten KI und einem Test-Paket auf Knopfdruck. */
async function welt(fach: string, themen: string[], o: { rechnen?: boolean; schulart?: string; grade?: number; klasse?: number } = {}) {
  const { resetForTests, db } = await import("./db");
  resetForTests();
  const router = await import("./ai/router");
  const repo = await import("./repo");
  const sp = await import("./stoffpaket");
  const { wienerDatum, tagAddieren } = await import("./planung/zeit");
  const gefragt: AIRequest[] = [];
  router.resetRouter();
  router.setTransport(async (req) => {
    gefragt.push(req);
    const text = (req.content as { type: string; text?: string }[]).filter((t) => t.type === "text").map((t) => t.text).join("\n");
    const auf = o.rechnen ? rechnung : frage;
    let parsed: unknown;
    if (req.fn === "aufgabenpruefung") {
      const n = Number(/Die (\d+) Aufgaben:/.exec(text)?.[1] ?? 0);
      parsed = { urteile: Array.from({ length: n }, (_, i) => ({ nr: i + 1, eigene_loesung: "", urteil: "stimmt", grund: "" })) };
    } else if (req.fn === "nachschub") {
      const zeilen = [...text.matchAll(/^\d+\. .*?: (\d+) Aufgaben, .*? Themen: (.*)\.$/gm)];
      parsed = { blaetter: zeilen.map((z) => ({ aufgaben: Array.from({ length: Number(z[1]) }, (_, i) => auf(z[2].split(", ")[i % z[2].split(", ").length])) })) };
    } else {
      // Fähigkeiten nur, wenn die Anfrage welche anbietet (Mathematik, Deutsch, Englisch)
      const ids = [...text.matchAll(/^- (\S+) \| /gm)].map((x) => x[1]).slice(0, 1);
      const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ ...auf(themen[i % themen.length]), skill_ids: ids }));
      parsed = {
        thema: themen[0], themen, skill_ids: ids, unsicher: [],
        lernzettel: { titel: "Lernzettel", einleitung: "Das Wichtigste.", abschnitte: themen.map((t) => ({ ueberschrift: t, text: `Erklärung zu ${t}.`, merke: "Merke.", beispiele: [] })), typische_fehler: [] },
        unterricht: null, uebungsblatt: mk(12), test: mk(6), vorbereitungstest: mk(6), spielkarten: [],
      };
    }
    return { parsed, refusal: false, model: req.model, usage: { input: 9_000, output: 5_000, cacheWrite: 0, cacheRead: 0, reasoning: 1_000 } };
  });
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({
    name: "Nora Testfrau", grade: o.grade ?? 7, klasse: o.klasse ?? 3, teacher_id: teacher.id, school: "", school_type: o.schulart ?? "Mittelschule", subjects: [fach],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  const heute = wienerDatum();
  const tag = (d: number) => tagAddieren(heute, d);
  const baue = async (e: { in: number; fach?: string; pruefungId?: number; uebernehmen?: boolean }) => {
    const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: e.fach ?? fach, anweisung: `Stoff: ${themen.join(", ")}`, materialIds: [], teile: [], keinName: false, test: { datum: tag(e.in), pruefungId: e.pruefungId } });
    assert.ok("id" in r, JSON.stringify(r));
    await sp.warteAuf(r.id);
    assert.equal(sp.getStoffpaket(r.id)!.status, "fertig", sp.getStoffpaket(r.id)!.fehler);
    if (e.uebernehmen !== false) assert.ok("ok" in sp.uebernimmStoffpaket(r.id, teacher.id));
    return r.id;
  };
  const P = (id: number) => sp.getStoffpaket(id)!;
  const loese = async (assignmentId: number, richtig: (i: number) => boolean = () => true) => {
    const { submitAnswer } = await import("./service");
    const a = repo.getAssignment(assignmentId)!;
    let i = 0;
    for (const t of repo.listTasks(a.worksheet_id)) {
      const ok = richtig(i++);
      const ans = t.type === "mc" ? String(ok ? t.answer.correct : ((t.answer.correct as number) + 1) % t.data.options!.length) : ok ? t.answer.accepted![0] : "99999";
      for (let v = 0; v < 4; v++) if ((await submitAnswer({ token: repo.getStudent(sid)!.access_token, assignmentId, taskId: t.id, answer: ans, timeMs: 20_000, hintsUsed: 0 })).final) break;
    }
  };
  return { db, repo, sp, teacher, sid, heute, tag, baue, P, loese, gefragt, aus: () => router.setTransport(null) };
}

test("a subject without a curriculum in the app (Geografie): the tasks stay without a skill, go to the tablet, are graded and count in the Ampel", async () => {
  const w = await welt("Geografie", ["Klima", "Bevölkerung"]);
  const { fachHatFaehigkeiten } = await import("./lehrplan");
  assert.equal(fachHatFaehigkeiten("Geografie"), false);
  assert.equal(fachHatFaehigkeiten("Mathematik"), true);
  const id = await w.baue({ in: 4 });
  const p = w.P(id);
  // before the fix every task fell away with „Bitte eine Fähigkeit zuordnen.“ and the package had no sheet at all
  assert.deepEqual(p.weggelassen.filter((x) => /Fähigkeit/.test(x)), []);
  const blaetter = w.sp.paketBlaetter(p);
  assert.deepEqual(blaetter.map((b) => `${b.rolle}:${b.thema}:${w.repo.listTasks(b.id).length}`), ["vorbereitung::6", "uebung:Klima:6", "uebung:Bevölkerung:6", "test::6"]);
  assert.ok(blaetter.every((b) => w.repo.listTasks(b.id).every((t) => t.skillId === null)), "nothing is invented: no skill of another subject");
  // „Kurzcheck senden“ uses the same release as every exercise
  const { releaseWorksheet, checkTask } = await import("./builder");
  const kurz = blaetter[0];
  const r = releaseWorksheet(kurz.id, w.sid);
  assert.equal(r.error, undefined);
  await w.loese(r.assignmentId!, (i) => i % 2 === 0);
  const { ampelVon } = await import("./testpaket");
  const a = ampelVon(p);
  assert.equal(a.bearbeitet, 6);
  assert.deepEqual(a.themen.map((t) => [t.thema, t.gezaehlt]), [["Klima", 3], ["Bevölkerung", 3]]);
  // the rule itself did not get softer: a task without a skill is still incomplete where the subject has skills
  const t = w.repo.listTasks(kurz.id)[0];
  assert.equal(checkTask(t), "Bitte eine Fähigkeit zuordnen.");
  assert.equal(checkTask(t, { ohneFaehigkeit: true }), null);
  w.aus();
});

test("in Mathematik nothing changes: a task whose skill is not in the list is still left out", async () => {
  const w = await welt("Mathematik", ["Brüche", "Gleichungen"]);
  const router = await import("./ai/router");
  // the same answer as always, but without any skill id
  router.setTransport(async (req) => {
    const text = (req.content as { type: string; text?: string }[]).filter((t) => t.type === "text").map((t) => t.text).join("\n");
    const parsed =
      req.fn === "aufgabenpruefung"
        ? { urteile: Array.from({ length: Number(/Die (\d+) Aufgaben:/.exec(text)?.[1] ?? 0) }, (_, i) => ({ nr: i + 1, eigene_loesung: "", urteil: "stimmt", grund: "" })) }
        : { thema: "Brüche", themen: ["Brüche"], skill_ids: [], unsicher: [], lernzettel: { titel: "L", einleitung: "", abschnitte: [], typische_fehler: [] }, unterricht: null, uebungsblatt: [frage("Brüche"), frage("Brüche")], test: [], vorbereitungstest: [], spielkarten: [] };
    return { parsed, refusal: false, model: req.model, usage: { input: 1, output: 1, cacheWrite: 0, cacheRead: 0, reasoning: 0 } };
  });
  const r = w.sp.starteStoffpaket({ studentId: w.sid, teacherId: w.teacher.id, fach: "Mathematik", anweisung: "Brüche", materialIds: [], teile: [], keinName: false, test: { datum: w.tag(3) } });
  assert.ok("id" in r);
  await w.sp.warteAuf(r.id);
  const p = w.P(r.id);
  assert.equal(w.sp.paketBlaetter(p).length, 0);
  assert.equal(p.weggelassen.filter((x) => /Bitte eine Fähigkeit zuordnen/.test(x)).length, 2);
  w.aus();
});

test("calculations outside Mathematik: Physik has a task type for them, and such a sheet is a pen sheet on the tablet", async () => {
  const w = await welt("Physik", ["Geschwindigkeit", "Kräfte"], { rechnen: true, schulart: "AHS" });
  const { categoriesFor } = await import("./curriculum");
  assert.ok(categoriesFor("Physik").some((c) => c.key === "rechnung" && c.formats.includes("calc")), "without it every calculation was „unbekannter Aufgabentyp“");
  assert.ok(categoriesFor("Geografie").some((c) => c.key === "rechnung"));
  const id = await w.baue({ in: 3 });
  const p = w.P(id);
  assert.deepEqual(p.weggelassen.filter((x) => !/^Spielkarten/.test(x)), [], "no task is left out");
  const ue = w.sp.paketBlaetter(p).find((b) => b.rolle === "uebung")!;
  assert.ok(w.repo.listTasks(ue.id).every((t) => t.type === "calc" && t.skillId === null));
  const { rechenBlatt } = await import("./heft");
  assert.equal(rechenBlatt(ue.id), true);
  w.aus();
});

test("the test was moved: only the date changes, package and answers stay; home sheets for days that are now after the test go, solved ones stay", async () => {
  const w = await welt("Geografie", ["Klima", "Bevölkerung"]);
  const ns = await import("./testpaket-nachschub");
  const { fahrplanVon } = await import("./testplan");
  const id = await w.baue({ in: 7 });
  assert.ok("ok" in ns.starteNachschub(id, { art: "tage" }, w.teacher.id));
  await ns.warteAufNachschub(id);
  assert.deepEqual(ns.gibMit(id), { anzahl: 6 });
  const tage = () => w.sp.paketBlaetter(w.P(id)).filter((b) => b.rolle === "tag").map((b) => b.datum);
  assert.deepEqual(tage(), [1, 2, 3, 4, 5, 6].map(w.tag));
  // the sheet for day 5 is already solved
  const hu5 = w.repo.listHomework(w.sid).find((h) => h.due_date === w.tag(5))!;
  await w.loese(hu5.assignment_id!);

  assert.match((w.sp.verschiebeTest(id, "") as { fehler: string }).fehler, /neue Datum/);
  assert.match((w.sp.verschiebeTest(id, w.tag(-1)) as { fehler: string }).fehler, /Vergangenheit/);
  assert.match((w.sp.verschiebeTest(id, w.tag(400)) as { fehler: string }).fehler, /mehr als ein Jahr/);
  // three days earlier: the sheets for day 3, 4 and 6 go (day 5 is solved and stays), nothing is built again
  const fragen = w.gefragt.length;
  assert.deepEqual(w.sp.verschiebeTest(id, w.tag(3)), { ok: true, datum: w.tag(3), weg: 3 });
  assert.equal(w.gefragt.length, fragen);
  assert.deepEqual(tage(), [w.tag(1), w.tag(2), w.tag(5)]);
  assert.deepEqual(w.repo.listHomework(w.sid).map((h) => h.due_date).sort(), [w.tag(1), w.tag(2), w.tag(5)]);
  const f = fahrplanVon(w.P(id))!;
  assert.equal(f.pruefung.date, w.tag(3));
  assert.equal(f.tage.text, "in 3 Tagen");
  assert.equal(f.ampel.bearbeitet, w.repo.listTasks(w.repo.getAssignment(hu5.assignment_id!)!.worksheet_id).length, "the answers are still there");
  assert.deepEqual(w.sp.verschiebeTest(id, w.tag(3)), { ok: true, datum: w.tag(3), weg: 0 }, "the same date again changes nothing");
  // moved far back: sheets come for the next six days only, and the sentence says so instead of „for all days“
  assert.deepEqual(w.sp.verschiebeTest(id, w.tag(12)), { ok: true, datum: w.tag(12), weg: 0 });
  assert.equal(ns.spaeterMehr(w.tag(12), w.heute), true);
  assert.equal(ns.spaeterMehr(w.tag(7), w.heute), false);
  assert.ok("ok" in ns.starteNachschub(id, { art: "tage" }, w.teacher.id));
  await ns.warteAufNachschub(id);
  assert.deepEqual(tage(), [1, 2, 3, 4, 5, 6].map(w.tag));
  assert.match((ns.starteNachschub(id, { art: "tage" }, w.teacher.id) as { fehler: string }).fehler, /Für die nächsten 6 Tage gibt es schon Übungsblätter/);
  w.aus();
});

test("a discarded Test-Paket leaves no unsolved homework behind; a second package for the same test takes over without two sheets per day", async () => {
  const w = await welt("Geografie", ["Klima", "Bevölkerung"]);
  const ns = await import("./testpaket-nachschub");
  const tp = await import("./testpaket");
  const { fahrplanFuerEinheit, testsInSicht } = await import("./testplan");
  const a = await w.baue({ in: 4 });
  const pruefung = w.P(a).pruefung_id!;
  ns.starteNachschub(a, { art: "tage" }, w.teacher.id);
  await ns.warteAufNachschub(a);
  assert.deepEqual(ns.gibMit(a), { anzahl: 3 });
  await w.loese(w.repo.listHomework(w.sid).find((h) => h.due_date === w.tag(1))!.assignment_id!);

  // a second package is built for the same test but not taken over yet: Heute, the exam and the lesson keep showing the one in use
  const b = await w.baue({ in: 4, pruefungId: pruefung, uebernehmen: false });
  assert.equal(w.P(b).pruefung_id, pruefung);
  assert.equal(tp.testpaketZu(pruefung)!.id, a);
  assert.equal(testsInSicht(w.teacher.id)[0].paket!.id, a);
  assert.ok(testsInSicht(w.teacher.id)[0].ampel, "the Ampel does not vanish from Heute while a second package waits");
  assert.equal(fahrplanFuerEinheit(w.sid, "Geografie").fahrplan!.paket.id, a);
  // taken over: it is the one in use now; the old package's unsolved home sheets go, the solved one stays
  assert.ok("ok" in w.sp.uebernimmStoffpaket(b, w.teacher.id));
  assert.equal(fahrplanFuerEinheit(w.sid, "Geografie").fahrplan!.paket.id, b);
  assert.deepEqual(w.repo.listHomework(w.sid).map((h) => h.due_date), [w.tag(1)]);

  // discarding: the same for its own sheets
  ns.starteNachschub(b, { art: "tage" }, w.teacher.id);
  await ns.warteAufNachschub(b);
  assert.deepEqual(ns.gibMit(b), { anzahl: 3 });
  assert.equal(w.repo.listHomework(w.sid).length, 4);
  assert.equal(w.sp.verwirfStoffpaket(b), true);
  assert.deepEqual(w.repo.listHomework(w.sid).map((h) => h.due_date), [w.tag(1)]);
  assert.equal(fahrplanFuerEinheit(w.sid, "Geografie").fahrplan!.paket.id, a, "the first package is in use again");
  w.aus();
});

test("two tests of one student: a lesson shows the test of its own subject, the other one in a line below", async () => {
  const w = await welt("Mathematik", ["Brüche", "Gleichungen"], { grade: 6, klasse: 2 });
  const { fahrplanFuerEinheit } = await import("./testplan");
  const mathe = await w.baue({ in: 5 });
  const englisch = await w.baue({ in: 2, fach: "Englisch" });
  const m = fahrplanFuerEinheit(w.sid, "Mathematik");
  assert.equal(m.fahrplan!.paket.id, mathe, "not the vocabulary test of the day after tomorrow");
  assert.deepEqual(m.andere.map((f) => f.paket.id), [englisch]);
  assert.equal(fahrplanFuerEinheit(w.sid, "Englisch").fahrplan!.paket.id, englisch);
  // a lesson in a third subject, or one without a subject: the nearest test
  assert.equal(fahrplanFuerEinheit(w.sid, "Deutsch").fahrplan!.paket.id, englisch);
  assert.equal(fahrplanFuerEinheit(w.sid, null).fahrplan!.paket.id, englisch);
  assert.deepEqual(fahrplanFuerEinheit(w.sid, null, new Date(Date.now() + 30 * 86_400_000)), { fahrplan: null, andere: [] });
  w.aus();
});

test("a lesson that only practised for a Geografie test is documented as Geografie with its topics, not as the subject of the timetable", async () => {
  // found in the click-through with the real KI: the documentation said „Mathematik“ and „arbeitete in dieser Einheit an .“
  const w = await welt("Geografie", ["Klima", "Bevölkerung"]);
  w.db().prepare("UPDATE students SET subjects = ? WHERE id = ?").run(JSON.stringify(["Mathematik"]), w.sid);
  const units = await import("./units");
  const learning = await import("./learning");
  const { unit } = units.startUnit(w.teacher.id, w.sid, { subject: "Mathematik" });
  const id = await w.baue({ in: 4 });
  const { releaseWorksheet } = await import("./builder");
  const r = releaseWorksheet(w.sp.paketBlaetter(w.P(id))[0].id, w.sid);
  assert.equal(w.repo.getAssignment(r.assignmentId!)!.unit_id, unit.id);
  await w.loese(r.assignmentId!, (i) => i % 2 === 0);
  const lesson = w.repo.getLesson(learning.endUnit(unit.id, { byTeacherId: w.teacher.id })!)!;
  assert.equal(lesson.subject, "Geografie");
  assert.equal(units.getUnit(unit.id)!.subject, "Geografie");
  assert.equal(lesson.topic, "Klima, Bevölkerung");
  assert.match(lesson.summary, /arbeitete in dieser Einheit an Klima und Bevölkerung\./);
  w.aus();
});

test("Physik: a calculation the KI sends as „rechenweg“ stays a calculation task instead of falling away; Mathematik is as strict as before", async () => {
  // found with the real KI: 11 of 34 tasks of a Physik Test-Paket fell away („rechenweg passt nicht zum Typ rechnung“), the Probetest kept 2 of 8
  const { aiTaskToDraft, formatGrenzen } = await import("./ai/features");
  const { categoriesFor } = await import("./curriculum");
  const { kiKategorien } = await import("./ai/lernpaket");
  const { stoffpaketText } = await import("./ai/stoffpaket");
  const { checkAnswer } = await import("./tasks");
  const ki = (o: Record<string, unknown>) => basis({ category: "rechnung", format: "rechenweg", prompt: "Ein Zug fährt 180 km in 2 Stunden. Berechne die Geschwindigkeit. Schreib den Rechenweg Zeile für Zeile.", solution: "v = s : t = 90 km/h", solution_steps: ["v = 180 : 2", "v = 90"], ...o }) as never;
  const physik = { skills: [], categories: kiKategorien("Physik"), subject: "Physik", wortarten: null };
  const rechnung = categoriesFor("Physik").find((c) => c.key === "rechnung")!;
  const gruende: string[] = [];
  const d = aiTaskToDraft(ki({ accepted_answers: ["90 km/h"], result_unit: "km/h" }), physik, Math.random, rechnung, (r) => gruende.push(r))!;
  assert.deepEqual(gruende, []);
  assert.equal(d.type, "calc");
  assert.deepEqual(d.answer.accepted, ["90"]);
  assert.match(d.prompt, /Ergebnis in km\/h, nur die Zahl\./);
  assert.equal(checkAnswer(d, "90").correct, true);
  assert.equal(checkAnswer(d, "45").correct, false);
  // the result only as the last line of the working, a unit only inside the result, an equation to start from
  assert.deepEqual(aiTaskToDraft(ki({ accepted_answers: null }), physik, Math.random, rechnung)!.answer.accepted, ["90"]);
  assert.match(aiTaskToDraft(ki({ accepted_answers: ["2,5 g/cm³"] }), physik, Math.random, rechnung)!.prompt, /Ergebnis in g\/cm³, nur die Zahl\./);
  assert.match(aiTaskToDraft(ki({ accepted_answers: ["4"], math_start: "3 · x = 12", prompt: "Löse die Gleichung." }), physik, Math.random, rechnung)!.prompt, /Löse die Gleichung\.\n3 · x = 12/);
  // two results or parts are no single number: such a task still falls away, with its reason
  const warum: string[] = [];
  assert.equal(aiTaskToDraft(ki({ accepted_answers: ["2; 3"] }), physik, Math.random, rechnung, (r) => warum.push(r)), null);
  assert.equal(aiTaskToDraft(ki({ format: "sachaufgabe", accepted_answers: ["90"] }), physik, Math.random, rechnung, (r) => warum.push(r)), null);
  assert.deepEqual(warum, ["rechenweg passt nicht zum Typ rechnung", "sachaufgabe passt nicht zum Typ rechnung"]);
  // the request says so beforehand, in every subject without these two formats
  assert.match(formatGrenzen(kiKategorien("Physik")), /rechenweg und sachaufgabe nicht/);
  assert.equal(formatGrenzen(kiKategorien("Mathematik")), "");
  const anfrage = stoffpaketText({ fach: "Physik", stufe: "3. Klasse AHS", anweisung: "Geschwindigkeit", schueler: "", fehlermuster: [], pruefung: "", faehigkeiten: [], teile: ["uebung"], dateien: 0 });
  assert.match(anfrage, /In diesem Fach gibt es die Formate rechenweg und sachaufgabe nicht/);
  // Mathematik has real Rechenweg tasks: there a rechenweg under „Textaufgabe“ is not turned into something else
  const mathe = { skills: [{ id: "mathe.gleichungen.linear", name: "x", area: "y", difficulty: "mittel" as const }], categories: kiKategorien("Mathematik"), subject: "Mathematik", wortarten: null };
  const textaufgabe = categoriesFor("Mathematik").find((c) => c.key === "textaufgabe")!;
  assert.equal(aiTaskToDraft(ki({ category: "textaufgabe", accepted_answers: ["90"] }), mathe, Math.random, textaufgabe), null);
});

test("a calculation answered with its unit („20 km/h“ for 20) is right; a wrong number, two numbers or a gap text are as before", async () => {
  // found with the real KI: in the Kurzcheck (one try) „20 km/h“ counted as wrong and the topic stood as not known
  const { checkAnswer, zahlVorEinheit } = await import("./tasks");
  const calc = (accepted: string[]) => ({ type: "calc" as const, data: {}, answer: { accepted, mode: "value" as const }, errorMap: [], prompt: "Berechne v in km/h." });
  for (const g of ["20", "20 km/h", "20km/h", "20,0 km/h", "20 Kilometer"]) assert.equal(checkAnswer(calc(["20"]), g).correct, true, g);
  assert.equal(checkAnswer(calc(["4"]), "4 g/cm^3").correct, true);
  assert.equal(checkAnswer(calc(["12,8"]), "12,8 °C").correct, true);
  assert.equal(checkAnswer(calc(["70"]), "70N").correct, true);
  assert.equal(checkAnswer(calc(["1,5"]), "1 1/2").correct, true, "a mixed number is still a number");
  for (const g of ["21 km/h", "km/h", "20 30", "20 + 1", "20 km pro Stunde ungefähr", "2 0 km/h"]) assert.equal(checkAnswer(calc(["20"]), g).correct, false, g);
  assert.equal(zahlVorEinheit("3/4 kg"), "3/4");
  assert.equal(zahlVorEinheit("20"), null);
  // only calculations: a short text answer or a gap keeps its exact check
  assert.equal(checkAnswer({ type: "grammar", data: {}, answer: { accepted: ["20"], mode: "text" }, errorMap: [] }, "20 km/h").correct, false);
});
