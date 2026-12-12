/**
 * **Federwacht** (niko 2026-12-11: „da gibts ein spiel federwacht. ich will es in die app implementieren als spiel“,
 * auf der Karte dazu: „Nur das Spiel“): nikos Vogel-Spiel (Vögel verschmelzen, das Nest gegen Krabbler verteidigen) läuft
 * unverändert in der Schüler-App, ohne Fragen und ohne Wirkung auf den Lernstand. Das Spiel selbst sind die Dateien unter
 * public/spiele/federwacht (aus nikos Repo NNN, Ordner federwacht); es zählt und rechnet alles am Gerät.
 *
 * Hier liegt nur, was die App dazu braucht:
 * - der **Spielstand je Schüler** (`federwacht_staende`): Federn, Vögel, Upgrades, Rekorde und eine angefangene Runde, so
 *   wie das Spiel sie schickt (`{ meta, run, t }`). Mehrere Kinder teilen sich ein Tablet, und dasselbe Kind spielt am
 *   Tablet und am Handy: der Stand hängt am Schüler, nicht am Gerät. Der zuletzt geschickte gilt (wie in der Keto-App,
 *   aus der das Spiel kommt); das Gerät behält eine Kopie und nimmt beim Öffnen den neueren von beiden.
 * - die **Spielzeiten** (`federwacht_zeiten`): aus den Speicherungen einer laufenden Runde, damit in der Einheit steht,
 *   dass und wie lange gespielt wurde (lib/einheit-aktivitaeten.ts).
 *
 * Der Server prüft nur Form und Größe: Der Stand ist ein Spielstand, kein Lernbeleg, und steht in keiner Bestenliste.
 */
import { db, json } from "./db";

/** Größer wird kein Spielstand (ein voller ist ein paar kB). */
export const FEDER_STAND_MAX_ZEICHEN = 200_000;
/** Liegen zwei Speicherungen einer Runde höchstens so weit auseinander, ist es dieselbe Spielzeit. */
export const FEDER_PAUSE_MS = 4 * 60_000;

/** Was das Spiel schickt und wieder bekommt: `meta` (alles, was bleibt), `run` (die angefangene Runde) und `t` (ms). */
export type FederStand = { meta: Record<string, unknown>; run: Record<string, unknown> | null; t: number };

/**
 * niko 2026-12-12: „Blende das federwacht Spiel aus daweil da es noch in Arbeit ist“. Solange das `false` ist, sehen
 * Schüler Federwacht nirgends (keine Kachel, die Spielseite führt zurück zu den Spielen, auch am Tablet). Nur der
 * Test-Schüler aus Mehr › Spiele testen sieht es weiter, damit man es ansehen kann. Code, Dateien und Spielstände
 * bleiben. Wieder einblenden: hier `true` setzen.
 */
export const FEDERWACHT_FUER_ALLE = false;

/** Sieht dieser Schüler Federwacht? */
export const federSichtbar = (s: { spiele_test?: number | null } | null | undefined) => FEDERWACHT_FUER_ALLE || s?.spiele_test != null;

/** Unter diesem Namen liegt der Spielstand des Schülers am Gerät; das Spiel schickt ihn bei jedem Speichern mit. */
export const federSchluessel = (studentId: number) => `s${studentId}`;

const istObjekt = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/** Nur die drei Felder, in der richtigen Form; null: kein Spielstand. */
export function gueltigerFederStand(wert: unknown, jetzt = Date.now()): FederStand | null {
  if (!istObjekt(wert) || !istObjekt(wert.meta)) return null;
  const run = wert.run === null || wert.run === undefined ? null : istObjekt(wert.run) ? wert.run : undefined;
  if (run === undefined) return null;
  // eine Uhr, die weit vorgeht, soll spätere Stände anderer Geräte nicht aussperren
  const t = Number.isFinite(Number(wert.t)) && Number(wert.t) > 0 ? Math.min(Math.round(Number(wert.t)), jetzt) : jetzt;
  return { meta: wert.meta, run, t };
}

/** Der gespeicherte Spielstand des Schülers, oder null. */
export function federStand(studentId: number): FederStand | null {
  const z = db().prepare("SELECT stand, at FROM federwacht_staende WHERE student_id = ?").get(studentId) as { stand: string; at: number } | undefined;
  if (!z || !z.stand) return null;
  const s = json<{ meta?: unknown; run?: unknown } | null>(z.stand, null);
  return s && istObjekt(s.meta) ? { meta: s.meta, run: istObjekt(s.run) ? s.run : null, t: z.at } : null;
}

const zahl = (x: unknown) => (Number.isFinite(Number(x)) && Number(x) > 0 ? Math.floor(Number(x)) : 0);

/** Für die Kachel im Tab „Spiele“: der Rekord (Welle) und, wenn eine Runde angefangen ist, die Welle, bei der es weitergeht. */
export function federKurz(stand: FederStand | null): { rekord: number; weiter: number | null } {
  if (!stand) return { rekord: 0, weiter: null };
  const rec = istObjekt(stand.meta.rec) ? zahl(stand.meta.rec.wave) : 0;
  const welle = stand.run ? zahl(stand.run.wave) : 0;
  return { rekord: Math.max(zahl(stand.meta.best), rec), weiter: welle > 0 ? welle + 1 : null };
}

/**
 * Den Spielstand merken. Läuft gerade eine Runde (oder ist sie eben zu Ende), zählt die Zeit seit der letzten Speicherung
 * als Spielzeit. `false`: kein gültiger Stand.
 */
export function merkeFederStand(studentId: number, wert: unknown, jetzt = Date.now()): boolean {
  const s = gueltigerFederStand(wert, jetzt);
  if (!s) return false;
  let text: string;
  try {
    text = JSON.stringify({ meta: s.meta, run: s.run });
  } catch {
    return false;
  }
  if (text.length > FEDER_STAND_MAX_ZEICHEN) return false;
  const conn = db();
  conn.transaction(() => {
    conn
      .prepare(
        `INSERT INTO federwacht_staende (student_id, stand, at) VALUES (?, ?, ?)
         ON CONFLICT(student_id) DO UPDATE SET stand = excluded.stand, at = excluded.at, updated_at = datetime('now')`,
      )
      .run(studentId, text, s.t);
    merkeSpielzeit(studentId, s.run ? zahl(s.run.wave) + 1 : null, jetzt);
  })();
  return true;
}

const sqlZeit = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");
const ausSql = (t: string) => Date.parse(t.replace(" ", "T") + "Z");

/**
 * `welle`: die Welle der laufenden Runde, null ohne Runde (im Menü, oder die Runde ist eben zu Ende). Eine laufende Runde
 * verlängert die Spielzeit, die höchstens `FEDER_PAUSE_MS` her ist, oder beginnt eine neue; ohne Runde wird nur eine
 * Spielzeit von eben noch bis jetzt verlängert (das Ende der Runde gehört dazu).
 */
function merkeSpielzeit(studentId: number, welle: number | null, jetzt: number) {
  const conn = db();
  const letzte = conn.prepare("SELECT id, ende_at, welle FROM federwacht_zeiten WHERE student_id = ? ORDER BY id DESC LIMIT 1").get(studentId) as { id: number; ende_at: string; welle: number } | undefined;
  const frisch = !!letzte && jetzt - ausSql(letzte.ende_at) <= FEDER_PAUSE_MS && jetzt >= ausSql(letzte.ende_at);
  if (frisch) conn.prepare("UPDATE federwacht_zeiten SET ende_at = ?, welle = MAX(welle, ?) WHERE id = ?").run(sqlZeit(jetzt), welle ?? 0, letzte!.id);
  else if (welle !== null) conn.prepare("INSERT INTO federwacht_zeiten (student_id, start_at, ende_at, welle) VALUES (?, ?, ?, ?)").run(studentId, sqlZeit(jetzt), sqlZeit(jetzt), welle);
}

export type FederZeit = { start: number; ende: number; welle: number };

/** Die Spielzeiten des Schülers, die zwischen `von` und `bis` (ms) begonnen haben, die älteste zuerst. */
export function federZeiten(studentId: number, von: number, bis: number): FederZeit[] {
  const zeilen = db()
    .prepare("SELECT start_at, ende_at, welle FROM federwacht_zeiten WHERE student_id = ? AND start_at >= ? AND start_at <= ? ORDER BY id")
    .all(studentId, sqlZeit(von), sqlZeit(bis)) as { start_at: string; ende_at: string; welle: number }[];
  return zeilen.map((z) => ({ start: ausSql(z.start_at), ende: ausSql(z.ende_at), welle: z.welle }));
}

/**
 * Alles von Federwacht für diesen Schüler löschen (Mehr › Spiele testen › „Spielstand löschen“). Statt des Stands bleibt
 * die Zeit des Löschens stehen: Ein Gerät, das noch eine ältere Kopie hat, wirft sie beim nächsten Öffnen weg, statt sie
 * als „neueren Stand“ wieder hochzuladen (`federGeloescht`).
 */
export function loescheFederwacht(studentId: number, jetzt = Date.now()) {
  const conn = db();
  conn.transaction(() => {
    conn
      .prepare(
        `INSERT INTO federwacht_staende (student_id, stand, at) VALUES (?, '', ?)
         ON CONFLICT(student_id) DO UPDATE SET stand = '', at = excluded.at, updated_at = datetime('now')`,
      )
      .run(studentId, jetzt);
    conn.prepare("DELETE FROM federwacht_zeiten WHERE student_id = ?").run(studentId);
  })();
}

/** Wann der Spielstand gelöscht wurde (ms), solange seither nichts Neues gespeichert ist; sonst 0. */
export function federGeloescht(studentId: number): number {
  const z = db().prepare("SELECT at FROM federwacht_staende WHERE student_id = ? AND stand = ''").get(studentId) as { at: number } | undefined;
  return z?.at ?? 0;
}
