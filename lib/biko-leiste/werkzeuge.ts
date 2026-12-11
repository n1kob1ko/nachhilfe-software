/**
 * Biko-Leiste (Chrome-Erweiterung, niko 2026-12-11): die festen Werkzeuge.
 *
 * Jedes Werkzeug nimmt die angemeldete Lehrkraft und Angaben (`Args` aus `verstehen.ts`) und gibt zurück, was Biko sagt.
 * Geschrieben wird nur über die Wege, die auch die Seiten nehmen (`lib/planung/aktionen.ts`, `lib/billing.ts`): Rechte,
 * Raster und Überlappung prüft also dieselbe Stelle wie beim Klicken.
 *
 * Nikos Regel „Löschen, Senden oder alles mit Geld nur nach meinem OK“ steht hier und nicht in der Erweiterung:
 * `termin_loeschen` löscht nie selbst, es legt eine Bestätigung an (`biko_bestaetigungen`). Erst `einloesen()` mit ihrer Id
 * löscht, und die Id kommt nur über den Knopf in der Leiste zurück. Anlegen und Verschieben wirken sofort und lassen
 * sich 15 Minuten lang zurücknehmen.
 */
import crypto from "node:crypto";
import { db } from "../db";
import { resolveBilling, scopeToViewer } from "../billing";
import * as planung from "../planung/aktionen";
import { darfWochenplanBearbeiten } from "../planung/berechtigungen";
import * as plan from "../planung/repo";
import { termineFuerSchueler } from "../planung/schueler-termine";
import { datumLabel, minutenLabel, tagAddieren, wienerDatum, wochenLabel, wochenstartVon, wochentagVon, WOCHENTAG_LANG } from "../planung/zeit";
import * as repo from "../repo";
import { klassenLabel } from "../school";
import { SEITEN, schlicht, verstehe, type Args, type Kontext, type Offen, type WerkzeugName } from "./verstehen";

export type Akteur = { id: number; name: string; is_admin: number };

export type Zeile = { titel: string; text?: string; link?: string };
/** Ein Vorschlag zum Antippen; die Leiste ruft damit das Werkzeug direkt auf. */
export type Wahl = { label: string; werkzeug: WerkzeugName; args: Args };

export type Antwort = {
  /** was Biko sagt */
  text: string;
  zeilen?: Zeile[];
  wahl?: Wahl[];
  /** Pfad, den die Leiste im DreamStudy-Tab öffnet, damit man das Ergebnis sieht */
  oeffnen?: string;
  /** Biko wartet auf ein Ja: erst der Knopf führt es aus */
  ok?: { id: string; frage: string; knopf: string };
  /** der Schritt ist getan und lässt sich zurücknehmen */
  rueckgaengig?: { id: string };
  /** Biko hat nachgefragt; die Leiste schickt das mit der nächsten Antwort zurück */
  offen?: Offen;
  /** nichts verstanden: die Leiste kann den Satz an Claude weitergeben, wenn das eingerichtet ist */
  unbekannt?: boolean;
};

const GUELTIG_MIN = 15;

export const BEISPIELE = ["Was steht heute an?", "Trag für Max Montag 16 Uhr ein", "Wann hat Lena den nächsten Termin?", "Abrechnung im November", "Verschieb Max von Montag auf Dienstag 17 Uhr"];

// ---------- kleine Helfer ----------

const tagLang = (datum: string) => `${WOCHENTAG_LANG[wochentagVon(datum)]} ${Number(datum.slice(8, 10))}.${Number(datum.slice(5, 7))}.`;
const zeitSpanne = (start: number, dauer: number) => `${minutenLabel(start)}–${minutenLabel(start + dauer)}`;
const platzDatum = (z: { week_start: string; weekday: number }) => plan.slotDatum(z.week_start, z.weekday);
const planPfad = (datum: string) => `/planung?woche=${wochenstartVon(datum)}`;
const vorname = (name: string) => name.trim().split(/\s+/)[0] ?? name;

function platzSatz(z: plan.PlatzMitNamen): string {
  return `${z.student_name}, ${tagLang(platzDatum(z))}, ${zeitSpanne(z.start_min, z.geplante_dauer)} bei ${vorname(z.teacher_name)}`;
}

function platzZeile(z: plan.PlatzMitNamen, mitTag: boolean): Zeile {
  const ort = z.room_name ? (z.room_mode === "online" ? "online" : z.room_name) : null;
  const neben = [`bei ${vorname(z.teacher_name)}`, ort, z.status === "entwurf" ? "Entwurf" : null].filter(Boolean).join(" · ");
  return { titel: `${mitTag ? `${datumLabel(platzDatum(z))} ` : ""}${zeitSpanne(z.start_min, z.geplante_dauer)} · ${z.student_name}`, text: neben, link: planPfad(platzDatum(z)) };
}

/** Was die Lehrkraft vom Plan sehen darf: die Verwaltung alles, ein Lehrer nur die eigenen veröffentlichten Plätze (D23). */
function sichtbar(akteur: Akteur, zeilen: plan.GeplanteEinheitZeile[]): plan.GeplanteEinheitZeile[] {
  return akteur.is_admin ? zeilen : zeilen.filter((z) => z.teacher_id === akteur.id && z.status === "veroeffentlicht");
}

export function kontext(now: Date = new Date()): Kontext {
  return {
    heute: wienerDatum(now),
    schueler: repo.listStudents().map((s) => ({ id: s.id, name: s.name })),
    lehrer: repo.listTeachers().map((t) => ({ id: t.id, name: t.name })),
  };
}

// ---------- Bestätigungen ----------

type Bestaetigung = { id: string; teacher_id: number; art: "ok" | "rueckgaengig"; werkzeug: string; args: string; text: string; status: string; created_at: string };

function merke(akteur: Akteur, art: Bestaetigung["art"], werkzeug: string, args: unknown, text: string, now: Date): string {
  const conn = db();
  // was längst abgelaufen ist, muss nicht liegen bleiben
  conn.prepare("DELETE FROM biko_bestaetigungen WHERE created_at < ?").run(new Date(now.getTime() - 7 * 86_400_000).toISOString());
  const id = crypto.randomBytes(18).toString("base64url");
  conn.prepare("INSERT INTO biko_bestaetigungen (id, teacher_id, art, werkzeug, args, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(id, akteur.id, art, werkzeug, JSON.stringify(args), text, now.toISOString());
  return id;
}

function hole(akteur: Akteur, id: string, now: Date): Bestaetigung | { fehler: string } {
  const b = db().prepare("SELECT * FROM biko_bestaetigungen WHERE id = ? AND teacher_id = ?").get(String(id), akteur.id) as Bestaetigung | undefined;
  if (!b) return { fehler: "Das finde ich nicht mehr." };
  if (b.status !== "offen") return { fehler: b.status === "erledigt" ? "Das ist schon erledigt." : "Das hast du abgelehnt." };
  if (now.getTime() - Date.parse(b.created_at) > GUELTIG_MIN * 60_000) return { fehler: `Das ist länger als ${GUELTIG_MIN} Minuten her. Sag es mir bitte noch einmal.` };
  return b;
}

const schliesse = (id: string, status: "erledigt" | "abgelehnt", now: Date) =>
  db().prepare("UPDATE biko_bestaetigungen SET status = ?, erledigt_at = ? WHERE id = ?").run(status, now.toISOString(), id);

/** „Nein“ auf Bikos Frage: nichts passiert. */
export function ablehnen(akteur: Akteur, id: string, now: Date = new Date()): Antwort {
  const b = hole(akteur, id, now);
  if ("fehler" in b) return { text: b.fehler };
  schliesse(b.id, "abgelehnt", now);
  return { text: "Gut, ich lasse es." };
}

type PlatzStand = { id: number; updated_at: string };
type PlatzKopie = Pick<plan.GeplanteEinheitZeile, "week_start" | "weekday" | "start_min" | "geplante_dauer" | "teacher_id" | "student_id" | "room_id" | "status" | "locked" | "gleichzeitig" | "unit_id">;

/** Der Platz, so wie Biko ihn zuletzt gesehen hat; hat ihn inzwischen jemand geändert, fasst Biko ihn nicht an. */
function unveraendert(stand: PlatzStand): plan.PlatzMitNamen | null {
  const z = plan.getGeplanteEinheit(stand.id);
  return z && z.updated_at === stand.updated_at ? plan.mitNamen([z])[0] : null;
}

const GEAENDERT = "Der Termin wurde inzwischen geändert oder gelöscht. Ich habe nichts angefasst.";

/** Der Tipp auf „Ja, löschen“ oder „Rückgängig“: erst hier wird ausgeführt. */
export function einloesen(akteur: Akteur, id: string, now: Date = new Date()): Antwort {
  const b = hole(akteur, id, now);
  if ("fehler" in b) return { text: b.fehler };
  const args = JSON.parse(b.args) as Record<string, unknown>;

  if (b.art === "ok" && b.werkzeug === "termin_loeschen") {
    const z = unveraendert(args.stand as PlatzStand);
    if (!z) return { text: GEAENDERT };
    const kopie: PlatzKopie = { week_start: z.week_start, weekday: z.weekday, start_min: z.start_min, geplante_dauer: z.geplante_dauer, teacher_id: z.teacher_id, student_id: z.student_id, room_id: z.room_id, status: z.status, locked: z.locked, gleichzeitig: z.gleichzeitig, unit_id: z.unit_id };
    const e = planung.loeschePlatz(akteur, z.id);
    if (!e.ok) return { text: e.fehler };
    schliesse(b.id, "erledigt", now);
    return {
      text: `Gelöscht: ${platzSatz(z)}.`,
      oeffnen: planPfad(platzDatum(z)),
      rueckgaengig: { id: merke(akteur, "rueckgaengig", "termin_loeschen", { kopie }, "Löschen zurücknehmen", now) },
    };
  }

  if (b.art === "rueckgaengig" && b.werkzeug === "termin_anlegen") {
    const z = unveraendert(args.stand as PlatzStand);
    if (!z) return { text: GEAENDERT };
    const e = planung.loeschePlatz(akteur, z.id);
    if (!e.ok) return { text: e.fehler };
    schliesse(b.id, "erledigt", now);
    return { text: `Zurückgenommen: der Termin von ${z.student_name} am ${tagLang(platzDatum(z))} ist wieder weg.`, oeffnen: planPfad(platzDatum(z)) };
  }

  if (b.art === "rueckgaengig" && b.werkzeug === "termin_verschieben") {
    const z = unveraendert(args.stand as PlatzStand);
    if (!z) return { text: GEAENDERT };
    const alt = args.alt as { week_start: string; weekday: number; start_min: number };
    const e = planung.aenderePlatz(akteur, z.id, alt);
    if (!e.ok) return { text: `Das geht nicht mehr zurück: ${e.fehler}` };
    schliesse(b.id, "erledigt", now);
    const zurueck = plan.mitNamen([plan.getGeplanteEinheit(z.id)!])[0];
    return { text: `Zurückgenommen: wieder ${platzSatz(zurueck)}.`, oeffnen: planPfad(platzDatum(zurueck)) };
  }

  if (b.art === "rueckgaengig" && b.werkzeug === "termin_loeschen") {
    if (!darfWochenplanBearbeiten(akteur)) return { text: "Den Wochenplan darf nur die Verwaltung ändern." };
    const k = args.kopie as PlatzKopie;
    const e = plan.legePlatzAn({ ...k, locked: k.locked === 1, gleichzeitig: k.gleichzeitig === 1 });
    if (!e.ok) return { text: `Das geht nicht mehr zurück: ${e.fehler}` };
    if (k.unit_id) plan.verknuepfePlatz(e.id, k.unit_id);
    schliesse(b.id, "erledigt", now);
    const z = plan.mitNamen([plan.getGeplanteEinheit(e.id)!])[0];
    return { text: `Wieder da: ${platzSatz(z)}.`, oeffnen: planPfad(platzDatum(z)) };
  }

  return { text: "Das kann ich nicht ausführen." };
}

// ---------- Schüler ----------

/** Fehlt der Schüler oder passen mehrere, fragt Biko nach; sonst kommt der Schüler zurück. */
function schuelerOderFrage(werkzeug: WerkzeugName, args: Args, frage: string): repo.Student | Antwort {
  if (args.schueler_id) {
    const s = repo.getStudent(args.schueler_id);
    if (s) return s;
  }
  const rest: Args = { ...args };
  delete rest.schueler_id;
  delete rest.schueler_wahl;
  if (args.schueler_wahl?.length) {
    const wahl = args.schueler_wahl
      .map((id) => repo.getStudent(id))
      .filter((s): s is repo.Student => !!s)
      .map((s) => ({ label: s.name, werkzeug, args: { ...rest, schueler_id: s.id } }));
    return { text: "Wen meinst du?", wahl, offen: { werkzeug, args } };
  }
  return { text: frage, offen: { werkzeug, args: rest } };
}

function schuelerSuchen(akteur: Akteur, args: Args, now: Date): Antwort {
  if (args.schueler_wahl?.length && !args.schueler_id) return schuelerOderFrage("schueler_suchen", args, "") as Antwort;
  if (!args.schueler_id) {
    const q = schlicht(args.suche ?? "").trim();
    if (!q) return { text: "Wen soll ich suchen?", offen: { werkzeug: "schueler_suchen", args: {} } };
    const treffer = repo.listStudents().filter((s) => schlicht(s.name).includes(q));
    if (!treffer.length) return { text: `Ich finde niemanden mit „${args.suche}“.` };
    if (treffer.length > 1)
      return {
        text: `${treffer.length} Schüler passen:`,
        wahl: treffer.slice(0, 8).map((s) => ({ label: s.name, werkzeug: "schueler_suchen" as const, args: { schueler_id: s.id } })),
      };
    args = { schueler_id: treffer[0].id };
  }
  const s = repo.getStudent(args.schueler_id!);
  if (!s) return { text: "Diesen Schüler gibt es nicht mehr." };
  const lehrer = repo.getTeacher(s.teacher_id);
  const naechster = termineFuerSchueler(s.id, now).naechster;
  const zeilen: Zeile[] = [
    { titel: s.name, text: [klassenLabel(s.school_type, s.klasse), s.school].filter(Boolean).join(" · ") || "Klasse fehlt", link: `/schueler/${s.id}` },
    { titel: "Fächer", text: s.subjects.join(", ") || "keine eingetragen" },
    { titel: "Lehrer", text: lehrer?.name ?? "niemand zugeteilt" },
    { titel: "Nächster Termin", text: naechster ? `${naechster.tagLang}, ${naechster.zeit} bei ${vorname(naechster.lehrer)}` : "keiner veröffentlicht" },
  ];
  return { text: `Hier ist ${s.name}. Ich öffne das Profil.`, zeilen, oeffnen: `/schueler/${s.id}` };
}

// ---------- Termine ----------

function termineZeigen(akteur: Akteur, args: Args, now: Date): Antwort {
  const heute = wienerDatum(now);
  const lehrerId = args.lehrer_id && akteur.is_admin ? args.lehrer_id : undefined;
  const passt = (z: plan.GeplanteEinheitZeile) => (!args.schueler_id || z.student_id === args.schueler_id) && (!lehrerId || z.teacher_id === lehrerId);
  const wer = args.schueler_id ? repo.getStudent(args.schueler_id)?.name : lehrerId ? repo.getTeacher(lehrerId)?.name : null;

  if (args.schueler_wahl?.length && !args.schueler_id) return schuelerOderFrage("termine_zeigen", args, "") as Antwort;

  // ein Tag
  if (args.datum) {
    const zeilen = plan.mitNamen(sichtbar(akteur, plan.einheitenFuerTag(args.datum)).filter(passt));
    const wann = args.datum === heute ? "Heute" : args.datum === tagAddieren(heute, 1) ? "Morgen" : `Am ${tagLang(args.datum)}`;
    if (!zeilen.length) return { text: `${wann} steht${wer ? ` für ${wer}` : ""} nichts im Plan.`, zeilen: [{ titel: "Woche in der Planung öffnen", link: planPfad(args.datum) }] };
    return { text: `${wann}${wer ? ` für ${wer}` : ""}: ${zeilen.length} ${zeilen.length === 1 ? "Termin" : "Termine"}.`, zeilen: zeilen.map((z) => platzZeile(z, false)) };
  }

  // eine Woche, oder (für einen Schüler ohne Zeitangabe) ab heute diese und nächste Woche
  const wochen = args.woche ? [args.woche] : [wochenstartVon(heute), tagAddieren(wochenstartVon(heute), 7)];
  const alle = wochen.flatMap((w) => sichtbar(akteur, plan.einheitenFuerWoche(w)).filter(passt));
  const zeilen = plan.mitNamen(args.woche ? alle : alle.filter((z) => platzDatum(z) >= heute));
  const wann = args.woche ? `In der Woche ${wochenLabel(args.woche)}` : "Ab heute bis Ende nächster Woche";
  if (!zeilen.length) return { text: `${wann} steht${wer ? ` für ${wer}` : ""} nichts im Plan.`, zeilen: [{ titel: "Planung öffnen", link: planPfad(wochen[0]) }] };
  const mehr = zeilen.length > 12 ? ` Ich zeige die ersten 12.` : "";
  return { text: `${wann}${wer ? ` für ${wer}` : ""}: ${zeilen.length} ${zeilen.length === 1 ? "Termin" : "Termine"}.${mehr}`, zeilen: zeilen.slice(0, 12).map((z) => platzZeile(z, true)) };
}

function terminAnlegen(akteur: Akteur, args: Args, now: Date): Antwort {
  if (!darfWochenplanBearbeiten(akteur)) return { text: "Den Wochenplan darf nur die Verwaltung ändern. Ich kann dir deine Termine zeigen." };
  const s = schuelerOderFrage("termin_anlegen", args, "Für welchen Schüler soll ich den Termin eintragen?");
  if ("text" in s) return s;
  const offen: Offen = { werkzeug: "termin_anlegen", args: { ...args, schueler_id: s.id } };
  delete offen.args.schueler_wahl;
  if (!args.datum) return { text: `An welchem Tag soll ${vorname(s.name)} kommen?`, offen };
  if (args.uhrzeit === undefined) return { text: `Um wie viel Uhr am ${tagLang(args.datum)}?`, offen };
  if (args.datum < wienerDatum(now)) return { text: `Der ${tagLang(args.datum)} ist schon vorbei. Welchen Tag meinst du?`, offen: { ...offen, args: { ...offen.args, datum: undefined } } };

  const lehrerId = args.lehrer_id ?? s.teacher_id ?? akteur.id;
  const dauer = args.dauer ?? plan.getSchuelerPlanung(s.id)?.geplante_dauer ?? 100;
  const woche = wochenstartVon(args.datum);
  const tag = wochentagVon(args.datum);
  const e = planung.setzePlatz(akteur, { week_start: woche, weekday: tag, start_min: args.uhrzeit, geplante_dauer: dauer, teacher_id: lehrerId, student_id: s.id, room_id: null });
  if (!e.ok) return { text: `Das geht nicht: ${e.fehler}` };
  const neu = plan
    .einheitenFuerWoche(woche)
    .filter((z) => z.student_id === s.id && z.weekday === tag && z.teacher_id === lehrerId)
    .sort((a, b) => b.id - a.id)[0];
  const z = plan.mitNamen([neu])[0];
  const saetze = [`Eingetragen: ${platzSatz(z)}.`];
  if (args.fach) saetze.push(`Das Fach (${args.fach}) steht nicht im Plan, du wählst es beim Start der Einheit.`);
  if (z.status === "entwurf") saetze.push("Die Woche ist noch ein Entwurf: Lehrer und Schüler sehen den Termin erst nach dem Veröffentlichen.");
  if (!z.room_id) saetze.push("Einen Raum habe ich nicht gewählt.");
  return {
    text: saetze.join(" "),
    oeffnen: planPfad(args.datum),
    rueckgaengig: { id: merke(akteur, "rueckgaengig", "termin_anlegen", { stand: { id: z.id, updated_at: z.updated_at } }, "Anlegen zurücknehmen", now) },
  };
}

/**
 * Welcher Platz ist gemeint? Mit `termin_id` genau der; sonst die Plätze des Schülers am genannten Tag, ohne Tag seine
 * kommenden bis Ende nächster Woche. Bei mehreren fragt Biko nach.
 */
function platzOderFrage(akteur: Akteur, werkzeug: "termin_verschieben" | "termin_loeschen", args: Args, now: Date): plan.PlatzMitNamen | Antwort {
  if (args.termin_id) {
    const z = plan.getGeplanteEinheit(args.termin_id);
    return z ? plan.mitNamen([z])[0] : { text: "Diesen Termin gibt es nicht mehr." };
  }
  const s = schuelerOderFrage(werkzeug, args, werkzeug === "termin_loeschen" ? "Wessen Termin soll ich löschen?" : "Wessen Termin soll ich verschieben?");
  if ("text" in s) return s;
  const heute = wienerDatum(now);
  const kandidaten = args.datum
    ? plan.einheitenFuerTag(args.datum, { studentId: s.id })
    : [wochenstartVon(heute), tagAddieren(wochenstartVon(heute), 7)].flatMap((w) => plan.einheitenFuerWoche(w)).filter((z) => z.student_id === s.id && platzDatum(z) >= heute);
  const zeilen = plan.mitNamen(kandidaten);
  if (!zeilen.length) return { text: args.datum ? `${s.name} hat am ${tagLang(args.datum)} keinen Termin.` : `${s.name} hat bis Ende nächster Woche keinen Termin.` };
  if (zeilen.length === 1) return zeilen[0];
  const rest: Args = { ...args, schueler_id: s.id };
  delete rest.schueler_wahl;
  return {
    text: `${s.name} hat ${zeilen.length} Termine. Welchen meinst du?`,
    wahl: zeilen.slice(0, 8).map((z) => ({ label: `${datumLabel(platzDatum(z))} ${minutenLabel(z.start_min)}`, werkzeug, args: { ...rest, termin_id: z.id } })),
    offen: { werkzeug, args: rest },
  };
}

function terminVerschieben(akteur: Akteur, args: Args, now: Date): Antwort {
  if (!darfWochenplanBearbeiten(akteur)) return { text: "Den Wochenplan darf nur die Verwaltung ändern." };
  const z = platzOderFrage(akteur, "termin_verschieben", args, now);
  if ("text" in z) return z;
  const alt = { week_start: z.week_start, weekday: z.weekday, start_min: z.start_min };
  if (!args.nach_datum && args.nach_uhrzeit === undefined)
    return { text: `Auf wann soll ich ${platzSatz(z)} verschieben?`, offen: { werkzeug: "termin_verschieben", args: { schueler_id: z.student_id, termin_id: z.id } } };
  const zielDatum = args.nach_datum ?? platzDatum(z);
  if (zielDatum < wienerDatum(now)) return { text: `Der ${tagLang(zielDatum)} ist schon vorbei.` };
  const ziel = { week_start: wochenstartVon(zielDatum), weekday: wochentagVon(zielDatum), start_min: args.nach_uhrzeit ?? z.start_min };
  if (ziel.week_start === alt.week_start && ziel.weekday === alt.weekday && ziel.start_min === alt.start_min) return { text: `Dort steht der Termin schon: ${platzSatz(z)}.` };
  const e = planung.aenderePlatz(akteur, z.id, ziel);
  if (!e.ok) return { text: `Das geht nicht: ${e.fehler}` };
  const neu = plan.mitNamen([plan.getGeplanteEinheit(z.id)!])[0];
  return {
    text: `Verschoben: ${neu.student_name} von ${tagLang(platzDatum(z))} ${minutenLabel(z.start_min)} auf ${tagLang(zielDatum)}, ${zeitSpanne(neu.start_min, neu.geplante_dauer)}.`,
    oeffnen: planPfad(zielDatum),
    rueckgaengig: { id: merke(akteur, "rueckgaengig", "termin_verschieben", { stand: { id: neu.id, updated_at: neu.updated_at }, alt }, "Verschieben zurücknehmen", now) },
  };
}

function terminLoeschen(akteur: Akteur, args: Args, now: Date): Antwort {
  if (!darfWochenplanBearbeiten(akteur)) return { text: "Den Wochenplan darf nur die Verwaltung ändern." };
  const z = platzOderFrage(akteur, "termin_loeschen", args, now);
  if ("text" in z) return z;
  const frage = `Soll ich diesen Termin löschen? ${platzSatz(z)}.${z.unit_id ? " Dazu gibt es schon eine Einheit, sie bleibt erhalten." : ""}`;
  return {
    text: frage,
    ok: { id: merke(akteur, "ok", "termin_loeschen", { stand: { id: z.id, updated_at: z.updated_at } }, frage, now), frage, knopf: "Ja, löschen" },
  };
}

// ---------- Abrechnung ----------

const stunden = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`);

function abrechnungZeigen(akteur: Akteur, args: Args, now: Date): Antwort {
  if (args.schueler_wahl?.length && !args.schueler_id) return schuelerOderFrage("abrechnung_zeigen", args, "") as Antwort;
  const p = scopeToViewer({ monat: args.monat, schueler: args.schueler_id ? String(args.schueler_id) : undefined, lehrer: args.lehrer_id ? String(args.lehrer_id) : undefined }, akteur);
  const b = resolveBilling(p, now);
  const q = new URLSearchParams({ monat: b.monat });
  if (b.teacherId) q.set("lehrer", String(b.teacherId));
  if (b.studentId) q.set("schueler", String(b.studentId));
  const pfad = `/abrechnung?${q}`;
  const wer = b.studentId ? repo.getStudent(b.studentId)?.name : null;
  const hinweis = args.rechnung ? " Rechnungen mit Beträgen gibt es in DreamStudy nicht, das ist die Liste der gehaltenen Einheiten." : "";
  if (!b.rows.length) return { text: `Im ${b.label} sind${wer ? ` für ${wer}` : ""} keine Einheiten dokumentiert.${hinweis}`, oeffnen: pfad };

  const minuten = b.rows.reduce((sum, r) => sum + (r.duration_min > 0 ? r.duration_min : 0), 0);
  const kopf = `${b.label}${wer ? `, ${wer}` : ""}: ${b.rows.length} ${b.rows.length === 1 ? "Einheit" : "Einheiten"}${minuten ? `, ${stunden(minuten)}` : ""}.`;
  let zeilen: Zeile[];
  if (b.studentId) {
    zeilen = b.rows.slice(0, 10).map((r) => ({
      titel: `${datumLabel(r.starts_at.slice(0, 10))} · ${[r.subject, r.topic].filter(Boolean).join(": ") || "ohne Thema"}`,
      text: [r.duration_min > 0 ? `${r.duration_min} min` : null, r.teacher_name ? `bei ${vorname(r.teacher_name)}` : null].filter(Boolean).join(" · "),
    }));
  } else {
    const je = new Map<string, { id: number; n: number }>();
    for (const r of b.rows) je.set(r.student_name, { id: r.student_id, n: (je.get(r.student_name)?.n ?? 0) + 1 });
    zeilen = [...je.entries()]
      .sort((a, c) => c[1].n - a[1].n || a[0].localeCompare(c[0], "de"))
      .slice(0, 10)
      .map(([name, v]) => ({ titel: name, text: `${v.n} ${v.n === 1 ? "Einheit" : "Einheiten"}`, link: `/abrechnung?monat=${b.monat}&schueler=${v.id}` }));
  }
  zeilen.push({ titel: "Als CSV für Excel laden", link: `/abrechnung/export?${q}` });
  return { text: `${kopf}${hinweis} Ich öffne die Abrechnung.`, zeilen, oeffnen: pfad };
}

// ---------- Seiten und Hilfe ----------

function seiteOeffnen(args: Args): Antwort {
  const s = SEITEN.find((x) => x.seite === args.seite);
  if (!s) return { text: "Diese Seite kenne ich nicht.", unbekannt: true };
  const pfad = s.seite === "planung" && args.woche ? `/planung?woche=${args.woche}` : s.pfad;
  return { text: `Ich öffne ${s.name}.`, oeffnen: pfad };
}

function hilfe(akteur: Akteur): Antwort {
  const termine = akteur.is_admin ? "Termine eintragen, verschieben und löschen (vor dem Löschen frage ich)" : "deine Termine zeigen";
  return {
    text: `Ich kann ${termine}, Schüler suchen, die Abrechnung zeigen und Seiten öffnen. Sag es einfach, zum Beispiel:`,
    zeilen: BEISPIELE.map((b) => ({ titel: `„${b}“` })),
  };
}

// ---------- Eingang ----------

const WERKZEUGE: Record<WerkzeugName, (akteur: Akteur, args: Args, now: Date) => Antwort> = {
  termine_zeigen: termineZeigen,
  termin_anlegen: terminAnlegen,
  termin_verschieben: terminVerschieben,
  termin_loeschen: terminLoeschen,
  schueler_suchen: schuelerSuchen,
  abrechnung_zeigen: abrechnungZeigen,
  seite_oeffnen: (_a, args) => seiteOeffnen(args),
  hilfe: (a) => hilfe(a),
};

export const istWerkzeug = (name: unknown): name is WerkzeugName => typeof name === "string" && Object.hasOwn(WERKZEUGE, name);

const zahl = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : undefined);
const datum = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

/** Angaben von außen (Leiste, später Claude): nur bekannte Felder im richtigen Typ kommen durch. */
export function saubereArgs(roh: unknown): Args {
  const r = (roh && typeof roh === "object" ? roh : {}) as Record<string, unknown>;
  const minuten = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 1440 ? v : undefined);
  const args: Args = {
    schueler_id: zahl(r.schueler_id),
    schueler_wahl: Array.isArray(r.schueler_wahl) ? r.schueler_wahl.map(zahl).filter((n): n is number => !!n).slice(0, 20) : undefined,
    suche: typeof r.suche === "string" ? r.suche.slice(0, 80) : undefined,
    lehrer_id: zahl(r.lehrer_id),
    datum: datum(r.datum),
    woche: datum(r.woche),
    uhrzeit: minuten(r.uhrzeit),
    dauer: typeof r.dauer === "number" && r.dauer >= 10 && r.dauer <= 300 ? Math.round(r.dauer) : undefined,
    nach_datum: datum(r.nach_datum),
    nach_uhrzeit: minuten(r.nach_uhrzeit),
    monat: typeof r.monat === "string" && /^\d{4}-\d{2}$/.test(r.monat) ? r.monat : undefined,
    fach: typeof r.fach === "string" ? r.fach.slice(0, 40) : undefined,
    seite: typeof r.seite === "string" ? r.seite.slice(0, 20) : undefined,
    termin_id: zahl(r.termin_id),
    rechnung: r.rechnung === true ? true : undefined,
  };
  for (const k of Object.keys(args) as (keyof Args)[]) if (args[k] === undefined) delete args[k];
  return args;
}

/** Ein Werkzeug direkt aufrufen (Vorschlag angetippt, später Claude). */
export function fuehreAus(akteur: Akteur, werkzeug: WerkzeugName, args: Args, now: Date = new Date()): Antwort {
  return WERKZEUGE[werkzeug](akteur, args, now);
}

/** Ein Satz aus der Leiste: verstehen, ausführen, antworten. */
export function sagen(akteur: Akteur, text: string, offen: Offen | null = null, now: Date = new Date()): Antwort {
  const v = verstehe(text, kontext(now), offen);
  if (!v.werkzeug) {
    if (v.abbruch) return { text: "Gut, ich lasse es." };
    return { text: "Das kann ich noch nicht. Ich kann Termine eintragen, verschieben und löschen, Schüler suchen und die Abrechnung zeigen.", unbekannt: true };
  }
  return fuehreAus(akteur, v.werkzeug, v.args, now);
}
