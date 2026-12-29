/**
 * Lukas' Schularbeit vom 28.12.2026 (niko: „korrigiert … aber nicht bei allen Übungen“): ein echtes Schulblatt mit Deckblatt
 * (Punktetabelle, Notenschlüssel), Nummern „1.)“, „3.) a)“ und Punkten als Kästchen „/ 3“. Vorher wurden daraus 3 Aufgaben
 * (die Tabelle, 4a, 4b), jetzt jede Teilaufgabe mit ihren Punkten.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { LOESUNGEN, SCHULARBEIT } from "./pdf-heft-lukas.fixture";
import { liesLoesungMitNummern, liesPunkteSchluessel, liesTextMitNummern, nachNummer, nummerText, punkteAusZeile, zeilenAusLesung } from "./probe-extern-regeln";

test("Lukas' Schularbeit: every part with its points, the cover table and the title are no tasks", () => {
  const a = liesTextMitNummern(SCHULARBEIT);
  const v = zeilenAusLesung(a, null);
  const zeilen = nachNummer(v.zeilen);
  assert.deepEqual(
    zeilen.map((z) => `${nummerText(z)}:${z.punkte}`),
    ["1:3", "2:1", "3a:4", "3b:2", "4a:1", "4b:1", "5a:2", "5b:1", "6:2", "7:4", "8a:1", "8b:2"],
  );
  assert.equal(zeilen.reduce((s, z) => s + (z.punkte ?? 0), 0), 24, "the points add up to the cover page's 24");
  assert.match(zeilen[0].text, /^Vereinfache den Term/);
  assert.ok(!zeilen.some((z) => /Hebe so viel/.test(z.text) && z.aufgabe !== "2"), "no task swallows the next one");
  assert.ok(zeilen.every((z) => !z.unsicher));
  assert.deepEqual([...(a.tabelle ?? new Map())], [[1, 3], [2, 1], [3, 6], [4, 2], [5, 3], [6, 2], [7, 4], [8, 3]]);
});

test("the solutions page maps to every part by its number", () => {
  const a = liesTextMitNummern(SCHULARBEIT);
  const bekannt = new Set(a.aufgaben.map((x) => Number(x.nr)));
  const l = liesLoesungMitNummern(LOESUNGEN, bekannt);
  const v = zeilenAusLesung(a, l);
  const z = nachNummer(v.zeilen);
  assert.equal(z.filter((x) => x.loesung).length, 12, "each part has its own solution");
  assert.match(z.find((x) => nummerText(x) === "4b")!.loesung, /0; −10/);
  assert.doesNotMatch(z.find((x) => nummerText(x) === "4b")!.loesung, /Kinderkarte/, "the next task's solution is not glued on");
});

test("points as boxes „/ 3“ only after a label, a sentence end or alone; a fraction stays text", () => {
  assert.deepEqual(punkteAusZeile("Ergebnis: / 3"), { text: "Ergebnis:", punkte: 3 });
  assert.deepEqual(punkteAusZeile("/ 2"), { text: "", punkte: 2 });
  assert.deepEqual(punkteAusZeile("b) Mache die Probe. / 2"), { text: "b) Mache die Probe.", punkte: 2 });
  assert.equal(punkteAusZeile("Berechne x / 2").punkte, null);
  assert.equal(punkteAusZeile("Kürze 3/4").punkte, null);
});

test("the grade key in points from the cover page", () => {
  assert.deepEqual(liesPunkteSchluessel(SCHULARBEIT), [22, 19, 16, 12]);
  assert.deepEqual(liesPunkteSchluessel(["Sehr gut 24–22, Gut 21–19, Befriedigend 18–16, Genügend 15–12, Nicht genügend 11–0"]), [22, 19, 16, 12]);
  assert.equal(liesPunkteSchluessel(["Gut gemacht!"]), null);
});

test("older sheets still read the same: „1.“ and „2)“ numbers, a title line „1. Klasse“ before the first task is kept as before", () => {
  const a = liesTextMitNummern(["Mathe-Test", "1. Rechne 3 + 4.", "2) Rechne 5 · 6. (2 P)", "3. a) Kürze 6/8.", "b) Kürze 4/8."]);
  assert.deepEqual(a.aufgaben.map((x) => `${x.nr}:${x.teile.map((t) => t.teil + (t.punkte ?? "")).join(",")}`), ["1:", "2:2", "3:a,b"]);
});
