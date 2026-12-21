/**
 * Lernspiel „das oder dass: welche Art?“ (niko 2026-12-21, Grammatik der Deutsch-Schularbeit von Haoyu und Lukas,
 * 4. Klasse Gymnasium: „sie müssen dass oder das einfügen und erkennen welche art es ist also relativpronomen oder
 * demonstrativ oder artikel“). Ohne KI.
 *
 * Je Lücke zwei Karten gleich hintereinander (eine Kette, `folge` in lib/lernspiele-karten.ts):
 * 1. „das“ oder „dass“ einsetzen (gewischt),
 * 2. die Art des Wortes bestimmen (Kacheln): Artikel, Demonstrativpronomen, Relativpronomen oder Konjunktion.
 *
 * Die Proben aus nikos Erklärung stehen in den Regeln nach einem Fehler: Kommt gleich ein Nomen? Artikel. Passt
 * „welches“? Relativpronomen. Passt „dieses“, und es steht allein? Demonstrativpronomen. Passt nichts davon? „dass“,
 * Konjunktion.
 *
 * Die Sätze stehen unten, das Wort in eckigen Klammern, dahinter in geschweiften Klammern die Art (a Artikel,
 * d Demonstrativpronomen, r Relativpronomen, k Konjunktion) und, wo nötig, ein Nomen: beim Artikel das Nomen, das er
 * begleitet (sonst das Wort gleich danach), beim Relativpronomen das Nomen, auf das es sich bezieht.
 * „Ich weiß, [dass]{k} [das]{a} Buch, [das]{r,Buch} du hast, gut ist.“
 *
 * Stufen: 0 Artikel und „dass“ in einfachen Sätzen; 1 Demonstrativ- und Relativpronomen; 2 Sätze mit Falle (vorn
 * „2|“: „Ich hoffe, das Wetter wird schön.“, mehrere das/dass in einem Satz); 3 andere Wörter mit denselben drei
 * Arten („von dem“, „der“ allein, „welches“): nur die Art, ohne Lücke.
 *
 * Rein (keine Datenbank). Docs: docs/lernspiele.md „das oder dass: welche Art?“.
 */
import type { Stufe } from "./banken-regeln";
import type { SpielKarte } from "./lernspiele-typen";

export const DASART_SKILL = "deutsch.recht.dasdass";
export const DAS_DASS_FAECHER = ["das", "dass"] as const;
export const ART_FAECHER = ["Artikel", "Demonstrativpronomen", "Relativpronomen", "Konjunktion"] as const;
export type DasArt = "a" | "d" | "r" | "k";
const ART_NAME: Record<DasArt, (typeof ART_FAECHER)[number]> = { a: "Artikel", d: "Demonstrativpronomen", r: "Relativpronomen", k: "Konjunktion" };

/** Für die Probe: welche Form von „welcher“ und „dieser“ zum Wort passt. */
const WELCH: Record<string, string> = { das: "welches", dem: "welchem", der: "welcher", die: "welche", den: "welchen", denen: "welchen", welches: "welches", welcher: "welcher", welche: "welche", welchem: "welchem" };
const DIES: Record<string, string> = { das: "dieses", dem: "diesem", der: "dieser", die: "diese", den: "diesen" };

export const DAS_SAETZE: string[] = [
  // Stufe 0: Artikel
  "[Das]{a} Haus ist alt.",
  "Ich sehe [das]{a} Auto.",
  "[Das]{a} Fenster ist offen.",
  "Wir besuchen [das]{a} Museum.",
  "Kannst du mir [das]{a} Salz geben?",
  "[Das]{a} Wetter ist heute schön.",
  "Tom liest [das]{a} Buch bis zum Ende.",
  "Ich habe [das]{a} Spiel gewonnen.",
  "[Das]{a} Mädchen lacht laut.",
  "Er repariert [das]{a} Fahrrad.",
  "[Das]{a,Handy} neue Handy ist teuer.",
  "Wir essen [das]{a} Eis im Park.",
  "Mia packt [das]{a} Heft in die Schultasche.",
  "[Das]{a,Konzert} große Konzert beginnt um acht.",
  // Stufe 0: Konjunktion
  "Ich weiß, [dass]{k} du kommst.",
  "Ich hoffe, [dass]{k} es morgen nicht regnet.",
  "Es ist schön, [dass]{k} ihr da seid.",
  "Mama sagt, [dass]{k} wir leise sein sollen.",
  "Ich glaube, [dass]{k} er recht hat.",
  "Wir freuen uns, [dass]{k} du gewonnen hast.",
  "Er merkt, [dass]{k} sein Handy weg ist.",
  "Sie hofft, [dass]{k} der Test leicht wird.",
  "Es stimmt, [dass]{k} Wale Säugetiere sind.",
  "Ich finde es gut, [dass]{k} du hilfst.",
  "Der Lehrer erklärt, [dass]{k} die Schularbeit am Freitag ist.",
  "Vergiss nicht, [dass]{k} wir morgen Turnen haben.",
  "Lisa erzählt, [dass]{k} sie einen Hund bekommt.",
  "Es ist wichtig, [dass]{k} du genug schläfst.",
  // Stufe 1: Demonstrativpronomen
  "[Das]{d} glaube ich nicht.",
  "[Das]{d} ist mein Bruder.",
  "[Das]{d} habe ich nicht gewusst.",
  "Weißt du [das]{d} schon?",
  "[Das]{d} war ein toller Tag.",
  "Hast du [das]{d} gehört?",
  "[Das]{d} macht Spaß!",
  "Ich verstehe [das]{d} nicht.",
  "[Das]{d} stimmt.",
  "Kannst du [das]{d} noch einmal erklären?",
  "[Das]{d} ist nicht fair!",
  "Wer hat [das]{d} gemacht?",
  "[Das]{d} kostet zehn Euro.",
  "Ben hat [das]{d} schon dreimal gesagt.",
  // Stufe 1: Relativpronomen
  "[Das]{a} Haus, [das]{r,Haus} dort steht, ist alt.",
  "Ich mag [das]{a} Lied, [das]{r,Lied} im Radio läuft.",
  "[Das]{a} Buch, [das]{r,Buch} ich lese, ist spannend.",
  "Wo ist [das]{a} Heft, [das]{r,Heft} auf dem Tisch lag?",
  "[Das]{a} Kind, [das]{r,Kind} dort spielt, ist mein Cousin.",
  "Ich suche [das]{a} Foto, [das]{r,Foto} wir im Urlaub gemacht haben.",
  "Kennst du [das]{a} Mädchen, [das]{r,Mädchen} neben Lisa sitzt?",
  "[Das]{a} Spiel, [das]{r,Spiel} wir gestern gespielt haben, war lustig.",
  "Er zeigt mir [das]{a} Video, [das]{r,Video} er gedreht hat.",
  "Wir sehen [das]{a} Schiff, [das]{r,Schiff} langsam in den Hafen fährt.",
  "[Das]{a} Problem, [das]{r,Problem} du hast, ist leicht zu lösen.",
  "Ich kaufe [das]{a} T-Shirt, [das]{r,T-Shirt} mir am besten gefällt.",
  "Ein Geschenk, [das]{r,Geschenk} von Herzen kommt, freut jeden.",
  "Siehst du [das]{a} Licht, [das]{r,Licht} im Flur brennt?",
  "Ein Pferd, [das]{r,Pferd} hinkt, darf nicht laufen.",
  // Stufe 2: Fallen und mehrere in einem Satz
  "2|Ich weiß, [dass]{k} [das]{a} Buch, [das]{r,Buch} du hast, gut ist. [Das]{d} sagt jeder.",
  "2|Ich hoffe, [das]{a} Wetter wird schön.",
  "2|Er sagt, [das]{d} stimmt nicht.",
  "2|Er kommt zu spät, [das]{d} ärgert mich.",
  "2|[Dass]{k} du gewonnen hast, freut mich sehr.",
  "2|[Dass]{k} [das]{a} Konzert ausfällt, ist schade.",
  "2|Glaubst du, [dass]{k} [das]{d} stimmt?",
  "2|Ich weiß, [dass]{k} [das]{a} Auto, [das]{r,Auto} dort parkt, unserem Nachbarn gehört.",
  "2|[Das]{a} Bild, [das]{r,Bild} an der Wand hängt, zeigt, [dass]{k} der Maler Talent hat.",
  "2|Mama meint, [dass]{k} [das]{a} Essen gleich fertig ist.",
  "2|[Das]{d} ist [das]{a} Buch, [das]{r,Buch} ich dir empfohlen habe.",
  "2|Es ist klar, [dass]{k} [das]{d} so nicht weitergeht.",
  "2|Wir wussten nicht, [dass]{k} [das]{a} Museum am Montag geschlossen hat.",
  "2|Er erzählt, [dass]{k} er [das]{a} Rennen gewonnen hat.",
  "2|Ich weiß nicht, ob [das]{d} reicht.",
  "2|Sie hat gesagt, [das]{d} sei kein Problem.",
  "2|Weißt du, [dass]{k} [das]{a} Kino heute gratis ist?",
  "2|Ist [das]{d} [das]{a} Heft, [das]{r,Heft} du suchst?",
  "2|[Das]{a} Gute daran ist, [dass]{k} wir morgen frei haben.",
  "2|Ich glaube, [das]{a} Spiel fängt gleich an.",
  // Stufe 3: dieselben drei Arten bei anderen Wörtern (von dem, der allein, welches)
  "Ich habe von [dem]{a,Film} Film gehört.",
  "Der Film, von [dem]{r,Film} ich erzählt habe, läuft heute.",
  "Von [dem]{d} weiß ich nichts.",
  "[Der]{d} ist nett.",
  "[Die]{d} kenne ich nicht.",
  "Das Buch, [welches]{r,Buch} ich lese, ist spannend.",
  "Der Mann, [der]{r,Mann} dort wartet, ist mein Onkel.",
  "Die Frau, [die]{r,Frau} neben uns wohnt, ist Ärztin.",
  "Mit [dem]{d} spiele ich nicht mehr.",
  "Er ist der Freund, mit [dem]{r,Freund} ich Fußball spiele.",
  "Wir fahren mit [dem]{a} Zug nach Graz.",
  "Die Kinder, [denen]{r,Kinder} ich helfe, sind nett.",
  "[Den]{d} habe ich schon gesehen.",
  "Gib mir bitte [den]{a} Stift.",
  "Das Haus, in [dem]{r,Haus} ich wohne, ist alt.",
  "Das Fahrrad, [welches]{r,Fahrrad} im Hof steht, ist neu.",
  "Der Kuchen, [den]{r,Kuchen} Oma gebacken hat, schmeckt super.",
  "Ich helfe [der]{a} Lehrerin.",
];

export type DasStelle = {
  /** der Satz ohne Klammern, alle Wörter eingesetzt */
  text: string;
  vor: string;
  wort: string;
  nach: string;
  art: DasArt;
  /** beim Artikel das begleitete Nomen, beim Relativpronomen das Nomen davor */
  nomen?: string;
  stufe: Stufe;
  /** Nummer der Stelle im Satz */
  n: number;
};

const KLAMMER = /\[([^\]]+)\]\{([adrk])(?:,([^}]+))?\}/g;
const klein = (w: string) => w.toLowerCase();
export const istDasDass = (wort: string) => klein(wort) === "das" || klein(wort) === "dass";

/** Liest einen Satz: Text ohne Klammern und je markiertem Wort, was davor und danach steht. */
export function leseDasSatz(zeile: string): DasStelle[] {
  const m = /^([0-3])\|/.exec(zeile);
  const src = m ? zeile.slice(2) : zeile;
  const text = src.replace(KLAMMER, "$1");
  const out: DasStelle[] = [];
  let versatz = 0;
  let n = 0;
  for (const t of src.matchAll(KLAMMER)) {
    const start = t.index! - versatz;
    versatz += t[0].length - t[1].length;
    const [, wort, a, nomen] = t;
    const art = a as DasArt;
    const nach = text.slice(start + wort.length);
    const naechstes = nach.trim().split(/[\s,.!?;:]+/)[0] || undefined;
    const stufe: Stufe = !istDasDass(wort) ? 3 : m ? (Number(m[1]) as Stufe) : art === "a" || art === "k" ? 0 : 1;
    out.push({ text, vor: text.slice(0, start), wort, nach, art, nomen: nomen ?? (art === "a" ? naechstes : undefined), stufe, n: n++ });
  }
  return out;
}

/** Der erste Satz um die Stelle, mit einem anderen Wort an ihrer Stelle (für die Probe mit „welches“). */
function probe(s: DasStelle, ersatz: string): string {
  const vor = s.vor.split(/(?<=[.!?])\s+/).pop() ?? s.vor;
  const nach = s.nach.split(/(?<=[.!?])\s/)[0] ?? s.nach;
  const e = s.vor.trim() === "" || /[.!?]\s*$/.test(s.vor) ? ersatz[0].toUpperCase() + ersatz.slice(1) : ersatz;
  return `${vor}${e}${nach}`.trim().replace(/[.!?]$/, "");
}

/** Warum man hier „das“ oder „dass“ schreibt, mit der Probe. */
export function schreibRegel(s: DasStelle): string {
  if (s.art === "k") return `Probe: „${probe(s, "welches")}“ ergibt keinen Sinn, „dieses“ passt auch nicht. Dann ist es die Konjunktion „dass“ mit zwei s.`;
  if (s.art === "a") return `Gleich danach kommt das Nomen „${s.nomen}“: Artikel. Er schreibt sich „das“ mit einem s.`;
  if (s.art === "r") return `„welches“ passt, und es bezieht sich auf „${s.nomen}“: Relativpronomen. Es schreibt sich „das“ mit einem s.`;
  return `„dieses“ passt, und es steht allein, ohne Nomen: Demonstrativpronomen. Es schreibt sich „das“ mit einem s.`;
}

/** Warum das Wort diese Art ist, mit der Probe. */
export function artRegel(s: DasStelle): string {
  const w = klein(s.wort);
  const welch = WELCH[w] ?? "welches";
  const dies = DIES[w] ?? "dieses";
  if (s.art === "k") return `Weder „dieses“ noch „welches“ passt („${probe(s, "welches")}“ ergibt keinen Sinn). „dass“ verbindet den Hauptsatz mit dem Nebensatz: Konjunktion (Bindewort).`;
  if (s.art === "a") return `Nach „${s.wort}“ kommt gleich das Nomen „${s.nomen}“, und „${s.wort}“ begleitet es: Artikel.`;
  if (s.art === "r") {
    const statt = w === welch ? "" : ` (man kann „${welch}“ einsetzen)`;
    return `„${s.wort}“ beginnt einen Nebensatz und bezieht sich auf „${s.nomen}“ davor${statt}. Vorher steht ein Beistrich, das Verb steht am Ende: Relativpronomen.`;
  }
  return `„${s.wort}“ steht allein, ohne Nomen, und zeigt auf etwas. Man kann „${dies}“ einsetzen: Demonstrativpronomen (hinweisendes Fürwort).`;
}

export const dasKey = (s: DasStelle, was: "w" | "a") => `dasart:${s.text}#${s.n}${was}`;

/** Die Karte „Welche Art?“ zu einer Stelle: der ganze Satz, das Wort markiert. */
export function artKarte(s: DasStelle): SpielKarte {
  const name = ART_NAME[s.art];
  return {
    key: dasKey(s, "a"),
    form: "kacheln",
    auftrag: `Welche Art ist „${klein(s.wort)}“ hier?`,
    vor: s.vor,
    mitte: s.wort,
    nach: s.nach,
    faecher: [...ART_FAECHER],
    richtig: name,
    loesung: `„${s.wort}“: ${name}`,
    regel: artRegel(s),
    marke: name,
    kurz: s.wort,
  };
}

/** Die Karte „das oder dass?“ zu einer Stelle: die anderen Stellen des Satzes sind schon eingesetzt. */
export function schreibKarte(s: DasStelle): SpielKarte {
  const richtig = klein(s.wort);
  return {
    key: dasKey(s, "w"),
    form: "wischen",
    auftrag: "das oder dass?",
    vor: s.vor,
    nach: s.nach,
    faecher: [...DAS_DASS_FAECHER],
    richtig,
    einsatz: s.wort,
    loesung: s.text,
    regel: schreibRegel(s),
    marke: ART_NAME[s.art],
    kurz: `${s.wort} ${s.nach.trim().split(/[\s,.!?]/)[0] ?? ""}`.trim(),
  };
}

/**
 * Je Stelle eine Kette: bei „das“ und „dass“ erst einsetzen, dann die Art; bei anderen Wörtern („von dem“) nur die Art.
 * Die Stellen eines Satzes teilen eine `gruppe`: in einer Runde kommt nur eine davon.
 */
export function dasArtKandidaten(): { karte: SpielKarte; stufe: Stufe; gruppe: string; folge?: SpielKarte[] }[] {
  return DAS_SAETZE.flatMap((zeile) =>
    leseDasSatz(zeile).map((s) =>
      istDasDass(s.wort) ? { karte: schreibKarte(s), stufe: s.stufe, gruppe: `dasart:${s.text}`, folge: [artKarte(s)] } : { karte: artKarte(s), stufe: s.stufe, gruppe: `dasart:${s.text}` },
    ),
  );
}
