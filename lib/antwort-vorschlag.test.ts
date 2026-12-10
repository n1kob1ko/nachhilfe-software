/**
 * KI-Vorschlag für freie Antworten (lib/antwort-vorschlag.ts): in „Zu bewerten“ schlägt die KI Richtig, Teilweise oder Falsch
 * mit einem kurzen Grund vor; es zählt nur, was die Lehrkraft tippt. Ein Aufruf je Antwort, kein Name geht hinaus.
 *
 * Kein Schlüssel, kein Aufruf nach außen: der Transport wird ersetzt. Alle Namen und Antworten sind erfunden.
 */
import assert from "node:assert/strict";
import test from "node:test";
import type { AIRequest } from "./ai/router";
import type { TaskDraft } from "./tasks";

process.env.DATABASE_PATH = ":memory:";
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "AI_COMPATIBLE_API_KEY", "AI_COMPATIBLE_BASE_URL", "OLLAMA_BASE_URL", "AI_PROVIDER", "AI_DISABLED", "AI_TOTAL_BUDGET_EUR"]) delete process.env[k];

const IF = "englisch.grammar.if1";
const GL = "mathe.gleichungen.einfach";
const draft = (o: Partial<TaskDraft> & Pick<TaskDraft, "type" | "prompt" | "answer">): TaskDraft => ({ skillId: IF, skillIds: [IF], difficulty: "mittel", data: {}, solution: "", hints: [], errorMap: [], ...o });

const SUPERSTITION = draft({
  type: "free",
  prompt: "Write two sentences about superstitions: one first conditional sentence with if and one with unless.",
  answer: { sample: "if + Present Simple, will + Infinitiv\nunless + bejahtes Verb, will + Infinitiv" },
});
const EMAIL = draft({ type: "free", prompt: "Write an informal e-mail (60–80 words) to a friend about a trip to London.", answer: { sample: "Anrede (Hi …)\nPast Simple für das Erlebte" } });
const OHNE_LOESUNG = draft({ type: "free", prompt: "Write your own if-sentence.", answer: { sample: "" } });
const RECHENWEG = draft({ type: "rechenweg", skillId: GL, skillIds: [GL], prompt: "Löse die Gleichung.", data: { start: "3x + 7 = 22" }, answer: { accepted: ["5"], needWay: true }, solutionSteps: ["3x = 15", "x = 5"] });

async function setup() {
  const { resetForTests, db } = await import("./db");
  resetForTests();
  const repo = await import("./repo");
  const units = await import("./units");
  const service = await import("./service");
  const zb = await import("./zu-bewerten");
  const av = await import("./antwort-vorschlag");
  const { bewerteAntwort } = await import("./bewerten");
  const router = await import("./ai/router");
  router.resetRouter();
  const teacher = repo.listTeachers()[0];
  const sid = repo.createStudent({ name: "Vinzent Probst", grade: 8, klasse: 4, teacher_id: teacher.id, school: "", school_type: "AHS", subjects: ["Englisch"], current_topics: "", strengths_note: "", weaknesses_note: "", goals: "", notes: "" });
  const unit = units.startUnit(teacher.id, sid, { subject: "Englisch", at: Date.now() - 30 * 60_000 }).unit;
  const ws = repo.createWorksheet(
    { title: "Vinzent – Conditional and Unless", subject: "Englisch", grade: 8, school_type: "AHS", klasse: 4, topic: "if-Sätze", difficulty: "mittel", task_type: "free", kind: "uebung", source: "manuell", skill_ids: [IF, GL], status: "freigegeben", student_id: sid },
    [SUPERSTITION, EMAIL, OHNE_LOESUNG, RECHENWEG],
  );
  const aid = repo.assignWorksheet(ws, sid, "", unit.id);
  const tasks = repo.listTasks(ws);
  const antworte = async (taskId: number, answer: string) => {
    await service.submitAnswer({ token: repo.getStudent(sid)!.access_token, assignmentId: aid, taskId, answer, timeMs: 30_000, hintsUsed: 0 });
    return repo.listAttemptsForAssignment(aid).filter((a) => a.task_id === taskId).at(-1)!;
  };
  const zeile = (attemptId: number) => zb.zuBewerten({ unitId: unit.id }).find((z) => z.art === "antwort" && z.attemptId === attemptId) as import("./zu-bewerten").OffeneAntwort | undefined;
  return { db, repo, service, zb, av, bewerteAntwort, router, teacher, sid, unit, aid, tasks, antworte, zeile };
}

/** Die KI antwortet, was `antwort` sagt; jede Anfrage wird gemerkt. */
async function mitKi(antwort: (req: AIRequest) => unknown) {
  process.env.ANTHROPIC_API_KEY = "test-nicht-echt";
  const router = await import("./ai/router");
  const anfragen: AIRequest[] = [];
  router.setTransport(async (req) => {
    anfragen.push(req);
    return { parsed: antwort(req), refusal: false, model: req.model, usage: { input: 700, output: 200, cacheWrite: 0, cacheRead: 0, reasoning: 0 } };
  });
  return {
    anfragen,
    aus: () => {
      router.setTransport(null);
      delete process.env.ANTHROPIC_API_KEY;
    },
  };
}
const TEILWEISE = { forderungen: ["if-Satz: erfüllt", "unless-Satz: Zeitform falsch"], bewertung: "teilweise", grund: "Der if-Satz stimmt. Nach „unless“ steht „saw“, richtig ist „see“." };
const textVon = (req: AIRequest) => (typeof req.content === "string" ? req.content : req.content.map((p) => (p.type === "text" ? p.text : "")).join("\n"));

test("the KI suggests a grade with a short reason; only the teacher's tap counts", async () => {
  const s = await setup();
  const a = await s.antworte(s.tasks[0].id, "If you put your Handbag on the floor, you will never have money. Unless you saw a black cat, you won't have bad luck.");
  assert.equal(a.review, "offen");
  assert.equal(s.zeile(a.id)!.ki, undefined, "without KI the list is as before");

  const ki = await mitKi(() => TEILWEISE);
  try {
    assert.deepEqual(s.zeile(a.id)!.ki, { stand: "wartet" }, "KI on: a suggestion is still to come");
    await s.av.holeVorschlaege([a.id], s.teacher.id);
    assert.equal(ki.anfragen.length, 1);
    assert.deepEqual(s.zeile(a.id)!.ki, { stand: "fertig", bewertung: "teilweise", grund: TEILWEISE.grund });

    // nothing counts yet
    assert.equal(s.repo.getAttempt(a.id)!.review, "offen", "the answer still waits for the teacher");
    assert.equal(s.repo.listAttemptsForStudent(s.sid).length, 0, "a suggestion does not count for the Lernstand");
    assert.equal(s.service.analyzeStudent(s.sid)!.skills.find((x) => x.skill.id === IF)?.mastery ?? null, null);

    // one call per answer: asking again costs nothing
    await s.av.holeVorschlaege([a.id], s.teacher.id);
    await Promise.all([s.av.holeVorschlaege([a.id], s.teacher.id), s.av.holeVorschlaege([a.id], s.teacher.id)]);
    assert.equal(ki.anfragen.length, 1, "the same answer is never paid for twice");

    // the request: task, expectation and answer, on the cheap setting, counted for the student and the unit
    const req = ki.anfragen[0];
    assert.equal(req.fn, "antwort_vorschlag");
    assert.equal(req.thinking, "aus");
    const text = textVon(req);
    assert.match(text, /Write two sentences about superstitions/);
    assert.match(text, /unless \+ bejahtes Verb/);
    assert.match(text, /Unless you saw a black cat/);
    assert.match(text, /Englisch/);
    const call = s.db().prepare("SELECT fn, student_id, unit_id, teacher_id, trigger FROM ai_calls WHERE status = 'ok'").get() as Record<string, unknown>;
    assert.deepEqual(call, { fn: "antwort_vorschlag", student_id: s.sid, unit_id: s.unit.id, teacher_id: s.teacher.id, trigger: "antwort-vorschlag" });

    // the teacher confirms with one tap: now it counts, and the row is gone
    assert.ok("ok" in s.bewerteAntwort(a.id, "teilweise", s.teacher.id));
    assert.equal(s.zeile(a.id), undefined);
    assert.equal(s.repo.listAttemptsForStudent(s.sid).length, 1);
  } finally {
    ki.aus();
  }
});

test("the suggestion is fetched in the background when the answer is handed in, once", async () => {
  const s = await setup();
  const ki = await mitKi(() => TEILWEISE);
  try {
    const a = await s.antworte(s.tasks[0].id, "If you put your bag on the floor, you will never have money. Unless you saw a black cat, you won't have bad luck.");
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(ki.anfragen.length, 1, "asked right after the answer came in");
    assert.deepEqual(s.zeile(a.id)!.ki, { stand: "fertig", bewertung: "teilweise", grund: TEILWEISE.grund }, "there when the teacher opens the list");
    assert.equal(s.repo.getAttempt(a.id)!.review, "offen", "and still only a suggestion");
    await s.av.holeVorschlaege([a.id], s.teacher.id);
    assert.equal(ki.anfragen.length, 1, "the list does not ask again");
    // an answer the app checks itself asks nobody
    await s.antworte(s.tasks[3].id, JSON.stringify({ steps: ["3x = 15", "x = 5"], result: "5" }));
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(ki.anfragen.filter((r) => r.fn === "antwort_vorschlag").length, 1);
  } finally {
    ki.aus();
  }
});

test("no name leaves the app: the student's and names in the answer become [Name]", async () => {
  const s = await setup();
  const a = await s.antworte(s.tasks[1].id, "Dear Max, next week I will fly to London. My name is Vinzent Probst and I booked a hotel. Write soon!");
  const ki = await mitKi(() => ({ forderungen: [], bewertung: "richtig", grund: "Alles da." }));
  try {
    await s.av.holeVorschlaege([a.id], s.teacher.id);
    const alles = `${ki.anfragen[0].system}\n${textVon(ki.anfragen[0])}`;
    assert.doesNotMatch(alles, /Vinzent|Probst|Max\b/);
    assert.match(alles, /Dear \[Name\], next week I will fly to London/);
    assert.match(alles, /\b21 Wörter\b/, "the app counts the words, not the KI");
  } finally {
    ki.aus();
  }
});

test("only typed free answers get a suggestion: no Rechenweg, nothing already graded, never another answer", async () => {
  const s = await setup();
  const frei = await s.antworte(s.tasks[0].id, "If it rains, I will stay at home. Unless you hurry, you will be late.");
  const ohne = await s.antworte(s.tasks[2].id, "If I see a ladder, I walk around it.");
  const weg = await s.antworte(s.tasks[3].id, JSON.stringify({ steps: ["3x = 15"], result: "" }));
  const ki = await mitKi(() => ({ forderungen: [], bewertung: "richtig", grund: "Beide Sätze stimmen." }));
  try {
    assert.deepEqual(s.zeile(frei.id)!.ki, { stand: "wartet" });
    assert.deepEqual(s.zeile(ohne.id)!.ki, { stand: "wartet" }, "a free answer without a stored solution too");
    if (s.repo.getAttempt(weg.id)!.review === "offen") assert.equal(s.zeile(weg.id)!.ki, undefined, "a Rechenweg is not for this");
    assert.ok("ok" in s.bewerteAntwort(ohne.id, "richtig", s.teacher.id));
    await s.av.holeVorschlaege([frei.id, ohne.id, weg.id, 99_999], s.teacher.id);
    assert.equal(ki.anfragen.length, 1, "one request: the open free answer");
    assert.match(textVon(ki.anfragen[0]), /If it rains/);
  } finally {
    ki.aus();
  }
});

test("unsure is a valid answer, and a failure is told shortly and retried only on request", async () => {
  const s = await setup();
  const a = await s.antworte(s.tasks[0].id, "If you break a mirror, you will have bad luck.");
  const b = await s.antworte(s.tasks[1].id, "Hi Tom, I was in London.");
  let kaputt = true;
  const ki = await mitKi((req) => {
    if (/I was in London/.test(textVon(req))) {
      if (kaputt) throw new Error("upstream 529 {\"type\":\"overloaded_error\"}");
      return { forderungen: [], bewertung: "falsch", grund: "Viel zu kurz: 6 statt 60 bis 80 Wörter." };
    }
    return { forderungen: [], bewertung: "unklar", grund: "Der zweite Satz fehlt, vielleicht ist die Antwort nicht fertig." };
  });
  try {
    await s.av.holeVorschlaege([a.id, b.id], s.teacher.id);
    assert.deepEqual(s.zeile(a.id)!.ki, { stand: "fertig", bewertung: "unklar", grund: "Der zweite Satz fehlt, vielleicht ist die Antwort nicht fertig." });
    assert.deepEqual(s.zeile(b.id)!.ki, { stand: "fehler", grund: "KI gerade nicht erreichbar." }, "a short reason, never the provider's text");
    const vorher = ki.anfragen.length;
    await s.av.holeVorschlaege([a.id, b.id], s.teacher.id);
    assert.equal(ki.anfragen.length, vorher, "a failure is not retried by itself");
    kaputt = false;
    await s.av.holeVorschlaege([b.id], s.teacher.id, { neu: true });
    assert.deepEqual(s.zeile(b.id)!.ki, { stand: "fertig", bewertung: "falsch", grund: "Viel zu kurz: 6 statt 60 bis 80 Wörter." });
    await s.av.holeVorschlaege([a.id], s.teacher.id, { neu: true });
    assert.equal(ki.anfragen.length, vorher + 1, "„neu“ repeats a failure, never a finished suggestion");
  } finally {
    ki.aus();
  }
});

test("in the manual KI mode the list never asks by itself", async () => {
  const s = await setup();
  const a = await s.antworte(s.tasks[0].id, "If you find a clover, you will be lucky.");
  const { setKiModus } = await import("./ai/modus");
  const ki = await mitKi(() => TEILWEISE);
  try {
    setKiModus("manual");
    assert.equal(s.zeile(a.id)!.ki, undefined);
    await s.av.holeVorschlaege([a.id], s.teacher.id);
    assert.equal(ki.anfragen.length, 0);
  } finally {
    setKiModus("anthropic");
    ki.aus();
  }
});

test("with the budget used up nothing is asked and the list stays as it was", async () => {
  const s = await setup();
  const a = await s.antworte(s.tasks[0].id, "If you find a clover, you will be lucky.");
  process.env.AI_TOTAL_BUDGET_EUR = "0.000001";
  const ki = await mitKi(() => TEILWEISE);
  try {
    const { logCall } = await import("./ai/log");
    logCall({ fn: "aufgaben", tier: "standard", provider: "anthropic", model: "claude-sonnet-5-5", teacherId: null, unitId: null, studentId: null, trigger: "", input: 1000, output: 1000, cacheWrite: 0, cacheRead: 0, durationMs: 1, costUsd: 1, status: "ok", test: false, at: Date.now() });
    assert.equal(s.zeile(a.id)!.ki, undefined);
    await s.av.holeVorschlaege([a.id], s.teacher.id);
    assert.equal(ki.anfragen.length, 0);
    assert.equal(s.zeile(a.id)!.ki, undefined);
  } finally {
    ki.aus();
    delete process.env.AI_TOTAL_BUDGET_EUR;
  }
});
