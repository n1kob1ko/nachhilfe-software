/**
 * Fälle bestimmen (niko 17.12.2026, zwei Bildschirmfotos aus Einheiten):
 * 1. „Der Trainer zeigt ___ (mein) Lehrerin das Foto.“ Das Kind schrieb „meiner Lehrerin“: richtig, das Nomen nach der
 *    Lücke nur mitgeschrieben. Das zählt jetzt; „meinen Lehrerin“ bleibt falsch, mit dem Fehler zu „meinen“.
 * 2. „Das ist die Tasche ___ (der) Trainerin.“ In der Klammer stand schon die Lösung. Jetzt steht dort der Begleiter im
 *    Nominativ („(die) Trainerin“), und ein Satz, bei dem auch der die Lösung wäre („für ___ (die) Oma“), kommt nicht.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { DIFFICULTIES } from "./curriculum";
import { deutschAufgabe } from "./deutsch-satzlehre";
import { clozeTask } from "./generators";
import { checkAnswer, GAP, woerterNachLuecke, type TaskDraft } from "./tasks";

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

const aufgabe = (prompt: string, blanks: string[][], errorMap: TaskDraft["errorMap"] = []): Pick<TaskDraft, "type" | "data" | "answer" | "errorMap" | "prompt"> => ({
  type: "cloze",
  prompt,
  data: {},
  answer: { blanks, mode: "text" },
  errorMap,
});

test("das Nomen nach der Lücke mitgeschrieben: richtig, wenn der Begleiter stimmt", () => {
  const t = aufgabe("Setze das Wort in Klammern im richtigen Fall ein.\nDer Trainer zeigt ___ (meine) Lehrerin das Foto.", [["meiner"]], [
    { answer: "meinen", label: "Akkusativ statt Dativ" },
  ]);
  assert.equal(checkAnswer(t, JSON.stringify(["meiner Lehrerin"])).correct, true);
  assert.equal(checkAnswer(t, JSON.stringify(["Meiner lehrerin"])).correct, true);
  assert.equal(checkAnswer(t, JSON.stringify(["meiner Lehrerin das Foto"])).correct, true);
  assert.equal(checkAnswer(t, JSON.stringify(["meiner"])).correct, true);
  const falsch = checkAnswer(t, JSON.stringify(["meinen Lehrerin"]));
  assert.equal(falsch.correct, false);
  assert.equal(falsch.errorLabel, "Akkusativ statt Dativ");
  assert.equal(checkAnswer(t, JSON.stringify(["Lehrerin"])).correct, false);
  assert.equal(checkAnswer(t, JSON.stringify(["meiner Trainerin"])).correct, false);
});

test("mehrere Lücken und ein Adjektiv dazwischen", () => {
  const t = aufgabe("Setze ein: Wir helfen ___ alten Frau. Sie schenkt ___ Bruder ___ Ball. (ihr, ein)", [["der"], ["ihrem"], ["einen"]]);
  assert.equal(checkAnswer(t, JSON.stringify(["der alten Frau", "ihrem Bruder", "einen Ball"])).correct, true);
  assert.equal(checkAnswer(t, JSON.stringify(["der alten", "ihrem", "einen"])).correct, true);
  assert.deepEqual(checkAnswer(t, JSON.stringify(["die alten Frau", "ihrem Bruder", "einen"])).wrongGaps, [1]);
});

test("Endungen und Zahlen bleiben, wie sie sind", () => {
  const zahl: Pick<TaskDraft, "type" | "data" | "answer" | "errorMap" | "prompt"> = { ...aufgabe("Es sind ___ Äpfel.", [["3"]]), answer: { blanks: [["3"]], mode: "value" } };
  assert.equal(checkAnswer(zahl, JSON.stringify(["3 Äpfel"])).correct, false);
});

test("woerterNachLuecke überspringt die Klammer und hört am Satzende auf", () => {
  assert.deepEqual(woerterNachLuecke(`Der Trainer zeigt ${GAP} (mein) Lehrerin das Foto.`, 0), ["Lehrerin", "das", "Foto"]);
  assert.deepEqual(woerterNachLuecke(`Das ist die Tasche ${GAP} (die) Trainerin. Und dann`, 0), ["Trainerin"]);
  assert.deepEqual(woerterNachLuecke(`Ich gehe mit ${GAP}.`, 0), []);
  assert.deepEqual(woerterNachLuecke(`Ich gehe mit ${GAP}`, 1), []);
});

/** Die Wörter in Klammern gleich nach den Lücken und die richtigen Antworten dazu. */
function klammern(t: TaskDraft): { cue: string; richtig: string[] }[] {
  const teile = t.prompt.split(GAP);
  return teile.slice(1).flatMap((rest, i) => {
    const m = rest.match(/^\s*\(([^)]*)\)/);
    return m ? [{ cue: m[1], richtig: t.answer.blanks?.[i] ?? [] }] : [];
  });
}

test("Fälle bestimmen: das Wort in Klammern ist nie schon die Lösung", () => {
  let gesehen = 0;
  const cues = new Set<string>();
  for (const d of DIFFICULTIES) {
    for (let seed = 1; seed <= 400; seed++) {
      const rng = mulberry32(seed);
      for (const t of [deutschAufgabe("deutsch.grammatik.faelle", "cloze", d, rng), clozeTask("deutsch.grammatik.faelle", d, rng)]) {
        if (!t) continue;
        for (const k of klammern(t)) {
          gesehen++;
          cues.add(k.cue);
          assert.ok(!k.richtig.some((r) => r.toLowerCase() === k.cue.toLowerCase()), `${t.prompt} → ${k.richtig.join("/")}`);
        }
      }
    }
  }
  assert.ok(gesehen > 500, `nur ${gesehen} Lücken mit Klammer`);
  // der Begleiter so, wie er im Nominativ vor dem Nomen steht
  for (const c of ["die", "meine", "der", "mein"]) assert.ok(cues.has(c), `„(${c})“ kommt nie vor`);
});

test("Fälle bestimmen: weibliches Nomen im Dativ oder Genitiv zeigt den Nominativ in der Klammer", () => {
  let gefunden = 0;
  for (let seed = 1; seed <= 600 && gefunden < 5; seed++) {
    const t = deutschAufgabe("deutsch.grammatik.faelle", "cloze", "schwer", mulberry32(seed));
    if (!t) continue;
    const m = t.prompt.match(/___ \((die|meine)\) (\p{L}+)/u);
    if (m && ["der", "meiner"].includes(t.answer.blanks![0][0])) {
      gefunden++;
      assert.match(t.solution, new RegExp(`${t.answer.blanks![0][0]} ${m[2]}`, "i"));
    }
  }
  assert.ok(gefunden >= 5);
});
