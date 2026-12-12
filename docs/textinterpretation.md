# Textinterpretation (Oberstufe)

Eine Textinterpretation wie bei der Schularbeit: eine ganze Kurzgeschichte mit Zeilennummern und rund 500 Wörter Interpretation in sieben Teilen. Technisch ist sie eine normale Textarbeit mit der Textsorte „Textinterpretation“ und einer Zeile in `text_interpretations` (Geschichte, Autor, Jahr, Textsorte, Wortziel). Deshalb gilt alles, was für Texte gilt: automatisches Speichern, frühere Fassungen, Mitlesen, Abgeben, Korrektur, Lernverlauf und A4-Druck.

Die Textinterpretation ist einer von neun Schreibaufträgen. Die anderen Textsorten (Zusammenfassung, Leserbrief, Erörterung, Kommentar, Meinungsrede, Textanalyse, offener Brief, Empfehlung) nutzen dieselbe Ansicht, dasselbe Formular und dieselbe Tabelle: [schreibauftraege.md](schreibauftraege.md).

## Warum die Übungen vorher zu kurz waren

Die Fähigkeit `deutsch.os.matura.textinterpretation` hatte keinen eigenen Generator. Der Übungs-Builder machte daraus gewöhnliche freie Aufgaben: ohne KI eine Zeile „Erkläre …“, mit KI eine kurze, erfundene Textstelle im Aufgabentext und eine freie Antwort mit höchstens 20 Linien (`answer_lines` ist in `aiTaskToDraftRaw` auf 20 begrenzt). Das ergab Mini-Interpretationen von etwa 200 Wörtern, ohne ganzen Text, ohne Zeilennummern und ohne den Aufbau der Schule.

## Ablauf

1. **Anlegen.** In einer laufenden Einheit eines Oberstufen-Schülers auf „Schreibauftrag“ tippen und „Textinterpretation“ wählen (`/einheiten/<id>/schreibauftrag?sorte=textinterpretation`). Ohne Einheit geht es über das Schülerprofil oder den Hinweis im Übungs-Builder (`/schueler/<id>/schreibauftrag?sorte=textinterpretation`). Die alten Adressen `…/textinterpretation` leiten dorthin weiter.
   - Titel, Autor oder Autorin, Jahr (wenn bekannt), Textsorte (Kurzgeschichte, Erzählung, Parabel, …) und das Wortziel (Vorgabe 500, erlaubt 150 bis 1 500).
   - Den Text der Geschichte einfügen. Jeder Zeilenumbruch bleibt, jede Zeile bekommt ihre Nummer, sichtbar ist jede fünfte. Leerzeilen zählen nur mit, wenn der Haken „Leerzeilen mitzählen“ gesetzt ist. Die Vorschau zeigt die Nummern so, wie der Schüler sie sieht.
   - Der Arbeitsauftrag entsteht aus den Angaben (Textsorte, Bezugstext, Arbeitsaufträge, Umfang) und folgt ihnen, bis du ihn selbst änderst. „Wieder aus den Angaben“ holt die Vorlage zurück.
   - „Beispielgeschichte einfügen“ füllt alles mit der erfundenen Geschichte „Sieben Uhr zwölf“ aus (siehe unten).
   - „Quelle“ ist nur für dich und wird nicht gedruckt.
2. **Ändern.** In der Textarbeit führt „Text und Auftrag“ zu `/texte/<id>/schreibauftrag`. Der geschriebene Text bleibt dabei unverändert; ein offenes Tablet oder ein offener Laptop zeigt die Änderung sofort.
3. **Schreiben.** Am Tablet (`/geraet`) und am eigenen Laptop (`/mitmachen`) sieht der Schüler:
   - **Breit** (Schreibbereich ab 900 px, Laptop oder iPad quer): links die Geschichte mit Zeilennummern, sie bleibt beim Scrollen stehen; rechts Schreibplan, Wortzähler und Editor. Der Knopf ganz links in der Werkzeugleiste („Geschichte ausblenden“, bei den anderen Textsorten „Textbeilage ausblenden“) blendet sie aus, dann schreibt man über die ganze Breite; „… zeigen“ holt sie zurück, an derselben Stelle. Die Wahl gilt pro Text auf diesem Gerät. Text, Speichern und Aufgabe bleiben, wie sie sind; im Vollbild steht die Aufgabe zum Aufklappen über dem Schreibplan.
   - **Schmal** (Handy, iPad hoch): zwei Reiter „Text lesen“ und „Schreiben“. Am Handy (390 px) gibt es kein seitliches Scrollen; lange Zeilen brechen mit hängendem Einzug um, die Nummer bleibt links.
   - Den **Schreibplan** mit den sieben Teilen, einem Satz Hilfe und einer Wortzahl je Teil. Er ist offen, bis der Schüler den Fokusmodus wählt.
   - Den **Wortzähler** mit Balken: Ziel ±10 % (bei 500 also 450 bis 550 Wörter).
   - **Hinweise** (aufklappbar, ohne KI, siehe unten) und „So kann es aussehen“: die Musterinterpretation zur Beispielgeschichte, nach Teilen.
4. **Abgeben, korrigieren, Lernverlauf** wie bei jedem Text ([textarbeit.md](textarbeit.md), [textkorrektur.md](textkorrektur.md)).
5. **Drucken.** „PDF / Drucken“ hat das Feld „Ausgabe“:
   - **Arbeitsblatt: Auftrag, Text und Schreibplan:** Arbeitsauftrag, die Geschichte mit Zeilennummern, der Schreibplan mit Wortzahlen und 52 Linien.
   - **Fertige Textinterpretation:** der Text des Schülers (optional mit Korrekturen).
   - **Textinterpretation und Text mit Zeilen:** wie oben, dazu auf einer neuen Seite die Geschichte mit Zeilennummern.

## Schreibplan

| Teil | Anteil | Bei 500 Wörtern | Was hineingehört |
|---|---|---|---|
| Einleitung | 10 % | ca. 50 | Autor, Titel, Textsorte, Thema, wenn bekannt das Jahr; am Ende die Deutungshypothese |
| Inhaltsangabe | 15 % | ca. 75 | kurz, im Präsens, ohne Zitate und Wertung |
| Form und Aufbau | 15 % | ca. 75 | Erzählform, Aufbau (z. B. kreisförmig), Merkmale der Textsorte, Abschnitte mit Zeilen |
| Sprache | 20 % | ca. 100 | Wortwahl (Dialekt, veraltete Wörter), Satzbau, Stilmittel: immer Zitat, Zeile und Wirkung |
| Figur | 15 % | ca. 75 | Charakterisierung mit Belegen |
| Deutung | 15 % | ca. 75 | Aussageabsicht, Gesellschaftskritik, Titel |
| Schluss | 10 % | ca. 50 | Gesamtdeutung und begründete Stellungnahme |

Zitiert wird als „…“ (Z. 12), über zwei Zeilen (Z. 38f.), über mehrere (Z. 11–13) oder bis zum Ende (Z. 41ff.).

### Aufbau nach Operatoren

Viele Schulen verlangen statt der sieben Teile eine kurze Einleitung und vier Operatoren (niko, 17.11.2026, nach der Vorgabe einer HTL-Professorin). Im Formular heißt das „Aufbau: Einleitung und 4 Operatoren“, das Wortziel startet dann bei 550 (`aufbau` in `text_interpretations`, `schreibplan(target, kind, "operatoren")`).

| Teil | Bei 550 Wörtern | Was hineingehört |
|---|---|---|
| Einleitung | ca. 30 | ein Satz: „… behandelt die Thematik …“ / „… beschäftigt sich mit der Problematik …“, kein Zitat |
| OP1 Inhalt | ca. 80 | kurz, im Präsens, ohne Zitate und Wertung; Vorgeschichte im Perfekt |
| OP2 Form und Sprache | ca. 180 | Merkmale der Textsorte, Aufbau mit Zeilen, Sprache, 3–4 Stilmittel mit Wirkung |
| OP3 Deuten | ca. 180 | alle Figuren aus der Aufgabe und der Titel, jede Aussage mit Beleg |
| OP4 Aktualität und Stellungnahme | ca. 80 | 1–2 Parallelen zu heute, begründete Meinung |

Der Arbeitsauftrag nennt dann OP1 bis OP4, der KI-Erwartungshorizont und die KI-Bewertung folgen dem Plan von selbst (`planFor`).

### Arbeitsaufträge mit Satzbudget

Der dritte Aufbau (niko, 12.12.2026, aus dem Gesamtüberblick einer Lehrkraft): für alle, die nicht wissen, wie sie auf die Länge kommen. Gerechnet wird in Sätzen statt in Wörtern. Das Wortziel startet bei 600, also 540 bis 660 Wörter wie bei der Schularbeit.

| Teil | Sätze | Bei 600 Wörtern | Was hineingehört |
|---|---|---|---|
| Einleitung | 1–2 | ca. 30 | Textsorte, Titel, Autor oder Autorin, „behandelt die Thematik …“; kein Zitat |
| Inhalt | 6 | ca. 90 | im Präsens, ohne Zitate und Wertung, ein Satz je Schritt der Handlung |
| Form und Sprache | 2 Absätze mit je 5 | ca. 145 | Aufbau und Merkmale mit Zeilen; Sprache und 2–3 Stilmittel |
| Deuten | 2 Absätze mit je 5 | ca. 145 | das Verhalten der Figuren; der Titel oder ein Symbol |
| Aktualität | 2 Absätze mit je 5 | ca. 145 | 1–2 Parallelen zu heute |
| Schluss | 3 | ca. 45 | Deutung in einem Satz, begründete Meinung |

Zusammen etwa 41 Sätze (`satzZiel`). Jeder Absatz der Arbeitsaufträge ist die **5-Satz-Kette**: Behauptung, Zitat mit Zeile, Erklärung, Wirkung, Bedeutung (`kette`).

Nur bei diesem Aufbau kommen drei Hinweise dazu (ohne KI):

- **Sätze:** „12 von etwa 41 Sätzen“. Ein Satz endet mit Punkt, Ruf- oder Fragezeichen außerhalb von Zitaten und Klammern; „Z. 12“, „z. B.“ und „am 3. Mai“ beenden keinen (`satzZahl`).
- **Kette:** Ein Absatz nach Einleitung und Inhalt, der zitiert, aber weniger als vier Sätze hat, wird mit seiner Nummer genannt (`ketteHinweis`).
- **Lange Sätze:** drei Beistriche oder mehr oder über 35 Wörter in einem Satz, Zitate zählen nicht. Faustregel im Hinweis: höchstens ein Beistrich pro Satz (`langsatzHinweis`).

„Vor der Abgabe“ endet bei diesem Aufbau mit dem **Korrekturdurchgang**: den Text dreimal lesen, jedes Mal mit nur einer Frage (Endungen und Fälle, die Zeit, die Verben).

### Gedicht und Ballade

Als Textsorte gibt es auch **Gedicht** und **Ballade**. Dann zählt die App Verse: Leerzeilen zwischen den Strophen bekommen keine Nummer, zitiert wird mit „…“ (V. 12), und Arbeitsauftrag, Schreibplan, Hinweise, „Vor der Abgabe“, das Arbeitsblatt und die Teilübungen sagen „Vers“ statt „Zeile“. Der Schreibplan nennt Strophen, Reimschema, Metrum oder Rhythmus, lyrisches Ich, Enjambement und Refrain, bei der Ballade erzählendes Gedicht, wörtliche Rede, Spannung und dramatisches Ende. Eine Angabe mit V. oder Z. wird in jedem Text gelesen (`parseLineRefs`). Die KI-Bewertung bekommt die Regel „bei einem Gedicht (V. 12)“, und die App schreibt ihre geprüften Stellen mit V. (lib/zitatpruefung.ts).

### Erst verstehen

Unter jedem Text zur Interpretation steht „Erst verstehen“ (nicht in der Probe-Schularbeit): die Lesemethode in vier Schritten (Aufgabe und Titel lesen, einmal ganz lesen, in Stücken lesen und nach jedem Stück mündlich nacherzählen, lange Sätze zerlegen) und die vier Lesefragen (`LESEFRAGEN`): Was passiert? Warum tut die Figur das? Sagt jemand nicht die Wahrheit? Was will der Text uns beibringen? Eine Geschichte aus der Sammlung bringt dazu ihre zehn eigenen Fragen mit.

### Probe-Schularbeit und „Vor der Abgabe“

„Wie bei der Schularbeit: mit Zeit, ohne Hilfen“ (`probe_min`, 10 bis 300 Minuten) zeigt am Schülergerät bis zur Abgabe nur Auftrag, Geschichte, Wortzahl und eine Uhr; Schreibplan, Hinweise, Erwartungshorizont und Beispiel kommen erst danach. Die Uhr startet mit dem ersten Wort und merkt sich den Start auf dem Gerät; ist die Zeit um, kann trotzdem fertig geschrieben und abgegeben werden. Die Lehrkraft sieht immer alles.

Jede Textinterpretation hat die Liste „Vor der Abgabe prüfen“ (`abgabeCheckliste()`): alle Arbeitsaufträge, Einleitung, Inhalt im Präsens, Autor oder Autorin, Zitat mit Zeile und Wirkung, sachlicher Ton, Fälle. Die Häkchen bleiben nur auf der Seite, nichts wird gespeichert.

## Hinweise ohne KI

Die Hinweise sind Tipps, keine Note, und sie markieren nie etwas als falsch, das richtig sein könnte (`hinweise()` in `lib/textinterpretation.ts`):

- **Umfang:** Wortzahl im Verhältnis zum Ziel.
- **Einleitung:** ob im ersten Absatz Autor (auch nur der Nachname, auch im Genitiv) und Titel stehen.
- **Zitate:** ob jedes Zitat eine Zeilenangabe hat. Der Titel in Anführungszeichen zählt nicht als Zitat.
- **Zeilen:** Angaben über der letzten Zeile des Textes.
- **Stelle:** ein Zitat, das wörtlich im Text steht, aber nicht in der angegebenen Zeile. Eine Zeile daneben gilt als richtig; gekürzte Zitate mit […] oder … und Zitate, die nicht wörtlich im Text stehen (umformuliert, eigene Rechtschreibung), werden nicht geprüft.
- **Thema** (nur nach Operatoren): ob die Einleitung Thematik, Problematik oder Thema nennt.
- **Wirkung:** ein Absatz, der mit einem Zitat endet (weniger als fünf eigene Wörter danach). Die Kette ist Behauptung, Zitat mit Zeile, Wirkung („Dadurch wird deutlich, dass …“), Bedeutung. Zeilen ohne Zitat, etwa die Abschnitte des Aufbaus, brauchen keine Wirkung.
- **Zitatort:** Zitate oder Zeilen in den ersten beiden Absätzen (Einleitung und Inhalt), ab vier Absätzen.
- **Ton:** Alltagswörter außerhalb von Zitaten, mit einem besseren Wort („Ego“: Eitelkeit oder Selbstwertgefühl, „lächerlich“, „halt“, „krass“ …). „egoistisch“, „Halt“ und „totale“ zählen nicht.
- **Autor:** „Autor“ und „Autorin“ im selben Text.
- **Absätze:** ob der Aufbau in Absätzen zu sehen ist.

Ein Test prüft, dass die Musterinterpretation keinen einzigen Tipp bekommt und dass richtige Arten zu zitieren nie angemerkt werden: „f.“ und „ff.“, Bereiche, „Zeile 24“, „vgl.“, „ebd.“, die Angabe vor dem Zitat, eine Zeile daneben, ein Zitat, das zweimal im Text steht, und angepasste Zitate mit [ ].

## Quiz zur Interpretation

Zur Fähigkeit Textinterpretation gibt es rund 110 Quizkarten ohne KI (`lib/quiz/deutsch-interpretation.ts`, niko, 17.11.2026). Sie laufen im Deutsch-Quiz, in Blockwerk, Funkelfeld und Torlauf, sobald Textinterpretation im Stoff des Schülers ist (Prüfung, aktueller Stoff oder letzte Einheit):

- **Deutet, beschreibt oder erzählt nach?** Ein Satz aus einer Interpretation wird eingeordnet; nach einem Fehler kommt die Regel.
- **Welche Wirkung passt?** Zu Anapher, kurzen Sätzen, Ellipse, Symbol, offenem Ende, Ich-Erzähler und Co.
- **Zitieren:** „…“ (Z. 12), (vgl. Z. 37–40), (Z. 4f.), […], richtig oder falsch belegt, die Kette Behauptung, Zitat, Wirkung, Bedeutung.
- **Sachlicher Ton:** „Ego“, „lächerlich“, „checken“ und ihr sachliches Wort.
- **Kurzgeschichte und Arbeitsweise:** Merkmale, Operatoren, Lesemethode.

Die Teilübungen „Sprache“ und „Figur“ verlangen die Kette ausdrücklich: Zitat mit Zeile, danach ein Satz zur Wirkung.

## Teilübungen im Übungs-Builder

Wählt man im Builder die Fähigkeit Textinterpretation, entstehen keine Mini-Interpretationen mehr, sondern **Teilübungen** ohne KI: je eine freie Aufgabe zu einem Teil des Schreibplans (Einleitung mit Deutungshypothese, Inhaltsangabe im Präsens, Abschnitte mit Zeilen, Stilmittel mit Zitat und Wirkung, Figur, Deutung, Schluss), mit der ganzen Geschichte mit Zeilennummern als gemeinsamem Lesetext, Musterlösung und Erwartungshorizont. Grundlage ist die letzte Textinterpretation des Schülers, sonst die Beispielgeschichte. Höchstens 14 Teilübungen pro Übung; „Neu erzeugen“ wechselt zur zweiten Formulierung. Ein Hinweis im Builder führt zum ganzen Schreibauftrag. Aus einer Textinterpretation heraus macht „Teilübungen dazu“ sieben Teilübungen zu genau dieser Geschichte. Andere Fähigkeiten ändern sich nicht.

## KI-Korrektur

Die bestehende Textkorrektur erkennt die Textsorte und bewertet nach den sieben Teilen der Schule (`lib/text-correction-rules.ts`). Mit dem Text gehen nur Titel, Autor, Jahr, Textsorte und die Zahl der Zeilen mit, **nicht die Geschichte selbst**. Die KI wird angewiesen, Zitate und Zeilenangaben nicht auf Richtigkeit zu prüfen und den Namen des Autors nicht als Fehler anzumerken. Der Autorname wird beim Ersetzen der Namen nicht zu [Name].

## Text vom Foto (optional, mit KI)

Ist die KI eingerichtet und kann sie Bilder lesen, gibt es beim Anlegen „Vom Foto lesen“: ein Foto oder PDF der gedruckten Seite wählen, bestätigen, dass kein Name und nichts Handgeschriebenes darauf steht, und auf „Text lesen“ tippen. Die KI schreibt nur den gedruckten Text Zeile für Zeile ab (keine Handschrift, keine Namen außerhalb der Geschichte, auch nicht den Autor), unsichere Stellen stehen als […] da. Die App entfernt Zahlen am Rand und eine doppelte Überschrift und hängt die Abschrift ins Textfeld; eine zweite Seite wird darunter angehängt. Das Foto wird nicht gespeichert. Gespeichert wird erst mit „Schreibauftrag erstellen“, nachdem du den Text geprüft hast. Code: `lib/textinterpretation-foto.ts`, Route `app/material/textfoto/route.ts`, KI-Funktion `textfoto`.

## Beispiel

`lib/textinterpretation-beispiel.ts` enthält eine eigens geschriebene Kurzgeschichte („Sieben Uhr zwölf“ von der erfundenen Autorin Ida Brunnhofer, 68 Zeilen: ein alter Mann wartet an einer Haltestelle, deren Buslinie eingestellt ist) und eine Musterinterpretation mit rund 520 Wörtern in den sieben Teilen. Ein Test prüft jedes Zitat der Musterinterpretation gegen die Zeilen der Geschichte.

Ins Repository, in Tests und Doku kommen nur erfundene Texte und Namen. Geschichten aus Schulbüchern oder Schularbeiten fügt die Lehrkraft in der App ein; sie liegen nur in der Datenbank.

## Kurzgeschichten-Sammlung und Verständnisfragen

`lib/kurzgeschichten.ts` hat sieben eigens geschriebene Kurzgeschichten (alle Autoren und Jahre erfunden, je 46 bis 68 Zeilen): „Sieben Uhr zwölf“ (das Beispiel oben) und sechs weitere mit allen Erzählformen (Ich, Er/Sie personal, Wir, auktorial). Im Schreibauftrag steht statt „Beispiel“ eine Auswahl „Geschichte aus der Sammlung …“; sie füllt Titel, Autor, Jahr und Text. Geschichten, die die Schülerin oder der Schüler schon in einem Schreibauftrag hatte, stehen mit „· schon gehabt“ da.

Ist der Text eine Geschichte aus der Sammlung, steht beim Schreiben unter dem Text „Erst verstehen“: die Lesemethode in vier Schritten und zehn Verständnisfragen (Wer, Ende, Thema, Titel, Figur, Wendepunkt, Symbol, Sprache, Erzähler, offene Frage). Die Lehrkraft sieht dazu Musterantworten mit Zeilen-Belegen; am Laptop und Gerät der Schülerin bzw. des Schülers kommen die Antworten nicht mit (`fuerSchueler`). In der Probe (Zeitlimit) ist die Box aus.

Ein Test prüft Länge und Zeilen jeder Geschichte, jedes Zitat der Musterantworten gegen die angegebene Zeile, mindestens fünf Belege je Geschichte und dass die Schüleransicht keine Antworten enthält.

## Code

- `lib/textinterpretation.ts`: Zeilennummern, Schreibplan, Arbeitsauftrag, Zitate finden, Hinweise, Teilübungen (rein, ohne Datenbank)
- `lib/textinterpretation-store.ts`: Textinterpretationen in `text_interpretations` (dünne Hülle um `lib/schreibauftrag-store.ts`)
- `lib/schreibauftrag.ts`, `lib/schreibauftrag-store.ts`: alle Textsorten, siehe [schreibauftraege.md](schreibauftraege.md)
- `app/schreibauftrag-actions.ts`: Server-Aktionen
- `components/text/interpretation/`: Formular (`SchreibauftragForm`), nummerierte Geschichte, Hinweise, Wortzähler, Foto
- `components/text/TextEditor.tsx`: Ansicht beim Schreiben (`auftrag`)
- `lib/kurzgeschichten.ts`, `components/text/interpretation/Verstaendnis.tsx`: Sammlung, Lesemethode, Verständnisfragen
- Tests: `lib/textinterpretation.test.ts`, `lib/textinterpretation-foto.test.ts`, `lib/kurzgeschichten.test.ts`
