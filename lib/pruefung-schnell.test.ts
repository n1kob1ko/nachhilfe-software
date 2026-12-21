/**
 * Prüfungen schnell von Heute aus (lib/pruefung-schnell.ts): eintragen „Kommt noch“ / „Schon geschrieben“, keine doppelte
 * Prüfung, „Note fehlt“ nur für eigene Schüler und vorbei ohne Ergebnis, „Verschoben“. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";

const kid = (name: string, teacherId: number | null, subjects = ["Mathematik", "Deutsch"]) => ({
  name, grade: 6, klasse: 2, teacher_id: teacherId, school: "", school_type: "Mittelschule", subjects,
  current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
});

async function setup() {
  const repo = await import("./repo");
  const ps = await import("./pruefung-schnell");
  const { wienerDatum, tagAddieren } = await import("./planung/zeit");
  const [niko, thomas] = ["Niko", "Thomas"].map((n) => repo.listTeachers().find((t) => t.name === n)!);
  const heute = wienerDatum();
  return { repo, ps, niko, thomas, heute, tag: (n: number) => tagAddieren(heute, n) };
}

test("Kommt noch: planned, Fach in its spelling, sure skills from the Stoff; a past date is refused", async () => {
  const { repo, ps, niko, tag } = await setup();
  const sid = repo.createStudent(kid("Lena Test", niko.id));
  const r = ps.pruefungSchnellEintragen({ studentId: sid, wann: "kommt", kind: "Schularbeit", subject: "mathematik", date: tag(5), topics: "Brüche kürzen" }, niko.id);
  assert.ok(r.ok);
  const t = repo.getTest(r.testId)!;
  assert.equal(t.status, "geplant");
  assert.equal(t.subject, "Mathematik");
  assert.equal(t.teacher_id, niko.id);
  assert.deepEqual(t.topics, ["Brüche kürzen"]);
  assert.match(r.text, /für Lena eingetragen/);

  const alt = ps.pruefungSchnellEintragen({ studentId: sid, wann: "kommt", kind: "Test", subject: "Deutsch", date: tag(-1) }, niko.id);
  assert.equal(alt.ok, false);
  assert.match(!alt.ok ? alt.error : "", /schon vorbei/);
  assert.equal(ps.pruefungSchnellEintragen({ studentId: sid, wann: "kommt", kind: "Test", subject: "Deutsch", date: "" }, niko.id).ok, false, "no date");
  assert.equal(ps.pruefungSchnellEintragen({ studentId: 99999, wann: "kommt", kind: "Test", subject: "Deutsch", date: tag(3) }, niko.id).ok, false, "no student");
});

test("Schon geschrieben: with a grade it is written, without one it stays planned and shows under Note fehlt", async () => {
  const { repo, ps, niko, heute, tag } = await setup();
  const sid = repo.createStudent(kid("Mara Test", niko.id));
  const mit = ps.pruefungSchnellEintragen({ studentId: sid, wann: "geschrieben", kind: "Test", subject: "Deutsch", date: tag(-2), grade: 2, points: 18, maxPoints: 24 }, niko.id);
  assert.ok(mit.ok);
  const t = repo.getTest(mit.testId)!;
  assert.equal(t.status, "geschrieben");
  assert.equal(t.grade, 2);
  assert.equal(t.points, 18);

  const ohne = ps.pruefungSchnellEintragen({ studentId: sid, wann: "geschrieben", kind: "Schularbeit", subject: "Mathematik", date: tag(-3) }, niko.id);
  assert.ok(ohne.ok);
  assert.equal(repo.getTest(ohne.testId)!.status, "geplant");
  const fehlt = ps.noteFehlt(niko.id);
  assert.ok(fehlt.some((f) => f.id === ohne.testId && f.tageHer === 3));
  assert.ok(!fehlt.some((f) => f.id === mit.testId), "with a grade nothing is missing");

  assert.equal(ps.pruefungSchnellEintragen({ studentId: sid, wann: "geschrieben", kind: "Test", subject: "Deutsch", date: tag(1) }, niko.id).ok, false, "future date");
  assert.equal(ps.pruefungSchnellEintragen({ studentId: sid, wann: "geschrieben", kind: "Test", subject: "Deutsch", date: heute, grade: 7 }, niko.id).ok, false, "grade 1–5");
  assert.equal(ps.pruefungSchnellEintragen({ studentId: sid, wann: "geschrieben", kind: "Test", subject: "Deutsch", date: heute, points: 30, maxPoints: 24 }, niko.id).ok, false, "more points than possible");
});

test("the same exam twice: a result goes to the one already entered, otherwise it is refused", async () => {
  const { repo, ps, niko, tag } = await setup();
  const sid = repo.createStudent(kid("Noah Test", niko.id));
  const erst = ps.pruefungSchnellEintragen({ studentId: sid, wann: "geschrieben", kind: "Schularbeit", subject: "Mathematik", date: tag(-1) }, niko.id);
  assert.ok(erst.ok);
  const nochmal = ps.pruefungSchnellEintragen({ studentId: sid, wann: "geschrieben", kind: "Schularbeit", subject: "Mathematik", date: tag(-1) }, niko.id);
  assert.equal(nochmal.ok, false);
  const note = ps.pruefungSchnellEintragen({ studentId: sid, wann: "geschrieben", kind: "Schularbeit", subject: "Mathematik", date: tag(-1), grade: 3 }, niko.id);
  assert.ok(note.ok && note.vorhanden && note.testId === erst.testId);
  assert.equal(repo.getTest(erst.testId)!.grade, 3);
  assert.equal(repo.listTests(sid).length, 1);
});

test("Note fehlt: only own students, only past and planned, not older than the window; Verschoben plans it again", async () => {
  const { repo, ps, niko, thomas, tag } = await setup();
  const meiner = repo.createStudent(kid("Ida Test", niko.id));
  const fremd = repo.createStudent(kid("Olli Test", thomas.id));
  const add = (sid: number, date: string, o: Partial<{ grade: number; status: "geplant" | "abgesagt" }> = {}) =>
    repo.addTest({ student_id: sid, date, subject: "Mathematik", kind: "Test", topic: "", grade: o.grade ?? null, points: null, max_points: null, notes: "", skill_ids: [], status: o.status ?? "geplant" });
  const vorbei = add(meiner, tag(-4));
  const kommt = add(meiner, tag(2));
  const alt = add(meiner, tag(-(ps.NOTE_FEHLT_TAGE + 5)));
  const abgesagt = add(meiner, tag(-2), { status: "abgesagt" });
  const andere = add(fremd, tag(-1));
  const ids = ps.noteFehlt(niko.id).map((f) => f.id);
  assert.ok(ids.includes(vorbei));
  for (const id of [kommt, alt, abgesagt, andere]) assert.ok(!ids.includes(id), `not ${id}`);
  assert.ok(ps.noteFehlt(thomas.id).some((f) => f.id === andere));

  assert.equal(ps.verschiebePruefung(vorbei, tag(-1)).ok, false, "new date in the past");
  assert.ok(ps.verschiebePruefung(vorbei, tag(6)).ok);
  assert.equal(repo.getTest(vorbei)!.date, tag(6));
  assert.ok(!ps.noteFehlt(niko.id).some((f) => f.id === vorbei));
});

test("the student list puts own students first", async () => {
  const { repo, ps, niko } = await setup();
  const { thomas } = await setup();
  repo.createStudent(kid("Aaron Fremd Test", thomas.id));
  const liste = ps.schnellSchueler(niko.id);
  const erstFremd = liste.findIndex((s) => !s.eigen);
  assert.ok(erstFremd === -1 || liste.slice(erstFremd).every((s) => !s.eigen));
  assert.ok(liste.some((s) => s.eigen));
});
