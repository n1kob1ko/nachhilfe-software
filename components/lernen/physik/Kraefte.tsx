"use client";

import {
  Apple,
  ArrowUpDown,
  FerrisWheel,
  Magnet,
  Package,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import {
  BUCH_BILDER,
  KRAFT_KURZ,
  KRAFTARTEN,
  MAGNET_DINGE,
  zahlText,
  type Kraftart,
} from "@/lib/physik";
import {
  Hinweis,
  Knopf,
  useTakt,
  Vorhersage,
  Wahl,
  type StationProps,
} from "./teile";

/**
 * Station 9 „Kräfte-Spielplatz“: zu jeder Kraftart aus dem Buch (S. 51) ein kleines Experiment. Apfel fallen lassen,
 * Kisten auf drei Böden anstoßen, Gewichte an die Feder hängen, Ball an der Schnur loslassen, Magnet über Dinge ziehen,
 * zwei Magnete umdrehen, Luftballons reiben. Zum Schluss die Bilder aus dem Buch den Kräften zuordnen.
 */

export function Kraefte({ mission, geschafft, daneben }: StationProps) {
  const p = { geschafft, daneben };
  if (mission === "gravitation") return <Fallen {...p} />;
  if (mission === "reibung") return <Reibung {...p} />;
  if (mission === "feder") return <Feder {...p} />;
  if (mission === "zentripetal") return <Kreis {...p} />;
  if (mission === "magnet") return <MagnetTisch {...p} />;
  if (mission === "pole") return <Pole {...p} />;
  if (mission === "elektrisch") return <Ballon {...p} />;
  return <Zuordnen {...p} />;
}

type P = { geschafft: () => void; daneben: () => void };

// ---------- Gravitation: der Apfel fällt ----------

function Fallen({ geschafft, daneben }: P) {
  const [t, setT] = useState(0);
  const [an, setAn] = useState(false);
  const [unten, setUnten] = useState(false);
  const G = 520; // px/s²
  const H = 150;
  const y = (z: number) => 50 + Math.min(H, 0.5 * G * z * z);
  useTakt(an, (dt) => {
    setT((alt) => {
      const n = alt + dt * 0.6; // Zeitlupe
      if (y(n) >= 50 + H) {
        setAn(false);
        setUnten(true);
      }
      return n;
    });
  });
  const spur = Array.from({ length: Math.floor(t / 0.08) }, (_, i) =>
    y((i + 1) * 0.08),
  ).filter((v) => v < 50 + H);
  return (
    <div className="ph-labor">
      <svg
        viewBox="0 0 640 230"
        className="ph-svg"
        role="img"
        aria-label="Ein Apfel fällt vom Baum"
      >
        <rect x="0" y="0" width="640" height="230" className="ph-himmel" />
        <rect x="0" y="210" width="640" height="20" className="ph-wiese" />
        <rect x="200" y="60" width="26" height="150" className="ph-stamm" />
        <circle cx="240" cy="50" r="70" className="ph-baum" />
        {spur.map((sy, i) => (
          <circle key={i} cx="330" cy={sy} r="5" className="ph-spur" />
        ))}
        <circle cx="330" cy={y(t)} r="14" className="ph-apfel" />
        {an && (
          <g>
            <line
              x1="330"
              y1={y(t) + 16}
              x2="330"
              y2={y(t) + 56}
              className="ph-fpfeil"
            />
            <path
              d={`M322 ${y(t) + 56} L330 ${y(t) + 68} L338 ${y(t) + 56} Z`}
              className="ph-fpfeil-spitze"
            />
            <text x="342" y={y(t) + 46} className="ph-label ph-label-f">
              F_G
            </text>
          </g>
        )}
      </svg>
      <p className="ph-klein">
        Die Punkte zeigen, wo der Apfel alle 0,08 s war (Zeitlupe). Ihre
        Abstände werden größer: Er wird immer schneller.
      </p>
      <div className="ph-steuer">
        <Knopf
          onClick={() => {
            setT(0);
            setAn(true);
          }}
          gesperrt={an}
          testid="fall-los"
        >
          {unten ? "Noch einmal" : "Apfel loslassen"}
        </Knopf>
      </div>
      {unten && (
        <Wahl
          optionen={["Gravitationskraft", "Reibungskraft", "Federkraft"]}
          richtig="Gravitationskraft"
          tipp={() => "Die Erde zieht alles an, was eine Masse hat."}
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="fall-wahl"
        />
      )}
    </div>
  );
}

// ---------- Reibung: drei Böden ----------

const BOEDEN = [
  { id: "eis", name: "Eis", bremst: 18, klasse: "ph-eis" },
  { id: "holz", name: "Holz", bremst: 140, klasse: "ph-holz" },
  { id: "teppich", name: "Teppich", bremst: 420, klasse: "ph-teppich" },
];

function Reibung({ geschafft, daneben }: P) {
  const [x, setX] = useState([0, 0, 0]);
  const [an, setAn] = useState(false);
  const [fertig, setFertig] = useState(false);
  const v = useRef([0, 0, 0]);
  const pos = useRef([0, 0, 0]);
  useTakt(an, (dt) => {
    let alle = true;
    for (let i = 0; i < 3; i++) {
      v.current[i] = Math.max(0, v.current[i] - BOEDEN[i].bremst * dt);
      pos.current[i] = Math.min(470, pos.current[i] + v.current[i] * dt);
      if (pos.current[i] >= 470) v.current[i] = 0;
      if (v.current[i] > 0) alle = false;
    }
    setX([...pos.current]);
    if (alle) {
      setAn(false);
      setFertig(true);
    }
  });
  const stoss = () => {
    v.current = [380, 380, 380];
    pos.current = [0, 0, 0];
    setAn(true);
  };
  return (
    <div className="ph-labor">
      <svg
        viewBox="0 0 640 210"
        className="ph-svg"
        role="img"
        aria-label="Drei Kisten auf Eis, Holz und Teppich"
      >
        {BOEDEN.map((b, i) => (
          <g key={b.id} transform={`translate(0 ${i * 70})`}>
            <rect x="0" y="0" width="640" height="68" className={b.klasse} />
            <text x="10" y="20" className="ph-label">
              {b.name}
            </text>
            <rect
              x={70 + x[i]}
              y="22"
              width="40"
              height="40"
              rx="4"
              className="ph-kiste"
            />
            {an && v.current[i] > 0 && i > 0 && (
              <g>
                <line
                  x1={66 + x[i]}
                  y1="52"
                  x2={66 + x[i] - Math.min(60, b.bremst / 6)}
                  y2="52"
                  className="ph-rpfeil"
                />
              </g>
            )}
            {fertig && (
              <text
                x={x[i] >= 470 ? 632 : 120 + x[i]}
                y={x[i] >= 470 ? 20 : 48}
                className="ph-label tabular-nums"
                textAnchor={x[i] >= 470 ? "end" : "start"}
              >
                {x[i] >= 470
                  ? "rutscht weiter …"
                  : `${zahlText(x[i] / 40, 1)} m`}
              </text>
            )}
          </g>
        ))}
      </svg>
      <div className="ph-steuer">
        <Knopf onClick={stoss} gesperrt={an} testid="reibung-los">
          {fertig ? "Noch einmal" : "Allen drei denselben Stoß geben"}
        </Knopf>
      </div>
      {fertig && (
        <Wahl
          optionen={["auf dem Eis", "auf dem Holz", "auf dem Teppich"]}
          richtig="auf dem Teppich"
          tipp={() =>
            "Wo bleibt die Kiste am schnellsten stehen? Dort bremst die Reibung am stärksten."
          }
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="reibung-wahl"
        />
      )}
    </div>
  );
}

// ---------- Feder ----------

function Feder({ geschafft, daneben }: P) {
  const [n, setN] = useState(0);
  const [probiert, setProbiert] = useState<Set<number>>(new Set());
  const [laenge, setLaenge] = useState(0);
  const z = useRef({ l: 0, v: 0 });
  useTakt(true, (dt) => {
    // gedämpfte Schwingung zur neuen Länge (40 px je Gewicht)
    const s = z.current;
    const ziel = n * 40;
    s.v += ((ziel - s.l) * 60 - s.v * 4) * dt;
    s.l += s.v * dt;
    setLaenge(s.l);
  });
  const setze = (k: number) => {
    setN(k);
    if (k > 0) setProbiert((p) => new Set(p).add(k));
  };
  const oben = 20;
  const ruhe = 70;
  const ende = oben + ruhe + laenge;
  const windungen = 10;
  const zick = Array.from(
    { length: windungen * 2 + 1 },
    (_, i) =>
      `${i ? "L" : "M"}${i === 0 || i === windungen * 2 ? 200 : i % 2 ? 182 : 218} ${oben + ((ende - oben) * i) / (windungen * 2)}`,
  ).join(" ");
  const alle = [1, 2, 3].every((k) => probiert.has(k));
  return (
    <div className="ph-labor">
      <svg
        viewBox="0 0 640 260"
        className="ph-svg"
        role="img"
        aria-label={`Feder mit ${n} Gewichten`}
      >
        <rect x="0" y="0" width="640" height="260" className="ph-himmel" />
        <rect x="120" y="8" width="160" height="12" className="ph-wand" />
        <path d={zick} className="ph-feder" />
        {Array.from({ length: n }, (_, i) => (
          <rect
            key={i}
            x="180"
            y={ende + i * 22}
            width="40"
            height="20"
            rx="3"
            className="ph-gewicht"
          />
        ))}
        {/* Maßstab: 1 cm = 20 px */}
        <g transform="translate(300 0)">
          <line
            x1="0"
            y1={oben + ruhe}
            x2="0"
            y2={oben + ruhe + 130}
            className="ph-achse"
          />
          {Array.from({ length: 7 }, (_, i) => (
            <g key={i}>
              <line
                x1="0"
                y1={oben + ruhe + i * 20}
                x2="10"
                y2={oben + ruhe + i * 20}
                className="ph-strich"
              />
              <text x="16" y={oben + ruhe + i * 20 + 4} className="ph-mini">
                {i} cm
              </text>
            </g>
          ))}
          <line
            x1="-100"
            y1={ende}
            x2="6"
            y2={ende}
            className="ph-wirkungslinie"
          />
        </g>
        <text x="380" y="40" className="ph-label tabular-nums">
          {n} {n === 1 ? "Gewicht" : "Gewichte"}
        </text>
        <text x="380" y="64" className="ph-label tabular-nums">
          Dehnung {zahlText(Math.max(0, laenge) / 20, 1)} cm
        </text>
        {probiert.size > 0 && (
          <g>
            {[1, 2, 3].map((k, i) => (
              <text
                key={k}
                x="380"
                y={100 + i * 22}
                className="ph-mini tabular-nums"
              >
                {k} {k === 1 ? "Gewicht" : "Gewichte"}:{" "}
                {probiert.has(k) ? `${k * 2} cm` : "?"}
              </text>
            ))}
          </g>
        )}
      </svg>
      <div className="ph-steuer">
        <Knopf
          onClick={() => setze(Math.max(0, n - 1))}
          gesperrt={n === 0}
          zweit
          testid="feder-minus"
        >
          − Gewicht
        </Knopf>
        <Knopf
          onClick={() => setze(Math.min(3, n + 1))}
          gesperrt={n === 3}
          testid="feder-plus"
        >
          + Gewicht
        </Knopf>
      </div>
      {n === 0 && probiert.size > 0 && (
        <Hinweis>
          Ohne Gewicht geht die Feder in ihre ursprüngliche Form zurück: Das ist
          die Federkraft.
        </Hinweis>
      )}
      {alle && (
        <Wahl
          optionen={["doppelt so groß", "gleich groß", "halb so groß"]}
          richtig="doppelt so groß"
          tipp={() => "Vergleich 1 Gewicht mit 2 Gewichten."}
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="feder-wahl"
        />
      )}
      {alle && (
        <p className="ph-klein">Doppelt so viel Gewicht: Die Dehnung wird …</p>
      )}
    </div>
  );
}

// ---------- Zentripetalkraft: Ball an der Schnur ----------

function Kreis({ geschafft, daneben }: P) {
  const [vorhergesagt, setVorhergesagt] = useState(false);
  const [los, setLos] = useState<{
    x: number;
    y: number;
    vx: number;
    vy: number;
  } | null>(null);
  const [w, setW] = useState(0);
  const [weg, setWeg] = useState(false);
  const fertig = useRef(false);
  const R = 80;
  const OMEGA = 2.6;
  const M = { x: 200, y: 120 };
  useTakt(true, (dt) => {
    if (!los) {
      setW((a) => a + OMEGA * dt);
      return;
    }
    const n = { ...los, x: los.x + los.vx * dt, y: los.y + los.vy * dt };
    setLos(n);
    if ((n.x < -30 || n.x > 670 || n.y < -30 || n.y > 270) && !fertig.current) {
      fertig.current = true;
      setWeg(true);
      geschafft();
    }
  });
  const ball = los ?? { x: M.x + R * Math.cos(w), y: M.y + R * Math.sin(w) };
  const loslassen = () => {
    const v = R * OMEGA;
    setLos({
      x: M.x + R * Math.cos(w),
      y: M.y + R * Math.sin(w),
      vx: -v * Math.sin(w),
      vy: v * Math.cos(w),
    });
  };
  return (
    <div className="ph-labor">
      <svg
        viewBox="0 0 640 240"
        className="ph-svg"
        role="img"
        aria-label="Ein Ball kreist an einer Schnur, von oben gesehen"
      >
        <rect x="0" y="0" width="640" height="240" className="ph-himmel" />
        <circle cx={M.x} cy={M.y} r={R} className="ph-kreisbahn" />
        {!los && (
          <line x1={M.x} y1={M.y} x2={ball.x} y2={ball.y} className="ph-seil" />
        )}
        <circle cx={M.x} cy={M.y} r="10" className="ph-hand" />
        {!los && (
          <g>
            <line
              x1={ball.x}
              y1={ball.y}
              x2={ball.x + (M.x - ball.x) * 0.45}
              y2={ball.y + (M.y - ball.y) * 0.45}
              className="ph-fpfeil"
            />
            <text
              x={ball.x + (M.x - ball.x) * 0.5 + 6}
              y={ball.y + (M.y - ball.y) * 0.5}
              className="ph-label ph-label-f"
            >
              F_ZP
            </text>
          </g>
        )}
        {los && (
          <line
            x1={los.x - los.vx * 3}
            y1={los.y - los.vy * 3}
            x2={los.x + los.vx * 3}
            y2={los.y + los.vy * 3}
            className="ph-wirkungslinie"
          />
        )}
        <circle cx={ball.x} cy={ball.y} r="12" className="ph-ball" />
        <text x="12" y="22" className="ph-label">
          Von oben gesehen
        </text>
      </svg>
      <Vorhersage
        optionen={[
          "fliegt geradeaus weiter",
          "fliegt vom Mittelpunkt weg nach außen",
          "fliegt weiter im Kreis",
        ]}
        richtig="fliegt geradeaus weiter"
        onGewaehlt={(ok) => {
          if (!ok) daneben();
          setVorhergesagt(true);
        }}
        testid="kreis-vorhersage"
      />
      {vorhergesagt && !los && (
        <div className="ph-steuer">
          <Knopf onClick={loslassen} testid="kreis-los">
            Schnur loslassen!
          </Knopf>
        </div>
      )}
      {weg && (
        <Hinweis art="gut">
          Ohne Schnur zieht ihn nichts mehr zur Mitte: Er fliegt geradeaus
          weiter, in die Richtung, in die er gerade unterwegs war.
        </Hinweis>
      )}
    </div>
  );
}

// ---------- Magnet ----------

function MagnetTisch({ geschafft, daneben }: P) {
  const svg = useRef<SVGSVGElement | null>(null);
  const [m, setM] = useState({ x: 596, y: 60 });
  const [zieht, setZieht] = useState(false);
  const [getestet, setGetestet] = useState<Set<string>>(new Set());
  const [haengt, setHaengt] = useState<Set<string>>(new Set());
  const ort = (i: number) => ({ x: 46 + i * 80, y: 190 });
  const punkt = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 640,
      y: ((e.clientY - r.top) / r.height) * 240,
    };
  };
  const bewegen = (roh: { x: number; y: number }) => {
    // nicht in den Tisch hinein: die hängenden Dinge bleiben sichtbar
    const p = {
      x: Math.max(34, Math.min(606, roh.x)),
      y: Math.max(34, Math.min(140, roh.y)),
    };
    setM(p);
    MAGNET_DINGE.forEach((d, i) => {
      const o = ort(i);
      if (Math.hypot(o.x - p.x, o.y - (p.y + 26)) < 60) {
        setGetestet((g) => (g.has(d.id) ? g : new Set(g).add(d.id)));
        if (d.zieht) setHaengt((h) => (h.has(d.id) ? h : new Set(h).add(d.id)));
      }
    });
  };
  const alle = getestet.size === MAGNET_DINGE.length;
  const haengend = MAGNET_DINGE.filter((d) => haengt.has(d.id));
  return (
    <div className="ph-labor">
      <p className="ph-klein">
        Zieh den Magneten mit dem Finger über die Dinge.
      </p>
      <svg
        ref={svg}
        viewBox="0 0 640 240"
        className="ph-svg ph-zeichnen"
        role="img"
        aria-label="Tisch mit Dingen und einem Magneten"
        onPointerDown={(e) => {
          const p = punkt(e);
          if (Math.hypot(p.x - m.x, p.y - m.y) < 60) {
            e.currentTarget.setPointerCapture(e.pointerId);
            setZieht(true);
            bewegen(p);
          }
        }}
        onPointerMove={(e) => zieht && bewegen(punkt(e))}
        onPointerUp={() => setZieht(false)}
        onPointerCancel={() => setZieht(false)}
        data-testid="magnet-tisch"
      >
        <rect x="0" y="0" width="640" height="240" className="ph-himmel" />
        <rect x="0" y="206" width="640" height="34" className="ph-holz" />
        {MAGNET_DINGE.map((d, i) => {
          if (haengt.has(d.id)) return null;
          const o = ort(i);
          return (
            <g key={d.id} data-getestet={getestet.has(d.id) ? "" : undefined}>
              <Ding id={d.id} x={o.x} y={o.y} />
              <text
                x={o.x}
                y={o.y + 32}
                className="ph-mini"
                textAnchor="middle"
              >
                {d.name}
              </text>
              {getestet.has(d.id) && (
                <>
                  <text
                    x={o.x}
                    y={o.y - 44 - (i % 2) * 34}
                    className="ph-mini ph-nein"
                    textAnchor="middle"
                  >
                    {d.stoff}
                  </text>
                  <text
                    x={o.x}
                    y={o.y - 30 - (i % 2) * 34}
                    className="ph-mini ph-nein"
                    textAnchor="middle"
                  >
                    hält nicht
                  </text>
                </>
              )}
            </g>
          );
        })}
        <g transform={`translate(${m.x} ${m.y})`}>
          <path
            d="M-30 -24 L-30 20 Q-30 36 -14 36 L14 36 Q30 36 30 20 L30 -24 L16 -24 L16 18 Q16 22 12 22 L-12 22 Q-16 22 -16 18 L-16 -24 Z"
            className="ph-magnet"
          />
          <rect x="-30" y="-30" width="14" height="10" className="ph-pol-n" />
          <rect x="16" y="-30" width="14" height="10" className="ph-pol-s" />
          {haengend.map((d, i) => (
            <g key={d.id}>
              <Ding id={d.id} x={0} y={48 + i * 20} />
              <text
                x={m.x > 500 ? -32 : 32}
                y={52 + i * 20}
                className="ph-mini ph-ja"
                textAnchor={m.x > 500 ? "end" : "start"}
              >
                {d.stoff} hält
              </text>
            </g>
          ))}
        </g>
      </svg>
      <p className="ph-klein tabular-nums">
        Getestet: {getestet.size} von {MAGNET_DINGE.length}
      </p>
      {alle && (
        <Wahl
          optionen={[
            "Ja, alle Metalle",
            "Nein, nur Eisen, Nickel und Kobalt (und Stahl)",
            "Nein, nur Gold und Silber",
          ]}
          richtig="Nein, nur Eisen, Nickel und Kobalt (und Stahl)"
          tipp={() =>
            "Die Dose (Aluminium), das Kabel (Kupfer) und der Ring (Gold) sind auch aus Metall. Sind sie hängen geblieben?"
          }
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="magnet-wahl"
        />
      )}
    </div>
  );
}

function Ding({ id, x, y }: { id: string; x: number; y: number }) {
  if (id === "nagel")
    return (
      <path
        d={`M${x - 22} ${y} L${x + 18} ${y} L${x + 24} ${y + 3} L${x + 18} ${y + 6} L${x - 22} ${y + 6} Z M${x - 24} ${y - 4} L${x - 20} ${y - 4} L${x - 20} ${y + 10} L${x - 24} ${y + 10} Z`}
        className="ph-metall"
      />
    );
  if (id === "klammer")
    return (
      <path
        d={`M${x - 16} ${y + 8} L${x + 14} ${y + 8} Q${x + 20} ${y + 8} ${x + 20} ${y + 2} Q${x + 20} ${y - 4} ${x + 14} ${y - 4} L${x - 12} ${y - 4} Q${x - 16} ${y - 4} ${x - 16} ${y} Q${x - 16} ${y + 4} ${x - 12} ${y + 4} L${x + 10} ${y + 4}`}
        className="ph-draht"
      />
    );
  if (id === "dose")
    return (
      <rect
        x={x - 12}
        y={y - 20}
        width="24"
        height="34"
        rx="4"
        className="ph-alu"
      />
    );
  if (id === "kabel")
    return (
      <path
        d={`M${x - 24} ${y + 6} Q${x - 10} ${y - 14} ${x} ${y + 4} T${x + 24} ${y}`}
        className="ph-kupfer"
      />
    );
  if (id === "ring") return <circle cx={x} cy={y} r="10" className="ph-gold" />;
  if (id === "muenze")
    return <circle cx={x} cy={y} r="12" className="ph-nickel" />;
  return (
    <rect
      x={x - 18}
      y={y - 8}
      width="36"
      height="18"
      rx="5"
      className="ph-gummi"
    />
  );
}

// ---------- Zwei Magnete ----------

function Pole({ geschafft, daneben }: P) {
  const [gedreht, setGedreht] = useState(false);
  const [x, setX] = useState(430);
  const [an, setAn] = useState(false);
  const [probiert, setProbiert] = useState<Set<string>>(new Set());
  const [ergebnis, setErgebnis] = useState<string | null>(null);
  const v = useRef(0);
  // linker Magnet: N links, S rechts. Rechter Magnet: S links, N rechts (zieht an) oder gedreht N links (stößt ab)
  const gleich = gedreht;
  useTakt(an, (dt) => {
    setX((alt) => {
      let n = alt;
      const abstand = alt - 270;
      if (v.current < 0 && abstand < 90) {
        // nah dran: anziehen oder abstoßen
        v.current = gleich ? 260 : -260;
      }
      n = alt + v.current * dt;
      if (!gleich && n <= 270) {
        n = 270;
        setAn(false);
        fertig(
          "ungleich",
          "Ungleiche Pole (S und N): Sie ziehen sich an und kleben zusammen.",
        );
      }
      if (gleich && v.current > 0 && n >= 470) {
        n = 470;
        setAn(false);
        fertig("gleich", "Gleiche Pole (S und S): Sie stoßen sich ab.");
      }
      return n;
    });
  });
  const fertig = (art: string, text: string) => {
    setProbiert((p) => new Set(p).add(art));
    setErgebnis(text);
  };
  const naeher = () => {
    setX(470);
    v.current = -120;
    setErgebnis(null);
    setAn(true);
  };
  const stab = (sx: number, links: "N" | "S") => (
    <g transform={`translate(${sx} 110)`}>
      <rect
        x="-60"
        y="-18"
        width="60"
        height="36"
        className={links === "N" ? "ph-pol-n" : "ph-pol-s"}
      />
      <rect
        x="0"
        y="-18"
        width="60"
        height="36"
        className={links === "N" ? "ph-pol-s" : "ph-pol-n"}
      />
      <text x="-30" y="7" className="ph-pol-text" textAnchor="middle">
        {links}
      </text>
      <text x="30" y="7" className="ph-pol-text" textAnchor="middle">
        {links === "N" ? "S" : "N"}
      </text>
    </g>
  );
  const alle = probiert.has("gleich") && probiert.has("ungleich");
  return (
    <div className="ph-labor">
      <svg
        viewBox="0 0 640 200"
        className="ph-svg"
        role="img"
        aria-label="Zwei Stabmagnete"
      >
        <rect x="0" y="0" width="640" height="200" className="ph-himmel" />
        {stab(210, "N")}
        {stab(x + 60, gedreht ? "S" : "N")}
        <text x="12" y="22" className="ph-label">
          Rot = Nordpol (N), Grün = Südpol (S)
        </text>
      </svg>
      <div className="ph-steuer">
        <Knopf
          onClick={() => {
            setGedreht(!gedreht);
            setX(470);
            setErgebnis(null);
          }}
          gesperrt={an}
          zweit
          testid="pole-drehen"
        >
          <ArrowUpDown size={18} aria-hidden /> Rechten Magneten umdrehen
        </Knopf>
        <Knopf onClick={naeher} gesperrt={an} testid="pole-los">
          Zusammenschieben
        </Knopf>
      </div>
      {ergebnis && <Hinweis art="gut">{ergebnis}</Hinweis>}
      {alle && (
        <Wahl
          optionen={[
            "wenn gleiche Pole zueinander zeigen",
            "wenn ungleiche Pole zueinander zeigen",
            "nie",
          ]}
          richtig="wenn gleiche Pole zueinander zeigen"
          tipp={() =>
            "Schau, welche Farben sich beim Abstoßen gegenüberstanden."
          }
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="pole-wahl"
        />
      )}
    </div>
  );
}

// ---------- Elektrische Kraft: Luftballons ----------

function Ballon({ geschafft, daneben }: P) {
  const [ladung, setLadung] = useState([0, 0]);
  const [schritt, setSchritt] = useState<"haare" | "zwei">("haare");
  const [nah, setNah] = useState(false);
  const [zusammen, setZusammen] = useState(false);
  const [gesehen, setGesehen] = useState<Set<string>>(new Set());
  const reiben = (i: number) =>
    setLadung((l) => l.map((x, k) => (k === i ? Math.min(6, x + 2) : x)));
  const geladen1 = ladung[0] >= 4;
  const geladen2 = ladung[1] >= 4;
  const minus = (cx: number, cy: number, n: number) =>
    Array.from({ length: n }, (_, i) => (
      <text
        key={i}
        x={cx - 16 + (i % 3) * 16}
        y={cy - 6 + Math.floor(i / 3) * 18}
        className="ph-ladung"
        textAnchor="middle"
      >
        −
      </text>
    ));
  const sehen = (was: string) => setGesehen((g) => new Set(g).add(was));
  const alle = gesehen.has("haare") && gesehen.has("abstossen");
  return (
    <div className="ph-labor">
      <div className="ph-umschalter" role="group" aria-label="Versuch">
        <button
          type="button"
          aria-pressed={schritt === "haare"}
          onClick={() => setSchritt("haare")}
          data-testid="ballon-haare"
        >
          Ballon und Haare
        </button>
        <button
          type="button"
          aria-pressed={schritt === "zwei"}
          onClick={() => setSchritt("zwei")}
          data-testid="ballon-zwei"
        >
          Zwei Ballons
        </button>
      </div>
      {schritt === "haare" ? (
        <svg
          viewBox="0 0 640 230"
          className="ph-svg"
          role="img"
          aria-label="Luftballon und Haare"
        >
          <rect x="0" y="0" width="640" height="230" className="ph-himmel" />
          <circle cx="200" cy="150" r="46" className="ph-kopf" />
          {Array.from({ length: 9 }, (_, i) => {
            const a = -Math.PI / 2 + (i - 4) * 0.28;
            const bx = 200 + Math.cos(a) * 44;
            const by = 150 + Math.sin(a) * 44;
            const zieh = nah && geladen1 ? 1 : 0;
            const ex = bx + Math.cos(a) * 26 + zieh * (40 + i * 4);
            const ey = by + Math.sin(a) * 26 - zieh * 6;
            return (
              <path
                key={i}
                d={`M${bx} ${by} Q${(bx + ex) / 2} ${by - 18 * zieh - 6} ${ex} ${ey}`}
                className="ph-haar"
              />
            );
          })}
          {nah &&
            geladen1 &&
            Array.from({ length: 4 }, (_, i) => (
              <text
                key={i}
                x={236 + i * 14}
                y={104 + (i % 2) * 10}
                className="ph-ladung ph-plus"
                textAnchor="middle"
              >
                +
              </text>
            ))}
          <g
            transform={`translate(${nah ? 360 : 500} 100)`}
            style={{ transition: "transform 600ms var(--ease-out)" }}
          >
            <ellipse cx="0" cy="0" rx="44" ry="54" className="ph-ballon" />
            <path d="M0 54 q-6 30 4 60" className="ph-stiel" />
            {minus(0, 0, ladung[0])}
          </g>
          <text x="12" y="22" className="ph-label">
            {ladung[0] === 0
              ? "Der Ballon ist nicht geladen."
              : geladen1
                ? "Der Ballon ist negativ geladen (−)."
                : "Noch ein bisschen reiben …"}
          </text>
        </svg>
      ) : (
        <svg
          viewBox="0 0 640 230"
          className="ph-svg"
          role="img"
          aria-label="Zwei Luftballons an Fäden"
        >
          <rect x="0" y="0" width="640" height="230" className="ph-himmel" />
          <rect x="220" y="6" width="200" height="8" className="ph-wand" />
          {[0, 1].map((i) => {
            const seite = i === 0 ? -1 : 1;
            // auseinander gehalten, oder losgelassen: geladen stoßen sie sich ab, ungeladen hängen sie zusammen
            const ab = zusammen ? (geladen1 && geladen2 ? 78 : 37) : 70;
            const bx = 320 + seite * ab;
            return (
              <g key={i}>
                <line
                  x1={320 + seite * 12}
                  y1="14"
                  x2={bx}
                  y2="118"
                  className="ph-faden"
                />
                <g
                  transform={`translate(${bx} 160)`}
                  style={{ transition: "transform 700ms var(--ease-out)" }}
                >
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="36"
                    ry="44"
                    className="ph-ballon"
                  />
                  {minus(0, 0, ladung[i])}
                </g>
              </g>
            );
          })}
          <text x="12" y="224" className="ph-label">
            {zusammen
              ? geladen1 && geladen2
                ? "Beide negativ: Sie stoßen sich ab."
                : "Nicht beide geladen: Sie hängen einfach nebeneinander."
              : "Reib beide Ballons und lass sie dann zusammen los."}
          </text>
        </svg>
      )}
      <div className="ph-steuer">
        {schritt === "haare" ? (
          <>
            <Knopf
              onClick={() => reiben(0)}
              zweit
              gesperrt={ladung[0] >= 6}
              testid="ballon-reiben"
            >
              <Sparkles size={18} aria-hidden /> Am Pulli reiben
            </Knopf>
            <Knopf
              onClick={() => {
                setNah(!nah);
                if (!nah && geladen1) sehen("haare");
              }}
              testid="ballon-nah"
            >
              {nah ? "Wegnehmen" : "An die Haare halten"}
            </Knopf>
          </>
        ) : (
          <>
            <Knopf
              onClick={() => reiben(0)}
              zweit
              gesperrt={ladung[0] >= 6}
              testid="ballon-reiben-1"
            >
              Ballon 1 reiben
            </Knopf>
            <Knopf
              onClick={() => reiben(1)}
              zweit
              gesperrt={ladung[1] >= 6}
              testid="ballon-reiben-2"
            >
              Ballon 2 reiben
            </Knopf>
            <Knopf
              onClick={() => {
                setZusammen(!zusammen);
                if (!zusammen && geladen1 && geladen2) sehen("abstossen");
              }}
              testid="ballon-zusammen"
            >
              {zusammen ? "Auseinander" : "Zusammen loslassen"}
            </Knopf>
          </>
        )}
      </div>
      {schritt === "haare" && nah && geladen1 && (
        <Hinweis art="gut">
          Die Haare werden positiv (+), der Ballon ist negativ (−):
          Ungleichnamige Ladungen ziehen sich an. Jetzt: „Zwei Ballons“.
        </Hinweis>
      )}
      {alle && (
        <>
          <p className="ph-klein">Gleichnamige Ladungen (− und −) …</p>
          <Wahl
            optionen={["stoßen sich ab", "ziehen sich an"]}
            richtig="stoßen sich ab"
            tipp={() => "Was haben die zwei geriebenen Ballons gemacht?"}
            onRichtig={geschafft}
            onFalsch={daneben}
            testid="ballon-wahl"
          />
        </>
      )}
    </div>
  );
}

// ---------- Buch S. 51: Bilder den Kräften zuordnen ----------

const BILD_ICON: Record<string, LucideIcon> = {
  tafel: Magnet,
  apfel: Apple,
  gewicht: Package,
  karussell: FerrisWheel,
  haare: Sparkles,
  trampolin: ArrowUpDown,
};

function Zuordnen({ geschafft, daneben }: P) {
  const [pos, setPos] = useState(0);
  const [falsch, setFalsch] = useState<Kraftart[]>([]);
  const [fertig, setFertig] = useState(false);
  const bild = BUCH_BILDER[Math.min(pos, BUCH_BILDER.length - 1)];
  const Icon = BILD_ICON[bild.id];
  const waehlen = (k: Kraftart) => {
    if (fertig) return;
    if (k !== bild.kraft) {
      daneben();
      setFalsch((f) => [...f, k]);
      return;
    }
    setFalsch([]);
    if (pos + 1 >= BUCH_BILDER.length) {
      setFertig(true);
      geschafft();
    } else setPos(pos + 1);
  };
  return (
    <div className="ph-labor">
      <div className="ph-buchbild" data-testid="zuordnen-bild">
        <span className="ph-buchbild-icon" aria-hidden>
          <Icon size={34} />
        </span>
        <span>
          <small>
            Abb. 51.{BUCH_BILDER.findIndex((b) => b.id === bild.id) + 1} ·{" "}
            {fertig ? BUCH_BILDER.length : pos + 1} von {BUCH_BILDER.length}
          </small>
          <b>{bild.text}</b>
        </span>
      </div>
      <div className="ph-wahl" role="group" data-testid="zuordnen-wahl">
        {KRAFTARTEN.map((k) => (
          <button
            key={k}
            type="button"
            className="ph-kachel"
            data-falsch={falsch.includes(k) ? "" : undefined}
            data-richtig={fertig && k === bild.kraft ? "" : undefined}
            disabled={fertig || falsch.includes(k)}
            onClick={() => waehlen(k)}
          >
            {k} <small>{KRAFT_KURZ[k]}</small>
          </button>
        ))}
      </div>
      {falsch.length > 0 && (
        <Hinweis art="falsch">Noch nicht. Denk an das Experiment dazu.</Hinweis>
      )}
    </div>
  );
}
