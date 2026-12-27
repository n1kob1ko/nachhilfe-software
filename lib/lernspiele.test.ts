/**
 * Lernspiele (lib/lernspiele.ts, lib/lernspiele-karten.ts): Karten aus den Banken, Auswahl nach Stoff, Zählen nur der
 * ersten Wahl, Lernstand schwächer als eine Übung. Alle Namen sind erfunden; keine KI.
 */
import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";

async function setup(o: { grade?: number; subjects?: string[] } = {}) {
  const { db, resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const sp = await import("./lernspiele");
  const teacher = repo.listTeachers()[0];
  const id = repo.createStudent({
    name: "Mira Test", grade: o.grade ?? 7, klasse: 3, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: o.subjects ?? ["Deutsch"],
    current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "",
  });
  const student = repo.getStudent(id)!;
  return { db, repo, sp, student };
}

/** fester Zufall, damit Runden gleich bleiben */
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

test("Karten: jede Karte hat ihre Antwort unter den Fächern, Fächer in fester Reihenfolge, Satz ergibt die Lösung", async () => {
  const k = await import("./lernspiele-karten");
  for (const art of ["artikel", "praepositionen", "deklination"] as const) {
    const alle = k.kandidaten(art);
    assert.ok(alle.length > 50, `${art}: genug Karten (${alle.length})`);
    for (const { karte } of alle) {
      assert.ok(karte.faecher.includes(karte.richtig), `${karte.key}: Antwort unter den Fächern`);
      assert.ok(karte.regel.length > 10);
      if (art === "praepositionen") assert.equal(`${karte.vor.trimEnd()} ${karte.richtig} ${karte.nach}`, karte.loesung);
      if (art === "deklination") assert.equal(`${karte.vor}${karte.richtig.slice(1)}${karte.nach}`, karte.loesung);
    }
    const reihe = art === "artikel" ? ["der", "die", "das"] : art === "praepositionen" ? ["der", "die", "das", "dem", "den"] : ["-e", "-en", "-er", "-es", "-em"];
    for (const { karte } of alle) assert.deepEqual([...karte.faecher].sort((a, b) => reihe.indexOf(a) - reihe.indexOf(b)), karte.faecher);
  }
});

test("Neue Deutsch-Spiele: Karten aus Generator und Banken, je Karte eine eindeutige Antwort", async () => {
  const k = await import("./lernspiele-karten");
  const zahl = { faelle: 400, dasdass: 300, satzteile: 400, perfekt: 100, praeteritum: 90 } as const;
  for (const art of ["faelle", "dasdass", "satzteile", "perfekt", "praeteritum"] as const) {
    const alle = k.kandidaten(art);
    assert.ok(alle.length >= zahl[art], `${art}: genug Karten (${alle.length})`);
    assert.equal(new Set(alle.map((c) => c.karte.key)).size, alle.length, `${art}: keine Karte doppelt`);
    for (const { karte } of alle) {
      assert.ok(karte.faecher.includes(karte.richtig), `${karte.key}: Antwort unter den Kisten`);
      assert.equal(new Set(karte.faecher).size, karte.faecher.length, `${karte.key}: keine Kiste doppelt`);
      assert.ok(karte.regel.length > 10 && karte.loesung.length > 3 && (karte.kurz ?? "").length > 0, karte.key);
      assert.ok(!/___|\s{2,}/.test(karte.vor + (karte.mitte ?? "") + karte.nach), `${karte.key}: keine offene Lücke im Satz`);
    }
  }
  // Fälle: vier feste Kisten, der markierte Teil steht genau so im Satz, alle vier Fälle kommen vor
  const faelle = k.kandidaten("faelle");
  for (const { karte } of faelle) {
    assert.deepEqual(karte.faecher, ["Nominativ", "Genitiv", "Dativ", "Akkusativ"]);
    assert.ok(karte.mitte && karte.key.endsWith(`${karte.vor}${karte.mitte}${karte.nach}|${karte.mitte}`));
  }
  assert.equal(new Set(faelle.map((c) => c.karte.richtig)).size, 4);
  assert.deepEqual(k.kandidaten("faelle").map((c) => c.karte.key), faelle.map((c) => c.karte.key), "dieselben Karten bei jedem Aufruf");

  // das/dass: je Lücke eine Karte, die andere Lücke ist gefüllt, Großschreibung am Satzanfang bleibt
  const zwei = k.dasDassKarten({ q: "Setze „das“ oder „dass“ ein: ___ Kind, ___ dort spielt, weiß, ___ es regnet.", blanks: [["Das"], ["das"], ["dass"]], solution: "Das Kind, das dort spielt, weiß, dass es regnet.", hint: "Ersatzprobe", explanation: "", errors: {} });
  assert.deepEqual(zwei.map((c) => [c.vor, c.nach, c.richtig, c.einsatz]), [
    ["", "Kind, das dort spielt, weiß, dass es regnet.", "das", "Das"],
    ["Das Kind, ", "dort spielt, weiß, dass es regnet.", "das", "das"],
    ["Das Kind, das dort spielt, weiß, ", "es regnet.", "dass", "dass"],
  ]);
  assert.match(zwei[2].regel, /passt hier nicht.*zwei s/);
  assert.equal(new Set(zwei.map((c) => c.key)).size, 3);

  // Hauptsatz oder Gliedsatz: beide Teile als Karte, das Satzzeichen ist nicht markiert, die Regel nennt das Einleitewort
  const [gs, hs] = k.satzteilKarten({ parts: [{ text: "Weil es regnet,", type: "GS" }, { text: "bleiben wir daheim.", type: "HS" }] } as Parameters<typeof k.satzteilKarten>[0]);
  assert.deepEqual([gs.vor, gs.mitte, gs.nach, gs.richtig], ["", "Weil es regnet", ", bleiben wir daheim.", "Gliedsatz"]);
  assert.deepEqual([hs.vor, hs.mitte, hs.nach, hs.richtig], ["Weil es regnet, ", "bleiben wir daheim", ".", "Hauptsatz"]);
  assert.match(gs.regel, /beginnt mit „weil“/);
  assert.match(hs.regel, /kann allein stehen/);

  // Perfekt: die Lücke ist das Hilfsverb, das Partizip steht schon da; die Kiste heißt „sein“, eingesetzt wird „bin“
  const pf = k.perfektKarte({ q: "Setze das Verb im Perfekt ein: Ich ___ gestern früh ins Bett ___. (gehen)", blanks: [["bin"], ["gegangen"]], solution: "Ich bin gestern früh ins Bett gegangen.", hint: "h", errors: {} })!;
  assert.deepEqual([pf.vor, pf.nach, pf.richtig, pf.einsatz, pf.hinweis], ["Ich ", "gestern früh ins Bett gegangen.", "sein", "bin", "(gehen)"]);
  assert.match(pf.regel, /„gehen“ bildet das Perfekt mit „sein“: bin … gegangen/);
  const perfekt = k.kandidaten("perfekt");
  const mitSein = perfekt.filter((c) => c.karte.richtig === "sein").length;
  assert.ok(mitSein >= 50 && perfekt.length - mitSein >= 45, `haben und sein etwa gleich oft (${mitSein} von ${perfekt.length})`);
  // Verben, die in Österreich mit „sein“ und in Deutschland mit „haben“ stehen, sind nicht im Spiel
  for (const { karte } of perfekt) assert.doesNotMatch(karte.hinweis ?? "", /\((sitzen|liegen|stehen|schwimmen|hängen)\)/);

  // Präteritum: die richtige Form und zwei falsche aus der Fehlerliste; was im Satz auch stimmen könnte, ist keine Kiste
  const pr = k.praeteritumKarte({ q: "Setze das Verb im Präteritum ein: Er ___ letzte Woche leider krank. (sein)", blanks: [["war"]], solution: "Er war letzte Woche leider krank.", hint: "h", errors: { wurde: "x", ware: "x", ist: "x" } })!;
  assert.equal(pr.faecher.length, 3);
  assert.ok(pr.faecher.includes("war") && !pr.faecher.includes("wurde"));
  assert.equal(k.praeteritumKarte({ q: "Setze das Verb im Präteritum ein: Ich ___ das Fenster. (schließen)", blanks: [["schloss"]], solution: "Ich schloss das Fenster.", hint: "h", errors: { schloß: "x", schließte: "x" } }), null, "nur eine falsche Form übrig: keine Karte");
  for (const { karte } of k.kandidaten("praeteritum")) assert.equal(karte.faecher.length, 3);
});

test("Neue Deutsch-Spiele: Runden sind gemischt, Teile desselben Satzes kommen nicht zusammen", async () => {
  const k = await import("./lernspiele-karten");
  for (const art of ["faelle", "dasdass", "satzteile", "perfekt", "praeteritum"] as const) {
    for (const lernstand of [null, 0.3, 0.9]) {
      const r = k.waehleKarten(art, { stufen: k.stufenFuer(art, 6, lernstand), rng: rng(11) });
      assert.equal(r.length, 12, art);
      assert.equal(new Set(r.map((c) => c.key)).size, 12);
      const je = new Map<string, number>();
      for (const c of r) je.set(c.richtig, (je.get(c.richtig) ?? 0) + 1);
      if (art !== "praeteritum") {
        const zweiKisten = r[0].faecher.length === 2;
        assert.ok(Math.max(...je.values()) <= (zweiKisten ? 7 : 6), `${art}: ${JSON.stringify([...je])}`);
        if (zweiKisten) assert.ok(Math.min(...je.values()) >= 5 && je.size === 2, `${art}: beide Kisten kommen oft vor ${JSON.stringify([...je])}`);
      }
      if (art === "satzteile") assert.equal(new Set(r.map((c) => c.key.split("#")[0])).size, 12, "nie beide Teile eines Satzes");
      if (art === "dasdass") assert.equal(new Set(r.map((c) => c.loesung)).size, 12, "nie zwei Lücken desselben Satzes");
    }
  }
  // wer beim Perfekt unsicher ist, bekommt trotzdem Karten mit „sein“
  assert.deepEqual(k.stufenFuer("perfekt", 5, 0.2), [1, 2]);
});

test("Regeln: nur, was für die Karte stimmt", async () => {
  const k = await import("./lernspiele-karten");
  const bank = [
    { word: "Tür", article: "die" as const, tags: ["Einfach"] },
    { word: "Haustür", article: "die" as const, tags: ["Einfach"] },
    { word: "Sprung", article: "der" as const, tags: ["Einfach"] },
    { word: "Zeitung", article: "die" as const, tags: ["Einfach"] },
  ];
  assert.match(k.artikelRegel(bank[1], bank), /die Tür → die Haustür/);
  assert.match(k.artikelRegel(bank[3], bank), /-ung/);
  // „der Sprung“ endet auf -ung, ist aber nicht „die“: keine Endungsregel
  assert.doesNotMatch(k.artikelRegel(bank[2], bank), /-ung/);
  const p = { prefix: "Wir spielen mit ", noun: "Katze", article: "die" as const, suffix: ".", options: ["dem", "den", "der", "die"], correct: "der", kasus: "Dativ" as const, solution: "Wir spielen mit der Katze." };
  assert.match(k.praepositionRegel(p), /„mit“ verlangt immer den Dativ: mit der Katze/);
  assert.match(k.praepositionRegel({ ...p, prefix: "Ich gehe in ", noun: "Park", article: "der", correct: "den", kasus: "Akkusativ", solution: "Ich gehe in den Park." }), /Wohin\? .* Akkusativ: in den Park/);
  const d = { prefix: "Wir folgen dem erfahren", middle: " Reiseleiter", suffix: ".", options1: ["-e", "-en", "-er", "-em"], correct1: "-en", options2: ["-", "-s", "-es", "-en"], correct2: "-", solution: "Wir folgen dem erfahrenen Reiseleiter." };
  assert.match(k.deklinationRegel(d), /Nach „dem“ endet das Adjektiv immer auf -en/);
  assert.match(k.deklinationRegel({ ...d, prefix: "Ein fremd", middle: " Passant", suffix: " fragt.", correct1: "-er", solution: "Ein fremder Passant fragt." }), /der Passant → ein fremder Passant/);
  assert.match(k.deklinationRegel({ ...d, prefix: "Kalt", middle: " Wasser", suffix: " ist gut.", correct1: "-es", solution: "Kaltes Wasser ist gut." }), /das → Kaltes/);
});

test("Runde: zwölf verschiedene Karten, keine Antwort öfter als in der Hälfte, Fehler kommen wieder", async () => {
  const k = await import("./lernspiele-karten");
  for (const art of ["artikel", "praepositionen", "deklination"] as const) {
    const r = k.waehleKarten(art, { stufen: k.stufenFuer(art, 7, null), rng: rng(7) });
    assert.equal(r.length, 12);
    assert.equal(new Set(r.map((c) => c.key)).size, 12);
    const je = new Map<string, number>();
    for (const c of r) je.set(c.richtig, (je.get(c.richtig) ?? 0) + 1);
    assert.ok(Math.max(...je.values()) <= 6, `${art}: ${JSON.stringify([...je])}`);
  }
  const alle = k.kandidaten("praepositionen");
  const fehler = [alle[3].karte.key, alle[8].karte.key];
  const r = k.waehleKarten("praepositionen", { stufen: [1, 2], wiederholen: fehler, rng: rng(3) });
  for (const f of fehler) assert.ok(r.some((c) => c.key === f), "frühere Fehler sind dabei");
  // die Kleinen bekommen nur sehr leichte Wörter
  assert.deepEqual(k.stufenFuer("artikel", 2, null), [0]);
  assert.deepEqual(k.stufenFuer("praepositionen", 7, 0.3), [1]);
});

test("Vorschlag: Prüfung vor Stoff vor Lernstand; ohne passendes Fach kein Spiel", async () => {
  const { repo, sp, student } = await setup();
  const heute = "2026-11-11";
  let v = sp.spielVorschlaege(student, { heute });
  assert.equal(v[0].quelle, "fach", "ohne Stoff: Deutsch als Fach");
  assert.deepEqual(v.map((x) => x.art), ["praepositionen", "deklination", "faelle", "dasart", "dasdass", "satzteile", "adverbial", "satzbau", "stilmittel", "perfekt", "praeteritum", "wortschatz", "artikel", "quizdeutsch"]);

  repo.addTest({ student_id: student.id, date: "2026-11-20", subject: "Deutsch", kind: "Schularbeit", topic: "Fälle", grade: null, points: null, max_points: null, notes: "", skill_ids: ["deutsch.grammatik.faelle"], title: "2. Deutsch-Schularbeit", status: "geplant" });
  v = sp.spielVorschlaege(student, { heute, lernstand: new Map([["deutsch.grammatik.artikel", 0.4]]) });
  // „Die vier Fälle“ auf dem Stoffzettel: zuerst Fälle bestimmen, dann der Fall nach der Präposition
  assert.deepEqual(v.slice(0, 3).map((x) => [x.art, x.quelle]), [["faelle", "pruefung"], ["praepositionen", "pruefung"], ["artikel", "lernstand"]]);
  assert.equal(v.length, 14, "jedes Spiel nur einmal");
  assert.equal(v[0].grund, "2. Deutsch-Schularbeit in 9 Tagen");

  // Stoff führt zu den passenden Spielen, auch über eine Unterfähigkeit
  assert.deepEqual(sp.spieleZuSkills(["deutsch.grammatik.zeiten"]), ["perfekt", "praeteritum"]);
  assert.deepEqual(sp.spieleZuSkills(["deutsch.recht.dasdass.ersatzprobe", "deutsch.satz.satzreihe-gefuege"]), ["dasart", "dasdass", "satzteile", "satzbau"]);
  assert.deepEqual(sp.spieleZuSkills(["deutsch.vs.sprache.satzglieder"]), ["satzglieder", "satzbau"]);
  assert.deepEqual(sp.spieleZuSkills(["mathe.brueche.kuerzen"]), ["rechnen"]);
  assert.deepEqual(sp.spieleZuSkills(["mathe.geometrie.dreieck"]), []);
  // Volksschule: keine Fälle, kein das/dass, keine Satzlehre zum Weiterüben, Wortarten und Personalformen zuerst
  const klein = await setup({ grade: 4 });
  assert.deepEqual(klein.sp.spielVorschlaege(klein.student, { heute }).map((x) => x.art), ["wortarten", "konjugieren", "nomen", "gross", "satzglieder", "lernwoerter", "artikel", "satzbau", "praepositionen", "perfekt", "praeteritum", "wortschatz", "quizdeutsch"]);
  const erste = await setup({ grade: 2 });
  assert.deepEqual(erste.sp.spielVorschlaege(erste.student, { heute }).map((x) => x.art), ["wortarten", "konjugieren", "artikel", "quizdeutsch"]);

  // eine Prüfung in mehr als drei Wochen zählt noch nicht
  const ohne = await setup({ subjects: ["Biologie"] });
  ohne.repo.addTest({ student_id: ohne.student.id, date: "2026-12-30", subject: "Deutsch", kind: "Schularbeit", topic: "", grade: null, points: null, max_points: null, notes: "", skill_ids: ["deutsch.grammatik.artikel"], status: "geplant" });
  assert.deepEqual(ohne.sp.spielVorschlaege(ohne.student, { heute }), [], "nur Biologie und keine nahe Deutsch-Prüfung: kein Spiel");
  // mit Mathematik gibt es Kopfrechnen und den Zahlenstrahl zum Üben
  const mathe = await setup({ subjects: ["Mathematik"] });
  assert.deepEqual(mathe.sp.spielVorschlaege(mathe.student, { heute }).map((x) => [x.art, x.quelle]), [["rechnen", "fach"], ["quizmathe", "fach"], ["strahl", "fach"]]);
});

test("Runde zählt nur die erste Wahl, nur einmal, und geht schwach in den Lernstand", async () => {
  const { db, sp, student } = await setup();
  const { analyzeStudent } = await import("./service");
  const { rundeId, karten } = sp.starteRunde(student, "artikel", { rng: rng(11) });
  assert.equal(karten.length, 12);
  // 9 richtig, 3 falsch; eine fremde Karte zählt nicht
  const antworten = karten.map((k, i) => ({ key: k.key, wahl: i < 9 ? k.richtig : k.faecher.find((f) => f !== k.richtig)! }));
  antworten.push({ key: "artikel:Erfunden", wahl: "der" });
  const e = sp.beendeRunde(student.id, rundeId, antworten)!;
  assert.equal(e.richtig, 9);
  assert.equal(e.anzahl, 12);
  assert.equal(e.sterne, 2);
  assert.equal(e.nochmal.length, 3);
  // ein zweites Beenden ändert nichts
  const nochmal = sp.beendeRunde(student.id, rundeId, karten.map((k) => ({ key: k.key, wahl: k.richtig })))!;
  assert.equal(nochmal.richtig, 9);
  assert.equal(sp.beendeRunde(student.id + 99, rundeId, []), null, "fremde Runde");

  const stat = analyzeStudent(student.id)!.skills.find((s) => s.skill.id === "deutsch.grammatik.artikel")!;
  // 9/12 = 0,75 mit Gewicht 1,5 gegen den neutralen Anfang (0,5, Gewicht 1): 0,65
  assert.equal(Math.round(stat.mastery! * 100), 65);
  assert.equal(stat.evidence, 1.5);

  // die Fehler kommen in der nächsten Runde wieder
  const falsch = karten.slice(9).map((k) => k.key);
  assert.deepEqual(new Set(sp.offeneFehler(student.id, "artikel")), new Set(falsch));
  const zweite = sp.starteRunde(student, "artikel", { rng: rng(12) });
  for (const f of falsch) assert.ok(zweite.karten.some((k) => k.key === f));
  // solange die zweite Runde läuft, liegen sie dort: eine schon vorab geholte dritte (Endlos) wiederholt sie nicht noch einmal
  assert.deepEqual(sp.offeneFehler(student.id, "artikel"), []);
  const dritte = sp.starteRunde(student, "artikel", { rng: rng(13) });
  for (const f of falsch) assert.ok(!dritte.karten.some((k) => k.key === f));
  db().prepare("DELETE FROM spielrunden WHERE id = ?").run(dritte.rundeId);

  // eine nicht beendete Runde zählt nicht
  assert.equal(sp.spielBelege(student.id).length, 1);
  assert.equal((db().prepare("SELECT COUNT(*) AS n FROM spielrunden").get() as { n: number }).n, 2);
});

test("Serie: Tage am Stück bis heute oder gestern", async () => {
  const { db, sp, student } = await setup();
  const runde = (tag: string) =>
    db().prepare("INSERT INTO spielrunden (student_id, art, skill_id, anzahl, richtig, beendet_at) VALUES (?, 'artikel', 'deutsch.grammatik.artikel', 12, 10, ?)").run(student.id, `${tag} 10:00:00`);
  assert.equal(sp.serie(student.id, "2026-11-11"), 0);
  runde("2026-11-09");
  runde("2026-11-10");
  assert.equal(sp.serie(student.id, "2026-11-11"), 2, "heute noch nicht gespielt: die Serie hält bis gestern");
  runde("2026-11-11");
  assert.equal(sp.serie(student.id, "2026-11-11"), 3);
  assert.equal(sp.serie(student.id, "2026-11-13"), 0);
  const u = sp.spielUebersicht(student.id, "2026-11-11");
  assert.equal(u.runden.length, 3);
});

test("Endlos-Modus: Runden hängen am ersten, die letzte zählt nur beantwortete Karten, der Rekord ist der beste Stand", async () => {
  const { db, sp, student } = await setup();
  const heute = "2026-11-12";
  const a = sp.starteRunde(student, "artikel", { rng: rng(5), heute, endlos: "neu" });
  assert.equal(a.endlos, a.rundeId, "die erste Runde trägt das Endlos-Spiel");
  // alle zwölf beantwortet, zehn richtig
  const e1 = sp.beendeRunde(student.id, a.rundeId, a.karten.map((k, i) => ({ key: k.key, wahl: i < 10 ? k.richtig : "falsch" })))!;
  assert.equal(e1.richtig, 10);
  const b = sp.starteRunde(student, "artikel", { rng: rng(6), heute, endlos: a.endlos });
  assert.equal(b.endlos, a.rundeId, "die nächste Runde gehört zum selben Endlos-Spiel");
  // drei Herzen weg nach vier Karten: drei richtig, eine falsch; der Rest zählt nicht
  const e2 = sp.beendeRunde(student.id, b.rundeId, b.karten.slice(0, 4).map((k, i) => ({ key: k.key, wahl: i < 3 ? k.richtig : "falsch" })), { teil: true })!;
  assert.deepEqual([e2.richtig, e2.anzahl], [3, 4]);
  const zeile = db().prepare("SELECT anzahl, karten FROM spielrunden WHERE id = ?").get(b.rundeId) as { anzahl: number; karten: string };
  assert.equal(zeile.anzahl, 4);
  assert.equal(JSON.parse(zeile.karten).length, 4);
  assert.equal(sp.endlosStand(student.id, a.rundeId), 13);
  assert.equal(sp.endlosRekord(student.id, "artikel"), 13);
  assert.equal(sp.endlosRekord(student.id, "artikel", a.rundeId), 0, "ohne dieses Endlos-Spiel gibt es noch keinen Rekord");
  assert.equal(sp.endlosRekord(student.id, "dasdass"), 0, "der Rekord gilt je Spiel");

  // ein zweites Endlos-Spiel, schon in der ersten Runde vorbei; eine leere letzte Runde fällt weg
  const c = sp.starteRunde(student, "artikel", { rng: rng(7), heute, endlos: "neu" });
  sp.beendeRunde(student.id, c.rundeId, c.karten.slice(0, 2).map((k) => ({ key: k.key, wahl: k.richtig })));
  const d = sp.starteRunde(student, "artikel", { rng: rng(8), heute, endlos: c.endlos });
  assert.deepEqual(sp.beendeRunde(student.id, d.rundeId, [], { teil: true }), { richtig: 0, anzahl: 0, sterne: 1, nochmal: [] });
  assert.equal((db().prepare("SELECT COUNT(*) AS n FROM spielrunden WHERE id = ?").get(d.rundeId) as { n: number }).n, 0);
  assert.equal(sp.endlosStand(student.id, c.rundeId), 2, "die zwei richtigen der ersten Runde");
  assert.equal(sp.endlosRekord(student.id, "artikel"), 13);

  // ein fremdes oder anderes Spiel setzt nicht fort; ohne Endlos zählt `teil` nicht
  const f = sp.starteRunde(student, "dasdass", { rng: rng(9), heute, endlos: a.rundeId });
  assert.equal(f.endlos, f.rundeId, "ein Endlos-Spiel aus einem anderen Spiel wird nicht fortgesetzt");
  const g = sp.starteRunde(student, "artikel", { rng: rng(10), heute });
  assert.equal(g.endlos, undefined);
  const eg = sp.beendeRunde(student.id, g.rundeId, g.karten.slice(0, 3).map((k) => ({ key: k.key, wahl: k.richtig })), { teil: true })!;
  assert.equal(eg.anzahl, g.karten.length, "eine gewöhnliche Runde zählt immer alle Karten");
});

test("Blockwerk: Runden hängen wie Endlos aneinander, Punkte am ersten, eigener Rekord, kein Endlos-Rekord", async () => {
  const { sp, student } = await setup();
  const heute = "2026-11-16";
  const a = sp.starteRunde(student, "artikel", { rng: rng(11), heute, endlos: "neu", bloecke: true });
  assert.equal(a.endlos, a.rundeId);
  assert.equal(sp.istBlockwerk(student.id, a.rundeId), true);
  sp.beendeRunde(student.id, a.rundeId, a.karten.map((k) => ({ key: k.key, wahl: k.richtig })));
  const b = sp.starteRunde(student, "artikel", { rng: rng(12), heute, endlos: a.endlos, bloecke: true });
  assert.equal(b.endlos, a.rundeId, "die nächste Runde gehört zum selben Blockwerk-Spiel");
  sp.beendeRunde(student.id, b.rundeId, b.karten.slice(0, 2).map((k) => ({ key: k.key, wahl: k.richtig })), { teil: true });
  assert.equal(sp.endlosStand(student.id, a.rundeId), 14, "14 Fragen beim ersten Versuch richtig");
  sp.bloeckePunkte(student.id, a.rundeId, 1830);
  sp.bloeckePunkte(student.id, a.rundeId, 20);
  assert.equal(sp.bloeckeRekord(student.id), 1830, "ein zweites Ende macht die Punkte nicht kleiner");
  assert.equal(sp.bloeckeRekord(student.id, a.rundeId), 0, "ohne dieses Spiel noch kein Rekord");
  assert.equal(sp.endlosRekord(student.id, "artikel"), 0, "Blockwerk zählt nicht als Endlos-Spiel");

  // ein Endlos-Spiel ist kein Blockwerk, und seine Runden bekommen keine Punkte
  const e = sp.starteRunde(student, "artikel", { rng: rng(13), heute, endlos: "neu" });
  assert.equal(sp.istBlockwerk(student.id, e.rundeId), false);
  sp.bloeckePunkte(student.id, e.rundeId, 999);
  assert.equal(sp.bloeckeRekord(student.id), 1830);
  // ein Blockwerk-Spiel aus einem anderen Spiel gilt auch für den Rekord (er gilt für alle Spiele)
  const d = sp.starteRunde(student, "dasdass", { rng: rng(14), heute, endlos: "neu", bloecke: true });
  sp.bloeckePunkte(student.id, d.rundeId, 2400);
  assert.equal(sp.bloeckeRekord(student.id), 2400);
});

test("Funkelfeld: Runden hängen aneinander, Punkte und Rekord getrennt von Blockwerk, kein Endlos-Rekord", async () => {
  const { sp, student } = await setup();
  const heute = "2026-11-16";
  const a = sp.starteRunde(student, "artikel", { rng: rng(21), heute, endlos: "neu", funkel: true });
  assert.equal(a.endlos, a.rundeId);
  assert.ok(sp.laufIst(student.id, a.rundeId, "funkel"));
  assert.ok(!sp.istBlockwerk(student.id, a.rundeId));
  sp.beendeRunde(student.id, a.rundeId, a.karten.map((k) => ({ key: k.key, wahl: k.richtig })));
  const b = sp.starteRunde(student, "artikel", { rng: rng(22), heute, endlos: a.endlos, funkel: true });
  assert.equal(b.endlos, a.rundeId, "die nächste Runde gehört zum selben Funkelfeld-Spiel");
  sp.beendeRunde(student.id, b.rundeId, b.karten.slice(0, 1).map((k) => ({ key: k.key, wahl: k.richtig })), { teil: true });
  sp.laufPunkte(student.id, a.rundeId, 2210, "funkel");
  sp.laufPunkte(student.id, a.rundeId, 40, "funkel");
  assert.equal(sp.punkteRekord(student.id, "funkel"), 2210, "ein zweites Ende macht die Punkte nicht kleiner");
  assert.equal(sp.bloeckeRekord(student.id), 0, "Funkelfeld zählt nicht für Blockwerk");
  assert.equal(sp.endlosRekord(student.id, "artikel"), 0, "Funkelfeld zählt nicht als Endlos-Spiel");
  // ein Blockwerk-Spiel bekommt keine Funkelfeld-Punkte
  const c = sp.starteRunde(student, "artikel", { rng: rng(23), heute, endlos: "neu", bloecke: true });
  sp.laufPunkte(student.id, c.rundeId, 9999, "funkel");
  assert.equal(sp.punkteRekord(student.id, "funkel"), 2210);
  const liste = sp.punkteBestenliste(student, "funkel");
  assert.equal(liste.ich?.punkte, 2210);
  assert.equal(sp.punkteBestenliste(student, "bloecke").ich ?? null, null);
});

test("Torlauf: eigene Punkte, eigener Rekord und eigene Bestenliste, kein Endlos-Rekord", async () => {
  const { sp, student } = await setup();
  const heute = "2026-11-17";
  const a = sp.starteRunde(student, "dasdass", { rng: rng(31), heute, endlos: "neu", tor: true });
  assert.equal(a.endlos, a.rundeId);
  assert.ok(sp.laufIst(student.id, a.rundeId, "tor"));
  assert.ok(!sp.laufIst(student.id, a.rundeId, "funkel"));
  assert.ok(!sp.istBlockwerk(student.id, a.rundeId));
  sp.beendeRunde(student.id, a.rundeId, a.karten.map((k) => ({ key: k.key, wahl: k.richtig })));
  const b = sp.starteRunde(student, "dasdass", { rng: rng(32), heute, endlos: a.endlos, tor: true });
  assert.equal(b.endlos, a.rundeId, "die nächste Runde gehört zum selben Lauf");
  sp.beendeRunde(student.id, b.rundeId, b.karten.slice(0, 2).map((k) => ({ key: k.key, wahl: k.richtig })), { teil: true });
  sp.laufPunkte(student.id, a.rundeId, 3456, "tor");
  sp.laufPunkte(student.id, a.rundeId, 10, "tor");
  assert.equal(sp.punkteRekord(student.id, "tor"), 3456, "ein zweites Ende macht die Punkte nicht kleiner");
  assert.equal(sp.punkteRekord(student.id, "funkel"), 0);
  assert.equal(sp.bloeckeRekord(student.id), 0);
  assert.equal(sp.endlosRekord(student.id, "dasdass"), 0, "Torlauf zählt nicht als Endlos-Spiel");
  assert.equal(sp.endlosStand(student.id, a.rundeId), a.karten.length + 2);
  assert.equal(sp.punkteBestenliste(student, "tor").ich?.punkte, 3456);
});

test("Blockwerk-Bestenliste: alle mit Namen (niko 2026-11-25), wer kein Profil hat, bekommt eines; ausgeschaltete nur für sich", async () => {
  const { sp, repo, student: a } = await setup();
  const profil = await import("./spielprofil");
  const neu = (name: string) => {
    const id = repo.createStudent({ name, grade: 7, klasse: 3, teacher_id: a.teacher_id, school: "", school_type: "AHS", subjects: ["Deutsch"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
    return repo.getStudent(id)!;
  };
  const b = neu("Ben Probe");
  const c = neu("Cleo Probe");
  const spiel = (s: typeof a, punkte: number) => {
    const r = sp.starteRunde(s, "artikel", { rng: rng(punkte), heute: "2026-11-16", endlos: "neu", bloecke: true });
    sp.bloeckePunkte(s.id, r.rundeId, punkte);
  };
  assert.ok(profil.speichereProfil(a, { vorne: profil.NAME_VORNE[0], hinten: profil.NAME_HINTEN[0], bild: profil.BILD_SCHLUESSEL[0], liga: true, duelle: true }).ok);
  assert.ok(profil.speichereProfil(c, { vorne: profil.NAME_VORNE[1], hinten: profil.NAME_HINTEN[1], bild: profil.BILD_SCHLUESSEL[1], liga: true, duelle: true }).ok);
  profil.setzeWettspiel(c.id, "nein");
  spiel(a, 900);
  spiel(a, 2700);
  spiel(b, 1200);
  spiel(c, 3000);
  assert.equal(profil.profilVon(b.id), null);

  const fuerA = sp.bloeckeBestenliste(a);
  const bName = profil.profilVon(b.id)?.name;
  assert.equal(bName, "Ben P.", "B (ohne Profil) hat jetzt eines, mit seinem Namen");
  assert.deepEqual(
    fuerA.zeilen.map((z) => [z.platz, z.punkte, z.ich]),
    [
      [1, 2700, true],
      [2, 1200, false],
    ],
    "C ist ausgeschaltet und steht nicht drin; A zählt mit dem besten Stand",
  );
  assert.equal(fuerA.zeilen[0].name, profil.spielName(a.name));
  assert.equal(fuerA.zeilen[1].name, bName);
  assert.equal(fuerA.profil, "da");

  const fuerB = sp.bloeckeBestenliste(b);
  assert.deepEqual(
    fuerB.zeilen.map((z) => [z.platz, z.ich, z.punkte]),
    [
      [1, false, 2700],
      [2, true, 1200],
    ],
  );
  assert.equal(fuerB.zeilen[1].name, bName);
  assert.equal(fuerB.profil, "da");
  // nie der ganze Nachname, und wer ausgeschaltet ist, steht bei den anderen nicht drin
  assert.ok(!JSON.stringify([fuerA, fuerB, sp.bloeckeBestenliste(c)]).match(/Probe|Cleo/));
  const fuerC = sp.bloeckeBestenliste(c);
  assert.equal(fuerC.zeilen[0].name, "Du", "ausgeschaltet: auch der eigene Spitzname nicht");
  assert.equal(fuerC.profil, "erlaubnis");
  assert.equal(sp.bloeckeBestenliste(b, 1).ich?.platz, 2, "die eigene Zeile auch unter den ersten Plätzen");
});

test("Wortschloss: Themen nach Fach und Schulstufe, Stufen mit vier Wörtern, Thema bleibt, Punkte eigen, die erste Reihe zählt", async () => {
  const { sp, db, repo, student } = await setup({ grade: 6, subjects: ["Deutsch", "Englisch"] });
  const heute = "2026-11-16";
  const themen = sp.wortThemen(student, heute).map((t) => t.id);
  assert.ok(themen.includes("praeteritum") && themen.includes("partizip") && themen.includes("mehrzahl") && themen.includes("irregular") && themen.includes("vokabeln"), themen.join(","));
  assert.ok(!sp.spielVorschlaege(student, { heute }).some((v) => v.art === "wort"), "Wortschloss ist keine Kachel bei den Fächern");
  const nurDeutsch = repo.getStudent(repo.createStudent({ ...student, name: "Volksschule", grade: 3, subjects: ["Deutsch"] }))!;
  assert.deepEqual(sp.wortThemen(nurDeutsch, heute).map((t) => t.id), ["mehrzahl"]);

  const a = sp.starteRunde(student, "wort", { rng: rng(3), heute, endlos: "neu", wortThema: "praeteritum" });
  assert.equal(a.stufe, 1);
  assert.equal(a.karten.length, 4);
  assert.ok(a.karten.every((k) => k.key.startsWith("wort:praeteritum:") && k.skill === "deutsch.grammatik.praeteritum" && k.richtig.length <= 6));
  const zeile = db().prepare("SELECT wort, glas, bloecke FROM spielrunden WHERE id = ?").get(a.rundeId) as { wort: number | null; glas: number | null; bloecke: number | null };
  assert.deepEqual(zeile, { wort: 0, glas: null, bloecke: null });
  // die erste Reihe zählt: ein Wort falsch, es kommt in der nächsten Stufe wieder
  const falsch = a.karten[0];
  const r1 = sp.beendeRunde(student.id, a.rundeId, a.karten.map((k) => ({ key: k.key, wahl: k.key === falsch.key ? "xyz" : k.richtig })));
  assert.equal(r1?.richtig, 3);
  const b = sp.starteRunde(student, "wort", { rng: rng(4), heute, endlos: a.endlos, wortThema: "mehrzahl" });
  assert.equal(b.stufe, 2);
  assert.ok(b.karten.every((k) => k.key.startsWith("wort:praeteritum:")), "das Thema bleibt");
  assert.ok(b.karten.some((k) => k.key === falsch.key), "der Fehler kommt wieder");

  sp.laufPunkte(student.id, a.rundeId, 540, "wort");
  assert.equal(sp.punkteRekord(student.id, "wort"), 540);
  assert.equal(sp.punkteRekord(student.id, "glas"), 0);
  assert.equal(sp.punkteBestenliste(student, "wort").ich?.punkte, 540);
  assert.ok(sp.laufIst(student.id, a.rundeId, "wort") && !sp.laufIst(student.id, a.rundeId, "glas"));
});

test("Glasklar: Themen nach Fach und Schulstufe, Stufen werden größer, Thema bleibt, Punkte und Bestenliste getrennt von Blockwerk", async () => {
  const { sp, repo, db, student } = await setup({ grade: 6, subjects: ["Deutsch", "Mathematik", "Englisch"] });
  const heute = "2026-11-16";
  const themen = sp.glasThemen(student, heute).map((t) => t.id);
  assert.ok(themen.includes("faelle") && themen.includes("wortarten") && themen.includes("artikel"), "Deutsch-Themen der 6. Schulstufe");
  assert.ok(themen.includes("brueche") && themen.includes("laengen") && themen.includes("irregular"));
  assert.ok(!themen.includes("plus10") && !themen.includes("einmaleins"), "keine Volksschul-Themen");
  assert.ok(!sp.spielVorschlaege(student, { heute }).some((v) => v.art === "glas"), "Glasklar ist keine Kachel bei den Fächern");

  const a = sp.starteRunde(student, "glas", { rng: rng(3), heute, endlos: "neu", glasThema: "faelle" });
  assert.equal(a.stufe, 1);
  assert.equal(a.karten.length, 6, "Stufe 1: zwei Sorten mit je drei");
  assert.equal(new Set(a.karten.map((k) => k.richtig)).size, 2);
  assert.ok(a.karten.every((k) => k.key.startsWith("glas:faelle:") && k.skill === "deutsch.grammatik.faelle"));
  // die erste Stufe fertig, die zweite folgt im selben Spiel und mit demselben Thema (auch wenn ein anderes gewünscht ist)
  const r1 = sp.beendeRunde(student.id, a.rundeId, a.karten.map((k) => ({ key: k.key, wahl: k.richtig })));
  assert.equal(r1?.richtig, 6);
  const b = sp.starteRunde(student, "glas", { rng: rng(4), heute, endlos: a.endlos, glasThema: "artikel" });
  assert.equal(b.endlos, a.endlos);
  assert.equal(b.stufe, 2);
  assert.equal(b.karten.length, 9);
  assert.ok(b.karten.every((k) => k.key.startsWith("glas:faelle:")));
  const c = sp.starteRunde(student, "glas", { rng: rng(5), heute, endlos: a.endlos });
  assert.equal(c.stufe, 3);
  assert.equal(c.karten.length, 12);

  // Lernstand: die Runde hängt an der Fähigkeit des Themas
  const zeile = db().prepare("SELECT skill_id, glas, bloecke FROM spielrunden WHERE id = ?").get(a.rundeId) as { skill_id: string; glas: number | null; bloecke: number | null };
  assert.equal(zeile.skill_id, "deutsch.grammatik.faelle");
  assert.equal(zeile.glas, 0);
  assert.equal(zeile.bloecke, null);
  assert.ok(sp.laufIst(student.id, a.rundeId, "glas") && !sp.istBlockwerk(student.id, a.rundeId));

  sp.laufPunkte(student.id, a.rundeId, 860, "glas");
  sp.laufPunkte(student.id, a.rundeId, 10, "glas");
  assert.equal(sp.punkteRekord(student.id, "glas"), 860);
  assert.equal(sp.bloeckeRekord(student.id), 0, "Glasklar zählt nicht für Blockwerk");
  const liste = sp.punkteBestenliste(student, "glas");
  assert.equal(liste.ich?.punkte, 860);
  assert.equal(sp.bloeckeBestenliste(student).ich, null);

  // ein Fehler kommt in der nächsten Stufe wieder
  const falsch = c.karten[0];
  sp.beendeRunde(student.id, c.rundeId, c.karten.map((k) => ({ key: k.key, wahl: k.key === falsch.key ? "anders" : k.richtig })));
  const d = sp.starteRunde(student, "glas", { rng: rng(6), heute, endlos: a.endlos });
  assert.ok(d.karten.some((k) => k.key === falsch.key));

  // Volksschule ohne Englisch: Einmaleins, der/die/das und Wortarten
  const vs = repo.getStudent(
    repo.createStudent({ name: "Vera Test", grade: 3, klasse: 3, teacher_id: student.teacher_id, school: "", school_type: "Volksschule", subjects: ["Deutsch", "Mathematik"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" }),
  )!;
  const vsThemen = sp.glasThemen(vs, heute).map((t) => t.id);
  assert.deepEqual([...vsThemen].sort(), ["artikel", "einmaleins", "wortarten"]);
  // ohne passendes Fach: kein Glasklar
  const ohne = repo.getStudent(
    repo.createStudent({ name: "Otto Test", grade: 7, klasse: 3, teacher_id: student.teacher_id, school: "", school_type: "AHS", subjects: ["Biologie"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" }),
  )!;
  assert.deepEqual(sp.glasThemen(ohne, heute), []);
});
