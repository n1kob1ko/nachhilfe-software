"use client";

import "../funktionen/funktionen.css";
import "./geometrie.css";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, CircleHelp, Hand, Pointer, Shuffle, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { geometrieStartenAction, spielBeendenAction, tabletGeometrieStartenAction, tabletSpielBeendenAction } from "@/app/lernspiel-actions";
import { baueKapitel, bildVon, feldVon, gvKey, GLEICH, masse, SPAETER, THEMEN, zaehlt, zahl, type Aufgabe, type GvStand, type Kapitel, type Schritt, type Stand, type Stueck, type Teil } from "@/lib/geometrie";
import { aufTon, klang, setzeTon, tonAn } from "../klang";
import { vibriere } from "../SpielTeile";
import { Dreieck } from "./Dreieck";
import { Skizze, skizzeText } from "./Skizze";
import { Eingabe, Formel, Heft, Hinweis, Leiste, Mathe, Wahl } from "./teile";

/**
 * „Geometrie verstehen“ (lib/geometrie.ts, docs/lernspiele.md), erstes Thema: Höhensatz und Kathetensatz. niko
 * 2026-12-09 für Victoria: „versteht es ganz und gar nicht, mach es in ein Spiel und einfacher“. Dieselbe ruhige
 * Seite wie „Funktionen verstehen“ (components/lernen/funktionen/, daher kommen Rahmen und Farben): eine Figur zum
 * Anfassen, daneben ein Auftrag nach dem anderen. Zuerst ausprobieren (die Hand), dann „Verstanden?“ (das
 * Fragezeichen), am Ende die Merksätze. Keine Punkte, keine Zeit. In den Rechenkapiteln schreibt ein Heft mit.
 */

type Phase = "thema" | "laden" | "kapitel" | "ende" | "zettel";

const wenigerBewegung = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Geometrie({ token, amTablet, stand: standAnfang, grund, zurueck: zurueckZiel }: { token: string; /** am Schüler-Tablet in der Einheit: gespielt wird für den Schüler der Einheit, ohne Link */ amTablet?: boolean; stand: GvStand; grund?: string; zurueck?: string }) {
  const zurueck = zurueckZiel ?? `/lernen/${token}/spiele`;
  // am Tablet schaltet der Weg zurück die Ansicht um (app/geraet/ansicht): ein echter Seitenwechsel, kein Link von Next
  const ZuLink = amTablet ? "a" : Link;
  const thema = THEMEN[0];
  const [phase, setPhase] = useState<Phase>("thema");
  const [fehler, setFehler] = useState<string | null>(null);
  /** ein Kapitel wird gerade geholt: die Seite bleibt stehen, bis es da ist */
  const [startet, setStartet] = useState<string | null>(null);
  const [ton, setTon] = useState(true);
  const [fortschritt, setFortschritt] = useState<GvStand>(standAnfang);
  const [kapitel, setKapitel] = useState<Kapitel>(thema.kapitel[0]);
  const [schritte, setSchritte] = useState<Schritt[]>([]);
  const [idx, setIdx] = useState(0);
  const [figur, setFigurRoh] = useState<Stand>(thema.kapitel[0].start);
  const [geschafft, setGeschafft] = useState(false);
  const [tipp, setTipp] = useState<string | null>(null);
  const [falsch, setFalsch] = useState<Teil | Stueck | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [heft, setHeft] = useState<{ aufgabe: Aufgabe; zeilen: string[] } | null>(null);
  const [ergebnis, setErgebnis] = useState<Map<string, string>>(new Map());
  const [rundeId, setRundeId] = useState<number | null>(null);
  const daneben = useRef(new Set<string>());
  const figurJetzt = useRef(figur);
  /** alle Stellen, an denen der Griff in diesem Schritt schon war */
  const spur = useRef<number[]>([]);
  const gleitet = useRef(0);
  const blitz = useRef<ReturnType<typeof setTimeout> | null>(null);
  const weiterRef = useRef<HTMLButtonElement | null>(null);
  const heftRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const heftTitel = heft?.aufgabe.titel;
  const heftZeilen = heft?.zeilen.length ?? 0;

  // Am Handy liegt die Antwort unten fest über der Seite. Das Heft rückt nach, damit die neueste Zeile zu sehen bleibt.
  useEffect(() => {
    const id = setTimeout(() => {
      const h = heftRef.current;
      const d = dockRef.current;
      if (!h || !d || getComputedStyle(d).position !== "sticky") return;
      h.style.scrollMarginBottom = `${d.offsetHeight + 10}px`;
      h.scrollIntoView({ block: "nearest", behavior: wenigerBewegung() ? "auto" : "smooth" });
    }, 80);
    return () => clearTimeout(id);
  }, [heftZeilen, geschafft, idx]);

  const setFigur = (s: Stand) => {
    figurJetzt.current = s;
    setFigurRoh(s);
  };

  useEffect(() => {
    setTon(tonAn());
    return aufTon(setTon);
  }, []);
  useEffect(
    () => () => {
      cancelAnimationFrame(gleitet.current);
      if (blitz.current) clearTimeout(blitz.current);
    },
    [],
  );

  const schritt = schritte[Math.min(idx, schritte.length - 1)] as Schritt | undefined;
  const id = (k: Kapitel) => `${thema.id}:${k.id}`;
  const verstanden = (k: Kapitel) => fortschritt.verstanden.includes(id(k));
  const begonnen = (k: Kapitel) => fortschritt.begonnen.includes(id(k));
  const naechstes = thema.kapitel.find((k) => !verstanden(k)) ?? null;
  const anzahl = thema.kapitel.filter(verstanden).length;

  /** Die Figur gleitet zu neuen Werten: ohne Überschwingen, `dauer` in ms. */
  const gleite = (ziel: Partial<Stand> | undefined, dauer = 450, danach?: () => void) => {
    if (!ziel) return danach?.();
    const von = figurJetzt.current;
    const bis = { ...von, ...ziel };
    cancelAnimationFrame(gleitet.current);
    if (wenigerBewegung()) {
      setFigur(bis);
      return danach?.();
    }
    const t0 = performance.now();
    const los = (t: number) => {
      const p = Math.min(1, (t - t0) / dauer);
      const e = dauer > 1000 ? p : p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
      const mix = (a: number, b: number) => a + (b - a) * e;
      setFigur(p === 1 ? bis : { c: mix(von.c, bis.c), q: mix(von.q, bis.q), w: mix(von.w, bis.w) });
      if (p < 1) gleitet.current = requestAnimationFrame(los);
      else danach?.();
    };
    gleitet.current = requestAnimationFrame(los);
  };

  const beginne = (s: Schritt, vorher: Stand) => {
    cancelAnimationFrame(gleitet.current);
    setFigur({ ...vorher, ...s.setze });
    spur.current = [];
    setGeschafft(false);
    setTipp(null);
    setFalsch(null);
    setLaeuft(false);
    if (s.aufgabe) setHeft({ aufgabe: s.aufgabe, zeilen: [] });
  };

  const starten = async (k: Kapitel) => {
    if (startet) return;
    setStartet(k.id);
    setFehler(null);
    const r = await (amTablet ? tabletGeometrieStartenAction(thema.id, k.id) : geometrieStartenAction(token, thema.id, k.id)).catch(() => ({ fehler: "Keine Verbindung. Versuch es noch einmal." }));
    setStartet(null);
    if ("fehler" in r) {
      setFehler(r.fehler);
      setPhase("thema");
      return;
    }
    const neu = baueKapitel(k, Math.random);
    daneben.current = new Set();
    setKapitel(k);
    setSchritte(neu);
    setIdx(0);
    setErgebnis(new Map());
    setRundeId(r.rundeId);
    setHeft(null);
    beginne(neu[0], k.start);
    setPhase("kapitel");
  };

  /** `false`: keine Verbindung, nichts gespeichert. */
  const speichern = async (e: Map<string, string>) => {
    if (rundeId === null || !e.size) return true;
    try {
      const antworten = [...e.entries()].map(([key, wahl]) => ({ key, wahl }));
      const r = await (amTablet ? tabletSpielBeendenAction(rundeId, antworten) : spielBeendenAction(token, rundeId, antworten));
      if (!("fehler" in r) && r.geometrie) setFortschritt(r.geometrie);
      return true;
    } catch {
      return false;
    }
  };

  // jede neue Seite und jeder neue Schritt beginnt oben; mit Heft erst die nächste Aufgabe (sonst springt die Seite)
  const obenBei = heftTitel ? `heft:${heftTitel}` : `schritt:${idx}`;
  useEffect(() => {
    document.querySelector<HTMLElement>(".fv > main")?.scrollTo(0, 0);
  }, [phase, obenBei, kapitel.id]);

  const zeigWeiter = () => setTimeout(() => weiterRef.current?.scrollIntoView({ behavior: wenigerBewegung() ? "auto" : "smooth", block: "nearest" }), 80);

  /** Ein Schritt ist geschafft: die Erklärung erscheint, die Figur zeigt, was gemeint war, das Heft schreibt mit. */
  const fertig = (s: Schritt) => {
    if (zaehlt(s)) setErgebnis((e) => new Map(e).set(gvKey(thema.id, kapitel.id, s.id), daneben.current.has(s.id) ? SPAETER : GLEICH));
    setGeschafft(true);
    setTipp(null);
    setFalsch(null);
    if (s.zeilen?.length) setHeft((h) => (h ? { ...h, zeilen: [...h.zeilen, ...s.zeilen!] } : h));
    gleite(s.zeige);
    zeigWeiter();
  };

  /** Der Griff steht an einer neuen Stelle. `ende`: der Finger ist weg (oder es war eine Taste). */
  const stelle = (q: number, ende: boolean) => {
    if (!schritt) return;
    const vorher = figurJetzt.current;
    const neu = { ...vorher, q };
    if (q !== vorher.q) {
      setFigur(neu);
      // bei feinem Raster nicht jeder Zehntelschritt: ein Ton je halbe Einheit
      if (Math.round(q * 2) !== Math.round(vorher.q * 2)) {
        klang.raste(Math.round(q) - 4);
        vibriere(6);
      }
    }
    if (!spur.current.includes(q)) spur.current.push(q);
    if (schritt.art === "tun" && !geschafft && ende && schritt.fertig(neu, spur.current)) {
      klang.verstanden();
      fertig(schritt);
    }
  };

  const tippeAuf = (t: Teil | Stueck) => {
    if (!schritt || schritt.art !== "tippe" || geschafft) return;
    if (t === schritt.ziel || (schritt.auch as string[] | undefined)?.includes(t)) {
      klang.richtig();
      fertig(schritt);
      return;
    }
    klang.nochNicht();
    vibriere(40);
    daneben.current.add(schritt.id);
    setTipp(schritt.tipps?.[t] ?? schritt.tipp);
    setFalsch(t);
    if (blitz.current) clearTimeout(blitz.current);
    blitz.current = setTimeout(() => setFalsch(null), 700);
  };

  /** Das Quadrat über a wird zum Rechteck c · p: scheren, drehen, scheren. */
  const verwandle = () => {
    if (!schritt || laeuft) return;
    setLaeuft(true);
    setFigur({ ...figurJetzt.current, w: 0 });
    klang.raste(0);
    gleite({ w: 3 }, 3600, () => {
      setLaeuft(false);
      const s = figurJetzt.current;
      if (schritt.art === "tun" && !geschafft && schritt.fertig(s, spur.current)) {
        klang.verstanden();
        fertig(schritt);
      }
    });
  };

  const weiter = async () => {
    if (idx + 1 < schritte.length) {
      beginne(schritte[idx + 1], figurJetzt.current);
      setIdx(idx + 1);
      return;
    }
    setPhase("laden");
    setFehler(null);
    if (!(await speichern(ergebnis))) {
      // nichts geht verloren: das Kapitel bleibt offen, „Kapitel abschließen“ geht noch einmal
      setFehler("Keine Verbindung, dein Kapitel ist noch nicht gespeichert. Tipp noch einmal auf den Knopf.");
      setPhase("kapitel");
      return;
    }
    setRundeId(null);
    klang.kapitel();
    setPhase("ende");
  };

  const verlassen = async () => {
    // was verstanden ist, zählt auch, wenn das Kapitel nicht fertig ist
    if (phase === "kapitel" && ergebnis.size) await speichern(ergebnis);
    setRundeId(null);
    setPhase("thema");
  };

  const tonKnopf = (
    <button type="button" className="fv-rund treffer" onClick={() => setzeTon(!ton)} aria-pressed={!ton} aria-label={ton ? "Töne ausschalten" : "Töne einschalten"}>
      {ton ? <Volume2 size={20} aria-hidden /> : <VolumeX size={20} aria-hidden />}
    </button>
  );

  // ---------- Das Thema: Kapitel wählen ----------
  if (phase === "thema" || (!schritt && phase !== "zettel")) {
    return (
      <div className="fv gv" role="dialog" aria-modal="true" aria-label={thema.titel}>
        <header className="fv-kopf">
          <ZuLink href={zurueck} className="fv-rund treffer" aria-label="Schließen" data-testid="gv-schliessen">
            <X size={22} aria-hidden />
          </ZuLink>
          <span className="fv-kopf-titel">Geometrie verstehen</span>
          {tonKnopf}
        </header>
        <main className="fv-seite" data-testid="gv-thema">
          <section className="fv-held">
            <div className="fv-held-text">
              <h1>{thema.titel}</h1>
              <p className="fv-held-term gv-held-term">
                {thema.terme.map((t) => (
                  <Formel key={t} t={t} />
                ))}
              </p>
              <p className="fv-held-kurz">Zieh am Dreieck und schau, wie aus einem Quadrat ein gleich großes Rechteck wird. Danach rechnest du Schritt für Schritt, wie im Heft.</p>
              {grund && (
                <p className="fv-grund" data-testid="gv-grund">
                  <BookOpen size={15} aria-hidden /> {grund}
                </p>
              )}
            </div>
            <HeldBild />
          </section>

          <div className="fv-stand" data-testid="gv-stand">
            <span className="fv-stand-balken" aria-hidden>
              {thema.kapitel.map((k) => (
                <i key={k.id} data-an={verstanden(k) ? "" : undefined} data-halb={begonnen(k) ? "" : undefined} />
              ))}
            </span>
            <span className="tabular-nums">
              {anzahl} von {thema.kapitel.length} Kapiteln verstanden
            </span>
          </div>

          <ol className="fv-kapitel-liste staffel" data-testid="gv-kapitel-liste">
            {thema.kapitel.map((k) => (
              <li key={k.id}>
                <button type="button" className="fv-kap" data-stand={verstanden(k) ? "verstanden" : begonnen(k) ? "begonnen" : "offen"} data-jetzt={naechstes?.id === k.id ? "" : undefined} disabled={startet !== null} data-laedt={startet === k.id ? "" : undefined} onClick={() => void starten(k)} data-testid={`gv-kap-${k.id}`}>
                  <span className="fv-kap-nr tabular-nums" aria-hidden>
                    {verstanden(k) ? <Check size={18} strokeWidth={3} /> : k.nr}
                  </span>
                  <span className="fv-kap-text">
                    <b>{k.titel}</b>
                    <span>
                      {k.kurz}
                      {verstanden(k) ? <span className="sr-only">, verstanden</span> : begonnen(k) ? " · angefangen" : ""}
                    </span>
                  </span>
                  {naechstes?.id === k.id ? <span className="fv-kap-los">{anzahl || begonnen(k) ? "Weiter" : "Los"}</span> : <ChevronRight size={20} className="fv-kap-pfeil" aria-hidden />}
                </button>
              </li>
            ))}
          </ol>

          <button type="button" className="fv-knopf" data-zweit onClick={() => setPhase("zettel")} data-testid="gv-zettel">
            <BookOpen size={18} aria-hidden /> Lernzettel: alle Merksätze
          </button>
          {fehler && (
            <p className="fv-fehler" role="alert">
              {fehler}
            </p>
          )}
        </main>
      </div>
    );
  }

  const kopfZurueck = (
    <button type="button" className="fv-rund treffer" onClick={() => void verlassen()} aria-label="Zur Übersicht" data-testid="gv-zur-uebersicht">
      <ArrowLeft size={22} aria-hidden />
    </button>
  );

  // ---------- Lernzettel ----------
  if (phase === "zettel") {
    return (
      <div className="fv gv" role="dialog" aria-modal="true" aria-label="Lernzettel">
        <header className="fv-kopf">
          {kopfZurueck}
          <span className="fv-kopf-titel">{thema.titel}</span>
          {tonKnopf}
        </header>
        <main className="fv-seite" data-testid="gv-zettel-seite">
          <h1 className="fv-h1">Lernzettel</h1>
          <div className="fv-zettel staffel">
            {thema.kapitel.map((k) => (
              <section key={k.id} className="fv-merke">
                <h2>
                  <span className="tabular-nums">{k.nr}</span> {k.titel}
                </h2>
                <ul>
                  {k.merke.map((m) => (
                    <li key={m}>
                      <Mathe text={m} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </main>
      </div>
    );
  }

  // ---------- Kapitel verstanden ----------
  if (phase === "ende") {
    const danach = thema.kapitel.find((k) => k.nr === kapitel.nr + 1);
    return (
      <div className="fv gv" role="dialog" aria-modal="true" aria-label="Kapitel verstanden">
        <header className="fv-kopf">
          {kopfZurueck}
          <span className="fv-kopf-titel">{thema.titel}</span>
          {tonKnopf}
        </header>
        <main className="fv-seite fv-ende" data-testid="gv-ende">
          <span className="fv-haken" aria-hidden>
            <svg viewBox="0 0 48 48">
              <circle cx="24" cy="24" r="21" pathLength={1} />
              <path d="M14 25 l7 7 l14 -15" pathLength={1} />
            </svg>
          </span>
          <h1 className="fv-h1">Kapitel {kapitel.nr} verstanden</h1>
          <p className="fv-ende-titel">{kapitel.titel}</p>
          <section className="fv-merke">
            <h2>Das nimmst du mit</h2>
            <ul>
              {kapitel.merke.map((m) => (
                <li key={m}>
                  <Mathe text={m} />
                </li>
              ))}
            </ul>
          </section>
          <div className="fv-ende-knoepfe">
            {danach && (
              <button type="button" className="fv-knopf" disabled={startet !== null} onClick={() => void starten(danach)} data-testid="gv-naechstes">
                Kapitel {danach.nr}: {danach.titel} <ArrowRight size={18} aria-hidden />
              </button>
            )}
            <button type="button" className="fv-knopf" data-zweit onClick={() => setPhase("thema")} data-testid="gv-uebersicht">
              Zur Übersicht
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ---------- Im Kapitel ----------
  if (!schritt) return null;
  let bild = bildVon(kapitel, schritt, geschafft);
  // nach einer Frage steht die Figur still: sie zeigt die Antwort
  if (geschafft && zaehlt(schritt)) bild = { ...bild, griff: schritt.nachBild?.griff ?? null, knopf: null };
  const letzter = idx + 1 >= schritte.length;
  const danach = typeof schritt.danach === "function" ? schritt.danach(figur) : schritt.danach;
  const frage = zaehlt(schritt);
  const tippen = schritt.art === "tippe";
  const m = masse(figur);
  const feld = feldVon(bild, figur);
  const form = (feld.x1 - feld.x0) / (feld.y1 - feld.y0);

  return (
    <div className="fv gv" role="dialog" aria-modal="true" aria-label={kapitel.titel}>
      <header className="fv-kopf">
        {kopfZurueck}
        <span className="fv-kopf-mitte">
          <span className="fv-kopf-titel">
            <span className="tabular-nums">{kapitel.nr}</span> · {kapitel.titel}
          </span>
          <span className="fv-punkte gv-punkte" aria-label={`Schritt ${idx + 1} von ${schritte.length}`} data-testid="gv-fortschritt">
            {schritte.map((s, i) => (
              <i key={s.id} data-fertig={i < idx || (i === idx && geschafft) ? "" : undefined} data-jetzt={i === idx ? "" : undefined} />
            ))}
          </span>
        </span>
        {tonKnopf}
      </header>
      <main className="fv-buehne gv-buehne" data-testid="gv-kapitel" data-schritt={schritt.id} data-art={schritt.art} data-heft={heft ? "" : undefined}>
        <section className="fv-auftrag" key={schritt.id} data-frage={frage ? "" : undefined} data-testid="gv-auftrag">
          <span className="fv-auftrag-icon" title={frage ? "Verstanden?" : "Probier aus"}>
            {tippen ? <Pointer size={18} strokeWidth={2.4} aria-hidden /> : frage ? <CircleHelp size={18} strokeWidth={2.4} aria-hidden /> : <Hand size={18} strokeWidth={2.4} aria-hidden />}
            <span className="sr-only">{frage ? "Verstanden?" : "Probier aus:"}</span>
          </span>
          <p>
            <Mathe text={schritt.text} />
          </p>
        </section>

        <div className="fv-figur">
          <div className="fv-figur-kopf">
            {bild.skizze ? (
              bild.skizze.formel && (
                <p className="fv-term gv-sk-formel" key={bild.skizze.formel.replace(/⟦.*⟧/, "▢")} data-testid="gv-sk-formel">
                  <Formel t={bild.skizze.formel} />
                </p>
              )
            ) : (
              <Leiste bild={bild} stand={figur} />
            )}
          </div>
          <div className="fv-ebene-karte gv-karte" style={{ "--gv-form": form } as CSSProperties}>
            {bild.skizze ? (
              <Skizze bild={bild} falsch={falsch} onTipp={tippeAuf} beschriftung={skizzeText(bild)} />
            ) : (
              <Dreieck bild={bild} stand={figur} falsch={falsch as Teil | null} onGriff={stelle} onTipp={tippeAuf} beschriftung={`Rechtwinkliges Dreieck, p = ${zahl(m.p)}, q = ${zahl(m.q)}, h = ${zahl(m.h)}`} />
            )}
          </div>
          {bild.knopf === "verwandeln" && (
            <button type="button" className="fv-knopf gv-wandel-knopf" data-zweit onClick={verwandle} disabled={laeuft} data-testid="gv-verwandeln">
              <Shuffle size={18} aria-hidden /> {figur.w >= 3 ? "Noch einmal ansehen" : "Verwandeln"}
            </button>
          )}
        </div>

        {heft && (
          <div className="fv-unter" ref={heftRef}>
            <Heft aufgabe={heft.aufgabe} zeilen={heft.zeilen} />
          </div>
        )}

        <div className="fv-antwort" ref={dockRef}>
          {schritt.art === "wahl" && <Wahl key={schritt.id} optionen={schritt.optionen} richtig={schritt.richtig} tipp={schritt.tipp} tipps={schritt.tipps} onRichtig={() => fertig(schritt)} onFalsch={() => daneben.current.add(schritt.id)} />}
          {schritt.art === "eingabe" && !geschafft && <Eingabe key={schritt.id} schritt={schritt} onRichtig={() => fertig(schritt)} onFalsch={() => daneben.current.add(schritt.id)} />}
          {tippen && !geschafft && tipp && (
            <Hinweis art="tipp" testid="gv-tipp">
              <Mathe text={tipp} />
            </Hinweis>
          )}
          {geschafft && (
            <div className="fv-danach" data-testid="gv-danach">
              <Hinweis art="gut">
                <Mathe text={danach} />
              </Hinweis>
              <button type="button" ref={weiterRef} className="fv-knopf" onClick={() => void weiter()} disabled={phase === "laden"} data-testid="gv-weiter">
                {letzter ? "Kapitel abschließen" : "Weiter"} <ArrowRight size={18} aria-hidden />
              </button>
              {fehler && (
                <p className="fv-fehler" role="alert">
                  {fehler}
                </p>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

/** Das Bild auf der Themenseite: das Dreieck mit dem Quadrat über der Höhe und dem Rechteck aus den Abschnitten. */
function HeldBild() {
  return (
    <svg viewBox="0 0 160 160" className="fv-held-bild gv-held-bild" aria-hidden>
      <rect x="1" y="1" width="158" height="158" rx="22" className="fv-held-papier" />
      <rect x="62" y="39.6" width="42.4" height="42.4" className="gv-held-flaeche" data-t="h" />
      <rect x="32" y="82" width="30" height="60" className="gv-held-flaeche" data-t="h" />
      <path d="M122 82A60 60 0 0 1 62 142" className="gv-held-klappe" />
      <path d="M32 82L62 39.6L122 82Z" className="gv-held-dreieck" />
      <line x1="62" y1="82" x2="62" y2="39.6" className="gv-held-s" data-t="h" />
      <line x1="32" y1="82" x2="62" y2="39.6" className="gv-held-s" data-t="b" />
      <line x1="122" y1="82" x2="62" y2="39.6" className="gv-held-s" data-t="a" />
      <line x1="32" y1="82" x2="62" y2="82" className="gv-held-s" data-t="q" />
      <line x1="62" y1="82" x2="122" y2="82" className="gv-held-s" data-t="p" />
      <text x="93" y="52" textAnchor="middle" className="gv-held-text" data-t="h">
        h²
      </text>
      <text x="47" y="117" textAnchor="middle" className="gv-held-text" data-t="h">
        p·q
      </text>
    </svg>
  );
}
