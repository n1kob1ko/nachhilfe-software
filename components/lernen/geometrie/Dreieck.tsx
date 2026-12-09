"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { feldVon, masse, sichtbar, zahl, type Bild, type Flaeche, type Stand, type Teil } from "@/lib/geometrie";

/**
 * Das rechtwinklige Dreieck von „Geometrie verstehen“ (lib/geometrie.ts): A links, B rechts, der rechte Winkel oben
 * bei C, die Höhe h auf die Hypotenuse, die Abschnitte q (bei A) und p (bei B). Dazu die Quadrate und Rechtecke der
 * zwei Sätze und der Griff, an dem man zieht. Jede Größe hat überall dieselbe Farbe: a und p blau, b und q orange,
 * h grün, c dunkel.
 *
 * Gezeichnet wird in Einheiten, in denen die Hypotenuse immer 10 lang ist (die Zahlen an den Stücken sind die echten
 * Längen); `bild.feld` ist der Ausschnitt, die Breite sind immer 360 Einheiten am Bildschirm. Der Griff rastet ein
 * und meldet jede neue Stelle; `ende` ist wahr, wenn der Finger loslässt oder eine Taste gedrückt wurde.
 */

const W = 360;
type P = [number, number];

const NAME: Record<Flaeche, string> = { h2: "h²", pq: "p · q", a2: "a²", cp: "c · p", b2: "b²", cq: "c · q" };
const FARBE: Record<Flaeche, Teil> = { h2: "h", pq: "h", a2: "a", cp: "a", b2: "b", cq: "b" };
const ECKEN: Record<Teil, string> = { a: "B nach C", b: "A nach C", c: "A nach B", h: "C nach unten", p: "rechts unten", q: "links unten" };

const glatt = (x: number) => Math.round(x * 1e6) / 1e6;
const ganz = (x: number) => Math.abs(x - Math.round(x)) < 1e-6;
const mitte = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const pfad = (pp: P[]) => `M${pp.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join("L")}Z`;
const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function Dreieck({
  bild,
  stand,
  falsch,
  onGriff,
  onTipp,
  beschriftung,
}: {
  bild: Bild;
  stand: Stand;
  /** das Stück, auf das gerade falsch getippt wurde (blitzt kurz rot) */
  falsch?: Teil | null;
  onGriff: (q: number, ende: boolean) => void;
  onTipp: (teil: Teil) => void;
  beschriftung: string;
}) {
  const svg = useRef<SVGSVGElement | null>(null);
  const [zieht, setZieht] = useState(false);
  const [beruehrt, setBeruehrt] = useState(false);
  const feld = feldVon(bild, stand);
  const m = masse(stand);

  // ---------- Abbildung ----------
  const f = 10 / stand.c;
  const qn = stand.q * f;
  const pn = 10 - qn;
  const hn = Math.sqrt(Math.max(0, qn * pn));
  const e = W / (feld.x1 - feld.x0);
  const H = Math.round((feld.y1 - feld.y0) * e);
  const pt = (x: number, y: number): P => [((bild.spiegel ? 10 - x : x) - feld.x0) * e, (feld.y1 - y) * e];
  const A = pt(0, 0);
  const B = pt(10, 0);
  const F = pt(qn, 0);
  const C = pt(qn, hn);
  /** in welche Richtung am Bildschirm B von A aus liegt */
  const r = bild.spiegel ? -1 : 1;

  const hoeheDa = sichtbar(bild, "h");
  const hat = (fl: Flaeche) => bild.flaechen.includes(fl);
  const untenQ = hat("pq") || hat("cq");
  const untenP = hat("cp");
  const leise = (t: Teil) => (bild.betont.length && !bild.betont.includes(t) ? "" : undefined);
  const marke = (t: Teil) => bild.marken[t] ?? "name";

  // ---------- Flächen ----------
  const ecken: Record<Flaeche, P[]> = {
    h2: [pt(qn, 0), pt(qn, hn), pt(qn + hn, hn), pt(qn + hn, 0)],
    pq: [pt(0, 0), pt(qn, 0), pt(qn, -pn), pt(0, -pn)],
    a2: [pt(10, 0), pt(qn, hn), pt(qn + hn, hn + pn), pt(10 + hn, pn)],
    cp: [pt(qn, 0), pt(10, 0), pt(10, -10), pt(qn, -10)],
    b2: [pt(0, 0), pt(qn, hn), pt(qn - hn, hn + qn), pt(-hn, qn)],
    cq: [pt(0, 0), pt(qn, 0), pt(qn, -10), pt(0, -10)],
  };
  const inhalt: Record<Flaeche, number> = { h2: m.p * m.q, pq: m.p * m.q, a2: m.c * m.p, cp: m.c * m.p, b2: m.c * m.q, cq: m.c * m.q };
  /** Seiten in echten Einheiten: Breite und Höhe (für Kästchen und dafür, wie die Zahl hineinpasst) */
  const seiten: Record<Flaeche, [number, number]> = { h2: [m.h, m.h], pq: [m.q, m.p], a2: [m.a, m.a], cp: [m.p, m.c], b2: [m.b, m.b], cq: [m.q, m.c] };

  const kaestchen = (fl: Flaeche) => {
    if (!bild.kaestchen || (fl !== "h2" && fl !== "pq")) return null;
    const [b, h] = seiten[fl];
    if (!ganz(b) || !ganz(h) || f * e < 6) return null;
    const [x0, y0] = fl === "h2" ? [qn, 0] : [0, -pn];
    const linien: string[] = [];
    for (let i = 1; i < Math.round(b); i++) linien.push(`M${pt(x0 + i * f, y0).join(" ")}L${pt(x0 + i * f, y0 + h * f).join(" ")}`);
    for (let i = 1; i < Math.round(h); i++) linien.push(`M${pt(x0, y0 + i * f).join(" ")}L${pt(x0 + b * f, y0 + i * f).join(" ")}`);
    return <path d={linien.join("")} className="gv-kaestchen" data-t={FARBE[fl]} />;
  };

  const flaechenText = (fl: Flaeche) => {
    const pp = ecken[fl];
    const z: P = [(pp[0][0] + pp[2][0]) / 2, (pp[0][1] + pp[2][1]) / 2];
    const [b, h] = [seiten[fl][0] * f * e, seiten[fl][1] * f * e];
    const wert = zahl(glatt(inhalt[fl]));
    const lang = bild.flaechenZahl ? `${NAME[fl]} = ${wert}` : NAME[fl];
    const breit = (s: string) => s.length * 7.4 + 8;
    // passt die ganze Zeile, sonst hochkant, sonst nur die Zahl
    const quer = b >= breit(lang) && h >= 20;
    const hoch = !quer && h >= breit(lang) && b >= 20;
    const zeile = quer || hoch;
    if (!zeile && (b < breit(bild.flaechenZahl ? wert : NAME[fl]) || h < 18)) return null;
    const name = zeile || !bild.flaechenZahl ? NAME[fl] : "";
    const rest = !bild.flaechenZahl ? "" : zeile ? ` = ${wert}` : wert;
    // Durch das Quadrat über h läuft die Kathete a: die Zeile steht in der Ecke, an der mehr frei ist
    if (fl === "h2" && quer) {
      const oben = hn / pn > 0.6;
      return (
        <text x={pp[2][0] - 7 * r} y={oben ? pp[2][1] + 18 : pp[3][1] - 9} textAnchor={r > 0 ? "end" : "start"} className="gv-flaeche-text" data-t={FARBE[fl]} data-testid={`gv-flaeche-${fl}`}>
          {name && <tspan className="gv-flaeche-name">{name}</tspan>}
          {rest}
        </text>
      );
    }
    return (
      <text x={z[0]} y={z[1] + 5} textAnchor="middle" className="gv-flaeche-text" data-t={FARBE[fl]} transform={hoch ? `rotate(-90 ${z[0]} ${z[1]})` : undefined} data-testid={`gv-flaeche-${fl}`}>
        {name && <tspan className="gv-flaeche-name">{name}</tspan>}
        {rest}
      </text>
    );
  };

  /** Das Quadrat über a auf dem Weg zum Rechteck c · p: scheren (C wandert nach A), drehen um B, scheren (C nach H). */
  const wandel = (() => {
    const w = stand.w;
    if (w <= 0 || !hat("a2")) return null;
    const B0: P = [10, 0];
    const F0: P = [10 + hn, pn];
    const G0: P = [qn + hn, hn + pn];
    const C0: P = [qn, hn];
    const AF: P = [hn, pn];
    let pp: P[];
    if (w <= 1) pp = [B0, F0, mix(G0, AF, w), mix(C0, [0, 0], w)];
    else if (w <= 2) {
      const t = ((w - 1) * Math.PI) / 2;
      const dreh = (p: P): P => [10 + (p[0] - 10) * Math.cos(t) - p[1] * Math.sin(t), (p[0] - 10) * Math.sin(t) + p[1] * Math.cos(t)];
      pp = [B0, F0, AF, [0, 0] as P].map(dreh);
    } else pp = [B0, mix(C0, [qn, 0], w - 2), mix([qn, hn - 10], [qn, -10], w - 2), [10, -10]];
    return <path d={pfad(pp.map((p) => pt(p[0], p[1])))} className="gv-wandel" data-fertig={w >= 3 ? "" : undefined} data-testid="gv-wandel" />;
  })();

  // ---------- Beschriftung ----------
  const schwer: P = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3];
  /** ein Punkt neben der Mitte einer Seite, auf der Seite, die vom Dreieck wegzeigt */
  const aussen = (von: P, bis: P, weit: number): { p: P; anker: "start" | "end" | "middle" } => {
    const mi = mitte(von, bis);
    const dx = bis[0] - von[0];
    const dy = bis[1] - von[1];
    const l = Math.hypot(dx, dy) || 1;
    let n: P = [-dy / l, dx / l];
    if ((mi[0] - schwer[0]) * n[0] + (mi[1] - schwer[1]) * n[1] < 0) n = [-n[0], -n[1]];
    return { p: [mi[0] + n[0] * weit, mi[1] + n[1] * weit + 4], anker: n[0] > 0.3 ? "start" : n[0] < -0.3 ? "end" : "middle" };
  };
  const schild = (t: Teil, p: P, anker: "start" | "end" | "middle") => {
    const art = marke(t);
    if (art === "aus") return null;
    const rest = art === "wert" ? ` = ${zahl(m[t])}` : art === "frage" ? " = ?" : "";
    const breite = (1 + rest.length) * 7.6 + 14;
    const x0 = anker === "start" ? p[0] - 7 : anker === "end" ? p[0] - breite + 7 : p[0] - breite / 2;
    return (
      <g key={t} className="gv-schild" data-t={t} data-art={art} data-leise={leise(t)} data-testid={`gv-marke-${t}`}>
        {art === "frage" && <rect x={x0} y={p[1] - 15} width={breite} height={21} rx={10.5} />}
        <text x={p[0]} y={p[1]} textAnchor={anker}>
          <tspan className="gv-schild-name">{t}</tspan>
          {rest}
        </text>
      </g>
    );
  };

  const untenRechteck = hat("pq") || hat("cp") || hat("cq");
  const cLinieY = A[1] + 36;
  const beiA = aussen(A, C, 13);
  const beiB = aussen(B, C, 13);
  /** h steht neben der Höhe, auf der Seite mit mehr Platz (neben dem Quadrat über h immer auf der anderen) */
  const hBreite = marke("h") === "name" ? 20 : (marke("h") === "wert" ? zahl(m.h).length + 4 : 5) * 7.6 + 12;
  const hSeite = hat("h2") || (qn / 2) * e >= hBreite + 8 || qn >= pn ? -r : r;
  const schilder = [
    schild("a", beiB.p, beiB.anker),
    schild("b", beiA.p, beiA.anker),
    hoeheDa && schild("h", [F[0] + 8 * hSeite, (F[1] + C[1]) / 2 + 4], hSeite > 0 ? "start" : "end"),
    hoeheDa && schild("p", [(F[0] + B[0]) / 2, untenP ? F[1] - 8 : F[1] + 18], "middle"),
    hoeheDa && schild("q", [(A[0] + F[0]) / 2, untenQ ? F[1] - 8 : F[1] + 18], "middle"),
    !hoeheDa && schild("c", [(A[0] + B[0]) / 2, A[1] + 19], "middle"),
    hoeheDa && !untenRechteck && schild("c", [(A[0] + B[0]) / 2, cLinieY + 17], "middle"),
    hoeheDa && hat("cp") && schild("c", [pt(10, -5)[0] + 8, pt(10, -5)[1] + 4], "start"),
    hoeheDa && !hat("cp") && hat("cq") && schild("c", [pt(0, -5)[0] - 8, pt(0, -5)[1] + 4], "end"),
  ];

  // ---------- rechte Winkel ----------
  const winkel = (ecke: P, zu1: P, zu2: P, s = 11) => {
    const u = (z: P): P => {
      const l = Math.hypot(z[0] - ecke[0], z[1] - ecke[1]) || 1;
      return [((z[0] - ecke[0]) / l) * s, ((z[1] - ecke[1]) / l) * s];
    };
    const [a, b] = [u(zu1), u(zu2)];
    return `M${ecke[0] + a[0]} ${ecke[1] + a[1]}L${ecke[0] + a[0] + b[0]} ${ecke[1] + a[1] + b[1]}L${ecke[0] + b[0]} ${ecke[1] + b[1]}`;
  };

  /** der Punkt im rechten Winkel bei C */
  const winkelPunkt: P = (() => {
    const u = (z: P): P => {
      const l = Math.hypot(z[0] - C[0], z[1] - C[1]) || 1;
      return [(z[0] - C[0]) / l, (z[1] - C[1]) / l];
    };
    const [a, b] = [u(A), u(B)];
    return [C[0] + (a[0] + b[0]) * 5.5, C[1] + (a[1] + b[1]) * 5.5];
  })();

  // ---------- Tippen ----------
  const cLinie: [P, P] = [
    [A[0], cLinieY],
    [B[0], cLinieY],
  ];
  const strecke: Record<Teil, [P, P]> = { a: [B, C], b: [A, C], h: [F, C], p: [F, B], q: [A, F], c: hoeheDa ? cLinie : [A, B] };
  const tippbar = (["a", "b", "c", "p", "q", "h"] as Teil[]).filter((t) => bild.tippbar.includes(t));

  // ---------- Griff ----------
  const griffOrt = bild.griff === "C" ? C : F;
  const setze = (roh: number, ende: boolean) => {
    const q = glatt(Math.min(bild.grenzen[1], Math.max(bild.grenzen[0], Math.round(roh / bild.raster) * bild.raster)));
    if (q !== stand.q || ende) onGriff(q, ende);
  };
  const ausZeiger = (ev: PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    const x = ((ev.clientX - box.left) / box.width) * W / e + feld.x0;
    return (bild.spiegel ? 10 - x : x) / f;
  };
  const schritt = Math.max(bild.raster, 0.5);

  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="fv-ebene gv-figur" role="group" aria-label={beschriftung} data-farblos={bild.farblos ? "" : undefined} data-zieht={zieht ? "" : undefined} data-testid="gv-figur">
      {bild.halbkreis && <path d={`M${(0 - feld.x0) * e} ${A[1]}A${5 * e} ${5 * e} 0 0 1 ${(10 - feld.x0) * e} ${A[1]}`} className="gv-halbkreis" />}

      {/* Quadrate und Rechtecke */}
      {bild.flaechen.map((fl) => (
        <g key={fl} className="gv-flaeche" data-t={FARBE[fl]} data-art={fl} data-geist={stand.w > 0 && stand.w < 3 && fl === "a2" ? "" : undefined} data-voll={stand.w >= 3 && fl === "cp" ? "" : undefined}>
          <path d={pfad(ecken[fl])} />
          {kaestchen(fl)}
        </g>
      ))}
      {wandel}
      {bild.flaechen.map((fl) => (
        <g key={fl}>{flaechenText(fl)}</g>
      ))}
      {/* das Rechteck p · q: die Seite p ist nach unten geklappt */}
      {hat("pq") && (
        <g className="gv-klappe">
          <path d={`M${B[0]} ${B[1]}A${pn * e} ${pn * e} 0 0 1 ${F[0]} ${F[1] + pn * e}`} />
          <line x1={F[0]} y1={F[1]} x2={F[0]} y2={F[1] + pn * e} />
        </g>
      )}

      {/* das Dreieck */}
      <path d={pfad([A, B, C])} className="gv-dreieck" />
      <path d={winkel(C, A, B)} className="gv-winkel" />
      <circle cx={winkelPunkt[0]} cy={winkelPunkt[1]} r="1.5" className="gv-winkel-punkt" />
      {hoeheDa && (
        <>
          <path d={winkel(F, qn >= 5 ? A : B, C, 9)} className="gv-winkel" data-t="h" data-leise={leise("h")} />
          <line x1={F[0]} y1={F[1]} x2={C[0]} y2={C[1]} className="gv-s" data-t="h" data-leise={leise("h")} data-falsch={falsch === "h" ? "" : undefined} data-tippbar={tippbar.includes("h") ? "" : undefined} />
        </>
      )}
      <line x1={A[0]} y1={A[1]} x2={C[0]} y2={C[1]} className="gv-s" data-t="b" data-leise={leise("b")} data-falsch={falsch === "b" ? "" : undefined} data-tippbar={tippbar.includes("b") ? "" : undefined} />
      <line x1={B[0]} y1={B[1]} x2={C[0]} y2={C[1]} className="gv-s" data-t="a" data-leise={leise("a")} data-falsch={falsch === "a" ? "" : undefined} data-tippbar={tippbar.includes("a") ? "" : undefined} />
      {hoeheDa ? (
        <>
          <line x1={A[0]} y1={A[1]} x2={F[0]} y2={F[1]} className="gv-s gv-s-unten" data-t="q" data-leise={leise("q")} data-falsch={falsch === "q" ? "" : undefined} data-tippbar={tippbar.includes("q") ? "" : undefined} />
          <line x1={F[0]} y1={F[1]} x2={B[0]} y2={B[1]} className="gv-s gv-s-unten" data-t="p" data-leise={leise("p")} data-falsch={falsch === "p" ? "" : undefined} data-tippbar={tippbar.includes("p") ? "" : undefined} />
          {marke("c") !== "aus" && !untenRechteck && (
            <g className="gv-mass" data-leise={leise("c")} data-falsch={falsch === "c" ? "" : undefined}>
              <path d={`M${A[0]} ${cLinieY - 5}v10M${B[0]} ${cLinieY - 5}v10M${A[0]} ${cLinieY}H${B[0]}`} />
            </g>
          )}
        </>
      ) : (
        <line x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} className="gv-s gv-s-unten" data-t="c" data-leise={leise("c")} data-falsch={falsch === "c" ? "" : undefined} data-tippbar={tippbar.includes("c") ? "" : undefined} />
      )}

      {/* Ecken */}
      <g className="gv-ecken">
        <text x={A[0] - 10 * r} y={A[1] + 5} textAnchor={r > 0 ? "end" : "start"}>
          A
        </text>
        <text x={B[0] + 10 * r} y={B[1] + 5} textAnchor={r > 0 ? "start" : "end"}>
          B
        </text>
        {bild.griff !== "C" && (
          <text x={C[0]} y={C[1] - 9} textAnchor="middle">
            C
          </text>
        )}
      </g>
      {schilder}

      {/* Stücke zum Antippen: breite, unsichtbare Flächen über den Linien */}
      {tippbar.map((t) => {
        const [von, bis] = strecke[t];
        const los = () => onTipp(t);
        return (
          <line
            key={t}
            x1={von[0]}
            y1={von[1]}
            x2={bis[0]}
            y2={bis[1]}
            className="gv-tipp"
            role="button"
            tabIndex={0}
            aria-label={`Strecke ${ECKEN[t]}`}
            onClick={los}
            onKeyDown={(ev) => {
              if (ev.key !== "Enter" && ev.key !== " ") return;
              ev.preventDefault();
              los();
            }}
            data-testid={`gv-tipp-${t}`}
          />
        );
      })}

      {bild.griff && (
        <g
          className="fv-griff gv-griff"
          data-zieht={zieht ? "" : undefined}
          data-neu={beruehrt ? undefined : ""}
          transform={`translate(${griffOrt[0]} ${griffOrt[1]})`}
          role="slider"
          tabIndex={0}
          aria-label={bild.griff === "C" ? "Ecke C verschieben" : "Fußpunkt H verschieben"}
          aria-valuenow={stand.q}
          aria-valuemin={bild.grenzen[0]}
          aria-valuemax={bild.grenzen[1]}
          aria-valuetext={`q = ${zahl(stand.q)}, p = ${zahl(m.p)}`}
          data-testid="gv-griff"
          onPointerDown={(ev: PointerEvent<SVGGElement>) => {
            ev.currentTarget.setPointerCapture(ev.pointerId);
            setZieht(true);
            setBeruehrt(true);
          }}
          onPointerMove={(ev: PointerEvent<SVGGElement>) => {
            if (zieht) setze(ausZeiger(ev), false);
          }}
          onPointerUp={(ev: PointerEvent<SVGGElement>) => {
            if (!zieht) return;
            setZieht(false);
            setze(ausZeiger(ev), true);
          }}
          onPointerCancel={() => setZieht(false)}
          onKeyDown={(ev: KeyboardEvent<SVGGElement>) => {
            const hoch = ev.key === "ArrowUp" || ev.key === "ArrowRight";
            const runter = ev.key === "ArrowDown" || ev.key === "ArrowLeft";
            if (!hoch && !runter) return;
            ev.preventDefault();
            setBeruehrt(true);
            setze(stand.q + (hoch ? 1 : -1) * schritt * r, true);
          }}
        >
          <circle r="24" className="fv-griff-flaeche" />
          <circle r="15" className="fv-griff-hof" />
          <circle r="10.5" className="fv-griff-knopf" />
          <text y="4" textAnchor="middle" className="gv-griff-name">
            {bild.griff}
          </text>
        </g>
      )}
    </svg>
  );
}
