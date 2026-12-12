/**
 * **Funktionen zeichnen in der Schüler-App** (niko, 12.12.2026, für Yanghao: „es soll für ihn in seiner Schüler App drin sein. Ein
 * Erklärungs pdf wo er lernt was das ist und dann die Übungen halt die er dort machen kann“).
 *
 * Zwei Teile unter `/lernen/[token]/graphen`: die **Erklärung** (zum Lesen und als PDF, components/lernen/graphen/Erklaerung.tsx)
 * und die **Übungen**: eine Runde mit fünf Funktionen, je Funktion vier Schritte wie im Schulheft:
 * 1. Wertetabelle ausfüllen (getippt, sofort geprüft, mit einem Tipp zu typischen Fehlern),
 * 2. Punkte eintragen und zum Graphen verbinden (mit Finger oder Stift; nachgemessen mit `pruefeGraph` aus lib/zeichnen.ts),
 * 3. die Art der Funktion wählen und begründen (woran man es am Term sieht),
 * 4. was je nach Funktion noch gefragt ist: Scheitel und allgemeine Form, Anfangspunkt und Nullstelle.
 *
 * Alles ohne KI: die Funktionen sind so gewählt, dass jede Antwort eine Zahl ist. Eine Funktion zählt als richtig, wenn jeder
 * Schritt beim ersten Prüfen stimmte (wie bei den Lernspielen zählt die erste Antwort). Gespeichert wird die Runde wie ein
 * Lernspiel (`spielrunden`, Art „graphen“): so steht sie im Lernstand, im Profil unter Lernspiele und in der Einheit.
 *
 * Nur Rechnen und Typen, ohne Datenbank: der Browser prüft damit sofort, der Server baut damit die Runde.
 */
import type { SpielKarte } from "./lernspiele-typen";
import { begruendung, fWert, KURVE, loesungText, scheitelVon, tabelle, termText, wurzelNullstelle, ZEICHNEN_SKILL, zahl, zufallsZeichnen, type Funktion, type KurvenArt, type Zeichnen } from "./zeichnen";

/** So viele Funktionen hat eine Runde. */
export const GRAPHEN_JE_RUNDE = 5;

export type GraphenWahl = KurvenArt | "alle";
export const GRAPHEN_WAHL: { id: GraphenWahl; name: string }[] = [
  { id: "alle", name: "Gemischt" },
  { id: "parabel", name: "Parabel" },
  { id: "hyperbel", name: "Hyperbel" },
  { id: "wurzel", name: "Wurzelfunktion" },
  { id: "gerade", name: "Gerade" },
];
export const istGraphenWahl = (x: unknown): x is GraphenWahl => GRAPHEN_WAHL.some((w) => w.id === x);

export type GraphenStufe = 1 | 2 | 3;
export const GRAPHEN_STUFEN: { id: GraphenStufe; name: string; kurz: string }[] = [
  { id: 1, name: "Leicht", kurz: "kleine Zahlen" },
  { id: 2, name: "Mittel", kurz: "wie im Unterricht" },
  { id: 3, name: "Schwer", kurz: "wie bei der Schularbeit" },
];
export const istGraphenStufe = (x: unknown): x is GraphenStufe => x === 1 || x === 2 || x === 3;

/** Gemischt: mehr Parabeln und Hyperbeln (darum geht es im Unterricht), je eine Wurzelfunktion; die Gerade nur zum Vergleich. */
const GEMISCHT: KurvenArt[] = ["parabel", "hyperbel", "wurzel", "parabel", "hyperbel"];

/** Die Karten einer Runde: je Karte eine Funktion in `graph`, gezeichnet und geprüft wird im Browser. */
export function graphenKarten(wahl: GraphenWahl, stufe: GraphenStufe, rng: () => number = Math.random): SpielKarte[] {
  const arten = wahl === "alle" ? mischen(GEMISCHT, rng) : Array.from({ length: GRAPHEN_JE_RUNDE }, () => wahl);
  const gesehen = new Set<string>();
  return arten.map((art, i) => {
    // nicht zweimal dieselbe Funktion in einer Runde
    let z = zufallsZeichnen(art, stufe, rng);
    for (let n = 0; n < 12 && gesehen.has(termText(z.f)); n++) z = zufallsZeichnen(art, stufe, rng);
    gesehen.add(termText(z.f));
    return {
      key: `g${i + 1}`,
      skill: ZEICHNEN_SKILL,
      vor: `f(x) = ${termText(z.f)}`,
      nach: "",
      faecher: ["Mathematik"],
      richtig: "ok",
      loesung: `f(x) = ${termText(z.f)}: ${KURVE[z.f.art]}`,
      regel: begruendung(z.f),
      mathe: true,
      graph: z,
    };
  });
}

function mischen<T>(a: T[], rng: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// ---------- Prüfen ----------

/** Eine getippte Zahl: Komma oder Punkt, Minus als − oder -, auch ein Bruch wie „3/2“ oder „−1/2“. null: keine Zahl. */
export function leseZahl(text: string): number | null {
  const t = text.trim().replace(/\s+/g, "").replace(/[−–]/g, "-").replace(",", ".");
  if (!t) return null;
  const bruch = /^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(t);
  if (bruch) {
    const n = Number(bruch[2]);
    return n === 0 ? null : Number(bruch[1]) / n;
  }
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(t)) return null;
  return Number(t);
}

const gleich = (a: number | null, b: number) => a !== null && Math.abs(a - b) < 1e-6;

export type FeldUrteil = { ok: boolean; tipp?: string };

/** Ein Wert der Wertetabelle, mit einem Tipp, wenn der Fehler typisch ist. Der richtige Wert wird nicht verraten. */
export function pruefeWert(f: Funktion, x: number, eingabe: string): FeldUrteil {
  const soll = fWert(f, x);
  const ist = leseZahl(eingabe);
  if (soll === null) return { ok: false };
  if (gleich(ist, soll)) return { ok: true };
  if (ist === null) return { ok: false, tipp: "Schreib eine Zahl, zum Beispiel −1,5 oder 4." };
  const xt = zahl(x);
  if (f.art === "parabel" && x < 0 && gleich(ist, -f.a * x * x + f.b * x + f.c))
    return { ok: false, tipp: `(${xt})² ist positiv: Minus mal Minus ergibt Plus, also (${xt})² = ${zahl(x * x)}.` };
  if (f.art === "parabel" && f.scheitel && gleich(ist, fWert({ ...f, scheitel: false, b: -f.b }, x) ?? NaN))
    return { ok: false, tipp: `Setz x = ${xt} in die Klammer ein und rechne zuerst die Klammer aus, dann hoch 2.` };
  if (gleich(ist, -soll)) return { ok: false, tipp: "Fast: schau noch einmal auf das Vorzeichen." };
  if (f.art === "hyperbel" && gleich(ist, f.a * x + f.c)) return { ok: false, tipp: `Hier wird geteilt, nicht malgenommen: ${zahl(f.a)} : (${xt}).` };
  if (f.art === "wurzel" && gleich(ist, f.a * (x - f.u) + f.v)) return { ok: false, tipp: `Vergiss die Wurzel nicht: zuerst x − ${zahl(f.u)} ausrechnen, dann die Wurzel daraus ziehen.` };
  return { ok: false, tipp: `Setz x = ${xt} in den Term ein und rechne Schritt für Schritt.` };
}

/** Woran man die Art am Term erkennt, zum Wählen (die Begründung, kurz). */
export const GRUENDE: { art: KurvenArt; text: string }[] = [
  { art: "gerade", text: "x kommt nur ohne Hochzahl vor" },
  { art: "parabel", text: "x kommt zum Quadrat vor (x²)" },
  { art: "hyperbel", text: "x steht im Nenner (unter dem Bruchstrich)" },
  { art: "wurzel", text: "x steht unter der Wurzel" },
];

/** Die Arten zum Wählen, in der Reihenfolge der Erklärung. */
export const ARTEN_WAHL: KurvenArt[] = ["gerade", "parabel", "hyperbel", "wurzel"];

/** Warum die gewählte Art nicht passt, in einem Satz. */
export function artTipp(f: Funktion, gewaehlt: KurvenArt): string {
  const term = termText(f);
  if (f.art === "parabel") return `In f(x) = ${term} kommt x zum Quadrat vor. Das ist eine quadratische Funktion, ihr Graph ist eine Parabel.`;
  if (f.art === "hyperbel") return `In f(x) = ${term} steht x im Nenner. Für x = 0 gibt es keinen Wert: der Graph ist eine Hyperbel mit zwei Ästen.`;
  if (f.art === "wurzel") return `In f(x) = ${term} steht x unter der Wurzel: das ist eine Wurzelfunktion.${gewaehlt === "parabel" ? " Sie sieht aus wie eine halbe, liegende Parabel." : ""}`;
  return `In f(x) = ${term} kommt x nur ohne Hochzahl vor: der Graph ist eine Gerade.`;
}

/** Ein Eingabefeld eines Zusatzschritts mit seinem richtigen Wert. */
export type ZusatzFeld = { id: string; vor: string; soll: number };
/** Ein Zusatzschritt: Frage, die Felder in einer Zeile („S = ( _ | _ )“), was danach steht, und ein Tipp. */
export type ZusatzSchritt = { id: string; frage: string; felder: ZusatzFeld[]; nach: string; tipp: string };

/** Was je nach Funktion noch gefragt ist, wie im Heft (lib/zeichnen.ts zusatzFragen), aber mit einem Feld je Zahl. */
export function zusatzSchritte(f: Funktion): ZusatzSchritt[] {
  if (f.art === "parabel") {
    const { xs, ys } = scheitelVon(f);
    const scheitel: ZusatzSchritt = {
      id: "scheitel",
      frage: f.scheitel ? "Lies den Scheitel aus der Scheitelform ab." : "Berechne den Scheitel: xs = −b/(2a), dann ys = f(xs).",
      felder: [
        { id: "xs", vor: "S = (", soll: xs },
        { id: "ys", vor: "|", soll: ys },
      ],
      nach: ")",
      tipp: f.scheitel
        ? "In a · (x − xs)² + ys steht xs mit dem umgekehrten Vorzeichen in der Klammer: (x − 2)² hat xs = 2, (x + 2)² hat xs = −2. ys ist die Zahl hinten."
        : `Hier ist a = ${zahl(f.a)} und b = ${zahl(f.b)}. Rechne xs = −b/(2a) und setz xs dann in den Term ein.`,
    };
    if (!f.scheitel) return [scheitel];
    return [
      scheitel,
      {
        id: "allgemein",
        frage: "Rechne in die allgemeine Form f(x) = ax² + bx + c um.",
        felder: [
          { id: "a", vor: "f(x) =", soll: f.a },
          { id: "b", vor: "x² +", soll: f.b },
          { id: "c", vor: "x +", soll: f.c },
        ],
        nach: "",
        tipp: "Löse die Klammer mit der binomischen Formel auf: (x − 2)² = x² − 4x + 4. Dann alles mit a malnehmen und ys dazuzählen. Ein Minus schreibst du als negative Zahl ins Feld.",
      },
    ];
  }
  if (f.art === "wurzel") {
    const n = wurzelNullstelle(f);
    const schritte: ZusatzSchritt[] = [
      {
        id: "anfang",
        frage: "In welchem Punkt beginnt der Graph?",
        felder: [
          { id: "u", vor: "(", soll: f.u },
          { id: "v", vor: "|", soll: f.v },
        ],
        nach: ")",
        tipp: "Unter der Wurzel darf nichts Negatives stehen. Der Graph beginnt dort, wo unter der Wurzel 0 steht; setz dieses x ein, dann hast du y.",
      },
    ];
    if (n !== null)
      schritte.push({
        id: "nullstelle",
        frage: "Berechne die Nullstelle (f(x) = 0).",
        felder: [{ id: "n", vor: "x =", soll: n }],
        nach: "",
        tipp: "Setz f(x) = 0. Bring die Zahl ohne Wurzel auf die andere Seite, teile durch die Zahl vor der Wurzel und quadriere dann beide Seiten.",
      });
    return schritte;
  }
  return [];
}

/** Ein Feld eines Zusatzschritts: stimmt die Zahl? Leere Felder bei „b“ oder „c“ zählen als 0 (dort steht dann nichts). */
export function pruefeZusatz(feld: ZusatzFeld, eingabe: string): boolean {
  const leer = !eingabe.trim();
  if (leer && (feld.id === "b" || feld.id === "c")) return gleich(0, feld.soll);
  if (feld.id === "a" && (eingabe.trim() === "" || eingabe.trim() === "-" || eingabe.trim() === "−")) return gleich(eingabe.trim() ? -1 : 1, feld.soll);
  return gleich(leseZahl(eingabe), feld.soll);
}

/** Die Lösung einer Funktion zum Nachlesen, nach der Runde (die Zeilen der Heft-Lösung). */
export const graphenLoesung = (z: Zeichnen) => loesungText(z).split("\n");

/** Die Werte der Wertetabelle, die einen Wert haben (alle, so wie die Runden gebaut sind). */
export const tabellenWerte = (z: Zeichnen) => tabelle(z).filter((p): p is { x: number; y: number } => p.y !== null);
