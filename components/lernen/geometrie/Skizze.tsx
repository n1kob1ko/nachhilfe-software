"use client";

import { SK_ECKEN, SK_PUNKTE, SK_ROLLEN, STUECKE, type Bild, type SkDreieck, type Stueck } from "@/lib/geometrie";

/**
 * Die verschachtelte Skizze von „Geometrie verstehen“ (Kapitel 10 und 11, lib/geometrie.ts): das Dreieck RST mit dem
 * rechten Winkel bei R, die Höhe g auf die Hypotenuse (Fußpunkt U) und im Dreieck SRU noch einmal die Höhe z auf die
 * untere Seite (Fußpunkt V). Ein Dreieck kann gefärbt sein; seine Stücke haben dann (mit `rollen`) die Farben der
 * früheren Kapitel: Kathete und ihr Abschnitt blau oder orange, die Höhe grün gepunktet. Die Stücke kann man antippen.
 */

const W = 360;
type P = [number, number];

const VON_BIS: Record<Stueck, [keyof typeof SK_PUNKTE, keyof typeof SK_PUNKTE]> = { k: ["R", "T"], e: ["U", "T"], f: ["S", "U"], g: ["R", "U"], z: ["U", "V"], u: ["V", "R"], v: ["S", "V"] };
const ECKEN: Record<SkDreieck, (keyof typeof SK_PUNKTE)[]> = { gross: ["S", "R", "T"], mittel: ["S", "R", "U"], klein: ["R", "U", "V"] };
/** der rechte Winkel jedes Dreiecks: Ecke und die zwei Nachbarn */
const WINKEL: Record<SkDreieck, [keyof typeof SK_PUNKTE, keyof typeof SK_PUNKTE, keyof typeof SK_PUNKTE]> = { gross: ["R", "S", "T"], mittel: ["U", "S", "R"], klein: ["V", "U", "R"] };
const DREIECKE: SkDreieck[] = ["gross", "mittel", "klein"];

export function Skizze({ bild, falsch, onTipp, beschriftung }: { bild: Bild; /** das Stück, auf das gerade falsch getippt wurde */ falsch?: string | null; onTipp: (stueck: Stueck) => void; beschriftung: string }) {
  const sk = bild.skizze;
  if (!sk) return null;
  const feld = bild.feld;
  const e = W / (feld.x1 - feld.x0);
  const H = Math.round((feld.y1 - feld.y0) * e);
  const pt = (n: keyof typeof SK_PUNKTE): P => [(SK_PUNKTE[n][0] - feld.x0) * e, (feld.y1 - SK_PUNKTE[n][1]) * e];
  const [S, R, T, U, V] = [pt("S"), pt("R"), pt("T"), pt("U"), pt("V")];
  const pfad = (pp: P[]) => `M${pp.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join("L")}Z`;
  const mitte = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

  const dazu = (s: Stueck) => !sk.dreieck || s in SK_ROLLEN[sk.dreieck];
  const leise = (s: Stueck) => ((sk.betont.length ? !sk.betont.includes(s) : !dazu(s)) ? "" : undefined);
  const rolle = (s: Stueck) => (sk.dreieck && sk.rollen ? SK_ROLLEN[sk.dreieck][s] : undefined);
  const tippbar = STUECKE.filter((s) => bild.tippbar.includes(s));

  const winkel = (d: SkDreieck, s = 11) => {
    const [ecke, zu1, zu2] = WINKEL[d].map(pt);
    const u = (z: P): P => {
      const l = Math.hypot(z[0] - ecke[0], z[1] - ecke[1]) || 1;
      return [(z[0] - ecke[0]) / l, (z[1] - ecke[1]) / l];
    };
    const [a, b] = [u(zu1), u(zu2)];
    return {
      d: `M${ecke[0] + a[0] * s} ${ecke[1] + a[1] * s}L${ecke[0] + (a[0] + b[0]) * s} ${ecke[1] + (a[1] + b[1]) * s}L${ecke[0] + b[0] * s} ${ecke[1] + b[1] * s}`,
      punkt: [ecke[0] + (a[0] + b[0]) * s * 0.5, ecke[1] + (a[1] + b[1]) * s * 0.5] as P,
    };
  };

  // die Buchstaben stehen außen an ihrem Stück; g und z innen neben ihrer Linie
  const ort: Record<Stueck, { p: P; anker: "start" | "end" | "middle" }> = {
    k: { p: [mitte(R, T)[0] + 11, mitte(R, T)[1] + 5], anker: "start" },
    e: { p: [mitte(U, T)[0] - 8, mitte(U, T)[1] - 9], anker: "end" },
    f: { p: [mitte(S, U)[0] - 8, mitte(S, U)[1] - 9], anker: "end" },
    g: { p: [mitte(R, U)[0] + 9, mitte(R, U)[1] - 3], anker: "start" },
    z: { p: [mitte(U, V)[0] - 9, mitte(U, V)[1] + 8], anker: "end" },
    u: { p: [mitte(V, R)[0], R[1] + 19], anker: "middle" },
    v: { p: [mitte(S, V)[0], S[1] + 19], anker: "middle" },
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="fv-ebene gv-figur gv-skizze" role="group" aria-label={beschriftung} data-dreieck={sk.dreieck ?? undefined} data-testid="gv-figur">
      <path d={pfad([S, R, T])} className="gv-dreieck" />
      {sk.dreieck && <path key={sk.dreieck} d={pfad(ECKEN[sk.dreieck].map(pt))} className="gv-sk-flaeche" data-testid="gv-sk-flaeche" />}

      {DREIECKE.map((d) => {
        const w = winkel(d, d === "gross" ? 12 : 10);
        const still = sk.dreieck && sk.dreieck !== d ? "" : undefined;
        return (
          <g key={d} data-leise={still} className="gv-sk-winkel">
            <path d={w.d} className="gv-winkel" />
            <circle cx={w.punkt[0]} cy={w.punkt[1]} r="1.5" className="gv-winkel-punkt" />
          </g>
        );
      })}

      {/* zuerst die inneren Linien, dann die Seiten: an den Ecken liegen die Seiten oben */}
      {(["z", "g", "v", "u", "f", "e", "k"] as Stueck[]).map((s) => {
        const [von, bis] = VON_BIS[s].map(pt);
        return (
          <line
            key={s}
            x1={von[0]}
            y1={von[1]}
            x2={bis[0]}
            y2={bis[1]}
            className="gv-s gv-sk-s"
            data-innen={s === "g" || s === "z" ? "" : undefined}
            data-t={rolle(s)}
            data-leise={leise(s)}
            data-dick={sk.betont.includes(s) ? "" : undefined}
            data-falsch={falsch === s ? "" : undefined}
            data-tippbar={tippbar.includes(s) ? "" : undefined}
          />
        );
      })}

      <g className="gv-ecken">
        <text x={S[0] - 9} y={S[1] + 5} textAnchor="end">
          S
        </text>
        <text x={R[0] + 9} y={R[1] + 5} textAnchor="start">
          R
        </text>
        <text x={T[0]} y={T[1] - 9} textAnchor="middle">
          T
        </text>
        <text x={U[0] - 5} y={U[1] - 10} textAnchor="end">
          U
        </text>
        <text x={V[0]} y={V[1] + 18} textAnchor="middle">
          V
        </text>
      </g>
      {STUECKE.map((s) => (
        <g key={s} className="gv-schild" data-t={rolle(s)} data-leise={leise(s)} data-testid={`gv-marke-${s}`}>
          <text x={ort[s].p[0]} y={ort[s].p[1]} textAnchor={ort[s].anker}>
            <tspan className="gv-schild-name">{s}</tspan>
          </text>
        </g>
      ))}

      {/* Stücke zum Antippen: breite, unsichtbare Flächen über den Linien, die kurzen zuletzt (sie liegen oben) */}
      {(["k", "f", "v", "e", "g", "z", "u"] as Stueck[])
        .filter((s) => tippbar.includes(s))
        .map((s) => {
          const [von, bis] = VON_BIS[s].map(pt);
          // an den Enden etwas kürzer: wo drei Stücke zusammenlaufen, gehört die Stelle keinem
          const kurz = (a: P, b: P): P => [a[0] + (b[0] - a[0]) * 0.14, a[1] + (b[1] - a[1]) * 0.14];
          const [a, b] = [kurz(von, bis), kurz(bis, von)];
          const los = () => onTipp(s);
          return (
            <line
              key={s}
              x1={a[0]}
              y1={a[1]}
              x2={b[0]}
              y2={b[1]}
              className="gv-tipp gv-sk-tipp"
              role="button"
              tabIndex={0}
              aria-label={`Strecke ${s}, von ${VON_BIS[s][0]} nach ${VON_BIS[s][1]}`}
              onClick={los}
              onKeyDown={(ev) => {
                if (ev.key !== "Enter" && ev.key !== " ") return;
                ev.preventDefault();
                los();
              }}
              data-testid={`gv-tipp-${s}`}
            />
          );
        })}
    </svg>
  );
}

/** Für Vorleser: was die Skizze gerade zeigt. */
export const skizzeText = (bild: Bild) => `Skizze mit drei rechtwinkligen Dreiecken${bild.skizze?.dreieck ? `, gefärbt ist ${SK_ECKEN[bild.skizze.dreieck]}` : ""}`;
