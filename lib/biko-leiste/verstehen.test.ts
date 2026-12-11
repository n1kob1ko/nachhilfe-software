import assert from "node:assert/strict";
import test from "node:test";
import { verstehe, type Kontext } from "./verstehen";

/** Freitag, 11.12.2026 (der Tag, an dem niko die Leiste bestellt hat). */
const K: Kontext = {
  heute: "2026-12-11",
  schueler: [
    { id: 1, name: "Max Huber" },
    { id: 2, name: "Max Wagner" },
    { id: 3, name: "Lena Özdemir" },
    { id: 4, name: "Marco Rossi" },
  ],
  lehrer: [
    { id: 1, name: "Niko" },
    { id: 2, name: "Thomas Berger" },
  ],
};
const min = (h: number, m = 0) => h * 60 + m;

test("nikos Beispiel: trag für Lena Montag 16 Uhr Mathe ein", () => {
  const v = verstehe("trag für Lena Montag 16 Uhr Mathe ein", K);
  assert.deepEqual(v, { werkzeug: "termin_anlegen", args: { schueler_id: 3, datum: "2026-12-14", uhrzeit: min(16), fach: "Mathematik" } });
});

test("ein Vorname, zwei Schüler: beide kommen als Auswahl zurück", () => {
  const v = verstehe("Trag für Max Montag 16 Uhr ein", K);
  assert.equal(v.werkzeug, "termin_anlegen");
  assert.deepEqual(v.werkzeug && v.args.schueler_wahl, [1, 2]);
  const ganz = verstehe("Trag für Max Wagner am Montag um 16:30 ein", K);
  assert.deepEqual(ganz.werkzeug && ganz.args, { schueler_id: 2, datum: "2026-12-14", uhrzeit: min(16, 30) });
});

test("Tage: heute, morgen, der nächste Wochentag, nächste Woche, ein Datum", () => {
  const tag = (satz: string) => {
    const v = verstehe(satz, K);
    return v.werkzeug ? v.args.datum : null;
  };
  assert.equal(tag("trag Lena heute um 15 Uhr ein"), "2026-12-11");
  assert.equal(tag("trag Lena morgen um 15 Uhr ein"), "2026-12-12");
  assert.equal(tag("trag Lena übermorgen um 15 Uhr ein"), "2026-12-13");
  assert.equal(tag("trag Lena am Freitag um 15 Uhr ein"), "2026-12-11", "heute ist Freitag: der zählt mit");
  assert.equal(tag("trag Lena nächsten Freitag um 15 Uhr ein"), "2026-12-18");
  assert.equal(tag("trag Lena am Donnerstag um 15 Uhr ein"), "2026-12-17");
  assert.equal(tag("trag Lena nächste Woche Dienstag um 15 Uhr ein"), "2026-12-15");
  assert.equal(tag("trag Lena am 22.12. um 15 Uhr ein"), "2026-12-22");
  assert.equal(tag("trag Lena am 7.1. um 15 Uhr ein"), "2027-01-07", "ohne Jahr: der nächste 7. Jänner");
  assert.equal(tag("trag Lena am 7. Jänner um 15 Uhr ein"), "2027-01-07");
  assert.equal(tag("trag Lena am 30.2. um 15 Uhr ein"), undefined, "den 30. Februar gibt es nicht");
});

test("Uhrzeiten: 16 Uhr, 16:30, 16.30 Uhr, um 4, halb 5; ein Datum ist keine Uhrzeit", () => {
  const zeit = (satz: string) => {
    const v = verstehe(satz, K);
    return v.werkzeug ? v.args.uhrzeit : null;
  };
  assert.equal(zeit("trag Lena Montag 16 Uhr ein"), min(16));
  assert.equal(zeit("trag Lena Montag 16:30 ein"), min(16, 30));
  assert.equal(zeit("trag Lena Montag um 16.30 Uhr ein"), min(16, 30));
  assert.equal(zeit("trag Lena Montag 16 Uhr 30 ein"), min(16, 30));
  assert.equal(zeit("trag Lena Montag um 4 ein"), min(16), "Nachhilfe ist am Nachmittag");
  assert.equal(zeit("trag Lena Montag halb fünf ein"), min(16, 30));
  assert.equal(zeit("trag Lena Montag um halb 5 ein"), min(16, 30));
  assert.equal(zeit("trag Lena Samstag 9 Uhr ein"), min(9));
  assert.equal(zeit("trag Lena am 15.12. ein"), undefined);
  const beides = verstehe("trag Lena am 15.12. um 17 Uhr für 90 Minuten ein", K);
  assert.deepEqual(beides.werkzeug && beides.args, { schueler_id: 3, datum: "2026-12-15", uhrzeit: min(17), dauer: 90 });
});

test("Lehrer nach „bei“; ein Lehrername ohne Schüler ist der Lehrer", () => {
  const v = verstehe("trag Lena Montag 16 Uhr bei Thomas ein", K);
  assert.equal(v.werkzeug && v.args.lehrer_id, 2);
  const z = verstehe("Termine von Thomas morgen", K);
  assert.deepEqual(z, { werkzeug: "termine_zeigen", args: { lehrer_id: 2, datum: "2026-12-12" } });
});

test("zeigen: heute, morgen, eine Woche, ein Schüler", () => {
  assert.deepEqual(verstehe("Was steht heute an?", K), { werkzeug: "termine_zeigen", args: { datum: "2026-12-11" } });
  assert.deepEqual(verstehe("morgen", K), { werkzeug: "termine_zeigen", args: { datum: "2026-12-12" } });
  assert.deepEqual(verstehe("Termine nächste Woche", K), { werkzeug: "termine_zeigen", args: { woche: "2026-12-14" } });
  assert.deepEqual(verstehe("Wann hat Lena den nächsten Termin?", K), { werkzeug: "termine_zeigen", args: { schueler_id: 3 } });
  assert.deepEqual(verstehe("was steht an", K), { werkzeug: "termine_zeigen", args: { datum: "2026-12-11" } });
});

test("verschieben: Quelle vor „auf“, Ziel danach", () => {
  assert.deepEqual(verstehe("Verschieb Lena von Montag auf Dienstag 17 Uhr", K), {
    werkzeug: "termin_verschieben",
    args: { schueler_id: 3, datum: "2026-12-14", nach_datum: "2026-12-15", nach_uhrzeit: min(17) },
  });
  assert.deepEqual(verstehe("verschiebe Lenas Termin am Montag auf 17:30", K), { werkzeug: "termin_verschieben", args: { schueler_id: 3, datum: "2026-12-14", nach_uhrzeit: min(17, 30) } });
  assert.deepEqual(verstehe("verleg Marco auf Mittwoch", K), { werkzeug: "termin_verschieben", args: { schueler_id: 4, nach_datum: "2026-12-16" } });
});

test("löschen und absagen", () => {
  assert.deepEqual(verstehe("Lösch den Termin von Marco am Montag", K), { werkzeug: "termin_loeschen", args: { schueler_id: 4, datum: "2026-12-14" } });
  assert.deepEqual(verstehe("sag Lena morgen ab", K), { werkzeug: "termin_loeschen", args: { schueler_id: 3, datum: "2026-12-12" } });
  assert.deepEqual(verstehe("lösch die Einheit vom 3.12. aus der Abrechnung", K), { werkzeug: null }, "das Löschen in der Abrechnung kann Biko noch nicht");
});

test("Abrechnung: Monat, Schüler, das Wort Rechnung", () => {
  assert.deepEqual(verstehe("Abrechnung im November", K), { werkzeug: "abrechnung_zeigen", args: { monat: "2026-11" } });
  assert.deepEqual(verstehe("zeig mir die Abrechnung", K), { werkzeug: "abrechnung_zeigen", args: {} });
  assert.deepEqual(verstehe("Abrechnung letzten Monat für Marco", K), { werkzeug: "abrechnung_zeigen", args: { schueler_id: 4, monat: "2026-11" } });
  assert.deepEqual(verstehe("Erstell die Rechnung für Lena für Oktober", K), { werkzeug: "abrechnung_zeigen", args: { schueler_id: 3, monat: "2026-10", rechnung: true } });
  assert.deepEqual(verstehe("Abrechnung Jänner", K), { werkzeug: "abrechnung_zeigen", args: { monat: "2026-01" } });
  assert.deepEqual(verstehe("Abrechnung 3/2027", K), { werkzeug: "abrechnung_zeigen", args: { monat: "2027-03" } });
});

test("Schüler suchen: Name allein, mit Verb, unbekannter Name", () => {
  assert.deepEqual(verstehe("Lena", K), { werkzeug: "schueler_suchen", args: { schueler_id: 3 } });
  assert.deepEqual(verstehe("such Marco Rossi", K), { werkzeug: "schueler_suchen", args: { schueler_id: 4 } });
  assert.deepEqual(verstehe("lena ozdemir", K), { werkzeug: "schueler_suchen", args: { schueler_id: 3 } }, "ohne Umlaut getippt");
  assert.deepEqual(verstehe("Such den Schüler Tobi", K), { werkzeug: "schueler_suchen", args: { suche: "Tobi" } });
  assert.deepEqual(verstehe("zeig mir Max", K), { werkzeug: "schueler_suchen", args: { schueler_wahl: [1, 2] } });
});

test("Seiten öffnen", () => {
  assert.deepEqual(verstehe("öffne die Planung", K), { werkzeug: "seite_oeffnen", args: { seite: "planung" } });
  assert.deepEqual(verstehe("zeig mir die Planung nächste Woche", K), { werkzeug: "seite_oeffnen", args: { seite: "planung", woche: "2026-12-14" } });
  assert.deepEqual(verstehe("geh zu Unterricht", K), { werkzeug: "seite_oeffnen", args: { seite: "unterricht" } });
});

test("Rückfrage beantworten: die neuen Angaben kommen zu den alten", () => {
  const offen = { werkzeug: "termin_anlegen" as const, args: { schueler_id: 3, datum: "2026-12-14" } };
  assert.deepEqual(verstehe("16 Uhr", K, offen), { werkzeug: "termin_anlegen", args: { schueler_id: 3, datum: "2026-12-14", uhrzeit: min(16) } });
  assert.deepEqual(verstehe("um 4", K, offen), { werkzeug: "termin_anlegen", args: { schueler_id: 3, datum: "2026-12-14", uhrzeit: min(16) } });
  // „Welchen Max?“ → „Wagner“
  const wen = { werkzeug: "termin_anlegen" as const, args: { schueler_wahl: [1, 2], datum: "2026-12-14", uhrzeit: min(16) } };
  assert.deepEqual(verstehe("Wagner", K, wen), { werkzeug: "termin_anlegen", args: { datum: "2026-12-14", uhrzeit: min(16), schueler_id: 2 } });
  // „Auf wann?“ → „Dienstag 17 Uhr“ ist das Ziel
  const wohin = { werkzeug: "termin_verschieben" as const, args: { schueler_id: 3, termin_id: 9 } };
  assert.deepEqual(verstehe("Dienstag 17 Uhr", K, wohin), { werkzeug: "termin_verschieben", args: { schueler_id: 3, termin_id: 9, nach_datum: "2026-12-15", nach_uhrzeit: min(17) } });
  assert.deepEqual(verstehe("abbrechen", K, offen), { werkzeug: null, abbruch: true });
  assert.deepEqual(verstehe("Was steht heute an?", K, offen), { werkzeug: "termine_zeigen", args: { datum: "2026-12-11" } }, "eine neue Frage ist keine Antwort");
  assert.deepEqual(verstehe("Abrechnung im November", K, offen), { werkzeug: "abrechnung_zeigen", args: { monat: "2026-11" } });
});

test("was Biko nicht kennt, errät er nicht; schicken und zahlen liest er nie als etwas anderes", () => {
  for (const satz of [
    "",
    "   ",
    "Wie wird das Wetter?",
    "danke",
    "Schreib der Mutter von Lena eine Mail",
    "schick Marco die Hausübung",
    "Sende Lena eine Nachricht wegen Montag 16 Uhr",
    "ruf Lenas Mutter an",
    "überweis Thomas das Honorar für November",
    "Erinnere Marco an den Termin morgen",
  ])
    assert.deepEqual(verstehe(satz, K), { werkzeug: null }, satz);
});
