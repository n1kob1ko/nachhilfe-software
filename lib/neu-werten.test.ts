/**
 * Einmal neu werten (lib/neu-werten.ts): Antworten, die vor dem 12.12.2026 nur wegen der Reihenfolge der Lösungen falsch oder
 * teilweise richtig waren, zählen als richtig. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import test from "node:test";
import type { TaskDraft } from "./tasks";

process.env.DATABASE_PATH = ":memory:";

const LF = "mathe.os.gleichungen.loesungsformel";
const GS = "mathe.gleichungssysteme.rechnerisch";
const draft = (o: Partial<TaskDraft> & Pick<TaskDraft, "prompt" | "answer">): TaskDraft => ({ type: "cloze", skillId: LF, skillIds: [LF], difficulty: "mittel", data: {}, solution: "", hints: [], errorMap: [], ...o });
const AUFGABEN: TaskDraft[] = [
  draft({ prompt: "Löse mit der Lösungsformel: x^2 + 10x + 9 = 0\nx₁ = ___   x₂ = ___", answer: { blanks: [["-9"], ["-1"]], mode: "value", reihenfolgeEgal: true } }),
  draft({ prompt: "Löse mit der Lösungsformel: x^2 + 15x + 54 = 0\nx₁ = ___   x₂ = ___", answer: { blanks: [["-9"], ["-6"]], mode: "value", reihenfolgeEgal: true } }),
  draft({ prompt: "Löse mit der Lösungsformel: x^2 + 4x − 32 = 0\nx₁ = ___   x₂ = ___", answer: { blanks: [["-8"], ["4"]], mode: "value", reihenfolgeEgal: true } }),
  draft({ skillId: GS, skillIds: [GS], prompt: "Löse das Gleichungssystem.\nx = ___   y = ___", answer: { blanks: [["2"], ["5"]], mode: "value" } }),
];

async function setup() {
  const { resetForTests, db } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Jonas Wurzel", grade: 9, klasse: 5, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const wid = repo.createWorksheet(
    { title: "Lösungsformel", subject: "Mathematik", grade: 9, school_type: "AHS", klasse: 5, topic: "Quadratische Gleichungen", difficulty: "mittel", task_type: "cloze", kind: "uebung", source: "manuell", skill_ids: [LF, GS], status: "freigegeben", student_id: sid },
    AUFGABEN,
  );
  const tasks = repo.listTasks(wid);
  const aid = repo.assignWorksheet(wid, sid, "");
  /** Eine endgültige Antwort, wie sie vor der Änderung gespeichert wurde. */
  const antwort = (i: number, answer: string, o: { review?: "teilweise" | "falsch" | "offen" | null; final?: number; nr?: number; correct?: number; viewed?: number } = {}) => {
    const id = repo.recordAttempt({
      assignment_id: aid,
      task_id: tasks[i].id,
      student_id: sid,
      skill_id: tasks[i].skillId,
      attempt_no: o.nr ?? 1,
      answer,
      correct: o.correct ?? 0,
      final: o.final ?? 1,
      time_ms: 0,
      hints_used: 0,
      solution_viewed: o.viewed ?? 0,
      error_label: o.review ? null : "Lösungen vertauscht: zuerst die kleinere",
      feedback: o.review ? "Reihenfolge vertauscht" : "1 von 2 Lücken sind noch falsch (Lücke 1).",
      teacher_id: teacher.id,
      review: o.review === "offen" ? "offen" : null,
    });
    if (o.review && o.review !== "offen") repo.setAttemptReview(id, o.review, teacher.id);
    return id;
  };
  return { db, repo, teacher, sid, aid, tasks, antwort };
}

test("answers that were only wrong for the order of the solutions count as right, once", async () => {
  const s = await setup();
  const { werteVertauschteNeu, zuruecknehmen } = await import("./neu-werten");
  const { taskScore } = await import("./mastery");
  // the three answers of the lesson: read in the Heft as „teilweise“, and one typed the other way round
  const heft1 = s.antwort(0, "x₁ = −1, x₂ = −9", { review: "teilweise" });
  const heft2 = s.antwort(1, "x1 = -6; x2 = -9", { review: "falsch" });
  const getippt = s.antwort(2, JSON.stringify(["4", "-8"]));
  assert.deepEqual([heft1, heft2, getippt].map((id) => taskScore(s.repo.getAttempt(id)!)), [0.5, 0, 0]);

  assert.equal(werteVertauschteNeu(), 3);
  for (const id of [heft1, heft2]) {
    const a = s.repo.getAttempt(id)!;
    assert.equal(a.correct, 1);
    assert.equal(a.review, "richtig");
    assert.equal(a.feedback, "");
  }
  const t = s.repo.getAttempt(getippt)!;
  assert.equal(t.correct, 1);
  assert.equal(t.review, null, "a typed answer stays an answer the app checked");
  assert.equal(t.error_label, null);
  assert.deepEqual([heft1, heft2, getippt].map((id) => taskScore(s.repo.getAttempt(id)!)), [1, 1, 1], "the Lernstand counts them as right at the first try");

  // only once: a later run changes nothing, also not a grade the teacher sets afterwards
  s.repo.setAttemptReview(heft1, "falsch", s.teacher.id);
  assert.equal(werteVertauschteNeu(), 0);
  assert.equal(s.repo.getAttempt(heft1)!.review, "falsch");

  // and it can be taken back: every changed answer is exactly as it was
  s.repo.setAttemptReview(heft1, "richtig", s.teacher.id);
  assert.equal(zuruecknehmen(), 3);
  const z1 = s.repo.getAttempt(heft1)!;
  assert.deepEqual([z1.correct, z1.review, z1.feedback], [0, "teilweise", "Reihenfolge vertauscht"]);
  const z3 = s.repo.getAttempt(getippt)!;
  assert.deepEqual([z3.correct, z3.review, z3.error_label, z3.feedback], [0, null, "Lösungen vertauscht: zuerst die kleinere", "1 von 2 Lücken sind noch falsch (Lücke 1)."]);
});

test("everything else stays as it is", async () => {
  const s = await setup();
  const { werteVertauschteNeu } = await import("./neu-werten");
  const bleibt = [
    s.antwort(0, "x₁ = −1, x₂ = 9", { review: "teilweise" }), // one number is wrong
    s.antwort(1, JSON.stringify(["-6", "-6"])), // the same solution twice
    s.antwort(2, "ungefähr vier und minus acht", { review: "falsch" }), // not readable as numbers
    s.antwort(3, JSON.stringify(["5", "2"])), // x and y keep their order
  ];
  const offen = s.antwort(0, "x₁ = −1, x₂ = −9", { review: "offen", nr: 2 }); // waits for the teacher
  const angesehen = s.antwort(1, JSON.stringify(["-6", "-9"]), { viewed: 1, nr: 2 }); // solution looked at
  const zwischen = s.antwort(2, JSON.stringify(["4", "-8"]), { final: 0, nr: 2 }); // not the answer that counts
  const vorher = [...bleibt, offen, angesehen, zwischen].map((id) => s.repo.getAttempt(id));
  assert.equal(werteVertauschteNeu(), 0);
  assert.deepEqual([...bleibt, offen, angesehen, zwischen].map((id) => s.repo.getAttempt(id)), vorher);
});

test("an exercise outside a unit gets its automatic documentation again", async () => {
  const s = await setup();
  const { werteVertauschteNeu } = await import("./neu-werten");
  const { documentAssignment } = await import("./autodoc");
  s.antwort(0, JSON.stringify(["-1", "-9"]));
  documentAssignment(s.aid);
  const vorher = s.repo.getLessonForAssignment(s.aid)!;
  assert.equal(werteVertauschteNeu(), 1);
  const danach = s.repo.getLessonForAssignment(s.aid)!;
  assert.equal(danach.id, vorher.id);
  assert.match(vorher.activities, /0 richtig/);
  assert.match(danach.activities, /1 richtig/);
});
