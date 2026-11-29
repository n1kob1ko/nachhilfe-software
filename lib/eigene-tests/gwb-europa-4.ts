/**
 * „GWB-Test Europa“ zum Lernen (niko 2026-11-29: „Das ist der Geo Test. Mach daraus die Fragen online fürs lernen“ und
 * „Also mach so multiple Choice“). Vorlage: Leonies GWB-Test vom 23.11.2026, Klasse 4B (Grenzen Europas, Grenze Europa–
 * Asien, EU, Charta der Grundrechte, Klimazonen, Fjorde, Gebirge, Klimadiagramm, Staaten und Hauptstädte). Jede Aufgabe
 * des Blatts ist hier eine oder mehrere Fragen zum Ankreuzen; nichts ist offen, damit die App alles selbst bewertet.
 *
 * Fakten: Die Meerenge zwischen Spanien und Marokko ist die Straße von Gibraltar (die Aussage auf dem Blatt ist falsch);
 * die EU-Gründer sind die sechs Staaten der Römischen Verträge 1957; Österreich ist seit 1. 1. 1995 dabei; die Charta
 * hat sechs Titel (Würde des Menschen, Freiheiten, Gleichheit, Solidarität, Bürgerrechte, Justizielle Rechte).
 * Klimadiagramm: gerundete Mittelwerte für Berlin, gezeichnet von scripts/gwb-klimadiagramm.mjs.
 */
import type { EigenerTest } from "../eigene-tests";

export const GWB_EUROPA_4: EigenerTest = {
  key: "gwb-europa-4",
  titel: "GWB-Test Europa zum Üben",
  untertitel: "Grenzen · EU · Klima · Gebirge · Klimadiagramm · Hauptstädte",
  fach: "Geografie",
  sprache: "de",
  minuten: 20,
  bild: { src: "/spiele/tests/gwb-europa-4/klimadiagramm.svg", alt: "Klimadiagramm von Berlin mit den Buchstaben A bis F", breite: 760, hoehe: 560 },
  teile: [
    {
      id: "A",
      titel: "Teil A – Grenzen Europas",
      fragen: [
        {
          id: "A1",
          art: "rf",
          titel: "Richtig oder falsch?",
          items: [
            ["Die Meerenge zwischen Spanien und Marokko heißt Bosporus.", false],
            ["Die Meerenge zwischen Spanien und Marokko heißt Straße von Gibraltar.", true],
            ["Die westliche Grenze Europas bildet der Pazifische Ozean.", false],
            ["Die westliche Grenze Europas bildet der Atlantische Ozean.", true],
            ["Staaten wie Russland oder die Türkei werden von der Grenze zwischen Europa und Asien „durchschnitten“.", true],
            ["Der Großteil Europas liegt in der Ostwindzone.", false],
          ],
        },
        {
          id: "A2",
          art: "mc",
          titel: "Wie heißt die Meerenge zwischen Spanien und Marokko?",
          optionen: ["Bosporus", "Dardanellen", "Straße von Gibraltar", "Ärmelkanal"],
          richtig: 2,
        },
        {
          id: "A3",
          art: "mc",
          titel: "Welcher Ozean bildet die westliche Grenze Europas?",
          optionen: ["Atlantischer Ozean", "Pazifischer Ozean", "Indischer Ozean", "Arktischer Ozean"],
          richtig: 0,
        },
        {
          id: "A4",
          art: "mc",
          titel: "Welche Windzone beherrscht den Großteil Europas?",
          optionen: ["Ostwindzone", "Passatzone", "Westwindzone", "Monsunzone"],
          richtig: 2,
        },
        {
          id: "A5",
          art: "mc",
          titel: "Welche beiden Staaten liegen teils in Europa und teils in Asien?",
          optionen: ["Polen und Ukraine", "Russland und Türkei", "Norwegen und Finnland", "Spanien und Portugal"],
          richtig: 1,
        },
      ],
    },
    {
      id: "B",
      titel: "Teil B – Die Grenze zwischen Europa und Asien",
      fragen: [
        {
          id: "B1",
          art: "mc",
          titel: "Welches Gebirge bildet im Norden die Grenze zwischen Europa und Asien?",
          optionen: ["Kaukasus", "Karpaten", "Skandinavisches Gebirge", "Uralgebirge"],
          richtig: 3,
        },
        {
          id: "B2",
          art: "mc",
          titel: "Nach dem Kaukasus (oder dem Fluss Manytsch) geht die Grenze durch welches Meer?",
          optionen: ["Schwarzes Meer", "Ostsee", "Rotes Meer", "Nordsee"],
          richtig: 0,
        },
        {
          id: "B3",
          art: "mc",
          titel: "Welches Meer liegt zwischen dem Bosporus und dem Ägäischen Meer?",
          optionen: ["Adriatisches Meer", "Kaspisches Meer", "Marmarameer", "Tyrrhenisches Meer"],
          richtig: 2,
        },
        {
          id: "B4",
          art: "mc",
          titel: "Welche Reihenfolge stimmt? Die Grenze von Norden nach Süden:",
          optionen: [
            "Uralfluss – Uralgebirge – Schwarzes Meer – Kaukasus – Kaspisches Meer – Bosporus",
            "Uralgebirge – Uralfluss – Kaspisches Meer – Kaukasus – Schwarzes Meer – Bosporus – Marmarameer – Ägäisches Meer",
            "Uralgebirge – Kaukasus – Uralfluss – Marmarameer – Schwarzes Meer – Ägäisches Meer",
            "Kaukasus – Uralgebirge – Kaspisches Meer – Bosporus – Schwarzes Meer – Ägäisches Meer",
          ],
          richtig: 1,
        },
        {
          id: "B5",
          art: "mc",
          titel: "Welche Meerenge trennt in Istanbul den europäischen vom asiatischen Teil?",
          optionen: ["Straße von Gibraltar", "Bosporus", "Straße von Messina", "Ärmelkanal"],
          richtig: 1,
        },
      ],
    },
    {
      id: "C",
      titel: "Teil C – Die Europäische Union",
      fragen: [
        {
          id: "C1",
          art: "mehrfach",
          titel: "Welche Staaten haben die EU gegründet? Es sind sechs – kreuze alle an.",
          optionen: ["Deutschland", "Österreich", "Frankreich", "Belgien", "Spanien", "Italien", "Großbritannien", "Niederlande", "Schweden", "Luxemburg"],
          richtige: [0, 2, 3, 5, 7, 9],
        },
        {
          id: "C2",
          art: "mc",
          titel: "Welcher Staat war KEIN Gründungsmitglied der EU?",
          optionen: ["Luxemburg", "Italien", "Österreich", "Belgien"],
          richtig: 2,
        },
        {
          id: "C3",
          art: "mc",
          titel: "In welchem Jahr ist Österreich der EU beigetreten?",
          optionen: ["1955", "1989", "2002", "1995"],
          richtig: 3,
        },
        {
          id: "C4",
          art: "mehrfach",
          titel: "Was sind Bereiche der Charta der Grundrechte der EU? Kreuze die vier richtigen an.",
          optionen: ["Würde des Menschen", "Wirtschaftswachstum", "Solidarität", "Gleichheit", "Landesverteidigung", "Freiheiten"],
          richtige: [0, 2, 3, 5],
        },
      ],
    },
    {
      id: "D",
      titel: "Teil D – Klima und Landschaft",
      fragen: [
        {
          id: "D1",
          art: "mc",
          titel: "Welche drei Klimazonen gibt es in Europa?",
          optionen: ["Tropen, Subtropen, gemäßigte Zone", "Polare Zone, gemäßigte Zone, Subtropen", "Polare Zone, Tropen, Wüstenzone", "Gemäßigte Zone, Tropen, Äquatorzone"],
          richtig: 1,
        },
        {
          id: "D2",
          art: "mc",
          titel: "In welcher Klimazone liegt Österreich?",
          optionen: ["Gemäßigte Zone", "Subtropen", "Polare Zone", "Tropen"],
          richtig: 0,
        },
        {
          id: "D3",
          art: "mc",
          titel: "Wo in Europa liegen die Subtropen?",
          optionen: ["In Skandinavien", "Rund um die Nordsee", "Rund um das Mittelmeer", "Am Ural"],
          richtig: 2,
        },
        {
          id: "D4",
          art: "mc",
          titel: "Was ist ein Fjord?",
          optionen: [
            "Ein Flusstal, das ein Fluss in den Fels gegraben hat",
            "Eine flache Lagune hinter einer Sandbank",
            "Ein mit Wasser gefüllter Krater eines Vulkans",
            "Ein Trogtal, das Gletscher ausgeschürft haben und das dann vom Meer überflutet wurde",
          ],
          richtig: 3,
        },
        {
          id: "D5",
          art: "mc",
          titel: "In welchem Land findet man die schönsten und bekanntesten Fjorde?",
          optionen: ["Italien", "Norwegen", "Spanien", "Ungarn"],
          richtig: 1,
        },
        {
          id: "D6",
          art: "mehrfach",
          titel: "Welche sind Gebirge in Europa? Kreuze die fünf richtigen an.",
          optionen: ["Alpen", "Anden", "Dinarisches Gebirge", "Himalaya", "Skandinavisches Gebirge", "Balkangebirge", "Rocky Mountains", "Pyrenäen"],
          richtige: [0, 2, 4, 5, 7],
        },
        {
          id: "D7",
          art: "mc",
          titel: "Welches Gebirge liegt entlang der Adriaküste, von Slowenien und Kroatien bis Albanien?",
          optionen: ["Dinarisches Gebirge", "Pyrenäen", "Skandinavisches Gebirge", "Uralgebirge"],
          richtig: 0,
        },
        {
          id: "D8",
          art: "mc",
          titel: "Welches Gebirge liegt in Norwegen und Schweden?",
          optionen: ["Karpaten", "Balkangebirge", "Skandinavisches Gebirge", "Alpen"],
          richtig: 2,
        },
      ],
    },
    {
      id: "E",
      titel: "Teil E – Das Klimadiagramm",
      fragen: [
        {
          id: "E1",
          art: "auswahl",
          bild: true,
          titel: "Schau dir das Klimadiagramm an. Was zeigen die Buchstaben A bis F?",
          optionen: [
            "Jahresniederschlagssumme",
            "Jahresmitteltemperatur",
            "Temperaturkurve",
            "Niederschlagssäulen",
            "Achse für Niederschlag in Millimetern",
            "Achse für Temperatur in °C",
            "Anfangsbuchstaben der Monate",
          ],
          items: [
            ["A", "Jahresniederschlagssumme"],
            ["B", "Temperaturkurve"],
            ["C", "Achse für Niederschlag in Millimetern"],
            ["D", "Anfangsbuchstaben der Monate"],
            ["E", "Achse für Temperatur in °C"],
            ["F", "Niederschlagssäulen"],
          ],
        },
        {
          id: "E2",
          art: "mc",
          bild: true,
          titel: "Welcher Monat ist in Berlin am wärmsten?",
          optionen: ["Juni", "Juli", "August", "September"],
          richtig: 1,
        },
        {
          id: "E3",
          art: "mc",
          bild: true,
          titel: "In welchem Monat fällt in Berlin am meisten Niederschlag?",
          optionen: ["Jänner", "April", "Juli", "Oktober"],
          richtig: 2,
        },
        {
          id: "E4",
          art: "mc",
          bild: true,
          titel: "Wie viel Niederschlag fällt in Berlin in einem ganzen Jahr?",
          optionen: ["9,8 mm", "66 mm", "537 mm", "51 mm"],
          richtig: 2,
        },
      ],
    },
    {
      id: "F",
      titel: "Teil F – Staaten und Hauptstädte",
      fragen: [
        { id: "F1", art: "mc", titel: "Was ist die Hauptstadt von Serbien?", optionen: ["Zagreb", "Belgrad", "Sarajevo", "Bukarest"], richtig: 1 },
        { id: "F2", art: "mc", titel: "Was ist die Hauptstadt von Liechtenstein?", optionen: ["Vaduz", "Bern", "Monaco", "Luxemburg"], richtig: 0 },
        { id: "F3", art: "mc", titel: "Was ist die Hauptstadt von Dänemark?", optionen: ["Oslo", "Stockholm", "Helsinki", "Kopenhagen"], richtig: 3 },
        { id: "F4", art: "mc", titel: "Was ist die Hauptstadt von Spanien?", optionen: ["Barcelona", "Lissabon", "Madrid", "Sevilla"], richtig: 2 },
        { id: "F5", art: "mc", titel: "Riga ist die Hauptstadt von …", optionen: ["Litauen", "Lettland", "Estland", "Finnland"], richtig: 1 },
        { id: "F6", art: "mc", titel: "Sarajevo ist die Hauptstadt von …", optionen: ["Bosnien und Herzegowina", "Kroatien", "Serbien", "Montenegro"], richtig: 0 },
        { id: "F7", art: "mc", titel: "Brüssel ist die Hauptstadt von …", optionen: ["den Niederlanden", "Luxemburg", "Frankreich", "Belgien"], richtig: 3 },
        { id: "F8", art: "mc", titel: "Budapest ist die Hauptstadt von …", optionen: ["Rumänien", "der Slowakei", "Ungarn", "Tschechien"], richtig: 2 },
      ],
    },
  ],
};
