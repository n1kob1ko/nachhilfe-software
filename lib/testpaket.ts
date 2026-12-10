/**
 * **Test-Paket** und **Ampel je Thema** („Test steht an“, niko 10.12.2026).
 *
 * Schüler kommen oft erst wenige Tage vor einem Test, in irgendeinem Fach, und bringen den Stoff dann erst mit. Die Lehrkraft
 * tippt beim Schüler auf „Test steht an“, wählt Fach und Datum und fotografiert den Stoff. Daraus baut die App in einem Lauf
 * das Test-Paket: Lernzettel, **Kurzcheck** (zeigt am Anfang, was schon sitzt), Übungen, **Probetest** und Spielkarten. Der
 * Lauf ist der von „Stoff vorbereiten“ (lib/stoffpaket.ts) mit `art = 'test'`; die KI teilt den Stoff dabei in 3 bis 6 Themen
 * und schreibt an jede Aufgabe ihr Thema (`tasks.data.thema`), und eine zweite Anfrage prüft jede Aufgabe noch einmal
 * (lib/ai/aufgabenpruefung.ts).
 *
 * Die **Ampel** zeigt je Thema, wie der Schüler steht. Sie rechnet nur aus dem, was er an den Aufgaben dieses Pakets wirklich
 * getan hat (attempts), nichts wird geschätzt:
 * - je Aufgabe zählt die letzte Antwort (eine Aufgabe, die zweimal gesendet wurde, zählt einmal, mit dem neueren Stand);
 * - je Thema zählen die letzten 6 bearbeiteten Aufgaben, damit ein schlechter Kurzcheck nach gutem Üben nicht ewig nachhängt;
 * - richtig ist eine Antwort nur ohne angesehene Lösung;
 * - **offen**: noch nichts bearbeitet · **sicher**: mindestens 2 Aufgaben und mindestens 85 % richtig · **wackelt**: mindestens
 *   die Hälfte richtig (oder erst eine einzige Aufgabe, und die richtig) · **fehlt**: weniger als die Hälfte.
 * - „Weiß ich nicht“ im Kurzcheck ist eine Antwort wie jede falsche, steht aber eigens da: dort fehlt Wissen, kein Flüchtigkeitsfehler.
 */
import { WEISS_NICHT } from "./blatt";
import { db } from "./db";
import * as repo from "./repo";
import { getStoffpaket, listStoffpakete, type Stoffpaket } from "./stoffpaket";
import { wienerDatum } from "./planung/zeit";

export type Farbe = "offen" | "fehlt" | "wackelt" | "sicher";
export const FARBE_WORT: Record<Farbe, string> = { offen: "noch offen", fehlt: "fehlt", wackelt: "wackelt", sicher: "sicher" };

/** So viele zuletzt bearbeitete Aufgaben zählen je Thema. */
export const FENSTER = 6;
export const SICHER_AB = 0.85;
export const WACKELT_AB = 0.5;

export type ThemaStand = {
  thema: string;
  farbe: Farbe;
  /** Aufgaben des Pakets zu diesem Thema */
  aufgaben: number;
  /** davon vom Schüler bearbeitet */
  bearbeitet: number;
  /** von den letzten FENSTER bearbeiteten: so viele gezählt und so viele richtig */
  gezaehlt: number;
  richtig: number;
  /** alle Zeit an den Aufgaben dieses Themas, in Millisekunden */
  ms: number;
  /** wie oft eine Hilfe geholt wurde */
  hilfen: number;
  /** bei so vielen Aufgaben war die letzte Antwort „Weiß ich nicht“ (Kurzcheck, lib/blatt.ts) */
  weissNicht: number;
  /** wann zuletzt geantwortet wurde (UTC, wie in der Datenbank) */
  zuletzt: string | null;
};

export type Ampel = {
  themen: ThemaStand[];
  aufgaben: number;
  bearbeitet: number;
  /** je Blatt: Aufgaben und davon bearbeitet (Kurzcheck, Übungen, Probetest) */
  blaetter: Record<"vorbereitung" | "uebung" | "test", { aufgaben: number; bearbeitet: number; richtig: number }>;
};

/** Die Farbe aus „so viele gezählt, so viele richtig“. Eine reine Funktion, damit die Regel an einer Stelle steht. */
export function farbeAus(gezaehlt: number, richtig: number): Farbe {
  if (gezaehlt <= 0) return "offen";
  const quote = richtig / gezaehlt;
  if (gezaehlt >= 2 && quote >= SICHER_AB) return "sicher";
  return quote >= WACKELT_AB ? "wackelt" : "fehlt";
}

type Antwort = { task_id: number; correct: number; solution_viewed: number; time_ms: number; hints_used: number; created_at: string; id: number; error_label: string | null };

/** Die Ampel eines Test-Pakets. Ohne Themen der KI steht der ganze Stoff als ein Thema da. */
export function ampelVon(p: Pick<Stoffpaket, "student_id" | "themen" | "thema" | "fach" | "uebung_id" | "test_id" | "vorbereitung_id">): Ampel {
  const blattIds = { vorbereitung: p.vorbereitung_id, uebung: p.uebung_id, test: p.test_id } as const;
  const aufgaben: { id: number; thema: string; blatt: keyof typeof blattIds }[] = [];
  for (const blatt of ["vorbereitung", "uebung", "test"] as const) {
    const wid = blattIds[blatt];
    if (!wid) continue;
    for (const t of repo.listTasks(wid)) aufgaben.push({ id: t.id, thema: t.data.thema ?? "", blatt });
  }
  const ids = aufgaben.map((a) => a.id);
  const antworten = ids.length
    ? (db()
        .prepare(`SELECT id, task_id, correct, solution_viewed, time_ms, hints_used, created_at, error_label FROM attempts WHERE student_id = ? AND task_id IN (${ids.map(() => "?").join(",")}) AND ${repo.COUNTED} ORDER BY created_at, id`)
        .all(p.student_id, ...ids) as Antwort[])
    : [];
  // je Aufgabe: die letzte Antwort entscheidet, Zeit und Hilfen zählen von allen
  const je = new Map<number, { letzte: Antwort; ms: number; hilfen: number }>();
  for (const a of antworten) {
    const x = je.get(a.task_id);
    je.set(a.task_id, { letzte: a, ms: (x?.ms ?? 0) + (a.time_ms || 0), hilfen: Math.max(x?.hilfen ?? 0, a.hints_used || 0) });
  }
  const istRichtig = (a: Antwort) => a.correct === 1 && !a.solution_viewed;

  const namen = p.themen.length ? p.themen : [p.thema || p.fach || "Stoff"];
  const zuThema = (t: string) => (p.themen.length ? (p.themen.includes(t) ? t : "") : namen[0]);
  const themen: ThemaStand[] = namen.map((thema) => {
    const seine = aufgaben.filter((a) => zuThema(a.thema) === thema);
    const getan = seine.map((a) => je.get(a.id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
    const letzte = [...getan].sort((a, b) => (a.letzte.created_at < b.letzte.created_at ? 1 : a.letzte.created_at > b.letzte.created_at ? -1 : b.letzte.id - a.letzte.id)).slice(0, FENSTER);
    const richtig = letzte.filter((x) => istRichtig(x.letzte)).length;
    return {
      thema,
      farbe: farbeAus(letzte.length, richtig),
      aufgaben: seine.length,
      bearbeitet: getan.length,
      gezaehlt: letzte.length,
      richtig,
      ms: getan.reduce((s, x) => s + x.ms, 0),
      hilfen: getan.reduce((s, x) => s + x.hilfen, 0),
      weissNicht: getan.filter((x) => x.letzte.error_label === WEISS_NICHT).length,
      zuletzt: letzte[0]?.letzte.created_at ?? null,
    };
  });
  const blatt = (b: keyof typeof blattIds) => {
    const seine = aufgaben.filter((a) => a.blatt === b);
    const getan = seine.map((a) => je.get(a.id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
    return { aufgaben: seine.length, bearbeitet: getan.length, richtig: getan.filter((x) => istRichtig(x.letzte)).length };
  };
  return { themen, aufgaben: aufgaben.length, bearbeitet: je.size, blaetter: { vorbereitung: blatt("vorbereitung"), uebung: blatt("uebung"), test: blatt("test") } };
}

const RANG: Record<Farbe, number> = { fehlt: 0, wackelt: 1, offen: 2, sicher: 3 };

/** Die Themen in der Reihenfolge, in der sie drankommen: was fehlt zuerst, dann was wackelt, dann Offenes, Sicheres zuletzt. */
export function schwaechsteZuerst(a: Ampel): ThemaStand[] {
  return [...a.themen].sort((x, y) => RANG[x.farbe] - RANG[y.farbe] || x.richtig / Math.max(1, x.gezaehlt) - y.richtig / Math.max(1, y.gezaehlt));
}

/** Was als Nächstes dran ist, in einem Satz für die Lehrkraft. */
export function naechsterSchritt(a: Ampel): string {
  if (!a.aufgaben) return "";
  const k = a.blaetter.vorbereitung;
  if (k.aufgaben && !k.bearbeitet && !a.bearbeitet) return "Zuerst der Kurzcheck am Tablet: er zeigt, welche Themen schon sitzen.";
  const dran = schwaechsteZuerst(a).filter((t) => t.farbe !== "sicher");
  if (!dran.length) return a.blaetter.test.aufgaben && !a.blaetter.test.bearbeitet ? "Alle Themen sind sicher. Jetzt der Probetest." : "Alle Themen sind sicher.";
  const t = dran[0];
  if (t.farbe === "offen") return `Als Nächstes: „${t.thema}“, dazu gibt es noch keine Antwort.`;
  return `Als Nächstes: „${t.thema}“ (${FARBE_WORT[t.farbe]}, ${t.richtig} von ${t.gezaehlt} richtig).`;
}

/** Das Test-Paket einer Prüfung: das neueste, das nicht verworfen und nicht gescheitert ist. */
export function testpaketZu(testId: number): Stoffpaket | null {
  const r = db().prepare("SELECT id FROM stoffpakete WHERE pruefung_id = ? AND art = 'test' AND status IN ('laeuft', 'fertig', 'uebernommen') ORDER BY id DESC LIMIT 1").get(testId) as { id: number } | undefined;
  return r ? getStoffpaket(r.id) : null;
}

/** Die Test-Pakete eines Schülers mit ihrer Prüfung, das mit dem nächsten Test zuerst; vergangene Tests danach. */
export function testpaketeVon(studentId: number): { paket: Stoffpaket; pruefung: repo.TestResult | null }[] {
  const heute = wienerDatum();
  const alle = listStoffpakete(studentId)
    .filter((p) => p.art === "test")
    .map((paket) => ({ paket, pruefung: paket.pruefung_id ? repo.getTest(paket.pruefung_id) : null }));
  const kommt = (x: (typeof alle)[number]) => Boolean(x.pruefung && x.pruefung.date >= heute);
  return alle.sort((a, b) => Number(kommt(b)) - Number(kommt(a)) || (kommt(a) ? (a.pruefung!.date < b.pruefung!.date ? -1 : 1) : b.paket.id - a.paket.id));
}

export type EingetragenerTest = { id: number; fach: string; datum: string; art: string; titel: string; hatPaket: boolean };

/** Die geplanten Prüfungen des Schülers ab heute: daraus übernimmt „Test steht an“ Fach und Datum. */
export function eingetrageneTests(studentId: number): EingetragenerTest[] {
  return repo.upcomingTests(wienerDatum(), studentId).map((t) => ({ id: t.id, fach: t.subject, datum: t.date, art: t.kind || "Prüfung", titel: t.title || t.topic || "", hatPaket: Boolean(testpaketZu(t.id)) }));
}

/** „in 3 Tagen“, „morgen“, „heute“, „vorbei“ für das Datum eines Tests. */
export function tageBis(datum: string, heute = wienerDatum()): { tage: number; text: string } {
  const tage = Math.round((Date.parse(`${datum}T12:00:00Z`) - Date.parse(`${heute}T12:00:00Z`)) / 86_400_000);
  return { tage, text: tage < 0 ? "vorbei" : tage === 0 ? "heute" : tage === 1 ? "morgen" : `in ${tage} Tagen` };
}
