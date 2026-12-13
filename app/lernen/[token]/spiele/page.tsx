import Link from "next/link";
import { Frisch } from "@/components/Frisch";
import { ChevronRight, Swords, Trophy } from "lucide-react";
import { notFound } from "next/navigation";
import { BestenlisteTafel } from "@/components/lernen/BestenlisteTafel";
import { Aufklappen } from "@/components/ui";
import { SeitenKopf } from "@/components/lernen/SeitenKopf";
import { BioKachel, BioTestKachel, EuropaKachelBild, FederKachel, OesterreichKachel, PhysikKachel, FunktionenKachel, GeometrieKachel, GraphenKachel, ReportedKachel, SpieleListe } from "@/components/lernen/SpieleListe";
import { meineDuelle } from "@/lib/duelle";
import { bioSicher, bioWahl, biotestStand, biotestWahl, oesterreichStand, oesterreichWahl, physikStand, physikWahl, funktionenStand, funktionenWahl, FV_KAPITEL, geometrieStand, geometrieWahl, GV_KAPITEL, graphenStand, graphenWahl, reportedStand, reportedWahl, RS_KAPITEL, europaSitzt, europaWahl, blaetterWahl, glasThemen, phantomWahl, punkteBestenliste, spielVorschlaege, torHeuteRichtig, wortThemen } from "@/lib/lernspiele";
import { hatEndlos, torTauglich } from "@/lib/lernspiele-typen";
import { federKurz, federSichtbar, federStand } from "@/lib/federwacht";
import { ligaTabelle } from "@/lib/liga";
import { wienerDatum } from "@/lib/planung/zeit";
import * as repo from "@/lib/repo";
import { analyzeStudent } from "@/lib/service";
import { BILDER, erlaubnis, profilVon } from "@/lib/spielprofil";

/**
 * Der Tab „Spiele“ der Schüler-App (niko 2026-11-11: „es sollte übersichtlicher sein, wo Spiele sind, und besser
 * getrennt“). Oben das Spiel, das gerade zum Stoff passt, darunter alle Spiele nach Fach, dann „Gegeneinander“ mit den
 * Duellen. Die Wochenliga steht nur als kleine Zeile da („Ranking muss jetzt nicht sein“).
 *
 * niko 2026-11-26 (aufräumen): Spiele mit Punkten als Wischreihe „Spielhalle“, pro Fach nur die 4 passendsten offen,
 * Test- und Themenspiele ohne Anlass unter „Weitere Spiele“, Bestenlisten zugeklappt, „Neu“ nur 14 Tage.
 *
 * niko 2026-12-09 („zu viele Spiele“, „sehr unübersichtlich“): offen stehen höchstens fünf Spiele (components/lernen/SpieleListe.tsx
 * `OFFEN`): „Für dich“, die mit Anlass und die passendsten. Spielhalle (Blockwerk, Torlauf, Funkelfeld …), alle anderen Spiele und
 * die Themenspiele liegen hinter „Mehr Spiele“; Duelle, Wochenliga und Bestenlisten hinter einem zweiten Knopf, außer ein Duell
 * wartet. Nichts ist gelöscht, jeder Link geht weiter.
 */
export default async function SpieleSeite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const student = repo.getStudentByToken(token);
  if (!student) notFound();
  const heute = wienerDatum();
  const analyse = analyzeStudent(student.id);
  const lernstand = new Map((analyse?.skills ?? []).map((s) => [s.skill.id, s.mastery]));
  const vorschlaege = spielVorschlaege(student, { heute, lernstand });
  const base = `/lernen/${token}`;

  if (!vorschlaege.length) {
    // nur Biologie: dann gibt es „Blätter bestimmen“ allein
    const nurBio = bioWahl(student, heute);
    const nurBiotest = biotestWahl(student, heute);
    const nurOe = oesterreichWahl(student, heute);
    const nurPh = physikWahl(student, heute);
    const nurFv = funktionenWahl(student, heute);
    const nurGv = geometrieWahl(student, heute);
    const nurGr = graphenWahl(student, heute);
    const nurRs = reportedWahl(student, heute);
    const nurBlatt = nurBio?.grund ? null : blaetterWahl(student, heute);
    const eu = europaWahl(student, heute);
    return (
      <>
        <Frisch />
        <SeitenKopf titel="Spiele" text="Kurze Runden zu dem, was du gerade lernst." />
        {nurGr && <GraphenKachel href={`${base}/graphen`} grund={graphenGrund(nurGr)} {...graphenStand(student.id)} className="mt-6" />}
        {nurGv && <GeometrieKachel href={`${base}/spiel?modus=geometrie`} grund={nurGv.grund} verstanden={geometrieStand(student.id).verstanden.length} von={GV_KAPITEL} className="mt-6" />}
        {nurRs && <ReportedKachel href={`${base}/spiel?modus=reported`} grund={nurRs.grund} verstanden={reportedStand(student.id).verstanden.length} von={RS_KAPITEL} className="mt-6" />}
        {nurFv && <FunktionenKachel href={`${base}/spiel?modus=funktionen`} grund={nurFv.grund} verstanden={funktionenStand(student.id).verstanden.length} von={FV_KAPITEL} className="mt-6" />}
        {nurPh && <PhysikKachel href={`${base}/spiel?modus=physik`} grund={nurPh.grund} stationen={Object.keys(physikStand(student.id).sterne).length} className="mt-6" />}
        {nurOe && <OesterreichKachel href={`${base}/spiel?modus=oesterreich`} grund={nurOe.grund} erobert={Object.keys(oesterreichStand(student.id).level).length} className="mt-6" />}
        {nurBiotest && <BioTestKachel href={`${base}/spiel?modus=biotest`} grund={nurBiotest.grund} sicher={biotestStand(student.id).sicher.length} className="mt-6" />}
        {nurBio && <BioKachel href={`${base}/spiel?modus=bio`} grund={nurBio.grund} sicher={bioSicher(student.id).length} className="mt-6" />}
        <Link href={`${base}/spiel?modus=europa`} className="sp-block panel mt-6" data-testid="spiele-europa">
          <EuropaKachelBild />
          <span className="min-w-0 flex-1">
            <span className="sp-titel">Europa</span>
            <span className="sp-kurz">Länder, Hauptstädte und Flaggen auf der Karte.</span>
            {eu.grund && <span className="mt-1 block text-[13px] font-semibold text-ink-2">{eu.grund}</span>}
          </span>
        </Link>
        {nurBlatt ? (
          <Link href={`${base}/spiel?modus=blatt`} className="sp-block panel mt-6" data-testid="spiele-blaetter">
            <span className="sp-blatt-bild" aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/spiele/blaetter/blatt-22.webp" alt="" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="sp-titel">Blätter bestimmen</span>
              <span className="sp-kurz">Schau das Blatt an: welche Pflanze, welche Familie?</span>
              {nurBlatt.grund && <span className="mt-1 block text-[13px] font-semibold text-ink-2">{nurBlatt.grund}</span>}
            </span>
          </Link>
        ) : (
          <p className="panel mt-3 px-5 py-5 text-[16px] text-ink-2" data-testid="spiele-leer">
            Für deine Fächer gibt es sonst noch kein Spiel. Sobald eines dazukommt, steht es hier.
          </p>
        )}
        {federSichtbar(student) && <FederKachel href={`${base}/spiel?modus=feder`} {...federKurz(federStand(student.id))} heute={heute} className="mt-3" />}
      </>
    );
  }

  // Gegeneinander: Duelle zuerst, die Liga klein darunter
  const darf = erlaubnis(student);
  const profil = darf.darf ? profilVon(student.id) : null;
  const duelle = profil?.duelle ? meineDuelle(student.id) : [];
  const dran = duelle.filter((d) => d.binDran).length;
  const liga = profil?.liga ? ligaTabelle(student, heute) : null;
  const ich = liga?.zeilen.find((z) => z.ich);
  // Blockwerk: die Bestenliste zum Anschauen, auch ohne zu spielen
  const blockArt = vorschlaege.find((v) => hatEndlos(v.art))?.art;
  const bestenliste = blockArt ? punkteBestenliste(student, "bloecke") : null;
  const blockLink = (art: string) => `${base}/spiel?modus=bloecke&art=${art}`;
  // Funkelfeld: genauso, mit eigener Bestenliste
  const funkelListe = blockArt ? punkteBestenliste(student, "funkel") : null;
  const funkelLink = (art: string) => `${base}/spiel?modus=funkel&art=${art}`;
  // Torlauf: nur mit einem Spiel, das Antworten zum Wählen hat
  const torArt = vorschlaege.find((v) => torTauglich(v.art))?.art;
  const torListe = torArt ? punkteBestenliste(student, "tor") : null;
  const torLink = (art: string) => `${base}/spiel?modus=tor&art=${art}`;
  // Glasklar: das passendste Thema und die eigene Bestenliste
  const glasThema = glasThemen(student, heute)[0];
  const glasListe = glasThema ? punkteBestenliste(student, "glas") : null;
  const glasLink = `${base}/spiel?modus=glas`;
  // Wortschloss: ebenso
  const wortThema = wortThemen(student, heute)[0];
  const wortListe = wortThema ? punkteBestenliste(student, "wort") : null;
  const wortLink = `${base}/spiel?modus=wort`;
  // Phantombild: für Deutsch in der Unterstufe, oder wenn die Personenbeschreibung Stoff ist
  const phantom = phantomWahl(student, heute);
  const phantomListe = phantom ? punkteBestenliste(student, "phantom") : null;
  const phantomLink = `${base}/spiel?modus=phantom`;
  // Blätter bestimmen: für Biologie (Profil, Test, Einheit)
  const blatt = blaetterWahl(student, heute);
  // Biolabor: Genetik und Nervensystem (4. Klasse)
  const bio = bioWahl(student, heute);
  // Bio Test De La Salle: die Übungen der Lehrkraft (lib/biotest.ts)
  const biotest = biotestWahl(student, heute);
  // Österreich erobern: GWB-Test 3. Klasse (lib/oesterreich.ts); mit Test steht es statt Europa oben
  const oe = oesterreichWahl(student, heute);
  // Physik-Labor: Bewegung und Kräfte (lib/physik.ts)
  const ph = physikWahl(student, heute);
  // Funktionen verstehen: Kapitel zum Begreifen, ohne Punkte (lib/funktionen.ts)
  const fv = funktionenWahl(student, heute);
  // Geometrie verstehen: Höhensatz und Kathetensatz zum Begreifen (lib/geometrie.ts)
  const gv = geometrieWahl(student, heute);
  // Funktionen zeichnen: Erklärung und Übungen zu Parabel, Hyperbel, Wurzelfunktion (lib/graphen.ts)
  const gr = graphenWahl(student, heute);
  // Reported Speech: Kapitel zum Begreifen und Üben (lib/reported.ts)
  const rs = reportedWahl(student, heute);
  // Europa: für alle (lib/europa.ts)
  const eu = europaWahl(student, heute);
  const euSitzt = europaSitzt(student.id);

  const tafeln = Boolean((bestenliste && blockArt) || (torListe && torArt) || (funkelListe && blockArt) || glasListe || wortListe || phantomListe);
  const duelleZeile = (
    <>
        {!darf.darf ? (
          <p className="panel px-5 py-4 text-[15px] text-ink-2">
            <b className="text-ink">Duelle</b> gibt es für dich noch nicht. {darf.grund}
          </p>
        ) : (
          <div className="panel divide-y divide-line">
            <Link href={`${base}/arena`} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-panel">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-wash text-[24px] text-accent">{profil ? BILDER[profil.bild] : <Swords size={24} aria-hidden />}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold">Duelle</span>
                <span className="block text-[14px] text-ink-2">
                  {!profil
                    ? "Fordere jemanden heraus. Die anderen sehen deinen Namen."
                    : !profil.duelle
                      ? "Ausgeschaltet. Antippen, um sie wieder einzuschalten."
                      : dran > 0
                        ? dran === 1
                          ? "1 Duell wartet auf dich"
                          : `${dran} Duelle warten auf dich`
                        : duelle.length > 0
                          ? "Kein Duell wartet. Fordere jemanden heraus."
                          : "Beide spielen dieselben 12 Karten. Wer mehr richtig hat, gewinnt."}
                </span>
              </span>
              {dran > 0 ? <span className="btn btn-primary">Spielen</span> : <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />}
            </Link>
          </div>
        )}
    </>
  );

  return (
    <>
      <Frisch />
      <SeitenKopf titel="Spiele" text="Kurze Runden zu dem, was du gerade lernst." />

      <SpieleListe student={student} heute={heute} lernstand={lernstand} vorschlaege={vorschlaege} href={(art) => `${base}/spiel?art=${art}`} bloecke={blockLink} blockPlatz={bestenliste?.ich ?? null} funkel={funkelLink} funkelPlatz={funkelListe?.ich ?? null} tor={torLink} torPlatz={torListe?.ich ?? null} torHeute={torArt ? torHeuteRichtig(student.id) : 0} glas={glasThema ? { href: glasLink, thema: glasThema.name, platz: glasListe?.ich ?? null } : undefined} wort={wortThema ? { href: wortLink, thema: wortThema.name, platz: wortListe?.ich ?? null } : undefined} phantom={phantom ? { href: phantomLink, grund: phantom.grund, platz: phantomListe?.ich ?? null } : undefined} blatt={blatt ? { href: `${base}/spiel?modus=blatt`, grund: bio?.grund ? undefined : blatt.grund } : undefined} bio={bio ? { href: `${base}/spiel?modus=bio`, grund: biotest?.grund ? undefined : bio.grund, sicher: bioSicher(student.id).length } : undefined} oesterreich={oe ? { href: `${base}/spiel?modus=oesterreich`, grund: oe.grund, erobert: Object.keys(oesterreichStand(student.id).level).length } : undefined} graphen={gr ? { href: `${base}/graphen`, grund: graphenGrund(gr), ...graphenStand(student.id) } : undefined} geometrie={gv ? { href: `${base}/spiel?modus=geometrie`, grund: gv.grund, verstanden: geometrieStand(student.id).verstanden.length, von: GV_KAPITEL } : undefined} reported={rs ? { href: `${base}/spiel?modus=reported`, grund: rs.grund, verstanden: reportedStand(student.id).verstanden.length, von: RS_KAPITEL } : undefined} funktionen={fv ? { href: `${base}/spiel?modus=funktionen`, grund: fv.grund, verstanden: funktionenStand(student.id).verstanden.length, von: FV_KAPITEL } : undefined} physik={ph ? { href: `${base}/spiel?modus=physik`, grund: ph.grund, stationen: Object.keys(physikStand(student.id).sterne).length } : undefined} biotest={biotest ? { href: `${base}/spiel?modus=biotest`, grund: biotest.grund, sicher: biotestStand(student.id).sicher.length } : undefined} europa={{ href: `${base}/spiel?modus=europa`, grund: oe?.grund ? undefined : eu.grund, erobert: Object.values(euSitzt).filter((t) => t.length === 3).length }} feder={federSichtbar(student) ? { href: `${base}/spiel?modus=feder`, ...federKurz(federStand(student.id)) } : undefined} />

      {/* Gegeneinander: offen nur, wenn ein Duell wartet; sonst mit Wochenliga und Bestenlisten zugeklappt (niko, 9.12.2026: zu viel) */}
      {dran > 0 && (
        <section className="mt-9" aria-labelledby="spiele-gegeneinander" data-testid="spiele-gegeneinander">
          <h2 id="spiele-gegeneinander" className="mb-3 text-[18px] font-semibold">
            Gegeneinander
          </h2>
          {duelleZeile}
        </section>
      )}
      {(dran === 0 || tafeln || (liga && ich)) && (
      <section className="mt-4" data-testid="spiele-bestenlisten">
        <Aufklappen label={dran > 0 ? "Wochenliga und Bestenlisten" : tafeln ? "Duelle und Bestenlisten" : "Duelle"} icon={<Trophy size={16} aria-hidden />}>
          <div className="grid gap-4 [&>section]:mt-0">
            {dran === 0 && <div data-testid="spiele-gegeneinander">{duelleZeile}</div>}
            {liga && ich && (
              <Link href={`${base}/arena`} className="panel flex items-center gap-3 px-5 py-3 text-[14px] text-ink-2 transition-colors hover:bg-panel" data-testid="spiele-wochenliga">
                <Trophy size={16} className="shrink-0 text-ink-3" aria-hidden />
                <span className="min-w-0 flex-1">
                  Wochenliga: Platz {ich.platz} in der {liga.stufenName}-Liga · {ich.punkte} Punkte
                </span>
                <ChevronRight size={16} className="shrink-0 text-ink-3" aria-hidden />
              </Link>
            )}
            {bestenliste && blockArt && <BestenlisteTafel liste={bestenliste} spielen={blockLink(blockArt)} arena={`${base}/arena`} />}
            {torListe && torArt && <BestenlisteTafel liste={torListe} spielen={torLink(torArt)} arena={`${base}/arena`} spiel="Torlauf" />}
            {funkelListe && blockArt && <BestenlisteTafel liste={funkelListe} spielen={funkelLink(blockArt)} arena={`${base}/arena`} spiel="Funkelfeld" />}
            {glasListe && <BestenlisteTafel liste={glasListe} spielen={glasLink} arena={`${base}/arena`} spiel="Glasklar" />}
            {wortListe && <BestenlisteTafel liste={wortListe} spielen={wortLink} arena={`${base}/arena`} spiel="Wortschloss" />}
            {phantomListe && <BestenlisteTafel liste={phantomListe} spielen={phantomLink} arena={`${base}/arena`} spiel="Phantombild" />}
          </div>
        </Aufklappen>
      </section>
      )}
    </>
  );
}

/** Warum „Funktionen zeichnen“ oben steht: der Stoff, oder neu für die Oberstufe, bis zehn Funktionen ganz richtig waren. */
function graphenGrund(w: { grund?: string; start: boolean }): string | undefined {
  return w.grund ?? (w.start ? "Erklärung und Übungen" : undefined);
}
