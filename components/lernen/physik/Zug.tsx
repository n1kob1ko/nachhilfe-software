"use client";

import { useRef, useState } from "react";
import { Hinweis, useTakt, Wahl, WortFrage, type StationProps } from "./teile";

/**
 * Station 1 „Im Zug“: Bewegung und Bezugssystem. Ein Zug fährt am Bahnsteig vorbei. Umschalten: vom Bahnsteig aus
 * (der Zug fährt) oder im Zug bei dir (Bahnsteig, Bäume und die Person ziehen nach hinten). Deine Positionen der
 * letzten Sekunden bleiben als Punkte stehen: im Zug liegen sie aufeinander, vom Bahnsteig aus nebeneinander.
 */

const W = 1400; // Länge der Welt, dann geht es von vorn los
const BREIT = 640;
const V = 120; // px pro Sekunde
const ZUG = 360; // Länge des Zugs
const BAEUME = [80, 420, 700, 980, 1250];
const BAHNSTEIG = 200;
const DU = 146;
const mod = (x: number, m: number) => ((x % m) + m) % m;

type Sicht = "bahnsteig" | "zug";

export function Zug({ mission, geschafft, daneben }: StationProps) {
  const [sicht, setSicht] = useState<Sicht>("bahnsteig");
  const [x, setX] = useState(0); // Position des Zugs in der Welt
  const [spur, setSpur] = useState<{ x: number; y: number }[]>([]);
  const gesehen = useRef({ bahnsteig: 0, zug: 0 });
  const [sichtZeit, setSichtZeit] = useState({ bahnsteig: 0, zug: 0 });
  const takt = useRef(0);
  const fertig = useRef(new Set<string>());

  const kameraX = sicht === "zug" ? x - 160 : 0;
  const zugSchirm = sicht === "zug" ? x - kameraX : mod(x, W) - 200;
  // „Du“ sitzt im ersten Wagen am dritten Fenster, die Sitznachbarin daneben
  const duSchirm = zugSchirm + DU;

  useTakt(true, (dt) => {
    setX((alt) => alt + V * dt);
    gesehen.current[sicht] += dt;
    takt.current += dt;
    if (takt.current >= 0.5) {
      takt.current = 0;
      setSpur((s) => [...s.slice(-6), { x: duSchirm, y: 0 }]);
      setSichtZeit({ ...gesehen.current });
      if (mission === "sichten" && !fertig.current.has("sichten") && gesehen.current.bahnsteig >= 2.5 && gesehen.current.zug >= 2.5) {
        fertig.current.add("sichten");
        geschafft();
      }
    }
  });

  const wechseln = (s: Sicht) => {
    if (s === sicht) return;
    setSicht(s);
    setSpur([]);
  };

  const weltX = (p: number) => (sicht === "zug" ? mod(p - kameraX + 200, W) - 200 : p);

  return (
    <div className="ph-labor">
      <div className="ph-umschalter" role="group" aria-label="Von wo schaust du?">
        <button type="button" aria-pressed={sicht === "bahnsteig"} onClick={() => wechseln("bahnsteig")} data-testid="zug-sicht-bahnsteig">
          Vom Bahnsteig
        </button>
        <button type="button" aria-pressed={sicht === "zug"} onClick={() => wechseln("zug")} data-testid="zug-sicht-zug">
          Im Zug, neben dir
        </button>
      </div>
      <svg viewBox={`0 0 ${BREIT} 280`} className="ph-svg" role="img" aria-label={sicht === "zug" ? "Blick aus dem Zug: Bahnsteig und Bäume ziehen nach hinten" : "Blick vom Bahnsteig: der Zug fährt vorbei"}>
        <rect x="0" y="0" width={BREIT} height="280" className="ph-himmel" />
        {/* Berge ganz hinten: ziehen langsam (weit weg) */}
        {[0, 1, 2, 3].map((i) => {
          const bx = sicht === "zug" ? mod(i * 260 - kameraX * 0.15, 1040) - 200 : i * 260 - 100;
          return <path key={i} d={`M${bx} 150 L${bx + 130} 60 L${bx + 260} 150 Z`} className="ph-berg" />;
        })}
        <rect x="0" y="150" width={BREIT} height="130" className="ph-wiese" />
        {BAEUME.map((p, i) => {
          const bx = weltX(p);
          return (
            <g key={i} transform={`translate(${bx} 150)`}>
              <rect x="-4" y="-8" width="8" height="22" className="ph-stamm" />
              <circle cx="0" cy="-24" r="22" className="ph-baum" />
            </g>
          );
        })}
        {/* Bahnsteig mit Person */}
        <g transform={`translate(${weltX(BAHNSTEIG)} 0)`}>
          <rect x="-90" y="232" width="200" height="16" className="ph-bahnsteig" />
          <Person x={0} y={232} farbe="var(--ph-gruen)" />
          <text x="0" y="274" className="ph-label" textAnchor="middle">
            Person am Bahnsteig
          </text>
        </g>
        {/* Schienen */}
        <rect x="0" y="252" width={BREIT} height="6" className="ph-schiene" />
        {/* Zug */}
        <g transform={`translate(${zugSchirm} 0)`}>
          {[0, 1].map((w) => (
            <g key={w} transform={`translate(${w * 185} 0)`}>
              <rect x="0" y="166" width="178" height="80" rx="14" className="ph-wagen" />
              {[18, 72, 126].map((fx) => (
                <rect key={fx} x={fx} y="180" width="40" height="34" rx="6" className="ph-fenster" />
              ))}
              <circle cx="36" cy="250" r="9" className="ph-rad" />
              <circle cx="142" cy="250" r="9" className="ph-rad" />
            </g>
          ))}
          {/* du und deine Sitznachbarin */}
          <Person x={92} y={214} farbe="var(--ph-rosa)" klein />
          <Person x={DU} y={214} farbe="var(--ph-blau)" klein />
          <text x={DU - 8} y="160" className="ph-label ph-label-du" textAnchor="start">
            Du
          </text>
          <text x="104" y="160" className="ph-label" textAnchor="end">
            Sitznachbarin
          </text>
        </g>
        {/* deine Positionen der letzten Sekunden */}
        {spur.map((p, i) => (
          <circle key={i} cx={p.x} cy={132} r={6} className="ph-spur" style={{ opacity: 0.25 + (i / Math.max(1, spur.length)) * 0.75 }} />
        ))}
        <text x="10" y="22" className="ph-label">
          {sicht === "zug" ? "Bezugssystem: der Zug" : "Bezugssystem: der Bahnsteig"}
        </text>
      </svg>
      <p className="ph-klein">Die blauen Punkte zeigen, wo „Du“ in den letzten Sekunden warst.</p>
      {mission === "sichten" && (
        <Hinweis>
          Vom Bahnsteig: {sichtZeit.bahnsteig >= 2.5 ? "angeschaut" : "noch nicht"} · Im Zug: {sichtZeit.zug >= 2.5 ? "angeschaut" : "noch nicht"}
        </Hinweis>
      )}
      {mission === "nachbarin" && (
        <Wahl
          key="nachbarin"
          optionen={["Ja, ich bewege mich", "Nein, ich bin in Ruhe"]}
          richtig="Nein, ich bin in Ruhe"
          tipp={() => "Schalte auf „Im Zug“: Ändert sich dein Platz neben deiner Sitznachbarin?"}
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="zug-wahl"
        />
      )}
      {mission === "bahnsteig" && (
        <Wahl
          key="bahnsteig"
          optionen={["Ja, ich bewege mich", "Nein, ich bin in Ruhe"]}
          richtig="Ja, ich bewege mich"
          tipp={() => "Schalte auf „Vom Bahnsteig“: Bleiben die blauen Punkte an einer Stelle?"}
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="zug-wahl"
        />
      )}
      {mission === "baum" && (
        <Wahl
          key="baum"
          optionen={["Ja, nach hinten", "Ja, nach vorne", "Nein, er steht still"]}
          richtig="Ja, nach hinten"
          tipp={(f) => (f === "Nein, er steht still" ? "Vom Bahnsteig aus steht er still. Aber du sitzt im Zug: Schalte auf „Im Zug“ und schau auf den Baum." : "Schalte auf „Im Zug“ und schau, in welche Richtung der Baum zieht.")}
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="zug-wahl"
        />
      )}
      {mission === "wort" && <WortFrage key="wort" erlaubt={["Bezugssystem", "Bezugsystem"]} anfang="Bez" onRichtig={geschafft} onFalsch={daneben} testid="zug-wort" />}
    </div>
  );
}

/** Eine einfache Figur: Kopf und Körper, Füße bei (x, y). */
export function Person({ x, y, farbe, klein }: { x: number; y: number; farbe: string; klein?: boolean }) {
  const k = klein ? 0.62 : 1;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <rect x="-11" y="-46" width="22" height="46" rx="10" style={{ fill: farbe }} />
      <circle cx="0" cy="-58" r="11" className="ph-kopf" />
    </g>
  );
}
