"use client";

import { Check, RotateCcw } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { alsText, findeTipp, gemeint, KAT_NAME, loesungText, paare, pruefe, type Kat, type Person, type Satz, type Schritt, type Strahl, type Teil } from "@/lib/reported";
import { klang } from "../klang";
import { vibriere } from "../SpielTeile";

/**
 * Teile für „Reported Speech“ (components/lernen/reported/Reported.tsx): die Bühne mit Sprechblase (direkte Rede)
 * und Bericht, der Zeitstrahl zum Ziehen und die Arten zu antworten. Jede Wortart hat überall dieselbe Farbe: Zeit
 * blau, Person orange, wann und wo grün, Gerüst violett (lib/reported.ts).
 */

type Feld<S> = { schritt: S; geschafft: boolean; onFertig: () => void; onFalsch: () => void; danach: ReactNode };
type Von<A extends Schritt["art"]> = Extract<Schritt, { art: A }>;

/** Ein Wort in seiner Farbe. `neu`: es ist gerade erst so geworden und rückt kurz nach. */
export function Wort({ t, roll, weg, an }: { t: Teil; roll?: boolean; weg?: boolean; an?: boolean }) {
  if (!t.k) return <>{t.t}</>;
  return (
    <span className="rs-wort" data-k={t.k} data-weg={weg ? "" : undefined} data-an={an ? "" : undefined}>
      <span key={roll ? t.t : undefined} className={roll ? "rs-roll" : undefined}>
        {t.t}
      </span>
    </span>
  );
}

/** Ein Satz aus Teilen; `je` darf ein Teil anders zeichnen (Lücke, Knopf). */
export function Zeile({ teile, je, roll, weg, eng }: { teile: Teil[]; je?: (t: Teil, i: number) => ReactNode | undefined; roll?: boolean; weg?: boolean; eng?: boolean }) {
  return (
    <>
      {teile.map((t, i) => (
        <Fragment key={i}>
          {i > 0 && !t.kleb ? " " : ""}
          {je?.(t, i) ?? (t.kleb && !t.k && i > 0 && (teile[i - 1].k || eng) ? <span className="rs-kleb">{t.t}</span> : <Wort t={t} roll={roll} weg={weg && t.k === "x"} />)}
        </Fragment>
      ))}
    </>
  );
}

/** Der runde Kopf: der Anfangsbuchstabe der Person oder „Du“. */
function Kopf({ wer, du, an, mehr }: { wer?: Person; du?: boolean; an?: boolean; mehr?: boolean }) {
  return (
    <span className="rs-kopf" data-du={du ? "" : undefined} data-an={an ? "" : undefined} aria-hidden>
      {du ? "Du" : wer?.name.charAt(0)}
      {mehr && <i>+</i>}
    </span>
  );
}

/** Die Sprechblase: was die Person wörtlich gesagt hat. */
export function Blase({ wer, an, mehr, children, hinweis }: { wer: Person; an?: boolean; mehr?: boolean; children: ReactNode; hinweis?: ReactNode }) {
  return (
    <div className="rs-reihe" data-testid="rs-direkt">
      <Kopf wer={wer} an={an} mehr={mehr} />
      <div className="rs-blase">
        <span className="rs-wer">{wer.name} sagt</span>
        <p className="rs-satz" lang="en">
          <span className="rs-zeichen" aria-hidden>
            “
          </span>
          {children}
          <span className="rs-zeichen" aria-hidden>
            ”
          </span>
        </p>
        {hinweis}
      </div>
    </div>
  );
}

/** Der Bericht: was du später darüber erzählst. */
export function Bericht({ an, offen, children, titel = "Du erzählst" }: { an?: boolean; offen?: boolean; children: ReactNode; titel?: string }) {
  return (
    <div className="rs-reihe rs-reihe-du" data-testid="rs-bericht">
      <div className="rs-blase rs-blase-du" data-offen={offen ? "" : undefined}>
        <span className="rs-wer">{titel}</span>
        <div className="rs-satz" lang="en">
          {children}
        </div>
      </div>
      <Kopf du an={an} />
    </div>
  );
}

/** Der fertige Bericht in Farbe: die Wörter setzen sich der Reihe nach. */
export function Fertig({ satz }: { satz: Satz }) {
  return (
    <span className="rs-fertig" data-testid="rs-loesung" aria-label={loesungText(satz)}>
      {satz.ein} <Zeile teile={satz.bericht} roll />
    </span>
  );
}

/** Welche Farben in diesem Satz vorkommen. */
export function Legende({ satz, nur }: { satz: Satz; nur?: Kat[] }) {
  const da = (["p", "z", "w", "b", "x"] as Kat[]).filter((k) => (!nur || nur.includes(k)) && [...satz.direkt, ...satz.bericht].some((t) => t.k === k));
  if (!da.length) return null;
  return (
    <ul className="rs-legende" aria-label="Farben">
      {da.map((k) => (
        <li key={k} data-k={k}>
          {KAT_NAME[k]}
        </li>
      ))}
    </ul>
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

// ---------- Ausprobieren: der Zeitstrahl ----------

/**
 * Der Zeitstrahl: oben, wann die Person spricht, unten der Punkt „Du erzählst es“ zum Ziehen. Steht er auf dem
 * Moment des Sprechens, heißt es „says … is“; jeder spätere Moment macht daraus „said … was“.
 */
function Zeitstrahl({ strahl, wer, wert, onWert }: { strahl: Strahl; wer: Person; wert: number; onWert: (w: number, ende: boolean) => void }) {
  const spur = useRef<HTMLDivElement | null>(null);
  const zieht = useRef(false);
  const n = strahl.stopps.length;
  const p = (i: number) => (i / (n - 1)) * 100;
  const spaeter = wert > strahl.sagt;
  const vonX = (x: number) => {
    const r = spur.current?.getBoundingClientRect();
    if (!r) return wert;
    return Math.min(n - 1, Math.max(strahl.sagt, Math.round(((x - r.left) / r.width) * (n - 1))));
  };
  const rand = (i: number) => (i === 0 ? "links" : i === n - 1 ? "rechts" : undefined);
  return (
    <div className="rs-strahl" data-testid="rs-strahl" data-spaeter={spaeter ? "" : undefined}>
      <div
        className="rs-strahl-spur ohne-druck"
        ref={spur}
        onPointerDown={(e) => {
          zieht.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          onWert(vonX(e.clientX), false);
        }}
        onPointerMove={(e) => zieht.current && onWert(vonX(e.clientX), false)}
        onPointerUp={(e) => {
          if (!zieht.current) return;
          zieht.current = false;
          onWert(vonX(e.clientX), true);
        }}
        onPointerCancel={() => (zieht.current = false)}
      >
        {strahl.marke && (
          <span className="rs-marke" style={{ left: `${p(strahl.marke.bei)}%` }} data-rand={rand(strahl.marke.bei)}>
            <Wort t={{ t: spaeter ? strahl.marke.nachher : strahl.marke.vorher, k: strahl.marke.k }} roll />
          </span>
        )}
        <span className="rs-sagt" style={{ left: `${p(strahl.sagt)}%` }} data-rand={rand(strahl.sagt)}>
          {wer.name} sagt es
        </span>
        <span className="rs-linie" aria-hidden />
        <span className="rs-linie rs-linie-weg" style={{ left: `${p(strahl.sagt)}%`, width: `${p(wert) - p(strahl.sagt)}%` }} aria-hidden />
        {strahl.stopps.map((s, i) => (
          <span key={s} className="rs-stopp" style={{ left: `${p(i)}%` }} data-sagt={i === strahl.sagt ? "" : undefined} data-marke={i === strahl.marke?.bei ? "" : undefined} data-vor={i < strahl.sagt ? "" : undefined}>
            <i aria-hidden />
            <em>{s}</em>
          </span>
        ))}
        <button
          type="button"
          className="rs-griff"
          style={{ left: `${p(wert)}%` }}
          role="slider"
          aria-label="Wann du es erzählst"
          aria-valuemin={strahl.sagt}
          aria-valuemax={n - 1}
          aria-valuenow={wert}
          aria-valuetext={strahl.stopps[wert]}
          data-testid="rs-griff"
          data-neu={spaeter ? undefined : ""}
          onKeyDown={(e) => {
            const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : e.key === "End" ? n : e.key === "Home" ? -n : 0;
            if (!d) return;
            e.preventDefault();
            onWert(Math.min(n - 1, Math.max(strahl.sagt, wert + d)), true);
          }}
        >
          Du
        </button>
        <span className="rs-griff-text" style={{ left: `${p(wert)}%`, transform: `translateX(-${p(wert)}%)` }} aria-hidden>
          Du erzählst es
        </span>
      </div>
    </div>
  );
}

export function ZeitFeld({ schritt, geschafft, onFertig, danach }: Feld<Von<"zeit">>) {
  const { satz, strahl, jetzt } = schritt;
  const [wert, setWert] = useState(strahl.sagt);
  const spaeter = wert > strahl.sagt;
  const stelle = (w: number, ende: boolean) => {
    if (w !== wert) {
      setWert(w);
      klang.raste(w);
      vibriere(6);
    }
    if (ende && w > strahl.sagt && !geschafft) {
      klang.verstanden();
      onFertig();
    }
  };
  const ein = (spaeter ? satz.ein : jetzt.ein).split(" ");
  return (
    <>
      <div className="fv-figur rs-buehne">
        <Blase wer={satz.wer}>
          <Zeile teile={satz.direkt} weg={spaeter} />
        </Blase>
        <Zeitstrahl strahl={strahl} wer={satz.wer} wert={wert} onWert={stelle} />
        <Bericht an={spaeter}>
          <span data-testid="rs-zeile">
            {ein.map((w, i) => (
              <Fragment key={i}>
                {i === 1 ? <Wort t={{ t: w, k: "b" }} roll /> : w === "that" ? <Wort t={{ t: w, k: "b" }} /> : w}{" "}
              </Fragment>
            ))}
            <Zeile teile={spaeter ? satz.bericht : jetzt.bericht} roll />
          </span>
        </Bericht>
        <Legende satz={satz} />
      </div>
      <div className="fv-antwort">{geschafft && danach}</div>
    </>
  );
}

// ---------- Ausprobieren: Wer ist „I“? ----------

export function WerFeld({ schritt, geschafft, onFertig, danach }: Feld<Von<"wer">>) {
  const { satz } = schritt;
  const pp = paare(satz).filter((p) => p.k === "p");
  const [gesehen, setGesehen] = useState<number[]>([]);
  const [jetzt, setJetzt] = useState<number | null>(null);
  const zeig = pp.find((p) => p.di === jetzt);
  const wen = zeig ? gemeint(zeig.d.t, satz.wer) : null;
  const tippe = (di: number) => {
    setJetzt(di);
    klang.raste(pp.findIndex((p) => p.di === di) * 2);
    vibriere(6);
    if (gesehen.includes(di)) return;
    const neu = [...gesehen, di];
    setGesehen(neu);
    if (neu.length === pp.length && !geschafft) {
      klang.verstanden();
      onFertig();
    }
  };
  return (
    <>
      <div className="fv-figur rs-buehne">
        <Blase wer={satz.wer} an={wen?.wen === "sprecher" || wen?.wen === "gruppe"} mehr={wen?.wen === "gruppe"}>
          <Zeile
            teile={satz.direkt}
            je={(t, i) =>
              t.k === "p" ? (
                <button type="button" className="rs-wort rs-tipp" data-k="p" data-an={jetzt === i ? "" : undefined} data-neu={gesehen.includes(i) ? undefined : ""} onClick={() => tippe(i)} data-testid="rs-pronomen">
                  {t.t}
                </button>
              ) : undefined
            }
          />
        </Blase>
        <p className="rs-wen" data-testid="rs-wen" data-leer={zeig ? undefined : ""} aria-live="polite">
          {zeig && wen ? (
            <span key={zeig.di} className="rs-roll">
              <Wort t={zeig.d} /> {wen.wen === "du" ? "bist du" : wen.wen === "gruppe" ? `sind ${wen.text}` : `ist ${wen.text}`}. Du erzählst: <Wort t={zeig.r} />
            </span>
          ) : (
            "Tipp auf ein oranges Wort."
          )}
        </p>
        <Bericht an={wen?.wen === "du"}>
          {satz.ein} <Zeile teile={satz.bericht} je={(t, i) => (t.k === "p" ? <Wort t={t} an={zeig?.ri === i} /> : undefined)} />
        </Bericht>
      </div>
      <div className="fv-antwort">{geschafft && danach}</div>
    </>
  );
}

// ---------- Fragen ----------

/** Antwortkacheln. Eine falsche wird blass und bleibt gesperrt, dazu kommt ihr Tipp; die richtige wird grün. */
function Wahl({ optionen, richtig, tipp, tipps, onRichtig, onFalsch, kat }: { optionen: string[]; richtig: string; tipp: string; tipps: Record<string, string>; onRichtig: () => void; onFalsch: () => void; kat?: Kat }) {
  const [weg, setWeg] = useState<string[]>([]);
  const [gut, setGut] = useState(false);
  const letzter = weg[weg.length - 1];
  // kurze Antworten zu zweit nebeneinander (bei zwei oder vier), sonst untereinander
  const kurz = optionen.length % 2 === 0 && optionen.every((o) => o.length <= 15);
  return (
    <div className="fv-wahl-block">
      <div className="fv-wahl rs-wahl" role="group" aria-label="Antworten" data-kurz={kurz ? "" : undefined} data-k={kat} data-testid="rs-wahl" lang="en">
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
              {o}
            </button>
          ))}
      </div>
      {!gut && letzter && (
        <Hinweis art="tipp" testid="rs-tipp">
          {tipps[letzter] ?? tipp}
        </Hinweis>
      )}
    </div>
  );
}

export function WahlFeld({ schritt, geschafft, onFertig, onFalsch, danach }: Feld<Von<"wahl">>) {
  const { satz, zeile, luecke, kat } = schritt;
  const loch = (
    <span className="rs-wort rs-loch" data-k={kat ?? "b"} data-lang={luecke === undefined ? "" : undefined} aria-label="Lücke">
      ?
    </span>
  );
  const mitLuecke = zeile && (
    <Zeile
      teile={zeile}
      je={(t, i) =>
        i === luecke ? (
          geschafft ? (
            <span className="rs-wort rs-gefuellt" data-k={kat ?? "b"}>
              <span className="rs-roll">{schritt.richtig}</span>
            </span>
          ) : (
            loch
          )
        ) : undefined
      }
    />
  );
  return (
    <>
      {(satz || zeile) && (
        <div className="fv-figur rs-buehne">
          {satz && (
            <Blase wer={satz.wer}>
              <Zeile teile={satz.direkt} weg={geschafft} />
            </Blase>
          )}
          <Bericht offen={!geschafft} titel={satz ? "Du erzählst" : "Der Bericht"}>
            <span data-testid="rs-zeile">
              {satz && `${satz.ein} `}
              {mitLuecke ?? (geschafft && satz ? <Zeile teile={satz.bericht} roll /> : loch)}
              {!zeile && !geschafft ? "." : ""}
            </span>
          </Bericht>
          {satz && <Legende satz={satz} />}
        </div>
      )}
      <div className="fv-antwort">
        <Wahl key={schritt.id} optionen={schritt.optionen} richtig={schritt.richtig} tipp={schritt.tipp} tipps={schritt.tipps} onRichtig={onFertig} onFalsch={onFalsch} kat={zeile ? kat : undefined} />
        {geschafft && danach}
      </div>
    </>
  );
}

/** „Prüfen“, der Tipp nach einem Fehler, und nach zwei Fehlern „Lösung zeigen“. */
function Pruefen({ tipp, versuche, bereit, onPruefen, onLoesung }: { tipp: string | null; versuche: number; bereit: boolean; onPruefen: () => void; onLoesung: () => void }) {
  return (
    <>
      {tipp && (
        <Hinweis art="tipp" testid="rs-tipp">
          {tipp}
        </Hinweis>
      )}
      <div className="fv-knopf-reihe">
        <button type="button" className="fv-knopf" onClick={onPruefen} disabled={!bereit} data-testid="rs-pruefen">
          Prüfen
        </button>
        {versuche >= 2 && (
          <button type="button" className="fv-knopf" data-zweit onClick={onLoesung} data-testid="rs-loesung-zeigen">
            Lösung zeigen
          </button>
        )}
      </div>
    </>
  );
}

function useVersuche(onFalsch: () => void) {
  const [tipp, setTipp] = useState<string | null>(null);
  const [versuche, setVersuche] = useState(0);
  const daneben = (t: string) => {
    klang.nochNicht();
    vibriere(40);
    setTipp(t);
    setVersuche((v) => v + 1);
    onFalsch();
  };
  return { tipp, versuche, daneben, setTipp };
}

export function FindeFeld({ schritt, geschafft, onFertig, onFalsch, danach }: Feld<Von<"finde">>) {
  const { satz } = schritt;
  const [gewaehlt, setGewaehlt] = useState<number[]>([]);
  const { tipp, versuche, daneben, setTipp } = useVersuche(onFalsch);
  const pruefen = () => {
    const t = findeTipp(schritt, gewaehlt);
    if (t) return daneben(t);
    klang.richtig();
    onFertig();
  };
  return (
    <>
      <div className="fv-figur rs-buehne">
        <Blase wer={satz.wer}>
          {geschafft ? (
            <Zeile teile={satz.direkt} weg />
          ) : (
            <Zeile
              teile={satz.direkt}
              eng
              je={(t, i) =>
                t.kleb ? undefined : (
                  <button
                    type="button"
                    className="rs-wort rs-such"
                    aria-pressed={gewaehlt.includes(i)}
                    onClick={() => {
                      setGewaehlt((g) => (g.includes(i) ? g.filter((x) => x !== i) : [...g, i]));
                      setTipp(null);
                      klang.raste(i);
                      vibriere(6);
                    }}
                    data-testid="rs-such"
                    data-i={i}
                  >
                    {t.t}
                  </button>
                )
              }
            />
          )}
        </Blase>
        <Bericht offen={!geschafft}>
          {geschafft ? (
            <Fertig satz={satz} />
          ) : (
            <>
              {satz.ein} <span className="rs-punkte">…</span>
            </>
          )}
        </Bericht>
        {geschafft && <Legende satz={satz} />}
      </div>
      <div className="fv-antwort">
        {!geschafft && (
          <Pruefen
            tipp={tipp}
            versuche={versuche}
            bereit={gewaehlt.length > 0}
            onPruefen={pruefen}
            onLoesung={() => {
              onFalsch();
              onFertig();
            }}
          />
        )}
        {geschafft && danach}
      </div>
    </>
  );
}

export function BaueFeld({ schritt, geschafft, onFertig, onFalsch, danach }: Feld<Von<"baue">>) {
  const { satz, steine } = schritt;
  const [gelegt, setGelegt] = useState<number[]>([]);
  const { tipp, versuche, daneben, setTipp } = useVersuche(onFalsch);
  const pruefen = () => {
    const u = pruefe(satz, gelegt.map((i) => steine[i]).join(" "));
    if (!u.ok) return daneben(u.tipp);
    klang.richtig();
    onFertig();
  };
  const lege = (i: number) => {
    setGelegt((g) => [...g, i]);
    setTipp(null);
    klang.setzen();
    vibriere(6);
  };
  const nimm = (i: number) => {
    setGelegt((g) => g.filter((x) => x !== i));
    setTipp(null);
    klang.heben();
  };
  return (
    <>
      <div className="fv-figur rs-buehne">
        <Blase wer={satz.wer}>
          <Zeile teile={satz.direkt} weg={geschafft} />
        </Blase>
        <Bericht offen={!geschafft}>
          {geschafft ? (
            <Fertig satz={satz} />
          ) : (
            <span data-testid="rs-gelegt">
              {satz.ein}{" "}
              {gelegt.map((i) => (
                <Fragment key={i}>
                  <button type="button" className="rs-stein rs-stein-gelegt" onClick={() => nimm(i)} aria-label={`${steine[i]} zurücklegen`}>
                    {steine[i]}
                  </button>{" "}
                </Fragment>
              ))}
              <span className="rs-strich" aria-hidden />
            </span>
          )}
        </Bericht>
        {geschafft && <Legende satz={satz} />}
      </div>
      <div className="fv-antwort">
        {!geschafft && (
          <>
            <div className="rs-steine" role="group" aria-label="Steine" data-testid="rs-steine" lang="en">
              {steine.map((s, i) => (
                <button key={i} type="button" className="rs-stein" disabled={gelegt.includes(i)} onClick={() => lege(i)} data-testid="rs-stein">
                  {s}
                </button>
              ))}
            </div>
            <Pruefen
              tipp={tipp}
              versuche={versuche}
              bereit={gelegt.length > 0}
              onPruefen={pruefen}
              onLoesung={() => {
                onFalsch();
                onFertig();
              }}
            />
          </>
        )}
        {geschafft && danach}
      </div>
    </>
  );
}

export function SchreibFeld({ schritt, geschafft, onFertig, onFalsch, danach }: Feld<Von<"schreibe">>) {
  const { satz } = schritt;
  const [text, setText] = useState("");
  const feld = useRef<HTMLTextAreaElement | null>(null);
  const { tipp, versuche, daneben, setTipp } = useVersuche(onFalsch);
  const pruefen = () => {
    const u = pruefe(satz, text);
    if (!u.ok) return daneben(u.tipp);
    klang.richtig();
    onFertig();
  };
  // das Feld wächst mit dem Text
  useEffect(() => {
    const f = feld.current;
    if (!f) return;
    f.style.height = "auto";
    f.style.height = `${f.scrollHeight}px`;
  }, [text]);
  return (
    <>
      <div className="fv-figur rs-buehne">
        <Blase wer={satz.wer}>
          <Zeile teile={satz.direkt} weg={geschafft} />
        </Blase>
        <Bericht offen={!geschafft}>
          {geschafft ? (
            <Fertig satz={satz} />
          ) : (
            <label className="rs-schreib">
              <span>{satz.ein}</span>
              <textarea
                ref={feld}
                rows={1}
                value={text}
                onChange={(e) => {
                  setText(e.target.value.replace(/\n/g, " "));
                  setTipp(null);
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  if (text.trim()) pruefen();
                }}
                placeholder="… schreib hier weiter"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="done"
                aria-label={`${satz.ein} …`}
                data-testid="rs-eingabe"
              />
            </label>
          )}
        </Bericht>
        {geschafft && <Legende satz={satz} />}
      </div>
      <div className="fv-antwort">
        {!geschafft && (
          <Pruefen
            tipp={tipp}
            versuche={versuche}
            bereit={text.trim().length > 0}
            onPruefen={pruefen}
            onLoesung={() => {
              onFalsch();
              onFertig();
            }}
          />
        )}
        {geschafft && danach}
      </div>
    </>
  );
}

/** Für den Lernzettel und die Themenseite: ein Beispielsatz in Farbe. */
export function Beispiel({ direkt, bericht }: { direkt: Teil[]; bericht: Teil[] }) {
  return (
    <span className="rs-beispiel" lang="en" aria-label={`${alsText(direkt)} wird ${alsText(bericht)}`}>
      <span>
        “<Zeile teile={direkt} />”
      </span>
      <span>
        <Zeile teile={bericht} />
      </span>
    </span>
  );
}
