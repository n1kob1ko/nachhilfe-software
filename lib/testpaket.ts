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
 * - je Aufgabe zählt der **erste Versuch** des neuesten Durchgangs: wer beim Üben erst beim zweiten Versuch richtig liegt, kann
 *   die Aufgabe noch nicht. Eine Aufgabe, die später noch einmal gesendet wurde, zählt einmal, mit dem neueren Durchgang;
 * - je Thema zählen die letzten 6 bearbeiteten Aufgaben, damit ein schlechter Kurzcheck nach gutem Üben nicht ewig nachhängt;
 * - richtig ist eine Antwort nur ohne angesehene Lösung;
 * - **offen**: noch nichts bearbeitet · **sicher**: mindestens 4 Aufgaben und mindestens 80 % richtig (von 6 also 5,
 *   ein einzelner Flüchtigkeitsfehler macht ein Thema nicht wieder gelb) · **wackelt**: mindestens
 *   die Hälfte richtig (oder noch zu wenige Aufgaben, auch wenn alle richtig sind) · **fehlt**: weniger als die Hälfte.
 * - Der Probetest steht je Thema eigens da (`probetest`), auch wenn späteres Üben ihn aus den letzten 6 schiebt.
 *
 * Strenger seit dem 10.12.2026 (niko, Einheit mit Coco): zwei richtige Fragen im Kurzcheck machten jedes Thema „sicher“, der
 * Probetest kam sofort und wurde eine 3; danach schoben fünf Übungen, zum Teil erst im zweiten Versuch richtig, seine Fehler
 * aus den letzten 6, und überall stand wieder „sicher“.
 * - „Weiß ich nicht“ im Kurzcheck ist eine Antwort wie jede falsche, steht aber eigens da: dort fehlt Wissen, kein Flüchtigkeitsfehler.
 * - Gezählt werden alle Blätter des Pakets: Kurzcheck, die Übungen je Thema, neue Aufgaben, die später dazukamen, der Probetest
 *   und die Übungsblätter für zu Hause (am Gerät gelöst oder vom Foto eingelesen, lib/papier-einheit.ts).
 * - Was nur mündlich geübt wurde, tippt die Lehrkraft am Ende der Einheit an (`schaetzeEin`). Das gilt, bis zu dem Thema wieder
 *   Antworten kommen, und steht in der Ampel als „mündlich eingeschätzt“.
 */
import { WEISS_NICHT } from "./blatt";
import { db } from "./db";
import * as repo from "./repo";
import { getStoffpaket, listStoffpakete, paketBlaetter, type BlattRolle, type Stoffpaket } from "./stoffpaket";
import { wienerDatum } from "./planung/zeit";

export type Farbe = "offen" | "fehlt" | "wackelt" | "sicher";
export const FARBE_WORT: Record<Farbe, string> = { offen: "noch offen", fehlt: "fehlt", wackelt: "wackelt", sicher: "sicher" };

/** So viele zuletzt bearbeitete Aufgaben zählen je Thema. */
export const FENSTER = 6;
export const SICHER_AB = 0.8;
/** So viele gezählte Aufgaben braucht „sicher“ mindestens: die zwei Fragen des Kurzchecks allein reichen nicht. */
export const MIN_SICHER = 4;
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
  /** die Farbe kommt von der Lehrkraft (mündlich geübt, am Ende der Einheit angetippt), nicht aus den Antworten */
  muendlich: boolean;
  /** was die Antworten allein sagen würden */
  ausAntworten: Farbe;
  /** die Aufgaben des Probetests zu diesem Thema, sobald welche beantwortet sind: so viele, und so viele davon richtig */
  probetest: { bearbeitet: number; richtig: number } | null;
};

export type BlattStand = { aufgaben: number; bearbeitet: number; richtig: number };

export type Ampel = {
  themen: ThemaStand[];
  aufgaben: number;
  bearbeitet: number;
  /** je Art von Blatt: Aufgaben und davon bearbeitet (Kurzcheck, Übungen, Probetest, Blätter für zu Hause) */
  blaetter: Record<BlattRolle, BlattStand>;
};

/** Die Farbe aus „so viele gezählt, so viele richtig“. Eine reine Funktion, damit die Regel an einer Stelle steht. */
export function farbeAus(gezaehlt: number, richtig: number): Farbe {
  if (gezaehlt <= 0) return "offen";
  const quote = richtig / gezaehlt;
  if (gezaehlt >= MIN_SICHER && quote >= SICHER_AB) return "sicher";
  return quote >= WACKELT_AB ? "wackelt" : "fehlt";
}

/** Alles richtig, aber noch zu wenige Aufgaben für „sicher“ (nach dem Kurzcheck): das steht dazu, sonst wirkt „wackelt“ falsch. */
export const zuWenige = (t: Pick<ThemaStand, "farbe" | "gezaehlt" | "richtig" | "muendlich">) => !t.muendlich && t.farbe === "wackelt" && t.gezaehlt < MIN_SICHER && t.richtig / Math.max(1, t.gezaehlt) >= SICHER_AB;

/** Der Stand eines Themas in Worten: „wackelt, 2 von 2 richtig, noch zu wenige Aufgaben für sicher“. */
export const standWort = (t: ThemaStand) =>
  t.farbe === "offen" ? "noch keine Antwort" : t.muendlich ? `${FARBE_WORT[t.farbe]}, mündlich eingeschätzt` : `${FARBE_WORT[t.farbe]}, ${t.richtig} von ${t.gezaehlt} richtig${zuWenige(t) ? ", noch zu wenige Aufgaben für sicher" : ""}`;

type Antwort = { task_id: number; assignment_id: number; attempt_no: number; correct: number; solution_viewed: number; time_ms: number; hints_used: number; created_at: string; id: number; error_label: string | null };

/** Ein gespeicherter Zeitpunkt in ms: SQLite „JJJJ-MM-TT HH:MM:SS“ ist UTC ohne Zone, sonst ISO. */
export const zeit = (s: string) => (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? Date.parse(`${s.replace(" ", "T")}Z`) : Date.parse(s));

export type Einschaetzung = { thema: string; farbe: Exclude<Farbe, "offen">; created_at: string; unit_id: number | null };
const MUENDLICH: Einschaetzung["farbe"][] = ["sicher", "wackelt", "fehlt"];

/** Die neueste Einschätzung der Lehrkraft je Thema (mündlich geübt, lib/testpaket.ts `schaetzeEin`). */
export function einschaetzungenVon(paketId: number): Map<string, Einschaetzung> {
  const rows = db().prepare("SELECT thema, farbe, created_at, unit_id FROM testpaket_einschaetzungen WHERE paket_id = ? ORDER BY id").all(paketId) as Einschaetzung[];
  const out = new Map<string, Einschaetzung>();
  for (const r of rows) if (MUENDLICH.includes(r.farbe)) out.set(r.thema, r);
  return out;
}

/**
 * „Mündlich geübt“: die Lehrkraft tippt am Ende der Einheit an, wie ein Thema im Gespräch saß. Das gilt in der Ampel, bis der
 * Schüler zu diesem Thema wieder Aufgaben beantwortet; dann zählen wieder die Antworten. Nur Themen dieses Pakets.
 */
export function schaetzeEin(paketId: number, thema: string, farbe: string, o: { unitId?: number | null; teacherId?: number | null; now?: Date } = {}): boolean {
  const p = getStoffpaket(paketId);
  if (!p || p.art !== "test" || !MUENDLICH.includes(farbe as Einschaetzung["farbe"])) return false;
  const namen = p.themen.length ? p.themen : [p.thema || p.fach || "Stoff"];
  if (!namen.includes(thema)) return false;
  db().prepare("INSERT INTO testpaket_einschaetzungen (paket_id, thema, farbe, unit_id, teacher_id, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(paketId, thema, farbe, o.unitId ?? null, o.teacherId ?? null, (o.now ?? new Date()).toISOString());
  return true;
}

/** Die Einschätzung eines Themas zurücknehmen: dann zählen wieder nur die Antworten. */
export function nimmEinschaetzungZurueck(paketId: number, thema: string) {
  db().prepare("DELETE FROM testpaket_einschaetzungen WHERE paket_id = ? AND thema = ?").run(paketId, thema);
}

type PaketKern = Pick<Stoffpaket, "id" | "student_id" | "themen" | "thema" | "fach" | "uebung_id" | "test_id" | "vorbereitung_id">;

/** Die Themen, nach denen die Ampel rechnet: die der KI, sonst der ganze Stoff als eines. */
export const themenVon = (p: Pick<Stoffpaket, "themen" | "thema" | "fach">): string[] => (p.themen.length ? p.themen : [p.thema || p.fach || "Stoff"]);

/** Alle Aufgaben eines Test-Pakets mit Blatt und Thema: aus jedem Blatt, das zum Paket gehört (auch später dazugekommene). */
export function aufgabenVon(p: PaketKern): { id: number; thema: string; blatt: BlattRolle; worksheetId: number }[] {
  const blaetter: { id: number; rolle: BlattRolle }[] = paketBlaetter(p).map((b) => ({ id: b.id, rolle: b.rolle }));
  // ältere Pakete und Blätter, deren Einstellungen jemand überschrieben hat: die drei aus der Zeile des Pakets
  for (const [rolle, wid] of [["vorbereitung", p.vorbereitung_id], ["uebung", p.uebung_id], ["test", p.test_id]] as const) {
    if (wid && !blaetter.some((b) => b.id === wid) && repo.getWorksheet(wid)) blaetter.push({ id: wid, rolle });
  }
  const namen = themenVon(p);
  const zuThema = (t: string) => (p.themen.length ? (p.themen.includes(t) ? t : "") : namen[0]);
  return blaetter.flatMap((b) => repo.listTasks(b.id).map((t) => ({ id: t.id, thema: zuThema(t.data.thema ?? ""), blatt: b.rolle, worksheetId: b.id })));
}

/** Die Ampel eines Test-Pakets. Ohne Themen der KI steht der ganze Stoff als ein Thema da. */
export function ampelVon(p: PaketKern): Ampel {
  const aufgaben = aufgabenVon(p);
  const ids = aufgaben.map((a) => a.id);
  const antworten = ids.length
    ? (db()
        .prepare(`SELECT id, task_id, assignment_id, attempt_no, correct, solution_viewed, time_ms, hints_used, created_at, error_label FROM attempts WHERE student_id = ? AND task_id IN (${ids.map(() => "?").join(",")}) AND ${repo.COUNTED} ORDER BY created_at, id`)
        .all(p.student_id, ...ids) as Antwort[])
    : [];
  // je Aufgabe: der neueste Durchgang (die Zuweisung mit der jüngsten Antwort) entscheidet, und darin der erste Versuch.
  // Zeit und Hilfen zählen von allen Antworten.
  const durchgaenge = new Map<number, Map<number, { erste: Antwort; juengste: Antwort }>>();
  const summe = new Map<number, { ms: number; hilfen: number }>();
  for (const a of antworten) {
    const d = durchgaenge.get(a.task_id) ?? new Map<number, { erste: Antwort; juengste: Antwort }>();
    const x = d.get(a.assignment_id);
    const vor = (p: Antwort, q: Antwort) => p.attempt_no < q.attempt_no || (p.attempt_no === q.attempt_no && p.id < q.id);
    d.set(a.assignment_id, { erste: x && vor(x.erste, a) ? x.erste : a, juengste: a });
    durchgaenge.set(a.task_id, d);
    const z = summe.get(a.task_id);
    summe.set(a.task_id, { ms: (z?.ms ?? 0) + (a.time_ms || 0), hilfen: Math.max(z?.hilfen ?? 0, a.hints_used || 0) });
  }
  // `antworten` ist nach Zeit geordnet: der Durchgang, dessen jüngste Antwort am weitesten hinten steht, ist der neueste
  const je = new Map<number, { zaehlt: Antwort; ms: number; hilfen: number }>();
  for (const [taskId, d] of durchgaenge) {
    const neuester = [...d.values()].reduce((p, q) => (antworten.indexOf(q.juengste) > antworten.indexOf(p.juengste) ? q : p));
    je.set(taskId, { zaehlt: neuester.erste, ...summe.get(taskId)! });
  }
  const istRichtig = (a: Antwort) => a.correct === 1 && !a.solution_viewed;
  const muendlich = einschaetzungenVon(p.id);

  const themen: ThemaStand[] = themenVon(p).map((thema) => {
    const seine = aufgaben.filter((a) => a.thema === thema);
    const getan = seine.map((a) => je.get(a.id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
    const letzte = [...getan].sort((a, b) => (a.zaehlt.created_at < b.zaehlt.created_at ? 1 : a.zaehlt.created_at > b.zaehlt.created_at ? -1 : b.zaehlt.id - a.zaehlt.id)).slice(0, FENSTER);
    const richtig = letzte.filter((x) => istRichtig(x.zaehlt)).length;
    const zuletzt = letzte[0]?.zaehlt.created_at ?? null;
    const ausAntworten = farbeAus(letzte.length, richtig);
    // die Einschätzung der Lehrkraft gilt, solange sie neuer ist als die letzte Antwort zu diesem Thema
    const e = muendlich.get(thema);
    const gilt = Boolean(e && (!zuletzt || zeit(e.created_at) > zeit(zuletzt)));
    const probe = seine.filter((a) => a.blatt === "test").map((a) => je.get(a.id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
    return {
      thema,
      farbe: gilt ? e!.farbe : ausAntworten,
      aufgaben: seine.length,
      bearbeitet: getan.length,
      gezaehlt: letzte.length,
      richtig,
      ms: getan.reduce((s, x) => s + x.ms, 0),
      hilfen: getan.reduce((s, x) => s + x.hilfen, 0),
      weissNicht: getan.filter((x) => x.zaehlt.error_label === WEISS_NICHT).length,
      zuletzt,
      muendlich: gilt,
      ausAntworten,
      probetest: probe.length ? { bearbeitet: probe.length, richtig: probe.filter((x) => istRichtig(x.zaehlt)).length } : null,
    };
  });
  const blatt = (b: BlattRolle): BlattStand => {
    const seine = aufgaben.filter((a) => a.blatt === b);
    const getan = seine.map((a) => je.get(a.id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
    return { aufgaben: seine.length, bearbeitet: getan.length, richtig: getan.filter((x) => istRichtig(x.zaehlt)).length };
  };
  return { themen, aufgaben: aufgaben.length, bearbeitet: je.size, blaetter: { vorbereitung: blatt("vorbereitung"), uebung: blatt("uebung"), test: blatt("test"), tag: blatt("tag") } };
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
  return `Als Nächstes: „${t.thema}“ (${standWort(t)}).`;
}

/**
 * Das Test-Paket einer Prüfung: das, mit dem gearbeitet wird (übernommen, das neueste), sonst das neueste, das gebaut ist oder
 * gerade entsteht. So zeigen „Heute“, die Prüfung und die Einheit dasselbe Paket, auch wenn ein zweites daneben gebaut wurde.
 */
export function testpaketZu(testId: number): Stoffpaket | null {
  const r = db().prepare("SELECT id FROM stoffpakete WHERE pruefung_id = ? AND art = 'test' AND status IN ('laeuft', 'fertig', 'uebernommen') ORDER BY (status = 'uebernommen') DESC, id DESC LIMIT 1").get(testId) as { id: number } | undefined;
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
