import { MathText } from "@/components/MathText";
import { HEFT_BREITE, type Heft } from "@/lib/heft";
import { BILD_KAESTCHEN, BILD_LINIE, BILD_STIFT, bildHoehe, bildPfad, bildPunkte } from "@/lib/heft-bild";

/**
 * Das Heft, während der Schüler noch schreibt (niko, 12.12.2026, mitten in einer Einheit: „ich sehe nicht, was er schreibt“).
 * Das Tablet speichert die Striche laufend (components/device/Heft.tsx, kurz nach jedem Strich); hier stehen sie je Aufgabe als
 * Bild aus diesen Strichen (lib/heft-bild.ts), auf demselben Papier wie am Tablet. Der Spiegel des Tablets überträgt keine
 * Stiftstriche, darum dieser eigene Weg. Die Seite der Einheit lädt sich alle paar Sekunden neu, das Heft ist also wenige
 * Sekunden hinter dem Stift. Nur für die Lehrkraft.
 */
const TINTE = "#1c2740";

export function HeftLive({ heft, name }: { heft: Heft; name: string }) {
  const begonnen = heft.felder.filter((f) => f.striche.length).length;
  const muster = `heft-live-papier-${heft.assignmentId}`;
  const raster = heft.linien ? BILD_LINIE : BILD_KAESTCHEN;
  return (
    <div className="grid gap-2.5" data-testid="heft-live">
      <p className="text-[14.5px] text-ink-2" data-testid="heft-live-stand">
        {begonnen ? `${name} hat bei ${begonnen} von ${heft.aufgaben.length} Aufgaben geschrieben.` : `${name} hat noch nichts geschrieben.`} Du siehst hier mit, was {name} schreibt, ein paar Sekunden nach dem Stift.
      </p>
      {heft.aufgaben.map((a, i) => {
        const f = heft.felder[i];
        const striche = f?.striche ?? [];
        const pfad = bildPfad(striche);
        const punkte = bildPunkte(striche);
        return (
          <div key={a.taskId} className="overflow-hidden rounded-xl border border-line" data-testid="heft-live-aufgabe">
            <p className="px-3.5 py-2 text-[14.5px] leading-snug">
              <span className="mr-1.5 font-semibold">{a.nr}</span>
              <MathText text={a.text} />
            </p>
            {pfad || punkte.length ? (
              <svg viewBox={`0 0 ${HEFT_BREITE} ${bildHoehe(striche, f.hoehe)}`} className="block w-full border-t border-line bg-white" role="img" aria-label={`Was ${name} bei Aufgabe ${a.nr} geschrieben hat`} data-testid="heft-live-bild">
                <defs>
                  <pattern id={muster} width={heft.linien ? HEFT_BREITE : raster} height={raster} patternUnits="userSpaceOnUse">
                    <path d={heft.linien ? `M0 ${raster - 0.5}H${HEFT_BREITE}` : `M0 0.5H${raster}M0.5 0V${raster}`} fill="none" stroke={heft.linien ? "#c9d3e3" : "#dfe6f1"} strokeWidth={1} />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill={`url(#${muster})`} />
                {pfad && <path d={pfad} fill="none" stroke={TINTE} strokeWidth={BILD_STIFT} strokeLinecap="round" strokeLinejoin="round" />}
                {punkte.map((p, k) => (
                  <circle key={k} cx={p.x} cy={p.y} r={BILD_STIFT / 2} fill={TINTE} />
                ))}
              </svg>
            ) : (
              <p className="border-t border-line px-3.5 py-2 text-[13.5px] text-ink-3">noch leer</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
