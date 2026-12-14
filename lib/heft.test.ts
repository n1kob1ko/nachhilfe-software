/**
 * Heft am Tablet (lib/heft.ts, niko 26.11.2026): eine Mathe-Übung kommt als karierte Seite, der Schüler schreibt mit dem Stift,
 * beim „Fertig“ liest die KI alle Aufgaben in EINER Anfrage gegen die Original-Aufgaben, die App prüft nach und übernimmt selbst:
 * sicher gelesen zählt, unsicher wartet auf den Lehrer. Kein Schlüssel, kein Aufruf nach außen. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { BlattMitAufgabenGelesen } from "./ai";
import type { AIRequest } from "./ai/providers";
import type { TaskDraft } from "./tasks";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "heft-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER", "AI_DISABLED"]) delete process.env[k];

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("erfundene Heftseite")]);
const BR = "mathe.brueche.addieren";
const draft = (o: Partial<TaskDraft> & Pick<TaskDraft, "type" | "prompt" | "answer">): TaskDraft => ({ skillId: BR, skillIds: [BR], difficulty: "mittel", data: {}, solution: "", hints: [], errorMap: [], ...o });
const AUFGABEN: TaskDraft[] = [
  draft({ type: "calc", prompt: "1/2 + 1/4 = ?", answer: { accepted: ["3/4"], mode: "value" } }),
  draft({ type: "calc", prompt: "1/3 + 1/3 = ?", answer: { accepted: ["2/3"], mode: "value" } }),
  draft({ type: "calc", prompt: "1/5 + 2/5 = ?", answer: { accepted: ["3/5"], mode: "value" } }),
];
const LESUNG: BlattMitAufgabenGelesen = {
  aufgaben: [
    { nr: 1, antwort: "3/4", rechenweg: ["2/4 + 1/4"], bewertung: "richtig", unsicher: false, grund: "", punkte: null },
    { nr: 2, antwort: "2/6", rechenweg: [], bewertung: "falsch", unsicher: false, grund: "Nenner addiert.", punkte: null },
    { nr: 3, antwort: "3/5", rechenweg: [], bewertung: "richtig", unsicher: true, grund: "Die Ziffer ist undeutlich.", punkte: null },
  ],
  anderes_blatt: false,
};

async function setup() {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const heft = await import("./heft");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Lena Rechtl", grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik", at: Date.now() - 20 * 60_000 }).unit;
  const ws = repo.createWorksheet(
    { title: "Lena – Brüche addieren", subject: "Mathematik", grade: 6, school_type: "Mittelschule", klasse: 2, topic: "Brüche", difficulty: "mittel", task_type: "calc", kind: "uebung", source: "manuell", skill_ids: [BR], status: "freigegeben", student_id: sid },
    AUFGABEN,
  );
  const aid = repo.assignWorksheet(ws, sid, "", unit.id);
  return { repo, units, heft, teacher, sid, unit, aid };
}

async function mitKi(antwort: BlattMitAufgabenGelesen | null) {
  process.env.ANTHROPIC_API_KEY = "test-nicht-echt";
  const router = await import("./ai/router");
  const gefragt: AIRequest[] = [];
  router.resetRouter();
  router.setTransport(async (req) => {
    gefragt.push(req);
    if (!antwort) throw new Error("KI nicht erreichbar");
    return { parsed: antwort, refusal: false, model: req.model, usage: { input: 6_000, output: 900, cacheWrite: 0, cacheRead: 0, reasoning: 0 } };
  });
  return {
    gefragt,
    aus: () => {
      router.setTransport(null);
      delete process.env.ANTHROPIC_API_KEY;
    },
  };
}

test("only with a KI that reads pictures, only Mathe, never on the student's own laptop", async () => {
  const s = await setup();
  assert.equal(s.heft.gehtAlsHeft(s.unit), false, "no KI: no Heft (nobody would check it)");
  const ki = await mitKi(LESUNG);
  try {
    assert.equal(s.heft.gehtAlsHeft(s.unit), true);
    assert.equal(s.heft.gehtAlsHeft({ ...s.unit, subject: "Deutsch" }), false);
  } finally {
    ki.aus();
  }
});

test("strokes are kept to the page: unknown tasks drop, numbers stay on the page, too much is refused", async () => {
  const s = await setup();
  s.heft.alsHeft(s.aid);
  const h = s.heft.getHeft(s.aid)!;
  assert.equal(h.titel, "Brüche addieren", "no first name on the page");
  assert.deepEqual(h.aufgaben.map((a) => [a.nr, a.urteil]), [["1", null], ["2", null], ["3", null]]);
  assert.deepEqual(h.felder.map((f) => [f.hoehe, f.striche.length]), [[520, 0], [520, 0], [520, 0]]);
  const [t1, t2] = h.aufgaben.map((a) => a.taskId);
  const f = s.heft.bereinige([{ taskId: t1, hoehe: 99_999, striche: [[10, 20, 2000, -5, "x", 3], [1]] }, { taskId: 424242, hoehe: 600, striche: [[1, 1]] }, { taskId: t2, hoehe: 880, striche: "kaputt" }], h.aufgaben.map((a) => a.taskId))!;
  assert.deepEqual(f[0], { taskId: t1, hoehe: 2600, striche: [[10, 20, 1000, 0]] });
  assert.deepEqual(f[1], { taskId: t2, hoehe: 880, striche: [] });
  assert.equal(f.length, 3, "one field per task, in the order of the sheet");
  assert.equal(s.heft.bereinige([{ taskId: t1, hoehe: 600, striche: Array.from({ length: 80 }, () => Array.from({ length: 6000 }, () => 5)) }], [t1]), null);

  assert.deepEqual(s.heft.speichereHeft(h, f), { version: 1 });
  assert.equal(s.heft.getHeft(s.aid)!.felder[0].striche.length, 1, "saved as the student writes");
});

test("12.12.: Schreiben im Heft ist Unterricht: wer länger als 20 Minuten nur im Heft schreibt, hält ein Update trotzdem auf", async () => {
  const s = await setup();
  const { db } = await import("./db");
  const { unterrichtLaeuft } = await import("./unterrichtspause");
  s.heft.alsHeft(s.aid);
  const h = s.heft.getHeft(s.aid)!;
  db().prepare("UPDATE units SET last_activity_at = ? WHERE id = ?").run(new Date(Date.now() - 30 * 60_000).toISOString(), s.unit.id);
  assert.equal(unterrichtLaeuft(), false, "seit 30 Minuten nichts: die Einheit zählt als Pause");
  assert.ok("version" in s.heft.speichereHeft(h, [{ taskId: h.aufgaben[0].taskId, hoehe: 520, striche: [[10, 20, 30, 40]] }]));
  assert.equal(unterrichtLaeuft(), true, "ein Strich im Heft: es läuft Unterricht");
});

test("„Fertig“: the pages become the student's material, ONE request reads all tasks, the app takes over: sure counts, unsure waits", async () => {
  const s = await setup();
  s.heft.alsHeft(s.aid);
  const ki = await mitKi(LESUNG);
  try {
    const h = s.heft.getHeft(s.aid)!;
    assert.ok("fehler" in s.heft.gibAb(h, h.felder, [Buffer.from("kein png")]), "only PNG pages");
    assert.ok("fehler" in s.heft.gibAb(h, h.felder, []), "no pages, nothing to check");
    // every field carries a stroke: a field without one is „nicht bearbeitet“ (KI9, further down)
    const geschrieben = h.felder.map((f) => ({ ...f, striche: [[10, 20, 60, 80]] }));
    assert.deepEqual(s.heft.gibAb(h, geschrieben, [PNG, PNG]), { ok: true });
    assert.equal(s.heft.getHeft(s.aid)!.status, "pruefen");
    assert.ok("fehler" in s.heft.speichereHeft(s.heft.getHeft(s.aid)!, h.felder), "handed in: no more writing");
    await s.heft.warteAufHeft(s.aid);

    assert.equal(ki.gefragt.length, 1, "one request for all tasks and pages");
    assert.ok(!/Lena|Rechtl/.test(JSON.stringify(ki.gefragt[0])), "no name goes to the KI");
    const g = s.heft.getHeft(s.aid)!;
    assert.equal(g.status, "geprueft", g.grund);
    assert.equal(g.materialIds.length, 1, "the same page twice is one material");
    assert.deepEqual(g.aufgaben.map((a) => a.urteil), ["richtig", "falsch", "offen"], "sure readings count, the unsure one waits for the teacher");
    const versuche = s.repo.listAttemptsForAssignment(s.aid);
    assert.ok(versuche.every((v) => v.unit_id === s.unit.id), "answers of the unit, like at the tablet");
    assert.equal(versuche.find((v) => v.review === "offen")?.answer, "3/5");

    // Üben counts what is decided; the open one is not „falsch“
    const { uebenStand } = await import("./einheit-ablauf");
    const u = uebenStand(s.unit.id);
    assert.deepEqual([u.gesamt.fertig, u.gesamt.richtig, u.gesamt.falsch], [2, 1, 1]);
    assert.equal(u.letzte?.fertig, true);
    assert.equal(s.heft.heftDerEinheit(s.unit.id)?.assignmentId, s.aid);
  } finally {
    ki.aus();
  }
});

test("the KI does not answer: the reason stays on the Heft, „Noch einmal prüfen“ works later", async () => {
  const s = await setup();
  s.heft.alsHeft(s.aid);
  let ki = await mitKi(null);
  try {
    const h = s.heft.getHeft(s.aid)!;
    assert.deepEqual(s.heft.gibAb(h, h.felder, [PNG]), { ok: true });
    await s.heft.warteAufHeft(s.aid);
    const f = s.heft.getHeft(s.aid)!;
    assert.equal(f.status, "fehler");
    assert.ok(f.grund.length > 0);
    assert.equal(s.repo.listAttemptsForAssignment(s.aid).length, 0, "nothing counts");
  } finally {
    ki.aus();
  }
  ki = await mitKi(LESUNG);
  try {
    await s.heft.pruefeHeft(s.aid);
    assert.equal(s.heft.getHeft(s.aid)!.status, "geprueft");
  } finally {
    ki.aus();
  }
});

test("KI9: eine leere Aufgabe im Heft ist „nicht bearbeitet“, nicht falsch; im Abschluss heißt das Heft nicht „Auf Papier“", async () => {
  const s = await setup();
  s.heft.alsHeft(s.aid);
  // Die Lesung nennt die dritte Aufgabe „falsch“, obwohl im Feld nichts steht: die App weiß es besser, dort ist kein Strich.
  const ki = await mitKi({
    aufgaben: [
      { nr: 1, antwort: "3/4", rechenweg: [], bewertung: "richtig", unsicher: false, grund: "", punkte: null },
      { nr: 2, antwort: "2/6", rechenweg: [], bewertung: "falsch", unsicher: false, grund: "Nenner addiert.", punkte: null },
      { nr: 3, antwort: "", rechenweg: [], bewertung: "falsch", unsicher: false, grund: "Keine Antwort.", punkte: null },
    ],
    anderes_blatt: false,
  });
  try {
    const h = s.heft.getHeft(s.aid)!;
    const strich = [[10, 20, 60, 80]];
    const felder = h.felder.map((f, i) => ({ ...f, striche: i < 2 ? strich : [] }));
    assert.deepEqual(s.heft.gibAb(h, felder, [PNG]), { ok: true });
    await s.heft.warteAufHeft(s.aid);
    const g = s.heft.getHeft(s.aid)!;
    assert.equal(g.status, "geprueft", g.grund);
    assert.deepEqual(g.aufgaben.map((a) => a.urteil), ["richtig", "falsch", null], "die leere Aufgabe hat kein Urteil");
    const versuche = s.repo.listAttemptsForAssignment(s.aid);
    assert.equal(versuche.length, 2, "für die leere Aufgabe gibt es keine Antwort, sie zählt nirgends");
    assert.ok(s.repo.getAssignment(s.aid)!.completed_at, "das Heft ist trotzdem abgeschlossen");

    const { uebenStand } = await import("./einheit-ablauf");
    const u = uebenStand(s.unit.id);
    assert.deepEqual([u.gesamt.aufgaben, u.gesamt.fertig, u.gesamt.richtig, u.gesamt.falsch], [3, 2, 1, 1]);
    assert.equal(u.letzte?.fertig, true, "Üben geht weiter, es wartet nicht auf die leere Aufgabe");

    const { papierDerEinheit } = await import("./papier-einheit");
    const { papierZeile } = await import("./blatt-regeln");
    const [p] = papierDerEinheit(s.unit.id);
    assert.equal(papierZeile(p), "Im Heft am Tablet: Übung „Brüche addieren“ 1 von 2 richtig, 1 nicht bearbeitet");

    const { aktivitaetenDerEinheit, aktivitaetName } = await import("./einheit-aktivitaeten");
    const a = aktivitaetenDerEinheit(s.unit.id).find((x) => x.assignmentId === s.aid)!;
    assert.equal(aktivitaetName(a), "Im Heft am Tablet „Brüche addieren“");
    assert.deepEqual([a.aufgaben, a.bearbeitet], [3, 2]);
  } finally {
    ki.aus();
  }
});

test("niko 29.11.: eine Mathe-Übung wird beim Senden aufs Tablet ein Heft, egal von wo (Lernpaket-Schritt); „Lieber tippen“ und Kurztest bleiben ohne", async () => {
  const s = await setup();
  const { zeigeUebung } = await import("./tafel-senden");
  const unit = s.units.getUnit(s.unit.id)!;
  // ohne KI: Antwortfelder, nichts wird ein Heft
  zeigeUebung(unit, s.aid);
  assert.equal(s.heft.istHeft(s.aid), false);
  const ki = await mitKi(LESUNG);
  try {
    zeigeUebung(unit, s.aid);
    assert.equal(s.heft.istHeft(s.aid), true, "die Übung kommt als Heft");
    // „Lieber tippen“ bei der Lehrkraft: wieder Antwortfelder, ein zweites Senden mit heft:false lässt sie so
    assert.equal(s.heft.heftAufheben(s.aid), true);
    zeigeUebung(unit, s.aid, { heft: false });
    assert.equal(s.heft.istHeft(s.aid), false);
    // ein Kurztest (mode test) nie
    const ws = s.repo.getAssignment(s.aid)!.worksheet_id;
    const test = s.repo.assignWorksheet(ws, s.sid, "", s.unit.id, "test");
    zeigeUebung(unit, test);
    assert.equal(s.heft.istHeft(test), false);
    // schon getippte Antworten: bleibt mit Antwortfeldern
    const zweite = s.repo.assignWorksheet(ws, s.sid, "", s.unit.id);
    const t0 = s.repo.listTasks(ws)[0];
    s.repo.recordAttempt({ assignment_id: zweite, task_id: t0.id, student_id: s.sid, skill_id: BR, attempt_no: 1, answer: "3/4", correct: 1, final: 1, time_ms: 1000, hints_used: 0, solution_viewed: 0, error_label: null, feedback: "", unit_id: s.unit.id } as never);
    zeigeUebung(unit, zweite);
    assert.equal(s.heft.istHeft(zweite), false);
    // Deutsch-Einheit: nie
    assert.equal(s.heft.heftGeht({ ...unit, subject: "Deutsch" }, s.aid), false);
  } finally {
    ki.aus();
  }
});

test("Test-Fahrplan: ein Blatt zum Rechnen aus einem Test-Paket geht in jedem Fach als Heft mit Kästchen, auch der Probetest; Kurzcheck und Wissensfragen bleiben zum Antippen", async () => {
  const s = await setup();
  const { zeigeUebung } = await import("./tafel-senden");
  const physik = s.units.startUnit(s.teacher.id, s.repo.createStudent({ name: "Timo Rechtl", grade: 7, klasse: 3, teacher_id: s.teacher.id, school: "", school_type: "Mittelschule", subjects: ["Physik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" }), { subject: "Physik", at: Date.now() - 10 * 60_000 }).unit;
  const rechnung = (prompt: string) => draft({ type: "calc", prompt, answer: { accepted: ["20"], mode: "value" } });
  const wissen = (prompt: string) => draft({ type: "mc", prompt, data: { options: ["Meter", "Sekunde", "Newton"] }, answer: { correct: 2 } });
  const blatt = (rolle: string | null, aufgaben: TaskDraft[]) => {
    const ws = s.repo.createWorksheet(
      { title: "Geschwindigkeit", subject: "Physik", grade: 7, school_type: "Mittelschule", klasse: 3, topic: "Geschwindigkeit", difficulty: "mittel", task_type: "calc", kind: "uebung", source: "ki", skill_ids: [BR], status: "freigegeben", student_id: physik.student_id, settings: rolle ? JSON.stringify({ stoffpaket: { id: 1, rolle, thema: "Geschwindigkeit" } }) : null },
      aufgaben,
    );
    return s.repo.assignWorksheet(ws, physik.student_id, "", physik.id);
  };
  const ki = await mitKi({ ...LESUNG, aufgaben: LESUNG.aufgaben.map((a) => (a.nr === 1 ? { ...a, antwort: "20", rechenweg: ["100 : 5 = 20"] } : a)) });
  try {
    const unit = s.units.getUnit(physik.id)!;
    const rechnen = [rechnung("v = 100 m : 5 s = ? m/s"), rechnung("s = 4 m/s · 5 s = ? m"), wissen("Was ist die Einheit der Kraft?")];
    // Übungen: zwei von drei Aufgaben sind Rechnungen → Heft, kariert (in Physik gab es bisher nie ein Heft)
    const ueben = blatt("uebung", rechnen);
    zeigeUebung(unit, ueben);
    assert.equal(s.heft.istHeft(ueben), true, "ein Blatt zum Rechnen kommt als Heft");
    assert.equal(s.heft.getHeft(ueben)!.linien, false, "Kästchen zum Rechnen, keine Linien");
    // Wissensfragen: Antippen wie bisher
    const fragen = blatt("uebung", [wissen("Einheit der Kraft?"), wissen("Einheit der Arbeit?"), rechnung("3 · 4 = ?")]);
    zeigeUebung(unit, fragen);
    assert.equal(s.heft.istHeft(fragen), false);
    // der Kurzcheck bleibt zum Antippen, auch mit Rechnungen
    const kurz = blatt("vorbereitung", rechnen);
    assert.equal(s.repo.getAssignment(kurz)!.mode, "test");
    zeigeUebung(unit, kurz);
    assert.equal(s.heft.istHeft(kurz), false);
    // dasselbe Blatt ohne Test-Paket: in Physik kein Heft
    const ohne = blatt(null, rechnen);
    zeigeUebung(unit, ohne);
    assert.equal(s.heft.istHeft(ohne), false);
    // der Probetest (läuft als Test) geht als Heft; was leer bleibt, zählt dort wie in jedem Test als falsch
    const probe = blatt("test", rechnen);
    assert.equal(s.repo.getAssignment(probe)!.mode, "test");
    zeigeUebung(unit, probe);
    assert.equal(s.heft.istHeft(probe), true, "auch der Probetest wird mit dem Stift geschrieben");
    const h = s.heft.getHeft(probe)!;
    // nur die erste Aufgabe ist bearbeitet
    assert.deepEqual(s.heft.gibAb(h, h.felder.map((f, i) => (i === 0 ? { ...f, striche: [[10, 20, 60, 80]] } : f)), [PNG]), { ok: true });
    await s.heft.warteAufHeft(probe);
    const g = s.heft.getHeft(probe)!;
    assert.equal(g.status, "geprueft", g.grund);
    assert.deepEqual(g.aufgaben.map((a) => a.urteil), ["richtig", "falsch", "falsch"]);
    assert.deepEqual(s.repo.listAttemptsForAssignment(probe).map((v) => v.answer), ["20", "(nicht bearbeitet)", "(nicht bearbeitet)"]);
    assert.ok(s.repo.getAssignment(probe)!.completed_at, "abgegeben ist abgegeben");
  } finally {
    ki.aus();
  }
});

test("niko 14.12.: eine Probeschularbeit zum Rechnen geht als Heft wie der Probetest; im Heft stehen die Teilfragen einer Sachaufgabe", async () => {
  const s = await setup();
  const { zeigeUebung } = await import("./tafel-senden");
  const { db } = await import("./db");
  const unit = s.units.getUnit(s.unit.id)!;
  const sach = draft({
    type: "sachaufgabe",
    prompt: "Ein Quader hat a = 12 cm, b = 9 cm und c = 8 cm.",
    data: { parts: [{ label: "a)", prompt: "Berechne die Flächendiagonale d₁.", kind: "zahl" }, { label: "b)", prompt: "Berechne die Raumdiagonale d.", kind: "zahl" }] },
    answer: { parts: [{ accepted: ["15 cm"] }, { accepted: ["17 cm"] }] },
  });
  const probe = (aufgaben: TaskDraft[]) => {
    const ws = s.repo.createWorksheet(
      { title: "Lena – Probeschularbeit", subject: "Mathematik", grade: 6, school_type: "Mittelschule", klasse: 2, topic: "Brüche", difficulty: "mittel", task_type: "mixed", kind: "ueberpruefung", source: "manuell", skill_ids: [BR], status: "freigegeben", student_id: s.sid },
      aufgaben,
    );
    const testId = s.repo.addTest({ student_id: s.sid, date: "2026-12-16", subject: "Mathematik", kind: "Schularbeit", topic: "", title: "2. SA", topics: ["Brüche"], grade: null, points: null, max_points: null, notes: "", skill_ids: [], teacher_id: s.teacher.id } as never);
    db().prepare("UPDATE worksheets SET probe_test_id = ? WHERE id = ?").run(testId, ws);
    return s.repo.assignWorksheet(ws, s.sid, "", s.unit.id, "test");
  };
  // ohne KI: wie bisher zum Tippen
  const ohneKi = probe([sach, ...AUFGABEN]);
  zeigeUebung(unit, ohneKi);
  assert.equal(s.heft.istHeft(ohneKi), false);
  const ki = await mitKi(LESUNG);
  try {
    const rechnen = probe([sach, ...AUFGABEN]);
    zeigeUebung(unit, rechnen);
    assert.equal(s.heft.istHeft(rechnen), true, "die Probeschularbeit wird mit dem Stift geschrieben");
    const h = s.heft.getHeft(rechnen)!;
    assert.equal(h.aufgaben[0].text, "Ein Quader hat a = 12 cm, b = 9 cm und c = 8 cm.\na) Berechne die Flächendiagonale d₁.\nb) Berechne die Raumdiagonale d.");
    // mehr Fragen zum Antippen als Rechnungen: bleibt zum Antippen
    const wahl = (prompt: string) => draft({ type: "mc", prompt, data: { options: ["ja", "nein"] }, answer: { correct: 0 } });
    const fragen = probe([wahl("A?"), wahl("B?"), wahl("C?"), AUFGABEN[0]]);
    zeigeUebung(unit, fragen);
    assert.equal(s.heft.istHeft(fragen), false);
    // die Nummer vom Blatt („12a“) bleibt auch bei einem Rechenweg
    const { normalizeTask } = await import("./builder");
    assert.equal(normalizeTask(draft({ type: "rechenweg", prompt: "Vereinfache.", data: { start: "2a + 3a", nummer: "12a" }, answer: { accepted: ["5a"], needWay: true } })).data.nummer, "12a");
    // die Lesung bekommt die Teilfragen mit
    const { angabeFuerLesung } = await import("./papier-einheit");
    assert.match(angabeFuerLesung(sach), /b\) Berechne die Raumdiagonale d\./);
  } finally {
    ki.aus();
  }
});

test("die erste falsche Zeile: die Lesung nennt sie, die App rechnet einen Rechenweg selbst nach; Zeit und Radieren je Aufgabe bleiben", async () => {
  const s = await setup();
  const ws = s.repo.createWorksheet(
    { title: "Lena – Gleichungen", subject: "Mathematik", grade: 6, school_type: "Mittelschule", klasse: 2, topic: "Gleichungen", difficulty: "mittel", task_type: "calc", kind: "uebung", source: "manuell", skill_ids: [BR], status: "freigegeben", student_id: s.sid },
    [
      draft({ type: "calc", prompt: "1/2 + 1/3 = ?", answer: { accepted: ["5/6"], mode: "value" } }),
      draft({ type: "rechenweg", prompt: "Löse die Gleichung.", data: { start: "3x + 7 = 22", variable: "x" }, answer: { accepted: ["5"] } }),
      draft({ type: "calc", prompt: "2/3 · 3/4 = ?", answer: { accepted: ["1/2"], mode: "value" } }),
      draft({ type: "calc", prompt: "1/4 + 1/4 = ?", answer: { accepted: ["1/2"], mode: "value" } }),
    ],
  );
  const aid = s.repo.assignWorksheet(ws, s.sid, "", s.unit.id);
  s.heft.alsHeft(aid);
  const ki = await mitKi({
    aufgaben: [
      // die Lesung nennt Zeile 2
      { nr: 1, antwort: "2/5", rechenweg: ["1/2 + 1/3", "= 2/5"], bewertung: "falsch", unsicher: false, grund: "Zähler und Nenner einzeln addiert.", fehlerzeile: 2, punkte: null },
      // die Lesung meint Zeile 3, die App rechnet nach: schon Zeile 2 stimmt nicht (22 − 7 ist 15)
      { nr: 2, antwort: "16/3", rechenweg: ["3x = 22 - 7", "3x = 16", "x = 16/3"], bewertung: "falsch", unsicher: false, grund: "Verrechnet.", fehlerzeile: 3, punkte: null },
      // eine Zeile, die es nicht gibt: keine
      { nr: 3, antwort: "6/7", rechenweg: ["2/3 · 3/4 = 6/7"], bewertung: "falsch", unsicher: false, grund: "Addiert statt multipliziert.", fehlerzeile: 4, punkte: null },
      // richtig: nie eine falsche Zeile, was immer die Lesung dazu sagt
      { nr: 4, antwort: "1/2", rechenweg: ["2/4", "= 1/2"], bewertung: "richtig", unsicher: false, grund: "", fehlerzeile: 1, punkte: null },
    ],
    anderes_blatt: false,
  });
  try {
    const h = s.heft.getHeft(aid)!;
    assert.equal(h.aufgaben[0].weg, undefined, "vor dem Prüfen gibt es keinen gelesenen Weg");
    // das Tablet zählt mit: Zeit und Radieren je Aufgabe; Unsinn wird auf die Seite gebracht
    const felder = h.felder.map((f, i) => ({ ...f, striche: [[10, 20, 60, 80]], ms: [95_000, 240_000, -5, 9e12][i], radiert: [0, 3, 1.4, 5000][i] }));
    assert.ok("version" in s.heft.speichereHeft(h, felder));
    assert.deepEqual(s.heft.getHeft(aid)!.felder.map((f) => [f.ms ?? 0, f.radiert ?? 0]), [[95_000, 0], [240_000, 3], [0, 1], [4 * 3_600_000, 999]]);
    assert.deepEqual(s.heft.gibAb(s.heft.getHeft(aid)!, felder, [PNG]), { ok: true });
    await s.heft.warteAufHeft(aid);
    const g = s.heft.getHeft(aid)!;
    assert.equal(g.status, "geprueft", g.grund);
    assert.deepEqual(g.aufgaben.map((a) => a.weg?.falsch ?? null), [2, 2, null, null]);
    assert.deepEqual(g.aufgaben[0].weg, { zeilen: ["1/2 + 1/3", "= 2/5"], falsch: 2, grund: "Zähler und Nenner einzeln addiert." });
    assert.equal(g.aufgaben[1].weg!.zeilen[1], "3x = 16");
    // die Zeit steht an der Antwort (für alle Auswertungen), das Radieren am Heft
    const zeit = new Map(s.repo.listAttemptsForAssignment(aid).map((v) => [v.task_id, v.time_ms]));
    assert.deepEqual(g.aufgaben.slice(0, 2).map((a) => zeit.get(a.taskId)), [95_000, 240_000]);
    assert.equal(g.felder[1].radiert, 3);
  } finally {
    ki.aus();
  }
});
