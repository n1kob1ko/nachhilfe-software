/**
 * Die Lösungen einer Gleichung zählen in jeder Reihenfolge (niko, 12.12.2026, live mit Yanghao: „x₁ = −1, x₂ = −9“ zu
 * x² + 10x + 9 = 0 war „teilweise richtig“, weil die Aufgabe „die kleinere Lösung“ zuerst wollte).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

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

const STUFEN = ["sehr leicht", "leicht", "mittel", "schwer", "sehr schwer"] as const;
const GLEICHUNGEN = ["mathe.os.gleichungen.quadratisch-einfach", "mathe.os.gleichungen.loesungsformel"];

const zwei = (blanks: string[][], extra: object = {}, prompt = "Löse mit der Lösungsformel: x^2 + 10x + 9 = 0\nx₁ = ___   x₂ = ___") => ({
  type: "cloze" as const,
  skillId: "mathe.os.gleichungen.loesungsformel",
  difficulty: "mittel" as const,
  prompt,
  data: {},
  answer: { blanks, mode: "value" as const, ...extra },
  solution: "",
  hints: [],
  errorMap: [{ answer: "1 | 9", label: "Vorzeichen von −p/2 falsch" }],
});

test("two solutions of an equation count in either order", async () => {
  const { checkAnswer } = await import("./tasks");
  const t = zwei([["-9"], ["-1"]], { reihenfolgeEgal: true });
  assert.equal(checkAnswer(t, JSON.stringify(["-9", "-1"])).correct, true);
  assert.equal(checkAnswer(t, JSON.stringify(["-1", "-9"])).correct, true, "Yanghao's answer: the same numbers, the other way round");
  assert.equal(checkAnswer(t, JSON.stringify(["−1", "−9"])).correct, true, "with the long minus of the tablet keyboard");
});

test("a wrong number is still wrong, and the gap the child typed it in is the one marked", async () => {
  const { checkAnswer } = await import("./tasks");
  const t = zwei([["-9"], ["-1"]], { reihenfolgeEgal: true });
  const eine = checkAnswer(t, JSON.stringify(["-1", "5"]));
  assert.equal(eine.correct, false);
  assert.deepEqual(eine.wrongGaps, [2], "−1 is one of the solutions, 5 is not");
  const vorn = checkAnswer(t, JSON.stringify(["5", "-9"]));
  assert.deepEqual(vorn.wrongGaps, [1]);
  const doppelt = checkAnswer(t, JSON.stringify(["-1", "-1"]));
  assert.equal(doppelt.correct, false, "the same solution twice is not both solutions");
  assert.deepEqual(doppelt.wrongGaps, [2]);
  assert.equal(checkAnswer(t, JSON.stringify(["-9", ""])).correct, false);
  assert.equal(checkAnswer(t, JSON.stringify(["4", "7"])).wrongGaps?.length, 2);
});

test("a double solution needs the number twice", async () => {
  const { checkAnswer } = await import("./tasks");
  const t = zwei([["3"], ["3"]], { reihenfolgeEgal: true });
  assert.equal(checkAnswer(t, JSON.stringify(["3", "3"])).correct, true);
  assert.equal(checkAnswer(t, JSON.stringify(["3", "-3"])).correct, false);
});

test("the typical error is found in either order", async () => {
  const { checkAnswer } = await import("./tasks");
  const t = zwei([["-9"], ["-1"]], { reihenfolgeEgal: true });
  assert.equal(checkAnswer(t, JSON.stringify(["1", "9"])).errorLabel, "Vorzeichen von −p/2 falsch");
  assert.equal(checkAnswer(t, JSON.stringify(["9", "1"])).errorLabel, "Vorzeichen von −p/2 falsch");
});

test("gaps that are not the solutions of one equation keep their order", async () => {
  const { checkAnswer } = await import("./tasks");
  const system = zwei([["2"], ["5"]], {}, "Löse das Gleichungssystem.\nx = ___   y = ___");
  assert.equal(checkAnswer(system, JSON.stringify(["2", "5"])).correct, true);
  assert.equal(checkAnswer(system, JSON.stringify(["5", "2"])).correct, false, "x = 5, y = 2 is another answer");
});

test("an exercise sent before the change („die kleinere Lösung“ in its text) counts either order too", async () => {
  const { checkAnswer } = await import("./tasks");
  const alt = zwei([["-9"], ["-1"]], {}, "Löse mit der Lösungsformel: x^2 + 10x + 9 = 0\nx₁ = ___ (die kleinere Lösung)   x₂ = ___");
  assert.equal(checkAnswer(alt, JSON.stringify(["-1", "-9"])).correct, true);
  assert.equal(checkAnswer(alt, JSON.stringify(["-1", "9"])).correct, false);
});

test("the generators for quadratic equations no longer ask for the smaller solution first, and take both orders", async () => {
  const { MATHE_GRUNDLAGEN } = await import("./mathe-grundlagen");
  const { checkAnswer } = await import("./tasks");
  for (const skillId of GLEICHUNGEN) {
    for (const diff of STUFEN) {
      for (let seed = 1; seed <= 30; seed++) {
        const t = MATHE_GRUNDLAGEN[skillId](mulberry32(seed), diff);
        const wo = `${skillId} ${diff} #${seed}: ${t.prompt}`;
        assert.ok(!/kleinere/.test(t.prompt), wo);
        assert.equal(t.answer.reihenfolgeEgal, true, wo);
        const werte = t.answer.blanks!.map((b) => b[0]);
        assert.equal(checkAnswer(t, JSON.stringify(werte)).correct, true, wo);
        assert.equal(checkAnswer(t, JSON.stringify([...werte].reverse())).correct, true, `the other way round: ${wo}`);
        assert.ok(!t.errorMap.some((e) => /vertauscht/.test(e.label)), `no „vertauscht“ error any more: ${wo}`);
        for (const e of t.errorMap) assert.equal(checkAnswer(t, JSON.stringify(e.answer.split(" | "))).correct, false, `typical error „${e.label}“ must stay wrong: ${wo}`);
      }
    }
  }
});

test("the error category looks only at the number that is no solution", async () => {
  const { suggestErrorType } = await import("./error-types");
  const t = zwei([["-9"], ["-1"]], { reihenfolgeEgal: true });
  // −1 in the first gap is a solution; 9 instead of −9 is a sign error, not two wrong numbers
  assert.equal(suggestErrorType(t, JSON.stringify(["-1", "9"]), null, "Mathematik"), suggestErrorType(zwei([["-9"], ["-1"]]), JSON.stringify(["9", "-1"]), null, "Mathematik"));
  assert.notEqual(suggestErrorType(t, JSON.stringify(["-1", "9"]), null, "Mathematik"), null);
});

test("Heft and paper: the app checks the read answer itself, in either order and however it is written", async () => {
  const { appUrteil } = await import("./papier-einheit");
  const t = zwei([["-9"], ["-1"]], { reihenfolgeEgal: true });
  assert.equal(appUrteil(t, "x₁ = −1, x₂ = −9"), "richtig");
  assert.equal(appUrteil(t, "x1 = -9; x2 = -1"), "richtig");
  assert.equal(appUrteil(t, "−1 und −9"), "richtig");
  assert.equal(appUrteil(t, "x₁ = –1, x₂ = –9"), "richtig", "read with a dash instead of a minus");
  assert.equal(appUrteil(t, "x₁=-1 x₂=-9"), "richtig");
  assert.equal(appUrteil(t, "x = −1 oder x = −9"), "richtig");
  assert.equal(appUrteil(t, "L = {−9; −1}"), "richtig");
  assert.equal(appUrteil(t, "x₁ = −1, x₂ = 9"), "teilweise", "one of the two solutions");
  assert.equal(appUrteil(t, "4; 7"), "falsch");
  assert.equal(appUrteil(t, "−1"), null, "only one number read: the reading decides, the app does not guess");
  assert.equal(appUrteil(t, "ungefähr minus eins"), null);
  // a double solution is often written once
  const doppel = zwei([["3"], ["3"]], { reihenfolgeEgal: true });
  assert.equal(appUrteil(doppel, "x = 3"), "richtig");
  assert.equal(appUrteil(doppel, "x₁ = 3, x₂ = 3"), "richtig");
  // gaps with a fixed order stay with the reading, as before
  assert.equal(appUrteil(zwei([["2"], ["5"]], {}, "x = ___   y = ___"), "x = 2, y = 5"), null);
});

test("the reading KI is told that the order does not matter", async () => {
  const { loesungFuerLesung, angabeFuerLesung } = await import("./papier-einheit");
  const t = zwei([["-9"], ["-1"]], { reihenfolgeEgal: true });
  assert.match(loesungFuerLesung({ ...t, solution: "x₁ = −9, x₂ = −1" }), /x₁ = −9, x₂ = −1\n.*Reihenfolge.*egal/);
  const alt = zwei([["-9"], ["-1"]], {}, "Löse: x^2 + 10x + 9 = 0\nx₁ = ___ (die kleinere Lösung)   x₂ = ___");
  assert.match(loesungFuerLesung(alt), /Reihenfolge.*egal/);
  assert.ok(!/kleinere/.test(angabeFuerLesung(alt)), "an old exercise does not tell the KI to want the smaller one first");
  const system = zwei([["2"], ["5"]], {}, "x = ___   y = ___");
  assert.ok(!/Reihenfolge/.test(loesungFuerLesung(system)));
  assert.equal(angabeFuerLesung(system), "x = ___   y = ___");
});

test("stored exercises lose „(die kleinere Lösung)“ and get the either-order mark when the app starts", async () => {
  const { openDatabase } = await import("./db");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "reihenfolge-"));
  const file = path.join(dir, "t.db");
  try {
    let conn = openDatabase(file);
    const ws = conn.prepare("INSERT INTO worksheets (title, subject, grade, difficulty, task_type) VALUES ('Lösungsformel', 'Mathematik', 9, 'mittel', 'cloze')").run().lastInsertRowid;
    const ins = conn.prepare("INSERT INTO tasks (worksheet_id, position, type, skill_id, difficulty, prompt, answer) VALUES (?, ?, 'cloze', ?, 'mittel', ?, ?)");
    const alt = ins.run(ws, 0, "mathe.os.gleichungen.loesungsformel", "Löse mit der Lösungsformel: x^2 + 10x + 9 = 0\nx₁ = ___ (die kleinere Lösung)   x₂ = ___", JSON.stringify({ blanks: [["-9"], ["-1"]], mode: "value" })).lastInsertRowid;
    const andere = ins.run(ws, 1, "mathe.gleichungssysteme.rechnerisch", "x = ___   y = ___", JSON.stringify({ blanks: [["2"], ["5"]], mode: "value" })).lastInsertRowid;
    conn.close();
    conn = openDatabase(file);
    const zeile = (id: number | bigint) => conn.prepare("SELECT prompt, answer FROM tasks WHERE id = ?").get(id) as { prompt: string; answer: string };
    assert.equal(zeile(alt).prompt, "Löse mit der Lösungsformel: x^2 + 10x + 9 = 0\nx₁ = ___   x₂ = ___");
    assert.deepEqual(JSON.parse(zeile(alt).answer), { blanks: [["-9"], ["-1"]], mode: "value", reihenfolgeEgal: true });
    assert.equal(zeile(andere).prompt, "x = ___   y = ___");
    assert.deepEqual(JSON.parse(zeile(andere).answer), { blanks: [["2"], ["5"]], mode: "value" });
    conn.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Mappe: with either order only the number that is no solution is marked, with a solution that is still missing", async () => {
  const { lueckenFuerMappe } = await import("./mappe");
  const t = zwei([["-9"], ["-1"]], { reihenfolgeEgal: true });
  assert.deepEqual(lueckenFuerMappe(t, { art: "luecken", werte: ["-1", "5"] }, { markieren: true, loesung: true }), [{ text: "-1" }, { text: "5", falsch: true, richtig: "-9" }]);
  assert.deepEqual(lueckenFuerMappe(t, { art: "luecken", werte: ["-1", "-9"] }, { markieren: true, loesung: true }), [{ text: "-1" }, { text: "-9" }]);
  // fixed order as before
  const system = zwei([["2"], ["5"]], {}, "x = ___   y = ___");
  assert.deepEqual(lueckenFuerMappe(system, { art: "luecken", werte: ["5", "2"] }, { markieren: true, loesung: true }), [
    { text: "5", falsch: true, richtig: "2" },
    { text: "2", falsch: true, richtig: "5" },
  ]);
});

test("an exercise from the KI or typed by the teacher: gaps named x₁ and x₂ are the solutions of one equation", async () => {
  const { checkAnswer, reihenfolgeEgal } = await import("./tasks");
  for (const zeile of ["x₁ = ___, x₂ = ___", "x1 = ___ und x2 = ___", "x_1 = ___\nx_2 = ___", "x₁ = ___   x₂ = ___   x₃ = ___"]) {
    const n = zeile.split("___").length - 1;
    const t = zwei(n === 3 ? [["1"], ["2"], ["3"]] : [["2"], ["3"]], {}, `Löse die Gleichung.\n${zeile}`);
    assert.equal(reihenfolgeEgal(t), true, zeile);
    assert.equal(checkAnswer(t, JSON.stringify(n === 3 ? ["3", "1", "2"] : ["3", "2"])).correct, true, zeile);
  }
  for (const zeile of ["x = ___   y = ___", "x₁ = ___   y₁ = ___", "a = ___ und x₂ = ___", "Die Summe ist ___ und x₁ = ___", "x₁ = ___"]) {
    const n = zeile.split("___").length - 1;
    assert.equal(reihenfolgeEgal(zwei(n === 1 ? [["2"]] : [["2"], ["3"]], {}, zeile)), false, zeile);
  }
});
