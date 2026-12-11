/**
 * **Biko unterrichtet** (niko, 11.12.2026: „es soll wie ein eigener Lehrer funktionieren. ich bin dann nur da als Zuschauer …
 * ich kann den stoff hochladen“). Ein Schalter je laufender Einheit. Ist er an, tut Biko, was sonst die Lehrkraft im geführten
 * Ablauf tippt (lib/einheit-ablauf.ts), und spricht am Schüler-Tablet selbst mit dem Kind:
 *
 *   Stoff ist da → Biko erklärt Schritt für Schritt (Text am Tablet, vorgelesen) → stellt die Fragen des Stoffs, das Kind tippt,
 *   Biko beurteilt (lib/biko-unterricht-ki.ts), gibt einen Denkanstoß und löst nach dem zweiten Versuch auf → schickt Übungen
 *   nach der Regel `naechsteUebung` → sagt nach jeder Übung, wie sie war → beendet die Einheit, die App schreibt die
 *   Dokumentation, die Hausübung geht mit.
 *
 * Grundsätze:
 * - **Derselbe Ablauf, kein zweiter.** Biko bewegt nur den Stand des geführten Ablaufs (Weg, Stufe, Schritt) mit denselben
 *   Funktionen wie die Knöpfe der Lehrkraft. „Übernehmen“ schaltet Biko aus, und die Karte der Lehrkraft steht genau dort.
 * - **Biko erklärt nur, was vorbereitet ist.** Die Erklärung ist der Sprechtext des Lernpakets aus „Stoff vorbereiten“ (die
 *   Lehrkraft kann ihn vorher ansehen), die Fragen und erwarteten Antworten kommen von dort. Die KI urteilt über Antworten und
 *   erklärt auf Wunsch denselben Schritt einfacher; neuen Stoff bringt sie nicht.
 * - **Der Server führt, nicht ein Browser.** `takt` ist idempotent: es liest den Stand und tut den nächsten fälligen Schritt.
 *   Es läuft nach jedem Tipp am Tablet und alle paar Sekunden von selbst (instrumentation.ts), je Einheit nie zweimal zugleich.
 * - **Kommt Biko nicht weiter** (kein Stoff, kein Tablet, ein Fehler), steht der Grund im Protokoll (`braucht`), und die Karte der
 *   Lehrkraft zeigt wieder ihren Knopf. Biko rät nie.
 * - **Alles steht im Protokoll** (biko_protokoll): was Biko gesagt und getan hat, was das Kind geantwortet hat.
 *
 * Stufe 1 (dieser Stand): ein Kind am Tablet, getippte Antworten. Noch nicht: das Kind fragt Biko frei, Sprache, der Text von
 * heute in Deutsch und Englisch (lib/einheit-ablauf.ts `textFehler`), der eigene Laptop des Schülers. docs/biko-unterricht.md.
 */
import { kostenDerEinheitUsd } from "./ai/einheit-budget";
import { budget } from "./ai/config";
import { aiEnabled } from "./ai";
import { beurteile, erklaereEinfacher, lesetexte, type Rahmen, type SchrittFuerKi } from "./biko-unterricht-ki";
import { merkeSchritt, sendeAusGenerator, setzeAntwort, type Beobachtung } from "./cockpit";
import { db, json } from "./db";
import {
  erklaerPaket,
  erklaerSchritte,
  kurztestFertig,
  kurztestStand,
  leseAblauf,
  naechsteUebung,
  offenesStoffBlatt,
  setzeAktuell,
  setzeAnsicht,
  setzeSchritt,
  setzeStufe,
  stoffFertig,
  stoffpaketDerEinheit,
  stoffUebernehmen,
  uebenStand,
  waehleWeg,
  type Ablauf,
  type Auswertung,
} from "./einheit-ablauf";
import { freigeben, hausuebungDerEinheit } from "./hausuebung";
import { alsHeft, gehtAlsHeft, getHeft, pruefeHeft } from "./heft";
import { activeLaptop } from "./laptop";
import { endUnit } from "./learning";
import type { LernpaketSchritt } from "./lernpakete";
import { notifyStudent, parseView, pushLive, showOnTablet, studentDevice } from "./live";
import { erstelleMinitest, MINITEST_STANDARD } from "./minitest";
import * as repo from "./repo";
import { schulstufe } from "./school";
import { zeigeUebung } from "./tafel-senden";
import { getUnit, platzFuerEinheit, touchUnit, type UnitView } from "./units";
import { vorgabeDerEinheit } from "./vorgabe";

// ---------- Regeln ----------

/** So oft darf das Kind auf eine Frage antworten; nach dem letzten Versuch löst Biko auf. */
export const MAX_VERSUCHE = 2;
/** So oft erklärt Biko einen Schritt auf „Das habe ich nicht verstanden“ noch einmal. */
export const MAX_NOCHMAL = 2;
/** Nach einer Übung wartet Biko auf „Weiter“; tippt niemand, geht es nach so vielen Sekunden von selbst weiter. */
export const WEITER_VON_SELBST_S = 60;
/** So lange nach der letzten Antwort einer Übung lässt Biko das Ergebnis am Tablet stehen, bevor es sich meldet. */
export const RUHE_S = 8;
/** Ein geprüftes Heft (alle Ergebnisse auf einmal, mit Fehlerzeilen) bleibt so lange stehen, außer das Kind geht selbst zurück. */
export const HEFT_RUHE_S = 45;
/** So viele Minuten vor dem geplanten Ende hört Biko mit neuen Übungen auf. */
export const SCHLUSS_MINUTEN = 6;
/** Ist beim Einschalten weniger Zeit übrig, richtet sich Biko nicht nach der Uhr, sondern hört auf, wenn alles geübt ist. */
export const MIN_ZEIT_MINUTEN = 20;
/** „Fertig für heute“ bleibt so lange am Tablet stehen, bevor die Einheit endet. */
export const SCHLUSS_WARTEN_S = 20;
/** Höchstens so viele Übungen schickt Biko in einer Einheit (ein Netz gegen Schleifen). */
export const MAX_UEBUNGEN = 10;
/** Ohne Platz im Wochenplan dauert eine Einheit so lang (docs/planung.md). */
const STANDARD_MINUTEN = 100;

// ---------- Stand ----------

export type Versuch = { antwort: string; urteil: Beobachtung; rueckmeldung: string; tipp: string };

export type Daten = {
  /** der Schritt des Lernpakets, den Biko gerade erklärt, mit den Antworten des Kindes */
  schritt: { id: number; versuche: Versuch[]; geloest: boolean; nochmal: string[] } | null;
  /** was Biko nach einer Übung oder dem Kurztest sagt, bis „Weiter“ getippt ist */
  pause: { text: string; seit: string } | null;
  /** die Übung (Zuweisung), zu der Biko sich schon gemeldet hat */
  gesehen: number | null;
  /** Biko kommt ohne die Lehrkraft nicht weiter: der Grund */
  braucht: string | null;
  /** was das Tablet zeigt, solange Biko auf etwas wartet */
  warten: string | null;
  /** „Fertig für heute“ steht am Tablet seit (ISO) */
  schlussSeit: string | null;
  /** bis wann Biko nach der Uhr unterrichtet (ISO); null: bis alles geübt ist */
  endeUm: string | null;
  /** so viele Übungen hat Biko geschickt */
  uebungen: number;
  /** Hefte, die Biko schon einmal neu prüfen ließ */
  heftNochmal: number[];
  /**
   * Die Schritte der Erklärung als Lesetext fürs Tablet (lib/biko-unterricht-ki.ts `lesetexte`), je Schritt-Id; einmal je Lernpaket
   * geholt. Fehlt ein Schritt, steht sein Sprechtext da.
   */
  lesetext: { paketId: number; texte: Record<string, string> } | null;
  /** es gibt keine Aufgaben mehr: das Kind spielt die Lernspiele zum Stoff, bis die Zeit um ist */
  spielt: boolean;
};

const LEER: Daten = { lesetext: null, schritt: null, pause: null, gesehen: null, braucht: null, warten: null, schlussSeit: null, endeUm: null, uebungen: 0, heftNochmal: [], spielt: false };

type Zeile = { unit_id: number; an: number; daten: string; an_seit: string | null };

export type Zustand = { unitId: number; an: boolean; anSeit: string | null; daten: Daten };

export function lese(unitId: number): Zustand {
  const r = db().prepare("SELECT unit_id, an, daten, an_seit FROM biko_unterricht WHERE unit_id = ?").get(unitId) as Zeile | undefined;
  return { unitId, an: Boolean(r?.an), anSeit: r?.an_seit ?? null, daten: { ...LEER, ...json<Partial<Daten>>(r?.daten, {}) } };
}

function speichere(unitId: number, an: boolean, daten: Daten, anSeit: string | null) {
  db()
    .prepare(
      `INSERT INTO biko_unterricht (unit_id, an, daten, an_seit, updated_at) VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(unit_id) DO UPDATE SET an = excluded.an, daten = excluded.daten, an_seit = excluded.an_seit, updated_at = excluded.updated_at`,
    )
    .run(unitId, an ? 1 : 0, JSON.stringify(daten), anSeit);
}

/** Ob Biko in dieser Einheit gerade unterrichtet. */
export const bikoAn = (unitId: number) => Boolean(db().prepare("SELECT 1 FROM biko_unterricht WHERE unit_id = ? AND an = 1").get(unitId));

// ---------- Protokoll ----------

export type ProtokollArt = "biko" | "kind" | "braucht" | "lehrer";
export type Eintrag = { id: number; at: string; art: ProtokollArt; text: string };

function schreibe(unitId: number, art: ProtokollArt, text: string, now: number) {
  const t = text.replace(/\s+/g, " ").trim().slice(0, 600);
  if (!t) return;
  db().prepare("INSERT INTO biko_protokoll (unit_id, at, art, text) VALUES (?, ?, ?, ?)").run(unitId, new Date(now).toISOString(), art, t);
}

/** Das Protokoll der Einheit, das Neueste zuerst. */
export function protokoll(unitId: number, limit = 40): Eintrag[] {
  return db().prepare("SELECT id, at, art, text FROM biko_protokoll WHERE unit_id = ? ORDER BY id DESC LIMIT ?").all(unitId, limit) as Eintrag[];
}

// ---------- ein- und ausschalten ----------

type Ergebnis = { ok: true } | { fehler: string };

/** Ob Biko in dieser Einheit unterrichten kann, sonst der Grund in einem Satz. */
export function bikoMoeglich(unit: Pick<UnitView, "id" | "status" | "teacher_id">): Ergebnis {
  if (unit.status !== "gestartet") return { fehler: "Diese Einheit läuft nicht mehr." };
  if (activeLaptop(unit.id)) return { fehler: "Biko unterrichtet am Tablet. Solange der eigene Laptop des Schülers verbunden ist, geht es noch nicht." };
  return { ok: true };
}

/**
 * „Biko unterrichtet“ einschalten. Biko beginnt dort, wo der geführte Ablauf steht. Die Zeit: bleibt von der geplanten Dauer noch
 * genug (MIN_ZEIT_MINUTEN), unterrichtet Biko bis kurz vor ihrem Ende; sonst, bis alles geübt ist.
 */
export function schalteEin(unitId: number, now = Date.now()): Ergebnis {
  const unit = getUnit(unitId);
  if (!unit) return { fehler: "Diese Einheit gibt es nicht." };
  const m = bikoMoeglich(unit);
  if ("fehler" in m) return m;
  if (bikoAn(unitId)) return { ok: true };
  const geplant = platzFuerEinheit(unit)?.geplante_dauer || STANDARD_MINUTEN;
  const ende = Date.parse(unit.started_at) + geplant * 60_000;
  const endeUm = ende - now >= MIN_ZEIT_MINUTEN * 60_000 ? new Date(ende).toISOString() : null;
  // Biko arbeitet im geführten Ablauf; „Mehr Werkzeuge“ geht dabei zu
  setzeAnsicht(unitId, false);
  // eine Übung, die schon fertig ist, bespricht Biko nicht noch einmal; eine, die gerade läuft, wartet es ab
  const letzte = uebenStand(unitId).letzte;
  const gesehen = letzte && uebungStand(letzte.assignmentId, letzte.fertig).stand === "fertig" ? letzte.assignmentId : null;
  // der Lesetext zum Stoff bleibt über „Übernehmen“ hinweg (er kostet einen KI-Aufruf)
  speichere(unitId, true, { ...LEER, endeUm, gesehen, lesetext: lese(unitId).daten.lesetext }, new Date(now).toISOString());
  schreibe(unitId, "lehrer", "Biko unterrichtet ab jetzt.", now);
  melde(unit);
  return { ok: true };
}

/** „Übernehmen“: Biko hört auf, der geführte Ablauf steht, wo er ist, und das Tablet zeigt wieder, was die Lehrkraft schickt. */
export function schalteAus(unitId: number, now = Date.now(), grund = "Du hast übernommen."): Ergebnis {
  const z = lese(unitId);
  if (!z.an) return { ok: true };
  speichere(unitId, false, { ...z.daten, pause: null, warten: null, braucht: null, schlussSeit: null, spielt: false }, z.anSeit);
  schreibe(unitId, "lehrer", grund, now);
  const unit = getUnit(unitId);
  if (unit) melde(unit);
  return { ok: true };
}

/** Tablet und Seite der Lehrkraft sollen neu lesen. */
function melde(unit: UnitView) {
  notifyStudent(unit, "biko");
  pushLive(unit.id);
}

/** Bikos Bildschirm aufs Tablet (die Ansicht „start“ zeigt ihn, solange Biko an ist, app/geraet/page.tsx). */
function zeigeBiko(unit: UnitView) {
  if (parseView(getUnit(unit.id)?.device_view ?? "").kind !== "start") showOnTablet(unit, { kind: "start" });
  else melde(unit);
}

// ---------- je Einheit nie zweimal zugleich ----------

const g = globalThis as unknown as { __bikoSperre?: Map<number, Promise<unknown>> };
const sperren = (g.__bikoSperre ??= new Map());

function nacheinander<T>(unitId: number, f: () => Promise<T>): Promise<T> {
  const vorher = sperren.get(unitId) ?? Promise.resolve();
  const lauf = vorher.catch(() => undefined).then(f);
  const merke = lauf.catch(() => undefined);
  sperren.set(unitId, merke);
  void merke.then(() => {
    if (sperren.get(unitId) === merke) sperren.delete(unitId);
  });
  return lauf;
}

// ---------- der Takt ----------

const zeit = (s: string) => Date.parse(s.includes("T") ? s : `${s.replace(" ", "T")}Z`);
const fragt = (s: Pick<LernpaketSchritt, "lehrer_fragt">) => Boolean(s.lehrer_fragt.trim());
const skillName = (id: string) => repo.getSkill(id)?.name ?? id;

/** Der Stand, den ein Lauf verändert; am Ende wird er einmal gespeichert. */
type Lauf = { unit: UnitView; d: Daten; now: number; geaendert: boolean; anSeit: string | null; aus: boolean };

function brauche(l: Lauf, text: string, warten = "Einen Moment bitte, es geht gleich weiter.") {
  if (l.d.braucht !== text) {
    schreibe(l.unit.id, "braucht", text, l.now);
    l.d.braucht = text;
    l.geaendert = true;
  }
  if (l.d.warten !== warten) {
    l.d.warten = warten;
    l.geaendert = true;
  }
}

function sage(l: Lauf, text: string) {
  schreibe(l.unit.id, "biko", text, l.now);
}

function frei(l: Lauf) {
  if (l.d.braucht !== null || l.d.warten !== null) {
    l.d.braucht = null;
    l.d.warten = null;
    l.geaendert = true;
  }
}

/** Wartet Biko nur (auf den Stoff, auf die KI, die ihn liest), ohne die Lehrkraft zu brauchen. */
function warte(l: Lauf, text: string, einmal: string) {
  if (l.d.warten !== text || l.d.braucht !== null) {
    sage(l, einmal);
    l.d.warten = text;
    l.d.braucht = null;
    l.geaendert = true;
  }
}

type Weiter = "nochmal" | "fertig";

/**
 * Der nächste fällige Schritt für diese Einheit. Tut nichts, wenn Biko aus ist oder auf das Kind wartet. Idempotent: zweimal
 * hintereinander ist wie einmal.
 */
export function takt(unitId: number, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () => laufe(unitId, now, async () => undefined));
}

async function laufe(unitId: number, now: number, zuerst: (l: Lauf, a: Ablauf) => Promise<void>): Promise<void> {
  const z = lese(unitId);
  if (!z.an) return;
  const unit = getUnit(unitId);
  if (!unit || unit.status !== "gestartet") {
    // die Lehrkraft hat die Einheit beendet (oder sie endete von selbst): Biko ist damit aus
    speichere(unitId, false, { ...z.daten, pause: null, warten: null, braucht: null }, z.anSeit);
    return;
  }
  const l: Lauf = { unit, d: structuredClone(z.daten), now, geaendert: false, anSeit: z.anSeit, aus: false };
  const vorher = JSON.stringify(l.d);
  try {
    await zuerst(l, leseAblauf(unitId));
    for (let i = 0; i < 8 && !l.aus; i++) if ((await schritt(l)) === "fertig") break;
  } catch (e) {
    console.error(`Biko unterrichtet (Einheit ${unitId}):`, e);
    brauche(l, "Da ist bei mir etwas schiefgegangen. Bitte übernimm kurz oder schalte mich noch einmal ein.");
  }
  if (l.aus) return;
  if (l.geaendert || JSON.stringify(l.d) !== vorher) {
    speichere(unitId, true, l.d, l.anSeit);
    melde(getUnit(unitId) ?? unit);
  }
}

async function schritt(l: Lauf): Promise<Weiter> {
  const { unit } = l;
  if (!studentDevice(unit)) {
    brauche(l, "Es ist kein Tablet verbunden. Bitte oben „Gerät verbinden“, dann mache ich weiter.");
    return "fertig";
  }
  const a = leseAblauf(unit.id);
  // die geplante Zeit ist um: Biko kommt zum Schluss, auch mitten in einer Erklärung oder Übung
  if (l.d.endeUm && l.now >= Date.parse(l.d.endeUm) && a.weg && (a.stufe === "erklaeren" || a.stufe === "kurztest" || a.stufe === "ueben")) {
    sage(l, "Die Zeit ist um. Ich komme zum Schluss.");
    setzeStufe(unit.id, "schluss");
    return "nochmal";
  }
  switch (a.stufe) {
    case "start":
      return amStart(l);
    case "stoff":
      return imStoff(l);
    case "erklaeren":
      return beimErklaeren(l, a);
    case "kurztest":
      return imKurztest(l);
    case "ueben":
      return beimUeben(l, a);
    case "schluss":
      return amSchluss(l);
  }
}

function amStart(l: Lauf): Weiter {
  // schon Stoff in dieser Einheit vorbereitet (oder er läuft): das ist der neue Stoff von heute
  if (stoffpaketDerEinheit(l.unit.id)) {
    const w = waehleWeg(l.unit.id, "neu");
    if ("ok" in w) return "nochmal";
  }
  brauche(l, "Womit soll ich arbeiten? Tippe unten auf „Weiter mit …“ (dann beginne ich mit einem Kurztest) oder auf „Neues Thema“ und lade den Stoff hoch.", "Gleich geht's los.");
  return "fertig";
}

function imStoff(l: Lauf): Weiter {
  const p = stoffpaketDerEinheit(l.unit.id);
  if (!p) {
    // ohne Präsentation: die Lehrkraft hat nur hineingeschrieben, was dran ist, und die App kennt die Themen
    if (vorgabeDerEinheit(l.unit.id)?.skillIds.length && "ok" in stoffFertig(l.unit.id)) return "nochmal";
    brauche(l, "Ich brauche den Stoff von heute: bitte unten Fotos oder Text hochladen und „Präsentation und Übungen erstellen“ tippen.", "Gleich geht's los. Dein Stoff wird gerade vorbereitet.");
    return "fertig";
  }
  if (p.status === "laeuft") {
    warte(l, "Dein Stoff wird gerade vorbereitet. Das dauert ein paar Minuten.", "Der Stoff wird vorbereitet. Ich beginne, sobald er fertig ist.");
    return "fertig";
  }
  if (p.status === "fehler") {
    brauche(l, `Den Stoff konnte ich nicht vorbereiten: ${p.fehler || "das Erstellen ging nicht"}. Tippe unten auf „Noch einmal“ oder nimm andere Fotos.`);
    return "fertig";
  }
  const u = stoffUebernehmen(l.unit.id, l.unit.teacher_id);
  if ("fehler" in u) {
    brauche(l, `Den Stoff konnte ich nicht übernehmen: ${u.fehler}`);
    return "fertig";
  }
  sage(l, `Der Stoff ist fertig${p.thema ? `: „${p.thema}“` : ""}. Ich beginne mit dem Erklären.`);
  return "nochmal";
}

async function beimErklaeren(l: Lauf, a: Ablauf): Promise<Weiter> {
  const paket = erklaerPaket(l.unit.id);
  if (!paket) {
    if (a.skillIds.length || offenesStoffBlatt(l.unit.id)) {
      sage(l, "Zu diesem Stoff habe ich keine vorbereitete Erklärung. Wir üben gleich.");
      setzeStufe(l.unit.id, "ueben");
      return "nochmal";
    }
    brauche(l, "Zu diesem Stoff habe ich weder eine Erklärung noch Aufgaben. Bitte erkläre selbst oder lade den Stoff mit „Präsentation und Übungen erstellen“ hoch.");
    return "fertig";
  }
  const schritte = erklaerSchritte(paket);
  // einmal je Stoff: der Sprechtext („Ich zeige dir …“) wird zum Lesetext, denn am Tablet spricht niemand
  if (l.d.lesetext?.paketId !== paket.id) {
    const r = rahmen(l.unit);
    const texte = r && aiEnabled("biko_lesetext") ? await lesetexte(r, schritte.map((s) => ({ id: s.id, titel: s.titel, sagt: s.lehrer_sagt }))) : {};
    l.d.lesetext = { paketId: paket.id, texte };
    l.geaendert = true;
    const n = Object.keys(texte).length;
    if (n) sage(l, `Den Sprechtext habe ich für das Tablet zum Lesen umgeschrieben (${n} von ${schritte.length} Schritten, ohne „ich“). Am Inhalt ist nichts geändert.`);
  }
  const i = Math.max(0, schritte.findIndex((s) => s.id === a.schrittId));
  const s = schritte[i];
  if (l.d.schritt?.id !== s.id) {
    if (a.schrittId !== s.id) setzeSchritt(l.unit.id, s.id);
    l.d.schritt = { id: s.id, versuche: [], geloest: !fragt(s), nochmal: [] };
    l.d.pause = null;
    l.geaendert = true;
    sage(l, `Ich erkläre Schritt ${i + 1} von ${schritte.length}: ${s.titel}${fragt(s) ? ` und frage: „${s.lehrer_fragt.trim()}“` : ""}`);
    zeigeBiko(l.unit);
  }
  frei(l);
  return "fertig";
}

function imKurztest(l: Lauf): Weiter {
  const { unit } = l;
  let k = kurztestStand(unit.id);
  if (!k?.assignmentId) {
    try {
      const out = erstelleMinitest({ unitId: unit.id, teacherId: unit.teacher_id, anzahl: MINITEST_STANDARD, ziel: "geraet" });
      if (out.assignmentId) zeigeUebung(unit, out.assignmentId);
      touchUnit(unit.id, l.now);
      sage(l, `Kurztest geschickt: ${MINITEST_STANDARD} Aufgaben zum Stoff vom letzten Mal, ein Versuch je Aufgabe, ohne Tipps.`);
      frei(l);
      k = kurztestStand(unit.id);
    } catch (e) {
      sage(l, `Einen Kurztest konnte ich nicht erstellen (${e instanceof Error ? e.message : "keine Aufgaben"}). Wir üben gleich.`);
      setzeStufe(unit.id, "ueben");
      return "nochmal";
    }
    return "fertig";
  }
  if (!k.fertig) {
    frei(l);
    return "fertig";
  }
  if (!ruhig(k.assignmentId, l.now)) return "fertig";
  kurztestFertig(unit.id);
  setzeStufe(unit.id, "ueben");
  const e = k.auswertung;
  const fehler = e.themen.filter((t) => t.falsch > 0).map((t) => t.name);
  l.d.gesehen = k.assignmentId;
  l.d.pause = { text: `${ergebnisSatz(e, "im Kurztest")} ${fehler.length ? `Jetzt üben wir ${liste(fehler)}.` : "Jetzt üben wir weiter."}`, seit: new Date(l.now).toISOString() };
  l.geaendert = true;
  sage(l, `Kurztest fertig: ${e.richtig} von ${e.fertig} richtig${fehler.length ? `, Fehler bei ${liste(fehler)}` : ""}.`);
  zeigeBiko(unit);
  return "fertig";
}

const liste = (namen: string[]) => namen.slice(0, 3).map((n) => `„${n}“`).join(", ");

export function ergebnisSatz(e: Auswertung, wo = "", leer = 0): string {
  // im Heft ausgelassene Aufgaben (kein Strich im Feld) warten auf niemanden
  const offen = Math.max(0, e.aufgaben - e.fertig - leer);
  const kern = e.fertig > 0 && e.richtig === e.fertig ? `Du hast ${wo ? `${wo} ` : ""}alle ${e.fertig} Aufgaben richtig.` : `Du hast ${wo ? `${wo} ` : ""}${e.richtig} von ${e.fertig} Aufgaben richtig.`;
  const satz = offen > 0 && e.fertig > 0 ? `${kern} ${offen === 1 ? "Eine sieht sich dein Lehrer noch an." : `${offen} sieht sich dein Lehrer noch an.`}` : e.fertig === 0 ? "Deine Antworten sieht sich dein Lehrer noch an." : kern;
  return leer > 0 && e.fertig > 0 ? `${satz} ${leer === 1 ? "Eine hast du ausgelassen." : `${leer} hast du ausgelassen.`}` : satz;
}

/** Wie viele Aufgaben das Kind im Heft ausgelassen hat (Feld ohne Strich); ohne Heft 0. */
const leerImHeft = (assignmentId: number) => getHeft(assignmentId)?.felder.filter((f) => !f.striche.length).length ?? 0;

/**
 * Das Kind hat das Ergebnis gesehen: die letzte Antwort der Übung ist schon ein paar Sekunden her. Im Heft kommen alle Ergebnisse
 * auf einmal (mit den Fehlerzeilen zum Nachlesen): dort bleibt es länger stehen, außer das Kind geht selbst zurück („← Alle Aufgaben“).
 */
function ruhig(assignmentId: number, now: number, unit?: UnitView): boolean {
  const heft = db().prepare("SELECT updated_at FROM hefte WHERE assignment_id = ?").pluck().get(assignmentId) as string | undefined;
  if (heft) return now - zeit(heft) >= HEFT_RUHE_S * 1000 || (unit ? parseView(getUnit(unit.id)?.device_view ?? "").kind === "start" : false);
  const letzte = db().prepare("SELECT MAX(created_at) AS at FROM attempts WHERE assignment_id = ?").pluck().get(assignmentId) as string | null;
  return !letzte || now - zeit(letzte) >= RUHE_S * 1000;
}

/** Wie die zuletzt gesendete Übung steht: sie läuft, sie ist abgegeben, oder ihr Heft konnte nicht gelesen werden. */
function uebungStand(assignmentId: number, fertig: boolean): { stand: "laeuft" | "fertig" } | { stand: "heftfehler"; grund: string } {
  const heft = getHeft(assignmentId);
  if (heft) return heft.status === "geprueft" ? { stand: "fertig" } : heft.status === "fehler" ? { stand: "heftfehler", grund: heft.grund } : { stand: "laeuft" };
  return { stand: fertig || Boolean(repo.getAssignment(assignmentId)?.completed_at) ? "fertig" : "laeuft" };
}

type Naechstes = { art: "schluss"; grund: string } | { art: "blatt"; worksheetId: number } | { art: "ueben"; skillId: string; warum: "fehler" | "neu" | "nochmal" } | { art: "nichts" };

/** Was nach der Regel des geführten Ablaufs als Nächstes kommt, mit Bikos Uhr. */
function naechstes(l: Lauf, a: Ablauf): Naechstes {
  const rest = l.d.endeUm ? (Date.parse(l.d.endeUm) - l.now) / 60_000 : null;
  if (rest !== null && rest <= SCHLUSS_MINUTEN) return { art: "schluss", grund: "Die Zeit ist um." };
  if (l.d.uebungen >= MAX_UEBUNGEN) return { art: "schluss", grund: `Das waren ${MAX_UEBUNGEN} Übungen.` };
  const u = uebenStand(l.unit.id);
  const n = naechsteUebung(a, kurztestStand(l.unit.id)?.auswertung ?? null, u.einzeln);
  const blatt = offenesStoffBlatt(l.unit.id);
  if (blatt && n?.art !== "fehler") return { art: "blatt", worksheetId: blatt };
  if (!n) return { art: "nichts" };
  // alles von heute ist geübt und ohne Fehler: ohne Uhr ist das der Schluss, mit Uhr erst kurz vor dem Ende
  if (n.art === "nochmal" && u.gesamt.fertig > 0 && (rest === null || rest < 15)) return { art: "schluss", grund: "Alles von heute ist geübt." };
  return { art: "ueben", skillId: n.skillId, warum: n.art };
}

async function beimUeben(l: Lauf, a: Ablauf): Promise<Weiter> {
  const { unit, d } = l;
  if (d.pause) {
    if (l.now - Date.parse(d.pause.seit) < WEITER_VON_SELBST_S * 1000) return "fertig";
    d.pause = null;
    l.geaendert = true;
  }
  if (d.schritt) {
    d.schritt = null;
    l.geaendert = true;
  }
  const u = uebenStand(unit.id);
  if (u.letzte && d.gesehen !== u.letzte.assignmentId) {
    // eine neue Übung (auch eine, die die Lehrkraft selbst geschickt hat) beendet das Spielen
    if (d.spielt) {
      d.spielt = false;
      l.geaendert = true;
    }
    const st = uebungStand(u.letzte.assignmentId, u.letzte.fertig);
    if (st.stand === "laeuft") {
      frei(l);
      return "fertig";
    }
    if (st.stand === "heftfehler") {
      if (!d.heftNochmal.includes(u.letzte.assignmentId)) {
        d.heftNochmal.push(u.letzte.assignmentId);
        l.geaendert = true;
        sage(l, "Das Heft konnte ich nicht lesen. Ich versuche es noch einmal.");
        void pruefeHeft(u.letzte.assignmentId);
        return "fertig";
      }
      brauche(l, `Das Heft konnte ich nicht lesen: ${st.grund || "die KI hat nicht geantwortet"}. Bitte sieh es dir an („Heft ansehen“) oder tippe „Noch einmal prüfen“.`);
      return "fertig";
    }
    if (!ruhig(u.letzte.assignmentId, l.now, unit)) return "fertig";
    d.gesehen = u.letzte.assignmentId;
    const dann = naechstes(l, a);
    const weiter =
      dann.art === "schluss"
        ? "Das war die letzte Übung für heute."
        : dann.art === "ueben" && dann.warum === "fehler"
          ? `Bei „${skillName(dann.skillId)}“ üben wir die Fehler noch einmal.`
          : dann.art === "ueben" && dann.warum === "neu"
            ? `Als Nächstes kommt „${skillName(dann.skillId)}“.`
            : dann.art === "nichts"
              ? ""
              : "Es geht gleich mit der nächsten Übung weiter.";
    const leer = leerImHeft(u.letzte.assignmentId);
    d.pause = { text: `${ergebnisSatz(u.letzte.auswertung, "", leer)} ${weiter}`.trim(), seit: new Date(l.now).toISOString() };
    l.geaendert = true;
    const e = u.letzte.auswertung;
    const fehler = e.themen.filter((t) => t.falsch > 0).map((t) => t.name);
    sage(l, `Übung fertig („${u.letzte.titel}“): ${e.richtig} von ${e.fertig} richtig${fehler.length ? `, Fehler bei ${liste(fehler)}` : ""}${e.aufgaben - e.fertig - leer > 0 ? `, ${e.aufgaben - e.fertig - leer} noch zu bewerten` : ""}${leer ? `, ${leer} ausgelassen` : ""}.`);
    zeigeBiko(unit);
    return "fertig";
  }
  // es gab keine Aufgaben mehr und das Kind spielt: nur noch die Uhr zählt (oben), nicht alle paar Sekunden neu suchen
  if (d.spielt) return "fertig";
  // nichts läuft: die nächste Übung, oder Schluss
  const dann = naechstes(l, a);
  if (dann.art === "schluss") {
    sage(l, `${dann.grund} Ich komme zum Schluss.`);
    setzeStufe(unit.id, "schluss");
    return "nochmal";
  }
  if (dann.art === "nichts") return ohneAufgaben(l, "Es gibt kein Thema, zu dem ich Aufgaben habe.");
  let out: { worksheetId: number; assignmentId: number } | { fehler: string };
  if (dann.art === "blatt") out = { worksheetId: dann.worksheetId, assignmentId: repo.assignWorksheet(dann.worksheetId, unit.student_id, "", unit.id) };
  else {
    setzeAktuell(unit.id, dann.skillId);
    out = await sendeAusGenerator(unit.id, dann.skillId, unit.teacher_id);
  }
  if ("fehler" in out) return ohneAufgaben(l, dann.art === "ueben" ? `Zu „${skillName(dann.skillId)}“ habe ich keine Aufgaben mehr (${out.fehler})` : out.fehler);
  const heft = gehtAlsHeft(unit);
  if (heft) alsHeft(out.assignmentId);
  touchUnit(unit.id, l.now);
  zeigeUebung(getUnit(unit.id) ?? unit, out.assignmentId, { heft });
  d.uebungen += 1;
  d.spielt = false;
  l.geaendert = true;
  frei(l);
  const titel = repo.getWorksheet(out.worksheetId)?.title ?? "Übung";
  sage(l, `Übung geschickt: „${titel}“, ${repo.listTasks(out.worksheetId).length} Aufgaben${heft ? ", im Heft mit dem Stift" : ""}${dann.art === "ueben" && dann.warum === "fehler" ? " (zu den Fehlern)" : ""}.`);
  return "fertig";
}

/** Keine Aufgaben mehr: mit Uhr spielt das Kind die Lernspiele zum Stoff, bis die Zeit um ist; ohne Uhr ist Schluss. */
function ohneAufgaben(l: Lauf, grund: string): Weiter {
  if (!l.d.endeUm) {
    sage(l, `${grund}. Ich komme zum Schluss.`);
    setzeStufe(l.unit.id, "schluss");
    return "nochmal";
  }
  if (!l.d.spielt) {
    l.d.spielt = true;
    l.geaendert = true;
    sage(l, `${grund}. Bis zum Ende der Zeit gibt es die Lernspiele zum Stoff. Du kannst auch selbst eine Übung schicken.`);
    showOnTablet(l.unit, { kind: "spiele" });
  }
  return "fertig";
}

function amSchluss(l: Lauf): Weiter {
  const { unit, d } = l;
  if (!d.schlussSeit) {
    d.schlussSeit = new Date(l.now).toISOString();
    d.pause = null;
    d.schritt = null;
    l.geaendert = true;
    frei(l);
    sage(l, "Fertig für heute. Ich beende gleich die Einheit, die App schreibt die Dokumentation und stellt die Hausübung zusammen.");
    zeigeBiko(unit);
    return "fertig";
  }
  if (l.now - Date.parse(d.schlussSeit) < SCHLUSS_WARTEN_S * 1000) return "fertig";
  // wie „Einheit beenden“ der Lehrkraft (damit „Einheit fortsetzen“ zehn Minuten lang geht), dann die Hausübung wie im Abschluss
  speichere(unit.id, false, { ...d, schlussSeit: null }, l.anSeit);
  l.aus = true;
  const lessonId = endUnit(unit.id, { byTeacherId: unit.teacher_id, at: l.now, reason: "Biko unterrichtet" });
  if (!lessonId) {
    schreibe(unit.id, "braucht", "Die Einheit konnte ich nicht beenden. Bitte tippe selbst auf „Einheit beenden“.", l.now);
    return "fertig";
  }
  schreibe(unit.id, "biko", `Einheit beendet. ${hausuebungMit(unit.id, unit.teacher_id, l.now)} Die Dokumentation wartet im Abschluss auf dein „Bestätigen“.`, l.now);
  pushLive(unit.id);
  return "fertig";
}

/** Die vorbereitete Hausübung freigeben, wie das Häkchen „Hausübung mitschicken“ im Abschluss; der Satz fürs Protokoll. */
function hausuebungMit(unitId: number, teacherId: number, now: number): string {
  try {
    const v = hausuebungDerEinheit(unitId);
    if (!v || v.status !== "vorschlag") return "Zur Hausübung ist schon entschieden.";
    if (!v.aufgaben.length) return "Eine Hausübung gibt es heute nicht: es gab keine Ergebnisse, aus denen ich eine bauen könnte.";
    if (v.gesperrt) return `Die Hausübung habe ich nicht freigegeben: ${v.gesperrt}`;
    const faellig = v.faellig ?? new Date(now + 7 * 86_400_000).toISOString().slice(0, 10);
    const out = freigeben(unitId, { faellig, teacherId });
    if ("fehler" in out) return `Die Hausübung habe ich nicht freigegeben: ${out.fehler}`;
    return `Hausübung mitgeschickt: ${v.aufgaben.length} Aufgaben (${v.themen.filter((t) => t.aufgaben.length).map((t) => t.name).slice(0, 3).join(", ")}), fällig am ${Number(faellig.slice(8, 10))}.${Number(faellig.slice(5, 7))}.`;
  } catch (e) {
    console.error(`Biko unterrichtet, Hausübung (Einheit ${unitId}):`, e);
    return "Die Hausübung konnte ich nicht vorbereiten; sie steht im Abschluss zur Wahl.";
  }
}

// ---------- was das Kind am Tablet tippt ----------

function rahmen(unit: UnitView): Rahmen | null {
  const student = repo.getStudent(unit.student_id);
  if (!student) return null;
  const p = stoffpaketDerEinheit(unit.id);
  return { unitId: unit.id, studentId: student.id, teacherId: unit.teacher_id, name: student.name, fach: unit.subject ?? "", thema: p?.thema ?? "", schulstufe: student.school_type ? schulstufe(student.school_type, student.klasse ?? 1) : null };
}

const fuerKi = (s: LernpaketSchritt): SchrittFuerKi => ({ titel: s.titel, sagt: s.lehrer_sagt, frage: s.lehrer_fragt, erwartet: s.erwartete_antwort, beiFehler: s.bei_fehler });

/** Der Schritt, den Biko gerade erklärt, wenn das Tablet ihn zeigt; sonst null. */
function aktuellerSchritt(l: Lauf, a: Ablauf): { s: LernpaketSchritt; i: number; alle: LernpaketSchritt[] } | null {
  if (a.stufe !== "erklaeren" || !l.d.schritt) return null;
  const paket = erklaerPaket(l.unit.id);
  if (!paket) return null;
  const alle = erklaerSchritte(paket);
  const i = alle.findIndex((s) => s.id === l.d.schritt!.id);
  return i < 0 ? null : { s: alle[i], i, alle };
}

/** „Weiter“ am Tablet: der nächste Schritt der Erklärung, nach dem letzten die erste Übung; nach einer Übung die nächste. */
export function kindWeiter(unitId: number, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () =>
    laufe(unitId, now, async (l, a) => {
      touchUnit(unitId, now);
      if (l.d.pause) {
        l.d.pause = null;
        l.geaendert = true;
        return;
      }
      const jetzt = aktuellerSchritt(l, a);
      // eine offene Frage wird zuerst beantwortet
      if (!jetzt || !l.d.schritt!.geloest) return;
      const next = jetzt.alle[jetzt.i + 1];
      if (next) {
        setzeSchritt(unitId, next.id);
        return;
      }
      sage(l, "Die Erklärung ist fertig. Jetzt kommen die Übungen.");
      l.d.schritt = null;
      l.geaendert = true;
      setzeStufe(unitId, "ueben");
    }),
  );
}

/** Das Kind hat auf Bikos Frage geantwortet: Biko beurteilt, gibt einen Denkanstoß oder löst nach dem letzten Versuch auf. */
export function kindAntwort(unitId: number, antwort: string, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () =>
    laufe(unitId, now, async (l, a) => {
      touchUnit(unitId, now);
      const jetzt = aktuellerSchritt(l, a);
      const text = antwort.replace(/\s+/g, " ").trim().slice(0, 1_500);
      const r = rahmen(l.unit);
      if (!jetzt || !r || !fragt(jetzt.s) || l.d.schritt!.geloest || !text) return;
      const st = l.d.schritt!;
      const versuch = st.versuche.length + 1;
      const letzter = versuch >= MAX_VERSUCHE;
      const u = await beurteile(r, fuerKi(jetzt.s), text, versuch, letzter);
      st.versuche.push({ antwort: text.slice(0, 500), urteil: u.urteil, rueckmeldung: u.rueckmeldung, tipp: u.tipp });
      st.geloest = u.urteil === "richtig" || letzter;
      l.geaendert = true;
      schreibe(unitId, "kind", `Antwort${versuch > 1 ? ` (Versuch ${versuch})` : ""}: „${text.slice(0, 300)}“`, now);
      sage(l, `${u.urteil === "richtig" ? "Richtig" : u.urteil === "teilweise" ? "Teilweise richtig" : "Falsch"}${u.ki ? "" : " (ohne KI beurteilt)"}: ${u.rueckmeldung}${u.tipp ? ` Tipp: ${u.tipp}` : ""}`);
      // was in die Dokumentation geht („Fragen: 2 richtig, 1 teilweise“): richtig nur beim ersten Versuch
      if (st.geloest) setzeAntwort(unitId, jetzt.s.id, u.urteil === "richtig" ? (versuch === 1 ? "richtig" : "teilweise") : u.urteil);
    }),
  );
}

/** „Das habe ich nicht verstanden“: Biko erklärt denselben Schritt noch einmal einfacher (höchstens MAX_NOCHMAL Mal). */
export function kindNichtVerstanden(unitId: number, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () =>
    laufe(unitId, now, async (l, a) => {
      touchUnit(unitId, now);
      const jetzt = aktuellerSchritt(l, a);
      const r = rahmen(l.unit);
      if (!jetzt || !r || l.d.schritt!.nochmal.length >= MAX_NOCHMAL) return;
      const st = l.d.schritt!;
      schreibe(unitId, "kind", `„Das habe ich nicht verstanden“ bei Schritt ${jetzt.i + 1}: ${jetzt.s.titel}`, now);
      if (!st.nochmal.length) merkeSchritt(unitId, jetzt.s.id, "nichtVerstanden");
      const neu = (await erklaereEinfacher(r, fuerKi(jetzt.s), st.nochmal)) ?? (!st.nochmal.length && jetzt.s.bei_fehler.trim() ? jetzt.s.bei_fehler.trim() : null);
      if (neu) {
        st.nochmal.push(neu);
        sage(l, `Noch einmal erklärt: ${neu}`);
      } else {
        // ohne KI und ohne hinterlegte Hilfe kann Biko es nicht anders sagen: die Lehrkraft erfährt es
        st.nochmal.push("Zeig bitte auf: dein Lehrer hilft dir bei diesem Schritt.");
        schreibe(unitId, "braucht", `Schritt ${jetzt.i + 1} („${jetzt.s.titel}“) ist nicht verstanden, und ich kann ihn gerade nicht anders erklären. Bitte hilf kurz.`, now);
      }
      l.geaendert = true;
    }),
  );
}

// ---------- was das Tablet zeigt ----------

export type TabletSicht =
  | { art: "warten"; text: string }
  | {
      art: "schritt";
      nr: number;
      von: number;
      titel: string;
      text: string;
      /** die Folie der Präsentation zu diesem Schritt */
      folie: { praesId: number; folie: number } | null;
      frage: string | null;
      versuche: Versuch[];
      geloest: boolean;
      /** die erwartete Antwort, erst wenn aufgelöst ist und das Kind sie nicht selbst hatte */
      loesung: string | null;
      nochmal: string[];
      darfNochmal: boolean;
      letzter: boolean;
    }
  | { art: "pause"; text: string }
  | { art: "uebung"; assignmentId: number; titel: string }
  | { art: "schluss"; text: string };

/** Bikos Bildschirm für das Tablet dieser Einheit; null, wenn Biko aus ist (dann zeigt das Tablet, was es immer zeigt). */
export function tabletSicht(unitId: number): TabletSicht | null {
  const z = lese(unitId);
  if (!z.an) return null;
  const d = z.daten;
  const first = (repo.getStudent(getUnit(unitId)?.student_id ?? 0)?.name ?? "").split(" ")[0];
  if (d.schlussSeit) return { art: "schluss", text: `Das war's für heute${first ? `, ${first}` : ""}. Gut gearbeitet. Deine Hausübung findest du in deiner App.` };
  if (d.pause) return { art: "pause", text: d.pause.text };
  const a = leseAblauf(unitId);
  if (a.stufe === "erklaeren" && d.schritt && !d.braucht) {
    const paket = erklaerPaket(unitId);
    const alle = paket ? erklaerSchritte(paket) : [];
    const i = alle.findIndex((s) => s.id === d.schritt!.id);
    const s = alle[i];
    if (paket && s) {
      const selbst = d.schritt.versuche.at(-1)?.urteil === "richtig";
      return {
        art: "schritt",
        nr: i + 1,
        von: alle.length,
        titel: s.titel,
        text: (d.lesetext?.paketId === paket.id && d.lesetext.texte[String(s.id)]) || s.lehrer_sagt.trim(),
        folie: paket.praesentation_id && s.folie ? { praesId: paket.praesentation_id, folie: s.folie } : null,
        frage: fragt(s) ? s.lehrer_fragt.trim() : null,
        versuche: d.schritt.versuche,
        geloest: d.schritt.geloest,
        loesung: d.schritt.geloest && fragt(s) && !selbst && s.erwartete_antwort.trim() ? s.erwartete_antwort.trim() : null,
        nochmal: d.schritt.nochmal,
        darfNochmal: d.schritt.nochmal.length < MAX_NOCHMAL,
        letzter: i === alle.length - 1,
      };
    }
  }
  if (a.stufe === "ueben" || a.stufe === "kurztest") {
    const laeuft = a.stufe === "kurztest" ? kurztestStand(unitId) : null;
    const letzte = a.stufe === "ueben" ? uebenStand(unitId).letzte : null;
    const aid = laeuft && !laeuft.fertig ? laeuft.assignmentId : letzte && d.gesehen !== letzte.assignmentId ? letzte.assignmentId : null;
    if (aid) return { art: "uebung", assignmentId: aid, titel: a.stufe === "kurztest" ? "Kurztest" : (letzte?.titel ?? "Übung") };
  }
  return { art: "warten", text: d.warten ?? "Einen Moment, es geht gleich weiter." };
}

// ---------- was die Lehrkraft sieht ----------

export type LehrerSicht = {
  an: boolean;
  /** kann eingeschaltet werden; sonst der Grund */
  moeglich: Ergebnis;
  /** in einem Satz, was Biko gerade tut */
  status: string;
  /** Biko kommt ohne die Lehrkraft nicht weiter */
  braucht: string | null;
  protokoll: Eintrag[];
  /** was die KI in dieser Einheit bisher gekostet hat, in Euro (alles, nicht nur Biko) */
  kostenEur: number;
  /** bis wann Biko unterrichtet (ISO), null: bis alles geübt ist */
  endeUm: string | null;
};

export function lehrerSicht(unit: UnitView): LehrerSicht {
  const z = lese(unit.id);
  const d = z.daten;
  const a = leseAblauf(unit.id);
  const name = unit.student_name.split(" ")[0];
  let status = "";
  if (z.an) {
    if (d.braucht) status = "Biko wartet auf dich.";
    else if (d.schlussSeit) status = "Biko verabschiedet sich und beendet gleich die Einheit.";
    else if (d.pause) status = `Biko bespricht das Ergebnis mit ${name}.`;
    else if (a.stufe === "erklaeren" && d.schritt) {
      const paket = erklaerPaket(unit.id);
      const alle = paket ? erklaerSchritte(paket) : [];
      const i = alle.findIndex((s) => s.id === d.schritt!.id);
      status = `Biko erklärt Schritt ${i + 1} von ${alle.length}${d.schritt.versuche.length && !d.schritt.geloest ? ` und wartet auf den zweiten Versuch von ${name}` : !d.schritt.geloest ? ` und wartet auf die Antwort von ${name}` : ""}.`;
    } else if (a.stufe === "kurztest") status = `${name} schreibt den Kurztest.`;
    else if (a.stufe === "ueben") status = d.spielt ? `${name} spielt die Lernspiele zum Stoff.` : `${name} übt. Biko meldet sich, wenn die Übung fertig ist.`;
    else if (a.stufe === "stoff") status = d.warten ? "Der Stoff wird vorbereitet. Biko beginnt, sobald er fertig ist." : "Biko wartet auf den Stoff.";
    else status = "Biko arbeitet.";
  }
  return { an: z.an, moeglich: bikoMoeglich(unit), status, braucht: z.an ? d.braucht : null, protokoll: protokoll(unit.id), kostenEur: kostenDerEinheitUsd(unit.id) / budget().usdPerEur, endeUm: z.an ? d.endeUm : null };
}

// ---------- von selbst ----------

/** Alle Einheiten, in denen Biko gerade unterrichtet, einen Takt weiter (instrumentation.ts, alle paar Sekunden). */
export async function bikoTick(now = Date.now()): Promise<void> {
  const ids = db().prepare("SELECT unit_id FROM biko_unterricht WHERE an = 1").pluck().all() as number[];
  for (const id of ids) {
    try {
      await takt(id, now);
    } catch (e) {
      console.error(`Biko unterrichtet (Einheit ${id}):`, e);
    }
  }
}
