/**
 * Spielkarten: eigener Stoff eines Schülers für die Lernspiele, in jedem Fach (niko 2026-11-16, Bio „Evolution und
 * Plattentektonik“). Ein Satz Karten hat einen Titel, ein Fach und den Text der Karten (lib/spielkarten-text.ts). Die
 * Lehrkraft schreibt ihn beim Schüler unter „Spielkarten“ oder übernimmt ihn aus „Stoff vorbereiten“ (lib/stoffpaket.ts).
 *
 * In der Schüler-App sind alle aktiven Sätze das Spiel „Dein Stoff“ (lib/lernspiele.ts, Art `stoff`), auch als Fragen im
 * Blockwerk. Sind mehrere im Spiel (niko 2026-11-30, Tiffany: Geo-Test und Physik-Test), wählt der Schüler im Spiel einen
 * Satz oder „Alle gemischt“ (`students.stoff_wahl`, `spielStoff`). Die App prüft jede Antwort an den gespeicherten
 * Karten, nie mit KI.
 */
import { db, json } from "./db";
import type { ArchivFelder } from "./lernkarten-archiv";
import type { Kandidat } from "./lernspiele-karten";
import * as repo from "./repo";
import { leseLernzettel } from "./spielkarten-lernzettel";
import { alsSpielKarte, KARTEN_MIN, leseKarten, type EigeneKarte } from "./spielkarten-text";

export type SpielkartenRow = {
  id: number;
  student_id: number;
  teacher_id: number | null;
  titel: string;
  fach: string;
  text: string;
  /** Lernzettel zum Lesen vor dem Quiz (lib/spielkarten-lernzettel.ts); '' = keiner */
  lernzettel: string;
  skill_id: string | null;
  stoffpaket_id: number | null;
  aktiv: number;
  created_at: string;
  updated_at: string;
} & ArchivFelder;
export type Spielkarten = SpielkartenRow & { karten: number };

/** Die Fähigkeit der Runden, wenn der Satz an keiner hängt: zählt nicht für eine Fähigkeit im Lernstand. */
export const EIGENER_STOFF = "stoff.eigen";
export const TITEL_MAX = 80;
/** So lange gilt ein Satz als aktueller Stoff (danach kommt er nur noch zum Wiederholen). */
export const FRISCH_TAGE = 30;

const mitZahl = (r: SpielkartenRow): Spielkarten => ({ ...r, karten: leseKarten(r.text).karten.length });

/** Die Sätze eines Schülers, der zuletzt geänderte zuerst; ohne die im Archiv (lib/lernkarten-archiv.ts). */
export function saetzeVon(studentId: number): Spielkarten[] {
  return (db().prepare("SELECT * FROM spielkarten WHERE student_id = ? AND archiviert_at IS NULL ORDER BY updated_at DESC, id DESC").all(studentId) as SpielkartenRow[]).map(mitZahl);
}

/** Die Sätze im Archiv, der zuletzt archivierte zuerst. */
export function archivSaetzeVon(studentId: number): Spielkarten[] {
  return (db().prepare("SELECT * FROM spielkarten WHERE student_id = ? AND archiviert_at IS NOT NULL ORDER BY archiviert_at DESC, id DESC").all(studentId) as SpielkartenRow[]).map(mitZahl);
}

export function getSatz(id: number): Spielkarten | null {
  const r = db().prepare("SELECT * FROM spielkarten WHERE id = ?").get(id) as SpielkartenRow | undefined;
  return r ? mitZahl(r) : null;
}

export type Speichern = { ok: true; id: number } | { ok: false; fehler: string[] };

/**
 * Speichert einen neuen Satz (ohne id) oder ändert einen desselben Schülers. Zeilen mit Fehlern halten das Speichern auf.
 * Ein Satz aus dem Archiv kommt beim Speichern zurück (lib/lernkarten-archiv.ts).
 */
export function speichereSatz(input: {
  id?: number | null;
  studentId: number;
  teacherId: number | null;
  titel: string;
  fach: string;
  text: string;
  /** undefined: bleibt, wie er ist (beim Übernehmen aus „Stoff vorbereiten“ gibt es keinen) */
  lernzettel?: string;
  aktiv?: boolean;
  skillId?: string | null;
  stoffpaketId?: number | null;
}): Speichern {
  const titel = input.titel.replace(/\s+/g, " ").trim();
  const fach = input.fach.replace(/\s+/g, " ").trim().slice(0, 40);
  const text = input.text.replace(/\r\n?/g, "\n").trimEnd();
  const fehler: string[] = [];
  if (!titel) fehler.push("Gib den Karten einen Namen, zum Beispiel „Evolution“.");
  if (titel.length > TITEL_MAX) fehler.push(`Der Name hat höchstens ${TITEL_MAX} Zeichen.`);
  const gelesen = leseKarten(text);
  fehler.push(...gelesen.fehler.map((m) => m.text));
  if (!gelesen.fehler.length && !gelesen.karten.length) fehler.push("Schreib mindestens eine Karte, zum Beispiel: Wer sagte „Arten sind unveränderlich“? = Cuvier | Lamarck | Darwin");
  const lernzettel = input.lernzettel === undefined ? undefined : input.lernzettel.replace(/\r\n?/g, "\n").trim();
  if (lernzettel) fehler.push(...leseLernzettel(lernzettel).fehler.map((f) => `Lernzettel, ${f}`));
  if (!repo.getStudent(input.studentId)) fehler.push("Diese Schülerin bzw. diesen Schüler gibt es nicht mehr.");
  if (fehler.length) return { ok: false, fehler };
  const aktiv = input.aktiv === false ? 0 : 1;
  if (input.id) {
    const alt = getSatz(input.id);
    if (!alt || alt.student_id !== input.studentId) return { ok: false, fehler: ["Diese Spielkarten gibt es nicht mehr."] };
    db().prepare("UPDATE spielkarten SET titel = ?, fach = ?, text = ?, lernzettel = ?, aktiv = ?, archiviert_at = NULL, archiv_grund = '', updated_at = datetime('now') WHERE id = ?").run(titel, fach, text, lernzettel ?? alt.lernzettel, aktiv, input.id);
    return { ok: true, id: input.id };
  }
  const r = db()
    .prepare("INSERT INTO spielkarten (student_id, teacher_id, titel, fach, text, lernzettel, aktiv, skill_id, stoffpaket_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(input.studentId, input.teacherId, titel, fach, text, lernzettel ?? "", aktiv, input.skillId ?? null, input.stoffpaketId ?? null);
  return { ok: true, id: Number(r.lastInsertRowid) };
}

export function loescheSatz(id: number): void {
  db().prepare("DELETE FROM spielkarten WHERE id = ?").run(id);
}

/** Im Spiel oder nicht: ein Satz, der nicht mehr dran ist, bleibt gespeichert. */
export function setzeAktiv(id: number, aktiv: boolean): void {
  db().prepare("UPDATE spielkarten SET aktiv = ?, updated_at = datetime('now') WHERE id = ?").run(aktiv ? 1 : 0, id);
}

/** Alle Sätze, die gerade im Spiel sind (aktiv, mit genug Karten), der zuletzt geänderte zuerst. */
export function spielSaetze(studentId: number): Spielkarten[] {
  return saetzeVon(studentId).filter((s) => s.aktiv && s.karten >= KARTEN_MIN);
}

/** Der zuletzt geänderte Satz im Spiel; null, wenn es keinen gibt. */
export function spielSatz(studentId: number): Spielkarten | null {
  return spielSaetze(studentId)[0] ?? null;
}

/** Was der Schüler im Spiel gewählt hat: einen Satz (seine id) oder „alle“ gemischt. */
export type StoffWahl = number | "alle";

/** Die gespeicherte Wahl; „alle“, solange nichts gewählt ist oder der gewählte Satz nicht (mehr) im Spiel ist. */
export function stoffWahl(studentId: number): StoffWahl {
  const r = db().prepare("SELECT stoff_wahl FROM students WHERE id = ?").get(studentId) as { stoff_wahl: string | null } | undefined;
  const id = Number(r?.stoff_wahl);
  return Number.isInteger(id) && id > 0 && spielSaetze(studentId).some((s) => s.id === id) ? id : "alle";
}

/** Merkt die Wahl des Schülers; ein Satz, der nicht seiner oder nicht im Spiel ist, zählt als „alle“. */
export function setzeStoffWahl(studentId: number, wahl: StoffWahl): void {
  const ok = typeof wahl === "number" && spielSaetze(studentId).some((s) => s.id === wahl);
  db().prepare("UPDATE students SET stoff_wahl = ? WHERE id = ?").run(ok ? String(wahl) : "", studentId);
}

/** Was „Dein Stoff“ gerade spielt: der gewählte Satz oder alle Sätze im Spiel gemischt. */
export type SpielStoff = {
  /** für den Schüler: der Titel des Satzes, bei mehreren „Geo Test + Physik Test“ */
  titel: string;
  saetze: Spielkarten[];
  /** die letzte Änderung (ob es aktueller Stoff ist, `istFrisch`) */
  updated_at: string;
  gemischt: boolean;
};

/** Der Stoff für „Dein Stoff“ und die Fragen im Blockwerk; null, wenn kein Satz im Spiel ist. */
export function spielStoff(studentId: number): SpielStoff | null {
  const alle = spielSaetze(studentId);
  if (!alle.length) return null;
  const wahl = stoffWahl(studentId);
  const saetze = wahl === "alle" ? alle : alle.filter((s) => s.id === wahl);
  const titel = saetze.length === 1 ? saetze[0].titel : saetze.length === 2 ? `${saetze[0].titel} + ${saetze[1].titel}` : `${saetze.length} Sätze gemischt`;
  return { titel, saetze, updated_at: saetze[0].updated_at, gemischt: saetze.length > 1 };
}

/** Die Fähigkeit der Runden: die des Satzes; gemischt nur, wenn alle an derselben hängen. */
export function stoffSkill(s: SpielStoff): string {
  const skills = [...new Set(s.saetze.map(satzSkill))];
  return skills.length === 1 ? skills[0] : EIGENER_STOFF;
}

/** Die Karten aller Sätze des Stoffs, jede nur einmal (dieselbe Karte in zwei Sätzen zählt einmal). */
export function stoffKandidatenVon(s: SpielStoff): Kandidat[] {
  const gesehen = new Set<string>();
  return s.saetze.flatMap(satzKandidaten).filter((k) => !gesehen.has(k.karte.key) && !!gesehen.add(k.karte.key));
}

/** Die Karten der Sätze als Text mit ihrer Fähigkeit, für Glasklar und Wortschloss (lib/lernspiele.ts). */
export function stoffKarten(s: SpielStoff): { karten: EigeneKarte[]; skill: string }[] {
  return s.saetze.map((x) => ({ karten: leseKarten(x.text).karten, skill: satzSkill(x) }));
}

/** Ist der Satz aktueller Stoff (in den letzten 30 Tagen angelegt oder geändert)? `heute`: Wiener Datum. */
export function istFrisch(s: Pick<SpielkartenRow, "updated_at">, heute: string): boolean {
  const tage = (Date.parse(`${heute}T12:00:00Z`) - Date.parse(`${s.updated_at.slice(0, 10)}T12:00:00Z`)) / 86_400_000;
  return tage <= FRISCH_TAGE;
}

/** Die Fähigkeit, an der die Runden des Satzes hängen. */
export const satzSkill = (s: Pick<SpielkartenRow, "skill_id">) => s.skill_id || EIGENER_STOFF;

/** Die Karten des Satzes für das Lernspiel (alle auf derselben Stufe: es ist der Stoff, den die Lehrkraft will). */
export function satzKandidaten(s: Spielkarten): Kandidat[] {
  const skill = satzSkill(s);
  return leseKarten(s.text).karten.map((k: EigeneKarte) => ({ karte: alsSpielKarte(k, skill), stufe: 1 }));
}

export type SatzStand = { runden: number; richtig: number; antworten: number; schwer: { loesung: string; mal: number }[] };

/** Was der Schüler mit den Karten dieses Satzes gespielt hat (letzte 60 Runden „Dein Stoff“, auch im Blockwerk). */
export function satzStand(s: Spielkarten): SatzStand {
  const karten = new Map(satzKandidaten(s).map((k) => [k.karte.key, k.karte]));
  const rows = db()
    .prepare("SELECT antworten FROM spielrunden WHERE student_id = ? AND art = 'stoff' AND beendet_at IS NOT NULL ORDER BY id DESC LIMIT 60")
    .all(s.student_id) as { antworten: string }[];
  let runden = 0;
  let richtig = 0;
  let antworten = 0;
  const falsch = new Map<string, number>();
  for (const r of rows) {
    const eigene = (json<{ key: string; richtig: boolean }[]>(r.antworten, []) ?? []).filter((a) => karten.has(a.key));
    if (!eigene.length) continue;
    runden++;
    for (const a of eigene) {
      antworten++;
      if (a.richtig) richtig++;
      else falsch.set(a.key, (falsch.get(a.key) ?? 0) + 1);
    }
  }
  const schwer = [...falsch.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([key, mal]) => ({ loesung: karten.get(key)!.loesung, mal }));
  return { runden, richtig, antworten, schwer };
}

/** Die Spielkarten, die ein Lauf von „Stoff vorbereiten“ gemacht hat (lib/stoffpaket.ts). */
export function spielkartenVon(stoffpaketId: number): Spielkarten[] {
  return (db().prepare("SELECT * FROM spielkarten WHERE stoffpaket_id = ? ORDER BY id").all(stoffpaketId) as SpielkartenRow[]).map(mitZahl);
}

/** Für die Wahl im Spiel (components/lernen/StoffWahl.tsx): die Sätze im Spiel und was der Schüler gewählt hat. */
export function stoffAuswahl(studentId: number): { liste: { id: number; titel: string; fach: string; lesen: boolean }[]; wahl: StoffWahl } {
  return { liste: spielSaetze(studentId).map((s) => ({ id: s.id, titel: s.titel, fach: s.fach, lesen: !!s.lernzettel.trim() })), wahl: stoffWahl(studentId) };
}

/**
 * Die Lernzettel der Sätze im Spiel, für „Deine Unterlagen“ in der Schüler-App. Ein Satz, der nicht (mehr) im Spiel ist,
 * zeigt seinen Zettel nicht: die Lehrkraft nimmt ihn mit „Aus dem Spiel nehmen“ heraus.
 */
export function kartenLernzettelFuer(studentId: number): { id: number; titel: string; fach: string }[] {
  return spielSaetze(studentId)
    .filter((s) => s.lernzettel.trim())
    .map((s) => ({ id: s.id, titel: s.titel, fach: s.fach }));
}

/** Der Lernzettel eines Satzes für diesen Schüler; null, wenn der Satz nicht seiner, nicht im Spiel oder ohne Zettel ist. */
export function kartenLernzettel(studentId: number, satzId: number): Spielkarten | null {
  const s = spielSaetze(studentId).find((x) => x.id === satzId);
  return s && s.lernzettel.trim() ? s : null;
}
