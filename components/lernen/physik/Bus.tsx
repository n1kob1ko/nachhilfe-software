"use client";

import { useEffect, useRef, useState } from "react";
import { Hinweis, Knopf, useTakt, Vorhersage, Wahl, WortFrage, type StationProps } from "./teile";

/**
 * Station 6 „Im Bus“: Beharrungsprinzip. Im Bus liegt ein Ball (rollt fast ohne Reibung), ein Fahrgast steht. Zuerst
 * vorhersagen, dann bremsen oder anfahren: Der Ball behält seine Bewegung, bis er an die Wand stößt; der Fahrgast kippt.
 * Danach ein Puck: auf dem Eis gleitet er immer weiter, auf dem Teppich bremst ihn die Reibung.
 */

const V = 160; // px pro Sekunde, wenn der Bus fährt
const INNEN = { hinten: 70, vorne: 420 };

export function BusStation({ mission, geschafft, daneben }: StationProps) {
  if (mission === "bremsen" || mission === "anfahren") return <Bus key={mission} mission={mission} geschafft={geschafft} daneben={daneben} />;
  return <Puck mission={mission} geschafft={geschafft} daneben={daneben} />;
}

function Bus({ mission, geschafft, daneben }: { mission: "bremsen" | "anfahren"; geschafft: () => void; daneben: () => void }) {
  const start = mission === "bremsen" ? V : 0;
  const [vorhergesagt, setVorhergesagt] = useState(false);
  const [aktion, setAktion] = useState<"warten" | "laeuft" | "fertig">("warten");
  const [bild, setBild] = useState({ weg: 0, ball: 240, kipp: 0 });
  const s = useRef({ vb: start, ziel: start, weg: 0, ball: 240, vBall: start, kipp: 0, zeit: 0, a: 0 });

  useEffect(() => {
    s.current = { vb: start, ziel: start, weg: 0, ball: 240, vBall: start, kipp: 0, zeit: 0, a: 0 };
  }, [start]);

  useTakt(true, (dt) => {
    const z = s.current;
    const vorher = z.vb;
    // Bus bremst oder fährt an: in etwa 0,7 Sekunden
    const rampe = 240 * dt;
    if (z.vb < z.ziel) z.vb = Math.min(z.ziel, z.vb + rampe);
    else if (z.vb > z.ziel) z.vb = Math.max(z.ziel, z.vb - rampe);
    z.a = (z.vb - vorher) / Math.max(dt, 1e-3);
    z.weg += z.vb * dt;
    // der Ball behält seine Geschwindigkeit (gegenüber der Straße), bis er an eine Wand stößt
    // ein wenig Rollreibung, damit der Ball irgendwann ruhig liegt
    z.vBall += (z.vb - z.vBall) * Math.min(1, dt * 0.6);
    z.ball += (z.vBall - z.vb) * dt;
    if (z.ball > INNEN.vorne - 14) {
      z.ball = INNEN.vorne - 14;
      z.vBall = z.vb + Math.min(0, (z.vBall - z.vb) * -0.3);
    } else if (z.ball < INNEN.hinten + 14) {
      z.ball = INNEN.hinten + 14;
      z.vBall = z.vb + Math.max(0, (z.vBall - z.vb) * -0.3);
    }
    // der Fahrgast kippt gegen die Beschleunigung und richtet sich wieder auf
    const sollKipp = Math.max(-24, Math.min(24, (-z.a / 240) * 22));
    z.kipp += (sollKipp - z.kipp) * Math.min(1, dt * (Math.abs(sollKipp) > Math.abs(z.kipp) ? 14 : 3));
    if (aktion === "laeuft") {
      z.zeit += dt;
      if (z.zeit > 2.2) {
        setAktion("fertig");
        geschafft();
      }
    }
    setBild({ weg: z.weg, ball: z.ball, kipp: z.kipp });
  });

  const los = () => {
    s.current.ziel = mission === "bremsen" ? 0 : V;
    s.current.zeit = 0;
    setAktion("laeuft");
  };
  const versatz = -(bild.weg % 120);
  const faehrt = s.current.vb > 1;
  return (
    <div className="ph-labor">
      <svg viewBox="0 0 640 230" className="ph-svg" role="img" aria-label={faehrt ? "Der Bus fährt" : "Der Bus steht"}>
        <rect x="0" y="0" width="640" height="230" className="ph-himmel" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <g key={i} transform={`translate(${((versatz + i * 120) % 840) + 0} 0)`}>
            <rect x="-3" y="120" width="6" height="40" className="ph-stamm" />
            <circle cx="0" cy="110" r="18" className="ph-baum" />
          </g>
        ))}
        <rect x="0" y="196" width="640" height="34" className="ph-strasse" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x={((versatz * 1 + i * 120) % 840) + 20} y="211" width="50" height="4" className="ph-strassenstrich" />
        ))}
        <g transform="translate(70 0)">
          <rect x="0" y="60" width="500" height="132" rx="18" className="ph-bus" />
          <rect x={INNEN.hinten - 40} y="76" width={INNEN.vorne - INNEN.hinten + 70} height="104" rx="8" className="ph-bus-innen" />
          <rect x="440" y="78" width="46" height="52" rx="8" className="ph-fenster" />
          <circle cx="90" cy="196" r="17" className="ph-rad" />
          <circle cx="410" cy="196" r="17" className="ph-rad" />
          <text x="470" y="160" className="ph-label" textAnchor="middle">
            vorne
          </text>
          <text x="30" y="160" className="ph-label" textAnchor="middle">
            hinten
          </text>
          {/* Fahrgast: Füße bleiben, Körper kippt */}
          <g transform={`translate(200 180) rotate(${bild.kipp})`}>
            <rect x="-11" y="-62" width="22" height="62" rx="10" style={{ fill: "var(--ph-blau)" }} />
            <circle cx="0" cy="-74" r="12" className="ph-kopf" />
          </g>
          <circle cx={bild.ball} cy="168" r="12" className="ph-ball" />
        </g>
        <text x="12" y="24" className="ph-label">
          {faehrt ? (aktion === "laeuft" && mission === "bremsen" ? "Der Bus bremst …" : "Der Bus fährt") : aktion === "laeuft" ? "Der Bus steht" : "Der Bus steht"}
        </text>
      </svg>
      <Vorhersage
        optionen={["rollt nach vorne", "rollt nach hinten", "bleibt liegen"]}
        richtig={mission === "bremsen" ? "rollt nach vorne" : "rollt nach hinten"}
        onGewaehlt={(ok) => {
          if (!ok) daneben();
          setVorhergesagt(true);
        }}
        testid="bus-vorhersage"
      />
      {vorhergesagt && aktion === "warten" && (
        <div className="ph-steuer">
          <Knopf onClick={los} testid="bus-los">
            {mission === "bremsen" ? "Jetzt bremsen!" : "Jetzt losfahren!"}
          </Knopf>
        </div>
      )}
      {aktion === "fertig" && (
        <Hinweis art="gut">
          {mission === "bremsen" ? "Der Bus wurde langsamer, der Ball nicht: Er rollte weiter nach vorne. Auch der Fahrgast kippte nach vorne." : "Der Bus fuhr los, der Ball wollte in Ruhe bleiben: Im Bus rollte er nach hinten. Der Fahrgast kippte nach hinten."}
        </Hinweis>
      )}
    </div>
  );
}

function Puck({ mission, geschafft, daneben }: { mission: string; geschafft: () => void; daneben: () => void }) {
  const [boden, setBoden] = useState<"eis" | "teppich">("eis");
  const [x, setX] = useState(60);
  const [laeuft, setLaeuft] = useState(false);
  const [probiert, setProbiert] = useState<Set<string>>(new Set());
  const z = useRef({ x: 60, v: 0 });
  const fertig = useRef(false);

  useTakt(laeuft, (dt) => {
    const p = z.current;
    if (boden === "teppich") p.v = Math.max(0, p.v - 420 * dt);
    p.x += p.v * dt;
    if (p.x > 660) p.x = -20;
    setX(p.x);
    if (p.v <= 0) {
      setLaeuft(false);
      const neu = new Set(probiert).add("teppich");
      setProbiert(neu);
      pruefen(neu);
    }
  });

  const pruefen = (neu: Set<string>) => {
    if (mission === "eis" && !fertig.current && neu.has("eis") && neu.has("teppich")) {
      fertig.current = true;
      geschafft();
    }
  };

  const anstossen = () => {
    z.current = { x: 60, v: 330 };
    setX(60);
    setLaeuft(true);
    if (boden === "eis") {
      const neu = new Set(probiert).add("eis");
      setProbiert(neu);
      // auf dem Eis bleibt er nie stehen: nach einer Runde zählt es
      setTimeout(() => pruefen(neu), 2500);
    }
  };

  return (
    <div className="ph-labor">
      <div className="ph-umschalter" role="group" aria-label="Boden">
        <button
          type="button"
          aria-pressed={boden === "eis"}
          onClick={() => {
            setBoden("eis");
            setLaeuft(false);
          }}
          data-testid="puck-eis"
        >
          Eis
        </button>
        <button
          type="button"
          aria-pressed={boden === "teppich"}
          onClick={() => {
            setBoden("teppich");
            setLaeuft(false);
          }}
          data-testid="puck-teppich"
        >
          Teppich
        </button>
      </div>
      <svg viewBox="0 0 640 140" className="ph-svg" role="img" aria-label={boden === "eis" ? "Puck auf dem Eis" : "Puck auf dem Teppich"}>
        <rect x="0" y="0" width="640" height="140" className={boden === "eis" ? "ph-eis" : "ph-teppich"} />
        <ellipse cx={x} cy="92" rx="22" ry="9" className="ph-puck" />
        <rect x={x - 22} y="80" width="44" height="12" className="ph-puck" />
        <ellipse cx={x} cy="80" rx="22" ry="9" className="ph-puck-oben" />
        {boden === "teppich" && laeuft && (
          <g>
            <line x1={x - 26} y1="104" x2={x - 66} y2="104" className="ph-rpfeil" />
            <path d={`M${x - 66} 98 L${x - 78} 104 L${x - 66} 110 Z`} className="ph-rpfeil-spitze" />
            <text x={x - 50} y="126" className="ph-label" textAnchor="middle">
              Reibung
            </text>
          </g>
        )}
        <text x="12" y="24" className="ph-label">
          {boden === "eis" ? "Eis: fast keine Reibung" : "Teppich: viel Reibung"}
        </text>
      </svg>
      <div className="ph-steuer">
        <Knopf onClick={anstossen} gesperrt={laeuft && boden === "teppich"} testid="puck-los">
          Anstoßen
        </Knopf>
        <span className="ph-klein">
          Eis {probiert.has("eis") ? "✓" : "–"} · Teppich {probiert.has("teppich") ? "✓" : "–"}
        </span>
      </div>
      {mission === "warum" && (
        <Wahl
          key="warum"
          optionen={["Die Reibungskraft bremst ihn.", "Die Kraft vom Anstoßen ist aufgebraucht.", "Er wird von selbst langsamer."]}
          richtig="Die Reibungskraft bremst ihn."
          tipp={() => "Auf dem Eis gleitet er nach dem Anstoßen ohne Kraft weiter. Was ist auf dem Teppich anders?"}
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="puck-wahl"
        />
      )}
      {mission === "wort" && (
        <WortFrage key="wort" erlaubt={["Beharrungsprinzip", "Trägheitsprinzip", "Beharrungsgesetz", "Trägheitsgesetz"]} anfang="Beh" onRichtig={geschafft} onFalsch={daneben} testid="bus-wort" />
      )}
    </div>
  );
}
