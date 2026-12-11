# Biko unterrichtet

niko, 11.12.2026: „es soll wie ein eigener Lehrer funktionieren. ich bin dann nur da als Zuschauer. die Extension soll dann
sozusagen alles machen und als Lehrer arbeiten und sich um alles kümmern. ich kann den Stoff hochladen.“ Und gleich danach:
„der Schüler soll ja nichts von Biko mitbekommen.“

Daraus ist keine Browser-Erweiterung geworden, sondern ein Schalter in der laufenden Einheit: **„Biko starten“**. Ist er an,
tut Biko am Server, was sonst die Lehrkraft im geführten Ablauf tippt (docs/einheit-ablauf.md). Die Lehrkraft schaut zu und
kann jederzeit **„Übernehmen“**.

Das hat nichts mit „Biko-Chef“ aus docs/biko.md zu tun (Tagesbriefing und Material über einen eigenen Server): dieser Modus
läuft ganz in DreamStudy und über die KI der App.

## Was Biko in Stufe 1 macht

| Stufe des Ablaufs | Was Biko tut |
|---|---|
| Start | Ist für die Einheit schon Stoff vorbereitet, nimmt es „Neues Thema“. Sonst fragt es die Lehrkraft, womit gearbeitet wird. |
| Stoff | Wartet, bis „Präsentation und Übungen erstellen“ fertig ist, und übernimmt den Stoff dann selbst. |
| Erklären | Zeigt Schritt für Schritt die Erklärung am Tablet (Folie und Text), stellt die Frage des Schritts, beurteilt die getippte Antwort, gibt einen Denkanstoß und löst nach dem zweiten Versuch auf. „Das habe ich nicht verstanden“: derselbe Schritt noch einmal einfacher (höchstens zweimal). |
| Kurztest | Bei „Weiter mit …“: erstellt den Kurztest und sagt danach, wie er war. |
| Üben | Schickt Übungen nach der Regel des Ablaufs (`naechsteUebung`: Übungsblatt aus dem Stoff, dann Aufgaben zu den Fehlern, dann das nächste Thema), in Mathematik als Heft mit dem Stift. Nach jeder Übung steht am Tablet, wie sie war. |
| Schluss | Kurz vor dem geplanten Ende (oder wenn alles geübt ist): Verabschiedung am Tablet, dann wird die Einheit beendet wie mit „Einheit beenden“, die Dokumentation schreibt sich, die Hausübung wird freigegeben. |

Kommt Biko nicht weiter (kein Stoff, kein Tablet, das Heft war nicht lesbar, ein Schritt ist nicht verstanden und es gibt
keine andere Erklärung), steht der Grund gelb auf der Karte der Lehrkraft, und ihre gewohnten Knöpfe sind wieder da. Biko rät
nie.

## Der Schüler merkt nichts von Biko

Am Tablet steht nichts von Biko: keine Figur, kein Name, keine Stimme, kein „ich“. Die Seiten heißen „Schritt 2 von 5“,
„Frage“, „Noch einmal, anders erklärt“ und sehen aus wie jede Seite der App (components/device/Lernschritt.tsx).

- Die KI bekommt den Namen Biko gar nicht erst als Rolle, und ihr wird gesagt, dass ihr Text als Text der App erscheint.
- Was sie schreibt, wird geprüft (`verraet` in lib/biko-unterricht-ki.ts): bei „ich“, „mir“, Biko, KI, Assistent gilt zwar ihr
  Urteil, am Tablet stehen aber die festen Sätze („Ein Teil davon stimmt schon.“).
- Der Sprechtext des Lernpakets ist für eine Lehrkraft geschrieben, die redet („Ich zeige dir 18/30“). Weil niemand spricht,
  schreibt die KI ihn einmal je Stoff zum **Lesetext** um (`lesetexte`). Ein Schritt bekommt den Lesetext nur, wenn jede Zahl
  des Sprechtexts noch da ist, keine dazugekommen ist, die Länge passt und kein „ich“ darin steht. Sonst bleibt der Sprechtext.
- Vorgelesen wird nichts. Wer noch nicht gut liest, braucht jemanden, der mitliest.

Auf der Seite der Lehrkraft heißt alles Biko: die Karte, das Protokoll, der Grund am Ende der Einheit („Biko unterrichtet“).

## Was die Lehrkraft sieht

Die Karte „Biko unterrichtet“ steht in der Einheit über dem geführten Ablauf (components/einheit/BikoKarte.tsx): was Biko
gerade tut, ein Protokoll (was Biko gezeigt und geschickt hat, was das Kind geantwortet hat, wie es beurteilt wurde), bis
wann es unterrichtet und was die KI in dieser Einheit bisher gekostet hat. Sie lädt sich alle paar Sekunden neu.

- **„Übernehmen“** schaltet Biko sofort aus. Der Ablauf steht genau dort, wo Biko war, mit den gewohnten Knöpfen.
- **„Biko starten“** macht dort weiter. Das Protokoll bleibt.
- „Einheit beenden“ beendet auch Biko.
- Nach dem Ende durch Biko gilt wie immer „Einheit fortsetzen“ (zehn Minuten). Die Dokumentation wartet auf „Bestätigen“.
- Den Schalter sieht vorerst nur die Verwaltung.

## Zeit

Sind beim Einschalten von der geplanten Dauer (Wochenplan, sonst 100 Minuten) noch mindestens 20 Minuten übrig, unterrichtet
Biko bis zu ihrem Ende: 6 Minuten davor schickt es keine neue Übung mehr, zum Ende hört es auch mitten in einer Übung auf.
Sonst hört es auf, wenn alles von heute geübt ist. Gibt es keine Aufgaben mehr und noch Zeit, öffnet es die Lernspiele zum
Stoff. Höchstens 10 Übungen je Einheit.

## Kosten

Biko nutzt die KI der App (Budget und Protokoll wie alles andere, Mehr › KI-Kosten). Über ein Claude-Abo geht das nicht.
Gemessen in einer Probe-Einheit mit echter KI am 11.12.2026 (Mathematik, Brüche kürzen, 5 Schritte, 2 Übungen im Heft):

| Aufruf | Anzahl | Kosten |
|---|---|---|
| Stoff vorbereiten (Lernpaket, Übungen, Präsentation) | 1 | 0,18 € |
| Lesetext zum Stoff | 1 | 1 Cent |
| Antwort beurteilen | 5 | je 0,4 Cent, etwa 2 Sekunden |
| Noch einmal erklären | 1 | 0,4 Cent, etwa 3 Sekunden |
| Heft lesen | 2 | je 2 Cent, 3 bis 6 Sekunden |
| Zusammenfassung der Einheit | 1 | 0,6 Cent |
| **Summe** | 12 | **0,26 €** |

Ohne KI (ausgeschaltet oder Budget erreicht) läuft Biko weiter: Antworten beurteilt es nach den Stichwörtern und Zahlen der
erwarteten Antwort (vorsichtig: lieber „Fast“ als ein falsches „Richtig“), statt einer neuen Erklärung zeigt es die
hinterlegte Hilfe des Schritts, Übungen kommen mit Antwortfeldern statt im Heft.

## Grenzen von Stufe 1

- Ein Kind am Tablet. Am eigenen Laptop des Schülers lässt sich Biko nicht einschalten.
- Biko sieht nur das Tablet. Was auf Papier passiert, braucht ein Foto der Lehrkraft.
- Das Kind kann nichts frei fragen und nicht sprechen; Antworten werden getippt, Rechnungen im Heft geschrieben.
- Der Text von heute in Deutsch und Englisch (Text fotografieren, Fehler üben) ist nicht dabei: Biko arbeitet mit dem
  vorbereiteten Stoff.
- Die Erklärung ist nur so gut wie der vorbereitete Stoff. Die Lehrkraft kann ihn vor dem Start ansehen.
- Jemand sollte im Raum sein.

## Technik

- `lib/biko-unterricht.ts`: der Zustand je Einheit (`biko_unterricht`: an, Daten als JSON), das Protokoll (`biko_protokoll`)
  und `takt(unitId)`: liest den Stand und tut den nächsten fälligen Schritt. Idempotent, je Einheit nie zweimal zugleich.
  `takt` läuft nach jedem Tipp am Tablet und alle 5 Sekunden für alle Einheiten mit Biko (`bikoTick` in instrumentation.ts).
- Biko bewegt nur den Stand des geführten Ablaufs (lib/einheit-ablauf.ts: Weg, Stufe, Schritt) mit denselben Funktionen wie
  die Knöpfe der Lehrkraft und trägt Antworten ins Cockpit ein (`setzeAntwort`: richtig nur beim ersten Versuch, beim zweiten
  „teilweise“). Es gibt keinen zweiten Ablauf.
- `lib/biko-unterricht-ki.ts`: die drei KI-Stellen (`biko_antwort`, `biko_erklaeren`, `biko_lesetext` in lib/ai/config.ts),
  die Regeln ohne KI und die Prüfung der KI-Texte. Namen gehen maskiert an die KI.
- `app/biko-unterricht-actions.ts`: „Biko starten“ und „Übernehmen“ für die Lehrkraft, „weiter“, Antwort und „nicht
  verstanden“ für das Tablet.
- Tablet: `app/geraet/page.tsx` zeigt `Lernschritt`, solange Biko an ist und die Ansicht „Aufgaben“ offen ist. Eine Übung
  öffnet Biko selbst. Ein geprüftes Heft bleibt 45 Sekunden stehen (oder bis das Kind zurückgeht), ein Blatt mit
  Antwortfeldern 8 Sekunden nach der letzten Antwort; dann steht das Ergebnis da, und nach „Weiter“ (oder 60 Sekunden) kommt
  die nächste Übung.
- Tests: `lib/biko-unterricht.test.ts`.
