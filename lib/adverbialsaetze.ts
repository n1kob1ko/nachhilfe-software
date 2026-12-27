/**
 * Lernspiel „Adverbialsätze erkennen“ (niko 2026-12-27: „adverbialsätze erkenneen als spiel“, dazu „kein
 * Adversativsatz“). Ohne KI.
 *
 * Eine Karte: ein Satzgefüge, der Gliedsatz ist markiert, darunter Kacheln mit den Arten. Nach einem Fehler steht die
 * Frage, auf die der Gliedsatz antwortet, und was das Bindewort hier heißt.
 *
 * Arten: Temporalsatz (Zeit), Kausalsatz (Grund), Konditionalsatz (Bedingung), Konzessivsatz (Gegengrund), Finalsatz
 * (Zweck), Konsekutivsatz (Folge), Modalsatz (Art und Weise), Lokalsatz (Ort). Ein Adversativsatz kommt nicht vor
 * (niko), darum steht „während“ nur für die Zeit.
 *
 * Die Sätze stehen unten, der Gliedsatz in eckigen Klammern, dahinter in geschweiften Klammern die Art:
 * t Temporal, k Kausal, b Konditional (Bedingung), z Konzessiv, f Final, o Konsekutiv, m Modal, l Lokal,
 * n kein Adverbialsatz mit `n:o` Objektsatz, `n:s` Subjektsatz, `n:a,Nomen` Attributsatz (Relativsatz) zum Nomen.
 * „Wir bleiben drinnen, [weil es regnet]{k}.“ Hinter ` || ` steht ein Satz, der nach einem Fehler dazukommt (beim
 * letzten Gliedsatz der Zeile).
 *
 * Stufen: 0 Zeit, Grund und Bedingung (drei Kacheln); 1 dazu Gegengrund, Zweck und Folge (sechs Kacheln); 2 dazu Art
 * und Weise und Ort, „um … zu“, „ohne … zu“, eingeschobene Gliedsätze und zwei in einem Satz; 3 Fallen: „immer wenn“,
 * „als ob“, Zweck oder Folge, und Gliedsätze, die keine Adverbialsätze sind („die Zeit, als …“, „Ich weiß, dass …“),
 * mit der Kachel „kein Adverbialsatz“. Die Stufe steht vorn („2|“), sonst folgt sie aus der Art.
 *
 * Rein (keine Datenbank). Docs: docs/lernspiele.md „Adverbialsätze erkennen“.
 */
import type { Stufe } from "./banken-regeln";
import type { SpielKarte } from "./lernspiele-typen";

export const ADVERBIAL_SKILL = "deutsch.satz.adverbialsaetze";

export type AdvArt = "t" | "k" | "b" | "z" | "f" | "o" | "m" | "l" | "n";
/** Die Kacheln in fester Reihenfolge, damit jede Art immer am selben Platz steht. */
export const ADV_ARTEN: AdvArt[] = ["t", "k", "b", "z", "f", "o", "m", "l", "n"];
export const ADV_NAME: Record<AdvArt, string> = {
  t: "Temporalsatz",
  k: "Kausalsatz",
  b: "Konditionalsatz",
  z: "Konzessivsatz",
  f: "Finalsatz",
  o: "Konsekutivsatz",
  m: "Modalsatz",
  l: "Lokalsatz",
  n: "kein Adverbialsatz",
};
/** Auf Deutsch, für die Regel und die Marke. */
export const ADV_SINN: Record<AdvArt, string> = { t: "Zeit", k: "Grund", b: "Bedingung", z: "Gegengrund", f: "Zweck", o: "Folge", m: "Art und Weise", l: "Ort", n: "kein Umstand" };
/** Ab welcher Stufe eine Art als Kachel dasteht. */
const KACHEL_AB: Record<AdvArt, Stufe> = { t: 0, k: 0, b: 0, z: 1, f: 1, o: 1, m: 2, l: 2, n: 3 };
/** Was man gern verwechselt: kommt als Kachel zuerst dazu, wenn nicht alle Platz haben. */
const VERWECHSELT: Record<AdvArt, AdvArt[]> = { t: ["b", "k"], k: ["z", "o"], b: ["t", "z"], z: ["k", "b"], f: ["o", "m"], o: ["f", "m"], m: ["f", "o"], l: ["t", "m"], n: [] };
/** Höchstens so viele Kacheln (das Kachelfeld hat Platz für sechs). */
export const ADV_KACHELN_MAX = 6;

export const ADVERBIAL_SAETZE: string[] = [
  // Stufe 0: Temporalsatz
  "[Als ich klein war]{t}, wohnten wir in Linz.",
  "Wir gehen ins Kino, [nachdem wir gegessen haben]{t}.",
  "[Bevor du gehst]{t}, schalte bitte das Licht aus.",
  "[Seit Lisa einen Hund hat]{t}, geht sie jeden Tag spazieren.",
  "Ruf mich an, [sobald du zu Hause bist]{t}.",
  "[Während Tom die Hausübung macht]{t}, hört er Musik.",
  "Wir warten, [bis der Bus kommt]{t}.",
  "[Als das Telefon klingelte]{t}, sprang die Katze vom Sofa.",
  "[Nachdem es zu regnen aufgehört hatte]{t}, gingen wir in den Park.",
  "Putz dir die Zähne, [bevor du ins Bett gehst]{t}.",
  "[Solange die Sonne scheint]{t}, bleiben wir im Garten.",
  "Mia las ein Buch, [während ihr Bruder schlief]{t}.",
  "[Seitdem wir umgezogen sind]{t}, fahre ich mit dem Rad zur Schule.",
  "Der Film hatte schon begonnen, [als wir ins Kino kamen]{t}.",
  "[Ehe der Lehrer kam]{t}, war die Klasse ganz ruhig.",
  // Stufe 0: Kausalsatz
  "Wir bleiben drinnen, [weil es regnet]{k}.",
  "[Weil Max krank ist]{k}, fehlt er heute.",
  "[Da der Zug Verspätung hatte]{k}, kamen wir zu spät.",
  "Lena freut sich, [weil sie eine gute Note bekommen hat]{k}.",
  "Ich ziehe eine Jacke an, [weil es draußen kalt ist]{k}.",
  "[Da heute Feiertag ist]{k}, haben die Geschäfte geschlossen.",
  "Der Hund bellt, [weil er Hunger hat]{k}.",
  "Ben ist müde, [weil er lange gelesen hat]{k}.",
  "[Weil das Spiel ausverkauft war]{k}, sahen wir es im Fernsehen.",
  "Sie lacht, [weil der Witz so lustig ist]{k}.",
  "[Da ich keinen Schlüssel hatte]{k}, wartete ich vor der Tür.",
  "Die Straße ist gesperrt, [weil dort gebaut wird]{k}.",
  // Stufe 0: Konditionalsatz
  "[Falls es morgen regnet]{b}, fällt der Ausflug aus.",
  "[Wenn du mir hilfst]{b}, sind wir schneller fertig.",
  "Ich komme mit, [falls ich Zeit habe]{b}.",
  "[Wenn du jetzt nicht lernst]{b}, wird die Schularbeit schwer.",
  "Du kannst gerne mitspielen, [wenn du möchtest]{b}.",
  "[Sofern das Wetter passt]{b}, grillen wir am Samstag.",
  "[Falls du den Bus verpasst]{b}, ruf mich an.",
  "Wir gewinnen das Spiel, [wenn wir zusammenhalten]{b}.",
  "[Wenn ich im Lotto gewinnen würde]{b}, würde ich eine Reise machen.",
  "Nimm einen Schirm mit, [falls es regnet]{b}.",
  "[Wenn du Fragen hast]{b}, melde dich.",
  "Der Kuchen gelingt nur, [wenn du genau nach Rezept bäckst]{b}.",
  // Stufe 1: Konzessivsatz
  "[Obwohl es regnete]{z}, gingen wir spazieren.",
  "Tom spielt Fußball, [obwohl sein Knie wehtut]{z}.",
  "[Obwohl Lisa viel gelernt hatte]{z}, war sie nervös.",
  "Er ging ohne Jacke hinaus, [obwohl es kalt war]{z}.",
  "[Obgleich der Weg weit war]{z}, kamen alle pünktlich.",
  "Wir haben gewonnen, [obwohl wir nur zu zehnt waren]{z}.",
  "Mia ist fröhlich, [obwohl sie krank ist]{z}.",
  "[Obwohl der Film lang war]{z}, wurde uns nicht langweilig.",
  "Er kaufte das Handy, [obwohl es sehr teuer war]{z}.",
  "2|[Auch wenn du recht hast]{z}, solltest du nicht schreien. || „auch wenn“ heißt hier „obwohl“: Es ist so, und trotzdem.",
  "2|[Wenngleich die Aufgabe schwer war]{z}, löste Ben sie allein.",
  // Stufe 1: Finalsatz
  "Ich lerne viel, [damit ich die Schularbeit schaffe]{f}.",
  "[Damit niemand friert]{f}, schließt Mama das Fenster.",
  "Sprich bitte lauter, [damit alle dich verstehen]{f}.",
  "Wir fahren früh los, [damit wir den Zug erreichen]{f}.",
  "Lea schreibt sich alles auf, [damit sie nichts vergisst]{f}.",
  "Der Lehrer erklärt es noch einmal, [damit es alle verstehen]{f}.",
  "[Damit die Pflanzen wachsen]{f}, gießt Opa sie jeden Tag.",
  "Ich stelle den Wecker, [damit ich nicht verschlafe]{f}.",
  "Er spart sein Taschengeld, [damit er sich ein Rad kaufen kann]{f}.",
  "2|Wir gehen in die Bibliothek, [um für das Referat zu recherchieren]{f}.",
  "2|[Um fit zu bleiben]{f}, läuft Papa jeden Morgen.",
  "2|Sie fährt nach Wien, [um ihre Oma zu besuchen]{f}.",
  // Stufe 1: Konsekutivsatz
  "Es regnete stark, [sodass das Spiel abgesagt wurde]{o}.",
  "Der Wecker klingelte nicht, [sodass ich zu spät kam]{o}.",
  "Er lief so schnell, [dass ihn niemand einholen konnte]{o}.",
  "Die Suppe war so heiß, [dass ich mir die Zunge verbrannte]{o}.",
  "Der Bus war voll, [sodass wir stehen mussten]{o}.",
  "Es war so laut, [dass man nichts verstand]{o}.",
  "Lisa hatte viel geübt, [sodass sie die Prüfung bestand]{o}.",
  "Der Schnee lag so hoch, [dass die Schule ausfiel]{o}.",
  "Tom hat sein Heft vergessen, [sodass er die Hausübung nicht zeigen kann]{o}.",
  "Der Witz war so lustig, [dass alle lachen mussten]{o}.",
  // Stufe 2: Modalsatz
  "[Indem du jeden Tag übst]{m}, wirst du besser.",
  "Er öffnete das Glas, [indem er es unter warmes Wasser hielt]{m}.",
  "Sie verließ den Raum, [ohne dass es jemand bemerkte]{m}.",
  "Er tat so, [als ob er nichts gehört hätte]{m}.",
  "Tom ging an uns vorbei, [ohne zu grüßen]{m}.",
  "Man lernt Vokabeln am besten, [indem man sie laut wiederholt]{m}.",
  "Sie schaut mich an, [als ob ich ein Gespenst wäre]{m}.",
  "Wir kamen ins Ziel, [ohne eine Pause zu machen]{m}.",
  "Lea hilft ihrer Mutter, [indem sie den Tisch deckt]{m}.",
  "Mach es so, [wie ich es dir gezeigt habe]{m}.",
  // Stufe 2: Lokalsatz
  "[Wo früher ein Wald war]{l}, steht heute ein Einkaufszentrum.",
  "Setz dich hin, [wohin du willst]{l}.",
  "Ich warte dort, [wo wir uns gestern getroffen haben]{l}.",
  "Bleib, [wo du bist]{l}!",
  "Er ging dorthin zurück, [woher er gekommen war]{l}.",
  "[Wo sich die zwei Flüsse treffen]{l}, liegt eine kleine Stadt.",
  // Stufe 2: eingeschoben, zwei in einem Satz, Grund oder Gegengrund
  "2|Wir sind, [weil der Bus nicht kam]{k}, zu Fuß gegangen.",
  "2|Die Kinder spielten, [obwohl es schon dunkel war]{z}, noch im Hof.",
  "2|Ich habe, [nachdem ich gegessen hatte]{t}, sofort die Hausübung gemacht.",
  "2|Mama hat, [damit wir nicht frieren]{f}, die Heizung aufgedreht.",
  "2|Der Ausflug wird, [falls es regnet]{b}, verschoben.",
  "2|[Als wir ankamen]{t}, regnete es so stark, [dass wir im Auto blieben]{o}.",
  "2|[Weil Ben verschlafen hatte]{k}, lief er los, [ohne zu frühstücken]{m}.",
  "2|[Obwohl ich müde war]{z}, lernte ich weiter, [damit ich morgen alles weiß]{f}.",
  "2|Er blieb zu Hause, [obwohl er Zeit hatte]{z}.",
  "2|Sie blieb zu Hause, [weil sie keine Zeit hatte]{k}.",
  // Stufe 3: Fallen
  "3|[Immer wenn es donnert]{t}, versteckt sich unser Hund. || „Immer wenn“ heißt „jedes Mal, sobald“: eine Zeit, keine Bedingung.",
  "3|Jedes Mal, [wenn ich anrufe]{t}, ist besetzt. || „Jedes Mal, wenn“ sagt, wann: eine Zeit, keine Bedingung.",
  "3|[Wenn im Sommer die Ferien beginnen]{t}, fahren wir ans Meer. || Die Ferien beginnen sicher: „wenn“ heißt hier „sobald“, eine Zeit, keine Bedingung.",
  "3|[Während wir schliefen]{t}, schneite es die ganze Nacht.",
  "3|Er arbeitete so lange, [bis er fertig war]{t}. || „so lange, bis“ sagt, wie lange: eine Zeit, keine Folge.",
  "3|Wir lachten, [als ob wir den Witz verstanden hätten]{m}. || „als ob“ vergleicht (so, als wäre es so): Art und Weise, keine Zeit.",
  "3|Ich spreche leise, [damit das Baby nicht aufwacht]{f}. || Das ist die Absicht: Das Baby soll nicht aufwachen.",
  "3|Ich sprach leise, [sodass das Baby nicht aufwachte]{o}. || Das ist die Folge: Das Baby wachte wirklich nicht auf.",
  "3|[Da wir schon so lange warten]{k}, gehen wir jetzt. || „da“ heißt hier „weil“.",
  "3|Ich wohne dort, [wo meine Großeltern gewohnt haben]{l}. || Er hängt an keinem Nomen, sondern sagt, wo ich wohne.",
  "3|Ich weiß, [dass du kommst]{n:o}.",
  "3|[Dass du gewonnen hast]{n:s}, freut mich sehr.",
  "3|Weißt du, [ob morgen Schule ist]{n:o}?",
  "3|Das Buch, [das ich gerade lese]{n:a,Buch}, ist spannend.",
  "3|Ich erinnere mich gern an die Zeit, [als wir in Graz wohnten]{n:a,Zeit}. || „als“ sieht nur nach einem Temporalsatz aus.",
  "3|Das ist der Ort, [wo wir uns kennengelernt haben]{n:a,Ort}. || „wo“ sieht nur nach einem Lokalsatz aus.",
  "3|Die Stadt, [in der ich geboren bin]{n:a,Stadt}, liegt am Inn.",
  "3|[Wer zu spät kommt]{n:s}, muss draußen warten.",
  "3|Ich frage mich, [warum er nicht anruft]{n:o}. || „warum“ sieht nach Grund aus, aber der Gliedsatz ist das, was ich mich frage.",
  "3|Sie sagt uns, [wann der Film beginnt]{n:o}. || „wann“ sieht nach Zeit aus, aber der Gliedsatz ist das, was sie sagt.",
  "3|Es ist wichtig, [dass du genug schläfst]{n:s}.",
  "3|[Falls du ihn siehst]{b}, sag ihm, [dass ich warte]{n:o}.",
  "3|[Wenn du willst]{b}, zeige ich dir, [wie man das macht]{n:o}. || „wie“ sieht nach Art und Weise aus, aber der Gliedsatz ist das, was ich dir zeige.",
];

export type AdvStelle = {
  /** der ganze Satz ohne Klammern */
  text: string;
  vor: string;
  /** der Gliedsatz */
  satz: string;
  nach: string;
  art: AdvArt;
  /** bei „kein Adverbialsatz“: Objekt-, Subjekt- oder Attributsatz */
  sonst?: "o" | "s" | "a";
  /** beim Attributsatz das Nomen, an dem er hängt */
  nomen?: string;
  /** der Satz nach ` || ` */
  hinweis?: string;
  stufe: Stufe;
  /** Nummer der Stelle im Satz */
  n: number;
};

const KLAMMER = /\[([^\]]+)\]\{([tkbzfoml]|n:[osa])(?:,([^}]+))?\}/g;
const STANDARD_STUFE: Record<AdvArt, Stufe> = { t: 0, k: 0, b: 0, z: 1, f: 1, o: 1, m: 2, l: 2, n: 3 };

/** Liest eine Zeile: der Satz ohne Klammern und je Gliedsatz, was davor und danach steht. */
export function leseAdvSatz(zeile: string): AdvStelle[] {
  const [kopf, hinweis] = zeile.split(" || ");
  const m = /^([0-3])\|/.exec(kopf);
  const src = m ? kopf.slice(2) : kopf;
  const text = src.replace(KLAMMER, "$1");
  const out: AdvStelle[] = [];
  let versatz = 0;
  let n = 0;
  for (const t of src.matchAll(KLAMMER)) {
    const start = t.index! - versatz;
    versatz += t[0].length - t[1].length;
    const [, satz, etikett, nomen] = t;
    const art = etikett[0] as AdvArt;
    const sonst = art === "n" ? (etikett[2] as "o" | "s" | "a") : undefined;
    // „kein Adverbialsatz“ gibt es nur mit seiner Kachel, also erst ab Stufe 3
    const stufe: Stufe = art === "n" ? 3 : m ? (Number(m[1]) as Stufe) : STANDARD_STUFE[art];
    out.push({ text, vor: text.slice(0, start), satz, nach: text.slice(start + satz.length), art, sonst, nomen, stufe, n: n++ });
  }
  // der Hinweis gehört zum letzten Gliedsatz der Zeile
  if (out.length && hinweis?.trim()) out[out.length - 1].hinweis = hinweis.trim();
  return out;
}

/** Das Bindewort am Anfang des Gliedsatzes, wie man es im Satz sieht: „weil“, „um … zu“, „so …, dass“. */
export function bindewort(s: AdvStelle): string {
  const w = s.satz.split(/\s+/);
  const erstes = w[0].toLowerCase();
  if ((erstes === "um" || erstes === "ohne") && w.at(-1) === "zu") return `${erstes} … zu`;
  if ((erstes === "um" || erstes === "ohne") && w.includes("zu")) return `${erstes} … zu`;
  if (erstes === "als" && w[1] === "ob") return "als ob";
  if ((erstes === "auch" || erstes === "immer") && w[1] === "wenn") return `${erstes} wenn`;
  if (erstes === "ohne" && w[1] === "dass") return "ohne dass";
  if (erstes === "dass" && s.art === "o" && /\bso\s+\S+\s*,\s*$/.test(s.vor)) return "so …, dass";
  if (erstes === "in" && w[1] === "der") return "in der";
  return erstes;
}

/** Ein Relativpronomen am Anfang, auch nach einer Präposition („in der“). */
const RELATIV = /^(?:\S+\s+)?(der|die|das|dem|den|denen|dessen|deren|welche[rsmn]?)\s/i;

/** Die Frage, auf die ein Adverbialsatz dieser Art antwortet. */
const FRAGE: Record<Exclude<AdvArt, "n">, string> = {
  t: "Wann? Seit wann? Wie lange?",
  k: "Warum?",
  b: "Unter welcher Bedingung?",
  z: "Trotz welchen Umstands?",
  f: "Wozu? Mit welcher Absicht?",
  o: "Mit welcher Folge?",
  m: "Wie? Auf welche Weise?",
  l: "Wo? Wohin? Woher?",
};

/** Warum der Gliedsatz diese Art ist: die Frage, das Bindewort und, wo es eine gibt, die Probe. */
export function advRegel(s: AdvStelle): string {
  const bw = bindewort(s);
  let r: string;
  if (s.art === "n") {
    r =
      s.sonst === "a"
        ? `Der Gliedsatz hängt am Nomen „${s.nomen}“ und beschreibt es näher: ein Attributsatz${RELATIV.test(s.satz) ? " (Relativsatz)" : ""}. Er nennt keinen Umstand, also kein Adverbialsatz.`
        : s.sonst === "s"
          ? `Frag „Wer oder was?“: Der Gliedsatz ist das Subjekt (Subjektsatz). Er nennt keinen Umstand, also kein Adverbialsatz.`
          : `Frag „Wen oder was?“: Der Gliedsatz ist das Objekt (Objektsatz). Er nennt keinen Umstand, also kein Adverbialsatz.`;
  } else {
    const was: Record<Exclude<AdvArt, "n">, string> = {
      t: "sagt, wann etwas geschieht",
      k: "nennt den Grund",
      b: "nennt eine Bedingung",
      z: "nennt einen Gegengrund: Es geschieht trotzdem",
      f: "nennt den Zweck, die Absicht",
      o: "nennt die Folge",
      m: "sagt, wie, auf welche Weise",
      l: "sagt, wo, wohin oder woher",
    };
    const probe = s.art === "b" && bw === "wenn" ? " Probe: „falls“ passt." : "";
    const zu = bw === "um … zu" || bw === "ohne … zu" ? " Das ist eine Infinitivgruppe, sie zählt wie ein Gliedsatz." : "";
    r = `„${bw}“ ${was[s.art]} (${FRAGE[s.art]}): ${ADV_NAME[s.art]} (${ADV_SINN[s.art]}).${probe}${zu}`;
  }
  return s.hinweis ? `${r} ${s.hinweis}` : r;
}

/** Eine kleine, feste Zahl aus dem Text: dieselbe Karte hat immer dieselben Kacheln. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Die Kacheln einer Karte, in der festen Reihenfolge: alle Arten bis zur Stufe der Karte; sind es mehr als sechs, die
 * richtige, was man mit ihr verwechselt, auf Stufe 3 „kein Adverbialsatz“ und die übrigen der Reihe nach ab einer
 * Stelle, die vom Satz abhängt.
 */
export function advKacheln(s: AdvStelle): AdvArt[] {
  const moeglich = ADV_ARTEN.filter((a) => KACHEL_AB[a] <= s.stufe);
  if (moeglich.length <= ADV_KACHELN_MAX) return moeglich;
  const wahl = new Set<AdvArt>([s.art]);
  if (s.stufe >= 3) wahl.add("n");
  for (const a of VERWECHSELT[s.art]) if (wahl.size < ADV_KACHELN_MAX && moeglich.includes(a)) wahl.add(a);
  const rest = moeglich.filter((a) => !wahl.has(a));
  const ab = hash(`${s.text}#${s.n}`) % rest.length;
  for (let i = 0; wahl.size < ADV_KACHELN_MAX; i++) wahl.add(rest[(ab + i) % rest.length]);
  return ADV_ARTEN.filter((a) => wahl.has(a));
}

export const advKey = (s: AdvStelle) => `adverbial:${s.text}#${s.n}`;

/** Die Karte zu einem Gliedsatz: der ganze Satz, der Gliedsatz markiert. */
export function advKarte(s: AdvStelle): SpielKarte {
  const name = ADV_NAME[s.art];
  return {
    key: advKey(s),
    form: "kacheln",
    auftrag: "Welcher Adverbialsatz ist markiert?",
    vor: s.vor,
    mitte: s.satz,
    nach: s.nach,
    faecher: advKacheln(s).map((a) => ADV_NAME[a]),
    richtig: name,
    loesung: `„${s.satz}“: ${name}`,
    regel: advRegel(s),
    marke: ADV_SINN[s.art],
    kurz: bindewort(s),
  };
}

/** Alle Karten; die Gliedsätze eines Satzes teilen eine `gruppe`: in einer Runde kommt nur einer davon. */
export function adverbialKandidaten(): { karte: SpielKarte; stufe: Stufe; gruppe: string }[] {
  return ADVERBIAL_SAETZE.flatMap((zeile) => leseAdvSatz(zeile).map((s) => ({ karte: advKarte(s), stufe: s.stufe, gruppe: `adverbial:${s.text}` })));
}
