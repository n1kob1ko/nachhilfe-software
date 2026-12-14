/**
 * Hinweise zum Heft (lib/biko-heft-tipps.ts): Biko schlägt zu falschen Aufgaben eines geprüften Hefts den ersten Hinweis vor, die
 * Lehrkraft gibt frei (dann steht er am Tablet als „Tipp“) oder lässt ihn weg. Solange Hinweise warten, schickt Biko höchstens
 * TIPP_WARTE_S lang keine neue Übung. Ohne KI, alle Namen erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { TaskDraft } from "./tasks";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "biko-heft-tipps-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER"]) delete process.env[k];

const BR = "mathe.brueche.addieren";
const draft = (o: Partial<TaskDraft> & Pick<TaskDraft, "type" | "prompt" | "answer">): TaskDraft => ({ skillId: BR, skillIds: [BR], difficulty: "mittel", data: {}, solution: "", hints: [], errorMap: [], ...o });

test("Hinweise zum Heft: Biko schlägt vor, wartet auf die Lehrkraft, ein freigegebener steht am Tablet als Tipp", async () => {
  const repo = await import("./repo");
  const devices = await import("./devices");
  const units = await import("./units");
  const ab = await import("./einheit-ablauf");
  const heft = await import("./heft");
  const { db } = await import("./db");
  const biko = await import("./biko-unterricht");
  const tipps = await import("./biko-heft-tipps");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Lena Rechtl", grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  if (!devices.hasDevice(teacher.id)) devices.pairDevice(devices.createPairCode(teacher.id, teacher.id).code);
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik", at: Date.now() - 20 * 60_000 }).unit;
  const ws = repo.createWorksheet(
    { title: "Lena – Brüche addieren", subject: "Mathematik", grade: 6, school_type: "Mittelschule", klasse: 2, topic: "Brüche", difficulty: "mittel", task_type: "calc", kind: "uebung", source: "manuell", skill_ids: [BR], status: "freigegeben", student_id: sid },
    [
      draft({ type: "calc", prompt: "1/2 + 1/4 = ?", answer: { accepted: ["3/4"], mode: "value" }, hints: ["Mach die Nenner gleich."] }),
      draft({ type: "calc", prompt: "1/3 + 1/3 = ?", answer: { accepted: ["2/3"], mode: "value" }, hints: ["Bei gleichem Nenner addierst du nur die Zähler.", "Der Nenner bleibt 3."] }),
      draft({ type: "calc", prompt: "1/5 + 2/5 = ?", answer: { accepted: ["3/5"], mode: "value" } }),
    ],
  );
  assert.ok("ok" in biko.schalteEin(unit.id));
  const aid = repo.assignWorksheet(ws, sid, "", unit.id);
  heft.alsHeft(aid);
  ab.zumUeben(unit.id);
  const tasks = repo.listTasks(ws);
  const antwort = (i: number, answer: string, correct: boolean, feedback = "") =>
    repo.recordAttempt({ assignment_id: aid, task_id: tasks[i].id, student_id: sid, skill_id: BR, attempt_no: 1, answer, correct: correct ? 1 : 0, final: 1, time_ms: 1000, hints_used: 0, solution_viewed: 0, error_label: null, feedback, unit_id: unit.id } as never);
  antwort(0, "3/4", true);
  antwort(1, "2/6", false, "Nenner addiert.");
  antwort(2, "3/10", false, "Nenner addiert.");
  db().prepare("UPDATE hefte SET status = 'geprueft', updated_at = datetime('now') WHERE assignment_id = ?").run(aid);

  // nur die falsche Aufgabe mit einem Hinweis, und nur der erste Hinweis (der Denkanstoß)
  assert.deepEqual(tipps.tippVorschlaege(aid), [{ taskId: tasks[1].id, text: "Bei gleichem Nenner addierst du nur die Zähler.", fehler: "Nenner addiert." }]);

  const now = Date.now();
  const zuweisungen = () => db().prepare("SELECT COUNT(*) FROM assignments WHERE unit_id = ?").pluck().get(unit.id) as number;
  await biko.takt(unit.id, now);
  assert.ok(biko.protokoll(unit.id).some((e) => /^Zum Heft „.*“ schlage ich einen Hinweis vor\. Gib ihn hier oben frei/.test(e.text)));
  const s = biko.lehrerSicht(units.getUnit(unit.id)!);
  assert.deepEqual(s.tipps.map((t) => [t.nr, t.text, t.fehler]), [["2", "Bei gleichem Nenner addierst du nur die Zähler.", "Nenner addiert."]]);
  // noch nichts am Tablet, und Biko wartet (auch länger als die übliche Ruhe nach einem Heft)
  assert.equal(heft.getHeft(aid)!.aufgaben[1].hinweis, undefined);
  await biko.takt(unit.id, now + 100_000);
  assert.equal(zuweisungen(), 1);
  assert.equal(tipps.schlageTippsVor(aid, now), 0, "nicht zweimal");

  // die Lehrkraft ändert den Text und gibt frei: am Tablet als „Tipp“
  assert.equal(tipps.entscheideTipp(aid, tasks[1].id, "frei", "  Zähler addieren, Nenner bleibt.  ", now + 110_000), 1);
  assert.equal(heft.getHeft(aid)!.aufgaben[1].hinweis, "Tipp: Zähler addieren, Nenner bleibt.");
  assert.equal(heft.getHeft(aid)!.aufgaben[2].hinweis, undefined);
  assert.equal(biko.lehrerSicht(units.getUnit(unit.id)!).tipps.length, 0);
  // gleich danach bleibt das Heft noch stehen, damit Lena den Tipp liest
  await biko.takt(unit.id, now + 120_000);
  assert.equal(biko.lese(unit.id).daten.gesehen, null);
  assert.equal(tipps.entscheideTipp(aid, tasks[1].id, "frei", "   "), 0, "ein leerer Tipp wird nicht freigegeben");

  // ohne Entscheidung geht es nach TIPP_WARTE_S weiter
  db().prepare("INSERT INTO heft_tipps (assignment_id, task_id, text, status, at) VALUES (?, ?, 'x', 'vorschlag', ?)").run(aid, tasks[2].id, new Date(now + 120_000).toISOString());
  await biko.takt(unit.id, now + 130_000 + 50_000);
  assert.equal(biko.lese(unit.id).daten.gesehen, null, "wartet noch");
  await biko.takt(unit.id, now + 120_000 + tipps.TIPP_WARTE_S * 1000 + 1000);
  assert.equal(biko.lese(unit.id).daten.gesehen, aid, "dann bespricht Biko das Ergebnis wie sonst");
});
