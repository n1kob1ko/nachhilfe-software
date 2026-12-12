import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { strichPfad } from "./heft-bild";

describe("Heft-Striche als SVG für den Bildschirm der Lehrkraft", () => {
  it("ein Strich wird ein Pfad mit allen Punkten", () => {
    assert.equal(strichPfad([10, 20, 30.26, 40, 50, 60.04]), "M10 20L30.3 40L50 60");
  });

  it("ein einzelner Punkt ist kein Pfad", () => {
    assert.equal(strichPfad([10, 20]), "");
  });

  it("kaputte Striche zeichnen nichts und brechen nichts", () => {
    assert.equal(strichPfad([10, Number.NaN, 30, 40]), "");
    assert.equal(strichPfad([]), "");
  });
});
