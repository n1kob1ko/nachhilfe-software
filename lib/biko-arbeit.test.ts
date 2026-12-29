/**
 * Biko nimmt die eingelesene Schularbeit (lib/biko-arbeit.ts; niko, 15.12.2026: Eileens korrigierte Deutsch-Schularbeit war unter
 * „Gelöstes Blatt einlesen“ hochgeladen, Biko sagte aber, es könne sie nicht sehen, und wollte die Fehlerthemen getippt haben).
 * Kein Aufruf nach außen; die KI ist ein Ersatz. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { AIRequest } from "./ai/providers";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "biko-arbeit-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER"]) delete process.env[k];

const RS = "deutsch.recht.dasdass";
const FAELLE = "deutsch.grammatik.faelle";

/** Was „Stoff vorbereiten“ aus den Fehlern liefert: Lernzettel und ein Ablauf zum Erklären (Übungen braucht der Test nicht). */
const STOFF = () => ({
  thema: "Fehler aus der Schularbeit",
  skill_ids: [],
  unsicher: [],
  lernzettel: { titel: "Rechtschreibung", einleitung: "Nomen schreibt man groß.", abschnitte: [{ ueberschrift: "Großschreibung", text: "Nomen erkennt man am Begleiter.", merke: "Begleiter → groß.", beispiele: [] }], typische_fehler: [] },
  unterricht: {
    ziel: "Die Fehler aus der Schularbeit nicht mehr machen.",
    schritte: [
      { art: "erklaerung", titel: "Großschreibung", minuten: 10, lehrer_sagt: "Nomen schreibt man groß.", lehrer_fragt: "Wie schreibt man „das Haus“?", erwartete_antwort: "groß", bei_fehler: "", notiz: "" },
      { art: "uebung", titel: "Üben", minuten: 20, lehrer_sagt: "Jetzt du.", lehrer_fragt: "", erwartete_antwort: "", bei_fehler: "", notiz: "" },
    ],
  },
  uebungsblatt: [],
  test: [],
  vorbereitungstest: [],
  spielkarten: [],
});
const block = (text: string) => ({ art: "text", text, punkte: [], zeilen: [], schritt: false });
const DECK = { titel: "Rechtschreibung", folien: [1, 2].map((n) => ({ titel: `Folie ${n}`, bloecke: [block("Nomen groß.")], notiz: `Sag ${n}.`, schritte: [n], pruefen: [] })) };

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
const text = (req: AIRequest) => (typeof req.content === "string" ? req.content : (req.content as { type: string; text?: string }[]).filter((t) => t.type === "text").map((t) => t.text).join("\n"));

async function grund() {
  const { resetForTests } = await import("./db");
  resetForTests();
  (await import("./ai/router")).resetRouter();
  const repo = await import("./repo");
  const devices = await import("./devices");
  const units = await import("./units");
  const ab = await import("./einheit-ablauf");
  const biko = await import("./biko-unterricht");
  const arbeit = await import("./biko-arbeit");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({
    name: "Ella Probefrau", grade: 5, klasse: 1, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Deutsch"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  if (!devices.hasDevice(teacher.id)) devices.pairDevice(devices.createPairCode(teacher.id, teacher.id).code);
  const log = (unitId: number) => biko.protokoll(unitId, 200).map((e) => e.text);
  return { repo, units, ab, biko, arbeit, teacher, sid, log };
}

/** Die korrigierte Schularbeit, wie „Gelöstes Blatt einlesen“ sie nach „Ins Profil übernehmen“ speichert. */
async function liesEin(sid: number, teacherId: number, o: { datum?: string; erkenntnisse?: boolean } = {}) {
  const { speichereBlatt } = await import("./blatt-einlesen");
  const zeit = await import("./planung/zeit");
  const zeile = { antwort: "", pruefen: false, punkte: null, max: null };
  const out = speichereBlatt({
    studentId: sid,
    teacherId,
    fach: "Deutsch",
    datum: o.datum ?? zeit.wienerDatum(),
    titel: "Gruselgeschichte",
    art: "pruefung",
    testId: null,
    pruefungsart: "Schularbeit",
    note: 3,
    gesamt: null,
    gesamtMax: null,
    materialIds: [],
    zeilen: [
      { ...zeile, nr: "1", aufgabe: "Rechtschreibung", bewertung: "teilweise", skillId: RS, fehler: "Großschreibung bei Nomen" },
      { ...zeile, nr: "2", aufgabe: "Inhalt", bewertung: "teilweise", skillId: null, fehler: "Der zweite Teil ist unklar" },
    ],
    erkenntnisse: o.erkenntnisse === false
      ? []
      : [
          { art: "fehler", text: "Nomen werden kleingeschrieben", skillId: RS, fehlerart: null, belege: [{ falsch: "im dunkeln", richtig: "im Dunkeln" }, { falsch: "das unheimliche", richtig: "das Unheimliche" }] },
          { art: "fehler", text: "Falscher Fall nach Präpositionen", skillId: FAELLE, fehlerart: null, belege: [{ falsch: "hinter einen Sofa", richtig: "hinter einem Sofa" }] },
          { art: "staerke", text: "Spannender Anfang", skillId: null, fehlerart: null },
        ],
  });
  assert.ok("worksheetId" in out, JSON.stringify(out));
  return out;
}

test("die eingelesene Schularbeit: Fehler mit Stellen, Note, heute eingelesen; die Anweisung für den Stoff", async () => {
  const { arbeit, teacher, sid } = await grund();
  assert.equal(arbeit.eingeleseneArbeit(sid, "Deutsch"), null);
  await liesEin(sid, teacher.id);
  const a = arbeit.eingeleseneArbeit(sid, "Deutsch")!;
  assert.ok(a);
  assert.equal(a.fehler.length, 2, "nur Fehler, keine Stärken");
  assert.equal(a.note, 3);
  assert.equal(a.art, "Schularbeit");
  assert.equal(a.titel, "Gruselgeschichte");
  assert.ok(arbeit.heuteEingelesen(a));
  assert.match(arbeit.nennung(a), /^die Schularbeit „Gruselgeschichte“ vom \d+\.\d+\. \(Note 3\)$/);
  const anw = arbeit.anweisungAus(a);
  assert.ok(anw.length <= 1500);
  assert.match(anw, /Nomen werden kleingeschrieben \(z\. B\. „im dunkeln“ → „im Dunkeln“/);
  assert.match(anw, /hinter einen Sofa/);
  assert.match(anw, /nicht nacherzählen/);
  assert.deepEqual(arbeit.faehigkeitenDer(a).sort(), [FAELLE, RS].sort());
  // ein anderes Fach: keine
  assert.equal(arbeit.eingeleseneArbeit(sid, "Mathematik"), null);
  // ohne Erkenntnisse zählen die falsch oder halb bewerteten Zeilen mit dem, was falsch war
  const g2 = await grund();
  await liesEin(g2.sid, g2.teacher.id, { erkenntnisse: false });
  const b = g2.arbeit.eingeleseneArbeit(g2.sid, "Deutsch")!;
  assert.deepEqual(b.fehler.map((f) => f.text), ["Rechtschreibung: Großschreibung bei Nomen", "Inhalt: Der zweite Teil ist unklar"]);
});

test("heute eingelesen: Biko nimmt die Fehler von selbst als Stoff, erklärt und übt, ohne dass jemand Themen tippt", async () => {
  const { units, ab, biko, teacher, sid, log } = await grund();
  await liesEin(sid, teacher.id);
  const unit = units.startUnit(teacher.id, sid, { subject: "Deutsch" }).unit;
  const ki = await mitKi((req) => (req.fn === "praesentation" ? DECK : req.fn === "biko_lesetext" ? { texte: [] } : STOFF()));
  try {
    assert.deepEqual(biko.schalteEin(unit.id), { ok: true });
    await biko.takt(unit.id);
    assert.ok(log(unit.id).some((t) => /^Heute ist die Schularbeit „Gruselgeschichte“ vom .* eingelesen worden\. Ich nehme die 2 Fehlerthemen daraus als Stoff: daraus entstehen gerade/.test(t)), log(unit.id).join("\n"));
    const sp = await import("./stoffpaket");
    const p = ab.stoffpaketDerEinheit(unit.id)!;
    assert.ok(p, "ein Stoff-Lauf für diese Einheit");
    assert.match(p.anweisung, /Fehler aus der korrigierten Schularbeit \(Deutsch, Note 3\)/);
    assert.match(p.anweisung, /im dunkeln/);
    assert.deepEqual(p.dateien, [], "die Fotos gehen nicht noch einmal an die KI");
    assert.equal(biko.lese(unit.id).daten.braucht, null, "Biko braucht die Lehrkraft nicht");
    await sp.warteAuf(p.id);
    const stoffKi = ki.gefragt.find((r) => r.fn === "stoffpaket")!;
    assert.match(text(stoffKi), /Nomen werden kleingeschrieben/);
    assert.ok(!text(stoffKi).includes("Ella"), "kein Name geht an die KI");
    await biko.takt(unit.id);
    assert.equal(ab.leseAblauf(unit.id).stufe, "erklaeren", log(unit.id).join("\n"));
    // dieselbe Arbeit nimmt Biko nicht ein zweites Mal
    const vorher = ki.gefragt.filter((r) => r.fn === "stoffpaket").length;
    await biko.takt(unit.id);
    assert.equal(ki.gefragt.filter((r) => r.fn === "stoffpaket").length, vorher);
    assert.equal(biko.lehrerSicht(units.getUnit(unit.id)!).arbeit?.genommen, true);
  } finally {
    ki.aus();
  }
});

test("Biko wartet auf den Stoff, dann wird die Schularbeit eingelesen: Biko nimmt sie im nächsten Takt", async () => {
  const { units, biko, teacher, sid, log } = await grund();
  const unit = units.startUnit(teacher.id, sid, { subject: "Deutsch" }).unit;
  const ki = await mitKi((req) => (req.fn === "praesentation" ? DECK : STOFF()));
  try {
    biko.schalteEin(unit.id);
    await biko.takt(unit.id);
    assert.match(biko.lese(unit.id).daten.braucht ?? "", /„Gelöstes Blatt einlesen“, dann nehme ich ihre Fehler von selbst/);
    await liesEin(sid, teacher.id);
    await biko.takt(unit.id);
    assert.equal(biko.lese(unit.id).daten.braucht, null);
    assert.ok(log(unit.id).some((t) => t.startsWith("Heute ist die Schularbeit")));
    await (await import("./stoffpaket")).warteAuf((await import("./einheit-ablauf")).stoffpaketDerEinheit(unit.id)!.id);
  } finally {
    ki.aus();
  }
});

test("eine ältere Schularbeit nur auf Zuruf; ohne KI werden die Fehler zu Übungen über ihre Fähigkeiten", async () => {
  const { units, ab, biko, teacher, sid, log } = await grund();
  const zeit = await import("./planung/zeit");
  const ws = await liesEin(sid, teacher.id, { datum: zeit.tagAddieren(zeit.wienerDatum(), -5) });
  // vor fünf Tagen eingelesen
  const { db } = await import("./db");
  db().prepare("UPDATE worksheets SET created_at = datetime('now', '-5 days') WHERE id = ?").run(ws.worksheetId);
  const unit = units.startUnit(teacher.id, sid, { subject: "Deutsch" }).unit;
  biko.schalteEin(unit.id);
  await biko.takt(unit.id);
  assert.ok(!log(unit.id).some((t) => t.startsWith("Heute ist")), "eine alte Arbeit nimmt Biko nicht von selbst");
  assert.ok(biko.lehrerSicht(units.getUnit(unit.id)!).arbeit, "aber der Knopf steht da");
  // ohne KI: „nimm die Schularbeit“ wird ohne KI verstanden, die Fehler kommen als Übungen
  await biko.schreibBiko(unit.id, "nimm die Fehler aus der Schularbeit", teacher.id);
  assert.ok(log(unit.id).some((t) => /^Mache ich: ich nehme die 2 Fehlerthemen aus der Schularbeit „Gruselgeschichte“ vom .*nicht eingerichtet.*Übungen zu „das \/ dass“, „Fälle bestimmen“\.$/.test(t)), log(unit.id).join("\n"));
  assert.ok(log(unit.id).some((t) => /^Übung geschickt: .*das \/ dass.*\(dein Wunsch\)/.test(t)), "die erste Übung dazu ist gleich am Tablet");
  assert.equal(ab.leseAblauf(unit.id).stufe === "start" || ab.leseAblauf(unit.id).stufe === "stoff", false, "es geht zu den Übungen");
});

test("keine Schularbeit eingelesen: Biko sagt, wo man sie einliest, statt sie zu verlangen", async () => {
  const { units, biko, teacher, sid, log } = await grund();
  const unit = units.startUnit(teacher.id, sid, { subject: "Deutsch" }).unit;
  biko.schalteEin(unit.id);
  await biko.nimmArbeitJetzt(unit.id);
  assert.ok(log(unit.id).some((t) => /Ich finde keine eingelesene Schularbeit von Ella in Deutsch .*Prüfungen › „Gelöstes Blatt einlesen“/.test(t)), log(unit.id).join("\n"));
});

test("ohne KI verstanden: Schularbeit und SA sind der Auftrag „arbeit“, Fotos vom Stoff bleiben neuer Stoff", async () => {
  const { auftragOhneKi } = await import("./biko-unterricht-ki");
  for (const t of ["nimm die Schularbeit", "Fehler aus der SA üben", "übe die Fehler aus der korrigierten Arbeit", "die Schularbeit ist hochgeladen"]) assert.equal(auftragOhneKi(t).auftraege[0]?.art, "arbeit", t);
  assert.equal(auftragOhneKi("neue Fotos vom Buch").auftraege[0]?.art, "neuer_stoff");
  assert.equal(auftragOhneKi("present perfect").auftraege[0]?.art, "ueben");
});

test("mit KI: der Stand für die Nachricht der Lehrkraft nennt die eingelesene Schularbeit und ihre Fehler", async () => {
  const { units, biko, teacher, sid } = await grund();
  await liesEin(sid, teacher.id);
  const unit = units.startUnit(teacher.id, sid, { subject: "Deutsch" }).unit;
  const ki = await mitKi((req) => (req.fn === "biko_auftrag" ? { auftraege: [{ art: "arbeit", themen: [], uhrzeit: "" }], antwort: "" } : req.fn === "praesentation" ? DECK : STOFF()));
  try {
    biko.schalteEin(unit.id);
    // Biko hat die Arbeit von selbst genommen; die Lehrkraft fragt trotzdem danach
    await biko.takt(unit.id);
    await biko.schreibBiko(unit.id, "Das ist die Deutsch Schularbeit von Ella, sie hat eine 3 geschrieben. Ich habe es hochgeladen", teacher.id);
    const req = ki.gefragt.find((r) => r.fn === "biko_auftrag")!;
    assert.match(text(req), /Eingelesen ist die Schularbeit „Gruselgeschichte“.*ihre Fehler sind schon der Stoff dieser Einheit/);
    assert.match(text(req), /Nomen werden kleingeschrieben/);
    assert.match(req.system ?? "", /Sag nie, dass du eine Schularbeit nicht sehen kannst/);
    assert.ok(biko.protokoll(unit.id, 5).some((e) => /^Die Fehler aus der Schularbeit „Gruselgeschichte“ .* sind schon der Stoff dieser Einheit\.$/.test(e.text)));
    await (await import("./stoffpaket")).warteAuf((await import("./einheit-ablauf")).stoffpaketDerEinheit(unit.id)!.id);
  } finally {
    ki.aus();
  }
});
