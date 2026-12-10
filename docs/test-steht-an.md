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

- je Aufgabe zählt der **erste Versuch** des neuesten Durchgangs: wer beim Üben erst im zweiten Versuch richtig liegt, kann
  die Aufgabe noch nicht. Eine Aufgabe zählt einmal, auch wenn sie später noch einmal gesendet wurde (dann der neuere Durchgang);
- je Thema zählen die **letzten 6** bearbeiteten Aufgaben;
- richtig ist eine Antwort nur, wenn die Lösung nicht angesehen wurde; Antworten, die auf die Bewertung der
  Lehrkraft warten, zählen noch nicht;
- **noch offen**: nichts bearbeitet · **sicher**: mindestens 4 Aufgaben (`MIN_SICHER`) und mindestens 80 % richtig
  (5 von 6) · **wackelt**: mindestens die Hälfte richtig, oder alles richtig, aber noch zu wenige Aufgaben (das steht
  dann dabei: „noch zu wenige Aufgaben für sicher“) · **fehlt**: weniger.
- Der **Probetest** steht je Thema eigens da („im Probetest 0 von 2 richtig“), auch wenn späteres Üben ihn aus den letzten 6
  schiebt, und der nächste Schritt nennt sein Ergebnis („der Probetest ist gemacht (4 von 7 richtig)“).

Strenger seit dem 10.12.2026 (niko, nach einer Einheit): Im Kurzcheck waren alle 8 Fragen richtig, das sind 2 je Thema, und
2 von 2 galt als „sicher“. Also schlug die App sofort den Probetest vor, der eine 3 wurde. Danach wurden zwei Themen geübt,
4 der 10 Aufgaben erst im zweiten Versuch richtig; die 5 Übungen je Thema schoben die Fehler des Probetests aus den letzten 6,
und überall stand wieder „sicher“. Jetzt reicht der Kurzcheck allein nie für „sicher“: zu jedem Thema wird geübt (oder die
Lehrkraft schätzt es mündlich ein), bevor der Probetest kommt. In der letzten Einheit vor dem Test wartet der Probetest wie
bisher nur, bis nichts mehr fehlt.

Dazu je Thema die Zeit, die Hilfen und wie viele Aufgaben noch offen sind, und ein Satz „Als Nächstes“: zuerst
der Kurzcheck, dann das schwächste Thema, am Ende der Probetest. Die Farbe steht immer mit Wort und Zeichen da.

## Regeln

- Wie bei „Stoff vorbereiten“: Fotos nur nach „kein Name auf den Blättern“, der Name des Schülers ist in der
  Anfrage maskiert, ohne KI oder Budget startet nichts, ein Lauf je Schüler zur selben Zeit.
- Ein ungültiges, vergangenes oder mehr als ein Jahr entferntes Datum startet nichts und trägt keinen Test ein.
- „Verwerfen“ löscht die nicht gesendeten Blätter und die mitgegebenen, noch nicht gelösten Übungsblätter für zu
  Hause (mit ihrer Hausübung); der eingetragene Test bleibt im Kalender. Was schon gelöst ist, bleibt immer.
- **Fächer ohne Lehrplan in der App** (alles außer Mathematik, Deutsch, Englisch: Geografie, Physik, Biologie,
  Sachunterricht …): dort gibt es keine Fähigkeiten, also bleibt jede Aufgabe ohne (`fachHatFaehigkeiten` in
  `lib/lehrplan.ts`, `checkTask(…, { ohneFaehigkeit })`). Sie zählt für Ergebnis, Zeit und Ampel, nicht für den
  Lernstand je Fähigkeit. Vor dem 10.12.2026 fiel in diesen Fächern jede Aufgabe mit „Bitte eine Fähigkeit
  zuordnen“ weg. Für Rechnungen gibt es in jedem Fach den Aufgabentyp „Rechnung“ (`DEFAULT_CATEGORIES`).
- **Ein Test-Paket je Test.** Wird für denselben Test ein zweites gebaut, zeigen Heute, die Prüfung und die
  Einheit weiter das übernommene (`testpaketZu`). Erst wenn das neue übernommen ist, löst es das alte ab; dessen
  ungelöste Blätter für zu Hause fallen dann weg.
- **Rechnungen außerhalb von Mathematik.** Rechenweg- und Sachaufgaben (jede Zeile wird von der App geprüft) gibt
  es nur in Mathematik. In jedem anderen Fach sagt die Anfrage das der KI (`formatGrenzen` in
  `lib/ai/features.ts`), und eine Rechnung, die sie trotzdem als Rechenweg schickt, bleibt als Rechnung mit einer
  Zahl als Ergebnis erhalten (Einheit in der Angabe, Weg in der Lösung). Vorher fielen solche Aufgaben weg: ein
  Physik-Paket verlor 11 von 34 Aufgaben, der Probetest hatte noch 2 von 8 (Lauf mit echter KI, 10.12.2026).
  Den genauen Grund jeder weggelassenen Aufgabe schreibt der Server ins Protokoll (`[ki-aufgabe] weggelassen …`).
- **Ergebnis mit Einheit.** Bei einer Rechnung ist „20 km/h“ statt „20“ richtig (`zahlVorEinheit` in
  `lib/tasks.ts`); die App prüft die Zahl, nicht die Einheit. „m/s“ steht in der Angabe wie „km/h“ in der Zeile,
  nicht mit Bruchstrich.
- **Dokumentation.** Eine Einheit, in der nur mit dem Test-Paket geübt wurde, steht mit dem Fach des Pakets und
  seinen Themen in der Dokumentation, auch wenn im Stundenplan ein anderes Fach steht (`buildUnitReport` in
  `lib/learning.ts`: Fach vom Blatt, Thema von der Aufgabe, wenn es keine Fähigkeit gibt).
- Kosten, gemessen am 10.12.2026 mit claude-sonnet-5-5 (drei Test-Pakete, Geografie und Physik): ein Test-Paket
  0,29 bis 0,34 $ mit der zweiten Prüfung und 2,5 bis 3 Minuten; 6 neue Aufgaben zu einem Thema 0,07 $ und etwa
  30 Sekunden; Übungsblätter für 2 Tage 0,09 $ und etwa 40 Sekunden; ein Heft mit 5 Aufgaben lesen 0,02 $ und
  9 Sekunden. Eine ganze Stunde mit allem lag bei 0,45 bis 0,50 $.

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
| Tests | `lib/testplan.test.ts`, `lib/heft.test.ts`, `lib/testpaket-simulation.test.ts` (was die Simulationen vom 10.12.2026 fanden) |

- **Übungen je Thema.** Die Übungen eines Test-Pakets (18 Aufgaben) sind ein Blatt je Thema, damit die Stunde
  Thema für Thema gehen kann. `stoffpakete.uebung_id` ist das erste; alle Blätter liefert `paketBlaetter`.
- **Einheiten bis zum Test.** Aus dem Stundenplan: veröffentlichte Wochen zählen sicher, für Wochen ohne Plan gilt
  das Muster der letzten veröffentlichten Woche als „voraussichtlich“, dazu von Hand geplante Einheiten und die
  laufende. Bleibt keine Einheit oder nur eine, obwohl noch Themen offen sind, steht eine Warnung da.
- **Nächster Schritt.** Immer genau einer, in dieser Reihenfolge: was gerade am Tablet läuft, der Kurzcheck, das
  schwächste Thema, zu dem noch ein Blatt da ist, neue Aufgaben zu einem Thema, das noch nicht sitzt (eine
  KI-Anfrage ohne Fotos, 6 Aufgaben, zweimal geprüft), der Probetest. In der letzten Einheit vor dem Test
  kommt der Probetest, sobald kein Thema mehr „fehlt“. Ist alles sicher und der Probetest gemacht, geht es mit
  Wiederholen weiter: erst die Übungen, die noch niemand gemacht hat, dann neue Aufgaben zu dem Thema, das am
  längsten nicht geübt wurde (eine Einheit dauert 100 Minuten, „fertig“ wäre dort kein Schritt). Die Karte steht
  in der geführten Einheit über jeder Stufe. In einer Einheit steht der Test des Fachs dieser Einheit oben
  (`fahrplanFuerEinheit`), ein anderer Test desselben Schülers in einer Zeile darunter.
- **Test verschoben.** Auf der Karte unter „Test verschoben?“ lässt sich das Datum ändern (`verschiebeTest` in
  `lib/stoffpaket.ts`): Paket, Ampel und Antworten bleiben, der Plan rechnet mit dem neuen Tag. Ungelöste Blätter
  für zu Hause, die für den neuen Testtag oder später gedacht waren, fallen weg.
- **Mündlich eingeschätzt.** Am Ende der Stunde ein Tippen je Thema (sicher, wackelt, fehlt) für das, was nur
  besprochen wurde. Es gilt, bis der Schüler wieder Aufgaben dieses Themas löst; dann zählen die Antworten.
- **Übungsblätter für zu Hause.** Eines je Tag bis zum Test (auf einmal für höchstens die nächsten 6 Tage; für
  spätere Tage in einer späteren Einheit, dann passen sie zum Stand von dann; je 5 Aufgaben, die schwachen Themen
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
  Solange die Lehrkraft eine Aufgabe noch bewertet („teilweise oder falsch?“), sieht der Schüler die Zeile
  schon, wenn die Lesung klar war. Die letzten Striche werden auch gespeichert, wenn das Tablet zugeklappt wird.
- **Üben ohne eigene Aufgaben der App.** In einem Fach ohne Lehrplan zeigt die Stufe „Üben“ auf den Test-Fahrplan
  darüber und führt mit einem Knopf zum Schluss der Stunde (vorher stand dort „Es gibt noch kein Thema“).
- **Kurzcheck: „Weiß ich nicht“.** Statt zu raten; zählt als nicht gekonnt und steht in der Ampel eigens da.

- **Derselbe Stoff bei einem zweiten Schüler** (niko, 10.12.2026: zwei Schüler derselben Schulstufe, das Paket
  musste zweimal gebaut werden; `lib/testpaket-kopie.ts`). Ein fertiges Test-Paket lässt sich für einen weiteren
  Schüler **übernehmen**, ohne die KI noch einmal zu fragen: am Paket unter „Lernt noch jemand denselben Stoff?“
  (Schüler wählen, Tag des Tests steht schon da) oder bei „Test steht an“ des zweiten Schülers unter „Gleicher Stoff
  wie bei einem anderen Schüler?“ (ein Tipp; angeboten werden Pakete derselben Schulstufe, deren Test noch kommt,
  und von Schülern, die gerade in einer Einheit sitzen). Kopiert werden Lernzettel, Kurzcheck, Übungen (auch
  später dazugekommene), Probetest und Spielkarten, nicht die Übungsblätter für zu Hause. Die Kopie ist ein eigenes
  Paket mit eigenen Blättern und eigener Prüfung im Kalender (eine am selben Tag im selben Fach schon eingetragene
  wird genommen) und sofort übernommen. Antworten, Ampel, Einschätzungen und Fahrplan bleiben je Schüler getrennt.
  Ein zweiter Tipp legt nichts doppelt an (`stoffpakete.kopie_von` zeigt auf das Paket, das wirklich gebaut wurde).

## Noch nicht gebaut

Mehrere Tests desselben Schülers teilen sich die Einheiten noch nicht untereinander auf (jeder Test rechnet mit
allen Einheiten bis zu seinem Tag). Eine eigene Seite „Nutzung“ gibt es nicht. Wird die Prüfung gelöscht, bleibt
das Test-Paket beim Schüler stehen, aber ohne Fahrplan. Die Schwellen der Ampel (sicher ab 80 %) und die
Zahlen (5 Aufgaben je Tag, höchstens 6 Tage) sind Annahmen und noch an keinem echten Test gemessen. Gibt ein
Schüler ein leeres Heft ab, gilt das Übungsblatt als gemacht, ohne dass eine Antwort zählt.
