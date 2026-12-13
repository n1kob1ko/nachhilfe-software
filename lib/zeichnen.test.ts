import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Difficulty } from "./curriculum";
import { generateBuiltIn, generateForSlot, hasBuiltInGenerator } from "./generators";
import { checkAnswer } from "./tasks";
import {
  aufgabeAus,
  fWert,
  heftAngabe,
  KURVE,
  kurvenZuege,
  leseZeichnen,
  loesungText,
  pruefeGraph,
  termText,
  vorlage,
  vorlageSvg,
  ZEICHNEN_SKILL,
  zeichnenAufgabe,
  zeichnenDer,
  zeichnenVon,
  type Funktion,
  type Zeichnen,
} from "./zeichnen";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PARABEL = zeichnenVon({ art: "parabel", a: 1, b: 0, c: -4 }, [-3, -2, -1, 0, 1, 2, 3])!;
const HYPERBEL = zeichnenVon({ art: "hyperbel", a: 4, c: 0 }, [-4, -2, -1, 1, 2, 4])!;
const GERADE = zeichnenVon({ art: "gerade", k: 2, d: -1 }, [-3, -2, -1, 0, 1, 2, 3])!;
/** f(x) = (x − 2)² + 3 wie im Schulheft, und f(x) = √(x − 2) − 1 */
const SCHEITEL = zeichnenVon({ art: "parabel", a: 1, b: -4, c: 7, scheitel: true }, [0, 1, 2, 3, 4])!;
const WURZEL = zeichnenVon({ art: "wurzel", a: 1, u: 2, v: -1 }, [2, 3, 6, 11])!;

/** Eine Funktion so gezeichnet, wie ein Stift es tut: als Striche in Heft-Einheiten, mit etwas Zittern. */
function gezeichnet(z: Zeichnen, f: Funktion = z.f, o: { zittern?: number; nurZug?: number; schritt?: number } = {}): number[][] {
  const s = vorlage(z).system;
  const rng = mulberry32(7);
  const zuege = kurvenZuege({ ...z, f });
  return zuege
    .filter((_, i) => o.nurZug === undefined || i === o.nurZug)
    .map((zug) =>
      zug
        .filter((_, i) => i % (o.schritt ?? 4) === 0)
        .flatMap(([x, y]) => [s.links + (x - s.x[0]) * s.einheit + (rng() - 0.5) * (o.zittern ?? 8), s.oben + (s.y[1] - y) * s.einheit + (rng() - 0.5) * (o.zittern ?? 8)]),
    );
}

/** Nur die Punkte der Tabelle als kleine Kreuze. */
function kreuze(z: Zeichnen): number[][] {
  const s = vorlage(z).system;
  return z.xs.flatMap((x) => {
    const y = fWert(z.f, x);
    if (y === null) return [];
    const px = s.links + (x - s.x[0]) * s.einheit;
    const py = s.oben + (s.y[1] - y) * s.einheit;
    return [
      [px - 8, py - 8, px, py, px + 8, py + 8],
      [px - 8, py + 8, px, py, px + 8, py - 8],
    ];
  });
}

describe("Funktion zeichnen: Term und Werte", () => {
  it("der Term steht da wie im Heft", () => {
    assert.equal(termText({ art: "parabel", a: 1, b: 0, c: -4 }), "x² − 4");
    assert.equal(termText({ art: "parabel", a: -1, b: 2, c: 3 }), "−x² + 2x + 3");
    assert.equal(termText({ art: "parabel", a: 0.5, b: 0, c: 0 }), "0,5x²");
    assert.equal(termText({ art: "hyperbel", a: 4, c: 0 }), "4/x");
    assert.equal(termText({ art: "hyperbel", a: -6, c: 1 }), "−6/x + 1");
    assert.equal(termText({ art: "gerade", k: 2, d: -1 }), "2x − 1");
    assert.equal(termText({ art: "gerade", k: -1, d: 0 }), "−x");
    assert.equal(termText(SCHEITEL.f), "(x − 2)² + 3");
    assert.equal(termText({ art: "parabel", a: -1, b: -4, c: 1, scheitel: true }), "−(x + 2)² + 5");
    assert.equal(termText({ art: "parabel", a: 0.5, b: 2, c: -2, scheitel: true }), "0,5 · (x + 2)² − 4");
    assert.equal(termText(WURZEL.f), "√(x − 2) − 1");
    assert.equal(termText({ art: "wurzel", a: 2, u: 0, v: 0 }), "2 · √(x)");
  });

  it("die Hyperbel hat bei 0 keinen Wert", () => {
    assert.equal(fWert(HYPERBEL.f, 0), null);
    assert.equal(fWert(HYPERBEL.f, -2), -2);
    assert.equal(fWert(PARABEL.f, -3), 5);
    assert.equal(fWert(WURZEL.f, 1), null, "unter der Wurzel nichts Negatives");
    assert.equal(fWert(WURZEL.f, 6), 1);
  });

  it("Scheitelform und Wurzelfunktion: die Lösung nennt Scheitel, allgemeine Form, Anfangspunkt und Nullstelle", () => {
    assert.match(loesungText(SCHEITEL), /Scheitel: S = \(2 \| 3\)/);
    assert.match(loesungText(SCHEITEL), /Allgemeine Form: f\(x\) = x² − 4x \+ 7/);
    assert.match(heftAngabe(SCHEITEL), /d\) Lies den Scheitel S aus der Scheitelform ab/);
    assert.match(heftAngabe(SCHEITEL), /e\) Rechne die Scheitelform in die allgemeine Form/);
    assert.match(heftAngabe(PARABEL), /d\) Berechne den Scheitel/);
    assert.match(loesungText(WURZEL), /Anfangspunkt: \(2 \| −1\)/);
    assert.match(loesungText(WURZEL), /Nullstelle: x = 3/);
  });

  it("nur eine saubere Angabe wird gelesen", () => {
    assert.deepEqual(leseZeichnen(JSON.parse(JSON.stringify(PARABEL))), PARABEL);
    assert.equal(leseZeichnen({ ...PARABEL, f: { art: "parabel", a: 0, b: 0, c: 1 } }), null);
    assert.equal(leseZeichnen({ ...PARABEL, xs: [3, 2, 1] }), null);
    assert.equal(leseZeichnen({ ...PARABEL, x: [-40, 40] }), null);
    assert.equal(leseZeichnen({ ...PARABEL, f: { art: "kreis" } }), null);
    assert.equal(leseZeichnen(null), null);
  });

  it("Angabe und Lösung nennen Tabelle, Kurve und Begründung", () => {
    assert.match(heftAngabe(PARABEL), /f\(x\) = x² − 4/);
    assert.match(heftAngabe(PARABEL), /Wertetabelle/);
    assert.match(loesungText(PARABEL), /f\(−3\) = 5/);
    assert.match(loesungText(PARABEL), /Parabel/);
    assert.match(loesungText(PARABEL), /S\(0 \| −4\)/);
    assert.match(loesungText(HYPERBEL), /Hyperbel/);
    assert.match(loesungText(HYPERBEL), /Nenner/);
    // nichts von der Lösung in der Angabe
    assert.doesNotMatch(heftAngabe(HYPERBEL).replace("Gerade, Parabel, Hyperbel oder Wurzelfunktion?", ""), /Hyperbel|Nenner/);
  });
});

describe("Funktion zeichnen: Vorlage im Heft", () => {
  it("die Vorlage liegt auf dem Kästchenraster und verrät nichts", () => {
    for (const z of [PARABEL, HYPERBEL, GERADE, SCHEITEL, WURZEL]) {
      const v = vorlage(z);
      assert.equal(v.hoehe % 25, 0);
      assert.ok(v.hoehe >= 600 && v.hoehe <= 1300, `Höhe ${v.hoehe}`);
      assert.equal(v.system.einheit, 50);
      for (const t of v.teile) {
        if (t.art === "linie") assert.ok(t.x1 >= 0 && t.x2 <= 1000 && t.y1 >= 0 && t.y2 <= v.hoehe, JSON.stringify(t));
        if (t.art === "text") assert.ok(t.x >= 0 && t.x <= 1000 && t.y <= v.hoehe);
      }
      const svg = vorlageSvg(v);
      assert.doesNotMatch(svg, /Parabel|Hyperbel|Gerade\b/);
      // die x-Werte der Tabelle stehen da, die y-Werte nicht als eigene Zellen
      assert.match(svg, />f\(x\)</);
      assert.match(svg, />Begründung:</);
    }
  });
});

describe("Funktion zeichnen: der Graph wird nachgemessen", () => {
  it("die richtige Kurve mit zittriger Hand passt", () => {
    for (const z of [PARABEL, HYPERBEL, GERADE, SCHEITEL, WURZEL]) {
      const g = pruefeGraph(z, gezeichnet(z));
      assert.equal(g.urteil, "passt", `${KURVE[z.f.art]}: ${JSON.stringify(g)}`);
      assert.equal(g.punkte, g.punkteVon);
    }
  });

  it("ein schneller Strich mit wenigen Punkten passt auch", () => {
    assert.equal(pruefeGraph(GERADE, gezeichnet(GERADE, GERADE.f, { schritt: 150, zittern: 0 })).urteil, "passt");
    assert.equal(pruefeGraph(PARABEL, gezeichnet(PARABEL, PARABEL.f, { schritt: 40 })).urteil, "passt");
  });

  it("Schrift in der Tabelle und in den Antwortzeilen stört nicht", () => {
    const schrift = [
      [150, 120, 180, 150, 160, 160],
      [60, 1000, 300, 1010, 500, 990],
    ];
    assert.equal(pruefeGraph(PARABEL, [...schrift, ...gezeichnet(PARABEL)]).urteil, "passt");
    assert.equal(pruefeGraph(PARABEL, schrift).urteil, "fehlt");
  });

  it("nichts gezeichnet: fehlt", () => {
    const g = pruefeGraph(PARABEL, []);
    assert.equal(g.urteil, "fehlt");
    assert.match(g.grund, /kein Graph/);
  });

  it("eine andere Kurve passt nicht", () => {
    // die Parabel nach unten statt nach oben, eine Gerade statt der Parabel, die Hyperbel mit falschem Vorzeichen
    assert.equal(pruefeGraph(PARABEL, gezeichnet(PARABEL, { art: "parabel", a: -1, b: 0, c: 4 })).urteil, "falsch");
    assert.equal(pruefeGraph(PARABEL, gezeichnet(PARABEL, { art: "gerade", k: 1, d: 0 })).urteil, "falsch");
    assert.equal(pruefeGraph(HYPERBEL, gezeichnet(HYPERBEL, { art: "hyperbel", a: -4, c: 0 })).urteil, "falsch");
    assert.equal(pruefeGraph(HYPERBEL, gezeichnet(HYPERBEL, { art: "parabel", a: 1, b: 0, c: 0 })).urteil, "falsch");
    // die Parabel um 2 zu hoch
    assert.equal(pruefeGraph(PARABEL, gezeichnet(PARABEL, { art: "parabel", a: 1, b: 0, c: -2 })).urteil, "falsch");
    // Scheitel falsch abgelesen: (x − 2)² + 3 bei x = −2 gezeichnet
    assert.equal(pruefeGraph(SCHEITEL, gezeichnet(SCHEITEL, { art: "parabel", a: 1, b: 4, c: 7 })).urteil, "falsch");
    // die Wurzelfunktion als ganze Parabel gezeichnet
    assert.equal(pruefeGraph(WURZEL, gezeichnet(WURZEL, { art: "parabel", a: 1, b: -4, c: 3 })).urteil, "falsch");
  });

  it("nur ein Ast der Hyperbel: der Grund sagt es", () => {
    const g = pruefeGraph(HYPERBEL, gezeichnet(HYPERBEL, HYPERBEL.f, { nurZug: 1 }));
    assert.equal(g.urteil, "falsch");
    assert.match(g.grund, /zwei Äste/);
  });

  it("Kreuze an den Punkten zählen nicht als Ast: nur ein Ast mit allen Kreuzen bleibt ein Ast", () => {
    const g = pruefeGraph(HYPERBEL, [...kreuze(HYPERBEL), ...gezeichnet(HYPERBEL, HYPERBEL.f, { nurZug: 1 })]);
    assert.equal(g.urteil, "falsch");
    assert.match(g.grund, /zwei Äste/);
    assert.equal(pruefeGraph(PARABEL, [...kreuze(PARABEL), ...gezeichnet(PARABEL)]).urteil, "passt");
  });

  it("nur die Punkte, nicht verbunden: der Grund sagt es", () => {
    const g = pruefeGraph(PARABEL, kreuze(PARABEL));
    assert.equal(g.urteil, "falsch");
    assert.equal(g.punkte, g.punkteVon);
    assert.match(g.grund, /nicht zum Graphen verbunden/);
  });

  it("die Punkte mit dem Lineal verbunden zählt noch als gezeichnet", () => {
    const s = vorlage(PARABEL).system;
    const eckig = [PARABEL.xs.flatMap((x) => [s.links + (x - s.x[0]) * s.einheit, s.oben + (s.y[1] - fWert(PARABEL.f, x)!) * s.einheit])];
    assert.equal(pruefeGraph(PARABEL, eckig).urteil, "passt");
  });
});

describe("Funktion zeichnen: Aufgaben ohne KI", () => {
  const stufen: Difficulty[] = ["sehr leicht", "leicht", "mittel", "schwer"];

  it("jede Aufgabe passt ins Heft und ist als Lückentext richtig lösbar", () => {
    for (const d of stufen)
      for (let s = 1; s <= 60; s++) {
        const t = zeichnenAufgabe(ZEICHNEN_SKILL, d, mulberry32(s * 31 + d.length));
        const z = zeichnenDer(t);
        assert.ok(z, `${d} ${s}: ${t.prompt}`);
        assert.equal(t.type, "cloze");
        const luecken = (t.prompt.match(/___/g) ?? []).length;
        assert.equal(luecken, t.answer.blanks!.length);
        const richtig = t.answer.blanks!.map((b) => b[0]);
        assert.equal(checkAnswer(t, JSON.stringify(richtig)).correct, true, t.prompt);
        // mit dem Minus der Tastatur und Punkt statt Beistrich getippt
        assert.equal(checkAnswer(t, JSON.stringify(richtig.map((x) => x.replace("−", "-").replace(",", ".")))).correct, true, t.prompt);
        // die falsche Kurve ist falsch und bekommt ihr Etikett
        const name = z!.xs.filter((x) => fWert(z!.f, x) !== null).length;
        const falsch = richtig.map((w, k) => (k === name ? (z!.f.art === "parabel" ? "Hyperbel" : "Parabel") : w));
        const r = checkAnswer(t, JSON.stringify(falsch));
        assert.equal(r.correct, false);
        assert.ok(r.errorLabel, `kein Fehler-Etikett: ${t.prompt}`);
        // alle Tabellenwerte liegen im Ausschnitt
        for (const x of z!.xs) {
          const y = fWert(z!.f, x);
          if (y !== null) assert.ok(y >= z!.y[0] && y <= z!.y[1], `${termText(z!.f)}: f(${x}) = ${y} außerhalb`);
        }
        assert.ok(vorlage(z!).hoehe <= 1300);
      }
  });

  it("alle vier Arten kommen vor, die Parabel auch in Scheitelform", () => {
    const gesehen = new Set<string>();
    for (let k = 1; k <= 200; k++) {
      const t = zeichnenAufgabe(ZEICHNEN_SKILL, "mittel", mulberry32(k));
      const f = zeichnenDer(t)!.f;
      gesehen.add(f.art === "parabel" && f.scheitel ? "scheitel" : f.art);
    }
    assert.deepEqual([...gesehen].sort(), ["gerade", "hyperbel", "parabel", "scheitel", "wurzel"]);
  });

  it("Scheitelform: S und die allgemeine Form im Lückentext, der Vorzeichenfehler bekommt sein Etikett", () => {
    const t = aufgabeAus(ZEICHNEN_SKILL, "mittel", SCHEITEL);
    assert.match(t.prompt, /Scheitel: S = \(___ \| ___\)/);
    assert.match(t.prompt, /Allgemeine Form: f\(x\) = ___x² \+ ___x \+ ___/);
    const richtig = t.answer.blanks!.map((b) => b[0]);
    assert.deepEqual(richtig.slice(-5), ["2", "3", "1", "−4", "7"]);
    // die 1 vor x² darf fehlen
    assert.equal(checkAnswer(t, JSON.stringify([...richtig.slice(0, -3), "", "-4", "7"])).correct, true);
    const r = checkAnswer(t, JSON.stringify(richtig.map((w, k) => (k === richtig.length - 5 ? "−2" : w))));
    assert.equal(r.correct, false);
    assert.match(r.errorLabel ?? "", /Vorzeichen in der Scheitelform/);
  });

  it("Wurzelfunktion: Anfangspunkt und Nullstelle im Lückentext", () => {
    const t = aufgabeAus(ZEICHNEN_SKILL, "mittel", WURZEL);
    assert.match(t.prompt, /f\(x\) = √\(x − 2\) − 1/);
    assert.deepEqual(t.answer.blanks!.map((b) => b[0]), ["−1", "0", "1", "2", "Wurzelfunktion", "2", "−1", "3"]);
    assert.equal(checkAnswer(t, JSON.stringify(["-1", "0", "1", "2", "halbe Parabel", "2", "-1", "3"])).correct, true);
  });

  it("(−3)² als −9 gerechnet bekommt sein Etikett", () => {
    const t = aufgabeAus(ZEICHNEN_SKILL, "leicht", PARABEL);
    const richtig = t.answer.blanks!.map((b) => b[0]);
    const r = checkAnswer(t, JSON.stringify(["−13", ...richtig.slice(1)]));
    assert.equal(r.correct, false);
    assert.match(r.errorLabel ?? "", /Quadrat einer negativen Zahl/);
  });

  it("wer den Term in der Angabe ändert, bekommt keine Vorlage zu einer anderen Funktion", () => {
    const t = aufgabeAus(ZEICHNEN_SKILL, "leicht", PARABEL);
    assert.ok(zeichnenDer(t));
    assert.equal(zeichnenDer({ ...t, prompt: t.prompt.replace("x² − 4", "x² − 5") }), null);
  });

  it("die Fähigkeit hat einen Generator; ein Blatt wechselt die Kurven ab und wiederholt keine Funktion", () => {
    assert.equal(hasBuiltInGenerator(ZEICHNEN_SKILL), true);
    const blatt = generateBuiltIn({ subject: "Mathematik", skills: [{ id: ZEICHNEN_SKILL, name: "Funktionen zeichnen" }], difficulty: "leicht", taskType: "mixed", count: 4, seed: 5 } as Parameters<typeof generateBuiltIn>[0]);
    assert.equal(blatt.length, 4);
    const arten = blatt.map((t) => zeichnenDer(t)!.f.art);
    assert.deepEqual(arten, ["parabel", "hyperbel", "parabel", "wurzel"]);
    assert.equal(new Set(blatt.map((t) => t.prompt)).size, 4);
    for (const t of blatt) assert.equal(t.skillId, ZEICHNEN_SKILL);
    // auch im Builder, für jeden Aufgabentyp
    const slot = generateForSlot({ skillId: ZEICHNEN_SKILL, skillName: "Funktionen zeichnen", subject: "Mathematik", difficulty: "mittel", category: "rechnung" } as Parameters<typeof generateForSlot>[0], mulberry32(3), 1);
    assert.equal(zeichnenDer(slot)!.f.art, "hyperbel");
  });
});
