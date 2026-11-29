"use client";

import { Check, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { wortStimmt, zahlStimmt, zahlText } from "@/lib/physik";
import { klang } from "../klang";
import { vibriere } from "../SpielTeile";

/**
 * Teile für die Stationen im Physik-Labor (components/lernen/physik/PhysikLabor.tsx): die Uhr der Experimente, Regler,
 * Antwortkacheln, Zahl und Wort selbst schreiben. Eine falsche Antwort meldet `onFalsch` (der Auftrag zählt dann nicht
 * mehr als „beim ersten Versuch“), die richtige `onRichtig`.
 */

/** Was jede Station bekommt: der aktuelle Auftrag, geschafft, daneben, Zufall für die Zahlen. */
export type StationProps = {
  mission: string;
  geschafft: () => void;
  daneben: () => void;
  rng: () => number;
};

/** Ruft `schritt(dt)` in jedem Bild auf (dt in Sekunden, höchstens 0,05), solange `an`. */
export function useTakt(an: boolean, schritt: (dt: number) => void) {
  const ref = useRef(schritt);
  ref.current = schritt;
  useEffect(() => {
    if (!an) return;
    let id = 0;
    let vorher = performance.now();
    const los = (jetzt: number) => {
      const dt = Math.min(0.05, (jetzt - vorher) / 1000);
      vorher = jetzt;
      ref.current(dt);
      id = requestAnimationFrame(los);
    };
    id = requestAnimationFrame(los);
    return () => cancelAnimationFrame(id);
  }, [an]);
}

/** Ein Regler mit Namen, Wert und Einheit. */
export function Regler({
  name,
  wert,
  min,
  max,
  schritt,
  einheit,
  onWert,
  gesperrt,
  testid,
}: {
  name: string;
  wert: number;
  min: number;
  max: number;
  schritt: number;
  einheit: string;
  onWert: (x: number) => void;
  gesperrt?: boolean;
  testid?: string;
}) {
  return (
    <label className="ph-regler" data-gesperrt={gesperrt ? "" : undefined}>
      <span className="ph-regler-kopf">
        <span>{name}</span>
        <b className="tabular-nums" data-testid={testid ? `${testid}-wert` : undefined}>
          {zahlText(wert)} {einheit}
        </b>
      </span>
      <input type="range" min={min} max={max} step={schritt} value={wert} disabled={gesperrt} onChange={(e) => onWert(Number(e.target.value))} data-testid={testid} />
    </label>
  );
}

/** Ein Knopf im Experiment. */
export function Knopf({ children, onClick, gesperrt, zweit, testid }: { children: ReactNode; onClick: () => void; gesperrt?: boolean; zweit?: boolean; testid?: string }) {
  return (
    <button type="button" className="ph-knopf" data-zweit={zweit ? "" : undefined} disabled={gesperrt} onClick={onClick} data-testid={testid}>
      {children}
    </button>
  );
}

/** Ein kurzer Satz unter dem Experiment: was gerade passiert ist. */
export function Hinweis({ art = "info", children, testid }: { art?: "info" | "gut" | "falsch"; children: ReactNode; testid?: string }) {
  return (
    <p className="ph-hinweis" data-art={art} role={art === "falsch" ? "alert" : "status"} data-testid={testid}>
      {art === "gut" ? <Check size={18} aria-hidden /> : art === "falsch" ? <RotateCcw size={18} aria-hidden /> : null}
      <span>{children}</span>
    </p>
  );
}

const falschTon = () => {
  klang.falsch();
  vibriere(60);
};

/**
 * Antwortkacheln. Eine falsche Kachel wird rot und bleibt gesperrt (`tipp` dazu), die richtige grün. `nurAnsagen`: für
 * Vorhersagen, die erst danach im Experiment geprüft werden: jede Wahl gilt, `onWahl(richtig?)`.
 */
export function Wahl({
  optionen,
  richtig,
  onRichtig,
  onFalsch,
  tipp,
  testid = "ph-wahl",
}: {
  optionen: string[];
  richtig: string;
  onRichtig: () => void;
  onFalsch: () => void;
  tipp?: (falsch: string) => string | undefined;
  testid?: string;
}) {
  const [weg, setWeg] = useState<string[]>([]);
  const [gut, setGut] = useState(false);
  const letzter = weg[weg.length - 1];
  return (
    <div>
      <div className="ph-wahl" role="group" data-testid={testid}>
        {optionen.map((o) => (
          <button
            key={o}
            type="button"
            className="ph-kachel"
            data-falsch={weg.includes(o) ? "" : undefined}
            data-richtig={gut && o === richtig ? "" : undefined}
            disabled={gut || weg.includes(o)}
            onClick={() => {
              if (o === richtig) {
                setGut(true);
                klang.richtig();
                onRichtig();
              } else {
                setWeg((w) => [...w, o]);
                falschTon();
                onFalsch();
              }
            }}
          >
            {o}
          </button>
        ))}
      </div>
      {!gut && letzter && <Hinweis art="falsch">{tipp?.(letzter) ?? "Noch nicht. Schau dir das Experiment noch einmal an."}</Hinweis>}
    </div>
  );
}

/** Vorhersage: zuerst tippen, was passieren wird; dann zeigt das Experiment, ob es stimmt. */
export function Vorhersage({ optionen, richtig, onGewaehlt, testid = "ph-vorhersage" }: { optionen: string[]; richtig: string; onGewaehlt: (richtig: boolean) => void; testid?: string }) {
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  return (
    <div>
      <p className="ph-klein">Deine Vorhersage:</p>
      <div className="ph-wahl" role="group" data-testid={testid}>
        {optionen.map((o) => (
          <button
            key={o}
            type="button"
            className="ph-kachel"
            data-gewaehlt={gewaehlt === o ? "" : undefined}
            data-richtig={gewaehlt && o === richtig ? "" : undefined}
            data-falsch={gewaehlt === o && o !== richtig ? "" : undefined}
            disabled={!!gewaehlt}
            onClick={() => {
              setGewaehlt(o);
              if (o === richtig) klang.richtig();
              else falschTon();
              onGewaehlt(o === richtig);
            }}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Eine Zahl selbst schreiben. Nach dem ersten Fehler kommt `tipp`, nach dem zweiten der Rechenweg (`loesung`) und
 * „Verstanden“.
 */
export function ZahlFrage({
  richtig,
  genau = 0.011,
  einheit,
  tipp,
  loesung,
  onRichtig,
  onFalsch,
  testid = "ph-zahl",
}: {
  richtig: number;
  genau?: number;
  einheit: string;
  tipp: string;
  loesung: string;
  onRichtig: () => void;
  onFalsch: () => void;
  testid?: string;
}) {
  const [eingabe, setEingabe] = useState("");
  const [fehler, setFehler] = useState(0);
  const [gut, setGut] = useState(false);
  const pruefen = (e: FormEvent) => {
    e.preventDefault();
    if (gut || !eingabe.trim()) return;
    if (zahlStimmt(eingabe, richtig, genau)) {
      setGut(true);
      klang.richtig();
      onRichtig();
    } else {
      setFehler((f) => f + 1);
      falschTon();
      onFalsch();
    }
  };
  return (
    <form onSubmit={pruefen} className="ph-schreib" data-testid={testid}>
      <div className="ph-schreib-zeile">
        <input
          className="ph-feld tabular-nums"
          inputMode="decimal"
          autoComplete="off"
          value={eingabe}
          disabled={gut}
          onChange={(e) => setEingabe(e.target.value)}
          aria-label={`Antwort in ${einheit}`}
          data-gut={gut ? "" : undefined}
          data-testid={`${testid}-feld`}
        />
        <span className="ph-einheit">{einheit}</span>
        {!gut && (
          <button type="submit" className="ph-knopf" disabled={!eingabe.trim()} data-testid={`${testid}-pruefen`}>
            Prüfen
          </button>
        )}
      </div>
      {!gut && fehler === 1 && <Hinweis art="falsch">{tipp}</Hinweis>}
      {!gut && fehler >= 2 && (
        <div className="ph-loesung" data-testid={`${testid}-loesung`}>
          <p>
            <b>So geht es:</b> {loesung}
          </p>
          <button
            type="button"
            className="ph-knopf"
            onClick={() => {
              setGut(true);
              setEingabe(zahlText(richtig));
              onRichtig();
            }}
          >
            Verstanden
          </button>
        </div>
      )}
    </form>
  );
}

/** Ein Wort selbst schreiben (Fachwort). „Fast“ (ein Buchstabe daneben) zählt, die richtige Schreibweise steht dann da. */
export function WortFrage({ erlaubt, anfang, onRichtig, onFalsch, testid = "ph-wort" }: { erlaubt: string[]; anfang?: string; onRichtig: () => void; onFalsch: () => void; testid?: string }) {
  const [eingabe, setEingabe] = useState("");
  const [fehler, setFehler] = useState(0);
  const [stand, setStand] = useState<"offen" | "gut" | "fast">("offen");
  const pruefen = (e: FormEvent) => {
    e.preventDefault();
    if (stand !== "offen" || !eingabe.trim()) return;
    const r = wortStimmt(eingabe, erlaubt);
    if (r === "falsch") {
      setFehler((f) => f + 1);
      falschTon();
      onFalsch();
      return;
    }
    setStand(r === "richtig" ? "gut" : "fast");
    klang.richtig();
    onRichtig();
  };
  return (
    <form onSubmit={pruefen} className="ph-schreib" data-testid={testid}>
      <div className="ph-schreib-zeile">
        <input
          className="ph-feld"
          autoComplete="off"
          autoCapitalize="sentences"
          spellCheck={false}
          placeholder={anfang ? `${anfang} …` : "Schreib das Wort"}
          value={eingabe}
          disabled={stand !== "offen"}
          onChange={(e) => setEingabe(e.target.value)}
          aria-label="Fachwort"
          data-gut={stand !== "offen" ? "" : undefined}
          data-testid={`${testid}-feld`}
        />
        {stand === "offen" && (
          <button type="submit" className="ph-knopf" disabled={!eingabe.trim()} data-testid={`${testid}-pruefen`}>
            Prüfen
          </button>
        )}
      </div>
      {stand === "fast" && <Hinweis art="gut">Fast! So schreibt man es: {erlaubt[0]}</Hinweis>}
      {stand === "offen" && fehler === 1 && <Hinweis art="falsch">Noch nicht. Es beginnt mit „{erlaubt[0].slice(0, 3)}“.</Hinweis>}
      {stand === "offen" && fehler >= 2 && (
        <div className="ph-loesung">
          <p>
            <b>Das Wort heißt:</b> {erlaubt[0]}. Schreib es einmal ab.
          </p>
        </div>
      )}
    </form>
  );
}

/** Ein Kreuz oder Haken als kleines Zeichen. */
export const Zeichen = ({ ok }: { ok: boolean }) => (ok ? <Check size={16} aria-hidden /> : <X size={16} aria-hidden />);
