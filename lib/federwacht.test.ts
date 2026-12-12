/**
 * Federwacht (niko 2026-12-11, „Nur das Spiel“): das Spiel läuft unverändert, die App merkt sich nur den Spielstand je Schüler
 * und wie lange gespielt wurde. Keine KI, kein Aufruf nach außen. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER", "AI_DISABLED"]) delete process.env[k];

async function setup() {
  const { db, resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const teacher = repo.listTeachers()[0];
  const kind = (name: string) => repo.createStudent({ name, grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  return { db, repo, teacher, a: kind("Mia Federtest"), b: kind("Jonas Federtest"), f: await import("./federwacht") };
}

const meta = (best: number) => ({ feathers: 120, best, rec: { wave: best, kills: 40 }, up: { dmg: 2 } });
const run = (wave: number) => ({ wave, hp: 3, birds: [{ t: 1, c: 2 }] });

test("each student has an own stand; the last one sent counts; the tile shows record and where it goes on", async () => {
  const s = await setup();
  const t0 = Date.now() - 60_000;
  assert.equal(s.f.federStand(s.a), null);
  assert.deepEqual(s.f.federKurz(null), { rekord: 0, weiter: null });

  assert.equal(s.f.merkeFederStand(s.a, { meta: meta(4), run: run(2), t: t0 }, t0), true);
  assert.equal(s.f.merkeFederStand(s.b, { meta: meta(11), run: null, t: t0 }, t0), true);
  assert.deepEqual(s.f.federStand(s.a), { meta: meta(4), run: run(2), t: t0 });
  assert.deepEqual(s.f.federKurz(s.f.federStand(s.a)), { rekord: 4, weiter: 3 });
  assert.deepEqual(s.f.federKurz(s.f.federStand(s.b)), { rekord: 11, weiter: null }, "the second child on the same tablet has an own stand");

  // the next save replaces it, also with an older clock (last write wins, like in the Keto app)
  assert.equal(s.f.merkeFederStand(s.a, { meta: meta(7), run: null, t: t0 - 5000 }, t0 + 1000), true);
  assert.deepEqual(s.f.federKurz(s.f.federStand(s.a)), { rekord: 7, weiter: null });
  assert.equal(s.f.federStand(s.a)!.t, t0 - 5000);
  // a clock that runs ahead does not lock out later saves from other devices
  s.f.merkeFederStand(s.a, { meta: meta(7), run: null, t: t0 + 9_999_999 }, t0 + 2000);
  assert.equal(s.f.federStand(s.a)!.t, t0 + 2000);
  assert.equal(s.f.federSchluessel(s.a) === s.f.federSchluessel(s.b), false);
});

test("only a real stand is stored: wrong shapes and huge payloads are refused", async () => {
  const s = await setup();
  for (const x of [null, "x", 5, [], {}, { meta: [] }, { meta: "x", run: null }, { meta: {}, run: "x" }, { meta: {}, run: [] }]) assert.equal(s.f.merkeFederStand(s.a, x), false, JSON.stringify(x));
  assert.equal(s.f.merkeFederStand(s.a, { meta: { x: "y".repeat(s.f.FEDER_STAND_MAX_ZEICHEN) }, run: null, t: 1 }), false);
  assert.equal(s.f.federStand(s.a), null);
  // only the three fields are kept
  s.f.merkeFederStand(s.a, { meta: meta(1), run: null, t: 5, sonst: "weg" }, 1000);
  assert.deepEqual(Object.keys(JSON.parse((s.db().prepare("SELECT stand FROM federwacht_staende WHERE student_id = ?").get(s.a) as { stand: string }).stand)), ["meta", "run"]);
});

test("play time: saves of a running round make one stretch, a long gap starts a new one, the menu alone counts nothing", async () => {
  const s = await setup();
  const t0 = Date.now() - 60 * 60_000;
  const min = (n: number) => t0 + n * 60_000;
  // only the menu (upgrades bought): no play time
  s.f.merkeFederStand(s.a, { meta: meta(0), run: null, t: min(0) }, min(0));
  assert.deepEqual(s.f.federZeiten(s.a, t0 - 1000, min(60)), []);
  // a round: saves at minute 1, 2, 4, then game over at minute 5 (run gone, still part of it)
  for (const [m, w] of [[1, 1], [2, 2], [4, 5]] as const) s.f.merkeFederStand(s.a, { meta: meta(w), run: run(w), t: min(m) }, min(m));
  s.f.merkeFederStand(s.a, { meta: meta(6), run: null, t: min(5) }, min(5));
  // 20 minutes later another round
  s.f.merkeFederStand(s.a, { meta: meta(6), run: run(1), t: min(25) }, min(25));
  s.f.merkeFederStand(s.a, { meta: meta(6), run: run(2), t: min(26) }, min(26));
  const z = s.f.federZeiten(s.a, t0 - 1000, min(60));
  assert.deepEqual(z.map((x) => [Math.round((x.ende - x.start) / 60_000), x.welle]), [[4, 6], [1, 3]]);
  assert.deepEqual(s.f.federZeiten(s.b, t0 - 1000, min(60)), [], "only this student");
  assert.equal(s.f.federZeiten(s.a, min(10), min(60)).length, 1, "only what began in the window");
});

test("in the unit: one line with the highest wave and about how long; a short look is no line", async () => {
  const s = await setup();
  const units = await import("./units");
  const { aktivitaetenDerEinheit, aktivitaetZeile } = await import("./einheit-aktivitaeten");
  const beginn = Date.now() - 50 * 60_000;
  const min = (n: number) => beginn + n * 60_000;
  const unit = units.startUnit(s.teacher.id, s.a, { subject: "Mathematik", at: beginn }).unit;
  // a look of 10 seconds: nothing
  s.f.merkeFederStand(s.a, { meta: meta(0), run: run(0), t: min(3) }, min(3));
  s.f.merkeFederStand(s.a, { meta: meta(0), run: run(0), t: min(3) + 10_000 }, min(3) + 10_000);
  assert.deepEqual(aktivitaetenDerEinheit(unit.id), []);
  // later 8 minutes up to wave 9
  for (let m = 20; m <= 28; m += 2) s.f.merkeFederStand(s.a, { meta: meta(m - 19), run: run(m - 20), t: min(m) }, min(m));
  const zeilen = aktivitaetenDerEinheit(unit.id);
  assert.deepEqual(zeilen.map(aktivitaetZeile), ["Spiel Federwacht: bis Welle 9, ca. 8 min"]);
  assert.equal(zeilen[0].art, "spiel");
  // played before the unit began: not part of it
  const frueher = units.startUnit(s.teacher.id, s.b, { subject: "Mathematik", at: beginn }).unit;
  s.db().prepare("INSERT INTO federwacht_zeiten (student_id, start_at, ende_at, welle) VALUES (?, datetime('now', '-3 hours'), datetime('now', '-170 minutes'), 4)").run(s.b);
  assert.deepEqual(aktivitaetenDerEinheit(frueher.id), []);
});

test("deleting: the stand is gone, an older copy on a device no longer counts; a deleted student takes everything along", async () => {
  const s = await setup();
  const t0 = Date.now() - 10 * 60_000;
  s.f.merkeFederStand(s.a, { meta: meta(5), run: run(3), t: t0 }, t0);
  assert.equal(s.f.federGeloescht(s.a), 0);
  s.f.loescheFederwacht(s.a, t0 + 1000);
  assert.equal(s.f.federStand(s.a), null);
  assert.equal(s.f.federGeloescht(s.a), t0 + 1000);
  assert.deepEqual(s.f.federZeiten(s.a, 0, Date.now()), []);
  // playing again: a normal stand, nothing marked deleted any more
  s.f.merkeFederStand(s.a, { meta: meta(1), run: null, t: t0 + 5000 }, t0 + 5000);
  assert.equal(s.f.federGeloescht(s.a), 0);
  assert.deepEqual(s.f.federKurz(s.f.federStand(s.a)), { rekord: 1, weiter: null });

  s.f.merkeFederStand(s.b, { meta: meta(2), run: run(1), t: t0 }, t0);
  s.repo.deleteStudent(s.b);
  const n = (t: string) => (s.db().prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE student_id = ?`).get(s.b) as { n: number }).n;
  assert.equal(n("federwacht_staende") + n("federwacht_zeiten"), 0);
});

test("the game files: the copy talks to the app only through host.js and keeps its own storage per student", () => {
  const lies = (d: string) => readFileSync(new URL(`../public/spiele/federwacht/${d}`, import.meta.url), "utf8");
  const html = lies("index.html");
  assert.match(html, /<script src="host\.js[^"]*"><\/script>\s*<script src="game\.js/, "host.js loads before the game");
  assert.doesNotMatch(html, /manifest|https?:\/\//, "no own app manifest, nothing from outside");
  const game = lies("game.js");
  assert.doesNotMatch(game.replace(/const LS = HOST \? HOST\.speicher : localStorage;/, ""), /localStorage/, "every read and write goes through the per-student storage");
  assert.match(lies("host.js"), /window\.parent\.__federwacht/);
});

test("hidden for now (niko 2026-12-12): students do not see it, only the test student of Spiele testen; stands stay", async () => {
  const s = await setup();
  const t0 = Date.now() - 60_000;
  s.f.merkeFederStand(s.a, { meta: meta(4), run: run(2), t: t0 }, t0);
  assert.equal(s.f.FEDERWACHT_FUER_ALLE, false, "set back to true only when niko says the game is ready");
  assert.equal(s.f.federSichtbar(s.repo.getStudent(s.a)), false);
  assert.equal(s.f.federSichtbar(null), false);
  const { testSchuelerEinstellen } = await import("./spiele-testen");
  assert.equal(s.f.federSichtbar(testSchuelerEinstellen(s.teacher, "Mittelschule", 2)), true);
  assert.deepEqual(s.f.federKurz(s.f.federStand(s.a)), { rekord: 4, weiter: 3 }, "nothing is deleted");
});
