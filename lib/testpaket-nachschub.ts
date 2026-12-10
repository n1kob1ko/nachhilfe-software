/**
 * **Nachschub für ein Test-Paket**: neue Aufgaben zu einem Thema (wenn die Übungen dazu durch sind und es noch nicht sitzt) und
 * die **Übungsblätter für zu Hause**, eines für jeden Tag bis zum Test (niko 9.12.2026: Schüler ohne Handy üben auf Papier; die
 * Lehrkraft druckt die Blätter am Ende der Einheit).
 *
 * - Eine Anfrage an die KI ohne Fotos (lib/ai/nachschub.ts): Lernzettel, Themen mit Ampel, die Aufgaben, die es schon gibt.
 *   Jede neue Aufgabe geht durch dieselben Prüfungen wie im ersten Lauf und durch die zweite Prüfung.
 * - Die Blätter gehören zum Paket (`settings.stoffpaket`, Rolle `uebung` mit Thema oder `tag` mit Datum): die Ampel zählt ihre
 *   Antworten wie alle anderen (lib/testpaket.ts).
 * - Blätter für zu Hause: je Tag etwa 5 Aufgaben zu den Themen, die noch nicht sitzen, im Wechsel; das Blatt am Tag vor dem Test
 *   ist ein kleiner Probetest über alles. „Mitgeben“ macht aus jedem Blatt eine Hausübung mit Fälligkeit an seinem Tag: so steht
 *   es in der Schüler-App (wer ein Handy hat, kann dort üben), und auf Papier gelöst wird es in der nächsten Einheit über „Arbeit
 *   fotografieren“ eingelesen (lib/papier-einheit.ts), gegen die Original-Aufgaben. Auch das zählt in der Ampel.
 * - Läuft im Server weiter, auch wenn die Seite zugeht (`stoffpakete.nachschub` sagt, was gerade entsteht).
 */
import { beispielNamen } from "./ai/beispielnamen";
import { budget, costOf, isLocalModel, routeFor } from "./ai/config";
import { NACHSCHUB_PROBE, NACHSCHUB_SYSTEM, NACHSCHUB_TAG, NACHSCHUB_THEMA, NachschubSchema, nachschubText, TAGE_MAX, type NachschubAuftrag, type NachschubBlatt } from "./ai/nachschub";
import { aiEnabled, budgetUsedUp, runAI, schuelerGestoppt } from "./ai/router";
import { grenzeErreichtText } from "./ai/schueler-kosten";
import { aufgabenAusKi, aufgabenSchluessel, themaAus } from "./ai/stoffpaket";
import { antwortText } from "./cockpit";
import { db } from "./db";
import { fachHatFaehigkeiten, skillsForPrompt } from "./lehrplan";
import { datumLabel, datumLang, tagAddieren, wienerDatum } from "./planung/zeit";
import { bekannteNamen } from "./praesentation-ki";
import * as repo from "./repo";
import { ergaenzeStoffpaket, getStoffpaket, paketBlaetter, pruefeAufgabenZweimal, setzeNachschub, stufeVon, type BlattRolle, type Stoffpaket } from "./stoffpaket";
import type { TaskDraft } from "./tasks";
import { ampelVon, aufgabenVon, FARBE_WORT, schwaechsteZuerst, themenVon, type Ampel } from "./testpaket";
import { runningUnitForStudent } from "./units";

export type Wunsch = { art: "thema"; thema: string } | { art: "tage" };

/** Ein Nachschub, der so lange „läuft“, ist beim Neustart des Servers abgebrochen. */
const HAENGT_MIN = 12;

/** Läuft gerade etwas für dieses Paket (und hängt nicht)? */
export function nachschubLaeuft(p: Pick<Stoffpaket, "nachschub">, now = Date.now()): boolean {
  return p.nachschub?.status === "laeuft" && now - Date.parse(p.nachschub.seit) < HAENGT_MIN * 60_000;
}

/** Ob jetzt neue Aufgaben entstehen können; sonst der Grund in Worten für die Lehrkraft. */
export function nachschubMoeglich(studentId: number): { ok: true } | { ok: false; grund: string } {
  if (!aiEnabled("nachschub")) return { ok: false, grund: "Neue Aufgaben macht die KI, und die ist gerade nicht eingerichtet (Erweitert › KI-Kosten)." };
  if (budgetUsedUp("nachschub")) return { ok: false, grund: "Das KI-Budget für diesen Monat ist aufgebraucht." };
  if (schuelerGestoppt("nachschub", studentId)) return { ok: false, grund: grenzeErreichtText() };
  return { ok: true };
}

/** Was es etwa kostet, vor dem Klick: die Anfrage (rund 7 000 Tokens), je Aufgabe rund 450 Tokens Antwort, dazu die zweite Prüfung. */
export function nachschubKosten(aufgaben: number): string {
  const route = routeFor("nachschub");
  if (route.provider === "manual") return "kostet nichts (manueller Modus)";
  if (isLocalModel(route.provider)) return "kostet nichts (lokales Modell)";
  const usd = (faktor: number) =>
    costOf(route.model, "standard", { input: 7_000, output: Math.round(aufgaben * 450 * faktor) + 1_500, cacheWrite: 0, cacheRead: 0 }) +
    costOf(routeFor("aufgabenpruefung").model, "standard", { input: 1_500 + aufgaben * 250, output: Math.round(aufgaben * 220 * faktor), cacheWrite: 0, cacheRead: 0 });
  const cent = (x: number) => Math.max(1, Math.round((x / budget().usdPerEur) * 100));
  return `etwa ${cent(usd(1))}–${cent(usd(2.2))} Cent`;
}

/**
 * Die Tage, für die es ein Übungsblatt gibt: von morgen bis zum Tag vor dem Test, höchstens TAGE_MAX. Ist der Test schon morgen,
 * gibt es eines für heute. Ist der Test heute oder vorbei, keines.
 */
export function tageBisZumTest(testDatum: string, heute = wienerDatum()): string[] {
  if (testDatum <= heute) return [];
  const out: string[] = [];
  for (let d = tagAddieren(heute, 1); d < testDatum && out.length < TAGE_MAX; d = tagAddieren(d, 1)) out.push(d);
  return out.length ? out : [heute];
}

/** Bis zum Test sind es mehr Tage, als auf einmal Blätter entstehen (TAGE_MAX): für die späteren Tage gibt es sie erst später. */
export const spaeterMehr = (testDatum: string, heute = wienerDatum()): boolean => tagAddieren(heute, TAGE_MAX + 1) < testDatum;

/** Welche Blätter verlangt werden: für ein Thema eines, für die Tage je eines (ohne die Tage, für die es schon eines gibt). */
export function blaetterFuer(p: Stoffpaket, wunsch: Wunsch, o: { ampel: Ampel; testDatum: string; heute?: string }): (NachschubBlatt & { rolle: BlattRolle; thema: string; datum: string | null })[] {
  const alle = themenVon(p);
  if (wunsch.art === "thema") {
    if (!alle.includes(wunsch.thema)) return [];
    return [{ titel: `Neue Aufgaben zu ${wunsch.thema}`, art: "thema", themen: [wunsch.thema], anzahl: NACHSCHUB_THEMA, rolle: "uebung", thema: wunsch.thema, datum: null }];
  }
  const heute = o.heute ?? wienerDatum();
  const schon = new Set(paketBlaetter(p).filter((b) => b.rolle === "tag" && b.datum).map((b) => b.datum));
  const dran = schwaechsteZuerst(o.ampel).filter((t) => t.farbe !== "sicher").map((t) => t.thema);
  const sicher = o.ampel.themen.filter((t) => t.farbe === "sicher").map((t) => t.thema);
  const reihe = dran.length ? dran : alle;
  const tage = tageBisZumTest(o.testDatum, heute);
  return tage
    .map((datum, i) => {
      // am Tag vor dem Test: ein kleiner Probetest über alles
      if (datum === tagAddieren(o.testDatum, -1) && tage.length > 1) {
        return { titel: `Übungsblatt für ${datumLang(datum)}`, art: "probe" as const, themen: alle, anzahl: NACHSCHUB_PROBE, rolle: "tag" as const, thema: "", datum };
      }
      // zwei Themen im Wechsel, das schwächste zuerst; ab und zu ein sicheres zur Wiederholung dazu
      const themen = [...new Set([reihe[i % reihe.length], reihe[(i + 1) % reihe.length], ...(dran.length && sicher.length ? [sicher[i % sicher.length]] : [])])];
      return { titel: `Übungsblatt für ${datumLang(datum)}`, art: "tag" as const, themen, anzahl: NACHSCHUB_TAG, rolle: "tag" as const, thema: "", datum };
    })
    .filter((b) => !schon.has(b.datum));
}

const standSatz = (t: Ampel["themen"][number]) => (t.farbe === "offen" ? "noch keine Antwort" : t.muendlich ? `${FARBE_WORT[t.farbe]} (mündlich eingeschätzt)` : `${FARBE_WORT[t.farbe]}, ${t.richtig} von ${t.gezaehlt} richtig${t.weissNicht ? `, ${t.weissNicht}-mal „weiß ich nicht“` : ""}`);

const laufend = ((globalThis as unknown as { __nachschubLaufend?: Map<number, Promise<unknown>> }).__nachschubLaufend ??= new Map());
/** Für die Tests: warten, bis der Nachschub eines Pakets fertig ist. */
export const warteAufNachschub = (paketId: number) => laufend.get(paketId) ?? Promise.resolve();

/**
 * Startet den Nachschub. Kommt sofort zurück; die Seite zeigt „entsteht gerade“ und lädt sich neu, bis er fertig ist. Je Paket
 * läuft nur einer: ein doppelter Tipp zahlt nicht doppelt.
 */
export function starteNachschub(paketId: number, wunsch: Wunsch, teacherId: number | null, now: Date = new Date()): { ok: true } | { fehler: string } {
  const p = getStoffpaket(paketId);
  if (!p || p.art !== "test") return { fehler: "Dieses Test-Paket gibt es nicht mehr." };
  if (p.status !== "uebernommen") return { fehler: "Bitte das Test-Paket zuerst übernehmen." };
  const pruefung = p.pruefung_id ? repo.getTest(p.pruefung_id) : null;
  if (!pruefung) return { fehler: "Die Prüfung zu diesem Test-Paket gibt es nicht mehr." };
  if (nachschubLaeuft(p, now.getTime())) return { ok: true };
  const geht = nachschubMoeglich(p.student_id);
  if (!geht.ok) return { fehler: geht.grund };
  const ampel = ampelVon(p);
  const blaetter = blaetterFuer(p, wunsch, { ampel, testDatum: pruefung.date, heute: wienerDatum(now) });
  if (!blaetter.length) {
    return { fehler: wunsch.art === "thema" ? "Dieses Thema gehört nicht zu diesem Test-Paket." : pruefung.date <= wienerDatum(now) ? "Der Test ist heute oder schon vorbei." : spaeterMehr(pruefung.date, wienerDatum(now)) ? `Für die nächsten ${TAGE_MAX} Tage gibt es schon Übungsblätter. Blätter für die Tage danach lassen sich ab morgen erstellen.` : "Für alle Tage bis zum Test gibt es schon ein Übungsblatt." };
  }
  const was = wunsch.art === "thema" ? `Neue Aufgaben zu „${wunsch.thema}“` : blaetter.length === 1 ? "Ein Übungsblatt für zu Hause" : `${blaetter.length} Übungsblätter für zu Hause`;
  setzeNachschub(paketId, { status: "laeuft", was, seit: now.toISOString() });
  const job = fuehreAus(p, blaetter, ampel, pruefung, teacherId, was, now).catch((err) => {
    console.error("[Nachschub]", err instanceof Error ? err.message : err);
    setzeNachschub(paketId, { status: "fehler", was, seit: now.toISOString(), fehler: "Das Erstellen ging nicht. Bitte noch einmal versuchen." });
  });
  laufend.set(paketId, job);
  void job.finally(() => laufend.delete(paketId));
  return { ok: true };
}

async function fuehreAus(p: Stoffpaket, blaetter: ReturnType<typeof blaetterFuer>, ampel: Ampel, pruefung: repo.TestResult, teacherId: number | null, was: string, now: Date): Promise<void> {
  const seit = now.toISOString();
  const student = repo.getStudent(p.student_id);
  if (!student) return setzeNachschub(p.id, { status: "fehler", was, seit, fehler: "Diesen Schüler gibt es nicht mehr." });
  const { stufe, grade } = stufeVon(student);
  const faehigkeiten = skillsForPrompt(student, p.fach);
  const namen = bekannteNamen();
  const unit = runningUnitForStudent(student.id);
  const meta = { teacherId, studentId: student.id, unitId: unit?.id ?? null };
  // die Aufgaben, die es schon gibt: an die KI (keine noch einmal) und als Schlüssel, an dem die App Doppelte erkennt
  const vorhandene = aufgabenVon(p)
    .map((a) => ({ thema: a.thema, task: repo.getTask(a.id) }))
    .filter((x): x is { thema: string; task: NonNullable<ReturnType<typeof repo.getTask>> } => Boolean(x.task));
  const auftrag: NachschubAuftrag = {
    fach: p.fach,
    stufe,
    pruefung: `${pruefung.kind || "Test"} am ${Number(pruefung.date.slice(8, 10))}.${Number(pruefung.date.slice(5, 7))}.${pruefung.date.slice(0, 4)}`,
    themen: ampel.themen.map((t) => ({ name: t.thema, stand: standSatz(t) })),
    lernzettel: p.lernzettel,
    vorhandene: vorhandene.map((x) => ({ thema: x.thema, aufgabe: x.task.prompt, loesung: antwortText(x.task) || x.task.solution || "" })),
    blaetter: blaetter.map(({ titel, art, themen, anzahl }) => ({ titel, art, themen, anzahl })),
    faehigkeiten: faehigkeiten.map(({ id, name, area }) => ({ id, name, area })),
    beispielNamen: beispielNamen(namen, p.id + blaetter.length),
  };
  const out = await runAI("nachschub", NachschubSchema, NACHSCHUB_SYSTEM, [{ type: "text", text: nachschubText(auftrag, namen) }], { meta: { ...meta, trigger: "testpaket-nachschub" } });
  const calls = out.callId ? [out.callId] : [];
  if (!out.ok) return setzeNachschub(p.id, { status: "fehler", was, seit, fehler: out.message }, calls);

  const weggelassen: string[] = [];
  const erlaubt = new Map(faehigkeiten.filter((s) => s.subject === p.fach).map((s) => [s.id, s]));
  const gesehen = new Set(vorhandene.map((x) => aufgabenSchluessel(x.task.prompt)));
  const themaVon = themaAus(p.themen);
  const entwuerfe: TaskDraft[][] = blaetter.map((b, i) =>
    aufgabenAusKi(out.data.blaetter[i]?.aufgaben ?? [], { fach: p.fach, erlaubt, skillIds: p.skill_ids, max: b.anzahl, wo: (k) => `${b.titel}, Aufgabe ${k + 1}`, weggelassen, themaVon, gesehen, ohneFaehigkeit: !fachHatFaehigkeiten(p.fach) })
      // ein Blatt zu einem Thema trägt dieses Thema, auch wenn die KI es anders geschrieben hat
      .map((t) => (b.thema && p.themen.length ? { ...t, data: { ...t.data, thema: b.thema } } : t)),
  );
  // die zweite Prüfung über alle neuen Aufgaben
  const flach = entwuerfe.flatMap((ts, i) => ts.map((t, k) => ({ i, k, t })));
  const z = await pruefeAufgabenZweimal(flach.map((x) => x.t), { fach: p.fach, stufe, meta });
  if (z.callId) calls.push(z.callId);
  const unsicher: string[] = [];
  if (z.behalten) {
    const behalten = z.behalten;
    flach.forEach((x, n) => {
      if (!behalten[n]) weggelassen.push(`${blaetter[x.i].titel}, Aufgabe ${x.k + 1}: ${z.gruende[n]}`);
    });
    entwuerfe.forEach((ts, i) => {
      entwuerfe[i] = ts.filter((_, k) => behalten[flach.findIndex((x) => x.i === i && x.k === k)]);
    });
  } else if (z.hinweis) unsicher.push(`${was}: ${z.hinweis}`);

  const first = student.name.split(" ")[0];
  let angelegt = 0;
  blaetter.forEach((b, i) => {
    const tasks = entwuerfe[i];
    if (!tasks.length) return;
    repo.createWorksheet(
      {
        title: `${first} – ${b.rolle === "tag" ? `Übungsblatt für ${datumLabel(b.datum!)}` : `Übungen: ${b.thema}`} (${p.thema || p.fach})`.slice(0, 120),
        subject: p.fach,
        grade,
        school_type: student.school_type,
        klasse: student.klasse,
        topic: (b.thema || p.thema || p.fach).slice(0, 200),
        difficulty: "gemischt",
        task_type: "mixed",
        kind: "uebung",
        source: "ki",
        skill_ids: [...new Set(tasks.flatMap((t) => [t.skillId, ...(t.skillIds ?? [])]).filter((x): x is string => Boolean(x)))],
        student_id: student.id,
        teacher_id: teacherId ?? p.teacher_id,
        status: "entwurf",
        settings: JSON.stringify({ stoffpaket: { id: p.id, rolle: b.rolle, nachschub: true, ...(b.rolle === "uebung" ? { thema: b.thema } : {}), ...(b.datum ? { datum: b.datum } : {}) }, useAI: true }),
      },
      tasks,
    );
    angelegt++;
  });
  ergaenzeStoffpaket(p.id, { weggelassen, unsicher });
  if (!angelegt) return setzeNachschub(p.id, { status: "fehler", was, seit, fehler: "Die KI hat keine brauchbaren neuen Aufgaben geliefert. Bitte noch einmal versuchen." }, calls);
  const fehlen = blaetter.length - angelegt;
  setzeNachschub(p.id, { status: "fertig", was, seit, ...(fehlen ? { hinweis: `${fehlen === 1 ? "Für ein Blatt" : `Für ${fehlen} Blätter`} kamen keine brauchbaren Aufgaben.` } : {}) }, calls);
}

/** Die Übungsblätter für zu Hause, die noch nicht mitgegeben sind und deren Tag nicht vorbei ist. */
export function zumMitgeben(p: Stoffpaket, heute = wienerDatum()): { id: number; datum: string }[] {
  return paketBlaetter(p)
    .filter((b) => b.rolle === "tag" && b.datum && b.datum >= heute && !repo.listAssignmentsForWorksheet(b.id).some((a) => a.student_id === p.student_id))
    .map((b) => ({ id: b.id, datum: b.datum! }));
}

/**
 * „Mitgeben“: jedes Übungsblatt für zu Hause wird eine Hausübung, fällig an seinem Tag. Damit steht es in der Schüler-App, in der
 * nächsten Einheit unter „Hausübung besprechen“, und das gelöste Blatt lässt sich fotografieren und einlesen.
 */
export function gibMit(paketId: number, o: { unitId?: number | null; heute?: string } = {}): { anzahl: number } | { fehler: string } {
  const p = getStoffpaket(paketId);
  if (!p || p.art !== "test" || p.status !== "uebernommen") return { fehler: "Dieses Test-Paket gibt es nicht mehr." };
  const blaetter = zumMitgeben(p, o.heute);
  if (!blaetter.length) return { fehler: "Es gibt kein Übungsblatt für zu Hause, das noch nicht mitgegeben ist." };
  for (const b of blaetter) {
    db().prepare("UPDATE worksheets SET status = 'freigegeben' WHERE id = ?").run(b.id);
    // eine Hausübung ist kein Unterricht: ohne unit_id an der Zuweisung (wie lib/hausuebung.ts)
    const assignmentId = repo.assignWorksheet(b.id, p.student_id, "", null);
    repo.addHomework({
      student_id: p.student_id,
      subject: p.fach,
      description: `Übungsblatt für ${datumLabel(b.datum)} zum Test: ${p.thema || p.fach}`.slice(0, 200),
      due_date: b.datum,
      status: "offen",
      notes: "Übungsblatt bis zum Test (Test-Paket)",
      assignment_id: assignmentId,
      unit_id: o.unitId ?? null,
    });
  }
  return { anzahl: blaetter.length };
}
