"use client";

import { Check, Delete, RotateCcw } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { eingabeStimmt, eingabeTipp, leseZahl, masse, zahl, type Aufgabe, type Bild, type Schritt, type Stand, type Teil } from "@/lib/geometrie";
import { klang } from "../klang";
import { vibriere } from "../SpielTeile";

/**
 * Teile für „Geometrie verstehen“ (components/lernen/geometrie/Geometrie.tsx): Mathe im Text setzen (mit Wurzel), die
 * Zeile mit der Formel über der Figur, das Heft mit dem Rechenweg, der Ziffernblock, die Antwortkacheln.
 * Farben wie in der Figur (Dreieck.tsx): a und p blau, b und q orange, h grün.
 */

const FARBIG = new Set(["a", "b", "h", "p", "q"]);

/** Setzt ein Stück Mathe: Kleinbuchstaben schräg und in ihrer Farbe, „√(…)“ als Wurzel mit Strich. */
function setze(t: string, schluessel = ""): ReactNode[] {
  const aus: ReactNode[] = [];
  let text = "";
  const leere = () => {
    if (text) aus.push(text);
    text = "";
  };
  for (let i = 0; i < t.length; i++) {
    if (t.startsWith("√(", i)) {
      let tiefe = 0;
      let j = i + 1;
      for (; j < t.length; j++) {
        if (t[j] === "(") tiefe++;
        else if (t[j] === ")" && --tiefe === 0) break;
      }
      leere();
      aus.push(
        <span className="gv-wurzel" key={`${schluessel}w${i}`}>
          <span className="gv-wurzel-zeichen">√</span>
          <span className="gv-wurzel-inhalt">{setze(t.slice(i + 2, j), `${schluessel}w${i}`)}</span>
        </span>,
      );
      i = j;
      continue;
    }
    // die Lücke einer Formel (Kapitel „Formeln ergänzen“): leer „▢“ oder gefüllt „⟦…⟧“
    if (t[i] === "▢") {
      leere();
      aus.push(<span className="gv-luecke" key={`${schluessel}l${i}`} aria-label="Lücke" />);
      continue;
    }
    if (t[i] === "⟦") {
      const j = t.indexOf("⟧", i);
      if (j > i) {
        leere();
        aus.push(
          <span className="gv-luecke" data-voll="" key={`${schluessel}l${i}`}>
            {setze(t.slice(i + 1, j), `${schluessel}l${i}`)}
          </span>,
        );
        i = j;
        continue;
      }
    }
    const z = t[i];
    if (/[a-z]/.test(z)) {
      leere();
      aus.push(
        <i key={`${schluessel}${i}`} data-g={FARBIG.has(z) ? z : undefined}>
          {z}
        </i>,
      );
    } else text += z;
  }
  leere();
  return aus;
}

export function Formel({ t }: { t: string }) {
  return <span className="fv-formel gv-formel">{setze(t)}</span>;
}

/** Text mit Mathe zwischen Dollarzeichen: „Schieb H, bis $q = 4$ ist.“ */
export function Mathe({ text }: { text: string }) {
  return <>{text.split("$").map((s, i) => (i % 2 ? <Formel key={i} t={s} /> : <Fragment key={i}>{s}</Fragment>))}</>;
}

/** Eine Zahl, die beim Ändern kurz von unten nachrückt. */
function Ziffer({ n }: { n: string }) {
  return (
    <span className="fv-ziffer-halter">
      <span className="fv-ziffer" key={n}>
        {n}
      </span>
    </span>
  );
}

const glatt = (x: number) => Math.round(x * 1e6) / 1e6;

/** Die Zeile über der Figur: die Formel, dahinter dieselbe Rechnung mit den Zahlen von jetzt. */
export function Leiste({ bild, stand }: { bild: Bild; stand: Stand }) {
  if (bild.leiste === "aus") return null;
  const m = masse(stand);
  const chip = (g: Teil, n: number, voll = false) => (
    <b className="fv-chip gv-chip" data-g={g} data-voll={voll ? "" : undefined}>
      <Ziffer n={zahl(glatt(n))} />
    </b>
  );
  const mal = <span className="fv-zeichen"> · </span>;
  const gleich = <span className="fv-zeichen"> = </span>;
  const plus = <span className="fv-zeichen"> + </span>;
  const inhalt = (() => {
    switch (bild.leiste) {
      case "summe":
        return (
          <>
            <Formel t="p + q = " />
            {chip("p", m.p)}
            {plus}
            {chip("q", m.q)}
            {gleich}
            {chip("c", m.c)}
          </>
        );
      case "hoehe":
        return (
          <>
            <Formel t="h² = p · q = " />
            {chip("p", m.p)}
            {mal}
            {chip("q", m.q)}
            {gleich}
            {chip("h", m.p * m.q, true)}
          </>
        );
      case "kathete-a":
        return (
          <>
            <Formel t="a² = c · p = " />
            {chip("c", m.c)}
            {mal}
            {chip("p", m.p)}
            {gleich}
            {chip("a", m.c * m.p, true)}
          </>
        );
      case "kathete-b":
        return (
          <>
            <Formel t="b² = c · q = " />
            {chip("c", m.c)}
            {mal}
            {chip("q", m.q)}
            {gleich}
            {chip("b", m.c * m.q, true)}
          </>
        );
      default:
        return (
          <>
            <Formel t="a² + b² = " />
            {chip("a", m.c * m.p, true)}
            {plus}
            {chip("b", m.c * m.q, true)}
            {gleich}
            {chip("c", m.c * m.c)}
            <Formel t=" = c²" />
          </>
        );
    }
  })();
  return (
    <p className="fv-term fv-term-klein gv-leiste" data-testid="gv-leiste">
      {inhalt}
    </p>
  );
}

/** Der Rechenweg wie im Heft: was gegeben und gesucht ist, darunter Zeile für Zeile, was schon gerechnet wurde. */
export function Heft({ aufgabe, zeilen }: { aufgabe: Aufgabe; zeilen: string[] }) {
  return (
    <section className="gv-heft" aria-label={`Heft: ${aufgabe.titel}`} data-testid="gv-heft">
      <h2>{aufgabe.titel}</h2>
      <p className="gv-heft-kopf">
        <span>Gegeben</span>
        <b>
          <Mathe text={aufgabe.gegeben} />
        </b>
      </p>
      <p className="gv-heft-kopf">
        <span>Gesucht</span>
        <b>
          <Mathe text={aufgabe.gesucht} />
        </b>
      </p>
      {(aufgabe.fremd?.length || zeilen.length > 0) && (
        <div className="gv-heft-zeilen">
          {aufgabe.fremd?.map((z) => (
            <p key={z} data-fremd="">
              <Mathe text={z} />
            </p>
          ))}
          {zeilen.map((z, i) => (
            <p key={`${i}${z}`} data-text={z.includes("$") ? undefined : ""}>
              <Mathe text={z} />
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

/** Ein Satz unter der Frage: der Tipp nach einer falschen Antwort, die Erklärung nach der richtigen. */
export function Hinweis({ art, children, testid }: { art: "tipp" | "gut"; children: ReactNode; testid?: string }) {
  return (
    <p className="fv-hinweis" data-art={art} role={art === "gut" ? "status" : "alert"} data-testid={testid}>
      <span className="fv-hinweis-icon" aria-hidden>
        {art === "gut" ? <Check size={16} strokeWidth={3} /> : <RotateCcw size={15} strokeWidth={2.6} />}
      </span>
      <span>{children}</span>
    </p>
  );
}

/** Antwortkacheln. Eine falsche wird blass und bleibt gesperrt, dazu kommt ihr Tipp; die richtige wird grün. */
export function Wahl({ optionen, richtig, tipp, tipps, onRichtig, onFalsch }: { optionen: string[]; richtig: string; tipp: string; tipps?: Record<string, string>; onRichtig: () => void; onFalsch: () => void }) {
  const [weg, setWeg] = useState<string[]>([]);
  const [gut, setGut] = useState(false);
  const letzter = weg[weg.length - 1];
  const kurz = optionen.every((o) => o.replaceAll("$", "").length <= 9);
  return (
    <div className="fv-wahl-block">
      <div className="fv-wahl" role="group" aria-label="Antworten" data-kurz={kurz ? "" : undefined} data-testid="gv-wahl">
        {/* nach der richtigen Antwort bleibt nur sie stehen: Platz für die Erklärung */}
        {optionen
          .filter((o) => !gut || o === richtig)
          .map((o) => (
            <button
              key={o}
              type="button"
              className="fv-kachel"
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
                  klang.nochNicht();
                  vibriere(40);
                  onFalsch();
                }
              }}
            >
              <Mathe text={o} />
            </button>
          ))}
      </div>
      {!gut && letzter && (
        <Hinweis art="tipp" testid="gv-tipp">
          <Mathe text={tipps?.[letzter] ?? tipp} />
        </Hinweis>
      )}
    </div>
  );
}

const TASTEN = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", ","];

/**
 * Ein Ergebnis eintippen: die Rechnung, ein Kästchen, darunter ein eigener Ziffernblock (am Tablet schiebt sich so
 * keine Bildschirmtastatur über die Figur). Mit einer echten Tastatur geht es auch. Nach zwei falschen Versuchen kann
 * man sich die Lösung zeigen lassen.
 */
export function Eingabe({ schritt, onRichtig, onFalsch }: { schritt: Extract<Schritt, { art: "eingabe" }>; onRichtig: () => void; onFalsch: () => void }) {
  const [text, setText] = useState("");
  const [tipp, setTipp] = useState<string | null>(null);
  const [versuche, setVersuche] = useState(0);
  const [wackelt, setWackelt] = useState(false);
  const jetzt = useRef({ text, pruefen: () => {} });

  const tippe = (z: string) => {
    setWackelt(false);
    setText((t) => {
      if (z === "weg") return t.slice(0, -1);
      if (z === ",") return t.includes(",") || !t ? t : `${t},`;
      return t.replace(",", "").length >= 6 ? t : t === "0" ? z : t + z;
    });
  };

  const pruefen = () => {
    const wert = leseZahl(jetzt.current.text);
    if (wert !== null && eingabeStimmt(wert, schritt.loesung)) {
      klang.richtig();
      onRichtig();
      return;
    }
    klang.nochNicht();
    vibriere(40);
    setTipp(eingabeTipp(schritt, wert));
    setVersuche((v) => v + 1);
    setWackelt(true);
    onFalsch();
  };
  jetzt.current = { text, pruefen };

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^\d$/.test(e.key)) tippe(e.key);
      else if (e.key === "," || e.key === ".") tippe(",");
      else if (e.key === "Backspace") tippe("weg");
      else if (e.key === "Enter" && jetzt.current.text) jetzt.current.pruefen();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, []);

  return (
    <div className="gv-eingabe" data-testid="gv-eingabe">
      <p className="gv-eingabe-zeile">
        <Mathe text={schritt.vor} />
        <span className="gv-feld" data-leer={text ? undefined : ""} data-wackelt={wackelt ? "" : undefined} aria-label={text ? `Deine Eingabe: ${text}` : "Noch nichts eingetippt"} aria-live="polite" data-testid="gv-feld">
          {text}
          <i aria-hidden />
        </span>
        {schritt.einheit && <span className="gv-einheit">{schritt.einheit}</span>}
      </p>
      {tipp && (
        <Hinweis art="tipp" testid="gv-tipp">
          <Mathe text={tipp} />
        </Hinweis>
      )}
      <div className="gv-tasten" role="group" aria-label="Ziffern">
        {TASTEN.map((z) => (
          <button key={z} type="button" className="gv-taste" onClick={() => tippe(z)} data-testid={`gv-taste-${z === "," ? "komma" : z}`}>
            {z}
          </button>
        ))}
        <button type="button" className="gv-taste" onClick={() => tippe("weg")} aria-label="Letzte Ziffer löschen" data-testid="gv-taste-weg">
          <Delete size={20} aria-hidden />
        </button>
      </div>
      <div className="fv-knopf-reihe">
        <button type="button" className="fv-knopf" onClick={pruefen} disabled={!text} data-testid="gv-pruefen">
          Prüfen
        </button>
        {versuche >= 2 && (
          <button
            type="button"
            className="fv-knopf"
            data-zweit
            onClick={() => {
              setText(zahl(schritt.loesung));
              onRichtig();
            }}
            data-testid="gv-loesung"
          >
            Lösung zeigen
          </button>
        )}
      </div>
    </div>
  );
}
