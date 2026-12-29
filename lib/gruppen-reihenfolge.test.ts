/**
 * Die Wörter einer Zeile „Adjektive: ___, ___, ___“ zählen in jeder Reihenfolge (niko, 15.12.2026, live mit Eileen: „klein,
 * freundlich“ statt „freundlich, klein“ war falsch, weil die Aufgabe die Reihenfolge der Liste wollte). Ein Wort in der falschen
 * Zeile bleibt falsch. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { TaskDraft } from "./tasks";

process.env.DATABASE_PATH = ":memory:";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALT_SORTIEREN =
  "Sortiere die Wörter nach Wortarten. Schreib sie in der Reihenfolge, in der sie in der Liste stehen.\n" +
  "Blume – ohne – eine – hinter – freundlich – Ball – klein – zwischen – ein – Lehrer – einem – müde\n" +
  "Präpositionen: ___, ___, ___\nNomen: ___, ___, ___\nAdjektive: ___, ___, ___\nArtikel: ___, ___, ___";
const LOESUNG = ["ohne", "hinter", "zwischen", "Blume", "Ball", "Lehrer", "freundlich", "klein", "müde", "eine", "ein", "einem"];

const aufgabe = (prompt: string, blanks: string[][], extra: object = {}): TaskDraft => ({
  type: "cloze",
  skillId: "deutsch.wortarten",
  difficulty: "mittel",
  prompt,
  data: {},
  answer: { blanks, mode: "text", ...extra },
  solution: "",
  hints: [],
  errorMap: [],
});
const eileen = () => aufgabe(ALT_SORTIEREN, LOESUNG.map((w) => [w]));

test("Eileen's task: the words of one Wortart count in any order", async () => {
  const { checkAnswer, freieGruppen } = await import("./tasks");
  const t = eileen();
  assert.deepEqual(freieGruppen(t), [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [9, 10, 11],
  ]);
  const getauscht = [...LOESUNG];
  [getauscht[6], getauscht[7]] = ["klein", "freundlich"];
  assert.equal(checkAnswer(t, JSON.stringify(getauscht)).correct, true);
  const allesAnders = ["zwischen", "ohne", "hinter", "Lehrer", "Blume", "Ball", "müde", "klein", "freundlich", "einem", "eine", "ein"];
  assert.equal(checkAnswer(t, JSON.stringify(allesAnders)).correct, true);
});

test("a word in the wrong line stays wrong, and the message names the gaps the child filled in wrong", async () => {
  const { checkAnswer } = await import("./tasks");
  const t = eileen();
  // „klein“ bei den Nomen, „Lehrer“ bei den Adjektiven
  const vertauscht = ["ohne", "hinter", "zwischen", "Blume", "Ball", "klein", "freundlich", "Lehrer", "müde", "eine", "ein", "einem"];
  const r = checkAnswer(t, JSON.stringify(vertauscht));
  assert.equal(r.correct, false);
  assert.deepEqual(r.wrongGaps, [6, 8]);
  assert.match(r.feedback, /2 von 12 Lücken sind noch falsch \(Lücke 6, 8\)/);
  // an empty gap and a word twice: only one of the two counts
  const doppelt = ["ohne", "hinter", "zwischen", "Blume", "Ball", "Lehrer", "klein", "klein", "", "eine", "ein", "einem"];
  assert.deepEqual(checkAnswer(t, JSON.stringify(doppelt)).wrongGaps, [8, 9]);
});

test("the generator: no order asked, a group per Wortart, every order of a line is right", async () => {
  const wa = await import("./wortarten");
  const { checkAnswer } = await import("./tasks");
  const W = wa.WORTARTEN_SKILL;
  let gesehen = 0;
  for (const grade of [4, 5, 6, 8]) {
    const setting = wa.wortartenFor([W], grade);
    if (!setting) continue;
    for (const difficulty of ["sehr leicht", "leicht", "mittel", "schwer", "sehr schwer"] as const) {
      for (let v = 0; v < 24; v++) {
        const t = wa.wortartenTask({ skillId: W, setting, difficulty, category: "lueckentext", variant: v }, mulberry32(v * 31 + grade));
        if (t.type !== "cloze" || !t.answer.gruppen) continue;
        gesehen++;
        const wo = `${grade} ${difficulty} #${v}: ${t.prompt}`;
        assert.ok(!/Reihenfolge/.test(t.prompt), wo);
        const werte = t.answer.blanks!.map((b) => b[0]);
        // every line backwards
        const rueck = [...werte];
        for (const g of t.answer.gruppen) g.forEach((i, k) => (rueck[i] = werte[g[g.length - 1 - k]]));
        assert.equal(checkAnswer(t, JSON.stringify(rueck)).correct, true, wo);
        // two lines swap their first words: wrong (when the words differ)
        if (t.answer.gruppen.length > 1) {
          const [a, b] = [t.answer.gruppen[0][0], t.answer.gruppen[1][0]];
          if (werte[a].toLowerCase() !== werte[b].toLowerCase()) {
            const quer = [...werte];
            [quer[a], quer[b]] = [werte[b], werte[a]];
            assert.equal(checkAnswer(t, JSON.stringify(quer)).correct, false, `across lines: ${wo}`);
          }
        }
      }
    }
  }
  assert.ok(gesehen > 10, `only ${gesehen} tasks with groups`);
});

test("tasks from the KI or the teacher: a line „Nomen: ___, ___“ with words from the task is a group", async () => {
  const { checkAnswer, freieGruppen } = await import("./tasks");
  const finden = aufgabe("Schreib alle Nomen aus dem Satz heraus, in der Reihenfolge, in der sie im Satz stehen.\n„Der Hund läuft über die Wiese zum Bach.“\nNomen: ___, ___, ___", [["Hund"], ["Wiese"], ["Bach"]]);
  assert.deepEqual(freieGruppen(finden), [[0, 1, 2]]);
  assert.equal(checkAnswer(finden, JSON.stringify(["Bach", "Hund", "Wiese"])).correct, true);
  const ki = aufgabe("Ordne die Wörter zu: rennen, Haus, schön, singen\nVerben: ___; ___\nNomen: ___\nAdjektive: ___", [["rennen"], ["singen"], ["Haus"], ["schön"]]);
  assert.deepEqual(freieGruppen(ki), [[0, 1]]);
  assert.equal(checkAnswer(ki, JSON.stringify(["singen", "rennen", "Haus", "schön"])).correct, true);
  assert.equal(checkAnswer(ki, JSON.stringify(["singen", "Haus", "rennen", "schön"])).correct, false);
});

test("where the order is the task, it still counts", async () => {
  const { checkAnswer, freieGruppen } = await import("./tasks");
  const faelle: TaskDraft[] = [
    // the answers are not in the task: the order says which form is which
    aufgabe("Schreib die 2. und 3. Form.\ngo: ___, ___", [["went"], ["gone"]]),
    aufgabe("Steigere das Adjektiv.\nschön: ___, ___", [["schöner"], ["am schönsten"]]),
    // the task asks for an order
    aufgabe("Ordne die Zahlen der Größe nach: 7, 2, 5\nZahlen: ___, ___, ___", [["2"], ["5"], ["7"]], { mode: "value" }),
    aufgabe("Bring die Wörter in die richtige Reihenfolge: Hund, der, bellt\nSatz: ___, ___, ___", [["der"], ["Hund"], ["bellt"]]),
    aufgabe("Schreib die Namen alphabetisch: Ben, Anna, Carl\nNamen: ___, ___, ___", [["Anna"], ["Ben"], ["Carl"]]),
    // one label per gap
    aufgabe("Löse das Gleichungssystem.\nx = ___   y = ___", [["2"], ["5"]], { mode: "value" }),
    aufgabe("Setze ein: Der Hund ___ und der Bach ___.", [["bellt"], ["rauscht"]]),
  ];
  for (const t of faelle) {
    assert.deepEqual(freieGruppen(t), [], t.prompt);
    const werte = t.answer.blanks!.map((b) => b[0]);
    assert.equal(checkAnswer(t, JSON.stringify([...werte].reverse())).correct, false, t.prompt);
  }
});

test("Mappe and error category look at the line of the gap", async () => {
  const { lueckenFuerMappe } = await import("./mappe");
  const t = eileen();
  const werte = ["ohne", "hinter", "zwischen", "Blume", "Ball", "klein", "Lehrer", "freundlich", "müde", "eine", "ein", "einem"];
  const mappe = lueckenFuerMappe(t, { art: "luecken", werte }, { markieren: true, loesung: true })!;
  // „klein“ in the Nomen line is wrong, beside it the Nomen still missing; „Lehrer“ in the Adjektiv line, beside it „klein“
  assert.deepEqual(mappe[5], { text: "klein", falsch: true, richtig: "Lehrer" });
  assert.deepEqual(mappe[6], { text: "Lehrer", falsch: true, richtig: "klein" });
  assert.deepEqual(mappe[7], { text: "freundlich" });
  const richtig = [...LOESUNG];
  [richtig[6], richtig[7]] = ["klein", "freundlich"];
  assert.ok(lueckenFuerMappe(t, { art: "luecken", werte: richtig }, { markieren: true, loesung: true })!.every((e) => !e.falsch));
});

test("the reading KI for Heft and paper is told that the order inside a line does not matter", async () => {
  const { loesungFuerLesung } = await import("./papier-einheit");
  assert.match(loesungFuerLesung({ ...eileen(), solution: "Adjektive: freundlich, klein, müde" }), /Innerhalb einer Zeile .* egal/);
  assert.ok(!/Zeile/.test(loesungFuerLesung({ ...aufgabe("go: ___, ___", [["went"], ["gone"]]), solution: "went, gone" })));
});

test("stored Wortarten tasks lose the sentence about the order when the app starts", async () => {
  const { openDatabase } = await import("./db");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gruppen-"));
  const file = path.join(dir, "t.db");
  try {
    let conn = openDatabase(file);
    const ws = conn.prepare("INSERT INTO worksheets (title, subject, grade, difficulty, task_type) VALUES ('Wortarten', 'Deutsch', 5, 'mittel', 'cloze')").run().lastInsertRowid;
    const ins = conn.prepare("INSERT INTO tasks (worksheet_id, position, type, skill_id, difficulty, prompt, answer) VALUES (?, ?, 'cloze', 'deutsch.wortarten', 'mittel', ?, ?)");
    const a = ins.run(ws, 0, ALT_SORTIEREN, JSON.stringify({ blanks: LOESUNG.map((w) => [w]), mode: "text" })).lastInsertRowid;
    const b = ins.run(ws, 1, "Schreib alle Verben aus dem Satz heraus, in der Reihenfolge, in der sie im Satz stehen.\n„Er lacht und singt.“\nVerben: ___, ___", JSON.stringify({ blanks: [["lacht"], ["singt"]], mode: "text" })).lastInsertRowid;
    conn.close();
    conn = openDatabase(file);
    const prompt = (id: number | bigint) => (conn.prepare("SELECT prompt FROM tasks WHERE id = ?").get(id) as { prompt: string }).prompt;
    assert.ok(prompt(a).startsWith("Sortiere die Wörter nach Wortarten.\nBlume – ohne"), prompt(a));
    assert.ok(prompt(b).startsWith("Schreib alle Verben aus dem Satz heraus.\n„Er lacht"), prompt(b));
    conn.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("answers that were only wrong for the order inside a line count as right, once, and can be taken back", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const { werteGruppenNeu, werteVertauschteNeu, zuruecknehmen } = await import("./neu-werten");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Lea Beispiel", grade: 5, klasse: 1, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Deutsch"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const wid = repo.createWorksheet(
    { title: "Wortarten", subject: "Deutsch", grade: 5, school_type: "AHS", klasse: 1, topic: "Wortarten", difficulty: "mittel", task_type: "cloze", kind: "uebung", source: "manuell", skill_ids: ["deutsch.wortarten"], status: "freigegeben", student_id: sid },
    [eileen(), eileen(), eileen()],
  );
  const tasks = repo.listTasks(wid);
  const aid = repo.assignWorksheet(wid, sid, "");
  const antwort = (i: number, werte: string[], o: { final?: number; viewed?: number } = {}) =>
    repo.recordAttempt({ assignment_id: aid, task_id: tasks[i].id, student_id: sid, skill_id: tasks[i].skillId, attempt_no: 1, answer: JSON.stringify(werte), correct: 0, final: o.final ?? 1, time_ms: 0, hints_used: 0, solution_viewed: o.viewed ?? 0, error_label: null, feedback: "2 von 12 Lücken sind noch falsch (Lücke 7, 8).", teacher_id: teacher.id, review: null });
  const getauscht = [...LOESUNG];
  [getauscht[6], getauscht[7]] = ["klein", "freundlich"];
  const wirklichFalsch = [...LOESUNG];
  [wirklichFalsch[5], wirklichFalsch[6]] = ["freundlich", "Lehrer"];
  const neu = antwort(0, getauscht);
  const bleibt = antwort(1, wirklichFalsch);
  const angesehen = antwort(2, getauscht, { viewed: 1 });
  werteVertauschteNeu(); // the first re-grade (equations) does not touch them
  assert.equal(repo.getAttempt(neu)!.correct, 0);
  assert.equal(werteGruppenNeu(), 1);
  assert.equal(repo.getAttempt(neu)!.correct, 1);
  assert.equal(repo.getAttempt(bleibt)!.correct, 0);
  assert.equal(repo.getAttempt(angesehen)!.correct, 0);
  assert.equal(werteGruppenNeu(), 0, "only once");
  assert.equal(zuruecknehmen("gruppen"), 1);
  const z = repo.getAttempt(neu)!;
  assert.deepEqual([z.correct, z.feedback], [0, "2 von 12 Lücken sind noch falsch (Lücke 7, 8)."]);
});
