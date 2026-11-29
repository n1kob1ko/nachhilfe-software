"use client";

import { Play } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { PFEIL_ZIELE, pfeilPasst, zahlText } from "@/lib/physik";
import { Hinweis, useTakt, Wahl, WortFrage, type StationProps } from "./teile";

/**
 * Station 8 „Kraftpfeile“: Kräfte erkennt man an ihrer Wirkung (vier kleine Szenen: Ball wird beschleunigt, Fahrrad wird
 * langsamer, Auto fährt durch die Kurve, Ball wird verformt). Dann Kraftpfeile selbst zeichnen: vom Angriffspunkt aus
 * ziehen, die Länge in Kästchen gibt die Kraft (Maßstab), die Richtung die Richtung; danach erscheint die Wirkungslinie.
 */

export function Pfeil({ mission, geschafft, daneben }: StationProps) {
  if (mission === "wirkungen") return <Wirkungen geschafft={geschafft} daneben={daneben} />;
  if (mission === "kiste" || mission === "apfel" || mission === "schlitten") return <Zeichnen key={mission} was={mission} geschafft={geschafft} daneben={daneben} />;
  return (
    <div className="ph-labor">
      <svg viewBox="0 0 640 150" className="ph-svg" role="img" aria-label="Zwei Kraftpfeile: 20 N und 60 N">
        <rect x="0" y="0" width="640" height="150" className="ph-karopapier" />
        {[
          [50, 20],
          [100, 60],
        ].map(([y, n]) => (
          <g key={n}>
            <circle cx="60" cy={y} r="6" className="ph-angriff" />
            <line x1="60" y1={y} x2={60 + n * 7} y2={y} className="ph-fpfeil" />
            <path d={`M${60 + n * 7} ${y - 8} L${72 + n * 7} ${y} L${60 + n * 7} ${y + 8} Z`} className="ph-fpfeil-spitze" />
            <text x={84 + n * 7} y={y + 5} className="ph-label">
              {n} N
            </text>
          </g>
        ))}
      </svg>
      {mission === "laenge" && (
        <Wahl
          key="laenge"
          optionen={["wie groß die Kraft ist", "wie schwer der Körper ist", "wie lange die Kraft wirkt"]}
          richtig="wie groß die Kraft ist"
          tipp={() => "Schau auf die beiden Pfeile: Was steht daneben?"}
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="pfeil-wahl"
        />
      )}
      {mission === "einheit" && <WortFrage key="einheit" erlaubt={["Newton", "N"]} anfang="New" onRichtig={geschafft} onFalsch={daneben} testid="pfeil-wort" />}
    </div>
  );
}

// ---------- Wirkungen von Kräften ----------

const WIRKUNGEN = ["Bewegungsänderung (schneller oder langsamer)", "Richtungsänderung", "Verformung"] as const;
type Wirkung = (typeof WIRKUNGEN)[number];
const SZENEN: { id: string; titel: string; wirkung: Wirkung }[] = [
  { id: "ball", titel: "Fuß tritt den Ball", wirkung: "Bewegungsänderung (schneller oder langsamer)" },
  { id: "rad", titel: "Fahrrad bremst", wirkung: "Bewegungsänderung (schneller oder langsamer)" },
  { id: "kurve", titel: "Auto lenkt", wirkung: "Richtungsänderung" },
  { id: "wand", titel: "Ball prallt an die Wand", wirkung: "Verformung" },
];

function Wirkungen({ geschafft, daneben }: { geschafft: () => void; daneben: () => void }) {
  const [richtig, setRichtig] = useState<Set<string>>(new Set());
  const [gespielt, setGespielt] = useState<Set<string>>(new Set());
  const [falsch, setFalsch] = useState<Record<string, string[]>>({});
  const fertig = useRef(false);
  const waehlen = (id: string, w: Wirkung) => {
    const sz = SZENEN.find((x) => x.id === id)!;
    if (w === sz.wirkung) {
      const neu = new Set(richtig).add(id);
      setRichtig(neu);
      if (neu.size === SZENEN.length && !fertig.current) {
        fertig.current = true;
        geschafft();
      }
    } else {
      daneben();
      setFalsch((f) => ({ ...f, [id]: [...(f[id] ?? []), w] }));
    }
  };
  return (
    <div className="ph-labor">
      <div className="ph-szenen">
        {SZENEN.map((sz) => (
          <div key={sz.id} className="ph-szene" data-richtig={richtig.has(sz.id) ? "" : undefined} data-testid={`wirkung-${sz.id}`}>
            <Szene id={sz.id} onFertig={() => setGespielt((g) => new Set(g).add(sz.id))} />
            <b>{sz.titel}</b>
            {gespielt.has(sz.id) && (
              <div className="ph-wahl ph-wahl-klein" role="group" aria-label={`Wirkung: ${sz.titel}`}>
                {WIRKUNGEN.map((w) => (
                  <button
                    key={w}
                    type="button"
                    className="ph-kachel"
                    data-richtig={richtig.has(sz.id) && w === sz.wirkung ? "" : undefined}
                    data-falsch={falsch[sz.id]?.includes(w) ? "" : undefined}
                    disabled={richtig.has(sz.id) || falsch[sz.id]?.includes(w)}
                    onClick={() => waehlen(sz.id, w)}
                  >
                    {w}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Eine kleine Szene: „Kraft wirken lassen“ spielt sie einmal ab (p von 0 bis 1). */
function Szene({ id, onFertig }: { id: string; onFertig: () => void }) {
  const [p, setP] = useState(0);
  const [an, setAn] = useState(false);
  useTakt(an, (dt) => {
    setP((alt) => {
      const n = Math.min(1, alt + dt / 1.6);
      if (n >= 1) {
        setAn(false);
        onFertig();
      }
      return n;
    });
  });
  let inhalt = null;
  if (id === "ball") {
    // Ball liegt, wird getreten und rollt immer schneller weg
    const tritt = Math.min(1, p / 0.25);
    const bx = 90 + Math.max(0, p - 0.25) ** 1.4 * 260;
    inhalt = (
      <>
        <rect x={40 + tritt * 22} y="70" width="30" height="14" rx="6" className="ph-schuh" />
        <circle cx={bx} cy="80" r="12" className="ph-ball" />
      </>
    );
  } else if (id === "rad") {
    // fährt, bremst, steht
    const x = 40 + 160 * (1 - (1 - p) ** 2);
    inhalt = (
      <g transform={`translate(${x} 0)`}>
        <circle cx="0" cy="80" r="14" className="ph-rad-ring" />
        <circle cx="40" cy="80" r="14" className="ph-rad-ring" />
        <path d="M0 80 L18 56 L40 80 M18 56 L34 56" className="ph-rahmen" />
      </g>
    );
  } else if (id === "kurve") {
    const w = p * (Math.PI / 2);
    const r = 70;
    const cx = 80 + r * Math.sin(w);
    const cy = 100 - r * (1 - Math.cos(w));
    inhalt = (
      <>
        <path d="M30 100 L80 100 A70 70 0 0 0 150 30" className="ph-weg" />
        <g transform={`translate(${cx} ${cy}) rotate(${(-w * 180) / Math.PI})`}>
          <rect x="-16" y="-9" width="32" height="18" rx="5" className="ph-auto" />
        </g>
      </>
    );
  } else {
    // fliegt gegen die Wand und wird platt
    const flug = Math.min(1, p / 0.5);
    const druck = p > 0.5 ? Math.sin(((p - 0.5) / 0.5) * Math.PI) : 0;
    const x = 40 + flug * 150 - druck * 2;
    inhalt = (
      <>
        <rect x="204" y="30" width="12" height="80" className="ph-wand" />
        <ellipse cx={x + (p > 0.5 ? 4 * druck : 0)} cy="70" rx={12 * (1 - 0.45 * druck)} ry={12 * (1 + 0.35 * druck)} className="ph-ball" />
      </>
    );
  }
  return (
    <div className="ph-szene-bild">
      <svg viewBox="0 0 240 120" className="ph-svg" aria-hidden>
        <rect x="0" y="0" width="240" height="120" className="ph-himmel" />
        <rect x="0" y="94" width="240" height="26" className="ph-boden" />
        {inhalt}
      </svg>
      <button
        type="button"
        className="ph-knopf ph-knopf-klein"
        disabled={an}
        onClick={() => {
          setP(0);
          setAn(true);
        }}
      >
        <Play size={15} aria-hidden /> {p > 0 ? "Noch einmal" : "Kraft wirken lassen"}
      </button>
    </div>
  );
}

// ---------- Kraftpfeil zeichnen ----------

const K = 32; // Kästchen in px
const BREIT = 13 * K;
const HOCH = 9 * K;

function Zeichnen({ was, geschafft, daneben }: { was: "kiste" | "apfel" | "schlitten"; geschafft: () => void; daneben: () => void }) {
  const ziel = PFEIL_ZIELE[was];
  const start = was === "apfel" ? { x: 6 * K, y: 3 * K } : was === "kiste" ? { x: 4 * K, y: 5 * K } : { x: 4 * K, y: 6 * K };
  const [ende, setEnde] = useState<{ x: number; y: number } | null>(null);
  const [zieht, setZieht] = useState(false);
  const [ergebnis, setErgebnis] = useState<{ ok: boolean; text: string } | null>(null);
  const svg = useRef<SVGSVGElement | null>(null);
  const fertig = useRef(false);

  useEffect(() => {
    setEnde(null);
    setErgebnis(null);
  }, [was]);

  const punkt = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * BREIT, y: ((e.clientY - r.top) / r.height) * HOCH };
  };
  const runter = (e: PointerEvent<SVGSVGElement>) => {
    if (fertig.current) return;
    const p = punkt(e);
    if (Math.hypot(p.x - start.x, p.y - start.y) > K * 1.1) {
      setErgebnis({ ok: false, text: "Ein Kraftpfeil beginnt am Angriffspunkt: Setz den Finger auf den roten Punkt und zieh von dort." });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setZieht(true);
    setErgebnis(null);
    setEnde(start);
  };
  const ziehen = (e: PointerEvent<SVGSVGElement>) => {
    if (!zieht) return;
    setEnde(punkt(e));
  };
  const hoch = () => {
    if (!zieht || !ende) return;
    setZieht(false);
    const dx = (ende.x - start.x) / K;
    const dy = -(ende.y - start.y) / K;
    if (Math.hypot(dx, dy) < 0.4) {
      setEnde(null);
      return;
    }
    const r = pfeilPasst(ziel, dx, dy);
    const n = Math.hypot(dx, dy) * ziel.jeKaestchen;
    if (r.ok) {
      fertig.current = true;
      setErgebnis({ ok: true, text: `${zahlText(Math.hypot(dx, dy), 1)} Kästchen · ${zahlText(ziel.jeKaestchen)} N = ${zahlText(n, 0)} N, ${ziel.richtung}. Die gestrichelte Linie ist die Wirkungslinie.` });
      geschafft();
    } else {
      daneben();
      setErgebnis({
        ok: false,
        text: !r.richtung
          ? `Die Richtung stimmt nicht: Die Kraft zeigt ${ziel.richtung}.`
          : `Die Länge stimmt nicht: Dein Pfeil ist ${zahlText(n, 1)} N lang. ${ziel.newton} N sind ${zahlText(ziel.newton / ziel.jeKaestchen)} Kästchen.`,
      });
    }
  };

  const laenge = ende ? Math.hypot(ende.x - start.x, ende.y - start.y) : 0;
  const winkel = ende ? Math.atan2(ende.y - start.y, ende.x - start.x) : 0;
  return (
    <div className="ph-labor">
      <p className="ph-klein">
        Maßstab: <b>1 Kästchen = {zahlText(ziel.jeKaestchen)} N</b>. Setz den Finger auf den roten Punkt und zieh den Pfeil.
      </p>
      <svg
        ref={svg}
        viewBox={`0 0 ${BREIT} ${HOCH}`}
        className="ph-svg ph-zeichnen"
        role="img"
        aria-label="Karopapier zum Zeichnen des Kraftpfeils"
        onPointerDown={runter}
        onPointerMove={ziehen}
        onPointerUp={hoch}
        onPointerCancel={hoch}
        data-testid="pfeil-papier"
      >
        <rect x="0" y="0" width={BREIT} height={HOCH} className="ph-karopapier" />
        {Array.from({ length: 14 }, (_, i) => (
          <line key={`x${i}`} x1={i * K} y1="0" x2={i * K} y2={HOCH} className="ph-karo" />
        ))}
        {Array.from({ length: 10 }, (_, i) => (
          <line key={`y${i}`} x1="0" y1={i * K} x2={BREIT} y2={i * K} className="ph-karo" />
        ))}
        {was === "kiste" && <rect x={start.x - 2 * K} y={start.y - 1.5 * K} width={2 * K} height={3 * K} className="ph-kiste" />}
        {was === "apfel" && (
          <g>
            <circle cx={start.x} cy={start.y} r={K * 0.95} className="ph-apfel" />
            <path d={`M${start.x} ${start.y - K} q4 -14 12 -18`} className="ph-stiel" />
          </g>
        )}
        {was === "schlitten" && (
          <g>
            <rect x={start.x - 3 * K} y={start.y - 0.3 * K} width={3 * K} height={K * 0.7} rx="6" className="ph-schlitten" />
            <path d={`M${start.x - 3.2 * K} ${start.y + 0.6 * K} L${start.x + 0.2 * K} ${start.y + 0.6 * K}`} className="ph-kufe" />
          </g>
        )}
        {ergebnis?.ok && ende && (
          <line
            x1={start.x - Math.cos(winkel) * 400}
            y1={start.y - Math.sin(winkel) * 400}
            x2={start.x + Math.cos(winkel) * 400}
            y2={start.y + Math.sin(winkel) * 400}
            className="ph-wirkungslinie"
          />
        )}
        {ende && laenge > 4 && (
          <g>
            <line x1={start.x} y1={start.y} x2={ende.x} y2={ende.y} className="ph-fpfeil" />
            <path
              d={`M${ende.x + Math.cos(winkel) * 12} ${ende.y + Math.sin(winkel) * 12} L${ende.x + Math.cos(winkel + 2.4) * 10} ${ende.y + Math.sin(winkel + 2.4) * 10} L${ende.x + Math.cos(winkel - 2.4) * 10} ${ende.y + Math.sin(winkel - 2.4) * 10} Z`}
              className="ph-fpfeil-spitze"
            />
            <text x={ende.x + 14} y={ende.y - 10} className="ph-label ph-label-f">
              {zahlText((laenge / K) * ziel.jeKaestchen, ziel.jeKaestchen < 1 ? 1 : 0)} N
            </text>
          </g>
        )}
        <circle cx={start.x} cy={start.y} r="7" className="ph-angriff" />
      </svg>
      {ergebnis && <Hinweis art={ergebnis.ok ? "gut" : "falsch"}>{ergebnis.text}</Hinweis>}
    </div>
  );
}
