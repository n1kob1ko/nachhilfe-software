"use client";

import { Check, ChevronRight, Eraser, Loader2, RotateCcw, Undo2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { graphenStartenAction, spielBeendenAction } from "@/app/lernspiel-actions";
import { ARTEN_WAHL, artTipp, GRAPHEN_STUFEN, GRAPHEN_WAHL, GRUENDE, pruefeWert, pruefeZusatz, zusatzSchritte, type FeldUrteil, type GraphenStufe, type GraphenWahl, type ZusatzSchritt } from "@/lib/graphen";
import type { SpielKarte } from "@/lib/lernspiele-typen";
import { fWert, KURVE, pruefeGraph, systemVorlage, termText, zahl, type GraphUrteil, type KurvenArt, type Zeichnen } from "@/lib/zeichnen";
import { GraphBild } from "./GraphBild";
import "./graphen.css";

type Ergebnis = { key: string; term: string; art: KurvenArt; fehlerfrei: boolean };

/**
 * Üben in der Schüler-App (lib/graphen.ts): erst Art und Stufe wählen, dann fünf Funktionen, jede in vier Schritten wie im Heft
 * (Wertetabelle, Graph zeichnen, Art mit Begründung, Scheitel oder Anfangspunkt und Nullstelle). Geprüft wird sofort im Browser,
 * ohne KI; am Ende wird die Runde gespeichert (wie ein Lernspiel).
 */
export function GraphenUeben({ token, startWahl, startStufe }: { token: string; startWahl: GraphenWahl; startStufe: GraphenStufe }) {
  const [wahl, setWahl] = useState<GraphenWahl>(startWahl);
  const [stufe, setStufe] = useState<GraphenStufe>(startStufe);
  const [runde, setRunde] = useState<{ id: number; karten: SpielKarte[] } | null>(null);
  const [nr, setNr] = useState(0);
  const [ergebnisse, setErgebnisse] = useState<Ergebnis[]>([]);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState("");
  const [gespeichert, setGespeichert] = useState<"nein" | "laeuft" | "ja" | "fehler">("nein");
  const oben = useRef<HTMLDivElement>(null);

  const starten = async () => {
    setLaedt(true);
    setFehler("");
    try {
      const r = await graphenStartenAction(token, wahl, stufe);
      if ("fehler" in r) setFehler(r.fehler);
      else {
        setRunde({ id: r.rundeId, karten: r.karten });
        setNr(0);
        setErgebnisse([]);
        setGespeichert("nein");
      }
    } catch {
      setFehler("Das hat nicht geklappt. Prüf die Verbindung und versuch es noch einmal.");
    } finally {
      setLaedt(false);
    }
  };

  const fertig = useCallback(
    async (alle: Ergebnis[]) => {
      if (!runde) return;
      setGespeichert("laeuft");
      try {
        const r = await spielBeendenAction(
          token,
          runde.id,
          alle.map((e) => ({ key: e.key, wahl: e.fehlerfrei ? "ok" : "mit Hilfe" })),
        );
        setGespeichert("fehler" in r ? "fehler" : "ja");
      } catch {
        setGespeichert("fehler");
      }
    },
    [runde, token],
  );

  const weiter = (e: Ergebnis) => {
    const alle = [...ergebnisse, e];
    setErgebnisse(alle);
    setNr(nr + 1);
    if (runde && alle.length === runde.karten.length) void fertig(alle);
    requestAnimationFrame(() => oben.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  // ---------- Auswahl ----------
  if (!runde) {
    return (
      <div className="panel px-5 py-5" data-testid="graphen-auswahl">
        <p className="text-[17px] font-semibold">Welche Funktionen?</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {GRAPHEN_WAHL.map((w) => (
            <button key={w.id} type="button" className="graphen-wahl" aria-pressed={wahl === w.id} onClick={() => setWahl(w.id)}>
              {w.name}
            </button>
          ))}
        </div>
        <p className="mt-6 text-[17px] font-semibold">Wie schwer?</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {GRAPHEN_STUFEN.map((s) => (
            <button key={s.id} type="button" className="graphen-wahl" aria-pressed={stufe === s.id} onClick={() => setStufe(s.id)}>
              {s.name} <span className="font-normal text-ink-3">· {s.kurz}</span>
            </button>
          ))}
        </div>
        <p className="mt-6 text-[15px] text-ink-2">Fünf Funktionen. Bei jeder: Wertetabelle ausfüllen, Graph zeichnen, Art erkennen und begründen.</p>
        <button type="button" className="btn btn-primary btn-lg mt-4" onClick={starten} disabled={laedt} data-testid="graphen-los">
          {laedt ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null} Los geht&apos;s
        </button>
        {fehler && <p className="mt-3 text-[15px] text-red">{fehler}</p>}
      </div>
    );
  }

  // ---------- Ende ----------
  if (nr >= runde.karten.length) {
    const gut = ergebnisse.filter((e) => e.fehlerfrei).length;
    return (
      <div ref={oben} className="panel px-5 py-6" data-testid="graphen-ende">
        <p className="text-[14px] font-semibold tracking-wide text-ink-3 uppercase">Runde fertig</p>
        <p className="display mt-1 text-[26px] font-semibold">
          {gut} von {ergebnisse.length} beim ersten Mal ganz richtig
        </p>
        <ul className="mt-4 space-y-2">
          {ergebnisse.map((e) => (
            <li key={e.key} className="flex items-center gap-3">
              {e.fehlerfrei ? <Check size={20} className="shrink-0 text-green" aria-label="ganz richtig" /> : <RotateCcw size={18} className="shrink-0 text-[#a35a00]" aria-label="mit Hilfe" />}
              <span className="graphen-mathe">f(x) = {e.term}</span>
              <span className="text-ink-3">· {KURVE[e.art]}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[14px] text-ink-3" data-testid="graphen-gespeichert">
          {gespeichert === "laeuft" ? "Wird gespeichert …" : gespeichert === "ja" ? "Gespeichert: deine Lehrerin oder dein Lehrer sieht, was du geübt hast." : gespeichert === "fehler" ? "Konnte nicht gespeichert werden." : ""}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" onClick={starten} disabled={laedt} data-testid="graphen-nochmal">
            {laedt ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null} Noch eine Runde
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setRunde(null)}>
            Andere Funktionen
          </button>
          <Link href={`/lernen/${token}/graphen/erklaerung`} className="btn btn-ghost">
            Erklärung lesen
          </Link>
        </div>
      </div>
    );
  }

  // ---------- eine Funktion ----------
  const karte = runde.karten[nr];
  return (
    <div ref={oben} className="scroll-mt-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold text-ink-2" data-testid="graphen-nummer">
          Funktion {nr + 1} von {runde.karten.length}
        </p>
        <span className="flex gap-1.5" aria-hidden>
          {runde.karten.map((k, i) => (
            <span key={k.key} className={`h-2.5 w-2.5 rounded-full ${i < nr ? (ergebnisse[i]?.fehlerfrei ? "bg-green" : "bg-[#d98b1c]") : i === nr ? "bg-accent" : "bg-line-strong"}`} />
          ))}
        </span>
      </div>
      {karte.graph && <Aufgabe key={`${runde.id}-${karte.key}`} z={karte.graph} letzte={nr + 1 === runde.karten.length} onFertig={(fehlerfrei) => weiter({ key: karte.key, term: termText(karte.graph!.f), art: karte.graph!.f.art, fehlerfrei })} />}
    </div>
  );
}

// ---------- eine Aufgabe in vier Schritten ----------

function Aufgabe({ z, letzte, onFertig }: { z: Zeichnen; letzte: boolean; onFertig: (fehlerfrei: boolean) => void }) {
  const [fehlerfrei, setFehlerfrei] = useState(true);
  const [schritt, setSchritt] = useState(0);
  const zusatz = zusatzSchritte(z.f);
  const patzer = () => setFehlerfrei(false);
  const anzahl = 3 + zusatz.length;
  const naechster = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (schritt > 0) naechster.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [schritt]);

  return (
    <div className="space-y-4" data-testid="graphen-aufgabe" data-z={JSON.stringify(z)}>
      <div className="panel px-5 py-4">
        <p className="text-[14px] text-ink-3">Gegeben ist die Funktion</p>
        <p className="graphen-mathe mt-1 text-[28px]" data-testid="graphen-term">
          <i>f</i>(<i>x</i>) = {termMitVariablen(termText(z.f))}
        </p>
      </div>

      <Tabellenschritt z={z} fertig={schritt > 0} onFertig={() => setSchritt(1)} patzer={patzer} />
      {schritt >= 1 && <Graphschritt z={z} fertig={schritt > 1} onFertig={() => setSchritt(2)} patzer={patzer} />}
      {schritt >= 2 && <Artschritt z={z} fertig={schritt > 2} onFertig={() => setSchritt(3)} patzer={patzer} />}
      {zusatz.map((s, i) => schritt >= 3 + i && <Zusatzschritt key={s.id} nr={4 + i} s={s} fertig={schritt > 3 + i} onFertig={() => setSchritt(4 + i)} patzer={patzer} />)}

      <div ref={naechster} />
      {schritt >= anzahl && (
        <div className={`panel px-5 py-4 ${fehlerfrei ? "border-green" : ""}`} data-testid="graphen-geschafft">
          <p className="text-[18px] font-semibold">{fehlerfrei ? "Alles beim ersten Mal richtig!" : "Geschafft. Beim nächsten Mal klappt es auf Anhieb."}</p>
          <button type="button" className="btn btn-primary mt-3" onClick={() => onFertig(fehlerfrei)} data-testid="graphen-weiter">
            {letzte ? "Zum Ergebnis" : "Nächste Funktion"} <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

/** Ein Schritt als Karte: Nummer, Titel, Inhalt; fertige Schritte bekommen einen Haken. */
function Schritt({ nr, titel, fertig, children, testid }: { nr: number; titel: string; fertig: boolean; children: React.ReactNode; testid: string }) {
  return (
    <section className="graphen-schritt panel px-5 py-4" data-fertig={fertig} data-testid={testid}>
      <h2 className="graphen-schritt-kopf flex items-center gap-2 text-[17px] font-semibold">
        {fertig ? <Check size={20} aria-hidden /> : <span className="num inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent-wash text-[14px] text-accent">{nr}</span>}
        {titel}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Tabellenschritt({ z, fertig, onFertig, patzer }: { z: Zeichnen; fertig: boolean; onFertig: () => void; patzer: () => void }) {
  const [werte, setWerte] = useState<string[]>(() => z.xs.map(() => ""));
  const [urteile, setUrteile] = useState<(FeldUrteil | null)[]>(() => z.xs.map(() => null));
  const [versuche, setVersuche] = useState(0);
  const pruefen = () => {
    if (werte.some((w) => !w.trim())) {
      setUrteile(werte.map((w, i) => (w.trim() ? urteile[i] : { ok: false, tipp: "Füll zuerst alle Felder aus." })));
      return;
    }
    const u = z.xs.map((x, i) => pruefeWert(z.f, x, werte[i]));
    setUrteile(u);
    setVersuche((v) => v + 1);
    if (u.every((x) => x.ok)) onFertig();
    else patzer();
  };
  const zeigen = () => {
    setWerte(z.xs.map((x) => zahl(fWert(z.f, x) ?? 0)));
    setUrteile(z.xs.map(() => ({ ok: true })));
    patzer();
    onFertig();
  };
  const tipp = urteile.find((u) => u && !u.ok && u.tipp)?.tipp;
  return (
    <Schritt nr={1} titel="Fülle die Wertetabelle aus" fertig={fertig} testid="graphen-tabelle">
      <div className="overflow-x-auto pb-1">
        <table className="graphen-tabelle">
          <tbody>
            <tr>
              <th scope="row">
                <i>x</i>
              </th>
              {z.xs.map((x) => (
                <td key={x}>{zahl(x)}</td>
              ))}
            </tr>
            <tr>
              <th scope="row">
                <i>f</i>(<i>x</i>)
              </th>
              {z.xs.map((x, i) => (
                <td key={x}>
                  <input
                    className="graphen-feld"
                    value={werte[i]}
                    readOnly={fertig}
                    autoComplete="off"
                    spellCheck={false}
                    aria-label={`f(${zahl(x)})`}
                    data-urteil={urteile[i] ? (urteile[i]!.ok ? "ok" : "falsch") : undefined}
                    onChange={(e) => {
                      const n = [...werte];
                      n[i] = e.target.value;
                      setWerte(n);
                      const u = [...urteile];
                      u[i] = null;
                      setUrteile(u);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") pruefen();
                    }}
                  />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {!fertig && (
        <>
          {tipp && (
            <p className="mt-3 text-[15px] text-red" data-testid="graphen-tipp">
              {tipp}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={pruefen} data-testid="graphen-tabelle-pruefen">
              Prüfen
            </button>
            {versuche >= 2 && (
              <button type="button" className="btn btn-ghost" onClick={zeigen}>
                Lösung zeigen
              </button>
            )}
          </div>
          <p className="mt-2 text-[13px] text-ink-3">Minus schreibst du mit −, Kommazahlen mit Komma (−1,5). Ein Bruch wie 3/2 geht auch.</p>
        </>
      )}
    </Schritt>
  );
}

function Graphschritt({ z, fertig, onFertig, patzer }: { z: Zeichnen; fertig: boolean; onFertig: () => void; patzer: () => void }) {
  const v = systemVorlage(z);
  const [striche, setStriche] = useState<number[][]>([]);
  const [urteil, setUrteil] = useState<GraphUrteil | null>(null);
  const [leer, setLeer] = useState(false);
  const [loesung, setLoesung] = useState(false);
  const pruefen = () => {
    if (!striche.length) {
      setLeer(true);
      return;
    }
    const u = pruefeGraph(z, striche, v);
    setUrteil(u);
    if (u.urteil === "passt") {
      setLoesung(true);
      onFertig();
    } else patzer();
  };
  return (
    <Schritt nr={2} titel="Zeichne die Punkte ein und verbinde sie zum Graphen" fertig={fertig} testid="graphen-zeichnen">
      {!fertig && (
        <p className="mb-3 text-[15px] text-ink-2">
          Jede Spalte der Tabelle ist ein Punkt: x nach rechts oder links, f(x) nach oben oder unten. Dann mit Finger oder Stift zu einer runden Kurve verbinden
          {z.f.art === "hyperbel" ? ", bei der Hyperbel beide Äste" : ""}.
        </p>
      )}
      <Zeichenflaeche z={z} v={v} striche={striche} setStriche={(s) => (setStriche(s), setUrteil(null), setLeer(false))} loesung={loesung} gesperrt={fertig || loesung} />
      {!fertig && (
        <>
          {leer && <p className="mt-3 text-[15px] text-red">Zeichne zuerst den Graphen.</p>}
          {urteil && urteil.urteil !== "passt" && (
            <p className="mt-3 text-[15px] text-red" data-testid="graphen-graph-grund">
              {urteil.grund}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={pruefen} data-testid="graphen-graph-pruefen">
              Prüfen
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setStriche(striche.slice(0, -1))} disabled={!striche.length}>
              <Undo2 size={16} aria-hidden /> Zurück
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => (setStriche([]), setUrteil(null))} disabled={!striche.length}>
              <Eraser size={16} aria-hidden /> Alles löschen
            </button>
            {urteil && urteil.urteil !== "passt" && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setLoesung(true);
                  patzer();
                  onFertig();
                }}
              >
                Richtigen Graphen zeigen
              </button>
            )}
          </div>
        </>
      )}
      {fertig && (
        <p className="mt-3 text-[15px] text-ink-2">
          {urteil?.urteil === "passt" ? <span className="font-semibold text-green">Der Graph passt. </span> : null}
          Grün gestrichelt ist der richtige Graph.
        </p>
      )}
    </Schritt>
  );
}

/** Das Koordinatensystem mit einer Zeichenfläche darüber: jeder Finger oder Stift zeichnet. Striche in Einheiten der Vorlage. */
function Zeichenflaeche({ z, v, striche, setStriche, loesung, gesperrt }: { z: Zeichnen; v: ReturnType<typeof systemVorlage>; striche: number[][]; setStriche: (s: number[][]) => void; loesung: boolean; gesperrt: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const strich = useRef<number[] | null>(null);
  const malen = useCallback(() => {
    const c = ref.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    const ctx = c.getContext("2d")!;
    const m = (r.width / v.breite) * dpr;
    ctx.setTransform(m, 0, 0, m, 0, 0);
    ctx.clearRect(0, 0, v.breite, v.hoehe);
    ctx.strokeStyle = "#151f2b";
    ctx.fillStyle = "#151f2b";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of [...striche, ...(strich.current ? [strich.current] : [])]) {
      ctx.beginPath();
      if (s.length === 2) {
        ctx.arc(s[0], s[1], 2.5, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.moveTo(s[0], s[1]);
      for (let i = 2; i + 1 < s.length; i += 2) ctx.lineTo(s[i], s[i + 1]);
      ctx.stroke();
    }
  }, [striche, v.breite, v.hoehe]);
  useEffect(() => {
    malen();
    const c = ref.current;
    if (!c) return;
    const ro = new ResizeObserver(malen);
    ro.observe(c);
    return () => ro.disconnect();
  }, [malen]);

  const punkt = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) * v.breite) / r.width), Math.round(((e.clientY - r.top) * v.hoehe) / r.height)];
  };
  return (
    <div className="relative mx-auto max-w-[620px] rounded-xl border border-line" data-testid="graphen-flaeche">
      <GraphBild z={z} kurven={loesung ? [true] : []} gestrichelt titel="Koordinatensystem zum Zeichnen" />
      <canvas
        ref={ref}
        className="absolute inset-0 h-full w-full rounded-xl"
        style={{ touchAction: gesperrt ? "auto" : "none", cursor: gesperrt ? "default" : "crosshair" }}
        onPointerDown={(e) => {
          if (gesperrt) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          strich.current = punkt(e);
          malen();
        }}
        onPointerMove={(e) => {
          const s = strich.current;
          if (!s) return;
          const events = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [];
          for (const ev of events.length ? events : [e.nativeEvent]) s.push(...punkt(ev));
          malen();
        }}
        onPointerUp={() => {
          const s = strich.current;
          strich.current = null;
          if (s) setStriche([...striche, s]);
        }}
        onPointerCancel={() => {
          strich.current = null;
          malen();
        }}
        onContextMenu={(e) => e.preventDefault()}
        data-testid="graphen-canvas"
      />
    </div>
  );
}

function Artschritt({ z, fertig, onFertig, patzer }: { z: Zeichnen; fertig: boolean; onFertig: () => void; patzer: () => void }) {
  const [art, setArt] = useState<KurvenArt | null>(null);
  const [artFalsch, setArtFalsch] = useState<KurvenArt[]>([]);
  const [grund, setGrund] = useState<KurvenArt | null>(null);
  const [grundFalsch, setGrundFalsch] = useState<KurvenArt[]>([]);
  const richtig = z.f.art;
  const artOk = art === richtig;
  const letzteFalsche = artFalsch[artFalsch.length - 1];
  return (
    <Schritt nr={3} titel="Welche Art von Funktion ist das?" fertig={fertig} testid="graphen-art">
      <div className="flex flex-wrap gap-2">
        {ARTEN_WAHL.map((a) => (
          <button
            key={a}
            type="button"
            className="graphen-wahl"
            disabled={fertig || artOk}
            data-urteil={a === art && artOk ? "ok" : artFalsch.includes(a) ? "falsch" : undefined}
            onClick={() => {
              setArt(a);
              if (a !== richtig) {
                setArtFalsch([...artFalsch, a]);
                patzer();
              }
            }}
          >
            {KURVE[a]}
          </button>
        ))}
      </div>
      {!artOk && letzteFalsche && (
        <p className="mt-3 text-[15px] text-red" data-testid="graphen-art-tipp">
          Nicht ganz. {artTipp(z.f, letzteFalsche)}
        </p>
      )}
      {artOk && (
        <div className="mt-5">
          <p className="font-semibold">Woran erkennst du das am Term?</p>
          <div className="mt-2 flex flex-col gap-2">
            {GRUENDE.map((g) => (
              <button
                key={g.art}
                type="button"
                className="graphen-wahl text-left"
                style={{ borderRadius: "0.8rem" }}
                disabled={fertig || grund === richtig}
                data-urteil={g.art === grund && grund === richtig ? "ok" : grundFalsch.includes(g.art) ? "falsch" : undefined}
                onClick={() => {
                  setGrund(g.art);
                  if (g.art === richtig) onFertig();
                  else {
                    setGrundFalsch([...grundFalsch, g.art]);
                    patzer();
                  }
                }}
              >
                {g.text}
              </button>
            ))}
          </div>
          {grund && grund !== richtig && <p className="mt-3 text-[15px] text-red">Schau noch einmal genau auf den Term: wo steht das x?</p>}
        </div>
      )}
    </Schritt>
  );
}

function Zusatzschritt({ nr, s, fertig, onFertig, patzer }: { nr: number; s: ZusatzSchritt; fertig: boolean; onFertig: () => void; patzer: () => void }) {
  const [werte, setWerte] = useState<Record<string, string>>({});
  const [urteile, setUrteile] = useState<Record<string, boolean>>({});
  const [versuche, setVersuche] = useState(0);
  const pruefen = () => {
    const u = Object.fromEntries(s.felder.map((f) => [f.id, pruefeZusatz(f, werte[f.id] ?? "")]));
    setUrteile(u);
    setVersuche((v) => v + 1);
    if (Object.values(u).every(Boolean)) onFertig();
    else patzer();
  };
  const zeigen = () => {
    setWerte(Object.fromEntries(s.felder.map((f) => [f.id, zahl(f.soll)])));
    setUrteile(Object.fromEntries(s.felder.map((f) => [f.id, true])));
    patzer();
    onFertig();
  };
  const falsch = Object.values(urteile).some((x) => !x);
  return (
    <Schritt nr={nr} titel={s.frage} fertig={fertig} testid={`graphen-${s.id}`}>
      <div className="graphen-mathe flex flex-wrap items-center gap-x-2 gap-y-2 text-[20px]">
        {s.felder.map((f) => (
          <span key={f.id} className="inline-flex items-center gap-2">
            <span>{f.vor}</span>
            <input
              className="graphen-feld"
              value={werte[f.id] ?? ""}
              readOnly={fertig}
              autoComplete="off"
              spellCheck={false}
              aria-label={`${s.frage} ${f.vor}`}
              data-urteil={f.id in urteile ? (urteile[f.id] ? "ok" : "falsch") : undefined}
              onChange={(e) => {
                setWerte({ ...werte, [f.id]: e.target.value });
                const { [f.id]: _, ...rest } = urteile;
                void _;
                setUrteile(rest);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") pruefen();
              }}
            />
          </span>
        ))}
        {s.nach && <span>{s.nach}</span>}
      </div>
      {!fertig && (
        <>
          {falsch && <p className="mt-3 text-[15px] text-red">{s.tipp}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={pruefen} data-testid={`graphen-${s.id}-pruefen`}>
              Prüfen
            </button>
            {versuche >= 2 && (
              <button type="button" className="btn btn-ghost" onClick={zeigen}>
                Lösung zeigen
              </button>
            )}
          </div>
        </>
      )}
    </Schritt>
  );
}

/** Den Term zeigen, das x kursiv wie im Buch. */
function termMitVariablen(t: string): React.ReactNode {
  return t.split(/(x)/).map((teil, i) => (teil === "x" ? <i key={i}>x</i> : teil));
}
