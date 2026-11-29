/**
 * Physik-Labor (lib/physik.ts): Stationen und Aufträge vollständig, Rechnen (v = s : t, km/h, F · t = m · v), Eingaben
 * mit Einheiten, Kraftpfeile, Sterne je Station, und am Server wer es sieht und wie eine Station gespeichert wird.
 * Namen erfunden.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  BUCH_BILDER,
  dreieckAufgabe,
  GLEICH,
  KRAFTARTEN,
  kmhZuMs,
  MAGNET_DINGE,
  msZuKmh,
  pfeilPasst,
  PFEIL_ZIELE,
  phKey,
  phStand,
  SPAETER,
  STATION_IDS,
  STATIONEN,
  schlittenZiel,
  stationsKarten,
  tempoZiel,
  vonKey,
  zahlStimmt,
  zahlText,
  zahlVon,
  zusatzV,
} from "./physik";

process.env.DATABASE_PATH = ":memory:";

test("Stationen: neun, jede mit Aufträgen und Lernzettel, Schlüssel eindeutig", () => {
  assert.equal(STATIONEN.length, 9);
  assert.deepEqual(
    STATIONEN.map((s) => s.id),
    [...STATION_IDS],
  );
  const keys = STATIONEN.flatMap((s) => s.missionen.map((m) => phKey(s.id, m.id)));
  assert.equal(new Set(keys).size, keys.length);
  for (const s of STATIONEN) {
    assert.ok(s.missionen.length >= 4 && s.missionen.length <= 8, s.id);
    assert.ok(s.zettel.length >= 2, s.id);
    for (const m of s.missionen) {
      assert.ok(m.auftrag.length > 10 && m.merke.length > 10, `${s.id}:${m.id}`);
      assert.deepEqual(vonKey(phKey(s.id, m.id)), { station: s.id, mission: m.id });
    }
  }
  assert.equal(vonKey("ph:zug:gibtsnicht"), null);
  assert.equal(vonKey("oe:1:l-t"), null);
  const k = stationsKarten("bus");
  assert.equal(k.length, 5);
  assert.ok(k.every((x) => x.richtig === GLEICH && x.regel.length > 0));
});

test("Stoff richtig: Heftfehler sind korrigiert", () => {
  // 2500 m in 300 s sind 30 km/h, nicht 29,88
  assert.equal(Math.round(msZuKmh(2500 / 300) * 1000) / 1000, 30);
  const tempo = STATIONEN.find((s) => s.id === "tempo")!;
  assert.ok(tempo.zettel.some((z) => z.includes("30 km/h")));
  assert.ok(!tempo.zettel.some((z) => z.includes("29,88")));
  // Magnete ziehen nur Eisen, Nickel, Kobalt (Stahl) an
  for (const d of MAGNET_DINGE) assert.equal(d.zieht, ["Eisen", "Stahl", "Nickel", "Kobalt"].includes(d.stoff), d.id);
  assert.ok(MAGNET_DINGE.some((d) => !d.zieht && ["Aluminium", "Kupfer", "Gold"].includes(d.stoff)));
  // Buch S. 51: jede Kraftart genau einmal
  assert.deepEqual(new Set(BUCH_BILDER.map((b) => b.kraft)).size, KRAFTARTEN.length);
});

test("Rechnen: km/h, Zusatzgeschwindigkeit, Aufgaben mit glatten Zahlen", () => {
  assert.equal(kmhZuMs(36), 10);
  assert.equal(msZuKmh(10), 36);
  assert.equal(zusatzV(60, 3, 30), 6);
  assert.equal(zusatzV(60, 1, 30), 2, "Beschleunigung 2 m/s pro Sekunde");
  for (let i = 0; i < 40; i++) {
    const r = () => (i * 0.137) % 1;
    const z = tempoZiel(r);
    assert.equal((z.v * 2) % 1, 0, "Regler in 0,5er-Schritten");
    assert.ok(z.v >= 0.5 && z.v <= 20);
    const s = schlittenZiel(r);
    assert.equal(zusatzV(s.f, s.t, s.m), s.v);
    assert.equal(s.f % 10, 0);
    assert.ok(s.f >= 10 && s.f <= 120 && [20, 30, 40, 50, 60, 80].includes(s.m) && s.t >= 1 && s.t <= 6);
    for (const was of ["weg", "zeit", "tempo"] as const) {
      const a = dreieckAufgabe(was, r);
      assert.equal(a.s, a.v * a.t);
      assert.ok(Number.isInteger(a.richtig));
    }
  }
});

test("Eingaben: Komma, Punkt, Einheiten, Tausender", () => {
  assert.equal(zahlVon("8,33"), 8.33);
  assert.equal(zahlVon("8.33 m/s"), 8.33);
  assert.equal(zahlVon("30km/h"), 30);
  assert.equal(zahlVon("60 N"), 60);
  assert.equal(zahlVon("1 000 m"), 1000);
  assert.equal(zahlVon("1.000"), 1000);
  assert.equal(zahlVon("zehn"), null);
  assert.ok(zahlStimmt("8,33", 2500 / 300, 0.04));
  assert.ok(zahlStimmt("8,3", 2500 / 300, 0.04));
  assert.ok(!zahlStimmt("29,88", 30, 0.05), "gerundet gerechnet zählt nicht");
  assert.ok(zahlStimmt("12,5", 12.5));
  assert.equal(zahlText(12.5), "12,5");
  assert.equal(zahlText(2500 / 300), "8,33");
});

test("Kraftpfeil: Länge und Richtung", () => {
  const kiste = PFEIL_ZIELE.kiste;
  assert.ok(pfeilPasst(kiste, 3, 0).ok);
  assert.ok(pfeilPasst(kiste, 3.3, 0.2).ok);
  assert.deepEqual(pfeilPasst(kiste, 2, 0), { ok: false, laenge: false, richtung: true });
  assert.deepEqual(pfeilPasst(kiste, -3, 0), { ok: false, laenge: true, richtung: false });
  assert.ok(pfeilPasst(PFEIL_ZIELE.apfel, 0, -4).ok, "2 N bei 0,5 N je Kästchen nach unten");
  const d = 4 / Math.SQRT2;
  assert.ok(pfeilPasst(PFEIL_ZIELE.schlitten, d, d).ok, "40 N schräg");
  assert.ok(!pfeilPasst(PFEIL_ZIELE.schlitten, 4, 0).ok);
});

test("Sterne je Station", () => {
  const alle = (station: string, wahl: (i: number) => string) => ({
    antworten: STATIONEN.find((s) => s.id === station)!.missionen.map((m, i) => ({ key: phKey(station, m.id), wahl: wahl(i) })),
  });
  assert.deepEqual(phStand([alle("zug", () => GLEICH)]).sterne, { zug: 3 });
  assert.deepEqual(phStand([alle("zug", (i) => (i === 0 ? SPAETER : GLEICH))]).sterne, { zug: 2 });
  assert.deepEqual(phStand([alle("zug", () => SPAETER)]).sterne, { zug: 1 });
  const halb = alle("auto", (i) => (i < 2 ? GLEICH : ""));
  const st = phStand([halb]);
  assert.deepEqual(st.sterne, {}, "nicht fertig: keine Sterne");
  assert.equal(st.geschafft.length, 2);
  assert.deepEqual(phStand([alle("zug", () => SPAETER), alle("zug", () => GLEICH)]).sterne, { zug: 3 }, "die besten zählen");
});

test("Server: wer es sieht, Station starten und speichern", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const sp = await import("./lernspiele");
  const teacher = repo.listTeachers()[0];
  const neu = (name: string, grade: number, subjects: string[]) =>
    repo.getStudent(
      repo.createStudent({ name, grade, klasse: grade - 4, teacher_id: teacher.id, school: "BG Wien", school_type: "AHS", subjects, current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" }),
    )!;
  const heute = "2026-11-29";
  const s = neu("Leo Test", 7, ["Mathematik"]);
  assert.deepEqual(sp.physikWahl(s, heute), {}, "3. Klasse: immer");
  assert.equal(sp.physikWahl(neu("Ida Test", 5, ["Physik"]), heute), null, "1. Klasse nicht");
  assert.equal(sp.physikWahl(neu("Ben Test", 8, ["Englisch"]), heute), null, "4. Klasse ohne Physik nicht");
  assert.deepEqual(sp.physikWahl(neu("Mia Test", 8, ["Physik"]), heute), {});
  repo.addTest({ student_id: s.id, date: "2026-12-03", subject: "Physik", kind: "Test", topic: "Bewegung und Kräfte", grade: null, points: null, max_points: null, notes: "", skill_ids: [], status: "geplant" });
  assert.deepEqual(sp.physikWahl(s, heute), { grund: "Test in 4 Tagen" });

  const r = sp.starteRunde(s, "physik", { heute, physik: { station: "zug" } });
  assert.equal(r.karten.length, 5);
  sp.beendeRunde(
    s.id,
    r.rundeId,
    r.karten.map((k, i) => ({ key: k.key, wahl: i === 1 ? SPAETER : GLEICH })),
  );
  const st = sp.physikStand(s.id);
  assert.deepEqual(st.sterne, { zug: 2 });
  assert.equal(st.geschafft.length, 5);
  assert.ok(!sp.spielVorschlaege(s, { heute }).some((v) => v.art === "physik"), "keine Kachel bei den Fächern");
});
