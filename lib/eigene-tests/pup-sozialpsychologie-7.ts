/**
 * „PUP-Test 7. Klasse · Sozialpsychologie zum Üben“ (niko 2026-12-12: Teststoff, Heft und Buchseiten zu Sozialer Wahrnehmung,
 * Macht/Autorität/Gehorsam und Kommunikation; „Axiome v. Watzlawick, Schulz von Thun, 4-Ohren-Modell genauer lernen,
 * Kommunikationsstile nicht so genau“). Darum sind Teil D (Watzlawick) und Teil E (Schulz von Thun) am größten, die
 * Kommunikationsstile und die TZI kommen nur als je eine Zuordnung vor. Passt zur Präsentation „Sozialpsychologie · PUP
 * 7. Klasse“ und zu den beiden Spielkarten-Sätzen (Projektdateien). Eigene Fragen und eigene Beispiele, nichts wörtlich aus
 * dem Buch. Zahlen wie in Buch und Heft (Asch 31,8 %, Milgram 63 %; 65 % zählt auch, so steht es in anderen Quellen).
 * Erklärfragen bewertet der Schüler mit der Musterlösung selbst.
 */
import type { EigenerTest } from "../eigene-tests";

/** Schreibweisen mit Umlaut und ausgeschrieben (ä → ae), weil die Prüfung Umlaute nur zu a/o/u kürzt. */
function wort(...formen: string[]): string[] {
  const ohne = (s: string) => s.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  return [...new Set(formen.flatMap((f) => [f, ohne(f)]))];
}

const SEITEN = ["Sachinhalt", "Selbstoffenbarung", "Beziehung", "Appell"];
const OHREN = ["Sach-Ohr", "Selbstoffenbarungs-Ohr", "Beziehungs-Ohr", "Appell-Ohr"];
const AXIOME = ["1. Axiom", "2. Axiom", "3. Axiom", "4. Axiom", "5. Axiom"];

export const PUP_SOZIALPSYCHOLOGIE_7: EigenerTest = {
  key: "pup-sozialpsychologie-7",
  titel: "PUP-Test 7. Klasse · Sozialpsychologie zum Üben",
  untertitel: "Soziale Wahrnehmung · Experimente zu Macht und Gehorsam · Kommunikation · Schwerpunkt Watzlawick und Schulz von Thun",
  fach: "Psychologie und Philosophie",
  sprache: "de",
  minuten: 90,
  teile: [
    {
      id: "A",
      titel: "A – Soziale Wahrnehmung und Urteilsbildung",
      fragen: [
        {
          id: "A1",
          art: "rf",
          titel: "Richtig oder falsch?",
          items: [
            ["Wie wir einen Menschen wahrnehmen, hängt auch von unserer momentanen Stimmung ab.", true],
            ["Einstellungen und Werthaltungen sind angeboren und bei allen Menschen gleich.", false],
            ["Frühere Erfahrungen können bewirken, dass uns jemand ohne erkennbaren Grund unsympathisch ist.", true],
            ["Beim Kennenlernen bilden wir unser Urteil erst nach einigen Minuten.", false],
            ["Der Halo-Effekt kann auch in die negative Richtung wirken.", true],
          ],
        },
        {
          id: "A2",
          art: "mc",
          titel: "Eine Studie verschickte gleich gute Bewerbungen. Um wie viel geringer war die Chance auf ein Gespräch für Menschen mit Migrationshintergrund?",
          optionen: ["um 1 bis 2 %", "um 5 bis 10 %", "um 25 bis 30 %", "um 50 bis 60 %"],
          richtig: 2,
        },
        {
          id: "A3",
          art: "auswahl",
          titel: "Internale oder externale Attribution?",
          optionen: ["internal", "external"],
          items: [
            ["„Er hat die Schularbeit verhaut, weil er faul ist.“", "internal"],
            ["„Er hat die Schularbeit verhaut, weil die Angaben unklar waren.“", "external"],
            ["„Sie grüßt nicht, weil sie arrogant ist.“", "internal"],
            ["„Sie grüßt nicht, weil sie ihre Brille vergessen hat.“", "external"],
            ["„Er hilft mir, weil er ein hilfsbereiter Mensch ist.“", "internal"],
            ["„Er hilft mir, weil die Lehrerin gerade zuschaut.“", "external"],
          ],
        },
        {
          id: "A4",
          art: "mc",
          titel: "Wer unterschied als Erster zwischen internaler und externaler Attribution?",
          optionen: ["Solomon Asch", "Fritz Heider", "Robert Rosenthal", "Albert Mehrabian"],
          richtig: 1,
        },
        {
          id: "A5",
          art: "offen",
          punkte: 3,
          titel: "Erkläre den fundamentalen Attributionsfehler und gib ein eigenes Beispiel.",
          muster:
            "Wir erklären das Verhalten **anderer** vorschnell mit ihrer **Persönlichkeit** (internal) und **unterschätzen die Situation** (external). Grund: Die Person sehen wir, die Umstände oft nicht, und das schnelle Urteil kostet wenig Denkarbeit. **Beispiel:** Ein Mitschüler kommt zu spät, ich denke „unzuverlässig“. Dass sein Bus ausgefallen ist, bedenke ich nicht.",
        },
        {
          id: "A6",
          art: "auswahl",
          titel: "Welcher Effekt steckt dahinter?",
          optionen: ["Primacy-Effekt", "Halo-Effekt", "Erwartungseffekt", "fundamentaler Attributionsfehler"],
          items: [
            ["Der neue Kollege war am ersten Tag unfreundlich. Seither kann er tun, was er will, man mag ihn nicht.", "Primacy-Effekt"],
            ["Eine Schülerin schreibt sehr schön. Die Lehrerin hält deshalb auch den Inhalt für besser.", "Halo-Effekt"],
            ["Der Trainer hält einen Spieler für ein Talent, fördert ihn mehr, und der Spieler wird tatsächlich besser.", "Erwartungseffekt"],
            ["„Die Kellnerin ist unfreundlich, die ist eben so.“ (Sie hat heute eine Doppelschicht.)", "fundamentaler Attributionsfehler"],
            ["Ein gut gekleideter Bewerber wird sofort auch für klug und fleißig gehalten.", "Halo-Effekt"],
            ["Bei einer Liste von Eigenschaften prägt das erste Wort das Gesamtbild am stärksten.", "Primacy-Effekt"],
          ],
        },
        {
          id: "A7",
          art: "luecken",
          titel: "Mehrabian: Worte und Auftreten widersprechen einander. Worauf vertrauen wir?",
          text: "Zu {0} % vertrauen wir dem Gesichtsausdruck, zu {1} % dem Tonfall und nur zu {2} % dem Inhalt der Worte.",
          luecken: [["55"], ["38"], ["7"]],
        },
        {
          id: "A8",
          art: "mc",
          titel: "Asch beschrieb zwei Personen mit denselben Eigenschaften in umgekehrter Reihenfolge. Wer wurde positiver beurteilt?",
          optionen: [
            "die Person, deren Liste mit einer negativen Eigenschaft begann",
            "die Person, deren Liste mit einer positiven Eigenschaft begann",
            "beide gleich, weil die Eigenschaften dieselben waren",
            "keine, die Versuchspersonen wollten nicht urteilen",
          ],
          richtig: 1,
        },
        {
          id: "A9",
          art: "mc",
          titel: "Rosenthal nannte Lehrkräften zufällig ausgewählte Kinder als „besonders begabt“. Was geschah?",
          optionen: [
            "Nichts, die Kinder blieben gleich gut.",
            "Die Kinder wurden schlechter, weil der Druck zu groß war.",
            "Die Kinder verbesserten sich wirklich stärker als die anderen.",
            "Die Lehrkräfte durchschauten den Versuch sofort.",
          ],
          richtig: 2,
        },
        {
          id: "A10",
          art: "offen",
          punkte: 3,
          titel: "Erkläre die selbsterfüllende Prophezeiung am Beispiel von Rosenthals Schulversuch. Wie heißt der Effekt zwischen Lehrkraft und Schüler?",
          muster:
            "Eine **Erwartung** verändert das eigene Verhalten so, dass sie am Ende **wirklich eintritt**. Bei Rosenthal glaubten die Lehrkräfte, bestimmte (zufällig gewählte) Kinder seien begabt. Sie waren zu ihnen **freundlicher**, lobten mehr und riefen sie öfter auf. Dadurch lernten diese Kinder tatsächlich mehr. Zwischen Lehrkraft und Schüler heißt das **Pygmalion-Effekt**.",
        },
        {
          id: "A11",
          art: "mehrfach",
          titel: "Was stimmt über Einstellungen? (Kreuze alle richtigen an.)",
          optionen: [
            "Eine Einstellung ist eine Bewertung von Menschen, Ereignissen oder Ideen.",
            "Wir orientieren uns dabei vor allem an Eltern, Lehrkräften und Freunden.",
            "Einstellungen sind angeboren.",
            "Einstellungen beeinflussen, wie wir andere wahrnehmen.",
            "Einstellungen haben nichts mit Kultur und Umfeld zu tun.",
          ],
          richtige: [0, 1, 3],
        },
      ],
    },
    {
      id: "B",
      titel: "B – Macht, Autorität und Gehorsam",
      fragen: [
        {
          id: "B1",
          art: "auswahl",
          titel: "Zu welchem Experiment gehört das?",
          optionen: ["Asch", "Milgram", "Stanford Prison", "Die Welle", "Robbers Cave"],
          items: [
            ["Längen von Linien vergleichen, während Eingeweihte falsch antworten", "Asch"],
            ["Ein „Lehrer“ soll einen „Schüler“ für Fehler mit Stromschlägen bestrafen", "Milgram"],
            ["Studenten werden per Zufall zu Wärtern oder Gefangenen", "Stanford Prison"],
            ["Ein Geschichtslehrer gründet mit seiner Klasse eine Bewegung mit Parole und Symbol", "Die Welle"],
            ["Zwei Bubengruppen in einem Ferienlager werden zu Rivalen", "Robbers Cave"],
            ["Untersucht wird Gehorsam gegenüber einer Autorität", "Milgram"],
            ["Untersucht wird Gruppendruck unter Gleichrangigen", "Asch"],
            ["Erst gemeinsame Aufgaben machen aus Feinden wieder Partner", "Robbers Cave"],
          ],
        },
        {
          id: "B2",
          art: "luecken",
          titel: "In welchem Jahr? (Jahreszahlen wie im Heft)",
          text: "Asch: {0} · Robbers Cave: {1} · Milgram: {2} · Die Welle: {3} · Stanford Prison: {4}",
          luecken: [["1951"], ["1954"], ["1961"], ["1967"], ["1971"]],
        },
        {
          id: "B3",
          art: "luecken",
          titel: "Asch-Experiment: die Ergebnisse",
          text: "Allein lag die Fehlerquote unter {0} %. Mit einer einstimmig falsch antwortenden Gruppe wurde das falsche Urteil in {1} % der Fälle übernommen.",
          luecken: [["1"], ["31,8", "31.8", "32"]],
        },
        {
          id: "B4",
          art: "rf",
          titel: "Asch-Experiment: richtig oder falsch?",
          items: [
            ["Den Versuchspersonen wurde gesagt, es gehe um einen Test der visuellen Wahrnehmung.", true],
            ["Die Aufgabe war so schwer, dass auch allein fast jeder Fehler machte.", false],
            ["Der Versuchsleiter drohte mit Strafen, wenn jemand anders antwortete als die Gruppe.", false],
            ["Wir passen uns eher an, wenn alle anderen in der Gruppe einer Meinung sind.", true],
            ["Hinter der Anpassung steht der Wunsch nach Anerkennung und die Angst vor Zurückweisung.", true],
          ],
        },
        {
          id: "B5",
          art: "luecken",
          titel: "Milgram-Experiment: die Zahlen",
          text: "Die Stromschläge begannen bei {0} Volt und reichten bis {1} Volt. Ab {2} Volt reagierte der „Schüler“ nicht mehr. {3} % der Versuchspersonen gingen bis zum Ende der Skala.",
          luecken: [["15"], ["450"], ["330"], ["63", "65"]],
        },
        {
          id: "B6",
          art: "mc",
          titel: "Wer war im Milgram-Experiment die eigentliche Versuchsperson?",
          optionen: ["der „Schüler“, der die Wortpaare lernen sollte", "der „Lehrer“, der die Stromschläge auslöste", "der Versuchsleiter im Kittel", "alle drei gleichermaßen"],
          richtig: 1,
        },
        {
          id: "B7",
          art: "mehrfach",
          titel: "Unter welchen Bedingungen war der Gehorsam bei Milgram besonders groß? (Kreuze alle richtigen an.)",
          optionen: [
            "Die Autoritätsperson war ganz in der Nähe.",
            "Hinter dem Versuch stand eine angesehene Institution.",
            "Das Opfer saß im selben Raum direkt neben der Versuchsperson.",
            "Das Opfer war weit weg und nicht zu sehen.",
            "Andere Teilnehmer weigerten sich vor den Augen der Versuchsperson.",
            "Es gab kein Vorbild, das den Gehorsam verweigerte.",
          ],
          richtige: [0, 1, 3, 5],
        },
        {
          id: "B8",
          art: "offen",
          punkte: 6,
          titel: "Beschreibe das Milgram-Experiment nach dem Raster: Zeit und Leiter · Teilnehmer und Rollen · Verlauf · Ergebnis und Erkenntnis.",
          muster:
            "**Zeit und Leiter:** 1961, Stanley Milgram (USA), Hintergrund: der Eichmann-Prozess („Ich habe nur Befehle ausgeführt“). **Teilnehmer und Rollen:** Die Versuchsperson ist der **„Lehrer“**; der „Schüler“ und der Versuchsleiter sind eingeweiht. Vorwand: Wie wirkt Bestrafung auf das Lernen? **Verlauf:** Für jeden Fehler gibt der „Lehrer“ einen stärkeren Stromschlag, von **15 bis 450 Volt**. Der „Schüler“ spielt Schmerzen, protestiert, ab **330 Volt** schweigt er. Zögert der „Lehrer“, sagt der Versuchsleiter ruhig, er müsse weitermachen. **Ergebnis:** **63 %** gehen bis 450 Volt. **Erkenntnis:** Ganz normale Menschen gehorchen einer Autorität auch gegen ihr Gewissen und schieben die Verantwortung auf sie („nur meine Pflicht getan“).",
        },
        {
          id: "B9",
          art: "luecken",
          titel: "Stanford-Prison-Experiment: Ergänze.",
          text: "Das Experiment leitete Philip {0} im Jahr 1971. {1} gesunde Studenten wurden nach dem {2} in Wärter und Gefangene eingeteilt. Geplant waren zwei Wochen, abgebrochen wurde nach {3} Tagen.",
          luecken: [["Zimbardo"], ["24"], wort("Zufallsprinzip", "Zufall", "Los", "Münzwurf"), ["6", "sechs"]],
        },
        {
          id: "B10",
          art: "mehrfach",
          titel: "Welche drei Faktoren gaben den Wärtern ihr Gefühl der Überlegenheit? (Kreuze alle richtigen an.)",
          optionen: ["Regeln", "höhere Intelligenz", "Gruppenidentität durch Uniformen", "bessere Bezahlung", "gehobener Status", "körperliche Stärke"],
          richtige: [0, 2, 4],
        },
        {
          id: "B11",
          art: "rf",
          titel: "Die Welle: richtig oder falsch?",
          items: [
            ["Die Klasse war vorher überzeugt, dass eine Diktatur heute nicht mehr möglich wäre.", true],
            ["Der Lehrer Ron Jones wollte zeigen, wie eine Diktatur entstehen kann.", true],
            ["Die Gruppe bekam Uniformen, Sonnenbrillen und Schlagstöcke.", false],
            ["Schon nach wenigen Tagen wurden Außenstehende ausgegrenzt.", true],
            ["Das Experiment lief wie geplant zwei Wochen lang.", false],
            ["Am meisten erschreckte den Lehrer, dass er selbst das Gefühl der Macht genossen hatte.", true],
          ],
        },
        {
          id: "B12",
          art: "auswahl",
          titel: "Robbers Cave: In welche Phase gehört das?",
          optionen: ["1 · Gruppen bilden", "2 · Reibung und Konflikt", "3 · Konflikt lösen"],
          items: [
            ["Jede Gruppe gibt sich einen Namen und eigene Regeln.", "1 · Gruppen bilden"],
            ["Wettkämpfe mit Preisen nur für die Sieger", "2 · Reibung und Konflikt"],
            ["Beschimpfungen und Überfälle auf die Hütte der anderen", "2 · Reibung und Konflikt"],
            ["Die Wasserversorgung fällt aus, alle müssen gemeinsam suchen.", "3 · Konflikt lösen"],
            ["Die Gruppen wissen noch nichts voneinander.", "1 · Gruppen bilden"],
            ["Ein Lastwagen bleibt stecken, nur alle zusammen können ihn ziehen.", "3 · Konflikt lösen"],
          ],
        },
        {
          id: "B13",
          art: "offen",
          punkte: 4,
          titel: "Welche Erkenntnisse liefert das Robbers-Cave-Experiment? Nenne die Theorie dahinter.",
          muster:
            "**Realistic Conflict Theory** (Theorie des realistischen Gruppenkonflikts): Feindseligkeit entsteht durch **Konkurrenz um knappe Ressourcen** (Preise, Sieg). Dafür braucht es **keine Unterschiede** in Herkunft, Religion oder Aussehen, die Buben waren einander sehr ähnlich. **Bloßer Kontakt** (gemeinsam essen, Film schauen) löst den Konflikt nicht. Erst **gemeinsame Ziele**, die nur zusammen erreichbar sind, bauen die Feindschaft ab.",
        },
        {
          id: "B14",
          art: "offen",
          punkte: 4,
          titel: "Vergleiche das Milgram- und das Stanford-Prison-Experiment: eine Gemeinsamkeit und zwei Unterschiede.",
          muster:
            "**Gemeinsam:** Psychisch gesunde, ganz normale Menschen fügen anderen Leid zu. Nicht der Charakter, sondern die **Situation** entscheidet. Beide sind ethisch umstritten. **Unterschiede:** Bei Milgram geht es um **Gehorsam** gegenüber einer Autorität, die Befehle gibt; in Stanford um **Rollen** und Macht (Regeln, Uniform, Status), ohne dass jemand Grausamkeit befiehlt. Milgram: einzelne Versuchsperson, kurze Sitzung, 1961. Stanford: Gruppe von 24 Studenten, mehrere Tage, 1971, nach 6 Tagen abgebrochen.",
        },
        {
          id: "B15",
          art: "auswahl",
          titel: "Ordne die Begriffe zu.",
          optionen: ["Konformität", "Deindividuation", "Depersonalisierung", "Empowerment", "Fake News", "Social Bots"],
          items: [
            ["sich an die Gruppe und ihre Normen anpassen", "Konformität"],
            ["In der Masse fühlt sich der Einzelne nicht mehr verantwortlich.", "Deindividuation"],
            ["Das Opfer ist weit weg, man sieht es nicht als Person.", "Depersonalisierung"],
            ["Menschen stärken, damit sie selbst bestimmen können", "Empowerment"],
            ["absichtlich verbreitete Falschmeldungen", "Fake News"],
            ["Programme, die in sozialen Medien echte Nutzer vortäuschen", "Social Bots"],
          ],
        },
        {
          id: "B16",
          art: "mc",
          titel: "Hannah Arendt sprach von der „Banalität des Bösen“. Was ist gemeint?",
          optionen: [
            "Das Böse ist harmlos und nicht der Rede wert.",
            "Großes Unrecht wird oft von unauffälligen Menschen begangen, die gehorchen, ohne nachzudenken.",
            "Nur außergewöhnlich grausame Menschen begehen Verbrechen.",
            "Das Böse steckt in den Genen.",
          ],
          richtig: 1,
        },
        {
          id: "B17",
          art: "mc",
          titel: "Wie verbreitet sich laut Le Bon eine Idee in der Masse?",
          optionen: ["durch gute Beweise", "durch ständige Wiederholung und gegenseitige Ansteckung", "durch stilles Nachdenken jedes Einzelnen", "gar nicht, die Masse hat keine Ideen"],
          richtig: 1,
        },
        {
          id: "B18",
          art: "offen",
          punkte: 3,
          titel: "Jemand sagt über Stanford: „Die Wärter waren eben böse Menschen.“ Welcher Denkfehler aus Teil A steckt darin? Begründe mit dem Experiment.",
          muster:
            "Das ist der **fundamentale Attributionsfehler**: Das Verhalten wird mit dem **Charakter** erklärt, die **Situation** wird unterschätzt. Dagegen spricht: Die Studenten waren psychisch gesund und wurden **per Zufall** eingeteilt. Erst die Rolle mit Regeln, Uniform und Status machte aus ihnen grausame Wärter.",
        },
      ],
    },
    {
      id: "C",
      titel: "C – Kommunikation und Interaktion: Grundlagen",
      fragen: [
        {
          id: "C1",
          art: "rf",
          titel: "Richtig oder falsch?",
          items: [
            ["Kommunikation ist der Austausch von Informationen, mit und ohne Worte.", true],
            ["Mimik, Gestik und Körperhaltung gehören zur verbalen Kommunikation.", false],
            ["Passen Worte und Körpersprache zusammen, ist die Kommunikation kongruent.", true],
            ["Bei einer Interaktion beeinflussen die Beteiligten einander wechselseitig.", true],
            ["Ein Monolog ist eine Interaktion.", false],
            ["In einem Gespräch ist jeder zugleich Sender und Empfänger.", true],
          ],
        },
        {
          id: "C2",
          art: "auswahl",
          titel: "Fördert oder hemmt das ein Gespräch?",
          optionen: ["fördert", "hemmt"],
          items: [
            ["aufmerksam zuhören", "fördert"],
            ["„An deiner Stelle würde ich einfach …“", "hemmt"],
            ["„Du meinst also, dass …“", "fördert"],
            ["„Das ist doch halb so wild.“", "hemmt"],
            ["nachfragen, wie etwas gemeint war", "fördert"],
            ["„Selber schuld, hättest du früher angefangen!“", "hemmt"],
            ["ansprechen, wie sich der andere gerade fühlt", "fördert"],
            ["sofort von den eigenen Erlebnissen erzählen", "hemmt"],
          ],
        },
        {
          id: "C3",
          art: "luecken",
          titel: "Das Sender-Empfänger-Modell: Ergänze.",
          text: "Der Sender {0} seine Absicht in Zeichen, der Empfänger {1} sie wieder. An der {2} (Rückkopplung) erkennt der Sender, ob er verstanden wurde.",
          luecken: [wort("kodiert", "codiert", "verschlüsselt", "enkodiert"), wort("dekodiert", "decodiert", "entschlüsselt"), wort("Reaktion", "Antwort", "Rückmeldung", "Feedback")],
        },
        {
          id: "C4",
          art: "offen",
          punkte: 3,
          titel: "Was ist der Unterschied zwischen Kommunikation und Interaktion? Gib ein Beispiel für Kommunikation ohne Interaktion.",
          muster:
            "**Kommunikation** = Austausch von Informationen (verbal und nonverbal). **Interaktion** = die Beteiligten **beeinflussen einander wechselseitig**, einer reagiert auf den anderen. **Ohne Interaktion:** ein **Monolog**, etwa eine Rede oder eine Durchsage, bei der das Publikum den Sprecher nicht beeinflusst.",
        },
        {
          id: "C5",
          art: "mc",
          titel: "Was zeigt Watzlawicks Geschichte vom Mann, der sich einen Hammer ausborgen will?",
          optionen: [
            "Nachbarn sollte man besser nichts fragen.",
            "Wir reagieren oft auf das, was wir uns über andere ausmalen, und nicht auf das, was wirklich geschehen ist.",
            "Wer laut wird, bekommt, was er will.",
            "Werkzeug sollte man immer selbst kaufen.",
          ],
          richtig: 1,
        },
        {
          id: "C6",
          art: "auswahl",
          titel: "Kommunikationsstile nach Schulz von Thun (nur Überblick): Welcher Stil passt?",
          optionen: ["bedürftig-abhängig", "helfend", "aggressiv-entwertend", "sich distanzierend", "mitteilungsfreudig-dramatisierend"],
          items: [
            ["„Ohne dich schaffe ich das nie!“", "bedürftig-abhängig"],
            ["„Lass nur, ich mach das schon für dich.“", "helfend"],
            ["„Von dir war ja nichts anderes zu erwarten.“", "aggressiv-entwertend"],
            ["sachlich, förmlich, hält andere auf Abstand", "sich distanzierend"],
            ["erzählt laut und ausführlich, will im Mittelpunkt stehen", "mitteilungsfreudig-dramatisierend"],
          ],
        },
        {
          id: "C7",
          art: "auswahl",
          titel: "Themenzentrierte Interaktion (Ruth Cohn): Was bedeutet was?",
          optionen: ["Ich", "Wir", "Es", "Globe"],
          items: [
            ["die einzelne Person mit ihren Bedürfnissen", "Ich"],
            ["die Gruppe und ihr Miteinander", "Wir"],
            ["das Thema, die gemeinsame Aufgabe", "Es"],
            ["das Umfeld: Ort, Zeit, Rahmenbedingungen", "Globe"],
          ],
        },
      ],
    },
    {
      id: "D",
      titel: "D – Watzlawick: die fünf Axiome (Schwerpunkt)",
      fragen: [
        {
          id: "D1",
          art: "luecken",
          titel: "Die fünf Axiome: Ergänze die Schlüsselwörter.",
          text: "1. Man kann nicht {0} kommunizieren. · 2. Jede Kommunikation hat zwei Aspekte: Der {1}aspekt informiert sachlich, der {2}aspekt zeigt, wie es gemeint ist. · 3. Jeder setzt einen subjektiven Anfangspunkt. Das nennt Watzlawick {3}. · 4. Kommunikation mit Worten ist {4}, Kommunikation mit Körpersprache und Tonfall ist {5}. · 5. Unter Gleichrangigen verläuft Kommunikation {6}, bei ungleicher Rangordnung {7}.",
          luecken: [
            ["nicht"],
            ["Inhalts", "Inhalt", "Sach"],
            ["Beziehungs", "Beziehung"],
            ["Interpunktion"],
            ["digital"],
            ["analog"],
            ["symmetrisch"],
            wort("komplementär"),
          ],
        },
        {
          id: "D2",
          art: "mc",
          titel: "Was ist ein Axiom?",
          optionen: [
            "ein Versuch mit eingeweihten Mitspielern",
            "ein Grundsatz, der als gültig angenommen wird und keinen Beweis braucht",
            "eine Seite einer Nachricht",
            "eine Regel, die nur für schriftliche Kommunikation gilt",
          ],
          richtig: 1,
        },
        {
          id: "D3",
          art: "auswahl",
          titel: "Welches Axiom erklärt die Situation am besten?",
          optionen: AXIOME,
          items: [
            ["Im Lift schauen alle stumm auf die Anzeige. Trotzdem teilt jeder etwas mit: „Ich will nicht reden.“", "1. Axiom"],
            ["„Schön, dass du auch schon da bist“, sagt die Chefin spitz. Die Worte sind nett, gemeint ist ein Vorwurf.", "2. Axiom"],
            ["„Ich schreie nur, weil du nie zuhörst!“ – „Ich höre nicht zu, weil du immer schreist!“", "3. Axiom"],
            ["Er sagt „Ich freu mich“, verschränkt die Arme und schaut weg.", "4. Axiom"],
            ["Die Ärztin erklärt, der Patient hört zu und befolgt die Anweisungen.", "5. Axiom"],
            ["Du schickst eine Nachricht, sie wird gelesen, aber es kommt keine Antwort. Auch das sagt dir etwas.", "1. Axiom"],
            ["Zwei Geschwister streiten, wer „angefangen“ hat.", "3. Axiom"],
            ["Zwei Freundinnen wollen einander ständig übertrumpfen: „Und ich erst!“", "5. Axiom"],
          ],
        },
        {
          id: "D4",
          art: "auswahl",
          titel: "Digital oder analog (nach Watzlawick)?",
          optionen: ["digital", "analog"],
          items: [
            ["ein gesprochener Satz", "digital"],
            ["ein Schulterzucken", "analog"],
            ["der Tonfall der Stimme", "analog"],
            ["ein Zeitungsartikel", "digital"],
            ["eine Umarmung", "analog"],
            ["Sie vermittelt vor allem die Beziehung.", "analog"],
            ["Sie ist eindeutiger und eignet sich für Sachinhalte.", "digital"],
          ],
        },
        {
          id: "D5",
          art: "auswahl",
          titel: "Symmetrisch oder komplementär?",
          optionen: ["symmetrisch", "komplementär"],
          items: [
            ["Zwei Klassenkolleginnen besprechen ihr Referat.", "symmetrisch"],
            ["Die Trainerin gibt Anweisungen, das Team führt sie aus.", "komplementär"],
            ["Eine Mutter tröstet ihr kleines Kind.", "komplementär"],
            ["Zwei Kollegen gleichen Ranges diskutieren auf Augenhöhe.", "symmetrisch"],
            ["Der Richter befragt die Zeugin.", "komplementär"],
            ["Die Partner ergänzen einander, einer führt, der andere folgt.", "komplementär"],
          ],
        },
        {
          id: "D6",
          art: "rf",
          titel: "Richtig oder falsch?",
          items: [
            ["Wer schweigt und wegschaut, kommuniziert nicht.", false],
            ["Der Beziehungsaspekt bestimmt, wie der Inhalt zu verstehen ist.", true],
            ["„Digital“ bedeutet bei Watzlawick: Kommunikation über Handy oder Computer.", false],
            ["Bei der Interpunktion sieht jeder das eigene Verhalten nur als Reaktion auf den anderen.", true],
            ["Komplementär heißt, dass beide Partner gleich viel zu sagen haben.", false],
            ["Stimmen digitale und analoge Botschaft nicht überein, ist die Kommunikation gestört.", true],
          ],
        },
        {
          id: "D7",
          art: "mc",
          titel: "Wie verläuft ein Streit laut dem 3. Axiom in Wirklichkeit?",
          optionen: [
            "geradlinig: Einer hat angefangen, der andere reagiert nur.",
            "kreisförmig: Jedes Verhalten ist zugleich Ursache und Wirkung.",
            "zufällig: Niemand kann etwas dafür.",
            "von oben nach unten: Der Ranghöhere beginnt immer.",
          ],
          richtig: 1,
        },
        {
          id: "D8",
          art: "offen",
          punkte: 10,
          titel: "Nenne die fünf Axiome von Paul Watzlawick und erkläre jedes mit einem Beispiel. (je Axiom 2 Punkte)",
          muster:
            "**1. Man kann nicht nicht kommunizieren.** Jedes Verhalten hat Mitteilungscharakter, auch Schweigen. Beispiel: Wer im Wartezimmer auf den Boden starrt, sagt „Lasst mich in Ruhe“. **2. Jede Kommunikation hat einen Inhalts- und einen Beziehungsaspekt.** Der Inhalt ist das Was, die Beziehung das Wie; sie bestimmt, wie der Inhalt gemeint ist. Beispiel: „Toll gemacht“, spöttisch gesagt. **3. Interpunktion:** Jeder setzt einen subjektiven Anfangspunkt und sieht sein Verhalten als Reaktion; in Wahrheit ist es ein Kreis. Beispiel: „Ich nörgle, weil du dich zurückziehst“ – „Ich ziehe mich zurück, weil du nörgelst“. **4. Kommunikation ist digital und analog.** Digital = Worte (eindeutig, Inhalt), analog = Körpersprache und Tonfall (Beziehung). Beispiel: „Mir geht’s gut“ mit Tränen in den Augen. **5. Kommunikation verläuft symmetrisch oder komplementär.** Symmetrisch = gleichrangig (zwei Freundinnen), komplementär = ungleiche Rangordnung, die Partner ergänzen einander (Lehrerin und Schüler).",
        },
        {
          id: "D9",
          art: "offen",
          punkte: 3,
          titel: "Eine Lehrerin sagt: „Ich bin streng, weil die Klasse laut ist.“ Die Klasse sagt: „Wir sind laut, weil sie so streng ist.“ Erkläre mit Watzlawick, was hier passiert, und nenne einen Ausweg.",
          muster:
            "Das ist **Interpunktion** (3. Axiom): Beide Seiten setzen den **Anfang des Streits beim anderen** und sehen das eigene Verhalten nur als Reaktion. In Wirklichkeit verstärken sie einander im **Kreis** (Teufelskreis). **Ausweg:** nicht den Schuldigen suchen, sondern **über den Kreislauf reden** (Metakommunikation) und an einer Stelle das eigene Verhalten ändern.",
        },
        {
          id: "D10",
          art: "offen",
          punkte: 4,
          titel: "Lena kommt heim, wirft die Tasche in die Ecke und sagt: „Alles bestens.“ Die Mutter: „Wie redest du denn mit mir?“ Lena: „Du nervst ständig, darum erzähl ich nichts mehr.“ Mutter: „Ich frage nur, weil du nie etwas erzählst!“ Welche Axiome erkennst du? Begründe an mindestens drei Stellen.",
          muster:
            "**4. Axiom:** Die Worte („Alles bestens“, digital) widersprechen der Körpersprache (Tasche werfen, analog). **1. Axiom:** Schon das Werfen der Tasche teilt etwas mit, bevor Lena spricht. **2. Axiom:** Die Mutter reagiert nicht auf den Inhalt, sondern auf die Beziehungsebene („Wie redest du mit mir?“). **3. Axiom:** Beide setzen den Anfang beim anderen (nerven ↔ nichts erzählen), ein Kreis. **5. Axiom:** Mutter und Tochter stehen komplementär zueinander, Lena wehrt sich dagegen.",
        },
      ],
    },
    {
      id: "E",
      titel: "E – Schulz von Thun: vier Seiten, vier Ohren (Schwerpunkt)",
      fragen: [
        {
          id: "E1",
          art: "auswahl",
          titel: "Die vier Seiten einer Nachricht: Was sagt welche Seite?",
          optionen: SEITEN,
          items: [
            ["Worüber ich informiere", "Sachinhalt"],
            ["Was ich von mir selbst zeige", "Selbstoffenbarung"],
            ["Was ich von dir halte und wie wir zueinander stehen", "Beziehung"],
            ["Wozu ich dich bringen möchte", "Appell"],
          ],
        },
        {
          id: "E2",
          art: "auswahl",
          titel: "Die vier Ohren: Welches Ohr stellt diese Frage?",
          optionen: OHREN,
          items: [
            ["Was sind die Fakten? Wie ist die Sache zu verstehen?", "Sach-Ohr"],
            ["Was ist mit ihm los? Was geht in ihm vor?", "Selbstoffenbarungs-Ohr"],
            ["Wie redet der mit mir? Für wen hält er mich?", "Beziehungs-Ohr"],
            ["Was soll ich jetzt tun, denken oder fühlen?", "Appell-Ohr"],
          ],
        },
        {
          id: "E3",
          art: "auswahl",
          titel: "Der Beifahrer sagt zur Fahrerin: „Du, da vorne ist grün!“ Ordne die vier Botschaften zu.",
          optionen: SEITEN,
          items: [
            ["Die Ampel zeigt Grün.", "Sachinhalt"],
            ["Ich habe es eilig.", "Selbstoffenbarung"],
            ["Du brauchst meine Hilfe beim Fahren.", "Beziehung"],
            ["Fahr los!", "Appell"],
          ],
        },
        {
          id: "E4",
          art: "auswahl",
          titel: "Am Abend sagt der Vater zum Sohn: „Der Kühlschrank ist leer.“ Ordne zu.",
          optionen: SEITEN,
          items: [
            ["Geh bitte noch einkaufen!", "Appell"],
            ["Ich habe Hunger und bin müde.", "Selbstoffenbarung"],
            ["Es sind keine Lebensmittel mehr da.", "Sachinhalt"],
            ["Auf dich kann man sich beim Einkaufen nicht verlassen.", "Beziehung"],
          ],
        },
        {
          id: "E5",
          art: "auswahl",
          titel: "Die Mutter sagt: „Dein Zimmer schaut ja aus!“ Mit welchem Ohr hat das Kind gehört?",
          optionen: OHREN,
          items: [
            ["„Ja, es liegt viel Gewand am Boden.“", "Sach-Ohr"],
            ["„Immer hast du etwas an mir auszusetzen!“", "Beziehungs-Ohr"],
            ["„Ich räume gleich auf.“", "Appell-Ohr"],
            ["„Dich stresst die Unordnung gerade sehr, oder?“", "Selbstoffenbarungs-Ohr"],
          ],
        },
        {
          id: "E6",
          art: "auswahl",
          titel: "Ein Mitschüler sagt in der Gruppenarbeit: „Wir haben nur noch zehn Minuten.“ Welche Seite?",
          optionen: SEITEN,
          items: [
            ["Ich werde langsam nervös.", "Selbstoffenbarung"],
            ["Die Zeit ist fast um.", "Sachinhalt"],
            ["Ihr trödelt, ohne mich würde nichts weitergehen.", "Beziehung"],
            ["Beeilt euch!", "Appell"],
          ],
        },
        {
          id: "E7",
          art: "rf",
          titel: "Richtig oder falsch?",
          items: [
            ["Jede Nachricht enthält alle vier Seiten gleichzeitig.", true],
            ["Der Sender bestimmt, mit welchem Ohr der Empfänger hört.", false],
            ["Ein Missverständnis entsteht, wenn der Empfänger auf eine Seite reagiert, die der Sender nicht betonen wollte.", true],
            ["Das Vier-Ohren-Modell stammt von Paul Watzlawick.", false],
            ["Wer fast nur mit dem Beziehungs-Ohr hört, fühlt sich schnell angegriffen.", true],
            ["Die Selbstoffenbarung lässt sich gut mit „Ich …“ formulieren.", true],
          ],
        },
        {
          id: "E8",
          art: "luecken",
          titel: "Ergänze.",
          text: "Eine Nachricht hat {0} Seiten. Der Sender sendet auf allen Seiten, der Empfänger hört mit vier {1}. Auf welche Seite reagiert wird, entscheidet der {2}. Das Gespräch über das Gespräch heißt {3}. Schulz von Thuns Maßstab für gute Kommunikation: Klarheit und {4}.",
          luecken: [["vier", "4"], ["Ohren"], wort("Empfänger"), ["Metakommunikation"], ["Stimmigkeit"]],
        },
        {
          id: "E9",
          art: "mc",
          titel: "Auf welches Axiom von Watzlawick baut das Modell von Schulz von Thun auf?",
          optionen: ["auf das 1. Axiom (nicht nicht kommunizieren)", "auf das 2. Axiom (Inhalts- und Beziehungsaspekt)", "auf das 3. Axiom (Interpunktion)", "auf das 5. Axiom (symmetrisch oder komplementär)"],
          richtig: 1,
        },
        {
          id: "E10",
          art: "mc",
          titel: "Wie hängen „vier Seiten“ und „vier Ohren“ zusammen?",
          optionen: [
            "Es sind zwei verschiedene Modelle von zwei Forschern.",
            "Die Seiten gelten für geschriebene, die Ohren für gesprochene Sprache.",
            "Es ist ein Modell aus zwei Blickwinkeln: Die Seiten beschreiben den Sender, die Ohren den Empfänger.",
            "Die Ohren sind eine ältere Fassung, die Seiten haben sie ersetzt.",
          ],
          richtig: 2,
        },
        {
          id: "E11",
          art: "offen",
          punkte: 8,
          titel: "Zerlege beide Sätze in die vier Seiten. (a) Die Mutter am Morgen zum Kind: „Es ist schon halb acht.“ (b) Der Nachbar an der Tür: „Die Musik ist ganz schön laut.“",
          muster:
            "**(a)** Sachinhalt: Es ist 7:30 Uhr. Selbstoffenbarung: Ich mache mir Sorgen, dass du zu spät kommst. Beziehung: Du brauchst mich, damit du rechtzeitig fertig wirst. Appell: Beeil dich! **(b)** Sachinhalt: Die Musik ist laut zu hören. Selbstoffenbarung: Ich fühle mich gestört, ich möchte meine Ruhe. Beziehung: Du nimmst keine Rücksicht auf mich. Appell: Dreh leiser! (Je Seite 1 Punkt. Andere Formulierungen zählen, wenn die Seite stimmt: Sache = nur die Tatsache, Selbstoffenbarung = „Ich …“, Beziehung = „Du …“ oder „Wir …“, Appell = Aufforderung.)",
        },
        {
          id: "E12",
          art: "offen",
          punkte: 6,
          titel: "Erkläre das Modell von Schulz von Thun: die vier Seiten, die vier Ohren und wie daraus Missverständnisse entstehen.",
          muster:
            "Jede Nachricht hat **vier Seiten**: **Sachinhalt** (worüber ich informiere), **Selbstoffenbarung** (was ich von mir zeige), **Beziehung** (was ich von dir halte, wie wir zueinander stehen), **Appell** (wozu ich dich bringen möchte). Der Empfänger hört mit **vier Ohren**: Sach-Ohr, Selbstoffenbarungs-Ohr, Beziehungs-Ohr, Appell-Ohr. Er **wählt selbst**, auf welche Seite er reagiert. **Missverständnis:** Der Sender meint vor allem eine Seite (etwa die Sache), der Empfänger hört vor allem eine andere (etwa die Beziehung) und fühlt sich angegriffen. Beispiel: „Was ist das Grüne in der Sauce?“ – „Wenn es dir nicht schmeckt, koch doch selbst!“ Das Modell erweitert Watzlawicks **2. Axiom** (Inhalt und Beziehung) auf vier Seiten.",
        },
        {
          id: "E13",
          art: "offen",
          punkte: 3,
          titel: "Was ist Metakommunikation, wozu dient sie, und was braucht man dafür? Gib einen Beispielsatz.",
          muster:
            "**Metakommunikation** = Kommunikation **über die Kommunikation**: Man spricht darüber, wie man miteinander redet und wie etwas angekommen ist. Sie dient dazu, **Störungen und Missverständnisse zu klären**. Man braucht dafür **Mut zur Selbstoffenbarung**. Beispiel: „Ich habe das Gefühl, wir reden gerade aneinander vorbei. Wie hast du meinen Satz verstanden?“",
        },
      ],
    },
  ],
};
