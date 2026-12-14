/**
 * **Biko heute** (niko 14.12.2026, nach dem Sonntag mit vier Einheiten: „Das Biko heute … würde ich vielleicht noch machen“): ein Tag
 * auf einen Blick, Einheit für Einheit. Wann sie lief und wann sie geplant war, was Biko getan hat, was der Schüler gemacht hat
 * (lib/einheit-aktivitaeten.ts), richtig und falsch, Hefte, die längste Zeit ohne erfasste Tätigkeit und die KI-Kosten.
 *
 * Nur Gespeichertes, keine KI. Ändert nichts an Biko oder an der Einheit.
 *
 * Dazu eine Zeile je beendeter Einheit im Server-Log (`logZeile`, ohne Namen), damit sich ein Tag auch ohne Anmeldung aus dem Log
 * auswerten lässt.
 */
import { parseTime } from "./analysis";
import { einheitBudget } from "./ai/einheit-budget";
import { protokoll, type Eintrag } from "./biko-unterricht";
import { db } from "./db";
import { aktivitaetenDerEinheit, dauerText, uhrzeit, type Aktivitaet } from "./einheit-aktivitaeten";
import { zeitfenster } from "./planung/heute";
import { slotDatum } from "./planung/repo";
import { istDatum, tagAddieren, wienerDatum, wienerMinuten } from "./planung/zeit";
import { getUnit, platzFuerEinheit, type UnitView } from "./units";

/** Kürzere Lücken ohne erfasste Tätigkeit sind normales Erklären und Nachdenken: sie zählen nicht als Stille. */
export const STILLE_MIN_MS = 10 * 60_000;

/** So viele Protokoll-Einträge zeigt die Seite höchstens je Einheit. */
const PROTOKOLL_MAX = 400;

export type Stille = { von: number; bis: number; ms: number };

export type BikoInEinheit = {
  /** läuft gerade (der Schalter ist an) */
  an: boolean;
  /** seit wann (ISO), wenn Biko eingeschaltet wurde */
  anSeit: string | null;
  /** so viele Übungen hat Biko geschickt */
  uebungen: number;
  /** Antworten und Tipps des Kindes im Protokoll */
  antworten: number;
  /** Stellen, an denen es hing (falsche Aufgabe, lange nichts) */
  hinweise: number;
  /** Biko kam ohne dich nicht weiter */
  braucht: number;
  /** das Protokoll, das Älteste zuerst */
  protokoll: Eintrag[];
};

export type EinheitImTag = {
  unit: UnitView;
  vorname: string;
  start: number;
  /** null: läuft noch */
  ende: number | null;
  /** der Platz im Wochenplan: „10:30–12:10“ und wie viele Minuten die Einheit darüber (+) oder davor (−) zu Ende ging */
  geplant: { label: string; ueberMin: number | null } | null;
  aktivitaeten: Aktivitaet[];
  /** Hefte am Tablet in dieser Einheit */
  hefte: number;
  aufgaben: { bearbeitet: number; richtig: number; offen: number };
  /** null: Biko war in dieser Einheit nie an */
  biko: BikoInEinheit | null;
  /** die längste Zeit ohne erfasste Tätigkeit (mindestens STILLE_MIN_MS), sonst null */
  stille: Stille | null;
  kostenEur: number;
};

/** Arten, deren Aufgaben als „bearbeitet, richtig“ zählen (Spiele und Vokabeln haben eigene Zahlen). */
const MIT_AUFGABEN = new Set<Aktivitaet["art"]>(["uebung", "minitest", "lernkontrolle", "probe", "papier", "whiteboard"]);

/**
 * Die längste Lücke zwischen `beginn` und `schluss`, die keiner der Bereiche abdeckt (ein Punkt ist ein Bereich ohne Länge).
 * Null, wenn keine Lücke mindestens `min` lang ist.
 */
export function laengsteStille(beginn: number, schluss: number, bereiche: [number, number][], min = STILLE_MIN_MS): Stille | null {
  if (!(schluss > beginn)) return null;
  const xs = bereiche
    .map(([a, b]) => [Math.max(beginn, Math.min(a, b)), Math.min(schluss, Math.max(a, b))] as [number, number])
    .filter(([a, b]) => b >= a && a <= schluss && b >= beginn)
    .sort((x, y) => x[0] - y[0]);
  let best: Stille | null = null;
  let frei = beginn;
  const pruefe = (bis: number) => {
    if (bis - frei >= min && (!best || bis - frei > best.ms)) best = { von: frei, bis, ms: bis - frei };
  };
  for (const [a, b] of xs) {
    if (a > frei) pruefe(a);
    frei = Math.max(frei, b);
  }
  pruefe(schluss);
  return best;
}

function bikoDerEinheit(unitId: number): BikoInEinheit | null {
  const z = db().prepare("SELECT an, daten, an_seit FROM biko_unterricht WHERE unit_id = ?").get(unitId) as { an: number; daten: string; an_seit: string | null } | undefined;
  const eintraege = protokoll(unitId, PROTOKOLL_MAX).reverse();
  if (!z?.an_seit && !eintraege.length) return null;
  let uebungen = 0;
  try {
    uebungen = Number((JSON.parse(z?.daten ?? "{}") as { uebungen?: unknown }).uebungen) || 0;
  } catch {
    // kaputte Daten: dann eben 0
  }
  const zaehle = (art: Eintrag["art"]) => eintraege.filter((e) => e.art === art).length;
  return { an: Boolean(z?.an), anSeit: z?.an_seit ?? null, uebungen, antworten: zaehle("kind"), hinweise: zaehle("hinweis"), braucht: zaehle("braucht"), protokoll: eintraege };
}

/** Alles über eine Einheit für „Biko heute“; null, wenn es sie nicht gibt. */
export function einheitImTag(unitId: number, now = Date.now()): EinheitImTag | null {
  const unit = getUnit(unitId);
  if (!unit) return null;
  const start = Date.parse(unit.started_at);
  const ende = unit.ended_at ? Date.parse(unit.ended_at) : null;
  const schluss = ende ?? now;
  const aktivitaeten = aktivitaetenDerEinheit(unitId, now);
  const biko = bikoDerEinheit(unitId);

  // was als Tätigkeit zählt: jede Tätigkeit mit Beginn und Ende, jedes Heft vom Schicken bis zur Abgabe, jede Antwort im Protokoll
  const hefte = db().prepare("SELECT created_at, abgegeben_at, updated_at FROM hefte WHERE unit_id = ?").all(unitId) as { created_at: string; abgegeben_at: string | null; updated_at: string }[];
  const bereiche: [number, number][] = [
    ...aktivitaeten.map((a) => [a.start, a.ende] as [number, number]),
    ...hefte.map((h) => [parseTime(h.created_at), parseTime(h.abgegeben_at ?? h.updated_at)] as [number, number]),
    ...(biko?.protokoll ?? []).filter((e) => e.art === "kind").map((e) => [Date.parse(e.at), Date.parse(e.at)] as [number, number]),
  ];

  const aufgaben = { bearbeitet: 0, richtig: 0, offen: 0 };
  for (const a of aktivitaeten) {
    if (!MIT_AUFGABEN.has(a.art)) continue;
    aufgaben.bearbeitet += a.bearbeitet ?? 0;
    aufgaben.richtig += a.richtig;
    aufgaben.offen += a.offen ?? 0;
  }

  let geplant: EinheitImTag["geplant"] = null;
  const platz = platzFuerEinheit(unit);
  if (platz) {
    const f = zeitfenster(platz, new Date(start));
    const gleicherTag = ende !== null && wienerDatum(new Date(ende)) === slotDatum(platz.week_start, platz.weekday);
    geplant = { label: f.label, ueberMin: gleicherTag ? wienerMinuten(new Date(ende)) - (platz.start_min + platz.geplante_dauer) : null };
  }

  let kostenEur = 0;
  try {
    kostenEur = einheitBudget(unitId).kostenEur;
  } catch {
    // ohne KI-Tabellen (alte Datenbank): keine Kosten
  }

  return {
    unit,
    vorname: unit.student_name.split(" ")[0] ?? unit.student_name,
    start,
    ende,
    geplant,
    aktivitaeten,
    hefte: hefte.length,
    aufgaben,
    biko,
    stille: laengsteStille(start, schluss, bereiche),
    kostenEur,
  };
}

/** Alle Einheiten, die an diesem Tag (YYYY-MM-DD, Wien) begonnen haben, nach Beginn geordnet. */
export function einheitenAmTag(tag: string, now = Date.now()): EinheitImTag[] {
  if (!istDatum(tag)) return [];
  // grob einen Tag davor und danach holen, dann genau nach dem Wiener Datum filtern (keine Zeitzonen-Rechnung in SQL)
  const ids = db()
    .prepare("SELECT id, started_at FROM units WHERE started_at >= ? AND started_at < ? ORDER BY started_at, id")
    .all(`${tagAddieren(tag, -1)}T00:00`, `${tagAddieren(tag, 2)}T00:00`) as { id: number; started_at: string }[];
  return ids.filter((r) => wienerDatum(new Date(r.started_at)) === tag).flatMap((r) => einheitImTag(r.id, now) ?? []);
}

export type TagSumme = { einheiten: number; mitBiko: number; bearbeitet: number; richtig: number; offen: number; hefte: number; kostenEur: number };

export function tagSumme(xs: EinheitImTag[]): TagSumme {
  return xs.reduce<TagSumme>(
    (s, e) => ({
      einheiten: s.einheiten + 1,
      mitBiko: s.mitBiko + (e.biko ? 1 : 0),
      bearbeitet: s.bearbeitet + e.aufgaben.bearbeitet,
      richtig: s.richtig + e.aufgaben.richtig,
      offen: s.offen + e.aufgaben.offen,
      hefte: s.hefte + e.hefte,
      kostenEur: s.kostenEur + e.kostenEur,
    }),
    { einheiten: 0, mitBiko: 0, bearbeitet: 0, richtig: 0, offen: 0, hefte: 0, kostenEur: 0 },
  );
}

const cent = (eur: number) => `${eur.toFixed(2).replace(".", ",")} €`;

/**
 * Eine Zeile fürs Server-Log, **ohne Namen und ohne Inhalte**: Nummer, Fach, Zeiten in Wien, Plan, Biko, Aufgaben, Hefte,
 * Tätigkeiten nach Art, längste Stille, KI-Kosten. Beispiel:
 * `[Biko heute] Einheit 217 · Mathematik · 10:40–13:19 · geplant 10:30–12:10, +69 min · Biko ab 10:51, 4 Übungen, 3 Antworten,
 * 1 Hinweis · Aufgaben 11/12 richtig · Hefte 4 · Tätigkeiten: Heft 4, Spiel 1 · still 11:27–13:19 (1 h 52 min) · KI 0,04 €`
 */
export function logZeile(e: EinheitImTag): string {
  const teile = [`Einheit ${e.unit.id}`];
  if (e.unit.subject) teile.push(e.unit.subject);
  teile.push(`${uhrzeit(e.start)}–${e.ende ? uhrzeit(e.ende) : "läuft"}`);
  if (e.geplant) teile.push(`geplant ${e.geplant.label}${e.geplant.ueberMin ? `, ${e.geplant.ueberMin > 0 ? "+" : "−"}${Math.abs(e.geplant.ueberMin)} min` : ""}`);
  if (e.biko) {
    const b = e.biko;
    teile.push([`Biko${b.anSeit ? ` ab ${uhrzeit(Date.parse(b.anSeit))}` : ""}`, `${b.uebungen} Übungen`, `${b.antworten} Antworten`, `${b.hinweise} Hinweise`, ...(b.braucht ? [`${b.braucht}× braucht dich`] : [])].join(", "));
  } else teile.push("ohne Biko");
  const a = e.aufgaben;
  if (a.bearbeitet) teile.push(`Aufgaben ${a.richtig}/${a.bearbeitet - a.offen} richtig${a.offen ? `, ${a.offen} offen` : ""}`);
  if (e.hefte) teile.push(`Hefte ${e.hefte}`);
  const arten = new Map<string, number>();
  for (const x of e.aktivitaeten) {
    const k = x.art === "papier" && x.heft ? "heft" : x.art;
    arten.set(k, (arten.get(k) ?? 0) + 1);
  }
  if (arten.size) teile.push(`Tätigkeiten: ${[...arten].map(([k, n]) => `${k} ${n}`).join(", ")}`);
  if (e.stille) teile.push(`still ${uhrzeit(e.stille.von)}–${uhrzeit(e.stille.bis)} (${dauerText(e.stille.ms)})`);
  teile.push(`KI ${cent(e.kostenEur)}`);
  return `[Biko heute] ${teile.join(" · ")}`;
}

/** Schreibt die Log-Zeile einer Einheit (nach dem Beenden). Scheitert nie. */
export function meldeEinheit(unitId: number, now = Date.now()): void {
  try {
    const e = einheitImTag(unitId, now);
    if (e) console.log(logZeile(e));
  } catch (err) {
    console.warn(`[Biko heute] Einheit ${unitId}: keine Zeile (${err instanceof Error ? err.message : "Fehler"})`);
  }
}
