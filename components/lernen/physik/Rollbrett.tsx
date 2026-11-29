"use client";

import { useEffect, useRef, useState } from "react";
import { zahlText } from "@/lib/physik";
import { Hinweis, Knopf, useTakt, Vorhersage, WortFrage, ZahlFrage, type StationProps } from "./teile";

/**
 * Station 7 „Rollbretter“: Wechselwirkungsprinzip. Zwei Kinder auf Rollbrettern, dazwischen ein Seil. Wer zieht, wird
 * selbst gezogen: zwei gleich lange Kraftpfeile in entgegengesetzte Richtungen, auf zwei verschiedene Körper. Ist B
 * doppelt so schwer, rollt A doppelt so schnell (F · t = m · v).
 */

const F = 50;
const ZUG_ZEIT = 1;
const PX_M = 80;
const MA = 40;

export function Rollbrett({ mission, geschafft, daneben }: StationProps) {
  const [mB, setMB] = useState(40);
  const [wer, setWer] = useState<"A" | "B">("A");
  const [vorhergesagt, setVorhergesagt] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [bild, setBild] = useState({ a: 150, b: 490, zieht: false, vA: 0, vB: 0 });
  const [fertigText, setFertigText] = useState<string | null>(null);
  const z = useRef({ a: 150, b: 490, vA: 0, vB: 0, t: 0 });
  const erledigt = useRef(new Set<string>());

  useEffect(() => {
    setVorhergesagt(false);
    setFertigText(null);
    zuruecksetzen();
    if (mission === "schwer") setMB(80);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mission]);

  const zuruecksetzen = () => {
    z.current = { a: 150, b: 490, vA: 0, vB: 0, t: 0 };
    setBild({ a: 150, b: 490, zieht: false, vA: 0, vB: 0 });
  };

  useTakt(laeuft, (dt) => {
    const s = z.current;
    s.t += dt;
    const zieht = s.t <= ZUG_ZEIT;
    if (zieht) {
      // gleich große Kräfte, entgegengesetzt: A nach rechts, B nach links
      s.vA += (F / MA) * dt;
      s.vB += (F / mB) * dt;
    }
    s.a += s.vA * PX_M * dt;
    s.b -= s.vB * PX_M * dt;
    const zusammen = s.b - s.a < 90;
    setBild({ a: s.a, b: s.b, zieht, vA: s.vA, vB: s.vB });
    if (zusammen || s.t > 4) {
      setLaeuft(false);
      const text = `A: ${zahlText(s.vA)} m/s nach rechts, B: ${zahlText(s.vB)} m/s nach links. ${mB === MA ? "Gleich schwer, gleich schnell." : "B ist doppelt so schwer und nur halb so schnell."}`;
      setFertigText(text);
      if ((mission === "wer" || mission === "schwer") && !erledigt.current.has(mission)) {
        erledigt.current.add(mission);
        geschafft();
      }
    }
  });

  const ziehen = (w: "A" | "B") => {
    if (laeuft) return;
    zuruecksetzen();
    setWer(w);
    setFertigText(null);
    setLaeuft(true);
  };

  const pfeil = (x: number, richtung: 1 | -1, text: string, y: number) => {
    const ende = x + richtung * F * 1.4;
    return (
      <g>
        <line x1={x} y1={y} x2={ende} y2={y} className="ph-fpfeil" />
        <path d={`M${ende} ${y - 8} L${ende + richtung * 12} ${y} L${ende} ${y + 8} Z`} className="ph-fpfeil-spitze" />
        <text x={(x + ende) / 2} y={y - 12} className="ph-label ph-label-f" textAnchor="middle">
          {text}
        </text>
      </g>
    );
  };

  const kind = (x: number, name: string, masse: number, farbe: string, spiegel: boolean) => (
    <g transform={`translate(${x} 0)`}>
      <rect x="-34" y="168" width="68" height="10" rx="5" className="ph-brett" />
      <circle cx="-22" cy="184" r="7" className="ph-rad" />
      <circle cx="22" cy="184" r="7" className="ph-rad" />
      <g transform={`translate(0 168) scale(${(spiegel ? -1 : 1) * (masse > MA ? 1.25 : 1)} ${masse > MA ? 1.25 : 1}) translate(0 -168)`}>
        <rect x="-13" y="98" width="26" height="70" rx="12" style={{ fill: farbe }} />
        <circle cx="0" cy="84" r="14" className="ph-kopf" />
        <line x1="8" y1="122" x2="34" y2="126" className="ph-arm" />
      </g>
      <text x="0" y="214" className="ph-label" textAnchor="middle">
        {name} · {masse} kg
      </text>
    </g>
  );

  return (
    <div className="ph-labor">
      {mission !== "kraft" && mission !== "wort" && (
        <div className="ph-umschalter" role="group" aria-label="Masse von B">
          <button type="button" aria-pressed={mB === 40} disabled={laeuft || mission === "schwer"} onClick={() => setMB(40)} data-testid="roll-b40">
            B wiegt 40 kg
          </button>
          <button type="button" aria-pressed={mB === 80} disabled={laeuft} onClick={() => setMB(80)} data-testid="roll-b80">
            B wiegt 80 kg
          </button>
        </div>
      )}
      <svg viewBox="0 0 640 224" className="ph-svg" role="img" aria-label="Zwei Kinder auf Rollbrettern mit einem Seil">
        <rect x="0" y="0" width="640" height="224" className="ph-himmel" />
        <rect x="0" y="190" width="640" height="34" className="ph-boden" />
        <path d={`M${bild.a + 34} 126 Q${(bild.a + bild.b) / 2} ${bild.zieht ? 126 : 146} ${bild.b - 34} 126`} className="ph-seil" />
        {kind(bild.a, "A", MA, "var(--ph-blau)", false)}
        {kind(bild.b, "B", mB, "var(--ph-rosa)", true)}
        {(bild.zieht || mission === "kraft") && (
          <>
            {pfeil(bild.a + 40, 1, `Kraft auf A: ${mission === "kraft" ? "?" : `${F} N`}`, 60)}
            {pfeil(bild.b - 40, -1, `Kraft auf B: ${F} N`, 40)}
          </>
        )}
        {bild.zieht && mission !== "kraft" && (
          <text x="10" y="20" className="ph-label">
            {wer} zieht am Seil
          </text>
        )}
      </svg>
      {mission === "wer" && (
        <Vorhersage
          optionen={["nur B", "nur A", "beide"]}
          richtig="beide"
          onGewaehlt={(ok) => {
            if (!ok) daneben();
            setVorhergesagt(true);
          }}
          testid="roll-vorhersage"
        />
      )}
      {mission === "schwer" && (
        <Vorhersage
          optionen={["A rollt schneller", "B rollt schneller", "beide gleich schnell"]}
          richtig="A rollt schneller"
          onGewaehlt={(ok) => {
            if (!ok) daneben();
            setVorhergesagt(true);
          }}
          testid="roll-vorhersage"
        />
      )}
      {(mission === "wer" || mission === "schwer") && vorhergesagt && (
        <div className="ph-steuer">
          <Knopf onClick={() => ziehen("A")} gesperrt={laeuft} testid="roll-a">
            A zieht!
          </Knopf>
          <Knopf onClick={() => ziehen("B")} gesperrt={laeuft} zweit testid="roll-b">
            B zieht
          </Knopf>
        </div>
      )}
      {fertigText && <Hinweis art="gut">{fertigText}</Hinweis>}
      {mission === "kraft" && (
        <ZahlFrage
          key="kraft"
          richtig={F}
          einheit="N"
          tipp="Kraft und Gegenkraft sind gleich groß."
          loesung="A zieht mit 50 N an B, also zieht B (über das Seil) mit 50 N an A, nur in die andere Richtung."
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="roll-zahl"
        />
      )}
      {mission === "wort" && <WortFrage key="wort" erlaubt={["Wechselwirkungsprinzip", "Wechselwirkungsgesetz"]} anfang="Wec" onRichtig={geschafft} onFalsch={daneben} testid="roll-wort" />}
    </div>
  );
}
