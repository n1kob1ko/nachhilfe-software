/**
 * Eigenes PDF als Heft (lib/pdf-heft.ts, niko 21.12.2026): ein PDF aus Claude wird ein Heft am Tablet. Die Seiten werden Bilder
 * (pdftoppm), die Aufgaben kommen aus dem Text, ein Lösungsteil am Ende bleibt bei der Lehrkraft und gilt als Lösung. Beim
 * „Fertig“ liest die KI die Seiten mit der Schrift (hier ein Stub, kein Aufruf nach außen). Die PDFs baut der Test selbst; alle
 * Namen sind erfunden.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { BlattMitAufgabenGelesen } from "./ai";
import type { AIRequest } from "./ai/providers";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "pdfheft-"));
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

const BLATT = pdfMitSeiten([
  ["Probe-SA Bruchterme", "Name: ____________", "1) Kuerze den Bruch 6/8. (2 P)", "2) Berechne:", "a) 1/2 + 1/4 (2 P)", "b) 2/3 - 1/6 (2 P)"],
  ["3) Ein Rechteck hat 4 cm und 6 cm. Berechne die Flaeche. (3 P)"],
  ["Loesungen", "1) 3/4", "2a) 3/4", "2b) 1/2", "3) 24 cm2"],
]);

async function setup() {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const heft = await import("./heft");
  const pdfHeft = await import("./pdf-heft");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Mira Feldhaus", grade: 8, klasse: 4, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  return { repo, units, heft, pdfHeft, teacher, sid };
}

async function mitKi(antwort: BlattMitAufgabenGelesen | null) {
  process.env.ANTHROPIC_API_KEY = "test-nicht-echt";
  const router = await import("./ai/router");
  const gefragt: AIRequest[] = [];
  router.resetRouter();
  router.setTransport(async (req) => {
    gefragt.push(req);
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

test("Lösungsteil und Name: „Lösungen“ oben auf einer späteren Seite, Name als ganzes Wort", async () => {
  const { loesungsSeite, nameImText } = await import("./pdf-heft");
  assert.equal(loesungsSeite([["Übung"], ["2) …"], ["Lösungen", "1) 3"]]), 3);
  assert.equal(loesungsSeite([["Übung"], ["Teil B: Lösungsschlüssel"]]), 2);
  assert.equal(loesungsSeite([["Musterlösung zur Probe-SA"], ["1) …"]]), null, "nie die erste Seite");
  assert.equal(loesungsSeite([["Übung"], ["4) Schreib die Lösung auf."]]), null, "„Lösung“ im Satz ist kein Lösungsteil");
  assert.equal(nameImText(["Probe-SA für Mira, 4. Klasse"], "Mira Feldhaus"), "Mira");
  assert.equal(nameImText(["Miranda geht ins Kino"], "Mira Feldhaus"), null);
});

test("PDF mit Text: Seiten als Bilder, Aufgaben je Teilaufgabe mit Punkten, Lösungsteil bleibt beim Lehrer und gilt als Lösung", { skip: !PDFTOPPM && "pdftoppm fehlt" }, async () => {
  const s = await setup();
  const e = await s.pdfHeft.erstellePdfHeft({ studentId: s.sid, teacherId: s.teacher.id, fach: "Mathematik", datei: { name: "probe-sa.pdf", data: BLATT } });
  assert.equal(e.seiten, 2, "die Lösungsseite kommt nicht ins Heft");
  assert.equal(e.quelle, "text");
  assert.equal(e.titel, "Probe-SA Bruchterme");
  assert.ok(e.mitLoesung);
  const tasks = s.repo.listTasks(e.worksheetId);
  assert.deepEqual(
    tasks.map((t) => [t.data.nummer, t.solution]),
    [
      ["1", "3/4"],
      ["2a", "3/4"],
      ["2b", "1/2"],
      ["3", "24 cm2"],
    ],
  );
  const { db } = await import("./db");
  assert.deepEqual(db().prepare("SELECT points FROM tasks WHERE worksheet_id = ? ORDER BY position").pluck().all(e.worksheetId), [2, 2, 2, 3]);
  const w = s.repo.getWorksheet(e.worksheetId)!;
  assert.equal(w.title, "Mira – Probe-SA Bruchterme");
  const info = s.pdfHeft.pdfHeftInfo(w.settings)!;
  assert.equal(info.seiten.length, 2);
  assert.equal(info.loesungAb, 3);
  for (let i = 0; i < 2; i++) {
    const png = fs.readFileSync(s.pdfHeft.seitenDatei(info.sha, i));
    assert.deepEqual(s.pdfHeft.pngGroesse(png), { b: s.pdfHeft.SEITE_PX, h: info.seiten[i].h });
  }
  assert.ok(Math.abs(s.pdfHeft.seitenHoehe(info.seiten[0]) - 1415) <= 2, "A4 hochkant: 1000 breit, gut 1414 hoch");
  assert.ok(!fs.existsSync(s.pdfHeft.seitenDatei(info.sha, 2)), "die Lösungsseite wird nicht als Bild gespeichert");
  assert.equal((await import("./materials")).listMaterials({ studentId: s.sid }).filter((m) => m.mime === "application/pdf").length, 1, "das PDF liegt beim Schüler");
});

test("Name im PDF: nichts wird gespeichert", { skip: !PDFTOPPM && "pdftoppm fehlt" }, async () => {
  const s = await setup();
  const mitName = pdfMitSeiten([["Probe-SA fuer Mira", "1) Kuerze 6/8."]]);
  await assert.rejects(() => s.pdfHeft.erstellePdfHeft({ studentId: s.sid, teacherId: s.teacher.id, fach: "Mathematik", datei: { name: "x.pdf", data: mitName } }), /Name „Mira“/);
  assert.equal((await import("./materials")).listMaterials({ studentId: s.sid }).length, 0);
});

test("ohne Nummern und ohne KI: je Seite eine Aufgabe", { skip: !PDFTOPPM && "pdftoppm fehlt" }, async () => {
  const s = await setup();
  const frei = pdfMitSeiten([["Wiederholung", "Schreib die Formel fuer die Flaeche eines Kreises auf."], ["Zeichne einen Kreis mit r = 3 cm."]]);
  const e = await s.pdfHeft.erstellePdfHeft({ studentId: s.sid, teacherId: s.teacher.id, fach: "Mathematik", titel: "Kreis", datei: { name: "kreis.pdf", data: frei } });
  assert.equal(e.quelle, "seiten");
  assert.deepEqual(
    s.repo.listTasks(e.worksheetId).map((t) => t.prompt),
    ["Seite 1: alle Aufgaben auf dieser Seite.", "Seite 2: alle Aufgaben auf dieser Seite."],
  );
  assert.deepEqual(
    s.repo.listTasks(e.worksheetId).map((t) => t.data.nummer),
    ["Seite 1", "Seite 2"],
  );
  assert.ok(e.hinweise.some((h) => /jede Seite zählt als eine Aufgabe/.test(h)));
});

test("im Unterricht: als Heft je Seite ein Feld, Biko-Regel offenesPdfHeft, „Fertig“ liest mit dem Hinweis auf die blaue Schrift", { skip: !PDFTOPPM && "pdftoppm fehlt" }, async () => {
  const s = await setup();
  const e = await s.pdfHeft.erstellePdfHeft({ studentId: s.sid, teacherId: s.teacher.id, fach: "Mathematik", datei: { name: "probe-sa.pdf", data: BLATT } });
  const unit = s.units.startUnit(s.teacher.id, s.sid, { subject: "Mathematik", at: Date.now() - 10 * 60_000 }).unit;
  assert.equal(s.pdfHeft.pdfHeftGeht(unit).ok, false, "ohne KI liest niemand die Seiten");
  assert.ok(s.pdfHeft.offenesPdfHeft(unit), "bereitgelegt");
  assert.ok("fehler" in s.pdfHeft.sendePdfHeft(unit.id, e.worksheetId));

  const lesung: BlattMitAufgabenGelesen = {
    aufgaben: [
      { nr: 1, antwort: "3/4", rechenweg: [], bewertung: "richtig", unsicher: false, grund: "", punkte: null },
      { nr: 2, antwort: "2/6", rechenweg: [], bewertung: "falsch", unsicher: false, grund: "Nenner addiert.", punkte: null },
      { nr: 3, antwort: "1/2", rechenweg: [], bewertung: "richtig", unsicher: false, grund: "", punkte: null },
      { nr: 4, antwort: "", rechenweg: [], bewertung: "leer", unsicher: false, grund: "", punkte: null },
    ],
    anderes_blatt: false,
  };
  const ki = await mitKi(lesung);
  try {
    assert.equal(s.pdfHeft.pdfHeftGeht(unit).ok, true);
    const out = s.pdfHeft.sendePdfHeft(unit.id, e.worksheetId);
    assert.ok("assignmentId" in out);
    assert.equal(s.pdfHeft.offenesPdfHeft(unit), null, "gesendet: nicht mehr bereit");
    const h = s.heft.getHeft(out.assignmentId)!;
    assert.ok(h.pdf, "ein PDF-Heft");
    assert.deepEqual(
      h.felder.map((f) => f.taskId),
      [-1, -2],
    );
    assert.equal(h.pdf.seiten[0].url, `/geraet/heft/${out.assignmentId}/seite/1`);
    assert.equal(h.aufgaben.length, 4);
    assert.ok(h.felder.every((f, i) => f.hoehe === h.pdf!.seiten[i].hoehe));

    // schreiben: Striche auf Seite 1, „Mehr Platz“ unter Seite 2; eine Höhe unter der Seite gibt es nicht
    const strich = [100, 300, 140, 320, 180, 300];
    const v = s.heft.speichereHeft(h, [
      { taskId: -1, hoehe: 200, striche: [strich] },
      { taskId: -2, hoehe: h.felder[1].hoehe + 360, striche: [] },
      { taskId: 999, hoehe: 500, striche: [strich] },
    ]);
    assert.ok("version" in v);
    const h2 = s.heft.getHeft(out.assignmentId)!;
    assert.equal(h2.felder[0].striche.length, 1);
    assert.equal(h2.felder[0].hoehe, h2.pdf!.seiten[0].hoehe, "nie niedriger als die Seite");
    assert.equal(h2.felder[1].hoehe, h2.pdf!.seiten[1].hoehe + 360);

    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("erfundene Seite")]);
    const ab = s.heft.gibAb(h2, h2.felder, [png, png]);
    assert.deepEqual(ab, { ok: true });
    await s.heft.warteAufHeft(out.assignmentId);
    const fertig = s.heft.getHeft(out.assignmentId)!;
    assert.equal(fertig.status, "geprueft");
    assert.deepEqual(
      fertig.aufgaben.map((a) => a.urteil),
      ["richtig", "falsch", "richtig", null],
    );
    const text = JSON.stringify(ki.gefragt.at(-1));
    assert.match(text, /Handschrift des Schülers darauf in Blau/);
    assert.match(text, /auf dem Blatt: 2a/);
    assert.doesNotMatch(text, /Mira|Feldhaus/);
  } finally {
    ki.aus();
  }
});
