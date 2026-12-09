import assert from "node:assert/strict";
import { test } from "node:test";
import { aenderungen, alsText, baueKapitel, findeTipp, fragenVon, fuelle, geaendert, KAPITEL, kapitelKarten, loesungen, loesungText, norm, paare, PERSONEN, POOLS, pruefe, RS_SKILL, RS_SKILL_FRAGEN, rsKey, rsStand, satzVon, steineVon, teile, vonRsKey, zaehlt, type Fall, type Rng, type Satz } from "./reported";

/** Ein fester Zufall je Lauf (Lehmer), damit ein Fehler wiederholbar ist. */
const zufall = (seed: number): Rng => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const LAEUFE = 60;
const ALLE: Fall[] = Object.values(POOLS).flat();
const jeder = (f: (s: Satz, fall: Fall) => void) => {
  for (const fall of ALLE) for (const wer of [PERSONEN[0], PERSONEN[1]]) f(satzVon(fall, wer), fall);
};

test("Sätze lesen: Farben, Fassungen, Satzzeichen", () => {
  const ts = teile("{p|I} {z|am} tired {w|today/now}.");
  assert.deepEqual(
    ts.map((t) => [t.t, t.k ?? "", t.kleb ?? false]),
    [
      ["I", "p", false],
      ["am", "z", false],
      ["tired", "", false],
      ["today", "w", false],
      [".", "", true],
    ],
  );
  assert.deepEqual(ts[3].alt, ["now"]);
  assert.equal(alsText(ts), "I am tired today.");
  assert.equal(alsText(teile("We are busy {w|today}, but we can come.")), "We are busy today, but we can come.");
});

test("jeder Satz: keine Platzhalter übrig, Einleitung und Bericht da, Farben paaren sich", () => {
  const ids = new Set<string>();
  for (const fall of ALLE) {
    assert.ok(!ids.has(fall.id), `doppelte Kennung ${fall.id}`);
    ids.add(fall.id);
  }
  jeder((s, fall) => {
    const voll = `${alsText(s.direkt)} ${loesungText(s)}`;
    assert.ok(!/[${}|]/.test(voll), `${fall.id}: ${voll}`);
    assert.match(s.ein, new RegExp(`^${s.wer.name} (said that|told (me|us) that|asked me|told (me|us))$`), fall.id);
    assert.ok(s.bericht.length > 0 && s.bericht[s.bericht.length - 1].t === ".", `${fall.id}: Bericht endet mit Punkt`);
    assert.ok(/[.!?]$/.test(alsText(s.direkt)), `${fall.id}: direkte Rede endet mit Satzzeichen`);
    // Person und wann/wo gibt es auf beiden Seiten gleich oft; die Zeit auch, außer bei Befehlen (dort steht „to“)
    for (const k of ["p", "w"] as const) assert.equal(s.direkt.filter((t) => t.k === k).length, s.bericht.filter((t) => t.k === k).length, `${fall.id}: ${k}`);
    if (s.art !== "befehl") assert.equal(s.direkt.filter((t) => t.k === "z").length, s.bericht.filter((t) => t.k === "z").length, `${fall.id}: z`);
    // der Bericht beginnt klein (er steht nach „said that“)
    assert.match(s.bericht[0].t, /^(I\b|[a-z])/, `${fall.id}: ${s.bericht[0].t}`);
  });
});

test("Antworten vergleichen: Lösung richtig, Kurzformen und Satzzeichen egal, die direkte Rede falsch", () => {
  assert.equal(norm("  He DIDN'T like it. "), "he did not like it");
  assert.equal(norm("she couldn’t come"), "she could not come");
  jeder((s, fall) => {
    for (const l of loesungen(s)) assert.deepEqual(pruefe(s, l), { ok: true }, `${fall.id}: ${l}`);
    // mit Einleitung und Punkt geschrieben
    assert.deepEqual(pruefe(s, loesungText(s)), { ok: true }, `${fall.id}: ganzer Satz`);
    // die direkte Rede einfach abgeschrieben: falsch (außer es ändert sich wirklich nichts), mit einem Tipp
    const ab = alsText(s.direkt.filter((t) => !t.kleb));
    const u = pruefe(s, ab);
    if (!loesungen(s).includes(norm(ab))) {
      assert.equal(u.ok, false, `${fall.id}: ${ab}`);
      if (!u.ok) assert.ok(u.tipp.length > 10 && !u.tipp.includes("$"), `${fall.id}: ${u.tipp}`);
    }
    assert.equal(pruefe(s, "").ok, false);
  });
});

test("Tipps nennen die Art des Fehlers", () => {
  const s = (fall: Fall) => satzVon(fall, PERSONEN[0]);
  const tipp = (x: Satz, e: string) => {
    const u = pruefe(x, e);
    assert.equal(u.ok, false, e);
    return u.ok ? "" : u.tipp;
  };
  const zeit = s(POOLS.Z_PRAES[0]); // I like horses.
  assert.match(tipp(zeit, "she like horses"), /Zeit/);
  assert.match(tipp(zeit, "I liked horses"), /Wer ist gemeint/);
  const wann = s(POOLS.W_MORGEN[3]); // I have a match tomorrow.
  assert.match(tipp(wann, "she had a match tomorrow"), /Rückblick/);
  assert.deepEqual(pruefe(wann, "she had a match the following day"), { ok: true });
  const frage = s(POOLS.F_BE[0]); // Where is the station?
  assert.match(tipp(frage, "where was the station"), /Aussagesatz/);
  const mitDo = s(POOLS.F_DO[0]); // Where do you live?
  assert.match(tipp(mitDo, "where did I live"), /fallen im Bericht weg/);
  const jn = s(POOLS.F_JN[0]); // Are you hungry?
  assert.match(tipp(jn, "I was hungry"), /if/);
  assert.match(tipp(jn, "if was I hungry"), /Aussagesatz/);
  assert.deepEqual(pruefe(jn, "whether I was hungry"), { ok: true });
  const nein = s(POOLS.B_NEIN[0]); // Don't be late!
  assert.match(tipp(nein, "don't be late"), /not to/);
  assert.match(tipp(nein, "to not be late"), /not to/);
  assert.match(tipp(s(POOLS.B_JA[0]), "close the door"), /to/);
});

test("Lücken: richtige Antwort eindeutig, jede falsche hat ihren Tipp und wäre wirklich falsch", () => {
  for (let lauf = 1; lauf <= LAEUFE; lauf++) {
    for (const k of KAPITEL) {
      for (const s of baueKapitel(k, zufall(lauf * 7919))) {
        if (s.art !== "wahl") continue;
        const wo = `${k.id}/${s.id} (Lauf ${lauf})`;
        assert.ok(s.optionen.includes(s.richtig), wo);
        assert.equal(new Set(s.optionen.map((o) => o.toLowerCase())).size, s.optionen.length, `${wo}: doppelte Antwort ${s.optionen.join(" | ")}`);
        assert.ok(s.optionen.length >= 2 && s.optionen.length <= 4, `${wo}: ${s.optionen.length} Antworten`);
        for (const o of s.optionen) {
          assert.ok(!/[${}]/.test(o), `${wo}: ${o}`);
          if (o === s.richtig) continue;
          const t = s.tipps[o] ?? s.tipp;
          assert.ok(t.length > 10 && !t.includes("$"), `${wo}: Tipp für „${o}“ fehlt`);
          // eine falsche Antwort darf keine andere richtige Fassung sein
          if (s.satz && s.zeile && s.luecke !== undefined) {
            const loch = s.luecke;
            const mit: string[] = s.satz.bericht.map((x, i): string => (i === loch ? o : x.t)).filter((x) => !/^[.,!?]+$/.test(x));
            assert.equal(pruefe(s.satz, mit.join(" ")).ok, false, `${wo}: „${o}“ wäre auch richtig`);
          } else if (s.satz) assert.equal(pruefe(s.satz, o).ok, false, `${wo}: „${o}“ wäre auch richtig`);
        }
        if (s.satz && !s.zeile) assert.deepEqual(pruefe(s.satz, s.richtig), { ok: true }, wo);
        if (s.zeile) assert.ok(s.luecke !== undefined && s.luecke >= 0 && s.luecke < s.zeile.length, `${wo}: Lücke`);
        assert.ok(s.danach.length > 10 && !s.danach.includes("$"), `${wo}: ${s.danach}`);
      }
    }
  }
});

test("Kapitel: immer dieselben Fragen, jeder Schritt zu schaffen", () => {
  assert.equal(KAPITEL.length, 8);
  assert.deepEqual(
    KAPITEL.map((k) => k.nr),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
  for (const k of KAPITEL) {
    const fragen = fragenVon(k);
    assert.ok(fragen.length >= 4, `${k.id}: ${fragen.length} Fragen`);
    assert.ok(k.merke.length >= 3, k.id);
    for (let lauf = 1; lauf <= LAEUFE; lauf++) {
      const rng = zufall(lauf * 104729);
      const schritte = baueKapitel(k, rng);
      assert.deepEqual(schritte.filter(zaehlt).map((s) => s.id), fragen, `${k.id} Lauf ${lauf}`);
      assert.equal(new Set(schritte.map((s) => s.id)).size, schritte.length, `${k.id}: doppelte Schritte`);
      for (const s of schritte) {
        const wo = `${k.id}/${s.id} (Lauf ${lauf})`;
        assert.ok(vonRsKey(rsKey(k.id, s.id)), `${wo}: Kennung`);
        assert.ok(s.text.length > 5 && !s.text.includes("$"), `${wo}: ${s.text}`);
        assert.ok(s.danach.length > 10 && !s.danach.includes("$"), `${wo}: ${s.danach}`);
        if (s.art === "zeit") {
          assert.ok(s.strahl.sagt < s.strahl.stopps.length - 1, wo);
          assert.equal(new Set(s.strahl.stopps).size, s.strahl.stopps.length, wo);
          assert.notEqual(`${s.jetzt.ein} ${alsText(s.jetzt.bericht)}`, loesungText(s.satz), `${wo}: später ändert sich nichts`);
          assert.ok(!/[${}|]/.test(`${s.jetzt.ein} ${alsText(s.jetzt.bericht)}`), wo);
        }
        if (s.art === "wer") assert.ok(paare(s.satz).filter((p) => p.k === "p").length >= 2, wo);
        if (s.art === "finde") {
          assert.ok(s.ziel.length >= 2, `${wo}: ${s.ziel.length} Wörter`);
          assert.equal(findeTipp(s, s.ziel), null, wo);
          assert.ok(findeTipp(s, s.ziel.slice(1)), `${wo}: eines fehlt`);
          const fest = s.satz.direkt.findIndex((t, i) => !t.kleb && !s.ziel.includes(i));
          if (fest >= 0) assert.ok(findeTipp(s, [...s.ziel, fest]), `${wo}: eines zu viel`);
        }
        if (s.art === "baue") {
          // mit den Steinen lässt sich die Lösung legen, und es liegt mindestens einer zu viel da
          const frei = [...s.steine];
          const woerter = s.satz.bericht.filter((t) => !t.kleb).flatMap((t) => t.t.split(" "));
          for (const w of woerter) {
            const i = frei.indexOf(w);
            assert.ok(i >= 0, `${wo}: Stein „${w}“ fehlt`);
            frei.splice(i, 1);
          }
          assert.ok(frei.length >= 1 && frei.length <= 3, `${wo}: ${frei.length} falsche Steine`);
          assert.deepEqual(pruefe(s.satz, woerter.join(" ")), { ok: true }, wo);
          assert.ok(s.steine.length <= 14, `${wo}: ${s.steine.length} Steine`);
        }
        if (s.art === "schreibe") assert.ok(loesungen(s.satz).length >= 1, wo);
      }
    }
  }
});

test("Steine: aus der direkten Rede kommen die Wörter, die nicht mehr passen", () => {
  const s = satzVon(POOLS.F_DO[0], PERSONEN[0]); // Where do you live? → where I lived
  const steine = steineVon(s, zufall(3));
  for (const w of ["where", "I", "lived", "do", "you", "live"]) assert.ok(steine.includes(w), w);
  const b = steineVon(satzVon(POOLS.B_NEIN[0], PERSONEN[0]), zufall(3)); // Don't be late!
  assert.ok(b.includes("don't") && b.includes("not") && b.includes("to"));
});

test("was sich ändert: Paare und Wegfallendes", () => {
  const s = satzVon(POOLS.ALLES_FINDE[0], PERSONEN[0]); // I will meet my friends here tomorrow.
  assert.deepEqual(
    aenderungen(s, ["p", "z", "w"]).map((i) => s.direkt[i].t),
    ["I", "will meet", "my", "here", "tomorrow"],
  );
  assert.deepEqual(
    aenderungen(s, ["p"]).map((i) => s.direkt[i].t),
    ["I", "my"],
  );
  // was gleich bleibt, zählt nicht als Änderung
  const bleibt = satzVon(POOLS.Z_BLEIBT[0], PERSONEN[0]);
  assert.ok(paare(bleibt).some((p) => p.k === "z" && !geaendert(p)));
  assert.equal(fuelle("$N: $er, $ihn, $sein", PERSONEN[1]), "Tom: he, him, his");
});

test("Karten und Stand für den Server", () => {
  for (const k of KAPITEL) {
    const karten = kapitelKarten(k.id);
    assert.deepEqual(karten.map((c) => c.key), fragenVon(k).map((f) => rsKey(k.id, f)));
    assert.ok(karten.every((c) => c.skill === k.skill && (c.skill === RS_SKILL || c.skill === RS_SKILL_FRAGEN)));
  }
  assert.deepEqual(kapitelKarten("gibtesnicht"), []);
  assert.equal(vonRsKey("fv:linear:d:x"), null);
  const alle = (id: string, wahl = "ja") => fragenVon(KAPITEL.find((k) => k.id === id)!).map((f) => ({ key: rsKey(id, f), wahl }));
  const stand = rsStand([
    { antworten: alle("idee") },
    { antworten: alle("person", "fast") },
    { antworten: alle("zurueck").slice(0, 2) },
    { antworten: alle("weiter", "nein") },
    // zwei halbe Runden ergeben kein verstandenes Kapitel
    { antworten: alle("wann").slice(0, 2) },
    { antworten: alle("wann").slice(2) },
  ]);
  assert.deepEqual(stand.verstanden.sort(), ["idee", "person"]);
  assert.deepEqual(stand.begonnen.sort(), ["wann", "zurueck"]);
});
