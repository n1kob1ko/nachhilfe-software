/**
 * Lernkarten-Archiv (niko 2026-12-21): „Die Lernkarten, also wie Vokabeln und solche Sachen, sollen automatisch nach einem
 * Monat weg, damit das nicht überfüllt wird … aber irgendwo für mich gespeichert.“ Gilt für Spielkarten-Sätze
 * (lib/spielkarten.ts) und Vokabellisten (lib/vokabellisten.ts).
 *
 * Regeln:
 * - Ein Satz oder eine Liste kommt ARCHIV_TAGE nach der letzten Änderung ins Archiv (Speichern, „Ins Spiel nehmen“,
 *   „Zurückholen“ zählen als Änderung).
 * - Nicht, solange ein Test noch ansteht, der dazu gehört: der Test aus „Test steht an“ bzw. „Stoff vorbereiten“, aus dem
 *   die Karten kommen, oder ein geplanter Test im selben Fach (Vokabellisten: Englisch). Am Tag nach dem Test geht es.
 * - Nie automatisch, wenn die Lehrkraft „Behalten“ gewählt hat (zum Beispiel Latein-Vokabeln für das ganze Jahr).
 * - Archiviert heißt: nicht mehr in der Schüler-App, in den Spielen, beim Übung erstellen und in der Liste der Lehrkraft.
 *   Text, Lernzettel und was der Schüler geübt hat (Runden, Karteikasten) bleiben; „Zurückholen“ macht alles wieder wie
 *   vorher. Die Lehrkraft findet das Archiv unten auf der Seite Spielkarten bzw. Vokabellisten des Schülers.
 */
import { db } from "./db";
import { tagAddieren, wienerDatum } from "./planung/zeit";
import * as repo from "./repo";

export const ARCHIV_TAGE = 30;

export type ArchivArt = "spielkarten" | "vokabeln";

const TABELLE: Record<ArchivArt, "spielkarten" | "vokabellisten"> = { spielkarten: "spielkarten", vokabeln: "vokabellisten" };

/** Die Spalten, die jede Zeile beider Tabellen für das Archiv hat. */
export type ArchivFelder = { archiviert_at: string | null; archiv_grund: string; behalten: number };

/** Ein Datum aus SQLite (UTC, „YYYY-MM-DD HH:MM:SS“) als Wiener Datum. */
export function wienerTagVon(sqlZeit: string): string {
  const d = new Date(`${sqlZeit.replace(" ", "T")}${/[zZ]|[+-]\d\d:?\d\d$/.test(sqlZeit) ? "" : "Z"}`);
  return Number.isNaN(d.getTime()) ? sqlZeit.slice(0, 10) : wienerDatum(d);
}

/** Vereinfacht einen Fachnamen zum Vergleichen: „Geografie und Wirtschaftsbildung“, „GWB“, „Geo“ → „geo“. */
export function fachSchluessel(roh: string): string {
  const s = roh
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z]/g, "");
  if (!s) return "";
  if (/^(gw|gwb|gwk|geo)/.test(s) || s.startsWith("erdkunde")) return "geo";
  if (s.startsWith("bio") || s === "bu" || s === "bus") return "bio";
  if (s.startsWith("mathe") || s === "m" || s === "am") return "mathe";
  if (s.startsWith("gs") || s.startsWith("geschichte") || s === "gpb") return "geschichte";
  if (s.startsWith("engl") || s === "e") return "englisch";
  if (s.startsWith("deut") || s === "d") return "deutsch";
  if (s.startsWith("phys") || s === "ph") return "physik";
  if (s.startsWith("chem") || s === "ch") return "chemie";
  if (s.startsWith("lat") || s === "l") return "latein";
  if (s.startsWith("franz") || s === "f") return "franzoesisch";
  if (s.startsWith("span")) return "spanisch";
  if (s.startsWith("pup") || s.startsWith("psych") || s.startsWith("philo")) return "pup";
  return s;
}

/** Gehören zwei Fachnamen zusammen? Leere Namen passen zu nichts. */
export function fachPasst(a: string, b: string): boolean {
  const x = fachSchluessel(a);
  const y = fachSchluessel(b);
  return !!x && !!y && x === y;
}

/** Was mit einem Satz oder einer Liste passiert, die nicht im Archiv ist. */
export type ArchivPlan =
  | { art: "behalten" }
  /** ein Test steht noch an: bleibt mindestens bis zum Tag danach */
  | { art: "test"; datum: string; titel: string; ab: string }
  /** kommt an diesem Tag ins Archiv (heute oder früher: beim nächsten Durchlauf) */
  | { art: "datum"; ab: string };

type Zeile = ArchivFelder & { id: number; student_id: number; updated_at: string; fach?: string; stoffpaket_id?: number | null };

/** Die geplanten Tests, die eine Zeile halten: zuerst der Test ihres Pakets, dann alle im selben Fach; der späteste zählt. */
function halteTests(art: ArchivArt, z: Zeile, heute: string, tests?: repo.TestResult[]): { datum: string; titel: string }[] {
  const out: { datum: string; titel: string }[] = [];
  if (art === "spielkarten" && z.stoffpaket_id) {
    const t = db()
      .prepare(
        "SELECT t.date AS datum, COALESCE(NULLIF(t.title, ''), t.kind || ' ' || t.subject) AS titel FROM stoffpakete p JOIN tests t ON t.id = p.pruefung_id WHERE p.id = ? AND t.status = 'geplant' AND t.date >= ?",
      )
      .get(z.stoffpaket_id, heute) as { datum: string; titel: string } | undefined;
    if (t) out.push(t);
  }
  const fach = art === "vokabeln" ? "Englisch" : (z.fach ?? "");
  if (fach)
    for (const t of tests ?? repo.upcomingTests(heute, z.student_id))
      if (t.student_id === z.student_id && t.date >= heute && fachPasst(fach, t.subject)) out.push({ datum: t.date, titel: t.title || `${t.kind} ${t.subject}` });
  return out;
}

/** Wann die Zeile ins Archiv kommt (oder warum nicht). `tests`: die geplanten Tests des Schülers, wenn schon gelesen. */
export function archivPlan(art: ArchivArt, z: Zeile, heute = wienerDatum(), tests?: repo.TestResult[]): ArchivPlan {
  if (z.behalten) return { art: "behalten" };
  const ab = tagAddieren(wienerTagVon(z.updated_at), ARCHIV_TAGE);
  const halt = halteTests(art, z, heute, tests).sort((a, b) => b.datum.localeCompare(a.datum))[0];
  if (halt) {
    const nachTest = tagAddieren(halt.datum, 1);
    return { art: "test", datum: halt.datum, titel: halt.titel, ab: nachTest > ab ? nachTest : ab };
  }
  return { art: "datum", ab };
}

/** Ist die Zeile heute fällig fürs Archiv? */
export const archivFaellig = (p: ArchivPlan, heute: string) => p.art !== "behalten" && p.ab <= heute;

function zeile(art: ArchivArt, id: number): Zeile | null {
  return (db().prepare(`SELECT * FROM ${TABELLE[art]} WHERE id = ?`).get(id) as Zeile | undefined) ?? null;
}

/** Legt einen Satz oder eine Liste ins Archiv. `grund`: 'auto' (nach einem Monat) oder 'hand' (die Lehrkraft). */
export function archiviere(art: ArchivArt, id: number, grund: "auto" | "hand"): boolean {
  return db().prepare(`UPDATE ${TABELLE[art]} SET archiviert_at = datetime('now'), archiv_grund = ? WHERE id = ? AND archiviert_at IS NULL`).run(grund, id).changes > 0;
}

/**
 * Holt einen Satz oder eine Liste aus dem Archiv zurück. Zählt als Änderung: der nächste Monat beginnt heute, sonst käme
 * er beim nächsten Durchlauf gleich wieder ins Archiv.
 */
export function holeZurueck(art: ArchivArt, id: number): boolean {
  return db().prepare(`UPDATE ${TABELLE[art]} SET archiviert_at = NULL, archiv_grund = '', updated_at = datetime('now') WHERE id = ? AND archiviert_at IS NOT NULL`).run(id).changes > 0;
}

/** „Behalten“: kommt nie automatisch ins Archiv (bleibt von Hand archivierbar). */
export function setzeBehalten(art: ArchivArt, id: number, ja: boolean): void {
  db().prepare(`UPDATE ${TABELLE[art]} SET behalten = ? WHERE id = ?`).run(ja ? 1 : 0, id);
}

/** Wem die Zeile gehört (für die Aktionen), null wenn es sie nicht gibt. */
export function archivSchueler(art: ArchivArt, id: number): number | null {
  return zeile(art, id)?.student_id ?? null;
}

export type ArchivLauf = { spielkarten: number[]; vokabeln: number[] };

/**
 * Der tägliche Durchlauf (instrumentation.ts, stündlich): legt alles Fällige ins Archiv. Gibt die ids zurück, damit der
 * Aufrufer weiß, wessen Schüler-App neu laden muss.
 */
export function archivLauf(heute = wienerDatum()): ArchivLauf {
  const out: ArchivLauf = { spielkarten: [], vokabeln: [] };
  // nur Kandidaten lesen: was seit ARCHIV_TAGE nicht geändert wurde (ein Tag Puffer für die Zeitzone)
  const grenze = tagAddieren(heute, -ARCHIV_TAGE + 1);
  const testsJe = new Map<number, repo.TestResult[]>();
  const testsVon = (sid: number) => {
    let t = testsJe.get(sid);
    if (!t) testsJe.set(sid, (t = repo.upcomingTests(heute, sid)));
    return t;
  };
  for (const art of ["spielkarten", "vokabeln"] as const) {
    const kandidaten = db().prepare(`SELECT * FROM ${TABELLE[art]} WHERE archiviert_at IS NULL AND behalten = 0 AND updated_at < ?`).all(grenze) as Zeile[];
    for (const z of kandidaten) if (archivFaellig(archivPlan(art, z, heute, testsVon(z.student_id)), heute) && archiviere(art, z.id, "auto")) out[art].push(z.id);
  }
  return out;
}

/** Für die Seiten: „kommt am 20. Jän. ins Archiv“ usw., kurz. */
export function archivHinweis(p: ArchivPlan, datum: (d: string) => string): string {
  if (p.art === "behalten") return "wird behalten";
  if (p.art === "test") return `wartet auf den Test am ${datum(p.datum)}`;
  return `ins Archiv am ${datum(p.ab)}`;
}
