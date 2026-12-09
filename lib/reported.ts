/**
 * „Reported Speech“ (niko 2026-12-09: „sie müssen auch reported speech lernen, mach dazu auch ein Spiel“, für zwei
 * Schüler der 4. Klasse mit MORE! 4). Gebaut wie „Funktionen verstehen“ (lib/funktionen.ts): hochwertig, für Jahre,
 * zum Begreifen und Üben. Acht Kapitel, jedes läuft gleich ab: zuerst selbst ausprobieren (den Moment des Erzählens
 * auf dem Zeitstrahl nach hinten ziehen und sehen, wie sich der Satz ändert; antippen, wer mit „I“ gemeint ist), dann
 * „Verstanden?“ (Antwort wählen, Wörter finden, Satz bauen, Satz schreiben), am Ende die Merksätze.
 *
 * Jede Wortart hat überall dieselbe Farbe: die Zeit (das Verb) blau, die Person (Pronomen) orange, Zeit- und
 * Ortswörter grün, das Gerüst (that, if, to) violett; was wegfällt (do, don't), ist grau durchgestrichen.
 *
 * Rein (ohne Datenbank, ohne KI), damit es auch im Browser läuft: components/lernen/reported/. Alle Sätze sind von
 * Hand geschrieben; in den Sätzen stehen die farbigen Wörter in Klammern: „{p|I} {z|am} tired {w|today}.“ Das n-te
 * Wort einer Farbe in der direkten Rede gehört zum n-ten derselben Farbe im Bericht. „$N“, „$er“, „$ihn“, „$sein“
 * werden zur Person, die spricht (Emma, she, her, her). Mehrere richtige Fassungen mit Schrägstrich: „{w|the next
 * day/the following day}“.
 *
 * Am Server (lib/lernspiele.ts) ist jede „Verstanden?“-Frage eine Karte `rs:<kapitel>:<schritt>`, „ja“ = beim
 * ersten Versuch, „fast“ = später geschafft. Ein Kapitel gilt als verstanden, wenn in einer Runde alle seine Fragen
 * geschafft sind. Es gilt die Schulregel (die Zeit rückt zurück), wie sie bei der Schularbeit verlangt wird.
 */
import type { SpielKarte } from "./lernspiele-typen";

export const RS_TITEL = "Reported Speech";
export const GLEICH = "ja";
export const SPAETER = "fast";
/** Aussagen (Kapitel 1 bis 5 und 8) und Fragen, Bitten, Befehle (6 und 7): die zwei Fähigkeiten im Lehrplan */
export const RS_SKILL = "englisch.grammar.reported";
export const RS_SKILL_FRAGEN = "englisch.grammar.reported-questions";

export type Rng = () => number;

/** z Zeit (Verb), p Person (Pronomen), w wann und wo, b Bindewort und Gerüst (that, if, to), x fällt weg (do, don't) */
export type Kat = "z" | "p" | "w" | "b" | "x";
export const KAT_NAME: Record<Kat, string> = { z: "Zeit", p: "Person", w: "Wann und wo", b: "Gerüst", x: "fällt weg" };

/** Ein Wort (oder eine Wortgruppe) eines Satzes. `kleb`: ohne Leerzeichen davor (Satzzeichen). */
export type Teil = { t: string; k?: Kat; alt?: string[]; kleb?: boolean };

export type Person = { name: string; er: "he" | "she"; ihn: "him" | "her"; sein: "his" | "her" };
const SIE = (name: string): Person => ({ name, er: "she", ihn: "her", sein: "her" });
const ER = (name: string): Person => ({ name, er: "he", ihn: "him", sein: "his" });
export const PERSONEN: Person[] = [SIE("Emma"), ER("Tom"), SIE("Mia"), ER("Ben"), SIE("Sarah"), ER("Jack"), SIE("Lily"), ER("Noah"), SIE("Zoe"), ER("Leo")];

export type FallArt = "aussage" | "frage" | "jn" | "befehl";

/** Ein Satz, wie er geschrieben ist: direkte Rede, Bericht (mit Einleitung vor dem Strich), Lücke, typische Fehler. */
export type Fall = {
  id: string;
  art: FallArt;
  d: string;
  r: string;
  /** welches Wort im Bericht die Lücke ist: Farbe und das wievielte dieser Farbe */
  l: [Kat, number];
  /** falsche Antworten für die Lücke, jede mit ihrem Tipp */
  f: [string, string][];
  /** nein: das Wort aus der direkten Rede ist keine falsche Antwort (must, may bleiben im echten Englisch oft) */
  auto: boolean;
  /** der Satz nach der richtigen Antwort */
  regel: string;
};

/** Ein Fall für eine bestimmte Person: so steht er auf der Bühne. */
export type Satz = { id: string; art: FallArt; wer: Person; direkt: Teil[]; ein: string; bericht: Teil[] };

// ---------- Sätze lesen ----------

/** „{p|I} {z|am} tired.“ → Teile; Satzzeichen stehen allein und kleben am Wort davor. */
export function teile(text: string): Teil[] {
  const out: Teil[] = [];
  const re = /\{([zpwbx])\|([^}]+)\}|([^\s{}]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[1]) {
      const [t, ...alt] = m[2].split("/");
      out.push({ t, k: m[1] as Kat, ...(alt.length ? { alt } : {}) });
      continue;
    }
    const p = /^(.*?)([.,!?]+)$/.exec(m[3]);
    if (!p) out.push({ t: m[3] });
    else {
      if (p[1]) out.push({ t: p[1] });
      out.push({ t: p[2], kleb: true });
    }
  }
  return out;
}

/** Die Teile als Satz. */
export const alsText = (ts: Teil[]) => ts.map((t, i) => (i && !t.kleb ? " " : "") + t.t).join("");

export function fuelle(text: string, wer: Person): string {
  return text.replace(/\$N/g, wer.name).replace(/\$er/g, wer.er).replace(/\$ihn/g, wer.ihn).replace(/\$sein/g, wer.sein);
}

/** „Emma said that | she was tired.“: Einleitung und Bericht (der Strich in „{p|she}“ ist keiner). */
const trenne = (text: string): [string, string] => {
  const i = text.indexOf(" | ");
  return [text.slice(0, i).trim(), text.slice(i + 3).trim()];
};

export function satzVon(f: Fall, wer: Person): Satz {
  const [ein, rest] = trenne(fuelle(f.r, wer));
  return { id: f.id, art: f.art, wer, direkt: teile(f.d), ein, bericht: teile(rest) };
}

/** Die Wörter derselben Farbe gehören zusammen: das n-te der direkten Rede zum n-ten im Bericht. */
export function paare(s: Satz): { k: Kat; d: Teil; r: Teil; di: number; ri: number }[] {
  const out: { k: Kat; d: Teil; r: Teil; di: number; ri: number }[] = [];
  for (const k of ["p", "z", "w"] as Kat[]) {
    const ds = s.direkt.map((t, i) => ({ t, i })).filter((x) => x.t.k === k);
    const rs = s.bericht.map((t, i) => ({ t, i })).filter((x) => x.t.k === k);
    for (let n = 0; n < Math.min(ds.length, rs.length); n++) out.push({ k, d: ds[n].t, r: rs[n].t, di: ds[n].i, ri: rs[n].i });
  }
  return out;
}

/** Klein, außer „I“ (für Antworten und Steine, die aus dem Satzanfang kommen). */
export const klein = (w: string) => (w === "I" || w.startsWith("I ") || w.startsWith("I'") ? w : w.charAt(0).toLowerCase() + w.slice(1));
const gleichesWort = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Hat sich das Wort geändert? (Satzanfang groß oder klein zählt nicht.) */
export const geaendert = (p: { d: Teil; r: Teil }) => !gleichesWort(p.d.t, p.r.t);

// ---------- Antworten vergleichen ----------

const KURZ: [RegExp, string][] = [
  [/\bwon't\b/g, "will not"],
  [/\bcan't\b/g, "can not"],
  [/\bcannot\b/g, "can not"],
  [/\b(did|was|were|had|would|could|should|is|are|do|does|has|have|might|must)n't\b/g, "$1 not"],
];

/** Für den Vergleich: klein, ohne Satzzeichen und Anführungszeichen, Kurzformen ausgeschrieben. */
export function norm(s: string): string {
  let n = s
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[“”„"«»]/g, " ")
    .replace(/[.!?,;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (const [re, zu] of KURZ) n = n.replace(re, zu);
  return n;
}

/** Alle richtigen Fassungen des Berichts (ohne Einleitung), für den Vergleich. */
export function loesungen(s: Satz): string[] {
  let alle: string[][] = [[]];
  for (const t of s.bericht) {
    if (t.kleb) continue;
    const formen = [t.t, ...(t.alt ?? [])];
    alle = alle.flatMap((a) => formen.map((f) => [...a, f]));
  }
  return alle.map((a) => norm(a.join(" ")));
}

/** Der Bericht, wie man ihn zeigt: die erste Fassung, mit Punkt. */
export const loesungText = (s: Satz) => `${s.ein} ${alsText(s.bericht)}`;

const hat = (n: string, w: string) => ` ${n} `.includes(` ${norm(w)} `);
const hatEins = (n: string, t: Teil) => [t.t, ...(t.alt ?? [])].some((w) => hat(n, w));

/** Was jemand geschrieben oder gelegt hat, ohne die Einleitung („Emma said that“), falls sie mitgeschrieben wurde. */
function ohneEinleitung(s: Satz, eingabe: string): string {
  let n = norm(eingabe);
  const ein = norm(s.ein);
  const ohneThat = ein.replace(/ that$/, "");
  if (n.startsWith(`${ein} `)) n = n.slice(ein.length + 1);
  else if (n.startsWith(`${ohneThat} `)) n = n.slice(ohneThat.length + 1);
  if (s.art === "aussage" && n.startsWith("that ")) n = n.slice(5);
  return n;
}

export type Urteil = { ok: true } | { ok: false; tipp: string };

/**
 * Stimmt der Bericht? Wenn nicht, sagt der Tipp, welche Art Wort noch nicht passt (ohne die Lösung zu verraten):
 * zuerst das Gerüst (to, if, Wortstellung), dann Person, Zeit, Zeit- und Ortswörter.
 */
export function pruefe(s: Satz, eingabe: string): Urteil {
  const n = ohneEinleitung(s, eingabe);
  const N = s.wer.name;
  if (!n) return { ok: false, tipp: "Hier steht noch nichts." };
  if (loesungen(s).includes(n)) return { ok: true };
  const tipp = (t: string): Urteil => ({ ok: false, tipp: t });
  const soll = loesungen(s)[0];

  if (s.art === "befehl") {
    const verneint = s.bericht.some((t) => t.k === "b" && t.t.startsWith("not"));
    if (hat(n, "do not")) return tipp("„don't“ gibt es nur in der direkten Rede. Im Bericht: not to + Grundform.");
    if (hat(n, "that")) return tipp("Bitten und Befehle berichtet man ohne that: to + Grundform.");
    if (!hat(n, "to")) return tipp("Im Bericht braucht der Befehl „to“: to + Grundform.");
    if (verneint && !hat(n, "not to")) return tipp("Verneint heißt es „not to“ + Grundform, in dieser Reihenfolge.");
  }
  if (s.art === "frage" || s.art === "jn") {
    // wer „do“ wegnimmt und dafür „did“ schreibt, hat es auch nicht weggelassen
    const mitDo = s.direkt.some((t) => t.k === "x");
    if (mitDo && ["do", "does", "did"].some((w) => hat(n, w) && !hat(soll, w))) return tipp("do, does und did fallen im Bericht weg.");
    if (s.art === "jn" && !hat(n, "if") && !hat(n, "whether")) return tipp("Eine Ja-Nein-Frage beginnt im Bericht mit „if“ (oder „whether“).");
    if (s.art === "jn" && hat(n, "that")) return tipp("„that“ steht bei Aussagen. Bei einer Ja-Nein-Frage: if.");
    // Wortstellung: im Bericht kommt die Person (oder Sache) vor dem Verb
    const zi = s.bericht.findIndex((t) => t.k === "z");
    const davor = zi > 0 ? s.bericht[zi - 1] : null;
    if (davor && davor.k !== "b") {
      const woerter = n.split(" ");
      const verb = paare(s).find((p) => p.k === "z");
      const formen = [s.bericht[zi].t, ...(verb ? [verb.d.t] : [])].map((w) => norm(w).split(" ")[0]);
      const posVerb = woerter.findIndex((w) => formen.includes(w));
      const posDavor = woerter.lastIndexOf(norm(davor.t).split(" ").slice(-1)[0]);
      if (posVerb >= 0 && posDavor >= 0 && posVerb < posDavor) return tipp("Im Bericht steht die Frage wie ein Aussagesatz: zuerst wer oder was, dann das Verb.");
    }
  }
  for (const p of paare(s)) {
    if (!geaendert(p) || hatEins(n, p.r)) continue;
    if (!hat(n, p.d.t)) continue;
    if (p.k === "p") return tipp(`„${p.d.t}“ hat ${N} gesagt. Wer ist gemeint, wenn du es erzählst?`);
    if (p.k === "z") return tipp(`„${klein(p.d.t)}“ hat ${N} gesagt. Beim Erzählen rückt die Zeit einen Schritt zurück.`);
    return tipp(`„${klein(p.d.t)}“ stimmt nur aus der Sicht von ${N}. Wie heißt es im Rückblick?`);
  }
  const fehlt = paare(s).find((p) => geaendert(p) && !hatEins(n, p.r));
  if (fehlt?.k === "z") return tipp("Schau auf das Verb: Die Zeit rückt genau einen Schritt zurück. Stimmt die Form?");
  if (fehlt?.k === "p") return tipp("Schau auf die Pronomen: Wer ist jeweils gemeint?");
  if (fehlt?.k === "w") return tipp("Schau auf das Zeit- oder Ortswort: Wie heißt es im Rückblick?");
  if (n.split(" ").length !== soll.split(" ").length) return tipp("Fast. Da fehlt ein Wort, oder eines ist zu viel.");
  return tipp("Fast. Vergleiche Wort für Wort: Reihenfolge und Schreibweise.");
}

// ---------- Die Sätze ----------

type Mehr = { l?: [Kat, number]; auto?: boolean; ein?: string };
/** Ein Pool: gleiche Art, gleiche Regel, Lücke bei derselben Farbe. */
function pool(name: string, art: FallArt, ein: string, l: [Kat, number], regel: string, zeilen: [string, string, [string, string][], Mehr?][]): Fall[] {
  return zeilen.map(([d, r, f, mehr], i) => ({ id: `${name}${i + 1}`, art, d, r: `${mehr?.ein ?? ein} | ${r}`, l: mehr?.l ?? l, f, auto: mehr?.auto ?? true, regel }));
}

const SAID = "$N said that";
const TOLD = "$N told me that";
const ASKED = "$N asked me";

// Fehlertexte, die oft vorkommen
const NUR_EINER = "Nur einen Schritt zurück, nicht zwei.";
const NOCH_JETZT = "Das ist noch Gegenwart. Die Zeit rückt zurück.";
const GRUNDFORM = (w: string) => `Nach „${w}“ steht die Grundform.`;
const DRITTE = (v: string) => `Nach had steht die 3. Form: ${v}.`;
const EINE = "$N ist nur eine Person.";
const DU = "„you“ wäre die Person, mit der du gerade sprichst.";

/** Kapitel 2: I, my, we, our, you, your */
const P_ICH = pool("pi", "aussage", SAID, ["p", 0], "Du erzählst über $N, also mit he oder she.", [
  ["{p|I} {z|am} tired.", "{p|$er} {z|was} tired.", [["they", EINE], ["you", DU]]],
  ["{p|I} {z|have} a cat.", "{p|$er} {z|had} a cat.", [["they", EINE], ["you", DU]]],
  ["{p|I} {z|want} an ice cream.", "{p|$er} {z|wanted} an ice cream.", [["they", EINE], ["you", DU]]],
  ["{p|I} {z|am} from Vienna.", "{p|$er} {z|was} from Vienna.", [["they", EINE], ["you", DU]]],
]);
const P_MEIN = pool("pm", "aussage", SAID, ["p", 1], "my und me meinen die Person, die spricht.", [
  ["{p|I} {z|love} {p|my} dog.", "{p|$er} {z|loved} {p|$sein} dog.", [["their", "Der Hund gehört nur $N."], ["your", "„your“ hieße: Er gehört der Person, mit der du sprichst."]]],
  ["{p|My} room {z|is} a mess.", "{p|$sein} room {z|was} a mess.", [["their", "Das Zimmer gehört nur $N."], ["your", "„your“ hieße: Es gehört der Person, mit der du sprichst."]], { l: ["p", 0] }],
  ["{p|I} {z|can't find} {p|my} phone.", "{p|$er} {z|couldn't find/could not find} {p|$sein} phone.", [["their", "Das Handy gehört nur $N."], ["your", "„your“ hieße: Es gehört der Person, mit der du sprichst."]]],
  ["{p|My} friends {z|are waiting} for {p|me}.", "{p|$sein} friends {z|were waiting} for {p|$ihn}.", [["them", "Die Freunde warten auf $N, also auf eine Person."], ["you", DU]]],
]);
const P_WIR = pool("pw", "aussage", SAID, ["p", 0], "we, us und our sind mehrere: they, them, their.", [
  ["{p|We} {z|are} hungry.", "{p|they} {z|were} hungry.", [["$er", "„we“ sind mehrere: $N und noch jemand."], ["you", DU]]],
  ["{p|We} {z|love} {p|our} new house.", "{p|they} {z|loved} {p|their} new house.", [["there", "„there“ ist ein Ort. Wem etwas gehört: their."], ["$sein", "Das Haus gehört allen, nicht nur $N."]], { l: ["p", 1] }],
  ["The teacher {z|gave} {p|us} a test.", "the teacher {z|had given} {p|them} a test.", [["they", "Nach dem Verb steht die Objektform: them."], ["$ihn", "„us“ sind mehrere."]]],
  ["{p|Our} team {z|is} the best.", "{p|their} team {z|was} the best.", [["there", "„there“ ist ein Ort. Wem etwas gehört: their."], ["they", "„they“ sind die Personen. Wem etwas gehört: their."]]],
]);
const P_DU = pool("pd", "aussage", TOLD, ["p", 0], "$N hat mit dir gesprochen.", [
  ["{p|You} {z|are} right.", "{p|I} {z|was} right.", [["$er", "$N spricht mit dir. „you“ bist also du."], ["they", "$N spricht nur mit dir."]]],
  ["{p|I} {z|like} {p|your} jacket.", "{p|$er} {z|liked} {p|my} jacket.", [["$sein", "$N hat „your“ zu dir gesagt: Die Jacke gehört dir."], ["me", "„me“ ist die Person. Wem etwas gehört: my."]], { l: ["p", 1] }],
  ["{p|I} {z|will help} {p|you}.", "{p|$er} {z|would help} {p|me}.", [["I", "Nach dem Verb steht die Objektform: me."], ["$ihn", "$N hilft dir, nicht sich selbst."]], { l: ["p", 1] }],
  ["{p|You} {z|can use} {p|my} pen.", "{p|I} {z|could use} {p|$sein} pen.", [["$er", "$N spricht mit dir. „you“ bist also du."], ["me", "Vor dem Verb steht I, nicht me."]]],
]);
const P_FINDE = pool("pf", "aussage", SAID, ["p", 0], "", [
  ["{p|I} {z|can't find} {p|my} phone in {p|our} car.", "{p|$er} {z|couldn't find/could not find} {p|$sein} phone in {p|their} car.", []],
  ["{p|We} {z|are taking} {p|our} dog to {p|my} grandma.", "{p|they} {z|were taking} {p|their} dog to {p|$sein} grandma.", []],
  ["{p|I} {z|will show} {p|you} {p|my} photos.", "{p|$er} {z|would show} {p|me} {p|$sein} photos.", [], { ein: TOLD }],
]);

/** Kapitel 3: Present wird Past */
const Z_BE = pool("zb", "aussage", SAID, ["z", 0], "am und is werden was, are wird were.", [
  ["{p|I} {z|am} hungry.", "{p|$er} {z|was} hungry.", [["were", "Bei he und she heißt es was."]]],
  ["{p|My} brother {z|is} ill.", "{p|$sein} brother {z|was} ill.", [["were", "Ein Bruder, eine Person: was."]]],
  ["{p|We} {z|are} late.", "{p|they} {z|were} late.", [["was", "Bei they heißt es were."]]],
  ["The film {z|is} boring.", "the film {z|was} boring.", [["has been", "Aus is wird einfach das Past Simple."]]],
  ["{p|My} parents {z|are} at work.", "{p|$sein} parents {z|were} at work.", [["was", "Zwei Personen: were."]]],
  ["{p|I} {z|am} not ready.", "{p|$er} {z|was} not ready.", [["were", "Bei he und she heißt es was."]]],
]);
const Z_PRAES = pool("zp", "aussage", SAID, ["z", 0], "Present Simple wird Past Simple.", [
  ["{p|I} {z|like} horses.", "{p|$er} {z|liked} horses.", [["likes", NOCH_JETZT]]],
  ["{p|I} {z|live} in Graz.", "{p|$er} {z|lived} in Graz.", [["has lived", "Present Simple wird Past Simple, ohne has."]]],
  ["{p|I} {z|go} to school by bus.", "{p|$er} {z|went} to school by bus.", [["goed", "go ist unregelmäßig: go, went, gone."]]],
  ["{p|My} sister {z|plays} the guitar.", "{p|$sein} sister {z|played} the guitar.", [["has played", "Present Simple wird Past Simple, ohne has."]]],
  ["{p|I} {z|have} a new phone.", "{p|$er} {z|had} a new phone.", [["has", NOCH_JETZT]]],
  ["{p|We} {z|need} more time.", "{p|they} {z|needed} more time.", [["were needing", "Keine Verlaufsform: einfach Past Simple."]]],
  ["{p|I} {z|know} the answer.", "{p|$er} {z|knew} the answer.", [["knowed", "know ist unregelmäßig: know, knew, known."]]],
  ["{p|I} {z|want} to be a vet.", "{p|$er} {z|wanted} to be a vet.", [["wants", NOCH_JETZT]]],
]);
const Z_NICHT = pool("zn", "aussage", SAID, ["z", 0], "don't und doesn't werden didn't, danach bleibt die Grundform.", [
  ["{p|I} {z|don't like} spinach.", "{p|$er} {z|didn't like/did not like} spinach.", [["doesn't like", NOCH_JETZT], ["didn't liked", GRUNDFORM("didn't")]]],
  ["{p|My} dog {z|doesn't bite}.", "{p|$sein} dog {z|didn't bite/did not bite}.", [["didn't bit", GRUNDFORM("didn't")]]],
  ["{p|I} {z|don't know} the way.", "{p|$er} {z|didn't know/did not know} the way.", [["doesn't know", NOCH_JETZT], ["didn't knew", GRUNDFORM("didn't")]]],
  ["{p|We} {z|don't have} any homework.", "{p|they} {z|didn't have/did not have} any homework.", [["hadn't have", "Verneinung im Past Simple: didn't + Grundform."]]],
  ["{p|I} {z|am not} tired.", "{p|$er} {z|wasn't/was not} tired.", [["didn't be", "Bei be braucht man kein did: was not."], ["weren't", "Bei he und she: wasn't."]]],
]);
const Z_VERLAUF = pool("zv", "aussage", SAID, ["z", 0], "Die Verlaufsform bleibt, nur be rückt zurück: was oder were + -ing.", [
  ["{p|I} {z|am reading} a book.", "{p|$er} {z|was reading} a book.", [["read", "Die Verlaufsform bleibt: was + -ing."], ["is reading", NOCH_JETZT]]],
  ["{p|We} {z|are watching} a film.", "{p|they} {z|were watching} a film.", [["was watching", "Bei they heißt es were."], ["watched", "Die Verlaufsform bleibt: were + -ing."]]],
  ["{p|My} mum {z|is cooking} dinner.", "{p|$sein} mum {z|was cooking} dinner.", [["cooked", "Die Verlaufsform bleibt: was + -ing."]]],
  ["It {z|is raining}.", "it {z|was raining}.", [["rained", "Die Verlaufsform bleibt: was + -ing."], ["has been raining", NUR_EINER]]],
  ["{p|I} {z|am waiting} for the bus.", "{p|$er} {z|was waiting} for the bus.", [["waited", "Die Verlaufsform bleibt: was + -ing."], ["were waiting", "Bei he und she heißt es was."]]],
]);

/** Kapitel 4: Past und Present Perfect werden Past Perfect, will wird would, can wird could */
const Z_PAST = pool("za", "aussage", SAID, ["z", 0], "Past Simple wird Past Perfect: had + 3. Form.", [
  ["{p|I} {z|lost} {p|my} keys.", "{p|$er} {z|had lost} {p|$sein} keys.", [["has lost", "Past Perfect heißt had + 3. Form, nicht has."], ["had lose", DRITTE("lose, lost, lost")]]],
  ["{p|I} {z|saw} a great film.", "{p|$er} {z|had seen} a great film.", [["had saw", DRITTE("see, saw, seen")], ["has seen", "Past Perfect heißt had + 3. Form, nicht has."]]],
  ["{p|We} {z|won} the match.", "{p|they} {z|had won} the match.", [["have won", "Past Perfect heißt had + 3. Form, nicht have."], ["had win", DRITTE("win, won, won")]]],
  ["{p|I} {z|went} to London.", "{p|$er} {z|had gone/had been} to London.", [["had went", DRITTE("go, went, gone")]]],
  ["{p|I} {z|was} ill.", "{p|$er} {z|had been} ill.", [["had was", DRITTE("be, was, been")], ["has been", "Past Perfect heißt had + 3. Form, nicht has."]]],
  ["{p|I} {z|didn't see} the sign.", "{p|$er} {z|hadn't seen/had not seen} the sign.", [["hadn't saw", DRITTE("see, saw, seen")], ["hasn't seen", "Past Perfect heißt had + 3. Form, nicht has."]]],
  ["{p|I} {z|forgot} {p|my} homework.", "{p|$er} {z|had forgotten} {p|$sein} homework.", [["had forgot", DRITTE("forget, forgot, forgotten")], ["has forgotten", "Past Perfect heißt had + 3. Form, nicht has."]]],
]);
const Z_PERFEKT = pool("zf", "aussage", SAID, ["z", 0], "Present Perfect wird Past Perfect: aus have oder has wird had.", [
  ["{p|I} {z|have finished} {p|my} homework.", "{p|$er} {z|had finished} {p|$sein} homework.", [["has finished", NOCH_JETZT], ["had finish", DRITTE("finish, finished, finished")]]],
  ["{p|I} {z|have never been} to Paris.", "{p|$er} {z|had never been} to Paris.", [["has never been", NOCH_JETZT], ["was never", "Present Perfect wird Past Perfect: had + 3. Form."]]],
  ["{p|My} dad {z|has bought} a new car.", "{p|$sein} dad {z|had bought} a new car.", [["bought", "Present Perfect wird Past Perfect: had + 3. Form."], ["had buyed", "buy ist unregelmäßig: buy, bought, bought."]]],
  ["{p|We} {z|have already eaten}.", "{p|they} {z|had already eaten}.", [["has already eaten", NOCH_JETZT], ["had already ate", DRITTE("eat, ate, eaten")]]],
  ["{p|I} {z|haven't seen} the film.", "{p|$er} {z|hadn't seen/had not seen} the film.", [["hasn't seen", NOCH_JETZT], ["didn't see", "Present Perfect wird Past Perfect: hadn't + 3. Form."]]],
]);
const Z_WILL = pool("zw", "aussage", SAID, ["z", 0], "will wird would, danach bleibt die Grundform.", [
  ["{p|I} {z|will help} {p|you}.", "{p|$er} {z|would help} {p|me}.", [["would helped", GRUNDFORM("would")], ["helped", "will wird would."]], { ein: TOLD }],
  ["{p|I} {z|will be} back soon.", "{p|$er} {z|would be} back soon.", [["would been", GRUNDFORM("would")], ["was", "will wird would."]]],
  ["It {z|will rain}.", "it {z|would rain}.", [["would rained", GRUNDFORM("would")], ["rained", "will wird would."]]],
  ["{p|We} {z|will win} the cup.", "{p|they} {z|would win} the cup.", [["would won", GRUNDFORM("would")], ["won", "will wird would."]]],
  ["{p|I} {z|won't tell} anyone.", "{p|$er} {z|wouldn't tell/would not tell} anyone.", [["didn't tell", "won't wird wouldn't."], ["wouldn't told", GRUNDFORM("wouldn't")]]],
  ["{p|I} {z|am going to visit} {p|my} aunt.", "{p|$er} {z|was going to visit} {p|$sein} aunt.", [["is going to visit", NOCH_JETZT], ["was going to visited", GRUNDFORM("going to")]]],
]);
const Z_MODAL = pool("zm", "aussage", SAID, ["z", 0], "can wird could, may wird might, must wird had to.", [
  ["{p|I} {z|can swim}.", "{p|$er} {z|could swim}.", [["could swam", GRUNDFORM("could")], ["would swim", "can wird could, nicht would."]]],
  ["{p|I} {z|can't come} to the party.", "{p|$er} {z|couldn't come/could not come} to the party.", [["didn't can come", "can't wird couldn't, ohne did."], ["couldn't came", GRUNDFORM("couldn't")]]],
  ["{p|I} {z|must go} home.", "{p|$er} {z|had to go} home.", [["musted go", "must hat keine Vergangenheit. Man nimmt had to."], ["had go", "had to + Grundform: to fehlt."]], { auto: false }],
  ["{p|I} {z|may be} late.", "{p|$er} {z|might be} late.", [["might been", GRUNDFORM("might")], ["was maybe", "may wird might."]], { auto: false }],
  ["{p|My} brother {z|can drive}.", "{p|$sein} brother {z|could drive}.", [["could drove", GRUNDFORM("could")], ["would drive", "can wird could, nicht would."]]],
  ["{p|We} {z|have to leave}.", "{p|they} {z|had to leave}.", [["has to leave", NOCH_JETZT], ["had to left", GRUNDFORM("to")]]],
]);
const Z_BLEIBT = pool("zg", "aussage", SAID, ["z", 0], "would, could, should, might und das Past Perfect bleiben, wie sie sind: Weiter zurück geht es nicht.", [
  ["{p|I} {z|would like} a pizza.", "{p|$er} {z|would like} a pizza.", [["would have liked", "would bleibt, wie es ist."], ["will like", "will wäre ein Schritt nach vorne. would bleibt."]]],
  ["{p|You} {z|should see} a doctor.", "{p|I} {z|should see} a doctor.", [["should have seen", "should bleibt, wie es ist."], ["shall see", "shall wäre ein Schritt nach vorne. should bleibt."]], { ein: TOLD }],
  ["{p|We} {z|might be} late.", "{p|they} {z|might be} late.", [["might have been", "might bleibt, wie es ist."], ["may be", "may wäre ein Schritt nach vorne. might bleibt."]]],
  ["{p|I} {z|had never seen} snow before.", "{p|$er} {z|had never seen} snow before.", [["had had never seen", "Weiter zurück als Past Perfect geht es nicht."], ["has never seen", "has wäre ein Schritt nach vorne. Das Past Perfect bleibt."]]],
]);

/** Kapitel 5: Zeit- und Ortswörter */
const DAVOR = (w: string, de: string) => `„${w}“ heißt „${de}“.`;
const W_HEUTE = pool("wh", "aussage", SAID, ["w", 0], "today wird that day, tonight wird that night, now wird then, this week wird that week.", [
  ["{p|I} {z|am} busy {w|today}.", "{p|$er} {z|was} busy {w|that day}.", [["this day", "this wird that: that day."], ["the day before", DAVOR("the day before", "am Tag davor")]]],
  ["{p|I} {z|am going} out {w|tonight}.", "{p|$er} {z|was going} out {w|that night}.", [["this night", "this wird that: that night."], ["the night before", DAVOR("the night before", "in der Nacht davor")]]],
  ["{p|I} {z|am doing} {p|my} homework {w|now}.", "{p|$er} {z|was doing} {p|$sein} homework {w|then/at that moment}.", [["than", "„than“ heißt „als“ (bigger than). Gemeint ist then."], ["later", DAVOR("later", "später")]]],
  ["{p|We} {z|have} a test {w|this week}.", "{p|they} {z|had} a test {w|that week}.", [["the week before", DAVOR("the week before", "in der Woche davor")], ["those week", "those ist Mehrzahl. Eine Woche: that week."]]],
]);
const W_MORGEN = pool("wm", "aussage", SAID, ["w", 0], "tomorrow wird the next day, next week wird the following week.", [
  ["{p|I} {z|will call} {p|you} {w|tomorrow}.", "{p|$er} {z|would call} {p|me} {w|the next day/the following day}.", [["the day before", DAVOR("the day before", "am Tag davor")], ["that day", "„that day“ steht für today."]], { ein: TOLD }],
  ["{p|We} {z|are flying} to Spain {w|next week}.", "{p|they} {z|were flying} to Spain {w|the following week/the next week}.", [["the week before", DAVOR("the week before", "in der Woche davor")], ["that week", "„that week“ steht für this week."]]],
  ["{p|I} {z|will be} sixteen {w|next year}.", "{p|$er} {z|would be} sixteen {w|the following year/the next year}.", [["the year before", DAVOR("the year before", "im Jahr davor")], ["that year", "„that year“ steht für this year."]]],
  ["{p|I} {z|have} a match {w|tomorrow}.", "{p|$er} {z|had} a match {w|the next day/the following day}.", [["the day before", DAVOR("the day before", "am Tag davor")], ["that day", "„that day“ steht für today."]]],
]);
const W_GESTERN = pool("wg", "aussage", SAID, ["w", 0], "yesterday wird the day before, last week wird the week before, ago wird before.", [
  ["{p|I} {z|was} ill {w|yesterday}.", "{p|$er} {z|had been} ill {w|the day before/the previous day}.", [["the next day", DAVOR("the next day", "am nächsten Tag")], ["that day", "„that day“ steht für today."]]],
  ["{p|We} {z|went} skiing {w|last week}.", "{p|they} {z|had gone/had been} skiing {w|the week before/the previous week}.", [["the following week", DAVOR("the following week", "in der Woche danach")], ["that week", "„that week“ steht für this week."]]],
  ["{p|I} {z|met} Lisa {w|two days ago}.", "{p|$er} {z|had met} Lisa {w|two days before/two days earlier}.", [["two days later", DAVOR("later", "später")], ["before two days", "Die Zeitangabe kommt zuerst: two days …"]]],
  ["{p|I} {z|didn't sleep} well {w|last night}.", "{p|$er} {z|hadn't slept/had not slept} well {w|the night before/the previous night}.", [["that night", "„that night“ steht für tonight."], ["the following night", DAVOR("the following night", "in der Nacht danach")]]],
]);
const W_HIER = pool("wo", "aussage", SAID, ["w", 0], "here wird there, this wird that, these wird those.", [
  ["{p|I} {z|like} it {w|here}.", "{p|$er} {z|liked} it {w|there}.", [["their", "„their“ heißt „ihr“. Der Ort heißt there."], ["that", "„that“ steht für this. Der Ort heißt there."]]],
  ["{p|I} {z|love} {w|this} song.", "{p|$er} {z|loved} {w|that} song.", [["those", "those ist Mehrzahl. Ein Lied: that."], ["there", "„there“ ist ein Ort. Gemeint ist that."]]],
  ["{w|These} shoes {z|are} too small.", "{w|those} shoes {z|were} too small.", [["that", "that ist Einzahl. Schuhe sind mehrere."], ["this", "this ist Einzahl und nah."]]],
  ["{p|We} {z|have lived} {w|here} for years.", "{p|they} {z|had lived} {w|there} for years.", [["their", "„their“ heißt „ihr“. Der Ort heißt there."], ["then", "„then“ ist eine Zeit. Der Ort heißt there."]]],
]);
const ALLES_FINDE = pool("af", "aussage", SAID, ["z", 0], "", [
  ["{p|I} {z|will meet} {p|my} friends {w|here} {w|tomorrow}.", "{p|$er} {z|would meet} {p|$sein} friends {w|there} {w|the next day/the following day}.", []],
  ["{p|We} {z|are} busy {w|today}, but {p|we} {z|can come} {w|next week}.", "{p|they} {z|were} busy {w|that day}, but {p|they} {z|could come} {w|the following week/the next week}.", []],
  ["{p|I} {z|lost} {p|my} bag {w|here} {w|yesterday}.", "{p|$er} {z|had lost} {p|$sein} bag {w|there} {w|the day before/the previous day}.", []],
  ["{p|I} {z|don't like} {w|this} film.", "{p|$er} {z|didn't like/did not like} {w|that} film.", []],
]);

/** Kapitel 6: Fragen. Die Lücke ist der ganze Rest nach „asked me“. */
const REIHE = "Im Bericht steht die Frage wie ein Aussagesatz: zuerst wer oder was, dann das Verb.";
const WEG = "do, does und did fallen im Bericht weg.";
const ZEIT = "Auch in Fragen rückt die Zeit einen Schritt zurück.";
const F_BE = pool("fb", "frage", ASKED, ["z", 0], "Fragewort, dann wer oder was, dann das Verb. Kein Fragezeichen.", [
  ["Where {z|is} the station?", "where the station {z|was}.", [["where was the station", REIHE], ["where the station is", ZEIT]]],
  ["What {z|is} {p|your} name?", "what {p|my} name {z|was}.", [["what was my name", REIHE], ["what your name was", "$N hat „your“ zu dir gesagt. Wessen Name ist es also?"]]],
  ["Why {z|are} {p|you} late?", "why {p|I} {z|was} late.", [["why was I late", REIHE], ["why I am late", ZEIT]]],
  ["How old {z|is} {p|your} sister?", "how old {p|my} sister {z|was}.", [["how old was my sister", REIHE], ["how old my sister is", ZEIT]]],
  ["Where {z|are} {p|my} keys?", "where {p|$sein} keys {z|were}.", [["where were $sein keys", REIHE], ["where my keys were", "$N hat „my“ gesagt. Wem gehören die Schlüssel?"]]],
]);
const F_DO = pool("fd", "frage", ASKED, ["z", 0], "do, does und did fallen weg, das Verb rückt selbst einen Schritt zurück.", [
  ["Where {x|do} {p|you} {z|live}?", "where {p|I} {z|lived}.", [["where did I live", WEG], ["where I live", ZEIT]]],
  ["What {x|do} {p|you} {z|want}?", "what {p|I} {z|wanted}.", [["what did I want", WEG], ["what I want", ZEIT]]],
  ["When {x|does} the film {z|start}?", "when the film {z|started}.", [["when did the film start", WEG], ["when the film starts", ZEIT]]],
  ["Why {x|did} {p|you} {z|leave}?", "why {p|I} {z|had left}.", [["why did I leave", WEG], ["why had I left", REIHE]]],
  ["What time {x|does} the bus {z|leave}?", "what time the bus {z|left}.", [["what time did the bus leave", WEG], ["what time the bus leaves", ZEIT]]],
]);
const JA_NEIN = "Auf diese Frage antwortet man mit ja oder nein: im Bericht if (oder whether).";
const F_JN = pool("fj", "jn", ASKED, ["b", 0], "Ja-Nein-Fragen beginnen im Bericht mit if oder whether.", [
  ["{z|Are} {p|you} hungry?", "{b|if/whether} {p|I} {z|was} hungry.", [["that", "„that“ steht bei Aussagen. " + JA_NEIN], ["what", "„what“ fragt nach einer Sache. " + JA_NEIN]]],
  ["{x|Do} {p|you} {z|like} tea?", "{b|if/whether} {p|I} {z|liked} tea.", [["that", "„that“ steht bei Aussagen. " + JA_NEIN], ["did", WEG + " " + JA_NEIN]]],
  ["{z|Can} {p|you} swim?", "{b|if/whether} {p|I} {z|could} swim.", [["that", "„that“ steht bei Aussagen. " + JA_NEIN], ["what", "„what“ fragt nach einer Sache. " + JA_NEIN]]],
  ["{z|Is} {p|your} brother at home?", "{b|if/whether} {p|my} brother {z|was} at home.", [["that", "„that“ steht bei Aussagen. " + JA_NEIN], ["where", "„where“ fragt nach einem Ort. " + JA_NEIN]]],
  ["{x|Did} {p|you} {z|see} the match?", "{b|if/whether} {p|I} {z|had seen} the match.", [["that", "„that“ steht bei Aussagen. " + JA_NEIN], ["did", WEG + " " + JA_NEIN]]],
  ["{z|Will} {p|you} come to {p|my} party?", "{b|if/whether} {p|I} {z|would} come to {p|$sein} party.", [["that", "„that“ steht bei Aussagen. " + JA_NEIN], ["when", "„when“ fragt nach einer Zeit. " + JA_NEIN]]],
]);

/** Kapitel 7: Bitten und Befehle */
const TOLD_ME = "$N told me";
const TOLD_US = "$N told us";
const MIT_TO = "Im Bericht braucht der Befehl „to“: to + Grundform.";
const OHNE_THAT = "Bitten und Befehle berichtet man ohne that-Satz: to + Grundform.";
const B_JA = pool("bj", "befehl", TOLD_ME, ["b", 0], "told oder asked + Person + to + Grundform.", [
  ["{z|Close} the door!", "{b|to close} the door.", [["close", MIT_TO], ["that I close", OHNE_THAT]]],
  ["{z|Sit} down!", "{b|to sit} down.", [["sit", MIT_TO], ["to sat", GRUNDFORM("to")]], { ein: TOLD_US }],
  ["{z|Wait} for {p|me}!", "{b|to wait} for {p|$ihn}.", [["wait", MIT_TO], ["waiting", "to + Grundform, keine -ing-Form."]]],
  ["Please {z|help} {p|me}.", "{b|to help} {p|$ihn}.", [["help", MIT_TO], ["that I help", OHNE_THAT]], { ein: ASKED }],
  ["{z|Be} quiet!", "{b|to be} quiet.", [["be", MIT_TO], ["being", "to + Grundform, keine -ing-Form."]], { ein: TOLD_US }],
  ["{z|Open} {p|your} books!", "{b|to open} {p|our} books.", [["open", MIT_TO], ["that we open", OHNE_THAT]], { ein: TOLD_US }],
]);
const nein = (v: string): [string, string][] => [
  [`don't ${v}`, "„don't“ gibt es nur in der direkten Rede. Im Bericht: not to + Grundform."],
  [`to don't ${v}`, "Kein don't im Bericht: not to + Grundform."],
  [`not ${v}`, "„to“ fehlt: not to + Grundform."],
];
const B_NEIN = pool("bn", "befehl", TOLD_ME, ["b", 0], "Verneint: not to + Grundform, nie don't.", [
  ["{x|Don't} {z|be} late!", "{b|not to be} late.", nein("be")],
  ["{x|Don't} {z|touch} {p|my} phone!", "{b|not to touch} {p|$sein} phone.", nein("touch")],
  ["{x|Don't} {z|talk}!", "{b|not to talk}.", nein("talk"), { ein: TOLD_US }],
  ["Please {x|don't} {z|tell} anyone.", "{b|not to tell} anyone.", nein("tell"), { ein: ASKED }],
  ["{x|Don't} {z|worry}!", "{b|not to worry}.", nein("worry")],
]);

/** said oder told: ein Satz mit Lücke, die richtige Antwort */
const SAGEN: [string, "said" | "told"][] = [
  ["$N ___ me that $er was tired.", "told"],
  ["$N ___ that $er was tired.", "said"],
  ["$N ___ us that $er had a new dog.", "told"],
  ["$N ___ that $er liked the film.", "said"],
  ["$N ___ the teacher that $er had forgotten $sein book.", "told"],
  ["$N ___ that it was very cold.", "said"],
  ["$N ___ $sein mum that $er was hungry.", "told"],
  ["$N ___ $er was sorry.", "said"],
];
const TOLD_BEFEHL = ["$N ___ me to wait.", "$N ___ us not to worry.", "The teacher ___ us to open our books.", "$N ___ me not to be late."];

/** Alle Fälle (für Tests und für „Alles zusammen“). */
export const POOLS = { P_ICH, P_MEIN, P_WIR, P_DU, P_FINDE, Z_BE, Z_PRAES, Z_NICHT, Z_VERLAUF, Z_PAST, Z_PERFEKT, Z_WILL, Z_MODAL, Z_BLEIBT, W_HEUTE, W_MORGEN, W_GESTERN, W_HIER, ALLES_FINDE, F_BE, F_DO, F_JN, B_JA, B_NEIN };

// ---------- Schritte ----------

/** Der Zeitstrahl eines Schritts zum Ausprobieren: Haltestellen, wo gesprochen wird, eine Marke für das Ereignis. */
export type Strahl = {
  stopps: string[];
  /** an welcher Haltestelle die Person spricht */
  sagt: number;
  /** eine Stelle auf dem Strahl, über die gesprochen wird: wo, und wie sie beim Sprechen und im Rückblick heißt */
  marke?: { bei: number; vorher: string; nachher: string; k: Kat };
};

type Basis = { id: string; text: string; danach: string };
export type Schritt =
  /** ausprobieren: den Moment des Erzählens nach hinten ziehen */
  | (Basis & { art: "zeit"; satz: Satz; jetzt: { ein: string; bericht: Teil[] }; strahl: Strahl })
  /** ausprobieren: jedes Pronomen antippen und sehen, wer gemeint ist */
  | (Basis & { art: "wer"; satz: Satz; gruppe: boolean })
  /** Frage: eine Antwort wählen. `zeile`: ein Satz mit Lücke (`luecke`: welches Teil), ohne Bühne wenn kein `satz` */
  | (Basis & { art: "wahl"; satz?: Satz; zeile?: Teil[]; luecke?: number; optionen: string[]; richtig: string; tipps: Record<string, string>; tipp: string; kat?: Kat })
  /** Frage: die Wörter antippen, die sich ändern */
  | (Basis & { art: "finde"; satz: Satz; ziel: number[]; kats: Kat[] })
  /** Frage: den Bericht aus Steinen legen */
  | (Basis & { art: "baue"; satz: Satz; steine: string[] })
  /** Frage: den Bericht schreiben */
  | (Basis & { art: "schreibe"; satz: Satz });

export const zaehlt = (s: Schritt) => s.art !== "zeit" && s.art !== "wer";

export type KapitelId = "idee" | "person" | "zurueck" | "weiter" | "wann" | "fragen" | "befehle" | "alles";
export type Kapitel = {
  id: KapitelId;
  nr: number;
  titel: string;
  kurz: string;
  skill: string;
  merke: string[];
  baue: (rng: Rng) => Schritt[];
};

export function mische<T>(liste: T[], rng: Rng): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const nimm = <T>(liste: T[], rng: Rng): T => liste[Math.min(liste.length - 1, Math.floor(rng() * liste.length))];
const jemand = (rng: Rng) => nimm(PERSONEN, rng);

/** Wer mit einem Pronomen gemeint ist (für „Wer ist I?“ und die Erklärung nach der Antwort). */
export function gemeint(d: string, wer: Person): { wen: "sprecher" | "du" | "gruppe"; text: string } {
  const w = d.toLowerCase();
  if (w === "you" || w === "your") return { wen: "du", text: "du" };
  if (w === "we" || w === "us" || w === "our") return { wen: "gruppe", text: `${wer.name} und noch jemand` };
  return { wen: "sprecher", text: wer.name };
}

/** Der Satz nach der richtigen Antwort einer Lücke. */
function erklaere(s: Satz, f: Fall, luecke: Teil): string {
  const p = paare(s).find((x) => x.r === luecke);
  const regel = fuelle(f.regel, s.wer);
  if (!p || !geaendert(p)) return regel;
  if (p.k === "p") {
    const g = gemeint(p.d.t, s.wer);
    const ist = g.wen === "du" ? "bist du" : g.wen === "gruppe" ? `sind ${g.text}` : `ist ${g.text}`;
    return `„${klein(p.d.t)}“ ${ist}: ${luecke.t}. ${regel}`.trim();
  }
  return `„${klein(p.d.t)}“ wird „${luecke.t}“. ${regel}`;
}

/** Eine Lücke im Bericht mit Antworten: die richtige, die typischen Fehler und das Wort aus der direkten Rede. */
function luecke(id: string, text: string, f: Fall, rng: Rng): Schritt {
  const s = satzVon(f, jemand(rng));
  const mitKat = s.bericht.map((t, i) => ({ t, i })).filter((x) => x.t.k === f.l[0]);
  const ziel = mitKat[Math.min(f.l[1], mitKat.length - 1)];
  const p = paare(s).find((x) => x.ri === ziel.i);
  const tipps: Record<string, string> = {};
  for (const [w, t] of f.f) tipps[fuelle(w, s.wer)] = fuelle(t, s.wer);
  if (f.auto && p && geaendert(p) && !(klein(p.d.t) in tipps)) {
    const d = klein(p.d.t);
    tipps[d] =
      p.k === "p"
        ? `„${p.d.t}“ hat ${s.wer.name} gesagt. Wer ist gemeint, wenn du es erzählst?`
        : p.k === "z"
          ? `So hat es ${s.wer.name} gesagt. Beim Erzählen rückt die Zeit einen Schritt zurück.`
          : `„${d}“ stimmt nur aus der Sicht von ${s.wer.name}. Wie heißt es im Rückblick?`;
  }
  delete tipps[ziel.t.t];
  return { id, art: "wahl", text, danach: erklaere(s, f, ziel.t), satz: s, zeile: s.bericht, luecke: ziel.i, optionen: [ziel.t.t, ...Object.keys(tipps)], richtig: ziel.t.t, tipps, tipp: "Schau noch einmal auf die direkte Rede.", kat: f.l[0] };
}

/** Der ganze Rest nach „asked me“ als Antwort (Fragen): hier zählt die Wortstellung. */
function ganz(id: string, text: string, f: Fall, rng: Rng): Schritt {
  const s = satzVon(f, jemand(rng));
  const richtig = alsText(s.bericht.filter((t) => !t.kleb));
  const tipps: Record<string, string> = {};
  for (const [w, t] of f.f) tipps[fuelle(w, s.wer)] = fuelle(t, s.wer);
  return { id, art: "wahl", text, danach: fuelle(f.regel, s.wer), satz: s, optionen: [richtig, ...Object.keys(tipps)], richtig, tipps, tipp: REIHE };
}

/** Der Bericht als Steine: die Wörter der Lösung und ein paar aus der direkten Rede, die nicht mehr passen. */
export function steineVon(s: Satz, rng: Rng): string[] {
  const woerter = s.bericht.filter((t) => !t.kleb).flatMap((t) => t.t.split(" "));
  const hatWort = (w: string) => woerter.some((x) => gleichesWort(x, w));
  const falsch: string[] = [];
  const dazu = (w: string) => {
    for (const x of klein(w).split(" ")) if (!hatWort(x) && !falsch.some((y) => gleichesWort(y, x))) falsch.push(x);
  };
  if (s.art === "befehl") dazu(s.direkt.some((t) => t.k === "x") ? "don't" : "that");
  for (const t of s.direkt) if (t.k === "x") dazu(t.t);
  if (s.art === "jn") dazu("that");
  for (const p of paare(s)) if (geaendert(p)) dazu(p.d.t);
  return mische([...woerter, ...falsch.slice(0, 3)], rng);
}

const baue = (id: string, text: string, f: Fall, rng: Rng): Schritt => {
  const s = satzVon(f, jemand(rng));
  return { id, art: "baue", text, danach: fuelle(f.regel, s.wer), satz: s, steine: steineVon(s, rng) };
};
const schreibe = (id: string, text: string, f: Fall, rng: Rng): Schritt => {
  const s = satzVon(f, jemand(rng));
  return { id, art: "schreibe", text, danach: fuelle(f.regel, s.wer), satz: s };
};

/** Die Wörter der direkten Rede, die sich im Bericht ändern oder wegfallen (für „finde“). */
export function aenderungen(s: Satz, kats: Kat[]): number[] {
  const ziel = paare(s)
    .filter((p) => kats.includes(p.k) && geaendert(p))
    .map((p) => p.di);
  if (kats.includes("x")) s.direkt.forEach((t, i) => t.k === "x" && ziel.push(i));
  return [...new Set(ziel)].sort((a, b) => a - b);
}
const finde = (id: string, text: string, f: Fall, kats: Kat[], danach: string, rng: Rng): Schritt => {
  const s = satzVon(f, jemand(rng));
  return { id, art: "finde", text, danach, satz: s, ziel: aenderungen(s, kats), kats };
};

/** Tipp, wenn bei „finde“ noch etwas fehlt oder zu viel ist. null: stimmt. */
export function findeTipp(s: Schritt & { art: "finde" }, gewaehlt: number[]): string | null {
  const zuViel = gewaehlt.find((i) => !s.ziel.includes(i));
  if (zuViel !== undefined) {
    const t = s.satz.direkt[zuViel];
    return t.k && !s.kats.includes(t.k) ? `„${klein(t.t)}“ ändert sich zwar auch, aber danach ist hier nicht gefragt.` : `„${klein(t.t)}“ bleibt im Bericht gleich.`;
  }
  const fehlt = s.ziel.find((i) => !gewaehlt.includes(i));
  if (fehlt === undefined) return null;
  const k = s.satz.direkt[fehlt].k;
  if (k === "p") return "Da fehlt noch ein Wort, das auf eine Person zeigt.";
  if (k === "z") return "Da fehlt noch das Verb: Die Zeit rückt zurück.";
  if (k === "w") return "Da fehlt noch ein Wort für Zeit oder Ort.";
  return "Da fehlt noch ein Wort.";
}

const SPAETER_STOPPS = ["jetzt", "1 Stunde", "abends", "1 Woche"];
/** Ein Schritt am Zeitstrahl: die direkte Rede, der Bericht mit says (gleich) und mit said (später). */
function zeit(id: string, text: string, danach: string, wer: Person, d: string, jetzt: string, spaeter: string, art: FallArt = "aussage", strahl: Strahl = { stopps: SPAETER_STOPPS, sagt: 0 }): Schritt {
  const s = satzVon({ id, art, d, r: spaeter, l: ["z", 0], f: [], auto: false, regel: "" }, wer);
  const [ein, rest] = trenne(fuelle(jetzt, wer));
  return { id, art: "zeit", text: fuelle(text, wer), danach: fuelle(danach, wer), satz: s, jetzt: { ein, bericht: teile(rest) }, strahl };
}

/** „Emma ___ me that …“ als Zeile mit Lücke. */
function lueckenZeile(zeile: string): { zeile: Teil[]; luecke: number } {
  const ts = teile(zeile.replace("___", "{b|___}"));
  return { zeile: ts, luecke: ts.findIndex((t) => t.t === "___") };
}

function sagen(id: string, rng: Rng, mitPerson: boolean): Schritt {
  const wer = jemand(rng);
  const [zeile, richtig] = nimm(SAGEN.filter(([, r]) => (r === "told") === mitPerson), rng);
  const tipps: Record<string, string> = mitPerson
    ? { said: "Nach said steht keine Person. Mit Person (me, us, the teacher): told.", telled: "tell ist unregelmäßig: tell, told, told." }
    : { told: "told braucht eine Person: told me, told us. Ohne Person: said.", sayed: "say ist unregelmäßig: say, said, said." };
  return {
    id,
    art: "wahl",
    text: "said oder told?",
    danach: mitPerson ? "Mit einer Person danach: told me, told us, told the teacher." : "Ohne Person danach: said (that).",
    ...lueckenZeile(fuelle(zeile, wer)),
    optionen: [richtig, ...Object.keys(tipps)],
    richtig,
    tipps,
    tipp: "Steht nach dem Verb eine Person?",
    kat: "b",
  };
}

export const KAPITEL: Kapitel[] = [
  {
    id: "idee",
    nr: 1,
    titel: "Wer hat was gesagt?",
    kurz: "Direkte Rede und Reported Speech",
    skill: RS_SKILL,
    merke: ["Direkte Rede ist wörtlich und steht in Anführungszeichen: Emma said, “I am hungry.”", "Reported Speech: Du erzählst später, was jemand gesagt hat, ohne Anführungszeichen: Emma said that she was hungry.", "said (that) …, aber told + Person (that) …: She said that … · She told me that …", "that darf wegfallen: She said she was hungry."],
    baue: (rng) => {
      const wer = jemand(rng);
      const welcher: Schritt = {
        id: "welcher",
        art: "wahl",
        text: "Welcher Satz ist Reported Speech?",
        danach: "Keine Anführungszeichen, vorne said that, und aus „I am“ ist „" + wer.er + " was“ geworden.",
        optionen: [`${wer.name} said that ${wer.er} was late.`, `${wer.name} said, “I am late.”`, `${wer.name}: “I am late!”`],
        richtig: `${wer.name} said that ${wer.er} was late.`,
        tipps: {},
        tipp: "Das ist wörtlich, mit Anführungszeichen: direkte Rede.",
      };
      const b = jemand(rng);
      const that: Schritt = {
        id: "that",
        art: "wahl",
        text: `Stimmt der Satz auch ohne that? „${b.name} said ${b.er} was hungry.“`,
        danach: "that darf wegfallen. Beides ist richtig: said that … und said …",
        optionen: ["Ja", "Nein"],
        richtig: "Ja",
        tipps: {},
        tipp: "Doch: that darf man in der Reported Speech weglassen.",
      };
      return [
        zeit("probier", "$N sagt etwas. Zieh den Punkt „Du erzählst es“ nach rechts: Du erzählst es erst später weiter.", "Aus der direkten Rede wird Reported Speech: Vorne steht jetzt „said that“, die Anführungszeichen sind weg, und im Satz haben sich Wörter geändert.", jemand(rng), "{p|I} {z|love} chocolate.", "$N says that | {p|$er} {z|loves} chocolate.", "$N said that | {p|$er} {z|loved} chocolate."),
        welcher,
        sagen("sagt", rng, true),
        sagen("erzaehlt", rng, false),
        that,
      ];
    },
  },
  {
    id: "person",
    nr: 2,
    titel: "Wer ist „I“?",
    kurz: "Pronomen anpassen",
    skill: RS_SKILL,
    merke: ["Frag bei jedem Pronomen: Wer ist gemeint? I, me, my meinen die Person, die spricht: he / she, him / her, his / her.", "we, us, our sind mehrere: they, them, their.", "you, your bist du, wenn jemand mit dir gesprochen hat: I, me, my."],
    baue: (rng) => {
      const a = satzVon({ id: "zeig", art: "aussage", d: "{p|I} {z|like} {p|my} new bike.", r: `${SAID} | {p|$er} {z|liked} {p|$sein} new bike.`, l: ["p", 0], f: [], auto: false, regel: "" }, jemand(rng));
      const b = satzVon({ id: "zeigdu", art: "aussage", d: "{p|I} {z|will help} {p|you} with {p|your} homework.", r: `${TOLD} | {p|$er} {z|would help} {p|me} with {p|my} homework.`, l: ["p", 0], f: [], auto: false, regel: "" }, jemand(rng));
      return [
        { id: "zeig", art: "wer", text: "Tipp in der Sprechblase auf jedes orange Wort: Wer ist gemeint?", danach: `${a.wer.name} spricht über sich selbst. Du erzählst über ${a.wer.name}: Aus I wird ${a.wer.er}, aus my wird ${a.wer.sein}.`, satz: a, gruppe: false },
        { id: "zeigdu", art: "wer", text: `${b.wer.name} spricht mit dir. Tipp wieder auf jedes orange Wort.`, danach: `„you“ und „your“ meinen dich. Wenn du es erzählst, sagst du über dich selbst: me und my.`, satz: b, gruppe: false },
        luecke("ich", "Welches Wort gehört in die Lücke?", nimm(P_ICH, rng), rng),
        luecke("mein", "Wem gehört es? Welches Wort gehört in die Lücke?", nimm(P_MEIN, rng), rng),
        luecke("wir", "Wer ist gemeint? Welches Wort gehört in die Lücke?", nimm(P_WIR, rng), rng),
        luecke("du", "Jemand spricht mit dir. Welches Wort gehört in die Lücke?", nimm(P_DU, rng), rng),
        finde("alle", "Tipp in der Sprechblase alle Wörter an, die auf eine Person zeigen und sich im Bericht ändern.", nimm(P_FINDE, rng), ["p"], "Jedes Pronomen zeigt jetzt auf dieselbe Person wie vorher, nur aus deiner Sicht.", rng),
      ];
    },
  },
  {
    id: "zurueck",
    nr: 3,
    titel: "Ein Schritt zurück",
    kurz: "Present wird Past",
    skill: RS_SKILL,
    merke: ["Steht said in der Vergangenheit, rückt die Zeit im Bericht einen Schritt zurück.", "am, is → was · are → were · like → liked · don't like → didn't like · is reading → was reading", "Mit says (Gegenwart) bleibt die Zeit: She says she is tired."],
    baue: (rng) => [
      zeit("probier", "Zieh den Punkt „Du erzählst es“ nach rechts und schau auf das blaue Wort.", "Für $N war es „jetzt“. Für dich ist es vorbei, sobald du später davon erzählst: Aus am wird was. Wie viel später, ist egal.", jemand(rng), "{p|I} {z|am} tired.", "$N says that | {p|$er} {z|is} tired.", "$N said that | {p|$er} {z|was} tired."),
      zeit("verlauf", "Und noch einmal: Was passiert mit dem blauen Wort?", "Die Verlaufsform bleibt, nur be rückt zurück: are watching wird were watching.", jemand(rng), "{p|We} {z|are watching} a film.", "$N says that | {p|they} {z|are watching} a film.", "$N said that | {p|they} {z|were watching} a film."),
      luecke("be", "Welches Wort gehört in die Lücke?", nimm(Z_BE, rng), rng),
      luecke("praes", "Welches Wort gehört in die Lücke?", nimm(Z_PRAES, rng), rng),
      luecke("nicht", "Verneint: Was gehört in die Lücke?", nimm(Z_NICHT, rng), rng),
      luecke("verlauf2", "Gerade dabei: Was gehört in die Lücke?", nimm(Z_VERLAUF, rng), rng),
      baue("bau", "Leg den Bericht aus den Steinen. Nicht alle Steine passen.", nimm([...Z_BE, ...Z_PRAES, ...Z_VERLAUF], rng), rng),
    ],
  },
  {
    id: "weiter",
    nr: 4,
    titel: "Noch weiter zurück",
    kurz: "Past, Present Perfect, will und can",
    skill: RS_SKILL,
    merke: ["Past Simple und Present Perfect werden Past Perfect: lost → had lost · has seen → had seen", "will → would · can → could · may → might · must → had to", "would, could, should, might und das Past Perfect bleiben, wie sie sind."],
    baue: (rng) => [
      zeit("davor", "$N erzählt von etwas, das schon vorbei ist. Zieh den Punkt „Du erzählst es“ nach rechts.", "Für $N war es schon Vergangenheit. Für dich liegt es jetzt noch weiter zurück: Past Perfect, had + 3. Form.", jemand(rng), "{p|I} {z|lost} {p|my} keys.", "$N says that | {p|$er} {z|lost} {p|$sein} keys.", "$N said that | {p|$er} {z|had lost} {p|$sein} keys.", "aussage", { stopps: ["früher", "jetzt", "1 Stunde", "abends", "1 Woche"], sagt: 1, marke: { bei: 0, vorher: "lost", nachher: "had lost", k: "z" } }),
      zeit("zukunft", "$N hat etwas vor. Zieh den Punkt „Du erzählst es“ nach rechts.", "Auch die Zukunft rückt zurück: Aus will wird would. Und „you“ bist du: me.", jemand(rng), "{p|I} {z|will call} {p|you}.", "$N says that | {p|$er} {z|will call} {p|me}.", "$N said that | {p|$er} {z|would call} {p|me}."),
      luecke("past", "Schon für die Person vorbei: Was gehört in die Lücke?", nimm(Z_PAST, rng), rng),
      luecke("perfekt", "Present Perfect: Was gehört in die Lücke?", nimm(Z_PERFEKT, rng), rng),
      luecke("will", "Zukunft: Was gehört in die Lücke?", nimm(Z_WILL, rng), rng),
      luecke("modal", "can, may, must: Was gehört in die Lücke?", nimm(Z_MODAL, rng), rng),
      luecke("bleibt", "Vorsicht: Rückt hier überhaupt etwas zurück?", nimm(Z_BLEIBT, rng), rng),
      baue("bau", "Leg den Bericht aus den Steinen. Nicht alle Steine passen.", nimm([...Z_PAST, ...Z_PERFEKT, ...Z_WILL], rng), rng),
    ],
  },
  {
    id: "wann",
    nr: 5,
    titel: "Heute ist nicht mehr heute",
    kurz: "Zeit- und Ortswörter",
    skill: RS_SKILL,
    merke: ["today → that day · tonight → that night · now → then · this week → that week", "tomorrow → the next day · next week → the following week", "yesterday → the day before · last week → the week before · two days ago → two days before", "here → there · this → that · these → those"],
    baue: (rng) => [
      zeit("morgen", "$N sagt es am Montag. Zieh den Punkt „Du erzählst es“ auf Freitag und schau auf das grüne Wort.", "Am Freitag ist „tomorrow“ nicht mehr der Dienstag. Darum sagst du: the next day, der Tag danach.", jemand(rng), "{p|I} {z|will visit} {p|you} {w|tomorrow}.", "$N says that | {p|$er} {z|will visit} {p|me} {w|tomorrow}.", "$N said that | {p|$er} {z|would visit} {p|me} {w|the next day}.", "aussage", { stopps: ["Mo", "Di", "Mi", "Do", "Fr"], sagt: 0, marke: { bei: 1, vorher: "tomorrow", nachher: "the next day", k: "w" } }),
      zeit("gestern", "$N sagt es am Dienstag. Zieh den Punkt „Du erzählst es“ nach rechts.", "„yesterday“ wird the day before, der Tag davor. Und du bist nicht mehr dort: Aus here wird there.", jemand(rng), "{p|I} {z|was} {w|here} {w|yesterday}.", "$N says that | {p|$er} {z|was} {w|here} {w|yesterday}.", "$N said that | {p|$er} {z|had been} {w|there} {w|the day before}.", "aussage", { stopps: ["Mo", "Di", "Mi", "Do", "Fr"], sagt: 1, marke: { bei: 0, vorher: "yesterday", nachher: "the day before", k: "w" } }),
      luecke("heute", "Welches Wort gehört in die Lücke?", nimm(W_HEUTE, rng), rng),
      luecke("morgen2", "Was noch kommt: Was gehört in die Lücke?", nimm(W_MORGEN, rng), rng),
      luecke("gestern2", "Was schon war: Was gehört in die Lücke?", nimm(W_GESTERN, rng), rng),
      luecke("hier", "Ort und Zeigewörter: Was gehört in die Lücke?", nimm(W_HIER, rng), rng),
      finde("alle", "Tipp in der Sprechblase alle Wörter an, die sich im Bericht ändern: Person, Zeit, wann und wo.", nimm(ALLES_FINDE, rng), ["p", "z", "w"], "Drei Fragen bei jedem Satz: Wer ist gemeint? Welche Zeit? Welches Zeit- oder Ortswort?", rng),
    ],
  },
  {
    id: "fragen",
    nr: 6,
    titel: "Fragen berichten",
    kurz: "asked, if und die Wortstellung",
    skill: RS_SKILL_FRAGEN,
    merke: ["Fragen: asked (+ Person) + Fragewort + Aussagesatz: He asked me where I lived.", "Ja-Nein-Fragen mit if oder whether: She asked me if I was hungry.", "Kein do, does, did und kein Fragezeichen. Zeit und Pronomen ändern sich wie immer."],
    baue: (rng) => [
      zeit("wo", "$N fragt dich etwas. Zieh den Punkt „Du erzählst es“ nach rechts.", "Aus der Frage wird ein Aussagesatz: zuerst I, dann lived. „do“ fällt weg, und am Ende steht ein Punkt.", jemand(rng), "Where {x|do} {p|you} {z|live}?", "$N asks me | where {p|I} {z|live}.", "$N asked me | where {p|I} {z|lived}.", "frage"),
      zeit("ob", "Eine Frage ohne Fragewort. Zieh den Punkt „Du erzählst es“ nach rechts.", "Auf „Are you hungry?“ antwortet man mit ja oder nein. Im Bericht beginnt so eine Frage mit if (oder whether).", jemand(rng), "{z|Are} {p|you} hungry?", "$N asks me | {b|if} {p|I} {z|am} hungry.", "$N asked me | {b|if} {p|I} {z|was} hungry.", "jn"),
      ganz("be", "Wie geht der Bericht weiter?", nimm(F_BE, rng), rng),
      ganz("do", "Wie geht der Bericht weiter?", nimm(F_DO, rng), rng),
      luecke("if", "Eine Ja-Nein-Frage: Was gehört in die Lücke?", nimm(F_JN, rng), rng),
      baue("bau", "Leg den Bericht aus den Steinen. Nicht alle Steine passen.", nimm([...F_BE, ...F_DO], rng), rng),
      baue("bauob", "Und eine Ja-Nein-Frage: Leg den Bericht.", nimm(F_JN, rng), rng),
    ],
  },
  {
    id: "befehle",
    nr: 7,
    titel: "Bitten und Befehle",
    kurz: "told me to …, asked me not to …",
    skill: RS_SKILL_FRAGEN,
    merke: ["Befehl oder Bitte: told / asked + Person + to + Grundform: She told me to wait.", "Verneint: not to + Grundform, nie don't: He told us not to talk.", "Hier rückt keine Zeit zurück. Pronomen passt du trotzdem an: “Wait for me!” → She told me to wait for her."],
    baue: (rng) => {
      const wer = jemand(rng);
      const zeile = fuelle(nimm(TOLD_BEFEHL, rng), wer);
      const told: Schritt = {
        id: "told",
        art: "wahl",
        text: "Welches Verb passt?",
        danach: "Mit Person: told me, told us. „said me“ gibt es nicht.",
        ...lueckenZeile(zeile),
        optionen: ["told", "said", "telled"],
        richtig: "told",
        tipps: { said: "said steht nie direkt vor einer Person. Mit Person: told oder asked.", telled: "tell ist unregelmäßig: tell, told, told." },
        tipp: "",
        kat: "b",
      };
      return [
        zeit("bitte", "$N bittet dich um etwas. Zieh den Punkt „Du erzählst es“ nach rechts.", "Bei Bitten und Befehlen gibt es keine Zeit, die zurückrücken kann: Es heißt immer to + Grundform. „please“ fällt weg.", jemand(rng), "Please {z|close} the window.", "$N asks me | {b|to close} the window.", "$N asked me | {b|to close} the window.", "befehl"),
        zeit("nicht", "Jetzt ein Verbot. Zieh den Punkt „Du erzählst es“ nach rechts.", "Verneint heißt es not to + Grundform. „don't“ gibt es im Bericht nicht. Und my wird $sein.", jemand(rng), "{x|Don't} {z|touch} {p|my} phone!", "$N tells me | {b|not to touch} {p|$sein} phone.", "$N told me | {b|not to touch} {p|$sein} phone.", "befehl"),
        luecke("ja", "Was gehört in die Lücke?", nimm(B_JA, rng), rng),
        luecke("nein", "Ein Verbot: Was gehört in die Lücke?", nimm(B_NEIN, rng), rng),
        told,
        baue("bau", "Leg den Bericht aus den Steinen. Nicht alle Steine passen.", nimm(B_JA, rng), rng),
        baue("baunicht", "Und ein Verbot: Leg den Bericht.", nimm(B_NEIN, rng), rng),
      ];
    },
  },
  {
    id: "alles",
    nr: 8,
    titel: "Alles zusammen",
    kurz: "Ganze Sätze berichten",
    skill: RS_SKILL,
    merke: ["1. Wer ist gemeint? Pronomen anpassen.", "2. Die Zeit rückt einen Schritt zurück.", "3. Zeit- und Ortswörter: today → that day, here → there …", "4. Frage: Aussagesatz, bei Ja-Nein-Fragen if. Kein do.", "5. Bitte oder Befehl: (not) to + Grundform."],
    baue: (rng) => [
      finde("finde", "Tipp in der Sprechblase alle Wörter an, die sich im Bericht ändern.", nimm(ALLES_FINDE, rng), ["p", "z", "w"], "Alles, was farbig ist, hat sich geändert: Person, Zeit, wann und wo.", rng),
      baue("bau", "Leg den Bericht aus den Steinen. Nicht alle Steine passen.", nimm([...W_HEUTE, ...W_MORGEN, ...W_GESTERN], rng), rng),
      schreibe("aussage", "Schreib den Bericht zu Ende.", nimm([...Z_BE, ...Z_PRAES, ...Z_VERLAUF, ...P_MEIN], rng), rng),
      schreibe("frage", "Eine Frage: Schreib den Bericht zu Ende.", nimm([...F_BE, ...F_DO, ...F_JN], rng), rng),
      schreibe("befehl", "Eine Bitte oder ein Befehl: Schreib den Bericht zu Ende.", nimm([...B_JA, ...B_NEIN], rng), rng),
      schreibe("schwer", "Zum Schluss: Person, Zeit und Zeitwort. Schreib den Bericht zu Ende.", nimm([...Z_PAST.slice(0, 5), ...W_MORGEN, ...W_GESTERN.slice(0, 3)], rng), rng),
    ],
  },
];

export const kapitelVon = (id: string) => KAPITEL.find((k) => k.id === id);

/** Die Schritte eines Kapitels, wie man sie spielt: die Antworten gemischt („Ja“ und „Nein“ bleiben). */
export function baueKapitel(kapitel: Kapitel, rng: Rng): Schritt[] {
  return kapitel.baue(rng).map((s) => (s.art === "wahl" && s.optionen.length > 2 ? { ...s, optionen: mische(s.optionen, rng) } : s));
}

// ---------- Karten und Stand (für den Server) ----------

export const rsKey = (kapitel: string, schritt: string) => `rs:${kapitel}:${schritt}`;
export function vonRsKey(key: string): { kapitel: string; schritt: string } | null {
  const m = /^rs:([a-z]+):([a-z0-9]+)$/.exec(key);
  return m ? { kapitel: m[1], schritt: m[2] } : null;
}

/** Die Schritte eines Kapitels, die zählen (immer dieselben, egal welche Sätze gewürfelt werden). */
export const fragenVon = (kapitel: Kapitel) =>
  kapitel
    .baue(() => 0)
    .filter(zaehlt)
    .map((s) => s.id);

/** Die Karten eines Kapitels (eine je „Verstanden?“-Frage), für den Server. */
export function kapitelKarten(kapitelId: string): SpielKarte[] {
  const kapitel = kapitelVon(kapitelId);
  if (!kapitel) return [];
  return fragenVon(kapitel).map((id) => ({ key: rsKey(kapitel.id, id), skill: kapitel.skill, vor: "", nach: "", faecher: [], richtig: GLEICH, loesung: `${RS_TITEL}: ${kapitel.titel}`, regel: kapitel.merke[0] }));
}

export type RsStand = {
  /** Kapitel, bei denen in einer Runde alle Fragen geschafft wurden */
  verstanden: string[];
  /** Kapitel mit mindestens einer geschafften Frage, aber noch nicht allen */
  begonnen: string[];
};

/** Stand aus den beendeten Runden. */
export function rsStand(runden: { antworten: { key: string; wahl: string }[] }[]): RsStand {
  const verstanden = new Set<string>();
  const begonnen = new Set<string>();
  for (const r of runden) {
    const je = new Map<string, Set<string>>();
    for (const a of r.antworten) {
      const k = vonRsKey(a.key);
      if (!k || (a.wahl !== GLEICH && a.wahl !== SPAETER)) continue;
      je.set(k.kapitel, (je.get(k.kapitel) ?? new Set()).add(k.schritt));
    }
    for (const [id, geschafft] of je) {
      const kapitel = kapitelVon(id);
      if (!kapitel) continue;
      if (fragenVon(kapitel).every((f) => geschafft.has(f))) verstanden.add(id);
      else begonnen.add(id);
    }
  }
  return { verstanden: [...verstanden], begonnen: [...begonnen].filter((id) => !verstanden.has(id)) };
}
