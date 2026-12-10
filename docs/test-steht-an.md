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
   Thema gleich viele), **Übungen** (12), **Probetest** (8, an die Prüfung gebunden wie eine Probeschularbeit)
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

## Noch nicht gebaut (nächste Schritte des Plans)

Geführte Stunde entlang der Ampel, Übungsblätter für jeden Tag bis zum Test, die Liste „Tests in den nächsten
14 Tagen“ auf Heute, die Einheiten laut Stundenplan bis zum Test, die Schreibfläche mit Stift für Rechnungen,
gelöste Blätter vom Foto in die Ampel, „Weiß ich nicht“ im Kurzcheck.
