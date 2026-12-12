/**
 * „Biko unterrichtet“, was seit dem 12.12.2026 dazukam (niko, mitten in einer Einheit: Biko wartete auf „Womit soll ich
 * arbeiten?“, schickte dreimal dieselbe Übung, wollte bis 12:38 unterrichten und die Einheit selbst beenden):
 * Biko fängt von selbst an, folgt dem Test-Fahrplan, nimmt Wünsche der Lehrkraft, wiederholt ein Thema, das sitzt, nicht
 * endlos, hört zum geplanten Ende auf und beendet die Einheit nie selbst. Kein Aufruf nach außen. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { AIRequest } from "./ai/providers";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "biko-selbst-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER"]) delete process.env[k];

const KUE = "mathe.brueche.kuerzen";
const THEMEN = ["Kürzen", "Erweitern", "Vergleichen"];
const aufgabe = (o: Record<string, unknown>) => ({
  category: "rechnung", format: "calc", skill_ids: [KUE], topic: "Brüche", difficulty: "mittel", passage: null, options: null, correct_option: null,
  accepted_answers: null, numeric: true, blanks: null, sample_answer: null, steps: null, case_sensitive: null, faulty_text: null, corrected_text: null,
  text_errors: null, answer_lines: null, math_start: null, variable: null, result_unit: null, result_form: null, round_to: null, parts: null,
  criteria: ["vollständig gekürzt"], solution: "", solution_steps: [], estimated_time_sec: 60, hints: ["Suche den größten gemeinsamen Teiler."], common_errors: [], ...o,
});
const aufgaben = (n: number, ab: number, thema?: string) =>
  Array.from({ length: n }, (_, i) => {
    const k = ab + i;
    return aufgabe({ prompt: `Kürze ${2 * k}/${3 * k} so weit wie möglich.`, accepted_answers: ["2/3"], solution: `${2 * k}/${3 * k} = 2/3`, thema: thema ?? THEMEN[i % THEMEN.length] });
  });
const PAKET = () => ({
  thema: "Brüche",
  themen: THEMEN,
  skill_ids: [KUE],
  unsicher: [],
  lernzettel: { titel: "Brüche", einleitung: "Brüche sind Teile eines Ganzen.", abschnitte: [{ ueberschrift: "Kürzen", text: "Zähler und Nenner durch dieselbe Zahl teilen.", merke: "Der Wert bleibt gleich.", beispiele: [] }], typische_fehler: [] },
  unterricht: null,
  uebungsblatt: aufgaben(9, 2),
  test: aufgaben(6, 20),
  vorbereitungstest: aufgaben(6, 40),
  spielkarten: [],
});
const text = (req: AIRequest) => (req.content as { type: string; text?: string }[]).find((t) => t.type === "text")!.text!;
const URTEILE = (req: AIRequest) => {
  const n = Number(/Die (\d+) Aufgaben:/.exec(text(req))![1]);
  return { urteile: Array.from({ length: n }, (_, i) => ({ nr: i + 1, eigene_loesung: "2/3", urteil: "stimmt", grund: "" })) };
};

async function mitKi(antwort: (req: AIRequest) => unknown) {
  const router = await import("./ai/router");
  const gefragt: AIRequest[] = [];
  router.resetRouter();
  router.setTransport(async (req) => {
    gefragt.push(req);
    return { parsed: antwort(req), refusal: false, model: req.model, usage: { input: 8_000, output: 4_000, cacheWrite: 0, cacheRead: 0, reasoning: 0 } };
  });
  return { gefragt, aus: () => router.setTransport(null) };
}

/** Eine leere Datenbank, ein Schüler, ein verbundenes Tablet. */
async function grund(o: { schule?: string; klasse?: number } = {}) {
  const { resetForTests } = await import("./db");
  resetForTests();
  (await import("./ai/router")).resetRouter();
  const repo = await import("./repo");
  const devices = await import("./devices");
  const units = await import("./units");
  const ab = await import("./einheit-ablauf");
  const biko = await import("./biko-unterricht");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({
    name: "Timo Probemann", grade: (o.klasse ?? 2) + 4, klasse: o.klasse ?? 2, teacher_id: teacher.id, school: "", school_type: o.schule ?? "Mittelschule", subjects: ["Mathematik"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  if (!devices.hasDevice(teacher.id)) devices.pairDevice(devices.createPairCode(teacher.id, teacher.id).code);
  // Antworten liegen in der Vergangenheit, damit Biko sie als „schon gesehen“ nimmt (RUHE_S)
  let uhr = Date.now() - 3_600_000;
  /** Eine Zuweisung ganz beantworten; `richtig` sagt je Aufgabe, ob sie stimmt. */
  const loese = (assignmentId: number, richtig: (i: number) => boolean = () => true) => {
    const a = repo.getAssignment(assignmentId)!;
    repo.listTasks(a.worksheet_id).forEach((t, i) => {
      uhr += 1_000;
      repo.recordAttempt({ unit_id: a.unit_id, assignment_id: assignmentId, task_id: t.id, student_id: sid, skill_id: t.skillId ?? KUE, attempt_no: 1, answer: "x", correct: richtig(i) ? 1 : 0, final: 1, time_ms: 9_000, hints_used: 0, solution_viewed: 0, error_label: null, feedback: "", created_at: new Date(uhr).toISOString().slice(0, 19).replace("T", " ") });
    });
  };
  const log = (unitId: number) => biko.protokoll(unitId, 200).map((e) => e.text);
  return { repo, units, ab, biko, teacher, sid, loese, log };
}

/** Dazu ein übernommenes Test-Paket „Brüche“ (Kürzen, Erweitern, Vergleichen), der Test in fünf Tagen. */
async function mitTest(o: { schule?: string; klasse?: number } = {}) {
  const g = await grund(o);
  const zeit = await import("./planung/zeit");
  const sp = await import("./stoffpaket");
  const ki = await mitKi((req) => (req.fn === "aufgabenpruefung" ? URTEILE(req) : PAKET()));
  const r = sp.starteStoffpaket({ studentId: g.sid, teacherId: g.teacher.id, fach: "Mathematik", anweisung: "Brüche", materialIds: [], teile: [], keinName: false, test: { datum: zeit.tagAddieren(zeit.wienerDatum(), 5), art: "Schularbeit" } });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  ki.aus();
  assert.ok("ok" in sp.uebernimmStoffpaket(r.id, g.teacher.id));
  const blatt = (rolle: string, thema = "") => sp.paketBlaetter(sp.getStoffpaket(r.id)!).find((b) => b.rolle === rolle && b.thema === thema)!;
  return { ...g, sp, paketId: r.id, blatt };
}

test("am Start wählt Biko selbst: nichts da → Stoff gefragt; Übung am Tablet → dort weiter; Stoff vom letzten Mal → Kurztest", async () => {
  // 1. ein neuer Schüler, nichts am Tablet: nur dann braucht Biko die Lehrkraft
  {
    const { units, ab, biko, teacher, sid } = await grund();
    const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
    assert.deepEqual(biko.schalteEin(unit.id), { ok: true });
    await biko.takt(unit.id);
    assert.match(biko.lese(unit.id).daten.braucht ?? "", /^Ich habe noch nichts, womit ich arbeiten kann\./);
    assert.equal(ab.leseAblauf(unit.id).stufe, "start");
    assert.equal(biko.lehrerSicht(units.getUnit(unit.id)!).status, "Biko wartet auf dich.");
  }
  // 2. die Lehrkraft hat schon eine Übung geschickt: Biko wartet sie ab und macht danach selbst weiter
  {
    const { units, ab, biko, teacher, sid, loese, log } = await grund();
    const cockpit = await import("./cockpit");
    const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
    const erste = await cockpit.sendeAusGenerator(unit.id, KUE, teacher.id);
    assert.ok("assignmentId" in erste, JSON.stringify(erste));
    biko.schalteEin(unit.id);
    await biko.takt(unit.id);
    assert.equal(biko.lese(unit.id).daten.braucht, null, "Biko fragt nicht");
    assert.equal(ab.leseAblauf(unit.id).stufe, "ueben");
    assert.match(log(unit.id)[0], /^Am Tablet ist schon „.+“\. Ich mache dort weiter/);
    assert.equal(ab.uebenStand(unit.id).einzeln.length, 1, "solange die Übung läuft, kommt keine neue");
    loese(erste.assignmentId, (i) => i > 0);
    await biko.takt(unit.id);
    assert.match(log(unit.id)[0], /^Übung fertig/);
    await biko.kindWeiter(unit.id);
    assert.equal(ab.uebenStand(unit.id).einzeln.length, 2);
    assert.match(log(unit.id)[0], /^Übung geschickt: .* \(zu den Fehlern\)\.$/);
  }
  // 3. keine Übung heute, aber Stoff vom letzten Mal: der Kurztest dazu
  {
    const { units, ab, biko, teacher, sid, loese, log } = await grund();
    const cockpit = await import("./cockpit");
    const { endUnit } = await import("./learning");
    const alt = units.startUnit(teacher.id, sid, { at: Date.now() - 3 * 86_400_000, subject: "Mathematik" }).unit;
    const u = await cockpit.sendeAusGenerator(alt.id, KUE, teacher.id);
    assert.ok("assignmentId" in u, JSON.stringify(u));
    loese(u.assignmentId, (i) => i !== 1);
    endUnit(alt.id, { byTeacherId: teacher.id, at: Date.now() - 3 * 86_400_000 + 3_000_000 });
    const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
    biko.schalteEin(unit.id);
    await biko.takt(unit.id);
    assert.equal(biko.lese(unit.id).daten.braucht, null);
    assert.equal(ab.leseAblauf(unit.id).stufe, "kurztest");
    assert.ok(log(unit.id).some((t) => t.startsWith("Ich beginne mit einem Kurztest zum Stoff vom letzten Mal")));
    assert.match(log(unit.id)[0], /^Kurztest geschickt/);
  }
});

test("die Zeit: Biko arbeitet bis zum geplanten Ende im Wochenplan, hört dann auf und beendet die Einheit nicht", async () => {
  const { units, ab, biko, teacher, sid, repo } = await grund();
  const planung = await import("./planung/repo");
  const zeit = await import("./planung/zeit");
  const cockpit = await import("./cockpit");
  // heute 13:00 Wiener Zeit im Winter (12:00 UTC); der Platz ist 12:30–14:10, die Einheit begann erst um 12:58
  const heute = zeit.wienerDatum();
  const jetzt = Date.parse(`${heute}T12:00:00Z`);
  const minuten = zeit.wienerMinuten(new Date(jetzt));
  const raum = planung.createRaum({ building: "Haus", name: "Raum 1", mode: "vor_ort" });
  const platz = planung.legePlatzAn({ week_start: zeit.wochenstartVon(heute), weekday: zeit.wochentagVon(heute), start_min: minuten - 30, geplante_dauer: 100, teacher_id: teacher.id, student_id: sid, room_id: raum });
  assert.ok(platz.ok, JSON.stringify(platz));
  assert.equal(planung.veroeffentlicheWoche(zeit.wochenstartVon(heute)).ok, true);
  const unit = units.startUnit(teacher.id, sid, { at: jetzt - 2 * 60_000, platzId: platz.ok ? platz.id : 0, subject: "Mathematik" }).unit;
  assert.ok(units.platzFuerEinheit(unit), "die Einheit hängt am Platz");
  const ende = jetzt + 70 * 60_000;
  assert.equal(biko.endeNachPlan(unit, jetzt), new Date(ende).toISOString(), "das Ende des Platzes, nicht Start plus 100 Minuten");
  // weniger als 20 Minuten bis zum geplanten Ende: keine Uhr, Biko hört auf, wenn alles geübt ist
  assert.equal(biko.endeNachPlan(unit, ende - 10 * 60_000), null);
  // ohne Platz: Start plus die übliche Dauer
  const frei = units.startUnit(teacher.id, repo.createStudent({ name: "Ole Ohneplatz", grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" }), { at: jetzt - 30 * 60_000, subject: "Mathematik" }).unit;
  assert.equal(biko.endeNachPlan(frei, jetzt), new Date(jetzt + 70 * 60_000).toISOString());

  const erste = await cockpit.sendeAusGenerator(unit.id, KUE, teacher.id);
  assert.ok("assignmentId" in erste);
  (await import("./tafel-senden")).zeigeUebung(unit, erste.assignmentId);
  biko.schalteEin(unit.id, jetzt);
  await biko.takt(unit.id, jetzt);
  assert.equal(biko.lese(unit.id).daten.endeUm, new Date(ende).toISOString());
  assert.equal(ab.leseAblauf(unit.id).stufe, "ueben");
  // das geplante Ende, mitten in der Übung: Biko ist aus, die Einheit läuft, die Stufe und die Übung am Tablet bleiben
  await biko.takt(unit.id, ende + 1_000);
  assert.equal(biko.bikoAn(unit.id), false);
  const danach = units.getUnit(unit.id)!;
  assert.equal(danach.status, "gestartet", "Biko beendet die Einheit nicht");
  assert.equal(danach.device_view, `aufgabe:${erste.assignmentId}`);
  assert.equal(ab.leseAblauf(unit.id).stufe, "ueben");
  assert.equal(repo.listHomework(sid).length, 0, "die Hausübung gibt die Lehrkraft im Abschluss mit");
  assert.match(biko.protokoll(unit.id)[0].text, /^Die geplante Zeit ist um \(\d\d:\d\d\)\. Ich höre auf\. Die Einheit läuft weiter: du beendest sie selbst/);
  const sicht = biko.lehrerSicht(danach);
  assert.match(sicht.aufgehoert ?? "", /^Die geplante Zeit ist um/);
  assert.equal(biko.tabletSicht(unit.id), null, "das Tablet zeigt wieder, was es immer zeigt");
  // der Takt tut danach nichts mehr
  const zeilen = biko.protokoll(unit.id).length;
  await biko.bikoTick(ende + 60_000);
  assert.equal(biko.protokoll(unit.id).length, zeilen);
  // der Schüler kam zu spät, es geht länger: „Biko starten“ macht ohne Uhr weiter
  biko.schalteEin(unit.id, ende + 120_000);
  assert.equal(biko.lese(unit.id).daten.endeUm, null);
  assert.equal(biko.lehrerSicht(units.getUnit(unit.id)!).aufgehoert, null);
});

test("ein Test steht an: Biko folgt dem Test-Fahrplan (Kurzcheck, das schwächste Thema, neue Aufgaben)", async () => {
  const { units, ab, biko, teacher, sid, loese, log, sp, paketId, blatt, repo } = await mitTest();
  const ns = await import("./testpaket-nachschub");
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
  biko.schalteEin(unit.id);
  await biko.takt(unit.id);
  // Biko fragt nicht, womit: der Kurzcheck des Test-Pakets geht aufs Tablet
  assert.equal(biko.lese(unit.id).daten.braucht, null);
  assert.equal(ab.leseAblauf(unit.id).stufe, "ueben");
  assert.ok(log(unit.id).some((t) => /^Schularbeit Mathematik .+: ich arbeite nach dem Test-Fahrplan\.$/.test(t)), log(unit.id).join(" | "));
  const kurz = ab.uebenStand(unit.id).letzte!;
  assert.equal(repo.getAssignment(kurz.assignmentId)!.worksheet_id, blatt("vorbereitung").id);
  assert.match(log(unit.id)[0], /^Übung geschickt: .* \(nach dem Test-Fahrplan\)\.$/);
  // alles falsch: jedes Thema fehlt; als Nächstes die Übungen zum ersten
  loese(kurz.assignmentId, () => false);
  await biko.takt(unit.id);
  const pause = biko.tabletSicht(unit.id)!;
  assert.ok(pause.art === "pause");
  assert.match(pause.text, /Als Nächstes kommt „.+“ für den Test\.$/);
  assert.doesNotMatch(pause.text, /biko|\bki\b|\b(ich|mir|mich)\b/i);
  // je Thema gibt es ein Übungsblatt: das schwächste zuerst, eines nach dem anderen, jedes mit Fehlern
  const geuebt: string[] = [];
  let letzte = kurz;
  for (let i = 0; i < THEMEN.length; i++) {
    await biko.kindWeiter(unit.id);
    letzte = ab.uebenStand(unit.id).letzte!;
    const b = sp.paketBlaetter(sp.getStoffpaket(paketId)!).find((x) => x.id === repo.getAssignment(letzte.assignmentId)!.worksheet_id)!;
    assert.equal(b.rolle, "uebung");
    geuebt.push(b.thema);
    loese(letzte.assignmentId, (n) => n === 0);
    await biko.takt(unit.id);
  }
  assert.deepEqual([...geuebt].sort(), [...THEMEN].sort());
  const zweite = letzte;
  // zu keinem Thema gibt es noch ein Blatt, und keines sitzt: Biko lässt zum schwächsten neue Aufgaben erstellen
  const dran = (await import("./testplan")).fahrplanFuerEinheit(sid, "Mathematik").fahrplan!.schritt;
  assert.ok(dran.art === "nachschub");
  const thema = dran.thema;
  const ki = await mitKi((req) => (req.fn === "aufgabenpruefung" ? URTEILE(req) : { blaetter: [{ aufgaben: aufgaben(4, 80, thema) }] }));
  await biko.kindWeiter(unit.id);
  assert.equal(biko.lese(unit.id).daten.entsteht, thema);
  assert.deepEqual(biko.lese(unit.id).daten.testNeu, [thema]);
  assert.match(biko.lehrerSicht(units.getUnit(unit.id)!).status, /^Biko lässt neue Aufgaben zu „.+“ erstellen\.$/);
  assert.equal(biko.tabletSicht(unit.id)?.art, "warten");
  await ns.warteAufNachschub(paketId);
  ki.aus();
  assert.deepEqual(ki.gefragt.map((q) => q.fn), ["nachschub", "aufgabenpruefung"]);
  await biko.takt(unit.id);
  const dritte = ab.uebenStand(unit.id).letzte!;
  assert.notEqual(dritte.assignmentId, zweite.assignmentId);
  const drittesBlatt = sp.paketBlaetter(sp.getStoffpaket(paketId)!).find((b) => b.id === repo.getAssignment(dritte.assignmentId)!.worksheet_id)!;
  assert.deepEqual([drittesBlatt.rolle, drittesBlatt.thema, drittesBlatt.nachschub], ["uebung", thema, true]);
  assert.equal(biko.lese(unit.id).daten.entsteht, null);
  // wieder Fehler: zu diesem Thema fragt Biko die KI in dieser Einheit kein zweites Mal
  loese(dritte.assignmentId, () => false);
  await biko.takt(unit.id);
  await biko.kindWeiter(unit.id);
  assert.equal(ki.gefragt.length, 2);
  assert.equal(units.getUnit(unit.id)!.status, "gestartet");
});

test("„Was soll … heute besonders üben?“: Stichwörter werden Test-Thema, Fähigkeit oder Rückfrage und kommen als Nächstes dran", async () => {
  const { units, ab, biko, teacher, sid, loese, log, sp, paketId, repo } = await mitTest({ schule: "AHS", klasse: 3 });
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
  biko.schalteEin(unit.id);
  await biko.takt(unit.id);
  const kurz = ab.uebenStand(unit.id).letzte!;
  // mitten in der Übung: „erweitern“ ist ein Thema des Tests, „Brüche kürzen“ eine Fähigkeit, „Prozentrechnung“ unklar, der Rest unbekannt
  await biko.wuensche(unit.id, "erweitern, Brüche kürzen, Prozentrechnung, Quarkolino");
  let d = biko.lese(unit.id).daten;
  assert.deepEqual(d.wuensche, [{ art: "test", thema: "Erweitern" }, { art: "skill", skillId: KUE }]);
  assert.deepEqual(d.wunschOffen.map((o) => o.wort), ["Prozentrechnung"]);
  assert.ok(d.wunschOffen[0].vorschlaege.length >= 1 && d.wunschOffen[0].vorschlaege.length <= 3);
  assert.deepEqual(d.wunschOhne, ["Quarkolino"]);
  assert.match(log(unit.id)[0], /^Mache ich: als Nächstes „Erweitern“ \(Test\), „.+“\. Zuerst wird die laufende Übung fertig; mit „weiter“ gleich\. Bei „Prozentrechnung“ bin ich nicht sicher.+ Zu „Quarkolino“ hat die App keine fertigen Aufgaben/);
  const sicht = biko.lehrerSicht(units.getUnit(unit.id)!);
  assert.equal(sicht.wuensche.length, 2);
  assert.equal(sicht.wunschOffen[0].vorschlaege.every((v) => v.name && v.name !== v.id), true);
  assert.equal(ab.uebenStand(unit.id).letzte!.assignmentId, kurz.assignmentId, "die laufende Übung macht das Kind zuerst fertig");
  // die Lehrkraft tippt einen Vorschlag an: er kommt dazu, und die App merkt sich die Wahl für dieselben Wörter
  const wahl = d.wunschOffen[0].vorschlaege[0];
  await biko.waehleWunsch(unit.id, "Prozentrechnung", wahl, teacher.id);
  d = biko.lese(unit.id).daten;
  assert.deepEqual(d.wuensche.at(-1), { art: "skill", skillId: wahl });
  assert.deepEqual(d.wunschOffen, []);
  await biko.wuensche(unit.id, "Prozentrechnung");
  assert.deepEqual(biko.lese(unit.id).daten.wunschOffen, [], "beim zweiten Mal ist es sicher");
  assert.equal(biko.lese(unit.id).daten.wuensche.filter((w) => w.art === "skill" && w.skillId === wahl).length, 1, "derselbe Wunsch steht nicht zweimal da");
  // nach der Übung: zuerst der Wunsch (die Übungen zu „Erweitern“ aus dem Test-Paket), nicht das schwächste Thema des Fahrplans
  loese(kurz.assignmentId, () => false);
  await biko.takt(unit.id);
  await biko.kindWeiter(unit.id);
  const zweite = ab.uebenStand(unit.id).letzte!;
  const b = sp.paketBlaetter(sp.getStoffpaket(paketId)!).find((x) => x.id === repo.getAssignment(zweite.assignmentId)!.worksheet_id)!;
  assert.deepEqual([b.rolle, b.thema], ["uebung", "Erweitern"]);
  assert.match(log(unit.id)[0], /^Übung geschickt: .* \(dein Wunsch\)\.$/);
  assert.equal(biko.lese(unit.id).daten.wuensche.length, 2);
  // dann die Fähigkeit: Aufgaben der App
  loese(zweite.assignmentId);
  await biko.takt(unit.id);
  await biko.kindWeiter(unit.id);
  const dritte = ab.uebenStand(unit.id).letzte!;
  assert.notEqual(dritte.assignmentId, zweite.assignmentId);
  assert.ok(repo.listTasks(repo.getAssignment(dritte.assignmentId)!.worksheet_id).every((t) => t.skillId === KUE));
  assert.match(log(unit.id)[0], /\(dein Wunsch\)\.$/);
});

test("ein Wunsch am Start reicht Biko als Thema; ein Thema, das sitzt, kommt kein drittes Mal", async () => {
  const { units, ab, biko, teacher, sid, loese, log } = await grund();
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
  biko.schalteEin(unit.id);
  await biko.takt(unit.id);
  assert.match(biko.lese(unit.id).daten.braucht ?? "", /Ich habe noch nichts/);
  await biko.wuensche(unit.id, "Brüche kürzen");
  assert.equal(biko.lese(unit.id).daten.braucht, null);
  assert.equal(ab.leseAblauf(unit.id).stufe, "ueben");
  const erste = ab.uebenStand(unit.id).letzte!;
  assert.match(log(unit.id)[0], /\(dein Wunsch\)\.$/);
  loese(erste.assignmentId);
  await biko.takt(unit.id);
  await biko.kindWeiter(unit.id);
  const zweite = ab.uebenStand(unit.id).letzte!;
  assert.notEqual(zweite.assignmentId, erste.assignmentId, "einmal noch dasselbe Thema");
  loese(zweite.assignmentId);
  await biko.takt(unit.id);
  await biko.kindWeiter(unit.id);
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 2, "zweimal alles richtig: keine dritte Übung zum selben Thema");
  assert.equal(biko.lese(unit.id).daten.spielt, true);
  assert.match(log(unit.id)[0], /sitzt: zweimal hintereinander alles richtig.+Lernspiele/);
  assert.equal(units.getUnit(unit.id)!.device_view, "spiele");
  // ein neuer Wunsch holt das Kind aus den Spielen
  await biko.wuensche(unit.id, "Brüche kürzen");
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 3);
  assert.equal(biko.lese(unit.id).daten.spielt, false);
  // „Neuen Stoff hochladen“: der Ablauf geht zum Stoff, Biko sagt, was es braucht, und die Übung bleibt am Tablet
  assert.equal(biko.lehrerSicht(units.getUnit(unit.id)!).stoffMoeglich, true);
  const view = units.getUnit(unit.id)!.device_view;
  await biko.neuerStoff(unit.id);
  assert.equal(ab.leseAblauf(unit.id).stufe, "stoff");
  assert.match(biko.lese(unit.id).daten.braucht ?? "", /^Ich brauche den Stoff von heute/);
  assert.equal(units.getUnit(unit.id)!.device_view, view);
  assert.equal(biko.lehrerSicht(units.getUnit(unit.id)!).stoffMoeglich, false);
});

test("die Lehrkraft schreibt Biko (ohne KI): Stand, Thema, weiter, neue Uhrzeit, Lernspiele, stopp; am Tablet steht davon nichts", async () => {
  const { units, ab, biko, teacher, sid, loese, log, repo } = await grund();
  const cockpit = await import("./cockpit");
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
  const erste = await cockpit.sendeAusGenerator(unit.id, KUE, teacher.id);
  assert.ok("assignmentId" in erste, JSON.stringify(erste));
  biko.schalteEin(unit.id);
  await biko.takt(unit.id);
  const tablet = () => `${JSON.stringify(biko.tabletSicht(unit.id))} ${units.getUnit(unit.id)!.device_view}`;

  // eine Frage: Biko antwortet aus dem Stand der Einheit, und beides steht im Protokoll der Lehrkraft
  await biko.schreibBiko(unit.id, "  wie läuft es?  ", teacher.id);
  assert.match(log(unit.id)[0], /^Übungen: 1 geschickt, 0 von 0 fertigen Aufgaben richtig\. Gerade läuft „.+“: 0 von \d+ Aufgaben fertig\. Ich arbeite bis \d\d:\d\d, das sind noch \d+ Minuten\.$/);
  assert.equal(log(unit.id)[1], "Du: wie läuft es?");
  assert.deepEqual(biko.protokoll(unit.id).slice(0, 2).map((e) => e.art), ["biko", "lehrer"]);

  // ein Thema: es kommt nach der laufenden Übung dran
  await biko.schreibBiko(unit.id, "mehr Brüche kürzen bitte", teacher.id);
  assert.deepEqual(biko.lese(unit.id).daten.wuensche, [{ art: "skill", skillId: KUE }]);
  assert.match(log(unit.id)[0], /^Mache ich: als Nächstes „.+“\. Zuerst wird die laufende Übung fertig; mit „weiter“ gleich\.$/);
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 1);

  // „weiter“ mitten in der Übung: sie bleibt liegen, die nächste kommt (der Wunsch)
  await biko.schreibBiko(unit.id, "weiter", teacher.id);
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 2);
  assert.match(log(unit.id)[0], /^Übung geschickt: .* \(dein Wunsch\)\.$/);
  assert.match(log(unit.id)[1], /^Mache ich: „.+“ bleibt liegen \(0 von \d+ Aufgaben fertig\), ich schicke die nächste Übung\.$/);
  assert.deepEqual(biko.lese(unit.id).daten.wuensche, []);

  // eine neue Uhrzeit: Biko arbeitet bis dahin (und beendet die Einheit auch dann nicht)
  const in50 = new Date(Date.now() + 50 * 60_000).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" });
  await biko.schreibBiko(unit.id, `mach bis ${in50}`, teacher.id);
  const ende = Date.parse(biko.lese(unit.id).daten.endeUm!);
  assert.ok(Math.abs(ende - (Date.now() + 50 * 60_000)) <= 60_000, "das neue Ende ist die geschriebene Uhrzeit von heute");
  assert.equal(log(unit.id)[0], `Mache ich: ich arbeite bis ${in50} und höre dann auf. Die Einheit beendest du selbst.`);
  await biko.schreibBiko(unit.id, "bis 00:00", teacher.id);
  assert.match(log(unit.id)[0], /ist schon vorbei|mehr als 4 Stunden/);
  assert.equal(Date.parse(biko.lese(unit.id).daten.endeUm!), ende, "eine Uhrzeit, die nicht geht, ändert nichts");

  // Lernspiele statt Übungen, und mit „weiter“ wieder Übungen
  await biko.schreibBiko(unit.id, "Lernspiele", teacher.id);
  assert.equal(biko.lese(unit.id).daten.spielt, true);
  assert.equal(units.getUnit(unit.id)!.device_view, "spiele");
  assert.match(log(unit.id)[0], /^Mache ich: am Tablet sind jetzt die Lernspiele zum Stoff, „.+“ bleibt liegen\./);
  await biko.takt(unit.id);
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 2, "solange gespielt wird, kommt keine Übung");
  await biko.schreibBiko(unit.id, "weiter", teacher.id);
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 3);
  const dritte = ab.uebenStand(unit.id).letzte!;

  // was Biko nicht kann, sagt es; die Hausübung gehört zum Abschluss
  await biko.schreibBiko(unit.id, "jetzt Hausübung", teacher.id);
  assert.match(log(unit.id)[0], /^Die Hausübung entsteht beim Abschluss/);
  assert.equal(repo.listHomework(sid).length, 0);

  // nichts davon steht am Tablet
  assert.doesNotMatch(tablet(), /Mache ich|wie läuft|Hausübung|biko/i);

  // „stopp“: Biko ist aus, die Einheit läuft weiter, die Übung bleibt am Tablet
  await biko.schreibBiko(unit.id, "stopp", teacher.id);
  assert.equal(biko.bikoAn(unit.id), false);
  assert.equal(units.getUnit(unit.id)!.status, "gestartet");
  assert.equal(log(unit.id)[0], "Ich höre auf. Du führst wieder selbst, die Einheit läuft weiter.");
  assert.equal(ab.uebenStand(unit.id).letzte!.assignmentId, dritte.assignmentId);
  // ist Biko aus, geht eine Nachricht ins Leere (die Karte zeigt das Feld dann nicht)
  const zeilen = biko.protokoll(unit.id, 200).length;
  await biko.schreibBiko(unit.id, "weiter", teacher.id);
  assert.equal(biko.protokoll(unit.id, 200).length, zeilen);
  void loese;
});

test("die Lehrkraft schreibt Biko (mit KI): Aufträge aus der festen Liste, Fragen aus dem Stand; kein Name geht hinaus; fällt die KI aus, gelten Stichwörter", async () => {
  const { units, ab, biko, teacher, sid, loese, log } = await grund();
  const cockpit = await import("./cockpit");
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
  const erste = await cockpit.sendeAusGenerator(unit.id, KUE, teacher.id);
  assert.ok("assignmentId" in erste);
  biko.schalteEin(unit.id);
  await biko.takt(unit.id);
  loese(erste.assignmentId, (i) => i > 0);
  await biko.takt(unit.id);
  let antwort: unknown = { auftraege: [], antwort: "[Name] hat bei Aufgabe 1 nur den Zähler gekürzt." };
  const ki = await mitKi(() => antwort);
  try {
    // eine genaue Frage: die KI antwortet aus dem Stand, der dabeisteht (Protokoll mit der falschen Aufgabe), ohne den Namen
    await biko.schreibBiko(unit.id, "wo hängt Timo?", teacher.id);
    assert.equal(log(unit.id)[0], "Timo hat bei Aufgabe 1 nur den Zähler gekürzt.");
    const frage = ki.gefragt.at(-1)!;
    assert.equal(frage.fn, "biko_auftrag");
    const inhalt = typeof frage.content === "string" ? frage.content : text(frage);
    assert.match(inhalt, /Stand der Einheit:[\s\S]*Stufe des Ablaufs: Üben\.[\s\S]*Hinweis: Aufgabe 1 von \d+ falsch[\s\S]*Nachricht der Lehrkraft:\nwo hängt \[Name\]\?/);
    assert.doesNotMatch(inhalt, /Timo|Probemann/);
    assert.match(String(frage.system), /du sprichst nie mit dem Kind/);

    // Aufträge: die App führt sie aus und bestätigt selbst; was die KI dazu schreibt, steht nirgends
    const in40 = new Date(Date.now() + 40 * 60_000).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" });
    antwort = { auftraege: [{ art: "ueben", themen: ["Brüche kürzen"], uhrzeit: "" }, { art: "ende", themen: [], uhrzeit: in40 }], antwort: "Erfunden: ich habe schon drei Übungen geschickt." };
    await biko.schreibBiko(unit.id, "er soll noch kürzen üben, und wir machen heute nur noch 40 minuten", teacher.id);
    assert.doesNotMatch(log(unit.id).join(" "), /Erfunden/);
    assert.ok(Math.abs(Date.parse(biko.lese(unit.id).daten.endeUm!) - (Date.now() + 40 * 60_000)) <= 60_000);
    assert.match(log(unit.id).slice(0, 4).join(" | "), /Mache ich: als Nächstes „.+“\./);
    assert.match(log(unit.id).slice(0, 4).join(" | "), new RegExp(`Mache ich: ich arbeite bis ${in40}`));

    // ein Auftrag, den es nicht gibt, oder eine Antwort, die nicht zum Schema passt: dann gelten die Stichwörter
    antwort = { auftraege: [{ art: "einheit_beenden", themen: [], uhrzeit: "" }], antwort: "" };
    await biko.schreibBiko(unit.id, "wie läuft es?", teacher.id);
    assert.match(log(unit.id)[0], /^Übungen: \d geschickt/);
    assert.equal(units.getUnit(unit.id)!.status, "gestartet");
  } finally {
    ki.aus();
  }
  void ab;
});

test("Biko meldet, wo es hängt: jede falsche Aufgabe mit Antwort und Lösung, und wenn am Tablet lange nichts kommt (je Stelle einmal)", async () => {
  const { units, ab, biko, teacher, sid, repo } = await grund();
  const cockpit = await import("./cockpit");
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
  const erste = await cockpit.sendeAusGenerator(unit.id, KUE, teacher.id);
  assert.ok("assignmentId" in erste);
  biko.schalteEin(unit.id);
  await biko.takt(unit.id);
  const hinweise = () => biko.protokoll(unit.id, 200).filter((e) => e.art === "hinweis").map((e) => e.text).reverse();
  assert.deepEqual(hinweise(), []);
  const a = repo.getAssignment(erste.assignmentId)!;
  const tasks = repo.listTasks(a.worksheet_id);
  const antworte = (i: number, richtig: boolean, final = true) =>
    repo.recordAttempt({ unit_id: unit.id, assignment_id: a.id, task_id: tasks[i].id, student_id: sid, skill_id: KUE, attempt_no: 1, answer: richtig ? "ok" : "7/9", correct: richtig ? 1 : 0, final: final ? 1 : 0, time_ms: 5_000, hints_used: 0, solution_viewed: 0, error_label: null, feedback: "" });

  // richtig: kein Hinweis; falsch mit noch einem Versuch: kein Hinweis; endgültig falsch: einer, mit Antwort und Lösung
  antworte(0, true);
  antworte(1, false, false);
  await biko.takt(unit.id);
  assert.deepEqual(hinweise(), []);
  antworte(1, false);
  await biko.takt(unit.id);
  assert.equal(hinweise().length, 1);
  assert.match(hinweise()[0], new RegExp(`^Aufgabe 2 von ${tasks.length} falsch: .+ Antwort: „7/9“, richtig: „.+“\\.$`));
  await biko.takt(unit.id);
  assert.equal(hinweise().length, 1, "dieselbe Aufgabe steht nicht zweimal da");

  // vier Minuten kommt nichts: ein Hinweis, und erst nach der nächsten Antwort wieder einer
  const spaeter = Date.now() + (biko.STILL_S + 5) * 1000;
  await biko.takt(unit.id, spaeter);
  await biko.takt(unit.id, spaeter + 30_000);
  assert.equal(hinweise().length, 2);
  assert.match(hinweise()[1], /^Seit 4 Minuten kommt keine Antwort: „.+“, 2 von \d+ Aufgaben sind fertig\.$/);
  // nichts davon steht am Tablet, und die Übung läuft weiter
  assert.equal(biko.tabletSicht(unit.id)?.art, "uebung");
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 1);
  // wieder einschalten meldet dieselben falschen Aufgaben nicht noch einmal
  biko.schalteAus(unit.id);
  biko.schalteEin(unit.id);
  await biko.takt(unit.id);
  assert.equal(hinweise().filter((h) => h.startsWith("Aufgabe")).length, 1);
});

test("eine Übung, die ganz auf die Bewertung der Lehrkraft wartet, kommt nicht noch einmal", async () => {
  const { units, ab, biko, teacher, sid, repo, log } = await grund();
  const cockpit = await import("./cockpit");
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
  const erste = await cockpit.sendeAusGenerator(unit.id, KUE, teacher.id);
  assert.ok("assignmentId" in erste);
  biko.schalteEin(unit.id);
  await biko.takt(unit.id);
  // jede Antwort wartet auf die Lehrkraft („zu bewerten“), die Übung ist abgegeben
  const a = repo.getAssignment(erste.assignmentId)!;
  const alt = new Date(Date.now() - 600_000).toISOString().slice(0, 19).replace("T", " ");
  for (const t of repo.listTasks(a.worksheet_id)) {
    repo.recordAttempt({ unit_id: unit.id, assignment_id: a.id, task_id: t.id, student_id: sid, skill_id: KUE, attempt_no: 1, answer: "frei", correct: 0, final: 1, time_ms: 5_000, hints_used: 0, solution_viewed: 0, error_label: null, feedback: "", created_at: alt, review: "offen" });
  }
  (await import("./db")).db().prepare("UPDATE assignments SET completed_at = datetime('now') WHERE id = ?").run(a.id);
  await biko.takt(unit.id);
  assert.match(log(unit.id)[0], /^Übung fertig \(„.+“\): 0 von 0 richtig, \d+ noch zu bewerten\.$/);
  assert.equal(biko.protokoll(unit.id, 200).filter((e) => e.art === "hinweis").length, 0, "was noch niemand bewertet hat, ist nicht „falsch“");
  await biko.kindWeiter(unit.id);
  await biko.takt(unit.id);
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 1, "dasselbe Blatt kommt nicht noch einmal");
  assert.match(log(unit.id).join(" | "), /warten auf deine Bewertung/);
  assert.equal(units.getUnit(unit.id)!.status, "gestartet");
});

test("Nachricht der Lehrkraft ohne KI: feste Wörter sind Aufträge, alles andere sind Themen zum Üben", async () => {
  const { auftragOhneKi } = await import("./biko-unterricht-ki");
  const art = (t: string, jetzt?: { uhr: string; ende: string | null }) => auftragOhneKi(t, jetzt).auftraege.map((a) => [a.art, ...a.themen, a.uhrzeit].filter(Boolean).join(":"));
  assert.deepEqual(art("stopp"), ["stopp"]);
  assert.deepEqual(art("Weiter"), ["weiter"]);
  assert.deepEqual(art("nächste Übung bitte"), ["weiter"]);
  assert.deepEqual(art("erklär das noch einmal"), ["nochmal_erklaeren"]);
  assert.deepEqual(art("Noch einmal erklären"), ["nochmal_erklaeren"]);
  assert.deepEqual(art("Zu den Übungen"), ["zu_den_uebungen"]);
  assert.deepEqual(art("Lernspiele"), ["spiele"]);
  assert.deepEqual(art("jetzt Hausübung"), ["hausuebung"]);
  assert.deepEqual(art("Wie läuft es?"), ["stand"]);
  assert.deepEqual(art("wo hängt er"), ["stand"]);
  assert.deepEqual(art("mach bis 12.30"), ["ende:12:30"]);
  assert.deepEqual(art("bis 9:05"), ["ende:09:05"]);
  assert.deepEqual(art("10 min länger", { uhr: "11:40", ende: "12:10" }), ["ende:12:20"]);
  assert.deepEqual(art("15 Minuten kürzer", { uhr: "11:40", ende: "12:10" }), ["ende:11:55"]);
  assert.deepEqual(art("mehr present perfect, unless und past continuous"), ["ueben:present perfect:unless:past continuous"]);
  assert.deepEqual(art("unless, past continuous, present perfect"), ["ueben:unless:past continuous:present perfect"]);
  assert.deepEqual(art("   "), []);
  // ein ganzer Satz ist kein Thema: ohne KI sagt Biko dann, was es versteht
  assert.deepEqual(art("schreib ihm eine nette Nachricht"), []);
});
