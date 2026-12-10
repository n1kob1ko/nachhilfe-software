/**
 * „Test steht an“ (niko, 10.12.2026): Fach, frei gewähltes Datum und Fotos → Test-Paket mit Themen, Kurzcheck, Übungen und
 * Probetest, jede Aufgabe ein zweites Mal geprüft, danach die Ampel je Thema. Kein Schlüssel, kein Aufruf nach außen: der
 * Transport wird ersetzt und schreibt mit, was gefragt wurde. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { AIRequest } from "./ai/providers";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "testpaket-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER"]) delete process.env[k];

const KUE = "mathe.brueche.kuerzen";
const THEMEN = ["Kürzen", "Erweitern", "Vergleichen"];
const aufgabe = (o: Record<string, unknown>) => ({
  category: "rechnung", format: "calc", skill_ids: [KUE], topic: "Brüche", difficulty: "mittel", passage: null, options: null, correct_option: null,
  accepted_answers: null, numeric: true, blanks: null, sample_answer: null, steps: null, case_sensitive: null, faulty_text: null, corrected_text: null,
  text_errors: null, answer_lines: null, math_start: null, variable: null, result_unit: null, result_form: null, round_to: null, parts: null,
  criteria: ["vollständig gekürzt"], solution: "", solution_steps: [], estimated_time_sec: 60, hints: ["Suche den größten gemeinsamen Teiler."], common_errors: [], ...o,
});
/** n verschiedene Aufgaben, reihum den Themen zugeteilt: 2k/3k gekürzt ist immer 2/3, ab `ab` beginnen die Zahlen. */
const aufgaben = (n: number, ab: number) =>
  Array.from({ length: n }, (_, i) => {
    const k = ab + i;
    return aufgabe({ prompt: `Kürze ${2 * k}/${3 * k} so weit wie möglich.`, accepted_answers: ["2/3"], solution: `${2 * k}/${3 * k} = 2/3`, thema: THEMEN[i % THEMEN.length] });
  });

const ANTWORT = () => ({
  thema: "Brüche",
  themen: [...THEMEN, "kürzen", ""],
  skill_ids: [KUE],
  unsicher: [],
  lernzettel: { titel: "Brüche", einleitung: "Brüche sind Teile eines Ganzen.", abschnitte: [{ ueberschrift: "Kürzen", text: "Zähler und Nenner durch dieselbe Zahl teilen.", merke: "Der Wert bleibt gleich.", beispiele: [] }], typische_fehler: [] },
  unterricht: null,
  uebungsblatt: aufgaben(12, 2),
  test: aufgaben(8, 20),
  // eine Aufgabe trägt ein Thema, das es nicht gibt: sie bleibt, zählt aber für kein Thema
  vorbereitungstest: aufgaben(8, 40).map((a, i) => (i === 6 ? { ...a, thema: "Geometrie" } : a)),
  spielkarten: [
    { art: "wahl", frage: "Kürze 6/8.", richtig: "3/4", falsch: ["6/4", "3/8", "2/4"], teile: [], merke: "" },
    { art: "wahl", frage: "Kürze 10/15.", richtig: "2/3", falsch: ["1/3", "5/3"], teile: [], merke: "" },
    { art: "wahl", frage: "Kürze 9/12.", richtig: "3/4", falsch: ["3/3"], teile: [], merke: "" },
    { art: "wahl", frage: "Erweitere 1/2 mit 3.", richtig: "3/6", falsch: ["3/2"], teile: [], merke: "" },
  ],
});
/** Die zweite Prüfung: alles stimmt, außer den Nummern in `falsch` (falsch) und `mehrdeutig`. */
const URTEILE = (req: AIRequest, o: { falsch?: number[]; mehrdeutig?: number[] } = {}) => {
  const text = (req.content as { type: string; text?: string }[]).find((t) => t.type === "text")!.text!;
  const n = Number(/Die (\d+) Aufgaben:/.exec(text)![1]);
  return {
    urteile: Array.from({ length: n }, (_, i) => ({
      nr: i + 1,
      eigene_loesung: "2/3",
      urteil: o.falsch?.includes(i + 1) ? "falsch" : o.mehrdeutig?.includes(i + 1) ? "mehrdeutig" : "stimmt",
      grund: o.falsch?.includes(i + 1) ? "Das Ergebnis ist 3/4, nicht 2/3." : "",
    })),
  };
};

async function mitKi(antwort: (req: AIRequest) => unknown = (req) => (req.fn === "aufgabenpruefung" ? URTEILE(req) : ANTWORT())) {
  const router = await import("./ai/router");
  const gefragt: AIRequest[] = [];
  router.resetRouter();
  router.setTransport(async (req) => {
    gefragt.push(req);
    const parsed = antwort(req);
    if (parsed instanceof Error) throw parsed;
    return { parsed, refusal: parsed === null, model: req.model, usage: { input: 20_000, output: 12_000, cacheWrite: 0, cacheRead: 0, reasoning: 4_000 } };
  });
  return { gefragt, aus: () => router.setTransport(null) };
}

async function setup() {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const { saveUpload } = await import("./materials");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({
    name: "Lena Testfrau", grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Mathematik"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  const foto = (n: number) => saveUpload({ name: `seite-${n}.jpg`, data: Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(`erfundenes Foto ${n}`)]) }, { title: "Stoff für den Test", subject: "Mathematik", studentId: sid, teacherId: teacher.id }).id;
  const { wienerDatum } = await import("./planung/zeit");
  const tag = (plus: number) => {
    const d = new Date(`${wienerDatum()}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + plus);
    return d.toISOString().slice(0, 10);
  };
  const tests = () => repo.upcomingTests("2000-01-01", sid);
  return { repo, teacher, sid, foto, tag, tests };
}

test("the date is free: any real day from today up to a year ahead; nothing is entered or paid before it is valid", async () => {
  const { sid, teacher, foto, tag, tests } = await setup();
  const ki = await mitKi();
  const sp = await import("./stoffpaket");
  const f = foto(1);
  const fehler = (datum: string) => {
    const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "", materialIds: [f], teile: [], keinName: true, test: { datum } });
    return "fehler" in r ? r.fehler : "";
  };
  assert.match(fehler(""), /Datum des Tests/);
  assert.match(fehler("2026-02-31"), /Datum des Tests/);
  assert.match(fehler("18.12.2026"), /Datum des Tests/);
  assert.match(fehler(tag(-1)), /Vergangenheit/);
  assert.match(fehler(tag(400)), /mehr als ein Jahr/);
  assert.equal(ki.gefragt.length, 0);
  assert.equal(tests().length, 0, "no test in the calendar from a refused start");
  // far more than three days ahead is fine (niko 10.12.2026); tomorrow too (not „today“ here: the run may cross midnight)
  for (const plus of [1, 45]) {
    const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "", materialIds: [f], teile: [], keinName: true, test: { datum: tag(plus) } });
    assert.ok("id" in r, JSON.stringify(r));
    await sp.warteAuf(r.id);
    assert.equal(sp.getStoffpaket(r.id)!.status, "fertig");
  }
  assert.deepEqual(tests().map((t) => t.date), [tag(1), tag(45)]);
  ki.aus();
});

test("a new test: entered in the calendar, package with topics, Kurzcheck, Übungen and Probetest, every task checked a second time", async () => {
  const { repo, sid, teacher, foto, tag, tests } = await setup();
  const ki = await mitKi();
  const sp = await import("./stoffpaket");
  const datum = tag(8);
  const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "Lena sagt, nur Seite 45 bis 48.", materialIds: [foto(1), foto(2)], teile: ["praesentation"], keinName: true, test: { datum, art: "Schularbeit" } });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  const p = sp.getStoffpaket(r.id)!;
  assert.equal(p.status, "fertig", p.fehler);
  assert.equal(p.art, "test");
  assert.deepEqual(p.teile, sp.TEST_TEILE, "the parts are fixed, no presentation");

  // the test is in the calendar, planned, and got its topics from the package
  const [pruefung] = tests();
  assert.equal(tests().length, 1);
  assert.equal(p.pruefung_id, pruefung.id);
  assert.deepEqual([pruefung.subject, pruefung.kind, pruefung.date, pruefung.status], ["Mathematik", "Schularbeit", datum, "geplant"]);
  assert.equal(pruefung.topic, "Brüche");
  assert.deepEqual(pruefung.topics, THEMEN);

  // what left the app: one request for the package, one for the second check, no presentation, never the name
  assert.deepEqual(ki.gefragt.map((g) => g.fn), ["stoffpaket", "aufgabenpruefung"]);
  const text = (req: AIRequest) => (req.content as { type: string; text?: string }[]).find((t) => t.type === "text")!.text!;
  const anfrage = text(ki.gefragt[0]);
  assert.doesNotMatch(anfrage, /Lena|Testfrau/);
  assert.match(anfrage, /Das ist ein Test-Paket/);
  assert.match(anfrage, new RegExp(`am ${Number(datum.slice(8, 10))}\\.${Number(datum.slice(5, 7))}\\.${datum.slice(0, 4)} Schularbeit`));
  assert.match(anfrage, /uebungsblatt: 18 Aufgaben/);
  assert.match(anfrage, /test: 8 Aufgaben/);
  assert.match(anfrage, /vorbereitungstest: 8 Aufgaben/);
  assert.match(anfrage, /unterricht: nein/);
  const pruefen = text(ki.gefragt[1]);
  assert.doesNotMatch(JSON.stringify(ki.gefragt[1]), /Lena|Testfrau/);
  assert.match(pruefen, /Die 28 Aufgaben:/);
  assert.match(pruefen, /Angabe: Kürze 4\/6 so weit wie möglich\./);
  assert.match(pruefen, /Angegebene Lösung: 2\/3/);

  // the sheets, named for a test, every task with its topic
  assert.deepEqual(p.themen, THEMEN, "doubles and empty topics are dropped");
  assert.deepEqual(
    sp.blaetterVon(p).map((b) => [b.titel, b.anzahl]),
    [["Kurzcheck", 8], ["Übungen: Kürzen", 4], ["Übungen: Erweitern", 4], ["Übungen: Vergleichen", 4], ["Probetest", 8]],
    "the Übungen are one sheet per topic",
  );
  assert.match(repo.getWorksheet(p.vorbereitung_id!)!.title, /^Lena – Kurzcheck: Brüche$/);
  assert.deepEqual(repo.listTasks(p.uebung_id!).map((t) => t.data.thema), ["Kürzen", "Kürzen", "Kürzen", "Kürzen"]);
  assert.match(repo.getWorksheet(p.uebung_id!)!.title, /^Lena – Übungen: Kürzen$/);
  assert.deepEqual(sp.paketBlaetter(p).map((b) => [b.rolle, b.thema]), [["vorbereitung", ""], ["uebung", "Kürzen"], ["uebung", "Erweitern"], ["uebung", "Vergleichen"], ["test", ""]]);
  assert.equal(repo.listTasks(p.vorbereitung_id!).filter((t) => !t.data.thema).length, 1, "an unknown topic is not invented");
  const { db } = await import("./db");
  assert.equal((db().prepare("SELECT probe_test_id FROM worksheets WHERE id = ?").get(p.test_id) as { probe_test_id: number }).probe_test_id, pruefung.id);
  assert.equal(p.paket_id, null);
  assert.equal(p.call_ids.length, 2);
  assert.deepEqual(p.weggelassen, []);

  // found again from the test, and shown as „has a package“ in the form
  const tp = await import("./testpaket");
  assert.equal(tp.testpaketZu(pruefung.id)!.id, p.id);
  assert.deepEqual(tp.eingetrageneTests(sid).map((t) => [t.id, t.fach, t.datum, t.art, t.hatPaket]), [[pruefung.id, "Mathematik", datum, "Schularbeit", true]]);
  assert.deepEqual(tp.testpaketeVon(sid).map((x) => [x.paket.id, x.pruefung?.id]), [[p.id, pruefung.id]]);

  // „Alles übernehmen“ works without a Lernpaket: Lernzettel and Spielkarten are in the student app
  const out = sp.uebernimmStoffpaket(p.id, teacher.id);
  assert.ok("ok" in out, JSON.stringify(out));
  assert.equal(sp.getStoffpaket(p.id)!.status, "uebernommen");
  const sk = await import("./spielkarten");
  assert.equal(sk.spielkartenVon(p.id)[0].aktiv, 1);
  ki.aus();
});

test("a test that is already entered: its date is taken over, no second test; a changed date is saved on it", async () => {
  const { repo, sid, teacher, foto, tag, tests } = await setup();
  const eingetragen = repo.addTest({ student_id: sid, date: tag(20), subject: "Mathematik", kind: "Schularbeit", topic: "Brüche und Dezimalzahlen", title: "2. SA", grade: null, points: null, max_points: null, notes: "", skill_ids: [], topics: ["Brüche"], status: "geplant" });
  const englisch = repo.addTest({ student_id: sid, date: tag(5), subject: "Englisch", kind: "Vokabeltest", topic: "", grade: null, points: null, max_points: null, notes: "", skill_ids: [], status: "geplant" });
  const tp = await import("./testpaket");
  // what the form offers: the planned tests, the next one first, each with subject and date
  assert.deepEqual(tp.eingetrageneTests(sid).map((t) => [t.id, t.fach, t.datum, t.hatPaket]), [[englisch, "Englisch", tag(5), false], [eingetragen, "Mathematik", tag(20), false]]);

  const ki = await mitKi();
  const sp = await import("./stoffpaket");
  // chosen in the form, date as entered
  const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "", materialIds: [foto(1)], teile: [], keinName: true, test: { pruefungId: eingetragen, datum: tag(20) } });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  assert.equal(sp.getStoffpaket(r.id)!.pruefung_id, eingetragen);
  assert.equal(tests().length, 2);
  const text = (ki.gefragt[0].content as { type: string; text?: string }[]).find((t) => t.type === "text")!.text!;
  assert.match(text, /Schularbeit am .*„2\. SA“/, "the entered test with its title is what the KI prepares for");
  // what the teacher typed stays: topic and Stoff of the entered test are not overwritten
  assert.equal(repo.getTest(eingetragen)!.topic, "Brüche und Dezimalzahlen");
  assert.deepEqual(repo.getTest(eingetragen)!.topics, ["Brüche"]);

  // the teacher changes the date in the form: the entered test moves, still no second one
  const r2 = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "", materialIds: [foto(2)], teile: [], keinName: true, test: { pruefungId: eingetragen, datum: tag(22) } });
  assert.ok("id" in r2, JSON.stringify(r2));
  await sp.warteAuf(r2.id);
  assert.equal(repo.getTest(eingetragen)!.date, tag(22));
  assert.equal(tests().length, 2);
  assert.equal(tp.testpaketZu(eingetragen)!.id, r2.id, "the newest package is the one of the test");

  // without a choice, a planned test of the same subject on the same day is used
  const r3 = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Englisch", anweisung: "Unit 3", materialIds: [], teile: [], keinName: false, test: { datum: tag(5) } });
  assert.ok("id" in r3, JSON.stringify(r3));
  await sp.warteAuf(r3.id);
  assert.equal(sp.getStoffpaket(r3.id)!.pruefung_id, englisch);
  // a chosen test of another subject is not touched: the subject of the form wins and a new test is entered
  const r4 = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "Prozent", materialIds: [], teile: [], keinName: false, test: { pruefungId: englisch, datum: tag(30) } });
  assert.ok("id" in r4, JSON.stringify(r4));
  await sp.warteAuf(r4.id);
  assert.equal(repo.getTest(englisch)!.date, tag(5));
  assert.equal(tests().length, 3);
  // a test of another student is refused
  const fremd = repo.createStudent({ name: "Paul Testmann", grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const r5 = sp.starteStoffpaket({ studentId: fremd, teacherId: teacher.id, fach: "Mathematik", anweisung: "Brüche", materialIds: [], teile: [], keinName: false, test: { pruefungId: eingetragen, datum: tag(22) } });
  assert.ok("fehler" in r5 && /gibt es nicht mehr/.test(r5.fehler));
  ki.aus();
});

test("the second check: a wrong or ambiguous task is left out and named; if the check fails or rejects too much, all stay with a note", async () => {
  const { sid, teacher, tag } = await setup();
  const sp = await import("./stoffpaket");
  const start = async () => {
    const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "Brüche", materialIds: [], teile: [], keinName: false, test: { datum: tag(8) } });
    assert.ok("id" in r, JSON.stringify(r));
    await sp.warteAuf(r.id);
    return sp.getStoffpaket(r.id)!;
  };
  // Kurzcheck, alle Übungen zusammen, Probetest
  const anzahl = (p: ReturnType<typeof sp.getStoffpaket>) => (["vorbereitung", "uebung", "test"] as const).map((rolle) => sp.blaetterVon(p!).filter((b) => b.blatt === rolle).reduce((n, b) => n + b.anzahl, 0));

  // the tasks go to the check in the order Übungen (1–12), Probetest (13–20), Kurzcheck (21–28)
  const ki = await mitKi((req) => (req.fn === "aufgabenpruefung" ? URTEILE(req, { falsch: [2], mehrdeutig: [13] }) : ANTWORT()));
  const p = await start();
  assert.equal(p.status, "fertig", p.fehler);
  assert.deepEqual(anzahl(p), [8, 11, 7]);
  assert.deepEqual(p.weggelassen, [
    "Übungen, Aufgabe 2: Die zweite Prüfung kam auf ein anderes Ergebnis: Das Ergebnis ist 3/4, nicht 2/3.",
    "Probetest, Aufgabe 1: Die zweite Prüfung fand die Aufgabe nicht eindeutig.",
  ]);
  assert.deepEqual(p.unsicher, []);
  ki.aus();

  // the check does not answer: nothing is lost, the teacher is told to look at the solutions
  const kaputt = await mitKi((req) => (req.fn === "aufgabenpruefung" ? new Error("Zeitüberschreitung") : ANTWORT()));
  const p2 = await start();
  assert.equal(p2.status, "fertig", p2.fehler);
  assert.deepEqual(anzahl(p2), [8, 12, 8]);
  assert.equal(p2.unsicher.length, 1);
  assert.match(p2.unsicher[0], /zweite Prüfung der Aufgaben ging gerade nicht/);
  kaputt.aus();

  // more than half rejected is more likely a broken check than 15 broken tasks
  const streng = await mitKi((req) => (req.fn === "aufgabenpruefung" ? URTEILE(req, { falsch: Array.from({ length: 15 }, (_, i) => i + 1) }) : ANTWORT()));
  const p3 = await start();
  assert.deepEqual(anzahl(p3), [8, 12, 8]);
  assert.match(p3.unsicher[0], /15 von 28 Aufgaben beanstandet/);
  assert.deepEqual(p3.weggelassen, []);
  streng.aus();
});

test("verdicts: only an explicit „falsch“ or „mehrdeutig“ removes a task; the request shows options and what the app counts as right", async () => {
  const ap = await import("./ai/aufgabenpruefung");
  const e = ap.pruefungAusAntwort({ urteile: [{ nr: 1, eigene_loesung: "", urteil: "stimmt", grund: "" }, { nr: 3, eigene_loesung: "", urteil: "falsch", grund: "" }, { nr: 9, eigene_loesung: "", urteil: "falsch", grund: "gibt es nicht" }] }, 3);
  assert.deepEqual(e.behalten, [true, true, false], "no verdict for task 2: it stays; a number outside the list is ignored");
  assert.equal(e.gruende[2], "Die zweite Prüfung kam auf ein anderes Ergebnis.");
  const text = ap.pruefungText({
    fach: "Geografie",
    stufe: "3. Klasse AHS",
    aufgaben: [{ aufgabe: { type: "mc", prompt: "Welche Stadt ist die Hauptstadt der Steiermark?", data: { options: ["Linz", "Graz", "Salzburg"] }, answer: { correct: 1 } } as never, loesung: "B) Graz" }],
  });
  assert.match(text, /Fach: Geografie/);
  assert.match(text, /Antworten zur Wahl: A\) Linz \| B\) Graz \| C\) Salzburg/);
  assert.match(text, /Angegebene Lösung: B\) Graz/);
});

test("the Ampel rule: offen without answers, sicher from 80 % with at least four, wackelt from half, else fehlt", async () => {
  const { farbeAus, MIN_SICHER } = await import("./testpaket");
  assert.equal(MIN_SICHER, 4);
  assert.equal(farbeAus(0, 0), "offen");
  assert.equal(farbeAus(1, 1), "wackelt", "one right answer alone is not yet sicher");
  assert.equal(farbeAus(1, 0), "fehlt");
  // niko 10.12.2026 (Coco): two right answers of the Kurzcheck made every topic sicher, the Probetest came at once and was a 3
  assert.equal(farbeAus(2, 2), "wackelt", "two questions of the Kurzcheck are too few for sicher");
  assert.equal(farbeAus(3, 3), "wackelt");
  assert.equal(farbeAus(4, 4), "sicher");
  assert.equal(farbeAus(6, 5), "sicher", "one slip in six does not turn a topic yellow again");
  assert.equal(farbeAus(5, 4), "sicher");
  assert.equal(farbeAus(6, 4), "wackelt", "4 of 6 is 67 %");
  assert.equal(farbeAus(4, 3), "wackelt", "3 of 4 is 75 %");
  assert.equal(farbeAus(6, 6), "sicher");
  assert.equal(farbeAus(4, 2), "wackelt");
  assert.equal(farbeAus(5, 2), "fehlt");
});

test("the Ampel is strict: a perfect Kurzcheck alone is not sicher, a corrected second try does not count, the Probetest stays visible per topic", async () => {
  const { repo, sid, teacher, tag } = await setup();
  const ki = await mitKi();
  const sp = await import("./stoffpaket");
  const tp = await import("./testpaket");
  const { schrittVon } = await import("./testplan");
  const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "Brüche", materialIds: [], teile: [], keinName: false, test: { datum: tag(8) } });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  ki.aus();
  const p = sp.getStoffpaket(r.id)!;
  let uhr = Date.now() - 5 * 86_400_000;
  const antworte = (zuweisung: number, taskId: number, richtig: boolean, o: { nr?: number; final?: boolean } = {}) => {
    uhr += 60_000;
    repo.recordAttempt({ assignment_id: zuweisung, task_id: taskId, student_id: sid, skill_id: KUE, attempt_no: o.nr ?? 1, answer: richtig ? "2/3" : "1/3", correct: richtig ? 1 : 0, final: o.final === false ? 0 : 1, time_ms: 30_000, hints_used: 0, solution_viewed: 0, error_label: null, feedback: "", created_at: new Date(uhr).toISOString().slice(0, 19).replace("T", " ") });
  };
  const stand = (thema: string) => tp.ampelVon(p).themen.find((t) => t.thema === thema)!;

  // the Kurzcheck, every answer right: two or three questions per topic are not enough for sicher, so practice comes before the Probetest
  const kurz = repo.assignWorksheet(p.vorbereitung_id!, sid);
  for (const t of repo.listTasks(p.vorbereitung_id!)) antworte(kurz, t.id, true);
  assert.deepEqual(tp.ampelVon(p).themen.map((t) => [t.farbe, t.richtig, t.gezaehlt]), [["wackelt", 2, 2], ["wackelt", 3, 3], ["wackelt", 2, 2]]);
  const s = schrittVon(p);
  assert.equal(s.art, "thema", "practice first, not the Probetest");
  assert.match(tp.naechsterSchritt(tp.ampelVon(p)), /Als Nächstes: „Kürzen“ \(wackelt, 2 von 2 richtig, noch zu wenige Aufgaben für sicher\)/);

  // the Übungen to Kürzen: every task wrong at first, right at the second try. The first try counts: 2 of 6, fehlt
  const blatt = sp.paketBlaetter(p).find((b) => b.rolle === "uebung" && b.thema === "Kürzen")!;
  const u = repo.listTasks(blatt.id);
  assert.equal(u.length, 4);
  const erste = repo.assignWorksheet(blatt.id, sid);
  for (const t of u) {
    antworte(erste, t.id, false, { nr: 1, final: false });
    antworte(erste, t.id, true, { nr: 2 });
  }
  assert.deepEqual([stand("Kürzen").farbe, stand("Kürzen").richtig, stand("Kürzen").gezaehlt], ["fehlt", 2, 6]);
  // the same sheet again in a later lesson, right at once: the newer round counts, with its first try
  const zweite = repo.assignWorksheet(blatt.id, sid);
  for (const t of u) antworte(zweite, t.id, true);
  assert.deepEqual([stand("Kürzen").farbe, stand("Kürzen").richtig, stand("Kürzen").gezaehlt, stand("Kürzen").probetest], ["sicher", 6, 6, null]);

  // the Probetest: Kürzen wrong, the rest right. It stands at its topic, also when later practice pushes it out of the last six
  const probe = repo.assignWorksheet(p.test_id!, sid);
  for (const t of repo.listTasks(p.test_id!)) antworte(probe, t.id, t.data.thema !== "Kürzen");
  assert.deepEqual([stand("Kürzen").farbe, stand("Kürzen").richtig, stand("Kürzen").gezaehlt], ["wackelt", 3, 6]);
  assert.deepEqual(stand("Kürzen").probetest, { bearbeitet: 3, richtig: 0 });
  assert.deepEqual(stand("Erweitern").probetest, { bearbeitet: 3, richtig: 3 });
  const dritte = repo.assignWorksheet(blatt.id, sid);
  for (const t of u) antworte(dritte, t.id, true);
  const k = stand("Kürzen");
  assert.deepEqual([k.richtig, k.gezaehlt, k.probetest], [4, 6, { bearbeitet: 3, richtig: 0 }]);
});

test("the Ampel per topic counts what the student really did: the newest round of a task, the last six per topic, no credit after the solution", async () => {
  const { repo, sid, teacher, tag } = await setup();
  const ki = await mitKi();
  const sp = await import("./stoffpaket");
  const tp = await import("./testpaket");
  const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "Brüche", materialIds: [], teile: [], keinName: false, test: { datum: tag(8) } });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  ki.aus();
  const p = sp.getStoffpaket(r.id)!;

  // nothing done yet: every topic is open, and the next step is the Kurzcheck
  let a = tp.ampelVon(p);
  assert.deepEqual(a.themen.map((t) => [t.thema, t.farbe, t.aufgaben]), [["Kürzen", "offen", 9], ["Erweitern", "offen", 10], ["Vergleichen", "offen", 8]]);
  assert.equal(a.aufgaben, 28);
  assert.match(tp.naechsterSchritt(a), /Zuerst der Kurzcheck/);

  // the invented answers lie in the past, so that a real submit further down is the newest
  let uhr = Date.now() - 5 * 86_400_000;
  const antworte = (zuweisung: number, taskId: number, richtig: boolean, o: { loesung?: boolean; ms?: number; hilfen?: number } = {}) => {
    uhr += 60_000;
    repo.recordAttempt({ assignment_id: zuweisung, task_id: taskId, student_id: sid, skill_id: KUE, attempt_no: 1, answer: richtig ? "2/3" : "1/3", correct: richtig ? 1 : 0, final: 1, time_ms: o.ms ?? 30_000, hints_used: o.hilfen ?? 0, solution_viewed: o.loesung ? 1 : 0, error_label: null, feedback: "", created_at: new Date(uhr).toISOString().slice(0, 19).replace("T", " ") });
  };
  // the Kurzcheck: Kürzen 2 of 2, Erweitern 1 of 3 (one „right“ only after the solution was shown), Vergleichen 1 of 2
  const kurz = repo.assignWorksheet(p.vorbereitung_id!, sid);
  const k = repo.listTasks(p.vorbereitung_id!);
  const je = (thema: string, tasks = k) => tasks.filter((t) => t.data.thema === thema);
  for (const t of je("Kürzen")) antworte(kurz, t.id, true);
  const [e1, e2, e3] = je("Erweitern");
  antworte(kurz, e1.id, true, { hilfen: 2, ms: 90_000 });
  antworte(kurz, e2.id, false);
  antworte(kurz, e3.id, true, { loesung: true });
  const [v1, v2] = je("Vergleichen");
  antworte(kurz, v1.id, true);
  antworte(kurz, v2.id, false);
  // the task with the unknown topic was answered too: it counts for the sheet, for no topic
  antworte(kurz, k.find((t) => !t.data.thema)!.id, true);

  a = tp.ampelVon(p);
  const stand = (thema: string) => a.themen.find((t) => t.thema === thema)!;
  assert.deepEqual([stand("Kürzen").farbe, stand("Kürzen").richtig, stand("Kürzen").gezaehlt], ["wackelt", 2, 2], "two right answers are too few for sicher");
  assert.deepEqual([stand("Erweitern").farbe, stand("Erweitern").richtig, stand("Erweitern").gezaehlt], ["fehlt", 1, 3]);
  assert.deepEqual([stand("Erweitern").hilfen, stand("Erweitern").ms], [2, 150_000]);
  assert.deepEqual([stand("Vergleichen").farbe, stand("Vergleichen").richtig], ["wackelt", 1]);
  assert.deepEqual(a.blaetter.vorbereitung, { aufgaben: 8, bearbeitet: 8, richtig: 5 });
  assert.equal(a.bearbeitet, 8);
  // what is missing comes first
  assert.deepEqual(tp.schwaechsteZuerst(a).map((t) => t.thema), ["Erweitern", "Vergleichen", "Kürzen"]);
  assert.equal(tp.naechsterSchritt(a), "Als Nächstes: „Erweitern“ (fehlt, 1 von 3 richtig).");

  // practice: Erweitern four right in the Übungen. The last six are these four and the two not right from the Kurzcheck: wackelt
  // the Übungen are one sheet per topic, each with its own assignment
  const uebBlaetter = sp.paketBlaetter(p).filter((b) => b.rolle === "uebung");
  const u = uebBlaetter.flatMap((b) => repo.listTasks(b.id));
  const zuweisungen = new Map(uebBlaetter.map((b) => [b.id, repo.assignWorksheet(b.id, sid)]));
  const ueben = (t: { worksheet_id: number }) => zuweisungen.get(t.worksheet_id)!;
  for (const t of je("Erweitern", u)) antworte(ueben(t), t.id, true);
  a = tp.ampelVon(p);
  assert.deepEqual([stand("Erweitern").farbe, stand("Erweitern").richtig, stand("Erweitern").gezaehlt, stand("Erweitern").bearbeitet], ["wackelt", 4, 6, 7]);
  // the two wrong ones again in a new round, right this time: the newest round of a task counts, the task counts once
  const nochmal = repo.assignWorksheet(p.vorbereitung_id!, sid);
  antworte(nochmal, e2.id, true);
  antworte(nochmal, e3.id, true);
  a = tp.ampelVon(p);
  assert.deepEqual([stand("Erweitern").farbe, stand("Erweitern").richtig, stand("Erweitern").gezaehlt, stand("Erweitern").bearbeitet], ["sicher", 6, 6, 7]);
  // an answer that waits for the teacher's grade does not count yet
  const offen = je("Vergleichen", u)[0];
  uhr += 60_000;
  repo.recordAttempt({ assignment_id: ueben(offen), task_id: offen.id, student_id: sid, skill_id: KUE, attempt_no: 1, answer: "?", correct: 0, final: 1, time_ms: 1000, hints_used: 0, solution_viewed: 0, error_label: null, feedback: "", review: "offen" });
  assert.equal(tp.ampelVon(p).themen.find((t) => t.thema === "Vergleichen")!.bearbeitet, 2);

  // „Weiß ich nicht“ in the Kurzcheck (lib/blatt.ts): through the real submit, in a test on the whole sheet
  const { submitAnswer } = await import("./service");
  const dritter = repo.assignWorksheet(p.vorbereitung_id!, sid);
  assert.equal(repo.getAssignment(dritter)!.mode, "test");
  const token = repo.getStudent(sid)!.access_token;
  const res = await submitAnswer({ token, assignmentId: dritter, taskId: v1.id, answer: "", timeMs: 4000, hintsUsed: 0, weissNicht: true, submissionId: "weiss-1-xxxxxxxxxxxxxxxx" });
  assert.deepEqual([res.correct, res.final], [false, true]);
  const gespeichert = repo.listAttemptsForAssignment(dritter).at(-1)!;
  assert.deepEqual([gespeichert.answer, gespeichert.error_label, gespeichert.correct, gespeichert.final], ["(weiß ich nicht)", "weiß ich nicht", 0, 1]);
  a = tp.ampelVon(p);
  assert.equal(stand("Vergleichen").weissNicht, 1, "it is the last answer of that task now, and it is not right");
  assert.equal(stand("Vergleichen").richtig, 0);
  // outside a test the flag does nothing: the answer is checked as usual
  const normal = await submitAnswer({ token, assignmentId: ueben(je("Kürzen", u)[0]), taskId: je("Kürzen", u)[0].id, answer: "2/3", timeMs: 4000, hintsUsed: 0, weissNicht: true, submissionId: "weiss-2-xxxxxxxxxxxxxxxx" });
  assert.equal(normal.correct, true);
  uhr = Date.now() + 60_000;
  antworte(nochmal, v1.id, true);

  // everything sicher (Kürzen needs its Übungen too: the two of the Kurzcheck and one more are too few): the Probetest is next
  for (const t of je("Kürzen", u)) antworte(ueben(t), t.id, true);
  for (const t of je("Vergleichen", u)) antworte(ueben(t), t.id, true);
  antworte(nochmal, v2.id, true);
  a = tp.ampelVon(p);
  assert.deepEqual(a.themen.map((t) => t.farbe), ["sicher", "sicher", "sicher"]);
  assert.match(tp.naechsterSchritt(a), /Jetzt der Probetest/);
});

test("without topics from the KI the whole Stoff is one topic; days until the test in words", async () => {
  const { sid, teacher, tag } = await setup();
  const ki = await mitKi((req) => (req.fn === "aufgabenpruefung" ? URTEILE(req) : { ...ANTWORT(), themen: [] }));
  const sp = await import("./stoffpaket");
  const tp = await import("./testpaket");
  const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "Brüche", materialIds: [], teile: [], keinName: false, test: { datum: tag(1) } });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  ki.aus();
  const a = tp.ampelVon(sp.getStoffpaket(r.id)!);
  assert.deepEqual(a.themen.map((t) => [t.thema, t.aufgaben, t.farbe]), [["Brüche", 28, "offen"]]);
  const heute = tag(0);
  assert.deepEqual([tp.tageBis(tag(1), heute).text, tp.tageBis(heute, heute).text, tp.tageBis(tag(8), heute).text, tp.tageBis(tag(-2), heute).text], ["morgen", "heute", "in 8 Tagen", "vorbei"]);
});

test("„Stoff vorbereiten“ is unchanged: no topics, no second check, the old numbers of tasks", async () => {
  const { sid, teacher } = await setup();
  const ki = await mitKi();
  const sp = await import("./stoffpaket");
  const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, fach: "Mathematik", anweisung: "Brüche kürzen", materialIds: [], teile: ["vorbereitung", "uebung", "test"], keinName: false });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  const p = sp.getStoffpaket(r.id)!;
  assert.equal(p.art, "");
  assert.deepEqual(p.themen, []);
  assert.deepEqual(ki.gefragt.map((g) => g.fn), ["stoffpaket"]);
  assert.deepEqual(sp.blaetterVon(p).map((b) => [b.titel, b.anzahl]), [["Vorbereitungstest", 4], ["Übungsblatt", 8], ["Test mit Lösungen", 6]]);
  const text = (ki.gefragt[0].content as { type: string; text?: string }[]).find((t) => t.type === "text")!.text!;
  assert.doesNotMatch(text, /Test-Paket/);
  ki.aus();
});
