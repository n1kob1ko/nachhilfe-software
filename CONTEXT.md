# DreamStudy

Nachhilfe-Software für ein Institut: Schülerprofile, Einheiten dokumentieren,
Übungen erzeugen und zuweisen, Fortschritt je Fähigkeit, Blätter zum Drucken.

Dieses Dokument ist ein **Glossar** — es legt fest, welches Wort für welchen
Begriff gilt. Keine Architektur, keine Umsetzungsdetails, keine Entscheidungen;
die kommen aus [tommys-merge.md](tommys-merge.md) und `docs/`.

Der Merge (Phasen 0–7) ist umgesetzt: alle hier festgelegten Begriffe gibt es im
Code. Die Phasen und Entscheidungen stehen in [tommys-merge.md](tommys-merge.md).

## Personen

**Lehrer**:
Wer unterrichtet und mit dem Werkzeug arbeitet. **Die Person, nicht ihr Zugang** —
eine Zeile in `teachers`, mit Anmeldename, Passwort und `is_admin`. Wo es um
Anmelden, Passwort oder Rechte geht, heißt es Konto; wo es um Unterricht geht,
Lehrer. Ein Konto hat eine von zwei Rollen, **Lehrer** oder **Verwaltung** (`is_admin`);
die Verwaltung vergibt sie (nie die eigene, eine aktive Verwaltung bleibt immer).
Ein Konto **löschen** ist endgültig: ohne Verlauf ist die Zeile weg, mit Verlauf bleibt
nur der Name für Dokumentation und Abrechnung (`deleted_at`, `lib/lehrer-konten.ts`).
_Avoid_: Lehrkraft, Nutzer, Benutzer, Account, Trainer

**Schüler**:
Wer unterrichtet wird. Eine Zeile in `students`, **ohne Konto**: er erreicht die
App über seinen geheimen Link `/lernen/[token]` oder über ein gekoppeltes Gerät.
_Avoid_: Kind, Klient, Teilnehmer, Schüleraccount, Nutzer

**Schüler-App**:
Der geheime Link `/lernen/[token]` eines **Schülers**, am Handy auf den Home-Bildschirm gelegt.
Vier Seiten mit Leiste unten: **Start** (Übungen, Hausübungen, nächster Termin), **Termine**, **Prüfungen**,
**Fortschritt**; veröffentlichte **Termine** ohne Namen. Kein eigenes Programm, kein Konto
([docs/schueler-app.md](docs/schueler-app.md)).
_Avoid_: Schüler-Account, Schülerportal

**Klasse fehlt**:
Ein **Schüler** ohne Schulart oder Klasse, z. B. nach dem Import der Dokumentation. Seine
Schulstufe ist „unklar“ (`grade` 0). Die Schülerliste filtert danach, das Profil bittet ums
Nachtragen (D27, [docs/import.md](docs/import.md)).
_Avoid_: unbekannte Klasse, ohne Stufe, Klasse offen

## Unterricht und Planung

**Einheit**:
Ein Nachhilfetermin zwischen Lehrer und Schüler. Beim Starten entsteht sofort
eine Zeile in `units` (Basis-Dokumentation); beendet wird sie von Hand oder nach
Inaktivität automatisch. Ihre **Dauer** ist die echte Zeit von Start bis Ende.
Abgerechnet werden nur Einheiten, nie das selbstständige Üben.
_Avoid_: Stunde, Lektion, Sitzung, Termin

**Vorgabe für heute**:
Was die Lehrkraft im Unterricht unter „Was steht heute an?“ angibt: Text (Namen werden maskiert), Fotos oder PDF,
oder eine eingetragene Prüfung. Gespeichert je **Einheit** (`einheit_vorgabe`, `lib/vorgabe.ts`), freiwillig und
zugeklappt. Sie steht in der Vorbereitung über der Prüfung (`SIGNAL_RANG`) und ersetzt den Plan nur, solange im
Ablauf noch nichts getan ist; sonst bietet sie „Plan anpassen“ an. Ein Termin daraus wird nie von selbst
eingetragen ([docs/heute-unterricht-abschluss.md](docs/heute-unterricht-abschluss.md)).
_Avoid_: Tagesziel, Wunsch (das ist der des Schülers), Override

**Einschätzung**:
Wie der Schüler sich in einer **Einheit** getan hat, beim Beenden aus den Daten
geschrieben (`lib/einschaetzung.ts`, ohne KI): Gesamteindruck 1–5, Sätze mit
Begründung, Vergleich mit den letzten Einheiten, dazu Verständnis, Konzentration
und Mitarbeit. Erst ab 4 Aufgaben am Gerät gibt es Werte. Damit ist die Einheit
dokumentiert, ohne dass der Lehrer etwas einträgt; was er ändert, bleibt.
_Avoid_: Bewertung, Note, Beurteilung

**Mappe**:
Alles, was der Schüler in einer **Einheit** gemacht hat, als A4-PDF für seine
Schulmappe (`/arbeitsblatt/einheit/[id]`, `lib/mappe.ts`): jede **Übung** mit
seinen Antworten, Häkchen und Kreuz am Rand und bei Fehlern der richtigen Lösung,
dazu die Textarbeiten und die Seiten des Whiteboards. Nichts wird gespeichert, das
PDF macht der Druckdialog des Browsers.
_Avoid_: Mappe als Ordner von Materialien, Portfolio

**Monatsbericht**:
Ein Monat eines **Schülers** auf einer Seite für die Eltern (`lib/monatsbericht.ts`): **Einheiten** mit Datum,
Fach, Thema und Dauer, Themen mit Lernstand vorher → jetzt, Schularbeiten und Tests mit Note, **Zu Hause geübt**
und der **Notenverlauf**. Der Lehrer öffnet ihn im Profil unter „Stoff & Prüfungen“ („Monatsbericht für Eltern“,
`/schueler/[id]/bericht`), druckt ihn als PDF oder kopiert den Link, den die Familie über die **Schüler-App**
öffnet (`/lernen/[token]/bericht`). Ohne KI, nichts wird gespeichert, keine Notizen des Lehrers.
_Avoid_: Elternbrief, Zeugnis

**Notenverlauf**:
Die Noten aus Schularbeiten und Tests über die Zeit, je Fach, mit dem Schnitt vor und seit dem Beginn der
Nachhilfe (erste abgeschlossene Stunde; `lib/notenverlauf.ts`). Im Profil unter „Stoff & Prüfungen“ und im
**Monatsbericht**.

**Zu Hause geübt**:
Was ein **Schüler** seit der letzten **Einheit** außerhalb des Unterrichts geübt hat: Lernspiele, Vokabeln und
Übungen, mit Tagen, Minuten und Quote (`lib/zu-hause.ts`). Steht oben in der laufenden Einheit, in „Mehr Details“
und als Satz in „Was wurde gemacht“.

**Minitest**:
Ein paar Aufgaben (5, 6 oder 8) über den Stoff der letzten **Einheit**, am Anfang
der Einheit wie eine kleine Schularbeit: ohne Tipps, ein Versuch je Aufgabe, richtig
oder falsch erst am Ende. Er soll Schülern die Nervosität vor Tests nehmen. Am
Tablet `assignments.mode = 'test'`, gedruckt nur die Übung mit
`worksheets.minitest_unit_id` (`lib/minitest.ts`). Die Aufgaben kommen ohne KI.
_Avoid_: Quiz, **Diagnose**. Nicht verwechseln mit der **Probeschularbeit** (ein ganzer Test zu einer
Schularbeit, mit Punkten und Note)

**Stoff vorbereiten**:
Alles für einen Stoff in einem Schritt, beim **Schüler** (`/schueler/[id]/stoff`, `lib/stoffpaket.ts`): Fotos
oder PDFs vom Buch, von Arbeitsblättern oder vom Stoffzettel und ein Text der Lehrkraft werden mit einer
KI-Anfrage zu **Lernzettel**, Vorbereitungstest, Übungsblatt, Test mit Lösungen (zur nächsten Schularbeit eine
**Probeschularbeit**), **Lernpaket** und **Präsentation**. „Alles übernehmen“ legt den Ablauf für die nächste
Einheit bereit ([docs/stoff-vorbereiten.md](docs/stoff-vorbereiten.md)).
_Avoid_: Stoffpaket (nur im Code). Nicht verwechseln mit **Foto vom Stoff** (eine Übung in der laufenden Einheit)

**Test steht an**:
Der Weg für einen Schüler, der kurz vor einem Test mit dem Stoff kommt (`/schueler/[id]/test-steht-an`,
`lib/testpaket.ts`): Fach, Datum des Tests und Fotos vom Stoff, sonst nichts. Das Datum ist frei wählbar; ist im
Fach schon ein Test eingetragen, steht sein Datum schon da, sonst wird der Test dabei eingetragen. Daraus
entsteht das **Test-Paket** ([docs/test-steht-an.md](docs/test-steht-an.md)).
_Avoid_: Test anlegen, Prüfungsvorbereitung starten

**Test-Paket**:
Alles für einen Test aus einem Lauf: **Lernzettel**, **Kurzcheck**, Übungen, Probetest und **Spielkarten**, der
Stoff in 3 bis 6 Themen geteilt, jede Aufgabe mit ihrem Thema, jede von einer zweiten KI-Anfrage nachgerechnet.
Im Code ein Stoffpaket mit `art = 'test'`, gebunden an die Prüfung.
Lernt ein zweiter Schüler denselben Stoff, wird das fertige Paket für ihn **übernommen** (kopiert, ohne KI;
`lib/testpaket-kopie.ts`): eigenes Paket, eigene Blätter, eigene Ampel.
_Avoid_: Testmappe, Vorbereitungspaket. Nicht verwechseln mit **Stoff vorbereiten** (ohne Test, mit
Präsentation) und dem **Lernpaket** (der Unterrichtsablauf)

**Kurzcheck**:
Die 8 kurzen Aufgaben am Anfang eines **Test-Pakets**, je Thema gleich viele, am Tablet im Testmodus (ein
Versuch, keine Hilfen, „Weiß ich nicht“ statt raten). Er zeigt, welche Themen schon sitzen.
_Avoid_: Einstufung, Vortest. Nicht verwechseln mit dem **Minitest** (zum Stoff der letzten Einheit, ohne KI)

**Ampel je Thema**:
Je Thema eines **Test-Pakets**, wo der Schüler steht: noch offen, fehlt, wackelt oder sicher. Gerechnet nur aus
seinen Antworten auf die Aufgaben des Pakets (die letzten 6 je Thema, je Aufgabe der erste Versuch, sicher ab 4 Aufgaben und 80 %), immer mit Wort und
Zeichen (`lib/testpaket.ts` `ampelVon`, `components/TestAmpel.tsx`).
_Avoid_: Fortschritt, Lernstand (das ist der Stand je **Fähigkeit** über alle Übungen)

**Test-Fahrplan**:
Alles, was nach dem Übernehmen eines **Test-Pakets** bis zum Test führt (`lib/testplan.ts`): die Einheiten bis
zum Test laut Stundenplan, was in welcher Einheit dran ist, die Warnung, wenn keine Einheit mehr bleibt, und der
**Nächste Schritt**. Steht in der Einheit, im Paket und als „Tests in den nächsten 14 Tagen“ auf Heute.
_Avoid_: Lernplan (das ist der Plan der Schüler-App), Prüfungsplan

**Nächster Schritt**:
Der eine Schritt, den der **Test-Fahrplan** der Lehrkraft gerade vorschlägt (`schrittVon`): Kurzcheck, das
schwächste Thema üben, neue Aufgaben zu einem Thema, Probetest, danach Wiederholen. Nie eine Liste zum Auswählen.
_Avoid_: Empfehlung, To-do

**Mündlich eingeschätzt**:
Die Farbe, die die Lehrkraft einem Thema am Ende der Stunde mit einem Tippen gibt, wenn es nur besprochen wurde
(`schaetzeEin`). Gilt in der **Ampel je Thema**, bis der Schüler wieder Aufgaben dieses Themas löst.
_Avoid_: Lehrerbewertung (das ist die Bewertung einer offenen Antwort)

**Übungsblatt für zu Hause**:
Ein Blatt eines **Test-Pakets** für einen Tag bis zum Test (Rolle `tag`, `lib/testpaket-nachschub.ts`): 5 Aufgaben
zu den schwachen Themen, das letzte ein kleiner Probetest. Wird gedruckt mitgegeben, ist eine Hausübung für
seinen Tag und zählt in der Ampel, sobald es gelöst (in der App oder vom Foto gelesen) ist.
_Avoid_: Tagesblatt (nur im Code), Hausübungsblatt

**Erste falsche Zeile**:
Die Zeile im Rechenweg des Schülers, in der der erste Fehler passiert (`lib/papier-einheit.ts` `gelesenerWeg`):
von der Lesung genannt oder von der App nachgerechnet. Der Schüler sieht nur diese Zeile, nie die Lösung.
_Avoid_: Fehlerstelle

**Ganzes Blatt**:
Eine Übung am Gerät mit allen Aufgaben untereinander wie auf Papier, statt einer nach der anderen (`lib/blatt.ts`).
Gilt für die Blätter aus **Stoff vorbereiten** und jede Übung, bei der die Lehrkraft „Am Tablet: Ganzes Blatt“ wählt.
In der Übung prüft jede Aufgabe für sich, im Test gibt der Schüler mit „Blatt abgeben“ alles auf einmal ab; die Zeit
zählt je Aufgabe, und die Lehrkraft sieht live „hängt fest“ ([docs/blatt-am-tablet.md](docs/blatt-am-tablet.md)).
_Avoid_: PDF ausfüllen, Formular

**Ausgefülltes Blatt**:
Ein gesendetes Blatt so, wie der Schüler es am Gerät ausgefüllt hat, als A4 zum Drucken (`/arbeitsblatt/zuweisung/[id]`,
`lib/blatt-druck.ts`): Antworten, ✓ und ✗, die richtige Lösung bei Fehlern, Zeit und Hilfen, bei einer
**Probeschularbeit** Punkte je Aufgabe und Note ([docs/blatt-drucken.md](docs/blatt-drucken.md)). Wie die **Mappe**,
nur für ein Blatt.
_Avoid_: ausgefülltes PDF

**Eigener Test**:
Ein fertiger Test, den die Lehrkraft außerhalb der App gebaut hat (z. B. ein claude.ai-Artifact), wörtlich als Seite der
**Schüler-App** (`lib/eigene-tests.ts`, ein Test je Datei in `lib/eigene-tests/`). Die Lehrkraft schaltet ihn je Schüler frei
(Profil › „Übungen & Verlauf“ › „Tests in der App“ (ganz oben)); der Schüler gibt ab und sieht Punkte, Lösungen und eine Note zur Orientierung,
offene Fragen bewertet er selbst, die Lehrkraft kann die Punkte ändern ([docs/eigene-tests.md](docs/eigene-tests.md)).
_Avoid_: Quiz, Artifact-Test. Nicht verwechseln mit der **Probeschularbeit** (aus der App erzeugt, als **Übung** gesendet)

**Lernzettel**:
Die Infos zum Stoff aus **Stoff vorbereiten**: Abschnitte mit Erklärung, Merke und Beispielen, dazu typische
Fehler. Als A4-Blatt druckbar und nach dem Übernehmen in der Schüler-App unter „Deine Unterlagen“.
_Avoid_: Infoblatt, Info-PDF

**Foto vom Stoff**:
Eine **Übung** aus einem Foto der Buchseite oder des Arbeitsblatts, in der laufenden
**Einheit** (`/einheiten/[id]/foto`, `lib/foto-uebung.ts`). Die KI liest das Foto
(Thema, Fähigkeiten, die Aufgaben darauf), dann entsteht mit dem Builder ein Entwurf
mit neuen Aufgaben in derselben Art. Der Lehrer prüft ihn in der Vorschau und sendet
ihn. Das Foto bleibt als Material des Schülers; ohne KI gibt es das nicht.
_Avoid_: Foto-Upload, Scan

**Vom Foto übernehmen**:
Eine **Textarbeit**, die der Schüler mit der Hand auf Papier geschrieben hat, kommt in die App
(`/texte/[id]/papier`, `lib/handschrift.ts`). Die KI schreibt die Fotos wortgetreu ab, mit allen
Fehlern; der Lehrer vergleicht und übernimmt den Text als neue Fassung. Ohne KI tippt er ihn ab. Die
Fotos werden nicht gespeichert. Danach ist es eine Textarbeit wie jede andere.
_Avoid_: Scan, OCR

**Einheit aus Text übernehmen**:
Unter „Einheit nachtragen“ eine Zusammenfassung einfügen (z. B. aus einem Claude-Chat); die KI füllt das Formular aus:
was gemacht wurde, jeder Fehler einzeln mit Fähigkeit und Fehlerart, was gut lief, geübte Fähigkeiten, nächstes Mal und
ein besprochenes Prüfungsergebnis (`lib/einheit-aus-text.ts`). Namen gehen nicht an die KI; gespeichert wird erst beim
„Speichern“. Ohne KI steht der Text Zeile für Zeile unter „Was wurde gemacht?“.
_Avoid_: Import, Chat-Import

**Erkenntnis**:
Was die Lehrkraft über einen **Schüler** herausgefunden hat, je Fehlermuster oder Stärke eine Zeile („Bestimmt den Fall
über den Begleiter statt über die Frage“), mit Fähigkeit und Fehlerart, offen oder erledigt (`erkenntnisse`,
`lib/erkenntnisse.ts`). Offene Fehler-Erkenntnisse sind der Schwerpunkt des nächsten Übungspakets.
_Avoid_: Notiz, Beobachtung (das ist das freie Feld der Dokumentation), Insight

**Übungspaket**:
Eine **Übung** gegen die offenen Fehler-**Erkenntnisse** eines Schülers (`lib/uebungspaket.ts`, Profil › Lernstand ›
„Übungspaket erstellen“): die Lehrkraft hakt die Fehler an und schreibt, was nicht mehr kommt; die KI bekommt die
Fehlermuster wörtlich. Danach wie jede Übung: Vorschau, drucken oder aufs Tablet. Ist es gelöst, sagt „Auswerten“ je
Fehler behoben, besser oder offen und nennt neue; übernommen werden behobene Fehler erledigt. Dann das nächste Paket.
_Avoid_: Lernpaket (das ist ein Thema mit Erklärung und Präsentation), Arbeitsblatt

**geplante Einheit**:
Ein Platz im Wochenplan: wer (Lehrer, Schüler), wo (Raum), an welchem Wochentag,
zu welcher Startzeit und mit welcher **geplanten Dauer**. Sie wird erst wirklich,
wenn eine Einheit sich mit ihr verknüpft (`unit_id`); ein vergangener Platz ohne
Einheit (auch keine nachgetragene) heißt in der Oberfläche „keine Einheit“ (intern `nichtStattgefunden`) und hat keine Abrechnungsfolge; „Nachtragen“ führt zum Formular. Die App sagt nie „ausgefallen“, denn sie weiß nicht, ob die Stunde ausfiel oder nur nicht dokumentiert wurde.
_Avoid_: Slot, geplante Stunde, Lesson; „Termin“ nur gegenüber Schülern (siehe *Termin*); „Platz“ ist das Wort der Planung, nie das der Schüler

**Termin**:
Eine **geplante Einheit** aus Sicht des Schülers und seiner Eltern: in der **Schüler-App** („Deine Termine“),
in **Terminanfrage** und **Tauschbörse**. Lehrer-Seiten sagen Einheit oder geplante Einheit, die Planung sagt
Platz; die drei Wörter meinen dieselbe Zeile in `geplante_einheiten`.
_Avoid_: Stunde, Slot, Session

**geplante Dauer**:
Wie lange eine **geplante Einheit** dauern soll — je Schüler eingestellt,
Vorgabe 100 Minuten, erlaubt 1–300. Sie schreibt die echte Einheit nicht vor.
_Avoid_: Dauer, Soll-Dauer, Termindauer

**Dauer**:
Die tatsächliche Länge einer **Einheit**, gerechnet von Start bis Ende. Nur sie
zählt für die Abrechnung. Auf der Einheitenseite steht beides nebeneinander:
„geplant 100 min · tatsächlich 85 min“.
_Avoid_: geplante Dauer, Zeit, Länge

**Abrechnung**:
Die stattgefundenen **Einheiten** eines Monats, die neueste oben, auch im CSV. Löschen nimmt
eine Einheit nach einer Rückfrage ganz aus der App: aus Abrechnung, Lernverlauf und Einheiten.
Gelöste Aufgaben bleiben im Lernstand. Lehrer löschen nur ihre eigenen Einheiten, die
Verwaltung alle.
_Avoid_: Rechnung, Stundenliste, Honorarliste

**Wochenplan**:
Der Plan einer Kalenderwoche (Montag bis Sonntag, Europe/Vienna): welche
**geplanten Einheiten** es gibt, mit Lehrer, Schüler, Raum und Zeit. Eine Woche
ist entweder Entwurf oder veröffentlicht.
_Avoid_: Stundenplan, Zeitplan, Kalender, Schedule

**Entwurf / veröffentlicht**:
Die zwei Zustände eines **Wochenplans**. Ein Entwurf ist noch änderbar und nur
für die Verwaltung sichtbar; veröffentlicht heißt: für diese Woche gilt er, und
Lehrer und Schüler sehen ihre Termine. Beim Veröffentlichen wird niemand
benachrichtigt. Nicht zu verwechseln mit dem Entwurf einer **Übung**: der wird
**freigegeben** (siehe *Übung*).
_Avoid_: Draft, freigegeben, aktiv, live

**gesperrt**:
Kennzeichen an einer **geplanten Einheit**: sie ist von Hand gesetzt und darf
nicht verschoben werden. „Neu generieren“ lässt gesperrte Plätze stehen, sonst
wäre die Handarbeit nach jedem Lauf weg.
_Avoid_: fixiert, gepinnt, blockiert, locked

**gleichzeitig**:
Haken an einer **geplanten Einheit**: der Lehrer darf zu dieser Zeit einen
zweiten Schüler haben, auch im selben Raum, aber nie einen dritten. Beide Plätze
werden dabei **gesperrt**. Die Lehrerzeit zählt dann einmal, nicht zweimal.
Im Unterricht hat jeder der beiden seine eigene Einheit: Senden geht in die Einheit des Schülers
der Übung, und ein Tablet zeigt die Einheit, die an ihm gewählt wurde („Wer arbeitet an diesem
Gerät?“, [docs/schueler-tablet.md](docs/schueler-tablet.md)).
_Avoid_: Gruppe, Doppelstunde, parallel

**Stundenplan-Foto**:
Das Foto vom Wochenplan **eines** Lehrers, wie das Institut ihn verteilt: oben links ein Buchstabe für
den Lehrer, Stunden zu 50 Minuten ab 08:50, Felder mit Vornamen. Die KI liest es, die Verwaltung prüft
jede Zeile, dann stehen die Plätze **gesperrt** im **Wochenplan** ([docs/stundenplan-fotos.md](docs/stundenplan-fotos.md)).
Das Foto selbst wird nicht gespeichert. In der App heißt der Plan weiter **Wochenplan**.
_Avoid_: Stundenplan-Import, Plan-Scan

**Terminanfrage**:
Die Bitte eines **Schülers** oder **Lehrers**, eine veröffentlichte **geplante Einheit** zu verschieben oder mit
einer anderen desselben Lehrers zu tauschen. Ein Tausch wartet zuerst auf die Zustimmung der anderen Seite, dann
bestätigt oder lehnt die Verwaltung ab; bewegt wird erst beim Bestätigen, mit der Prüfung des **Wochenplans**
([docs/planung.md](docs/planung.md#terminanfragen-plan-33)).
_Avoid_: Umbuchung, Änderungswunsch, Terminwunsch

**Tauschbörse**:
Wo ein **Schüler** einen veröffentlichten Termin zum Tauschen anbietet. Ein anderer Schüler desselben Lehrers, dessen
Termin passt, tauscht mit einem Tipp; getauscht wird sofort mit der Prüfung des **Wochenplans**, die Verwaltung wird
informiert und kann zurücktauschen ([docs/planung.md](docs/planung.md#tauschbörse-niko-2026-11-07)).
_Avoid_: Marktplatz, Börse für Stunden

**Raum**:
Wo eine **geplante Einheit** stattfindet: Gebäude, Name, und ob vor Ort oder
online. Ein Raum wird deaktiviert, nie gelöscht, sobald Plätze auf ihn zeigen.
_Avoid_: Zimmer, Saal, Ort, Location

**Verfügbarkeit**:
Die Zeiten, in denen ein Lehrer oder Schüler eingeplant werden darf: je
Wochentag eine oder mehrere Spannen (ISO: 1 = Montag … 7 = Sonntag). Dazu kann
es für eine einzelne Woche eine **Abweichung** geben, die nur diese Woche gilt.
_Avoid_: Zeitfenster, freie Zeiten, Availability, Kapazität

## Üben und Aufgaben

**Übung**:
Ein Arbeitsblatt, das einem Schüler zugewiesen wird — eine Zeile in
`worksheets`, zugewiesen über `assignments`. Sie ist zunächst **Entwurf**
(Schüler sehen sie nie), nach der Prüfung **freigegeben**. Arten: `uebung`,
`ueberpruefung` (Kontrolle nach dem Üben), `diagnose`, `bibliothek`.
_Avoid_: Arbeitsblatt (das ist das gedruckte Blatt), Aufgabe, Exercise, Training

**Aufgabe**:
Eine einzelne Aufgabe **innerhalb** einer Übung — eine Zeile in `tasks`, mit
Antwortformat, Schwierigkeit, Lösung, Hilfen und typischen Fehlern. Die Übung
ist das Ganze, die Aufgabe der einzelne Schritt.
_Avoid_: Übung, Frage, Item, Task

**Fähigkeit**:
Eine einzelne übbare Fertigkeit, geordnet als Fach › Thema › Fähigkeit ›
Teilfähigkeit (`skills`, Teilfähigkeit über `parent_id`). Der Fortschritt wird je
Fähigkeit gerechnet; eine Aufgabe kann mehrere trainieren. Die Fähigkeit trägt
den Namen, unter dem sie im Lehrplan steht.
_Avoid_: Kompetenz, Lernziel, Skill, Fertigkeit

**Lernspiel**:
Ein kurzes Spiel in der Schüler-App (`/lernen/[token]/spiel`, `lib/lernspiele.ts`): zwölf Karten aus den
Aufgabenbanken in Kisten werfen oder antippen. Acht Deutsch-Spiele: „der, die, das“, „Präposition und Fall“,
„Adjektiv-Endungen“, „Die vier Fälle“, „das oder dass“, „Hauptsatz oder Gliedsatz“, „Perfekt: haben oder sein“,
„Präteritum“. Dazu „Satzbau“ (die Teile eines Satzes in die richtige Reihenfolge bringen) und für Englisch „Vokabel-Paare“: englische und deutsche Wörter aus den eigenen Vokabellisten oder
einer Themenliste zu Paaren verbinden, und die Englisch-Spiele mit Kisten „Irregular Verbs“, „English Tenses“ und „English Grammar“
(je Runde ein Thema aus dem Stoff, Sätze aus den Englisch-Generatoren). Für Mathematik „Kopfrechnen“: eine Rechnung,
die Kisten sind das richtige Ergebnis und zwei typische Fehler, je Runde ein Thema aus dem Stoff; und „Zahlenstrahl“:
den Zeiger dorthin schieben, wo die Zahl liegt (docs/lernspiele.md). Nicht jedes Spiel wird mit Kisten beantwortet: bei „Kopfrechnen“ tippt man
das Ergebnis an einem Ziffernblock ein, bei „Irregular Verbs“ und „Präteritum“ legt man die Form aus Buchstaben,
bei zwei Antworten („das oder dass“, „haben oder sein“, „Hauptsatz oder Gliedsatz“, „Teilbar oder nicht?“) wischt man
die Karte nach links oder rechts, und bei „Präposition und Fall“, „Adjektiv-Endungen“, „English Tenses“ und „English
Grammar“ tippt man die passende Antwort-Kachel an, sie springt in die Lücke, dann „Prüfen“ (`lib/lernspiele-antwort.ts`). „Wortschatz“ (Deutsch) spielt das
**Wortfeld** eines Schreib-Themas (Gruselgeschichte, Märchen, Krimi …): das treffende Wort für den Satz auf Kacheln; steht
so ein Thema im Stoff, nehmen auch „der, die, das“ und „Präteritum“ seine Wörter. Kisten haben nur noch „der, die,
das“, „Die vier Fälle“ und Kopfrechnen mit Termen oder Bruchrechnen. Die App wählt das Spiel nach dem Stoff (nahe Prüfung, aktueller Stoff, letzte Einheit,
unsicherer Lernstand). Gespielt wird in der Schüler-App und in der Einheit am Schüler-Tablet (Knopf „Spiele“). Eine **Runde** zählt mit der ersten Wahl je Karte, schwächer als eine Übung.
_Avoid_: Quiz, Minispiel, Game

**Wortfeld**:
Die Wörter, die man für ein Schreib-Thema braucht (Gruselgeschichte, Abenteuergeschichte, Märchen, Krimi, Sage,
Personenbeschreibung): Sätze mit dem treffenden Wort, Nomen mit Artikel und Verben im Präteritum
(`lib/lernspiele-wortfelder.ts`). Steht das Thema im Stoff, üben die **Lernspiele** genau diese Wörter.
_Avoid_: Wortliste, Vokabular

**Endlos-Modus**:
Ein **Lernspiel** ohne Ende: Runden zu zwölf Karten hängen aneinander, bis drei Antworten falsch waren (drei
Herzen). Gezählt wird wie in normalen Runden; dazu Punkte und ein Rekord je Spiel. Nicht bei den Vokabel-Paaren.
_Avoid_: Survival, Endless

**Blockwerk**:
Ein Legespiel in den **Lernspielen**: Teile auf ein Brett mit 8 × 8 Feldern ziehen, volle Reihen und Spalten
verschwinden. Neue Teile gibt es für eine Karte aus einem Spiel des Stoffs; drei richtige Antworten laden einen
Blitz (räumt 3 × 3 Felder frei). Gezählt wird wie im **Endlos-Modus**, dazu Punkte und ein Rekord über alle Spiele.
_Avoid_: Block Blast, Tetris, Puzzle

**Federwacht**:
Nikos Vogel-Spiel in der Schüler-App und am Schüler-Tablet: Vögel verschmelzen und das Nest verteidigen. Das einzige
Spiel ohne Stoff: keine Fragen, kein Lernstand, keine Bestenliste. Der Spielstand hängt am Schüler, nicht am Gerät.
_Avoid_: Lernspiel (für Federwacht), Tower Defense

**Spielkarten**:
Eigener Stoff eines Schülers für die **Lernspiele**, in jedem Fach: Fragen mit einer richtigen und falschen Antworten
oder eine Reihenfolge, als Text geschrieben oder bei „Stoff vorbereiten“ von der KI vorgeschlagen. In der Schüler-App
das Spiel „Dein Stoff“ und die Fragen im **Blockwerk**.
_Avoid_: Quiz, Karteikarten (das ist der Vokabeltrainer)

**Typische Fehler**:
Was bei einer **Fähigkeit** oft falsch gemacht wird, je mit kurzem Beispiel („Zähler und Nenner
einzeln addiert (1/2 + 1/3 = 2/5)“). Stehen mit einer kurzen Erklärung auf der Fähigkeitsseite unter
„So geht’s“ und gehen beim Erstellen einer Übung an die KI (`lib/themen/`, Mathematik, Deutsch
und Englisch von der Volksschule bis zur Oberstufe). Nicht dasselbe wie die Fehlerart, die bei einem falschen Versuch gespeichert wird
(`lib/error-types.ts`).
_Avoid_: Fehlerkatalog, Misconceptions, häufige Fehler

**Vokabelliste**:
Englische Wörter mit ihrer deutschen Bedeutung, ein Paar pro Zeile („mobile phone; cell phone = das Handy |
My mobile phone is in my bag.“). Eine **Themenliste** gehört zu einer Vokabel-**Fähigkeit** und kommt mit der
App (`lib/vokabeln-themen.ts`); eine **eigene Liste** schreibt der Lehrer für einen Schüler (`vokabellisten`,
Fähigkeit „Vokabeln aus eigenen Listen“). Aus beiden entstehen die Aufgaben ohne KI (`lib/vokabeln.ts`).
_Avoid_: Wortliste, Vokabelheft, Wordlist, Deck

**Schnellrunde**:
Eine Übung im Schülermodus, aber im Durchlauf: Multiple Choice mit höchstens vier
Antworten, ein Tipp, kurze Rückmeldung, automatisch die nächste Aufgabe; Anfang
und Ende als eigene Seite, große Flächen fürs Tablet. Versuche, Zeit und Hilfen
werden genau wie sonst gespeichert. Im Code `assignments.mode = 'schnell'`
(`lib/quick-round.ts`).
_Avoid_: Quiz, Blitzrunde, Schnelltest, Microlearning

**Aufgabenleiste**:
Die Leiste „Aufgabe 1 2 3 …“ oben am Whiteboard, sobald Aufgaben einer **Übung** darauf stehen. Ein Tipp
springt zur Aufgabe, die Aufgabe auf dem Bildschirm ist markiert, bewertete tragen ✓, ½ oder ✗
([docs/mathe-whiteboard.md](docs/mathe-whiteboard.md)).
_Avoid_: Navigator, Aufgabenliste, Reiter

**Bewerten am Whiteboard**:
Der Lehrer bewertet eine am Whiteboard gerechnete **Aufgabe** mit Richtig, Teilweise oder Falsch. Das ist eine
Lehrerbewertung wie bei einer freien Antwort und zählt für den Lernstand (`lib/whiteboard-grades.ts`).
_Avoid_: Korrigieren, Abhaken, Whiteboard-Prüfung

**KI prüfen**:
Auf Tipp des Lehrers liest die KI das Bild einer Aufgabe am Whiteboard mit der Handschrift darunter und schlägt
Richtig, Teilweise oder Falsch mit Grund vor, oder sagt „nicht sicher“. Es zählt erst, wenn der Lehrer übernimmt
(`lib/whiteboard-check.ts`).
_Avoid_: KI-Korrektur, automatische Bewertung

**Auswendig schreiben**:
Eine Aufgabe, in der ein Text auswendig geschrieben wird: erst ist er zu lesen,
dann verschwinden nach und nach Wörter und Buchstaben, bis das Feld leer ist; die
App vergleicht Wort für Wort. Die falschen Wörter landen als Fehler im Versuch.
Im Code der Aufgabentyp `memorize` (`lib/memorize.ts`), der Text steht in
`data.passage`.
_Avoid_: Memorize, Auswendiglernen, Diktat, Abfrage

**Aufgabe mit Bild**:
Eine **Aufgabe** in Mathematik, zu der ein Bild gehört: ein Zahlenstrahl (auch Zahlengerade), ein
Koordinatensystem mit Punkten oder Geraden oder eine Figur mit beschrifteten Längen. Das Bild ist
kein eigenes Antwortformat: die Angaben stehen in `data.figure`, geantwortet wird als Rechnung,
Multiple Choice, Lückentext, Rechenweg oder Sachaufgabe. Ein Zeichner für Schülergerät, Vorschau,
A4-Blatt, Mappe und Whiteboard (`lib/figur.ts`); die Aufgaben kommen ohne KI aus den Generatoren
(`lib/generators-figur.ts`, [docs/aufgaben-mit-bild.md](docs/aufgaben-mit-bild.md)).
_Avoid_: Bildaufgabe, Grafikaufgabe, Abbildung, Diagramm

**Schreibauftrag**:
Eine Textarbeit der Oberstufe in einer Textsorte der SRDP (Textinterpretation,
Zusammenfassung, Leserbrief, Erörterung, Kommentar, Meinungsrede, Textanalyse,
offener Brief, Empfehlung): **Textbeilage** mit **Zeilennummern**, drei
Arbeitsaufträge, Wortziel und **Schreibplan**. Eine Zeile in `text_interpretations`
mit der Spalte `sorte` ([docs/schreibauftraege.md](docs/schreibauftraege.md)).
_Avoid_: Schreibaufgabe, Textaufgabe (das ist bei der Matura ein Teil eines Themenpakets)

**Textbeilage**:
Der Text, auf den sich ein **Schreibauftrag** bezieht (Zeitungsartikel, Kommentar,
Blogbeitrag, Rede, …), mit Titel, Autor, Medium und Datum. Bei der
**Textinterpretation** ist es die Geschichte.
_Avoid_: Bezugstext, Materialtext, Vorlage (das ist etwas anderes)

**Matura-Format**:
Ein Antwortformat der schriftlichen AHS-Mathematik-Matura (Teil 1): **1 aus 5**, **2 aus 5**,
**Lückentext zum Ankreuzen** (zwei Lücken ① ②, je drei Satzteile) und **Zuordnung** (zwei Aussagen,
vier Antworten A bis D). Jede solche **Aufgabe** gibt 0 oder 1 Punkt; bei 2 aus 5, Lückentext und
Zuordnung nur, wenn alles stimmt. Übernommen ist nur die Form, nie eine Aufgabe aus dem Aufgabenpool,
aus Maturen, Schulbüchern oder vom IQS (Ausnahme: der Lehrer übernimmt eine Aufgabe von aufgabenpool.at
selbst über die **Referenzsammlung**, mit Quelle). Im Code die Aufgabentypen `matura-1aus5`, `matura-2aus5`,
`matura-lueckentext` und `matura-zuordnung` (`lib/matura-formate.ts`); die Aufgaben kommen ohne KI aus
eigenen Generatoren (`lib/mathe-matura.ts`) oder von der KI. Das Konstruktionsformat gibt es nicht.
In Englisch die Formate der schriftlichen Englisch-Matura: Reading (**True or False mit Begründung**,
**Multiple Choice** zum Text, **Multiple Matching**, **Short Answers**), Language in Use (**Banked Gap Fill**,
**Open Gap Fill**, **Editing**, **Word Formation**) und **Writing** (Textsorte, Wortanzahl ±10 %, drei Punkte,
vier Kriterien). Eine Aufgabe ist ein Text mit mehreren Items; jedes Item zählt für sich, was die App nicht
sicher entscheiden kann (ein anderer Beleg, eine Kurzantwort in anderen Worten), bewertet die Lehrkraft.
Im Code `matura-true-false` bis `matura-writing` (`lib/englisch-matura-formate.ts`, eigene Texte in
`lib/englisch-matura-texte.ts`); Listening gibt es nicht.
_Avoid_: Maturaaufgabe, Typ-1-Aufgabe, SRDP-Aufgabe, Ankreuzaufgabe

**Textinterpretation**:
Ein Schreibauftrag der Oberstufe wie bei der Schularbeit: eine ganze Geschichte
mit **Zeilennummern** (jede fünfte sichtbar) und rund 500 Wörter Interpretation in
sieben Teilen (Einleitung, Inhaltsangabe, Form, Sprache, Figur, Deutung, Schluss),
zitiert als „…“ (Z. 12). Eine Textarbeit mit der Textsorte „Textinterpretation“
und einer Zeile in `text_interpretations`; beim Schreiben stehen Geschichte,
**Schreibplan**, Wortzähler und Hinweise ohne KI daneben
([docs/textinterpretation.md](docs/textinterpretation.md)).
_Avoid_: Interpretationsaufgabe, Analyse (die Textanalyse ist eine andere Textsorte), Mini-Interpretation

**Schreibplan**:
Die Teile eines **Schreibauftrags** (bei der **Textinterpretation** sieben) mit
einem Satz Hilfe und einer Wortzahl je Teil, aus dem Wortziel gerechnet. Steht beim Schreiben über dem
Editor und auf dem Arbeitsblatt.
_Avoid_: Gliederung, Aufbauplan, Raster

**Teilübung**:
Eine freie **Aufgabe** zu einem Teil des **Schreibplans** (z. B. Einleitung mit
Deutungshypothese oder Stilmittel mit Zitat und Zeile), zur ganzen **Textbeilage**
mit Zeilennummern. Entsteht ohne KI, wenn im Übungs-Builder die Fähigkeit einer
Textsorte gewählt ist (z. B. Textinterpretation, Leserbrief); der ganze Text ist der
**Schreibauftrag**.
_Avoid_: Teilaufgabe (das ist ein Teil einer Sachaufgabe), Mini-Interpretation

**Erwartungshorizont**:
Was ein guter Text zu einem **Schreibauftrag** enthält, je Kriterium der SRDP (Inhalt, Textstruktur, Stil und
Ausdruck, normative Sprachrichtigkeit) in kurzen Punkten. Bei Deutungen und Meinungen nennt er mehrere
vertretbare Richtungen, nie einen Mustertext. Die Lehrkraft schreibt ihn oder lässt ihn vorschlagen; ein
Vorschlag ist „Ungeprüft“, bis sie speichert. Schüler sehen ihn nur gespeichert und freigegeben
(`auftrag_erwartungen`, [docs/schreibauftraege.md](docs/schreibauftraege.md)).
_Avoid_: Musterlösung, Lösung, Raster

**Bewertung** (einer Textarbeit, zuerst nur des Schreibauftrags):
Je Kriterium eine Stufe 1–5 wie die Notenstufen mit Begründung, dazu eine Gesamtnote und das Urteil je
**Arbeitsauftrag**. Die KI schlägt sie vor („Vorschlag der KI“); sie gilt erst, wenn die Lehrkraft sie mit „Bewertung
übernehmen“ speichert. Dann steht sie in der Dokumentation der Einheit und zählt für den Lernstand der Fähigkeit der
Textsorte; bis dahin steht dort „Bewertung offen“ (`text_bewertungen`, `lib/text-note.ts`).
_Avoid_: Korrektur (das ist die Textkorrektur), Benotung, Punkte

**Aufgabe und Note** (zuerst „Aufgabe erfüllt?“):
Der zweite Teil der Korrektur einer Textarbeit, neben „Sprache“: je **Arbeitsauftrag** ein Urteil (erfüllt,
teilweise, fehlt, nicht beurteilbar) mit Begründung und geprüften Belegen, darunter die **Bewertung**. Die Aufträge
liest die App aus der Aufgabenstellung, die KI beurteilt nur diese. Ein Klick auf „Korrigieren“ startet beide Teile.
Nur für die Lehrkraft ([docs/textkorrektur.md](docs/textkorrektur.md)).
_Avoid_: Inhaltskorrektur, zweite Korrektur, Note

**Angabe** (einer Textarbeit):
Was die Lehrkraft zur Aufgabe einfügt, etwa die Stellenanzeige zur Bewerbung oder die Notizen eines Arbeitsblatts.
Nur für die Lehrkraft und **Aufgabe und Note** (`text_angaben`). Beim **Schreibauftrag** ist es die **Textbeilage**.
_Avoid_: Textbeilage (die hat Zeilen und gehört zum Schreibauftrag), Material, Anhang

**Zitatprüfung**:
Die App sucht jedes Zitat und jede Zeilenangabe, die die KI über einen Text schreibt, selbst in der **Textbeilage**
oder im Schülertext. Was sie nicht findet, fällt heraus und wird gezählt (`lib/zitatpruefung.ts`).
_Avoid_: Faktencheck, Plausibilitätsprüfung

## Material, Bibliothek, Vorlage

**Material**:
Eine hochgeladene Datei, eingeordnet nach Fach, Thema und Fähigkeiten: Foto, PDF
oder Arbeitsblatt. Sie bleibt privat; die App darf darin etwas erkennen, aber
daraus wird erst eine Aufgabe, wenn der Lehrer es geprüft hat. Herkunft und
Lizenz bleiben an jedem übernommenen Stück hängen.
_Avoid_: Datei, Upload, Anhang, Ressource, Content

**Bibliothek** (Aufgabenbibliothek):
Die Sammlung einzelner, guter, wiederverwendbarer **Aufgaben**. Jeder Eintrag ist
genau eine Aufgabe samt Herkunft und Lizenz; aus ausgewählten Einträgen entsteht
mit einem Klick eine neue Übung.
_Avoid_: Archiv, Sammlung, Pool, Katalog

**Referenzsammlung**:
Aufgaben aus fremden Quellen (z. B. aufgabenpool.at), die der Lehrer als PDF hochlädt; die KI liest sie
einmal in Einträge mit Aufgabentext, Format, Fach, Fähigkeit, Grundkompetenz, Lösungserwartung und
**Quelle** (Pflicht, nie erfunden). Jeder Eintrag ist „ungeprüft“, bis ein Lehrer ihn speichert. Geprüfte
Einträge dienen der KI im Builder und bei „Lernpaket mit KI“ als Beispiele; ein Eintrag ohne Texte oder
Bilder Dritter aus einer freien Quelle kann in die **Bibliothek**, die Quelle steht dann auf Blatt und
Schülerseite. Sprachen nur als Aufbau, ohne Texte. Unter Mehr (`lib/referenz.ts`).
_Avoid_: Aufgabenpool, Vorbildsammlung, Referenzen-Import

**Aufgabe bewerten**:
Ein Lehrer gibt einer **Aufgabe** 1 bis 5 Sterne, kreuzt Gründe an (Fachlich falsch, Musterlösung falsch, Zu einfach,
Zu schwierig, Unverständlich, Nicht altersgerecht, Passt nicht zum Schulstoff, Zu ähnlich, Besonders gute Aufgabe) und
schreibt bei Bedarf einen Kommentar; eine Bewertung je Aufgabe und Lehrer, änderbar. Bewertet wird die Aufgabe, nie der
Schüler: Versuche und Lernstand bleiben unberührt. Gleicher Inhalt ist dieselbe Aufgabe, in Übung, Bibliothek und
Lernpaket. Gut bewertete kommen in Suche und Vorschlägen zuerst und gehen der KI als Vorbild mit; „Fachlich falsch“,
„Musterlösung falsch“ oder höchstens 2 Sterne blenden die Aufgabe aus Vorschlägen und automatischer Auswahl aus, in der
Bibliothek bleibt sie unter dem Filter „Bewertung“ (`aufgabe_bewertungen`, `lib/bewertungen.ts`).
_Avoid_: Lehrerbewertung (das ist die Bewertung einer Schülerantwort), Feedback, Rating, Like

**Vorlage**:
Ein gespeichertes Rezept für eine **Übung**: die Einstellungen des Builders und,
wenn gewünscht, die festen Aufgaben — damit dieselbe Übung in einem Klick wieder
entsteht. Nicht zu verwechseln mit der **Bibliothek** (dort liegen einzelne
Aufgaben) und nicht mit dem „Vorlage“-Feld einer Bibliotheksaufgabe, das die
Quelle meint, nach der sie geschrieben wurde.
_Avoid_: Template, Muster, Blaupause, Schablone

**Lernpaket**:
Eine vorbereitete **Einheit** zu einem Thema, nicht für einen Schüler: Schritte in der Reihenfolge des
Unterrichts mit Minuten, was der Lehrer sagt und fragt, erwartete Antwort, was bei Fehlern hilft, dazu
**Aufgaben** im Format der Übungen. Entwurf, geprüft oder archiviert; importierte und von der KI entworfene
sind „ungeprüft“, bis ein Lehrer sie prüft. Import und Export als JSON (`lib/lernpakete.ts`, [docs/lernpaket-format.md](docs/lernpaket-format.md)).
_Avoid_: Stundenbild, Unterrichtsplan, Lektion, Kurs, Template

**Präsentation**:
Folien mit Animationen, hochgeladen als HTML-Datei oder ZIP-Datei (claude.ai, reveal.js, iSpring, Articulate);
der Browser spielt sie ab, wie sie gebaut sind. Dazu der **Vortragstext** je Folie, nur auf Lehrerseiten. Ein
Lernpaket kann eine Präsentation haben; seine Schritte nennen die Folie. Läuft auf einer eigenen Adresse in einer
Sandbox, getrennt von Schülerdaten und Sitzungen (`lib/praesentationen.ts`, [docs/praesentation-format.md](docs/praesentation-format.md)).
PowerPoint geht nur als PDF unter Material, ohne Animationen. Aus einem geprüften Lernpaket kann die KI eine
erstellen: erst ein Vorschlag, mit „Übernehmen“ gespeichert, „Ungeprüft“, bis ein Lehrer sie ansieht (`lib/praesentation-ki.ts`).
_Avoid_: Deck, Foliensatz, Slides, Präsi

**Vortragstext**:
Was der Lehrer zu einer Folie sagt. Steht in der Datenbank, nie in den ausgelieferten Dateien, und erscheint nie
auf einer Schülerseite.
_Avoid_: Sprechernotizen, Speaker Notes, Skript

**Cockpit**:
Der Bereich „Cockpit“ der laufenden **Einheit**: das **Lernpaket** für heute mit „Warum heute“ (Vorschlag ohne KI
aus Schularbeit, Empfehlung und früheren Einheiten), die Schritte und der aktuelle Schritt mit dem, was der Lehrer
sagt und fragt, erwarteter Antwort und was bei Fehlern hilft. „Passende Übungen senden“ schickt die Aufgaben des Schritts an
den Schüler dieser Einheit. Reihenfolge, Erledigt, Übersprungen und Notizen gelten nur für die Einheit
(`einheit_cockpit`, `lib/cockpit.ts`); beim Beenden kommt in die Dokumentation, welche Schritte erledigt,
übersprungen oder nicht erreicht wurden. Ohne Lernpaket zeigt es Fähigkeit, Erklärung, typische Fehler, passende
Übungen und den Plan aus dem **Tagesbriefing**. „Vorbereiten“ im Tagesplan wählt das Paket vor dem Start.
Hat der Lehrer nichts gewählt, steht der Vorschlag der App schon da: ein geprüftes Paket nach Prüfung, Wunsch des Schülers, Lernstand
und letzter Einheit, ohne KI (`lib/vorbereitung-auto.ts`); „Entfernen“ nimmt ihn weg, die Wahl des Lehrers gilt immer
vor. Auf der Startseite steht er für die nächsten 7 Tage unter „Vorbereitung“; fehlt ein Paket, „Mit KI entwerfen“.
_Avoid_: Stundenablauf, Lehrermodus, Regie

**Notiz nach der Einheit / Für nächstes Mal**:
Was der **Schüler** selbst in der **Schüler-App** schreibt: nach einer **Einheit** einmal „Was war heute schwer?“
(Antworten zum Antippen und freier Text, überspringbar), jederzeit „Für nächstes Mal“ (was drankommen soll, was er
in der Schule nicht versteht). Änderbar bis zur nächsten Einheit; der Lehrer liest es als Zitat im **Cockpit**, bei
„Vorbereiten“ und im Lernverlauf. Ohne KI sucht die App darin eine **Fähigkeit**; ein passendes **Lernpaket** nennt
das bei „Warum heute“. Zählt nie für Lernstand oder **Einschätzung** und geht nicht an die KI (`lib/schueler-notiz.ts`).
_Avoid_: Feedback, Bewertung, Selbsteinschätzung, Stundennotiz

## Schule

**Fach**:
Steht an zwei Stellen. Die **Fächer im Profil** sind die, die ein Schüler
regelmäßig bei uns hat. Das **Fach einer Einheit** (auch einer Hausübung) ist
frei: jedes Schulfach, auch einmalig, z. B. Biologie vor einem Test, ohne dass
sich das Profil ändert. Lehrplan, Übungen und Lernstand je Fähigkeit gibt es nur
für Mathematik, Deutsch und Englisch; eine Einheit in einem anderen Fach wird
dokumentiert, aber nicht ausgewertet. Alle Fach-Felder wählen aus der
**Fächerliste** (Erweitert › Fächer, Tabelle `faecher`): die Verwaltung legt Fächer an
und deaktiviert sie, umbenannt wird nie; ein altes, frei eingetipptes Fach bleibt
gültig. Beim Start nimmt die Einheit das Fach der geplanten Stunde, sonst das der
Vorbereitung von Heute (z. B. eine nahe Schularbeit), sonst das erste Fach im Profil;
**„Fach ändern“** oben in der laufenden Einheit stellt es um, und der Plan geht im
neuen Fach neu los. Das so gewählte Fach gilt auch in der Dokumentation.
_Avoid_: Gegenstand, Unterrichtsgegenstand, Kurs

**Hausübung**:
Was der Schüler zu Hause macht: Beschreibung, Fach, Fälligkeit, offen oder
erledigt. Österreichisch für Hausaufgabe. Sie kann zu einer **Übung** gehören
(`homework.assignment_id`): ist die fertig, ist die Hausübung erledigt, auch ohne Häkchen.
Auf der Startseite steht sie unter „Zu erledigen“ mit Zustand Offen, Überfällig oder
Erledigt (`lib/zu-erledigen.ts`).
_Avoid_: Hausaufgabe, Homework, Übung, Aufgabe

**Schularbeit**:
Ein schriftlicher Test in der Schule: Fach, Datum, Stoff, Ergebnis (Note oder
Punkte), Zustand geplant, geschrieben oder abgesagt. Österreichisch für
Klassenarbeit. Im Code und in der Oberfläche heißt sie oft noch „Test“ (Tabelle
`tests`) — siehe *Altlasten im Code*.
_Avoid_: Klassenarbeit, Prüfung, Examen, Schultest

**Probeschularbeit**:
Ein ganzer Übungstest zu einer geplanten **Schularbeit**, aus ihrem Stoff: leichte Aufgaben zuerst, schwere
am Ende, jede mit Punkten, darunter der **Notenschlüssel**. Entsteht auf der Vorbereitung der Schularbeit als
Entwurf einer **Übung** (`worksheets.probe_test_id`, `lib/probeschularbeit.ts`), der Lehrer prüft ihn und
druckt ihn oder sendet ihn. Am Gerät läuft sie wie ein **Minitest**; am Ende stehen Punkte und Note
([docs/probeschularbeit.md](docs/probeschularbeit.md)). **Vom Stoffzettel** schreibt die KI alle Aufgaben aus den
gelesenen Zeilen, jede Zeile kommt dran, auch ohne passende Fähigkeit.
_Avoid_: Probetest, Übungsschularbeit, Testsimulation

**Notenschlüssel**:
Ab wie viel Prozent der Punkte es Sehr gut, Gut, Befriedigend und Genügend gibt. Einer für alle
Probeschularbeiten, unter Erweitert › Curriculum / Lehrplan › Einstellungen; der Vorschlag ist 87,5 / 75 / 62,5 /
50 %. Auf dem Blatt steht er als Punkte von–bis je Note.
_Avoid_: Notenskala, Bewertungsschlüssel, Punkteschlüssel

**Stoffzettel**:
Das Foto oder PDF, auf dem steht, was zu einer **Schularbeit** kommt: Fach, Termin, Stoff. Es bleibt als
**Material** des Schülers und hängt an der Schularbeit (`tests.material_id`). Die KI kann es auf Klick
lesen und das Formular vorfüllen; gespeichert wird erst, wenn der Lehrer einträgt
([docs/stoffzettel.md](docs/stoffzettel.md)). Nicht verwechseln mit **Foto vom Stoff** (daraus wird eine Übung).
Bis zu 8 Blätter (z. B. Stoffzettel und Inhaltsverzeichnis) werden zusammen gelesen.
_Avoid_: Stoffangabe, Prüfungsstoff-Upload, Anhang

**Prüfungsstoff**:
Was aus den Unterlagen einer Prüfung erkannt wurde, je Punkt eine Zeile (`pruefungsstoff`): Gruppe, Wortlaut,
Lerninhalt, Unit, Quelle, Status (Prüfungsstoff, ausgeschlossen, noch zu klären) und, wenn klar, eine
**Fähigkeit**. Der **Stoffzettel** legt den Umfang fest, ein Inhaltsverzeichnis ergänzt nur Einzelheiten zu den
genannten Units. Unit-Überschriften sind nie Fähigkeiten; ein Punkt ohne passende Fähigkeit bleibt trotzdem
Prüfungsstoff. Zu sehen unter „Erkannt“ in der Vorbereitung ([docs/stoffzettel.md](docs/stoffzettel.md)).
Eine Erklärung oder ein Blatt mit Aufgaben (**Art der Unterlagen**) legt ihn nie fest.
_Avoid_: Stoffliste, Lesung (das ist der gespeicherte Lesevorgang, `stoff_lesungen`), Themenliste

**Art der Unterlagen**:
Was eine gelesene Datei ist (`materials.rolle`, `lib/pruefungsstoff.ts` `Rolle`): legt den Prüfungsstoff fest
(`stoffzettel`), Inhaltsverzeichnis, erklärt ein Thema (`erklaerung`), enthält Aufgaben (`aufgaben`) oder etwas
anderes. Die KI schlägt sie vor, die Lehrkraft ändert sie mit einem Tippen. Nur der **Stoffzettel** zählt für den
**Prüfungsstoff**; Erklärung und Aufgaben geben die Themen der **Vorgabe für heute**.
_Avoid_: Dokumenttyp, Kategorie

**Prüfliste**:
Was ein **Schüler** in seiner App unter „Prüfung eintragen“ eingetragen hat (Art, Fach, Datum, Stoff, Notiz,
Fotos vom **Stoffzettel**), soweit es noch ein Lehrer ansehen soll. Ist alles klar (vor allem ein sicheres Datum),
wird gleich eine Schularbeit „vom Schüler eingetragen“ (`tests.quelle = 'schueler'`); sonst wartet der Eintrag
hier, ohne Termin. Am Profil unter Stoff & Prüfungen und in „Zu erledigen“; der Lehrer ändert, übernimmt oder
verwirft ([docs/stoffzettel.md](docs/stoffzettel.md), `lib/pruefliste.ts`).
_Avoid_: Einreichungen, Posteingang, Prüfungsvorschläge

**Stoff zuordnen**:
Die Punkte des Stoffs einer **Schularbeit** mit **Fähigkeiten** verknüpfen; erst dann gibt es Plan und
**Probeschularbeit**. Ohne KI vorgeschlagen (`stoffVorschlag` in `lib/lehrplan.ts`): angehakt ist nur, was
eindeutig passt, auch über **Suchwörter** und die anderen Punkte derselben Schularbeit. Verknüpft wird erst,
wenn der Lehrer „Eintragen“ oder „Zuordnen“ tippt. Beim gelesenen **Prüfungsstoff** wird verknüpft, was KI und
Wörter gleich sehen; der Rest kommt unter „Erkannt“ zum kurzen Bestätigen. Was er anders wählt, merkt sich die App für dieselben
Wörter (`stoff_zuordnungen`) ([docs/stoff-zuordnen.md](docs/stoff-zuordnen.md)).
_Avoid_: Mapping, Verlinken, Auto-Zuordnung

**Suchwörter**:
Andere Bezeichnungen einer Fähigkeit oder eines Themas, wie sie auf Stoffzetteln und in Inhaltsverzeichnissen
stehen („Stellenwerttafel“, „Kommasetzung“ für Beistrichsetzung). Sie stehen in `lib/themen/` und dienen nur
dem **Stoff zuordnen**; angezeigt werden sie nicht.
_Avoid_: Synonyme, Tags, Schlagwörter

## Blätter erstellen

**Blätter erstellen**:
Der eigene Bereich für Blätter zum Ausdrucken: **Lesetabelle**,
**Satzbaukasten**, **Nachmalblatt** und später weitere. Das Ergebnis eines
Generators ist ein **Druckblatt**. Der bestehende A4-Druck einer **Übung** bleibt
davon getrennt.
_Avoid_: Worksheet-Generator, Druckzentrum, Blattgenerator, Druckbereich

**Druckblatt**:
Ein unter „Blätter erstellen“ erzeugtes Blatt. Seine Beschreibung ist eine
**Definition** — was gedruckt werden soll, nicht wie es aussieht; aus ihr lässt
es sich wieder öffnen. Gespeichert wird es als Material (`kind = druckblatt`):
als Vorlage ohne Schüler oder als Kopie für einen Schüler.
_Avoid_: Worksheet, Arbeitsblatt (das ist der A4-Druck einer Übung), PDF, Ausdruck

**Lesetabelle**:
Eine Blattart: Silben oder Wörter in einem gleichmäßigen Raster, laut zu lesen.
_Avoid_: Silbentabelle, Leseblatt, Worksheet

**Satzbaukasten**:
Eine Blattart: Spalten mit Wörtern oder Satzteilen, aus denen Sätze
zusammengesetzt werden. Ausdrücklich nicht die Satzbau-Aufgaben der
**Schnellrunde** — das eine ist ein Blatt, das andere eine Übung am Bildschirm.
_Avoid_: Satztabelle, Satzgenerator, Baukasten

**Nachmalblatt**:
Eine Blattart: Buchstaben, Silben oder Wörter zum Nachspuren, wobei die Hilfe von
Zeile zu Zeile abnimmt.
_Avoid_: Schreibblatt, Tracing, Spurbild, Schwungblatt

**Lineatur**:
Die Linienvorgabe für Handschrift, nach DIN 16552-1 nummeriert: Lineatur 0 (vier
Linien, 6 mm) und Lineatur 1–4, jeweils passend zur Grundschulklasse. Ab
Lineatur 3 gibt es zwei Linien, bei Lineatur 4 nur die Grundlinie.
_Avoid_: Schreiblinien, Liniensystem, Raster, Linierung

**Schulschrift**:
Die Handschriftform, die ein Schüler lernt: Druckschrift oder eine der drei
Ausgangsschriften (Vereinfachte, Schul- und Lateinische Ausgangsschrift). Beim
Nachmalblatt ist sie Lerninhalt, nicht Gestaltung — deshalb wird eine fehlende
Schriftdatei sichtbar gemeldet und nicht still durch eine andere ersetzt.
_Avoid_: Font, Schriftart, Typeface, Handschrift

## KI

**KI-Hinweise**:
Notizen je Schüler, wie die KI ihn behandeln soll („Legasthenie: kurze Sätze“).
Sie hängen am Systemprompt jeder schülerbezogenen Anfrage und gehen nie mit dem
Namen des Schülers hinaus.
_Avoid_: Prompt, KI-Profil, Notizen, Anweisungen

**Tagesbriefing**:
Die Vorbereitung auf die heutige **Einheit** eines Schülers: letzter Stand, wo es
hakt, ein Plan mit Minuten für die **geplante Dauer** und passende Übungen aus dem
Bestand. Die Fassung aus den Daten ist immer da; die KI-Fassung nur auf Klick, eine
pro Schüler und Tag gespeichert. Sie ändert nie den Lernstand.
_Avoid_: Stundenvorbereitung, Unterrichtsplan, Tagesplan (das ist die Liste „Heute“ auf der Startseite)

**Anpassen**:
Der Knopf im **Cockpit**: auf Klick schlägt die KI für das **Lernpaket** der laufenden **Einheit** Anpassungen an
diesen Schüler vor (Zusatzbeispiel zu seinen letzten Fehlern, leichtere oder schwerere Frage mit erwarteter
Antwort, Hinweis „Bei Fehler“). Jeder Vorschlag ist „Ungeprüft“, bis der Lehrer ihn übernimmt oder verwirft;
Übernommenes gilt nur für diese Einheit (`einheit_anpassungen`, `lib/anpassen.ts`), das Paket, Lernstand und
Diagnose bleiben unverändert.
_Avoid_: Personalisieren, KI-Anpassung, Differenzieren

**KI-Grenze je Schüler**:
Was die KI für einen Schüler in einem Monat kosten darf (`ai_calls.student_id`, `lib/ai/schueler-kosten.ts`):
ab 1 € sehen Lehrer einen Hinweis im Cockpit und im Schülerprofil, ab 3 € lehnt jede KI-Funktion für diesen
Schüler bis zum Monatsende ab. Gilt zusätzlich zum Monatsbudget; Schülerseiten zeigen davon nichts.
_Avoid_: Schülerbudget, Kontingent

**KI-Budget je Einheit**:
Bis zu welchem Betrag die KI in einer Einheit fehlende Aufgaben von selbst erstellt (Erweitert › KI-Kosten, nur die
Administration; `lib/ai/einheit-budget.ts`, `lib/ki-nachschub.ts`). Standard 0 € = automatisch aus, alles auf Tippen wie
bisher. Gezählt wird jede KI-Anfrage mit `ai_calls.unit_id` dieser Einheit, auch Briefing und Live-Analyse. Neue Aufgaben
kommen immer zuerst als Vorschau („neu erstellt, ungeprüft“), an den Schüler erst mit „Senden“; das gilt auch für „Passende
Aufgaben erstellen“ im KI-Hinweis des Live-Status (nur auf Tippen). Die Lehrkraft kann den
Betrag einer Einheit senken, erhöhen nur die Administration. Die KI-Grenze je Schüler und das Monatsbudget gehen vor.
_Avoid_: Einheitsbudget, Kostendeckel

**manueller KI-Modus**:
Ein Betrieb ohne Anfrage nach außen: die App zeigt den vollständigen Prompt zum
Kopieren, der Lehrer fügt die Antwort ein, und die App prüft sie mit derselben
Reparatur und Validierung wie eine Antwort über die API. Es entstehen keine
Kosten.
_Avoid_: Offline-Modus, ChatGPT-Modus, Copy-Paste-KI, Trockenlauf

## Oberfläche

**Erweitert**:
Der fünfte Reiter der Lehrer-Oberfläche (Pfad `/mehr`): alles, was nicht Heute, Unterricht, Abschluss oder
Schüler ist, nach Rolle geordnet (`lib/erweitert.ts`). Jeder Rücklink von dort heißt „← Erweitert“, jede
Wegbeschreibung „Erweitert › …“. Der Pfad bleibt `/mehr`, das Wort nicht.
_Avoid_: Mehr, Einstellungen, Menü, Verwaltung (das ist die Rolle)

## Regel: „Stunde“ ist eine Uhrzeit

**„Stunde“ wird hier nur für 60 Minuten gebraucht** — „eine Stunde später“, „nach
3 Stunden ohne Aktivität“, „0,10 $ pro Stunde“. Ein Nachhilfetermin heißt immer
**Einheit** (Entscheidung D12 in [tommys-merge.md](tommys-merge.md)). Das gilt
auch zusammengesetzt: kein „Stundenplan“ (das ist der **Wochenplan**), keine
„Stundendokumentation“ (das ist die Dokumentation der **Einheit**), keine
„Nachhilfestunden“ (das sind **Einheiten**).

Ausnahme ist allein der Wortlaut, den wir nicht ändern dürfen: der amtliche
Lehrplan und die Kennungen unter *Altlasten im Code*.

## Altlasten im Code

Diese Bezeichner tragen das alte Wort weiter und werden **nicht** umbenannt:
Daten, Adressen und Kennungen hängen daran. Sie stehen hier, damit sie niemand
für einen Fehler hält und „aufräumt“.

| Bezeichner | Was es ist |
|---|---|
| Tabelle `lessons` | die Dokumentationszeile einer Einheit (Lern-Dokumentation), verknüpft über `lessons.unit_id` |
| `lessons.kind = 'stunde'` | die Zeile gehört zu einer Einheit; Gegenstück ist `'selbststaendig'` (selbstständiges Üben) |
| `lessons.kind` Vorgabe `'stunde'` | die Spalte selbst (`lib/db.ts`, `COLUMNS`) |
| `lessons.status = 'geplant'` | eine von Hand eingetragene geplante Einheit, die noch keine `units`-Zeile hat. Bleibt (Entscheidung in Phase 4, siehe `docs/planung.md`): der Wochenplan ersetzt sie nicht, denn diese Zeile trägt Fach, Thema und Fähigkeiten und wird beim Start von der Einheit übernommen |
| `lessons.assignment_id`, `lessons.unit_id`, `lessons.family_note` | Felder derselben Tabelle |
| Route `/schueler/[id]/stunden/[id]` | die Adresse einer Dokumentationszeile (`components/LessonCard.tsx`, `Lernverlauf.tsx`, `app/(tutor)/abrechnung/page.tsx`) |
| `?tab=stunden` | alte Tab-Adresse auf dem Schülerprofil, wird auf `lernverlauf` umgebogen |
| `lib/mastery.ts`: `EvidenceSource = "stunde"`, `SOURCE_WEIGHT.stunde` | Herkunft und Gewicht der Beobachtung aus einer Einheit |
| `lib/analysis.ts`: `source: "stunde"` | dieselbe Herkunft, beim Rechnen |
| `lib/exports.ts`: Schlüssel `nachhilfestunden` | Kennung des Datensatzes im Datenexport |
| `lib/ai/features.ts`: `next_lesson_plan` | Feld der KI-Einschätzung |
| Tabelle `tests`, Oberfläche „Tests“ | Schularbeiten und Tests |
| `curriculum/ris-*.json`: „volle Stunden“, „halbe Stunden“, „Stunden und Minuten“ | amtlicher Lehrplanwortlaut (Uhrzeit) — darf nicht verändert werden |

Und die Stellen, an denen „Stunde“ **richtig** steht und so bleiben muss, weil es
wirklich 60 Minuten sind: `lib/math-expr.ts` (Einheiten `h`, `std`, `stunden`,
`stunde`), `lib/learning.ts` („nach 3 Stunden ohne Aktivität“),
`lib/units.test.ts`, `lib/text-doc.test.ts`, `docs/betrieb.md`,
`docs/ki-simulation.md` sowie die Textproben in `lib/ai/textkorrektur-*.ts` und
`lib/ai/qualitaetstest-faelle.ts`.