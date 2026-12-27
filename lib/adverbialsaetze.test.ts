/**
 * „Adverbialsätze erkennen“ (lib/adverbialsaetze.ts, niko 2026-12-27): jeder Satz liest sich, der markierte Gliedsatz
 * steht mit Beistrich da, jede Art hat genug Sätze, die Kacheln passen zur Stufe, kein Adversativsatz, und eine Runde
 * zählt für die Adverbialsätze im Lernstand. Ohne KI.
 */
import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";

const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const HEUTE = "2026-12-27";

test("Sätze: lesen sich, Gliedsatz mit Beistrich abgetrennt, Attributsatz hängt am Nomen davor", async () => {
  const a = await import("./adverbialsaetze");
  const fehler: string[] = [];
  const texte = new Set<string>();
  for (const zeile of a.ADVERBIAL_SAETZE) {
    const stellen = a.leseAdvSatz(zeile);
    if (!stellen.length) fehler.push(`nichts markiert: ${zeile}`);
    const text = stellen[0]?.text ?? "";
    if (texte.has(text)) fehler.push(`doppelt: ${text}`);
    texte.add(text);
    if (!/^[A-ZÄÖÜ]/.test(text) || !/[.!?]$/.test(text)) fehler.push(`Satzanfang oder -ende: ${text}`);
    if (/[[\]{}]/.test(text)) fehler.push(`Klammer übrig: ${text}`);
    for (const s of stellen) {
      if (`${s.vor}${s.satz}${s.nach}` !== text) fehler.push(`Stelle von „${s.satz}“ in ${text}`);
      if (s.vor && !/,\s$/.test(s.vor)) fehler.push(`kein Beistrich vor „${s.satz}“: ${text}`);
      if (!/^[,.!?]/.test(s.nach)) fehler.push(`kein Beistrich nach „${s.satz}“: ${text}`);
      if (s.vor && /^[A-ZÄÖÜ]/.test(s.satz) && !/^(Lisa|Tom|Max|Ben|Mia|Lea|Lena|Mama|Papa|Opa)\b/.test(s.satz)) fehler.push(`groß mitten im Satz: ${s.satz}`);
      if (s.art === "n" && s.sonst === "a" && (!s.nomen || !s.vor.includes(s.nomen))) fehler.push(`Attributsatz ohne Nomen davor: ${text}`);
      if (s.art !== "n" && s.nomen) fehler.push(`Nomen nur beim Attributsatz: ${text}`);
      // niko: „kein Adversativsatz“, also „während“ nur für die Zeit und kein „wohingegen“
      if (/^(wohingegen|wogegen)\b/i.test(s.satz) || (/^während\b/i.test(s.satz) && s.art !== "t")) fehler.push(`Adversativsatz: ${text}`);
    }
  }
  assert.deepEqual(fehler, []);
  assert.ok(!Object.values(a.ADV_NAME).some((n) => /Adversativ/.test(n)));
});

test("Karten: genug je Art und Stufe, Kacheln passen zur Stufe, Regeln mit Frage und Bindewort", async () => {
  const a = await import("./adverbialsaetze");
  const alle = a.adverbialKandidaten();
  const fehler: string[] = [];
  const keys = new Set<string>();
  for (const { karte, stufe } of alle) {
    if (keys.has(karte.key)) fehler.push(`doppelter Key ${karte.key}`);
    keys.add(karte.key);
    if (karte.form !== "kacheln") fehler.push(`${karte.key}: keine Kacheln`);
    if (!karte.faecher.includes(karte.richtig)) fehler.push(`${karte.key}: Antwort nicht unter den Kacheln`);
    if (karte.faecher.length < 3 || karte.faecher.length > a.ADV_KACHELN_MAX) fehler.push(`${karte.key}: ${karte.faecher.length} Kacheln`);
    if (new Set(karte.faecher).size !== karte.faecher.length) fehler.push(`${karte.key}: Kachel doppelt`);
    // feste Reihenfolge: jede Art steht immer am selben Platz
    const idx = karte.faecher.map((f) => Object.values(a.ADV_NAME).indexOf(f));
    if (idx.some((x, i) => i > 0 && x <= idx[i - 1])) fehler.push(`${karte.key}: Kacheln nicht in fester Reihenfolge`);
    if (stufe === 0 && karte.faecher.join() !== "Temporalsatz,Kausalsatz,Konditionalsatz") fehler.push(`${karte.key}: Stufe 0 hat ${karte.faecher}`);
    if (stufe === 1 && karte.faecher.length !== 6) fehler.push(`${karte.key}: Stufe 1 hat ${karte.faecher}`);
    if (stufe === 3 && !karte.faecher.includes("kein Adverbialsatz")) fehler.push(`${karte.key}: Stufe 3 ohne „kein Adverbialsatz“`);
    if (stufe < 3 && karte.faecher.includes("kein Adverbialsatz")) fehler.push(`${karte.key}: „kein Adverbialsatz“ vor Stufe 3`);
    if (!karte.regel.includes(karte.richtig === "kein Adverbialsatz" ? "kein Adverbialsatz" : karte.richtig)) fehler.push(`${karte.key}: Regel ohne die Art`);
    if (karte.mitte === undefined || !karte.auftrag) fehler.push(`${karte.key}: nicht markiert`);
  }
  assert.deepEqual(fehler, []);
  for (const art of a.ADV_ARTEN) {
    const n = alle.filter((k) => k.karte.richtig === a.ADV_NAME[art]).length;
    assert.ok(n >= (art === "l" ? 6 : 10), `${a.ADV_NAME[art]}: nur ${n}`);
  }
  for (const s of [0, 1, 2, 3]) assert.ok(alle.filter((k) => k.stufe === s).length >= 20, `Stufe ${s}: zu wenige`);

  const karte = (anfang: string, n = 0) => {
    const st = a.ADVERBIAL_SAETZE.map(a.leseAdvSatz).find((x) => x[0].text.startsWith(anfang))!;
    return a.advKarte(st[n]);
  };
  assert.match(karte("Wir bleiben drinnen, weil").regel, /^„weil“ nennt den Grund \(Warum\?\): Kausalsatz \(Grund\)\.$/);
  assert.match(karte("Wenn du mir hilfst").regel, /Probe: „falls“ passt/);
  assert.match(karte("Er lief so schnell").regel, /^„so …, dass“ nennt die Folge/);
  assert.match(karte("Um fit zu bleiben").regel, /^„um … zu“ nennt den Zweck.*Infinitivgruppe/);
  assert.match(karte("Er tat so, als ob").regel, /^„als ob“ sagt, wie/);
  assert.match(karte("Immer wenn es donnert").regel, /Temporalsatz.*keine Bedingung/);
  assert.match(karte("Ich erinnere mich gern an die Zeit").regel, /am Nomen „Zeit“.*kein Adverbialsatz/);
  assert.match(karte("Ich weiß, dass du kommst").regel, /Objektsatz/);
  assert.match(karte("Wer zu spät kommt").regel, /Subjektsatz/);
  assert.equal(karte("Wer zu spät kommt").kurz, "wer");
  assert.equal(karte("Immer wenn").kurz, "immer wenn");
  // der Hinweis einer Zeile gehört zum letzten Gliedsatz
  assert.doesNotMatch(karte("Wenn du willst").regel, /„wie“/);
  assert.match(karte("Wenn du willst", 1).regel, /„wie“ sieht nach Art und Weise aus/);
  // dieselbe Karte hat immer dieselben Kacheln
  assert.deepEqual(karte("Ich frage mich, warum").faecher, karte("Ich frage mich, warum").faecher);
});

test("Runde: ein Satz nur einmal, Kacheln, zählt für die Adverbialsätze; im Stoff zuerst, zum Üben ab der 3. Klasse", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const sp = await import("./lernspiele");
  const a = await import("./adverbialsaetze");
  const teacher = repo.listTeachers()[0];
  const neu = (grade: number) =>
    repo.getStudent(
      repo.createStudent({
        name: `Lea Test ${grade}`, grade, klasse: grade - 4, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Deutsch"],
        current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
      }),
    )!;
  const student = neu(8);
  const r = sp.starteRunde(student, "adverbial", { heute: HEUTE, rng: rng(7) });
  assert.ok(!("fehler" in r));
  assert.equal(r.karten.length, 12);
  assert.ok(r.karten.every((k) => k.form === "kacheln" && k.mitte));
  const saetze = r.karten.map((k) => k.key.split("#")[0]);
  assert.equal(new Set(saetze).size, saetze.length, saetze.join("\n"));
  const e = sp.beendeRunde(student.id, r.rundeId, r.karten.map((k) => ({ key: k.key, wahl: k.richtig })));
  assert.ok(e && !("fehler" in e));
  assert.equal(sp.skillFuerSpiel(student, "adverbial", HEUTE), a.ADVERBIAL_SKILL);
  assert.deepEqual(sp.spieleZuSkills([a.ADVERBIAL_SKILL]), ["adverbial", "satzteile", "quizdeutsch"]);

  // Schularbeit mit Adverbialsätzen: das Spiel steht ganz vorn
  repo.addTest({ student_id: student.id, date: "2027-01-08", subject: "Deutsch", kind: "Schularbeit", topic: "Adverbialsätze", grade: null, points: null, max_points: null, notes: "", skill_ids: [a.ADVERBIAL_SKILL], title: "Deutsch-Schularbeit", status: "geplant" });
  const v = sp.spielVorschlaege(student, { heute: HEUTE });
  assert.deepEqual([v[0].art, v[0].quelle], ["adverbial", "pruefung"]);

  // ohne Stoff zum Üben ab der 7. Schulstufe, nicht davor
  assert.ok(sp.spielVorschlaege(neu(7), { heute: HEUTE }).some((x) => x.art === "adverbial"));
  assert.ok(!sp.spielVorschlaege(neu(6), { heute: HEUTE }).some((x) => x.art === "adverbial"));
});

test("Lehrplan: die Fähigkeit gibt es, ein Stoffzettel mit „Adverbialsätze“ findet sie", async () => {
  const { THEMEN, SUCHWOERTER } = await import("./themen");
  const t = THEMEN.find((x) => x.id === "deutsch.satz.adverbialsaetze");
  assert.ok(t, "Fähigkeit fehlt");
  assert.equal(t!.subject, "Deutsch");
  assert.ok(SUCHWOERTER["deutsch.satz.adverbialsaetze"]?.includes("Kausalsatz"));
});
