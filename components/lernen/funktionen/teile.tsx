"use client";

import { Check, Minus, Plus, RotateCcw } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { klemme, rechnung, termText, wert, zahl, type Bild, type Gerade, type Stand } from "@/lib/funktionen";
import { klang } from "../klang";
import { vibriere } from "../SpielTeile";

/**
 * Teile für „Funktionen verstehen“ (components/lernen/funktionen/Funktionen.tsx): Mathe im Text setzen, die Zeile mit
 * dem Term, die Rechenmaschine, die Wertetabelle, die Knöpfe für k und d, die Antwortkacheln.
 * k ist überall orange, d grün, die Stelle x violett (wie in der Figur, Ebene.tsx).
 */

/** Ein Stück Mathe: Buchstaben schräg (k orange, d grün), Zahlen und Zeichen gerade. */
export function Formel({ t }: { t: string }) {
  const teile = t.match(/[A-Za-zΔ]|[^A-Za-zΔ]+/g) ?? [];
  return (
    <span className="fv-formel">
      {teile.map((s, i) =>
        /^[A-Za-z]$/.test(s) ? (
          <i key={i} data-g={s === "k" || s === "d" ? s : undefined}>
            {s}
          </i>
        ) : (
          <Fragment key={i}>{s}</Fragment>
        ),
      )}
    </span>
  );
}

/** Text mit Mathe zwischen Dollarzeichen: „Stell $k = 0,5$ ein.“ */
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

/** Die Zeile über der Figur. */
export function TermLeiste({ bild, stand }: { bild: Bild; stand: Stand }) {
  if (bild.term === "aus") return null;
  if (bild.term === "fest") {
    const g = bild.festTerm ?? stand;
    return (
      <p className="fv-term" data-testid="fv-term">
        <Formel t={termText(g.k, g.d)} />
      </p>
    );
  }
  if (bild.term === "dreieck" || bild.term === "dreieck-offen") {
    const dx = Math.abs(stand.b - stand.a);
    const dy = stand.k * dx;
    return (
      <p className="fv-term fv-term-klein" data-testid="fv-term">
        <Formel t="k = Δy : Δx = " />
        <Ziffer n={zahl(dy)} />
        <Formel t=" : " />
        <Ziffer n={zahl(dx)} />
        <Formel t=" = " />
        {bild.term === "dreieck" ? (
          <b className="fv-chip" data-g="k">
            <Ziffer n={zahl(stand.k)} />
          </b>
        ) : (
          <b className="fv-chip fv-chip-offen" data-g="k">
            ?
          </b>
        )}
      </p>
    );
  }
  return (
    <p className="fv-term" data-art={bild.term} data-testid="fv-term" aria-label={termText(stand.k, stand.d)}>
      <Formel t="y = " />
      <b className="fv-chip" data-g="k" data-testid="fv-term-k">
        <Ziffer n={zahl(stand.k)} />
      </b>
      <Formel t=" · x " />
      <span className="fv-zeichen">{stand.d < 0 ? "−" : "+"}</span>{" "}
      <b className="fv-chip" data-g="d" data-testid="fv-term-d">
        <Ziffer n={zahl(Math.abs(stand.d))} />
      </b>
    </p>
  );
}

/** x hinein, · k, + d, y heraus: die Rechnung für die Stelle x. */
export function Maschine({ g, x }: { g: Gerade; x: number }) {
  const mitte = g.k * x;
  return (
    <div className="fv-maschine" aria-label={`y = ${rechnung(g.k, g.d, x)}`} data-testid="fv-maschine">
      <span className="fv-masch-wert" data-g="x">
        <i>x</i> = <Ziffer n={zahl(x)} />
      </span>
      <span className="fv-masch-tat">· {zahl(g.k)}</span>
      <span className="fv-masch-wert">
        <Ziffer n={zahl(mitte)} />
      </span>
      <span className="fv-masch-tat">
        {g.d < 0 ? "−" : "+"} {zahl(Math.abs(g.d))}
      </span>
      <span className="fv-masch-wert" data-g="y">
        <i>y</i> = <Ziffer n={zahl(mitte + g.d)} />
      </span>
    </div>
  );
}

/** Die Wertetabelle, quer: oben x, unten y. */
export function Tabelle({ bild, stand, spur }: { bild: Bild; stand: Stand; spur: number[] }) {
  if (bild.tabelle === "aus") return null;
  const g = bild.tabelle === "fest" ? (bild.tabelleVon ?? stand) : stand;
  const xs = bild.tabelleX;
  const da = (x: number) => bild.tabelle !== "spur" || spur.includes(x);
  return (
    <div className="fv-tabelle" role="table" aria-label="Wertetabelle" data-testid="fv-tabelle" style={{ ["--n" as string]: xs.length }}>
      <div role="row" className="fv-tab-zeile">
        <span role="rowheader" className="fv-tab-kopf">
          <i>x</i>
        </span>
        {xs.map((x) => (
          <span key={x} role="cell" className="fv-tab-x" data-jetzt={bild.xPunkt && x === stand.x ? "" : undefined}>
            {zahl(x)}
          </span>
        ))}
      </div>
      <div role="row" className="fv-tab-zeile">
        <span role="rowheader" className="fv-tab-kopf">
          <i>y</i>
        </span>
        {xs.map((x, i) => (
          <span key={x} role="cell" className="fv-tab-y" data-jetzt={bild.xPunkt && x === stand.x ? "" : undefined} data-d={bild.dMarke && x === 0 ? "" : undefined} data-leer={da(x) ? undefined : ""}>
            {da(x) ? <Ziffer n={zahl(wert(g, x))} /> : "·"}
            {bild.tabelleSchritte && i > 0 && (
              <em className="fv-tab-schritt" aria-hidden>
                {g.k >= 0 ? "+" : "−"}
                {zahl(Math.abs(g.k * (x - xs[i - 1])))}
              </em>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Weniger und mehr für k oder d. */
export function Regler({ g, stand, bild, onWert }: { g: "k" | "d"; stand: Stand; bild: Bild; onWert: (w: number) => void }) {
  const grenzen = bild.grenzen[g];
  const schritt = bild.raster[g];
  const w = stand[g];
  const name = bild.achsen ? (g === "k" ? `je ${bild.achsen.x}` : "am Start") : g === "k" ? "Steigung" : "Abschnitt";
  const geh = (richtung: number) => {
    const neu = klemme(w + richtung * schritt, grenzen);
    if (neu === w) return;
    klang.raste(neu / schritt);
    onWert(neu);
  };
  return (
    <div className="fv-regler" data-g={g} role="group" aria-label={g === "k" ? "Steigung k" : "Abschnitt d"}>
      <button type="button" className="fv-regler-knopf" onClick={() => geh(-1)} disabled={w <= grenzen[0]} aria-label={`${g} kleiner`} data-testid={`fv-${g}-minus`}>
        <Minus size={20} strokeWidth={2.6} aria-hidden />
      </button>
      <span className="fv-regler-mitte">
        <span className="fv-regler-name">
          <i>{g}</i> {name}
        </span>
        <b className="tabular-nums" data-testid={`fv-${g}-wert`}>
          <Ziffer n={zahl(w)} />
        </b>
      </span>
      <button type="button" className="fv-regler-knopf" onClick={() => geh(1)} disabled={w >= grenzen[1]} aria-label={`${g} größer`} data-testid={`fv-${g}-plus`}>
        <Plus size={20} strokeWidth={2.6} aria-hidden />
      </button>
    </div>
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
      <div className="fv-wahl" role="group" aria-label="Antworten" data-kurz={kurz ? "" : undefined} data-testid="fv-wahl">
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
        <Hinweis art="tipp" testid="fv-tipp">
          <Mathe text={tipps?.[letzter] ?? tipp} />
        </Hinweis>
      )}
    </div>
  );
}
