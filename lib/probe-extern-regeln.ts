/**
 * Die Regeln der **eigenen Probeschularbeit** (lib/probe-extern.ts) ohne Datenbank, damit auch die Prüfansicht im Browser sie
 * benutzt: was eine Zeile ist (eine Teilaufgabe), wie Nummern verglichen werden, wie Angabe und Musterlösung über die Nummer
 * zusammenkommen, wie ein Text mit gespeichertem Text (PDF mit Textebene, eingefügter Text) ohne KI in Aufgaben zerfällt und
 * was vor „Übernehmen“ stimmen muss.
 *
 * Nie erfunden: eine Teilaufgabe ohne gefundene Lösung ist „Lösung fehlt“, eine unklare Nummer ist „unsicher“ und muss vor
 * „Übernehmen“ geprüft werden. Punkte stehen nur da, wenn sie auf dem Blatt stehen; sonst trägt sie die Lehrkraft ein.
 */
import { PUNKTE_MAX } from "./probeschularbeit-regeln";

/** So viele Teilaufgaben hat eine Probeschularbeit höchstens. */
export const MAX_TEILAUFGABEN = 40;
/** So viele Seiten oder Dateien je Feld (Angabe, Musterlösung). */
export const MAX_DATEIEN = 4;
export const GRENZEN = { nummer: 8, einleitung: 2_000, text: 2_000, loesung: 3_000, titel: 100, grund: 200 } as const;

/** Eine Teilaufgabe der Prüfansicht: Aufgabe | Teilaufgabe | Text | Punkte | Musterlösung | Fähigkeit. */
export type ProbeZeile = {
  /** die Nummer der Aufgabe, wie auf dem Blatt („1“, „2“) */
  aufgabe: string;
  /** die Teilaufgabe („a“, „b“); leer, wenn die Aufgabe keine hat */
  teil: string;
  /** der Text der Aufgabe vor ihren Teilaufgaben (gilt für alle ihre Zeilen); leer, wenn es keinen gibt */
  einleitung: string;
  /** der Text der Teilaufgabe, wortgetreu */
  text: string;
  /** Punkte, wenn sie auf dem Blatt stehen oder die Lehrkraft sie einträgt; sonst null */
  punkte: number | null;
  /** die erwartete Antwort aus der Musterlösung; leer = Lösung fehlt (dann bewertet nur die Lehrkraft) */
  loesung: string;
  skillId: string | null;
  /** die Fähigkeit ist nur vorgeschlagen (Lesung oder Wörter), nicht gewählt */
  skillVorschlag?: boolean;
  /** Nummer oder Zuordnung unklar: muss vor „Übernehmen“ geprüft werden */
  unsicher: boolean;
  /** warum die Zeile unsicher ist */
  grund: string;
};

export type ProbeVorschlag = { titel: string; zeilen: ProbeZeile[]; hinweise: string[] };

/** Was eine Lesung der Angabe ergibt (KI oder Text), vor der Zuordnung der Lösungen. */
export type AngabeGelesen = {
  titel: string | null;
  aufgaben: { nr: string; einleitung: string; teile: { teil: string; text: string; punkte: number | null; faehigkeit?: string | null; unsicher?: boolean; zeile?: number }[]; unsicher: boolean; grund: string }[];
  unsicher: string[];
};
/** Was eine Lesung der Musterlösung ergibt (KI oder Text). */
export type LoesungGelesen = { loesungen: { nr: string; teil: string; loesung: string; unsicher: boolean }[]; unsicher: string[] };

const eineZeile = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
/** Mehrzeiliger Text: Zeilen bleiben, Leerraum am Rand und mehr als eine Leerzeile nicht. */
export const absatz = (s: unknown, max: number) =>
  String(s ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((z) => z.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);

// ---------- Nummern ----------

/**
 * Eine Nummer wie gedruckt → Aufgabe und Teilaufgabe: „Aufgabe 2“ → 2, „3b)“ → 3 b, „1.a“ → 1 a, „4.2“ → 4 2. Null, wenn sie
 * nicht eindeutig ist (leer, nur ein Buchstabe, mehr als eine Nummer).
 */
export function nummerVon(nr: string, teil = ""): { aufgabe: string; teil: string } | null {
  const n = eineZeile(nr, 40)
    .toLowerCase()
    .replace(/^(aufgabe|aufg\.?|beispiel|bsp\.?|nr\.?|nummer|frage)\s*/, "")
    .replace(/[\s:]+$/, "");
  const m = /^(\d{1,3})\s*[.)]?\s*(?:\(?([a-z]|\d{1,2})\)?\s*[.)]?)?$/.exec(n);
  if (!m) return null;
  const t = teilVon(teil);
  if (m[2] && t && m[2] !== t) return null;
  return { aufgabe: String(Number(m[1])), teil: m[2] ?? t };
}

/** „a)“, „(b)“, „B“ → „a“, „b“; „2.“ → „2“; sonst leer. */
export const teilVon = (t: string) => {
  const m = /^\(?([a-z]|\d{1,2})\)?\.?$/.exec(eineZeile(t, 8).toLowerCase());
  return m ? m[1] : "";
};

/** „1a“, „2“: wie die Zeile in der Liste und auf dem Gerät heißt. */
export const nummerText = (z: Pick<ProbeZeile, "aufgabe" | "teil">) => `${z.aufgabe}${z.teil}`;
const schluessel = (aufgabe: string, teil: string) => `${aufgabe}|${teil}`;

/** Reihenfolge des Blatts: nach der Nummer der Aufgabe, dann der Teilaufgabe (a vor b, 2 vor 10). */
export function nachNummer<T extends Pick<ProbeZeile, "aufgabe" | "teil">>(zeilen: T[]): T[] {
  const zahl = (s: string) => (/^\d+$/.test(s) ? Number(s) : Number.POSITIVE_INFINITY);
  return [...zeilen].sort((x, y) => zahl(x.aufgabe) - zahl(y.aufgabe) || x.aufgabe.localeCompare(y.aufgabe) || zahl(x.teil) - zahl(y.teil) || x.teil.localeCompare(y.teil));
}

/** Unsichere Zeilen zuerst, sonst in der Reihenfolge des Blatts; beim Bearbeiten springt nichts. */
export const unsichereZuerst = <T extends Pick<ProbeZeile, "unsicher">>(zeilen: T[]): T[] => [...zeilen.filter((z) => z.unsicher), ...zeilen.filter((z) => !z.unsicher)];

/** Punkte: halbe Punkte, von 0,5 bis PUNKTE_MAX; sonst null. */
export function punkteVon(x: unknown): number | null {
  const n = typeof x === "string" ? Number(x.trim().replace(",", ".")) : x;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  const p = Math.round(n * 2) / 2;
  return p >= 0.5 && p <= PUNKTE_MAX ? p : null;
}

// ---------- Angabe und Musterlösung zusammen ----------

/**
 * Aus der gelesenen Angabe die Zeilen (eine je Teilaufgabe) und aus der gelesenen Musterlösung die erwartete Antwort je Nummer.
 * Nichts wird erfunden: ohne Lösung zu dieser Nummer bleibt das Feld leer („Lösung fehlt“); eine unklare oder doppelte Nummer,
 * eine Lösung nur zur ganzen Aufgabe (oder nur zu Teilen einer Aufgabe ohne Teile) und alles, was die Lesung selbst unsicher
 * nennt, wird „unsicher“. `skill` schlägt eine Fähigkeit vor (aus der Lesung, nur aus der Liste; sonst nach den Wörtern).
 */
export function zeilenAusLesung(
  angabe: AngabeGelesen,
  loesung: LoesungGelesen | null,
  o: { erlaubt: Set<string>; skill?: (text: string) => string | null } = { erlaubt: new Set() },
): ProbeVorschlag {
  const hinweise: string[] = [];
  const zeilen: ProbeZeile[] = [];
  for (const a of angabe.aufgaben) {
    const kopf = nummerVon(a.nr);
    const einleitung = absatz(a.einleitung, GRENZEN.einleitung);
    const teile = a.teile.length ? a.teile : einleitung ? [{ teil: "", text: "", punkte: null }] : [];
    for (const t of teile) {
      const n = kopf ? nummerVon(kopf.aufgabe, t.teil || kopf.teil) : null;
      let text = absatz(t.text, GRENZEN.text);
      let einl = einleitung;
      // a task without parts: its whole text is the row's text
      if (!text && einl && teile.length === 1) [text, einl] = [einl, ""];
      if (!text) continue;
      const gruende: string[] = [];
      if (!n) gruende.push(`Nummer unklar („${eineZeile(`${a.nr} ${t.teil}`, 20)}“)`);
      if (a.unsicher) gruende.push(eineZeile(a.grund, GRENZEN.grund) || "Die Lesung ist unsicher.");
      else if (t.unsicher) gruende.push("Nicht sicher lesbar.");
      const vorschlag = t.faehigkeit && o.erlaubt.has(t.faehigkeit) ? t.faehigkeit : (o.skill?.(`${einl} ${text}`) ?? null);
      zeilen.push({
        aufgabe: n?.aufgabe ?? "",
        teil: n?.teil ?? "",
        einleitung: einl,
        text,
        punkte: punkteVon(t.punkte),
        loesung: "",
        skillId: vorschlag && o.erlaubt.has(vorschlag) ? vorschlag : null,
        skillVorschlag: Boolean(vorschlag && o.erlaubt.has(vorschlag)),
        unsicher: gruende.length > 0,
        grund: gruende.join(" "),
      });
    }
  }
  // the same number twice: unsure, never merged
  const zaehler = new Map<string, number>();
  for (const z of zeilen) zaehler.set(schluessel(z.aufgabe, z.teil), (zaehler.get(schluessel(z.aufgabe, z.teil)) ?? 0) + 1);
  for (const z of zeilen)
    if (z.aufgabe && (zaehler.get(schluessel(z.aufgabe, z.teil)) ?? 0) > 1) {
      z.unsicher = true;
      z.grund = [z.grund, `Die Nummer ${nummerText(z)} steht mehrmals.`].filter(Boolean).join(" ");
    }
  if (zeilen.length > MAX_TEILAUFGABEN) hinweise.push(`Nur die ersten ${MAX_TEILAUFGABEN} Teilaufgaben übernommen.`);
  const liste = zeilen.slice(0, MAX_TEILAUFGABEN);

  if (loesung) loesungenZuordnen(liste, loesung, hinweise);
  for (const u of angabe.unsicher.slice(0, 3)) {
    const t = eineZeile(u, 140);
    if (t) hinweise.push(`Angabe unsicher: ${t}`);
  }
  if (!liste.length) hinweise.push("Keine Aufgaben gefunden. Bitte selbst eintragen.");
  const ohnePunkte = liste.filter((z) => z.punkte == null).length;
  if (ohnePunkte) hinweise.push(ohnePunkte === liste.length ? "Auf dem Blatt stehen keine Punkte. Bitte eintragen." : ohnePunkte === 1 ? "Bei einer Teilaufgabe stehen keine Punkte. Bitte eintragen." : `Bei ${ohnePunkte} Teilaufgaben stehen keine Punkte. Bitte eintragen.`);
  const gelb = liste.filter((z) => z.unsicher).length;
  if (gelb) hinweise.push(gelb === 1 ? "Eine Zeile ist unsicher und steht oben." : `${gelb} Zeilen sind unsicher und stehen oben.`);
  return { titel: eineZeile(angabe.titel, GRENZEN.titel), zeilen: unsichereZuerst(nachNummer(liste)), hinweise };
}

/**
 * Nur die Musterlösung, die Tabelle steht schon (Angabe aus dem PDF gelesen oder eingetragen): die Lösungen kommen über die
 * Nummer in die Zeilen, wie beim Lesen. Was zu keiner Nummer passt, bleibt wie es war; nichts wird erfunden.
 */
export function loesungenEinfuegen<T extends ProbeZeile>(zeilen: T[], loesung: LoesungGelesen): { zeilen: T[]; hinweise: string[] } {
  const liste = zeilen.map((z) => ({ ...z }));
  const hinweise: string[] = [];
  loesungenZuordnen(liste, loesung, hinweise);
  return { zeilen: unsichereZuerst(liste), hinweise };
}

/**
 * Ein Vorschlag nach den Wörtern nur, wenn er eindeutig vorne liegt: die beste Fähigkeit der Schularbeit (`erlaubt`) und keine
 * andere Fähigkeit mit gleich vielen oder mehr Punkten. „Berechne 3/4 + 1/8“ trifft „berechnen“ bei Prozentwert, Prozentsatz und
 * Grundwert gleich gut: dann keiner, die Lehrkraft wählt. Ein falscher Vorschlag zählte sonst für den Lernstand.
 */
export function eindeutigeFaehigkeit(treffer: { id: string; score: number; via: string }[], erlaubt: Set<string>): string | null {
  const faehig = treffer.filter((t) => t.via === "faehigkeit");
  const best = faehig.find((t) => erlaubt.has(t.id));
  if (!best) return null;
  return faehig.every((t) => t === best || t.score < best.score) ? best.id : null;
}

/** Die gelesene Musterlösung je Nummer in die Zeilen (ändert `liste`); was nicht passt, steht in `hinweise`. */
function loesungenZuordnen(liste: ProbeZeile[], loesung: LoesungGelesen, hinweise: string[]) {
  const loes = new Map<string, { text: string[]; unsicher: boolean }>();
  const unklar: string[] = [];
  for (const l of loesung.loesungen) {
    const n = nummerVon(l.nr, l.teil);
    const text = absatz(l.loesung, GRENZEN.loesung);
    if (!text) continue;
    if (!n) {
      unklar.push(eineZeile(`${l.nr}${l.teil}`, 12));
      continue;
    }
    const k = schluessel(n.aufgabe, n.teil);
    const da = loes.get(k);
    loes.set(k, { text: [...(da?.text ?? []), text], unsicher: Boolean(da) || l.unsicher || (da?.unsicher ?? false) });
  }
  const benutzt = new Set<string>();
  for (const z of liste) {
    const k = schluessel(z.aufgabe, z.teil);
    const genau = loes.get(k);
    if (genau) {
      benutzt.add(k);
      z.loesung = genau.text.join("\n").slice(0, GRENZEN.loesung);
      if (genau.unsicher) markiere(z, genau.text.length > 1 ? `Zur Nummer ${nummerText(z)} stehen mehrere Lösungen.` : "Die Lösung ist nicht sicher lesbar.");
      continue;
    }
    // the solution only for the whole task (the sheet has parts): taken over for each part, but unsure
    const ganze = z.teil ? loes.get(schluessel(z.aufgabe, "")) : undefined;
    if (ganze) {
      benutzt.add(schluessel(z.aufgabe, ""));
      z.loesung = ganze.text.join("\n").slice(0, GRENZEN.loesung);
      markiere(z, `Die Musterlösung nennt nur Aufgabe ${z.aufgabe}, nicht die Teilaufgabe ${z.teil}. Bitte aufteilen.`);
      continue;
    }
    // parts in the solution, none in the sheet: together, but unsure
    const teile = z.teil ? [] : [...loes].filter(([key]) => key.startsWith(`${z.aufgabe}|`) && key !== k);
    if (teile.length) {
      for (const [key] of teile) benutzt.add(key);
      z.loesung = teile.map(([key, v]) => `${key.split("|")[1]}) ${v.text.join("\n")}`).join("\n").slice(0, GRENZEN.loesung);
      markiere(z, `Die Musterlösung hat Teilaufgaben, die Angabe bei Aufgabe ${z.aufgabe} nicht.`);
    }
  }
  const fremd = [...loes.keys()].filter((k) => !benutzt.has(k)).map((k) => k.replace("|", ""));
  if (fremd.length) hinweise.push(`In der Musterlösung steht auch ${fremd.slice(0, 6).join(", ")}${fremd.length > 6 ? " …" : ""}, aber dazu gibt es keine Aufgabe. Bitte prüfen.`);
  if (unklar.length) hinweise.push(`Lösungen ohne klare Nummer: ${unklar.slice(0, 4).join(", ")}. Bitte selbst zuordnen.`);
  const fehlt = liste.filter((z) => !z.loesung).length;
  if (fehlt) hinweise.push(fehlt === 1 ? "Bei einer Teilaufgabe fehlt die Lösung. Diese bewertest nur du." : `Bei ${fehlt} Teilaufgaben fehlt die Lösung. Diese bewertest nur du.`);
  for (const u of loesung.unsicher.slice(0, 3)) {
    const t = eineZeile(u, 140);
    if (t) hinweise.push(`Musterlösung unsicher: ${t}`);
  }
}

function markiere(z: ProbeZeile, grund: string) {
  z.unsicher = true;
  z.grund = [z.grund, grund].filter(Boolean).join(" ");
}

// ---------- ohne KI: Text mit Nummern ----------

const AUFGABE_WORT = /^(?:aufgabe|aufg\.|beispiel|bsp\.?|nr\.)\s*(\d{1,2})\s*[.:)]?\s*(.*)$/i;
/** „2. …“, „2) …“ und „2.) …“ (wie auf vielen Schularbeiten); nach „.)“ darf der Text gleich folgen */
const AUFGABE_ZAHL = /^(\d{1,2})\s*(?:\.\s*\)\s*|[.)]\s+)(.*)$/;
/** „2a) …“, „2. a) …“, „2.) a) …“ */
const AUFGABE_MIT_TEIL = /^(\d{1,2})\s*\.?\s*\)?\s*([a-h])\)\s*(.*)$/i;
/** die Nummer im Stil „2.)“: hat ein Blatt mindestens zwei davon, beginnt eine Aufgabe nur so (oder mit „Aufgabe 2“) */
const PUNKT_KLAMMER = /^\d{1,2}\s*\.\s*\)/;
const TEIL = /^\(?([a-h])\)\s*(.*)$/i;
const PUNKTE_KLAMMER = /[([]\s*(\d{1,2}(?:[,.]5)?)\s*(?:p|pkt|punkte?)\.?\s*[)\]]/i;
const PUNKTE_ENDE = /(?:^|\s)(\d{1,2}(?:[,.]5)?)\s*(?:p|pkt|punkte?)\.?\s*$/i;
/**
 * Punkte als Kästchen „/ 3“ am Zeilenende (erreicht … von 3), wie auf vielen Schularbeiten: nur allein in der Zeile oder nach
 * „Ergebnis:“, „D =“, einem Satzende oder einer Klammer, damit ein Bruch („x / 2“) nie als Punkte gilt.
 */
const PUNKTE_SCHRAEG = /(^|[:=.!?)…_]\s*)\/\s*(\d{1,2}(?:[,.]5)?)\s*(?:p|pkt|punkte?)?\.?\s*$/i;
/** Eine Zeile wie „2. Schularbeit, am 16.12.“ vor der ersten Aufgabe ist der Kopf, keine Aufgabe. */
const KOPF_WORT = /^(?:schularbeit|klassenarbeit|test|lernzielkontrolle|wiederholung|haus(?:ü|ue)bung|probe|mathematik|deutsch|englisch|klasse|semester|pr(?:ü|ue)fung|mitarbeit|lernkontrolle|stunden?wiederholung|kompetenzcheck)/i;

/** Punkte am Ende oder in Klammern („(3 P)“, „[2 Punkte]“, „… 4 Pkt.“, „Ergebnis: / 3“) heraus; der Rest ist Text. */
export function punkteAusZeile(zeile: string): { text: string; punkte: number | null } {
  const k = PUNKTE_KLAMMER.exec(zeile);
  if (k) return { text: (zeile.slice(0, k.index) + zeile.slice(k.index + k[0].length)).replace(/\s{2,}/g, " ").trim(), punkte: punkteVon(k[1]) };
  const e = PUNKTE_ENDE.exec(zeile);
  if (e) return { text: zeile.slice(0, e.index).trim(), punkte: punkteVon(e[1]) };
  const s = PUNKTE_SCHRAEG.exec(zeile);
  if (s) return { text: (zeile.slice(0, s.index) + s[1]).trim(), punkte: punkteVon(s[2]) };
  return { text: zeile, punkte: null };
}

/** Zeilen zu einem Text: in einem Absatz mit Leerzeichen, ein Trennstrich am Zeilenende vor einem kleinen Buchstaben fällt weg. */
function fuege(alt: string, neu: string): string {
  if (!alt) return neu;
  if (!neu) return `${alt}\n`;
  if (alt.endsWith("\n")) return alt + neu;
  if (/\p{Ll}-$/u.test(alt) && /^\p{Ll}/u.test(neu)) return alt.slice(0, -1) + neu;
  return `${alt} ${neu}`;
}

/** Die Punktetabelle eines Deckblatts: „Aufgabe 1 2 3 … 8“, darunter „Punkte 3 1 6 … (24)“; Nummer → Punkte. */
export type PunkteTabelle = Map<number, number>;

/** „Aufgabe 1 2 3 4“ (mindestens drei Nummern ab 1 der Reihe nach, am Ende vielleicht „Summe“): die Nummern, sonst null. */
function tabellenKopf(z: string): number[] | null {
  const m = /^(?:aufgaben?|aufg\.|beispiele?|bsp\.?|nr\.?)\s*((?:\d{1,2}\s*){3,})(?:\s*(?:summe|gesamt|ges\.?|σ|Σ))?\s*$/iu.exec(z);
  if (!m) return null;
  const n = m[1].trim().split(/\s+/).map(Number);
  return n.every((x, i) => x === i + 1) ? n : null;
}

/** „Punkte 3 1 6 2“ (vielleicht mit der Summe am Ende): die Punkte je Nummer, sonst null. */
function tabellenPunkte(z: string, nummern: number[]): PunkteTabelle | null {
  const m = /^(?:punkte|pkt\.?|max(?:imal)?\.?(?:\s+punkte)?|m(?:ö|oe)gliche\s+punkte)\s*[:]?\s*((?:\d{1,2}(?:[,.]5)?\s*){2,})$/i.exec(z);
  if (!m) return null;
  const p = m[1].trim().split(/\s+/).map((x) => Number(x.replace(",", ".")));
  if (p.length !== nummern.length && p.length !== nummern.length + 1) return null;
  if (p.length === nummern.length + 1 && Math.abs(p.slice(0, -1).reduce((s, x) => s + x, 0) - p[p.length - 1]) > 1e-9) return null;
  const out: PunkteTabelle = new Map();
  nummern.forEach((nr, i) => {
    const v = punkteVon(p[i]);
    if (v != null) out.set(nr, v);
  });
  return out.size ? out : null;
}

/**
 * Der Notenschlüssel eines Blatts in Punkten („Sehr gut: ab 22 Punkten, Gut: ab 19 …, Genügend: ab 12“): ab wie vielen Punkten
 * es Sehr gut, Gut, Befriedigend und Genügend gibt. Steht er nicht vollständig und absteigend da, null (dann gilt der eigene).
 */
export function liesPunkteSchluessel(zeilen: string[]): [number, number, number, number] | null {
  const text = zeilen.join(" ").replace(/\s+/g, " ");
  const namen = [/sehr\s+gut/i, /(?<!sehr\s)(?<![\p{L}])gut(?![\p{L}])/iu, /befriedigend/i, /(?<!nicht\s)(?<![\p{L}])gen(?:ü|ue)gend/iu];
  const out: number[] = [];
  for (const n of namen) {
    const m = n.exec(text);
    if (!m) return null;
    // the numbers right after the name („ab 22“, „24–22“, „22 – 24 Punkte“): the smallest is where the grade starts
    const nach = text.slice(m.index + m[0].length, m.index + m[0].length + 30);
    const zahlen = [...nach.replace(/^[\s:(\-–]*/, "").matchAll(/^(?:ab\s*)?(\d{1,3}(?:[,.]5)?)(?:\s*(?:[-–]|bis)\s*(\d{1,3}(?:[,.]5)?))?/gi)][0];
    if (!zahlen) return null;
    const werte = [zahlen[1], zahlen[2]].filter(Boolean).map((x) => Number(x.replace(",", ".")));
    out.push(Math.min(...werte));
  }
  return out.every((x, i) => i === 0 || x < out[i - 1]) ? (out as [number, number, number, number]) : null;
}

/**
 * Ein Text mit Nummern (aus einem PDF mit Textebene oder eingefügt) → Aufgaben mit Teilaufgaben, ohne KI. Eine Aufgabe beginnt
 * mit „Aufgabe 2“, „2.“, „2)“ oder „2.)“, eine Teilaufgabe mit „a)“, „2a)“ oder „2.) a)“; Punkte („(3 P)“, „/ 3“) werden
 * herausgelesen. Eine Zahl am Zeilenanfang gilt nur als neue Aufgabe, wenn sie die nächste ist; sonst gehört die Zeile zum Text
 * davor. Hat das Blatt Nummern wie „2.)“, zählt nur dieser Stil (ein „2. Schularbeit“ im Kopf ist dann keine Aufgabe). Was vor der
 * ersten Aufgabe steht (Kopf mit Name, Klasse, Datum, die Punktetabelle des Deckblatts), fällt weg; die erste Zeile ist der Titel.
 * `bekannt`: die Nummern der Angabe (für die Musterlösung): eine davon gilt auch nach einer Lücke als neue Aufgabe („1a) … 3) …“,
 * wenn die Lösung zu 2 fehlt). `tabelle`: die Punkte je Aufgabe aus der Tabelle des Deckblatts; `zeile` je Teil: die Zeile (Index
 * in `zeilen`), in der er beginnt.
 */
export function liesTextMitNummern(zeilen: string[], bekannt?: Set<number>): AngabeGelesen & { tabelle: PunkteTabelle | null } {
  type Teil = { teil: string; text: string; punkte: number | null; zeile: number };
  type Aufgabe = { nr: string; einleitung: string; teile: Teil[]; unsicher: boolean; grund: string; punkte: number | null; zeile: number };
  const aufgaben: Aufgabe[] = [];
  let titel: string | null = null;
  let akt: Aufgabe | null = null;
  let teil: Teil | null = null;
  let tabelle: PunkteTabelle | null = null;
  let tabellenNummern: number[] | null = null;
  const nurPunktKlammer = zeilen.filter((z) => PUNKT_KLAMMER.test(z.replace(/\s+/g, " ").trim())).length >= 2;
  const zuText = (roh: string) => {
    const { text, punkte } = punkteAusZeile(roh);
    if (teil) {
      teil.text = fuege(teil.text, text);
      if (punkte != null) teil.punkte = punkte;
    } else if (akt) {
      akt.einleitung = fuege(akt.einleitung, text);
      // points next to a task: its own, if it never gets parts
      if (punkte != null) akt.punkte = punkte;
    }
  };
  const neueAufgabe = (nr: number, rest: string, sicher: boolean, zeile: number) => {
    akt = { nr: String(nr), einleitung: "", teile: [], unsicher: !sicher, grund: sicher ? "" : "Die Nummer folgt nicht auf die vorige.", punkte: null, zeile };
    aufgaben.push(akt);
    teil = null;
    zuText(rest);
  };
  const neuerTeil = (a: Aufgabe, t: string, rest: string, zeile: number) => {
    teil = { teil: t.toLowerCase(), text: "", punkte: null, zeile };
    a.teile.push(teil);
    zuText(rest);
  };
  zeilen.forEach((roh, i) => {
    const z = roh.replace(/\s+/g, " ").trim();
    const a = akt as Aufgabe | null;
    if (!z) {
      zuText("");
      return;
    }
    // the point table of a cover page: „Aufgabe 1 2 3 …“, then „Punkte 3 1 6 …“
    const kopf = tabellenKopf(z);
    if (kopf) {
      tabellenNummern = kopf;
      return;
    }
    if (tabellenNummern) {
      const p = tabellenPunkte(z, tabellenNummern);
      tabellenNummern = null;
      if (p) {
        tabelle ??= p;
        return;
      }
    }
    const erwartet = a ? Number(a.nr) + 1 : null;
    const naechste = (n: number) => erwartet === null || n === erwartet || Boolean(bekannt?.has(n) && n > Number(a!.nr));
    const stil = !nurPunktKlammer || PUNKT_KLAMMER.test(z);
    const wort = AUFGABE_WORT.exec(z);
    const mitTeil = stil ? AUFGABE_MIT_TEIL.exec(z) : null;
    const zahl = stil ? AUFGABE_ZAHL.exec(z) : null;
    const teilM = TEIL.exec(z);
    if (wort) neueAufgabe(Number(wort[1]), wort[2], naechste(Number(wort[1])), i);
    else if (mitTeil && (naechste(Number(mitTeil[1])) || Number(mitTeil[1]) === Number(a?.nr))) {
      if (!a || Number(mitTeil[1]) !== Number(a.nr)) neueAufgabe(Number(mitTeil[1]), "", true, i);
      neuerTeil(akt!, mitTeil[2], mitTeil[3], i);
    } else if (zahl && naechste(Number(zahl[1])) && !(!a && KOPF_WORT.test(zahl[2]))) neueAufgabe(Number(zahl[1]), zahl[2], true, i);
    else if (teilM && a && naechsterTeil(a.teile, teilM[1])) neuerTeil(a, teilM[1], teilM[2], i);
    else if (a) zuText(z);
    else titel ??= z;
  });
  return {
    titel,
    tabelle,
    aufgaben: aufgaben.map((x) => {
      const einleitung = x.einleitung.trim();
      const teile = x.teile.map((t) => ({ ...t, text: t.text.trim() }));
      const ausTabelle = tabelle?.get(Number(x.nr)) ?? null;
      // a task without parts: one row with its whole text and its points (or those of the cover page's table)
      return teile.length
        ? { nr: x.nr, einleitung, teile: teilPunkte(teile, ausTabelle, x.punkte), unsicher: x.unsicher, grund: x.grund }
        : { nr: x.nr, einleitung: "", teile: einleitung ? [{ teil: "", text: einleitung, punkte: x.punkte ?? ausTabelle, zeile: x.zeile }] : [], unsicher: x.unsicher, grund: x.grund };
    }),
    unsicher: [],
  };
}

/**
 * Die Punkte der Teilaufgaben, wenn die Tabelle des Deckblatts die Summe der Aufgabe nennt (`gesamt`): stimmen die gelesenen schon
 * mit ihr überein und fehlen welche, war das letzte Kästchen die Summe der ganzen Aufgabe (sie wird gleich verteilt); fehlen welche
 * und bleibt etwas übrig, bekommen die fehlenden den Rest zu gleichen Teilen. Halbe Punkte; was nicht aufgeht, bleibt leer.
 */
function teilPunkte<T extends { punkte: number | null }>(teile: T[], gesamt: number | null, aufgabe: number | null): T[] {
  // points next to the task's number line, before its parts: the sum of the whole task
  const summe = gesamt ?? aufgabe;
  if (summe == null || teile.every((t) => t.punkte != null)) return teile;
  const bekannt = teile.reduce((s, t) => s + (t.punkte ?? 0), 0);
  const fehlen = teile.filter((t) => t.punkte == null).length;
  const halb = (x: number) => Math.round(x * 2) / 2;
  if (Math.abs(bekannt - summe) < 1e-9 || bekannt === 0) {
    const je = halb(summe / teile.length);
    return je * teile.length === summe && je >= 0.5 ? teile.map((t) => ({ ...t, punkte: je })) : teile;
  }
  if (bekannt < summe) {
    const je = halb((summe - bekannt) / fehlen);
    return je * fehlen === summe - bekannt && je >= 0.5 ? teile.map((t) => (t.punkte == null ? { ...t, punkte: je } : t)) : teile;
  }
  return teile;
}

/** Ob `t` die nächste Teilaufgabe ist (a, dann b …); ein „a)“ mitten im Text einer Teilaufgabe b ist keine neue. */
function naechsterTeil(teile: { teil: string }[], t: string): boolean {
  const c = t.toLowerCase().charCodeAt(0);
  const zuletzt = teile.length ? teile[teile.length - 1].teil.charCodeAt(0) : 96;
  return c === zuletzt + 1;
}

/** Die Musterlösung als Text mit Nummern → je Nummer die Lösung (wie die Angabe gelesen, der Text ist die Lösung). */
export function liesLoesungMitNummern(zeilen: string[], bekannt?: Set<number>): LoesungGelesen {
  const g = liesTextMitNummern(zeilen, bekannt);
  const loesungen: LoesungGelesen["loesungen"] = [];
  for (const a of g.aufgaben) {
    const echteTeile = a.teile.filter((t) => t.teil);
    if (!echteTeile.length) {
      const text = [a.einleitung, ...a.teile.map((t) => t.text)].filter(Boolean).join("\n");
      loesungen.push({ nr: a.nr, teil: "", loesung: text, unsicher: a.unsicher });
    } else for (const t of echteTeile) loesungen.push({ nr: a.nr, teil: t.teil, loesung: t.text, unsicher: a.unsicher });
  }
  return { loesungen, unsicher: [] };
}

// ---------- Übernehmen ----------

/** Was vor „Übernehmen“ stimmen muss; leer, wenn alles passt. Ohne Lösung geht es (dann bewertet nur die Lehrkraft). */
export function fehlerVorUebernehmen(zeilen: ProbeZeile[], erlaubt?: Set<string>): string[] {
  const f: string[] = [];
  if (!zeilen.length) return ["Bitte mindestens eine Teilaufgabe eintragen."];
  if (zeilen.length > MAX_TEILAUFGABEN) f.push(`Höchstens ${MAX_TEILAUFGABEN} Teilaufgaben.`);
  const unsicher = zeilen.filter((z) => z.unsicher).length;
  if (unsicher) f.push(unsicher === 1 ? "Eine Zeile ist noch unsicher. Bitte prüfen und „Passt so“ tippen." : `${unsicher} Zeilen sind noch unsicher. Bitte prüfen und „Passt so“ tippen.`);
  if (zeilen.some((z) => !/^\d{1,3}$/.test(z.aufgabe.trim()))) f.push("Jede Zeile braucht die Nummer der Aufgabe (1, 2, 3 …).");
  if (zeilen.some((z) => z.teil.trim() && !teilVon(z.teil))) f.push("Eine Teilaufgabe ist ein Buchstabe (a, b, c …) oder leer.");
  if (zeilen.some((z) => !z.text.trim())) f.push("Bei einer Teilaufgabe fehlt der Text.");
  const ohnePunkte = zeilen.filter((z) => punkteVon(z.punkte) == null).length;
  if (ohnePunkte) f.push(ohnePunkte === 1 ? `Bei einer Teilaufgabe fehlen die Punkte (0,5 bis ${PUNKTE_MAX}).` : `Bei ${ohnePunkte} Teilaufgaben fehlen die Punkte (0,5 bis ${PUNKTE_MAX}).`);
  const gesehen = new Set<string>();
  for (const z of zeilen) {
    const k = schluessel(z.aufgabe.trim(), teilVon(z.teil));
    if (gesehen.has(k)) {
      f.push(`Die Nummer ${z.aufgabe.trim()}${teilVon(z.teil)} steht zweimal.`);
      break;
    }
    gesehen.add(k);
  }
  if (erlaubt && zeilen.some((z) => z.skillId && !erlaubt.has(z.skillId))) f.push("Eine Fähigkeit passt nicht zum Fach.");
  return f;
}

/**
 * Der Hinweis zu Teilaufgaben ohne Fähigkeit, vor „Übernehmen“ und auf der Prüfungskarte: sie zählen für die Note, nicht für den
 * Lernstand („3 Teilaufgaben ohne Fähigkeit zählen für die Note, nicht für den Lernstand.“). Leer bei 0.
 */
export const ohneFaehigkeitText = (n: number) =>
  n <= 0 ? "" : n === 1 ? "1 Teilaufgabe ohne Fähigkeit zählt für die Note, nicht für den Lernstand." : `${n} Teilaufgaben ohne Fähigkeit zählen für die Note, nicht für den Lernstand.`;

/**
 * „Für alle ohne Fähigkeit“: setzt die gewählte Fähigkeit in jeder Zeile ohne Fähigkeit, nur auf Wahl der Lehrkraft (nie geraten).
 * Zeilen mit Fähigkeit oder Vorschlag bleiben, wie sie sind; eine leere Wahl ändert nichts.
 */
export function faehigkeitFuerLeere<Z extends Pick<ProbeZeile, "skillId" | "skillVorschlag">>(zeilen: Z[], skillId: string | null): Z[] {
  const id = skillId?.trim();
  return id ? zeilen.map((z) => (z.skillId ? z : { ...z, skillId: id, skillVorschlag: false })) : zeilen;
}

/** Der Name ohne ein „Probeschularbeit“ am Anfang, das der Titel der Übung schon nennt („Probeschularbeit: Brüche“ → „Brüche“). */
export const ohneProbeWort = (titel: string) => titel.replace(/^\s*probe-?schularbeit(?![a-zäöüß])\s*[:–-]?\s*/i, "").trim();

/**
 * Der Text der Aufgabe am Gerät: „Aufgabe 1: <Einleitung>“, darunter „a) <Text>“; ohne Teilaufgabe „Aufgabe 2: <Text>“. So
 * findet der Schüler die Nummer seines Blatts wieder.
 */
export function aufgabenText(z: Pick<ProbeZeile, "aufgabe" | "teil" | "einleitung" | "text">): string {
  const einl = z.einleitung.trim();
  const text = z.text.trim();
  if (!z.teil) return `Aufgabe ${z.aufgabe}: ${einl ? `${einl}\n\n` : ""}${text}`;
  return `Aufgabe ${z.aufgabe}${einl ? `: ${einl}` : ""}\n\n${z.teil}) ${text}`;
}

/** Die Quelle an jeder Aufgabe: „eigene Probeschularbeit (Datei probe.pdf)“. */
export const quelleText = (datei: string) => {
  const name = eineZeile(datei.split(/[\\/]/).pop(), 80);
  return name ? `eigene Probeschularbeit (Datei ${name})` : "eigene Probeschularbeit";
};
