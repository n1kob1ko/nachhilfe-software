/**
 * „Physik-Labor“ (niko 2026-11-29, Physik 3. Klasse AHS: Bewegung und Kräfte): Lernspiel in der Schüler-App
 * (components/lernen/physik/PhysikLabor.tsx, docs/lernspiele.md). Kein Quiz: niko wollte „ein Physik-Spiel, damit er es
 * versteht und lernt“. Jede Station ist ein kleines Experiment (Zug, Auto mit Weg-Zeit-Diagramm, Schlitten auf dem Eis,
 * Bus, Rollbretter, Kraftpfeile, Magnet, Feder …). Die Aufträge (Missionen) einer Station verlangen, etwas zu tun oder
 * vorherzusagen und dann zu beobachten; danach steht der Merksatz da.
 *
 * Stoff: Heft und Buch eines Schülers der 3. Klasse (Fotos vom 29.11.2026): Bewegung und Bezugssystem, Bildfolge,
 * Weg-Zeit-Diagramm, Tabelle, v = s : t, m/s und km/h (· und : 3,6), Formeldreieck, F · t = m · v, Beschleunigung,
 * Beharrungsprinzip, Wechselwirkungsprinzip, Wirkungen von Kräften, Kraftpfeil (Betrag, Richtung, Angriffspunkt,
 * Wirkungslinie), Newton, Kraftarten (Buch S. 51: Gravitation, Reibung, Feder, Zentripetal, magnetisch, elektrisch).
 * Zwei Stellen im Heft waren falsch und sind hier richtig: 2500 m in 300 s sind 30 km/h (nicht 29,88), und Magnete
 * ziehen nur Eisen, Nickel und Kobalt an (nicht alle Metalle), abstoßen gibt es nur zwischen Magneten.
 *
 * Rein (ohne Datenbank), damit es auch im Browser läuft. Am Server (lib/lernspiele.ts) ist jede Mission eine Karte:
 * `ph:<station>:<mission>`, richtig = „ja“ (beim ersten Versuch geschafft), „fast“ = geschafft, aber nicht gleich.
 */
import { pruefeGeschrieben, zahlAus } from "./oesterreich";
import type { SpielKarte } from "./lernspiele-typen";

export const PH_SKILL = "physik.bewegung-kraefte";
export const PH_TITEL = "Physik-Labor";

export type Mission = { id: string; auftrag: string; merke: string };
export type Station = {
  nr: number;
  id: StationId;
  titel: string;
  /** worum es geht, kurz */
  kurz: string;
  missionen: Mission[];
  /** Lernzettel: die Merksätze der Station */
  zettel: string[];
};

export const STATION_IDS = ["zug", "auto", "tempo", "dreieck", "schieben", "bus", "rollbrett", "pfeil", "kraefte"] as const;
export type StationId = (typeof STATION_IDS)[number];
export const istStation = (x: unknown): x is StationId => typeof x === "string" && (STATION_IDS as readonly string[]).includes(x);

export const STATIONEN: Station[] = [
  {
    nr: 1,
    id: "zug",
    titel: "Im Zug",
    kurz: "Bewegung und Bezugssystem",
    missionen: [
      { id: "sichten", auftrag: "Schau dir die Fahrt aus beiden Sichten an: einmal vom Bahnsteig, einmal aus dem Zug.", merke: "Dieselbe Fahrt sieht anders aus, je nachdem, von wo du schaust." },
      { id: "nachbarin", auftrag: "Du sitzt im fahrenden Zug. Bewegst du dich für deine Sitznachbarin?", merke: "Für deine Sitznachbarin bist du in Ruhe: Deine Position neben ihr ändert sich nicht." },
      { id: "bahnsteig", auftrag: "Bewegst du dich für die Person am Bahnsteig?", merke: "Für die Person am Bahnsteig bewegst du dich: Deine Position ändert sich im Lauf der Zeit." },
      { id: "baum", auftrag: "Für dich im Zug: Bewegt sich der Baum draußen?", merke: "Vom Zug aus gesehen bewegen sich Bäume und Bahnsteig nach hinten. Ob sich etwas bewegt, hängt vom Bezugssystem ab." },
      { id: "wort", auftrag: "Ob sich ein Körper bewegt, hängt davon ab, von wo man schaut. Wie heißt das Fachwort dafür?", merke: "Bewegung bedeutet: Ein Körper verändert seine Position relativ zu einem Bezugssystem." },
    ],
    zettel: [
      "Ein Körper ist in Bewegung, wenn sich seine Position im Lauf der Zeit verändert.",
      "Bewegung hängt vom Bezugssystem ab.",
      "Beispiel: Du sitzt im fahrenden Zug. Für deine Sitznachbarin bist du in Ruhe, für eine Person am Bahnsteig bewegst du dich.",
      "Merksatz: Bewegung bedeutet, ein Körper verändert seine Position relativ zu einem Bezugssystem.",
    ],
  },
  {
    nr: 2,
    id: "auto",
    titel: "Auto fahren",
    kurz: "Bildfolge, Tabelle, Weg-Zeit-Diagramm",
    missionen: [
      { id: "gerade", auftrag: "Stell eine Geschwindigkeit ein und fahr los, ohne sie zu ändern. Schau, wie das Weg-Zeit-Diagramm wächst.", merke: "Gleich schnell: in jeder Sekunde gleich viel Weg. In der Bildfolge sind die Abstände gleich, im Diagramm wird es eine gerade Linie." },
      { id: "steiler", auftrag: "Fahr noch einmal, aber schneller als vorhin. Was passiert mit der Linie?", merke: "Je schneller das Auto, desto steiler die Linie im Weg-Zeit-Diagramm, und desto größer die Abstände in der Bildfolge." },
      { id: "pause", auftrag: "Fahr los, bleib unterwegs mindestens 2 Sekunden stehen (Regler auf 0) und fahr dann weiter.", merke: "Steht das Auto, ändert sich der Weg nicht: Die Linie im Diagramm ist waagrecht." },
      { id: "tabelle", auftrag: "Fahr mit 5 m/s und lies die Tabelle: Wie viele Meter legt das Auto in jeder Sekunde zurück?", merke: "Die Tabelle gibt Werte für Zeit und Weg an: 0 s 0 m, 1 s 5 m, 2 s 10 m, 3 s 15 m. Das Auto legt in jeder Sekunde 5 m zurück." },
      { id: "rechnen", auftrag: "Das Auto fährt weiter mit 5 m/s. Wie weit kommt es in 12 Sekunden?", merke: "In jeder Sekunde 5 m, in 12 Sekunden also 12 · 5 m = 60 m." },
    ],
    zettel: [
      "Eine Bewegung kann man verschieden darstellen:",
      "Bildfolge: zeigt verschiedene Positionen eines Körpers (zum Beispiel jede Sekunde ein Bild).",
      "Tabelle: gibt Werte für Zeit und Weg an.",
      "Weg-Zeit-Diagramm: zeigt, wie sich der Weg mit der Zeit verändert. Gerade Linie = gleich schnell, steilere Linie = schneller, waagrechte Linie = Stillstand.",
      "Geschwindigkeitspfeil: zeigt das Tempo und die Richtung.",
    ],
  },
  {
    nr: 3,
    id: "tempo",
    titel: "Wie schnell?",
    kurz: "v = s : t, m/s und km/h",
    missionen: [
      { id: "ziel", auftrag: "Stell die Geschwindigkeit so ein, dass das Auto genau zur richtigen Zeit im Ziel ist.", merke: "Geschwindigkeit = Weg : Zeit, also v = s : t." },
      { id: "motorrad", auftrag: "Ein Motorrad fährt in 300 s 2500 m. Wie schnell ist es in m/s?", merke: "v = 2500 m : 300 s ≈ 8,33 m/s." },
      { id: "motorrad-kmh", auftrag: "Und wie schnell ist das Motorrad in km/h?", merke: "2500 m in 300 s sind 30 000 m in 3600 s, also 30 km/h. Mit dem Rechner: 2500 : 300 · 3,6 = 30. Rundest du vorher auf 8,3, kommt 29,88 heraus: nicht vorher runden." },
      { id: "tacho", auftrag: "Der Tacho zeigt km/h. Wie viele Meter pro Sekunde sind das?", merke: "km/h : 3,6 = m/s, denn 36 km/h = 36 000 m in 3600 s = 10 m in 1 s." },
      { id: "rad", auftrag: "Eine Radfahrerin schafft jede Sekunde ein paar Meter. Wie viele km/h sind das?", merke: "m/s · 3,6 = km/h." },
    ],
    zettel: [
      "Die Geschwindigkeit gibt an, welchen Weg ein Körper in einer bestimmten Zeit zurücklegt.",
      "v = s : t (v = Geschwindigkeit, s = Weg, t = Zeit).",
      "Einheit: [v] = m/s (Meter pro Sekunde). Auch üblich: km/h.",
      "km/h : 3,6 = m/s und m/s · 3,6 = km/h. Beispiel: 36 km/h = 36 000 m : 3600 s = 10 m/s.",
      "Beispiel: Ein Motorrad fährt in 300 s 2500 m. v = 2500 m : 300 s ≈ 8,33 m/s = 30 km/h.",
    ],
  },
  {
    nr: 4,
    id: "dreieck",
    titel: "Formeldreieck",
    kurz: "s, v und t ausrechnen",
    missionen: [
      { id: "abdecken", auftrag: "Tippe im Dreieck auf das, was du ausrechnen willst. Finde alle drei Formeln.", merke: "Was oben steht, wird geteilt; was nebeneinander steht, wird malgerechnet: s = v · t, v = s : t, t = s : v." },
      { id: "weg", auftrag: "Wie weit kommt der Zug? Tippe zuerst im Dreieck auf das, was du suchst, dann rechne.", merke: "Weg gesucht: s = v · t." },
      { id: "zeit", auftrag: "Wie lange braucht die Radfahrerin? Tippe zuerst im Dreieck auf das, was du suchst, dann rechne.", merke: "Zeit gesucht: t = s : v." },
      { id: "tempo", auftrag: "Wie schnell ist der Läufer? Tippe zuerst im Dreieck auf das, was du suchst, dann rechne.", merke: "Geschwindigkeit gesucht: v = s : t." },
    ],
    zettel: ["Formeldreieck: s oben, v und t unten.", "Deck ab, was du suchst: v = s : t, t = s : v, s = v · t."],
  },
  {
    nr: 5,
    id: "schieben",
    titel: "Schlitten schieben",
    kurz: "F · t = m · v und Beschleunigung",
    missionen: [
      { id: "kraft", auftrag: "Schieb den Schlitten einmal. Dann verdopple nur die Kraft und schieb noch einmal.", merke: "Je größer die Kraft, desto größer die Zusatzgeschwindigkeit. Doppelte Kraft, doppelte Geschwindigkeit." },
      { id: "zeit", auftrag: "Jetzt gleiche Kraft und gleiche Masse wie beim letzten Mal, aber doppelt so lange schieben.", merke: "Je länger die Kraft wirkt, desto größer die Zusatzgeschwindigkeit." },
      { id: "masse", auftrag: "Mach den Schlitten doppelt so schwer und schieb genauso wie beim letzten Mal.", merke: "Je größer die Masse, desto kleiner die Zusatzgeschwindigkeit. Doppelte Masse, halbe Geschwindigkeit." },
      { id: "ziel", auftrag: "Stell die Kraft so ein, dass der Schlitten genau die verlangte Geschwindigkeit erreicht.", merke: "Aus F · t = m · v folgt F = m · v : t." },
      { id: "beschleunigung", auftrag: "Stell 60 N und 30 kg ein und schieb 3 Sekunden. Um wie viel m/s wird der Schlitten jede Sekunde schneller?", merke: "60 N : 30 kg = 2 m/s pro Sekunde. Die Beschleunigung ist die Zusatzgeschwindigkeit pro Sekunde. Sie ist umso größer, je größer die Kraft und je kleiner die Masse ist." },
      { id: "gleichung", auftrag: "Ergänze die Newton'sche Bewegungsgleichung: F · t = m · ?", merke: "F · t = m · v: Kraft · Zeitdauer der Einwirkung = Masse · Zusatzgeschwindigkeit." },
    ],
    zettel: [
      "1. Kraft: Je größer die Kraft, desto größer die Zusatzgeschwindigkeit.",
      "2. Zeit: Je länger die Kraft wirkt, desto größer die Zusatzgeschwindigkeit.",
      "3. Masse: Je größer die Masse, desto kleiner die Zusatzgeschwindigkeit.",
      "Newton'sche Bewegungsgleichung: F · t = m · v (Kraft · Zeitdauer der Einwirkung = Masse · Zusatzgeschwindigkeit). Daraus: v = F · t : m.",
      "Beschleunigung: gibt an, wie schnell sich die Geschwindigkeit eines Körpers ändert (Zusatzgeschwindigkeit pro Sekunde).",
      "Merksatz: Die Beschleunigung ist umso größer, je größer die Kraft und je kleiner die Masse ist.",
    ],
  },
  {
    nr: 6,
    id: "bus",
    titel: "Im Bus",
    kurz: "Beharrungsprinzip",
    missionen: [
      { id: "bremsen", auftrag: "Der Bus fährt, ein Ball liegt am Boden. Was macht der Ball, wenn der Bus plötzlich bremst?", merke: "Der Ball rollt nach vorne: Er will seine Bewegung beibehalten. Genauso werden Fahrgäste beim Bremsen nach vorne geschleudert." },
      { id: "anfahren", auftrag: "Der Bus steht. Er fährt plötzlich los. Wohin rollt der Ball im Bus?", merke: "Der Ball rollt im Bus nach hinten: Er will in Ruhe bleiben, der Bus fährt unter ihm weg." },
      { id: "eis", auftrag: "Stoß den Puck auf dem Eis an. Dann stoß ihn genauso auf dem Teppich an.", merke: "Auf dem Eis gleitet der Puck fast ohne Reibung immer weiter. Auf dem Teppich bremst ihn die Reibungskraft." },
      { id: "warum", auftrag: "Warum bleibt der Puck auf dem Teppich stehen?", merke: "Ohne Kraft würde er sich gleichförmig geradeaus weiterbewegen. Die Reibungskraft bremst ihn." },
      { id: "wort", auftrag: "Ein Körper bleibt in Ruhe oder bewegt sich gleichförmig geradeaus, solange keine Kraft auf ihn wirkt. Wie heißt dieses Prinzip?", merke: "Das ist das Beharrungsprinzip (auch Trägheitsprinzip, 1. Newton'sches Gesetz)." },
    ],
    zettel: [
      "Beharrungsprinzip: Ein Körper bleibt in Ruhe oder bewegt sich gleichförmig geradeaus, solange keine Kraft auf ihn wirkt.",
      "Einfach erklärt: Dinge wollen ihren Bewegungszustand beibehalten. Sie bleiben stehen oder bewegen sich weiter, bis eine Kraft etwas daran ändert.",
      "Beispiel: Wenn ein Bus plötzlich bremst, werden die Fahrgäste nach vorne geschleudert, weil ihr Körper die Bewegung beibehalten möchte.",
    ],
  },
  {
    nr: 7,
    id: "rollbrett",
    titel: "Rollbretter",
    kurz: "Wechselwirkungsprinzip",
    missionen: [
      { id: "wer", auftrag: "Zwei Kinder stehen auf Rollbrettern, zwischen ihnen ein Seil. Nur A zieht. Wer rollt los?", merke: "Beide rollen los: A zieht an B, und gleichzeitig zieht B an A." },
      { id: "schwer", auftrag: "B ist jetzt doppelt so schwer wie A. A zieht wieder. Wer rollt schneller?", merke: "Beide spüren gleich große Kräfte. Der Leichtere wird schneller (F · t = m · v): A rollt doppelt so schnell wie B." },
      { id: "kraft", auftrag: "A zieht mit 50 N am Seil. Mit wie viel Newton wird A selbst zu B hingezogen?", merke: "Auch mit 50 N: Kraft und Gegenkraft sind gleich groß und entgegengesetzt gerichtet." },
      { id: "wort", auftrag: "„Kraft und Gegenkraft“: Wie heißt dieses Prinzip?", merke: "Das Wechselwirkungsprinzip (3. Newton'sches Gesetz, actio = reactio)." },
    ],
    zettel: [
      "Wechselwirkungsprinzip (3. Newton'sches Gesetz, actio = reactio): Übt ein Körper A auf einen Körper B eine Kraft aus, wirkt gleichzeitig eine gleich große, aber entgegengesetzt gerichtete Kraft von Körper B auf A.",
      "Die beiden Kräfte sind gleich groß, entgegengesetzt gerichtet und wirken auf unterschiedliche Körper.",
      "Kurz: Kraft und Gegenkraft.",
    ],
  },
  {
    nr: 8,
    id: "pfeil",
    titel: "Kraftpfeile",
    kurz: "Wirkungen von Kräften, Kraftpfeil, Newton",
    missionen: [
      { id: "wirkungen", auftrag: "Lass in jedem Bild die Kraft wirken. Was bewirkt sie?", merke: "Kräfte erkennt man an ihrer Wirkung: Bewegungsänderung (schneller, langsamer), Richtungsänderung oder Verformung." },
      { id: "kiste", auftrag: "Zeichne die Kraft, mit der die Kiste nach rechts geschoben wird: 30 N. Beginne am roten Punkt.", merke: "Der Pfeil beginnt am Angriffspunkt, zeigt in die Richtung der Kraft und ist so lang, wie die Kraft groß ist." },
      { id: "apfel", auftrag: "Die Gewichtskraft zieht den Apfel nach unten: 2 N. Zeichne sie ein.", merke: "Die Gewichtskraft greift in der Mitte des Körpers an und zeigt nach unten." },
      { id: "schlitten", auftrag: "Der Schlitten wird an der Schnur schräg nach rechts oben gezogen: 40 N. Zeichne die Kraft.", merke: "Die Wirkungslinie ist die Gerade, auf der der Kraftpfeil liegt." },
      { id: "laenge", auftrag: "Was zeigt die Länge eines Kraftpfeils?", merke: "Langer Pfeil = große Kraft, kurzer Pfeil = kleine Kraft." },
      { id: "einheit", auftrag: "In welcher Einheit misst man Kräfte?", merke: "Kräfte werden in Newton (N) gemessen, benannt nach Isaac Newton. 1 N = 1 kg · m/s²." },
    ],
    zettel: [
      "Kräfte erkennt man an ihrer Wirkung. Eine Kraft selbst kann man nicht direkt sehen.",
      "Wirkungen: Bewegungsänderung (ein Ball wird beschleunigt, ein Fahrrad wird langsamer), Richtungsänderung (ein Auto fährt durch eine Kurve), Verformung (ein Ball wird beim Aufprall verformt).",
      "Kraft ist eine gerichtete Größe. Eine Kraft besitzt eine Größe (Betrag), eine Richtung und einen Angriffspunkt. Deshalb zeichnet man sie als Pfeil.",
      "Langer Pfeil = große Kraft, kurzer Pfeil = kleine Kraft. Die Gerade durch den Pfeil heißt Wirkungslinie.",
      "Merksatz: Kräfte werden in Newton (N) gemessen und durch Kraftpfeile dargestellt. [N] = [kg · m/s²].",
    ],
  },
  {
    nr: 9,
    id: "kraefte",
    titel: "Kräfte-Spielplatz",
    kurz: "Gravitation, Reibung, Feder, Zentripetal, Magnet, elektrisch",
    missionen: [
      { id: "gravitation", auftrag: "Lass den Apfel fallen. Welche Kraft zieht ihn nach unten?", merke: "Die Gravitationskraft F_G ist die gegenseitige Anziehungskraft zwischen allen Körpern, die eine Masse haben." },
      { id: "reibung", auftrag: "Gib der Kiste auf allen drei Böden denselben Stoß. Wo ist die Reibungskraft am größten?", merke: "Die Reibungskraft F_R bremst Bewegungen ab und wirkt immer gegen die Bewegungsrichtung. Sie entsteht, wenn zwei Oberflächen aneinander reiben." },
      { id: "feder", auftrag: "Häng nacheinander 1, 2 und 3 Gewichte an die Feder. Was passiert mit der Dehnung?", merke: "Die Federkraft F_F: Wird eine Feder gedehnt oder zusammengedrückt, will sie in ihre ursprüngliche Form zurück. Doppelte Last, doppelte Dehnung." },
      { id: "zentripetal", auftrag: "Der Ball fliegt an der Schnur im Kreis. Was macht er, wenn du loslässt?", merke: "Die Zentripetalkraft F_ZP zeigt zur Mitte und hält den Ball auf der Kreisbahn. Ohne sie fliegt er geradeaus weiter, in die Richtung, in die er gerade fliegt." },
      { id: "magnet", auftrag: "Halte den Magneten an jedes Ding. Zieht ein Magnet alle Metalle an?", merke: "Nein: Magnete ziehen nur Eisen, Nickel und Kobalt an (also auch Stahl). Aluminium, Kupfer oder Gold nicht." },
      { id: "pole", auftrag: "Bring zwei Magnete zusammen und dreh einen davon um. Wann stoßen sie sich ab?", merke: "Gleiche Pole stoßen sich ab, ungleiche Pole ziehen sich an. Abstoßen gibt es nur zwischen Magneten." },
      { id: "elektrisch", auftrag: "Reib den Luftballon und halte ihn an die Haare. Dann reib einen zweiten und halte beide zusammen.", merke: "Die elektrische Kraft entsteht durch elektrische Ladungen: Gleichnamige Ladungen stoßen sich ab, ungleichnamige ziehen sich an." },
      { id: "zuordnen", auftrag: "Welche Kraft ist es? Ordne die Bilder aus dem Buch zu.", merke: "Magnet an der Tafel: magnetisch. Apfel fällt: Gravitation. Kiste verschieben: Reibung. Karussell: Zentripetal. Haare stehen ab: elektrisch. Trampolin: Feder." },
    ],
    zettel: [
      "Gravitationskraft F_G: gegenseitige Anziehungskraft zwischen allen Körpern, die eine Masse besitzen.",
      "Reibungskraft F_R: bremst Bewegungen ab und wirkt immer gegen die Bewegungsrichtung. Sie entsteht, wenn zwei Oberflächen aneinander reiben.",
      "Federkraft F_F: Ein Körper wird gedehnt oder zusammengedrückt und will danach in seine ursprüngliche Form zurück.",
      "Zentripetalkraft F_ZP: hält Dinge, die sich im Kreis bewegen, auf der Kreisbahn. Sie zeigt zur Mitte.",
      "Magnetische Kraft F_mag: Magnete ziehen Eisen, Nickel und Kobalt an. Gleiche Pole stoßen sich ab, ungleiche ziehen sich an.",
      "Elektrische Kraft F_el: entsteht durch elektrische Ladungen. Gleichnamige Ladungen stoßen sich ab, ungleichnamige ziehen sich an.",
    ],
  },
];

export const stationVon = (id: string) => STATIONEN.find((s) => s.id === id);

/** Kartenschlüssel: `ph:<station>:<mission>`. */
export const phKey = (station: string, mission: string) => `ph:${station}:${mission}`;
export function vonKey(key: string): { station: StationId; mission: string } | null {
  const m = /^ph:([a-z]+):([a-z-]+)$/.exec(key);
  return m && istStation(m[1]) && stationVon(m[1])!.missionen.some((x) => x.id === m[2]) ? { station: m[1], mission: m[2] } : null;
}

/** Beim ersten Versuch geschafft / geschafft, aber nicht gleich. */
export const GLEICH = "ja";
export const SPAETER = "fast";

/** Die Karten einer Station (eine je Mission), für den Server. */
export function stationsKarten(id: StationId): SpielKarte[] {
  const s = stationVon(id);
  if (!s) return [];
  return s.missionen.map((m) => ({ key: phKey(s.id, m.id), vor: "", nach: "", faecher: [], richtig: GLEICH, loesung: m.auftrag, regel: m.merke }));
}

/**
 * Stand aus den beendeten Runden: welche Missionen geschafft sind (irgendwann), und die besten Sterne je Station
 * (3 = alles beim ersten Versuch, 2 = höchstens eine nicht gleich, 1 = alle geschafft).
 */
export function phStand(runden: { antworten: { key: string; wahl: string }[] }[]): { geschafft: string[]; sterne: Partial<Record<StationId, number>> } {
  const geschafft = new Set<string>();
  const sterne: Partial<Record<StationId, number>> = {};
  for (const r of runden) {
    const jeStation = new Map<StationId, { gleich: number; spaeter: number }>();
    for (const a of r.antworten) {
      const k = vonKey(a.key);
      if (!k || (a.wahl !== GLEICH && a.wahl !== SPAETER)) continue;
      geschafft.add(a.key);
      const z = jeStation.get(k.station) ?? { gleich: 0, spaeter: 0 };
      if (a.wahl === GLEICH) z.gleich++;
      else z.spaeter++;
      jeStation.set(k.station, z);
    }
    for (const [id, z] of jeStation) {
      const n = stationVon(id)!.missionen.length;
      if (z.gleich + z.spaeter < n) continue;
      const st = z.spaeter === 0 ? 3 : z.spaeter <= 1 ? 2 : 1;
      sterne[id] = Math.max(sterne[id] ?? 0, st);
    }
  }
  return { geschafft: [...geschafft], sterne };
}

// ---------- Rechnen ----------

type Rng = () => number;
const eins = <T>(a: T[], rng: Rng): T => a[Math.floor(rng() * a.length) % a.length];

/** km/h → m/s und zurück. */
export const kmhZuMs = (kmh: number) => kmh / 3.6;
export const msZuKmh = (ms: number) => ms * 3.6;
/** Zusatzgeschwindigkeit aus F · t = m · v. */
export const zusatzV = (f: number, t: number, m: number) => (f * t) / m;

/** Zahl so, wie man sie in Österreich schreibt: Komma, höchstens zwei Nachkommastellen, „−“ für minus. */
export function zahlText(x: number, stellen = 2): string {
  const r = Math.round(x * 10 ** stellen) / 10 ** stellen;
  return r.toLocaleString("de-AT", { maximumFractionDigits: stellen }).replace(/ /g, " ").replace("-", "−");
}

/** Zahl aus einer Eingabe mit oder ohne Einheit („8,33 m/s“, „30km/h“, „60 N“, „1 000 m“). null: keine Zahl. */
export function zahlVon(eingabe: string): number | null {
  const ohne = eingabe
    .trim()
    .replace(/\s*(km\s*\/\s*h|m\s*\/\s*s|kmh|m\/s²|km|kg|newton|meter|sekunden|sek|n|m|s|h)\.?$/i, "")
    .replace(/(\d)[\s.](?=\d{3}\b)/g, "$1");
  return zahlAus(ohne);
}

/** Stimmt die Zahl? `genau`: erlaubter Abstand (für 8,33 bei 8,333…). */
export function zahlStimmt(eingabe: string, richtig: number, genau = 0.011): boolean {
  const z = zahlVon(eingabe);
  return z !== null && Math.abs(z - richtig) <= genau + 1e-9;
}

/** Ein Wort selbst geschrieben: richtig, fast (ein Buchstabe daneben) oder falsch. */
export const wortStimmt = (eingabe: string, erlaubt: string[]) => pruefeGeschrieben(eingabe, erlaubt);

/** Station „Wie schnell?“: Strecke und Zeit für das Ziel, v ist ganz oder ,5 (Regler in 0,5er-Schritten). */
export function tempoZiel(rng: Rng): { s: number; t: number; v: number } {
  const [s, t] = eins(
    [
      [100, 8],
      [60, 5],
      [90, 10],
      [100, 20],
      [120, 10],
      [75, 10],
      [80, 5],
      [45, 6],
      [70, 4],
    ] as const,
    rng,
  );
  return { s, t, v: s / t };
}

export const tachoKmh = (rng: Rng) => eins([18, 36, 54, 72, 90, 108, 45, 27], rng);
export const radMs = (rng: Rng) => eins([4, 5, 6, 8, 10, 7], rng);

/** Station „Formeldreieck“: Aufgaben mit glatten Zahlen. */
export function dreieckAufgabe(was: "weg" | "zeit" | "tempo", rng: Rng): { v: number; s: number; t: number; text: string; einheit: string; richtig: number } {
  if (was === "weg") {
    const v = eins([20, 25, 30, 15], rng);
    const t = eins([30, 40, 60, 120], rng);
    return { v, t, s: v * t, text: `Ein Zug fährt ${v} m/s schnell, ${t} Sekunden lang. Wie viele Meter fährt er?`, einheit: "m", richtig: v * t };
  }
  if (was === "zeit") {
    const v = eins([4, 5, 6, 8], rng);
    const t = eins([50, 100, 150, 200, 250], rng);
    return { v, t, s: v * t, text: `Eine Radfahrerin fährt mit ${v} m/s. Wie viele Sekunden braucht sie für ${zahlText(v * t, 0)} m?`, einheit: "s", richtig: t };
  }
  const t = eins([10, 12, 15, 20, 25], rng);
  const v = eins([4, 5, 6, 8], rng);
  return { v, t, s: v * t, text: `Ein Läufer schafft ${v * t} m in ${t} Sekunden. Wie viele Meter pro Sekunde läuft er?`, einheit: "m/s", richtig: v };
}

/** Station „Schlitten“: Masse, Schiebezeit und Zielgeschwindigkeit, damit F glatt ist (10 bis 120 N in 10er-Schritten). */
export function schlittenZiel(rng: Rng): { m: number; t: number; v: number; f: number } {
  const moeglich: { m: number; t: number; v: number; f: number }[] = [];
  for (const m of [20, 30, 40, 50, 60, 80])
    for (const t of [1, 2, 3, 4])
      for (const v of [1, 1.5, 2, 3, 4]) {
        const f = (m * v) / t;
        if (f >= 20 && f <= 120 && f % 10 === 0) moeglich.push({ m, t, v, f });
      }
  return eins(moeglich, rng);
}

/** Kraftpfeil: Ziel (Länge in Kästchen, Winkel in Grad, 0 = rechts, 90 = oben) und Maßstab. */
export const PFEIL_ZIELE: Record<"kiste" | "apfel" | "schlitten", { newton: number; jeKaestchen: number; winkel: number; richtung: string }> = {
  kiste: { newton: 30, jeKaestchen: 10, winkel: 0, richtung: "nach rechts" },
  apfel: { newton: 2, jeKaestchen: 0.5, winkel: -90, richtung: "nach unten" },
  schlitten: { newton: 40, jeKaestchen: 10, winkel: 45, richtung: "schräg nach rechts oben" },
};

/** Passt ein gezeichneter Pfeil (in Kästchen, y nach oben)? Länge auf eine halbe Kästchenlänge, Richtung auf 10°. */
export function pfeilPasst(ziel: { newton: number; jeKaestchen: number; winkel: number }, dx: number, dy: number): { ok: boolean; laenge: boolean; richtung: boolean } {
  const soll = ziel.newton / ziel.jeKaestchen;
  const ist = Math.hypot(dx, dy);
  const winkel = (Math.atan2(dy, dx) * 180) / Math.PI;
  let d = Math.abs(winkel - ziel.winkel) % 360;
  if (d > 180) d = 360 - d;
  const laenge = Math.abs(ist - soll) <= 0.5;
  const richtung = ist > 0.3 && d <= 10;
  return { ok: laenge && richtung, laenge, richtung };
}

/** Magnet: was er anzieht (Eisen, Nickel, Kobalt, Stahl) und was nicht. */
export const MAGNET_DINGE: { id: string; name: string; stoff: string; zieht: boolean }[] = [
  { id: "nagel", name: "Nagel", stoff: "Eisen", zieht: true },
  { id: "klammer", name: "Klammer", stoff: "Stahl", zieht: true },
  { id: "dose", name: "Dose", stoff: "Aluminium", zieht: false },
  { id: "kabel", name: "Kabel", stoff: "Kupfer", zieht: false },
  { id: "ring", name: "Ring", stoff: "Gold", zieht: false },
  { id: "muenze", name: "Plättchen", stoff: "Nickel", zieht: true },
  { id: "radierer", name: "Radierer", stoff: "Gummi", zieht: false },
];

/** Buch S. 51, Aufgabe 4.1.3: Abbildungen zu den Kräften. */
export const KRAFTARTEN = ["Gravitationskraft", "Reibungskraft", "Federkraft", "Zentripetalkraft", "Magnetische Kraft", "Elektrische Kraft"] as const;
export type Kraftart = (typeof KRAFTARTEN)[number];
export const KRAFT_KURZ: Record<Kraftart, string> = {
  Gravitationskraft: "F_G",
  Reibungskraft: "F_R",
  Federkraft: "F_F",
  Zentripetalkraft: "F_ZP",
  "Magnetische Kraft": "F_mag",
  "Elektrische Kraft": "F_el",
};
export const BUCH_BILDER: { id: string; text: string; kraft: Kraftart }[] = [
  { id: "tafel", text: "Magnete haften an einer metallischen Tafel.", kraft: "Magnetische Kraft" },
  { id: "apfel", text: "Ein Apfel fällt vom Baum.", kraft: "Gravitationskraft" },
  { id: "gewicht", text: "Ein Gewicht wird verschoben.", kraft: "Reibungskraft" },
  { id: "karussell", text: "Menschen kreisen in einem Karussell.", kraft: "Zentripetalkraft" },
  { id: "haare", text: "Haare sind elektrisch aufgeladen und stoßen einander ab.", kraft: "Elektrische Kraft" },
  { id: "trampolin", text: "Ein Kind springt auf einem Trampolin.", kraft: "Federkraft" },
];
