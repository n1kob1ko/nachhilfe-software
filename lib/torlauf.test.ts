/**
 * Torlauf (lib/torlauf.ts): Tempo, Torstellen, Antworten auf den Toren, Hindernisse, Treffer und Punkte.
 * Ohne Datenbank; die Runden am Server prüft lib/lernspiele.test.ts.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { festerZufall } from "./lernspiele-typen";
import {
  antwortAufSpur,
  feder,
  istGoldtor,
  knappVorbei,
  POWER_CHANCE,
  powerUpNach,
  TORE_JE_STRECKE,
  FREI_VOR_TOR,
  gueltigeTorPunkte,
  HUERDE_HOEHE,
  lesezeit,
  passierbar,
  reiheBei,
  reihenAbstand,
  SICHT,
  SPRUNG_DAUER,
  sprungHoehe,
  streckeNach,
  tempo,
  TEMPO_MAX,
  TEMPO_START,
  torFaktor,
  torOptionen,
  torSpuren,
  torSpurBeim,
  torStelle,
  trifft,
  wischRichtung,
  wischSchwelle,
} from "./torlauf";

const karte = (key: string, faecher: string[], richtig: string) => ({ key, faecher, richtig });

test("das Tempo steigt mit der Strecke und bleibt unter dem Höchsten", () => {
  assert.equal(tempo(0), TEMPO_START);
  assert.ok(tempo(500) > tempo(100));
  assert.equal(tempo(100_000), TEMPO_MAX);
  assert.equal(tempo(-50), TEMPO_START);
});

test("alle fünf Tore beginnt eine neue Strecke, die Lesezeit wird kürzer, aber nie zu kurz", () => {
  assert.equal(streckeNach(0), 1);
  assert.equal(streckeNach(4), 1);
  assert.equal(streckeNach(5), 2);
  assert.equal(streckeNach(12), 3);
  assert.ok(lesezeit(1) > lesezeit(3));
  assert.equal(lesezeit(50), 4.5);
});

test("die Tore stehen hinter dem Horizont, hinter allem Geplanten und lassen Zeit zum Lesen", () => {
  for (const spieler of [0, 300, 2000, 9000]) {
    for (const strecke of [1, 3, 8]) {
      const s = torStelle(spieler, spieler + 40, strecke);
      assert.ok(s > spieler + SICHT, "erst hinter dem Horizont");
      assert.ok(s >= spieler + 40 + FREI_VOR_TOR, "Platz vor dem Tor");
      assert.ok((s - spieler) / tempo(spieler) >= lesezeit(strecke) - 1e-9, "Zeit zum Lesen");
    }
  }
  // schon weit geplant: dann dahinter
  assert.equal(torStelle(0, 200, 1), 200 + FREI_VOR_TOR);
});

test("auf den Toren stehen höchstens drei Antworten, die richtige immer dabei", () => {
  const k = karte("a1", ["der", "die", "das", "den"], "das");
  const o = torOptionen(k);
  assert.equal(o.length, 3);
  assert.ok(o.includes("das"));
  assert.deepEqual(torOptionen(k), o, "immer dieselbe Reihenfolge");
  assert.deepEqual(torOptionen(karte("b", ["das", "dass"], "dass")).sort(), ["das", "dass"]);
  // die richtige steht nicht immer an derselben Stelle
  const stellen = new Set(["a", "b", "c", "d", "e", "f"].map((key) => torOptionen(karte(key, ["x", "y", "z"], "y")).indexOf("y")));
  assert.ok(stellen.size >= 2);
  // ohne Auswahl keine Tore
  assert.deepEqual(torOptionen(karte("c", [], "Haus")), []);
  assert.deepEqual(torOptionen(karte("d", ["a", "b"], "c")), []);
  assert.deepEqual(torOptionen(karte("e", ["a", "a"], "a")), [], "doppelte zählen einmal");
});

test("zwei Antworten stehen außen, drei auf allen Spuren", () => {
  assert.deepEqual(torSpuren(3), [0, 1, 2]);
  assert.deepEqual(torSpuren(2), [0, 2]);
  assert.equal(antwortAufSpur(2, 0), 0);
  assert.equal(antwortAufSpur(2, 1), -1, "in der Mitte die Wand");
  assert.equal(antwortAufSpur(2, 2), 1);
  assert.equal(antwortAufSpur(3, 1), 1);
});

test("jede Reihe Hindernisse lässt einen Weg frei", () => {
  const rng = festerZufall(7);
  for (let strecke = 1; strecke <= 8; strecke++) {
    for (let i = 0; i < 400; i++) {
      const reihe = reiheBei(100, strecke, rng);
      const hindernisse = reihe.filter((d) => d.art !== "stern");
      assert.ok(passierbar(hindernisse), `Strecke ${strecke}: ${JSON.stringify(reihe)}`);
      assert.ok(hindernisse.length >= 1);
      if (strecke === 1) assert.equal(hindernisse.length, 1, "am Anfang nur eines je Reihe");
      // Sterne liegen nie auf der Spur eines Hindernisses
      for (const st of reihe.filter((d) => d.art === "stern")) assert.ok(!hindernisse.some((h) => h.spur === st.spur), "Stern auf freier Spur");
      for (const d of reihe) assert.ok(d.spur >= 0 && d.spur <= 2);
    }
    const a = reihenAbstand(strecke, rng);
    assert.ok(a >= 9 && a <= 20);
  }
  assert.ok(!passierbar([0, 1, 2].map((spur) => ({ s: 0, spur, art: "kiste" as const }))));
  assert.ok(passierbar([0, 1, 2].map((spur) => ({ s: 0, spur, art: "huerde" as const }))), "über Hürden springt man");
});

test("Kisten treffen, über Hürden hilft ein Sprung, daneben trifft nichts", () => {
  const kiste = { s: 50, spur: 1, art: "kiste" as const };
  const huerde = { s: 50, spur: 1, art: "huerde" as const };
  assert.ok(trifft(kiste, 50, 1, 0));
  assert.ok(trifft(kiste, 50, 1, 1.2), "über eine Kiste kommt man nicht");
  assert.ok(!trifft(kiste, 50, 0, 0), "andere Spur");
  assert.ok(!trifft(kiste, 52, 1, 0), "noch weit weg");
  assert.ok(trifft(huerde, 50, 1, 0));
  assert.ok(!trifft(huerde, 50, 1, HUERDE_HOEHE + 0.1));
  // mitten im Sprung ist man hoch genug, am Anfang und Ende nicht
  assert.ok(sprungHoehe(SPRUNG_DAUER / 2) > HUERDE_HOEHE);
  assert.equal(sprungHoehe(0), 0);
  assert.equal(sprungHoehe(SPRUNG_DAUER + 0.1), 0);
  // beim Spurwechsel genau dazwischen trifft die Kiste noch nicht
  assert.ok(!trifft(kiste, 50, 0.45, 0));
});

test("Fieber und Punkte", () => {
  assert.equal(torFaktor(0), 1);
  assert.equal(torFaktor(2), 1);
  assert.equal(torFaktor(3), 2);
  assert.equal(torFaktor(6), 3);
  assert.equal(torFaktor(40), 3);
  assert.equal(gueltigeTorPunkte(1234.4), 1234);
  assert.equal(gueltigeTorPunkte(-5), 0);
  assert.equal(gueltigeTorPunkte("viel"), 0);
  assert.equal(gueltigeTorPunkte(Number.POSITIVE_INFINITY), 0);
  assert.equal(gueltigeTorPunkte(9e12), 5_000_000);
});

test("die Feder gleitet weich auf die neue Spur: langsam los, kein Überschießen, nach gut 0,2 s drüben", () => {
  let z = { x: 1, v: 0 };
  const wege: number[] = [];
  for (let i = 0; i < 60; i++) {
    z = feder(z.x, z.v, 2, 1 / 60);
    wege.push(z.x);
    assert.ok(z.x <= 2 + 1e-9, "schießt nicht über die Spur hinaus");
  }
  // im ersten Frame nur ein kleines Stück (vorher fast ein Viertel der Spur auf einmal)
  assert.ok(wege[0] - 1 < 0.1, `erster Frame ${wege[0]}`);
  assert.ok(wege[14] > 1.9, `nach 0,25 s fast drüben: ${wege[14]}`);
  assert.equal(z.x, 2);
  assert.equal(z.v, 0);
  // auch bei einem langen Frame (Tab kurz weg) bleibt sie ruhig
  const lang = feder(1, 0, 2, 0.05);
  assert.ok(lang.x > 1 && lang.x < 2);
});

test("ein Wisch braucht mehr Weg, wechselt nur eine Spur, und springen braucht einen klar senkrechten Wisch", () => {
  assert.equal(wischSchwelle(360), 34);
  assert.equal(wischSchwelle(1000), 64);
  assert.ok(wischSchwelle(560) > 26);
  const s = wischSchwelle(400);
  assert.equal(wischRichtung(20, 2, s), null, "ein kurzes Verrutschen lenkt nicht");
  assert.equal(wischRichtung(s + 1, 5, s), "rechts");
  assert.equal(wischRichtung(-s - 1, -5, s), "links");
  assert.equal(wischRichtung(2, -s - 1, s), "hoch");
  assert.equal(wischRichtung(s, -s, s), null, "schräg: weder Spur noch Sprung");
  assert.equal(wischRichtung(0, s + 10, s), "runter", "nach unten duckt");
  assert.equal(wischRichtung(s, s, s), null, "schräg nach unten: nichts");
});

test("am Tor zählt die Spur, auf die der Läufer schon fast gewechselt hat", () => {
  assert.equal(torSpurBeim(1, 1), 1);
  assert.equal(torSpurBeim(1.55, 2), 2);
  assert.equal(torSpurBeim(1.3, 2), 1);
  assert.equal(torSpurBeim(0.2, 0), 0);
});

test("Power-ups: selten, nur auf einer freien Spur, eines zugleich, ein Schild nur ohne Schild", () => {
  const reihe = [
    { s: 40, spur: 0, art: "kiste" as const },
    { s: 40, spur: 1, art: "huerde" as const },
  ];
  // immer würfeln, dass eines kommt
  const sicher = () => 0;
  const pu = powerUpNach(reihe, 40, sicher, { schonDa: false, hatSchild: false });
  assert.ok(pu);
  assert.equal(pu!.spur, 2, "nur die freie Spur");
  assert.ok(pu!.s > 40);
  assert.equal(powerUpNach(reihe, 40, sicher, { schonDa: true, hatSchild: false }), null);
  assert.equal(powerUpNach(reihe, 40, () => POWER_CHANCE + 0.01, { schonDa: false, hatSchild: false }), null);
  assert.equal(powerUpNach(reihe, 40, () => 0.6, { schonDa: false, hatSchild: true }), null, "0,6 liegt über der Chance");
  const mitSchild = powerUpNach(reihe, 40, sicher, { schonDa: false, hatSchild: true });
  assert.equal(mitSchild!.art, "magnet");
  // über viele Reihen: ungefähr jede zehnte
  const r = festerZufall(7);
  let n = 0;
  for (let i = 0; i < 2000; i++) if (powerUpNach([], i, r, { schonDa: false, hatSchild: false })) n++;
  assert.ok(n > 80 && n < 300, `${n} von 2000`);
  // der Magnet holt Sterne von jeder Spur, ein Power-up nur auf der eigenen
  assert.ok(trifft({ s: 50, spur: 2, art: "stern" }, 50, 0, 0, true));
  assert.ok(!trifft({ s: 50, spur: 2, art: "stern" }, 50, 0, 0, false));
  assert.ok(trifft({ s: 50, spur: 1, art: "schild" }, 50, 1, 0));
  assert.ok(!trifft({ s: 50, spur: 2, art: "magnet" }, 50, 1, 0));
});

test("knapp vorbei nur bei einer Kiste, die man gerade noch verfehlt; das letzte Tor jeder Strecke ist golden", () => {
  const kiste = { s: 50, spur: 1, art: "kiste" as const };
  assert.ok(knappVorbei(kiste, 1.6));
  assert.ok(knappVorbei(kiste, 0.4));
  assert.ok(!knappVorbei(kiste, 1.3), "das hätte getroffen");
  assert.ok(!knappVorbei(kiste, 2), "ganz auf der anderen Spur");
  assert.ok(!knappVorbei({ ...kiste, art: "huerde" }, 1.6));
  const gold = Array.from({ length: 12 }, (_, i) => i).filter((i) => istGoldtor(i));
  assert.deepEqual(gold, [TORE_JE_STRECKE - 1, 2 * TORE_JE_STRECKE - 1]);
  // eine Frage, die man falsch hatte, kommt als Goldtor wieder
  assert.ok(istGoldtor(1, true));
});

test("Ducken: unter einem Balken nur geduckt durch, auch im Sprung stößt man sich, ausweichen geht", () => {
  const balken = { s: 50, spur: 1, art: "balken" as const };
  assert.ok(trifft(balken, 50, 1, 0));
  assert.ok(trifft(balken, 50, 1, 1.2), "springen hilft nicht");
  assert.ok(!trifft(balken, 50, 1, 0, false, true), "geduckt kommt man durch");
  assert.ok(!trifft(balken, 50, 0, 0), "andere Spur");
  // geduckt trifft eine Hürde trotzdem (man muss springen)
  assert.ok(trifft({ s: 50, spur: 1, art: "huerde" }, 50, 1, 0, false, true));
  assert.ok(passierbar([0, 1, 2].map((spur) => ({ s: 0, spur, art: "balken" as const }))), "unter Balken rutscht man durch");
  // ein Balken über alle Spuren kommt erst ab Strecke 2, einzelne Balken schon auf der ersten
  const rng = festerZufall(3);
  let einzeln = 0;
  let quer = 0;
  for (let i = 0; i < 600; i++) {
    const eins = reiheBei(0, 1, rng).filter((d) => d.art === "balken");
    einzeln += eins.length;
    assert.ok(eins.length <= 1);
    if (reiheBei(0, 3, rng).filter((d) => d.art === "balken").length === 3) quer++;
  }
  assert.ok(einzeln > 50, `${einzeln} einzelne Balken`);
  assert.ok(quer > 20, `${quer} quer`);
  // kein Power-up unter einem Balken
  const pu = powerUpNach([{ s: 40, spur: 0, art: "balken" }, { s: 40, spur: 1, art: "kiste" }], 40, () => 0, { schonDa: false, hatSchild: false });
  assert.equal(pu!.spur, 2);
});
