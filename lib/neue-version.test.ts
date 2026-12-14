import assert from "node:assert/strict";
import test from "node:test";
import { istVeralteteAktion, meldeVeraltet, schreibtJemand, sollSelbstNeuLaden } from "./neue-version";

process.env.DATABASE_PATH = ":memory:";

test("veraltete Server Action wird erkannt, andere Fehler nicht", () => {
  const next = new Error('Server Action "7f3a" was not found on the server. \nRead more: https://nextjs.org/docs/messages/failed-to-find-server-action');
  assert.equal(istVeralteteAktion(next), true);
  assert.equal(istVeralteteAktion("Read more: https://nextjs.org/docs/messages/failed-to-find-server-action"), true);
  assert.equal(istVeralteteAktion(new Error("Failed to fetch")), false);
  assert.equal(istVeralteteAktion(undefined), false);
});

test("selbst neu laden nur bei Schülern, ohne Schreiben, nach Leerlauf", () => {
  assert.equal(sollSelbstNeuLaden({ bereich: "schueler", leerlaufMs: 31_000, schreibt: false }), true);
  assert.equal(sollSelbstNeuLaden({ bereich: "schueler", leerlaufMs: 5_000, schreibt: false }), false);
  assert.equal(sollSelbstNeuLaden({ bereich: "schueler", leerlaufMs: 90_000, schreibt: true }), false);
  assert.equal(sollSelbstNeuLaden({ bereich: "lehrer", leerlaufMs: 90_000, schreibt: false }), false);
});

test("Unterrichtspause: nur aktive gestartete Einheiten halten ein Update auf", async () => {
  const { resetForTests, db } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const { unterrichtLaeuft } = await import("./unterrichtspause");
  assert.equal(unterrichtLaeuft(), false);
  const niko = repo.listTeachers().find((t) => t.name === "Niko")!;
  const id = repo.createStudent({
    name: "Pia Pause", grade: 6, klasse: 2, teacher_id: niko.id, school: "", school_type: "AHS", subjects: ["Deutsch"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  const u = units.startUnit(niko.id, id, { subject: "Deutsch" }).unit;
  assert.equal(unterrichtLaeuft(), true);
  // vergessen: seit einer Stunde nichts passiert
  db().prepare("UPDATE units SET last_activity_at = ? WHERE id = ?").run(new Date(Date.now() - 3_600_000).toISOString(), u.id);
  assert.equal(unterrichtLaeuft(), false);
});

test("Unterrichtspause: Tablet und Lernspiele zählen als Unterricht (Sonntag 13.12.2026)", async () => {
  const { resetForTests, db } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const devices = await import("./devices");
  const { unterrichtLaeuft } = await import("./unterrichtspause");
  const niko = repo.listTeachers().find((t) => t.name === "Niko")!;
  const id = repo.createStudent({
    name: "Tara Tablet", grade: 9, klasse: 5, teacher_id: niko.id, school: "", school_type: "AHS", subjects: ["Biologie"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  const jetzt = Date.now();
  const u = units.startUnit(niko.id, id, { subject: "Biologie", at: jetzt - 60 * 60_000 }).unit;
  const still = () => db().prepare("UPDATE units SET last_activity_at = ? WHERE id = ?").run(new Date(jetzt - 40 * 60_000).toISOString(), u.id);
  still();
  assert.equal(unterrichtLaeuft(jetzt), false, "seit 40 Minuten nichts und kein Tablet: Pause");

  // das Tablet des Lehrers zeigt Spiele oder den Lernzettel: es meldet sich, die Einheit selbst vermerkt nichts
  const dev = db().prepare("INSERT INTO student_devices (teacher_id, name, token_hash, paired_at) VALUES (?, 'Tablet', 'x', ?) RETURNING id").get(niko.id, new Date(jetzt).toISOString()) as { id: number };
  devices.touchDevice(dev.id, jetzt - 60_000);
  assert.equal(unterrichtLaeuft(jetzt), true, "Tablet vor einer Minute: Unterricht");
  devices.touchDevice(dev.id, jetzt - 10 * 60_000);
  assert.equal(unterrichtLaeuft(jetzt), false, "Tablet seit 10 Minuten weg: Pause");

  // eine Lernspielrunde des Schülers vor 5 Minuten (auch in der Schüler-App)
  const vor5 = new Date(jetzt - 5 * 60_000).toISOString().slice(0, 19).replace("T", " ");
  db().prepare("INSERT INTO spielrunden (student_id, art, skill_id, created_at) VALUES (?, 'quiz', 'x', ?)").run(id, vor5);
  assert.equal(unterrichtLaeuft(jetzt), true, "Lernspiel vor 5 Minuten: Unterricht");
  db().prepare("DELETE FROM spielrunden").run();

  // eine seit 6 Stunden laufende, vergessene Einheit hält das Update über das Tablet nicht auf
  db().prepare("UPDATE units SET started_at = ? WHERE id = ?").run(new Date(jetzt - 6 * 3_600_000).toISOString(), u.id);
  devices.touchDevice(dev.id, jetzt - 30_000);
  assert.equal(unterrichtLaeuft(jetzt), false, "vergessene Einheit, Tablet an: Pause");
  units.finishUnit(u.id, "beendet");
  db().prepare("UPDATE units SET started_at = ? WHERE id = ?").run(new Date(jetzt - 30 * 60_000).toISOString(), u.id);
  assert.equal(unterrichtLaeuft(jetzt), false, "beendete Einheit: Pause");
});

test("stille Abfrage: nur eine veraltete Aktion gilt als Grund aufzuhören", () => {
  assert.equal(meldeVeraltet(new Error('Server Action "00ab" was not found on the server.')), true);
  assert.equal(meldeVeraltet(new Error("Failed to fetch")), false);
  assert.equal(meldeVeraltet(null), false);
});

test("ein leeres Feld mit Fokus ist kein Schreiben, ein Feld mit Inhalt oder eine frische Eingabe schon", () => {
  const lange = 10 * 60_000;
  assert.equal(schreibtJemand({ feld: true, leer: true, seitEingabeMs: lange }), false);
  assert.equal(schreibtJemand({ feld: true, leer: false, seitEingabeMs: lange }), true);
  assert.equal(schreibtJemand({ feld: true, leer: true, seitEingabeMs: 20_000 }), true);
  assert.equal(schreibtJemand({ feld: false, leer: false, seitEingabeMs: 20_000 }), true);
  assert.equal(schreibtJemand({ feld: false, leer: false, seitEingabeMs: lange }), false);
});
