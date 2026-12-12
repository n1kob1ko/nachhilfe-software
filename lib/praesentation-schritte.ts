/**
 * Eine hochgeladene Präsentation als Schritte zum Erklären (niko, 12.12.2026: „wie startet Biko die Präsentation?“, gemeint war
 * die fertige Präsentation mit 57 Folien unter Mehr › Präsentationen). „Biko unterrichtet“ erklärt aus den Schritten eines
 * Lernpakets (Text, Frage, erwartete Antwort, Folie). Aus einer Präsentation entsteht darum einmal ein Lernpaket:
 *
 * - je Folie ein Schritt mit der Nummer der Folie;
 * - der Vortragstext der Folie ist der Text des Schritts; hat die Folie keinen Vortragstext, sind es ihre eigenen Zeilen;
 * - eine Frage zum Tippen gibt es nur, wo im Vortragstext die Antwort dazu steht (`schritteAusFolien`); diese Zeilen
 *   dürfen nie aufs Tablet und fallen aus dem Text. Hat eine Folie mehrere solche Fragen, bekommt jede ihren Schritt.
 *
 * Gibt es zur Präsentation schon ein Lernpaket (das aus „Stoff vorbereiten“ oder ein importiertes, das auf sie zeigt), gilt
 * dieses: seine Schritte sind von Hand oder von der KI geschrieben und besser als die abgeleiteten.
 */
import { db } from "./db";
import { GRENZEN, addSchritt, archiviereLernpaket, createLernpaket, getLernpaket, markiereGeprueft, type LernpaketMitSchritten, type SchrittInput } from "./lernpakete";
import { folienText, type TextFolie } from "./praesentation-unterricht";
import { getPraesentation } from "./praesentationen";
import * as repo from "./repo";
import { fachAus } from "./school";

const ANTWORT_WORT = "(?:(?:erwartete\\s+|m(?:ö|oe)gliche\\s+|muster)?(?:antwort|l(?:ö|oe)sung)|erwartet)";
/** „Erwartete Antwort: …“ in einer eigenen Zeile: die Antwort zur Frage, die auf der Folie steht. */
const ANTWORT_ZEILE = new RegExp(`^\\s*${ANTWORT_WORT}\\s*:\\s*(.*)$`, "i");
/** „Frage: „…?“ Erwartet: …“ in einer Zeile des Vortragstexts (auch „Einstiegsfrage aus dem Buch: … Antwort: …“). */
const FRAGE_ZEILE = new RegExp(`^\\s*[^:\\n]{0,40}frage[^:\\n]{0,25}:\\s*(.+?)\\s*${ANTWORT_WORT}\\s*:\\s*(.+)$`, "i");
/** „1. Inwiefern …? Antwort: …“: eine Frage (endet mit „?“) und gleich dahinter ihre Antwort, ohne das Wort „Frage“. */
const FRAGE_OHNE_WORT = new RegExp(`^\\s*(?:\\d+[.)]\\s*)?(.+?\\?["“”«]?)\\s*${ANTWORT_WORT}\\s*:\\s*(.+)$`, "i");
const ohneZeichen = (t: string) => t.trim().replace(/^[„"“»‚']+|[“"”«‘']+$/g, "").trim();

/**
 * Die Schritte zu den Folien (ohne Datenbank). Zum Tippen gestellt wird nur eine Frage, zu der im Vortragstext die Antwort
 * steht: „Frage: … Erwartet: …“ in einer Zeile, oder eine Zeile „Erwartete Antwort: …“ zur Frage auf der Folie. Eine Zeile der
 * Folie, die nur mit „?“ endet, ist meist ein Zitat oder eine Überschrift („Hast du die Hausübung schon wieder nicht?“) und
 * bleibt, wo sie ist. Jede Zeile mit einer Antwort fällt aus dem Text: er steht am Tablet.
 */
export function schritteAusFolien(folien: TextFolie[]): SchrittInput[] {
  const out: SchrittInput[] = [];
  const alle = folien.slice(0, GRENZEN.schritte);
  // jede Folie bekommt ihren Schritt; was bis zur Obergrenze frei bleibt, ist Platz für zweite und dritte Fragen einer Folie
  let frei = GRENZEN.schritte - alle.length;
  for (const f of alle) {
    const fragen: { frage: string; antwort: string }[] = [];
    const antworten: string[] = [];
    const zeilen: string[] = [];
    for (const z of f.notiz.split("\n")) {
      const fr = FRAGE_ZEILE.exec(z) ?? FRAGE_OHNE_WORT.exec(z);
      const an = fr ? null : ANTWORT_ZEILE.exec(z);
      if (fr && ohneZeichen(fr[1]) && fr[2].trim()) fragen.push({ frage: ohneZeichen(fr[1]), antwort: fr[2].trim() });
      else if (an) {
        if (an[1].trim()) antworten.push(an[1].trim());
      } else zeilen.push(z);
    }
    if (!fragen.length && f.fragen[0] && antworten[0]) fragen.push({ frage: f.fragen[0], antwort: antworten[0] });
    const sagt = zeilen.join("\n").replace(/\n{3,}/g, "\n\n").trim() || f.punkte.join("\n").trim();
    const titel = (f.titel.trim() || `Folie ${f.nr}`).slice(0, GRENZEN.titel);
    if (!f.titel.trim() && !sagt && !fragen.length) continue;
    const [erste, ...weitere] = fragen;
    out.push({
      art: erste ? "frage" : "erklaerung",
      titel,
      minuten: 1,
      lehrer_sagt: sagt.slice(0, GRENZEN.text),
      folie: f.nr,
      lehrer_fragt: (erste?.frage ?? "").slice(0, GRENZEN.text),
      erwartete_antwort: (erste?.antwort ?? "").slice(0, GRENZEN.text),
    });
    // weitere Fragen derselben Folie: je ein eigener Schritt mit derselben Folie
    for (const w of weitere) {
      if (frei <= 0) break;
      frei--;
      out.push({ art: "frage", titel, minuten: 1, lehrer_sagt: "Noch eine Frage zu dieser Folie.", folie: f.nr, lehrer_fragt: w.frage.slice(0, GRENZEN.text), erwartete_antwort: w.antwort.slice(0, GRENZEN.text) });
    }
  }
  return out;
}

export type PaketAusPraes = { paket: LernpaketMitSchritten; neu: boolean; folien: number; fragen: number };

/**
 * Das Lernpaket, mit dem Biko diese Präsentation zeigt: ein vorhandenes, das auf sie zeigt, sonst das aus den Folien
 * (einmal gebaut; neu gebaut, wenn die Präsentation oder ihr Vortragstext danach geändert wurde).
 */
export function paketAusPraesentation(praesId: number, o: { fach: string; teacherId: number | null }): PaketAusPraes | { fehler: string } {
  const p = getPraesentation(praesId);
  if (!p || p.status !== "aktiv") return { fehler: "Diese Präsentation gibt es nicht mehr." };
  const zahl = (paket: LernpaketMitSchritten, neu: boolean): PaketAusPraes => ({ paket, neu, folien: new Set(paket.schritte.map((s) => s.folie ?? `s${s.id}`)).size, fragen: paket.schritte.filter((s) => s.lehrer_fragt.trim()).length });
  const da = db().prepare("SELECT id, aus_folien, updated_at FROM lernpakete WHERE praesentation_id = ? AND status <> 'archiviert' ORDER BY aus_folien ASC, id DESC").all(praesId) as { id: number; aus_folien: number; updated_at: string }[];
  for (const r of da) {
    if (r.aus_folien && r.updated_at < p.updated_at) {
      archiviereLernpaket(r.id); // die Präsentation ist neuer: die abgeleiteten Schritte stimmen nicht mehr
      continue;
    }
    const paket = getLernpaket(r.id);
    if (paket?.schritte.length) return zahl(paket, false);
  }
  const schritte = schritteAusFolien(folienText(p));
  if (!schritte.length) return { fehler: "Diese Präsentation kann ich nicht Folie für Folie lesen (keine Folien mit Text gefunden). Zeig sie selbst mit „Am Schülergerät zeigen“." };
  const fach = fachAus(p.fach) || fachAus(o.fach);
  if (!fach) return { fehler: "Bei dieser Präsentation fehlt das Fach. Bitte unter Mehr › Präsentationen eintragen." };
  const skill_ids = p.skill_ids.filter((id) => repo.getSkill(id)?.subject === fach);
  const c = createLernpaket(
    {
      title: `Präsentation: ${p.title}`.slice(0, GRENZEN.titel),
      fach,
      schulart: p.schulart,
      klasse: p.schulart ? p.klasse : null,
      thema: p.thema || p.title,
      skill_ids,
      schwierigkeit: p.schwierigkeit,
      dauer_minuten: Math.min(GRENZEN.dauer, Math.max(5, schritte.length * 2)),
      ziel: "Aus den Folien und dem Vortragstext der Präsentation erstellt, damit Biko sie am Tablet Folie für Folie zeigen kann.",
    },
    o.teacherId,
  );
  if ("fehler" in c) return { fehler: c.fehler[0] ?? "Aus dieser Präsentation konnte ich keine Schritte machen." };
  for (const s of schritte) {
    const r = addSchritt(c.id, s);
    if ("fehler" in r) {
      archiviereLernpaket(c.id);
      return { fehler: `Folie ${s.folie}: ${r.fehler[0] ?? "nicht lesbar"}` };
    }
  }
  db().prepare("UPDATE lernpakete SET praesentation_id = ?, aus_folien = 1 WHERE id = ?").run(praesId, c.id);
  if (o.teacherId) markiereGeprueft(c.id, o.teacherId, { hinweiseGeprueft: true });
  const paket = getLernpaket(c.id);
  return paket ? zahl(paket, true) : { fehler: "Aus dieser Präsentation konnte ich keine Schritte machen." };
}
