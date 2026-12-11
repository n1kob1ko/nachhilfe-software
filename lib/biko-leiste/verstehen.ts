/**
 * Biko-Leiste (Chrome-Erweiterung, niko 2026-12-11): versteht die festen Sätze ohne KI.
 *
 * „trag für Max Montag 16 Uhr Mathe ein“ wird zu einem Werkzeug mit Angaben (`termin_anlegen`, Schüler, Tag, Uhrzeit).
 * Hier wird nur gelesen: kein Zugriff auf die Datenbank, keine Rechte. Was fehlt oder mehrdeutig ist, fragt
 * `werkzeuge.ts` nach. Alles Rechnen mit Tagen läuft über `lib/planung/zeit.ts` (Europe/Vienna, Montag = 1).
 *
 * Bewusst eng: lieber „das kann ich noch nicht“ als ein falsch verstandener Auftrag. Was hier nicht passt, geht
 * später an Claude (docs/biko-leiste.md).
 */
import { istDatum, tagAddieren, wochenstartVon, wochentagVon } from "../planung/zeit";

export type Person = { id: number; name: string };
export type Kontext = {
  /** heute in Wien, YYYY-MM-DD */
  heute: string;
  schueler: Person[];
  lehrer: Person[];
};

export type WerkzeugName =
  | "termine_zeigen"
  | "termin_anlegen"
  | "termin_verschieben"
  | "termin_loeschen"
  | "schueler_suchen"
  | "abrechnung_zeigen"
  | "seite_oeffnen"
  | "hilfe";

export type Args = {
  schueler_id?: number;
  /** mehrere Schüler passen auf den Namen: Biko fragt nach */
  schueler_wahl?: number[];
  /** freier Suchtext, wenn kein bekannter Name vorkam */
  suche?: string;
  lehrer_id?: number;
  /** YYYY-MM-DD */
  datum?: string;
  /** Montag der gemeinten Woche, wenn eine ganze Woche gemeint ist */
  woche?: string;
  /** Minuten ab Mitternacht */
  uhrzeit?: number;
  /** Minuten */
  dauer?: number;
  /** Ziel beim Verschieben */
  nach_datum?: string;
  nach_uhrzeit?: number;
  /** YYYY-MM */
  monat?: string;
  fach?: string;
  seite?: string;
  termin_id?: number;
  /** es fiel das Wort „Rechnung“: Biko sagt dazu, dass es keine Beträge gibt */
  rechnung?: boolean;
};

export type Verstanden = { werkzeug: WerkzeugName; args: Args } | { werkzeug: null; abbruch?: boolean };

/** Was Biko zuletzt gefragt hat; die Leiste schickt es mit der Antwort zurück. */
export type Offen = { werkzeug: WerkzeugName; args: Args };

/** „Schüler“ → „schuler“, „Straße“ → „strasse“: alle Muster unten sind in dieser Schreibweise. */
export const schlicht = (s: string) =>
  s
    .toLowerCase()
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss");

const woerterVon = (s: string) => schlicht(s).split(/[^a-z0-9]+/).filter(Boolean);

// ---------- Personen ----------

/**
 * Wer ist gemeint? Der ganze Name schlägt den Vornamen, der Vorname den Nachnamen. Mehrere gleich gute Treffer
 * kommen alle zurück („Max“ bei Max Huber und Max Wagner), dann fragt Biko nach.
 */
export function findePersonen(text: string, personen: Person[]): number[] {
  const woerter = woerterVon(text);
  const hat = (w: string) => woerter.includes(w) || woerter.includes(`${w}s`);
  let beste = 0;
  let treffer: number[] = [];
  for (const p of personen) {
    const teile = woerterVon(p.name);
    if (!teile.length) continue;
    let punkte = 0;
    if (teile.length > 1 && teile.every(hat)) punkte = 3;
    else if (hat(teile[0]) && teile[0].length > 1) punkte = 2;
    else if (teile.length > 1 && teile.slice(1).some((t) => t.length > 2 && hat(t))) punkte = 1;
    if (!punkte) continue;
    if (punkte > beste) {
      beste = punkte;
      treffer = [p.id];
    } else if (punkte === beste) treffer.push(p.id);
  }
  return treffer;
}

// ---------- Tage ----------

const TAG_WORT: Record<string, number> = {
  montag: 1,
  mo: 1,
  dienstag: 2,
  di: 2,
  mittwoch: 3,
  mi: 3,
  donnerstag: 4,
  do: 4,
  freitag: 5,
  fr: 5,
  samstag: 6,
  sa: 6,
  sonntag: 7,
};
const MONAT_WORT: Record<string, number> = {
  janner: 1,
  januar: 1,
  jan: 1,
  februar: 2,
  feber: 2,
  feb: 2,
  marz: 3,
  april: 4,
  apr: 4,
  mai: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  november: 11,
  nov: 11,
  dezember: 12,
  dez: 12,
};
const MONATE = Object.keys(MONAT_WORT).join("|");

const pad = (n: number) => String(n).padStart(2, "0");

/** Ein Datum ohne Jahr meint das nächste: am 20.12. ist „5.1.“ der Jänner danach. */
function datumAus(tag: number, monat: number, jahr: number | null, heute: string): string | null {
  const j = jahr ?? Number(heute.slice(0, 4));
  const d = `${j}-${pad(monat)}-${pad(tag)}`;
  if (!istDatum(d)) return null;
  if (jahr === null && d < heute) {
    const naechstes = `${j + 1}-${pad(monat)}-${pad(tag)}`;
    return istDatum(naechstes) ? naechstes : null;
  }
  return d;
}

type Fund<T> = { pos: number; ende: number; wert: T };

/** Alle Tage im Satz, in der Reihenfolge, in der sie dastehen. `t` ist schon `schlicht`. */
function findeTage(t: string, heute: string): Fund<string>[] {
  const funde: Fund<string>[] = [];
  const belegt = (pos: number) => funde.some((f) => pos >= f.pos && pos < f.ende);
  const naechsteWoche = /\b(nachste[nr]?|kommende[nr]?)\s+woche\b/.test(t);
  const uebernaechste = /\bubernachste[nr]?\s+woche\b/.test(t);

  // 15.12. · 15.12.2026 · 15.12.26
  for (const m of t.matchAll(/\b(\d{1,2})\.\s?(\d{1,2})\.(?:\s?(\d{4}|\d{2})\b)?/g)) {
    const jahr = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : null;
    const d = datumAus(Number(m[1]), Number(m[2]), jahr, heute);
    if (d) funde.push({ pos: m.index, ende: m.index + m[0].length, wert: d });
  }
  // 15. Dezember (2026)
  for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2})\\.?\\s+(${MONATE})\\b(?:\\s+(\\d{4}))?`, "g"))) {
    if (belegt(m.index)) continue;
    const d = datumAus(Number(m[1]), MONAT_WORT[m[2]], m[3] ? Number(m[3]) : null, heute);
    if (d) funde.push({ pos: m.index, ende: m.index + m[0].length, wert: d });
  }
  for (const m of t.matchAll(/\b(heute|ubermorgen|morgen)\b/g)) {
    const plus = m[1] === "heute" ? 0 : m[1] === "morgen" ? 1 : 2;
    funde.push({ pos: m.index, ende: m.index + m[0].length, wert: tagAddieren(heute, plus) });
  }
  for (const m of t.matchAll(/\b(?:(nachste[nr]?|kommende[nr]?)\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mo|di|mi|do|fr|sa)s?\b/g)) {
    if (belegt(m.index)) continue;
    const ziel = TAG_WORT[m[2]];
    let d: string;
    if (naechsteWoche || uebernaechste) d = tagAddieren(wochenstartVon(heute), (uebernaechste ? 14 : 7) + ziel - 1);
    else {
      // der nächste solche Tag, heute zählt mit; „nächsten Montag“ an einem Montag ist der in einer Woche
      const diff = (ziel - wochentagVon(heute) + 7) % 7;
      d = tagAddieren(heute, diff === 0 && m[1] ? 7 : diff);
    }
    funde.push({ pos: m.index, ende: m.index + m[0].length, wert: d });
  }
  return funde.sort((a, b) => a.pos - b.pos);
}

/** Eine ganze Woche ist gemeint („diese Woche“, „nächste Woche“), kein einzelner Tag. */
function findeWoche(t: string, heute: string): string | null {
  const start = wochenstartVon(heute);
  if (/\bubernachste[nr]?\s+woche\b/.test(t)) return tagAddieren(start, 14);
  if (/\b(nachste[nr]?|kommende[nr]?)\s+woche\b/.test(t)) return tagAddieren(start, 7);
  if (/\b(diese[rn]?|die|der)\s+woche\b|\bwochenplan\b/.test(t)) return start;
  return null;
}

// ---------- Uhrzeit und Dauer ----------

/** Nachhilfe ist am Nachmittag: „um 4“ und „halb 5“ meinen 16:00 und 16:30. */
const stunde24 = (h: number) => (h >= 1 && h <= 7 ? h + 12 : h);

const ZAHLWORT: Record<string, number> = { eins: 1, zwei: 2, drei: 3, vier: 4, funf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwolf: 12 };

function findeDauer(t: string): Fund<number>[] {
  const funde: Fund<number>[] = [];
  for (const m of t.matchAll(/\b(\d{2,3})\s*(?:min|minuten)\b/g)) funde.push({ pos: m.index, ende: m.index + m[0].length, wert: Number(m[1]) });
  for (const m of t.matchAll(/\b(\d)(?:[.,](5))?\s*(?:stunden?|std)\b/g)) funde.push({ pos: m.index, ende: m.index + m[0].length, wert: Number(m[1]) * 60 + (m[2] ? 30 : 0) });
  return funde.filter((f) => f.wert >= 10 && f.wert <= 300);
}

/** Alle Uhrzeiten im Satz (Minuten ab Mitternacht), der Reihe nach. Tage und Dauern müssen vorher heraus sein. */
function findeZeiten(t: string): Fund<number>[] {
  const funde: Fund<number>[] = [];
  const belegt = (pos: number) => funde.some((f) => pos >= f.pos && pos < f.ende);
  const dazu = (m: RegExpMatchArray, h: number, min: number, nachmittag: boolean) => {
    const stunde = nachmittag ? stunde24(h) : h;
    if (stunde > 23 || min > 59 || belegt(m.index!)) return;
    funde.push({ pos: m.index!, ende: m.index! + m[0].length, wert: stunde * 60 + min });
  };
  // 16:30 · 16.30 Uhr · 16:30h
  for (const m of t.matchAll(/\b(\d{1,2})[:.](\d{2})(?:\s*(?:uhr|h))?\b/g)) dazu(m, Number(m[1]), Number(m[2]), true);
  // 16 Uhr · 16 Uhr 30 · 16h
  for (const m of t.matchAll(/\b(\d{1,2})\s*(?:uhr|h)\b(?:\s*(\d{2})\b)?/g)) dazu(m, Number(m[1]), m[2] ? Number(m[2]) : 0, true);
  // halb 5 · halb fünf
  for (const m of t.matchAll(/\bhalb\s+(\d{1,2}|eins|zwei|drei|vier|funf|sechs|sieben|acht|neun|zehn|elf|zwolf)\b/g)) {
    const h = ZAHLWORT[m[1]] ?? Number(m[1]);
    // halb fünf ist 16:30, halb eins 12:30
    if (h >= 1 && h <= 12) dazu(m, h === 1 ? 12 : h - 1, 30, h !== 1);
  }
  // um 16 · ab 16
  for (const m of t.matchAll(/\b(?:um|ab)\s+(\d{1,2})\b(?!\s*[.:]\d)/g)) dazu(m, Number(m[1]), 0, true);
  return funde.sort((a, b) => a.pos - b.pos);
}

// ---------- Monat ----------

function findeMonat(t: string, heute: string): string | null {
  const jahr = Number(heute.slice(0, 4));
  const monat = Number(heute.slice(5, 7));
  const schluessel = (j: number, m: number) => `${j}-${pad(m)}`;
  if (/\b(letzte[nr]?|vorige[nr]?|vergangene[nr]?)\s+monat\b|\bvormonat\b/.test(t)) return monat === 1 ? schluessel(jahr - 1, 12) : schluessel(jahr, monat - 1);
  if (/\b(diese[nr]?|aktuelle[nr]?|laufende[nr]?)\s+monat\b/.test(t)) return schluessel(jahr, monat);
  const zahl = /\b(\d{1,2})\/(\d{4})\b/.exec(t);
  if (zahl && Number(zahl[1]) >= 1 && Number(zahl[1]) <= 12) return schluessel(Number(zahl[2]), Number(zahl[1]));
  const wort = new RegExp(`\\b(${MONATE})\\b(?:\\s+(\\d{4}))?`).exec(t);
  if (wort) {
    const m = MONAT_WORT[wort[1]];
    // ohne Jahr: der letzte solche Monat, der schon begonnen hat
    return schluessel(wort[2] ? Number(wort[2]) : m > monat ? jahr - 1 : jahr, m);
  }
  return null;
}

// ---------- Fach und Seite ----------

const FACH: [RegExp, string][] = [
  [/\bmathe(matik)?\b/, "Mathematik"],
  [/\bdeutsch\b/, "Deutsch"],
  [/\benglisch\b/, "Englisch"],
  [/\bphysik\b/, "Physik"],
  [/\bchemie\b/, "Chemie"],
  [/\bbio(logie)?\b/, "Biologie"],
  [/\b(geo|geografie|geographie|gwk|gwb)\b/, "Geografie"],
  [/\blatein\b/, "Latein"],
  [/\bfranzosisch\b/, "Französisch"],
  [/\bspanisch\b/, "Spanisch"],
  [/\b(rw|rechnungswesen)\b/, "Rechnungswesen"],
];

/** Seiten, die Biko öffnen kann: Wort im Satz → Pfad. */
export const SEITEN: { wort: RegExp; seite: string; pfad: string; name: string }[] = [
  { wort: /\b(planung|wochenplan|stundenplan|plan)\b/, seite: "planung", pfad: "/planung", name: "Planung" },
  { wort: /\babrechnung\b/, seite: "abrechnung", pfad: "/abrechnung", name: "Abrechnung" },
  { wort: /\bunterricht\b/, seite: "unterricht", pfad: "/unterricht", name: "Unterricht" },
  { wort: /\babschluss\b/, seite: "abschluss", pfad: "/abschluss", name: "Abschluss" },
  { wort: /\b(schulerliste|alle schuler|schuler)\b/, seite: "schueler", pfad: "/schueler", name: "Schüler" },
  { wort: /\b(erweitert|mehr)\b/, seite: "erweitert", pfad: "/mehr", name: "Erweitert" },
  { wort: /\b(heute|startseite|start|dashboard)\b/, seite: "heute", pfad: "/", name: "Heute" },
];

// ---------- Absicht ----------

const LOESCHEN = /\b(losch\w*|streich\w*|entfern\w*|storn\w*|absag\w*|abgesagt|fallt\s+aus|ausfallen)\b|\bsag\w*\b.*\bab\b/;
const VERSCHIEBEN = /\b(verschieb\w*|verleg\w*|umbuch\w*)\b/;
const ANLEGEN = /\b(trag\w*|eintrag\w*|einzutragen|einplan\w*|anleg\w*|anzulegen|buch\w*|neue[rn]?\s+termin|termin\s+(fur|anlegen|machen|erstellen|eintragen))\b|\bleg\w*\b.*\ban\b|\bplan\w*\b.*\bein\b/;
const ABRECHNUNG = /\b(abrechnung\w*|rechnung\w*|abrechnen|verrechn\w*|wie\s+viele\s+einheiten)\b/;
const ZEIGEN = /\b(was\s+steht|was\s+ist|was\s+habe?\s+ich|termine?|wann|wochenplan|stundenplan|kalender|wer\s+kommt|steht\s+an|ansteh\w*)\b/;
/** Mitten in einer Rückfrage: diese Wörter beginnen etwas Neues, statt die Frage zu beantworten. */
const NEUE_FRAGE = /\b(was\s+steht|was\s+ist|was\s+habe?\s+ich|wann|wer\s+kommt|steht\s+an|ansteh\w*|such\w*|find\w*|offne\w*|zeig\w*|wer\s+ist)\b/;
const OEFFNEN = /\b(offne\w*|geh\w*\s+(zu|auf|in)|wechsl\w*\s+(zu|auf|in)|zeig\w*)\b/;
const SUCHEN = /\b(such\w*|find\w*|zeig\w*|offne\w*|wer\s+ist|profil)\b/;
const HILFE = /\b(hilfe|was\s+kannst\s+du|wie\s+geht\s+das)\b/;
/** Nach außen schicken kann Biko noch nicht; so ein Satz wird auch nicht als etwas anderes gelesen. */
const SENDEN = /\b(schreib\w*|schick\w*|send\w*|mail\w*|e-mail\w*|sms|whatsapp|nachricht\w*|ruf\w*\b.*\ban|anruf\w*|benachrichtig\w*|erinner\w*|uberweis\w*|bezahl\w*|zahl\w*)\b/;
const ABBRUCH = /^\s*(nein|abbrechen|abbruch|stopp?|vergiss\s+es|lass\s+es|doch\s+nicht|egal)\b/;

/** Wörter, die in einer Namenssuche nichts verloren haben. */
const FUELLWORT = new Set(
  "such suche suchen find finde finden zeig zeige zeigen offne offnen mir mal bitte den die das der dem schuler schulerin profil von wer ist nach biko hallo hey und".split(" "),
);

function personen(t: string, k: Kontext, args: Args) {
  const s = findePersonen(t, k.schueler);
  if (s.length === 1) args.schueler_id = s[0];
  else if (s.length > 1) args.schueler_wahl = s;
  // Lehrer: nach „bei“ oder „mit“, oder ein Lehrername, der kein gemeinter Schüler ist
  const nachBei = /\b(?:bei|mit|lehrer(?:in)?)\s+([a-z]+(?:\s+[a-z]+)?)/.exec(t);
  const l = nachBei ? findePersonen(nachBei[1], k.lehrer) : [];
  const frei = l.length ? l : s.length ? [] : findePersonen(t, k.lehrer);
  if (frei.length === 1) args.lehrer_id = frei[0];
}

function angaben(roh: string, k: Kontext, fuer: WerkzeugName | null): Args {
  let t = schlicht(roh);
  const args: Args = {};
  personen(t, k, args);

  const dauern = findeDauer(t);
  if (dauern[0]) args.dauer = dauern[0].wert;
  const raus = (funde: Fund<unknown>[]) => {
    for (const f of funde) t = t.slice(0, f.pos) + " ".repeat(f.ende - f.pos) + t.slice(f.ende);
  };
  raus(dauern);
  const tage = findeTage(t, k.heute);
  raus(tage);
  const zeiten = findeZeiten(t);

  if (fuer === "termin_verschieben") {
    // „von Montag auf Dienstag 17 Uhr“: was nach dem letzten „auf“ steht, ist das Ziel
    const auf = [...t.matchAll(/\bauf\b/g)].at(-1)?.index ?? -1;
    const zielTage = auf >= 0 ? tage.filter((f) => f.pos > auf) : [];
    const quellTage = auf >= 0 ? tage.filter((f) => f.pos < auf) : tage;
    if (auf < 0 && tage.length >= 2) {
      args.datum = tage[0].wert;
      args.nach_datum = tage[1].wert;
    } else {
      if (quellTage[0]) args.datum = quellTage[0].wert;
      if (zielTage[0]) args.nach_datum = zielTage[0].wert;
    }
    const zielZeit = (auf >= 0 ? zeiten.filter((f) => f.pos > auf) : zeiten).at(-1);
    if (zielZeit) args.nach_uhrzeit = zielZeit.wert;
    return args;
  }

  if (tage[0]) args.datum = tage[0].wert;
  else {
    const woche = findeWoche(t, k.heute);
    if (woche) args.woche = woche;
  }
  if (zeiten[0]) args.uhrzeit = zeiten[0].wert;
  const fach = FACH.find(([re]) => re.test(t));
  if (fach) args.fach = fach[1];
  return args;
}

/** Das Wort, nach dem gesucht wird, wenn kein bekannter Name im Satz stand. */
function suchtext(roh: string): string {
  return roh
    .split(/\s+/)
    .filter((w) => {
      const s = schlicht(w).replace(/[^a-z0-9]/g, "");
      return s && !FUELLWORT.has(s);
    })
    .join(" ")
    .replace(/[?!.,]+$/g, "")
    .trim();
}

/** „nicht“: der Satz will etwas löschen, schicken oder zahlen, das Biko nicht kann; dann wird er auch nicht als etwas anderes gelesen. */
function absicht(t: string): WerkzeugName | "nicht" | null {
  if (SENDEN.test(t)) return "nicht";
  if (LOESCHEN.test(t)) return ABRECHNUNG.test(t) ? "nicht" : "termin_loeschen";
  if (VERSCHIEBEN.test(t)) return "termin_verschieben";
  if (ANLEGEN.test(t)) return "termin_anlegen";
  if (ABRECHNUNG.test(t)) return "abrechnung_zeigen";
  if (HILFE.test(t)) return "hilfe";
  return null;
}

/**
 * Ein Satz → Werkzeug und Angaben. Mit `offen` ist der Satz die Antwort auf Bikos Rückfrage: die neuen Angaben kommen
 * zu den alten, außer der Satz beginnt erkennbar etwas Neues.
 */
export function verstehe(text: string, k: Kontext, offen?: Offen | null): Verstanden {
  const roh = text.trim().slice(0, 500);
  const t = schlicht(roh);
  if (!t) return { werkzeug: null };
  const fest = absicht(t);
  if (fest === "nicht") return { werkzeug: null };

  if (offen && !fest && !NEUE_FRAGE.test(t)) {
    if (ABBRUCH.test(t)) return { werkzeug: null, abbruch: true };
    const neu = angaben(roh, k, offen.werkzeug);
    const args: Args = { ...offen.args };
    // eine Antwort auf „Welchen Max?“ ersetzt die Auswahl
    if (neu.schueler_id || neu.schueler_wahl) {
      delete args.schueler_id;
      delete args.schueler_wahl;
      delete args.suche;
    }
    // beim Verschieben ist ein einzelner Tag oder eine Uhrzeit in der Antwort das Ziel, wenn die Quelle schon feststeht
    if (offen.werkzeug === "termin_verschieben" && (offen.args.datum || offen.args.termin_id) && neu.datum && !neu.nach_datum) {
      neu.nach_datum = neu.datum;
      delete neu.datum;
    }
    return { werkzeug: offen.werkzeug, args: { ...args, ...neu } };
  }

  if (fest) {
    const args = angaben(roh, k, fest);
    if (fest === "abrechnung_zeigen") {
      const monat = findeMonat(t, k.heute);
      if (monat) args.monat = monat;
      if (/\brechnung\w*\b/.test(t)) args.rechnung = true;
      delete args.datum;
      delete args.uhrzeit;
    }
    return { werkzeug: fest, args };
  }

  const args = angaben(roh, k, null);
  const kennt = Boolean(args.schueler_id || args.schueler_wahl);

  // „öffne die Planung“
  if (OEFFNEN.test(t) && !kennt) {
    const seite = SEITEN.find((s) => s.wort.test(t));
    if (seite && !(seite.seite === "heute" && ZEIGEN.test(t))) return { werkzeug: "seite_oeffnen", args: { seite: seite.seite, ...(args.woche ? { woche: args.woche } : {}) } };
  }
  // „was steht morgen an“, „wann hat Max“, „Termine nächste Woche“
  if (ZEIGEN.test(t) || ((args.datum || args.woche) && !SUCHEN.test(t))) {
    if (!args.datum && !args.woche && !kennt) args.datum = k.heute;
    return { werkzeug: "termine_zeigen", args };
  }
  // „such Max“, „Max Huber“, „wer ist Lena“
  if (kennt) return { werkzeug: "schueler_suchen", args };
  if (SUCHEN.test(t)) {
    const suche = suchtext(roh);
    if (suche) return { werkzeug: "schueler_suchen", args: { suche } };
  }
  return { werkzeug: null };
}
