import assert from "node:assert/strict";
import test from "node:test";
import { BRUCHTERME_KUERZEN, BRUCHTERME_RECHNEN, bruchtermAufgabe, mono } from "./bruchterme";
import { DIFFICULTIES } from "./curriculum";
import { rechenwegTask } from "./generators-mathe";
import { checkOwnSolution, gradeMathTask } from "./math-task";

const way = (steps: string[], result = "") => JSON.stringify({ steps, result });

test("mono: Zahl, x und Potenz wie im Heft", () => {
  assert.equal(mono(4, 1), "4x");
  assert.equal(mono(1, 2), "x^2");
  assert.equal(mono(-1, 1), "−x");
  assert.equal(mono(6, 0), "6");
  assert.equal(mono(-5, 0), "−5");
});

test("Bruchterme: jede Aufgabe prüft ihren eigenen Musterweg, in jeder Schwierigkeit", () => {
  let seed = 7;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const s of [BRUCHTERME_KUERZEN, BRUCHTERME_RECHNEN])
    for (const d of DIFFICULTIES)
      for (let i = 0; i < 40; i++) {
        const t = bruchtermAufgabe(s, d, rng);
        assert.ok(t, `${s} ${d}`);
        assert.equal(t.type, "rechenweg");
        assert.equal(checkOwnSolution(t), null, `${s}: ${t.data.start}`);
        assert.equal(gradeMathTask(t, way(t.solutionSteps ?? [], t.answer.accepted![0])).check.correct, true, `eigener Weg richtig: ${t.data.start} → ${t.answer.accepted![0]}`);
        assert.match(t.solution, /Bedingung: /);
        assert.ok(!t.errorMap.some((e) => e.answer === t.answer.accepted![0]), "kein Fehlerbild mit dem richtigen Ergebnis");
      }
});

test("Bruchterme: der Rechenweg-Generator liefert sie (nicht mehr nur Ankreuzen)", () => {
  const t = rechenwegTask(BRUCHTERME_RECHNEN, "mittel");
  assert.ok(t && t.type === "rechenweg" && t.data.start);
  const k = rechenwegTask(BRUCHTERME_KUERZEN, "leicht");
  assert.ok(k && /Bedingung/.test(k.prompt));
});

test("Bruchterme: ein falsches Ergebnis zählt nicht", () => {
  let seed = 3;
  const t = bruchtermAufgabe(BRUCHTERME_RECHNEN, "mittel", () => (seed = (seed * 16807) % 2147483647) / 2147483647)!;
  assert.equal(gradeMathTask(t, way([], "1/(7x)")).check.correct, false);
});
