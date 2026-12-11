import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";

/**
 * Die Werkzeuge der Biko-Leiste an den echten Schreibwegen der Planung. Niko ist die Verwaltung, Thomas Lehrer ohne
 * Verwaltungsrechte. „Jetzt“ ist Freitag, 11.12.2026, 10:00 in Wien.
 */
const JETZT = new Date("2026-12-11T09:00:00Z");
const MONTAG = "2026-12-14";

async function setup() {
  const { db, resetForTests } = await import("../db");
  resetForTests();
  const repo = await import("../repo");
  const auth = await import("../auth");
  const { INITIAL_PASSWORD } = await import("../password");
  const plan = await import("../planung/repo");
  const w = await import("./werkzeuge");
  const niko = auth.checkLogin("niko", INITIAL_PASSWORD)!;
  const thomas = auth.checkLogin("thomas", INITIAL_PASSWORD)!;
  const schueler = (name: string, teacherId: number | null = niko.id) =>
    repo.createStudent({ name, grade: 6, klasse: 2, teacher_id: teacherId, school: "", school_type: "Mittelschule", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const plaetze = () => plan.einheitenFuerWoche(MONTAG);
  const offene = () => (db().prepare("SELECT COUNT(*) AS n FROM biko_bestaetigungen WHERE status = 'offen'").get() as { n: number }).n;
  return { db, repo, plan, w, niko, thomas, schueler, plaetze, offene };
}

test("nikos Beispiel: ein Satz legt den Platz an, mit der Dauer des Schülers und seinem Lehrer", async () => {
  const { w, plan, niko, thomas, schueler, plaetze } = await setup();
  const lena = schueler("Lena Özdemir", thomas.id);
  const a = w.sagen(niko, "trag für Lena Montag 16 Uhr Mathe ein", null, JETZT);
  assert.match(a.text, /^Eingetragen: Lena Özdemir, Montag 14\.12\., 16:00–17:40 bei Thomas\./);
  assert.match(a.text, /Das Fach \(Mathematik\) steht nicht im Plan/);
  assert.match(a.text, /noch ein Entwurf/);
  assert.equal(a.oeffnen, "/planung?woche=2026-12-14");
  assert.ok(a.rueckgaengig?.id);
  const [p] = plaetze();
  assert.deepEqual([p.student_id, p.teacher_id, p.weekday, p.start_min, p.geplante_dauer, p.status], [lena, thomas.id, 1, 960, 100, "entwurf"]);
  assert.equal(plan.getGeplanteEinheit(p.id)?.room_id, null);
});

test("Rückgängig nimmt den Platz wieder weg, aber nur einmal und nicht, wenn er inzwischen geändert wurde", async () => {
  const { w, plan, niko, schueler, plaetze } = await setup();
  schueler("Lena Özdemir");
  const a = w.sagen(niko, "trag Lena Montag 16 Uhr ein", null, JETZT);
  const z = w.einloesen(niko, a.rueckgaengig!.id, JETZT);
  assert.match(z.text, /^Zurückgenommen/);
  assert.equal(plaetze().length, 0);
  assert.equal(w.einloesen(niko, a.rueckgaengig!.id, JETZT).text, "Das ist schon erledigt.");

  const b = w.sagen(niko, "trag Lena Montag 16 Uhr ein", null, JETZT);
  const [p] = plaetze();
  // jemand verschiebt den Platz in der Planung: updated_at ändert sich
  plan.aenderePlatz(p.id, { start_min: 1020 });
  plan.getGeplanteEinheit(p.id);
  const db = (await import("../db")).db;
  db().prepare("UPDATE geplante_einheiten SET updated_at = '2026-12-11 09:30:00' WHERE id = ?").run(p.id);
  assert.match(w.einloesen(niko, b.rueckgaengig!.id, JETZT).text, /inzwischen geändert/);
  assert.equal(plaetze().length, 1);
});

test("fehlt etwas, fragt Biko nach und macht mit der Antwort weiter", async () => {
  const { w, niko, schueler, plaetze } = await setup();
  schueler("Lena Özdemir");
  const a = w.sagen(niko, "trag Lena ein", null, JETZT);
  assert.equal(a.text, "An welchem Tag soll Lena kommen?");
  const b = w.sagen(niko, "Montag", a.offen, JETZT);
  assert.equal(b.text, "Um wie viel Uhr am Montag 14.12.?");
  assert.equal(plaetze().length, 0, "bis hierher ist nichts geschrieben");
  const c = w.sagen(niko, "halb fünf", b.offen, JETZT);
  assert.match(c.text, /^Eingetragen: Lena Özdemir, Montag 14\.12\., 16:30–18:10/);
  assert.equal(plaetze().length, 1);
});

test("zwei Schüler mit demselben Vornamen: Biko fragt, der Vorschlag trägt alle Angaben", async () => {
  const { w, niko, schueler, plaetze } = await setup();
  schueler("Max Huber");
  const wagner = schueler("Max Wagner");
  const a = w.sagen(niko, "trag für Max Montag 16 Uhr ein", null, JETZT);
  assert.equal(a.text, "Wen meinst du?");
  assert.deepEqual(a.wahl?.map((x) => x.label), ["Max Huber", "Max Wagner"]);
  assert.equal(plaetze().length, 0);
  const b = w.fuehreAus(niko, a.wahl![1].werkzeug, a.wahl![1].args, JETZT);
  assert.match(b.text, /^Eingetragen: Max Wagner/);
  assert.equal(plaetze()[0].student_id, wagner);
  // oder in Worten
  const c = w.sagen(niko, "Huber", w.sagen(niko, "trag für Max Dienstag 16 Uhr ein", null, JETZT).offen, JETZT);
  assert.match(c.text, /^Eingetragen: Max Huber, Dienstag 15\.12\./);
});

test("eine Überschneidung lehnt die Planung ab, mit ihrem eigenen Grund", async () => {
  const { w, niko, schueler, plaetze } = await setup();
  schueler("Lena Özdemir");
  schueler("Marco Rossi");
  w.sagen(niko, "trag Lena Montag 16 Uhr ein", null, JETZT);
  const a = w.sagen(niko, "trag Marco Montag 17 Uhr ein", null, JETZT);
  assert.match(a.text, /^Das geht nicht: .*Montag 16:00–17:40/);
  assert.equal(a.rueckgaengig, undefined);
  assert.equal(plaetze().length, 1);
});

test("ein vergangener Tag wird nicht eingetragen", async () => {
  const { w, niko, schueler, plaetze } = await setup();
  const lena = schueler("Lena Özdemir");
  const a = w.fuehreAus(niko, "termin_anlegen", { schueler_id: lena, datum: "2026-12-09", uhrzeit: 960 }, JETZT);
  assert.match(a.text, /schon vorbei/);
  assert.equal(plaetze().length, 0);
});

test("Löschen: Biko fragt nur. Erst der Tipp auf Ja löscht, Nein lässt alles stehen", async () => {
  const { w, niko, schueler, plaetze, offene } = await setup();
  schueler("Marco Rossi");
  w.sagen(niko, "trag Marco Montag 16 Uhr ein", null, JETZT);
  const frage = w.sagen(niko, "Lösch den Termin von Marco am Montag", null, JETZT);
  assert.match(frage.text, /^Soll ich diesen Termin löschen\? Marco Rossi, Montag 14\.12\., 16:00–17:40/);
  assert.equal(frage.ok?.knopf, "Ja, löschen");
  assert.equal(plaetze().length, 1, "die Frage allein löscht nichts");
  // „ja“ als Satz ist kein OK: nur die Id aus dem Knopf zählt
  const ja = w.sagen(niko, "ja", null, JETZT);
  assert.equal(ja.unbekannt, true);
  assert.equal(plaetze().length, 1);

  assert.equal(w.ablehnen(niko, frage.ok!.id, JETZT).text, "Gut, ich lasse es.");
  assert.equal(w.einloesen(niko, frage.ok!.id, JETZT).text, "Das hast du abgelehnt.");
  assert.equal(plaetze().length, 1);

  const nochmal = w.sagen(niko, "sag Marco am Montag ab", null, JETZT);
  const weg = w.einloesen(niko, nochmal.ok!.id, JETZT);
  assert.match(weg.text, /^Gelöscht: Marco Rossi/);
  assert.equal(plaetze().length, 0);
  // und auch das lässt sich zurücknehmen
  const wieder = w.einloesen(niko, weg.rueckgaengig!.id, JETZT);
  assert.match(wieder.text, /^Wieder da: Marco Rossi, Montag 14\.12\., 16:00–17:40/);
  assert.equal(plaetze().length, 1);
  assert.equal(offene(), 1, "offen ist nur noch das Rückgängig vom Anlegen");
});

test("ein OK gilt 15 Minuten und nur für die Lehrkraft, die gefragt wurde", async () => {
  const { w, niko, thomas, schueler, plaetze } = await setup();
  schueler("Marco Rossi");
  w.sagen(niko, "trag Marco Montag 16 Uhr ein", null, JETZT);
  const frage = w.sagen(niko, "lösch Marco am Montag", null, JETZT);
  assert.equal(w.einloesen(thomas, frage.ok!.id, JETZT).text, "Das finde ich nicht mehr.");
  const spaeter = new Date(JETZT.getTime() + 16 * 60_000);
  assert.match(w.einloesen(niko, frage.ok!.id, spaeter).text, /länger als 15 Minuten/);
  assert.equal(plaetze().length, 1);
});

test("Verschieben wirkt sofort und lässt sich zurücknehmen", async () => {
  const { w, niko, schueler, plaetze } = await setup();
  schueler("Lena Özdemir");
  w.sagen(niko, "trag Lena Montag 16 Uhr ein", null, JETZT);
  const a = w.sagen(niko, "Verschieb Lena von Montag auf Dienstag 17 Uhr", null, JETZT);
  assert.equal(a.text, "Verschoben: Lena Özdemir von Montag 14.12. 16:00 auf Dienstag 15.12., 17:00–18:40.");
  assert.deepEqual([plaetze()[0].weekday, plaetze()[0].start_min], [2, 1020]);
  const z = w.einloesen(niko, a.rueckgaengig!.id, JETZT);
  assert.match(z.text, /^Zurückgenommen: wieder Lena Özdemir, Montag 14\.12\., 16:00–17:40/);
  assert.deepEqual([plaetze()[0].weekday, plaetze()[0].start_min], [1, 960]);
  // ohne Ziel fragt Biko, die Antwort ist das Ziel
  const frage = w.sagen(niko, "verschieb Lena", null, JETZT);
  assert.match(frage.text, /^Auf wann soll ich Lena Özdemir, Montag 14\.12\./);
  const b = w.sagen(niko, "Mittwoch 15 Uhr", frage.offen, JETZT);
  assert.match(b.text, /auf Mittwoch 16\.12\., 15:00–16:40\.$/);
});

test("mehrere Termine: Biko fragt, welcher", async () => {
  const { w, niko, schueler, plaetze } = await setup();
  schueler("Lena Özdemir");
  w.sagen(niko, "trag Lena Montag 16 Uhr ein", null, JETZT);
  w.sagen(niko, "trag Lena Mittwoch 16 Uhr ein", null, JETZT);
  const a = w.sagen(niko, "lösch den Termin von Lena", null, JETZT);
  assert.equal(a.text, "Lena Özdemir hat 2 Termine. Welchen meinst du?");
  assert.deepEqual(a.wahl?.map((x) => x.label), ["Mo 14.12. 16:00", "Mi 16.12. 16:00"]);
  const frage = w.fuehreAus(niko, a.wahl![1].werkzeug, a.wahl![1].args, JETZT);
  assert.match(frage.text, /Mittwoch 16\.12\./);
  assert.equal(plaetze().length, 2);
});

test("ein Lehrer ohne Verwaltungsrechte ändert nichts am Plan und sieht nur seine veröffentlichten Termine", async () => {
  const { w, plan, niko, thomas, schueler, plaetze } = await setup();
  schueler("Lena Özdemir", thomas.id);
  schueler("Marco Rossi", niko.id);
  assert.match(w.sagen(thomas, "trag Lena Montag 16 Uhr ein", null, JETZT).text, /nur die Verwaltung/);
  assert.equal(plaetze().length, 0);
  w.sagen(niko, "trag Lena Montag 16 Uhr ein", null, JETZT);
  w.sagen(niko, "trag Marco Montag 16 Uhr ein", null, JETZT);
  assert.match(w.sagen(thomas, "lösch Lena am Montag", null, JETZT).text, /nur die Verwaltung/);
  assert.match(w.sagen(thomas, "verschieb Lena auf Dienstag", null, JETZT).text, /nur die Verwaltung/);
  assert.equal(plaetze().length, 2);
  // Entwurf: Thomas sieht nichts; veröffentlicht: nur den eigenen Platz
  assert.match(w.sagen(thomas, "Termine nächste Woche", null, JETZT).text, /nichts im Plan/);
  plan.veroeffentlicheWoche(MONTAG);
  const seins = w.sagen(thomas, "Termine nächste Woche", null, JETZT);
  assert.equal(seins.zeilen?.length, 1);
  assert.match(seins.zeilen![0].titel, /Lena Özdemir/);
  assert.equal(w.sagen(niko, "Termine nächste Woche", null, JETZT).zeilen?.length, 2);
});

test("zeigen: ein Tag, ein Schüler, nichts im Plan", async () => {
  const { w, niko, schueler } = await setup();
  schueler("Lena Özdemir");
  assert.match(w.sagen(niko, "Was steht heute an?", null, JETZT).text, /^Heute steht nichts im Plan\./);
  w.sagen(niko, "trag Lena Montag 16 Uhr ein", null, JETZT);
  const a = w.sagen(niko, "Wann hat Lena den nächsten Termin?", null, JETZT);
  assert.equal(a.text, "Ab heute bis Ende nächster Woche für Lena Özdemir: 1 Termin.");
  assert.deepEqual(a.zeilen, [{ titel: "Mo 14.12. 16:00–17:40 · Lena Özdemir", text: "bei Niko · Entwurf", link: "/planung?woche=2026-12-14" }]);
  assert.equal(a.oeffnen, undefined, "Lesen wechselt die Seite nicht");
});

test("Schüler suchen: Profil, Auswahl, niemand", async () => {
  const { w, niko, schueler } = await setup();
  const lena = schueler("Lena Özdemir");
  schueler("Max Huber");
  schueler("Max Wagner");
  const a = w.sagen(niko, "such Lena", null, JETZT);
  assert.equal(a.oeffnen, `/schueler/${lena}`);
  assert.equal(a.zeilen?.[0].titel, "Lena Özdemir");
  assert.equal(w.sagen(niko, "zeig mir Max", null, JETZT).wahl?.length, 2);
  assert.equal(w.sagen(niko, "such den Schüler Tobi", null, JETZT).text, "Ich finde niemanden mit „Tobi“.");
  const teil = w.sagen(niko, "such wag", null, JETZT);
  assert.match(teil.text, /^Hier ist Max Wagner/);
});

test("Abrechnung: Summe des Monats, je Schüler, mit dem Hinweis bei „Rechnung“; ein Lehrer sieht nur seine", async () => {
  const { w, repo, niko, thomas, schueler } = await setup();
  const lena = schueler("Lena Özdemir");
  const marco = schueler("Marco Rossi", thomas.id);
  const einheit = (studentId: number, teacherId: number, tag: string) =>
    repo.saveLesson({ student_id: studentId, teacher_id: teacherId, starts_at: `${tag}T16:00`, duration_min: 100, subject: "Mathematik", topic: "Brüche", status: "abgeschlossen", activities: "", mistakes: "", understanding: null, tutor_notes: "", next_steps: "", skill_ids: [] });
  einheit(lena, niko.id, "2026-11-03");
  einheit(lena, niko.id, "2026-11-10");
  einheit(marco, thomas.id, "2026-11-04");
  const a = w.sagen(niko, "Abrechnung im November", null, JETZT);
  assert.match(a.text, /^November 2026: 3 Einheiten, 5 h\. Ich öffne die Abrechnung\.$/);
  assert.equal(a.oeffnen, "/abrechnung?monat=2026-11");
  assert.deepEqual(a.zeilen?.map((z) => `${z.titel} ${z.text ?? ""}`.trim()), ["Lena Özdemir 2 Einheiten", "Marco Rossi 1 Einheit", "Als CSV für Excel laden"]);
  const r = w.sagen(niko, "Erstell die Rechnung für Lena für November", null, JETZT);
  assert.match(r.text, /^November 2026, Lena Özdemir: 2 Einheiten, 3 h 20 min\. Rechnungen mit Beträgen gibt es in DreamStudy nicht/);
  assert.equal(r.oeffnen, `/abrechnung?monat=2026-11&schueler=${lena}`);
  const t = w.sagen(thomas, "Abrechnung im November", null, JETZT);
  assert.match(t.text, /^November 2026: 1 Einheit, 1 h 40 min\./);
  assert.match(w.sagen(niko, "Abrechnung", null, JETZT).text, /^Im Dezember 2026 sind keine Einheiten dokumentiert\./);
});

test("Angaben von außen: nur bekannte Felder im richtigen Typ", async () => {
  const { w } = await setup();
  assert.deepEqual(w.saubereArgs({ schueler_id: "3", datum: "morgen", uhrzeit: 960, dauer: 9999, monat: "2026-11", boese: "x", termin_id: 5 }), { uhrzeit: 960, monat: "2026-11", termin_id: 5 });
  assert.deepEqual(w.saubereArgs(null), {});
  assert.equal(w.istWerkzeug("termin_loeschen"), true);
  assert.equal(w.istWerkzeug("constructor"), false);
});
