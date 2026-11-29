"use client";

import { Play, RotateCcw } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { kmhZuMs, msZuKmh, radMs, tachoKmh, tempoZiel, zahlText } from "@/lib/physik";
import { Hinweis, Knopf, Regler, useTakt, ZahlFrage, type StationProps } from "./teile";

/**
 * Station 3 „Wie schnell?“: v = s : t. Zuerst ein Rennen gegen die Uhr: Geschwindigkeit so einstellen, dass das Auto
 * genau zur verlangten Zeit im Ziel ist. Dann m/s und km/h: am Tacho ablesen, umrechnen, und danach fährt das Auto eine
 * Sekunde lang, damit man sieht, wie viele Meter das sind.
 */

export function Tempo({ mission, geschafft, daneben, rng }: StationProps) {
  const [ziel] = useState(() => tempoZiel(rng));
  const [kmh] = useState(() => tachoKmh(rng));
  const [rad] = useState(() => radMs(rng));

  if (mission === "ziel") return <Rennen ziel={ziel} geschafft={geschafft} daneben={daneben} />;

  const tachoWert = mission === "tacho" ? kmh : null;
  return (
    <div className="ph-labor">
      {mission === "motorrad" || mission === "motorrad-kmh" ? (
        <div className="ph-karte-text">
          <p>
            <b>Aus deinem Heft:</b> Ein Motorrad fährt in 300 s 2500 m.
          </p>
          <p className="ph-formel">
            v = <Bruch o="s" u="t" /> = <Bruch o="2500 m" u="300 s" /> {mission === "motorrad-kmh" && <>≈ 8,33 m/s</>}
          </p>
        </div>
      ) : mission === "tacho" ? (
        <Tacho kmh={tachoWert ?? 0} />
      ) : null}
      <Umrechner />
      {mission === "motorrad" && (
        <ZahlFrage
          key="motorrad"
          richtig={2500 / 300}
          genau={0.04}
          einheit="m/s"
          tipp="Teile den Weg durch die Zeit: 2500 : 300."
          loesung="v = 2500 m : 300 s ≈ 8,33 m/s. Das Motorrad fährt in jeder Sekunde etwa 8,33 m."
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="tempo-zahl"
        />
      )}
      {mission === "motorrad-kmh" && (
        <ZahlFrage
          key="motorrad-kmh"
          richtig={30}
          genau={0.05}
          einheit="km/h"
          tipp="m/s · 3,6 = km/h. Und nicht vorher runden: rechne 2500 : 300 · 3,6 in einem Schritt."
          loesung="2500 : 300 · 3,6 = 30 km/h. Anders gedacht: 2500 m in 300 s (5 Minuten) sind 12-mal so viel in einer Stunde: 30 000 m = 30 km."
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="tempo-zahl"
        />
      )}
      {mission === "tacho" && (
        <Mit1Sekunde ms={kmhZuMs(kmh)}>
          {(fertig) => (
            <ZahlFrage
              key="tacho"
              richtig={kmhZuMs(kmh)}
              einheit="m/s"
              tipp="km/h in m/s: durch 3,6 teilen."
              loesung={`${kmh} : 3,6 = ${zahlText(kmhZuMs(kmh))} m/s.`}
              onRichtig={() => {
                fertig();
                geschafft();
              }}
              onFalsch={daneben}
              testid="tempo-zahl"
            />
          )}
        </Mit1Sekunde>
      )}
      {mission === "rad" && (
        <>
          <p className="ph-frage">Die Radfahrerin fährt {rad} m in jeder Sekunde, also {rad} m/s. Wie viele km/h zeigt ihr Tacho?</p>
          <Mit1Sekunde ms={rad} sofort>
            {() => (
              <ZahlFrage
                key="rad"
                richtig={msZuKmh(rad)}
                einheit="km/h"
                tipp="m/s in km/h: mal 3,6."
                loesung={`${rad} · 3,6 = ${zahlText(msZuKmh(rad))} km/h.`}
                onRichtig={geschafft}
                onFalsch={daneben}
                testid="tempo-zahl"
              />
            )}
          </Mit1Sekunde>
        </>
      )}
    </div>
  );
}

function Bruch({ o, u }: { o: string; u: string }) {
  return (
    <span className="ph-bruch">
      <span>{o}</span>
      <span>{u}</span>
    </span>
  );
}

/** Rennen gegen die Uhr: Strecke s, Zielzeit t, Regler für v. */
function Rennen({ ziel, geschafft, daneben }: { ziel: { s: number; t: number; v: number }; geschafft: () => void; daneben: () => void }) {
  const [v, setV] = useState(5);
  const [laeuft, setLaeuft] = useState(false);
  const [uhr, setUhr] = useState(0);
  const [weg, setWeg] = useState(0);
  const [meldung, setMeldung] = useState<{ art: "gut" | "falsch"; text: string } | null>(null);
  const [gut, setGut] = useState(false);
  const lauf = useRef({ t: 0, s: 0, v: 5 });
  // lange Fahrten doppelt so schnell abspielen
  const raffer = ziel.t > 10 ? 2 : 1;

  useTakt(laeuft, (dt) => {
    const l = lauf.current;
    const schritt = dt * raffer;
    let tn = l.t + schritt;
    let sn = l.s + l.v * schritt;
    if (sn >= ziel.s) {
      tn = l.t + (ziel.s - l.s) / l.v;
      sn = ziel.s;
      setLaeuft(false);
      const ok = Math.abs(tn - ziel.t) < 0.02;
      if (ok) {
        setGut(true);
        setMeldung({ art: "gut", text: `Genau ${zahlText(tn)} s! ${ziel.s} m : ${ziel.t} s = ${zahlText(ziel.v)} m/s.` });
        geschafft();
      } else {
        daneben();
        setMeldung({ art: "falsch", text: `Im Ziel nach ${zahlText(tn)} s: ${tn < ziel.t ? "zu früh, also zu schnell" : "zu spät, also zu langsam"}. Rechne: v = s : t = ${ziel.s} m : ${ziel.t} s.` });
      }
    } else if (tn > ziel.t * 3 + 5) {
      setLaeuft(false);
      daneben();
      setMeldung({ art: "falsch", text: `Viel zu langsam. Rechne: v = s : t = ${ziel.s} m : ${ziel.t} s.` });
    }
    l.t = tn;
    l.s = sn;
    setUhr(tn);
    setWeg(sn);
  });

  const los = () => {
    if (v <= 0) return;
    lauf.current = { t: 0, s: 0, v };
    setUhr(0);
    setWeg(0);
    setMeldung(null);
    setLaeuft(true);
  };
  const px = (m: number) => 30 + (m / ziel.s) * 560;
  return (
    <div className="ph-labor">
      <svg viewBox="0 0 640 150" className="ph-svg" role="img" aria-label={`Strecke ${ziel.s} m, Ziel in ${ziel.t} s`}>
        <rect x="0" y="0" width="640" height="150" className="ph-himmel" />
        <rect x="0" y="96" width="640" height="54" className="ph-strasse" />
        <line x1={px(0)} y1="90" x2={px(0)} y2="150" className="ph-start" />
        <g transform={`translate(${px(ziel.s)} 0)`}>
          <rect x="-4" y="40" width="8" height="110" className="ph-ziel" />
          <text x="10" y="34" className="ph-label" textAnchor="end">
            Ziel: {ziel.s} m
          </text>
        </g>
        <g transform={`translate(${px(weg)} 0)`}>
          <path d="M-30 92 L-30 78 Q-26 70 -16 70 L-8 60 Q-4 56 2 56 L14 56 Q20 56 24 62 L30 70 Q34 72 34 80 L34 92 Z" className="ph-auto" />
          <circle cx="-17" cy="94" r="7" className="ph-rad" />
          <circle cx="21" cy="94" r="7" className="ph-rad" />
        </g>
        <g transform="translate(16 14)">
          <rect x="0" y="0" width="150" height="34" rx="10" className="ph-uhr" />
          <text x="75" y="23" className="ph-uhr-text tabular-nums" textAnchor="middle">
            {zahlText(uhr, 2)} s
          </text>
        </g>
        <text x="180" y="38" className="ph-label">
          Ziel in genau {ziel.t} s
        </text>
      </svg>
      {raffer > 1 && <p className="ph-klein">Die Fahrt wird doppelt so schnell abgespielt, die Uhr zählt richtig.</p>}
      <div className="ph-steuer">
        <Regler name="Geschwindigkeit v" wert={v} min={0.5} max={20} schritt={0.5} einheit="m/s" onWert={setV} gesperrt={laeuft || gut} testid="tempo-v" />
        <Knopf onClick={los} gesperrt={laeuft || gut} testid="tempo-los">
          {uhr > 0 ? <RotateCcw size={18} aria-hidden /> : <Play size={18} aria-hidden />}
          {uhr > 0 ? "Noch einmal" : "Los"}
        </Knopf>
      </div>
      {meldung && <Hinweis art={meldung.art}>{meldung.text}</Hinweis>}
    </div>
  );
}

/** Ein Tacho in km/h (0 bis 120). */
function Tacho({ kmh }: { kmh: number }) {
  const winkel = (k: number) => Math.PI * (1 - Math.min(k, 120) / 120);
  const pkt = (k: number, r: number) => [100 + r * Math.cos(winkel(k)), 104 - r * Math.sin(winkel(k))];
  const [nx, ny] = pkt(kmh, 70);
  return (
    <svg viewBox="0 0 200 124" className="ph-tacho" role="img" aria-label={`Tacho: ${zahlText(kmh)} km/h`} data-testid="tempo-tacho">
      <path d="M14 104 A86 86 0 0 1 186 104" className="ph-tacho-bogen" />
      {Array.from({ length: 13 }, (_, i) => {
        const k = i * 10;
        const [x1, y1] = pkt(k, 84);
        const [x2, y2] = pkt(k, i % 2 ? 78 : 72);
        const [tx, ty] = pkt(k, 60);
        return (
          <g key={k}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} className="ph-tacho-strich" />
            {i % 2 === 0 && (
              <text x={tx} y={ty + 4} className="ph-mini" textAnchor="middle">
                {k}
              </text>
            )}
          </g>
        );
      })}
      <line x1="100" y1="104" x2={nx} y2={ny} className="ph-tacho-nadel" />
      <circle cx="100" cy="104" r="6" className="ph-tacho-mitte" />
      <text x="100" y="122" className="ph-tacho-wert tabular-nums" textAnchor="middle">
        {zahlText(kmh)} km/h
      </text>
    </svg>
  );
}

/** km/h und m/s wie im Heft: „: 3,6“ und „· 3,6“. */
function Umrechner() {
  return (
    <div className="ph-umrechner" aria-label="km/h durch 3,6 gibt m/s, m/s mal 3,6 gibt km/h">
      <b>km/h</b>
      <span className="ph-umrechner-pfeile">
        <span>: 3,6 →</span>
        <span>← · 3,6</span>
      </span>
      <b>m/s</b>
      <small>denn 36 km/h = 36 000 m in 3600 s = 10 m in 1 s</small>
    </div>
  );
}

/** Nach der richtigen Antwort fährt ein Auto eine Sekunde: so weit kommt es (Maßband bis 30 m). */
function Mit1Sekunde({ ms, sofort, children }: { ms: number; sofort?: boolean; children: (fertig: () => void) => ReactNode }) {
  const [an, setAn] = useState(false);
  const [t, setT] = useState(0);
  const [gezeigt, setGezeigt] = useState(false);
  useTakt(an, (dt) => {
    setT((alt) => {
      const n = Math.min(1, alt + dt / 1.5);
      if (n >= 1) setAn(false);
      return n;
    });
  });
  const zeigen = () => {
    setT(0);
    setAn(true);
    setGezeigt(true);
  };
  const px = (m: number) => 20 + (m / 30) * 600;
  return (
    <>
      {(gezeigt || sofort) && (
        <svg viewBox="0 0 640 80" className="ph-svg" role="img" aria-label={`In einer Sekunde ${zahlText(ms)} Meter`}>
          <rect x="0" y="0" width="640" height="80" className="ph-himmel" />
          {Array.from({ length: 31 }, (_, i) => (
            <g key={i}>
              <line x1={px(i)} y1="50" x2={px(i)} y2={i % 5 ? 56 : 62} className="ph-strich" />
              {i % 5 === 0 && (
                <text x={px(i)} y="74" className="ph-mini" textAnchor="middle">
                  {i} m
                </text>
              )}
            </g>
          ))}
          <rect x={px(0)} y="34" width={Math.max(0, px(ms * t) - px(0))} height="12" rx="6" className="ph-band" />
          <text x="12" y="22" className="ph-label tabular-nums">
            {gezeigt ? `${zahlText(t, 1)} s · ${zahlText(ms * t, 1)} m` : "So weit kommt man in 1 Sekunde:"}
          </text>
        </svg>
      )}
      {sofort && !gezeigt && (
        <Knopf onClick={zeigen} zweit testid="tempo-1s">
          1 Sekunde fahren
        </Knopf>
      )}
      {children(zeigen)}
    </>
  );
}
