/**
 * „Geometrie verstehen“ (lib/geometrie.ts), Thema Höhensatz und Kathetensatz: jedes Kapitel ist in jeder Zufallsfassung
 * zu schaffen (Antworten eindeutig, Ergebnisse stimmen mit dem Dreieck, Ziele mit dem Griff erreichbar), die Fragen
 * heißen immer gleich (sonst zählt der Server sie nicht), die Tipps zu falschen Eingaben, und was als „verstanden“ gilt.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { baueKapitel, bildVon, eingabeStimmt, eingabeTipp, feldVon, fragenVon, GLEICH, gvKey, gvStand, kapitelKarten, kapitelVon, leseZahl, masse, sichtbar, SK_AUFGABEN, SK_ECKEN, SK_LAENGE, SK_PUNKTE, SK_ROLLEN, SPAETER, STUECKE, TEILE, THEMEN, vonGvKey, zaehlt, zahl, type Kapitel, type Rng, type Schritt, type Stand } from "./geometrie";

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
const imRaster = (w: number, raster: number) => Math.abs(w / raster - Math.round(w / raster)) < 1e-6;
const dollarPaare = (s: string) => (s.match(/\$/g) ?? []).length % 2 === 0;

/** Spielt ein Kapitel durch und gibt zu jedem Schritt den Stand, mit dem er beginnt. */
function durchlauf(k: Kapitel, schritte: Schritt[], f: (s: Schritt, stand: Stand) => Stand): void {
  let stand = { ...k.start };
  for (const s of schritte) {
    stand = { ...stand, ...s.setze };
    stand = { ...f(s, stand), ...s.zeige };
  }
}

test("Themen und Kapitel: eindeutige Namen, Merksätze, fortlaufende Nummern", () => {
  for (const t of THEMEN) {
    assert.equal(new Set(t.kapitel.map((k) => k.id)).size, t.kapitel.length);
    t.kapitel.forEach((k, i) => {
      assert.equal(k.nr, i + 1, k.id);
      assert.ok(k.merke.length >= 2 && k.merke.length <= 4, `${k.id}: 2 bis 4 Merksätze`);
      assert.ok(k.titel.length <= 28, `${k.id}: Titel passt in eine Zeile`);
      assert.ok(k.merke.every(dollarPaare), `${k.id}: Dollarzeichen paarweise`);
      assert.ok(kapitelVon(t.id, k.id));
    });
  }
  assert.equal(kapitelVon("hoehensatz", "gibtsnicht"), undefined);
  assert.equal(kapitelVon("gibtsnicht", "hoehe"), undefined);
});

test("Die Fragen heißen in jeder Fassung gleich, und jedes Kapitel hat welche", () => {
  for (const t of THEMEN)
    for (const k of t.kapitel) {
      const fest = fragenVon(k);
      assert.ok(fest.length >= 3, `${k.id}: mindestens drei „Verstanden?“-Fragen`);
      for (const rng of FASSUNGEN) {
        const schritte = baueKapitel(k, rng);
        assert.equal(new Set(schritte.map((s) => s.id)).size, schritte.length, `${k.id}: Schritte heißen verschieden`);
        assert.deepEqual(schritte.filter(zaehlt).map((s) => s.id), fest, k.id);
        for (const s of schritte) assert.match(s.id, /^[a-z0-9-]+$/, `${k.id}:${s.id}`);
      }
      assert.deepEqual(
        kapitelKarten(t.id, k.id).map((c) => c.key),
        fest.map((f) => gvKey(t.id, k.id, f)),
      );
      assert.ok(kapitelKarten(t.id, k.id).every((c) => c.skill === t.skill && c.richtig === GLEICH && !c.regel?.includes("$")));
    }
  assert.deepEqual(kapitelKarten("hoehensatz", "gibtsnicht"), []);
});

test("Texte: Mathe steht paarweise zwischen Dollarzeichen, nichts ist leer", () => {
  alle((k, schritte) => {
    for (const s of schritte) {
      const wo = `${k.id}:${s.id}`;
      const danach = typeof s.danach === "function" ? s.danach({ ...k.start, ...s.setze }) : s.danach;
      for (const t of [s.text, danach, ...(s.zeilen ?? []), ...(s.aufgabe ? [s.aufgabe.gegeben, s.aufgabe.gesucht, ...(s.aufgabe.fremd ?? [])] : [])]) {
        assert.ok(t.trim().length > 0 && dollarPaare(t), `${wo}: „${t}“`);
        assert.ok(!/NaN|undefined|Infinity/.test(t), `${wo}: „${t}“`);
        assert.ok(!/\d\.\d/.test(t), `${wo}: Komma statt Punkt in „${t}“`);
      }
    }
  });
});

test("Auswahl: Antworten verschieden, die richtige dabei, Tipps gehören zu falschen Antworten", () => {
  alle((k, schritte) => {
    for (const s of schritte) {
      if (s.art !== "wahl") continue;
      const wo = `${k.id}:${s.id}`;
      assert.ok(s.optionen.length >= 2 && s.optionen.length <= 4, wo);
      assert.equal(new Set(s.optionen).size, s.optionen.length, `${wo}: ${s.optionen.join(" | ")}`);
      assert.ok(s.optionen.includes(s.richtig), wo);
      assert.ok(s.optionen.every(dollarPaare) && dollarPaare(s.tipp), wo);
      for (const [o, t] of Object.entries(s.tipps ?? {})) {
        assert.ok(s.optionen.includes(o) && o !== s.richtig, `${wo}: Tipp zu „${o}“`);
        assert.ok(dollarPaare(t), wo);
      }
    }
  });
});

test("Tippen: das Ziel ist zu sehen und antippbar, und es gibt mehr als eine Möglichkeit", () => {
  alle((k, schritte) => {
    for (const s of schritte) {
      if (s.art !== "tippe") continue;
      const wo = `${k.id}:${s.id}`;
      const bild = bildVon(k, s, false);
      assert.ok(bild.tippbar.includes(s.ziel), `${wo}: Ziel antippbar`);
      assert.ok(bild.tippbar.length >= 3, `${wo}: mindestens drei Stücke zur Wahl`);
      assert.ok(bild.tippbar.every((t) => sichtbar(bild, t)), `${wo}: alles Antippbare ist gezeichnet`);
      assert.equal(bild.griff, null, `${wo}: beim Tippen wird nicht gezogen`);
      for (const t of Object.keys(s.tipps ?? {})) assert.ok(t !== s.ziel && bild.tippbar.includes(t as never), `${wo}: Tipp zu ${t}`);
      assert.deepEqual(bildVon(k, s, true).tippbar, [], `${wo}: danach ist nichts mehr antippbar`);
    }
  });
});

test("Eingaben: die Lösung stimmt mit dem Dreieck oder der Rechnung, typische Fehler sind wirklich falsch", () => {
  alle((k, schritte) => {
    durchlauf(k, schritte, (s, stand) => {
      if (s.art !== "eingabe") return stand;
      const wo = `${k.id}:${s.id}`;
      assert.ok(Number.isFinite(s.loesung) && s.loesung > 0, wo);
      // was man eintippt, ist höchstens zweistellig nach dem Komma und kommt als richtig an
      const getippt = leseZahl(zahl(s.loesung));
      assert.ok(getippt !== null && eingabeStimmt(getippt, s.loesung), `${wo}: ${zahl(s.loesung)}`);
      for (const f of s.fehler ?? []) {
        assert.ok(!eingabeStimmt(f.wert, s.loesung), `${wo}: der Fehler ${f.wert} ist die Lösung`);
        assert.ok(dollarPaare(f.tipp), wo);
      }
      assert.equal(new Set((s.fehler ?? []).map((f) => zahl(f.wert))).size, (s.fehler ?? []).length, `${wo}: Fehler verschieden`);
      // das gesuchte Stück der Figur (mit „= ?“) hat genau diesen Wert, wenn die Eingabe eine Länge ist
      const bild = bildVon(k, s, false);
      const m = masse(stand);
      const gesucht = TEILE.filter((t) => bild.marken[t] === "frage");
      const laenge = s.vor.replaceAll("$", "").trim().match(/^([abchpq]) /)?.[1] as keyof typeof m | undefined;
      if (laenge && !s.vor.includes("²")) {
        assert.ok(gesucht.includes(laenge), `${wo}: ${laenge} ist in der Figur als gesucht markiert`);
        assert.ok(Math.abs(m[laenge] - s.loesung) < 1e-9, `${wo}: ${laenge} = ${m[laenge]}, erwartet ${s.loesung}`);
      }
      return stand;
    });
  });
});

test("Aufgaben: gegebene Stücke im Heft passen zur Figur", () => {
  alle((k, schritte) => {
    durchlauf(k, schritte, (s, stand) => {
      if (!s.aufgabe) return stand;
      const m = masse(stand);
      for (const [, name, wert] of s.aufgabe.gegeben.matchAll(/\$([abchpq]) = ([\d,]+)\$/g)) {
        const ist = m[name as keyof typeof m];
        assert.ok(Math.abs(ist - Number(wert.replace(",", "."))) < 0.006, `${k.id}:${s.id}: ${name} = ${wert}, in der Figur ${ist}`);
      }
      return stand;
    });
  });
});

test("Ausprobieren: jedes Ziel ist mit dem Griff erreichbar", () => {
  alle((k, schritte) => {
    durchlauf(k, schritte, (s, stand) => {
      if (s.art !== "tun") return stand;
      const wo = `${k.id}:${s.id}`;
      const bild = bildVon(k, s, false);
      if (bild.knopf === "verwandeln") {
        assert.ok(!s.fertig({ ...stand, w: 0 }, []), `${wo}: noch nicht fertig`);
        assert.ok(s.fertig({ ...stand, w: 3 }, []), `${wo}: nach der Verwandlung fertig`);
        return { ...stand, w: 3 };
      }
      assert.ok(bild.griff, `${wo}: hat einen Griff`);
      assert.ok(!s.fertig(stand, []), `${wo}: ist nicht schon am Anfang geschafft`);
      assert.ok(s.probe.length > 0, wo);
      const spur: number[] = [];
      let jetzt = stand;
      for (const q of s.probe) {
        assert.ok(q >= bild.grenzen[0] && q <= bild.grenzen[1] && imRaster(q, bild.raster), `${wo}: q = ${q} erreichbar`);
        spur.push(q);
        jetzt = { ...jetzt, q };
      }
      assert.ok(s.fertig(jetzt, spur), `${wo}: mit ${s.probe.join(", ")} geschafft`);
      return jetzt;
    });
  });
});

test("Die Figur passt in ihren Ausschnitt, auch am Rand des Griffs", () => {
  alle((k, schritte) => {
    durchlauf(k, schritte, (s, stand) => {
      for (const geschafft of [false, true]) {
        const bild = bildVon(k, s, geschafft);
        if (bild.skizze) {
          // die verschachtelte Skizze steht still: alle fünf Punkte im Ausschnitt, mit Rand für die Buchstaben
          const feld = feldVon(bild, stand);
          for (const [x, y] of Object.values(SK_PUNKTE)) assert.ok(x >= feld.x0 + 1 && x <= feld.x1 - 1 && y >= feld.y0 + 1 && y <= feld.y1 - 1, `${k.id}:${s.id}: Skizze im Bild`);
          assert.equal(bild.griff, null, `${k.id}:${s.id}: an der Skizze wird nicht gezogen`);
          continue;
        }
        const stellen = bild.griff ? [bild.grenzen[0], bild.grenzen[1], stand.q] : [stand.q];
        for (const q of stellen) {
          const feld = feldVon(bild, { ...stand, q });
          const qn = (q * 10) / stand.c;
          const pn = 10 - qn;
          const hn = Math.sqrt(qn * pn);
          const wo = `${k.id}:${s.id} q = ${q}`;
          assert.ok(qn > 0.5 && pn > 0.5, `${wo}: kein entartetes Dreieck`);
          assert.ok(feld.x0 <= -0.8 && feld.x1 >= 10.8 && feld.y1 >= hn + 0.5 && feld.y0 <= -1, `${wo}: Dreieck im Bild`);
          const hat = (f: string) => bild.flaechen.includes(f as never);
          if (hat("h2")) assert.ok(qn + hn <= feld.x1, `${wo}: Quadrat über h im Bild`);
          if (hat("pq")) assert.ok(-pn >= feld.y0, `${wo}: Rechteck p · q im Bild`);
          if (hat("cp") || hat("cq")) assert.ok(feld.y0 <= -10, `${wo}: Rechteck unter c im Bild`);
          if (hat("a2")) assert.ok(10 + hn <= feld.x1 && hn + pn <= feld.y1, `${wo}: Quadrat über a im Bild`);
          if (hat("b2")) assert.ok(-hn >= feld.x0 && hn + qn <= feld.y1, `${wo}: Quadrat über b im Bild`);
        }
      }
      return stand;
    });
  });
});

test("Skizze: die Längen passen zu den Punkten, und die Sätze stimmen in allen drei Dreiecken", () => {
  const P = SK_PUNKTE;
  const lang = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const L = SK_LAENGE;
  const nah = (x: number, y: number, was: string) => assert.ok(Math.abs(x - y) < 1e-9, `${was}: ${x} und ${y}`);
  nah(L.k, lang(P.R, P.T), "k");
  nah(L.e, lang(P.U, P.T), "e");
  nah(L.f, lang(P.S, P.U), "f");
  nah(L.g, lang(P.R, P.U), "g");
  nah(L.z, lang(P.U, P.V), "z");
  nah(L.u, lang(P.V, P.R), "u");
  nah(L.v, lang(P.S, P.V), "v");
  // rechte Winkel bei R, U und V
  const senkrecht = (m: readonly [number, number], a: readonly [number, number], b: readonly [number, number]) => Math.abs((a[0] - m[0]) * (b[0] - m[0]) + (a[1] - m[1]) * (b[1] - m[1])) < 1e-9;
  assert.ok(senkrecht(P.R, P.S, P.T) && senkrecht(P.U, P.S, P.R) && senkrecht(P.V, P.U, P.R));
  // großes Dreieck
  nah(L.g ** 2, L.e * L.f, "Höhensatz groß");
  nah(L.k ** 2, L.e * (L.e + L.f), "Kathetensatz groß");
  nah(L.k ** 2 + (L.u + L.v) ** 2, (L.e + L.f) ** 2, "Pythagoras groß");
  // mittleres Dreieck
  nah(L.z ** 2, L.u * L.v, "Höhensatz mittel");
  nah(L.g ** 2, L.u * (L.u + L.v), "Kathetensatz mittel g");
  nah(L.f ** 2, L.v * (L.u + L.v), "Kathetensatz mittel f");
  nah(L.g ** 2 + L.f ** 2, (L.u + L.v) ** 2, "Pythagoras mittel");
  // kleines Dreieck
  nah(L.u ** 2 + L.z ** 2, L.g ** 2, "Pythagoras klein");
  assert.deepEqual(Object.keys(SK_ECKEN), Object.keys(SK_ROLLEN));
});

test("Formeln ergänzen: jede Formel stimmt mit der richtigen Lücke und mit keiner falschen", () => {
  /** rechnet eine Seite der Formel mit den Längen der Skizze aus */
  const wert = (term: string): number => {
    let js = term.replaceAll("·", "*").replaceAll(":", "/").replaceAll("−", "-").replaceAll("√", "Math.sqrt").replaceAll("²", "**2");
    // „Math.sqrt“ enthält keinen Buchstaben der Skizze
    js = js.replace(/[a-z]/g, (b) => ((STUECKE as string[]).includes(b) ? `(${SK_LAENGE[b as keyof typeof SK_LAENGE]})` : b));
    return Function(`"use strict"; return (${js});`)() as number;
  };
  const stimmt = (formel: string) => {
    const [links, rechts] = formel.split(" = ");
    return Math.abs(wert(links) - wert(rechts)) < 1e-9;
  };
  assert.equal(SK_AUFGABEN.length, 11);
  for (const a of SK_AUFGABEN) {
    assert.equal((a.formel.match(/▢/g) ?? []).length, 1, a.formel);
    assert.ok(stimmt(a.formel.replace("▢", a.luecke)), `${a.formel} mit ${a.luecke}`);
    assert.equal(Object.keys(a.falsch).length, 2, a.formel);
    for (const f of Object.keys(a.falsch)) assert.ok(!stimmt(a.formel.replace("▢", f)), `${a.formel} mit ${f} darf nicht stimmen`);
    // alle Stücke der Formel gehören zum Dreieck; die falschen Dreiecke haben jedes seinen Tipp
    for (const s of a.stuecke) assert.ok(s in SK_ROLLEN[a.dreieck], `${a.formel}: ${s} in ${a.dreieck}`);
    assert.deepEqual(Object.keys(a.nicht).sort(), Object.keys(SK_ROLLEN).filter((d) => d !== a.dreieck).sort(), a.formel);
    // Höhensatz: die Höhe steht im Quadrat; Kathetensatz: eine Kathete; Pythagoras: Minus zwischen Quadraten
    const quadrat = /([a-z])²/.exec(a.formel)?.[1] as keyof typeof SK_LAENGE;
    const rolle = SK_ROLLEN[a.dreieck][quadrat];
    if (a.satz === "H") assert.equal(rolle, "h", a.formel);
    if (a.satz === "K") assert.ok(rolle === "a" || rolle === "b", a.formel);
    if (a.satz === "P") assert.ok(a.formel.includes("−") && !/[·:]/.test(a.formel), a.formel);
  }
  // in jeder Fassung: vier Formeln, kein Paar aus Dreieck und Satz doppelt bei H und K
  for (const rng of FASSUNGEN) {
    const schritte = baueKapitel(kapitelVon("hoehensatz", "luecken")!, rng);
    assert.equal(schritte.length, 12);
    const formeln = schritte.filter((s) => s.id.endsWith("-dreieck")).map((s) => bildVon(kapitelVon("hoehensatz", "luecken")!, s, false).skizze!.formel);
    assert.equal(new Set(formeln).size, 4, formeln.join(" | "));
    const paare = formeln.map((f) => SK_AUFGABEN.find((a) => a.formel === f)!).filter((a) => a.satz !== "P").map((a) => `${a.dreieck}:${a.satz}`);
    assert.equal(new Set(paare).size, paare.length, paare.join(" | "));
    // die Lücke ist am Ende gefüllt
    for (const s of schritte.filter((x) => x.id.endsWith("-luecke"))) assert.match(bildVon(kapitelVon("hoehensatz", "luecken")!, s, true).skizze!.formel, /⟦.+⟧/);
  }
});

test("Rechnen: die sechs Stücke, Zahlen lesen, Tipps zur Eingabe", () => {
  const m = masse({ c: 10, q: 6.4 });
  assert.deepEqual([m.p, m.h, m.a, m.b].map(zahl), ["3,6", "4,8", "6", "8"]);
  assert.ok(Math.abs(m.h ** 2 - m.p * m.q) < 1e-9 && Math.abs(m.a ** 2 - m.c * m.p) < 1e-9 && Math.abs(m.a ** 2 + m.b ** 2 - m.c ** 2) < 1e-9);
  assert.equal(leseZahl("6,32"), 6.32);
  assert.equal(leseZahl(" 12 "), 12);
  assert.equal(leseZahl("6."), null);
  assert.equal(leseZahl(""), null);
  assert.equal(leseZahl("1,2,3"), null);
  assert.ok(eingabeStimmt(6.32, Math.sqrt(40)) && !eingabeStimmt(6.3, Math.sqrt(40)) && !eingabeStimmt(6.33, Math.sqrt(40)));
  assert.ok(eingabeStimmt(4.9, Math.sqrt(24)), "4,9 für 4,899 gilt");
  const rechnen = kapitelVon("hoehensatz", "rechnen")!.baue(() => 0);
  const wurzel = rechnen.find((s) => s.id === "h-wurzel") as Extract<Schritt, { art: "eingabe" }>;
  assert.match(eingabeTipp(wurzel, 36), /ist \$h²\$/);
  assert.match(eingabeTipp(wurzel, 18), /Nicht halbieren/);
  assert.equal(eingabeTipp(wurzel, 7), wurzel.tipp);
  assert.equal(eingabeTipp(wurzel, null), "Tipp eine Zahl ein.");
  const rund = rechnen.find((s) => s.id === "b-wurzel") as Extract<Schritt, { art: "eingabe" }>;
  assert.match(eingabeTipp(rund, 6.3), /zwei Nachkommastellen/);
});

test("Schlüssel der Karten", () => {
  assert.deepEqual(vonGvKey(gvKey("hoehensatz", "hoehe", "wurzel")), { thema: "hoehensatz", kapitel: "hoehe", schritt: "wurzel" });
  assert.equal(vonGvKey("fv:linear:d:schnitt"), null);
  assert.equal(vonGvKey("gv:hoehensatz:hoehe"), null);
});

test("Verstanden ist ein Kapitel, wenn in einer Runde alle seine Fragen geschafft sind", () => {
  const k = kapitelVon("hoehensatz", "hoehe")!;
  const fragen = fragenVon(k).map((f) => gvKey("hoehensatz", "hoehe", f));
  assert.deepEqual(gvStand([]), { verstanden: [], begonnen: [] });
  assert.deepEqual(gvStand([{ antworten: [{ key: fragen[0], wahl: GLEICH }] }]), { verstanden: [], begonnen: ["hoehensatz:hoehe"] });
  const alleDa = fragen.map((key, i) => ({ key, wahl: i === 0 ? SPAETER : GLEICH }));
  assert.deepEqual(gvStand([{ antworten: alleDa }]), { verstanden: ["hoehensatz:hoehe"], begonnen: [] });
  // über zwei Runden verteilt zählt nicht als verstanden
  assert.deepEqual(gvStand([{ antworten: alleDa.slice(0, 1) }, { antworten: alleDa.slice(1) }]).verstanden, []);
  // einmal verstanden bleibt verstanden, fremde Karten stören nicht
  assert.deepEqual(gvStand([{ antworten: alleDa }, { antworten: alleDa.slice(0, 1) }, { antworten: [{ key: "fv:linear:d:schnitt", wahl: GLEICH }] }]), { verstanden: ["hoehensatz:hoehe"], begonnen: [] });
});

test("Server: wer es sieht, Kapitel starten und speichern", async () => {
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
  const s = neu("Vera Test", 8, ["Mathematik"]);
  assert.deepEqual(sp.geometrieWahl(s, heute), { grund: "Stoff der 4. Klasse" }, "4. Klasse mit Mathematik: ganz oben");
  assert.deepEqual(sp.geometrieWahl(neu("Leo Test", 9, ["Mathematik"]), heute), {}, "5. Klasse: unter „Weitere Spiele“");
  assert.equal(sp.geometrieWahl(neu("Ida Test", 7, ["Mathematik"]), heute), null, "3. Klasse ohne Anlass nicht");
  assert.equal(sp.geometrieWahl(neu("Ben Test", 8, ["Englisch"]), heute), null, "ohne Mathematik nicht");
  // steht das Thema im Stoff, auch früher und mit dem Grund
  const jung = neu("Mia Test", 7, ["Mathematik"]);
  repo.addTest({ student_id: jung.id, date: "2026-12-14", subject: "Mathematik", kind: "Schularbeit", topic: "Höhensatz", grade: null, points: null, max_points: null, notes: "", skill_ids: ["mathe.pythagoras.hoehensatz"], status: "geplant" });
  assert.deepEqual(sp.geometrieWahl(jung, heute), { grund: "Schularbeit in 5 Tagen" });

  assert.deepEqual(sp.geometrieStand(s.id), { verstanden: [], begonnen: [] });
  const r = sp.starteRunde(s, "geometrie", { heute, geometrie: { thema: "hoehensatz", kapitel: "hoehe" } });
  const fragen = fragenVon(kapitelVon("hoehensatz", "hoehe")!);
  assert.deepEqual(r.karten.map((k) => k.key), fragen.map((f) => gvKey("hoehensatz", "hoehe", f)));
  sp.beendeRunde(s.id, r.rundeId, [{ key: r.karten[0].key, wahl: GLEICH }]);
  assert.deepEqual(sp.geometrieStand(s.id), { verstanden: [], begonnen: ["hoehensatz:hoehe"] });
  const r2 = sp.starteRunde(s, "geometrie", { heute, geometrie: { thema: "hoehensatz", kapitel: "hoehe" } });
  sp.beendeRunde(
    s.id,
    r2.rundeId,
    r2.karten.map((k, i) => ({ key: k.key, wahl: i === 0 ? SPAETER : GLEICH })),
  );
  assert.deepEqual(sp.geometrieStand(s.id), { verstanden: ["hoehensatz:hoehe"], begonnen: [] });
  assert.equal(sp.GV_KAPITEL, THEMEN.reduce((n, t) => n + t.kapitel.length, 0));
  assert.equal(sp.starteRunde(s, "geometrie", { heute, geometrie: { thema: "hoehensatz", kapitel: "gibtsnicht" } }).karten.length, 0);
  assert.ok(!sp.spielVorschlaege(s, { heute }).some((v) => v.art === "geometrie"), "keine Kachel bei den Fächern");

  // sind alle Kapitel verstanden, rückt die Kachel in der 4. Klasse zu den weiteren Spielen
  for (const k of THEMEN[0].kapitel) {
    const runde = sp.starteRunde(s, "geometrie", { heute, geometrie: { thema: "hoehensatz", kapitel: k.id } });
    sp.beendeRunde(
      s.id,
      runde.rundeId,
      runde.karten.map((c) => ({ key: c.key, wahl: GLEICH })),
    );
  }
  assert.equal(sp.geometrieStand(s.id).verstanden.length, sp.GV_KAPITEL);
  assert.deepEqual(sp.geometrieWahl(s, heute), {});
  // die Fähigkeit steht im Lehrplan der App und im Lernstand
  const { THEMEN: ALLE } = await import("./themen");
  assert.ok(ALLE.some((t) => t.id === "mathe.pythagoras.hoehensatz"));
});
