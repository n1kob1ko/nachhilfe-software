"use client";

import { useEffect, useState } from "react";
import { dreieckAufgabe, zahlText } from "@/lib/physik";
import { Hinweis, ZahlFrage, type StationProps } from "./teile";

/**
 * Station 4 „Formeldreieck“: s oben, v und t unten. Tippen deckt eine Größe ab, die Formel dafür erscheint. Dann drei
 * Aufgaben mit glatten Zahlen: zuerst im Dreieck antippen, was gesucht ist, dann ausrechnen.
 */

type Groesse = "s" | "v" | "t";
const FORMEL: Record<Groesse, string> = { s: "s = v · t", v: "v = s : t", t: "t = s : v" };
const NAME: Record<Groesse, string> = { s: "den Weg s", v: "die Geschwindigkeit v", t: "die Zeit t" };
const GESUCHT: Record<string, Groesse> = { weg: "s", zeit: "t", tempo: "v" };

export function Dreieck({ mission, geschafft, daneben, rng }: StationProps) {
  const [aufgaben] = useState(() => ({ weg: dreieckAufgabe("weg", rng), zeit: dreieckAufgabe("zeit", rng), tempo: dreieckAufgabe("tempo", rng) }));
  const [gefunden, setGefunden] = useState<Set<Groesse>>(new Set());
  const [ab, setAb] = useState<Groesse | null>(null);
  const [falsch, setFalsch] = useState<Groesse | null>(null);
  const [richtigGetippt, setRichtigGetippt] = useState<string | null>(null);

  useEffect(() => {
    setAb(null);
    setFalsch(null);
  }, [mission]);

  const aufgabe = mission in GESUCHT ? aufgaben[mission as "weg" | "zeit" | "tempo"] : null;
  const gesucht = GESUCHT[mission];
  const formelDa = aufgabe && richtigGetippt === mission;

  const tippen = (g: Groesse) => {
    setAb(g);
    if (mission === "abdecken") {
      const neu = new Set(gefunden).add(g);
      setGefunden(neu);
      if (neu.size === 3 && gefunden.size === 2) geschafft();
      return;
    }
    if (!aufgabe || formelDa) return;
    if (g === gesucht) {
      setFalsch(null);
      setRichtigGetippt(mission);
    } else {
      setFalsch(g);
      daneben();
    }
  };

  return (
    <div className="ph-labor">
      {aufgabe && <p className="ph-frage">{aufgabe.text}</p>}
      <div className="ph-dreieck-rahmen">
        <svg viewBox="0 0 240 200" className="ph-dreieck" role="group" aria-label="Formeldreieck">
          <path d="M120 12 L228 188 L12 188 Z" className="ph-dreieck-flaeche" />
          <line x1="58" y1="112" x2="182" y2="112" className="ph-dreieck-linie" />
          <line x1="120" y1="112" x2="120" y2="188" className="ph-dreieck-linie" />
          {(
            [
              ["s", 120, 80],
              ["v", 80, 162],
              ["t", 160, 162],
            ] as const
          ).map(([g, x, y]) => (
            <g key={g} className="ph-dreieck-feld" data-ab={ab === g ? "" : undefined} role="button" tabIndex={0} aria-label={`${g} abdecken`} onClick={() => tippen(g)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && tippen(g)} data-testid={`dreieck-${g}`}>
              <circle cx={x} cy={y - 10} r="30" className="ph-dreieck-treffer" />
              <text x={x} y={y} textAnchor="middle" className="ph-dreieck-buchstabe">
                {g}
              </text>
              {ab === g && <rect x={x - 24} y={y - 34} width="48" height="44" rx="10" className="ph-dreieck-hand" />}
            </g>
          ))}
        </svg>
        <div className="ph-dreieck-formel" aria-live="polite" data-testid="dreieck-formel">
          {ab && (mission === "abdecken" || formelDa) ? (
            <>
              <span className="ph-klein">{NAME[ab]} abgedeckt:</span>
              <b>{FORMEL[ab]}</b>
            </>
          ) : (
            <span className="ph-klein">Tippe auf s, v oder t.</span>
          )}
          {mission === "abdecken" && (
            <ul className="ph-formeln">
              {(["v", "t", "s"] as Groesse[]).map((g) => (
                <li key={g} data-da={gefunden.has(g) ? "" : undefined}>
                  {gefunden.has(g) ? FORMEL[g] : "?"}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="ph-klein">Was oben steht, wird geteilt. Was unten nebeneinander steht, wird malgerechnet.</p>
      {aufgabe && falsch && !formelDa && <Hinweis art="falsch">Gesucht ist {NAME[gesucht]}. Tippe auf {gesucht}.</Hinweis>}
      {aufgabe && formelDa && (
        <>
          <Hinweis>
            {FORMEL[gesucht]}. Gegeben: {gesucht !== "v" && `v = ${aufgabe.v} m/s`}
            {gesucht === "s" && `, t = ${aufgabe.t} s`}
            {gesucht === "t" && `, s = ${zahlText(aufgabe.s, 0)} m`}
            {gesucht === "v" && `s = ${aufgabe.s} m, t = ${aufgabe.t} s`}
          </Hinweis>
          <ZahlFrage
            key={mission}
            richtig={aufgabe.richtig}
            einheit={aufgabe.einheit}
            tipp={`Setz ein: ${FORMEL[gesucht]}.`}
            loesung={
              gesucht === "s"
                ? `s = ${aufgabe.v} m/s · ${aufgabe.t} s = ${zahlText(aufgabe.s, 0)} m.`
                : gesucht === "t"
                  ? `t = ${zahlText(aufgabe.s, 0)} m : ${aufgabe.v} m/s = ${aufgabe.t} s.`
                  : `v = ${aufgabe.s} m : ${aufgabe.t} s = ${aufgabe.v} m/s.`
            }
            onRichtig={geschafft}
            onFalsch={daneben}
            testid="dreieck-zahl"
          />
        </>
      )}
    </div>
  );
}
