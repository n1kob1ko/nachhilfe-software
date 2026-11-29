/**
 * Keine Vorlagen statt Aufgaben (niko 29.11.2026, „Gleichungen › Probe machen“ kam als „Erfinde eine eigene Aufgabe zu …“):
 * eine Mathe-Teilfähigkeit ohne eigenen Generator bekommt Rechenwege vom Generator der Oberfähigkeit; bleiben nur Vorlagen, erstellt
 * die KI die Aufgaben, wenn sie darf. Kein Schlüssel, kein Aufruf nach außen: der Transport wird ersetzt. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER", "AI_DISABLED", "AI_MONTHLY_BUDGET_USD", "AI_MONTHLY_BUDGET_EUR", "ANTHROPIC_MONTHLY_BUDGET_USD", "AI_STUDENT_WARN_EUR", "AI_STUDENT_LIMIT_EUR"])
  delete process.env[k];

const OHNE = "mathe.vs.addsub.zr1000";
const USAGE = { input: 2_000, output: 1_500, cacheWrite: 0, cacheRead: 0, reasoning: 0 };
const kiAufgabe = (prompt: string, antwort: string) => ({
  category: "rechnen", format: "calc", skill_ids: [OHNE], topic: "Zahlen", difficulty: "mittel", prompt, passage: null, options: null, correct_option: null,
  accepted_answers: [antwort], numeric: true, blanks: null, sample_answer: null, steps: null, case_sensitive: null, faulty_text: null, corrected_text: null, text_errors: null,
  answer_lines: null, math_start: null, variable: null, result_unit: null, result_form: null, round_to: null, parts: null, criteria: ["Rechengesetze"], solution: "Geschickt zusammenfassen.", solution_steps: [], estimated_time_sec: 60, hints: ["Was passt zusammen?"], common_errors: [],
});
const NEU = { tasks: [kiAufgabe("Rechne geschickt: 25 · 7 · 4", "700"), kiAufgabe("Rechne geschickt: 38 + 47 + 62", "147"), kiAufgabe("Rechne geschickt: 125 · 13 · 8", "13000")] };

test("Probe machen: Gleichungen mit Probe statt „Erfinde eine eigene Aufgabe“", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const { generatorAufgaben } = await import("./service");
  const { istErklaerVorlage } = await import("./generators");
  const s = repo.getSkill("mathe.gleichungen.einfach.probe")!;
  const ts = generatorAufgaben({ subject: "Mathematik", schoolType: "Gymnasium", klasse: 4, skillIds: [s.id], difficulty: "mittel", count: 6, taskType: "mixed", seed: 3 }, [s]);
  assert.ok(ts.length >= 4);
  for (const t of ts) {
    assert.equal(t.type, "rechenweg");
    assert.equal(t.skillId, s.id);
    assert.match(t.prompt, /Probe/);
    assert.equal(istErklaerVorlage(t.prompt), false);
  }
});

test("nurVorlagen: leer oder mindestens die Hälfte Vorlagen", async () => {
  const { nurVorlagen } = await import("./cockpit");
  const v = { prompt: "Erfinde eine eigene Aufgabe zu „X“ und löse sie Schritt für Schritt." };
  const echt = { prompt: "Löse: 2x + 3 = 7" };
  assert.equal(nurVorlagen([]), true);
  assert.equal(nurVorlagen([v, v]), true);
  assert.equal(nurVorlagen([v, echt]), true);
  assert.equal(nurVorlagen([v, echt, echt]), false);
});

test("Übungen senden: nur Vorlagen → die KI erstellt die Aufgaben; ohne KI bleibt es wie bisher", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const router = await import("./ai/router");
  const { sendeAusGenerator } = await import("./cockpit");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Mira Probe", grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;

  // ohne KI: die Vorlagen wie bisher (nichts geht nach außen)
  const ohne = await sendeAusGenerator(unit.id, OHNE, teacher.id);
  assert.ok(!("fehler" in ohne));
  assert.equal(repo.getWorksheet(ohne.worksheetId)!.source, "generator");

  process.env.ANTHROPIC_API_KEY = "test-nicht-echt";
  router.resetRouter();
  let gefragt = 0;
  router.setTransport(async (req) => {
    gefragt++;
    return { parsed: NEU, refusal: false, model: req.model, usage: USAGE };
  });
  try {
    const mit = await sendeAusGenerator(unit.id, OHNE, teacher.id);
    assert.ok(!("fehler" in mit));
    assert.equal(gefragt, 1, "eine Anfrage");
    assert.equal(repo.getWorksheet(mit.worksheetId)!.source, "ki");
    const prompts = repo.listTasks(mit.worksheetId).map((t) => t.prompt);
    assert.ok(prompts.some((p) => p.includes("25 · 7 · 4")), prompts.join(" / "));
    // ein Thema mit echten Aufgaben fragt die KI nicht
    const vorher = gefragt;
    await sendeAusGenerator(unit.id, "mathe.brueche.kuerzen", teacher.id);
    assert.equal(gefragt, vorher);
  } finally {
    router.setTransport(null);
    delete process.env.ANTHROPIC_API_KEY;
  }
});
