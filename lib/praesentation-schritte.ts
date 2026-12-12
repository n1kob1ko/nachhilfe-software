/**
 * Eine hochgeladene Präsentation als Schritte zum Erklären (niko, 12.12.2026: „wie startet Biko die Präsentation?“, gemeint war
 * die fertige Präsentation mit 57 Folien unter Mehr › Präsentationen). „Biko unterrichtet“ erklärt aus den Schritten eines
 * Lernpakets (Text, Frage, erwartete Antwort, Folie). Aus einer Präsentation entsteht darum einmal ein Lernpaket:
 *
 * - je Folie ein Schritt mit der Nummer der Folie;
 * - der Vortragstext der Folie ist der Text des Schritts (ohne die Zeilen „Erwartete Antwort: …“, die dürfen nie aufs Tablet);
 *   hat die Folie keinen Vortragstext, sind es ihre eigenen Zeilen;
 * - steht auf der Folie eine Frage, wird sie zur Frage des Schritts, die erwartete Antwort kommt aus dem Vortragstext
 *   („Erwartete Antwort:“, „Antwort:“ oder „Lösung:“). Eine Frage ohne hinterlegte Antwort wird nur dann zum Tippen
 *   gestellt, wenn die KI Antworten beurteilen kann (`fragenOhneAntwort`); sonst bleibt sie nur auf der Folie stehen.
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

const ANTWORT_ZEILE = /^\s*(?:erwartete\s+antwort|antwort|l(?:ö|oe)sung)\s*:\s*(.*)$/i;

/** Die Schritte zu den Folien (ohne Datenbank). */
export function schritteAusFolien(folien: TextFolie[], o: { fragenOhneAntwort: boolean }): SchrittInput[] {
  const out: SchrittInput[] = [];
  for (const f of folien.slice(0, GRENZEN.schritte)) {
    const antworten: string[] = [];
    const zeilen: string[] = [];
    for (const z of f.notiz.split("\n")) {
      const m = ANTWORT_ZEILE.exec(z);
      if (m) {
        if (m[1].trim()) antworten.push(m[1].trim());
      } else zeilen.push(z);
    }
    const sagt = zeilen.join("\n").trim() || f.punkte.join("\n").trim();
    const antwort = antworten[0] ?? "";
    const frage = f.fragen[0] && (antwort || o.fragenOhneAntwort) ? f.fragen[0] : "";
    if (!f.titel.trim() && !sagt && !frage) continue;
    out.push({
      art: frage ? "frage" : "erklaerung",
      titel: (f.titel.trim() || `Folie ${f.nr}`).slice(0, GRENZEN.titel),
      minuten: 1,
      lehrer_sagt: sagt.slice(0, GRENZEN.text),
      folie: f.nr,
      lehrer_fragt: frage.slice(0, GRENZEN.text),
      erwartete_antwort: frage ? antwort.slice(0, GRENZEN.text) : "",
    });
  }
  return out;
}

export type PaketAusPraes = { paket: LernpaketMitSchritten; neu: boolean; folien: number; fragen: number };

/**
 * Das Lernpaket, mit dem Biko diese Präsentation zeigt: ein vorhandenes, das auf sie zeigt, sonst das aus den Folien
 * (einmal gebaut; neu gebaut, wenn die Präsentation oder ihr Vortragstext danach geändert wurde).
 */
export function paketAusPraesentation(praesId: number, o: { fach: string; teacherId: number | null; fragenOhneAntwort: boolean }): PaketAusPraes | { fehler: string } {
  const p = getPraesentation(praesId);
  if (!p || p.status !== "aktiv") return { fehler: "Diese Präsentation gibt es nicht mehr." };
  const zahl = (paket: LernpaketMitSchritten, neu: boolean): PaketAusPraes => ({ paket, neu, folien: paket.schritte.length, fragen: paket.schritte.filter((s) => s.lehrer_fragt.trim()).length });
  const da = db().prepare("SELECT id, aus_folien, updated_at FROM lernpakete WHERE praesentation_id = ? AND status <> 'archiviert' ORDER BY aus_folien ASC, id DESC").all(praesId) as { id: number; aus_folien: number; updated_at: string }[];
  for (const r of da) {
    if (r.aus_folien && r.updated_at < p.updated_at) {
      archiviereLernpaket(r.id); // die Präsentation ist neuer: die abgeleiteten Schritte stimmen nicht mehr
      continue;
    }
    const paket = getLernpaket(r.id);
    if (paket?.schritte.length) return zahl(paket, false);
  }
  const schritte = schritteAusFolien(folienText(p), o);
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
