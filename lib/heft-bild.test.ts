import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bildHoehe, bildPfad, bildPunkte, strichPfad } from "./heft-bild";

describe("Heft als Bild für die Lehrkraft", () => {
  it("ein Strich wird ein Pfad mit allen Punkten", () => {
    assert.equal(strichPfad([10, 20, 30.26, 40, 50, 60.04]), "M10 20L30.3 40L50 60");
  });

  it("ein einzelner Punkt ist kein Pfad, sondern ein Punkt", () => {
    assert.equal(strichPfad([10, 20]), "");
    assert.deepEqual(bildPunkte([[10, 20], [1, 2, 3, 4]]), [{ x: 10, y: 20 }]);
  });

  it("kaputte Striche zeichnen nichts und brechen nichts", () => {
    assert.equal(strichPfad([10, Number.NaN, 30, 40]), "");
    assert.equal(strichPfad([]), "");
    assert.equal(bildPfad([[], [1, 2, 3, 4], [5, Number.NaN, 1, 1]]), "M1 2L3 4");
    assert.deepEqual(bildPunkte([[Number.NaN, 2]]), []);
  });

  it("mehrere Striche stehen in einem Pfad hintereinander", () => {
    assert.equal(bildPfad([[0, 0, 5, 5], [9, 9], [10, 10, 20, 20]]), "M0 0L5 5M10 10L20 20");
  });

  it("das Bild ist so hoch wie das Geschriebene, mit etwas Rand", () => {
    assert.equal(bildHoehe([[10, 100, 20, 180]], 400), 210);
  });

  it("das Bild ist nie höher als das Feld und nie niedriger als eine Zeile", () => {
    assert.equal(bildHoehe([[10, 395, 20, 399]], 400), 400);
    assert.equal(bildHoehe([[10, 5, 20, 8]], 400), 90);
    assert.equal(bildHoehe([], 400), 90);
    assert.equal(bildHoehe([[10, 50]], 40), 90);
  });
});
