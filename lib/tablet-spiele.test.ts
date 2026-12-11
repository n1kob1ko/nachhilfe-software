import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";

/**
 * Lernspiele am Schüler-Tablet in der Einheit (niko 2026-11-12: „was wenn der schüler in der einheit spielen will wie
 * kann ich ihm das aufs tablet senden?“): die Ansicht „spiele“ (die Liste) und „spiel:<art>“ (ein Spiel) gehen wie die
 * anderen Ansichten über units.device_view, und der Lehrer sieht im Live-Status, was gespielt wird.
 */
test("Tablet-Ansicht Spiele: hin und zurück gelesen, Live-Status zeigt das Spiel", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const live = await import("./live");
  const devices = await import("./devices");
  const niko = repo.listTeachers().find((t) => t.name === "Niko")!;
  const mia = repo.createStudent({
    name: "Mia Test", grade: 5, klasse: 1, teacher_id: niko.id, school: "", school_type: "AHS", subjects: ["Deutsch"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  assert.ok("token" in devices.pairDevice(devices.createPairCode(niko.id, niko.id).code, "tablet-spiele"));
  const unit = units.startUnit(niko.id, mia, { subject: "Deutsch" }).unit;

  assert.deepEqual(live.parseView("spiele"), { kind: "spiele" });
  // Federwacht (lib/federwacht.ts): nikos Spiel ohne Fragen, auch am Tablet
  assert.deepEqual(live.parseView("feder"), { kind: "feder" });
  assert.deepEqual(live.parseView("spiel:wortschatz"), { kind: "spiel", art: "wortschatz" });
  // ein Spiel, das es nicht gibt, ist die Startansicht
  assert.deepEqual(live.parseView("spiel:schach"), { kind: "start" });
  // Blockwerk mit den Karten eines Spiels
  assert.deepEqual(live.parseView("bloecke:artikel"), { kind: "spiel", art: "artikel", bloecke: true });
  live.showOnTablet(unit, { kind: "spiel", art: "artikel", bloecke: true });
  assert.equal(units.getUnit(unit.id)!.device_view, "bloecke:artikel");
  // Funkelfeld genauso
  assert.deepEqual(live.parseView("funkel:dasdass"), { kind: "spiel", art: "dasdass", funkel: true });
  live.showOnTablet(unit, { kind: "spiel", art: "dasdass", funkel: true });
  assert.equal(units.getUnit(unit.id)!.device_view, "funkel:dasdass");
  // Torlauf genauso
  assert.deepEqual(live.parseView("tor:zeiten"), { kind: "spiel", art: "zeiten", tor: true });
  live.showOnTablet(unit, { kind: "spiel", art: "zeiten", tor: true });
  assert.equal(units.getUnit(unit.id)!.device_view, "tor:zeiten");
  // Wortschloss mit einem Thema
  assert.deepEqual(live.parseView("wort:mehrzahl"), { kind: "wort", thema: "mehrzahl" });
  live.showOnTablet(unit, { kind: "wort", thema: "mehrzahl" });
  assert.equal(units.getUnit(unit.id)!.device_view, "wort:mehrzahl");
  assert.equal(live.liveSnapshot(unit.id)!.spiel?.titel, "Wortschloss");

  // Kapitel zum Verstehen (niko 2026-12-10: „warum hat Victoria das Spiel mit Höhensatz nicht“, sie saß am Tablet)
  for (const [modul, titel] of [["geometrie", "Geometrie verstehen"], ["funktionen", "Funktionen verstehen"], ["reported", "Reported Speech"]] as const) {
    assert.deepEqual(live.parseView(modul), { kind: "verstehen", modul });
    live.showOnTablet(unit, { kind: "verstehen", modul });
    assert.equal(units.getUnit(unit.id)!.device_view, modul);
    assert.equal(live.liveSnapshot(unit.id)!.spiel?.titel, titel);
  }

  live.showOnTablet(unit, { kind: "spiele" });
  assert.equal(units.getUnit(unit.id)!.device_view, "spiele");
  let s = live.liveSnapshot(unit.id)!;
  assert.equal(s.view, "spiele");
  assert.equal(s.spiel, null);

  live.showOnTablet(units.getUnit(unit.id)!, { kind: "spiel", art: "wortschatz" });
  assert.equal(units.getUnit(unit.id)!.device_view, "spiel:wortschatz");
  s = live.liveSnapshot(unit.id)!;
  assert.equal(s.view, "spiel");
  assert.deepEqual(s.spiel, { titel: "Wortschatz" });
});
