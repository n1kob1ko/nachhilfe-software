/**
 * Funktionen zeichnen in der Schüler-App (lib/graphen.ts; niko 12.12.2026 für Yanghao): Runden mit fünf Funktionen, sofort geprüft
 * ohne KI, gespeichert wie ein Lernspiel. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";

/** Ein fester Zufall, damit die Tests gleich laufen (kein konstanter: die Erzeuger würfeln so lange, bis es passt). */
function zufall(start = 7) {
  let s = start;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

test("Runden: fünf verschiedene Funktionen, gemischt mit Parabel, Hyperbel und Wurzelfunktion, alle mit Werten zum Tippen (höchstens Viertel)", async () => {
  const g = await import("./graphen");
  const z = await import("./zeichnen");
  for (const wahl of ["alle", "parabel", "hyperbel", "wurzel", "gerade"] as const)
    for (const stufe of [1, 2, 3] as const)
      for (let i = 0; i < 20; i++) {
        const karten = g.graphenKarten(wahl, stufe, zufall(i + 1));
        assert.equal(karten.length, g.GRAPHEN_JE_RUNDE);
        assert.equal(new Set(karten.map((k) => k.vor)).size, karten.length, "keine Funktion doppelt");
        for (const k of karten) {
          assert.ok(k.graph && z.leseZeichnen(k.graph), "eine gültige Angabe");
          assert.equal(k.skill, z.ZEICHNEN_SKILL);
          if (wahl !== "alle") assert.equal(k.graph.f.art, wahl);
          for (const p of z.tabelle(k.graph)) {
            assert.notEqual(p.y, null, "jeder x-Wert hat einen Wert");
            assert.ok(Number.isInteger(p.y! * 4), `${k.vor}: f(${p.x}) = ${p.y} lässt sich tippen`);
          }
          for (const s of g.zusatzSchritte(k.graph.f)) for (const f of s.felder) assert.ok(Number.isInteger(f.soll * 2), `${k.vor}: ${s.id} ${f.id}`);
        }
        if (wahl === "alle") {
          const arten = karten.map((k) => k.graph!.f.art).sort();
          assert.deepEqual(arten, ["hyperbel", "hyperbel", "parabel", "parabel", "wurzel"]);
        }
      }
});

test("Zahlen lesen: Komma, Punkt, echtes Minus, Bruch", async () => {
  const { leseZahl } = await import("./graphen");
  assert.equal(leseZahl("−1,5"), -1.5);
  assert.equal(leseZahl("-1.5"), -1.5);
  assert.equal(leseZahl(" 4 "), 4);
  assert.equal(leseZahl("3/2"), 1.5);
  assert.equal(leseZahl("−4/2"), -2);
  assert.equal(leseZahl("+2"), 2);
  assert.equal(leseZahl(""), null);
  assert.equal(leseZahl("x"), null);
  assert.equal(leseZahl("1/0"), null);
  assert.equal(leseZahl("1,2,3"), null);
});

test("Wertetabelle: richtig, und bei typischen Fehlern ein Tipp, ohne den Wert zu verraten", async () => {
  const { pruefeWert } = await import("./graphen");
  const x2 = { art: "parabel", a: 1, b: 0, c: -4 } as const;
  assert.deepEqual(pruefeWert(x2, -3, "5"), { ok: true });
  // (−3)² als −9
  const quadrat = pruefeWert(x2, -3, "−13");
  assert.equal(quadrat.ok, false);
  assert.match(quadrat.tipp ?? "", /positiv/);
  assert.doesNotMatch(quadrat.tipp ?? "", /= 5/);
  // Scheitelform mit falschem Vorzeichen in der Klammer: (x − 2)² + 3 bei x = 0 als (0 + 2)² + 3 … ist gleich; bei x = 1: 1 + 3 = 4, falsch 9 + 3 = 12
  const scheitel = { art: "parabel", a: 1, b: -4, c: 7, scheitel: true } as const;
  assert.deepEqual(pruefeWert(scheitel, 1, "4"), { ok: true });
  assert.match(pruefeWert(scheitel, 1, "12").tipp ?? "", /Klammer/);
  // Hyperbel: malgenommen statt geteilt
  const hyp = { art: "hyperbel", a: 4, c: 0 } as const;
  assert.deepEqual(pruefeWert(hyp, -2, "−2"), { ok: true });
  assert.match(pruefeWert(hyp, -2, "−8").tipp ?? "", /geteilt/);
  assert.match(pruefeWert(hyp, -2, "2").tipp ?? "", /Vorzeichen/);
  // Wurzel vergessen
  const w = { art: "wurzel", a: 1, u: 2, v: -1 } as const;
  assert.deepEqual(pruefeWert(w, 6, "1"), { ok: true });
  assert.match(pruefeWert(w, 6, "3").tipp ?? "", /Wurzel/);
  assert.match(pruefeWert(w, 6, "abc").tipp ?? "", /Zahl/);
});

test("Zusatzschritte: Scheitel und allgemeine Form, Anfangspunkt und Nullstelle; leere Felder bei b und c zählen als 0", async () => {
  const g = await import("./graphen");
  const scheitel = g.zusatzSchritte({ art: "parabel", a: 1, b: -4, c: 7, scheitel: true });
  assert.deepEqual(
    scheitel.map((s) => s.id),
    ["scheitel", "allgemein"],
  );
  assert.deepEqual(
    scheitel[0].felder.map((f) => f.soll),
    [2, 3],
  );
  const [a, b, c] = scheitel[1].felder;
  assert.ok(g.pruefeZusatz(a, "1") && g.pruefeZusatz(a, "") && !g.pruefeZusatz(a, "−"));
  assert.ok(g.pruefeZusatz(b, "−4") && !g.pruefeZusatz(b, "4"));
  assert.ok(g.pruefeZusatz(c, "7"));
  const ohneB = g.zusatzSchritte({ art: "parabel", a: -1, b: 0, c: 0, scheitel: true })[1].felder;
  assert.ok(g.pruefeZusatz(ohneB[0], "−") && g.pruefeZusatz(ohneB[1], "") && g.pruefeZusatz(ohneB[2], "0"));
  // allgemeine Form ohne Scheitelform: nur der Scheitel, berechnet
  assert.deepEqual(
    g.zusatzSchritte({ art: "parabel", a: 1, b: -4, c: 7 }).map((s) => s.id),
    ["scheitel"],
  );
  const wurzel = g.zusatzSchritte({ art: "wurzel", a: 1, u: 2, v: -1 });
  assert.deepEqual(
    wurzel.map((s) => [s.id, s.felder.map((f) => f.soll)]),
    [
      ["anfang", [2, -1]],
      ["nullstelle", [3]],
    ],
  );
  assert.deepEqual(g.zusatzSchritte({ art: "hyperbel", a: 4, c: 0 }), []);
  assert.deepEqual(g.zusatzSchritte({ art: "gerade", k: 2, d: 1 }), []);
});

test("Art erkennen: ein Tipp, der am Term zeigt, warum", async () => {
  const g = await import("./graphen");
  assert.match(g.artTipp({ art: "hyperbel", a: 4, c: 0 }, "parabel"), /Nenner/);
  assert.match(g.artTipp({ art: "parabel", a: 1, b: 0, c: 0 }, "hyperbel"), /Quadrat/);
  assert.match(g.artTipp({ art: "wurzel", a: 1, u: 0, v: 0 }, "parabel"), /halbe, liegende Parabel/);
  assert.equal(new Set(g.GRUENDE.map((x) => x.art)).size, 4);
});

test("Zeichnen in der App: das Koordinatensystem allein, der richtige Graph passt, ein falscher nicht", async () => {
  const z = await import("./zeichnen");
  const angabe = z.zeichnenVon({ art: "hyperbel", a: 4, c: 0 }, [-4, -2, -1, 1, 2, 4])!;
  const v = z.systemVorlage(angabe);
  assert.ok(v.breite > 400 && v.breite < 1000 && v.hoehe > 400);
  assert.ok(!v.teile.some((t) => t.art === "text" && /Art der Funktion|Begründung/.test(t.text)), "keine Schreibzeilen");
  // die richtige Kurve als Striche (in Einheiten der Vorlage)
  const s = v.system;
  const striche = z.kurvenZuege(angabe).map((zug) => zug.filter((_, i) => i % 3 === 0).flatMap(([x, y]) => [s.links + (x - s.x[0]) * s.einheit, s.oben + (s.y[1] - y) * s.einheit]));
  assert.equal(z.pruefeGraph(angabe, striche, v).urteil, "passt");
  assert.equal(z.pruefeGraph(angabe, striche.slice(0, 1), v).urteil, "falsch", "nur ein Ast");
  assert.equal(z.pruefeGraph(angabe, [], v).urteil, "fehlt");
  // eine Parabel nur zu einem Drittel gezeichnet: richtig, aber nicht fertig
  const parabel = z.zeichnenVon({ art: "parabel", a: 1, b: 0, c: -4 }, [-3, -2, -1, 0, 1, 2, 3])!;
  const vp = z.systemVorlage(parabel);
  const [zug] = z.kurvenZuege(parabel);
  const drittel = zug.slice(0, Math.floor(zug.length / 3)).flatMap(([x, y]) => [vp.system.links + (x - vp.system.x[0]) * 50, vp.system.oben + (vp.system.y[1] - y) * 50]);
  const halb = z.pruefeGraph(parabel, [drittel], vp);
  assert.equal(halb.urteil, "falsch");
  assert.match(halb.grund, /noch nicht fertig/);
});

test("Schüler-App: wer es sieht, Runde starten und beenden zählt im Lernstand und in der Einheit", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const ls = await import("./lernspiele");
  const teacher = repo.listTeachers()[0];
  const neu = (name: string, grade: number, subjects: string[]) =>
    repo.getStudent(repo.createStudent({ name, grade, klasse: grade - 4, teacher_id: teacher.id, school: "", school_type: "AHS", subjects, current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" }))!;
  const heute = "2026-12-12";
  const yan = neu("Yan Kurvenau", 9, ["Mathematik"]);
  assert.deepEqual(ls.graphenWahl(yan, heute), { start: true });
  assert.equal(ls.graphenWahl(neu("Ida Zahlenweg", 6, ["Mathematik"]), heute), null, "Unterstufe: nein");
  assert.equal(ls.graphenWahl(neu("Ole Satzbau", 10, ["Deutsch"]), heute), null, "ohne Mathematik: nein");

  const r = ls.starteRunde(yan, "graphen", { graphen: { wahl: "alle", stufe: 2 }, rng: zufall(3) });
  assert.equal(r.karten.length, 5);
  assert.ok(r.karten.every((k) => k.graph));
  const e = ls.beendeRunde(
    yan.id,
    r.rundeId,
    r.karten.map((k, i) => ({ key: k.key, wahl: i < 3 ? "ok" : "mit Hilfe" })),
  );
  assert.equal(e?.richtig, 3);
  assert.deepEqual(ls.graphenStand(yan.id), { gezeichnet: 5, richtig: 3, runden: 1 });
  assert.ok(
    ls.spielBelege(yan.id).some((b) => b.skillId === "mathe.os.funktionen.zeichnen"),
    "zählt im Lernstand der Fähigkeit",
  );
  // nach zehn ganz richtigen nicht mehr auf dem Start, aber weiter unter Spiele
  for (let i = 0; i < 3; i++) {
    const n = ls.starteRunde(yan, "graphen", { graphen: { wahl: "parabel", stufe: 1 }, rng: zufall(10 + i) });
    ls.beendeRunde(yan.id, n.rundeId, n.karten.map((k) => ({ key: k.key, wahl: "ok" })));
  }
  assert.deepEqual(ls.graphenWahl(yan, heute), { start: false });
});
