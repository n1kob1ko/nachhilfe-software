/**
 * PDF-Heft wie eine Schularbeit korrigiert (niko, 29.12.2026, „mach alles einfach“ nach Lukas' Heft vom 28.12.): jede Teilaufgabe
 * mit ihren Punkten, Teilpunkte der KI, Note nach dem Notenschlüssel vom Blatt, rote Korrektur an der Stelle der Aufgabe, Zeit je
 * Seite auf die Aufgaben verteilt, Verbesserung in Grün mit zweiter Prüfung, als Probe-Schularbeit ohne Verbessern. KI als Stub,
 * alle Namen erfunden.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { BlattMitAufgabenGelesen } from "./ai";
import type { AIRequest } from "./ai/providers";
import { LOESUNGEN, SCHULARBEIT } from "./pdf-heft-lukas.fixture";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "pdfheft-korr-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER", "AI_DISABLED"]) delete process.env[k];

const PDFTOPPM = (() => {
  try {
    execFileSync("pdftoppm", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

/** Ein PDF mit einer Seite je Zeilenliste (Helvetica, WinAnsi; Umlaute wie Latin-1). */
function pdfMitSeiten(seiten: string[][]): Buffer {
  const objekte: { dict: string; strom?: Buffer }[] = [];
  const kids: number[] = [];
  objekte.push({ dict: "<< /Type /Catalog /Pages 2 0 R >>" });
  objekte.push({ dict: "" });
  objekte.push({ dict: "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>" });
  for (const zeilen of seiten) {
    const inhalt = zeilen.map((z, i) => `BT /F1 ${i === 0 ? 16 : 11} Tf 72 ${770 - i * 20} Td (${z.replace(/[()\\]/g, (c) => `\\${c}`)}) Tj ET`).join("\n");
    const data = Buffer.from(inhalt, "latin1");
    const seite = objekte.length + 1;
    kids.push(seite);
    objekte.push({ dict: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${seite + 1} 0 R >>` });
    objekte.push({ dict: `<< /Length ${data.length} >>`, strom: data });
  }
  objekte[1] = { dict: `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>` };
  const teile: Buffer[] = [Buffer.from("%PDF-1.7\n", "latin1")];
  let pos = teile[0].length;
  const offsets: number[] = [];
  objekte.forEach((o, i) => {
    offsets[i + 1] = pos;
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n${o.dict}\n`, "latin1"), ...(o.strom ? [Buffer.from("stream\n"), o.strom, Buffer.from("\nendstream\n")] : []), Buffer.from("endobj\n")]);
    teile.push(b);
    pos += b.length;
  });
  let x = `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objekte.length; i++) x += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  teile.push(Buffer.from(`${x}trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`, "latin1"));
  return Buffer.concat(teile);
}

/** Nur Zeichen, die WinAnsi kennt (das Test-PDF hat keine eigene Schrift). */
const ansi = (z: string) => z.replace(/[−–]/g, "-").replace(/[⇒]/g, "=>").replace(/[≈]/g, "~").replace(/[•]/g, "*").replace(/[^\x20-\xff]/g, "?");

// Deckblatt (Tabelle, Notenschlüssel), zwei Seiten Aufgaben, die Lösungen
const LUKAS = pdfMitSeiten([SCHULARBEIT.slice(0, 6), SCHULARBEIT.slice(6, 20), SCHULARBEIT.slice(20), LOESUNGEN].map((s) => s.map(ansi)));

async function setup() {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const heft = await import("./heft");
  const pdfHeft = await import("./pdf-heft");
  const { db } = await import("./db");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Mira Feldhaus", grade: 8, klasse: 4, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  return { repo, units, heft, pdfHeft, db, teacher, sid };
}

async function mitKi(antworten: (BlattMitAufgabenGelesen | null)[]) {
  process.env.ANTHROPIC_API_KEY = "test-nicht-echt";
  const router = await import("./ai/router");
  const gefragt: AIRequest[] = [];
  router.resetRouter();
  router.setTransport(async (req) => {
    gefragt.push(req);
    const antwort = antworten.length > 1 ? antworten.shift()! : antworten[0];
    if (!antwort) throw new Error("KI nicht erreichbar");
    return { parsed: antwort, refusal: false, model: req.model, usage: { input: 6_000, output: 900, cacheWrite: 0, cacheRead: 0, reasoning: 0 } };
  });
  return {
    gefragt,
    aus: () => {
      router.setTransport(null);
      delete process.env.ANTHROPIC_API_KEY;
    },
  };
}

const NUMMERN = ["1", "2", "3a", "3b", "4a", "4b", "5a", "5b", "6", "7", "8a", "8b"];
const zeile = (nr: number, bewertung: "richtig" | "falsch" | "teilweise" | "leer", punkte: number | null = null, grund = "") => ({ nr, antwort: bewertung === "leer" ? "" : "x", rechenweg: [], bewertung, unsicher: false, grund, punkte });
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("erfundene Seite")]);

test("pure rules: marks, empty pages, time per page, partial points, grade by points", async () => {
  const { markenText, pdfOhneStrich, pdfZeiten } = await import("./heft");
  const { teilPunkte } = await import("./papier-einheit");
  const { noteNachPunkten } = await import("./probeschularbeit-regeln");
  assert.equal(markenText("richtig", { erreicht: 3, max: 3 }), "✓ 3/3");
  assert.equal(markenText("teilweise", { erreicht: 1.5, max: 4 }), "½ 1,5/4");
  assert.equal(markenText("falsch"), "✗");
  assert.equal(teilPunkte("teilweise", 2.4, 4), 2.5);
  assert.equal(teilPunkte("teilweise", 4, 4), null, "all points is no partial");
  assert.equal(teilPunkte("richtig", 2, 4), null);
  assert.equal(noteNachPunkten(22, [22, 19, 16, 12]).note, 1);
  assert.equal(noteNachPunkten(18, [22, 19, 16, 12]).note, 3);
  assert.equal(noteNachPunkten(11.5, [22, 19, 16, 12]).note, 5);
  const tasks = [
    { id: 1, data: { lage: { seite: 0, y: 0.1 } } },
    { id: 2, data: { lage: { seite: 0, y: 0.5 } } },
    { id: 3, data: { lage: { seite: 1, y: 0.2 } } },
  ];
  const felder = [
    { taskId: -1, hoehe: 1400, striche: [[1, 2]], ms: 60_000 },
    { taskId: -2, hoehe: 1400, striche: [], ms: 0 },
  ];
  assert.deepEqual([...pdfOhneStrich({ felder }, tasks)], [3]);
  assert.deepEqual([...pdfZeiten({ felder }, tasks)], [
    [1, 30_000],
    [2, 30_000],
  ]);
  // in the Verbesserung only new strokes count
  assert.deepEqual([...pdfOhneStrich({ felder: [{ ...felder[0], alt: 1 }, felder[1]] }, tasks)], [1, 2, 3]);
  // without any position: the time goes to all tasks
  assert.deepEqual([...pdfZeiten({ felder }, [{ id: 7, data: {} }, { id: 8, data: {} }])], [
    [7, 30_000],
    [8, 30_000],
  ]);
});

test("Lukas' Schularbeit as PDF: 12 parts with points and solutions, Notenschlüssel, where each part starts", { skip: !PDFTOPPM && "pdftoppm fehlt" }, async () => {
  const s = await setup();
  const e = await s.pdfHeft.erstellePdfHeft({ studentId: s.sid, teacherId: s.teacher.id, fach: "Mathematik", datei: { name: "2_Schularbeit_Gruppe_B.pdf", data: LUKAS } });
  assert.equal(e.quelle, "text");
  assert.equal(e.seiten, 3, "the solutions page stays with the teacher");
  assert.deepEqual(
    e.liste.map((a) => a.nr),
    NUMMERN,
  );
  assert.equal(e.punkte, 24);
  assert.deepEqual(e.schluessel, [22, 19, 16, 12]);
  assert.ok(e.liste.every((a) => a.loesung), "every part has its own solution");
  const tasks = s.repo.listTasks(e.worksheetId);
  const lagen = tasks.map((t) => t.data.lage);
  assert.ok(lagen.filter(Boolean).length >= 11, `positions found: ${JSON.stringify(lagen)}`);
  assert.equal(lagen[0]?.seite, 1, "1.) is on the second page (after the cover)");
  assert.equal(lagen[4]?.seite, 2, "4a is on the third page");
  assert.ok(lagen[1]!.y > lagen[0]!.y && lagen[3]!.y > lagen[2]!.y, "further down the page");
  assert.deepEqual(s.pdfHeft.aufgabenDesPdfHefts(e.worksheetId).map((a) => a.punkte), [3, 1, 4, 2, 1, 1, 2, 1, 2, 4, 1, 2]);
});

test("checked like a Schularbeit: partial points, grade from the sheet's key, red marks, time per page; then the Verbesserung", { skip: !PDFTOPPM && "pdftoppm fehlt" }, async () => {
  const s = await setup();
  const e = await s.pdfHeft.erstellePdfHeft({ studentId: s.sid, teacherId: s.teacher.id, fach: "Mathematik", datei: { name: "sa.pdf", data: LUKAS } });
  const unit = s.units.startUnit(s.teacher.id, s.sid, { subject: "Mathematik", at: Date.now() - 10 * 60_000 }).unit;
  // 24 points: 2 wrong (-1), 3a one of four (-3), 8b empty (-2) = 18 → Befriedigend by the sheet (standard key would say Gut)
  const erste: BlattMitAufgabenGelesen = {
    aufgaben: NUMMERN.map((_, i) => (i === 1 ? zeile(i + 1, "falsch", 0, "Schau, was alle drei Glieder gemeinsam haben.") : i === 2 ? zeile(i + 1, "teilweise", 1, "Beim zweiten Quadrat fehlt ein Glied.") : i === 11 ? zeile(i + 1, "leer") : zeile(i + 1, "richtig", null))),
    anderes_blatt: false,
  };
  const zweite: BlattMitAufgabenGelesen = { aufgaben: [zeile(1, "richtig"), zeile(2, "richtig"), zeile(3, "leer")], anderes_blatt: false };
  const ki = await mitKi([erste]);
  try {
    const out = s.pdfHeft.sendePdfHeft(unit.id, e.worksheetId);
    assert.ok("assignmentId" in out);
    const a = out.assignmentId;
    const h = s.heft.getHeft(a)!;
    const strich = [100, 300, 140, 320, 180, 300];
    s.heft.speichereHeft(h, [
      { taskId: -1, hoehe: h.felder[0].hoehe, striche: [] },
      { taskId: -2, hoehe: h.felder[1].hoehe, striche: [strich], ms: 600_000 },
      { taskId: -3, hoehe: h.felder[2].hoehe, striche: [strich], ms: 800_000 },
    ]);
    const h1 = s.heft.getHeft(a)!;
    assert.deepEqual(s.heft.gibAb(h1, h1.felder, [PNG, PNG, PNG]), { ok: true });
    await s.heft.warteAufHeft(a);
    const g = s.heft.getHeft(a)!;
    assert.equal(g.status, "geprueft", g.grund);
    assert.deepEqual(
      g.aufgaben.map((x) => x.urteil),
      ["richtig", "falsch", "teilweise", ...Array(8).fill("richtig"), null],
    );
    // the KI is told to give points, and never the result in its reason
    assert.match(JSON.stringify(ki.gefragt.at(-1)), /Vergib Punkte wie eine Lehrkraft/);
    assert.equal(s.db().prepare("SELECT punkte FROM attempts WHERE assignment_id = ? AND task_id = ?").pluck().get(a, g.aufgaben[2].taskId), 1);
    assert.equal(g.aufgaben[2].marke?.text, "½ 1/4");
    assert.equal(g.aufgaben[1].marke?.text, "✗ 0/1");
    assert.equal(g.aufgaben[0].marke?.seite, 1);
    assert.equal(g.aufgaben[11].marke, undefined, "empty: no mark");
    assert.deepEqual(g.pdf?.ergebnis, { erreicht: 18, gesamt: 24, note: "3 (Befriedigend)" });
    assert.equal(g.pdf?.verbessern, true);
    // time: 10 min on page 2 for its 4 parts, 13:20 on page 3 for its 7 answered parts (8b was empty, no answer)
    const zeit = s.db().prepare("SELECT SUM(time_ms) FROM attempts WHERE assignment_id = ?").pluck().get(a) as number;
    assert.ok(zeit > 1_200_000 && zeit <= 1_400_000, `time ${zeit}`);
    const { ergebnis } = await import("./probeschularbeit");
    assert.equal(ergebnis(a)?.note?.label, "Befriedigend");

    // Verbesserung: the wrong parts open again, old strokes stay, new ones count
    assert.deepEqual(s.heft.starteVerbesserung(a), { ok: true });
    const v = s.heft.getHeft(a)!;
    assert.equal(v.status, "schreibt");
    assert.equal(v.pdf?.runde, 2);
    assert.deepEqual(
      v.felder.map((f) => f.alt),
      [0, 1, 1],
    );
    assert.deepEqual(
      v.aufgaben.map((x) => x.urteil),
      ["richtig", null, null, ...Array(8).fill("richtig"), null],
    );
    // the tablet cannot take the checked strokes away
    s.heft.speichereHeft(v, [v.felder[0], { ...v.felder[1], striche: [[500, 500, 520, 520]] }, v.felder[2]]);
    const v2 = s.heft.getHeft(a)!;
    assert.deepEqual(v2.felder[1].striche, [strich, [500, 500, 520, 520]]);
    const ki2 = await mitKi([zweite]);
    try {
      assert.deepEqual(s.heft.gibAb(v2, v2.felder, [PNG, PNG, PNG]), { ok: true });
      await s.heft.warteAufHeft(a);
      const text = JSON.stringify(ki2.gefragt.at(-1));
      assert.match(text, /Verbesserung/);
      assert.match(text, /Grün/);
    } finally {
      ki2.aus();
    }
    const z = s.heft.getHeft(a)!;
    assert.equal(z.status, "geprueft", z.grund);
    assert.deepEqual(
      z.aufgaben.map((x) => x.urteil),
      [...Array(11).fill("richtig"), null],
    );
    assert.deepEqual(z.pdf?.ergebnis, { erreicht: 22, gesamt: 24, note: "1 (Sehr gut)" });
    assert.equal(z.pdf?.verbessern, false, "once");
  } finally {
    ki.aus();
  }
});

test("sent as Probe-Schularbeit: empty counts 0, no Verbesserung; linked to the Prüfung", { skip: !PDFTOPPM && "pdftoppm fehlt" }, async () => {
  const s = await setup();
  const testId = s.repo.addTest({ student_id: s.sid, date: "2026-12-16", subject: "Mathematik", kind: "Schularbeit", topic: "", grade: null, points: null, max_points: null, notes: "", skill_ids: [], title: "2. Schularbeit" } as Parameters<typeof s.repo.addTest>[0]);
  const e = await s.pdfHeft.erstellePdfHeft({ studentId: s.sid, teacherId: s.teacher.id, fach: "Mathematik", datei: { name: "sa.pdf", data: LUKAS }, testId });
  assert.equal(s.pdfHeft.pdfHefteZurPruefung(testId).length, 1);
  assert.equal(s.repo.getWorksheet(e.worksheetId)!.probe_test_id, null, "no Probeschularbeit of the app: sending stays free");
  const unit = s.units.startUnit(s.teacher.id, s.sid, { subject: "Mathematik", at: Date.now() - 10 * 60_000 }).unit;
  const ki = await mitKi([{ aufgaben: NUMMERN.map((_, i) => (i < 6 ? zeile(i + 1, "richtig") : zeile(i + 1, "leer"))), anderes_blatt: false }]);
  try {
    const out = s.pdfHeft.sendePdfHeft(unit.id, e.worksheetId, { test: true });
    assert.ok("assignmentId" in out);
    assert.equal(s.repo.getAssignment(out.assignmentId)!.mode, "test");
    const h = s.heft.getHeft(out.assignmentId)!;
    s.heft.speichereHeft(h, [h.felder[0], { ...h.felder[1], striche: [[1, 1, 2, 2]] }, { ...h.felder[2], striche: [[1, 1, 2, 2]] }]);
    const h1 = s.heft.getHeft(out.assignmentId)!;
    s.heft.gibAb(h1, h1.felder, [PNG, PNG, PNG]);
    await s.heft.warteAufHeft(out.assignmentId);
    const g = s.heft.getHeft(out.assignmentId)!;
    assert.equal(g.status, "geprueft", g.grund);
    assert.equal(g.pdf?.test, true);
    assert.equal(g.pdf?.verbessern, false);
    assert.equal(g.aufgaben.filter((x) => x.urteil === "falsch").length, 6, "empty counts as wrong in a test");
    assert.deepEqual(g.pdf?.ergebnis, { erreicht: 12, gesamt: 24, note: "4 (Genügend)" });
    assert.ok("fehler" in s.heft.starteVerbesserung(out.assignmentId));
    assert.equal(s.pdfHeft.pdfHefteZurPruefung(testId)[0].ergebnis?.erreicht, 12);
  } finally {
    ki.aus();
  }
});

test("read again after the lesson: the tasks are replaced and the handed-in Heft is checked again (Lukas, 28.12.)", { skip: !PDFTOPPM && "pdftoppm fehlt" }, async () => {
  const s = await setup();
  const e = await s.pdfHeft.erstellePdfHeft({ studentId: s.sid, teacherId: s.teacher.id, fach: "Mathematik", datei: { name: "sa.pdf", data: LUKAS } });
  // what the old reader made of it: three „tasks“ (the cover table, 4a and 4b with everything else in their text)
  const alt = s.repo.listTasks(e.worksheetId);
  for (const t of alt.slice(3)) s.repo.deleteTask(t.id);
  const unit = s.units.startUnit(s.teacher.id, s.sid, { subject: "Mathematik", at: Date.now() - 100 * 60_000 }).unit;
  const ki = await mitKi([{ aufgaben: [zeile(1, "richtig"), zeile(2, "richtig"), zeile(3, "richtig")], anderes_blatt: false }]);
  let a = 0;
  try {
    const out = s.pdfHeft.sendePdfHeft(unit.id, e.worksheetId);
    assert.ok("assignmentId" in out);
    a = out.assignmentId;
    const h = s.heft.getHeft(a)!;
    s.heft.speichereHeft(h, [h.felder[0], { ...h.felder[1], striche: [[1, 1, 2, 2]] }, { ...h.felder[2], striche: [[1, 1, 2, 2]] }]);
    const h1 = s.heft.getHeft(a)!;
    s.heft.gibAb(h1, h1.felder, [PNG, PNG, PNG]);
    await s.heft.warteAufHeft(a);
    assert.equal(s.heft.getHeft(a)!.aufgaben.length, 3);
  } finally {
    ki.aus();
  }
  s.units.finishUnit(unit.id, "beendet");
  const ki2 = await mitKi([{ aufgaben: NUMMERN.map((_, i) => zeile(i + 1, i === 1 ? "falsch" : "richtig")), anderes_blatt: false }]);
  try {
    const neu = await s.pdfHeft.liesPdfHeftNeu({ worksheetId: e.worksheetId, teacherId: s.teacher.id, ki: false });
    assert.equal(neu.aufgaben, 12);
    assert.equal(neu.neuGeprueft, 1);
  } finally {
    ki2.aus();
  }
  const g = s.heft.getHeft(a)!;
  assert.equal(g.status, "geprueft", g.grund);
  assert.equal(g.aufgaben.length, 12);
  assert.equal(g.aufgaben.filter((x) => x.urteil === "richtig").length, 11);
  assert.deepEqual(g.pdf?.ergebnis, { erreicht: 23, gesamt: 24, note: "1 (Sehr gut)" });
  assert.equal(s.db().prepare("SELECT COUNT(*) FROM attempts WHERE assignment_id = ?").pluck().get(a), 12, "the old answers are gone");
});
