/**
 * **Ein Test-Paket für einen weiteren Schüler** (niko, 10.12.2026: „ich habe gerade 2 schüler und die sind in der selben
 * schulstufe und müssen das selbe lernen aber ich muss 2 mal das paket erstellen lassen“).
 *
 * Ein fertiges Test-Paket wird für einen zweiten Schüler **kopiert**, ohne die KI noch einmal zu fragen: Lernzettel, Kurzcheck,
 * Übungen (auch später dazugekommene), Probetest und Spielkarten. Die Kopie ist ein eigenes Paket mit eigenen Blättern und
 * eigener Prüfung im Kalender des zweiten Schülers; Antworten, Ampel, Einschätzungen und der Test-Fahrplan bleiben je Schüler
 * getrennt. Die Übungsblätter für zu Hause kommen nicht mit: sie hängen an den Tagen und den Schwächen des ersten Schülers und
 * entstehen beim zweiten aus seinem eigenen Fahrplan.
 *
 * Die Kopie ist sofort übernommen (die Lehrkraft hat das Paket beim ersten Schüler gesehen): der Lernzettel steht in der App
 * des zweiten Schülers, der Fahrplan in seiner Einheit. Ein zweites Tippen legt nichts doppelt an (`kopie_von`).
 */
import { db } from "./db";
import { wienerDatum } from "./planung/zeit";
import * as repo from "./repo";
import { checkLevel, klassenLabel } from "./school";
import { speichereSatz, spielkartenVon } from "./spielkarten";
import { getStoffpaket, paketBlaetter, stufeVon, uebernimmStoffpaket, type Stoffpaket } from "./stoffpaket";
import { testpaketZu } from "./testpaket";
import { runningUnitForStudent, runningUnits } from "./units";

const echtesDatum = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;
const vorname = (name: string) => name.split(" ")[0];
/** Das Paket, das wirklich gebaut wurde: eine Kopie einer Kopie zeigt auf das erste. */
const wurzel = (p: Pick<Stoffpaket, "id" | "kopie_von">) => p.kopie_von ?? p.id;
const schulstufe = (s: repo.Student): number | null => {
  const l = checkLevel(s.school_type, s.klasse, s.grade);
  return l.status === "eindeutig" ? l.schulstufe : (s.grade ?? null);
};

/** Das Paket (oder seine Kopie), das dieser Schüler schon hat; sonst null. */
function hatSchon(studentId: number, wurzelId: number): number | null {
  const r = db().prepare("SELECT id FROM stoffpakete WHERE student_id = ? AND (id = ? OR kopie_von = ?) AND art = 'test' AND status IN ('fertig', 'uebernommen') ORDER BY id DESC LIMIT 1").get(studentId, wurzelId, wurzelId) as { id: number } | undefined;
  return r?.id ?? null;
}

export type KopieZiel = {
  id: number;
  name: string;
  /** „3. Klasse Mittelschule“, leer wenn die Schulart fehlt */
  klasse: string;
  /** jetzt = hat gerade eine laufende Einheit, stufe = gleiche Schulstufe wie der erste Schüler, andere = alle übrigen */
  gruppe: "jetzt" | "stufe" | "andere";
};

/**
 * Für wen das Paket übernommen werden kann: alle anderen Schüler, die es noch nicht haben. Zuerst, wer gerade in einer Einheit
 * sitzt (der Fall „zwei Schüler gleichzeitig“), dann die gleiche Schulstufe, dann alle anderen; darin nach Namen.
 */
export function kopieZiele(p: Pick<Stoffpaket, "id" | "kopie_von" | "student_id">): KopieZiel[] {
  const von = repo.getStudent(p.student_id);
  const stufe = von ? schulstufe(von) : null;
  const laufend = new Set(runningUnits().map((u) => u.student_id));
  const rang = { jetzt: 0, stufe: 1, andere: 2 } as const;
  return repo
    .listStudents()
    .filter((s) => s.id !== p.student_id && !hatSchon(s.id, wurzel(p)))
    .map((s): KopieZiel => ({ id: s.id, name: s.name, klasse: s.school_type ? klassenLabel(s.school_type, s.klasse) : "", gruppe: laufend.has(s.id) ? "jetzt" : stufe !== null && schulstufe(s) === stufe ? "stufe" : "andere" }))
    .sort((a, b) => rang[a.gruppe] - rang[b.gruppe] || a.name.localeCompare(b.name, "de"));
}

export type KopieAngebot = { paketId: number; vonName: string; fach: string; thema: string; datum: string; art: string; jetzt: boolean };

/**
 * Für „Test steht an“ beim zweiten Schüler: Test-Pakete anderer Schüler derselben Schulstufe (oder von jemandem, der gerade
 * auch in einer Einheit sitzt), deren Test noch kommt und die dieser Schüler noch nicht hat. Der nächste Test zuerst.
 */
export function kopieAngebote(student: repo.Student, heute = wienerDatum()): KopieAngebot[] {
  const stufe = schulstufe(student);
  const laufend = new Set(runningUnits().map((u) => u.student_id));
  const rows = db()
    .prepare(
      `SELECT p.id FROM stoffpakete p JOIN tests t ON t.id = p.pruefung_id
       WHERE p.art = 'test' AND p.status IN ('fertig', 'uebernommen') AND p.student_id <> ? AND t.date >= ? ORDER BY t.date, p.id DESC`,
    )
    .all(student.id, heute) as { id: number }[];
  const out: KopieAngebot[] = [];
  const gesehen = new Set<number>();
  for (const r of rows) {
    const p = getStoffpaket(r.id);
    const von = p ? repo.getStudent(p.student_id) : null;
    const t = p?.pruefung_id ? repo.getTest(p.pruefung_id) : null;
    if (!p || !von || !t || von.spiele_test != null) continue;
    // wurde für denselben Test ein zweites Paket gebaut, gilt nur das, mit dem gearbeitet wird
    if (testpaketZu(t.id)?.id !== p.id) continue;
    // dasselbe Paket bei mehreren Schülern: einmal anbieten
    if (gesehen.has(wurzel(p)) || hatSchon(student.id, wurzel(p))) continue;
    const jetzt = laufend.has(von.id);
    if (!jetzt && (stufe === null || schulstufe(von) !== stufe)) continue;
    gesehen.add(wurzel(p));
    out.push({ paketId: p.id, vonName: von.name, fach: p.fach, thema: p.thema, datum: t.date, art: t.kind || "Test", jetzt });
  }
  return out.sort((a, b) => Number(b.jetzt) - Number(a.jetzt)).slice(0, 4);
}

/**
 * Kopiert das Test-Paket für `zielId`. `datum` = der Tag, an dem der zweite Schüler den Test hat; leer = derselbe Tag wie beim
 * ersten. Gibt die Id der Kopie zurück (`neu` false: er hatte sie schon), oder einen Satz für die Lehrkraft.
 */
export function kopiereTestpaket(paketId: number, zielId: number, teacherId: number, o: { datum?: string; heute?: string } = {}): { id: number; neu: boolean } | { fehler: string } {
  const p = getStoffpaket(paketId);
  if (!p || p.art !== "test" || (p.status !== "fertig" && p.status !== "uebernommen")) return { fehler: "Dieses Test-Paket ist nicht fertig oder es gibt es nicht mehr." };
  const von = repo.getStudent(p.student_id);
  const ziel = repo.getStudent(zielId);
  if (!von || !ziel || ziel.spiele_test != null) return { fehler: "Bitte wählen, für wen das Test-Paket sein soll." };
  if (ziel.id === von.id) return { fehler: `${vorname(von.name)} hat dieses Test-Paket schon.` };
  const schon = hatSchon(ziel.id, wurzel(p));
  if (schon) return { id: schon, neu: false };

  const heute = o.heute ?? wienerDatum();
  const quelle = p.pruefung_id ? repo.getTest(p.pruefung_id) : null;
  const datum = (o.datum ?? "").trim() || quelle?.date || "";
  if (!echtesDatum(datum)) return { fehler: `Bitte den Tag wählen, an dem ${vorname(ziel.name)} den Test hat.` };
  if (datum < heute) return { fehler: o.datum?.trim() ? "Das Datum liegt in der Vergangenheit. Bitte den Tag wählen, an dem der Test ist." : `Der Test von ${vorname(von.name)} ist schon vorbei. Bitte den Tag wählen, an dem ${vorname(ziel.name)} den Test hat.` };
  const grenze = new Date(`${heute}T12:00:00Z`);
  grenze.setUTCFullYear(grenze.getUTCFullYear() + 1);
  if (datum > grenze.toISOString().slice(0, 10)) return { fehler: "Das Datum liegt mehr als ein Jahr voraus. Bitte prüfen." };

  const conn = db();
  const id = conn.transaction(() => {
    // die Prüfung im Kalender des zweiten Schülers: eine schon eingetragene im selben Fach am selben Tag, sonst eine neue
    const eingetragen = repo.upcomingTests(heute, ziel.id).find((x) => x.subject === p.fach && x.date === datum);
    const themen = quelle?.topics?.length ? quelle.topics : p.themen;
    let pruefungId: number;
    if (eingetragen) {
      pruefungId = eingetragen.id;
      if (!eingetragen.topic.trim()) conn.prepare("UPDATE tests SET topic = ? WHERE id = ?").run((quelle?.topic || p.thema).slice(0, 200), pruefungId);
      if (!(eingetragen.topics ?? []).length && themen.length) conn.prepare("UPDATE tests SET topics = ? WHERE id = ?").run(JSON.stringify(themen), pruefungId);
    } else {
      pruefungId = repo.addTest({ student_id: ziel.id, date: datum, subject: p.fach, kind: quelle?.kind || "Test", topic: (quelle?.topic || p.thema).slice(0, 200), grade: null, points: null, max_points: null, notes: "", skill_ids: [], title: quelle?.title ?? "", topics: themen, status: "geplant", teacher_id: teacherId });
    }

    const unit = runningUnitForStudent(ziel.id);
    const neu = Number(
      conn
        .prepare(
          `INSERT INTO stoffpakete (student_id, teacher_id, unit_id, status, schritt, fach, thema, anweisung, teile, dateien, skill_ids, lernzettel, unsicher, weggelassen, call_ids, art, themen, pruefung_id, fertig_at, kopie_von)
           VALUES (?, ?, ?, 'fertig', '', ?, ?, ?, ?, '[]', ?, ?, ?, ?, '[]', 'test', ?, ?, ?, ?)`,
        )
        .run(ziel.id, teacherId, unit?.id ?? null, p.fach, p.thema, p.anweisung, JSON.stringify(p.teile), JSON.stringify(p.skill_ids), p.lernzettel ? JSON.stringify(p.lernzettel) : null, JSON.stringify(p.unsicher), JSON.stringify(p.weggelassen), JSON.stringify(p.themen), pruefungId, new Date().toISOString(), wurzel(p)).lastInsertRowid,
    );

    // jedes Blatt als eigenes Blatt des zweiten Schülers, mit denselben Aufgaben; die Blätter für zu Hause bleiben beim ersten
    const { grade } = stufeVon(ziel);
    const erste: Partial<Record<"vorbereitung" | "uebung" | "test", number>> = {};
    for (const b of paketBlaetter(p)) {
      if (b.rolle === "tag") continue;
      const w = repo.getWorksheet(b.id);
      if (!w) continue;
      const alt = (() => {
        try {
          return JSON.parse(w.settings ?? "{}") as Record<string, unknown> & { stoffpaket?: Record<string, unknown> };
        } catch {
          return {};
        }
      })();
      const kopf = `${vorname(von.name)} – `;
      const wid = repo.createWorksheet(
        {
          ...w,
          title: (w.title.startsWith(kopf) ? `${vorname(ziel.name)} – ${w.title.slice(kopf.length)}` : w.title).slice(0, 120),
          grade,
          school_type: ziel.school_type,
          klasse: ziel.klasse,
          tags: [],
          student_id: ziel.id,
          teacher_id: teacherId,
          status: "entwurf",
          settings: JSON.stringify({ ...alt, stoffpaket: { ...(alt.stoffpaket ?? {}), id: neu, rolle: b.rolle } }),
          source_worksheet_id: w.id,
        },
        repo.listTasks(w.id),
      );
      if (b.rolle === "test") conn.prepare("UPDATE worksheets SET probe_test_id = ? WHERE id = ?").run(pruefungId, wid);
      erste[b.rolle] ??= wid;
    }
    conn.prepare("UPDATE stoffpakete SET uebung_id = ?, test_id = ?, vorbereitung_id = ? WHERE id = ?").run(erste.uebung ?? null, erste.test ?? null, erste.vorbereitung ?? null, neu);

    for (const s of spielkartenVon(p.id)) speichereSatz({ studentId: ziel.id, teacherId, titel: s.titel, fach: s.fach, text: s.text, aktiv: false, skillId: s.skill_id, stoffpaketId: neu });
    return neu;
  })();
  // übernommen: Lernzettel und Spielkarten in der App des zweiten Schülers, das Paket in seinem Fahrplan
  const u = uebernimmStoffpaket(id, teacherId);
  if ("fehler" in u) return u;
  return { id, neu: true };
}

/** Von wem ein Paket übernommen wurde (der Name des ersten Schülers), sonst null. */
export function kopieVon(p: Pick<Stoffpaket, "kopie_von">): string | null {
  if (!p.kopie_von) return null;
  const q = getStoffpaket(p.kopie_von);
  return q ? (repo.getStudent(q.student_id)?.name ?? null) : null;
}
