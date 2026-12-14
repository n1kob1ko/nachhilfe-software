/**
 * **Biko und der Text von heute** (niko, 14.12.2026, über die Koordination: „Schreib-Weg Textinterpretation“ und „Deutsch und
 * Englisch: Text von heute“). Was Biko tut, solange in der Einheit ein Text geschrieben wird, und danach:
 *
 * 1. **Schreiben**: Ist der Text am Tablet offen oder wurde in den letzten Minuten daran geschrieben, schickt Biko nichts darüber
 *    (Probelauf 12.12.2026, Befund 1: Biko ersetzte die Textansicht durch die nächste Übung). Die Lehrkraft sieht auf der Karte,
 *    wie weit der Text ist: Wörter gegen das Ziel, bei der Textinterpretation der Teil nach dem Schreibplan, Zitate mit und ohne
 *    Zeile, und die Hinweise der App, die etwas zum Nachsehen zeigen.
 * 2. **Abgegeben**: Biko meldet es und wartet auf „Korrigieren“. Die Korrektur startet nur die Lehrkraft (mit dem Häkchen zur
 *    Einwilligung, app/correction-actions.ts), nie Biko.
 * 3. **Korrigiert**: Biko wartet, bis die Lehrkraft die Korrektur dem Kind zeigt („… zeigen“ auf der Korrektur-Seite), höchstens
 *    `ZEIGEN_WARTE_MIN`, und schickt dann die Übung zu allen Fehlern (lib/text-uebung.ts, ohne KI).
 *
 * Am Tablet ändert sich dabei nichts, was nach Biko aussieht. Hier wird nur gelesen; was Biko tut, steht in lib/biko-unterricht.ts.
 */
import { textFehler } from "./einheit-ablauf";
import { parseView } from "./live";
import { hinweiseFor } from "./schreibauftrag";
import { auftragFor } from "./schreibauftrag-store";
import { latestCorrection } from "./text-correction";
import { countWords } from "./text-doc";
import { textUebungPlan } from "./text-uebung";
import { bareText, isStoryKind, quotesOf, schreibplan, wordRange } from "./textinterpretation";
import { getText, nochAufPapier, textDoc, textsForUnit } from "./texts";
import { wortzielAusAufgabe } from "./wortziel";

/** So lange nach dem letzten Speichern gilt ein offener Text noch als „wird gerade geschrieben“. */
export const SCHREIB_AKTIV_MIN = 10;
/** Ein Text, der auf Papier geschrieben wird (noch ohne Foto), hält Biko so lange nach seinem Start an. */
export const PAPIER_MIN = 60;
/** So lange wartet Biko auf „Korrigieren“, danach geht es mit den Übungen weiter. */
export const KORRIGIEREN_WARTE_MIN = 15;
/** So lange wartet Biko, bis die Lehrkraft die fertige Korrektur dem Kind zeigt, dann schickt es die Übung zu den Fehlern trotzdem. */
export const ZEIGEN_WARTE_MIN = 10;

export type SchreibStand = "schreibt" | "abgegeben" | "wird_korrigiert" | "korrigiert" | "gezeigt";

export type SchreibLage = {
  textId: number;
  titel: string;
  /** der Titel zum Nennen in einem Satz: in Anführungszeichen, außer er hat schon welche („Textinterpretation zu „…““) */
  nennung: string;
  stand: SchreibStand;
  /** der Text steht gerade am Tablet */
  amGeraet: boolean;
  /** es wird gerade daran geschrieben (am Tablet offen, vor kurzem gespeichert, oder auf Papier gerade begonnen) */
  aktiv: boolean;
  woerter: number;
  /** der Wortbereich aus dem Schreibauftrag, sonst um das Wortziel der Aufgabe („ca. 120 Wörter“); null: keins */
  ziel: { min: number; max: number } | null;
  /** Textinterpretation: der Teil des Schreibplans, bei dem der Text nach seinen Wörtern etwa steht */
  teil: { nr: number; von: number; titel: string; naechster: string | null } | null;
  /** Zitate im Text (ohne den Titel), davon ohne Zeilen- oder Versangabe; null: der Text braucht keine */
  belege: { zitate: number; ohneZeile: number } | null;
  /** Hinweise der App zum Nachsehen (nur „tipp“, höchstens 3), wie sie auch unter dem Text stehen */
  tipps: string[];
  /** nach der Korrektur: Fehler und die häufigsten Bereiche */
  fehler: number;
  bereiche: string[];
  /** zur Korrektur gibt es eine Übung ohne KI (lib/text-uebung.ts) */
  uebung: boolean;
};

const zeitMs = (s: string) => Date.parse(s.includes("T") ? s : `${s.replace(" ", "T")}Z`);

/**
 * Der Text von heute in dieser Einheit (der zuletzt geschriebene, nicht archiviert, derselbe wie in lib/einheit-ablauf.ts
 * `textFehler`) und wie weit er ist. null: in dieser Einheit wurde noch kein Text geschrieben.
 */
export function schreibLage(unit: { id: number; device_view: string }, now = Date.now()): SchreibLage | null {
  const t = textsForUnit(unit.id)
    .filter((x) => !x.archived_at)
    .at(-1);
  if (!t) return null;
  const text = getText(t.id);
  if (!text) return null;
  const v = parseView(unit.device_view);
  const amGeraet = v.kind === "text" && v.textId === t.id;
  const papier = nochAufPapier(t) && now - zeitMs(t.first_at) < PAPIER_MIN * 60_000;
  const aktiv = t.status !== "fertig" && (amGeraet || papier || now - zeitMs(t.last_at) < SCHREIB_AKTIV_MIN * 60_000);
  const doc = textDoc(text);
  const woerter = countWords(doc);
  const auftrag = auftragFor(t.id);

  let ziel: SchreibLage["ziel"] = null;
  let teil: SchreibLage["teil"] = null;
  let belege: SchreibLage["belege"] = null;
  let tipps: string[] = [];
  if (auftrag) {
    ziel = wordRange(auftrag.target);
    tipps = hinweiseFor(doc, auftrag)
      .filter((h) => h.tone === "tipp" && h.key !== "umfang")
      .map((h) => h.text)
      .slice(0, 3);
    if (auftrag.sorte === "textinterpretation") {
      const plan = schreibplan(auftrag.target, isStoryKind(auftrag.kind) ? auftrag.kind : "Kurzgeschichte", auftrag.aufbau);
      let summe = 0;
      let i = plan.length - 1;
      for (let k = 0; k < plan.length; k++) {
        summe += plan[k].words;
        if (woerter < summe) {
          i = k;
          break;
        }
      }
      teil = { nr: i + 1, von: plan.length, titel: plan[i].title, naechster: plan[i + 1]?.title ?? null };
    }
    const namen = [auftrag.title, auftrag.medium].map(bareText).filter(Boolean);
    const zitate = quotesOf(doc).filter((q) => bareText(q.text) && !namen.includes(bareText(q.text)));
    if (auftrag.sorte === "textinterpretation" || zitate.length) belege = { zitate: zitate.length, ohneZeile: zitate.filter((q) => !q.hasRef).length };
  } else {
    const z = wortzielAusAufgabe(text.prompt);
    if (z) ziel = { min: Math.round(z * 0.9), max: Math.round(z * 1.1) };
  }

  let stand: SchreibStand = "schreibt";
  let fehler = 0;
  let bereiche: string[] = [];
  let uebung = false;
  if (t.status === "fertig") {
    const tf = textFehler(unit.id);
    const k = tf?.textId === t.id ? tf.korrektur : "keine";
    if (k === "laeuft") stand = "wird_korrigiert";
    else if (k === "fertig") {
      stand = latestCorrection(t.id)?.shared_at ? "gezeigt" : "korrigiert";
      fehler = tf!.fehler;
      bereiche = tf!.bereiche.slice(0, 3).map((b) => b.label);
      uebung = textUebungPlan(unit.id) !== null;
    } else stand = "abgegeben";
  }
  const titel = t.title || "Text";
  return { textId: t.id, titel, nennung: /[„“"»«]/.test(titel) ? titel : `„${titel}“`, stand, amGeraet, aktiv, woerter, ziel, teil, belege, tipps, fehler, bereiche, uebung };
}

/** Wie weit der Text ist, in einem Satz für die Karte und das Protokoll: „412 von 540–660 Wörtern · etwa bei Teil 3 von 6“. */
export function schreibZeile(s: SchreibLage): string {
  const w = s.ziel ? `${s.woerter.toLocaleString("de-AT")} von ${s.ziel.min.toLocaleString("de-AT")}–${s.ziel.max.toLocaleString("de-AT")} Wörtern` : `${s.woerter.toLocaleString("de-AT")} ${s.woerter === 1 ? "Wort" : "Wörter"}`;
  const teil = s.teil ? ` · nach dem Schreibplan etwa bei Teil ${s.teil.nr} von ${s.teil.von}: ${s.teil.titel}` : "";
  const belege = s.belege && s.belege.zitate ? ` · ${s.belege.zitate} ${s.belege.zitate === 1 ? "Zitat" : "Zitate"}${s.belege.ohneZeile ? `, ${s.belege.ohneZeile} ohne Zeile` : ", alle mit Zeile"}` : s.belege ? " · noch kein Zitat" : "";
  return `${w}${teil}${belege}`;
}

