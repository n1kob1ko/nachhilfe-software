/**
 * Biko und der Text von heute (lib/biko-schreiben.ts, lib/biko-unterricht.ts `beimSchreiben`): solange geschrieben wird, schickt
 * Biko nichts über den Text (Probelauf 12.12.2026, Befund 1); abgegeben wartet es auf „Korrigieren“; korrigiert und gezeigt schickt es
 * die Übung zu den Fehlern, einmal. Ohne KI, alle Namen erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "biko-schreiben-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER"]) delete process.env[k];

const GESCHICHTE = [
  "Der Bus kam zu spät, und Lena stand allein an der Haltestelle.",
  "Sie zählte die Autos, die vorbeifuhren, und dachte an ihren Bruder.",
  "Der hatte ihr am Morgen gesagt, sie solle nicht warten.",
  "Doch sie wartete, weil sie es ihm versprochen hatte.",
  "Als der Bus endlich kam, stieg sie nicht ein.",
  "Sie ging zu Fuß nach Hause und lachte über sich selbst.",
].join("\n");

const SATZ = "Ich weis das Lena wartet. Sie geht in die schule. Der Text heißt „Haltestelle“. Lena sagt „Sie wartete“ und bleibt.";

async function aufbau(name: string) {
  const repo = await import("./repo");
  const devices = await import("./devices");
  const units = await import("./units");
  const biko = await import("./biko-unterricht");
  const store = await import("./schreibauftrag-store");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({
    name, grade: 12, klasse: 4, teacher_id: teacher.id, school: "", school_type: "HTL", subjects: ["Deutsch"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  if (!devices.hasDevice(teacher.id)) devices.pairDevice(devices.createPairCode(teacher.id, teacher.id).code);
  const start = Date.now() - 20 * 60_000;
  const unit = units.startUnit(teacher.id, sid, { at: start, subject: "Deutsch" }).unit;
  assert.ok("ok" in biko.schalteEin(unit.id));
  const s = store.cleanAuftragSettings("textinterpretation", { title: "Haltestelle", author: "Ida Brunnhofer", kind: "Kurzgeschichte", story: GESCHICHTE, aufbau: "saetze", target: "600" });
  assert.ok("settings" in s, JSON.stringify(s));
  const text = store.createAuftrag({ studentId: sid, teacherId: teacher.id, unitId: unit.id, settings: s.settings });
  return { teacher, sid, unit, text };
}

const zuweisungen = async (unitId: number) => {
  const { db } = await import("./db");
  return db().prepare("SELECT COUNT(*) FROM assignments WHERE unit_id = ?").pluck().get(unitId) as number;
};

test("Text von heute mit Biko: schreiben → nichts darüber, abgegeben → Korrigieren, korrigiert + gezeigt → Übung zu den Fehlern, einmal", async () => {
  const units = await import("./units");
  const texts = await import("./texts");
  const live = await import("./live");
  const tc = await import("./text-correction");
  const { docFromText } = await import("./text-doc");
  const biko = await import("./biko-unterricht");
  const { teacher, unit, text } = await aufbau("Mara Schreibt");
  const now = Date.now();
  assert.ok(texts.saveText(text.id, docFromText(SATZ), text.version, { at: now }).ok);
  live.showOnTablet(units.getUnit(unit.id)!, { kind: "text", textId: text.id });
  const protokoll = () => biko.protokoll(unit.id).map((e) => e.text);

  // 1. es wird geschrieben: keine Übung, die Textansicht bleibt, die Lehrkraft sieht Wörter, Teil und Zitate
  await biko.takt(unit.id, now);
  await biko.takt(unit.id, now + 120_000);
  assert.equal(await zuweisungen(unit.id), 0);
  assert.deepEqual(live.parseView(units.getUnit(unit.id)!.device_view), { kind: "text", textId: text.id });
  let s = biko.lehrerSicht(units.getUnit(unit.id)!);
  assert.equal(s.schreiben?.stand, "schreibt");
  assert.equal(s.schreiben?.teil?.nr, 1);
  assert.equal(s.schreiben?.teil?.titel, "Einleitung");
  assert.deepEqual(s.schreiben?.belege, { zitate: 1, ohneZeile: 1 }, "der Titel in Anführungszeichen ist kein Zitat");
  assert.match(s.schreiben!.zeile, /^\d+ von 540–660 Wörtern · nach dem Schreibplan etwa bei Teil 1 von 6: Einleitung · 1 Zitat, 1 ohne Zeile$/);
  assert.equal(s.status, "Mara schreibt: Textinterpretation zu „Haltestelle“. Biko schickt nichts darüber.");
  assert.equal(protokoll().filter((t) => /^Mara schreibt:/.test(t)).length, 1, "einmal gemeldet");

  // 2. abgegeben: Biko wartet auf „Korrigieren“, das nur die Lehrkraft tippt
  texts.setTextStatus(text.id, "fertig");
  await biko.takt(unit.id, now + 180_000);
  s = biko.lehrerSicht(units.getUnit(unit.id)!);
  assert.match(s.braucht ?? "", /ist abgegeben .*Tippe auf „Korrigieren“/);
  assert.equal(s.schreiben?.stand, "abgegeben");
  assert.equal(await zuweisungen(unit.id), 0);

  // 3. korrigiert, noch nicht gezeigt: Biko wartet und sagt, worauf
  const c = tc.ensureCorrection(text.id, teacher.id, unit.id);
  for (const [wort, neu] of [["weis", "weiß"], ["das", "dass"], ["schule", "Schule"]]) {
    const at = SATZ.indexOf(wort);
    assert.ok("item" in tc.addTeacherItem(c.id, { block: 0, start: at, end: at + wort.length, category: "rechtschreibung", kind: "fehler", replacement: neu, explanation: "" }, teacher.id));
  }
  await biko.takt(unit.id, now + 240_000);
  s = biko.lehrerSicht(units.getUnit(unit.id)!);
  assert.equal(s.braucht, null);
  assert.equal(s.schreiben?.stand, "korrigiert");
  assert.match(s.status, /Zeig sie Mara/);
  assert.ok(protokoll().some((t) => /Korrektur von Textinterpretation zu „Haltestelle“ ist fertig: 3 Fehler.*„Mara zeigen“/.test(t)));
  assert.equal(await zuweisungen(unit.id), 0);

  // 4. gezeigt: die Übung zu allen Fehlern, ohne KI, einmal
  tc.setShared(c.id, true);
  await biko.takt(unit.id, now + 300_000);
  assert.equal(await zuweisungen(unit.id), 1);
  assert.ok(protokoll().some((t) => /^Übung zu den Fehlern in Textinterpretation zu „Haltestelle“ geschickt: \d+ Aufgaben\.$/.test(t)));
  assert.equal(live.parseView(units.getUnit(unit.id)!.device_view).kind, "aufgabe");
  assert.equal(biko.lehrerSicht(units.getUnit(unit.id)!).schreiben, null);
  await biko.takt(unit.id, now + 360_000);
  assert.equal(await zuweisungen(unit.id), 1, "nicht noch einmal");
  // nichts davon erreicht das Tablet als Biko: die Textansicht und dann die Übung, wie wenn die Lehrkraft sie schickt
  assert.equal(biko.tabletSicht(unit.id)?.art === "schritt", false);
});

test("Text von heute: ohne Korrektur geht es nach 15 Minuten weiter; ein liegen gebliebener Text hält Biko nicht auf", async () => {
  const units = await import("./units");
  const texts = await import("./texts");
  const { docFromText } = await import("./text-doc");
  const biko = await import("./biko-unterricht");
  const bs = await import("./biko-schreiben");
  const { unit, text } = await aufbau("Paul Abgabe");
  const now = Date.now();
  texts.saveText(text.id, docFromText(SATZ), text.version, { at: now });
  texts.setTextStatus(text.id, "fertig");
  await biko.takt(unit.id, now);
  assert.match(biko.lehrerSicht(units.getUnit(unit.id)!).braucht ?? "", /Korrigieren/);
  await biko.takt(unit.id, now + (bs.KORRIGIEREN_WARTE_MIN + 1) * 60_000);
  const s = biko.lehrerSicht(units.getUnit(unit.id)!);
  assert.equal(s.schreiben, null);
  assert.ok(biko.protokoll(unit.id).some((e) => /nicht korrigiert: ich mache mit den Übungen weiter/.test(e.text)));
  assert.doesNotMatch(s.braucht ?? "", /Korrigieren/);

  // ein offener Text, an dem seit einer halben Stunde niemand schreibt und der nicht am Tablet steht: kein Schreiben
  const t2 = texts.createText({ studentId: unit.student_id, teacherId: unit.teacher_id, unitId: unit.id, subject: "Deutsch", topic: "", title: "Alt", prompt: "" });
  texts.saveText(t2.id, docFromText("Ein Satz."), t2.version, { at: now - 35 * 60_000 });
  const { db } = await import("./db");
  db().prepare("UPDATE text_units SET last_at = ? WHERE text_id = ?").run(new Date(now - 35 * 60_000).toISOString(), t2.id);
  const lage = bs.schreibLage(units.getUnit(unit.id)!, now);
  assert.equal(lage?.textId, t2.id);
  assert.equal(lage?.aktiv, false);
});
