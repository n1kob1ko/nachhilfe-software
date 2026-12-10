# Test steht an

niko, 2026-12-09/10: Schüler kommen oft erst wenige Tage vor einem Test, in irgendeinem Fach, und bringen den
Stoff dann erst mit. Nichts lässt sich vorbereiten. „Die Software soll alles machen“: durch die Stunde führen
und mitschreiben, wo der Schüler steht. Schüler müssen selbst nichts tun und brauchen kein Handy. Das hier ist
Schritt 2 des Plans „Test-Fahrplan“: der Knopf, das Test-Paket und die Ampel je Thema. Die Begriffe stehen in
[CONTEXT.md](../CONTEXT.md): **Test steht an**, **Test-Paket**, **Kurzcheck**, **Ampel je Thema**.

| Bereich | Ort |
|---|---|
| Ampel, Test-Paket einer Prüfung, eingetragene Tests | `lib/testpaket.ts` (`ampelVon`, `farbeAus`, `naechsterSchritt`, `testpaketZu`, `eingetrageneTests`) |
| Lauf (derselbe wie „Stoff vorbereiten“, `art = 'test'`) | `lib/stoffpaket.ts` (`starteStoffpaket` mit `test`, `pruefungFuerTest`, `zweitePruefung`) |
| KI: Themen und Thema je Aufgabe | `lib/ai/stoffpaket.ts` (`TestpaketSchema`, `ANZAHL_TEST`, `stoffpaketText` mit `testpaket`) |
| KI: zweite Prüfung jeder Aufgabe | `lib/ai/aufgabenpruefung.ts` (KI-Funktion `aufgabenpruefung`) |
| Spalten | `stoffpakete.art`, `stoffpakete.themen`, `tasks.data.thema` |
| Formular (Fach, Datum, Fotos) | `components/StoffpaketForm.tsx` mit `test` |
| Seiten | `app/(tutor)/schueler/[id]/test-steht-an/page.tsx` (Formular + Test-Pakete), `…/stoff/[pid]/page.tsx` (Lauf, Vorschau, Ampel), `…/pruefung/[testId]/page.tsx` (Karte „Test-Paket“) |
| Ampel in der Oberfläche | `components/TestAmpel.tsx` |
| Einstiege | Schülerprofil, laufende Einheit (Übungen), Start der geführten Einheit (`components/einheit/Gefuehrt.tsx` `TestZeile`), Seite der Prüfung |
| Tests | `lib/testpaket.test.ts` |

## Ablauf

1. **Test steht an** beim Schüler oder in der Einheit. Die Lehrkraft wählt das Fach, das **Datum** und
   fotografiert den Stoff (Stoffzettel, Buch, Heft; bis zu 10 Fotos oder PDFs). Die Teile stehen fest.
2. **Das Datum ist frei wählbar** (niko 10.12.2026: nicht nur die nächsten drei Tage): ein Datumsfeld, jeder
   Tag von heute bis in einem Jahr. Ist im Fach schon ein Test eingetragen (Prüfungen des Schülers), ist er
   vorgewählt und **sein Datum steht schon im Feld**. Bei mehreren eingetragenen Tests im Fach wählt die
   Lehrkraft, welcher es ist, oder „Ein anderer Test“. Wechselt sie das Fach, folgt das Datum.
   - Gewählter eingetragener Test, Datum unverändert: er wird verwendet.
   - Gewählter eingetragener Test, Datum geändert: der eingetragene Test bekommt das neue Datum.
   - Kein eingetragener Test: er wird mit Fach, Art (Test, Schularbeit, Vokabeltest …) und Datum eingetragen,
     aber erst, wenn der Lauf wirklich startet. Gibt es im Fach am selben Tag schon einen, wird der verwendet.
3. **Der Lauf** ist der von „Stoff vorbereiten“ mit anderen Vorgaben: die KI teilt den Stoff in 3 bis 6
   **Themen** und schreibt an jede Aufgabe ihr Thema. Es entstehen Lernzettel, **Kurzcheck** (8 Aufgaben, je
   Thema gleich viele), **Übungen** (18, ein Blatt je Thema), **Probetest** (8, an die Prüfung gebunden wie eine Probeschularbeit)
   und Spielkarten. Keine Präsentation, kein Lernpaket.
4. **Zweite Prüfung:** eine zweite KI-Anfrage bekommt alle Aufgaben mit dem, was die App als richtig zählt, löst
   jede selbst und urteilt: stimmt, falsch oder mehrdeutig. Was nicht stimmt, fällt weg und steht unter
   „Weggelassen“. Geht die Anfrage nicht, oder beanstandet sie mehr als die Hälfte, bleiben alle Aufgaben und
   unter „Bitte prüfen“ steht, dass die Lehrkraft die Lösungen selbst ansehen soll. An diese Anfrage geht
   nichts über den Schüler.
5. Die Vorschau zeigt alles auf einer Seite, darüber die Ampel. **Alles übernehmen** stellt Lernzettel und
   Spielkarten in die Schüler-App; danach schickt die Lehrkraft den Kurzcheck aufs Tablet (in der laufenden
   Einheit). Hat die Prüfung noch kein Thema und keinen Stoff, bekommt sie beides aus dem Paket.

## Die Ampel je Thema

Gerechnet nur aus den Antworten des Schülers auf die Aufgaben dieses Pakets (`attempts`), nichts geschätzt:

- je Aufgabe zählt die **letzte** Antwort; eine Aufgabe zählt einmal, auch wenn sie zweimal gesendet wurde;
- je Thema zählen die **letzten 6** bearbeiteten Aufgaben;
- richtig ist eine Antwort nur, wenn die Lösung nicht angesehen wurde; Antworten, die auf die Bewertung der
  Lehrkraft warten, zählen noch nicht;
- **noch offen**: nichts bearbeitet · **sicher**: mindestens 2 Aufgaben und mindestens 85 % richtig ·
  **wackelt**: mindestens die Hälfte richtig · **fehlt**: weniger.

Dazu je Thema die Zeit, die Hilfen und wie viele Aufgaben noch offen sind, und ein Satz „Als Nächstes“: zuerst
der Kurzcheck, dann das schwächste Thema, am Ende der Probetest. Die Farbe steht immer mit Wort und Zeichen da.

## Regeln

- Wie bei „Stoff vorbereiten“: Fotos nur nach „kein Name auf den Blättern“, der Name des Schülers ist in der
  Anfrage maskiert, ohne KI oder Budget startet nichts, ein Lauf je Schüler zur selben Zeit.
- Ein ungültiges, vergangenes oder mehr als ein Jahr entferntes Datum startet nichts und trägt keinen Test ein.
- „Verwerfen“ löscht die nicht gesendeten Blätter; der eingetragene Test bleibt im Kalender.
- Kosten: die Schätzung im Formular rechnet beide Anfragen. Gemessen ist sie noch nicht.

## Der Test-Fahrplan: von der ersten Stunde bis zum Test

niko, 10.12.2026: „mach alles fertig und dann live“. Alles Folgende hängt am Test-Paket, sobald es übernommen ist.
Begriffe in [CONTEXT.md](../CONTEXT.md): **Test-Fahrplan**, **Nächster Schritt**, **Mündlich eingeschätzt**,
**Übungsblatt für zu Hause**.

| Bereich | Ort |
|---|---|
| Einheiten bis zum Test, Plan je Einheit, nächster Schritt, Tests auf Heute | `lib/testplan.ts` (`einheitenBisTest`, `einheitenWarnung`, `planBisTest`, `schrittVon`, `fahrplanVon`, `aktiveFahrplaene`, `testsInSicht`) |
| Neue Aufgaben und Blätter für zu Hause | `lib/testpaket-nachschub.ts` (`starteNachschub`, `blaetterFuer`, `tageBisZumTest`, `gibMit`), KI `lib/ai/nachschub.ts` (Funktion `nachschub`) |
| Mündlich eingeschätzt | `lib/testpaket.ts` (`schaetzeEin`, Tabelle `testpaket_einschaetzungen`) |
| Blätter eines Pakets | `lib/stoffpaket.ts` (`paketBlaetter`, `settings.stoffpaket = { id, rolle, thema?, datum?, nachschub? }`) |
| Karten in der Einheit, im Paket und nach der Einheit | `components/test/TestFahrplan.tsx` (`TestFahrplan`, `TestAbschluss`), Aktionen `app/testpaket-actions.ts` |
| Heute | `components/heute/TestsInSicht.tsx` |
| Druck aller Blätter für zu Hause | `app/arbeitsblatt/testpaket/[id]/page.tsx` |
| Heft für Rechenblätter, erste falsche Zeile | `lib/heft.ts` (`heftGeht`, `rechenBlatt`), `lib/papier-einheit.ts` (`gelesenerWeg`) |
| Tests | `lib/testplan.test.ts`, `lib/heft.test.ts` |

- **Übungen je Thema.** Die Übungen eines Test-Pakets (18 Aufgaben) sind ein Blatt je Thema, damit die Stunde
  Thema für Thema gehen kann. `stoffpakete.uebung_id` ist das erste; alle Blätter liefert `paketBlaetter`.
- **Einheiten bis zum Test.** Aus dem Stundenplan: veröffentlichte Wochen zählen sicher, für Wochen ohne Plan gilt
  das Muster der letzten veröffentlichten Woche als „voraussichtlich“, dazu von Hand geplante Einheiten und die
  laufende. Bleibt keine Einheit oder nur eine, obwohl noch Themen offen sind, steht eine Warnung da.
- **Nächster Schritt.** Immer genau einer, in dieser Reihenfolge: was gerade am Tablet läuft, der Kurzcheck, das
  schwächste Thema, zu dem noch ein Blatt da ist, neue Aufgaben zu einem Thema, das noch nicht sitzt (eine
  KI-Anfrage ohne Fotos, 6 Aufgaben, zweimal geprüft), der Probetest, fertig. In der letzten Einheit vor dem Test
  kommt der Probetest, sobald kein Thema mehr „fehlt“. Die Karte steht in der geführten Einheit über jeder Stufe.
- **Mündlich eingeschätzt.** Am Ende der Stunde ein Tippen je Thema (sicher, wackelt, fehlt) für das, was nur
  besprochen wurde. Es gilt, bis der Schüler wieder Aufgaben dieses Themas löst; dann zählen die Antworten.
- **Übungsblätter für zu Hause.** Eines je Tag bis zum Test (höchstens 6, je 5 Aufgaben, die schwachen Themen
  reihum, das letzte ein kleiner Probetest mit 6). „Mitgeben“ macht aus jedem Blatt eine Hausübung für seinen
  Tag; gedruckt werden alle auf einmal, jedes auf einer Seite, ohne Namen. Schüler ohne Handy lösen auf Papier:
  in der nächsten Stunde wird jedes Blatt fotografiert („Gelöstes Blatt fotografieren“, derselbe Weg wie
  „Hausübung zurück“), und die Antworten zählen in der Ampel. Diese Blätter zählen nicht zur Grenze von drei
  Hausübungen in „Arbeit fotografieren“.
- **Heute.** „Tests in den nächsten 14 Tagen“: je Test Schüler, Fach, Tag, Ampel in Kürze, Einheiten bis dahin
  und die Warnung. Ein Test ohne Paket führt zu „Test steht an“.
- **Rechnen mit dem Stift.** Ein Blatt eines Test-Pakets, bei dem mindestens die Hälfte der Aufgaben Rechnungen
  sind (Zahl als Antwort, Rechenweg, Sachaufgabe), kommt in jedem Fach als **Heft am Tablet** mit Kästchen, auch
  der Probetest (dort zählt Leeres wie in jedem Test als falsch). Der Kurzcheck bleibt zum Antippen. Die Lesung
  nennt bei einer falschen Rechnung die **erste falsche Zeile**; wo die App den Weg selbst nachrechnen kann
  (Rechenweg mit Angabe), gilt ihre Zeile. Der Schüler sieht „Schau dir Zeile 2 an“, die Lehrkraft den ganzen
  gelesenen Weg mit der markierten Zeile (auch bei einem fotografierten Blatt). Das Tablet zählt je Aufgabe die
  Zeit (Pausen über 2 Minuten nicht) und wie oft radiert wurde; die Zeit steht an der Antwort.
- **Kurzcheck: „Weiß ich nicht“.** Statt zu raten; zählt als nicht gekonnt und steht in der Ampel eigens da.

## Noch nicht gebaut

Mehrere Tests desselben Schülers teilen sich die Einheiten noch nicht untereinander auf (jeder Test rechnet mit
allen Einheiten bis zu seinem Tag). Eine eigene Seite „Nutzung“ gibt es nicht. Die Schwellen der Ampel und die
Zahlen (5 Aufgaben je Tag, höchstens 6 Tage) sind Annahmen und noch an keinem echten Test gemessen.
