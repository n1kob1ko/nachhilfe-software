/**
 * Funktion zeichnen im Heft am Tablet (lib/zeichnen.ts, lib/heft.ts; niko 12.12.2026): die Aufgabe kommt mit Wertetabelle und
 * Koordinatensystem als Vorlage, die KI liest Tabelle, Kurvenname und Begründung, den Graphen misst die App aus den Strichen.
 * Kein Schlüssel, kein Aufruf nach außen. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { BlattMitAufgabenGelesen } from "./ai";
import type { AIRequest } from "./ai/providers";

process.env.DATABASE_PATH = ":memory:";
process.env.UPLOADS_PATH = fs.mkdtempSync(path.join(os.tmpdir(), "zeichnen-heft-"));
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER", "AI_DISABLED"]) delete process.env[k];

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("erfundene Heftseite")]);

const zeile = (nr: number, bewertung: "richtig" | "teilweise" | "falsch" | "leer", o: { antwort?: string; grund?: string; unsicher?: boolean } = {}) => ({
  nr,
  antwort: o.antwort ?? "5; 0; −3; −4; −3; 0; 5 · Parabel, weil x²",
  rechenweg: [],
  bewertung,
  unsicher: o.unsicher ?? false,
  grund: o.grund ?? "",
  punkte: null,
});

async function setup() {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const heft = await import("./heft");
  const z = await import("./zeichnen");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Yan Kurvenau", grade: 9, klasse: 5, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const unit = units.startUnit(teacher.id, sid, { subject: "Mathematik", at: Date.now() - 20 * 60_000 }).unit;
  const parabel = z.zeichnenVon({ art: "parabel", a: 1, b: 0, c: -4 }, [-3, -2, -1, 0, 1, 2, 3])!;
  const hyperbel = z.zeichnenVon({ art: "hyperbel", a: 4, c: 0 }, [-4, -2, -1, 1, 2, 4])!;
  const aufgaben = [z.aufgabeAus(z.ZEICHNEN_SKILL, "leicht", parabel), z.aufgabeAus(z.ZEICHNEN_SKILL, "leicht", hyperbel), z.aufgabeAus(z.ZEICHNEN_SKILL, "leicht", parabel)];
  const ws = repo.createWorksheet(
    { title: "Yan – Funktionen zeichnen", subject: "Mathematik", grade: 9, school_type: "AHS", klasse: 5, topic: "Funktionen", difficulty: "leicht", task_type: "cloze", kind: "uebung", source: "manuell", skill_ids: [z.ZEICHNEN_SKILL], status: "freigegeben", student_id: sid },
    aufgaben,
  );
  const aid = repo.assignWorksheet(ws, sid, "", unit.id);
  /** Die richtige Kurve als Striche im Feld (Heft-Einheiten). */
  const kurve = (zz: typeof parabel) => {
    const s = z.vorlage(zz).system;
    return z.kurvenZuege(zz).map((zug) => zug.filter((_, i) => i % 5 === 0).flatMap(([x, y]) => [s.links + (x - s.x[0]) * s.einheit, s.oben + (s.y[1] - y) * s.einheit]));
  };
  return { repo, units, heft, z, teacher, sid, unit, aid, parabel, hyperbel, kurve };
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

test("im Heft: die Angabe ohne Lücken, die Vorlage unter dem Feld, nichts von der Lösung am Tablet", async () => {
  const s = await setup();
  const ki = await mitKi(null);
  try {
    assert.equal(s.heft.heftBeimSenden(s.unit, s.aid), true, "eine Mathe-Übung mit Zeichen-Aufgaben geht als Heft");
    const h = s.heft.getHeft(s.aid)!;
    assert.equal(h.linien, false);
    for (const [i, a] of h.aufgaben.entries()) {
      assert.match(a.text, /a\) Fülle die Wertetabelle aus/);
      assert.doesNotMatch(a.text, /___/, "keine Lücken zum Tippen im Heft");
      assert.ok(a.vorlage, "die Vorlage ist da");
      assert.equal(h.felder[i].hoehe, a.vorlage!.hoehe, "das Feld ist so hoch wie die Vorlage");
    }
    // was ans Tablet geht (Aufgaben und Felder), verrät die Kurve nicht: kein Lösungswort, keine Funktionsart, kein Pfad der Kurve
    const ansTablet = JSON.stringify({ aufgaben: h.aufgaben, felder: h.felder }).replace(/Gerade, Parabel oder Hyperbel\?/g, "");
    assert.doesNotMatch(ansTablet.replace(/Gerade, Parabel, Hyperbel oder Wurzelfunktion\?/g, "").replace(/allgemeine Form/g, ""), /Parabel|Hyperbel|"art":"(parabel|hyperbel|gerade|wurzel)"|pfad/);
    // die Lehrkraft bekommt die richtige Kurve und die Messung
    const g = s.heft.heftGraphen(h);
    assert.equal(g.size, 3);
    const erste = g.get(h.aufgaben[0].taskId)!;
    assert.match(erste.pfad, /^M/);
    assert.equal(erste.punkte.length, 7);
    assert.equal(erste.mass.urteil, "fehlt");
    assert.equal((g.get(h.aufgaben[1].taskId)!.pfad.match(/M/g) ?? []).length, 2, "die Hyperbel hat zwei Äste");
  } finally {
    ki.aus();
  }
});

test("beim Prüfen: die KI liest das Geschriebene, die App misst den Graphen; beides zusammen ergibt das Urteil", async () => {
  const s = await setup();
  // Aufgabe 1: alles richtig geschrieben und richtig gezeichnet; Aufgabe 2: richtig geschrieben, aber nur ein Ast; Aufgabe 3: falsch
  // geschrieben, aber der Graph stimmt
  const ki = await mitKi({ aufgaben: [zeile(1, "richtig"), zeile(2, "richtig", { antwort: "−1; −2; −4; 4; 2; 1 · Hyperbel, x im Nenner" }), zeile(3, "falsch", { antwort: "−13; −8 … · Hyperbel", grund: "Die Kurve heißt Parabel." })], anderes_blatt: false });
  try {
    s.heft.alsHeft(s.aid);
    const h = s.heft.getHeft(s.aid)!;
    const felder = h.felder.map((f, i) => ({ ...f, striche: i === 1 ? [s.kurve(s.hyperbel)[1]] : s.kurve(s.parabel) }));
    assert.equal(s.heft.heftGraphen({ ...h, felder }).get(h.aufgaben[0].taskId)!.mass.urteil, "passt");
    assert.deepEqual(s.heft.gibAb(h, felder, [PNG, PNG, PNG]), { ok: true });
    await s.heft.warteAufHeft(s.aid);

    // die Anfrage: die Angabe wie im Heft, die Lösung mit Tabelle und Kurve, und der Hinweis, den Graphen nicht zu bewerten
    const text = JSON.stringify(ki.gefragt[0]);
    assert.match(text, /a\) Fülle die Wertetabelle aus/);
    assert.match(text, /f\(−3\) = 5/);
    assert.match(text, /Den gezeichneten Graphen misst die App selbst nach/);
    assert.doesNotMatch(text, /Yan|Kurvenau/, "kein Name geht an die KI");

    const g = s.heft.getHeft(s.aid)!;
    assert.equal(g.status, "geprueft", g.grund);
    assert.deepEqual(g.aufgaben.map((a) => a.urteil), ["richtig", "teilweise", "teilweise"]);
    assert.equal(g.aufgaben[0].hinweis, undefined);
    assert.match(g.aufgaben[1].hinweis ?? "", /zwei Äste/);
    assert.match(g.aufgaben[2].hinweis ?? "", /Parabel.*Der Graph ist richtig gezeichnet/);
    const versuche = s.repo.listAttemptsForAssignment(s.aid).filter((v) => v.final);
    assert.match(versuche[0].answer, /^Graph richtig gezeichnet · 5; 0/);
    assert.match(versuche[1].answer, /^Graph passt nicht/);
    assert.ok(versuche.every((v) => v.unit_id === s.unit.id));
  } finally {
    ki.aus();
  }
});

test("richtig geschrieben, aber nichts gezeichnet: teilweise; unsicher gelesen: wartet auf die Lehrkraft", async () => {
  const s = await setup();
  const ki = await mitKi({ aufgaben: [zeile(1, "richtig"), zeile(2, "richtig", { unsicher: true, grund: "Die Tabelle ist schwer zu lesen." }), zeile(3, "leer", { antwort: "" })], anderes_blatt: false });
  try {
    s.heft.alsHeft(s.aid);
    const h = s.heft.getHeft(s.aid)!;
    // Aufgabe 1: nur die Tabelle beschrieben (Striche oben, außerhalb des Koordinatensystems); Aufgabe 2: richtig gezeichnet; 3: leer
    const felder = h.felder.map((f, i) => ({ ...f, striche: i === 0 ? [[150, 120, 180, 150, 160, 160]] : i === 1 ? s.kurve(s.hyperbel) : [] }));
    assert.deepEqual(s.heft.gibAb(h, felder, [PNG]), { ok: true });
    await s.heft.warteAufHeft(s.aid);
    const g = s.heft.getHeft(s.aid)!;
    assert.equal(g.status, "geprueft", g.grund);
    assert.deepEqual(g.aufgaben.map((a) => a.urteil), ["teilweise", "offen", null]);
    assert.match(g.aufgaben[0].hinweis ?? "", /kein Graph gezeichnet/);
  } finally {
    ki.aus();
  }
});

test("eine gewöhnliche Mathe-Aufgabe im selben Heft bleibt, wie sie war", async () => {
  const s = await setup();
  const ws = s.repo.getAssignment(s.aid)!.worksheet_id;
  const t = s.repo.listTasks(ws);
  assert.equal(s.z.zeichnenDer(t[0])?.f.art, "parabel");
  s.heft.alsHeft(s.aid);
  const zeilen = [
    { nr: "1", aufgabe: "", antwort: "3/4", bewertung: "richtig" as const, punkte: null, max: null, skillId: null, fehler: "", pruefen: false },
  ];
  // ohne Messung keine Änderung; mit „passt“ bleibt richtig richtig
  assert.deepEqual(s.heft.zeileMitGraph(zeilen[0], { urteil: "passt", grund: "", abdeckung: 1, genau: 1, punkte: 7, punkteVon: 7 }).bewertung, "richtig");
  assert.deepEqual(s.heft.zeileMitGraph({ ...zeilen[0], bewertung: "leer" }, { urteil: "fehlt", grund: "x", abdeckung: 0, genau: 0, punkte: 0, punkteVon: 7 }).bewertung, "leer");
});
