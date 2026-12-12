/**
 * „Biko unterrichtet“ (lib/biko-unterricht.ts): eine ganze Einheit, in der Biko führt. Stoff hochladen → Biko übernimmt ihn,
 * erklärt Schritt für Schritt, fragt, beurteilt (zwei Versuche, Denkanstoß, dann die Lösung), schickt die Übungen nach der Regel
 * des geführten Ablaufs, meldet sich nach jeder Übung und hört zur geplanten Zeit auf (die Einheit beendet die Lehrkraft). Dazu: Biko stoppen,
 * ohne KI, ohne Tablet. Kein Schlüssel, kein Aufruf nach außen: der Transport wird ersetzt. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { AIRequest } from "./ai/providers";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "biko-unterricht-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER"]) delete process.env[k];

const KUE = "mathe.brueche.kuerzen";
const aufgabe = (o: Record<string, unknown>) => ({
  category: "rechnung", format: "calc", skill_ids: [KUE], topic: "Brüche kürzen", difficulty: "mittel", passage: null, options: null, correct_option: null,
  accepted_answers: null, numeric: true, blanks: null, sample_answer: null, steps: null, case_sensitive: null, faulty_text: null, corrected_text: null,
  text_errors: null, answer_lines: null, math_start: null, variable: null, result_unit: null, result_form: null, round_to: null, parts: null,
  criteria: ["vollständig gekürzt"], solution: "", solution_steps: [], estimated_time_sec: 60, hints: ["Suche den größten gemeinsamen Teiler."], common_errors: [], ...o,
});
const BRUECHE = [["18/24", "3/4"], ["15/25", "3/5"], ["14/21", "2/3"], ["16/40", "2/5"], ["27/36", "3/4"], ["12/16", "3/4"], ["10/15", "2/3"], ["20/30", "2/3"]];
const schritt = (art: string, titel: string, o: Record<string, string> = {}) => ({ art, titel, minuten: 10, lehrer_sagt: `${titel}: so geht es.`, lehrer_fragt: "", erwartete_antwort: "", bei_fehler: "", notiz: "", ...o });
const STOFF = () => ({
  thema: "Brüche kürzen",
  skill_ids: [KUE],
  unsicher: [],
  lernzettel: { titel: "Brüche kürzen", einleitung: "Kürzen heißt teilen.", abschnitte: [{ ueberschrift: "Kürzen", text: "Der Wert bleibt gleich.", merke: "", beispiele: [] }], typische_fehler: [] },
  unterricht: {
    ziel: "Brüche vollständig kürzen.",
    schritte: [
      schritt("einstieg", "Pizza teilen"),
      schritt("erklaerung", "Kürzen"),
      schritt("frage", "Kurz gefragt", { lehrer_fragt: "Kürze 6/8.", erwartete_antwort: "3/4", bei_fehler: "Teile Zähler und Nenner durch dieselbe Zahl. Oft wird nur der Zähler geteilt." }),
      schritt("uebung", "Üben"),
    ],
  },
  uebungsblatt: BRUECHE.map(([b, e]) => aufgabe({ prompt: `Kürze ${b} so weit wie möglich.`, accepted_answers: [e], solution: `${b} = ${e}` })),
  test: [],
  vorbereitungstest: [],
  spielkarten: [],
});
const block = (text: string) => ({ art: "text", text, punkte: [], zeilen: [], schritt: false });
const DECK = { titel: "Brüche kürzen", folien: [1, 2, 3].map((n) => ({ titel: `Folie ${n}`, bloecke: [block("Kürzen heißt teilen.")], notiz: `Sag ${n}.`, schritte: [n], pruefen: [] })) };

/** Was die KI als Lesetexte zurückgibt: Schritt 1 gut, Schritt 2 mit „ich“ (fällt durch), Schritt 3 mit einer erfundenen Zahl (fällt durch). */
const LESETEXTE = { texte: [{ nr: 1, text: "Pizza teilen, das liest du hier selbst." }, { nr: 2, text: "Ich erkläre dir jetzt etwas ganz ohne Zahl." }, { nr: 3, text: "Kürzen geht immer durch 7, das merkst du dir." }] };

const usage = { input: 1_000, output: 100, cacheWrite: 0, cacheRead: 0, reasoning: 0 };

async function schueler(name: string, fach = "Mathematik") {
  const repo = await import("./repo");
  const devices = await import("./devices");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({
    name, grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: [fach],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  if (!devices.hasDevice(teacher.id)) devices.pairDevice(devices.createPairCode(teacher.id, teacher.id).code);
  return { teacher, sid };
}

test("eine ganze Einheit mit Biko: Stoff → erklären → fragen und beurteilen → üben → Rückmeldung → Biko hört auf, die Lehrkraft beendet", async () => {
  const router = await import("./ai/router");
  router.resetRouter();
  const gefragt: AIRequest[] = [];
  let urteil: { urteil: string; rueckmeldung: string; tipp: string } = { urteil: "falsch", rueckmeldung: "Du hast nur den Zähler geteilt.", tipp: "Was musst du mit dem Nenner auch tun?" };
  router.setTransport(async (req: AIRequest) => {
    gefragt.push(req);
    const parsed = req.fn === "praesentation" ? DECK : req.fn === "biko_antwort" ? urteil : req.fn === "biko_erklaeren" ? { erklaerung: "Stell dir 6 von 8 Stücken vor. Nimm immer zwei zusammen." } : req.fn === "biko_lesetext" ? LESETEXTE : STOFF();
    return { parsed, refusal: false, model: req.model, usage };
  });
  const repo = await import("./repo");
  const units = await import("./units");
  const ab = await import("./einheit-ablauf");
  const sp = await import("./stoffpaket");
  const cockpit = await import("./cockpit");
  const biko = await import("./biko-unterricht");
  const { submitAnswer } = await import("./service");
  const { saveUpload } = await import("./materials");
  const { teacher, sid } = await schueler("Mira Fotofrau");
  const start = Date.now() - 30 * 60_000;
  const unit = units.startUnit(teacher.id, sid, { at: start, subject: "Mathematik" }).unit;
  let now = Date.now();
  // niko, 11.12.2026: „der schüler soll ja nichts von Biko mitbekommen“: nichts, was aufs Tablet geht, nennt Biko, eine KI oder ein „ich“
  const sicht = () => {
    const s = biko.tabletSicht(unit.id);
    assert.doesNotMatch(JSON.stringify(s ?? ""), /biko|\bki\b|assistent|\b(ich|mir|mich|meine?)\b/i, "am Tablet steht nichts von Biko");
    return s;
  };

  // einschalten am Start, und es gibt noch gar nichts (kein Stoff, keine Übung, kein Test, nichts vom letzten Mal): Biko rät nicht
  assert.equal(sicht(), null, "aus: das Tablet zeigt, was es immer zeigt");
  assert.deepEqual(biko.schalteEin(unit.id, now), { ok: true });
  await biko.takt(unit.id, now);
  assert.match(biko.lese(unit.id).daten.braucht ?? "", /Ich habe noch nichts, womit ich arbeiten kann/);
  assert.equal(sicht()?.art, "warten");
  // 100 Minuten geplant, 30 vorbei: Biko unterrichtet nach der Uhr
  assert.equal(biko.lese(unit.id).daten.endeUm, new Date(start + 100 * 60_000).toISOString());

  // „Neues Thema“, noch kein Stoff: Biko sagt, was es braucht
  ab.waehleWeg(unit.id, "neu");
  await biko.takt(unit.id, now);
  assert.match(biko.lese(unit.id).daten.braucht ?? "", /Ich brauche den Stoff/);
  const zeilen = biko.protokoll(unit.id).length;
  await biko.takt(unit.id, now);
  assert.equal(biko.protokoll(unit.id).length, zeilen, "derselbe Grund steht nicht zweimal im Protokoll");

  // die Lehrkraft lädt den Stoff hoch: Biko wartet, übernimmt ihn dann selbst und beginnt zu erklären
  const foto = saveUpload({ name: "buch.jpg", data: Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("erfundenes Foto")]) }, { title: "Stoff vorbereiten", subject: "Mathematik", studentId: sid, teacherId: teacher.id }).id;
  const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, unitId: unit.id, fach: "Mathematik", anweisung: "", materialIds: [foto], teile: ["praesentation", "uebung", "lernzettel"], keinName: true });
  assert.ok("id" in r, JSON.stringify(r));
  await biko.takt(unit.id, now);
  assert.equal(biko.lese(unit.id).daten.braucht, null, "der Stoff wird vorbereitet: Biko wartet, braucht aber niemanden");
  assert.match(biko.lese(unit.id).daten.warten ?? "", /Dein Stoff wird gerade vorbereitet/);
  await sp.warteAuf(r.id);
  await biko.takt(unit.id, now);
  assert.equal(sp.getStoffpaket(r.id)!.status, "uebernommen");
  let s = sicht()!;
  assert.equal(s.art, "schritt");
  assert.ok(s.art === "schritt");
  assert.deepEqual([s.nr, s.von, s.titel, s.text, s.frage, s.geloest, s.letzter], [1, 3, "Pizza teilen", "Pizza teilen, das liest du hier selbst.", null, true, false]);
  // der Sprechtext ist zum Lesetext geworden, aber nur, wo er die Prüfung besteht (kein „ich“, keine neue Zahl)
  assert.deepEqual(Object.keys(biko.lese(unit.id).daten.lesetext?.texte ?? {}).length, 1);
  assert.equal(gefragt.filter((q) => q.fn === "biko_lesetext").length, 1, "ein Aufruf je Stoff");
  assert.equal(units.getUnit(unit.id)!.device_view, "", "Bikos Bildschirm ist die Ansicht „start“");
  assert.match(biko.lehrerSicht(units.getUnit(unit.id)!).status, /Biko erklärt Schritt 1 von 3/);

  // das Kind tippt „Weiter“: Schritt 2, dann Schritt 3 mit der Frage
  await biko.kindWeiter(unit.id, now);
  await biko.kindWeiter(unit.id, now);
  s = sicht()!;
  assert.ok(s.art === "schritt");
  assert.deepEqual([s.nr, s.frage, s.geloest, s.loesung, s.letzter], [3, "Kürze 6/8.", false, null, true]);
  assert.equal(ab.leseAblauf(unit.id).schrittId, ab.erklaerSchritte(ab.erklaerPaket(unit.id)!)[2].id, "derselbe Stand wie die Karte der Lehrkraft");

  // „Weiter“ ohne Antwort geht nicht
  await biko.kindWeiter(unit.id, now);
  assert.equal(ab.leseAblauf(unit.id).stufe, "erklaeren");

  // erster Versuch falsch: Rückmeldung und Denkanstoß, die Lösung bleibt am Server
  await biko.kindAntwort(unit.id, "3/8", now);
  s = sicht()!;
  assert.ok(s.art === "schritt");
  assert.deepEqual(s.versuche, [{ antwort: "3/8", urteil: "falsch", rueckmeldung: "Du hast nur den Zähler geteilt.", tipp: "Was musst du mit dem Nenner auch tun?" }]);
  assert.deepEqual([s.geloest, s.loesung], [false, null]);
  assert.equal(JSON.stringify(s).includes("3/4"), false, "die erwartete Antwort steht vor dem Auflösen nirgends in dem, was ans Tablet geht");
  const frage = gefragt.find((q) => q.fn === "biko_antwort")!;
  assert.match(JSON.stringify(frage.content), /Erwartete Antwort:\\n3\/4/);
  assert.match(JSON.stringify(frage.content), /Das ist Versuch 1\./);
  assert.doesNotMatch(`${frage.system} ${JSON.stringify(frage.content)}`, /Mira|Fotofrau/, "kein Name geht hinaus");

  // „Das habe ich nicht verstanden“: derselbe Schritt noch einmal, einfacher; höchstens zweimal
  await biko.kindNichtVerstanden(unit.id, now);
  s = sicht()!;
  assert.ok(s.art === "schritt");
  assert.deepEqual(s.nochmal, ["Stell dir 6 von 8 Stücken vor. Nimm immer zwei zusammen."]);
  await biko.kindNichtVerstanden(unit.id, now);
  await biko.kindNichtVerstanden(unit.id, now);
  s = sicht()!;
  assert.ok(s.art === "schritt");
  assert.equal(s.nochmal.length, 2);
  assert.equal(s.darfNochmal, false);
  assert.ok(cockpit.leseStand(unit.id).nichtVerstanden[ab.leseAblauf(unit.id).schrittId!] >= 1, "die Dokumentation erfährt es");

  // zweiter Versuch richtig: gelöst; in der Dokumentation zählt das als „teilweise“ (erst beim zweiten Mal)
  urteil = { urteil: "richtig", rueckmeldung: "Ja, 6/8 ist 3/4.", tipp: "sollte nicht erscheinen" };
  await biko.kindAntwort(unit.id, "3/4", now);
  s = sicht()!;
  assert.ok(s.art === "schritt");
  assert.deepEqual([s.geloest, s.loesung, s.versuche.length, s.versuche[1].tipp], [true, null, 2, ""]);
  assert.equal(cockpit.leseStand(unit.id).antworten[ab.leseAblauf(unit.id).schrittId!], "teilweise");
  assert.match(JSON.stringify(gefragt.filter((q) => q.fn === "biko_antwort")[1].content), /letzte Versuch \(Versuch 2\)/);
  // eine dritte Antwort zählt nicht mehr
  await biko.kindAntwort(unit.id, "nochmal", now);
  assert.equal(gefragt.filter((q) => q.fn === "biko_antwort").length, 2);

  // „Verstanden: zu den Übungen“: das Übungsblatt aus dem Stoff geht ans Tablet (ohne KI, die Bilder liest: mit Antwortfeldern)
  router.setTransport(null);
  await biko.kindWeiter(unit.id, now);
  assert.equal(ab.leseAblauf(unit.id).stufe, "ueben");
  const erste = ab.uebenStand(unit.id).letzte!;
  assert.equal(erste.auswertung.aufgaben, 8);
  assert.equal(units.getUnit(unit.id)!.device_view, `aufgabe:${erste.assignmentId}`);
  assert.equal(biko.lese(unit.id).daten.uebungen, 1);
  // am Tablet zurück auf „Aufgaben“: Biko zeigt den Weg zur Übung
  assert.deepEqual(sicht(), { art: "uebung", assignmentId: erste.assignmentId, titel: erste.titel });
  // solange die Übung läuft, schickt Biko nichts Neues
  await biko.takt(unit.id, now);
  await biko.takt(unit.id, now);
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 1);

  // das Kind löst: 6 richtig, 2 aufgegeben
  const student = repo.getStudent(sid)!;
  const tasks = repo.listTasks(repo.getAssignment(erste.assignmentId)!.worksheet_id);
  for (const [i, t] of tasks.entries()) {
    await submitAnswer({ token: student.access_token, assignmentId: erste.assignmentId, taskId: t.id, answer: i < 6 ? BRUECHE[i][1] : "", timeMs: 5_000, hintsUsed: 0, giveUp: i >= 6 });
  }
  // gleich danach lässt Biko das Ergebnis der letzten Aufgabe noch stehen …
  await biko.takt(unit.id, now);
  assert.equal(biko.lese(unit.id).daten.pause, null);
  // … und meldet sich ein paar Sekunden später mit der Rückmeldung
  now += 15_000;
  await biko.takt(unit.id, now);
  const pause = sicht()!;
  assert.equal(pause.art, "pause");
  assert.ok(pause.art === "pause");
  assert.match(pause.text, /^Du hast 6 von 8 Aufgaben richtig\. Bei „.+“ üben wir die Fehler noch einmal\.$/);
  assert.equal(units.getUnit(unit.id)!.device_view, "", "zurück auf Bikos Bildschirm");
  await biko.takt(unit.id, now + 5_000);
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 1, "Biko wartet auf „Weiter“");

  // „Weiter“: neue Aufgaben zu den Fehlern, aus dem Generator, ohne KI
  await biko.kindWeiter(unit.id, now);
  const zweite = ab.uebenStand(unit.id).letzte!;
  assert.notEqual(zweite.assignmentId, erste.assignmentId);
  assert.equal(biko.lese(unit.id).daten.uebungen, 2);
  assert.equal(units.getUnit(unit.id)!.device_view, `aufgabe:${zweite.assignmentId}`);
  assert.match(biko.protokoll(unit.id)[0].text, /^Übung geschickt: .* \(zu den Fehlern\)\.$/);

  // die Zeit ist um, mitten in der Übung: Biko hört auf. Die Einheit läuft weiter (niko, 12.12.2026: „nicht selbst die einheit
  // beenden“), die Übung bleibt am Tablet, und nichts ist an der Lehrkraft vorbei mitgegeben
  now = start + 100 * 60_000;
  await biko.takt(unit.id, now);
  assert.equal(biko.bikoAn(unit.id), false);
  assert.equal(sicht(), null);
  assert.equal(ab.leseAblauf(unit.id).stufe, "ueben");
  const laeuft = units.getUnit(unit.id)!;
  assert.equal(laeuft.status, "gestartet");
  assert.equal(laeuft.device_view, `aufgabe:${zweite.assignmentId}`);
  assert.equal(repo.listHomework(sid).filter((h) => h.unit_id === unit.id).length, 0);
  const schluss = biko.protokoll(unit.id)[0].text;
  assert.match(schluss, /^Die geplante Zeit ist um \(\d\d:\d\d\)\. Ich höre auf\. Die Einheit läuft weiter: du beendest sie selbst mit „Einheit beenden“\./);
  assert.match(biko.lehrerSicht(laeuft).aufgehoert ?? "", /^Die geplante Zeit ist um/);
  await biko.takt(unit.id, now + 25_000);
  assert.equal(units.getUnit(unit.id)!.status, "gestartet");
  // die Lehrkraft beendet selbst: die Dokumentation nennt, was Biko erklärt hat
  const { endUnit } = await import("./learning");
  endUnit(unit.id, { byTeacherId: teacher.id, at: now + 60_000 });
  const zu = units.getUnit(unit.id)!;
  assert.deepEqual([zu.status, zu.ended_by], ["beendet", "lehrer"]);
  const lesson = repo.getLessonForUnit(unit.id)!;
  assert.match(lesson.activities, /Erklärt mit Präsentation: „Brüche kürzen“, 3 von 3 Schritten; Fragen: 1 teilweise\./);
  // das Protokoll, das Älteste zuerst: wer was getan hat
  const arten = biko.protokoll(unit.id, 200).reverse();
  assert.equal(arten[0].text, "Biko unterrichtet ab jetzt.");
  assert.ok(arten.some((e) => e.art === "kind" && e.text === "Antwort: „3/8“"));
  assert.ok(arten.some((e) => e.art === "kind" && e.text.startsWith("„Das habe ich nicht verstanden“ bei Schritt 3")));
  assert.ok(arten.some((e) => e.art === "biko" && e.text.startsWith("Falsch: Du hast nur den Zähler geteilt. Tipp:")));
  // danach tut der Takt nichts mehr
  await biko.bikoTick(now + 60_000);
  assert.equal(biko.protokoll(unit.id)[0].text, schluss);
});

test("Biko stoppen: Biko hört sofort auf, der geführte Ablauf steht, wo Biko war; wieder einschalten macht dort weiter", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const router = await import("./ai/router");
  router.resetRouter();
  router.setTransport(async (req: AIRequest) => ({ parsed: req.fn === "praesentation" ? DECK : STOFF(), refusal: false, model: req.model, usage }));
  try {
    const units = await import("./units");
    const ab = await import("./einheit-ablauf");
    const sp = await import("./stoffpaket");
    const biko = await import("./biko-unterricht");
    const { teacher, sid } = await schueler("Jonas Zuschauer");
    // die Einheit läuft schon 95 Minuten: Biko richtet sich nicht mehr nach der Uhr
    const unit = units.startUnit(teacher.id, sid, { at: Date.now() - 95 * 60_000, subject: "Mathematik" }).unit;
    const now = Date.now();
    const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, unitId: unit.id, fach: "Mathematik", anweisung: "Brüche kürzen, Buch Seite 40", materialIds: [], teile: ["praesentation", "uebung", "lernzettel"], keinName: true });
    assert.ok("id" in r, JSON.stringify(r));
    await sp.warteAuf(r.id);
    // Stoff ist schon da, am Start noch nichts gewählt: Biko nimmt „Neues Thema“ selbst
    biko.schalteEin(unit.id, now);
    await biko.takt(unit.id, now);
    assert.equal(biko.lese(unit.id).daten.endeUm, null);
    assert.deepEqual([ab.leseAblauf(unit.id).weg, ab.leseAblauf(unit.id).stufe], ["neu", "erklaeren"]);
    await biko.kindWeiter(unit.id, now);
    const schritt2 = ab.leseAblauf(unit.id).schrittId;
    assert.equal(biko.tabletSicht(unit.id)?.art, "schritt");

    assert.deepEqual(biko.schalteAus(unit.id, now), { ok: true });
    assert.equal(biko.tabletSicht(unit.id), null);
    assert.deepEqual([ab.leseAblauf(unit.id).stufe, ab.leseAblauf(unit.id).schrittId], ["erklaeren", schritt2]);
    assert.equal(biko.protokoll(unit.id)[0].text, "Du hast Biko gestoppt.");
    // aus: weder der Takt noch ein Tipp am Tablet bewegt etwas
    await biko.kindWeiter(unit.id, now);
    await biko.bikoTick(now);
    assert.equal(ab.leseAblauf(unit.id).schrittId, schritt2);

    // die Lehrkraft geht selbst einen Schritt weiter und gibt wieder ab: Biko steht dort
    const schritte = ab.erklaerSchritte(ab.erklaerPaket(unit.id)!);
    ab.setzeSchritt(unit.id, schritte[2].id);
    biko.schalteEin(unit.id, now);
    await biko.takt(unit.id, now);
    const s = biko.tabletSicht(unit.id)!;
    assert.ok(s.art === "schritt");
    assert.equal(s.nr, 3);

    // beendet die Lehrkraft die Einheit selbst, ist Biko damit aus
    const { endUnit } = await import("./learning");
    endUnit(unit.id, { byTeacherId: teacher.id });
    await biko.bikoTick(now);
    assert.equal(biko.bikoAn(unit.id), false);
  } finally {
    router.setTransport(null);
  }
});

test("ohne KI: Biko urteilt nach Stichwörtern, zeigt die hinterlegte Hilfe und löst nach dem zweiten Versuch auf", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const router = await import("./ai/router");
  router.resetRouter();
  router.setTransport(async (req: AIRequest) => ({ parsed: req.fn === "praesentation" ? DECK : STOFF(), refusal: false, model: req.model, usage }));
  const units = await import("./units");
  const ab = await import("./einheit-ablauf");
  const sp = await import("./stoffpaket");
  const cockpit = await import("./cockpit");
  const biko = await import("./biko-unterricht");
  const { teacher, sid } = await schueler("Lena Ohneki");
  const unit = units.startUnit(teacher.id, sid, { at: Date.now() - 95 * 60_000, subject: "Mathematik" }).unit;
  const now = Date.now();
  const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, unitId: unit.id, fach: "Mathematik", anweisung: "Brüche kürzen", materialIds: [], teile: ["praesentation", "uebung", "lernzettel"], keinName: true });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  router.setTransport(null);

  biko.schalteEin(unit.id, now);
  await biko.takt(unit.id, now);
  await biko.kindWeiter(unit.id, now);
  await biko.kindWeiter(unit.id, now);
  await biko.kindAntwort(unit.id, "keine Ahnung", now);
  let s = biko.tabletSicht(unit.id)!;
  assert.ok(s.art === "schritt");
  assert.deepEqual(s.versuche, [{ antwort: "keine Ahnung", urteil: "falsch", rueckmeldung: "Das stimmt noch nicht.", tipp: "Teile Zähler und Nenner durch dieselbe Zahl." }]);
  // ohne KI kommt auf „nicht verstanden“ die hinterlegte Hilfe, beim zweiten Mal erfährt es die Lehrkraft
  await biko.kindNichtVerstanden(unit.id, now);
  await biko.kindNichtVerstanden(unit.id, now);
  s = biko.tabletSicht(unit.id)!;
  assert.ok(s.art === "schritt");
  assert.equal(s.nochmal[0], "Teile Zähler und Nenner durch dieselbe Zahl. Oft wird nur der Zähler geteilt.");
  assert.match(s.nochmal[1], /dein Lehrer hilft dir/);
  assert.match(biko.protokoll(unit.id)[0].text, /ist nicht verstanden, und ich kann ihn gerade nicht anders erklären/);
  assert.equal(biko.protokoll(unit.id)[0].art, "braucht");
  // zweiter Versuch wieder falsch: Biko löst auf, die Lösung kommt jetzt ans Tablet
  await biko.kindAntwort(unit.id, "6/4", now);
  s = biko.tabletSicht(unit.id)!;
  assert.ok(s.art === "schritt");
  assert.deepEqual([s.geloest, s.loesung, s.versuche[1].rueckmeldung], [true, "3/4", "Die Antwort ist: 3/4"]);
  assert.equal(cockpit.leseStand(unit.id).antworten[ab.leseAblauf(unit.id).schrittId!], "falsch");

  // ohne Uhr: nach dem Übungsblatt und den Aufgaben zu den Fehlern ist Schluss, sobald alles geübt ist (hier: gleich nach „Weiter“
  // läuft die erste Übung; Biko wartet)
  await biko.kindWeiter(unit.id, now);
  assert.equal(ab.leseAblauf(unit.id).stufe, "ueben");
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 1);
});

test("in der Erklärung schreibt die Lehrkraft Biko: weiter, noch einmal erklären, zu den Übungen; Biko meldet, wenn auf eine Frage nichts kommt", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const router = await import("./ai/router");
  router.resetRouter();
  router.setTransport(async (req: AIRequest) => ({ parsed: req.fn === "praesentation" ? DECK : STOFF(), refusal: false, model: req.model, usage }));
  const units = await import("./units");
  const ab = await import("./einheit-ablauf");
  const sp = await import("./stoffpaket");
  const biko = await import("./biko-unterricht");
  const { teacher, sid } = await schueler("Nora Schreibtmit");
  const unit = units.startUnit(teacher.id, sid, { at: Date.now() - 20 * 60_000, subject: "Mathematik" }).unit;
  const now = Date.now();
  const r = sp.starteStoffpaket({ studentId: sid, teacherId: teacher.id, unitId: unit.id, fach: "Mathematik", anweisung: "Brüche kürzen", materialIds: [], teile: ["praesentation", "uebung", "lernzettel"], keinName: true });
  assert.ok("id" in r, JSON.stringify(r));
  await sp.warteAuf(r.id);
  router.setTransport(null);
  const log = () => biko.protokoll(unit.id, 200).map((e) => e.text);
  const schritt = () => {
    const s = biko.tabletSicht(unit.id)!;
    assert.ok(s.art === "schritt");
    // niko, 12.12.2026: „Biko darf niemals mit dem schüler direkt reden. auch darf der schüler niemals biko sehen“
    assert.doesNotMatch(JSON.stringify(s), /biko|mache ich|\bdu:/i);
    return s;
  };

  biko.schalteEin(unit.id, now);
  await biko.takt(unit.id, now);
  assert.equal(schritt().nr, 1);
  // ein Thema mitten in der Erklärung: es kommt danach, die Erklärung läuft weiter
  await biko.schreibBiko(unit.id, "Brüche kürzen", teacher.id, now);
  assert.match(log()[0], /^Mache ich: als Nächstes „.+“\. Das kommt nach der Erklärung; mit „zu den Übungen“ gleich\.$/);
  assert.equal(schritt().nr, 1);
  // „weiter“: der nächste Schritt, ohne dass das Kind tippt
  await biko.schreibBiko(unit.id, "weiter", teacher.id, now);
  assert.equal(schritt().nr, 2);
  assert.match(log().slice(0, 2).join(" | "), /Ich erkläre Schritt 2 von 3: Kürzen \| Mache ich: Schritt 1 ist fertig, weiter mit Schritt 2\./);
  await biko.schreibBiko(unit.id, "Weiter", teacher.id, now);
  assert.deepEqual([schritt().nr, schritt().frage, schritt().geloest], [3, "Kürze 6/8.", false]);

  // auf die Frage kommt vier Minuten nichts: Biko meldet es der Lehrkraft, einmal
  const spaeter = now + (biko.STILL_S + 10) * 1000;
  await biko.takt(unit.id, spaeter);
  await biko.takt(unit.id, spaeter + 20_000);
  const hinweise = biko.protokoll(unit.id, 200).filter((e) => e.art === "hinweis").map((e) => e.text);
  assert.deepEqual(hinweise, ["Seit 4 Minuten kommt keine Antwort auf die Frage von Schritt 3 von 3 („Kurz gefragt“)."]);

  // „noch einmal erklären“: dasselbe wie „Das habe ich nicht verstanden“ am Tablet (ohne KI die hinterlegte Hilfe), als Text der App
  await biko.schreibBiko(unit.id, "erklär das noch einmal einfacher", teacher.id, spaeter + 30_000);
  assert.deepEqual(schritt().nochmal, ["Teile Zähler und Nenner durch dieselbe Zahl. Oft wird nur der Zähler geteilt."]);
  assert.match(log()[0], /^Noch einmal erklärt: Teile Zähler und Nenner/);
  // der Stand, auf Nachfrage
  await biko.schreibBiko(unit.id, "wie läuft es?", teacher.id, spaeter + 40_000);
  assert.match(log()[0], /^Nora ist bei Schritt 3 von 3 der Erklärung \(„Kurz gefragt“\), die Frage ist noch offen\. Auf deinen Wunsch kommt als Nächstes: „.+“\. Ich arbeite bis /);

  // „zu den Übungen“: die Erklärung endet, die offene Frage bleibt ohne Antwort, und der Wunsch kommt zuerst
  await biko.schreibBiko(unit.id, "zu den Übungen", teacher.id, spaeter + 50_000);
  assert.equal(ab.leseAblauf(unit.id).stufe, "ueben");
  assert.equal(ab.uebenStand(unit.id).einzeln.length, 1);
  assert.match(log().slice(0, 2).join(" | "), /Übung geschickt: .+ \(dein Wunsch\)\. \| Mache ich: die Erklärung lasse ich, jetzt kommen die Übungen\./);
  assert.equal(biko.tabletSicht(unit.id)?.art, "uebung");
  assert.equal(units.getUnit(unit.id)!.status, "gestartet");
});

test("Regeln ohne KI: Stichwörter und Zahlen der erwarteten Antwort", async () => {
  const { stichwoerter, urteilOhneKi } = await import("./biko-unterricht-ki");
  assert.deepEqual(stichwoerter("Der Wert des Bruchs bleibt gleich, z. B. 0,5 = 1/2."), ["wert", "bruchs", "bleibt", "gleich", "0.5", "1/2"]);
  const s = { erwartet: "Der Wert des Bruchs bleibt gleich.", beiFehler: "" };
  assert.equal(urteilOhneKi(s, "der wert bleibt gleich", false).urteil, "richtig");
  assert.equal(urteilOhneKi(s, "der Bruch wird kleiner, der Wert auch", false).urteil, "falsch");
  assert.equal(urteilOhneKi(s, "der wert vom bruchs", false).urteil, "teilweise");
  // eine Zahl der Erwartung muss da sein
  assert.equal(urteilOhneKi({ erwartet: "3/4", beiFehler: "" }, "3/8", false).urteil, "falsch");
  assert.equal(urteilOhneKi({ erwartet: "x = 3 und y = 5", beiFehler: "" }, "x ist 3", false).urteil, "teilweise");
  assert.equal(urteilOhneKi({ erwartet: "3/4", beiFehler: "" }, "das ist 3/4", false).urteil, "richtig");
  assert.equal(urteilOhneKi({ erwartet: "12,5 cm", beiFehler: "" }, "12.5cm", false).urteil, "richtig");
  // ohne hinterlegte Antwort nie „richtig“
  assert.equal(urteilOhneKi({ erwartet: "", beiFehler: "" }, "irgendwas", false).urteil, "teilweise");
});

test("am Tablet nichts von Biko: ein Text der KI, der sich verrät, wird durch die festen Sätze ersetzt; ihr Urteil bleibt", async () => {
  const router = await import("./ai/router");
  router.resetRouter();
  const { beurteile, erklaereEinfacher, verraet, URTEIL_SYSTEM, ERKLAER_SYSTEM } = await import("./biko-unterricht-ki");
  for (const t of ["Ich bin Biko und helfe dir.", "Als KI sehe das so.", "Dein Assistent meint: fast.", "Das hast du mir gut erklärt."]) assert.ok(verraet(t), t);
  // was in Anführungszeichen steht, ist Stoff (ein Beispielsatz), kein „ich“ der App
  for (const t of ["Du hast richtig gekürzt.", "Im Satz „Ich gehe heim“ ist „gehe“ das Verb.", "Die Kirche steht links."]) assert.ok(!verraet(t), t);
  for (const sys of [URTEIL_SYSTEM, ERKLAER_SYSTEM]) assert.doesNotMatch(sys.split("\n")[0], /Biko/, "die KI bekommt den Namen gar nicht erst als Rolle");
  const units = await import("./units");
  const { teacher, sid } = await schueler("Mia Test");
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
  const rahmen = { unitId: unit.id, studentId: sid, teacherId: teacher.id, name: "Mia Test", fach: "Mathematik", thema: "Brüche", schulstufe: 6 };
  const schritt = { titel: "Kürzen", sagt: "Kürzen heißt teilen.", frage: "Kürze 6/8.", erwartet: "3/4", beiFehler: "Teile Zähler und Nenner durch dieselbe Zahl." };
  try {
    router.setTransport(async (req: AIRequest) => ({
      parsed: req.fn === "biko_antwort" ? { urteil: "teilweise", rueckmeldung: "Ich bin Biko und finde: fast.", tipp: "Schau auf den Nenner." } : { erklaerung: "Ich als KI erkläre es dir so." },
      refusal: false, model: req.model, usage,
    }));
    assert.deepEqual(await beurteile(rahmen, schritt, "3/8", 1, false), { urteil: "teilweise", rueckmeldung: "Ein Teil davon stimmt schon.", tipp: "Teile Zähler und Nenner durch dieselbe Zahl.", ki: true });
    assert.equal(await erklaereEinfacher(rahmen, schritt, []), null, "dann steht die hinterlegte Hilfe da");
  } finally {
    router.setTransport(null);
  }
});

test("der Satz nach einer Übung: im Heft ausgelassene Aufgaben warten nicht auf die Lehrkraft", async () => {
  const { ergebnisSatz } = await import("./biko-unterricht");
  const e = (aufgaben: number, fertig: number, richtig: number) => ({ aufgaben, fertig, richtig, falsch: fertig - richtig, themen: [] });
  assert.equal(ergebnisSatz(e(4, 4, 4)), "Du hast alle 4 Aufgaben richtig.");
  assert.equal(ergebnisSatz(e(4, 4, 3)), "Du hast 3 von 4 Aufgaben richtig.");
  assert.equal(ergebnisSatz(e(4, 3, 3)), "Du hast alle 3 Aufgaben richtig. Eine sieht sich dein Lehrer noch an.");
  // Probe mit echter KI, 11.12.2026: 8 Aufgaben im Heft, 3 gewertet, 2 unsicher gelesen, 3 leer gelassen; es hieß „5 sieht sich dein Lehrer noch an“
  assert.equal(ergebnisSatz(e(8, 3, 1), "", 3), "Du hast 1 von 3 Aufgaben richtig. 2 sieht sich dein Lehrer noch an. 3 hast du ausgelassen.");
  assert.equal(ergebnisSatz(e(5, 3, 3), "", 2), "Du hast alle 3 Aufgaben richtig. 2 hast du ausgelassen.");
  assert.equal(ergebnisSatz(e(2, 0, 0)), "Deine Antworten sieht sich dein Lehrer noch an.");
});

test("Biko braucht ein Tablet; nur in einer laufenden Einheit", async () => {
  const { resetForTests, db } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const biko = await import("./biko-unterricht");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Timo Ohnetablet", grade: 6, klasse: 2, teacher_id: teacher.id, school: "", school_type: "Mittelschule", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik" }).unit;
  const now = Date.now();
  assert.deepEqual(biko.schalteEin(unit.id, now), { ok: true });
  await biko.takt(unit.id, now);
  assert.match(biko.lese(unit.id).daten.braucht ?? "", /kein Tablet verbunden/);
  assert.equal(biko.lehrerSicht(units.getUnit(unit.id)!).status, "Biko wartet auf dich.");
  biko.schalteAus(unit.id, now);
  units.finishUnit(unit.id, "beendet", { byTeacherId: teacher.id });
  assert.ok("fehler" in biko.schalteEin(unit.id, now));
  assert.equal(db().prepare("SELECT COUNT(*) FROM biko_unterricht WHERE an = 1").pluck().get(), 0);
});
