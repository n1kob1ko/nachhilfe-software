import { ArrowLeftRight, Gamepad2, Laptop, PenLine, Presentation } from "lucide-react";
import { ChevronRight } from "lucide-react";
import { chooseDeviceUnitAction } from "@/app/device-actions";
import { SubjectArt } from "@/components/Art";
import { BrandMark } from "@/components/Brand";
import { DeviceLive } from "@/components/device/DeviceLive";
import { Lernspiel } from "@/components/lernen/Lernspiel";
import { GlasSpiel } from "@/components/lernen/GlasSpiel";
import { WortSchloss } from "@/components/lernen/WortSchloss";
import { PhantomSpiel } from "@/components/lernen/PhantomSpiel";
import { BlattSpiel } from "@/components/lernen/BlattSpiel";
import { BioLabor } from "@/components/lernen/BioLabor";
import { BioTest } from "@/components/lernen/BioTest";
import { Geometrie } from "@/components/lernen/geometrie/Geometrie";
import { Funktionen } from "@/components/lernen/funktionen/Funktionen";
import { Reported } from "@/components/lernen/reported/Reported";
import { EuropaSpiel } from "@/components/lernen/EuropaSpiel";
import { FederWacht } from "@/components/lernen/FederWacht";
import { FederKachel, SpieleListe } from "@/components/lernen/SpieleListe";
import { federGeloescht, federKurz, federSchluessel, federSichtbar, federStand } from "@/lib/federwacht";
import { Duell } from "@/components/lernen/Duell";
import { TabletDuellRuf, TabletDuellStart } from "@/components/device/TabletDuell";
import { duellSicht, duellTeilnehmer, wartendesLiveDuell } from "@/lib/duelle";
import { DUELL_ARTEN } from "@/lib/lernspiele-typen";
import { darfMitspielen, wettspielEinstellung } from "@/lib/spielprofil";
import { PairForm } from "@/components/device/PairForm";
import { PraesentationAmGeraet } from "@/components/praesentation/AmGeraet";
import { Solver } from "@/components/Solver";
import { Heft } from "@/components/device/Heft";
import { Lernschritt } from "@/components/device/Lernschritt";
import { tabletSicht } from "@/lib/biko-unterricht";
import { dateienDa, getPraesentation } from "@/lib/praesentationen";
import { deckUrl, praesentationsOrigin } from "@/lib/praesentation-host";
import { getHeft } from "@/lib/heft";
import { alsBlatt } from "@/lib/blatt";
import { StudentQuickRound } from "@/components/StudentQuickRound";
import { WhiteboardLoader } from "@/components/whiteboard/WhiteboardLoader";
import { deviceContext } from "@/lib/device-context";
import { touchDevice } from "@/lib/devices";
import { activeLaptop } from "@/lib/laptop";
import { markDelivered, parseView, pushLive, unitAssignments, unitText } from "@/lib/live";
import { isMinitest, LERNKONTROLLE, showsQuickRound } from "@/lib/quick-round";
import * as repo from "@/lib/repo";
import { stoffAuswahl } from "@/lib/spielkarten";
import { activeMaterial, materialLabel } from "@/lib/current-material";
import { triesFor } from "@/lib/service";
import { clientTasks } from "@/lib/solver-tasks";
import { TextEditor } from "@/components/text/TextEditor";
import { StudentCorrection } from "@/components/text/correction/StudentCorrection";
import { storyForEditor } from "@/lib/picture-story";
import { freigegebeneErwartung } from "@/lib/schreibauftrag-bewertung";
import { auftragFor, fuerSchueler } from "@/lib/schreibauftrag-store";
import { nochAufPapier, textDoc, textsForUnit, wordsLabel } from "@/lib/texts";
import { runningUnits } from "@/lib/units";
import { shortNames } from "@/lib/vornamen";
import { ensureBoardForUnit } from "@/lib/whiteboard";
import { bioLevelStand, bioSicher, bioThemenStand, bioWahl, biotestStand, biotestWahl, geometrieStand, geometrieWahl, GV_KAPITEL, funktionenStand, funktionenWahl, FV_KAPITEL, reportedStand, reportedWahl, RS_KAPITEL, europaRekorde, europaSitzt, europaVerwechsler, europaWahl, blaetterWahl, geseheneBlaetter, sichereBlaetter, bloeckeRekord, endlosRekord, glasThemen, phantomWahl, punkteBestenliste, vorlageGeschafft, punkteRekord, serie, torHeuteRichtig, skillFuerSpiel, spielAntwort, spielVorschau, spielVorschlaege, spielWoher, wortThemen } from "@/lib/lernspiele";
import { wienerDatum } from "@/lib/planung/zeit";
import { analyzeStudent } from "@/lib/service";

/**
 * The student tablet. It belongs to a teacher and shows exactly one of four things:
 * the pairing screen, "Bereit für die nächste Einheit", „Wer arbeitet an diesem Gerät?“ (two units of
 * its teacher run and none is chosen here yet, D26), or the running unit it shows.
 * Nothing of a previous student is ever rendered: everything below comes from that unit.
 */

/** Das Thema zum Bild der Bühne: der aktuelle Stoff des Schülers (Thema und Unterthema). */
const bildThema = (studentId: number) => {
  const m = activeMaterial(studentId)[0];
  return m ? `${m.topic} ${materialLabel(m)}` : null;
};

export default async function DevicePage({ searchParams }: { searchParams: Promise<{ weiter?: string }> }) {
  // nach „Neu laden“ in einem Lernspiel (`?weiter=1`): gleich dort weiterspielen, wo es stand
  const weiter = (await searchParams).weiter === "1";
  const ctx = await deviceContext();
  if (!ctx) return <Pairing />;
  touchDevice(ctx.device.id);
  const { device, unit, student, choices } = ctx;
  const teacherFirst = device.teacher_name.split(" ")[0];

  if (choices.length > 0) {
    const names = shortNames(choices.map((u) => u.student_name));
    return (
      <DeviceLive unitId={null} choosing>
        <Centered>
          <BrandMark height={64} />
          <h1 className="mt-6 text-[30px] font-semibold tracking-[-0.02em]">Wer arbeitet an diesem Gerät?</h1>
          <p className="mt-2 text-[16px] text-ink-2">Tippe auf deinen Namen.</p>
          <div className="mt-8 grid w-full max-w-[520px] gap-4 sm:grid-cols-2">
            {choices.map((u, i) => (
              <form key={u.id} action={chooseDeviceUnitAction}>
                <input type="hidden" name="unit_id" value={u.id} />
                <button className="panel flex min-h-[120px] w-full flex-col items-center justify-center gap-1 px-5 py-6 transition-colors hover:border-accent">
                  <span className="text-[26px] font-semibold">{names[i]}</span>
                  {u.subject && <span className="text-[15px] text-ink-2">{u.subject}</span>}
                </button>
              </form>
            ))}
          </div>
          <p className="mt-8 text-[14px] text-ink-3">Verbunden mit {teacherFirst}</p>
        </Centered>
      </DeviceLive>
    );
  }

  if (!unit || !student) {
    return (
      <DeviceLive unitId={null}>
        <Centered>
          <BrandMark height={80} />
          <h1 className="mt-6 text-[30px] font-semibold tracking-[-0.02em]">Bereit für die nächste Einheit</h1>
          <p className="mt-2 text-[16px] text-ink-2">Verbunden mit {teacherFirst}</p>
        </Centered>
      </DeviceLive>
    );
  }

  const first = student.name.split(" ")[0];
  // two units of the teacher run (D26): the student can hand the tablet over („Wechseln“ asks again)
  const running = runningUnits(device.teacher_id);
  const twoRunning = running.length > 1;
  // Live-Duell am Tablet (lib/duelle.ts): gegen den zweiten Schüler, der gerade gleichzeitig da ist
  const gegenueber = running.length === 2 ? (running.find((u) => u.student_id !== student.id) ?? null) : null;
  const list = unitAssignments(unit.id);
  const view = parseView(unit.device_view);
  // the student works on their own laptop in this unit: exercises and texts are there, the tablet only offers the board
  const onLaptop = Boolean(activeLaptop(unit.id)) && view.kind !== "tafel";
  const current = view.kind === "aufgabe" && !onLaptop ? list.find((a) => a.id === view.assignmentId) : undefined;
  // what is on the screen now has arrived; the teacher's status switches from "nicht angekommen"
  let arrived = false;
  for (const a of onLaptop ? [] : current ? [current] : view.kind === "start" ? list : []) arrived = markDelivered(a.id) || arrived;
  if (arrived) pushLive(unit.id);

  // a Textarbeit of this student: written here, saved continuously
  const text = view.kind === "text" && !onLaptop ? unitText(unit, view.textId) : null;

  const biko = onLaptop ? null : tabletSicht(unit.id);

  const aufAufgaben = view.kind !== "tafel" && view.kind !== "praesentation" && view.kind !== "spiele" && view.kind !== "spiel" && view.kind !== "glas" && view.kind !== "wort" && view.kind !== "phantom" && view.kind !== "blatt" && view.kind !== "europa" && view.kind !== "bio" && view.kind !== "biotest" && view.kind !== "feder" && view.kind !== "verstehen" && view.kind !== "duell";
  let content: React.ReactNode;
  if (onLaptop) {
    content = (
      <div className="panel flex flex-col items-center px-6 py-12 text-center">
        <Laptop size={36} strokeWidth={1.75} className="text-accent" aria-hidden />
        <p className="mt-4 text-[20px] font-semibold">{first} arbeitet am eigenen Laptop</p>
        <p className="mt-1 text-[15px] text-ink-2">Übungen und Texte erscheinen dort. Das Whiteboard geht weiterhin hier.</p>
      </div>
    );
  } else if (biko && view.kind === "start") {
    // „Biko unterrichtet“ (lib/biko-unterricht.ts): statt der Liste der Aufgaben der Schritt der Erklärung mit seiner Frage.
    // Am Tablet steht nichts von Biko (niko, 11.12.2026): die Seite sieht aus wie jede andere der App.
    const praes = biko.art === "schritt" && biko.folie ? getPraesentation(biko.folie.praesId) : null;
    const src = praes && dateienDa(praes) ? deckUrl(praes.token, praes.start_pfad) : null;
    const deck = praes && src && biko.art === "schritt" && biko.folie ? { praesId: praes.id, title: praes.title, src, origin: praesentationsOrigin(), folie: biko.folie.folie } : null;
    content = <Lernschritt sicht={biko} deck={deck} />;
  } else if (text) {
    const story = storyForEditor(text.id, "/geraet/bild");
    const roh = auftragFor(text.id);
    // the student sees the Verständnisfragen without the model answers
    const auftrag = roh ? fuerSchueler(roh) : null;
    content = (
      <>
        <a href="/geraet/ansicht?zu=start" className="mb-3 inline-flex min-h-[44px] items-center text-[15px] font-medium text-ink-2">
          ← Alle Aufgaben
        </a>
        <StudentCorrection textId={text.id} large />
        <TextEditor
          key={text.id}
          textId={text.id}
          saveUrl={`/geraet/text/${text.id}`}
          initial={{ body: textDoc(text), version: text.version, updatedAt: text.updated_at }}
          title={text.title}
          prompt={text.prompt}
          meta={[text.subject, text.topic].filter(Boolean).join(" · ")}
          large
          pictures={story?.pictures}
          targetWords={story?.targetWords ?? auftrag?.target}
          auftrag={auftrag ?? undefined}
          erwartung={auftrag ? (freigegebeneErwartung(text.id) ?? undefined) : undefined}
          handIn={text.status !== "fertig" ? { url: `/geraet/text/${text.id}/abgeben`, home: "/geraet/ansicht?zu=start" } : undefined}
        />
      </>
    );
  } else if (view.kind === "glas") {
    // Glasklar am Tablet: dasselbe Spiel wie in der Schüler-App, für den Schüler der Einheit
    const heute = wienerDatum();
    const themen = glasThemen(student, heute);
    const gewaehlt = themen.find((t) => t.id === view.thema) ?? themen[0];
    content = gewaehlt ? (
      <GlasSpiel
        key={gewaehlt.id}
        token=""
        amTablet
        themen={themen}
        thema={gewaehlt.id}
        serie={serie(student.id, heute)}
        lernstand={(analyzeStudent(student.id)?.skills ?? []).find((s) => s.skill.id === gewaehlt.skill)?.mastery ?? null}
        rekord={punkteRekord(student.id, "glas")}
        bestenliste={punkteBestenliste(student, "glas")}
        zurueck="/geraet/ansicht?zu=spiele"
        themaLink="/geraet/ansicht?zu=glas:"
      />
    ) : (
      <p className="panel px-5 py-5 text-[16px] text-ink-2">Für Glasklar gibt es gerade keine Begriffe.</p>
    );
  } else if (view.kind === "wort") {
    // Wortschloss am Tablet: wie Glasklar
    const heute = wienerDatum();
    const themen = wortThemen(student, heute);
    const gewaehlt = themen.find((t) => t.id === view.thema) ?? themen[0];
    content = gewaehlt ? (
      <WortSchloss
        key={gewaehlt.id}
        token=""
        amTablet
        themen={themen}
        thema={gewaehlt.id}
        serie={serie(student.id, heute)}
        rekord={punkteRekord(student.id, "wort")}
        bestenliste={punkteBestenliste(student, "wort")}
        zurueck="/geraet/ansicht?zu=spiele"
        themaLink="/geraet/ansicht?zu=wort:"
      />
    ) : (
      <p className="panel px-5 py-5 text-[16px] text-ink-2">Für Wortschloss gibt es gerade keine Wörter.</p>
    );
  } else if (view.kind === "phantom") {
    // Phantombild am Tablet: gezählt für den Schüler der Einheit
    const heute = wienerDatum();
    const wahl = phantomWahl(student, heute);
    content = wahl ? (
      <PhantomSpiel
        key={view.teil}
        token=""
        amTablet
        teil={view.teil}
        serie={serie(student.id, heute)}
        rekord={punkteRekord(student.id, "phantom")}
        bestenliste={punkteBestenliste(student, "phantom")}
        geschafft={vorlageGeschafft(student.id)}
        grund={wahl.grund}
        zurueck="/geraet/ansicht?zu=spiele"
      />
    ) : (
      <p className="panel px-5 py-5 text-[16px] text-ink-2">Phantombild gibt es für diesen Schüler gerade nicht.</p>
    );
  } else if (view.kind === "blatt") {
    // Blätter bestimmen am Tablet: gezählt für den Schüler der Einheit
    const heute = wienerDatum();
    const wahl = blaetterWahl(student, heute);
    content = wahl ? (
      <BlattSpiel token="" amTablet serie={serie(student.id, heute)} sicher={sichereBlaetter(student.id)} gesehen={geseheneBlaetter(student.id)} grund={wahl.grund} zurueck="/geraet/ansicht?zu=spiele" />
    ) : (
      <p className="panel px-5 py-5 text-[16px] text-ink-2">Blätter bestimmen gibt es für diesen Schüler gerade nicht.</p>
    );
  } else if (view.kind === "bio") {
    // Biolabor am Tablet: gezählt für den Schüler der Einheit
    const heute = wienerDatum();
    const wahl = bioWahl(student, heute);
    content = wahl ? (
      <BioLabor token="" amTablet serie={serie(student.id, heute)} themen={bioThemenStand(student.id)} sicher={bioSicher(student.id)} level={bioLevelStand(student.id)} grund={wahl.grund} zurueck="/geraet/ansicht?zu=spiele" />
    ) : (
      <p className="panel px-5 py-5 text-[16px] text-ink-2">Das Biolabor gibt es für diesen Schüler gerade nicht.</p>
    );
  } else if (view.kind === "biotest") {
    // Bio Test De La Salle am Tablet: gezählt für den Schüler der Einheit
    const wahl = biotestWahl(student, wienerDatum());
    const st = biotestStand(student.id);
    content = wahl ? (
      <BioTest token="" amTablet sicher={st.sicher} falsch={st.falsch} grund={wahl.grund} zurueck="/geraet/ansicht?zu=spiele" />
    ) : (
      <p className="panel px-5 py-5 text-[16px] text-ink-2">Dieses Bio-Spiel gibt es für diesen Schüler gerade nicht.</p>
    );
  } else if (view.kind === "verstehen") {
    // Kapitel zum Verstehen am Tablet (niko 2026-12-10: in der Stunde fehlte „Höhensatz und Kathetensatz“): dieselben
    // Module wie in der Schüler-App, gezählt für den Schüler der Einheit
    const heute = wienerDatum();
    const zurueck = "/geraet/ansicht?zu=spiele";
    const gv = view.modul === "geometrie" ? geometrieWahl(student, heute) : null;
    const fv = view.modul === "funktionen" ? funktionenWahl(student, heute) : null;
    const rs = view.modul === "reported" ? reportedWahl(student, heute) : null;
    content = gv ? (
      <Geometrie token="" amTablet stand={geometrieStand(student.id)} grund={gv.grund} zurueck={zurueck} />
    ) : fv ? (
      <Funktionen token="" amTablet stand={funktionenStand(student.id)} grund={fv.grund} zurueck={zurueck} />
    ) : rs ? (
      <Reported token="" amTablet stand={reportedStand(student.id)} grund={rs.grund} zurueck={zurueck} />
    ) : (
      <p className="panel px-5 py-5 text-[16px] text-ink-2">Das gibt es für diesen Schüler gerade nicht.</p>
    );
  } else if (view.kind === "feder") {
    // Federwacht am Tablet: der Spielstand gehört dem Schüler der Einheit, nicht dem Gerät
    content = !federSichtbar(student) ? (
      <p className="panel px-5 py-5 text-[16px] text-ink-2">Das gibt es gerade nicht.</p>
    ) : <FederWacht key={student.id} token="" amTablet schluessel={federSchluessel(student.id)} stand={federStand(student.id)} geloescht={federGeloescht(student.id)} zurueck="/geraet/ansicht?zu=spiele" />;
  } else if (view.kind === "europa") {
    // Europa am Tablet: gezählt für den Schüler der Einheit
    const heute = wienerDatum();
    content = (
      <EuropaSpiel
        token=""
        amTablet
        serie={serie(student.id, heute)}
        sitzt={europaSitzt(student.id)}
        rekorde={europaRekorde(student.id)}
        eigeneVerwechsler={europaVerwechsler(student.id).length}
        grund={europaWahl(student, heute).grund}
        zurueck="/geraet/ansicht?zu=spiele"
      />
    );
  } else if (view.kind === "duell") {
    // Live-Duell am Tablet: dieselbe Ansicht wie in der Schüler-App, gespielt für den Schüler der Einheit
    const z = duellTeilnehmer(view.id);
    const vorname = (sid: number | null) => (sid ? (repo.getStudent(sid)?.name.split(" ")[0] ?? "") : "");
    const sicht = duellSicht(student.id, view.id, z ? { von: vorname(z.von), gegen: vorname(z.gegen) } : undefined);
    content = sicht ? (
      <Duell key={sicht.id} token="" amTablet start={sicht} />
    ) : (
      <p className="panel px-5 py-5 text-[16px] text-ink-2">Dieses Duell gibt es nicht mehr.</p>
    );
  } else if (view.kind === "spiele" || view.kind === "spiel") {
    // Lernspiele in der Einheit (niko 2026-11-12: „was wenn der schüler in der einheit spielen will“): dieselben Spiele
    // wie in der Schüler-App, gezählt für den Schüler der Einheit; der geheime Link kommt nie aufs Tablet
    const heute = wienerDatum();
    const lernstand = new Map((analyzeStudent(student.id)?.skills ?? []).map((s) => [s.skill.id, s.mastery]));
    const vorschlaege = spielVorschlaege(student, { heute, lernstand });
    const art = view.kind === "spiel" ? view.art : null;
    let duellStart: React.ReactNode = null;
    const anderer = !art && gegenueber ? repo.getStudent(gegenueber.student_id) : null;
    if (anderer && darfMitspielen(wettspielEinstellung(student.id)) && darfMitspielen(wettspielEinstellung(anderer.id))) {
      // zuerst die Spiele, die zum Stoff der beiden passen
      const passend = [...new Set([...vorschlaege, ...spielVorschlaege(anderer, { heute })].map((v) => v.art).filter((a) => DUELL_ARTEN.includes(a)))];
      duellStart = <TabletDuellStart gegner={shortNames([student.name, anderer.name])[1]} spiele={passend} mehr={DUELL_ARTEN.filter((a) => !passend.includes(a))} />;
    }
    const brett = view.kind === "spiel" ? (view.bloecke ? "bloecke" : view.funkel ? "funkel" : view.tor ? "tor" : undefined) : undefined;
    content =
      art && vorschlaege.length ? (
        <Lernspiel
          key={`${art}${brett ? `-${brett}` : ""}`}
          token=""
          amTablet
          modus={brett}
          bloeckeRekord={bloeckeRekord(student.id)}
          funkelRekord={punkteRekord(student.id, "funkel")}
          torRekord={punkteRekord(student.id, "tor")}
          torHeute={torHeuteRichtig(student.id)}
          bestenliste={brett ? punkteBestenliste(student, brett) : undefined}
          bloeckeLink="/geraet/ansicht?zu=bloecke:"
          funkelLink="/geraet/ansicht?zu=funkel:"
          torLink="/geraet/ansicht?zu=tor:"
          art={art}
          vorschlaege={vorschlaege}
          serie={serie(student.id, heute)}
          lernstand={lernstand.get(skillFuerSpiel(student, art, heute)) ?? null}
          woher={spielWoher(student, art, heute)}
          vorschau={spielVorschau(student, art, heute)}
          antwort={spielAntwort(student, art, heute)}
          rekord={endlosRekord(student.id, art)}
          zurueck="/geraet/ansicht?zu=spiele"
          weiter={weiter}
          stoffSaetze={art === "stoff" ? stoffAuswahl(student.id) : undefined}
        />
      ) : vorschlaege.length ? (
        <div className="geraet-spiele">
          {duellStart}
          <SpieleListe student={student} heute={heute} lernstand={lernstand} vorschlaege={vorschlaege} href={(a) => `/geraet/ansicht?zu=spiel:${a}`} bloecke={(a) => `/geraet/ansicht?zu=bloecke:${a}`} funkel={(a) => `/geraet/ansicht?zu=funkel:${a}`} tor={(a) => `/geraet/ansicht?zu=tor:${a}`} glas={(() => {
              const t = glasThemen(student, heute)[0];
              return t ? { href: "/geraet/ansicht?zu=glas:", thema: t.name } : undefined;
            })()} wort={(() => {
              const t = wortThemen(student, heute)[0];
              return t ? { href: "/geraet/ansicht?zu=wort:", thema: t.name } : undefined;
            })()} phantom={(() => {
              const w = phantomWahl(student, heute);
              return w ? { href: "/geraet/ansicht?zu=phantom:fall", grund: w.grund } : undefined;
            })()} blatt={(() => {
              const w = blaetterWahl(student, heute);
              return w ? { href: "/geraet/ansicht?zu=blatt", grund: w.grund } : undefined;
            })()} bio={(() => {
              const w = bioWahl(student, heute);
              return w ? { href: "/geraet/ansicht?zu=bio", grund: w.grund, sicher: bioSicher(student.id).length } : undefined;
            })()} geometrie={(() => {
              const w = geometrieWahl(student, heute);
              return w ? { href: "/geraet/ansicht?zu=geometrie", grund: w.grund, verstanden: geometrieStand(student.id).verstanden.length, von: GV_KAPITEL } : undefined;
            })()} funktionen={(() => {
              const w = funktionenWahl(student, heute);
              return w ? { href: "/geraet/ansicht?zu=funktionen", grund: w.grund, verstanden: funktionenStand(student.id).verstanden.length, von: FV_KAPITEL } : undefined;
            })()} reported={(() => {
              const w = reportedWahl(student, heute);
              return w ? { href: "/geraet/ansicht?zu=reported", grund: w.grund, verstanden: reportedStand(student.id).verstanden.length, von: RS_KAPITEL } : undefined;
            })()} biotest={(() => {
              const w = biotestWahl(student, heute);
              return w ? { href: "/geraet/ansicht?zu=biotest", grund: w.grund, sicher: biotestStand(student.id).sicher.length } : undefined;
            })()} europa={{ href: "/geraet/ansicht?zu=europa", grund: europaWahl(student, heute).grund, erobert: Object.values(europaSitzt(student.id)).filter((t) => t.length === 3).length }}
            feder={federSichtbar(student) ? { href: "/geraet/ansicht?zu=feder", ...federKurz(federStand(student.id)) } : undefined}
          />
        </div>
      ) : (
        <>
          {duellStart}
          <p className="panel px-5 py-5 text-[16px] text-ink-2">Für deine Fächer gibt es noch kein Spiel.</p>
          {federSichtbar(student) && <FederKachel href="/geraet/ansicht?zu=feder" {...federKurz(federStand(student.id))} heute={heute} className="mt-3" />}
        </>
      );
  } else if (view.kind === "praesentation") {
    content = <PraesentationAmGeraet id={view.id} folie={view.folie} />;
  } else if (view.kind === "tafel") {
    ensureBoardForUnit(unit.id);
    content = <WhiteboardLoader role="schueler" endpoint="/geraet/tafel" query={`?einheit=${unit.id}`} studentName={student.name} backHref="/geraet/ansicht?zu=start" />;
  } else if (current && getHeft(current.id)) {
    // Heft am Tablet (lib/heft.ts): frei mit dem Stift rechnen, beim „Fertig“ wird alles auf einmal geprüft
    const h = getHeft(current.id)!;
    content = <Heft key={`heft-${h.assignmentId}`} assignmentId={h.assignmentId} titel={h.titel} status={h.status} aufgaben={h.aufgaben} felder={h.felder} homeHref="/geraet/ansicht?zu=start" linien={h.linien} vorweg={h.vorweg} kontrolle={h.kontrolle} pdf={h.pdf} />;
  } else if (current) {
    // Schnellrunde (lib/quick-round.ts): derselbe Abgabeweg wie sonst, nur der Ablauf ist ein anderer
    const tasks = clientTasks(current);
    content = showsQuickRound(current.mode, tasks) ? (
      <StudentQuickRound
        key={`${current.id}-schnell`}
        token=""
        via="geraet"
        homeHref="/geraet/ansicht?zu=start"
        assignmentId={current.id}
        title={current.title}
        tasks={tasks}
      />
    ) : (
      <Solver
        key={`${current.id}-${current.solutions_visible}-${current.freigabe ?? ""}`}
        token=""
        via="geraet"
        homeHref="/geraet/ansicht?zu=start"
        assignmentId={current.id}
        title={current.title}
        tasks={tasks}
        maxTries={triesFor(current.mode)}
        test={isMinitest(current.mode)}
        probe={Boolean(repo.getWorksheet(current.worksheet_id)?.probe_test_id)}
        kontrolle={current.note === LERNKONTROLLE}
        blatt={tasks.length > 1 && alsBlatt(repo.getWorksheet(current.worksheet_id)?.settings)}
      />
    );
  } else {
    const open = list.filter((a) => !a.completed_at);
    const texts = textsForUnit(unit.id).filter((t) => t.status !== "fertig" && !t.archived_at && !nochAufPapier(t));
    content = open.length || texts.length ? (
      <ul className="staffel space-y-3">
        {texts.map((t) => (
          <li key={`t${t.id}`}>
            <a href={`/geraet/ansicht?zu=text:${t.id}`} className="panel flex min-h-[72px] items-center gap-4 px-5 py-4 transition-colors hover:border-accent">
              <PenLine size={22} className="shrink-0 text-accent" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold">{t.title}</span>
                <span className="num block text-[14px] text-ink-2">
                  {[t.topic, wordsLabel(t.words)].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="btn btn-primary">
                {t.words > 0 ? "Weiterschreiben" : "Schreiben"} <ChevronRight size={16} aria-hidden />
              </span>
            </a>
          </li>
        ))}
        {open.map((x) => (
          <li key={x.id}>
            <a href={`/geraet/ansicht?zu=aufgabe:${x.id}`} className="panel flex min-h-[72px] items-center gap-4 px-5 py-4 transition-colors hover:border-accent">
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold">{x.title}</span>
                <span className="num block text-[14px] text-ink-2">
                  {x.done_count} von {x.task_count} erledigt
                </span>
              </span>
              <span className="btn btn-primary">
                {x.done_count > 0 ? "Weiter" : "Starten"} <ChevronRight size={16} aria-hidden />
              </span>
            </a>
          </li>
        ))}
      </ul>
    ) : (
      <div className="panel relative flex min-h-[320px] flex-col items-center justify-center overflow-hidden px-6 py-12 text-center">
        <SubjectArt subject={unit.subject} topic={bildThema(unit.student_id)} seed={unit.student_id} className="bogen h-[150px] w-[150px]" />
        <p className="mt-6 text-[26px] font-semibold tracking-[-0.02em]">Gleich geht&apos;s los</p>
        <p className="mt-1 text-[17px] text-ink-2">{teacherFirst} schickt dir eine Aufgabe.</p>
      </div>
    );
  }

  return (
    <DeviceLive unitId={unit.id} view={unit.device_view}>
      {/* keyed by unit: a new student never sees anything left over from the previous one */}
      <div key={unit.id} className={`mx-auto px-4 py-5 has-[.lesen-breit]:max-w-[1320px] ${text && storyForEditor(text.id, "") ? "max-w-[1240px]" : "max-w-[860px]"}`}>
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-3 text-[24px] leading-tight font-semibold">
              {first}
              {twoRunning && (
                <form action={chooseDeviceUnitAction}>
                  <button className="btn btn-ghost btn-sm" title="Ein anderer Schüler arbeitet an diesem Gerät">
                    <ArrowLeftRight size={15} aria-hidden /> Wechseln
                  </button>
                </form>
              )}
            </div>
            <p className="flex items-center gap-2 text-[14px] text-ink-2">
              {unit.subject && <span>{unit.subject}</span>}
              <span className="inline-flex items-center gap-1.5 font-semibold text-green">
                <span className="h-2 w-2 rounded-full bg-green" aria-hidden /> Einheit läuft
              </span>
            </p>
          </div>
          <nav className="flex gap-1 rounded-full bg-panel p-1" aria-label="Ansicht">
            <a
              href="/geraet/ansicht?zu=start"
              aria-current={aufAufgaben ? "page" : undefined}
              className={`flex min-h-[48px] items-center rounded-full px-5 text-[15px] font-semibold ${aufAufgaben ? "bg-surface shadow-[var(--shadow-card)]" : "text-ink-2"}`}
            >
              Aufgaben
            </a>
            {!onLaptop && (
              <a
                href="/geraet/ansicht?zu=spiele"
                aria-current={view.kind === "spiele" || view.kind === "spiel" || view.kind === "duell" || view.kind === "glas" || view.kind === "wort" || view.kind === "phantom" || view.kind === "blatt" || view.kind === "europa" || view.kind === "bio" || view.kind === "biotest" || view.kind === "feder" || view.kind === "verstehen" ? "page" : undefined}
                className={`flex min-h-[48px] items-center gap-2 rounded-full px-5 text-[15px] font-semibold ${view.kind === "spiele" || view.kind === "spiel" || view.kind === "duell" || view.kind === "glas" || view.kind === "wort" || view.kind === "phantom" || view.kind === "blatt" || view.kind === "europa" || view.kind === "bio" || view.kind === "biotest" || view.kind === "feder" || view.kind === "verstehen" ? "bg-surface shadow-[var(--shadow-card)]" : "text-ink-2"}`}
                data-testid="geraet-spiele"
              >
                <Gamepad2 size={18} aria-hidden /> Spiele
              </a>
            )}
            <a href="/geraet/ansicht?zu=tafel" className="flex min-h-[48px] items-center gap-2 rounded-full px-5 text-[15px] font-semibold text-ink-2">
              <Presentation size={18} aria-hidden /> Whiteboard
            </a>
          </nav>
        </header>
        {content}
        {/* ein Live-Duell wartet (vom anderen Schüler oder vom Lehrer gestartet): kommt von selbst */}
        {gegenueber && !onLaptop && view.kind !== "duell" && <TabletDuellRuf anfang={wartendesLiveDuell(student.id)} />}
      </div>
    </DeviceLive>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">{children}</main>;
}

function Pairing() {
  return (
    <main className="mx-auto flex min-h-screen max-w-[440px] flex-col justify-center px-6 py-10">
      <BrandMark height={72} />
      <h1 className="mt-6 text-[28px] leading-tight font-semibold tracking-[-0.02em]">Dieses Tablet mit einem Lehrer verbinden</h1>
      <p className="mt-2 mb-6 text-[15px] text-ink-2">Am Lehrergerät: Erweitert › Schülergeräte › „Tablet verbinden“. Den Code hier eingeben.</p>
      <PairForm />
    </main>
  );
}
