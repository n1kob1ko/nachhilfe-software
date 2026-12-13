import { MathText } from "@/components/MathText";
import { HEFT_BREITE, heftGraphen, type Heft } from "@/lib/heft";
import { vorlageSvg } from "@/lib/zeichnen";
import { BILD_KAESTCHEN, BILD_LINIE, BILD_STIFT, bildHoehe, bildPfad, bildPunkte } from "@/lib/heft-bild";

/**
 * Das Heft, während der Schüler noch schreibt (niko, 12.12.2026, mitten in einer Einheit: „ich sehe nicht, was er schreibt“).
 * Das Tablet speichert die Striche laufend (components/device/Heft.tsx, kurz nach jedem Strich); hier stehen sie je Aufgabe als
 * Bild aus diesen Strichen (lib/heft-bild.ts), auf demselben Papier wie am Tablet. Der Spiegel des Tablets überträgt keine
 * Stiftstriche, darum dieser eigene Weg. Die Seite der Einheit lädt sich alle paar Sekunden neu, das Heft ist also wenige
 * Sekunden hinter dem Stift. Nur für die Lehrkraft.
 */
const TINTE = "#1c2740";
/** Der richtige Graph einer Zeichen-Aufgabe (lib/zeichnen.ts), nur hier bei der Lehrkraft. */
const LOESUNG = "#12924f";

/** `nurZeichnen`: nach dem Prüfen auf der Seite des Hefts, nur die Zeichen-Aufgaben mit dem richtigen Graphen darüber. */
export function HeftLive({ heft, name, nurZeichnen = false }: { heft: Heft; name: string; nurZeichnen?: boolean }) {
  const begonnen = heft.felder.filter((f) => f.striche.length).length;
  const muster = `heft-live-papier-${heft.assignmentId}`;
  const raster = heft.linien ? BILD_LINIE : BILD_KAESTCHEN;
  // Funktion zeichnen: die richtige Kurve und was die App am Gezeichneten misst
  const graphen = heftGraphen(heft);
  return (
    <div className="grid gap-2.5" data-testid="heft-live">
      {!nurZeichnen && <p className="text-[14.5px] text-ink-2" data-testid="heft-live-stand">
        {begonnen ? `${name} hat bei ${begonnen} von ${heft.aufgaben.length} Aufgaben geschrieben.` : `${name} hat noch nichts geschrieben.`} Du siehst hier mit, was {name} schreibt, ein paar Sekunden nach dem Stift.
      </p>}
      {heft.aufgaben.map((a, i) => {
        const f = heft.felder[i];
        const striche = f?.striche ?? [];
        const pfad = bildPfad(striche);
        const punkte = bildPunkte(striche);
        const graph = graphen.get(a.taskId);
        if (nurZeichnen && !a.vorlage) return null;
        const hoehe = a.vorlage ? Math.max(a.vorlage.hoehe, bildHoehe(striche, f.hoehe)) : bildHoehe(striche, f.hoehe);
        return (
          <div key={a.taskId} className="overflow-hidden rounded-xl border border-line" data-testid="heft-live-aufgabe">
            <p className="px-3.5 py-2 text-[14.5px] leading-snug whitespace-pre-line">
              <span className="mr-1.5 font-semibold">{a.nr}</span>
              <MathText text={a.text} />
            </p>
            {pfad || punkte.length || a.vorlage ? (
              <svg viewBox={`0 0 ${HEFT_BREITE} ${hoehe}`} className="block w-full border-t border-line bg-white" role="img" aria-label={`Was ${name} bei Aufgabe ${a.nr} geschrieben hat`} data-testid="heft-live-bild">
                <defs>
                  <pattern id={muster} width={heft.linien ? HEFT_BREITE : raster} height={raster} patternUnits="userSpaceOnUse">
                    <path d={heft.linien ? `M0 ${raster - 0.5}H${HEFT_BREITE}` : `M0 0.5H${raster}M0.5 0V${raster}`} fill="none" stroke={heft.linien ? "#c9d3e3" : "#dfe6f1"} strokeWidth={1} />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill={`url(#${muster})`} />
                {a.vorlage && <g dangerouslySetInnerHTML={{ __html: vorlageSvg(a.vorlage) }} />}
                {graph && (
                  <g data-testid="heft-live-loesung">
                    <path d={graph.pfad} fill="none" stroke={LOESUNG} strokeOpacity={0.6} strokeWidth={5} strokeDasharray="14 10" strokeLinecap="round" />
                    {graph.punkte.map((p, k) => (
                      <circle key={k} cx={p.x} cy={p.y} r={7} fill="none" stroke={LOESUNG} strokeOpacity={0.75} strokeWidth={3} />
                    ))}
                  </g>
                )}
                {pfad && <path d={pfad} fill="none" stroke={TINTE} strokeWidth={BILD_STIFT} strokeLinecap="round" strokeLinejoin="round" />}
                {punkte.map((p, k) => (
                  <circle key={k} cx={p.x} cy={p.y} r={BILD_STIFT / 2} fill={TINTE} />
                ))}
              </svg>
            ) : (
              <p className="border-t border-line px-3.5 py-2 text-[13.5px] text-ink-3">noch leer</p>
            )}
            {graph && (
              <p className="border-t border-line px-3.5 py-2 text-[13.5px] text-ink-2" data-testid="heft-live-graph">
                <span className="font-semibold" style={{ color: LOESUNG }}>Grün gestrichelt</span> ist der richtige Graph, nur du siehst ihn.{" "}
                {graph.mass.urteil === "passt" ? (
                  <span className="font-semibold text-green">Gezeichnet: passt.</span>
                ) : graph.mass.urteil === "fehlt" ? (
                  "Noch kein Graph gezeichnet."
                ) : (
                  <span className="font-semibold text-[#a35a00]">Gezeichnet: passt noch nicht. {graph.mass.grund}</span>
                )}
                {graph.mass.punkteVon > 0 && graph.mass.urteil !== "fehlt" && ` ${graph.mass.punkte} von ${graph.mass.punkteVon} Punkten der Tabelle getroffen.`}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
