/**
 * Textinterpretation mit Satzbudget (niko, 12.12.2026, aus dem Gesamtüberblick einer Lehrkraft): in Sätzen rechnen statt in
 * Wörtern (Einleitung 1–2, Inhalt 6, je Arbeitsauftrag 2 Absätze mit 5 Sätzen, Schluss 3), die 5-Satz-Kette, der
 * Korrekturdurchgang vor der Abgabe, Gedicht und Ballade mit Versangaben (V. 12), die Lesemethode und die vier Lesefragen.
 * Ohne KI. Alle Texte hier sind erfunden.
 */
import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";

const ti = () => import("./textinterpretation");
const ex = () => import("./textinterpretation-beispiel");
const docOf = async (text: string) => (await import("./text-doc")).docFromText(text);
const tips = (hs: { tone: string; key: string }[]) => hs.filter((h) => h.tone === "tipp").map((h) => h.key);

const info = async (aufbau: "teile" | "operatoren" | "saetze" = "saetze") => {
  const { numberedLines } = await ti();
  const b = await ex();
  return { title: b.BEISPIEL_TITEL, author: b.BEISPIEL_AUTORIN, target: 600, lines: numberedLines(b.BEISPIEL_GESCHICHTE), aufbau };
};

const EINLEITUNG = "Die Kurzgeschichte „Sieben Uhr zwölf“ von Ida Brunnhofer behandelt die Thematik der Einsamkeit im Alter.";
const INHALT = "Ein alter Mann wartet jeden Morgen auf einen Bus. Der Bus fährt aber nicht mehr. Eine junge Frau setzt sich zu ihm. Sie wartet mit ihm. Dann muss sie gehen. Am Ende steht er wieder allein an der Haltestelle.";
const KETTE = "Der Mann hält an seiner Gewohnheit fest. Das zeigt die Stelle „Er wartet.“ (Z. 24). Er steht also auch dann dort, wenn kein Bus kommt. Dadurch wird deutlich, dass ihm das Warten Halt gibt. Für den Text bedeutet das, dass Gewohnheit die Leere füllt.";

const GEDICHT = ["Am Fenster steht ein Glas mit Regen,", "die Straße hat ihr Licht verloren,", "ein Hund bellt einmal, dann ist Ruh,", "und niemand macht die Türe zu.", "", "Im Stiegenhaus riecht es nach Kohl,", "die Nachbarin zählt ihre Schritte,", "sie zählt bis zwölf und fängt neu an,", "weil sie sonst nicht mehr schlafen kann."].join("\n");

test("Schreibplan mit Satzbudget: sechs Teile, Sätze je Teil, 540 bis 660 Wörter", async () => {
  const { schreibplan, AUFBAU_TARGET, AUFBAU_NAMEN, wordRange, satzZiel, cleanAufbau } = await ti();
  const plan = schreibplan(600, "Kurzgeschichte", "saetze");
  assert.deepEqual(plan.map((p) => p.key), ["einleitung", "inhalt", "formsprache", "deuten", "aktualitaet", "schluss"]);
  assert.deepEqual(plan.map((p) => p.saetze), ["1–2 Sätze", "6 Sätze", "2 Absätze mit je 5 Sätzen", "2 Absätze mit je 5 Sätzen", "2 Absätze mit je 5 Sätzen", "3 Sätze"]);
  assert.deepEqual(plan.map((p) => p.words), [30, 90, 145, 145, 145, 45]);
  // jeder Absatz der drei Arbeitsaufträge ist die 5-Satz-Kette
  for (const i of [2, 3]) assert.match(plan[i].hint, /Behauptung, Zitat mit Zeile, Erklärung, Wirkung, Bedeutung/);
  assert.equal(AUFBAU_TARGET.saetze, 600);
  assert.deepEqual(wordRange(600), { min: 540, max: 660 });
  assert.equal(satzZiel(600), 41);
  assert.equal(cleanAufbau("saetze"), "saetze");
  assert.match(AUFBAU_NAMEN.saetze, /Satzbudget/);
  // die anderen beiden bleiben, wie sie waren, und haben kein Satzbudget
  assert.deepEqual(schreibplan(550, "Kurzgeschichte", "operatoren").map((p) => p.words), [30, 80, 180, 180, 80]);
  assert.ok(schreibplan(500).every((p) => p.saetze === undefined));
});

test("Arbeitsauftrag mit Satzbudget: vier Arbeitsaufträge wie bei der Schularbeit, ohne OP, 540 bis 660 Wörter", async () => {
  const { defaultArbeitsauftrag } = await ti();
  const a = defaultArbeitsauftrag({ title: "Das Fenster", author: "Ida Brunnhofer", year: "", kind: "Kurzgeschichte", target: 600, aufbau: "saetze" });
  assert.match(a, /^Verfasse eine Textinterpretation zur Kurzgeschichte „Das Fenster“ von Ida Brunnhofer\./);
  assert.equal(a.split("\n").filter((l) => l.startsWith("• ")).length, 4);
  assert.ok(!/OP\d/.test(a));
  assert.match(a, /Gib den Inhalt/);
  assert.match(a, /Aktualität/);
  assert.match(a, /zwischen 540 und 660 Wörter/);
});

test("Hinweis Sätze: zählt Sätze gegen das Ziel; „Z. 12“, „z. B.“ und Satzzeichen im Zitat beenden keinen Satz", async () => {
  const { hinweise, satzZahl } = await ti();
  const doc = await docOf(`${EINLEITUNG}\n${INHALT}\n${KETTE}`);
  assert.equal(satzZahl(doc), 1 + 6 + 5);
  const h = hinweise(doc, await info()).find((x) => x.key === "saetze")!;
  assert.match(h.text, /12 von etwa 41 Sätzen/);
  assert.equal(h.tone, "info");
  assert.equal(satzZahl(await docOf("Er sagt z. B. „Was? Nein!“ (vgl. Z. 3 f.) und geht. Das war es.")), 2);
  // nur beim Satzbudget
  assert.ok(!hinweise(doc, await info("operatoren")).some((x) => x.key === "saetze"));
  assert.ok(!hinweise(doc, await info("teile")).some((x) => x.key === "saetze"));
});

test("Hinweis Kette: ein Absatz mit Zitat, aber weniger als vier Sätzen, bekommt einen Tipp mit der 5-Satz-Kette", async () => {
  const { hinweise } = await ti();
  const kurz = await docOf(`${EINLEITUNG}\n${INHALT}\nDer Mann ist einsam. Das zeigt „Er wartet.“ (Z. 24).\n${KETTE}`);
  const h = hinweise(kurz, await info()).find((x) => x.key === "kette")!;
  assert.equal(h.tone, "tipp");
  assert.match(h.text, /Absatz 3/);
  assert.match(h.text, /Behauptung, Zitat mit Zeile, Erklärung, Wirkung, Bedeutung/);
  const gut = await docOf(`${EINLEITUNG}\n${INHALT}\n${KETTE}\n${KETTE}`);
  assert.equal(hinweise(gut, await info()).find((x) => x.key === "kette")!.tone, "gut");
  assert.ok(!hinweise(kurz, await info("operatoren")).some((x) => x.key === "kette"));
});

test("Hinweis lange Sätze: drei Beistriche oder über 35 Wörter in einem Satz, nur beim Satzbudget, Zitate zählen nicht", async () => {
  const { hinweise } = await ti();
  const lang = "Der Mann, der früher in einem Amt gearbeitet hat, wartet jeden Morgen, obwohl kein Bus mehr fährt, an der alten Haltestelle, weil er nichts anderes kennt.";
  const doc = await docOf(`${EINLEITUNG}\n${INHALT}\n${lang} ${KETTE}`);
  const h = hinweise(doc, await info()).find((x) => x.key === "langsatz")!;
  assert.equal(h.tone, "tipp");
  assert.match(h.text, /höchstens ein Beistrich pro Satz/);
  assert.match(h.text, /„Der Mann, der früher in einem Amt/);
  assert.ok(!hinweise(doc, await info("operatoren")).some((x) => x.key === "langsatz"));
  // Beistriche im Zitat gehören nicht dem Schreiber
  const zitat = await docOf(`${EINLEITUNG}\n${INHALT}\nDas zeigt die Stelle „eins, zwei, drei, vier, fünf“ (Z. 3) sehr genau. ${KETTE}`);
  assert.ok(!tips(hinweise(zitat, await info())).includes("langsatz"));
});

test("Vor der Abgabe mit Satzbudget: der Korrekturdurchgang in drei Lesedurchgängen, jeder mit einer Frage", async () => {
  const { abgabeCheckliste } = await ti();
  const l = abgabeCheckliste("saetze");
  const lesen = l.filter((p) => /^\d\. Lesen/.test(p));
  assert.equal(lesen.length, 3);
  assert.match(lesen[0], /Endungen und Fälle/);
  assert.match(lesen[1], /Zeit/);
  assert.match(lesen[2], /Verb/);
  assert.ok(l.some((p) => /Beistrich/.test(p)));
  // die anderen Listen bleiben
  assert.equal(abgabeCheckliste("operatoren").length, 7);
  for (const s of l) {
    assert.ok(!s.includes("—") && !/ – /.test(s), s);
    assert.ok(!/\bSie\b|\bIhre?\b/.test(s), s);
  }
});

test("Gedicht und Ballade: Verse statt Zeilen in Arbeitsauftrag, Schreibplan, Hinweisen und Angaben", async () => {
  const { STORY_KINDS, istVers, lineLabel, parseLineRefs, defaultArbeitsauftrag, schreibplan, hinweise, numberedLines, abgabeCheckliste } = await ti();
  assert.ok("Gedicht" in STORY_KINDS && "Ballade" in STORY_KINDS);
  assert.ok(istVers("Gedicht") && istVers("Ballade") && !istVers("Kurzgeschichte"));
  assert.equal(lineLabel(3, 3, true), "V. 3");
  assert.equal(lineLabel(3, 6, true), "V. 3–6");
  assert.equal(lineLabel(3), "Z. 3");
  assert.deepEqual(parseLineRefs("V. 12"), [{ from: 12, to: 12 }]);
  assert.deepEqual(parseLineRefs("Vers 3 bis 5"), [{ from: 3, to: 5 }]);
  assert.deepEqual(parseLineRefs("vgl. V. 7 f."), [{ from: 7, to: 8 }]);

  const a = defaultArbeitsauftrag({ title: "Regenglas", author: "Paula Hinterreiter", year: "", kind: "Gedicht", target: 600, aufbau: "saetze" });
  assert.match(a, /^Verfasse eine Textinterpretation zum Gedicht „Regenglas“/);
  assert.match(a, /Versangaben/);
  assert.ok(!/Zeilenangaben|Figuren/.test(a));
  assert.match(defaultArbeitsauftrag({ title: "Der Fährmann", author: "", year: "", kind: "Ballade", target: 550, aufbau: "operatoren" }), /zur Ballade „Der Fährmann“[\s\S]*Versangaben/);

  for (const aufbau of ["saetze", "operatoren", "teile"] as const) {
    const plan = schreibplan(600, "Gedicht", aufbau);
    const text = plan.map((p) => p.hint).join(" ");
    assert.match(text, /Strophen/, aufbau);
    assert.match(text, /Reimschema/, aufbau);
    assert.match(text, /lyrische[sn]? Ich/, aufbau);
    assert.ok(!/Zeile|Z\. \d/.test(text), `${aufbau}: ${text}`);
  }
  assert.match(schreibplan(600, "Ballade", "saetze").map((p) => p.hint).join(" "), /wörtliche Rede/);
  assert.match(schreibplan(600, "Gedicht", "saetze")[0].hint, /Das Gedicht „Titel“/);

  // ein Zitat mit (V. 2) hat eine Angabe; eines ohne wird mit „Versangabe“ gemeldet; V. 40 gibt es nicht
  const lines = numberedLines(GEDICHT);
  const g = { title: "Regenglas", author: "Paula Hinterreiter", target: 600, lines, aufbau: "saetze" as const, kind: "Gedicht" as const };
  const start = "Das Gedicht „Regenglas“ von Paula Hinterreiter behandelt die Thematik der Einsamkeit in der Stadt.\nEin Abend in einem Haus wird beschrieben. Es regnet. Eine Nachbarin zählt ihre Schritte. Sie kann nicht schlafen. Niemand spricht mit ihr. Am Ende beginnt sie von vorn.";
  const mit = await docOf(`${start}\nDie Stadt wirkt dunkel. Das zeigt der Vers „die Straße hat ihr Licht verloren“ (V. 2). Das Licht steht für Nähe. Dadurch wird deutlich, dass etwas fehlt. Für das Gedicht bedeutet das Kälte zwischen den Menschen.`);
  const hm = hinweise(mit, g);
  assert.equal(hm.find((h) => h.key === "zitate")!.tone, "gut");
  assert.match(hm.find((h) => h.key === "zitate")!.text, /Versangabe/);
  assert.ok(!hm.some((h) => h.key === "stelle" || h.key === "zeilen"));
  const ohne = await docOf(`${start}\nDie Stadt wirkt dunkel. Das zeigt der Vers „die Straße hat ihr Licht verloren“. Das Licht steht für Nähe. Dadurch wird deutlich, dass etwas fehlt. Am Ende zählt sie wieder (V. 40).`);
  const ho = hinweise(ohne, g);
  assert.match(ho.find((h) => h.key === "zitate")!.text, /Versangabe/);
  assert.match(ho.find((h) => h.key === "zeilen")!.text, /Das Gedicht hat 8 Verse\. Prüf die Angabe V\. 40\./);
  // ein Zitat am falschen Ort wird mit V. gemeldet
  const falsch = await docOf(`${start}\nDie Stadt wirkt dunkel. Das zeigt der Vers „die Straße hat ihr Licht verloren“ (V. 7). Das Licht steht für Nähe. Dadurch wird deutlich, dass etwas fehlt. So wirkt alles kalt.`);
  assert.match(hinweise(falsch, g).find((h) => h.key === "stelle")!.text, /steht in V\. 2/);
  assert.ok(abgabeCheckliste("saetze", "Gedicht").some((p) => /Zitat mit Vers/.test(p)));
  // Teilübungen zu einem Gedicht reden von Versen
  const { teiluebungen } = await ti();
  const teile = teiluebungen({ title: "Regenglas", author: "Paula Hinterreiter", year: "", kind: "Gedicht", text: GEDICHT, countBlank: false }, 14);
  for (const t of teile) assert.ok(!/Zeile|Z\. \d/.test(`${t.prompt} ${(t.answer.criteria ?? []).join(" ")} ${t.hints.join(" ")}`), t.prompt);
  assert.ok(teile.some((t) => /V\. 1–12|Versangabe/.test(t.prompt)));
});

test("Erst verstehen: die Lesemethode in vier Schritten und die vier Lesefragen", async () => {
  const { LESEMETHODE, LESEFRAGEN } = await import("./kurzgeschichten");
  assert.equal(LESEMETHODE.length, 4);
  assert.match(LESEMETHODE[0], /Aufgabe/);
  assert.match(LESEMETHODE[2], /in Stücken[\s\S]*nacherzähl/);
  assert.deepEqual([...LESEFRAGEN], ["Was passiert?", "Warum tut die Figur das?", "Sagt jemand nicht die Wahrheit?", "Was will der Text uns beibringen?"]);
});

test("Schreibauftrag mit Satzbudget: wird gespeichert und gelesen, das Wortziel startet bei 600, Gedicht als Textart", async () => {
  const { resetForTests } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const store = await import("./schreibauftrag-store");
  const { planFor, hinweiseFor } = await import("./schreibauftrag");
  const t = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Test Schüler", grade: 12, klasse: 4, teacher_id: t.id, school: "", school_type: "HTL", subjects: ["Deutsch"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const out = store.cleanAuftragSettings("textinterpretation", { title: "Regenglas", author: "Paula Hinterreiter", kind: "Gedicht", story: GEDICHT, target: "", prompt: "", aufbau: "saetze" });
  if ("error" in out) throw new Error(out.error);
  assert.equal(out.settings.target, 600);
  assert.equal(out.settings.aufbau, "saetze");
  assert.equal(out.settings.kind, "Gedicht");
  assert.match(out.settings.prompt, /zum Gedicht „Regenglas“[\s\S]*zwischen 540 und 660 Wörter/);
  const text = store.createAuftrag({ studentId: sid, teacherId: t.id, unitId: null, settings: out.settings });
  const v = store.auftragFor(text.id)!;
  assert.equal(v.aufbau, "saetze");
  assert.equal(planFor(v).length, 6);
  assert.equal(store.auftragSettingsOf(text.id)!.aufbau, "saetze");
  // die Hinweise im Editor kennen die Textart: Verse
  const doc = await docOf("Das Gedicht „Regenglas“ von Paula Hinterreiter behandelt die Thematik der Einsamkeit.\nEs regnet am Abend. Eine Frau zählt Schritte. Sie schläft nicht. Niemand kommt. Die Tür bleibt offen. Sie beginnt neu.\nDie Stadt wirkt dunkel, denn es heißt „die Straße hat ihr Licht verloren“. Das Licht steht für Nähe. Dadurch wird deutlich, dass etwas fehlt. So wirkt alles kalt und leer, und niemand hilft, was am Ende noch einmal gezeigt wird (V. 99).");
  assert.match(hinweiseFor(doc, v).find((h) => h.key === "zeilen")!.text, /8 Verse/);
  // ändern auf Operatoren und zurück
  store.updateAuftrag(text.id, { ...out.settings, aufbau: "operatoren" });
  assert.equal(store.auftragFor(text.id)!.aufbau, "operatoren");
  store.updateAuftrag(text.id, { ...out.settings, aufbau: "saetze" });
  assert.equal(store.auftragFor(text.id)!.aufbau, "saetze");
});
