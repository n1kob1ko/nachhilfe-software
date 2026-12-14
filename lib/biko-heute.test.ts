/**
 * „Biko heute“ (lib/biko-heute.ts, niko 14.12.2026): ein Tag Einheit für Einheit, längste Stille, Log-Zeile ohne Namen.
 * Alle Namen sind erfunden, keine KI.
 */
import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";
for (const k of ["ANTHROPIC_API_KEY", "OPENROUTER_API_KEY", "AI_PROVIDER"]) delete process.env[k];

const MIN = 60_000;

test("längste Stille: Lücken zwischen Tätigkeiten, am Anfang und am Ende; kurze zählen nicht", async () => {
  const { laengsteStille } = await import("./biko-heute");
  const b = 0;
  const s = 160 * MIN;
  // vier Hefte 33–46 min, dann bis zum Schluss nichts (wie Anastasia am 13.12.)
  assert.deepEqual(laengsteStille(b, s, [[33 * MIN, 36 * MIN], [36 * MIN, 39 * MIN], [40 * MIN, 43 * MIN], [43 * MIN, 46 * MIN]]), { von: 46 * MIN, bis: s, ms: 114 * MIN });
  // ohne jede Tätigkeit: die ganze Einheit
  assert.deepEqual(laengsteStille(b, 30 * MIN, []), { von: 0, bis: 30 * MIN, ms: 30 * MIN });
  // nur kurze Lücken (unter 10 min): keine Stille
  assert.equal(laengsteStille(b, 30 * MIN, [[5 * MIN, 12 * MIN], [15 * MIN, 25 * MIN]]), null);
  // Punkte (Antworten) teilen eine Lücke; überlappende Bereiche
  assert.deepEqual(laengsteStille(b, 60 * MIN, [[30 * MIN, 30 * MIN], [0, 20 * MIN], [10 * MIN, 25 * MIN]]), { von: 30 * MIN, bis: 60 * MIN, ms: 30 * MIN });
  // Bereiche außerhalb der Einheit zählen nicht
  assert.deepEqual(laengsteStille(10 * MIN, 40 * MIN, [[0, 5 * MIN], [45 * MIN, 50 * MIN]]), { von: 10 * MIN, bis: 40 * MIN, ms: 30 * MIN });
});

test("Einheiten eines Tages: Biko-Protokoll, Aufgaben, Stille, Kosten; Log-Zeile ohne Namen", async () => {
  const { resetForTests, db } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const bh = await import("./biko-heute");
  const { wienerDatum } = await import("./planung/zeit");
  const niko = repo.listTeachers().find((t) => t.name === "Niko")!;
  const neu = (name: string) =>
    repo.createStudent({ name, grade: 6, klasse: 2, teacher_id: niko.id, school: "", school_type: "AHS", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const ana = neu("Alma Beispiel");
  const ben = neu("Bruno Muster");

  // heute um 9:00 Wiener Zeit nachstellen: jetzt minus genug, damit beide Einheiten heute begannen
  const jetzt = Date.now();
  const start = jetzt - 100 * MIN;
  const u1 = units.startUnit(niko.id, ana, { subject: "Mathematik", at: start }).unit;
  const u2 = units.startUnit(niko.id, ben, { subject: "Mathematik", at: start + 1000 }).unit;

  // Biko in Einheit 1: eingeschaltet, eine Antwort des Kindes nach 10 Minuten, ein Hinweis
  db().prepare("INSERT INTO biko_unterricht (unit_id, an, daten, an_seit) VALUES (?, 0, ?, ?)").run(u1.id, JSON.stringify({ uebungen: 3 }), new Date(start + 2 * MIN).toISOString());
  const p = db().prepare("INSERT INTO biko_protokoll (unit_id, at, art, text) VALUES (?, ?, ?, ?)");
  p.run(u1.id, new Date(start + 2 * MIN).toISOString(), "lehrer", "Biko unterrichtet ab jetzt.");
  p.run(u1.id, new Date(start + 10 * MIN).toISOString(), "kind", "„3/4“");
  p.run(u1.id, new Date(start + 11 * MIN).toISOString(), "hinweis", "Aufgabe 2 falsch.");

  // eine Übung mit zwei Antworten in Einheit 1 (eine richtig, eine falsch)
  const ws = repo.createWorksheet(
    { title: "Alma – Brüche", subject: "Mathematik", grade: 6, school_type: "AHS", klasse: 2, topic: "Brüche", difficulty: "mittel", task_type: "calc", kind: "uebung", source: "manuell", skill_ids: ["mathe.brueche.addieren"], status: "freigegeben", student_id: ana },
    [
      { type: "calc", prompt: "1/2 + 1/4", answer: { accepted: ["3/4"], mode: "value" }, skillId: "mathe.brueche.addieren", skillIds: ["mathe.brueche.addieren"], difficulty: "mittel", data: {}, solution: "", hints: [], errorMap: [] },
      { type: "calc", prompt: "1/3 + 1/3", answer: { accepted: ["2/3"], mode: "value" }, skillId: "mathe.brueche.addieren", skillIds: ["mathe.brueche.addieren"], difficulty: "mittel", data: {}, solution: "", hints: [], errorMap: [] },
    ],
  );
  const aid = repo.assignWorksheet(ws, ana, "", u1.id);
  const tasks = repo.listTasks(ws);
  const at = (m: number) => new Date(start + m * MIN).toISOString().slice(0, 19).replace("T", " ");
  const v = db().prepare("INSERT INTO attempts (assignment_id, task_id, student_id, attempt_no, answer, correct, final, time_ms, created_at, unit_id) VALUES (?, ?, ?, 1, ?, ?, 1, 60000, ?, ?)");
  v.run(aid, tasks[0].id, ana, "3/4", 1, at(12), u1.id);
  v.run(aid, tasks[1].id, ana, "2/6", 0, at(14), u1.id);
  // KI-Kosten der Einheit 1
  db().prepare("INSERT INTO ai_calls (created_at, fn, tier, model, provider, status, cost_usd, test, unit_id) VALUES (?, 'analyse', 'fast', 'm', 'anthropic', 'ok', 0.05, 0, ?)").run(new Date(start).toISOString(), u1.id);
  units.finishUnit(u1.id, "beendet", { at: start + 90 * MIN, byTeacherId: niko.id });

  const tag = wienerDatum(new Date(start));
  const xs = bh.einheitenAmTag(tag, jetzt).filter((e) => e.unit.id === u1.id || e.unit.id === u2.id);
  assert.deepEqual(xs.map((e) => e.unit.id), [u1.id, u2.id], "nach Beginn geordnet");
  const [e1, e2] = xs;

  assert.ok(e1.biko);
  assert.equal(e1.biko.uebungen, 3);
  assert.equal(e1.biko.antworten, 1);
  assert.equal(e1.biko.hinweise, 1);
  assert.equal(e1.biko.protokoll[0].text, "Biko unterrichtet ab jetzt.", "das Älteste zuerst");
  assert.deepEqual(e1.aufgaben, { bearbeitet: 2, richtig: 1, offen: 0 });
  assert.ok(e1.kostenEur > 0);
  // nach der letzten Antwort (Minute 14) bis zum Ende (Minute 90) passierte nichts mehr
  assert.ok(e1.stille);
  assert.equal(Math.round((e1.stille.bis - e1.stille.von) / MIN), 76);
  assert.equal(e2.biko, null, "Einheit 2 ohne Biko");
  assert.equal(e2.ende, null, "Einheit 2 läuft noch");

  const s = bh.tagSumme(xs);
  assert.equal(s.einheiten, 2);
  assert.equal(s.mitBiko, 1);
  assert.equal(s.richtig, 1);

  const zeile = bh.logZeile(e1);
  assert.match(zeile, /^\[Biko heute\] Einheit \d+ · Mathematik · /);
  assert.match(zeile, /3 Übungen, 1 Antworten, 1 Hinweise/);
  assert.match(zeile, /Aufgaben 1\/2 richtig/);
  assert.match(zeile, /still .*\(1 h 16 min\)/);
  assert.match(zeile, /KI 0,0\d €/);
  assert.doesNotMatch(zeile, /Alma|Beispiel|Brüche/, "keine Namen, keine Titel");
  assert.match(bh.logZeile(e2), /ohne Biko/);

  // ein anderer Tag: nichts; ein kaputtes Datum: nichts
  assert.equal(bh.einheitenAmTag("2001-01-01", jetzt).length, 0);
  assert.equal(bh.einheitenAmTag("gestern", jetzt).length, 0);
});
