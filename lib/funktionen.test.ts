/**
 * „Funktionen verstehen“ (lib/funktionen.ts): jedes Kapitel ist in jeder Zufallsfassung lösbar (Antworten eindeutig,
 * Zielgeraden einstellbar und im Bild), die Fragen heißen immer gleich (sonst zählt der Server sie nicht), Schreibweise
 * wie im Heft, Tipps zur eigenen Geraden, und was als „verstanden“ gilt.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { baueKapitel, bildVon, fragenVon, fvKey, fvStand, geradenTipp, GLEICH, kapitelKarten, kapitelVon, rechnung, SPAETER, termText, THEMEN, trifft, vonFvKey, zaehlt, zahl, type Kapitel, type Rng, type Schritt, type Stand } from "./funktionen";

/** Zufall, der sich wiederholen lässt. */
function zufall(saat: number): Rng {
  let s = saat >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
const FASSUNGEN: Rng[] = [() => 0, () => 0.999999, () => 0.5, ...Array.from({ length: 60 }, (_, i) => zufall(i + 1))];
const alle = (f: (k: Kapitel, schritte: Schritt[], nr: number) => void) => THEMEN.forEach((t) => t.kapitel.forEach((k) => FASSUNGEN.forEach((rng, nr) => f(k, baueKapitel(k, rng), nr))));
const imRaster = (w: number, raster: number) => Math.abs(w / raster - Math.round(w / raster)) < 1e-9;

test("Themen und Kapitel: eindeutige Namen, Merksätze, fortlaufende Nummern", () => {
  for (const t of THEMEN) {
    assert.equal(new Set(t.kapitel.map((k) => k.id)).size, t.kapitel.length);
    t.kapitel.forEach((k, i) => {
      assert.equal(k.nr, i + 1, k.id);
      assert.ok(k.merke.length >= 2 && k.merke.length <= 4, `${k.id}: 2 bis 4 Merksätze`);
      assert.ok(k.titel.length <= 28, `${k.id}: Titel passt in eine Zeile`);
      assert.ok(kapitelVon(t.id, k.id));
    });
  }
  assert.equal(kapitelVon("linear", "gibtsnicht"), undefined);
  assert.equal(kapitelVon("gibtsnicht", "d"), undefined);
});

test("Die Fragen heißen in jeder Fassung gleich, und jedes Kapitel hat welche", () => {
  for (const t of THEMEN)
    for (const k of t.kapitel) {
      const fest = fragenVon(k);
      assert.ok(fest.length >= 2, `${k.id}: mindestens zwei „Verstanden?“-Fragen`);
      for (const rng of FASSUNGEN) {
        const schritte = baueKapitel(k, rng);
        assert.deepEqual(schritte.filter(zaehlt).map((s) => s.id), fest, k.id);
        assert.equal(new Set(schritte.map((s) => s.id)).size, schritte.length, `${k.id}: Schritte eindeutig`);
      }
      assert.deepEqual(
        kapitelKarten(t.id, k.id).map((c) => c.key),
        fest.map((f) => fvKey(t.id, k.id, f)),
      );
    }
  assert.deepEqual(kapitelKarten("linear", "gibtsnicht"), []);
});

test("Auswahlfragen: Antworten eindeutig, die richtige ist dabei, Tipps gehören zu falschen Antworten", () => {
  alle((k, schritte, nr) => {
    for (const s of schritte) {
      if (s.art !== "wahl") continue;
      const wo = `${k.id}/${s.id} (Fassung ${nr})`;
      assert.equal(new Set(s.optionen).size, s.optionen.length, `${wo}: doppelte Antwort in ${JSON.stringify(s.optionen)}`);
      assert.ok(s.optionen.length >= 2 && s.optionen.length <= 4, wo);
      assert.equal(s.optionen.filter((o) => o === s.richtig).length, 1, `${wo}: genau eine richtige`);
      for (const t of Object.keys(s.tipps ?? {})) {
        assert.ok(s.optionen.includes(t), `${wo}: Tipp für „${t}“, das es nicht gibt`);
        assert.notEqual(t, s.richtig, `${wo}: Tipp bei der richtigen Antwort`);
      }
      assert.ok(s.tipp.length > 10, wo);
    }
  });
});

test("Die richtige Antwort steht nicht immer an derselben Stelle", () => {
  for (const t of THEMEN)
    for (const k of t.kapitel) {
      const stellen = new Map<string, Set<number>>();
      for (const rng of FASSUNGEN) for (const s of baueKapitel(k, rng)) if (s.art === "wahl" && s.optionen.length > 2) stellen.set(s.id, (stellen.get(s.id) ?? new Set()).add(s.optionen.indexOf(s.richtig)));
      for (const [id, wo] of stellen) assert.ok(wo.size >= 2, `${k.id}/${id}: die richtige Antwort steht immer an Stelle ${[...wo][0] + 1}`);
    }
});

test("Einstellen: die Zielgerade ist erreichbar, liegt im Raster und ist im Bild zu sehen", () => {
  alle((k, schritte, nr) => {
    let stand: Stand = k.start;
    for (const s of schritte) {
      stand = { ...stand, ...s.setze };
      const wo = `${k.id}/${s.id} (Fassung ${nr})`;
      const bild = bildVon(k, s, false);
      if (s.art === "einstellen") {
        const { k: zk, d: zd } = s.ziel;
        const kann = (g: "k" | "d") => bild.griffe.includes(g) || bild.regler.includes(g);
        // was man nicht verstellen kann, muss schon stimmen
        if (!kann("k")) assert.equal(stand.k, zk, `${wo}: k ist nicht verstellbar und stimmt nicht`);
        if (!kann("d")) assert.equal(stand.d, zd, `${wo}: d ist nicht verstellbar und stimmt nicht`);
        assert.ok(zk >= bild.grenzen.k[0] && zk <= bild.grenzen.k[1], `${wo}: k = ${zk} außerhalb der Grenzen`);
        assert.ok(zd >= bild.grenzen.d[0] && zd <= bild.grenzen.d[1], `${wo}: d = ${zd} außerhalb der Grenzen`);
        assert.ok(imRaster(zk, bild.raster.k) && imRaster(zd, bild.raster.d), `${wo}: Ziel nicht im Raster`);
        assert.ok(!trifft(stand, s.ziel), `${wo}: ist schon zu Beginn gelöst`);
        // der Abschnitt und der Punkt eins weiter rechts sind im Bild (dort sitzen die Griffe)
        const f = bild.fenster;
        assert.ok(zd >= f.y0 && zd <= f.y1, `${wo}: (0|d) nicht im Bild`);
        assert.ok(zk + zd >= f.y0 && zk + zd <= f.y1, `${wo}: (1|k+d) nicht im Bild`);
        stand = { ...stand, ...s.ziel };
      }
      // die Griffe, die man anfassen soll, sind zu Beginn im Bild
      const f = bild.fenster;
      if (bild.griffe.includes("d")) assert.ok(stand.d >= f.y0 && stand.d <= f.y1, `${wo}: Griff d nicht im Bild`);
      if (bild.griffe.includes("k")) assert.ok(stand.k + stand.d >= f.y0 && stand.k + stand.d <= f.y1, `${wo}: Griff k nicht im Bild`);
      stand = { ...stand, ...s.zeige };
    }
  });
});

test("Ausprobieren: jeder Schritt ist mit den erlaubten Griffen zu schaffen und nicht schon geschafft", () => {
  alle((k, schritte, nr) => {
    let stand: Stand = k.start;
    for (const s of schritte) {
      stand = { ...stand, ...s.setze };
      const wo = `${k.id}/${s.id} (Fassung ${nr})`;
      if (s.art === "tun") {
        const bild = bildVon(k, s, false);
        assert.ok(bild.griffe.length + bild.regler.length > 0, `${wo}: nichts zum Anfassen`);
        assert.ok(!s.fertig(stand, []), `${wo}: ist schon zu Beginn geschafft`);
        // alles durchprobieren, was die Griffe erlauben
        const werte = (g: "k" | "d" | "x" | "a" | "b"): number[] => {
          const kann = bild.griffe.includes(g) || ((g === "k" || g === "d") && bild.regler.includes(g));
          if (!kann) return [stand[g]];
          const [min, max] = g === "k" ? bild.grenzen.k : g === "d" ? bild.grenzen.d : bild.grenzen.x;
          const schritt = g === "k" ? bild.raster.k : g === "d" ? bild.raster.d : 1;
          const liste: number[] = [];
          for (let w = min; w <= max + 1e-9; w += schritt) liste.push(Math.round(w * 100) / 100);
          return liste;
        };
        let geht: Stand | null = null;
        const xs = werte("x");
        for (const kk of werte("k")) for (const dd of werte("d")) for (const aa of werte("a")) for (const bb of werte("b")) for (const xx of xs) if (!geht && s.fertig({ k: kk, d: dd, x: xx, a: aa, b: bb }, xs)) geht = { k: kk, d: dd, x: xx, a: aa, b: bb };
        assert.ok(geht, `${wo}: nicht zu schaffen`);
        stand = geht;
      } else if (s.art === "einstellen") stand = { ...stand, ...s.ziel };
      stand = { ...stand, ...s.zeige };
      assert.ok(typeof s.danach === "function" ? s.danach(stand).length > 10 : s.danach.length > 10, `${wo}: Erklärung fehlt`);
    }
  });
});

test("Mathe im Text: Dollarzeichen gehen immer auf", () => {
  const paarig = (t: string, wo: string) => assert.equal((t.match(/\$/g) ?? []).length % 2, 0, `${wo}: „${t}“`);
  alle((k, schritte) => {
    k.merke.forEach((m) => paarig(m, k.id));
    for (const s of schritte) {
      paarig(s.text, `${k.id}/${s.id}`);
      paarig(typeof s.danach === "function" ? s.danach(k.start) : s.danach, `${k.id}/${s.id}`);
      if (s.art === "wahl") {
        s.optionen.forEach((o) => paarig(o, `${k.id}/${s.id}`));
        paarig(s.tipp, `${k.id}/${s.id}`);
        Object.values(s.tipps ?? {}).forEach((t) => paarig(t, `${k.id}/${s.id}`));
      }
      // kein Bindestrich als Minus in Formeln
      for (const formel of s.text.match(/\$[^$]*\$/g) ?? []) assert.ok(!/\d\s*-\s*\d|=\s*-/.test(formel), `${k.id}/${s.id}: Minus als Bindestrich in ${formel}`);
    }
  });
});

test("Schreibweise wie im Heft: Komma, echtes Minus, kein 1x und kein + 0", () => {
  assert.equal(zahl(0.5), "0,5");
  assert.equal(zahl(-2), "−2");
  assert.equal(zahl(1.25), "1,25");
  assert.equal(zahl(-0), "0");
  assert.equal(termText(2, -3), "y = 2x − 3");
  assert.equal(termText(1, 0), "y = x");
  assert.equal(termText(-1, 2), "y = −x + 2");
  assert.equal(termText(0, 4), "y = 4");
  assert.equal(termText(0.5, -1), "y = 0,5x − 1");
  assert.equal(termText(-2, 0), "y = −2x");
  assert.equal(rechnung(2, -1, 3), "2 · 3 − 1 = 5");
  assert.equal(rechnung(2, -1, -2), "2 · (−2) − 1 = −5");
  assert.equal(rechnung(3, 0, 2), "3 · 2 = 6");
});

test("Tipp zur eigenen Geraden: sagt, was nicht stimmt, ohne die Lösung zu verraten", () => {
  const ziel = { k: 2, d: -3 };
  for (const modus of ["zeichnen", "ablesen", "tabelle"] as const) {
    const nurD = geradenTipp(ziel, { k: 2, d: 1 }, modus);
    const nurK = geradenTipp(ziel, { k: -2, d: -3 }, modus);
    const beides = geradenTipp(ziel, { k: 1, d: 0 }, modus);
    for (const t of [nurD, nurK, beides]) {
      assert.ok(t.length > 15, `${modus}: „${t}“`);
      assert.equal((t.match(/\$/g) ?? []).length % 2, 0, t);
    }
    assert.notEqual(nurD, nurK, `${modus}: k und d bekommen verschiedene Tipps`);
  }
});

test("Schlüssel der Fragen", () => {
  assert.equal(fvKey("linear", "d", "schnitt"), "fv:linear:d:schnitt");
  assert.deepEqual(vonFvKey("fv:linear:d:schnitt"), { thema: "linear", kapitel: "d", schritt: "schnitt" });
  assert.equal(vonFvKey("ph:zug:1"), null);
  assert.equal(vonFvKey("fv:linear:d"), null);
});

test("Verstanden ist ein Kapitel, wenn in einer Runde alle seine Fragen geschafft sind", () => {
  const d = kapitelVon("linear", "d")!;
  const fragen = fragenVon(d).map((f) => fvKey("linear", "d", f));
  assert.deepEqual(fvStand([]), { verstanden: [], begonnen: [] });
  // nur eine Frage: begonnen
  assert.deepEqual(fvStand([{ antworten: [{ key: fragen[0], wahl: GLEICH }] }]), { verstanden: [], begonnen: ["linear:d"] });
  // alle, auch wenn eine erst später gelang
  const alleDa = fragen.map((key, i) => ({ key, wahl: i === 0 ? SPAETER : GLEICH }));
  assert.deepEqual(fvStand([{ antworten: alleDa }]), { verstanden: ["linear:d"], begonnen: [] });
  // über zwei Runden verteilt zählt nicht als verstanden
  assert.deepEqual(fvStand([{ antworten: alleDa.slice(0, 1) }, { antworten: alleDa.slice(1) }]).verstanden, []);
  // einmal verstanden bleibt verstanden, auch wenn eine spätere Runde abgebrochen wurde
  assert.deepEqual(fvStand([{ antworten: alleDa }, { antworten: alleDa.slice(0, 1) }]), { verstanden: ["linear:d"], begonnen: [] });
  // fremde Karten stören nicht
  assert.deepEqual(fvStand([{ antworten: [{ key: "ph:zug:1", wahl: GLEICH }] }]), { verstanden: [], begonnen: [] });
});

test("Server: wer es sieht, Kapitel starten und speichern, Lernstand", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const sp = await import("./lernspiele");
  const teacher = repo.listTeachers()[0];
  const neu = (name: string, grade: number, subjects: string[]) =>
    repo.getStudent(
      repo.createStudent({ name, grade, klasse: grade - 4, teacher_id: teacher.id, school: "BG Wien", school_type: "AHS", subjects, current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" }),
    )!;
  const heute = "2026-12-09";
  const s = neu("Leo Test", 8, ["Mathematik"]);
  assert.deepEqual(sp.funktionenWahl(s, heute), {}, "ab der 3. Klasse mit Mathematik: immer");
  assert.equal(sp.funktionenWahl(neu("Ida Test", 6, ["Mathematik"]), heute), null, "2. Klasse ohne Anlass nicht");
  assert.equal(sp.funktionenWahl(neu("Ben Test", 9, ["Englisch"]), heute), null, "ohne Mathematik nicht");
  // steht die lineare Funktion im Stoff, auch früher und mit Grund
  const jung = neu("Mia Test", 6, ["Mathematik"]);
  repo.addTest({ student_id: jung.id, date: "2026-12-14", subject: "Mathematik", kind: "Schularbeit", topic: "Lineare Funktionen", grade: null, points: null, max_points: null, notes: "", skill_ids: ["mathe.funktionen.linear"], status: "geplant" });
  assert.deepEqual(sp.funktionenWahl(jung, heute), { grund: "Schularbeit in 5 Tagen" });

  assert.deepEqual(sp.funktionenStand(s.id), { verstanden: [], begonnen: [] });
  const r = sp.starteRunde(s, "funktionen", { heute, funktionen: { thema: "linear", kapitel: "d" } });
  const fragen = fragenVon(kapitelVon("linear", "d")!);
  assert.deepEqual(r.karten.map((k) => k.key), fragen.map((f) => fvKey("linear", "d", f)));
  // abgebrochen nach der ersten Frage: begonnen
  sp.beendeRunde(s.id, r.rundeId, [{ key: r.karten[0].key, wahl: GLEICH }]);
  assert.deepEqual(sp.funktionenStand(s.id), { verstanden: [], begonnen: ["linear:d"] });
  // ganz durch, eine Frage erst später: verstanden
  const r2 = sp.starteRunde(s, "funktionen", { heute, funktionen: { thema: "linear", kapitel: "d" } });
  sp.beendeRunde(
    s.id,
    r2.rundeId,
    r2.karten.map((k, i) => ({ key: k.key, wahl: i === 0 ? SPAETER : GLEICH })),
  );
  assert.deepEqual(sp.funktionenStand(s.id), { verstanden: ["linear:d"], begonnen: [] });
  assert.equal(sp.FV_KAPITEL, THEMEN.reduce((n, t) => n + t.kapitel.length, 0));
  // ein unbekanntes Kapitel hat keine Karten, und bei den Fächern steht keine zweite Kachel
  assert.equal(sp.starteRunde(s, "funktionen", { heute, funktionen: { thema: "linear", kapitel: "gibtsnicht" } }).karten.length, 0);
  assert.ok(!sp.spielVorschlaege(s, { heute }).some((v) => v.art === "funktionen"), "keine Kachel bei den Fächern");
});
