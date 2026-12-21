/**
 * Lernkarten-Archiv (lib/lernkarten-archiv.ts, niko 2026-12-21): Spielkarten und Vokabellisten kommen einen Monat nach der
 * letzten Änderung ins Archiv, außer ein Test im selben Fach steht an oder „Behalten“ ist an. Alle Namen sind erfunden.
 */
import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PATH = ":memory:";

const KARTEN = ["Hauptstadt von Österreich? = Wien | Graz", "Längster Fluss? = Donau | Inn", "Höchster Berg? = Großglockner | Dachstein", "Größtes Bundesland? = Niederösterreich | Tirol"].join("\n");
const WOERTER = ["dog = der Hund", "cat = die Katze", "house = das Haus", "tree = der Baum"].join("\n");

async function aufbau() {
  const { db } = await import("./db");
  const repo = await import("./repo");
  const ar = await import("./lernkarten-archiv");
  const sk = await import("./spielkarten");
  const vl = await import("./vokabellisten");
  const { wienerDatum, tagAddieren } = await import("./planung/zeit");
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: `Lena Archivtest ${Math.random()}`, grade: 7, klasse: 3, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Geografie", "Englisch"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const heute = wienerDatum();
  const tag = (d: number) => tagAddieren(heute, d);
  /** setzt die letzte Änderung einer Zeile auf „vor `tage` Tagen“ */
  const alt = (tabelle: "spielkarten" | "vokabellisten", id: number, tage: number) => db().prepare(`UPDATE ${tabelle} SET updated_at = ? WHERE id = ?`).run(`${tag(-tage)} 10:00:00`, id);
  const satz = (titel: string, fach: string) => {
    const r = sk.speichereSatz({ studentId: sid, teacherId: teacher.id, titel, fach, text: KARTEN });
    assert.ok(r.ok);
    return r.id;
  };
  const liste = (title: string) => {
    const r = vl.speichereListe({ studentId: sid, teacherId: teacher.id, title, text: WOERTER });
    assert.ok(r.ok);
    return r.id;
  };
  return { db, repo, ar, sk, vl, teacher, sid, heute, tag, alt, satz, liste };
}

test("Fächer: Kurzformen und Langformen gehören zusammen", async () => {
  const { fachPasst } = await import("./lernkarten-archiv");
  assert.ok(fachPasst("Geo", "Geografie"));
  assert.ok(fachPasst("GWB", "Geographie und wirtschaftliche Bildung"));
  assert.ok(fachPasst("Bio", "Biologie und Umweltkunde"));
  assert.ok(fachPasst("Englisch", "E"));
  assert.ok(!fachPasst("Geschichte", "Geografie"));
  assert.ok(!fachPasst("", "Geografie"));
});

test("nach einem Monat ins Archiv: weg aus Spiel, Liste und Übungen; Text und Wiederherstellen bleiben", async () => {
  const { ar, sk, vl, sid, heute, alt, satz, liste } = await aufbau();
  const geoAlt = satz("Geo alt", "Latein");
  const geoNeu = satz("Geo neu", "Latein");
  const vAlt = liste("Unit 1");
  const vNeu = liste("Unit 5");
  alt("spielkarten", geoAlt, 31);
  alt("spielkarten", geoNeu, 29);
  alt("vokabellisten", vAlt, 40);
  alt("vokabellisten", vNeu, 3);

  const plan = ar.archivPlan("spielkarten", sk.getSatz(geoNeu)!, heute);
  assert.equal(plan.art, "datum");
  assert.ok(!ar.archivFaellig(plan, heute), "29 Tage: noch nicht");

  const lauf = ar.archivLauf(heute);
  assert.deepEqual(lauf.spielkarten, [geoAlt]);
  assert.deepEqual(lauf.vokabeln, [vAlt]);
  assert.deepEqual(ar.archivLauf(heute), { spielkarten: [], vokabeln: [] }, "ein zweiter Lauf ändert nichts");

  assert.deepEqual(sk.saetzeVon(sid).map((s) => s.id), [geoNeu]);
  assert.deepEqual(sk.spielSaetze(sid).map((s) => s.id), [geoNeu], "nicht mehr im Spiel");
  assert.deepEqual(sk.archivSaetzeVon(sid).map((s) => [s.id, s.archiv_grund]), [[geoAlt, "auto"]]);
  assert.equal(sk.getSatz(geoAlt)!.text, KARTEN, "der Text bleibt");
  assert.deepEqual(vl.listenVon(sid).map((l) => l.id), [vNeu]);
  assert.deepEqual(vl.archivListenVon(sid).map((l) => l.id), [vAlt]);
  assert.deepEqual(vl.vokabelQuelle(sid).titel, ["Unit 5"], "„alle Listen“ ohne Archiv");
  assert.deepEqual(vl.vokabelQuelle(sid, [vAlt]).titel, ["Unit 1"], "ausdrücklich gewählt: auch aus dem Archiv");

  // Wiederherstellen: zurück, und der nächste Monat beginnt heute
  assert.ok(ar.holeZurueck("spielkarten", geoAlt));
  assert.deepEqual(sk.spielSaetze(sid).map((s) => s.id).sort(), [geoAlt, geoNeu].sort());
  assert.deepEqual(ar.archivLauf(heute).spielkarten, []);
  // Speichern einer archivierten Liste holt sie auch zurück
  ar.archiviere("vokabeln", vNeu, "hand");
  assert.equal(vl.listenVon(sid).length, 0);
  assert.ok(vl.speichereListe({ id: vNeu, studentId: sid, teacherId: null, title: "Unit 5", text: WOERTER }).ok);
  assert.deepEqual(vl.listenVon(sid).map((l) => l.id), [vNeu]);
});

test("ein Test im selben Fach hält die Karten bis zum Tag danach; „Behalten“ hält sie immer", async () => {
  const { ar, sk, vl, repo, sid, heute, tag, alt, satz, liste } = await aufbau();
  const geo = satz("Europa", "Geo");
  const bio = satz("Zelle", "Bio");
  const latein = satz("Latein Lektion 1", "Latein");
  const englisch = liste("Unit 3");
  for (const id of [geo, bio, latein]) alt("spielkarten", id, 45);
  alt("vokabellisten", englisch, 45);
  repo.addTest({ student_id: sid, date: tag(5), subject: "Geografie", kind: "Test", topic: "Europa", grade: null, points: null, max_points: null, notes: "", skill_ids: [], status: "geplant" });
  repo.addTest({ student_id: sid, date: tag(2), subject: "Englisch", kind: "Schularbeit", topic: "", grade: null, points: null, max_points: null, notes: "", skill_ids: [], status: "geplant" });
  ar.setzeBehalten("spielkarten", latein, true);

  const p = ar.archivPlan("spielkarten", sk.getSatz(geo)!, heute);
  assert.equal(p.art, "test");
  assert.equal(p.art === "test" && p.ab, tag(6), "am Tag nach dem Test");
  assert.equal(ar.archivPlan("spielkarten", sk.getSatz(latein)!, heute).art, "behalten");

  // nur die Zeilen dieses Schülers (der Lauf geht über alle; der Test davor hat auch welche)
  const eigene = new Set([geo, bio, latein, englisch]);
  const lauf = (d: string) => {
    const r = ar.archivLauf(d);
    return { spielkarten: r.spielkarten.filter((id) => eigene.has(id)), vokabeln: r.vokabeln.filter((id) => eigene.has(id)) };
  };
  assert.deepEqual(lauf(heute), { spielkarten: [bio], vokabeln: [] }, "nur Bio: kein Test, nicht behalten");
  assert.deepEqual(lauf(tag(3)), { spielkarten: [], vokabeln: [englisch] }, "Englisch nach der Schularbeit");
  assert.deepEqual(lauf(tag(6)).spielkarten, [geo], "Geo nach dem Test");
  assert.deepEqual(lauf(tag(400)).spielkarten, [], "Latein bleibt mit „Behalten“");
  assert.deepEqual(sk.saetzeVon(sid).map((s) => s.id), [latein]);
  assert.equal(vl.listenVon(sid).length, 0);
});

test("Karten aus „Test steht an“ warten auf ihren Test, auch ohne Fach", async () => {
  const { db, ar, sk, repo, sid, heute, tag, alt, satz } = await aufbau();
  const id = satz("Physik Test Kräfte", "");
  alt("spielkarten", id, 40);
  const testId = repo.addTest({ student_id: sid, date: tag(1), subject: "Physik", kind: "Test", topic: "", grade: null, points: null, max_points: null, notes: "", skill_ids: [], status: "geplant", title: "Physik-Test Kräfte" });
  const paket = Number(db().prepare("INSERT INTO stoffpakete (student_id, pruefung_id) VALUES (?, ?)").run(sid, testId).lastInsertRowid);
  db().prepare("UPDATE spielkarten SET stoffpaket_id = ? WHERE id = ?").run(paket, id);
  const p = ar.archivPlan("spielkarten", sk.getSatz(id)!, heute);
  assert.deepEqual(p, { art: "test", datum: tag(1), titel: "Physik-Test Kräfte", ab: tag(2) });
  assert.ok(!ar.archivLauf(heute).spielkarten.includes(id));
  assert.ok(ar.archivLauf(tag(2)).spielkarten.includes(id));
});
