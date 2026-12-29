/**
 * **Biko nimmt die eingelesene Schularbeit** (niko, 15.12.2026: Eileens korrigierte Deutsch-Schularbeit war unter „Gelöstes Blatt
 * einlesen“ hochgeladen, Biko antwortete aber „Die Schularbeit kann ich nicht selbst ansehen … Nenn mir die Fehlerthemen“, und
 * niko musste sie selbst tippen: „wie mache ich das in Zukunft?“).
 *
 * Eine auf Papier geschriebene und von der Lehrerin korrigierte Arbeit kommt über das Profil › Prüfungen › „Gelöstes Blatt
 * einlesen“ in die App (lib/blatt-einlesen.ts): die KI liest die Korrekturen ab, die Lehrkraft prüft die Vorschau und übernimmt
 * sie. Dabei entstehen Fehler-Erkenntnisse (lib/erkenntnisse.ts) mit den Stellen aus der Arbeit („Treitagabend“ → „Freitagabend“).
 * Hier holt Biko diese Fehler wieder heraus und macht daraus den Stoff der Einheit: ein „Stoff vorbereiten“-Lauf
 * (lib/stoffpaket.ts) mit den Fehlern als Anweisung, also Erklärung (Präsentation mit Sprechtext) und Übungsblatt genau zu diesen
 * Fehlern. Niemand muss die Fehlerthemen abtippen.
 *
 * - Eine Arbeit, die **heute** eingelesen wurde, nimmt Biko von selbst (am Start und solange es auf den Stoff wartet).
 * - Eine ältere (bis ALTER_TAGE) nimmt Biko auf Zuruf („Fehler aus der Schularbeit üben“, Knopf in Bikos Karte).
 * - Ohne KI (oder ist schon Stoff in der Einheit) werden die Fehler zu Wünschen über ihre Fähigkeiten: Übungen ohne Erklärung.
 * - Die Fotos selbst gehen nicht noch einmal an die KI: gelesen sind sie schon, und ein Aufsatz ist kein Stoff zum Erklären.
 */
import { db } from "./db";
import { belegeVon, type Erkenntnis } from "./erkenntnisse";
import { wienerDatum } from "./planung/zeit";
import * as repo from "./repo";
import { ANWEISUNG_MAX } from "./stoffpaket";

/** So alt darf eine eingelesene Arbeit höchstens sein, damit Biko sie auf Zuruf noch nimmt. */
export const ALTER_TAGE = 60;
/** Höchstens so viele Fehler einer Arbeit gehen in den Stoff (die wichtigsten stehen bei der Lesung vorn). */
export const MAX_FEHLER = 8;

export type ArbeitsFehler = { text: string; skillId: string | null; belege: { falsch: string; richtig: string }[] };

export type EingeleseneArbeit = {
  /** das Blatt (lib/blatt-einlesen.ts `speichereBlatt`), an dem die Fehler hängen */
  worksheetId: number;
  titel: string;
  fach: string;
  /** JJJJ-MM-TT, an dem die Arbeit geschrieben wurde */
  datum: string;
  /** an diesem Tag (Wiener Zeit) eingelesen */
  eingelesen: string;
  note: number | null;
  art: string;
  fehler: ArbeitsFehler[];
};

type Zeile = { id: number; title: string; subject: string; settings: string | null; created_at: string; probe_test_id: number | null };

const wienerTagVon = (sqlUtc: string) => wienerDatum(new Date(`${sqlUtc.replace(" ", "T")}Z`));

/** Der Titel ohne „Name: … (auf Papier)“, so wie die Lehrkraft ihn eingetragen hat. */
function titelVon(roh: string): string {
  return roh.replace(/^[^:]{1,40}:\s*/, "").replace(/\s*\(auf Papier\)\s*$/, "").trim() || "Arbeit";
}

/** Die offenen Fehler-Erkenntnisse eines Blatts; ohne sie die falsch oder halb bewerteten Zeilen mit dem, was falsch war. */
function fehlerVon(worksheetId: number): { fehler: ArbeitsFehler[]; testId: number | null } {
  const erk = db().prepare("SELECT * FROM erkenntnisse WHERE worksheet_id = ? AND art = 'fehler' AND status = 'offen' AND quelle = 'blatt' ORDER BY id").all(worksheetId) as Erkenntnis[];
  if (erk.length) {
    return {
      fehler: erk.slice(0, MAX_FEHLER).map((e) => ({ text: e.text, skillId: e.skill_id, belege: belegeVon(e) })),
      testId: erk.find((e) => e.test_id)?.test_id ?? null,
    };
  }
  const zeilen = db()
    .prepare(
      `SELECT t.prompt, t.skill_id, at.feedback FROM attempts at JOIN tasks t ON t.id = at.task_id JOIN assignments a ON a.id = at.assignment_id
       WHERE a.worksheet_id = ? AND at.correct = 0 AND at.final = 1 ORDER BY t.position, t.id`,
    )
    .all(worksheetId) as { prompt: string; skill_id: string | null; feedback: string | null }[];
  const fehler = zeilen
    .map((z) => ({ text: [z.prompt, z.feedback].map((x) => String(x ?? "").replace(/\s+/g, " ").trim()).filter(Boolean).join(": ").slice(0, 300), skillId: z.skill_id, belege: [] }))
    .filter((f) => f.text)
    .slice(0, MAX_FEHLER);
  return { fehler, testId: null };
}

/**
 * Die neueste eingelesene Arbeit dieses Schülers mit offenen Fehlern, im Fach `fach` (leer: jedes Fach), höchstens ALTER_TAGE alt.
 * Null, wenn es keine gibt.
 */
export function eingeleseneArbeit(studentId: number, fach: string, now = new Date()): EingeleseneArbeit | null {
  const rows = db()
    .prepare(
      `SELECT id, title, subject, settings, created_at, probe_test_id FROM worksheets
       WHERE student_id = ? AND kind = 'ueberpruefung' AND settings LIKE '%"papier"%' AND (? = '' OR subject = ?)
         AND created_at >= datetime(?, ?)
       ORDER BY created_at DESC, id DESC LIMIT 6`,
    )
    .all(studentId, fach, fach, now.toISOString().slice(0, 19).replace("T", " "), `-${ALTER_TAGE} days`) as Zeile[];
  for (const w of rows) {
    const { fehler, testId } = fehlerVon(w.id);
    if (!fehler.length) continue;
    let datum = wienerTagVon(w.created_at);
    try {
      const s = JSON.parse(w.settings ?? "{}") as { papier?: { datum?: string } };
      if (s.papier?.datum && /^\d{4}-\d{2}-\d{2}$/.test(s.papier.datum)) datum = s.papier.datum;
    } catch {
      /* ein kaputtes settings-Feld nimmt nur das Datum */
    }
    const test = testId ? repo.getTest(testId) : w.probe_test_id ? repo.getTest(w.probe_test_id) : null;
    return {
      worksheetId: w.id,
      titel: titelVon(w.title),
      fach: w.subject,
      datum,
      eingelesen: wienerTagVon(w.created_at),
      note: testId && test ? test.grade : null,
      art: testId && test ? test.kind || "Schularbeit" : w.probe_test_id ? "Probeschularbeit" : "Arbeit",
      fehler,
    };
  }
  return null;
}

/** Heute (Wiener Zeit) eingelesen: dann nimmt Biko sie von selbst. */
export const heuteEingelesen = (a: Pick<EingeleseneArbeit, "eingelesen">, now = new Date()) => a.eingelesen === wienerDatum(now);

const tagMonat = (d: string) => `${Number(d.slice(8, 10))}.${Number(d.slice(5, 7))}.`;

/** Der Artikel zur Art einer Arbeit: „die Schularbeit“, „der Test“, „das Referat“; im Dativ „der“, „dem“, „dem“. */
function artikel(art: string, fall: "nom" | "dat"): string {
  const g = /test$/i.test(art) ? "m" : /^(Referat|Zeugnis)$/i.test(art) ? "n" : "f";
  return fall === "nom" ? { m: "der", n: "das", f: "die" }[g] : { m: "dem", n: "dem", f: "der" }[g];
}

/** „die Schularbeit „Gruselgeschichte“ vom 12.12. (Note 3)“; im Dativ „der Schularbeit …“ (nach „aus“). */
export function nennung(a: Pick<EingeleseneArbeit, "art" | "titel" | "datum" | "note">, fall: "nom" | "dat" = "nom"): string {
  // ein Titel, der nur die Art wiederholt („Schularbeit Deutsch“), sagt nichts Neues
  const titel = a.titel && a.titel !== "Arbeit" && !a.titel.toLowerCase().startsWith(a.art.toLowerCase()) ? ` „${a.titel}“` : "";
  return `${artikel(a.art, fall)} ${a.art}${titel} vom ${tagMonat(a.datum)}${a.note ? ` (Note ${a.note})` : ""}`;
}

/** Ein Fehler in einer Zeile, mit bis zu drei Stellen aus der Arbeit. */
export function fehlerZeile(f: ArbeitsFehler): string {
  const stellen = f.belege.slice(0, 3).map((b) => `„${b.falsch}“ → „${b.richtig}“`);
  return `${f.text}${stellen.length ? ` (z. B. ${stellen.join("; ")})` : ""}`;
}

/**
 * Die Anweisung für „Stoff vorbereiten“ aus den Fehlern der Arbeit: was erklärt und geübt werden soll, mit den echten Stellen als
 * Vorbild, höchstens ANWEISUNG_MAX Zeichen. Der Aufsatz selbst ist kein Stoff: neue Sätze, nichts nacherzählen.
 */
export function anweisungAus(a: EingeleseneArbeit): string {
  const kopf = `Fehler aus der korrigierten ${a.art === "Arbeit" ? "Arbeit" : a.art} (${a.fach}${a.note ? `, Note ${a.note}` : ""}). Erkläre zu jedem Fehler kurz die Regel mit einem eigenen Beispiel und übe sie mit neuen Sätzen und Wörtern. Die Stellen aus der Arbeit sind nur Vorbilder: den Text der Arbeit nicht nacherzählen und nicht abschreiben lassen.`;
  const zeilen: string[] = [];
  let laenge = kopf.length + 1;
  for (const [i, f] of a.fehler.entries()) {
    const z = `${i + 1}. ${fehlerZeile(f)}`;
    const kurz = laenge + z.length + 1 > ANWEISUNG_MAX ? `${i + 1}. ${f.text}` : z;
    if (laenge + kurz.length + 1 > ANWEISUNG_MAX) break;
    zeilen.push(kurz);
    laenge += kurz.length + 1;
  }
  return [kopf, ...zeilen].join("\n");
}

/** Die Fähigkeiten der Fehler (für Übungen ohne Erklärung), ohne Doppelte, nur die es gibt. */
export function faehigkeitenDer(a: Pick<EingeleseneArbeit, "fehler">): string[] {
  return [...new Set(a.fehler.map((f) => f.skillId).filter((x): x is string => Boolean(x && repo.getSkill(x))))];
}

/** Für den Stand, den die KI beim Lesen einer Nachricht der Lehrkraft bekommt. */
export function arbeitFuerLage(a: EingeleseneArbeit | null, genommen: boolean): string {
  if (!a) return "Es ist keine korrigierte Schularbeit oder Arbeit in diesem Fach eingelesen (Profil › Prüfungen › „Gelöstes Blatt einlesen“).";
  return [
    `Eingelesen ist ${nennung(a)}${genommen ? ", ihre Fehler sind schon der Stoff dieser Einheit" : ""}. Offene Fehler daraus:`,
    ...a.fehler.map((f) => `- ${fehlerZeile(f)}`),
  ].join("\n");
}
