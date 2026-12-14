/**
 * niko, 14.12.2026: im Heft stand „5. Eine quadratische Pyramide hat die Grundkante a = 16 cm und die Höhe h = 15 cm.“ ohne Frage.
 * Die Aufgabe war eine Sachaufgabe; ihre Fragen stehen in den Teilfragen a), b), c), und das Heft zeigte nur die Angabe.
 * Alle Namen sind erfunden; kein Schlüssel, kein Aufruf nach außen.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { TaskDraft } from "./tasks";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "frage-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER", "AI_DISABLED"]) delete process.env[k];

const PYRAMIDE = "Eine quadratische Pyramide hat die Grundkante a = 16 cm und die Höhe h = 15 cm.";
const SK = "mathe.brueche.addieren";
const sach: TaskDraft = {
  skillId: SK,
  skillIds: [SK],
  difficulty: "mittel",
  type: "sachaufgabe",
  prompt: PYRAMIDE,
  data: {
    parts: [
      { label: "a)", prompt: "Berechne die Höhe der Seitenfläche hₐ.", kind: "zahl" },
      { label: "b)", prompt: "Berechne die Oberfläche.", kind: "zahl" },
      { label: "", prompt: "Wie viel Liter passen hinein?", kind: "zahl" },
    ],
  },
  answer: { parts: [{ accepted: ["17 cm"] }, { accepted: ["800 cm²"] }, { accepted: ["1,28 l"] }] },
  solution: "",
  hints: [],
  errorMap: [],
};

test("frageText: eine Sachaufgabe zeigt ihre Teilfragen unter der Angabe", async () => {
  const { frageText } = await import("./cockpit");
  assert.equal(frageText(sach), `${PYRAMIDE}\na) Berechne die Höhe der Seitenfläche hₐ.\nb) Berechne die Oberfläche.\nc) Wie viel Liter passen hinein?`);
  assert.equal(frageText({ prompt: "1/2 + 1/4 = ?", data: {} }), "1/2 + 1/4 = ?", "sonst wie bisher");
});

test("Heft: die Sachaufgabe steht mit ihren Fragen auf der Seite (und so liest sie auch die KI)", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const heft = await import("./heft");
  const { angabeFuerLesung } = await import("./papier-einheit");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Timo Kante", grade: 8, klasse: 4, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik", at: Date.now() - 10 * 60_000 }).unit;
  const ws = repo.createWorksheet(
    { title: "Timo – Pyramide", subject: "Mathematik", grade: 8, school_type: "AHS", klasse: 4, topic: "Pyramide", difficulty: "mittel", task_type: "sachaufgabe", kind: "uebung", source: "manuell", skill_ids: [SK], status: "freigegeben", student_id: sid },
    [sach],
  );
  const aid = repo.assignWorksheet(ws, sid, "", unit.id);
  heft.alsHeft(aid);
  const text = heft.getHeft(aid)!.aufgaben[0].text;
  assert.match(text, /^Eine quadratische Pyramide/);
  assert.match(text, /\na\) Berechne die Höhe der Seitenfläche hₐ\.\nb\) Berechne die Oberfläche\.\nc\) Wie viel Liter passen hinein\?$/);
  assert.match(angabeFuerLesung(repo.listTasks(ws)[0]), /b\) Berechne die Oberfläche/);
});

test("hatFragestellung: lange Angabe ohne Frage und ohne Auftrag fehlt; kurze Rechnungen und Aufträge gelten", async () => {
  const { hatFragestellung } = await import("./fragestellung");
  assert.equal(hatFragestellung(PYRAMIDE), false);
  assert.equal(hatFragestellung(`${PYRAMIDE} Berechne das Volumen.`), true);
  assert.equal(hatFragestellung(`${PYRAMIDE} Wie hoch ist die Seitenkante?`), true);
  assert.equal(hatFragestellung("Lena kauft 3 Hefte zu je 2 €. Gesucht ist der Preis."), true);
  assert.equal(hatFragestellung("3/4 + 1/2"), true);
  assert.equal(hatFragestellung("2x + 3 = 7"), true);
  assert.equal(hatFragestellung("Löse die Gleichung."), true);
  assert.equal(hatFragestellung("Vereinfache: (a + b)² − 2ab"), true);
  assert.equal(hatFragestellung("A rectangle is 8 cm long and 5 cm wide. Calculate its area."), true);
  assert.equal(hatFragestellung(""), false);
});
