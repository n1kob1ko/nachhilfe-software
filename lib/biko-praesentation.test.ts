/**
 * „Biko nimmt diese Präsentation“ (niko, 12.12.2026): eine hochgeladene Präsentation aus Mehr › Präsentationen wird der Stoff
 * der Einheit, Biko geht sie am Tablet Folie für Folie durch. Kein Aufruf nach außen. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { AIRequest } from "./ai/providers";
import { schritteAusFolien } from "./praesentation-schritte";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "biko-praes-"));
const KI_SCHLUESSEL = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER"];
for (const k of KI_SCHLUESSEL) delete process.env[k];

const folie = (titel: string, ...zeilen: string[]) => `<div class="folie"><h2>${titel}</h2>${zeilen.map((z) => `<p>${z}</p>`).join("")}</div>`;
const DECK = `<html><body>${[
  folie("Kraft", "Eine Kraft kann etwas verformen oder bewegen."),
  folie("Einheit der Kraft", "Die Einheit ist Newton (N).", "In welcher Einheit misst man die Kraft?"),
  folie("Gewichtskraft", "Auf der Erde wirken etwa 10 N je Kilogramm.", "Warum ist man am Mond leichter?"),
  folie("Zusammenfassung"),
].join("")}</body></html>`;
const NOTIZEN = {
  format: "lernheft-praesentation-notizen",
  version: 1,
  folien: [
    { folie: 1, notiz: "Ich zeige zuerst die Feder. Eine Kraft erkennt man an ihrer Wirkung." },
    { folie: 2, notiz: "Die Kraft misst man in Newton.\nErwartete Antwort: in Newton\nDann klicken." },
    { folie: 3, notiz: "Am Mond ist die Anziehung kleiner." },
  ],
};

async function grund() {
  const { resetForTests } = await import("./db");
  resetForTests();
  (await import("./ai/router")).resetRouter();
  const repo = await import("./repo");
  const devices = await import("./devices");
  const units = await import("./units");
  const biko = await import("./biko-unterricht");
  const pr = await import("./praesentationen");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({
    name: "Tessa Probefrau", grade: 11, klasse: 7, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Physik"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  if (!devices.hasDevice(teacher.id)) devices.pairDevice(devices.createPairCode(teacher.id, teacher.id).code);
  const hoch = (html = DECK, notizen: unknown = NOTIZEN) => {
    const out = pr.importierePraesentation({ name: "kraft.html", data: Buffer.from(html) }, { title: "Kräfte", fach: "Physik", schulart: "", klasse: null, thema: "Kraft", skill_ids: [], schwierigkeit: "mittel", beschreibung: "" }, teacher.id);
    assert.ok("id" in out, JSON.stringify(out));
    if (notizen) assert.ok("ok" in pr.importiereNotizen(out.id, JSON.stringify(notizen)));
    return out.id;
  };
  const unit = units.startUnit(teacher.id, sid, { subject: "Physik" }).unit;
  const log = () => biko.protokoll(unit.id, 200).map((e) => e.text);
  return { repo, units, biko, pr, teacher, sid, unit, hoch, log };
}

test("aus Folien werden Schritte: gefragt wird nur, wo die Antwort im Vortragstext steht; Antwortzeilen nie im Text", () => {
  const folien = [
    { nr: 1, titel: "Kraft", punkte: ["Eine Kraft verformt."], fragen: [], notiz: "Sprechtext eins." },
    { nr: 2, titel: "Einheit", punkte: ["Newton"], fragen: ["In welcher Einheit?"], notiz: "Text.\nErwartete Antwort: in Newton\nLösung: N" },
    { nr: 3, titel: "Mond", punkte: ["10 N je kg"], fragen: ["Warum leichter?", "„Hast du die Hausübung schon wieder nicht?“"], notiz: "" },
    { nr: 4, titel: "", punkte: [], fragen: [], notiz: "" },
    { nr: 5, titel: "Ende", punkte: [], fragen: [], notiz: "" },
    // so schreibt es der Vortragstext der echten Präsentation (PUP 7. Klasse, 12.12.2026)
    { nr: 6, titel: "Wahrnehmung", punkte: ["subjektiv"], fragen: ["Nettes Abendessen oder volle U-Bahn?"], notiz: "Kernaussage: nie neutral.\nFrage: „Warum ist es ein Problem, dass die Wahrnehmung subjektiv ist?“ Erwartet: weil wir Menschen dann unfair beurteilen.\nKlick für Klick aufdecken.\nDie Einstiegsfrage aus dem Buch: Warum hält man Attraktive für klug? Antwort: Halo-Effekt.\nFrage: „Glaubst du das?“ Antwort offen lassen." },
  ];
  const s = schritteAusFolien(folien);
  assert.deepEqual(s.map((x) => [x.folie, x.art, x.lehrer_fragt, x.erwartete_antwort]), [
    [1, "erklaerung", "", ""],
    [2, "frage", "In welcher Einheit?", "in Newton"],
    [3, "erklaerung", "", ""],
    [5, "erklaerung", "", ""],
    [6, "frage", "Warum ist es ein Problem, dass die Wahrnehmung subjektiv ist?", "weil wir Menschen dann unfair beurteilen."],
    [6, "frage", "Warum hält man Attraktive für klug?", "Halo-Effekt."],
  ]);
  assert.equal(s[1].lehrer_sagt, "Text.");
  assert.equal(s[2].lehrer_sagt, "10 N je kg", "ohne Vortragstext die Zeilen der Folie");
  assert.equal(s[4].lehrer_sagt, "Kernaussage: nie neutral.\nKlick für Klick aufdecken.\nFrage: „Glaubst du das?“ Antwort offen lassen.");
  assert.ok(s.every((x) => !/unfair|Halo|in Newton/.test(x.lehrer_sagt ?? "")), "keine Antwort im Text fürs Tablet");
});

test("Biko nimmt eine hochgeladene Präsentation und geht sie am Tablet Folie für Folie durch; am Tablet steht nichts von Biko", async () => {
  const { biko, pr, teacher, unit, units, hoch, log } = await grund();
  const { db } = await import("./db");
  const praesId = hoch();
  assert.deepEqual(biko.schalteEin(unit.id), { ok: true });
  await biko.takt(unit.id);
  await biko.nimmPraesentation(unit.id, praesId, teacher.id);
  assert.ok(log().some((t) => /Ich nehme die Präsentation „Kräfte“.*4 Folien, dazu eine Frage zum Tippen/.test(t)), log().join("\n"));
  assert.ok(log().some((t) => t === "Du hast die Präsentation „Kräfte“ gewählt."));

  let s = biko.tabletSicht(unit.id)!;
  assert.equal(s.art, "schritt");
  assert.ok(s.art === "schritt");
  assert.deepEqual([s.nr, s.von, s.titel, s.frage], [1, 4, "Kraft", null]);
  assert.deepEqual(s.folie, { praesId, folie: 1 });
  assert.match(s.text, /Eine Kraft erkennt man an ihrer Wirkung/);
  assert.doesNotMatch(JSON.stringify(s), /biko/i, "am Tablet steht nichts von Biko");
  // die Karte der Lehrkraft zeigt dieselbe Folie
  assert.deepEqual(biko.lehrerSicht(units.getUnit(unit.id)!).erklaert?.folie, { praesId, folie: 1 });

  await biko.kindWeiter(unit.id);
  s = biko.tabletSicht(unit.id)!;
  assert.ok(s.art === "schritt");
  assert.deepEqual([s.nr, s.frage, s.folie?.folie], [2, "In welcher Einheit misst man die Kraft?", 2]);
  assert.doesNotMatch(s.text, /Erwartete Antwort/, "die Antwortzeile des Vortragstexts steht nie am Tablet");
  assert.match(s.text, /Dann klicken/);
  await biko.kindAntwort(unit.id, "in Newton");
  s = biko.tabletSicht(unit.id)!;
  assert.ok(s.art === "schritt" && s.geloest);

  await biko.kindWeiter(unit.id);
  s = biko.tabletSicht(unit.id)!;
  assert.ok(s.art === "schritt");
  assert.deepEqual([s.nr, s.frage], [3, null], "eine Frage ohne hinterlegte Antwort wird nicht zum Tippen gestellt");
  await biko.kindWeiter(unit.id);
  s = biko.tabletSicht(unit.id)!;
  assert.ok(s.art === "schritt" && s.nr === 4 && s.titel === "Zusammenfassung");
  // nach der letzten Folie geht es weiter, ohne dass Biko die Einheit beendet
  await biko.kindWeiter(unit.id);
  assert.equal(units.getUnit(unit.id)!.status, "gestartet");
  assert.notEqual(biko.tabletSicht(unit.id)?.art, "schritt", "nach der letzten Folie steht keine Folie mehr am Tablet");
  assert.ok(log().some((t) => t === "Die Erklärung ist fertig. Jetzt kommen die Übungen."));

  // dieselbe Präsentation noch einmal: dasselbe Lernpaket, wieder bei Folie 1
  const zahl = () => (db().prepare("SELECT COUNT(*) AS n FROM lernpakete WHERE praesentation_id = ? AND status <> 'archiviert'").get(praesId) as { n: number }).n;
  assert.equal(zahl(), 1);
  await biko.nimmPraesentation(unit.id, praesId, teacher.id);
  assert.equal(zahl(), 1);
  s = biko.tabletSicht(unit.id)!;
  assert.ok(s.art === "schritt" && s.nr === 1);
  // der Vortragstext wurde danach geändert: die Schritte werden neu gebaut, die alten archiviert
  const alt = (db().prepare("SELECT id FROM lernpakete WHERE praesentation_id = ?").get(praesId) as { id: number }).id;
  db().prepare("UPDATE lernpakete SET updated_at = datetime('now', '-1 hour') WHERE id = ?").run(alt);
  assert.ok("ok" in pr.importiereNotizen(praesId, JSON.stringify({ ...NOTIZEN, folien: [{ folie: 1, notiz: "Neuer Text zur Kraft." }] })));
  await biko.nimmPraesentation(unit.id, praesId, teacher.id);
  s = biko.tabletSicht(unit.id)!;
  assert.ok(s.art === "schritt");
  assert.match(s.text, /Neuer Text zur Kraft/);
  assert.equal(zahl(), 1);
  assert.equal((db().prepare("SELECT status FROM lernpakete WHERE id = ?").get(alt) as { status: string }).status, "archiviert");
});

test("eine Präsentation ohne lesbare Folien: Biko sagt es der Lehrkraft, am Tablet ändert sich nichts", async () => {
  const { biko, teacher, unit, hoch, log } = await grund();
  const praesId = hoch("<html><body></body></html>", null);
  biko.schalteEin(unit.id);
  await biko.takt(unit.id);
  await biko.nimmPraesentation(unit.id, praesId, teacher.id);
  assert.ok(log().some((t) => /kann ich nicht Folie für Folie lesen/.test(t)), log().join("\n"));
  assert.notEqual(biko.tabletSicht(unit.id)?.art, "schritt");
});

test("mit KI: der Lesetext kommt in Blöcken, bei langen Vortragstexten in kleineren", async () => {
  process.env.ANTHROPIC_API_KEY = "test-key";
  try {
    const { biko, teacher, unit, hoch, log } = await grund();
    const viele = `<html><body>${Array.from({ length: 12 }, (_, i) => folie(`Teil ${i + 1}`, `Zeile ${i + 1}`, ...(i === 11 ? ["Was ist eine Kraft?"] : []))).join("")}</body></html>`;
    const notizen = { format: "lernheft-praesentation-notizen", version: 1, folien: Array.from({ length: 12 }, (_, i) => ({ folie: i + 1, notiz: `Ich erkläre jetzt Teil ${i + 1} ganz genau und in Ruhe.` })) };
    const praesId = hoch(viele, notizen);
    const router = await import("./ai/router");
    const gefragt: AIRequest[] = [];
    router.resetRouter();
    router.setTransport(async (req) => {
      gefragt.push(req);
      const prompt = typeof req.content === "string" ? req.content : (req.content as { type: string; text?: string }[]).map((t) => t.text ?? "").join("\n");
      const nrn = [...prompt.matchAll(/Schritt (\d+): Teil (\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      return { parsed: req.fn === "biko_lesetext" ? { texte: nrn.map(([nr, teil]) => ({ nr, text: `Hier geht es um Teil ${teil}, genau und in Ruhe erklärt.` })) } : {}, refusal: false, model: req.model, usage: { input: 500, output: 300, cacheWrite: 0, cacheRead: 0, reasoning: 0 } };
    });
    biko.schalteEin(unit.id);
    await biko.takt(unit.id);
    await biko.nimmPraesentation(unit.id, praesId, teacher.id);
    const lese = () => gefragt.filter((r) => r.fn === "biko_lesetext").length;
    assert.equal(lese(), 1, "zuerst nur der erste Block");
    assert.ok(log().some((t) => /die ersten 8 von 12 Schritten, die nächsten folgen unterwegs/.test(t)), log().join("\n"));
    assert.ok(log().some((t) => /12 Folien, ohne Fragen zum Tippen/.test(t)), "auch mit KI: ohne hinterlegte Antwort keine Frage");
    let s = biko.tabletSicht(unit.id)!;
    assert.ok(s.art === "schritt");
    assert.equal(s.text, "Hier geht es um Teil 1, genau und in Ruhe erklärt.");
    for (let i = 0; i < 6; i++) await biko.kindWeiter(unit.id);
    assert.equal(lese(), 1, "beim Weitertippen wartet niemand auf den nächsten Block");
    await biko.takt(unit.id); // der Schritt steht schon am Tablet: jetzt kommt der Vorrat
    assert.equal(lese(), 2);
    for (let i = 0; i < 3; i++) await biko.kindWeiter(unit.id);
    s = biko.tabletSicht(unit.id)!;
    assert.ok(s.art === "schritt");
    assert.deepEqual([s.nr, s.text], [10, "Hier geht es um Teil 10, genau und in Ruhe erklärt."]);
    assert.equal(lese(), 2);
    router.setTransport(null);
  } finally {
    delete process.env.ANTHROPIC_API_KEY;
  }
});
