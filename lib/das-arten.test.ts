/**
 * „das oder dass: welche Art?“ (lib/das-arten.ts, niko 2026-12-21): jeder Satz liest sich, „dass“ ist immer die
 * Konjunktion und nie etwas anderes, jede Lücke bringt ihre Art-Karte gleich dahinter mit, und eine Runde zählt für
 * das/dass im Lernstand. Ohne KI.
 */
import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";

const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const HEUTE = "2026-12-21";

test("Sätze: lesen sich, dass = Konjunktion, Artikel vor dem Nomen, Relativpronomen nach Beistrich und Nomen", async () => {
  const d = await import("./das-arten");
  const fehler: string[] = [];
  const texte = new Set<string>();
  for (const zeile of d.DAS_SAETZE) {
    const stellen = d.leseDasSatz(zeile);
    if (!stellen.length) fehler.push(`nichts markiert: ${zeile}`);
    const text = stellen[0]?.text ?? "";
    if (texte.has(text)) fehler.push(`doppelt: ${text}`);
    texte.add(text);
    if (!/^[A-ZÄÖÜ]/.test(text) || !/[.!?]$/.test(text)) fehler.push(`Satzanfang oder -ende: ${text}`);
    for (const s of stellen) {
      if (`${s.vor}${s.wort}${s.nach}` !== text) fehler.push(`Stelle von „${s.wort}“ in ${text}`);
      const w = s.wort.toLowerCase();
      if ((w === "dass") !== (s.art === "k")) fehler.push(`dass und Konjunktion gehören zusammen: ${text}`);
      if (s.vor && /^[A-ZÄÖÜ]/.test(s.wort) && !/[.!?]\s*$/.test(s.vor)) fehler.push(`groß mitten im Satz: ${s.wort} (${text})`);
      if (s.art === "a") {
        if (!s.nomen || !/^[A-ZÄÖÜ]/.test(s.nomen)) fehler.push(`Artikel ohne Nomen: ${text}`);
        else if (!s.nach.includes(s.nomen)) fehler.push(`Nomen „${s.nomen}“ steht nicht danach: ${text}`);
      }
      if (s.art === "r") {
        if (!s.nomen || !s.vor.includes(s.nomen)) fehler.push(`Bezugswort „${s.nomen}“ fehlt davor: ${text}`);
        if (!s.vor.includes(",")) fehler.push(`kein Beistrich vor dem Relativsatz: ${text}`);
      }
      if (s.art === "d" && s.nomen) fehler.push(`Demonstrativpronomen mit Nomen: ${text}`);
    }
  }
  assert.deepEqual(fehler, []);
  // nikos Übungssatz ist dabei, mit allen vier Arten in seiner Reihenfolge
  const uebung = d.DAS_SAETZE.map(d.leseDasSatz).find((st) => st[0].text.startsWith("Ich weiß, dass das Buch, das du hast"));
  assert.deepEqual(uebung?.map((s) => s.art), ["k", "a", "r", "d"]);
});

test("Karten: je Lücke zwei hintereinander, genug je Art und Stufe, Regeln mit der Probe", async () => {
  const d = await import("./das-arten");
  const alle = d.dasArtKandidaten();
  const fehler: string[] = [];
  const keys = new Set<string>();
  for (const k of alle) {
    for (const karte of [k.karte, ...(k.folge ?? [])]) {
      if (keys.has(karte.key)) fehler.push(`doppelter Key ${karte.key}`);
      keys.add(karte.key);
      if (!karte.faecher.includes(karte.richtig)) fehler.push(`${karte.key}: Antwort nicht unter den Fächern`);
      if (!karte.regel) fehler.push(`${karte.key}: keine Regel`);
    }
    if (d.istDasDass(k.karte.einsatz ?? "")) {
      assert.equal(k.karte.form, "wischen");
      assert.deepEqual(k.karte.faecher, ["das", "dass"]);
      assert.equal(k.folge?.length, 1);
      assert.equal(k.folge![0].form, "kacheln");
      assert.equal(k.folge![0].mitte, k.karte.einsatz);
      // die Art-Karte zeigt den ganzen Satz, die Lücke ist gefüllt
      assert.equal(`${k.folge![0].vor}${k.folge![0].mitte}${k.folge![0].nach}`, k.karte.loesung);
    } else {
      assert.equal(k.karte.form, "kacheln");
      assert.equal(k.stufe, 3);
    }
  }
  assert.deepEqual(fehler, []);
  const artKarten = alle.map((k) => k.folge?.[0] ?? k.karte);
  for (const art of d.ART_FAECHER) assert.ok(artKarten.filter((k) => k.richtig === art).length >= 20, `${art}: zu wenige`);
  for (const s of [0, 1, 2, 3]) assert.ok(alle.filter((k) => k.stufe === s).length >= 15, `Stufe ${s}: zu wenige`);

  // die Proben aus nikos Erklärung
  const karte = (anfang: string, n = 0) => {
    const st = d.DAS_SAETZE.map(d.leseDasSatz).find((x) => x[0].text.startsWith(anfang))!;
    return { s: st[n], w: d.schreibKarte(st[n]), a: d.artKarte(st[n]) };
  };
  const dass = karte("Ich weiß, dass du kommst");
  assert.match(dass.a.regel, /„Ich weiß, welches du kommst“ ergibt keinen Sinn/);
  assert.match(dass.w.regel, /zwei s/);
  assert.match(karte("Das Haus, das dort steht", 1).a.regel, /bezieht sich auf „Haus“/);
  assert.match(karte("Das Haus ist alt").a.regel, /Nomen „Haus“/);
  assert.match(karte("Das glaube ich nicht").a.regel, /„dieses“ einsetzen: Demonstrativpronomen/);
  assert.match(karte("Der Film, von dem").a.regel, /„welchem“ einsetzen/);
  assert.match(karte("Von dem weiß").a.regel, /„diesem“ einsetzen/);
  assert.equal(karte("Das glaube ich nicht").a.auftrag, "Welche Art ist „das“ hier?");
});

test("Runde: Ketten bleiben zusammen, ein Satz nur einmal, zählt für das/dass; im Stoff vor dem alten Spiel", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const sp = await import("./lernspiele");
  const teacher = repo.listTeachers()[0];
  const id = repo.createStudent({
    name: "Jonas Test", grade: 8, klasse: 4, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Deutsch"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  const student = repo.getStudent(id)!;
  const r = sp.starteRunde(student, "dasart", { heute: HEUTE, rng: rng(5) });
  assert.ok(!("fehler" in r));
  assert.equal(r.karten.length, 12);
  for (let i = 0; i < r.karten.length; i++) {
    const k = r.karten[i];
    if (k.form === "wischen") {
      const naechste = r.karten[i + 1];
      assert.equal(naechste?.form, "kacheln", "nach dem Einsetzen kommt die Art");
      assert.equal(naechste.key.replace(/a$/, "w"), k.key);
    }
  }
  const saetze = r.karten.map((k) => k.key.split("#")[0]);
  const ketten = r.karten.filter((k) => k.form === "wischen" || !r.karten.some((w) => w.form === "wischen" && w.key.replace(/w$/, "a") === k.key));
  assert.equal(new Set(ketten.map((k) => k.key.split("#")[0])).size, ketten.length, saetze.join("\n"));
  const e = sp.beendeRunde(student.id, r.rundeId, r.karten.map((k) => ({ key: k.key, wahl: k.richtig })));
  assert.ok(e && !("fehler" in e));
  assert.equal(sp.skillFuerSpiel(student, "dasart", HEUTE), "deutsch.recht.dasdass");
  assert.deepEqual(sp.spieleZuSkills(["deutsch.recht.dasdass"]).slice(0, 2), ["dasart", "dasdass"]);
  const arten = sp.spielVorschlaege(student, { heute: HEUTE }).map((x) => x.art);
  assert.ok(arten.includes("dasart") && arten.indexOf("dasart") < arten.indexOf("dasdass"), arten.join());
});
