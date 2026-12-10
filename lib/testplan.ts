/**
 * **Test-Fahrplan** (niko 9./10.12.2026: „die Software soll alles machen“, „es sollte auch mitgeplant sein wie oft … und wann der
 * Schüler in der Woche Einheiten hat“): aus dem Test-Paket (lib/testpaket.ts), seiner Ampel und dem Stundenplan sagt die App
 * - wie viele Einheiten bis zum Test noch bleiben (`einheitenBisTest`), mit Warnung, wenn es keine oder nur noch eine ist,
 * - was in welcher Einheit drankommt (`planBisTest`): das Schwächste zuerst, die letzte Einheit gehört dem Probetest,
 * - und in der laufenden Einheit immer nur den **nächsten Schritt** (`schrittVon`): Kurzcheck, dann das schwächste Thema,
 *   am Ende der Probetest.
 *
 * Nichts davon ist geschätzt: die Ampel rechnet aus Antworten, die Einheiten kommen aus dem veröffentlichten Wochenplan und
 * den von Hand geplanten Stunden. Ist eine Woche noch nicht veröffentlicht, nimmt die App die Tage der letzten veröffentlichten
 * Woche an und sagt das dazu („voraussichtlich“).
 */
import { db } from "./db";
import { einheitenFuerWoche, slotDatum, wochenStatus } from "./planung/repo";
import { datumLabel, tagAddieren, wienerDatum, wienerMinuten, wochenstartVon } from "./planung/zeit";
import * as repo from "./repo";
import { getStoffpaket as getPaket, paketBlaetter, type PaketBlatt, type Stoffpaket } from "./stoffpaket";
import { ampelVon, FARBE_WORT, schwaechsteZuerst, tageBis, testpaketZu, zeit, type Ampel, type Farbe, type ThemaStand } from "./testpaket";

// ---------- Einheiten bis zum Test ----------

export type TestEinheit = {
  datum: string;
  /** Minuten ab Mitternacht; 0, wenn die Uhrzeit nicht feststeht */
  start_min: number;
  /** aus dem veröffentlichten Plan oder von Hand geplant; false = aus der letzten veröffentlichten Woche angenommen */
  sicher: boolean;
  /** heute, und die Einheit läuft gerade oder kommt noch */
  heute: boolean;
};

/** So weit zurück sucht die App eine veröffentlichte Woche als Muster. */
const MUSTER_WOCHEN = 4;

/**
 * Die Einheiten des Schülers von heute bis zum Tag vor dem Test. Am Testtag selbst zählt keine mehr. Heute zählt die Einheit,
 * die läuft oder noch kommt; eine, die schon vorbei ist, nicht.
 */
export function einheitenBisTest(studentId: number, testDatum: string, now: Date = new Date()): TestEinheit[] {
  const heute = wienerDatum(now);
  if (testDatum <= heute) return [];
  const minuten = wienerMinuten(now);
  const out = new Map<string, TestEinheit>();
  const dazu = (e: TestEinheit) => {
    if (e.datum < heute || e.datum >= testDatum) return;
    const vorher = out.get(e.datum);
    if (!vorher || (e.sicher && !vorher.sicher)) out.set(e.datum, e);
  };
  // das Muster: die Tage des Schülers in der letzten veröffentlichten Woche
  let muster: { weekday: number; start_min: number; geplante_dauer: number }[] = [];
  const diese = wochenstartVon(heute);
  for (let i = 0; i <= MUSTER_WOCHEN && !muster.length; i++) {
    const w = tagAddieren(diese, -7 * i);
    if (wochenStatus(w) === "veroeffentlicht") muster = einheitenFuerWoche(w, { status: "veroeffentlicht" }).filter((z) => z.student_id === studentId);
  }
  for (let w = diese; w < testDatum; w = tagAddieren(w, 7)) {
    if (wochenStatus(w) === "veroeffentlicht") {
      for (const z of einheitenFuerWoche(w, { status: "veroeffentlicht" })) {
        if (z.student_id !== studentId) continue;
        const datum = slotDatum(z.week_start, z.weekday);
        if (datum === heute) {
          // vorbei: die geplante Zeit ist um, oder die Einheit dazu ist schon beendet
          const unit = z.unit_id ? (db().prepare("SELECT status FROM units WHERE id = ?").get(z.unit_id) as { status: string } | undefined) : undefined;
          if (unit ? unit.status !== "gestartet" : z.start_min + z.geplante_dauer <= minuten) continue;
        }
        dazu({ datum, start_min: z.start_min, sicher: true, heute: datum === heute });
      }
    } else {
      // noch nicht veröffentlicht: die Tage der letzten veröffentlichten Woche, als „voraussichtlich“
      for (const z of muster) {
        const datum = slotDatum(w, z.weekday);
        if (datum === heute && z.start_min + z.geplante_dauer <= minuten) continue;
        dazu({ datum, start_min: z.start_min, sicher: false, heute: datum === heute });
      }
    }
  }
  // von Hand geplante Stunden
  for (const l of repo.lessonsBetween(`${heute}T00:00`, `${testDatum}T00:00`)) {
    if (l.student_id !== studentId || l.status !== "geplant" || l.unit_id) continue;
    const start = new Date(l.starts_at.replace(" ", "T"));
    const startMin = l.duration_min ? start.getHours() * 60 + start.getMinutes() : 0;
    const datum = l.starts_at.slice(0, 10);
    if (datum === heute && l.duration_min && startMin + l.duration_min <= minuten) continue;
    dazu({ datum, start_min: startMin, sicher: true, heute: datum === heute });
  }
  // eine laufende Einheit ohne Platz im Plan zählt als heute
  const laeuft = db().prepare("SELECT 1 FROM units WHERE student_id = ? AND status = 'gestartet' LIMIT 1").get(studentId);
  if (laeuft && !out.has(heute)) dazu({ datum: heute, start_min: 0, sicher: true, heute: true });
  return [...out.values()].sort((a, b) => a.datum.localeCompare(b.datum));
}

export type Warnung = { stufe: "rot" | "gelb"; text: string } | null;

/** Die Warnung zu den Einheiten, die noch bleiben. `offen` = Themen, die noch nicht sicher sind. */
export function einheitenWarnung(einheiten: TestEinheit[], offen: number, tage: number): Warnung {
  if (tage < 0) return null;
  if (tage === 0) return { stufe: "gelb", text: "Der Test ist heute." };
  if (!einheiten.length) {
    return offen
      ? { stufe: "rot", text: `Bis zum Test ist keine Einheit mehr geplant, und ${offen === 1 ? "ein Thema ist" : `${offen} Themen sind`} noch nicht sicher. Eine zusätzliche Einheit einplanen oder Übungsblätter für zu Hause mitgeben.` }
      : { stufe: "gelb", text: "Bis zum Test ist keine Einheit mehr geplant. Die Themen sind sicher." };
  }
  if (einheiten.length === 1 && offen > 2) {
    return { stufe: "gelb", text: `Bis zum Test bleibt nur ${einheiten[0].heute ? "die Einheit von heute" : "noch eine Einheit"}, und ${offen} Themen sind noch nicht sicher. Eine zusätzliche Einheit wäre gut, sonst Übungsblätter für jeden Tag mitgeben.` };
  }
  return null;
}

export type PlanZeile = { datum: string; label: string; sicher: boolean; heute: boolean; themen: string[]; probetest: boolean; text: string };

/**
 * Was in welcher Einheit drankommt: die Themen, die noch nicht sicher sind, das schwächste zuerst, gleichmäßig auf die Einheiten
 * verteilt. Die letzte Einheit vor dem Test gehört dem Probetest und den Lücken, die er zeigt. Gibt es nur eine Einheit, kommt
 * alles hinein.
 */
export function planBisTest(ampel: Ampel, einheiten: TestEinheit[], o: { probetestOffen: boolean; kurzcheckOffen: boolean }): PlanZeile[] {
  if (!einheiten.length) return [];
  const dran = schwaechsteZuerst(ampel).filter((t) => t.farbe !== "sicher").map((t) => t.thema);
  // die letzte Einheit ist für den Probetest frei, wenn es mehr als eine gibt
  const zumUeben = einheiten.length > 1 ? einheiten.length - 1 : 1;
  const je = Math.max(1, Math.ceil(dran.length / zumUeben));
  return einheiten.map((e, i) => {
    const letzte = i === einheiten.length - 1;
    const themen = i < zumUeben ? dran.slice(i * je, (i + 1) * je) : [];
    const probetest = letzte && o.probetestOffen;
    const teile: string[] = [];
    if (i === 0 && o.kurzcheckOffen) teile.push("Kurzcheck");
    if (themen.length) teile.push(themen.map((t) => `„${t}“`).join(", "));
    if (probetest) teile.push(einheiten.length > 1 ? "Probetest, danach die Lücken daraus" : "am Ende der Probetest");
    if (!teile.length) teile.push(letzte ? "Wiederholen, was im Probetest gefehlt hat" : "Wiederholen");
    return { datum: e.datum, label: e.heute ? "Heute" : datumLabel(e.datum), sicher: e.sicher, heute: e.heute, themen, probetest, text: teile.join(" · ") };
  });
}

// ---------- der nächste Schritt ----------

export type BlattStatus = PaketBlatt & {
  aufgaben: number;
  /** die neueste Zuweisung an den Schüler, wenn es eine gibt */
  assignmentId: number | null;
  /** so viele Aufgaben dieser Zuweisung sind beantwortet */
  bearbeitet: number;
  richtig: number;
  /** gesendet und noch nicht fertig */
  offen: boolean;
  fertig: boolean;
  /** als Hausübung mitgegeben (homework.assignment_id) */
  hausuebungId: number | null;
  /** am Gerät des Schülers angekommen (assignments.delivered_at) */
  angekommen: boolean;
};

/** Die Blätter des Pakets mit dem, was der Schüler damit getan hat. */
export function blattStaende(p: Pick<Stoffpaket, "id" | "student_id" | "themen" | "uebung_id" | "test_id" | "vorbereitung_id">): BlattStatus[] {
  return paketBlaetter(p).map((b) => {
    const aufgaben = repo.listTasks(b.id).length;
    const a = repo.listAssignmentsForWorksheet(b.id).find((x) => x.student_id === p.student_id && !x.archived_at);
    const hu = a ? (db().prepare("SELECT id FROM homework WHERE assignment_id = ? LIMIT 1").get(a.id) as { id: number } | undefined) : undefined;
    const fertig = Boolean(a && (a.completed_at || (aufgaben > 0 && a.done_count >= aufgaben)));
    return { ...b, aufgaben, assignmentId: a?.id ?? null, bearbeitet: a?.done_count ?? 0, richtig: a?.correct_count ?? 0, offen: Boolean(a && !fertig), fertig, hausuebungId: hu?.id ?? null, angekommen: Boolean(a?.delivered_at) };
  });
}

export type Schritt =
  /** der Kurzcheck ist noch nicht gemacht */
  | { art: "kurzcheck"; blattId: number; text: string; knopf: string }
  /** etwas liegt beim Schüler und ist noch nicht fertig */
  | { art: "laeuft"; blattId: number; assignmentId: number; angekommen: boolean; text: string }
  /** Übungen zum schwächsten Thema: ein Blatt, das er noch nicht hat */
  | { art: "thema"; thema: string; farbe: Farbe; blattId: number; text: string; knopf: string; wiederholen?: boolean }
  /** zum schwächsten Thema sind alle Übungen gemacht: erst erklären, dann neue Aufgaben (KI) */
  | { art: "nachschub"; thema: string; farbe: Farbe; text: string; knopf: string; wiederholen?: boolean }
  | { art: "probetest"; blattId: number; text: string; knopf: string }
  | { art: "fertig"; text: string };

const standSatz = (t: ThemaStand) => (t.farbe === "offen" ? "noch keine Antwort" : t.muendlich ? `${FARBE_WORT[t.farbe]}, mündlich eingeschätzt` : `${FARBE_WORT[t.farbe]}, ${t.richtig} von ${t.gezaehlt} richtig`);

/**
 * Der eine nächste Schritt für die Lehrkraft. Reihenfolge: was beim Schüler liegt, zuerst fertig machen; dann der Kurzcheck;
 * dann das schwächste Thema (was fehlt vor dem, was wackelt, vor dem, was offen ist); sind alle sicher, der Probetest.
 * `letzteEinheit`: es ist die letzte Einheit vor dem Test, dann kommt der Probetest schon, sobald nichts mehr fehlt.
 */
export function schrittVon(p: Stoffpaket, o: { ampel?: Ampel; blaetter?: BlattStatus[]; letzteEinheit?: boolean; name?: string } = {}): Schritt {
  const ampel = o.ampel ?? ampelVon(p);
  const blaetter = o.blaetter ?? blattStaende(p);
  const name = o.name || "der Schüler";
  // nur was in der Einheit am Gerät liegt, nicht die Blätter für zu Hause
  const liegt = blaetter.find((b) => b.offen && b.rolle !== "tag" && !b.hausuebungId);
  if (liegt?.assignmentId) return { art: "laeuft", blattId: liegt.id, assignmentId: liegt.assignmentId, angekommen: liegt.angekommen || liegt.bearbeitet > 0, text: `${name} arbeitet an „${blattName(liegt)}“: ${liegt.bearbeitet} von ${liegt.aufgaben} beantwortet. Sobald alles beantwortet ist, steht hier der nächste Schritt.` };
  const kurz = blaetter.find((b) => b.rolle === "vorbereitung");
  if (kurz && !kurz.assignmentId && !ampel.bearbeitet) return { art: "kurzcheck", blattId: kurz.id, text: `Zuerst der Kurzcheck: ${kurz.aufgaben} kurze Fragen am Tablet. Er zeigt, welche Themen schon sitzen und welche fehlen.`, knopf: "Kurzcheck senden" };
  const probe = blaetter.find((b) => b.rolle === "test");
  const probeOffen = Boolean(probe && !probe.assignmentId);
  const dran = schwaechsteZuerst(ampel).filter((t) => t.farbe !== "sicher");
  // letzte Einheit: der Probetest wartet nicht, bis alles sicher ist, nur bis nichts mehr ganz fehlt
  if (o.letzteEinheit && probeOffen && probe && !dran.some((t) => t.farbe === "fehlt")) {
    return { art: "probetest", blattId: probe.id, text: "Das ist die letzte Einheit vor dem Test: jetzt der Probetest. Er zeigt, was bis zum Test noch zu wiederholen ist.", knopf: "Probetest senden" };
  }
  for (const t of dran) {
    const frei = blaetter.find((b) => b.rolle === "uebung" && b.thema === t.thema && !b.assignmentId && b.aufgaben > 0);
    if (frei) {
      const vorher = t.farbe === "fehlt" ? " Erst kurz am Lernzettel erklären, dann die Übungen." : "";
      return { art: "thema", thema: t.thema, farbe: t.farbe, blattId: frei.id, text: `Als Nächstes „${t.thema}“ (${standSatz(t)}).${vorher}`, knopf: "Übungen dazu senden" };
    }
    // alle Übungen zu diesem Thema sind gemacht und es sitzt noch nicht: neue Aufgaben. Der Knopf nennt das Thema nicht noch
    // einmal (es steht im Satz darüber): ein langer Themenname hätte am Handy keinen Platz.
    const gab = blaetter.some((b) => b.rolle === "uebung" && b.thema === t.thema && b.aufgaben > 0);
    const text = gab
      ? `„${t.thema}“ sitzt noch nicht (${standSatz(t)}), und alle Übungen dazu sind gemacht. Gemeinsam am Lernzettel ansehen, was schiefging, dann neue Aufgaben dazu.`
      : `Zu „${t.thema}“ gibt es noch keine Übungen (${standSatz(t)}). Gemeinsam am Lernzettel ansehen, dann Aufgaben dazu erstellen.`;
    return { art: "nachschub", thema: t.thema, farbe: t.farbe, text, knopf: "Neue Aufgaben dazu" };
  }
  // ein Paket ganz ohne Aufgaben (die KI gab keine brauchbaren zurück): nichts ist „sicher“, es gibt nur nichts zu senden
  if (!ampel.themen.length && !blaetter.some((b) => b.aufgaben > 0)) return { art: "fertig", text: "Zu diesem Test-Paket gibt es keine Aufgaben. Den Lernzettel gemeinsam durchgehen, oder mit „Ein anderer Test steht an“ ein neues Test-Paket bauen." };
  if (probeOffen && probe) return { art: "probetest", blattId: probe.id, text: "Alle Themen sind sicher. Jetzt der Probetest: so aufgebaut wie der echte Test, ein Versuch, keine Hilfen.", knopf: "Probetest senden" };
  // Alles sicher (und der Probetest gemacht), aber die Einheit geht weiter: wiederholen, das Thema zuerst, das am längsten
  // nicht geübt wurde. Erst die Übungen, die noch niemand gemacht hat, dann neue Aufgaben. So steht in jeder Einheit ein Schritt da.
  const stand = probe?.fertig ? "Alle Themen sind sicher und der Probetest ist gemacht." : "Alle Themen sind sicher.";
  const alt = [...ampel.themen].sort((x, y) => (x.zuletzt ? zeit(x.zuletzt) : 0) - (y.zuletzt ? zeit(y.zuletzt) : 0));
  for (const t of alt) {
    const frei = blaetter.find((b) => b.rolle === "uebung" && b.thema === t.thema && !b.assignmentId && b.aufgaben > 0);
    if (frei) return { art: "thema", thema: t.thema, farbe: t.farbe, blattId: frei.id, wiederholen: true, text: `${stand} Zum Wiederholen: die Übungen zu „${t.thema}“, die noch nicht gemacht sind.`, knopf: "Übungen dazu senden" };
  }
  if (alt[0]) return { art: "nachschub", thema: alt[0].thema, farbe: alt[0].farbe, wiederholen: true, text: `${stand} Zum Wiederholen: neue Aufgaben zu „${alt[0].thema}“, das wurde am längsten nicht geübt.`, knopf: "Neue Aufgaben dazu" };
  return { art: "fertig", text: stand };
}

/** Wie ein Blatt des Pakets für die Lehrkraft heißt. */
export function blattName(b: Pick<PaketBlatt, "rolle" | "thema" | "datum" | "nachschub">): string {
  if (b.rolle === "vorbereitung") return "Kurzcheck";
  if (b.rolle === "test") return "Probetest";
  if (b.rolle === "tag") return b.datum ? `Übungsblatt für ${datumLabel(b.datum)}` : "Übungsblatt für zu Hause";
  return `Übungen: ${b.thema || "gemischt"}${b.nachschub ? " (neu)" : ""}`;
}

// ---------- alles zusammen für eine Seite ----------

export type Fahrplan = {
  paket: Stoffpaket;
  pruefung: repo.TestResult;
  tage: { tage: number; text: string };
  ampel: Ampel;
  blaetter: BlattStatus[];
  einheiten: TestEinheit[];
  warnung: Warnung;
  plan: PlanZeile[];
  schritt: Schritt;
};

/** Der Fahrplan eines Test-Pakets, das übernommen ist und dessen Prüfung es noch gibt; sonst null. */
export function fahrplanVon(p: Stoffpaket, now: Date = new Date()): Fahrplan | null {
  if (p.art !== "test" || !p.pruefung_id || (p.status !== "uebernommen" && p.status !== "fertig")) return null;
  const pruefung = repo.getTest(p.pruefung_id);
  if (!pruefung) return null;
  const heute = wienerDatum(now);
  const ampel = ampelVon(p);
  const blaetter = blattStaende(p);
  const einheiten = einheitenBisTest(p.student_id, pruefung.date, now);
  const offen = ampel.themen.filter((t) => t.farbe !== "sicher").length;
  const tage = tageBis(pruefung.date, heute);
  const probe = blaetter.find((b) => b.rolle === "test");
  const kurz = blaetter.find((b) => b.rolle === "vorbereitung");
  const first = repo.getStudent(p.student_id)?.name.split(" ")[0] ?? "";
  return {
    paket: p,
    pruefung,
    tage,
    ampel,
    blaetter,
    einheiten,
    warnung: einheitenWarnung(einheiten, offen, tage.tage),
    plan: planBisTest(ampel, einheiten, { probetestOffen: Boolean(probe && !probe.assignmentId), kurzcheckOffen: Boolean(kurz && !kurz.assignmentId && !ampel.bearbeitet) }),
    schritt: schrittVon(p, { ampel, blaetter, letzteEinheit: einheiten.length === 1 && einheiten[0].heute, name: first }),
  };
}

/** Die Test-Pakete eines Schülers, deren Test heute oder später ist, das nächste zuerst (für die Einheit und „Heute“). */
export function aktiveFahrplaene(studentId: number, now: Date = new Date()): Fahrplan[] {
  const heute = wienerDatum(now);
  const rows = db()
    .prepare(
      `SELECT p.id FROM stoffpakete p JOIN tests t ON t.id = p.pruefung_id
       WHERE p.student_id = ? AND p.art = 'test' AND p.status = 'uebernommen' AND t.date >= ? ORDER BY t.date, p.id DESC`,
    )
    .all(studentId, heute) as { id: number }[];
  const out: Fahrplan[] = [];
  const gesehen = new Set<number>();
  for (const r of rows) {
    const p = getPaket(r.id);
    if (!p || !p.pruefung_id || gesehen.has(p.pruefung_id)) continue;
    gesehen.add(p.pruefung_id);
    const f = fahrplanVon(p, now);
    if (f) out.push(f);
  }
  return out;
}

/**
 * Der Fahrplan für eine Einheit in diesem Fach: der nächste Test in diesem Fach; gibt es dort keinen, der nächste Test überhaupt
 * (ein Schüler kommt oft für ein anderes Fach als im Stundenplan). `andere`: seine übrigen Tests mit Test-Paket, für eine Zeile
 * darunter. Ohne das stand in einer Mathe-Einheit der Vokabeltest von übermorgen oben und die Mathe-Schularbeit nirgends.
 */
export function fahrplanFuerEinheit(studentId: number, fach: string | null, now: Date = new Date()): { fahrplan: Fahrplan | null; andere: Fahrplan[] } {
  const alle = aktiveFahrplaene(studentId, now);
  const fahrplan = alle.find((f) => fach && f.paket.fach === fach) ?? alle[0] ?? null;
  return { fahrplan, andere: alle.filter((f) => f !== fahrplan) };
}

// ---------- „Heute“: Tests in den nächsten 14 Tagen ----------

export const SICHT_TAGE = 14;

export type TestInSicht = {
  pruefung: repo.TestResult;
  studentId: number;
  name: string;
  tage: { tage: number; text: string };
  /** das Test-Paket dieser Prüfung: übernommen (dann mit Ampel), fertig zum Ansehen oder im Bau; null = noch keines */
  paket: Stoffpaket | null;
  ampel: Ampel | null;
  einheiten: TestEinheit[];
  warnung: Warnung;
};

/**
 * Die geplanten Prüfungen der nächsten 14 Tage für die Schüler dieser Lehrkraft (zugeteilt oder in den letzten 60 Tagen bei ihr;
 * die Verwaltung ohne eigene Schüler sieht alle, wie lib/dashboard.ts), die nächste zuerst: mit Ampel, wenn es ein Test-Paket
 * gibt, und mit den Einheiten, die bis dahin noch bleiben.
 */
export function testsInSicht(teacherId: number, now: Date = new Date(), tage = SICHT_TAGE): TestInSicht[] {
  const heute = wienerDatum(now);
  const bis = tagAddieren(heute, tage);
  const seit = new Date(now.getTime() - 60 * 86_400_000).toISOString();
  const unterrichtet = new Set((db().prepare("SELECT DISTINCT student_id FROM units WHERE teacher_id = ? AND started_at >= ? AND status <> 'abgebrochen'").all(teacherId, seit) as { student_id: number }[]).map((r) => r.student_id));
  const schueler = repo.listStudents();
  const eigene = new Set(schueler.filter((s) => s.teacher_id === teacherId || unterrichtet.has(s.id)).map((s) => s.id));
  const alle = eigene.size === 0 && Boolean(repo.getTeacher(teacherId)?.is_admin);
  const out: TestInSicht[] = [];
  for (const t of repo.upcomingTests(heute)) {
    if (t.date > bis || (!alle && !eigene.has(t.student_id))) continue;
    const paket = testpaketZu(t.id);
    const ampel = paket && paket.status === "uebernommen" ? ampelVon(paket) : null;
    const einheiten = einheitenBisTest(t.student_id, t.date, now);
    const tageBisTest = tageBis(t.date, heute);
    // ohne Ampel weiß die App nicht, was sitzt: dann sagt die Warnung nur, dass keine Einheit mehr geplant ist, ohne Themen zu zählen
    const warnung = ampel
      ? einheitenWarnung(einheiten, ampel.themen.filter((x) => x.farbe !== "sicher").length, tageBisTest.tage)
      : tageBisTest.tage > 0 && !einheiten.length
        ? ({ stufe: "rot", text: "Bis zum Test ist keine Einheit mehr geplant." } as const)
        : null;
    out.push({ pruefung: t, studentId: t.student_id, name: t.student_name, tage: tageBisTest, paket, ampel, einheiten, warnung });
  }
  return out;
}
