"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { klemme, punkt, raste, zahl, type Bild, type Gerade, type Griff, type Stand } from "@/lib/funktionen";

/**
 * Das Koordinatensystem von „Funktionen verstehen“ (lib/funktionen.ts): Gitter, Achsen, die eigene Gerade, eine
 * vorgegebene, Punkte, Steigungsdreieck, die Klammer für d, der Punkt an der Stelle x, und die Griffe zum Ziehen.
 * Jede Größe hat überall dieselbe Farbe: die Gerade blau, k orange, d grün, die Stelle x violett.
 *
 * Gezeichnet auf 360 × 360 Einheiten (am Handy ein Pixel je Einheit, am Tablet wächst alles mit). Ein Griff rastet auf
 * dem Gitter ein und meldet jeden neuen Wert; `ende` ist wahr, wenn der Finger loslässt oder eine Taste gedrückt wurde.
 */

const W = 360;
const H = 360;

export type Abbildung = { X: (x: number) => number; Y: (y: number) => number; ex: number; ey: number };

const NAME: Record<Griff, string> = { d: "d, Abschnitt auf der y-Achse", k: "k, Steigung", x: "Stelle x", a: "erster Punkt des Steigungsdreiecks", b: "zweiter Punkt des Steigungsdreiecks" };
const FARBE: Record<Griff, string> = { d: "d", k: "k", x: "x", a: "k", b: "k" };

function schrittweite(pxJeEinheit: number): number {
  return [1, 2, 5, 10].find((s) => s * pxJeEinheit >= 22) ?? 20;
}

export function Ebene({
  bild,
  stand,
  spur,
  geist,
  falsch,
  onGriff,
  beschriftung,
}: {
  bild: Bild;
  stand: Stand;
  /** besuchte Stellen x: ihre Punkte bleiben stehen */
  spur: number[];
  /** die Lösung als gestrichelte Hilfslinie */
  geist?: Gerade | null;
  /** die eigene, falsche Gerade nach „Prüfen“, wenn man sie sonst nicht sieht */
  falsch?: Gerade | null;
  onGriff: (griff: Griff, wert: number, ende: boolean) => void;
  beschriftung: string;
}) {
  const id = useId();
  const svg = useRef<SVGSVGElement | null>(null);
  const [zieht, setZieht] = useState<Griff | null>(null);
  const [fokus, setFokus] = useState<Griff | null>(null);
  const [beruehrt, setBeruehrt] = useState(false);
  const { fenster: f, grenzen, raster } = bild;

  const links = f.x0 >= 0 ? 30 : 14;
  const unten = f.y0 >= 0 ? 26 : 14;
  const oben = 18;
  const rechts = 18;
  const ex = (W - links - rechts) / (f.x1 - f.x0);
  const ey = (H - oben - unten) / (f.y1 - f.y0);
  const X = (x: number) => links + (x - f.x0) * ex;
  const Y = (y: number) => H - unten - (y - f.y0) * ey;
  const y = (x: number) => stand.k * x + stand.d;

  const ganze = (von: number, bis: number) => Array.from({ length: Math.floor(bis) - Math.ceil(von) + 1 }, (_, i) => Math.ceil(von) + i);
  const sx = schrittweite(ex);
  const sy = schrittweite(ey);
  const achseY = Y(klemme(0, [f.y0, f.y1]));
  const achseX = X(klemme(0, [f.x0, f.x1]));

  const strecke = (g: Gerade) => ({ x1: X(f.x0 - 1), y1: Y(g.k * (f.x0 - 1) + g.d), x2: X(f.x1 + 1), y2: Y(g.k * (f.x1 + 1) + g.d) });

  // ---------- Griffe ----------
  const ort = (g: Griff): [number, number] => (g === "d" ? [0, stand.d] : g === "k" ? [1, stand.k + stand.d] : g === "x" ? [stand.x, 0] : g === "a" ? [stand.a, y(stand.a)] : [stand.b, y(stand.b)]);
  const wertVon = (g: Griff) => stand[g];
  const grenzenVon = (g: Griff): [number, number] => {
    if (g === "d") return grenzen.d;
    if (g === "k") return [Math.max(grenzen.k[0], f.y0 - stand.d), Math.min(grenzen.k[1], f.y1 - stand.d)];
    return grenzen.x;
  };
  const rasterVon = (g: Griff) => (g === "d" ? raster.d : g === "k" ? raster.k : 1);

  const setze = (g: Griff, roh: number, ende: boolean) => {
    let w = klemme(raste(roh, rasterVon(g)), grenzenVon(g));
    // die zwei Punkte des Dreiecks stehen nie aufeinander
    if ((g === "a" && w === stand.b) || (g === "b" && w === stand.a)) w = wertVon(g);
    if (w !== wertVon(g) || ende) onGriff(g, w, ende);
  };

  const ausZeiger = (g: Griff, e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    const wx = f.x0 + (px - links) / ex;
    const wy = f.y0 + (H - unten - py) / ey;
    return g === "d" ? wy : g === "k" ? wy - stand.d : wx;
  };

  const griffProps = (g: Griff) => ({
    onPointerDown: (e: PointerEvent<SVGGElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setZieht(g);
      setBeruehrt(true);
    },
    onPointerMove: (e: PointerEvent<SVGGElement>) => {
      if (zieht === g) setze(g, ausZeiger(g, e), false);
    },
    onPointerUp: (e: PointerEvent<SVGGElement>) => {
      if (zieht !== g) return;
      setZieht(null);
      setze(g, ausZeiger(g, e), true);
    },
    onPointerCancel: () => setZieht(null),
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      const hoch = e.key === "ArrowUp" || e.key === "ArrowRight";
      const runter = e.key === "ArrowDown" || e.key === "ArrowLeft";
      if (!hoch && !runter) return;
      e.preventDefault();
      setBeruehrt(true);
      setze(g, wertVon(g) + (hoch ? 1 : -1) * rasterVon(g), true);
    },
    onFocus: () => setFokus(g),
    onBlur: () => setFokus(null),
  });

  const blase = (g: Griff) => (g === "d" ? `d = ${zahl(stand.d)}` : g === "k" ? `k = ${zahl(stand.k)}` : g === "x" ? `x = ${zahl(stand.x)}` : null);

  // ---------- Steigungsdreieck ----------
  const dreieck = (() => {
    if (bild.dreieck === "aus" || (!bild.gerade && bild.dreieck === "frei")) return null;
    const [a, b] = bild.dreieck === "eins" ? [0, 1] : [Math.min(stand.a, stand.b), Math.max(stand.a, stand.b)];
    const ya = y(a);
    const yb = y(b);
    const dy = yb - ya;
    const eins = bild.dreieck === "eins";
    // das „1“ bzw. Δx steht auf der Seite, auf der die Gerade nicht ist
    const untenText = dy >= 0 ? 13 : -6;
    return (
      <g className="fv-dreieck" key={`${bild.dreieck}`}>
        <path d={`M${X(a)} ${Y(ya)} L${X(b)} ${Y(ya)} L${X(b)} ${Y(yb)} Z`} className="fv-dreieck-flaeche" />
        <line x1={X(a)} y1={Y(ya)} x2={X(b)} y2={Y(ya)} className="fv-dreieck-laenge" />
        <line x1={X(b)} y1={Y(ya)} x2={X(b)} y2={Y(yb)} className="fv-dreieck-hoehe" />
        <text x={(X(a) + X(b)) / 2} y={Y(ya) + untenText} textAnchor="middle" className="fv-mass">
          {eins ? "1" : `Δx = ${zahl(b - a)}`}
        </text>
        {/* bei einer kleinen Stufe sitzt der Griff auf der Seite: die Zahl rückt neben ihn */}
        <text x={X(b) + (eins && bild.griffe.includes("k") && Math.abs(dy) * ey < 30 ? 18 : 7)} y={(Y(ya) + Y(yb)) / 2 + 4} textAnchor="start" className="fv-mass fv-mass-k">
          {eins ? zahl(dy) : `Δy = ${zahl(dy)}`}
        </text>
      </g>
    );
  })();

  const yx = y(stand.x);
  const xImBild = yx >= f.y0 - 0.01 && yx <= f.y1 + 0.01;

  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="fv-ebene" role="group" aria-label={beschriftung} data-zieht={zieht ?? undefined} data-testid="fv-ebene">
      <defs>
        <clipPath id={`${id}-feld`}>
          <rect x={links - 6} y={oben - 8} width={W - links - rechts + 12} height={H - oben - unten + 16} rx="6" />
        </clipPath>
      </defs>

      {/* Gitter */}
      <g className="fv-gitter">
        {ganze(f.x0, f.x1).map((x) => (
          <line key={`x${x}`} x1={X(x)} y1={oben - 4} x2={X(x)} y2={H - unten + 4} data-stark={x % (sx === 1 ? 5 : sx * 5) === 0 ? "" : undefined} />
        ))}
        {ganze(f.y0, f.y1).map((yy) => (
          <line key={`y${yy}`} x1={links - 4} y1={Y(yy)} x2={W - rechts + 4} y2={Y(yy)} data-stark={yy % (sy === 1 ? 5 : sy * 5) === 0 ? "" : undefined} />
        ))}
      </g>

      {/* Achsen mit Pfeil und Namen */}
      <g className="fv-achse">
        <line x1={links - 6} y1={achseY} x2={W - rechts + 8} y2={achseY} />
        <path d={`M${W - rechts + 12} ${achseY} l-8 -4.5 v9 Z`} />
        <line x1={achseX} y1={H - unten + 6} x2={achseX} y2={oben - 8} />
        <path d={`M${achseX} ${oben - 12} l-4.5 8 h9 Z`} />
      </g>
      <text x={W - rechts + 8} y={achseY - 9} textAnchor="end" className={bild.achsen ? "fv-achsname fv-achsname-wort" : "fv-achsname"}>
        {bild.achsen?.x ?? "x"}
      </text>
      <text x={achseX + 10} y={oben - 3} textAnchor="start" className={bild.achsen ? "fv-achsname fv-achsname-wort" : "fv-achsname"}>
        {bild.achsen?.y ?? "y"}
      </text>

      {/* Zahlen an den Achsen */}
      <g className="fv-zahlen">
        {ganze(f.x0, f.x1)
          .filter((x) => x !== 0 && x % sx === 0 && x < f.x1)
          .map((x) => (
            <text key={`x${x}`} x={X(x)} y={achseY + 14} textAnchor="middle">
              {zahl(x)}
            </text>
          ))}
        {ganze(f.y0, f.y1)
          .filter((yy) => yy !== 0 && yy % sy === 0 && yy < f.y1)
          .map((yy) => (
            <text key={`y${yy}`} x={achseX - 7} y={Y(yy) + 4} textAnchor="end">
              {zahl(yy)}
            </text>
          ))}
        <text x={achseX - 7} y={achseY + 14} textAnchor="end">
          0
        </text>
      </g>

      <g clipPath={`url(#${id}-feld)`}>
        {/* die vorgegebene Gerade */}
        {bild.vorgabe && <line {...strecke(bild.vorgabe)} className="fv-linie fv-linie-vorgabe" key={`v${bild.vorgabe.k}:${bild.vorgabe.d}`} pathLength={1} />}
        {geist && <line {...strecke(geist)} className="fv-linie fv-linie-geist" />}
        {falsch && <line {...strecke(falsch)} className="fv-linie fv-linie-falsch" />}

        {/* die Klammer für d an der y-Achse */}
        {bild.dMarke && stand.d !== 0 && <line x1={achseX} y1={Y(0)} x2={achseX} y2={Y(stand.d)} className="fv-dmarke" />}

        {dreieck}

        {/* die eigene Gerade: ein weicher Schatten darunter, dann die Linie */}
        {bild.gerade && (
          <g key="gerade">
            <line {...strecke(stand)} className="fv-linie fv-linie-schatten" pathLength={1} />
            <line {...strecke(stand)} className="fv-linie fv-linie-haupt" pathLength={1} data-testid="fv-gerade" />
          </g>
        )}

        {/* Hilfslinien zum Punkt an der Stelle x */}
        {bild.xPunkt && xImBild && (
          <g className="fv-lot">
            <line x1={X(stand.x)} y1={Y(0)} x2={X(stand.x)} y2={Y(yx)} />
            <line x1={X(stand.x)} y1={Y(yx)} x2={X(0)} y2={Y(yx)} />
          </g>
        )}
      </g>

      {/* Punkte: besuchte Stellen, vorgegebene Punkte */}
      {spur
        .filter((x) => !(bild.xPunkt && x === stand.x))
        .map((x) => (
          <circle key={`s${x}`} cx={X(x)} cy={Y(y(x))} r="4.5" className="fv-spur" />
        ))}
      {bild.punkte?.map(([px, py]) => (
        <g key={`p${px}:${py}`} className="fv-punkt">
          <circle cx={X(px)} cy={Y(py)} r="6.5" />
          <circle cx={X(px)} cy={Y(py)} r="3" />
        </g>
      ))}
      {/* beim Ziehen sagt die Blase am Griff dasselbe */}
      {bild.dMarke && zieht !== "d" && fokus !== "d" && (
        <text x={achseX > 70 ? achseX - 22 : achseX + 12} y={stand.d < 0 && stand.d > -2 && achseX > 70 ? Y(stand.d) + 6 : Y(stand.d / 2) + (stand.d === 0 ? -12 : 4)} textAnchor={achseX > 70 ? "end" : "start"} className="fv-mass fv-mass-d">
          d = {zahl(stand.d)}
        </text>
      )}
      {bild.xPunkt && xImBild && (
        <g className="fv-xpunkt" data-testid="fv-xpunkt">
          <circle cx={X(stand.x)} cy={Y(yx)} r="7" />
          <text x={X(stand.x) + (stand.x >= (f.x0 + f.x1) / 2 + 2 ? -11 : 11)} y={yx < 0 ? Y(yx) + 19 : Y(yx) - 10} textAnchor={stand.x >= (f.x0 + f.x1) / 2 + 2 ? "end" : "start"} className="fv-mass fv-mass-x">
            {punkt(stand.x, yx)}
          </text>
        </g>
      )}

      {/* Griffe */}
      {bild.griffe.map((g) => {
        const [gx, gy] = ort(g);
        const text = zieht === g || fokus === g ? blase(g) : null;
        const [min, max] = grenzenVon(g);
        return (
          <g
            key={g}
            className="fv-griff"
            data-farbe={FARBE[g]}
            data-zieht={zieht === g ? "" : undefined}
            data-neu={beruehrt ? undefined : ""}
            transform={`translate(${X(gx)} ${Y(gy)})`}
            role="slider"
            tabIndex={0}
            aria-label={NAME[g]}
            aria-valuenow={wertVon(g)}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuetext={zahl(wertVon(g))}
            data-testid={`fv-griff-${g}`}
            {...griffProps(g)}
          >
            <circle r="24" className="fv-griff-flaeche" />
            <circle r="15" className="fv-griff-hof" />
            <circle r="10.5" className="fv-griff-knopf" />
            <circle r="4" className="fv-griff-kern" />
            {text && (
              <g className="fv-blase" transform={`translate(${gx > f.x1 - 2 ? -34 : 0} ${gy > f.y1 - 1.5 ? 36 : -24})`}>
                <rect x={-4 - text.length * 3.6} y="-13" width={8 + text.length * 7.2} height="22" rx="11" />
                <text textAnchor="middle" y="3">
                  {text}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
