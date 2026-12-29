# Biko unterrichtet

niko, 11.12.2026: „es soll wie ein eigener Lehrer funktionieren. ich bin dann nur da als Zuschauer. die Extension soll dann
sozusagen alles machen und als Lehrer arbeiten und sich um alles kümmern. ich kann den Stoff hochladen.“ Und gleich danach:
„der Schüler soll ja nichts von Biko mitbekommen.“

Daraus ist keine Browser-Erweiterung geworden, sondern ein Schalter in der laufenden Einheit: **„Biko starten“**. Ist er an,
tut Biko am Server, was sonst die Lehrkraft im geführten Ablauf tippt (docs/einheit-ablauf.md). Die Lehrkraft schaut zu,
liest mit, was Biko ihr laufend meldet, schreibt Biko, was zu tun ist, und kann es jederzeit **stoppen**. Die Einheit
beendet immer die Lehrkraft.

**Feste Regel** (niko, 12.12.2026: „Biko darf niemals mit dem Schüler direkt reden. Auch darf der Schüler niemals Biko
sehen“): Biko gibt es nur auf der Seite der Lehrkraft. Am Tablet steht gewöhnlicher Text der App, und es gibt dort keinen
Weg, Biko etwas zu fragen. Das ist keine Ausbaustufe, die noch kommt: „das Kind fragt Biko“ wird nicht gebaut.

Am 12.12.2026 hat niko Biko zum ersten Mal in einer echten Einheit eingeschaltet. Was dabei herauskam, steht unten jeweils
dabei: Biko wartete auf eine Wahl, deren Knöpfe eine Karte tiefer standen („ich verstehe nicht, was er jetzt genau macht“),
schickte dreimal dieselbe Übung, wollte 28 Minuten über das geplante Ende hinaus unterrichten und die Einheit selbst beenden
(„er soll zur geplanten Zeit aufhören aber nicht selbst die Einheit beenden“), es gab kein Feld für „da tut er sich schwer“,
und die Präsentation war für die Lehrkraft nicht zu sehen. Dazu sein Wunsch: „was gut wäre ist wenn Biko mir laufend Infos
geben kann und ich mit ihm auch schreiben kann damit er weiß was zu tun ist“.

Das hat nichts mit „Biko-Chef“ aus docs/biko.md zu tun (Tagesbriefing und Material über einen eigenen Server): dieser Modus
läuft ganz in DreamStudy und über die KI der App.

## Was Biko macht

| Stufe des Ablaufs | Was Biko tut |
|---|---|
| Start | Biko wählt selbst, in dieser Reihenfolge: heute ist schon Stoff hochgeladen (das neue Thema); am Tablet ist schon eine Übung dieser Einheit (dort weiter); die Lehrkraft hat einen Wunsch genannt; ein Test steht an (der Test-Fahrplan); es gibt Stoff vom letzten Mal (der Kurztest dazu). Nur wenn es nichts davon gibt, fragt Biko nach dem Stoff. Was es gewählt hat, steht im Protokoll. |
| Stoff | Wartet, bis „Präsentation und Übungen erstellen“ fertig ist, und übernimmt den Stoff dann selbst. |
| Erklären | Zeigt Schritt für Schritt die Erklärung am Tablet (Folie und Text), stellt die Frage des Schritts, beurteilt die getippte Antwort, gibt einen Denkanstoß und löst nach dem zweiten Versuch auf. „Das habe ich nicht verstanden“: derselbe Schritt noch einmal einfacher (höchstens zweimal). |
| Kurztest | Bei „Weiter mit …“: erstellt den Kurztest und sagt danach, wie er war. |
| Üben | Was als Nächstes kommt: zuerst ein Wunsch der Lehrkraft; dann, wenn ein Test ansteht, der nächste Schritt des Test-Fahrplans (unten); sonst die Regel des Ablaufs (`naechsteUebung`: Übungsblatt aus dem Stoff, dann Aufgaben zu den Fehlern, dann das nächste Thema). In Mathematik als Heft mit dem Stift. Nach jeder Übung steht am Tablet, wie sie war. Dasselbe Thema kommt nicht endlos: zweimal hintereinander alles richtig heißt, es sitzt; gibt es dann kein anderes Thema, öffnet Biko die Lernspiele und schreibt der Lehrkraft, dass sie ein Thema nennen kann. Eine Übung, deren Antworten alle auf die Bewertung der Lehrkraft warten (freie Antworten), kommt auch nicht noch einmal. |
| Ende | Zum geplanten Ende (oder wenn alles geübt ist) **hört Biko auf und schaltet sich aus. Die Einheit läuft weiter**: die Lehrkraft beendet sie selbst, Dokumentation und Hausübung wie immer im Abschluss. Eine Übung, die läuft, bleibt am Tablet. |

### Ein Test steht an

Hat der Schüler im Fach der Einheit ein übernommenes Test-Paket (lib/testplan.ts), geht Biko nach demselben „Nächsten Schritt“
wie die Karte der Lehrkraft: der Kurzcheck, dann die Übungen zum schwächsten Thema, der Probetest (nur, wenn noch mindestens
30 Minuten bleiben: er hat einen Versuch). Sind zu einem Thema alle Übungen gemacht und es sitzt noch nicht, lässt Biko neue
Aufgaben dazu erstellen („Neue Aufgaben dazu“, KI, ein paar Cent): je Thema einmal und höchstens zweimal je Einheit. Solange
sie entstehen (etwa eine Minute), wartet das Tablet. Hat der Fahrplan nichts, was Biko schicken kann, gilt die Regel des
Ablaufs.

### Biko nimmt eine fertige Präsentation

niko, 12.12.2026: „wie startet Biko die Präsentation?“ Gemeint war eine fertige, hochgeladene Präsentation aus
**Mehr › Präsentationen** (57 Folien mit Vortragstext). In der Biko-Karte steht darum **„Fertige Präsentation zeigen“**: eine
Präsentation wählen (die des Fachs der Einheit stehen oben) und **„Biko nimmt diese Präsentation“** tippen. Das kostet nichts.

- Aus den Folien wird einmal ein Lernpaket (`lib/praesentation-schritte.ts`): je Folie ein Schritt mit der Nummer der Folie.
  Der Text des Schritts ist der Vortragstext der Folie; hat sie keinen, sind es die Zeilen der Folie.
- **Fragen zum Tippen** gibt es nur, wo im Vortragstext die Antwort dazu steht: „Frage: „…?“ Erwartet: …“ in einer Zeile
  (auch „Antwort:“, „Musterantwort:“, „Lösung:“, und „1. …? Antwort: …“ ohne das Wort „Frage“), oder eine eigene Zeile
  „Erwartete Antwort: …“ zur Frage auf der Folie. Diese Zeilen fallen aus dem Text und stehen **nie** am Tablet. Hat eine Folie
  mehrere solche Fragen, bekommt jede ihren Schritt mit derselben Folie. Eine Zeile der Folie, die nur mit „?“ endet, wird nicht
  gefragt: das ist meist ein Zitat oder eine Überschrift.
- Die Folie zeigt am Tablet und in der Biko-Karte gleich alles, was sonst Klick für Klick aufgedeckt wird (`SchuelerDeck alles`):
  niemand klickt sie weiter. Das gilt auch für den Stoff aus „Stoff vorbereiten“.
- Gibt es zur Präsentation schon ein Lernpaket (aus „Stoff vorbereiten“ oder importiert), nimmt Biko dieses.
- Wird die Präsentation oder ihr Vortragstext später geändert, baut Biko die Schritte beim nächsten Mal neu.
- Das Tablet zeigt Folie, Lesetext und die Frage, sonst nichts; nach der letzten Folie kommen die Übungen wie immer
  (Wunsch, Test-Fahrplan, sonst Lernspiele). Die Einheit beendet Biko auch hier nicht.
- Der Lesetext entsteht bei langen Präsentationen in Blöcken (höchstens 8 Schritte und 5 000 Zeichen): der erste vor der
  ersten Folie, die nächsten, während das Kind liest (`leseVor`), damit beim Weitertippen niemand wartet.
- Bei mehr als 12 Schritten zeigt das Tablet oben einen Balken statt eines Strichs je Schritt.

Geprüft am 12.12.2026 mit der echten Präsentation „PUP 7 Sozialpsychologie“ (57 Folien, Vortragstext zu jeder Folie, 60 000
Zeichen): 57 Folien gelesen, 17 Fragen mit Antwort erkannt, 58 Schritte, keine Antwort einer gestellten Frage im Text.

Grenzen: höchstens 60 Folien; eine Präsentation, deren Folien die App nicht als Text lesen kann (keine Elemente mit der Klasse
„folie“ und keine `<section>`), kann Biko nicht nehmen und sagt das. Der Vortragstext ist für die Lehrkraft geschrieben
(„Klick für Klick aufdecken“, „das soll sie aufzählen können“): mit KI schreibt Biko ihn zum Lesetext um, ohne KI steht er
unverändert am Tablet. Ohne KI beurteilt Biko eine getippte Antwort nur nach Stichwörtern, eine richtige Antwort in eigenen
Worten gilt dann oft nur als „teilweise“.

## Die Lehrkraft schreibt Biko

Auf Bikos Karte steht das Feld **„Schreib Biko, was zu tun ist“**, darunter kurze Aufträge zum Antippen („Wie läuft es?“,
„Weiter“, „Noch einmal erklären“, „Zu den Übungen“, „Lernspiele“). Die Nachricht und Bikos Antwort stehen im Protokoll der
Karte; am Tablet erscheint davon nur die Folge (der nächste Schritt, die nächste Übung).

Biko nimmt nur Aufträge aus einer festen Liste (`AUFTRAEGE` in lib/biko-unterricht-ki.ts); jeder ist eine Handlung, die es
im Ablauf schon gibt:

| Die Lehrkraft schreibt | Was Biko tut |
|---|---|
| ein Thema: „mehr present perfect“, „unless, past continuous“ | Übungen dazu kommen als Nächstes (unten: wie aus dem Wort ein Thema wird). Mitten in einer Erklärung oder Übung erst danach; Biko sagt das dazu. |
| „weiter“ | Überspringt, was am Tablet steht: der nächste Erklärschritt (eine offene Frage bleibt ohne Antwort), nach dem letzten die Übungen; eine laufende Übung bleibt liegen und die nächste kommt; der Kurztest bleibt, wie er ist. |
| „zu den Übungen“ | Beendet die Erklärung oder den Kurztest und übt gleich. |
| „noch einmal erklären“ | Derselbe Schritt steht noch einmal einfacher am Tablet, wie nach „Das habe ich nicht verstanden“ (höchstens zweimal je Schritt). |
| „Lernspiele“ | Das Tablet zeigt die Lernspiele zum Stoff, bis „weiter“ oder ein Thema kommt. |
| „bis 12:30“, „10 Minuten länger“ | Biko arbeitet bis zu dieser Uhrzeit (höchstens vier Stunden voraus) und hört dann auf. |
| „neuer Stoff“ | Wie der Knopf „Neuen Stoff hochladen“. |
| „stopp“ | Wie „Biko stoppen“. |
| „wie läuft es?“ | Der Stand in zwei, drei Sätzen: wo das Kind in der Erklärung steht, Ergebnis des Kurztests, Übungen mit Fehlern je Thema, was als Nächstes kommt, bis wann Biko arbeitet. |
| „jetzt Hausübung“ | Biko sagt, dass die Hausübung beim Abschluss entsteht. In der laufenden Einheit schickt es nur Übungen. |

Mit KI (`biko_auftrag`, der schnelle Tarif) liest sie die Nachricht frei („er tut sich bei unless schwer, und wir machen
heute nur bis halb“) und wählt Aufträge aus der Liste; die App führt sie aus und bestätigt selbst, was geschehen ist (ein
Satz der KI dazu wird nicht gezeigt). Eine genauere Frage („wo hängt er?“, „warum hast du das geschickt?“) beantwortet die
KI aus dem Stand der Einheit und dem Protokoll, die sie dafür bekommt, ohne den Namen des Kindes. Was nicht in der Liste
steht (die Einheit beenden, dem Kind etwas ausrichten, eine eigene Aufgabe schreiben), kann Biko nicht und sagt das. Ohne KI
gelten Stichwörter (`auftragOhneKi`): die Wörter der Tabelle sind Aufträge, alles andere sind Themen zum Üben.

**Aus einem Wort wird ein Thema** ohne KI: ein Thema des anstehenden Tests, wenn alle Wörter in seinem Namen stehen
(„unless“ ist „Conditional and Unless“, dann kommen die Übungen des Test-Pakets dazu), sonst eine Fähigkeit, wenn die App
sicher ist, welche gemeint ist. Ist sie nicht sicher, zeigt die Karte bis zu drei Vorschläge zum Antippen und merkt sich die
Wahl für dieselben Wörter. Gibt es dazu keine Aufgaben, sagt die Karte das und verweist auf **„Neuen Stoff hochladen“**: der
Ablauf geht zum Stoff, darunter erscheint die Karte zum Hochladen (Fotos oder ein Satz). Sobald Präsentation und Übungen
fertig sind, übernimmt Biko sie und erklärt.

### Biko meldet laufend, wo es hängt

Ohne dass die Lehrkraft fragt, stehen im Protokoll gelb mit einem Auge (`beobachte`):

- jede Aufgabe, die endgültig falsch ist: die Frage, die Antwort des Kindes und die richtige („Aufgabe 2 von 8 falsch …
  Antwort: „7/9“, richtig: „2/3““). Höchstens vier auf einmal; im Heft kommen sie beim Prüfen zusammen.
- wenn am Tablet vier Minuten nichts kommt: keine Antwort in der Übung, keine Antwort auf die Frage eines Erklärschritts,
  kein „Weiter“. Einmal je Stelle. Im Heft nicht, dort schreibt das Kind lange, ohne dass etwas ankommt.

Dazu wie bisher: jeder Erklärschritt, jede Antwort mit Urteil, jedes „Das habe ich nicht verstanden“, jede geschickte und
jede fertige Übung mit Ergebnis.

Kommt Biko nicht weiter (kein Stoff, kein Tablet, das Heft war nicht lesbar, ein Schritt ist nicht verstanden und es gibt
keine andere Erklärung), steht der Grund gelb auf der Karte der Lehrkraft, und ihre gewohnten Knöpfe sind wieder da. Biko rät
nie.

## Biko nimmt die korrigierte Schularbeit

niko, 15.12.2026: Eileens korrigierte Deutsch-Schularbeit (Gruselgeschichte, Note 3) war am Handy unter „Gelöstes Blatt
einlesen“ hochgeladen und übernommen, Biko antwortete im Chat aber „Die Schularbeit kann ich nicht selbst ansehen … Nenn mir die
Fehlerthemen“. Biko schaute nie in die eingelesenen Arbeiten. Jetzt (lib/biko-arbeit.ts):

- **So kommt die Arbeit hinein:** Profil des Schülers › Prüfungen › „Gelöstes Blatt einlesen“ (auch über den Link
  „Korrigierte Schularbeit einlesen“ in Bikos Karte): Fotos der Arbeit mit den Korrekturen, die KI liest sie, die Lehrkraft prüft
  die Vorschau und tippt „Ins Profil übernehmen“. Dabei entstehen die Fehler-Erkenntnisse mit den Stellen aus der Arbeit.
- **Heute eingelesen** (Wiener Tag, Fach der Einheit): Biko nimmt sie von selbst, am Start gleich nach dem Stoff von heute und
  auch, wenn es gerade auf den Stoff wartet. Es startet „Stoff vorbereiten“ mit den Fehlern als Anweisung (Teile wie im geführten
  Ablauf: Präsentation, Übungsblatt, Lernzettel; ohne Fotos), erklärt dann und übt wie mit jedem Stoff.
- **Älter** (bis 60 Tage): nur auf Zuruf, mit dem Knopf „Fehler aus der Schularbeit üben“ in Bikos Karte oder im Chat
  („nimm die Schularbeit“, „Fehler aus der SA“; ohne KI an den Wörtern Schularbeit, SA, LZK, korrigierte Arbeit erkannt).
- **Geht kein Stoff** (KI aus, Budget, schon Stoff in der Einheit): die Fähigkeiten der Fehler werden Wünsche, also Übungen ohne
  eigene Erklärung. Biko sagt im Protokoll, warum.
- Fehler sind die offenen Fehler-Erkenntnisse des Blatts (höchstens 8, mit bis zu drei Stellen „falsch → richtig“ je Fehler); gibt
  es keine, die falsch oder halb bewerteten Zeilen mit dem, was falsch war. Die Fotos gehen nicht noch einmal an die KI.
- Der Stand für den Chat nennt die Arbeit und ihre Fehler; Biko sagt nie mehr, dass es eine Schularbeit nicht sehen kann.

## Der Schüler sieht und hört nie etwas von Biko

niko, 11.12.2026: „der Schüler soll ja nichts von Biko mitbekommen“, und am 12.12.2026 als feste Regel: „Biko darf niemals
mit dem Schüler direkt reden. Auch darf der Schüler niemals Biko sehen.“

Am Tablet steht nichts von Biko: keine Figur, kein Name, keine Stimme, kein „ich“. Die Seiten heißen „Schritt 2 von 5“,
„Frage“, „Noch einmal, anders erklärt“ und sehen aus wie jede Seite der App (components/device/Lernschritt.tsx). Das Kind
kann dort lesen, antworten, „Weiter“ und „Das habe ich nicht verstanden“ tippen; ein Feld, in dem es etwas fragen oder
schreiben könnte, das an Biko geht, gibt es nicht und wird es nicht geben. Was die Lehrkraft Biko schreibt und was Biko ihr
meldet, steht nur auf ihrer Seite. Wer hier etwas ändert, prüft es gegen diese Regel (die Tests suchen am Tablet nach
„Biko“, „KI“, „Assistent“, „ich“).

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
gerade tut, während der Erklärung **die Folie des Schritts, die Frage und die erwartete Antwort** (der Spiegel des Tablets
zeigt keine Folien) mit dem Weg zur ganzen Präsentation, das Feld „Schreib Biko, was zu tun ist“ mit den kurzen Aufträgen,
darunter das Protokoll als Gespräch, das Neueste oben (was Biko gezeigt und geschickt hat, was das Kind geantwortet hat, wie
es beurteilt wurde, gelb: wo es hängt, umrandet: was die Lehrkraft geschrieben hat), bis wann Biko arbeitet und was die KI in
dieser Einheit bisher gekostet hat. Sie lädt sich alle paar Sekunden neu.

**Das Heft im Fenster „Bildschirm von …“ (12.12.2026).** Rechnet das Kind im Heft, zeigt das Fenster „Bildschirm von …“
die Stiftschrift mit: jeder Strich erscheint, sobald der Stift abhebt. Der Spiegel überträgt die Seite als Elemente, eine
Zeichenfläche bliebe dort leer; darum liegen die Striche am Tablet zusätzlich als unsichtbares SVG über der Zeichenfläche
(components/device/Heft.tsx `SpiegelSchicht`, `.heft-spiegel`), und die Kopie der Lehrkraft blendet es ein
(components/device/SchuelerBildschirm.tsx). Am Tablet ändert sich nichts. In Bikos Karte steht das Heft nicht (niko: „sonst
steht viel zu viel da“); eine Box dort gab es nur wenige Minuten am 12.12.

**Die Figur.** Biko im Anzug (components/biko/BikoFigur.tsx, Bilder in public/brand/biko/, verkleinerte Kopien von /chef
im Biko-Bot; die Originale liegen dort unter bilder/biko/chef/). Drei stumme Schleifen von 3 Sekunden: **hört zu**
(Biko wartet auf das Kind oder auf die Lehrkraft), **denkt** (Biko wartet auf die KI: der Stoff wird vorbereitet, neue
Aufgaben entstehen, ein Heft wird gelesen; `lehrerSicht().lage`), **spricht** (eine neue Meldung von Biko steht im
Protokoll, 3 bis 8 Sekunden je nach Länge). Bei „weniger Bewegung“ am Gerät bleibt das Standbild. Dieselbe Figur steht
beim Tagesbriefing (Heute, Erweitert › Biko); dort denkt Biko, solange er am Briefing schreibt.

- **„Biko stoppen“** (bis 12.12.2026 „Übernehmen“) schaltet Biko sofort aus. Der Ablauf steht genau dort, wo Biko war, mit
  den gewohnten Knöpfen; die Einheit läuft weiter.
- **„Biko starten“** macht dort weiter. Das Protokoll bleibt.
- „Einheit beenden“ beendet auch Biko. Biko selbst beendet die Einheit nie.
- Hat Biko von selbst aufgehört, steht der Grund blau über der Zeile „Biko unterrichten lassen“.
- **Biko gibt es nur für die Verwaltung** (niko, 12.12.2026: „Biko nur Verwalter Profil“; lib/biko.ts `bikoFuer`). Eine
  Lehrkraft ohne diese Rolle sieht den Schalter nicht. Hat die Verwaltung Biko in ihrer Einheit eingeschaltet, sieht sie
  nur den Stand, „Biko stoppen“ und das Protokoll; schreiben, Präsentation und Stoff gehen nur mit der Rolle.

## Zeit

Biko arbeitet bis zum **geplanten Ende im Wochenplan** (`endeNachPlan`: dieselbe Zeit wie „noch 50 min“ oben auf der Seite,
auch wenn die Einheit später begonnen hat; ohne Platz im Wochenplan von heute: Start plus 100 Minuten). 6 Minuten davor
schickt es keine neue Übung mehr, zum Ende hört es auch mitten in einer Übung auf. Bleiben beim Einschalten weniger als 20
Minuten, gibt es keine Uhr: dann hört Biko auf, wenn alles von heute geübt ist (mit Test-Fahrplan nach einer Übung). Macht
die Lehrkraft länger oder kürzer, schreibt sie Biko die Uhrzeit („bis 12:30“); hat Biko schon aufgehört, tippt sie wieder auf
„Biko starten“. Gibt es keine Aufgaben mehr und noch Zeit, öffnet Biko die
Lernspiele zum Stoff. Höchstens 10 Übungen je Einheit.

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

Seit 12.12.2026 kommt je Nachricht der Lehrkraft an Biko ein kurzer Aufruf dazu (`biko_auftrag`, der schnelle Tarif wie
„Antwort beurteilen“). Er ist noch nicht mit echter KI gemessen; die Karte zeigt die Kosten der Einheit laufend an.

Ohne KI (ausgeschaltet oder Budget erreicht) läuft Biko weiter: Antworten beurteilt es nach den Stichwörtern und Zahlen der
erwarteten Antwort (vorsichtig: lieber „Fast“ als ein falsches „Richtig“), statt einer neuen Erklärung zeigt es die
hinterlegte Hilfe des Schritts, Übungen kommen mit Antwortfeldern statt im Heft, und eine Nachricht der Lehrkraft versteht
es nach Stichwörtern.

## Grenzen

- Ein Kind am Tablet. Am eigenen Laptop des Schülers lässt sich Biko nicht einschalten.
- Biko sieht nur das Tablet. Was auf Papier passiert, braucht ein Foto der Lehrkraft.
- Antworten werden getippt, Rechnungen im Heft geschrieben; gesprochen wird nicht. Fragen stellt das Kind der Lehrkraft,
  nicht dem Tablet (die feste Regel oben).
- Der Text von heute in Deutsch und Englisch (Text fotografieren, Fehler üben) ist nicht dabei: Biko arbeitet mit dem
  vorbereiteten Stoff.
- Die Erklärung ist nur so gut wie der vorbereitete Stoff. Die Lehrkraft kann ihn vor dem Start ansehen.
- Welches Thema ein Wort meint, entscheidet die App ohne KI: ein Wort, das sie nicht kennt, braucht einen Tipp auf einen
  Vorschlag oder „Neuen Stoff hochladen“ („continuous“ und ein einzelnes „unless“ kennt sie).
- Biko tut nur, was in der Liste der Aufträge steht. Eine eigene Aufgabe auf Zuruf schreiben oder die Hausübung in der
  laufenden Einheit schicken kann es nicht.
- Die Antwort auf eine freie Frage („wo hängt er?“) schreibt die KI aus dem Protokoll. Sie kann sich irren; die Zeilen, auf
  die sie sich stützt, stehen direkt darunter.
- Vor dem Lernzettel eines Test-Themas, das ganz fehlt, erklärt Biko nichts: es schickt die Übungen. Erklären kann es nur
  vorbereiteten Stoff.
- Jemand sollte im Raum sein.

## Technik

- `lib/biko-unterricht.ts`: der Zustand je Einheit (`biko_unterricht`: an, Daten als JSON), das Protokoll (`biko_protokoll`)
  und `takt(unitId)`: liest den Stand und tut den nächsten fälligen Schritt. Idempotent, je Einheit nie zweimal zugleich.
  `takt` läuft nach jedem Tipp am Tablet und alle 5 Sekunden für alle Einheiten mit Biko (`bikoTick` in instrumentation.ts).
- Biko bewegt nur den Stand des geführten Ablaufs (lib/einheit-ablauf.ts: Weg, Stufe, Schritt) mit denselben Funktionen wie
  die Knöpfe der Lehrkraft und trägt Antworten ins Cockpit ein (`setzeAntwort`: richtig nur beim ersten Versuch, beim zweiten
  „teilweise“). Es gibt keinen zweiten Ablauf.
- `lib/biko-unterricht-ki.ts`: die KI-Stellen (`biko_antwort`, `biko_erklaeren`, `biko_lesetext` fürs Tablet, `biko_auftrag`
  für die Nachricht der Lehrkraft, alle in lib/ai/config.ts), die Regeln ohne KI und die Prüfung der KI-Texte. Namen gehen
  maskiert an die KI.
- `schreibBiko` (Nachricht der Lehrkraft → `versteheNachricht` oder `auftragOhneKi` → `fuehreAus`) und `beobachte` (die
  Hinweise, in jedem Takt) stehen in lib/biko-unterricht.ts. Das Protokoll hat die Arten biko, kind, braucht, lehrer, hinweis.
- `app/biko-unterricht-actions.ts`: „Biko starten“, „Biko stoppen“, die Nachricht an Biko, Vorschlag zu einem Thema und
  „Neuen Stoff hochladen“ für die Lehrkraft; „weiter“, Antwort und „nicht verstanden“ für das Tablet.
- Tablet: `app/geraet/page.tsx` zeigt `Lernschritt`, solange Biko an ist und die Ansicht „Aufgaben“ offen ist. Eine Übung
  öffnet Biko selbst. Ein geprüftes Heft bleibt 45 Sekunden stehen (oder bis das Kind zurückgeht), ein Blatt mit
  Antwortfeldern 8 Sekunden nach der letzten Antwort; dann steht das Ergebnis da, und nach „Weiter“ (oder 60 Sekunden) kommt
  die nächste Übung.
- Tests: `lib/biko-unterricht.test.ts` (eine ganze Einheit, ohne KI, nichts von Biko am Tablet) und
  `lib/biko-selbst.test.ts` (selbst anfangen, geplantes Ende, Test-Fahrplan, Wünsche, kein drittes Mal dasselbe, der
  Lehrkraft schreiben mit und ohne KI, die Hinweise).
