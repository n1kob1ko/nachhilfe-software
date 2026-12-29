/**
 * **Biko unterrichtet** (niko, 11.12.2026: „es soll wie ein eigener Lehrer funktionieren. ich bin dann nur da als Zuschauer …
 * ich kann den stoff hochladen“). Ein Schalter je laufender Einheit. Ist er an, tut Biko, was sonst die Lehrkraft im geführten
 * Ablauf tippt (lib/einheit-ablauf.ts):
 *
 *   Stoff ist da → das Tablet zeigt die Erklärung Schritt für Schritt (als Lesetext) → dann die Fragen des Stoffs, das Kind tippt,
 *   die Antwort wird beurteilt (lib/biko-unterricht-ki.ts), mit Denkanstoß und Auflösung nach dem zweiten Versuch → Übungen nach
 *   den Wünschen der Lehrkraft, dem Test-Fahrplan und der Regel `naechsteUebung` → zur geplanten Zeit hört Biko auf. Die Einheit
 *   beendet immer die Lehrkraft.
 *
 * Grundsätze:
 * - **Das Kind sieht und hört nie etwas von Biko** (niko, 11.12.2026: „der schüler soll ja nichts von Biko mitbekommen“;
 *   12.12.2026: „Biko darf niemals mit dem schüler direkt reden. auch darf der schüler niemals biko sehen“). Am Tablet steht nur
 *   gewöhnlicher Text der App: kein Name, keine Figur, kein „ich“, keine Stimme, und es gibt dort keinen Weg, Biko etwas zu
 *   fragen. Das ist keine Ausbaustufe, die noch kommt, sondern bleibt so. Biko gibt es nur auf der Seite der Lehrkraft: die
 *   Karte, das Protokoll, die Hinweise, wo es hängt (`beobachte`), und was die Lehrkraft Biko schreibt (`schreibBiko`).
 * - **Derselbe Ablauf, kein zweiter.** Biko bewegt nur den Stand des geführten Ablaufs (Weg, Stufe, Schritt) mit denselben
 *   Funktionen wie die Knöpfe der Lehrkraft. „Biko stoppen“ schaltet Biko aus, und die Karte der Lehrkraft steht genau dort.
 * - **Erklärt wird nur, was vorbereitet ist.** Die Erklärung ist der Sprechtext des Lernpakets aus „Stoff vorbereiten“ (die
 *   Lehrkraft kann ihn vorher ansehen), die Fragen und erwarteten Antworten kommen von dort. Die KI urteilt über Antworten und
 *   erklärt auf Wunsch denselben Schritt einfacher; neuen Stoff bringt sie nicht.
 * - **Der Server führt, nicht ein Browser.** `takt` ist idempotent: es liest den Stand und tut den nächsten fälligen Schritt.
 *   Es läuft nach jedem Tipp am Tablet und alle paar Sekunden von selbst (instrumentation.ts), je Einheit nie zweimal zugleich.
 * - **Kommt Biko nicht weiter** (kein Stoff, kein Tablet, ein Fehler), steht der Grund im Protokoll (`braucht`), und die Karte der
 *   Lehrkraft zeigt wieder ihren Knopf. Biko rät nie.
 * - **Alles steht im Protokoll** (biko_protokoll), das die Lehrkraft live mitliest: was Biko getan hat, was das Kind geantwortet
 *   hat, wo es hängt, und was die Lehrkraft Biko geschrieben hat.
 *
 * Dieser Stand: ein Kind am Tablet, getippte Antworten. Noch nicht: der Text von heute in Deutsch und Englisch
 * (lib/einheit-ablauf.ts `textFehler`), der eigene Laptop des Schülers. docs/biko-unterricht.md.
 */
import { kostenDerEinheitUsd } from "./ai/einheit-budget";
import { budget } from "./ai/config";
import { aiEnabled } from "./ai";
import { antwortAnzeige } from "./antwort-text";
import { anweisungAus, arbeitFuerLage, eingeleseneArbeit, faehigkeitenDer, heuteEingelesen, nennung, type EingeleseneArbeit } from "./biko-arbeit";
import { auftragOhneKi, beurteile, erklaereEinfacher, lesetexte, versteheNachricht, type Auftrag, type Rahmen, type SchrittFuerKi } from "./biko-unterricht-ki";
import { antwortText, frageText, merkeSchritt, sendeAusGenerator, setzeAntwort, type Beobachtung } from "./cockpit";
import { db, json } from "./db";
import {
  erklaerPaket,
  erklaerSchritte,
  kurztestFertig,
  kurztestStand,
  leseAblauf,
  naechsteUebung,
  offenesStoffBlatt,
  praesentationUebernehmen,
  setzeAktuell,
  setzeAnsicht,
  setzeSchritt,
  setzeStufe,
  stoffFertig,
  stoffpaketDerEinheit,
  stoffUebernehmen,
  uebenStand,
  waehleWeg,
  zumUeben,
  type Ablauf,
  type Auswertung,
} from "./einheit-ablauf";
import { KORRIGIEREN_WARTE_MIN, schreibLage, schreibZeile, ZEIGEN_WARTE_MIN, type SchreibLage, type SchreibStand } from "./biko-schreiben";
import { offeneTipps, schlageTippsVor, TIPP_WARTE_S, tippStand, type HeftTipp } from "./biko-heft-tipps";
import { alsHeft, gehtAlsHeft, getHeft, heftDerEinheit, heftGeht, istHeft, pruefeHeft } from "./heft";
import { offenesPdfHeft, pdfHeftGeht } from "./pdf-heft";
import { activeLaptop } from "./laptop";
import { merkeZuordnung, splitTopics, stoffVorschlag, topicTokens } from "./lehrplan";
import type { LernpaketSchritt } from "./lernpakete";
import { notifyStudent, parseView, pushLive, showOnTablet, studentDevice } from "./live";
import { erstelleMinitest, letzterStoff, MINITEST_STANDARD } from "./minitest";
import { zeitfenster } from "./planung/heute";
import * as repo from "./repo";
import { schulstufe } from "./school";
import { getStoffpaket, starteStoffpaket, stoffpaketMoeglich, type Teil } from "./stoffpaket";
import { zeigeUebung } from "./tafel-senden";
import { sendeZuDenTextFehlern } from "./text-uebung";
import { nachschubLaeuft, starteNachschub } from "./testpaket-nachschub";
import { fahrplanFuerEinheit } from "./testplan";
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
/** Höchstens so viele Übungen schickt Biko in einer Einheit (ein Netz gegen Schleifen). */
export const MAX_UEBUNGEN = 10;
/** So oft lässt Biko in einer Einheit neue Aufgaben zu einem Test-Thema erstellen (die KI kostet jedes Mal ein paar Cent). */
export const MAX_NEUE_AUFGABEN = 2;
/** Für den Probetest (ein Versuch, keine Hilfen) müssen noch so viele Minuten bleiben; sonst kommt er in dieser Einheit nicht mehr. */
export const PROBETEST_MINUTEN = 30;
/** So viele Wünsche der Lehrkraft („Was soll … heute besonders üben?“) merkt sich Biko höchstens auf einmal. */
export const MAX_WUENSCHE = 6;
/** Kommt am Tablet so viele Sekunden nichts (keine Antwort, kein „Weiter“), meldet Biko es der Lehrkraft, einmal je Stelle. */
export const STILL_S = 240;
/** Höchstens so viele falsche Aufgaben meldet Biko auf einmal einzeln; alle stehen im Ergebnis der Übung. */
export const MAX_MELDUNGEN = 4;
/** Bis höchstens so viele Minuten in die Zukunft nimmt Biko ein neues Ende an („mach bis 12:30“). */
export const MAX_LAENGER_MINUTEN = 240;
/** Ohne Platz im Wochenplan dauert eine Einheit so lang (docs/planung.md). */
const STANDARD_MINUTEN = 100;

// ---------- Stand ----------

export type Versuch = { antwort: string; urteil: Beobachtung; rueckmeldung: string; tipp: string };

export type Daten = {
  /** der Schritt des Lernpakets, den Biko gerade erklärt, mit den Antworten des Kindes */
  schritt: { id: number; versuche: Versuch[]; geloest: boolean; nochmal: string[]; /** seit wann am Tablet nichts dazu kam (ISO) */ seit?: string } | null;
  /** was Biko nach einer Übung oder dem Kurztest sagt, bis „Weiter“ getippt ist */
  pause: { text: string; seit: string } | null;
  /** die Übung (Zuweisung), zu der Biko sich schon gemeldet hat */
  gesehen: number | null;
  /** Biko kommt ohne die Lehrkraft nicht weiter: der Grund */
  braucht: string | null;
  /** was das Tablet zeigt, solange Biko auf etwas wartet */
  warten: string | null;
  /** Biko hat von selbst aufgehört (die Zeit war um, alles war geübt): der Grund, bis es wieder eingeschaltet wird */
  aufgehoert: string | null;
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
  lesetext: { paketId: number; texte: Record<string, string>; bis?: number } | null;
  /** es gibt keine Aufgaben mehr: das Kind spielt die Lernspiele zum Stoff, bis die Zeit um ist */
  spielt: boolean;
  /** Test-Themen, zu denen Biko in dieser Einheit schon neue Aufgaben erstellen ließ (je Thema einmal, höchstens MAX_NEUE_AUFGABEN) */
  testNeu: string[];
  /** zu diesem Test-Thema entstehen gerade neue Aufgaben: Biko wartet darauf */
  entsteht: string | null;
  /** was die Lehrkraft besonders üben lassen will, in der Reihenfolge, in der es drankommt (`wuensche`) */
  wuensche: Wunsch[];
  /** Wünsche, bei denen Biko nicht sicher ist, welches Thema gemeint ist: die Lehrkraft tippt eines an */
  wunschOffen: { wort: string; such?: string; vorschlaege: string[] }[];
  /** Wünsche, zu denen die App keine Aufgaben hat (bis zum nächsten Wunsch zu sehen) */
  wunschOhne: string[];
  /** bis zu dieser Antwort (attempts.id) hat Biko falsche Aufgaben schon gemeldet (`beobachte`) */
  notiert: number;
  /** die Stelle, zu der Biko schon gemeldet hat, dass am Tablet nichts weitergeht */
  still: string | null;
  /** der Text von heute, bei dem Biko gerade wartet (lib/biko-schreiben.ts), mit seinem Stand und seit wann der gilt (ISO) */
  schreiben: { textId: number; stand: SchreibStand; seit: string } | null;
  /** Texte, mit denen Biko fertig ist: die Übung zu den Fehlern ist geschickt, oder es ging ohne Korrektur weiter */
  textFertig: number[];
  /** Hefte, zu denen Biko schon Hinweise vorgeschlagen hat (lib/biko-heft-tipps.ts) */
  tippsZu: number[];
  /** die eingelesene Arbeit (ihr Blatt), deren Fehler Biko in dieser Einheit schon genommen hat (lib/biko-arbeit.ts) */
  arbeit: number | null;
};

/** Ein Wunsch der Lehrkraft: ein Thema des anstehenden Tests (dessen Übungen) oder eine Fähigkeit (Aufgaben der App). */
export type Wunsch = { art: "test"; thema: string } | { art: "skill"; skillId: string };

const LEER: Daten = { lesetext: null, schritt: null, pause: null, gesehen: null, braucht: null, warten: null, aufgehoert: null, endeUm: null, uebungen: 0, heftNochmal: [], spielt: false, testNeu: [], entsteht: null, wuensche: [], wunschOffen: [], wunschOhne: [], notiert: 0, still: null, schreiben: null, textFertig: [], tippsZu: [], arbeit: null };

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

/**
 * biko: was Biko getan hat · kind: was das Kind geantwortet oder getippt hat · braucht: Biko kommt ohne die Lehrkraft nicht weiter ·
 * lehrer: was die Lehrkraft getan oder Biko geschrieben hat · hinweis: wo es hängt (eine falsche Aufgabe, lange keine Antwort).
 */
export type ProtokollArt = "biko" | "kind" | "braucht" | "lehrer" | "hinweis";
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
 * Bis wann Biko unterrichtet: bis zum **geplanten Ende im Wochenplan** (dieselbe Zeit wie „noch 67 min“ oben auf der Seite; niko
 * 12.12.2026: die Einheit begann 28 Minuten zu spät, Biko rechnete 100 Minuten ab dem Start und wollte bis 12:38 unterrichten,
 * der nächste Schüler kam um 12:10). Ohne Platz im Wochenplan von heute: Start plus die übliche Dauer. Bleibt weniger als
 * MIN_ZEIT_MINUTEN, null: dann hört Biko auf, wenn alles geübt ist.
 */
export function endeNachPlan(unit: Pick<UnitView, "id" | "started_at">, now = Date.now()): string | null {
  const platz = platzFuerEinheit(unit);
  const rest = platz ? zeitfenster(platz, new Date(now)).restMinuten : null;
  const ende = rest !== null ? Math.floor(now / 60_000) * 60_000 + rest * 60_000 : Date.parse(unit.started_at) + (platz?.geplante_dauer || STANDARD_MINUTEN) * 60_000;
  return ende - now >= MIN_ZEIT_MINUTEN * 60_000 ? new Date(ende).toISOString() : null;
}

/**
 * „Biko unterrichtet“ einschalten. Biko beginnt dort, wo der geführte Ablauf steht; steht er am Start, wählt Biko selbst
 * (`amStart`). Die Zeit: `endeNachPlan`.
 */
export function schalteEin(unitId: number, now = Date.now()): Ergebnis {
  const unit = getUnit(unitId);
  if (!unit) return { fehler: "Diese Einheit gibt es nicht." };
  const m = bikoMoeglich(unit);
  if ("fehler" in m) return m;
  if (bikoAn(unitId)) return { ok: true };
  const endeUm = endeNachPlan(unit, now);
  // Biko arbeitet im geführten Ablauf; „Mehr Werkzeuge“ geht dabei zu
  setzeAnsicht(unitId, false);
  // eine Übung, die schon fertig ist, bespricht Biko nicht noch einmal; eine, die gerade läuft, wartet es ab
  const letzte = uebenStand(unitId).letzte;
  const gesehen = letzte && uebungStand(letzte.assignmentId, letzte.fertig).stand === "fertig" ? letzte.assignmentId : null;
  // der Lesetext zum Stoff bleibt über „Übernehmen“ hinweg (er kostet einen KI-Aufruf)
  const vorher = lese(unitId).daten;
  speichere(unitId, true, { ...LEER, endeUm, gesehen, lesetext: vorher.lesetext, notiert: vorher.notiert, arbeit: vorher.arbeit }, new Date(now).toISOString());
  schreibe(unitId, "lehrer", "Biko unterrichtet ab jetzt.", now);
  melde(unit);
  return { ok: true };
}

/** „Biko stoppen“ (früher „Übernehmen“): Biko hört auf, der geführte Ablauf steht, wo er ist, und das Tablet zeigt wieder, was die Lehrkraft schickt. */
export function schalteAus(unitId: number, now = Date.now(), grund = "Du hast Biko gestoppt."): Ergebnis {
  const z = lese(unitId);
  if (!z.an) return { ok: true };
  speichere(unitId, false, { ...z.daten, pause: null, warten: null, braucht: null, aufgehoert: null, spielt: false, entsteht: null }, z.anSeit);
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
    if (!l.aus) {
      try {
        beobachte(l, leseAblauf(unitId));
      } catch (e) {
        // ein Hinweis, der nicht geht, hält den Unterricht nie auf
        console.error(`Biko beobachtet (Einheit ${unitId}):`, e);
      }
    }
    for (let i = 0; i < 8 && !l.aus; i++) if ((await schritt(l)) === "fertig") break;
  } catch (e) {
    console.error(`Biko unterrichtet (Einheit ${unitId}):`, e);
    brauche(l, "Da ist bei mir etwas schiefgegangen. Bitte tippe auf „Biko stoppen“ und mach kurz selbst weiter, oder starte mich danach noch einmal.");
  }
  if (l.aus) return;
  if (l.geaendert || JSON.stringify(l.d) !== vorher) {
    speichere(unitId, true, l.d, l.anSeit);
    melde(getUnit(unitId) ?? unit);
  }
}

async function schritt(l: Lauf): Promise<Weiter> {
  const { unit } = l;
  // ein Text wird geschrieben, ist abgegeben oder korrigiert: Biko schickt nichts darüber (auch ohne Tablet, am Laptop)
  const text = beimSchreiben(l);
  if (text) return text;
  if (!studentDevice(unit)) {
    brauche(l, "Es ist kein Tablet verbunden. Bitte oben „Gerät verbinden“, dann mache ich weiter.");
    return "fertig";
  }
  const a = leseAblauf(unit.id);
  // die geplante Zeit ist um: Biko hört auf, auch mitten in einer Erklärung oder Übung (eine Übung bleibt am Tablet)
  if (l.d.endeUm && l.now >= Date.parse(l.d.endeUm)) return hoereAuf(l, `Die geplante Zeit ist um (${uhr(l.d.endeUm)}).`);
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
      return hoereAuf(l, "Die Einheit ist schon beim Abschluss.");
  }
}

/**
 * Der Text von heute (lib/biko-schreiben.ts; niko, 14.12.2026: Schreib-Weg und „Text von heute“). Solange geschrieben wird, schickt
 * Biko nichts und zeigt der Lehrkraft, wie weit der Text ist. Abgegeben: Biko wartet auf „Korrigieren“ (das tippt nur die
 * Lehrkraft), höchstens KORRIGIEREN_WARTE_MIN. Korrigiert: Biko wartet, bis die Korrektur dem Kind gezeigt ist (höchstens
 * ZEIGEN_WARTE_MIN), und schickt dann die Übung zu allen Fehlern. null: kein Text, der Biko aufhält; es geht weiter wie sonst.
 * Ein Wunsch der Lehrkraft geht vor, und nach der geplanten Zeit hört Biko wie sonst auf.
 */
function beimSchreiben(l: Lauf): Weiter | null {
  const { d } = l;
  if (d.wuensche.length || (d.endeUm && l.now >= Date.parse(d.endeUm))) return null;
  const unit = getUnit(l.unit.id) ?? l.unit;
  const s = schreibLage(unit, l.now);
  const loslassen = () => {
    if (d.schreiben) {
      d.schreiben = null;
      l.geaendert = true;
    }
    frei(l);
    return null;
  };
  if (!s || d.textFertig.includes(s.textId) || (s.stand === "schreibt" && !s.aktiv) || leseAblauf(unit.id).stufe === "schluss") {
    // nur was Biko selbst wegen des Texts angehalten hat, gibt es hier frei
    return d.schreiben ? loslassen() : null;
  }
  const name = unit.student_name.split(" ")[0];
  const neu = !d.schreiben || d.schreiben.textId !== s.textId || d.schreiben.stand !== s.stand;
  if (neu) {
    d.schreiben = { textId: s.textId, stand: s.stand, seit: new Date(l.now).toISOString() };
    l.geaendert = true;
  }
  const minuten = (l.now - Date.parse(d.schreiben!.seit)) / 60_000;
  const fertigMit = (text: string) => {
    d.textFertig.push(s.textId);
    sage(l, text);
    return loslassen();
  };
  if (s.stand === "schreibt") {
    frei(l);
    if (neu) sage(l, `${name} schreibt: ${s.nennung} (${schreibZeile(s)}). Ich schicke nichts darüber; wie weit der Text ist, steht hier oben.`);
    return "fertig";
  }
  if (s.stand === "abgegeben") {
    if (minuten >= KORRIGIEREN_WARTE_MIN) return fertigMit(`${s.nennung} ist seit ${KORRIGIEREN_WARTE_MIN} Minuten abgegeben und nicht korrigiert: ich mache mit den Übungen weiter. Korrigieren kannst du den Text auch später.`);
    const text = `${s.nennung} ist abgegeben (${schreibZeile(s)}). Tippe auf „Korrigieren“, dann schicke ich danach die Übung zu den Fehlern.`;
    if (d.braucht !== text) {
      schreibe(unit.id, "braucht", text, l.now);
      d.braucht = text;
      d.warten = null;
      l.geaendert = true;
    }
    return "fertig";
  }
  if (s.stand === "wird_korrigiert") {
    frei(l);
    if (neu) sage(l, `Die Korrektur von ${s.nennung} läuft. Danach schicke ich die Übung zu den Fehlern.`);
    return "fertig";
  }
  if (!s.uebung) return fertigMit(`Die Korrektur von ${s.nennung} ist fertig${s.fehler ? ` (${s.fehler} Fehler)` : ""}. Eine Übung ohne KI gibt es dazu nicht; unter „Üben“ kannst du ein Übungsheft zu den Fehlern erstellen. Ich mache mit den anderen Übungen weiter.`);
  if (s.stand === "korrigiert" && minuten < ZEIGEN_WARTE_MIN) {
    frei(l);
    if (neu) sage(l, `Die Korrektur von ${s.nennung} ist fertig: ${s.fehler} Fehler${s.bereiche.length ? ` (${s.bereiche.join(", ")})` : ""}. Wenn du sie ${name} zeigst („${name} zeigen“ auf der Korrektur-Seite), schicke ich die Übung zu den Fehlern.`);
    return "fertig";
  }
  // gezeigt (oder lange genug gewartet): die Übung zu allen Fehlern, ohne KI
  const out = sendeZuDenTextFehlern(unit.id, unit.teacher_id);
  if ("fehler" in out) return fertigMit(`Die Übung zu den Fehlern in ${s.nennung} ging nicht: ${out.fehler}`);
  d.textFertig.push(s.textId);
  d.schreiben = null;
  const heft = heftGeht(unit, out.assignmentId);
  if (heft) alsHeft(out.assignmentId);
  touchUnit(unit.id, l.now);
  zeigeUebung(getUnit(unit.id) ?? unit, out.assignmentId, { heft });
  d.uebungen += 1;
  d.spielt = false;
  l.geaendert = true;
  frei(l);
  sage(l, `Übung zu den Fehlern in ${s.nennung} geschickt: ${repo.listTasks(out.worksheetId).length} Aufgaben${heft ? ", im Heft mit dem Stift" : ""}${s.stand === "korrigiert" ? ` (die Korrektur hast du ${name} noch nicht gezeigt)` : ""}.`);
  return "fertig";
}

/** Der Test-Fahrplan zum Fach dieser Einheit (lib/testplan.ts), wenn ein Test ansteht und sein Test-Paket übernommen ist. */
const fahrplanDer = (l: Lauf) => fahrplanFuerEinheit(l.unit.student_id, l.unit.subject, new Date(l.now)).fahrplan;

/**
 * Am Start wählt Biko selbst (niko, 12.12.2026: Biko war eingeschaltet und wartete auf „Womit soll ich arbeiten?“, während die
 * Knöpfe dazu eine Karte tiefer standen; „ich verstehe nicht, was er jetzt genau macht“). Die Reihenfolge:
 * 1. heute ist schon Stoff hochgeladen: das neue Thema;
 * 2. am Tablet ist schon eine Übung dieser Einheit: dort weiter;
 * 3. ein Test steht an (Test-Fahrplan): dessen nächster Schritt;
 * 4. es gibt Stoff vom letzten Mal: der Kurztest dazu, dann üben.
 * Nur wenn es nichts davon gibt, braucht Biko die Lehrkraft: den Stoff von heute. Was Biko gewählt hat, steht im Protokoll.
 */
function amStart(l: Lauf): Weiter {
  const { unit } = l;
  if (stoffpaketDerEinheit(unit.id)) {
    const w = waehleWeg(unit.id, "neu");
    if ("ok" in w) return "nochmal";
  }
  // heute ist eine korrigierte Schularbeit eingelesen: ihre Fehler sind der Stoff von heute
  if (nimmArbeitVonHeute(l)) return "nochmal";
  const letzte = uebenStand(unit.id).letzte;
  if (letzte && "ok" in zumUeben(unit.id) && leseAblauf(unit.id).stufe === "ueben") {
    sage(l, `Am Tablet ist schon „${letzte.titel}“. Ich mache dort weiter und schicke danach die nächsten Übungen.`);
    return "nochmal";
  }
  // die Lehrkraft hat schon gesagt, was geübt werden soll
  if (l.d.wuensche.length && "ok" in zumUeben(unit.id) && leseAblauf(unit.id).stufe === "ueben") return "nochmal";
  const f = fahrplanDer(l);
  if (f && f.schritt.art !== "fertig" && "ok" in zumUeben(unit.id) && leseAblauf(unit.id).stufe === "ueben") {
    sage(l, `${f.pruefung.kind || "Test"} ${f.pruefung.subject} ${f.tage.text}: ich arbeite nach dem Test-Fahrplan.`);
    return "nochmal";
  }
  const stoff = letzterStoff(unit.student_id, unit.id);
  if (stoff && "ok" in waehleWeg(unit.id, "weiter")) {
    sage(l, "Ich beginne mit einem Kurztest zum Stoff vom letzten Mal, danach kommen Übungen passend zum Ergebnis. Für ein neues Thema: hier auf „Neuen Stoff hochladen“ tippen, ich nehme ihn dann von selbst.");
    return "nochmal";
  }
  brauche(l, `Ich habe noch nichts, womit ich arbeiten kann. Schreib hier darunter, was geübt werden soll, oder tippe auf „Neuen Stoff hochladen“. Eine korrigierte Schularbeit: im Profil von ${vorname(unit)} unter Prüfungen › „Gelöstes Blatt einlesen“, dann nehme ich ihre Fehler von selbst.`, "Gleich geht's los.");
  return "fertig";
}

function imStoff(l: Lauf): Weiter {
  const p = stoffpaketDerEinheit(l.unit.id);
  if (!p) {
    // ohne Präsentation: die Lehrkraft hat nur hineingeschrieben, was dran ist, und die App kennt die Themen
    if (vorgabeDerEinheit(l.unit.id)?.skillIds.length && "ok" in stoffFertig(l.unit.id)) return "nochmal";
    // während Biko wartet, ist eine korrigierte Schularbeit eingelesen worden: Biko nimmt sie von selbst
    if (nimmArbeitVonHeute(l)) return "nochmal";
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

/** So viele Schritte schreibt die KI in einem Lauf zum Lesetext um (eine Präsentation kann 60 Folien haben). */
const LESE_BLOCK = 8;
const LESE_ZEICHEN = 5_000;

/**
 * Der Lesetext in Blöcken: `bis` Schritte sind schon versucht. Steht der aktuelle Schritt `i` noch nicht am Tablet, muss sein
 * Text jetzt da sein; steht er schon dort (`gezeigt`), kommt der nächste Block, sobald nur noch zwei Schritte Vorrat sind.
 * Was die KI nicht liefert, bleibt Sprechtext: eine kaputte Antwort hält die Einheit nie auf.
 */
async function leseVor(l: Lauf, paketId: number, schritte: LernpaketSchritt[], i: number, gezeigt: boolean) {
  if (l.d.lesetext?.paketId !== paketId) {
    l.d.lesetext = { paketId, texte: {}, bis: 0 };
    l.geaendert = true;
  }
  const t = l.d.lesetext;
  const bis = t.bis ?? schritte.length;
  if (bis >= schritte.length || (gezeigt ? i + 2 < bis : i < bis)) return;
  const r = rahmen(l.unit);
  l.geaendert = true;
  if (!r || !aiEnabled("biko_lesetext")) {
    t.bis = schritte.length;
    return;
  }
  const von = Math.max(bis, i);
  const block = schritte.slice(von, von + LESE_BLOCK);
  // die Antwort der KI hat eine Obergrenze: lange Vortragstexte (eine Folie kann 2 000 Zeichen haben) in kleineren Blöcken
  while (block.length > 1 && block.reduce((n, s) => n + s.lehrer_sagt.length, 0) > LESE_ZEICHEN) block.pop();
  const texte = await lesetexte(r, block.map((s) => ({ id: s.id, titel: s.titel, sagt: s.lehrer_sagt })));
  t.texte = { ...t.texte, ...texte };
  t.bis = von + block.length;
  const n = Object.keys(texte).length;
  if (bis === 0 && n) {
    const alle = t.bis >= schritte.length;
    sage(l, `Den Sprechtext habe ich für das Tablet zum Lesen umgeschrieben (${alle ? `${n} von ${schritte.length} Schritten` : `die ersten ${n} von ${schritte.length} Schritten, die nächsten folgen unterwegs`}, ohne „ich“). Am Inhalt ist nichts geändert.`);
  }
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
  const i = Math.max(0, schritte.findIndex((s) => s.id === a.schrittId));
  const s = schritte[i];
  // der Sprechtext („Ich zeige dir …“) wird zum Lesetext, denn am Tablet spricht niemand: vor dem Schritt, der ihn braucht,
  // und für die nächsten Schritte im Voraus, sobald der aktuelle schon am Tablet steht (dann wartet niemand darauf)
  await leseVor(l, paket.id, schritte, i, l.d.schritt?.id === s.id);
  if (l.d.schritt?.id !== s.id) {
    if (a.schrittId !== s.id) setzeSchritt(l.unit.id, s.id);
    l.d.schritt = { id: s.id, versuche: [], geloest: !fragt(s), nochmal: [], seit: new Date(l.now).toISOString() };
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
const leerImHeft = (assignmentId: number) => {
  const h = getHeft(assignmentId);
  // im eigenen PDF ist ein Feld eine Seite, keine Aufgabe: was ausgelassen ist, sagt dort die Lesung
  return h && !h.pdf ? h.felder.filter((f) => !f.striche.length).length : 0;
};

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

type Naechstes =
  | { art: "schluss"; grund: string }
  | { art: "blatt"; worksheetId: number; test?: string; wunsch?: boolean; pdf?: boolean }
  | { art: "ueben"; skillId: string; warum: "fehler" | "neu" | "nochmal" | "wunsch" }
  /** zu einem Test-Thema neue Aufgaben erstellen lassen (`entsteht`: es läuft schon) */
  | { art: "neue"; paketId: number; thema: string; entsteht: boolean; wunsch?: boolean }
  | { art: "nichts"; grund?: string };

/**
 * Steht ein Test an, ist der nächste Schritt der des **Test-Fahrplans** (lib/testplan.ts `schrittVon`, dieselbe Regel wie die Karte
 * „Nächster Schritt“ der Lehrkraft): Kurzcheck, die Übungen zum schwächsten Thema, der Probetest; sind alle Übungen zu einem
 * Thema gemacht und es sitzt noch nicht, neue Aufgaben dazu (KI, je Thema einmal, höchstens MAX_NEUE_AUFGABEN je Einheit).
 * null: kein Test, oder der Fahrplan hat gerade nichts, was Biko schicken kann; dann gilt die Regel des geführten Ablaufs.
 */
function testSchritt(l: Lauf, rest: number | null): Naechstes | null {
  const f = fahrplanDer(l);
  if (!f) return null;
  const s = f.schritt;
  if (s.art === "kurzcheck") return { art: "blatt", worksheetId: s.blattId, test: "der Kurzcheck zum Test" };
  if (s.art === "thema") return { art: "blatt", worksheetId: s.blattId, test: `„${s.thema}“ für den Test` };
  // der Probetest braucht Zeit und hat nur einen Versuch: nicht mehr kurz vor dem Ende
  if (s.art === "probetest") return rest === null || rest >= PROBETEST_MINUTEN ? { art: "blatt", worksheetId: s.blattId, test: "der Probetest" } : null;
  if (s.art === "nachschub") {
    const entsteht = nachschubLaeuft(f.paket, l.now);
    if (entsteht) return { art: "neue", paketId: f.paket.id, thema: s.thema, entsteht: true };
    if (l.d.testNeu.includes(s.thema) || l.d.testNeu.length >= MAX_NEUE_AUFGABEN) return null;
    return { art: "neue", paketId: f.paket.id, thema: s.thema, entsteht: false };
  }
  return null;
}

/**
 * Der erste Wunsch der Lehrkraft, zu dem es etwas zu schicken gibt. Ein Test-Thema: die Übungen des Test-Pakets dazu, die noch
 * nicht gemacht sind, sonst neue Aufgaben (wie im Fahrplan). Eine Fähigkeit: Aufgaben der App. Ein Wunsch, zu dem es nichts
 * (mehr) gibt, fällt weg, mit einer Zeile im Protokoll.
 */
function wunschSchritt(l: Lauf): Naechstes | null {
  while (l.d.wuensche.length) {
    const w = l.d.wuensche[0];
    if (w.art === "skill") {
      if (repo.getSkill(w.skillId)) return { art: "ueben", skillId: w.skillId, warum: "wunsch" };
    } else {
      const f = fahrplanDer(l);
      const frei = f?.blaetter.find((b) => b.rolle === "uebung" && b.thema === w.thema && !b.assignmentId && b.aufgaben > 0);
      if (frei) return { art: "blatt", worksheetId: frei.id, test: `„${w.thema}“ für den Test`, wunsch: true };
      if (f && nachschubLaeuft(f.paket, l.now)) return { art: "neue", paketId: f.paket.id, thema: w.thema, entsteht: true, wunsch: true };
      if (f && !l.d.testNeu.includes(w.thema) && l.d.testNeu.length < MAX_NEUE_AUFGABEN) return { art: "neue", paketId: f.paket.id, thema: w.thema, entsteht: false, wunsch: true };
      sage(l, `Zu „${w.thema}“ gibt es im Test-Paket keine Übungen mehr, die noch nicht gemacht sind.`);
    }
    l.d.wuensche.shift();
    l.geaendert = true;
  }
  return null;
}

/** Was als Nächstes kommt: ein Wunsch der Lehrkraft, dann der Test-Fahrplan, sonst die Regel des geführten Ablaufs; mit Bikos Uhr. */
function naechstes(l: Lauf, a: Ablauf): Naechstes {
  const rest = l.d.endeUm ? (Date.parse(l.d.endeUm) - l.now) / 60_000 : null;
  if (rest !== null && rest <= SCHLUSS_MINUTEN) return { art: "schluss", grund: `Bis zum geplanten Ende (${uhr(l.d.endeUm!)}) lohnt sich keine neue Übung mehr.` };
  if (l.d.uebungen >= MAX_UEBUNGEN) return { art: "schluss", grund: `Das waren ${MAX_UEBUNGEN} Übungen.` };
  const wunsch = wunschSchritt(l);
  if (wunsch) return wunsch;
  // ein eigenes PDF, das die Lehrkraft für diesen Schüler hochgeladen hat (lib/pdf-heft.ts): es kommt vor allem anderen, als Heft
  const pdf = pdfHeftGeht(l.unit).ok ? offenesPdfHeft(l.unit, l.now) : null;
  if (pdf) return { art: "blatt", worksheetId: pdf.worksheetId, pdf: true };
  const u = uebenStand(l.unit.id);
  const test = testSchritt(l, rest);
  if (test) {
    // ohne Uhr (beim Einschalten war kaum noch Zeit) gibt es zum Test immer noch etwas: nach einer Übung ist Schluss
    if (rest === null && l.d.uebungen >= 1) return { art: "schluss", grund: "Die Übung ist fertig." };
    return test;
  }
  // Ein Thema, dessen Übung ganz auf die Bewertung der Lehrkraft wartet (freie Antworten: „0 von 0 richtig, 8 noch zu bewerten“),
  // gilt für die Regel als noch nicht geübt und käme sonst immer wieder (Probelauf Textinterpretation, 12.12.2026: dreimal
  // dasselbe Blatt). Es kommt in dieser Einheit nicht noch einmal.
  const offen = new Set(db().prepare("SELECT DISTINCT skill_id FROM attempts WHERE unit_id = ? AND review = 'offen' AND skill_id IS NOT NULL").pluck().all(l.unit.id) as string[]);
  const wartet = new Map(u.einzeln.flatMap((e) => e.themen.filter((t) => t.aufgaben > 0 && t.fertig === 0 && offen.has(t.skillId)).map((t) => [t.skillId, t.name] as const)));
  const n = naechsteUebung({ skillIds: a.skillIds.filter((id) => !wartet.has(id)), aktuell: a.aktuell && !wartet.has(a.aktuell) ? a.aktuell : null }, kurztestStand(l.unit.id)?.auswertung ?? null, u.einzeln);
  const blatt = offenesStoffBlatt(l.unit.id);
  if (blatt && n?.art !== "fehler") return { art: "blatt", worksheetId: blatt };
  if (!n) return wartet.size ? { art: "nichts", grund: `Die Antworten zu ${liste([...wartet.values()])} warten auf deine Bewertung („Zu bewerten“), dasselbe Blatt schicke ich nicht noch einmal` } : { art: "nichts" };
  // alles von heute ist geübt und ohne Fehler: ohne Uhr ist das der Schluss, mit Uhr erst kurz vor dem Ende
  if (n.art === "nochmal" && u.gesamt.fertig > 0 && (rest === null || rest < 15)) return { art: "schluss", grund: "Alles von heute ist geübt." };
  // dasselbe Thema nicht immer wieder: zweimal hintereinander ohne Fehler heißt, es sitzt (niko, 12.12.2026: Biko schickte
  // dreimal „if-Sätze Typ 1“, jedes Mal 5 von 5 richtig)
  if (n.art === "nochmal") {
    const runden = u.einzeln.filter((e) => e.themen.some((t) => t.skillId === n.skillId && t.fertig > 0)).slice(-2);
    if (runden.length === 2 && runden.every((e) => e.themen.every((t) => t.falsch === 0))) return { art: "nichts", grund: `„${skillName(n.skillId)}“ sitzt: zweimal hintereinander alles richtig, und ein anderes Thema von heute kenne ich nicht` };
  }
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
    // Hinweise zum Heft (lib/biko-heft-tipps.ts; niko, 14.12.2026): einmal vorschlagen; solange sie auf die Lehrkraft warten
    // (höchstens TIPP_WARTE_S) und kurz nach dem Freigeben bleibt das Heft am Tablet stehen, damit das Kind den Tipp liest
    const id = u.letzte.assignmentId;
    if (istHeft(id)) {
      if (!d.tippsZu.includes(id)) {
        d.tippsZu.push(id);
        l.geaendert = true;
        const n = schlageTippsVor(id, l.now);
        if (n) sage(l, `Zum Heft „${u.letzte.titel}“ schlage ich ${n === 1 ? "einen Hinweis" : `${n} Hinweise`} vor. Gib ${n === 1 ? "ihn" : "sie"} hier oben frei, dann ${n === 1 ? "steht er" : "stehen sie"} am Tablet bei der Aufgabe; mit der nächsten Übung warte ich höchstens ${Math.round(TIPP_WARTE_S / 60)} Minuten.`);
      }
      const t = tippStand(id);
      if (t.offen && t.seit !== null && l.now - t.seit < TIPP_WARTE_S * 1000) return "fertig";
      if (t.zuletztFrei !== null && l.now - t.zuletztFrei < HEFT_RUHE_S * 1000) return "fertig";
    }
    if (!ruhig(id, l.now, unit)) return "fertig";
    d.gesehen = u.letzte.assignmentId;
    const dann = naechstes(l, a);
    const weiter =
      dann.art === "schluss"
        ? ""
        : dann.art === "ueben" && dann.warum === "fehler"
          ? `Bei „${skillName(dann.skillId)}“ üben wir die Fehler noch einmal.`
          : dann.art === "ueben" && dann.warum === "neu"
            ? `Als Nächstes kommt „${skillName(dann.skillId)}“.`
            : dann.art === "nichts"
              ? ""
              : dann.art === "blatt" && dann.test
                ? `Als Nächstes kommt ${dann.test}.`
                : dann.art === "neue"
                  ? `Zu „${dann.thema}“ kommen gleich neue Aufgaben.`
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
  if (d.spielt && !d.wuensche.length) return "fertig";
  // nichts läuft: die nächste Übung, oder Schluss
  const dann = naechstes(l, a);
  if (dann.art === "schluss") return hoereAuf(l, dann.grund);
  if (dann.art === "nichts") return ohneAufgaben(l, dann.grund ?? "Es gibt kein Thema, zu dem ich Aufgaben habe");
  if (dann.art === "neue") {
    if (!dann.entsteht) {
      d.testNeu.push(dann.thema);
      l.geaendert = true;
      const start = starteNachschub(dann.paketId, { art: "thema", thema: dann.thema }, unit.teacher_id, new Date(l.now));
      if ("fehler" in start) {
        sage(l, `Neue Aufgaben zu „${dann.thema}“ konnte ich nicht erstellen lassen: ${start.fehler}`);
        return "nochmal";
      }
      sage(l, `Zu „${dann.thema}“ sind alle Übungen des Test-Pakets gemacht${dann.wunsch ? "" : " und es sitzt noch nicht"}: ich lasse neue Aufgaben erstellen (KI, ein paar Cent). Das dauert etwa eine Minute.`);
    }
    if (d.entsteht !== dann.thema || d.braucht !== null) {
      d.entsteht = dann.thema;
      d.braucht = null;
      d.warten = "Einen Moment bitte, es geht gleich weiter.";
      l.geaendert = true;
      zeigeBiko(unit);
    }
    return "fertig";
  }
  if (d.entsteht) {
    // die neuen Aufgaben sind da (dann schickt Biko sie jetzt), oder es ging nicht (dann steht der Grund am Test-Paket)
    const p = getStoffpaketNachschub(l);
    if (p?.status === "fehler") sage(l, `Neue Aufgaben zu „${d.entsteht}“ sind nicht entstanden${p.fehler ? `: ${p.fehler}` : ""}. Ich mache mit anderen Übungen weiter.`);
    d.entsteht = null;
    l.geaendert = true;
  }
  let out: { worksheetId: number; assignmentId: number } | { fehler: string };
  if (dann.art === "blatt") out = { worksheetId: dann.worksheetId, assignmentId: repo.assignWorksheet(dann.worksheetId, unit.student_id, "", unit.id) };
  else {
    setzeAktuell(unit.id, dann.skillId);
    out = await sendeAusGenerator(unit.id, dann.skillId, unit.teacher_id);
  }
  const wunsch = (dann.art === "ueben" && dann.warum === "wunsch") || (dann.art === "blatt" && dann.wunsch === true);
  if (wunsch) {
    // der Wunsch ist damit erledigt, ob es Aufgaben gab oder nicht
    d.wuensche.shift();
    l.geaendert = true;
  }
  if ("fehler" in out) {
    if (!wunsch) return ohneAufgaben(l, dann.art === "ueben" ? `Zu „${skillName(dann.skillId)}“ habe ich keine Aufgaben mehr (${out.fehler})` : out.fehler);
    sage(l, `Zu deinem Wunsch${dann.art === "ueben" ? ` „${skillName(dann.skillId)}“` : ""} habe ich keine Aufgaben (${out.fehler}).`);
    return "nochmal";
  }
  // ein Blatt (auch eines aus dem Test-Paket) nach der Regel des Sendens: der Kurzcheck bleibt zum Antippen (lib/heft.ts `heftGeht`)
  const heft = dann.art === "blatt" ? heftGeht(unit, out.assignmentId) : gehtAlsHeft(unit);
  if (heft) alsHeft(out.assignmentId);
  touchUnit(unit.id, l.now);
  zeigeUebung(getUnit(unit.id) ?? unit, out.assignmentId, { heft });
  d.uebungen += 1;
  d.spielt = false;
  l.geaendert = true;
  frei(l);
  const titel = repo.getWorksheet(out.worksheetId)?.title ?? "Übung";
  sage(l, `Übung geschickt: „${titel}“, ${repo.listTasks(out.worksheetId).length} Aufgaben${heft ? ", im Heft mit dem Stift" : ""}${dann.art === "ueben" && dann.warum === "fehler" ? " (zu den Fehlern)" : ""}${wunsch ? " (dein Wunsch)" : dann.art === "blatt" && dann.test ? " (nach dem Test-Fahrplan)" : dann.art === "blatt" && dann.pdf ? " (dein PDF; beim „Fertig“ lese und prüfe ich es)" : ""}.`);
  return "fertig";
}

/** Wie der letzte Nachschub des Test-Pakets dieser Einheit ausging (lib/testpaket-nachschub.ts). */
function getStoffpaketNachschub(l: Lauf): { status: string; fehler?: string } | null {
  const f = fahrplanDer(l);
  const n = f ? getStoffpaket(f.paket.id)?.nachschub : null;
  return n ? { status: n.status, fehler: "fehler" in n ? n.fehler : undefined } : null;
}

/** Keine Aufgaben mehr: mit Uhr spielt das Kind die Lernspiele zum Stoff, bis die Zeit um ist; ohne Uhr ist Schluss. */
function ohneAufgaben(l: Lauf, grund: string): Weiter {
  if (!l.d.endeUm) return hoereAuf(l, `${grund}.`);
  if (!l.d.spielt) {
    l.d.spielt = true;
    l.geaendert = true;
    sage(l, `${grund}. Bis zum Ende der Zeit gibt es die Lernspiele zum Stoff. Schreib mir hier oben, was noch geübt werden soll, oder schick selbst eine Übung.`);
    showOnTablet(l.unit, { kind: "spiele" });
  }
  return "fertig";
}

const uhr = (iso: string) => new Date(iso).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" });

/**
 * Biko hört von selbst auf: die geplante Zeit ist um, oder alles ist geübt. Die **Einheit beendet Biko nicht** (niko, 12.12.2026:
 * „er soll zur geplanten zeit aufhören aber nicht selbst die einheit beenden manchmal ist der schüler zu spät dann muss ich
 * länger machen oder manchmal hören wir früher auf“). Biko schaltet sich aus wie bei „Übernehmen“: der geführte Ablauf steht,
 * wo er ist, eine laufende Übung bleibt am Tablet, und die Lehrkraft beendet die Einheit selbst (Dokumentation und Hausübung
 * wie immer im Abschluss). Mit „Biko starten“ geht es weiter, wenn sie länger machen will.
 */
function hoereAuf(l: Lauf, grund: string): Weiter {
  const { unit, d } = l;
  speichere(unit.id, false, { ...d, pause: null, warten: null, braucht: null, spielt: false, entsteht: null, aufgehoert: grund }, l.anSeit);
  l.aus = true;
  schreibe(unit.id, "biko", `${grund} Ich höre auf. Die Einheit läuft weiter: du beendest sie selbst mit „Einheit beenden“. Wenn ihr länger macht, tippe wieder auf „Biko starten“.`, l.now);
  melde(getUnit(unit.id) ?? unit);
  return "fertig";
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
      st.seit = new Date(now).toISOString();
      l.geaendert = true;
      schreibe(unitId, "kind", `Antwort${versuch > 1 ? ` (Versuch ${versuch})` : ""}: „${text.slice(0, 300)}“`, now);
      sage(l, `${u.urteil === "richtig" ? "Richtig" : u.urteil === "teilweise" ? "Teilweise richtig" : "Falsch"}${u.ki ? "" : " (ohne KI beurteilt)"}: ${u.rueckmeldung}${u.tipp ? ` Tipp: ${u.tipp}` : ""}`);
      // was in die Dokumentation geht („Fragen: 2 richtig, 1 teilweise“): richtig nur beim ersten Versuch
      if (st.geloest) setzeAntwort(unitId, jetzt.s.id, u.urteil === "richtig" ? (versuch === 1 ? "richtig" : "teilweise") : u.urteil);
    }),
  );
}

/** „Das habe ich nicht verstanden“ am Tablet: derselbe Schritt noch einmal einfacher (höchstens MAX_NOCHMAL Mal). */
export function kindNichtVerstanden(unitId: number, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () =>
    laufe(unitId, now, async (l, a) => {
      touchUnit(unitId, now);
      const jetzt = aktuellerSchritt(l, a);
      if (!jetzt || l.d.schritt!.nochmal.length >= MAX_NOCHMAL) return;
      schreibe(unitId, "kind", `„Das habe ich nicht verstanden“ bei Schritt ${jetzt.i + 1}: ${jetzt.s.titel}`, now);
      await erklaereNochmal(l, jetzt);
    }),
  );
}

/** Den Schritt am Tablet noch einmal einfacher erklären: auf „Das habe ich nicht verstanden“ des Kindes oder auf Wunsch der Lehrkraft. */
async function erklaereNochmal(l: Lauf, jetzt: NonNullable<ReturnType<typeof aktuellerSchritt>>): Promise<boolean> {
  const r = rahmen(l.unit);
  const st = l.d.schritt!;
  if (!r) return false;
  if (!st.nochmal.length) merkeSchritt(l.unit.id, jetzt.s.id, "nichtVerstanden");
  const neu = (await erklaereEinfacher(r, fuerKi(jetzt.s), st.nochmal)) ?? (!st.nochmal.length && jetzt.s.bei_fehler.trim() ? jetzt.s.bei_fehler.trim() : null);
  st.seit = new Date(l.now).toISOString();
  l.geaendert = true;
  if (neu) {
    st.nochmal.push(neu);
    sage(l, `Noch einmal erklärt: ${neu}`);
    return true;
  }
  // ohne KI und ohne hinterlegte Hilfe geht es nicht anders: die Lehrkraft erfährt es
  st.nochmal.push("Zeig bitte auf: dein Lehrer hilft dir bei diesem Schritt.");
  schreibe(l.unit.id, "braucht", `Schritt ${jetzt.i + 1} („${jetzt.s.titel}“) ist nicht verstanden, und ich kann ihn gerade nicht anders erklären. Bitte hilf kurz.`, l.now);
  return false;
}

// ---------- was die Lehrkraft Biko sagt ----------

/**
 * „Neuen Stoff hochladen“ auf Bikos Karte: der geführte Ablauf geht zum Stoff, Biko sagt, dass es ihn braucht, und darunter
 * erscheint die Karte zum Hochladen (Fotos oder ein Satz, was zu lernen ist). Eine Übung, die läuft, bleibt am Tablet. Sobald der
 * Stoff fertig ist, übernimmt ihn Biko und erklärt (`imStoff`).
 */
export function neuerStoff(unitId: number, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () =>
    laufe(unitId, now, async (l) => {
      if (stoffpaketDerEinheit(unitId)) return;
      if ("ok" in waehleWeg(unitId, "neu")) schreibe(unitId, "lehrer", "Du willst neuen Stoff hochladen.", now);
      l.d.pause = null;
      l.d.spielt = false;
      l.geaendert = true;
    }),
  );
}

/**
 * „Biko nimmt diese Präsentation“ (niko, 12.12.2026): eine hochgeladene Präsentation aus Mehr › Präsentationen wird der Stoff
 * dieser Einheit, Biko geht sie am Tablet Folie für Folie durch. Am Tablet steht die Folie, der Lesetext und, wo es eine gibt,
 * die Frage zum Tippen; von Biko steht dort nichts. Ohne KI-Kosten (der Lesetext kostet wie bei jedem Stoff).
 */
export function nimmPraesentation(unitId: number, praesId: number, teacherId: number | null, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () =>
    laufe(unitId, now, async (l) => {
      const r = praesentationUebernehmen(unitId, praesId, teacherId);
      if ("fehler" in r) {
        sage(l, r.fehler);
        return;
      }
      schreibe(unitId, "lehrer", `Du hast die Präsentation „${r.titel}“ gewählt.`, now);
      l.d.schritt = null;
      l.d.pause = null;
      l.d.braucht = null;
      l.d.warten = null;
      l.d.spielt = false;
      l.geaendert = true;
      sage(l, `Ich nehme die Präsentation „${r.titel}“ und gehe sie am Tablet Folie für Folie durch: ${r.folien} ${r.folien === 1 ? "Folie" : "Folien"}${r.fragen ? `, dazu ${r.fragen === 1 ? "eine Frage" : `${r.fragen} Fragen`} zum Tippen` : ", ohne Fragen zum Tippen (im Vortragstext steht zu keiner Frage die Antwort)"}. Was danach geübt werden soll, kannst du mir hier schreiben.`);
    }),
  );
}

const gleich = (x: Wunsch, y: Wunsch) => (x.art === "test" && y.art === "test" ? x.thema === y.thema : x.art === "skill" && y.art === "skill" ? x.skillId === y.skillId : false);

function merkeWunsch(l: Lauf, w: Wunsch): boolean {
  if (l.d.wuensche.some((x) => gleich(x, w)) || l.d.wuensche.length >= MAX_WUENSCHE) return false;
  l.d.wuensche.push(w);
  l.geaendert = true;
  return true;
}

/**
 * Wörter, die Lehrkräfte sagen, die Themen der App aber anders nennen: nur für die Suche, angezeigt wird das Wort der Lehrkraft
 * (niko, 12.12.2026: „unless, past continuous“; die Fähigkeit heißt „Past Progressive“, „unless“ gehört zu den if-Sätzen).
 */
const ANDERS: [RegExp, string][] = [
  [/\bcontinuous\b/gi, "progressive"],
  [/^\s*unless\s*$/i, "conditional"],
];
const suchwort = (wort: string) => ANDERS.reduce((w, [re, neu]) => w.replace(re, neu), wort);

const wunschName = (w: Wunsch) => (w.art === "test" ? `„${w.thema}“ (Test)` : `„${skillName(w.skillId)}“`);

/**
 * „Was soll … heute besonders üben?“ auf Bikos Karte (niko, 12.12.2026, mitten in der Einheit: „unless, past continuous, present
 * perfect da tut sich vincent schwer … wo kann ich das in der software eingeben damit biko das weiß und übungen dafür sendet“).
 * Die Lehrkraft schreibt Stichwörter; ohne KI wird aus jedem:
 * 1. ein Thema des anstehenden Tests, wenn alle Wörter in seinem Namen stehen („unless“ → „Conditional and Unless“): dann
 *    kommen die Übungen des Test-Pakets dazu;
 * 2. sonst eine Fähigkeit, wenn die App sicher ist, welche gemeint ist (lib/lehrplan.ts `stoffVorschlag`);
 * 3. sonst bis zu drei Vorschläge zum Antippen (`waehleWunsch`); was die Lehrkraft wählt, merkt sich die App für dieselben Wörter;
 * 4. sonst nichts: dazu hat die App keine Aufgaben, und die Karte sagt das.
 * Die Wünsche kommen als Nächstes dran, vor dem Test-Fahrplan und vor der Regel des geführten Ablaufs; eine Übung, die gerade
 * läuft, macht das Kind zuerst fertig.
 */
export function wuensche(unitId: number, text: string, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () =>
    laufe(unitId, now, async (l, a) => {
      const worte = splitTopics(text.replace(/\s+/g, " ").slice(0, 400)).map((w) => w.trim()).filter(Boolean).slice(0, MAX_WUENSCHE);
      if (!worte.length) return;
      schreibe(unitId, "lehrer", `Du: „${worte.join(", ")}“ soll besonders geübt werden.`, now);
      nimmWuensche(l, a, worte);
    }),
  );
}

/** Die Stichwörter der Lehrkraft als Wünsche merken (die Regeln stehen an `wuensche`) und sagen, was daraus wird. */
function nimmWuensche(l: Lauf, a: Ablauf, worte: string[]) {
  const { unit, d } = l;
  const student = repo.getStudent(unit.student_id);
  if (!student || !worte.length) return;
  const themen = fahrplanDer(l)?.ampel.themen.map((t) => t.thema) ?? [];
  const vorschlaege = stoffVorschlag(worte.map(suchwort), unit.subject ?? "", student);
  const dran: string[] = [];
  d.wunschOhne = [];
  for (const [i, wort] of worte.entries()) {
    const tw = topicTokens(wort);
    const genau = themen.find((t) => t.toLowerCase() === wort.toLowerCase());
    const thema = genau ?? (tw.length ? themen.find((t) => { const tt = new Set(topicTokens(t)); return tw.every((x) => tt.has(x)); }) : undefined);
    const v = vorschlaege[i];
    const w: Wunsch | null = thema ? { art: "test", thema } : v?.best[0] ? { art: "skill", skillId: v.best[0] } : null;
    d.wunschOffen = d.wunschOffen.filter((o) => o.wort.toLowerCase() !== wort.toLowerCase());
    if (w) {
      merkeWunsch(l, w);
      dran.push(wunschName(w));
    } else if (v?.skills.length) d.wunschOffen.push({ wort, such: suchwort(wort), vorschlaege: v.skills.slice(0, 3).map((s) => s.id) });
    else d.wunschOhne.push(wort);
  }
  d.wunschOffen = d.wunschOffen.slice(-MAX_WUENSCHE);
  l.geaendert = true;
  // wann es drankommt: nicht mitten in eine Erklärung oder eine laufende Übung hinein
  const wann = a.stufe === "erklaeren" ? " Das kommt nach der Erklärung; mit „zu den Übungen“ gleich." : laufendeUebung(l, a)?.fertig === false ? " Zuerst wird die laufende Übung fertig; mit „weiter“ gleich." : "";
  const saetze = [
    dran.length ? `Mache ich: als Nächstes ${dran.join(", ")}.${wann}` : "",
    d.wunschOffen.length ? `Bei ${d.wunschOffen.map((o) => `„${o.wort}“`).join(", ")} bin ich nicht sicher, welches Thema du meinst: tippe es oben an.` : "",
    d.wunschOhne.length ? `Zu ${d.wunschOhne.map((o) => `„${o}“`).join(", ")} hat die App keine fertigen Aufgaben. Dafür hier auf „Neuen Stoff hochladen“ tippen und es dort hineinschreiben: daraus entstehen Erklärung und Übungen (KI), und ich nehme sie von selbst.` : "",
  ].filter(Boolean);
  sage(l, saetze.join(" "));
  // Biko wartete nur auf ein Thema: jetzt hat es eines
  if (d.wuensche.length && d.braucht && a.stufe === "start") frei(l);
}

/** Ein Vorschlag zu einem unsicheren Wunsch ist angetippt (`skillId`), oder „keines davon“ (null). */
export function waehleWunsch(unitId: number, wort: string, skillId: string | null, teacherId: number | null, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () =>
    laufe(unitId, now, async (l) => {
      const offen = l.d.wunschOffen.find((o) => o.wort === wort);
      if (!offen) return;
      l.d.wunschOffen = l.d.wunschOffen.filter((o) => o !== offen);
      l.geaendert = true;
      if (!skillId || !offen.vorschlaege.includes(skillId) || !repo.getSkill(skillId)) return;
      merkeZuordnung(l.unit.subject ?? "", offen.such ?? wort, [skillId], teacherId);
      if (merkeWunsch(l, { art: "skill", skillId })) sage(l, `Mache ich: „${skillName(skillId)}“ kommt als Nächstes dran.`);
      if (l.d.braucht && leseAblauf(unitId).stufe === "start") frei(l);
    }),
  );
}

// ---------- Biko meldet der Lehrkraft, wo es hängt ----------

const kurz = (s: string, n: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

function hinweis(l: Lauf, text: string) {
  schreibe(l.unit.id, "hinweis", text, l.now);
  l.geaendert = true;
}

/** Die Übung (im Kurztest: der Kurztest), an der das Kind arbeitet oder deren Ergebnis Biko noch nicht gemeldet hat. */
function laufendeUebung(l: Lauf, a: Pick<Ablauf, "stufe">): { assignmentId: number; titel: string; auswertung: Auswertung; fertig: boolean } | null {
  if (a.stufe === "kurztest") {
    const k = kurztestStand(l.unit.id);
    return k?.assignmentId && l.d.gesehen !== k.assignmentId ? { assignmentId: k.assignmentId, titel: "Kurztest", auswertung: k.auswertung, fertig: k.fertig } : null;
  }
  if (a.stufe !== "ueben") return null;
  const letzte = uebenStand(l.unit.id).letzte;
  return letzte && l.d.gesehen !== letzte.assignmentId ? { assignmentId: letzte.assignmentId, titel: letzte.titel, auswertung: letzte.auswertung, fertig: uebungStand(letzte.assignmentId, letzte.fertig).stand !== "laeuft" } : null;
}

/**
 * Was die Lehrkraft laufend erfährt, ohne zu fragen (niko, 12.12.2026: „was gut wäre ist wenn Biko mir laufend infos geben kann“):
 * - jede Aufgabe, die endgültig falsch ist, mit der Antwort des Kindes und der richtigen (höchstens MAX_MELDUNGEN auf einmal;
 *   im Heft kommen sie beim Prüfen alle zugleich);
 * - wenn am Tablet STILL_S lang nichts kommt: keine Antwort in der Übung, keine Antwort auf die Frage eines Erklärschritts, kein
 *   „Weiter“. Einmal je Stelle. Im Heft nicht: dort schreibt das Kind lange, ohne dass etwas ankommt.
 * Nur Zeilen im Protokoll der Lehrkraft (`hinweis`); am Tablet ändert sich dadurch nichts.
 */
function beobachte(l: Lauf, a: Ablauf) {
  const { d, unit } = l;
  const minuten = Math.round(STILL_S / 60);
  const u = laufendeUebung(l, a);
  if (u) {
    const versuche = repo.listAttemptsForAssignment(u.assignmentId);
    const neu = versuche.filter((v) => v.id > d.notiert && v.final && !v.correct && v.review !== "offen");
    if (neu.length) {
      const tasks = repo.listTasks(repo.getAssignment(u.assignmentId)?.worksheet_id ?? 0);
      for (const v of neu.slice(0, MAX_MELDUNGEN)) {
        const i = tasks.findIndex((t) => t.id === v.task_id);
        const t = tasks[i];
        if (!t) continue;
        // bei einer Auswahl reichen die gewählte und die richtige Antwort im Wortlaut, ohne alle Möglichkeiten und ohne Buchstaben
        const wahl = t.data.options?.length ? t.data.options : null;
        const frage = wahl ? [t.prompt.trim(), t.data.start?.trim() && !t.prompt.includes(t.data.start.trim()) ? t.data.start.trim() : ""].filter(Boolean).join(" ") : frageText(t);
        const gab = wahl && /^\d+$/.test(v.answer.trim()) && wahl[Number(v.answer)] !== undefined ? wahl[Number(v.answer)] : antwortAnzeige(t, v.answer);
        const soll = wahl && typeof t.answer.correct === "number" && wahl[t.answer.correct] !== undefined ? wahl[t.answer.correct] : antwortText(t);
        hinweis(l, `Aufgabe ${i + 1} von ${tasks.length} falsch: ${kurz(frage, 160)} Antwort: „${kurz(gab, 90) || "leer"}“${soll ? `, richtig: „${kurz(soll, 90)}“` : ""}.`);
      }
      if (neu.length > MAX_MELDUNGEN) hinweis(l, `Dazu ${neu.length - MAX_MELDUNGEN} weitere falsche Aufgaben in „${u.titel}“. Alle stehen im Ergebnis der Übung.`);
    }
    const hoechste = versuche.at(-1)?.id ?? 0;
    if (hoechste > d.notiert) {
      d.notiert = hoechste;
      l.geaendert = true;
    }
    if (!u.fertig && !getHeft(u.assignmentId)) {
      const zuweisung = repo.getAssignment(u.assignmentId);
      const zuletzt = versuche.at(-1)?.created_at ?? zuweisung?.delivered_at ?? zuweisung?.assigned_at ?? null;
      const stelle = `u${u.assignmentId}:${versuche.length}`;
      if (zuletzt && l.now - zeit(zuletzt) >= STILL_S * 1000 && d.still !== stelle) {
        d.still = stelle;
        hinweis(l, `Seit ${minuten} Minuten kommt keine Antwort: „${u.titel}“, ${u.auswertung.fertig} von ${u.auswertung.aufgaben} Aufgaben sind fertig.`);
      }
    }
    return;
  }
  const jetzt = d.pause ? null : aktuellerSchritt(l, a);
  if (jetzt && d.schritt?.seit && !d.braucht) {
    const stelle = `s${d.schritt.id}:${d.schritt.versuche.length}:${d.schritt.nochmal.length}`;
    if (l.now - Date.parse(d.schritt.seit) >= STILL_S * 1000 && d.still !== stelle) {
      d.still = stelle;
      const wo = `Schritt ${jetzt.i + 1} von ${jetzt.alle.length} („${jetzt.s.titel}“)`;
      hinweis(l, d.schritt.geloest ? `Seit ${minuten} Minuten steht ${wo} am Tablet, ohne dass es weitergeht.` : d.schritt.versuche.length ? `Seit ${minuten} Minuten kommt kein zweiter Versuch bei ${wo}.` : `Seit ${minuten} Minuten kommt keine Antwort auf die Frage von ${wo}.`);
    }
  }
}

// ---------- die Lehrkraft schreibt Biko ----------

const vorname = (unit: UnitView) => unit.student_name.split(" ")[0];

/** Wie die Einheit gerade steht, in zwei, drei Sätzen für die Lehrkraft („wie läuft es?“). */
function zwischenstand(l: Lauf, a: Ablauf): string {
  const { unit, d } = l;
  const name = vorname(unit);
  const teile: string[] = [];
  const jetzt = aktuellerSchritt(l, a);
  if (jetzt) {
    const st = d.schritt!;
    const frage = !fragt(jetzt.s) ? "" : st.geloest ? ", die Frage ist beantwortet" : st.versuche.length ? ", der erste Versuch war noch nicht richtig" : ", die Frage ist noch offen";
    teile.push(`${name} ist bei Schritt ${jetzt.i + 1} von ${jetzt.alle.length} der Erklärung („${jetzt.s.titel}“)${frage}.`);
  }
  const k = kurztestStand(unit.id);
  if (k?.assignmentId) teile.push(k.auswertung.fertig ? `Kurztest: ${k.auswertung.richtig} von ${k.auswertung.fertig} richtig${k.fertig ? "" : ", er läuft noch"}.` : "Der Kurztest läuft, es ist noch keine Aufgabe fertig.");
  const u = uebenStand(unit.id);
  if (u.einzeln.length) {
    const g = u.gesamt;
    const fehler = g.themen.filter((t) => t.falsch > 0).slice(0, 3).map((t) => `„${t.name}“ (${t.falsch})`);
    teile.push(`Übungen: ${u.einzeln.length} geschickt, ${g.richtig} von ${g.fertig} fertigen Aufgaben richtig${fehler.length ? `, Fehler bei ${fehler.join(", ")}` : g.fertig ? ", bisher kein Fehler" : ""}.`);
    const lauf = a.stufe === "ueben" ? laufendeUebung(l, a) : null;
    if (lauf && !lauf.fertig) teile.push(`Gerade läuft „${lauf.titel}“: ${lauf.auswertung.fertig} von ${lauf.auswertung.aufgaben} Aufgaben fertig.`);
  }
  if (d.spielt) teile.push(`${name} spielt gerade die Lernspiele zum Stoff.`);
  if (d.entsteht) teile.push(`Zu „${d.entsteht}“ entstehen gerade neue Aufgaben.`);
  if (d.braucht) teile.push(`Ich warte auf dich: ${d.braucht}`);
  if (d.wuensche.length) teile.push(`Auf deinen Wunsch kommt als Nächstes: ${d.wuensche.map(wunschName).join(", ")}.`);
  if (!teile.length) teile.push(a.stufe === "stoff" ? "Ich warte auf den Stoff von heute, am Tablet ist noch nichts passiert." : "Bisher ist am Tablet noch nichts passiert.");
  teile.push(d.endeUm ? `Ich arbeite bis ${uhr(d.endeUm)}, das sind noch ${Math.max(0, Math.round((Date.parse(d.endeUm) - l.now) / 60_000))} Minuten.` : "Ein festes Ende habe ich nicht: ich höre auf, wenn alles geübt ist.");
  return teile.join(" ");
}

const STUFE_WORT: Record<Ablauf["stufe"], string> = { start: "Start", stoff: "Stoff hochladen", erklaeren: "Erklären", kurztest: "Kurztest", ueben: "Üben", schluss: "Abschluss" };

/** Der Stand der Einheit für die KI, die die Nachricht der Lehrkraft liest: der Zwischenstand, die offene Frage, der Test, das Protokoll. */
function lage(l: Lauf, a: Ablauf): string {
  const { unit, d } = l;
  const jetzt = aktuellerSchritt(l, a);
  const f = fahrplanDer(l);
  const zeilen = [
    `Jetzt ist es ${uhr(new Date(l.now).toISOString())} Uhr. ${d.endeUm ? `Geplantes Ende: ${uhr(d.endeUm)} Uhr.` : "Kein festes Ende."}`,
    `Stufe des Ablaufs: ${STUFE_WORT[a.stufe]}.`,
    zwischenstand(l, a),
    jetzt && fragt(jetzt.s) ? `Frage am Tablet: „${kurz(jetzt.s.lehrer_fragt, 300)}“. Erwartete Antwort: „${kurz(jetzt.s.erwartete_antwort, 300)}“.${d.schritt!.versuche.length ? ` Antworten des Kindes: ${d.schritt!.versuche.map((v, i) => `${i + 1}. „${kurz(v.antwort, 200)}“ (${v.urteil})`).join(" ")}` : ""}` : "",
    f ? `${f.pruefung.kind || "Test"} ${f.pruefung.subject} ${f.tage.text}. Stand der Test-Themen: ${f.ampel.themen.map((t) => `${t.thema} (${t.farbe})`).join(", ") || "keine"}.` : "Es steht kein Test an, zu dem ein Test-Paket übernommen ist.",
    (() => {
      const arbeit = arbeitDer(l);
      return arbeitFuerLage(arbeit, Boolean(arbeit && d.arbeit === arbeit.worksheetId && stoffpaketDerEinheit(unit.id)));
    })(),
    "Protokoll, das Neueste zuletzt:",
    ...protokoll(unit.id, 16)
      .reverse()
      .map((e) => `${uhr(e.at)} ${e.art === "kind" ? "Kind" : e.art === "lehrer" ? "Lehrkraft" : e.art === "hinweis" ? "Hinweis" : "Biko"}: ${kurz(e.text, 320)}`),
  ];
  return zeilen.filter(Boolean).join("\n");
}

/** Was Biko antwortet, wenn es aus der Nachricht nichts machen kann. */
export const KANN =
  "Das kann ich so nicht. Schreib mir zum Beispiel ein Thema zum Üben („present perfect“), „Fehler aus der Schularbeit“, „weiter“, „noch einmal erklären“, „zu den Übungen“, „Lernspiele“, „bis 12:30“, „wie läuft es?“ oder „stopp“.";

/**
 * Die Lehrkraft schreibt Biko in der Karte (niko, 12.12.2026: „… und ich mit ihm auch schreiben kann damit er weiß was zu tun
 * ist“). Die Nachricht steht im Protokoll; daraus wird einer der festen Aufträge (lib/biko-unterricht-ki.ts `AUFTRAEGE`), mit KI
 * gelesen (`versteheNachricht`) und ohne KI nach Stichwörtern (`auftragOhneKi`), oder eine Antwort auf ihre Frage aus dem Stand der
 * Einheit. Biko bestätigt jeden Auftrag selbst im Protokoll, mit dem, was wirklich geschehen ist. Am Tablet erscheint davon nur die
 * Folge (der nächste Schritt, die nächste Übung), nie die Nachricht oder Bikos Antwort.
 */
export function schreibBiko(unitId: number, text: string, teacherId: number | null, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () =>
    laufe(unitId, now, async (l, a) => {
      const roh = text.replace(/\s+/g, " ").trim().slice(0, 400);
      if (!roh) return;
      schreibe(unitId, "lehrer", `Du: ${roh}`, now);
      l.geaendert = true;
      const r = rahmen(l.unit);
      const themen = fahrplanDer(l)?.ampel.themen.map((t) => t.thema) ?? [];
      const mitKi = r && aiEnabled("biko_auftrag") ? await versteheNachricht(r, roh, lage(l, a), themen) : null;
      const v = mitKi ?? auftragOhneKi(roh, { uhr: uhr(new Date(now).toISOString()), ende: l.d.endeUm ? uhr(l.d.endeUm) : null });
      if (!v.auftraege.length) {
        sage(l, v.antwort.replaceAll("[Name]", vorname(l.unit)) || KANN);
        return;
      }
      for (const b of v.auftraege) {
        await fuehreAus(l, b);
        if (l.aus) return;
      }
    }),
  );
}

/** Die Uhrzeit „HH:MM“ von heute (Wiener Zeit) als Zeitpunkt; null, wenn sie nicht zu lesen ist. */
function heuteUm(uhrzeit: string, now: number): number | null {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(uhrzeit.trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  const jetzt = uhr(new Date(now).toISOString());
  const diff = Number(m[1]) * 60 + Number(m[2]) - (Number(jetzt.slice(0, 2)) * 60 + Number(jetzt.slice(3, 5)));
  return Math.floor(now / 60_000) * 60_000 + diff * 60_000;
}

/** Der Kurztest bleibt, wie er ist (was beantwortet ist, zählt), und es geht zu den Übungen. */
function beendeKurztest(l: Lauf) {
  const k = kurztestStand(l.unit.id);
  if (k?.assignmentId) l.d.gesehen = k.assignmentId;
  kurztestFertig(l.unit.id);
  setzeStufe(l.unit.id, "ueben");
  l.geaendert = true;
}

// ---------- die eingelesene Schularbeit (lib/biko-arbeit.ts) ----------

/** Die Teile des Stoffs aus den Fehlern: wie „Präsentation und Übungen erstellen“ im geführten Ablauf (components/einheit/Gefuehrt.tsx). */
const ARBEIT_TEILE: Teil[] = ["praesentation", "uebung", "lernzettel"];

/** Die neueste eingelesene Arbeit mit offenen Fehlern im Fach der Einheit. */
const arbeitDer = (l: Lauf) => eingeleseneArbeit(l.unit.student_id, l.unit.subject ?? "", new Date(l.now));

/** Am Start und solange Biko auf den Stoff wartet: eine heute eingelesene Arbeit, die Biko in dieser Einheit noch nicht genommen hat. */
function nimmArbeitVonHeute(l: Lauf): boolean {
  const arbeit = arbeitDer(l);
  if (!arbeit || !heuteEingelesen(arbeit, new Date(l.now)) || l.d.arbeit === arbeit.worksheetId) return false;
  return nimmArbeit(l, arbeit, true);
}

/**
 * Die Fehler einer eingelesenen Arbeit werden der Stoff dieser Einheit: „Stoff vorbereiten“ mit den Fehlern als Anweisung
 * (Erklärung und Übungsblatt dazu), danach erklärt und übt Biko wie mit jedem Stoff (`imStoff`). Geht das nicht (KI aus, Budget,
 * schon Stoff in der Einheit), kommen die Fähigkeiten der Fehler als Wünsche dran: Übungen ohne Erklärung. Gibt false zurück, wenn
 * Biko damit nichts anfangen konnte (dann steht der Grund im Protokoll, wenn `selbst` false ist).
 */
function nimmArbeit(l: Lauf, arbeit: EingeleseneArbeit, selbst: boolean): boolean {
  const { unit, d } = l;
  const was = nennung(arbeit);
  const n = arbeit.fehler.length;
  const fehler = n === 1 ? "das Fehlerthema" : `die ${n} Fehlerthemen`;
  const anfang = selbst ? `Heute ist ${was} eingelesen worden. Ich nehme ${fehler} daraus als Stoff` : `Mache ich: ich nehme ${fehler} aus ${nennung(arbeit, "dat")}`;
  d.arbeit = arbeit.worksheetId;
  l.geaendert = true;
  let warum = "";
  if (!stoffpaketDerEinheit(unit.id)) {
    const geht = stoffpaketMoeglich({ studentId: unit.student_id, dateien: 0 });
    if (geht.ok) {
      const w = waehleWeg(unit.id, "neu");
      if ("ok" in w) {
        const s = starteStoffpaket({ studentId: unit.student_id, teacherId: unit.teacher_id, unitId: unit.id, fach: unit.subject || arbeit.fach, anweisung: anweisungAus(arbeit), materialIds: [], teile: ARBEIT_TEILE, keinName: true });
        if ("id" in s) {
          d.pause = null;
          d.spielt = false;
          d.schritt = null;
          frei(l);
          sage(l, `${anfang}: daraus entstehen gerade eine Erklärung und Übungen genau zu diesen Fehlern. Das dauert ein paar Minuten, dann erkläre ich und übe.`);
          return true;
        }
        warum = s.fehler;
      } else warum = w.fehler;
    } else warum = geht.grund;
  } else warum = "In dieser Einheit ist schon Stoff vorbereitet.";
  // ohne Erklärung: Übungen zu den Fähigkeiten der Fehler
  const ids = faehigkeitenDer(arbeit);
  const neu = ids.filter((id) => merkeWunsch(l, { art: "skill", skillId: id }));
  if (neu.length || ids.some((id) => d.wuensche.some((w) => w.art === "skill" && w.skillId === id))) {
    const a = leseAblauf(unit.id);
    if (a.stufe === "start" || a.stufe === "stoff") zumUeben(unit.id);
    frei(l);
    sage(l, `${anfang}. ${warum} Deshalb gibt es keine eigene Erklärung, aber als Nächstes Übungen zu ${ids.map((id) => `„${skillName(id)}“`).join(", ")}.`);
    return true;
  }
  if (!selbst) sage(l, `Aus ${nennung(arbeit, "dat")} kann ich gerade nichts machen: ${warum} Zu den Fehlern hat die App auch keine passenden fertigen Aufgaben. Schreib mir ein Thema zum Üben.`);
  else d.arbeit = null;
  return false;
}

/** „Fehler aus der Schularbeit üben“ auf Bikos Karte (ohne KI, um die Nachricht zu lesen). */
export function nimmArbeitJetzt(unitId: number, now = Date.now()): Promise<void> {
  return nacheinander(unitId, () =>
    laufe(unitId, now, async (l) => {
      schreibe(unitId, "lehrer", "Du: Fehler aus der Schularbeit üben", now);
      l.geaendert = true;
      await fuehreAus(l, { art: "arbeit", themen: [], uhrzeit: "" });
    }),
  );
}

/** Ein Auftrag der Lehrkraft: dieselben Handlungen wie ihre Knöpfe und die des Kindes, mit einer Zeile, was geschehen ist. */
async function fuehreAus(l: Lauf, b: Auftrag): Promise<void> {
  const { unit, d } = l;
  const a = leseAblauf(unit.id);
  const jetzt = aktuellerSchritt(l, a);
  switch (b.art) {
    case "ueben": {
      const worte = b.themen.map((t) => t.trim()).filter(Boolean).slice(0, MAX_WUENSCHE);
      if (!worte.length) {
        sage(l, "Wozu soll ich Übungen schicken? Schreib mir das Thema, zum Beispiel „present perfect“.");
        return;
      }
      nimmWuensche(l, a, worte);
      // Biko wartete auf den Stoff: mit einem Thema zum Üben geht es ohne ihn weiter
      if (d.wuensche.length && a.stufe === "stoff" && !stoffpaketDerEinheit(unit.id) && "ok" in zumUeben(unit.id)) frei(l);
      return;
    }
    case "weiter": {
      if (d.pause) {
        d.pause = null;
        l.geaendert = true;
        sage(l, "Mache ich: weiter.");
        return;
      }
      if (jetzt) {
        const next = jetzt.alle[jetzt.i + 1];
        const offen = fragt(jetzt.s) && !d.schritt!.geloest;
        if (next) {
          setzeSchritt(unit.id, next.id);
          sage(l, `Mache ich: Schritt ${jetzt.i + 1} ${offen ? "bleibt ohne Antwort" : "ist fertig"}, weiter mit Schritt ${jetzt.i + 2}.`);
        } else {
          d.schritt = null;
          setzeStufe(unit.id, "ueben");
          sage(l, "Mache ich: die Erklärung ist damit fertig, jetzt kommen die Übungen.");
        }
        l.geaendert = true;
        return;
      }
      if (a.stufe === "kurztest") {
        beendeKurztest(l);
        sage(l, "Mache ich: der Kurztest bleibt, wie er ist, jetzt kommen die Übungen.");
        return;
      }
      const lauf = laufendeUebung(l, a);
      if (lauf) {
        d.gesehen = lauf.assignmentId;
        d.spielt = false;
        l.geaendert = true;
        sage(l, lauf.fertig ? "Mache ich: weiter mit der nächsten Übung." : `Mache ich: „${lauf.titel}“ bleibt liegen (${lauf.auswertung.fertig} von ${lauf.auswertung.aufgaben} Aufgaben fertig), ich schicke die nächste Übung.`);
        return;
      }
      if (d.spielt) {
        d.spielt = false;
        l.geaendert = true;
        sage(l, "Mache ich: ich suche die nächste Übung.");
        return;
      }
      sage(l, "Gerade steht nichts am Tablet, das ich überspringen kann.");
      return;
    }
    case "zu_den_uebungen": {
      if (a.stufe === "ueben") sage(l, "Wir sind schon bei den Übungen.");
      else if (a.stufe === "erklaeren") {
        d.schritt = null;
        l.geaendert = true;
        setzeStufe(unit.id, "ueben");
        sage(l, "Mache ich: die Erklärung lasse ich, jetzt kommen die Übungen.");
      } else if (a.stufe === "kurztest") {
        beendeKurztest(l);
        sage(l, "Mache ich: der Kurztest bleibt, wie er ist, jetzt kommen die Übungen.");
      } else if ("ok" in zumUeben(unit.id) && leseAblauf(unit.id).stufe === "ueben") {
        frei(l);
        sage(l, "Mache ich: jetzt kommen die Übungen.");
      } else sage(l, "Zu den Übungen komme ich von hier noch nicht. Schreib mir ein Thema, zu dem ich Übungen schicken soll.");
      return;
    }
    case "nochmal_erklaeren": {
      if (!jetzt) sage(l, "Gerade steht kein Erklärschritt am Tablet, den ich noch einmal erklären kann.");
      else if (d.schritt!.nochmal.length >= MAX_NOCHMAL) sage(l, `Schritt ${jetzt.i + 1} steht schon ${MAX_NOCHMAL} Mal anders erklärt am Tablet. Hier hilft es mehr, wenn du es kurz selbst zeigst.`);
      else await erklaereNochmal(l, jetzt);
      return;
    }
    case "spiele": {
      if (a.stufe === "erklaeren") {
        d.schritt = null;
        setzeStufe(unit.id, "ueben");
      } else if (a.stufe === "kurztest") beendeKurztest(l);
      else if (a.stufe !== "ueben") zumUeben(unit.id);
      const dann = leseAblauf(unit.id);
      if (dann.stufe !== "ueben") {
        sage(l, "Die Lernspiele kann ich von hier noch nicht zeigen. Schreib mir zuerst ein Thema zum Üben oder lade den Stoff hoch.");
        return;
      }
      const lauf = laufendeUebung(l, dann);
      if (lauf) d.gesehen = lauf.assignmentId;
      d.pause = null;
      d.spielt = true;
      l.geaendert = true;
      frei(l);
      showOnTablet(unit, { kind: "spiele" });
      sage(l, `Mache ich: am Tablet sind jetzt die Lernspiele zum Stoff${lauf && !lauf.fertig ? `, „${lauf.titel}“ bleibt liegen` : ""}. Mit „weiter“ oder einem Thema schicke ich wieder Übungen.`);
      return;
    }
    case "neuer_stoff": {
      if (stoffpaketDerEinheit(unit.id)) {
        sage(l, "In dieser Einheit ist schon Stoff vorbereitet, einen zweiten nehme ich in derselben Einheit nicht. Schreib mir stattdessen, was geübt werden soll.");
        return;
      }
      const w = waehleWeg(unit.id, "neu");
      if ("fehler" in w) {
        sage(l, `Das geht gerade nicht: ${w.fehler}`);
        return;
      }
      d.pause = null;
      d.spielt = false;
      l.geaendert = true;
      sage(l, "Mache ich: der Ablauf steht jetzt bei „Stoff“. Lade unter dieser Karte Fotos hoch oder schreib dort hinein, was zu lernen ist. Ich nehme den Stoff, sobald er fertig ist.");
      return;
    }
    case "ende": {
      const um = heuteUm(b.uhrzeit, l.now);
      const min = um === null ? null : (um - l.now) / 60_000;
      if (um === null || min === null) sage(l, "Bis wann soll ich arbeiten? Schreib mir eine Uhrzeit, zum Beispiel „bis 12:30“.");
      else if (min <= 0) sage(l, `${b.uhrzeit} ist schon vorbei. Schreib mir eine spätere Uhrzeit, oder „stopp“, wenn ich gleich aufhören soll.`);
      else if (min > MAX_LAENGER_MINUTEN) sage(l, `Bis ${b.uhrzeit} sind es mehr als ${MAX_LAENGER_MINUTEN / 60} Stunden, so lange arbeite ich nicht am Stück. Schreib mir eine frühere Uhrzeit.`);
      else {
        d.endeUm = new Date(um).toISOString();
        l.geaendert = true;
        sage(l, `Mache ich: ich arbeite bis ${uhr(d.endeUm)} und höre dann auf. Die Einheit beendest du selbst.`);
      }
      return;
    }
    case "stopp": {
      speichere(unit.id, false, { ...d, pause: null, warten: null, braucht: null, aufgehoert: null, spielt: false, entsteht: null }, l.anSeit);
      l.aus = true;
      schreibe(unit.id, "biko", "Ich höre auf. Du führst wieder selbst, die Einheit läuft weiter.", l.now);
      melde(getUnit(unit.id) ?? unit);
      return;
    }
    case "hausuebung":
      sage(l, "Die Hausübung entsteht beim Abschluss aus den Ergebnissen von heute: nach „Einheit beenden“ steht sie dort zum Ansehen und Freigeben. Während der Einheit schicke ich nur Übungen.");
      return;
    case "stand":
      sage(l, zwischenstand(l, a));
      return;
    case "arbeit": {
      const arbeit = arbeitDer(l);
      const name = vorname(unit);
      if (!arbeit) {
        sage(l, `Ich finde keine eingelesene Schularbeit von ${name}${unit.subject ? ` in ${unit.subject}` : ""} mit offenen Fehlern. So geht es: im Profil von ${name} unter Prüfungen › „Gelöstes Blatt einlesen“ die Fotos der korrigierten Arbeit wählen, die Vorschau prüfen und „Ins Profil übernehmen“ tippen. Danach nehme ich die Fehler von selbst.`);
        return;
      }
      if (d.arbeit === arbeit.worksheetId && stoffpaketDerEinheit(unit.id)) {
        sage(l, `Die Fehler aus ${nennung(arbeit, "dat")} sind schon der Stoff dieser Einheit.`);
        return;
      }
      nimmArbeit(l, arbeit, false);
      return;
    }
  }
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
  | { art: "uebung"; assignmentId: number; titel: string };

/** Bikos Bildschirm für das Tablet dieser Einheit; null, wenn Biko aus ist (dann zeigt das Tablet, was es immer zeigt). */
export function tabletSicht(unitId: number): TabletSicht | null {
  const z = lese(unitId);
  if (!z.an) return null;
  const d = z.daten;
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
  /** Biko hat von selbst aufgehört (und ist seither aus): der Grund */
  aufgehoert: string | null;
  /** was auf Wunsch der Lehrkraft als Nächstes drankommt, in Worten */
  wuensche: string[];
  /** unsichere Wünsche mit den Vorschlägen zum Antippen */
  wunschOffen: { wort: string; vorschlaege: { id: string; name: string }[] }[];
  /** Wünsche ohne Aufgaben in der App */
  wunschOhne: string[];
  /**
   * Für die Figur (components/biko/BikoFigur.tsx): „denkt“, solange Biko auf die KI wartet (der Stoff wird vorbereitet, neue
   * Aufgaben entstehen, ein Heft wird gelesen), sonst „hoert-zu“ (Biko wartet auf das Kind oder auf die Lehrkraft).
   */
  lage: "hoert-zu" | "denkt";
  /** Bikos neueste eigene Meldung im Protokoll: kommt eine neue, „spricht“ die Figur ein paar Sekunden */
  sagt: Eintrag | null;
  /**
   * Der Schritt der Erklärung, der gerade am Tablet steht, für die Lehrkraft zum Mitlesen: mit Folie, Frage und der erwarteten
   * Antwort (niko, 12.12.2026: „wo sehe ich die präsentation? warum sehe ich das nicht“; der Spiegel des Tablets zeigt keine Folien).
   */
  erklaert: { nr: number; von: number; titel: string; frage: string; erwartet: string; folie: { praesId: number; folie: number } | null; praesId: number | null } | null;
  /** „Neuen Stoff hochladen“ ist möglich: in dieser Einheit ist noch kein Stoff vorbereitet, und der Ablauf steht nicht schon dort */
  stoffMoeglich: boolean;
  /** der Text von heute, bei dem Biko gerade wartet (lib/biko-schreiben.ts): wie weit er ist, für die Lehrkraft */
  schreiben: (SchreibLage & { zeile: string }) | null;
  /** Hinweise zum Heft, die Biko vorschlägt und die auf die Lehrkraft warten (lib/biko-heft-tipps.ts) */
  tipps: HeftTipp[];
  /** die neueste eingelesene Schularbeit mit offenen Fehlern (lib/biko-arbeit.ts), für den Knopf „Fehler daraus üben“ */
  arbeit: { nennung: string; fehler: number; genommen: boolean } | null;
};

export function lehrerSicht(unit: UnitView): LehrerSicht {
  const z = lese(unit.id);
  const d = z.daten;
  const a = leseAblauf(unit.id);
  const name = unit.student_name.split(" ")[0];
  let status = "";
  let erklaert: LehrerSicht["erklaert"] = null;
  if (z.an && a.stufe === "erklaeren" && d.schritt && !d.braucht) {
    const paket = erklaerPaket(unit.id);
    const alle = paket ? erklaerSchritte(paket) : [];
    const i = alle.findIndex((s) => s.id === d.schritt!.id);
    const s = alle[i];
    if (paket && s) erklaert = { nr: i + 1, von: alle.length, titel: s.titel, frage: s.lehrer_fragt.trim(), erwartet: s.erwartete_antwort.trim(), folie: paket.praesentation_id && s.folie ? { praesId: paket.praesentation_id, folie: s.folie } : null, praesId: paket.praesentation_id ?? null };
  }
  const sl = z.an && d.schreiben ? schreibLage(unit) : null;
  const schreiben = sl && sl.textId === d.schreiben?.textId ? { ...sl, zeile: schreibZeile(sl) } : null;
  if (z.an) {
    if (d.braucht) status = "Biko wartet auf dich.";
    else if (schreiben?.stand === "schreibt") status = `${name} schreibt: ${schreiben.nennung}. Biko schickt nichts darüber.`;
    else if (schreiben?.stand === "wird_korrigiert") status = "Die Korrektur läuft. Danach schickt Biko die Übung zu den Fehlern.";
    else if (schreiben?.stand === "korrigiert") status = `Die Korrektur ist fertig. Zeig sie ${name}, dann schickt Biko die Übung zu den Fehlern.`;
    else if (d.pause) status = `Biko bespricht das Ergebnis mit ${name}.`;
    else if (a.stufe === "erklaeren" && d.schritt) {
      const paket = erklaerPaket(unit.id);
      const alle = paket ? erklaerSchritte(paket) : [];
      const i = alle.findIndex((s) => s.id === d.schritt!.id);
      status = `Biko erklärt Schritt ${i + 1} von ${alle.length}${d.schritt.versuche.length && !d.schritt.geloest ? ` und wartet auf den zweiten Versuch von ${name}` : !d.schritt.geloest ? ` und wartet auf die Antwort von ${name}` : ""}.`;
    } else if (a.stufe === "kurztest") status = `${name} schreibt den Kurztest.`;
    else if (a.stufe === "ueben" && d.entsteht) status = `Biko lässt neue Aufgaben zu „${d.entsteht}“ erstellen.`;
    else if (a.stufe === "ueben") status = d.spielt ? `${name} spielt die Lernspiele zum Stoff.` : `${name} übt. Biko meldet sich, wenn die Übung fertig ist.`;
    else if (a.stufe === "stoff") status = d.warten ? "Der Stoff wird vorbereitet. Biko beginnt, sobald er fertig ist." : "Biko wartet auf den Stoff.";
    else status = "Biko arbeitet.";
  }
  const eintraege = protokoll(unit.id);
  const heft = z.an && a.stufe === "ueben" ? heftDerEinheit(unit.id) : null;
  const denkt = z.an && !d.braucht && Boolean(d.entsteht || (a.stufe === "stoff" && d.warten) || heft?.status === "pruefen");
  return {
    an: z.an,
    lage: denkt ? "denkt" : "hoert-zu",
    sagt: z.an ? (eintraege.find((e) => e.art === "biko" || e.art === "braucht" || e.art === "hinweis") ?? null) : null,
    moeglich: bikoMoeglich(unit),
    status, braucht: z.an ? d.braucht : null, protokoll: eintraege, kostenEur: kostenDerEinheitUsd(unit.id) / budget().usdPerEur, endeUm: z.an ? d.endeUm : null, aufgehoert: z.an ? null : d.aufgehoert,
    wuensche: z.an ? d.wuensche.map(wunschName) : [],
    wunschOffen: z.an ? d.wunschOffen.map((o) => ({ wort: o.wort, vorschlaege: o.vorschlaege.map((id) => ({ id, name: skillName(id) })) })) : [],
    wunschOhne: z.an ? d.wunschOhne : [],
    erklaert,
    stoffMoeglich: z.an && a.stufe !== "stoff" && !stoffpaketDerEinheit(unit.id),
    schreiben,
    tipps: z.an ? offeneTipps(unit.id) : [],
    arbeit: z.an ? arbeitSicht(unit, d) : null,
  };
}

function arbeitSicht(unit: UnitView, d: Daten): LehrerSicht["arbeit"] {
  const a = eingeleseneArbeit(unit.student_id, unit.subject ?? "");
  return a ? { nennung: nennung(a), fehler: a.fehler.length, genommen: d.arbeit === a.worksheetId } : null;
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
