/**
 * Der Test-Fahrplan (lib/testplan.ts, lib/testpaket-nachschub.ts): Einheiten bis zum Test aus dem Stundenplan, der Plan je
 * Einheit, der nächste Schritt, mündlich Geübtes, neue Aufgaben zu einem Thema und die Übungsblätter für zu Hause, die als
 * Hausübung mitgehen und in der Ampel zählen. Kein Aufruf nach außen: der Transport wird ersetzt. Alle Namen sind erfunden.
 *
 * Die Uhr der Tests steht fest: „jetzt“ ist der Montag der nächsten Woche um 12:00 UTC, der Test am Mittwoch der Woche darauf.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { AIRequest } from "./ai/providers";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "testplan-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER"]) delete process.env[k];

const KUE = "mathe.brueche.kuerzen";
const THEMEN = ["Kürzen", "Erweitern", "Vergleichen"];
const aufgabe = (o: Record<string, unknown>) => ({
  category: "rechnung", format: "calc", skill_ids: [KUE], topic: "Brüche", difficulty: "mittel", passage: null, options: null, correct_option: null,
  accepted_answers: null, numeric: true, blanks: null, sample_answer: null, steps: null, case_sensitive: null, faulty_text: null, corrected_text: null,
  text_errors: null, answer_lines: null, math_start: null, variable: null, result_unit: null, result_form: null, round_to: null, parts: null,
  criteria: ["vollständig gekürzt"], solution: "", solution_steps: [], estimated_time_sec: 60, hints: ["Suche den größten gemeinsamen Teiler."], common_errors: [], ...o,
});
/** n verschiedene Aufgaben ab der Zahl `ab` (2k/3k gekürzt ist 2/3), reihum den Themen zugeteilt oder alle zu einem. */
const aufgaben = (n: number, ab: number, thema?: string) =>
  Array.from({ length: n }, (_, i) => {
    const k = ab + i;
    return aufgabe({ prompt: `Kürze ${2 * k}/${3 * k} so weit wie möglich.`, accepted_answers: ["2/3"], solution: `${2 * k}/${3 * k} = 2/3`, thema: thema ?? THEMEN[i % THEMEN.length] });
  });
const PAKET = () => ({
  thema: "Brüche",
  themen: THEMEN,
  skill_ids: [KUE],
  unsicher: [],
  lernzettel: { titel: "Brüche", einleitung: "Brüche sind Teile eines Ganzen.", abschnitte: [{ ueberschrift: "Kürzen", text: "Zähler und Nenner durch dieselbe Zahl teilen.", merke: "Der Wert bleibt gleich.", beispiele: [{ aufgabe: "Kürze 6/9.", loesung: "2/3" }] }], typische_fehler: ["Nur den Zähler teilen."] },
  unterricht: null,
  uebungsblatt: aufgaben(9, 2),
  test: aufgaben(6, 20),
  vorbereitungstest: aufgaben(6, 40),
  spielkarten: [],
});
const text = (req: AIRequest) => (req.content as { type: string; text?: string }[]).find((t) => t.type === "text")!.text!;
const URTEILE = (req: AIRequest, falsch: number[] = []) => {
  const n = Number(/Die (\d+) Aufgaben:/.exec(text(req))![1]);
  return { urteile: Array.from({ length: n }, (_, i) => ({ nr: i + 1, eigene_loesung: "2/3", urteil: falsch.includes(i + 1) ? "falsch" : "stimmt", grund: falsch.includes(i + 1) ? "Das Ergebnis ist 3/4." : "" })) };
};

async function mitKi(antwort: (req: AIRequest) => unknown) {
  const router = await import("./ai/router");
  const gefragt: AIRequest[] = [];
  router.resetRouter();
  router.setTransport(async (req) => {
    gefragt.push(req);
    const parsed = antwort(req);
    if (parsed instanceof Error) throw parsed;
    return { parsed, refusal: parsed === null, model: req.model, usage: { input: 8_000, output: 4_000, cacheWrite: 0, cacheRead: 0, reasoning: 1_000 } };
  });
  return { gefragt, aus: () => router.setTransport(null) };
}

/** Ein Schüler mit einem übernommenen Test-Paket; `now` ist der Montag der nächsten Woche, der Test am Mittwoch danach (M+9). */
async function setup() {
  const { resetForTests, db } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const zeit = await import("./planung/zeit");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({
    name: "Lena Testfrau", grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Mathematik"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  const montag = zeit.wochenstartVon(zeit.tagAddieren(zeit.wienerDatum(), 7));
  const tag = (plus: number) => zeit.tagAddieren(montag, plus);
  const um = (plus: number, uhr = "12:00") => new Date(`${tag(plus)}T${uhr}:00Z`);
  const sp = await import("./stoffpaket");
  const ki = await mitKi((req) => (req.fn === "aufgabenpruefung" ? URTEILE(req) : PAKET()));
  const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "Brüche", materialIds: [], teile: [], keinName: false, test: { datum: tag(9), art: "Schularbeit" } });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  ki.aus();
  assert.ok("ok" in sp.uebernimmStoffpaket(r.id, teacher.id));
  const paket = () => sp.getStoffpaket(r.id)!;
  // Antworten mit einer Uhr, die mitläuft (in der Vergangenheit, damit spätere echte Zeitstempel neuer sind)
  let uhr = Date.now() - 5 * 86_400_000;
  const antworte = (zuweisung: number, taskId: number, richtig: boolean) => {
    uhr += 60_000;
    repo.recordAttempt({ assignment_id: zuweisung, task_id: taskId, student_id: sid, skill_id: KUE, attempt_no: 1, answer: richtig ? "2/3" : "1/3", correct: richtig ? 1 : 0, final: 1, time_ms: 20_000, hints_used: 0, solution_viewed: 0, error_label: null, feedback: "", created_at: new Date(uhr).toISOString().slice(0, 19).replace("T", " ") });
  };
  /** Ein ganzes Blatt beantworten: `richtig` sagt je Aufgabe (Index), ob sie stimmt. */
  const mache = (worksheetId: number, richtig: (i: number, thema: string) => boolean) => {
    const a = repo.assignWorksheet(worksheetId, sid);
    repo.listTasks(worksheetId).forEach((t, i) => antworte(a, t.id, richtig(i, t.data.thema ?? "")));
    return a;
  };
  const blatt = (rolle: string, thema = "") => sp.paketBlaetter(paket()).find((b) => b.rolle === rolle && b.thema === thema)!;
  /** die Uhr der Antworten, eine halbe Minute nach der letzten */
  const jetzt = () => new Date(uhr + 30_000);
  return { repo, db, zeit, teacher, sid, tag, um, sp, paket, antworte, mache, blatt, jetzt };
}

test("lessons until the test come from the timetable: published weeks, the usual days for a week not published yet, planned lessons; the test day does not count", async () => {
  const { sid, teacher, tag, um, db, zeit } = await setup();
  const plan = await import("./planung/repo");
  const { einheitenBisTest, einheitenWarnung } = await import("./testplan");
  const platz = (datum: string, start: number) => {
    const r = plan.legePlatzAn({ week_start: zeit.wochenstartVon(datum), weekday: zeit.wochentagVon(datum), start_min: start, geplante_dauer: 100, teacher_id: teacher.id, student_id: sid, status: "veroeffentlicht" });
    assert.ok(r.ok, JSON.stringify(r));
  };
  // nothing planned at all: no lesson, and that is a warning when topics are open
  assert.deepEqual(einheitenBisTest(sid, tag(9), um(0)), []);
  assert.equal(einheitenWarnung([], 3, 9)!.stufe, "rot");
  assert.match(einheitenWarnung([], 3, 9)!.text, /keine Einheit mehr geplant, und 3 Themen sind noch nicht sicher/);
  assert.equal(einheitenWarnung([], 0, 9)!.stufe, "gelb");

  // this week is published: Monday 15:00 and Thursday. The week after is not: the same days are assumed there
  platz(tag(0), 900);
  platz(tag(3), 900);
  let e = einheitenBisTest(sid, tag(9), um(0));
  assert.deepEqual(e.map((x) => [x.datum, x.sicher, x.heute]), [[tag(0), true, true], [tag(3), true, false], [tag(7), false, false]], "Thursday of the second week is after the test");
  // Monday evening: today's lesson is over
  assert.deepEqual(einheitenBisTest(sid, tag(9), um(0, "20:00")).map((x) => x.datum), [tag(3), tag(7)]);
  // a lesson planned by hand on the day before the test counts, one on the test day does not
  const stunde = (datum: string) => db().prepare("INSERT INTO lessons (student_id, teacher_id, kind, starts_at, duration_min, subject, topic, status) VALUES (?, ?, 'stunde', ?, 100, 'Mathematik', '', 'geplant')").run(sid, teacher.id, `${datum}T16:00`);
  stunde(tag(8));
  stunde(tag(9));
  e = einheitenBisTest(sid, tag(9), um(0));
  assert.deepEqual(e.map((x) => [x.datum, x.sicher]), [[tag(0), true], [tag(3), true], [tag(7), false], [tag(8), true]]);
  // the test is today or over: nothing
  assert.deepEqual(einheitenBisTest(sid, tag(0), um(0)), []);
  // one lesson left and much open: a warning; two lessons: none
  assert.match(einheitenWarnung(e.slice(0, 1), 3, 2)!.text, /nur die Einheit von heute, und 3 Themen/);
  assert.equal(einheitenWarnung(e.slice(0, 2), 3, 5), null);
  assert.equal(einheitenWarnung(e.slice(0, 1), 1, 2), null);
});

test("the plan spreads the weak topics over the lessons, weakest first; the last lesson belongs to the Probetest", async () => {
  const { planBisTest } = await import("./testplan");
  const thema = (t: string, farbe: string, richtig: number, gezaehlt: number) => ({ thema: t, farbe, richtig, gezaehlt, aufgaben: 6, bearbeitet: gezaehlt, ms: 0, hilfen: 0, weissNicht: 0, zuletzt: null, muendlich: false, ausAntworten: farbe });
  const ampel = { themen: [thema("A", "sicher", 2, 2), thema("B", "wackelt", 1, 2), thema("C", "fehlt", 0, 2), thema("D", "offen", 0, 0), thema("E", "fehlt", 1, 3)], aufgaben: 30, bearbeitet: 9, blaetter: {} } as never;
  const e = (datum: string, heute = false) => ({ datum, start_min: 900, sicher: true, heute });
  // three lessons: two to practise (C, E first: they are missing), the last for the Probetest
  const plan = planBisTest(ampel, [e("2026-12-14", true), e("2026-12-16"), e("2026-12-18")], { probetestOffen: true, kurzcheckOffen: false });
  assert.deepEqual(plan.map((p) => [p.label, p.themen, p.probetest]), [["Heute", ["C", "E"], false], ["Mi 16.12.", ["B", "D"], false], ["Fr 18.12.", [], true]]);
  assert.equal(plan[2].text, "Probetest, danach die Lücken daraus");
  // one lesson: everything goes into it
  const eine = planBisTest(ampel, [e("2026-12-14", true)], { probetestOffen: true, kurzcheckOffen: true });
  assert.equal(eine[0].text, "Kurzcheck · „C“, „E“, „B“, „D“ · am Ende der Probetest");
  assert.deepEqual(planBisTest(ampel, [], { probetestOffen: true, kurzcheckOffen: true }), []);
});

test("the next step: Kurzcheck first, then the weakest topic with its own sheet, new tasks when its sheet is used up, the Probetest at the end", async () => {
  const { sid, tag, um, paket, mache, blatt, repo, antworte, jetzt } = await setup();
  const { fahrplanVon, schrittVon, aktiveFahrplaene } = await import("./testplan");
  const tp = await import("./testpaket");
  let f = fahrplanVon(paket(), um(0))!;
  assert.equal(f.pruefung.date, tag(9));
  assert.equal(f.tage.text, "in 9 Tagen");
  assert.deepEqual([f.schritt.art, "blattId" in f.schritt && f.schritt.blattId], ["kurzcheck", blatt("vorbereitung").id]);
  assert.deepEqual(aktiveFahrplaene(sid, um(0)).map((x) => x.paket.id), [paket().id]);
  assert.deepEqual(aktiveFahrplaene(sid, um(10)), [], "after the test the plan is gone from the lesson");

  // the Kurzcheck is on the tablet and half done: wait for it
  const kurz = repo.assignWorksheet(blatt("vorbereitung").id, sid);
  const k = repo.listTasks(blatt("vorbereitung").id);
  k.slice(0, 3).forEach((t) => antworte(kurz, t.id, t.data.thema === "Kürzen"));
  let s = schrittVon(paket(), { name: "Lena" });
  assert.equal(s.art, "laeuft");
  assert.match(s.text, /Lena arbeitet an „Kurzcheck“: 3 von 6 beantwortet/);
  // done: Kürzen 2 of 2, Erweitern 0 of 2, Vergleichen 1 of 2
  k.slice(3).forEach((t, i) => antworte(kurz, t.id, t.data.thema === "Kürzen" || (t.data.thema === "Vergleichen" && i === 2)));
  // Kürzen is right twice, but two questions are too few for sicher
  assert.deepEqual(tp.ampelVon(paket()).themen.map((t) => t.farbe), ["wackelt", "fehlt", "wackelt"]);
  s = schrittVon(paket());
  assert.deepEqual([s.art, "thema" in s && s.thema, "blattId" in s && s.blattId], ["thema", "Erweitern", blatt("uebung", "Erweitern").id]);
  assert.match(s.text, /Als Nächstes „Erweitern“ \(fehlt, 0 von 2 richtig\)\. Erst kurz am Lernzettel erklären/);
  assert.equal("knopf" in s && s.knopf, "Übungen dazu senden");

  // its sheet is done and it still does not sit: new tasks are the step (the sheet is not offered twice)
  mache(blatt("uebung", "Erweitern").id, (i) => i === 0);
  s = schrittVon(paket());
  assert.deepEqual([s.art, "thema" in s && s.thema], ["nachschub", "Erweitern"]);
  assert.match(s.text, /alle Übungen dazu sind gemacht/);

  // the teacher practised it orally and taps „sicher“: the next weakest topic is on
  assert.equal(tp.schaetzeEin(paket().id, "Erweitern", "sicher", { now: jetzt() }), true);
  assert.equal(tp.schaetzeEin(paket().id, "Geometrie", "sicher"), false, "only topics of this package");
  assert.equal(tp.schaetzeEin(paket().id, "Erweitern", "offen"), false);
  let a = tp.ampelVon(paket());
  assert.deepEqual([a.themen[1].farbe, a.themen[1].muendlich, a.themen[1].ausAntworten], ["sicher", true, "fehlt"]);
  s = schrittVon(paket());
  assert.deepEqual([s.art, "thema" in s && s.thema], ["thema", "Vergleichen"]);
  // in the last lesson before the test the Probetest does not wait for „alles sicher“, only for nothing missing
  s = schrittVon(paket(), { letzteEinheit: true });
  assert.deepEqual([s.art, "blattId" in s && s.blattId], ["probetest", blatt("test").id]);

  // Vergleichen practised with one slip: with the Kurzcheck that is 3 of 5, still wackelt, and its sheet is used up
  mache(blatt("uebung", "Vergleichen").id, (i) => i !== 0);
  a = tp.ampelVon(paket());
  assert.deepEqual([a.themen[2].farbe, a.themen[2].richtig, a.themen[2].gezaehlt], ["wackelt", 3, 5]);
  s = schrittVon(paket());
  assert.deepEqual([s.art, "thema" in s && s.thema], ["nachschub", "Vergleichen"]);
  // talked through and tapped: Vergleichen is sicher. Kürzen has only its two right answers of the Kurzcheck: that is too
  // little for sicher, so its Übungen come before the Probetest (niko 10.12.2026: the Probetest came right after a perfect Kurzcheck)
  tp.schaetzeEin(paket().id, "Vergleichen", "sicher", { now: jetzt() });
  s = schrittVon(paket());
  assert.deepEqual([s.art, "thema" in s && s.thema, "blattId" in s && s.blattId], ["thema", "Kürzen", blatt("uebung", "Kürzen").id]);
  assert.match(s.text, /Als Nächstes „Kürzen“ \(wackelt, 2 von 2 richtig, noch zu wenige Aufgaben für sicher\)/);
  // asked orally and tapped as well: everything is sicher, the Probetest is next
  tp.schaetzeEin(paket().id, "Kürzen", "sicher", { now: jetzt() });
  s = schrittVon(paket());
  assert.equal(s.art, "probetest");
  mache(blatt("test").id, () => true);
  // new answers to a topic beat the oral rating: with the two right ones of the Probetest Erweitern is 3 of 6, wackelt;
  // Kürzen (4 of 4) and Vergleichen (5 of the last 6) are sicher from their answers now
  a = tp.ampelVon(paket());
  assert.deepEqual([a.themen[1].muendlich, a.themen[1].farbe, a.themen[1].richtig, a.themen[1].gezaehlt], [false, "wackelt", 3, 6]);
  assert.deepEqual(a.themen.map((t) => [t.muendlich, t.farbe, t.richtig, t.gezaehlt, t.probetest]), [[false, "sicher", 4, 4, { bearbeitet: 2, richtig: 2 }], [false, "wackelt", 3, 6, { bearbeitet: 2, richtig: 2 }], [false, "sicher", 5, 6, { bearbeitet: 2, richtig: 2 }]]);
  assert.deepEqual([schrittVon(paket()).art], ["nachschub"]);
  // talked through once more and tapped again: everything is sicher and the Probetest is done. The lesson goes on, so the step is
  // repetition: first a sheet nobody has done yet (Kürzen was rated orally, its sheet was never sent) …
  tp.schaetzeEin(paket().id, "Erweitern", "sicher", { now: jetzt() });
  f = fahrplanVon(paket(), um(0))!;
  assert.deepEqual([f.schritt.art, "thema" in f.schritt && f.schritt.thema, "blattId" in f.schritt && f.schritt.blattId, "wiederholen" in f.schritt && f.schritt.wiederholen], ["thema", "Kürzen", blatt("uebung", "Kürzen").id, true]);
  assert.match(f.schritt.text, /Alle Themen sind sicher und der Probetest ist gemacht \(6 von 6 richtig\)\. Zum Wiederholen: die Übungen zu „Kürzen“/);
  // … and when every sheet is done, new tasks for a topic (never „nothing to do“ while there is a lesson)
  mache(blatt("uebung", "Kürzen").id, () => true);
  s = schrittVon(paket());
  assert.deepEqual([s.art, "wiederholen" in s && s.wiederholen, "knopf" in s && s.knopf], ["nachschub", true, "Neue Aufgaben dazu"]);
  assert.match(s.text, /Zum Wiederholen: neue Aufgaben zu „(Kürzen|Erweitern|Vergleichen)“/);
  tp.nimmEinschaetzungZurueck(paket().id, "Erweitern");
});

test("new tasks for one topic: one request without photos and without the name, checked twice, a new sheet of that topic that counts in the Ampel", async () => {
  const { sid, teacher, um, paket, mache, blatt, sp, repo } = await setup();
  const ns = await import("./testpaket-nachschub");
  const tp = await import("./testpaket");
  const { schrittVon } = await import("./testplan");
  mache(blatt("vorbereitung").id, (_, thema) => thema === "Kürzen");
  mache(blatt("uebung", "Erweitern").id, () => false);
  assert.equal(schrittVon(paket()).art, "nachschub");

  // 6 asked for; the KI repeats one task the student already has (left out) and one fails the second check
  const ki = await mitKi((req) =>
    req.fn === "aufgabenpruefung" ? URTEILE(req, [2]) : { blaetter: [{ aufgaben: [...aufgaben(5, 60, "erweitern"), aufgabe({ prompt: "Kürze 4/6 so weit wie möglich.", accepted_answers: ["2/3"], solution: "2/3", thema: "Erweitern" })] }] },
  );
  assert.deepEqual(ns.starteNachschub(paket().id, { art: "thema", thema: "Geometrie" }, teacher.id, um(0)), { fehler: "Dieses Thema gehört nicht zu diesem Test-Paket." });
  assert.deepEqual(ns.starteNachschub(paket().id, { art: "thema", thema: "Erweitern" }, teacher.id, um(0)), { ok: true });
  assert.equal(ns.nachschubLaeuft(paket(), um(0).getTime()), true);
  // a second tap while it runs starts nothing
  assert.deepEqual(ns.starteNachschub(paket().id, { art: "thema", thema: "Erweitern" }, teacher.id, um(0)), { ok: true });
  await ns.warteAufNachschub(paket().id);
  ki.aus();
  assert.deepEqual(ki.gefragt.map((g) => g.fn), ["nachschub", "aufgabenpruefung"]);
  const anfrage = text(ki.gefragt[0]);
  assert.doesNotMatch(JSON.stringify(ki.gefragt), /Lena|Testfrau/);
  assert.equal((ki.gefragt[0].content as { type: string }[]).every((c) => c.type === "text"), true, "no photos go along");
  assert.match(anfrage, /Wofür: Schularbeit am /);
  assert.match(anfrage, /- Erweitern: fehlt, 0 von 5 richtig/);
  assert.match(anfrage, /- Kürzen: wackelt, 2 von 2 richtig/, "two right answers are too few for sicher");
  assert.match(anfrage, /Der Lernzettel zum Stoff:\nBrüche/);
  assert.match(anfrage, /\[Erweitern\] Kürze 6\/9 so weit wie möglich\. → 2\/3/);
  assert.match(anfrage, /1\. Neue Aufgaben zu Erweitern: 6 Aufgaben, zum Üben in der Einheit am Tablet/);

  const p = paket();
  assert.equal(p.nachschub!.status, "fertig");
  assert.equal(p.call_ids.length, 4, "the two new requests are part of the package's cost");
  const neu = sp.paketBlaetter(p).filter((b) => b.rolle === "uebung" && b.thema === "Erweitern" && b.nachschub);
  assert.equal(neu.length, 1);
  const tasks = repo.listTasks(neu[0].id);
  assert.equal(tasks.length, 4, "5 new ones, one rejected by the second check; the repeated task never arrives");
  assert.deepEqual([...new Set(tasks.map((t) => t.data.thema))], ["Erweitern"], "the topic in the package's spelling");
  assert.deepEqual(p.weggelassen.filter((w) => !w.startsWith("Spielkarten")), ["Neue Aufgaben zu Erweitern, Aufgabe 2: Die zweite Prüfung kam auf ein anderes Ergebnis: Das Ergebnis ist 3/4."]);
  assert.match(sp.blaetterVon(p).find((b) => b.id === neu[0].id)!.titel, /^Übungen: Erweitern \(neue Aufgaben\)$/);

  // the new sheet is the next step, and its answers count
  let s = schrittVon(paket());
  assert.deepEqual([s.art, "blattId" in s && s.blattId], ["thema", neu[0].id]);
  mache(neu[0].id, () => true);
  const stand = tp.ampelVon(paket()).themen.find((t) => t.thema === "Erweitern")!;
  assert.deepEqual([stand.aufgaben, stand.bearbeitet, stand.richtig, stand.gezaehlt, stand.farbe], [11, 9, 4, 6, "wackelt"]);
  // Erweitern wackelt now; Vergleichen is still missing and has an unused sheet: that comes first
  s = schrittVon(paket());
  assert.deepEqual([s.art, "thema" in s && s.thema], ["thema", "Vergleichen"]);

  // the KI fails: the package keeps what it has and says so
  const kaputt = await mitKi(() => new Error("Zeitüberschreitung"));
  assert.deepEqual(ns.starteNachschub(paket().id, { art: "thema", thema: "Erweitern" }, teacher.id, um(0)), { ok: true });
  await ns.warteAufNachschub(paket().id);
  kaputt.aus();
  assert.equal(paket().nachschub!.status, "fehler");
  assert.equal(sp.paketBlaetter(paket()).filter((b) => b.nachschub).length, 1);
  // discarding the package removes its sheets nobody got, also the ones that came later; sheets with answers stay
  ns2: {
    const ki2 = await mitKi((req) => (req.fn === "aufgabenpruefung" ? URTEILE(req) : { blaetter: [{ aufgaben: aufgaben(3, 80, "Kürzen") }] }));
    assert.deepEqual(ns.starteNachschub(paket().id, { art: "thema", thema: "Kürzen" }, teacher.id, um(0)), { ok: true });
    await ns.warteAufNachschub(paket().id);
    ki2.aus();
  }
  const unbenutzt = sp.paketBlaetter(paket()).filter((b) => b.nachschub && b.thema === "Kürzen").map((b) => b.id);
  assert.equal(unbenutzt.length, 1);
  assert.equal(sp.verwirfStoffpaket(paket().id), true);
  assert.equal(repo.getWorksheet(unbenutzt[0]), null);
  assert.ok(repo.getWorksheet(neu[0].id), "a sheet the student worked on is kept");
  assert.equal(sid > 0, true);
});

test("practice sheets for home: one per day until the test, weak topics in turn, the last a small Probetest; given as homework they count in the Ampel", async () => {
  const { sid, teacher, tag, um, paket, mache, blatt, sp, repo, zeit } = await setup();
  const ns = await import("./testpaket-nachschub");
  const tp = await import("./testpaket");
  // which days: from tomorrow to the day before the test, at most six; test tomorrow: one for today; test today: none
  assert.deepEqual(ns.tageBisZumTest(tag(9), tag(0)), [tag(1), tag(2), tag(3), tag(4), tag(5), tag(6)]);
  assert.deepEqual(ns.tageBisZumTest(tag(9), tag(6)), [tag(7), tag(8)]);
  assert.deepEqual(ns.tageBisZumTest(tag(9), tag(8)), [tag(8)]);
  assert.deepEqual(ns.tageBisZumTest(tag(9), tag(9)), []);

  mache(blatt("vorbereitung").id, (_, thema) => thema === "Kürzen");
  // Kürzen: right twice in the Kurzcheck (too few for sicher by itself) and asked orally, the teacher taps sicher
  assert.equal(tp.schaetzeEin(paket().id, "Kürzen", "sicher"), true);
  // Saturday before the test (M+5): sheets for Sunday, Monday, Tuesday; Tuesday is the day before the test
  const jetzt = um(5);
  const wunsch = ns.blaetterFuer(paket(), { art: "tage" }, { ampel: tp.ampelVon(paket()), testDatum: tag(9), heute: tag(5) });
  assert.deepEqual(wunsch.map((b) => [b.datum, b.art, b.themen, b.anzahl]), [
    [tag(6), "tag", ["Erweitern", "Vergleichen", "Kürzen"], 5],
    [tag(7), "tag", ["Vergleichen", "Erweitern", "Kürzen"], 5],
    [tag(8), "probe", THEMEN, 6],
  ]);
  let n = 100;
  const ki = await mitKi((req) => {
    if (req.fn === "aufgabenpruefung") return URTEILE(req);
    // the third sheet comes back empty: the others are still made
    return { blaetter: [{ aufgaben: aufgaben(5, (n += 10)) }, { aufgaben: aufgaben(5, (n += 10)) }, { aufgaben: [] }] };
  });
  assert.deepEqual(ns.starteNachschub(paket().id, { art: "tage" }, teacher.id, jetzt), { ok: true });
  await ns.warteAufNachschub(paket().id);
  assert.match(text(ki.gefragt[0]), new RegExp(`1\\. Übungsblatt für ${zeit.datumLang(tag(6))}: 5 Aufgaben, für einen Tag zu Hause, allein auf Papier`));
  assert.match(text(ki.gefragt[0]), /3\. .*: 6 Aufgaben, das letzte Blatt vor dem Test/);
  const p = paket();
  assert.deepEqual([p.nachschub!.status, p.nachschub!.hinweis], ["fertig", "Für ein Blatt kamen keine brauchbaren Aufgaben."]);
  const tage = () => sp.paketBlaetter(paket()).filter((b) => b.rolle === "tag");
  assert.deepEqual(tage().map((b) => b.datum), [tag(6), tag(7)]);
  assert.match(sp.blaetterVon(p).at(-1)!.titel, /^Übungsblatt für \d+\.\d+\.$/);

  // asked again: only the day that has no sheet yet
  assert.deepEqual(ns.blaetterFuer(paket(), { art: "tage" }, { ampel: tp.ampelVon(paket()), testDatum: tag(9), heute: tag(5) }).map((b) => b.datum), [tag(8)]);
  // the test is today: no more sheets, and nothing is asked
  assert.deepEqual(ns.starteNachschub(paket().id, { art: "tage" }, teacher.id, um(9)), { fehler: "Der Test ist heute oder schon vorbei." });
  assert.equal(ki.gefragt.length, 2);
  ki.aus();

  // „Mitgeben“: each sheet becomes a homework due on its day, with its own assignment, outside any lesson
  assert.deepEqual(ns.zumMitgeben(paket(), tag(5)).map((b) => b.datum), [tag(6), tag(7)]);
  assert.deepEqual(ns.gibMit(paket().id, { heute: tag(5) }), { anzahl: 2 });
  const hu = repo.listHomework(sid);
  assert.deepEqual(hu.map((h) => [h.due_date, h.subject, Boolean(h.assignment_id)]).sort(), [[tag(6), "Mathematik", true], [tag(7), "Mathematik", true]]);
  assert.match(hu[0].description, /^Übungsblatt für .* zum Test: Brüche$/);
  assert.equal(repo.getAssignment(hu[0].assignment_id!)!.unit_id, null);
  assert.equal(repo.getAssignment(hu[0].assignment_id!)!.mode, "normal");
  assert.deepEqual(ns.zumMitgeben(paket(), tag(5)), [], "nothing is given twice");
  assert.ok("fehler" in ns.gibMit(paket().id, { heute: tag(5) }));

  // every sheet for home can be photographed („Hausübung zurück“), also when the student has four other open homeworks:
  // only those are cut to the newest three
  const pe = await import("./papier-einheit");
  const andere = [1, 2, 3, 4].map((i) => {
    const ws = repo.createWorksheet(
      { title: `Hausübung ${i}`, subject: "Mathematik", grade: 6, school_type: "Mittelschule", klasse: 2, topic: "Brüche", difficulty: "mittel", task_type: "calc", kind: "uebung", source: "manuell", skill_ids: [KUE], status: "freigegeben", student_id: sid },
      [{ type: "calc" as const, skillId: KUE, difficulty: "mittel" as const, prompt: `Kürze: ${i * 2}/${i * 4}`, data: {}, answer: { accepted: ["1/2"], mode: "value" as const }, solution: "", hints: [], errorMap: [] }],
    );
    return repo.addHomework({ student_id: sid, subject: "Mathematik", description: `Hausübung ${i}`, due_date: tag(6), status: "offen", notes: "", assignment_id: repo.assignWorksheet(ws, sid, "", null) });
  });
  const zumFoto = pe.blaetterOhneEinheit(sid).filter((b) => b.homeworkId);
  assert.deepEqual(hu.map((h) => zumFoto.some((b) => b.homeworkId === h.id)), [true, true], "both sheets for home can be read from a photo");
  assert.equal(zumFoto.filter((b) => andere.includes(b.homeworkId!)).length, 3);

  // solved at home (in the app or read from a photo, both write answers to this assignment): the Ampel counts them
  const erstes = hu.find((h) => h.due_date === tag(6))!;
  const blattId = repo.getAssignment(erstes.assignment_id!)!.worksheet_id;
  const vorher = tp.ampelVon(paket());
  const { antworte } = { antworte: (taskId: number) => repo.recordAttempt({ assignment_id: erstes.assignment_id!, task_id: taskId, student_id: sid, skill_id: KUE, attempt_no: 1, answer: "2/3", correct: 1, final: 1, time_ms: 20_000, hints_used: 0, solution_viewed: 0, error_label: null, feedback: "" }) };
  repo.listTasks(blattId).forEach((t) => antworte(t.id));
  const nachher = tp.ampelVon(paket());
  assert.deepEqual(nachher.blaetter.tag, { aufgaben: 10, bearbeitet: 5, richtig: 5 });
  assert.equal(nachher.bearbeitet, vorher.bearbeitet + 5);
  assert.notDeepEqual(nachher.themen.map((t) => t.richtig), vorher.themen.map((t) => t.richtig));
  // the sheets for home are not „on the tablet in the lesson“: the next step ignores them
  const { schrittVon } = await import("./testplan");
  assert.notEqual(schrittVon(paket()).art, "laeuft");

});

test("Heute: tests of the next 14 days, with the Ampel when there is a Test-Paket; without one the warning counts no topics", async () => {
  const { sid, teacher, tag, um, repo, paket } = await setup();
  const { testsInSicht, schrittVon } = await import("./testplan");
  const ohne = repo.createStudent({ name: "Jonas Testmann", grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Englisch"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  repo.addTest({ student_id: ohne, date: tag(4), subject: "Englisch", kind: "Vokabeltest", topic: "Unit 3", grade: null, points: null, max_points: null, notes: "", skill_ids: [], status: "geplant" } as never);
  repo.addTest({ student_id: ohne, date: tag(40), subject: "Englisch", kind: "Schularbeit", topic: "", grade: null, points: null, max_points: null, notes: "", skill_ids: [], status: "geplant" } as never);
  const liste = testsInSicht(teacher.id, um(0));
  assert.deepEqual(liste.map((t) => [t.studentId, t.pruefung.date, Boolean(t.ampel)]), [[ohne, tag(4), false], [sid, tag(9), true]], "nearest first, nothing beyond 14 days");
  assert.deepEqual(liste[0].warnung, { stufe: "rot", text: "Bis zum Test ist keine Einheit mehr geplant." });
  assert.match(liste[1].warnung!.text, /keine Einheit mehr geplant, und 3 Themen sind noch nicht sicher/);
  // the button never carries the topic's name (a long one would not fit on a phone): it is in the sentence above
  const s = schrittVon(paket());
  assert.equal(s.art, "kurzcheck");
  assert.equal("knopf" in s && s.knopf, "Kurzcheck senden");
});
