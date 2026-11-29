"use client";

import { Play, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { zahlText } from "@/lib/physik";
import { Hinweis, Knopf, Regler, useTakt, ZahlFrage, type StationProps } from "./teile";

/**
 * Station 2 „Auto fahren“: Bewegung darstellen. Geschwindigkeit am Regler einstellen (auch während der Fahrt), los.
 * Dabei entstehen gleichzeitig die Bildfolge (jede Sekunde ein Auto), die Tabelle (Zeit und Weg) und das
 * Weg-Zeit-Diagramm. Die Linie der letzten Fahrt bleibt grau zum Vergleichen.
 */

const DAUER = 8; // Sekunden
const STRECKE = 120; // Meter
const X0 = 30;
const PX_M = 580 / STRECKE;

type Punkt = { t: number; s: number };
type Fahrt = { punkte: Punkt[]; konstant: number | null };

export function Auto({ mission, geschafft, daneben }: StationProps) {
  const [v, setV] = useState(8);
  const [laeuft, setLaeuft] = useState(false);
  const [t, setT] = useState(0);
  const [s, setS] = useState(0);
  const [punkte, setPunkte] = useState<Punkt[]>([]);
  const [vorher, setVorher] = useState<Fahrt | null>(null);
  const [letzte, setLetzte] = useState<Fahrt | null>(null);
  const [meldung, setMeldung] = useState<{ art: "gut" | "falsch" | "info"; text: string } | null>(null);
  const werte = useRef(new Set<number>());
  const still = useRef({ bewegt: false, zeit: 0, pause: false });
  const vRef = useRef(v);
  vRef.current = v;
  const lauf = useRef<{ t: number; s: number; punkte: Punkt[] }>({ t: 0, s: 0, punkte: [] });

  const start = () => {
    if (laeuft) return;
    setVorher(letzte);
    setT(0);
    setS(0);
    setPunkte([{ t: 0, s: 0 }]);
    lauf.current = { t: 0, s: 0, punkte: [{ t: 0, s: 0 }] };
    werte.current = new Set();
    still.current = { bewegt: false, zeit: 0, pause: false };
    setMeldung(null);
    setLaeuft(true);
  };

  useTakt(laeuft, (dt) => {
    const vj = vRef.current;
    werte.current.add(vj);
    const st = still.current;
    if (vj > 0) {
      if (st.bewegt && st.zeit >= 2) st.pause = true;
      st.bewegt = true;
      st.zeit = 0;
    } else if (st.bewegt) st.zeit += dt;
    const l = lauf.current;
    let tn = l.t + dt;
    let sn = l.s + vj * dt;
    let ende = false;
    if (tn >= DAUER) {
      sn -= vj * (tn - DAUER);
      tn = DAUER;
      ende = true;
    }
    if (sn >= STRECKE) {
      sn = STRECKE;
      ende = true;
    }
    l.t = tn;
    l.s = sn;
    l.punkte = [...l.punkte, { t: tn, s: sn }];
    setT(tn);
    setS(sn);
    setPunkte(l.punkte);
    if (ende) {
      setLaeuft(false);
      auswerten(tn);
    }
  });

  const auswerten = (tEnde: number) => {
    const ws = [...werte.current];
    const konstant = ws.length === 1 && ws[0] > 0 ? ws[0] : null;
    const fahrt: Fahrt = { punkte: lauf.current.punkte, konstant };
    setLetzte(fahrt);
    const vor = vorher?.konstant ?? null;
    if (mission === "gerade") {
      if (konstant) {
        setMeldung({ art: "gut", text: `Gerade Linie: Das Auto fuhr die ganze Zeit ${konstant} m/s, also jede Sekunde ${konstant} m.` });
        geschafft();
      } else {
        daneben();
        setMeldung({ art: "falsch", text: ws.every((w) => w === 0) ? "Das Auto stand. Stell eine Geschwindigkeit ein." : "Du hast unterwegs den Regler bewegt: Die Linie hat einen Knick. Noch einmal, ohne den Regler zu berühren." });
      }
    } else if (mission === "steiler") {
      if (konstant && vor !== null && konstant > vor) {
        setMeldung({ art: "gut", text: `Vorher ${vor} m/s, jetzt ${konstant} m/s: Die Linie ist steiler, die Autos in der Bildfolge stehen weiter auseinander.` });
        geschafft();
      } else {
        daneben();
        setMeldung({ art: "falsch", text: !konstant ? "Fahr gleichmäßig, ohne den Regler während der Fahrt zu bewegen." : vor === null ? "Fahr zuerst einmal gleichmäßig, dann schneller." : `Das waren ${konstant} m/s, vorher ${vor} m/s. Stell mehr ein als ${vor} m/s.` });
      }
    } else if (mission === "pause") {
      if (still.current.pause) {
        setMeldung({ art: "gut", text: "Siehst du das waagrechte Stück? Da stand das Auto: Die Zeit läuft weiter, der Weg bleibt gleich." });
        geschafft();
      } else {
        daneben();
        setMeldung({ art: "falsch", text: tEnde < DAUER ? "Das Auto war schon am Ende der Straße. Fahr langsamer los." : "Zieh den Regler während der Fahrt auf 0, warte 2 Sekunden und fahr dann weiter." });
      }
    } else if (mission === "tabelle") {
      if (konstant === 5) setMeldung({ art: "info", text: "Schau in die Tabelle und beantworte die Frage." });
      else setMeldung({ art: "falsch", text: "Stell genau 5 m/s ein und fahr gleichmäßig." });
    }
  };

  const sekunden = Array.from({ length: Math.floor(t + 1e-6) + 1 }, (_, i) => i).map((i) => {
    const p = punkte.find((q) => q.t >= i - 1e-6);
    return { t: i, s: p ? p.s : s };
  });
  const tabelleFertig = mission === "tabelle" && !laeuft && letzte?.konstant === 5;

  return (
    <div className="ph-labor">
      <svg viewBox="0 0 640 170" className="ph-svg" role="img" aria-label={`Auto nach ${zahlText(t, 1)} Sekunden bei ${zahlText(s, 0)} Metern`}>
        <rect x="0" y="0" width="640" height="170" className="ph-himmel" />
        <rect x="0" y="112" width="640" height="58" className="ph-strasse" />
        {Array.from({ length: STRECKE / 10 + 1 }, (_, i) => (
          <g key={i} transform={`translate(${X0 + i * 10 * PX_M} 0)`}>
            <line x1="0" y1="140" x2="0" y2="150" className="ph-strich" />
            <text x="0" y="164" className="ph-mini" textAnchor="middle">
              {i * 10}
            </text>
          </g>
        ))}
        <text x="636" y="164" className="ph-mini" textAnchor="end">
          m
        </text>
        {/* Bildfolge: jede Sekunde ein Auto */}
        {sekunden.slice(0, -1).map((p) => (
          <g key={p.t} transform={`translate(${X0 + p.s * PX_M} 0)`} opacity="0.35">
            <AutoBild />
            <text x="0" y="74" className="ph-mini" textAnchor="middle">
              {p.t} s
            </text>
          </g>
        ))}
        <g transform={`translate(${X0 + s * PX_M} 0)`}>
          <AutoBild />
          {/* Geschwindigkeitspfeil */}
          {v > 0 && laeuft && (
            <g>
              <line x1="0" y1="58" x2={v * 5} y2="58" className="ph-vpfeil" />
              <path d={`M${v * 5} 52 L${v * 5 + 9} 58 L${v * 5} 64 Z`} className="ph-vpfeil-spitze" />
            </g>
          )}
        </g>
        <text x="10" y="22" className="ph-label tabular-nums">
          t = {zahlText(t, 1)} s · s = {zahlText(s, 0)} m
        </text>
      </svg>

      <div className="ph-zwei">
        <Diagramm punkte={punkte} vorher={vorher?.punkte ?? []} />
        <table className="ph-tabelle" data-testid="auto-tabelle">
          <thead>
            <tr>
              <th>Zeit</th>
              <th>Weg</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: DAUER + 1 }, (_, i) => (
              <tr key={i}>
                <td className="tabular-nums">{i} s</td>
                <td className="tabular-nums">{sekunden[i] ? `${zahlText(sekunden[i].s, 0)} m` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ph-steuer">
        <Regler name="Geschwindigkeit" wert={v} min={0} max={15} schritt={1} einheit="m/s" onWert={setV} testid="auto-v" />
        <Knopf onClick={start} gesperrt={laeuft} testid="auto-los">
          {punkte.length > 1 && !laeuft ? <RotateCcw size={18} aria-hidden /> : <Play size={18} aria-hidden />}
          {punkte.length > 1 && !laeuft ? "Noch einmal" : "Losfahren"}
        </Knopf>
      </div>
      {meldung && <Hinweis art={meldung.art}>{meldung.text}</Hinweis>}
      {tabelleFertig && (
        <ZahlFrage
          key="tabelle"
          richtig={5}
          einheit="m in jeder Sekunde"
          tipp="Schau in die Tabelle: Um wie viele Meter wächst der Weg von einer Sekunde zur nächsten?"
          loesung="0 s: 0 m, 1 s: 5 m, 2 s: 10 m. Jede Sekunde kommen 5 m dazu."
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="auto-zahl"
        />
      )}
      {mission === "rechnen" && (
        <ZahlFrage
          key="rechnen"
          richtig={60}
          einheit="m"
          tipp="In jeder Sekunde 5 m. Wie viel in 12 Sekunden?"
          loesung="12 · 5 m = 60 m."
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="auto-zahl"
        />
      )}
    </div>
  );
}

function AutoBild() {
  return (
    <g>
      <path d="M-34 108 L-34 92 Q-30 84 -20 84 L-10 72 Q-6 68 0 68 L16 68 Q22 68 26 74 L32 84 Q38 86 38 94 L38 108 Z" className="ph-auto" />
      <rect x="-6" y="73" width="20" height="11" rx="3" className="ph-fenster" />
      <circle cx="-20" cy="110" r="8" className="ph-rad" />
      <circle cx="24" cy="110" r="8" className="ph-rad" />
    </g>
  );
}

/** Weg-Zeit-Diagramm: t nach rechts (0 bis 8 s), s nach oben (0 bis 120 m). */
export function Diagramm({ punkte, vorher }: { punkte: Punkt[]; vorher: Punkt[] }) {
  const B = 300;
  const H = 220;
  const L = 44;
  const U = 30;
  const x = (t: number) => L + (t / DAUER) * (B - L - 10);
  const y = (s: number) => H - U - (s / STRECKE) * (H - U - 26);
  const linie = (p: Punkt[]) => p.map((q, i) => `${i ? "L" : "M"}${x(q.t).toFixed(1)} ${y(q.s).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${B} ${H}`} className="ph-diagramm" role="img" aria-label="Weg-Zeit-Diagramm" data-testid="auto-diagramm">
      {Array.from({ length: DAUER + 1 }, (_, i) => (
        <g key={`t${i}`}>
          <line x1={x(i)} y1={y(0)} x2={x(i)} y2={y(STRECKE)} className="ph-gitter" />
          <text x={x(i)} y={H - 14} className="ph-mini" textAnchor="middle">
            {i}
          </text>
        </g>
      ))}
      {[0, 20, 40, 60, 80, 100, 120].map((m) => (
        <g key={`s${m}`}>
          <line x1={x(0)} y1={y(m)} x2={x(DAUER)} y2={y(m)} className="ph-gitter" />
          <text x={L - 6} y={y(m) + 4} className="ph-mini" textAnchor="end">
            {m}
          </text>
        </g>
      ))}
      <line x1={x(0)} y1={y(0)} x2={x(DAUER) + 4} y2={y(0)} className="ph-achse" />
      <line x1={x(0)} y1={y(0)} x2={x(0)} y2={y(STRECKE) - 4} className="ph-achse" />
      <text x={B - 4} y={H - 2} className="ph-mini" textAnchor="end">
        t in s
      </text>
      <text x="4" y="11" className="ph-mini">
        s in m
      </text>
      {vorher.length > 1 && <path d={linie(vorher)} className="ph-linie-alt" />}
      {punkte.length > 1 && <path d={linie(punkte)} className="ph-linie" />}
    </svg>
  );
}
