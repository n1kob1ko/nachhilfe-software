"use client";

import { Hand } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { schlittenZiel, zahlText, zusatzV } from "@/lib/physik";
import { Hinweis, Knopf, Regler, useTakt, Wahl, ZahlFrage, type StationProps } from "./teile";

/**
 * Station 5 „Schlitten schieben“: F · t = m · v auf dem Eis (keine Reibung). Kraft, Schiebezeit und Masse einstellen,
 * schieben: Während des Schiebens zeigt ein Kraftpfeil die Kraft, der Tacho steigt jede Sekunde um gleich viel
 * (Beschleunigung). Danach gleitet der Schlitten gleich schnell weiter (Beharrung). Jede Fahrt steht im Messprotokoll.
 */

type Fahrt = { f: number; t: number; m: number; v: number };
const PX_M = 34;

export function Schlitten({ mission, geschafft, daneben, rng }: StationProps) {
  const [ziel] = useState(() => schlittenZiel(rng));
  const [f, setF] = useState(30);
  const [t, setT] = useState(2);
  const [m, setM] = useState(40);
  const [laeuft, setLaeuft] = useState(false);
  const [schiebt, setSchiebt] = useState(false);
  const [uhr, setUhr] = useState(0);
  const [v, setV] = useState(0);
  const [x, setX] = useState(0);
  const [protokoll, setProtokoll] = useState<Fahrt[]>([]);
  const [jeSekunde, setJeSekunde] = useState<number[]>([]);
  const [meldung, setMeldung] = useState<{ art: "gut" | "falsch" | "info"; text: string } | null>(null);
  const [bereit, setBereit] = useState(false);
  const lauf = useRef({ uhr: 0, v: 0, x: 0, f: 30, t: 2, m: 40, gleiten: 0 });
  const fertig = useRef(new Set<string>());

  // beim Ziel-Auftrag sind Masse und Zeit fest
  useEffect(() => {
    setMeldung(null);
    if (mission === "ziel") {
      setM(ziel.m);
      setT(ziel.t);
    }
  }, [mission, ziel]);

  useTakt(laeuft, (dt) => {
    const l = lauf.current;
    l.uhr += dt;
    if (l.uhr <= l.t) {
      l.v = (l.f / l.m) * l.uhr;
    } else {
      if (schiebt) setSchiebt(false);
      l.v = zusatzV(l.f, l.t, l.m);
      l.gleiten += dt;
    }
    l.x += l.v * dt;
    setUhr(l.uhr);
    setV(l.v);
    setX(l.x);
    if (l.gleiten >= 1.6) {
      setLaeuft(false);
      fahrtFertig({ f: l.f, t: l.t, m: l.m, v: zusatzV(l.f, l.t, l.m) });
    }
  });

  const schieben = () => {
    if (laeuft) return;
    lauf.current = { uhr: 0, v: 0, x: 0, f, t, m, gleiten: 0 };
    setJeSekunde(Array.from({ length: t + 1 }, (_, i) => zusatzV(f, i, m)));
    setMeldung(null);
    setSchiebt(true);
    setLaeuft(true);
  };

  const fahrtFertig = (neu: Fahrt) => {
    const vorher = protokoll[protokoll.length - 1];
    setProtokoll((p) => [...p, neu]);
    if (fertig.current.has(mission)) return;
    const gleich = (a: Fahrt, b: Fahrt, nicht: keyof Fahrt) => (["f", "t", "m"] as const).every((k) => k === nicht || a[k] === b[k]);
    const ok = (text: string) => {
      fertig.current.add(mission);
      setMeldung({ art: "gut", text });
      geschafft();
    };
    const nein = (text: string) => {
      daneben();
      setMeldung({ art: "falsch", text });
    };
    if (mission === "kraft" || mission === "zeit" || mission === "masse") {
      const k = mission === "kraft" ? "f" : mission === "zeit" ? "t" : "m";
      if (!vorher) {
        setMeldung({ art: "info", text: `Gemessen: ${zahlText(neu.v)} m/s. Jetzt ${mission === "kraft" ? "nur die Kraft verdoppeln" : mission === "zeit" ? "nur die Zeit verdoppeln" : "nur die Masse verdoppeln"} und noch einmal schieben.` });
        return;
      }
      if (gleich(neu, vorher, k) && neu[k] === 2 * vorher[k]) {
        const was = mission === "masse" ? "halb so schnell" : "doppelt so schnell";
        ok(`Vorher ${zahlText(vorher.v)} m/s, jetzt ${zahlText(neu.v)} m/s: ${was}.`);
      } else if (gleich(neu, vorher, k) && neu[k] === vorher[k]) {
        setMeldung({ art: "info", text: `Gleich wie vorher: ${zahlText(neu.v)} m/s. Jetzt ${mission === "kraft" ? "die Kraft" : mission === "zeit" ? "die Zeit" : "die Masse"} verdoppeln.` });
      } else {
        const name = mission === "kraft" ? "die Kraft" : mission === "zeit" ? "die Schiebezeit" : "die Masse";
        nein(`Ändere nur ${name}, und zwar genau aufs Doppelte (vorher ${zahlText(vorher[k])} ${k === "f" ? "N" : k === "t" ? "s" : "kg"}). Alles andere bleibt gleich.`);
      }
    } else if (mission === "ziel") {
      if (Math.abs(neu.v - ziel.v) < 1e-9) ok(`${neu.f} N · ${neu.t} s = ${neu.m} kg · ${zahlText(neu.v)} m/s. Genau!`);
      else nein(`Das waren ${zahlText(neu.v)} m/s, ${neu.v < ziel.v ? "zu langsam" : "zu schnell"}. Rechne: F = m · v : t = ${ziel.m} kg · ${zahlText(ziel.v)} m/s : ${ziel.t} s.`);
    } else if (mission === "beschleunigung") {
      if (neu.f === 60 && neu.m === 30 && neu.t === 3) {
        setBereit(true);
        setMeldung({ art: "info", text: "Schau in die Liste: Geschwindigkeit nach jeder Sekunde Schieben." });
      } else setMeldung({ art: "falsch", text: "Stell genau 60 N, 30 kg und 3 s ein." });
    }
  };

  const kisten = Math.round(m / 20);
  const letzte = protokoll[protokoll.length - 1];
  const verschiebung = -((x * PX_M) % 80);
  return (
    <div className="ph-labor">
      <svg viewBox="0 0 640 190" className="ph-svg" role="img" aria-label={`Schlitten auf dem Eis, ${zahlText(v)} Meter pro Sekunde`}>
        <rect x="0" y="0" width="640" height="190" className="ph-halle" />
        <rect x="0" y="120" width="640" height="70" className="ph-eis" />
        {/* Markierungen auf dem Eis ziehen vorbei: so sieht man das Tempo */}
        {Array.from({ length: 10 }, (_, i) => (
          <line key={i} x1={verschiebung + i * 80} y1="150" x2={verschiebung + i * 80 + 30} y2="150" className="ph-eis-strich" />
        ))}
        <g transform="translate(300 0)">
          {/* Schieber, solange geschoben wird */}
          {(schiebt || !laeuft) && (
            <g transform="translate(-74 0)" opacity={schiebt ? 1 : 0.45}>
              <rect x="-10" y="70" width="20" height="50" rx="9" style={{ fill: "var(--ph-blau)" }} />
              <circle cx="0" cy="58" r="11" className="ph-kopf" />
              <line x1="8" y1="84" x2="30" y2="92" className="ph-arm" />
            </g>
          )}
          <rect x="-46" y="100" width="120" height="16" rx="5" className="ph-schlitten" />
          <path d="M-52 122 L80 122 Q92 122 92 110" className="ph-kufe" />
          {Array.from({ length: kisten }, (_, i) => (
            <rect key={i} x={-40 + (i % 3) * 36} y={66 - Math.floor(i / 3) * 32} width="32" height="32" rx="4" className="ph-kiste" />
          ))}
          <text x="14" y={kisten > 3 ? 26 : 58} className="ph-label" textAnchor="middle">
            {m} kg
          </text>
          {schiebt && (
            <g>
              <line x1="-46" y1="108" x2={-46 + f * 1.1} y2="108" className="ph-fpfeil" />
              <path d={`M${-46 + f * 1.1} 100 L${-46 + f * 1.1 + 12} 108 L${-46 + f * 1.1} 116 Z`} className="ph-fpfeil-spitze" />
              <text x={-46 + f * 0.55} y="96" className="ph-label ph-label-f" textAnchor="middle">
                F = {f} N
              </text>
            </g>
          )}
        </g>
        <g transform="translate(16 14)">
          <rect x="0" y="0" width="210" height="34" rx="10" className="ph-uhr" />
          <text x="105" y="23" className="ph-uhr-text tabular-nums" textAnchor="middle">
            {zahlText(v)} m/s · {zahlText(Math.min(uhr, 99), 1)} s
          </text>
        </g>
        {laeuft && !schiebt && (
          <text x="624" y="34" className="ph-label" textAnchor="end">
            keine Kraft mehr: gleitet gleich schnell weiter
          </text>
        )}
      </svg>
      <div className="ph-steuer ph-steuer-drei">
        <Regler name="Kraft F" wert={f} min={10} max={120} schritt={10} einheit="N" onWert={setF} gesperrt={laeuft} testid="schlitten-f" />
        <Regler name="Schiebezeit t" wert={t} min={1} max={6} schritt={1} einheit="s" onWert={setT} gesperrt={laeuft || mission === "ziel"} testid="schlitten-t" />
        <Regler name="Masse m" wert={m} min={20} max={120} schritt={10} einheit="kg" onWert={setM} gesperrt={laeuft || mission === "ziel"} testid="schlitten-m" />
      </div>
      <div className="ph-steuer">
        <Knopf onClick={schieben} gesperrt={laeuft} testid="schlitten-los">
          <Hand size={18} aria-hidden /> Schieben
        </Knopf>
        {mission === "ziel" && (
          <span className="ph-ziel-text">
            Ziel: <b>{zahlText(ziel.v)} m/s</b> mit {ziel.m} kg, {ziel.t} s schieben
          </span>
        )}
      </div>
      {letzte && (
        <p className="ph-formel ph-formel-klein tabular-nums" data-testid="schlitten-formel">
          F · t = m · v → {letzte.f} N · {letzte.t} s = {letzte.m} kg · v → v = {zahlText(letzte.v)} m/s
        </p>
      )}
      {meldung && <Hinweis art={meldung.art}>{meldung.text}</Hinweis>}
      <div className="ph-zwei">
        {protokoll.length > 0 && (
          <table className="ph-tabelle" data-testid="schlitten-protokoll">
            <caption>Messprotokoll</caption>
            <thead>
              <tr>
                <th>F</th>
                <th>t</th>
                <th>m</th>
                <th>v danach</th>
              </tr>
            </thead>
            <tbody>
              {protokoll.slice(-5).map((p, i) => (
                <tr key={i}>
                  <td className="tabular-nums">{p.f} N</td>
                  <td className="tabular-nums">{p.t} s</td>
                  <td className="tabular-nums">{p.m} kg</td>
                  <td className="tabular-nums">{zahlText(p.v)} m/s</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {jeSekunde.length > 1 && (mission === "beschleunigung" || mission === "gleichung") && (
          <table className="ph-tabelle" data-testid="schlitten-je-sekunde">
            <caption>Beim Schieben</caption>
            <thead>
              <tr>
                <th>nach</th>
                <th>v</th>
              </tr>
            </thead>
            <tbody>
              {jeSekunde.map((w, i) => (
                <tr key={i} data-noch={uhr < i ? "" : undefined}>
                  <td className="tabular-nums">{i} s</td>
                  <td className="tabular-nums">{uhr + 0.02 >= i || !laeuft ? `${zahlText(w)} m/s` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {mission === "beschleunigung" && bereit && (
        <ZahlFrage
          key="beschleunigung"
          richtig={2}
          einheit="m/s pro Sekunde"
          tipp="Schau in die Liste „Beim Schieben“: Um wie viel steigt v von einer Sekunde zur nächsten?"
          loesung="0 → 2 → 4 → 6 m/s: jede Sekunde 2 m/s mehr. Das ist die Beschleunigung: 60 N : 30 kg = 2 m/s pro Sekunde."
          onRichtig={geschafft}
          onFalsch={daneben}
          testid="schlitten-zahl"
        />
      )}
      {mission === "gleichung" && (
        <Wahl key="gleichung" optionen={["s", "v", "t"]} richtig="v" tipp={() => "Rechts steht Masse mal … die Zusatzgeschwindigkeit."} onRichtig={geschafft} onFalsch={daneben} testid="schlitten-wahl" />
      )}
    </div>
  );
}
