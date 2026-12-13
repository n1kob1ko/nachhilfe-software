import { notFound, redirect } from "next/navigation";
import { GlasSpiel } from "@/components/lernen/GlasSpiel";
import { Lernspiel } from "@/components/lernen/Lernspiel";
import { WortSchloss } from "@/components/lernen/WortSchloss";
import { PhantomSpiel } from "@/components/lernen/PhantomSpiel";
import { BlattSpiel } from "@/components/lernen/BlattSpiel";
import { EuropaSpiel } from "@/components/lernen/EuropaSpiel";
import { FederWacht } from "@/components/lernen/FederWacht";
import { BioLabor } from "@/components/lernen/BioLabor";
import { BioTest } from "@/components/lernen/BioTest";
import { OesterreichSpiel } from "@/components/lernen/OesterreichSpiel";
import { PhysikLabor } from "@/components/lernen/physik/PhysikLabor";
import { Funktionen } from "@/components/lernen/funktionen/Funktionen";
import { Geometrie } from "@/components/lernen/geometrie/Geometrie";
import { Reported } from "@/components/lernen/reported/Reported";
import { bioLevelStand, bioSicher, bioThemenStand, bioWahl, biotestStand, biotestWahl, oesterreichStand, oesterreichWahl, physikStand, physikWahl, funktionenStand, funktionenWahl, geometrieStand, geometrieWahl, reportedStand, reportedWahl, europaRekorde, europaSitzt, europaVerwechsler, europaWahl, blaetterWahl, geseheneBlaetter, sichereBlaetter, bloeckeRekord, endlosRekord, glasThemen, phantomWahl, punkteBestenliste, vorlageGeschafft, punkteRekord, serie, torHeuteRichtig, skillFuerSpiel, spielAntwort, spielVorschau, spielVorschlaege, spielWoher, wortThemen } from "@/lib/lernspiele";
import { offenesBlockwerk } from "@/lib/blockwerk-stand";
import { federGeloescht, federSchluessel, federSichtbar, federStand } from "@/lib/federwacht";
import { hatEndlos, istSpielArt, torTauglich, type SpielArt } from "@/lib/lernspiele-typen";
import { wienerDatum } from "@/lib/planung/zeit";
import * as repo from "@/lib/repo";
import { setzeStoffWahl, stoffAuswahl } from "@/lib/spielkarten";
import { analyzeStudent } from "@/lib/service";

/**
 * Ein Lernspiel in der Schüler-App (lib/lernspiele.ts). Ohne `art` das Spiel, das am besten zum Stoff passt;
 * gespielt wird über der Seite (components/lernen/Lernspiel.tsx). Das Kreuz führt zum Tab „Spiele“, mit `?von=start`
 * (Karte auf dem Start) zurück zum Start.
 */
export default async function SpielSeite({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ art?: string; von?: string; modus?: string; thema?: string; teil?: string; weiter?: string; satz?: string }> }) {
  const { token } = await params;
  const { art: gewuenscht, von, modus, thema, teil, weiter, satz } = await searchParams;
  const student = repo.getStudentByToken(token);
  if (!student) notFound();
  // vom Lernzettel eines Satzes Spielkarten („Jetzt die Fragen beantworten“): genau diesen Satz spielen
  if (gewuenscht === "stoff" && satz && /^\d+$/.test(satz)) setzeStoffWahl(student.id, Number(satz));
  // Federwacht (lib/federwacht.ts): nikos Vogel-Spiel, nur zum Spielen; es braucht weder Stoff noch Lernstand
  if (modus === "feder" || gewuenscht === "feder") {
    // vorerst ausgeblendet (lib/federwacht.ts `FEDERWACHT_FUER_ALLE`): ein alter Link führt zu den Spielen
    if (!federSichtbar(student)) redirect(`/lernen/${token}/spiele`);
    return <FederWacht token={token} schluessel={federSchluessel(student.id)} stand={federStand(student.id)} geloescht={federGeloescht(student.id)} zurueck={von === "start" ? `/lernen/${token}` : `/lernen/${token}/spiele`} />;
  }
  const heute = wienerDatum();
  const analyse = analyzeStudent(student.id);
  const lernstand = new Map((analyse?.skills ?? []).map((s) => [s.skill.id, s.mastery]));
  // Glasklar (lib/glasklar.ts): ein eigenes Spielfeld mit Themen statt Spielen
  if (modus === "glas" || gewuenscht === "glas") {
    const themen = glasThemen(student, heute);
    if (!themen.length) redirect(`/lernen/${token}/spiele`);
    const gewaehlt = themen.find((t) => t.id === thema) ?? themen[0];
    return (
      <GlasSpiel
        key={gewaehlt.id}
        token={token}
        themen={themen}
        thema={gewaehlt.id}
        serie={serie(student.id, heute)}
        lernstand={lernstand.get(gewaehlt.skill) ?? null}
        rekord={punkteRekord(student.id, "glas")}
        bestenliste={punkteBestenliste(student, "glas")}
        zurueck={von === "start" ? `/lernen/${token}` : undefined}
        themaLink={`/lernen/${token}/spiel?modus=glas${von === "start" ? "&von=start" : ""}&thema=`}
        arenaLink={`/lernen/${token}/arena`}
      />
    );
  }
  // Wortschloss (lib/wortschloss.ts): ebenso mit Themen
  if (modus === "wort" || gewuenscht === "wort") {
    const themen = wortThemen(student, heute);
    if (!themen.length) redirect(`/lernen/${token}/spiele`);
    const gewaehlt = themen.find((t) => t.id === thema) ?? themen[0];
    return (
      <WortSchloss
        key={gewaehlt.id}
        token={token}
        themen={themen}
        thema={gewaehlt.id}
        serie={serie(student.id, heute)}
        rekord={punkteRekord(student.id, "wort")}
        bestenliste={punkteBestenliste(student, "wort")}
        zurueck={von === "start" ? `/lernen/${token}` : undefined}
        themaLink={`/lernen/${token}/spiel?modus=wort${von === "start" ? "&von=start" : ""}&thema=`}
        arenaLink={`/lernen/${token}/arena`}
      />
    );
  }
  // Europa (lib/europa.ts): für alle
  if (modus === "europa" || gewuenscht === "europa") {
    return (
      <EuropaSpiel
        token={token}
        serie={serie(student.id, heute)}
        sitzt={europaSitzt(student.id)}
        rekorde={europaRekorde(student.id)}
        eigeneVerwechsler={europaVerwechsler(student.id).length}
        grund={europaWahl(student, heute).grund}
        zurueck={von === "start" ? `/lernen/${token}` : undefined}
      />
    );
  }
  // Biolabor (lib/biolabor.ts): Genetik und Nervensystem; im Blockwerk (modus=bloecke) kommen seine Fragen zum Schreiben
  if (modus === "bio" || (gewuenscht === "bio" && modus !== "bloecke")) {
    const wahl = bioWahl(student, heute);
    if (!wahl) redirect(`/lernen/${token}/spiele`);
    return <BioLabor token={token} serie={serie(student.id, heute)} themen={bioThemenStand(student.id)} sicher={bioSicher(student.id)} level={bioLevelStand(student.id)} grund={wahl.grund} zurueck={von === "start" ? `/lernen/${token}` : undefined} />;
  }
  // Funktionen verstehen (lib/funktionen.ts): Kapitel zum Begreifen, je Thema ein Modul
  if (modus === "funktionen" || gewuenscht === "funktionen") {
    const wahl = funktionenWahl(student, heute);
    if (!wahl) redirect(`/lernen/${token}/spiele`);
    return <Funktionen token={token} stand={funktionenStand(student.id)} grund={wahl.grund} zurueck={von === "start" ? `/lernen/${token}` : undefined} />;
  }
  // Geometrie verstehen (lib/geometrie.ts): Höhensatz und Kathetensatz zum Begreifen
  if (modus === "geometrie" || gewuenscht === "geometrie") {
    const wahl = geometrieWahl(student, heute);
    if (!wahl) redirect(`/lernen/${token}/spiele`);
    return <Geometrie token={token} stand={geometrieStand(student.id)} grund={wahl.grund} zurueck={von === "start" ? `/lernen/${token}` : undefined} />;
  }
  // Reported Speech (lib/reported.ts): Kapitel zum Begreifen und Üben
  if (modus === "reported" || gewuenscht === "reported") {
    const wahl = reportedWahl(student, heute);
    if (!wahl) redirect(`/lernen/${token}/spiele`);
    return <Reported token={token} stand={reportedStand(student.id)} grund={wahl.grund} zurueck={von === "start" ? `/lernen/${token}` : undefined} />;
  }
  // Physik-Labor (lib/physik.ts): Bewegung und Kräfte, 3. Klasse
  if (modus === "physik" || gewuenscht === "physik") {
    const wahl = physikWahl(student, heute);
    if (!wahl) redirect(`/lernen/${token}/spiele`);
    const st = physikStand(student.id);
    return <PhysikLabor token={token} geschafft={st.geschafft} sterne={st.sterne} grund={wahl.grund} zurueck={von === "start" ? `/lernen/${token}` : undefined} />;
  }
  // Österreich erobern (lib/oesterreich.ts): GWB-Test 3. Klasse
  if (modus === "oesterreich" || gewuenscht === "oesterreich") {
    const wahl = oesterreichWahl(student, heute);
    if (!wahl) redirect(`/lernen/${token}/spiele`);
    const st = oesterreichStand(student.id);
    return <OesterreichSpiel token={token} sicher={st.sicher} falsch={st.falsch} level={st.level} grund={wahl.grund} zurueck={von === "start" ? `/lernen/${token}` : undefined} />;
  }
  // Bio Test 4.Klasse Vorbereitung De La Salle (lib/biotest.ts): die Übungen der Lehrkraft
  if (modus === "biotest" || gewuenscht === "biotest") {
    const wahl = biotestWahl(student, heute);
    if (!wahl) redirect(`/lernen/${token}/spiele`);
    const st = biotestStand(student.id);
    return <BioTest token={token} sicher={st.sicher} falsch={st.falsch} grund={wahl.grund} zurueck={von === "start" ? `/lernen/${token}` : undefined} />;
  }
  // Blätter bestimmen (lib/blaetter.ts)
  if (modus === "blatt" || gewuenscht === "blatt") {
    const wahl = blaetterWahl(student, heute);
    if (!wahl) redirect(`/lernen/${token}/spiele`);
    return (
      <BlattSpiel
        token={token}
        serie={serie(student.id, heute)}
        sicher={sichereBlaetter(student.id)}
        gesehen={geseheneBlaetter(student.id)}
        grund={wahl.grund}
        zurueck={von === "start" ? `/lernen/${token}` : undefined}
      />
    );
  }
  // Phantombild (lib/phantombild.ts): Fall lösen oder „Text lernen“ (teil=text)
  if (modus === "phantom" || gewuenscht === "phantom" || gewuenscht === "vorlage") {
    const wahl = phantomWahl(student, heute);
    if (!wahl) redirect(`/lernen/${token}/spiele`);
    return (
      <PhantomSpiel
        token={token}
        teil={teil === "text" || gewuenscht === "vorlage" ? "text" : "fall"}
        serie={serie(student.id, heute)}
        rekord={punkteRekord(student.id, "phantom")}
        bestenliste={punkteBestenliste(student, "phantom")}
        geschafft={vorlageGeschafft(student.id)}
        grund={wahl.grund}
        zurueck={von === "start" ? `/lernen/${token}` : undefined}
        arenaLink={`/lernen/${token}/arena`}
      />
    );
  }
  const vorschlaege = spielVorschlaege(student, { heute, lernstand });
  if (!vorschlaege.length) redirect(`/lernen/${token}`);
  // Blockwerk und Funkelfeld brauchen ein Spiel mit einzelnen Karten (nicht die Vokabel-Paare), Torlauf eines mit
  // Antworten zum Wählen (kein Satzbau, kein Zahlenstrahl)
  const brett = modus === "bloecke" || modus === "funkel" || modus === "tor" ? modus : undefined;
  const passt = (a: SpielArt) => (brett === "tor" ? torTauglich(a) : hatEndlos(a));
  const art = istSpielArt(gewuenscht) && (!brett || passt(gewuenscht)) ? gewuenscht : brett ? (vorschlaege.find((v) => passt(v.art))?.art ?? vorschlaege[0].art) : vorschlaege[0].art;
  // Blockwerk: ein angefangenes Spiel zum Weiterspielen (lib/blockwerk-stand.ts)
  const offen = brett === "bloecke" ? offenesBlockwerk(student.id) : null;
  return (
    <Lernspiel
      key={`${art}-${modus ?? ""}`}
      token={token}
      art={art}
      vorschlaege={vorschlaege}
      serie={serie(student.id, heute)}
      lernstand={lernstand.get(skillFuerSpiel(student, art, heute)) ?? null}
      woher={spielWoher(student, art, heute)}
      vorschau={spielVorschau(student, art, heute)}
      antwort={spielAntwort(student, art, heute)}
      rekord={endlosRekord(student.id, art)}
      zurueck={von === "start" ? `/lernen/${token}` : undefined}
      modus={brett}
      bloeckeRekord={bloeckeRekord(student.id)}
      funkelRekord={punkteRekord(student.id, "funkel")}
      torRekord={punkteRekord(student.id, "tor")}
      torHeute={torHeuteRichtig(student.id)}
      bestenliste={brett ? punkteBestenliste(student, brett) : undefined}
      arenaLink={`/lernen/${token}/arena`}
      bloeckeLink={`/lernen/${token}/spiel?modus=bloecke${von === "start" ? "&von=start" : ""}&art=`}
      funkelLink={`/lernen/${token}/spiel?modus=funkel${von === "start" ? "&von=start" : ""}&art=`}
      torLink={`/lernen/${token}/spiel?modus=tor${von === "start" ? "&von=start" : ""}&art=`}
      blockOffen={offen ? { art: offen.art, punkte: offen.punkte } : null}
      weiter={weiter === "1"}
      stoffSaetze={art === "stoff" ? stoffAuswahl(student.id) : undefined}
    />
  );
}
