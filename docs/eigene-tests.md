# Eigene Tests

niko, 2026-11-22: „ich möchte das auf der nachhilfe software für max haben“, mit dem Link zu seinem claude.ai-Artifact
„Test: Europe – Geography“ (Englisch, vier Teile, Karte, Punkte und Note, Ergebnis zum Kopieren in Discord). Ein
**eigener Test** ist so ein fertiger Test als Seite der Schüler-App: wörtlich übernommen, je Schüler freigeschaltet,
geprüft am Server, das Ergebnis bei der Lehrkraft statt in Discord.

| Bereich | Ort |
|---|---|
| Fragen, Ansicht ohne Lösungen, Bewertung, Note (ohne Datenbank, auch im Browser) | `lib/eigene-tests.ts` |
| Liste der Tests (nur Server: die Dateien enthalten die Lösungen) | `lib/eigene-tests-liste.ts` |
| Die Tests | `lib/eigene-tests/europe-geography.ts` (Max), Bild `public/spiele/tests/europe-geography/karte.webp`; `lib/eigene-tests/chemie-probetest-5.ts` (Yanxin, 2026-11-25, aus einem PDF); `lib/eigene-tests/gwb-europa-4.ts` (Leonie, 2026-11-29, aus einem Foto), Bild `public/spiele/tests/gwb-europa-4/klimadiagramm.svg`; `lib/eigene-tests/physik-sa-7.ts` (Tiffany, 2026-11-30, Physik-SA 7. Klasse); `lib/eigene-tests/pup-sozialpsychologie-7.ts` (2026-12-12, PUP-Test 7. Klasse) |
| Freigabe, Abgaben, Punkte der offenen Fragen | `lib/eigene-tests-speicher.ts`, Tabellen `eigene_test_freigaben`, `eigene_test_abgaben` |
| Aktionen | `app/eigene-test-actions.ts` |
| Schüler-App: Test | `app/lernen/[token]/test/[key]/page.tsx`, `components/lernen/EigenerTest.tsx` |
| Schüler-App: Karte auf Start und unter Prüfungen | `components/lernen/EigeneTestsTeaser.tsx` |
| Lehrkraft: Profil › „Übungen & Verlauf“ › „Tests in der App“ (ganz oben) | `components/EigeneTestsProfil.tsx` |
| Lehrkraft: eine Abgabe | `app/(tutor)/schueler/[id]/test/[abgabeId]/page.tsx`, `components/TestLehrerPunkte.tsx` |
| Tests | `lib/eigene-tests.test.ts` |

## Ablauf

1. Schülerprofil › **Übungen & Verlauf** › „Tests in der App“ (ganz oben) › **Für Max freischalten**. „Zurücknehmen“ nimmt ihn aus der
   App; Abgaben bleiben. Der Testschüler unter Mehr › Spiele testen sieht alle Tests, zum Ausprobieren.
2. Der Schüler sieht den Test auf **Start** und unter **Prüfungen** („etwa 40 Minuten · noch nicht gemacht“). Alle Fragen
   stehen untereinander; die Antworten bleiben bis zum Abgeben auf dem Gerät (localStorage), ein Neuladen verliert nichts.
3. **Test abgeben**: sind Felder leer, fragt die Seite „Test wirklich abgeben?“ (kein Browser-Dialog). Erst jetzt schickt der
   Server Punkte und Lösungen; vorher hat der Browser keine (der Test darauf prüft das).
4. Ergebnis: Punkte, Prozent, Note zur Orientierung (89 / 76 / 63 / 50 %, wie im Artifact), je Teil ein Balken, bei jeder
   Frage ✓ / ✗ mit der richtigen Lösung. Offene Fragen: Musterlösung, der Schüler gibt sich 0 bis n Punkte.
   „Nochmal machen“ beginnt eine neue Abgabe; die Karte auf Start zeigt immer die letzte.
5. Die Lehrkraft sieht jede Abgabe (Datum, Minuten, Punkte, Note, offene Fragen) und setzt bei offenen Fragen eigene Punkte.
   Sie gelten vor der Selbstbewertung; der Schüler sieht dann „Dein Lehrer hat bewertet“.

## Punkte wie im Artifact

- Auswahl je Zeile, Richtig/Falsch je Aussage, Lückentext je Lücke: 1 Punkt.
- Multiple Choice: 1 Punkt. Mehrfachwahl („Tick three“): je richtige 1, je falsch angekreuzte −1, nie unter 0.
- Lücken: Groß/klein, Akzente, Leerzeichen und Satzzeichen zählen nicht (außer `.` und `,` in Zahlen); die erste erlaubte
  Antwort ist die angezeigte Lösung.
- Die Punkte stehen nicht in der Tabelle, sie kommen bei jedem Anzeigen aus den Antworten: eine berichtigte Lösung gilt
  auch für alte Abgaben.

## Chemie-Probetest 5. Klasse (aus einem PDF)

niko, 2026-11-25: „Sowie damals für Max. Soll das für yanxin freigeschaltet werden.“ Vorlage war ein Probetest als PDF
(30 Aufgaben, 79 Punkte, Lösungsteil und Notenschlüssel). Deutsch (`sprache: "de"`): Richtig/Falsch-Knöpfe und
Platzhalter auf Deutsch. Die meisten Aufgaben sind offen (Musterlösung aus dem Lösungsteil, Selbstbewertung); Zahlen
prüft die App als Lücken (Komma oder Punkt, mit oder ohne Einheit, „6“ ist nicht „6,00“).

- `punkte` bei Auswahl, Richtig/Falsch, Lücken und Multiple Choice: die Punkte der ganzen Frage, gleich auf Zeilen bzw.
  Lücken verteilt (12: sechs Aussagen zu je 0,5 P.). Halbe Punkte zeigt `punkteZahl` mit Komma.
- `notenschluessel`: ab 70 / 59 / 50 / 40 Punkten wie auf dem Blatt; ohne ihn gelten die Prozent oben.
- 20 ist zweigeteilt: die Reihenfolge als Auswahl aus vier Reihenfolgen (2 P.), die Frage dazu offen (2 P.).

## GWB-Test Europa zum Üben (aus einem Foto)

niko, 2026-11-29: „Das ist der Geo Test. Mach daraus die Fragen online fürs lernen“ und „Also mach so multiple Choice“.
Vorlage war Leonies benoteter GWB-Test (4B, 23.11.2026, 9 Aufgaben, 22 Punkte). Jede Aufgabe ist hier eine oder mehrere
Fragen zum Ankreuzen (Richtig/Falsch, Multiple Choice, Mehrfachwahl, beim Klimadiagramm eine Auswahl je Buchstabe), keine
offene Frage: 34 Fragen, 56 Punkte, etwa 20 Minuten, „Nochmal machen“ zum Üben.

- Die falschen Aussagen vom Blatt stehen als „falsch“ in A1, die richtige Antwort jeweils als eigene Frage (Gibraltar statt
  Bosporus, Atlantik statt Pazifik, Westwind- statt Ostwindzone).
- EU-Gründer: alle sechs (Belgien, Deutschland, Frankreich, Italien, Luxemburg, Niederlande), nicht nur vier wie am Blatt.
- Das Klimadiagramm (Berlin, gerundete Mittelwerte, Ø 9,8 °C, 537 mm) zeichnet `scripts/gwb-klimadiagramm.mjs`
  (`node scripts/gwb-klimadiagramm.mjs public/spiele/tests/gwb-europa-4/klimadiagramm.svg`). Statt der Nummern 1–4 vom
  Blatt hat es die Buchstaben A–F.

## Einen weiteren Test übernehmen

Eine Datei in `lib/eigene-tests/` im Format von `EigenerTest` (Arten `auswahl`, `mc`, `mehrfach`, `rf`, `luecken`, `offen`)
und eine Zeile in `lib/eigene-tests-liste.ts`. Bilder unter `public/spiele/tests/<key>/` (die Schüler-App lädt ohne
Anmeldung nur Bilder unter `spiele/`, siehe `proxy.ts`). `pruefeTest` und der Test prüfen Ids, Lösungen und Lücken.

Nicht dabei: am Tablet in der Einheit (`/geraet`) und am eigenen Laptop (`/mitmachen`), Lernstand je Fähigkeit (die Fragen
haben keine Fähigkeit), Druck als A4.

## Physik-Schularbeit 7. Klasse: Übungsfragen

Zu Tiffanys Schularbeitsstoff (Stoffzettel, Heft, Buch S. 5–22; niko 2026-11-30: „erstelle Fragen extra“), passend zur
Präsentation „Elektrodynamik und elektrische Energie“ (50 Folien mit Vortragstext, ZIP unter Mehr › Präsentationen
hochgeladen). Sechs Teile wie der Stoffzettel: Induktion, Generatoren, Drehstrom, Kraftwerk → Verbraucher, Transformator,
Verbundnetz, dazu Teil G „Verstehen und Übertragen“ (neue Situationen, Fehler finden, Szenarien im Netz), weil die Lehrerin keine Standardfragen stellt. Eigene Fragen und eigene Zahlen, nichts wörtlich aus dem Buch. Rechenaufgaben sind Lücken (Komma oder Punkt,
mit oder ohne Einheit, gängige Rundungen); Erklärfragen sind offen mit Musterlösung. Verlustleistung wie im Buch S. 19
(P_V = I²·R, P_V/P = R·P/U²), nicht wie im Heft (U²/R mit 230 V). Grund-/Trapez-/Spitzenlast wie im Heft.

## PUP-Test 7. Klasse: Sozialpsychologie zum Üben

Zum Teststoff Psychologie und Philosophie, 7. Klasse (niko 2026-12-12: Teststoff, Heft, Buchseiten; „Axiome v. Watzlawick,
Schulz von Thun, 4-Ohren-Modell genauer lernen, Kommunikationsstile nicht so genau“). Fünf Teile, 59 Fragen, 244 Punkte:
A Soziale Wahrnehmung (Attribution, Primacy, Halo, Erwartungseffekt), B Macht, Autorität und Gehorsam (Asch, Milgram,
Stanford, Die Welle, Robbers Cave, Le Bon), C Grundlagen der Kommunikation, **D Watzlawick** und **E Schulz von Thun**
als Schwerpunkt (je 54 Punkte). Kommunikationsstile und TZI sind nur je eine Zuordnung in Teil C. Eigene Fragen und eigene
Beispiele, nichts wörtlich aus dem Buch. Im Axiom-Lückentext (D1) legt der Satz fest, welches Wort wohin gehört, damit
„digital/analog“ und „symmetrisch/komplementär“ nicht vertauscht zählen. Lücken nehmen Umlaute auch ausgeschrieben
(`wort()` in der Datei), Milgram 63 % wie in Buch und Heft, 65 % zählt auch. Erklärfragen (60 Punkte) sind offen mit
Musterlösung. Dazu gehören die Präsentation „Sozialpsychologie · PUP 7. Klasse“ und zwei Spielkarten-Sätze
(Projektdateien, nicht im Repo).
