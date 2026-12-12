import { fWert, kurvenPfad, systemVorlage, tabellenPunkte, vorlageSvg, type Funktion, type Zeichnen } from "@/lib/zeichnen";

/** Farben der Kurven in der Erklärung: die erste Kurve blau, weitere zum Vergleich. */
export const KURVEN_FARBEN = ["#1d63c4", "#c2410c", "#15803d", "#7c3aed"];

/**
 * Ein Koordinatensystem wie im Heft (lib/zeichnen.ts `systemVorlage`) mit Kurven und Punkten, als SVG. Für die Erklärung
 * und als Hintergrund beim Zeichnen. Auf weißem Papier, auch im Dunkelmodus: so sieht es aus wie im Heft.
 */
export function GraphBild({
  z,
  kurven = [],
  punkte = false,
  gestrichelt = false,
  beschriftung,
  className = "",
  titel,
}: {
  z: Zeichnen;
  /** Die Kurven: ohne Angabe keine (nur das leere System); `true` an erster Stelle heißt die Funktion von `z` */
  kurven?: (Funktion | true)[];
  /** die Punkte der Wertetabelle von `z` einzeichnen */
  punkte?: boolean;
  /** Kurven gestrichelt (die richtige Lösung über dem Gezeichneten) */
  gestrichelt?: boolean;
  /** kleine Namen an den Kurven, in derselben Reihenfolge */
  beschriftung?: string[];
  className?: string;
  /** für Screenreader */
  titel?: string;
}) {
  const v = systemVorlage(z);
  const pfade = kurven.map((k) => kurvenPfad(k === true ? z : { ...z, f: k }, v));
  return (
    <svg viewBox={`0 0 ${v.breite} ${v.hoehe}`} className={`block h-auto w-full rounded-xl bg-white ${className}`} role="img" aria-label={titel ?? "Koordinatensystem"}>
      <g dangerouslySetInnerHTML={{ __html: vorlageSvg(v) }} />
      {pfade.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={KURVEN_FARBEN[i % KURVEN_FARBEN.length]} strokeWidth={gestrichelt ? 4 : 4.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={gestrichelt ? "14 10" : undefined} />
      ))}
      {punkte &&
        tabellenPunkte(z, v).map((p, i) => (
          <g key={i} stroke="#151f2b" strokeWidth={3} strokeLinecap="round">
            <path d={`M${p.x - 8} ${p.y - 8}L${p.x + 8} ${p.y + 8}M${p.x - 8} ${p.y + 8}L${p.x + 8} ${p.y - 8}`} />
          </g>
        ))}
      {beschriftung?.map((text, i) => {
        const k = kurven[i];
        if (!k) return null;
        const zz = k === true ? z : { ...z, f: k };
        // die Beschriftung an den rechten Rand der Kurve, wo sie noch im Bild ist
        const s = v.system;
        let x = s.x[1] - 0.3;
        let y: number | null = null;
        for (; x > s.x[0]; x -= 0.1) {
          const w = fWert(zz.f, Math.round(x * 10) / 10);
          if (w !== null && w > s.y[0] + 0.5 && w < s.y[1] - 0.5) {
            y = w;
            break;
          }
        }
        if (y === null) return null;
        const px = s.links + (x - s.x[0]) * s.einheit;
        const py = s.oben + (s.y[1] - y) * s.einheit;
        return (
          <text key={`b${i}`} x={px - 6} y={py - 12} textAnchor="end" fontSize={24} fontStyle="italic" fontFamily="Georgia, 'Times New Roman', serif" fill={KURVEN_FARBEN[i % KURVEN_FARBEN.length]} stroke="#fff" strokeWidth={6} paintOrder="stroke">
            {text}
          </text>
        );
      })}
    </svg>
  );
}

