"use client";

import "./funktionen.css";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, CircleHelp, Hand, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { funktionenStartenAction, spielBeendenAction, tabletFunktionenStartenAction, tabletSpielBeendenAction } from "@/app/lernspiel-actions";
import { baueKapitel, bildVon, fvKey, geradenTipp, GLEICH, SPAETER, termText, THEMEN, trifft, zaehlt, type FvStand, type Gerade, type Griff, type Kapitel, type Schritt, type Stand } from "@/lib/funktionen";
import { aufTon, klang, setzeTon, tonAn } from "../klang";
import { vibriere } from "../SpielTeile";
import { Ebene } from "./Ebene";
import { Formel, Hinweis, Maschine, Mathe, Regler, Tabelle, TermLeiste, Wahl } from "./teile";

/**
 * „Funktionen verstehen“ (lib/funktionen.ts, docs/lernspiele.md). niko 2026-12-09: „es soll wirklich nur zum
 * Verstehen dienen, also jedes Thema getrennt“ und hochwertig, für Jahre. Darum keine Punkte, keine Zeit, kein Jubel:
 * eine ruhige helle Seite, eine große Figur zum Anfassen, daneben ein Auftrag nach dem anderen. Zuerst ausprobieren
 * (die Hand), dann „Verstanden?“ (das Fragezeichen), am Ende die Merksätze des Kapitels.
 */

type Phase = "thema" | "laden" | "kapitel" | "ende" | "zettel";

const wenigerBewegung = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Funktionen({ token, amTablet, stand: standAnfang, grund, zurueck: zurueckZiel }: { token: string; /** am Schüler-Tablet in der Einheit: gespielt wird für den Schüler der Einheit, ohne Link */ amTablet?: boolean; stand: FvStand; grund?: string; zurueck?: string }) {
  const zurueck = zurueckZiel ?? `/lernen/${token}/spiele`;
  // am Tablet schaltet der Weg zurück die Ansicht um (app/geraet/ansicht): ein echter Seitenwechsel, kein Link von Next
  const ZuLink = amTablet ? "a" : Link;
  const thema = THEMEN[0];
  const [phase, setPhase] = useState<Phase>("thema");
  const [fehler, setFehler] = useState<string | null>(null);
  /** ein Kapitel wird gerade geholt: die Seite bleibt stehen, bis es da ist */
  const [startet, setStartet] = useState<string | null>(null);
  const [ton, setTon] = useState(true);
  const [fortschritt, setFortschritt] = useState<FvStand>(standAnfang);
  const [kapitel, setKapitel] = useState<Kapitel>(thema.kapitel[0]);
  const [schritte, setSchritte] = useState<Schritt[]>([]);
  const [idx, setIdx] = useState(0);
  const [figur, setFigurRoh] = useState<Stand>(thema.kapitel[0].start);
  const [spur, setSpur] = useState<number[]>([]);
  const [geschafft, setGeschafft] = useState(false);
  const [tipp, setTipp] = useState<string | null>(null);
  const [versuche, setVersuche] = useState(0);
  const [falsch, setFalsch] = useState<Gerade | null>(null);
  const [loesung, setLoesung] = useState(false);
  const [ergebnis, setErgebnis] = useState<Map<string, string>>(new Map());
  const [rundeId, setRundeId] = useState<number | null>(null);
  const daneben = useRef(new Set<string>());
  const figurJetzt = useRef(figur);
  const gleitet = useRef(0);
  const weiterRef = useRef<HTMLButtonElement | null>(null);

  const setFigur = (s: Stand) => {
    figurJetzt.current = s;
    setFigurRoh(s);
  };

  useEffect(() => {
    setTon(tonAn());
    return aufTon(setTon);
  }, []);
  useEffect(() => () => cancelAnimationFrame(gleitet.current), []);

  const schritt = schritte[Math.min(idx, schritte.length - 1)] as Schritt | undefined;
  const id = (k: Kapitel) => `${thema.id}:${k.id}`;
  const verstanden = (k: Kapitel) => fortschritt.verstanden.includes(id(k));
  const begonnen = (k: Kapitel) => fortschritt.begonnen.includes(id(k));
  const naechstes = thema.kapitel.find((k) => !verstanden(k)) ?? null;
  const anzahl = thema.kapitel.filter(verstanden).length;

  /** Die Figur gleitet zu neuen Werten (nach einer richtigen Antwort): 0,45 s, ohne Überschwingen. */
  const gleite = (ziel: Partial<Stand> | undefined) => {
    if (!ziel) return;
    const von = figurJetzt.current;
    const bis = { ...von, ...ziel };
    cancelAnimationFrame(gleitet.current);
    if (wenigerBewegung()) return setFigur(bis);
    const t0 = performance.now();
    const los = (t: number) => {
      const p = Math.min(1, (t - t0) / 450);
      const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
      const mix = (a: number, b: number) => a + (b - a) * e;
      setFigur(p === 1 ? bis : { k: mix(von.k, bis.k), d: mix(von.d, bis.d), x: mix(von.x, bis.x), a: mix(von.a, bis.a), b: mix(von.b, bis.b) });
      if (p < 1) gleitet.current = requestAnimationFrame(los);
    };
    gleitet.current = requestAnimationFrame(los);
  };

  const beginne = (s: Schritt, vorher: Stand) => {
    cancelAnimationFrame(gleitet.current);
    setFigur({ ...vorher, ...s.setze });
    setGeschafft(false);
    setTipp(null);
    setVersuche(0);
    setFalsch(null);
    setLoesung(false);
  };

  const starten = async (k: Kapitel) => {
    if (startet) return;
    setStartet(k.id);
    setFehler(null);
    const r = await (amTablet ? tabletFunktionenStartenAction(thema.id, k.id) : funktionenStartenAction(token, thema.id, k.id)).catch(() => ({ fehler: "Keine Verbindung. Versuch es noch einmal." }));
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
    setSpur([]);
    setErgebnis(new Map());
    setRundeId(r.rundeId);
    beginne(neu[0], k.start);
    setPhase("kapitel");
  };

  /** `false`: keine Verbindung, nichts gespeichert. */
  const speichern = async (e: Map<string, string>) => {
    if (rundeId === null || !e.size) return true;
    try {
      const antworten = [...e.entries()].map(([key, wahl]) => ({ key, wahl }));
      const r = await (amTablet ? tabletSpielBeendenAction(rundeId, antworten) : spielBeendenAction(token, rundeId, antworten));
      if (!("fehler" in r) && r.funktionen) setFortschritt(r.funktionen);
      return true;
    } catch {
      return false;
    }
  };

  // jede neue Seite und jeder neue Schritt beginnt oben
  useEffect(() => {
    document.querySelector<HTMLElement>(".fv > main")?.scrollTo(0, 0);
  }, [phase, idx, kapitel.id]);

  const zeigWeiter = () => setTimeout(() => weiterRef.current?.scrollIntoView({ behavior: wenigerBewegung() ? "auto" : "smooth", block: "nearest" }), 80);

  /** Ein Schritt ist geschafft: die Erklärung erscheint, die Figur zeigt, was gemeint war. */
  const fertig = (s: Schritt) => {
    if (zaehlt(s)) setErgebnis((e) => new Map(e).set(fvKey(thema.id, kapitel.id, s.id), daneben.current.has(s.id) ? SPAETER : GLEICH));
    setGeschafft(true);
    setTipp(null);
    setFalsch(null);
    setLoesung(false);
    gleite(s.zeige);
    zeigWeiter();
  };

  /** Ein Griff oder Regler hat einen neuen Wert. `ende`: der Finger ist weg (oder es war ein Tipp, eine Taste). */
  const stelle = (g: Griff, w: number, ende: boolean) => {
    if (!schritt) return;
    const vorher = figurJetzt.current;
    const neu = { ...vorher, [g]: w };
    if (w !== vorher[g]) {
      setFigur(neu);
      klang.raste(g === "k" ? w * 2 : w);
      vibriere(6);
      if (falsch) setFalsch(null);
    }
    let besucht = spur;
    if (g === "x" && ende && !spur.includes(w)) {
      besucht = [...spur, w];
      setSpur(besucht);
    }
    if (schritt.art === "tun" && !geschafft && ende && schritt.fertig(neu, besucht)) {
      klang.verstanden();
      fertig(schritt);
    }
  };

  const pruefen = () => {
    if (!schritt || schritt.art !== "einstellen") return;
    const ist = figurJetzt.current;
    if (trifft(ist, schritt.ziel)) {
      klang.richtig();
      fertig(schritt);
      return;
    }
    klang.nochNicht();
    vibriere(40);
    daneben.current.add(schritt.id);
    setTipp(geradenTipp(schritt.ziel, ist, schritt.modus));
    setVersuche((v) => v + 1);
    // wer die eigene Gerade nicht sieht (Ablesen, Tabelle), bekommt sie jetzt gezeigt
    if (!bildVon(kapitel, schritt, false).gerade) setFalsch({ k: ist.k, d: ist.d });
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
      <div className="fv" role="dialog" aria-modal="true" aria-label={thema.titel}>
        <header className="fv-kopf">
          <ZuLink href={zurueck} className="fv-rund treffer" aria-label="Schließen" data-testid="fv-schliessen">
            <X size={22} aria-hidden />
          </ZuLink>
          <span className="fv-kopf-titel">Funktionen verstehen</span>
          {tonKnopf}
        </header>
        <main className="fv-seite" data-testid="fv-thema">
          <section className="fv-held">
            <div className="fv-held-text">
              <h1>{thema.titel}</h1>
              <p className="fv-held-term">
                <Formel t={thema.term} />
              </p>
              <p className="fv-held-kurz">
                Zieh an der Geraden und schau, was mit Term und Tabelle passiert. <span data-g="k">k</span> ist die Steigung, <span data-g="d">d</span> der Abschnitt auf der y-Achse.
              </p>
              {grund && (
                <p className="fv-grund" data-testid="fv-grund">
                  <BookOpen size={15} aria-hidden /> {grund}
                </p>
              )}
            </div>
            <HeldBild />
          </section>

          <div className="fv-stand" data-testid="fv-stand">
            <span className="fv-stand-balken" aria-hidden>
              {thema.kapitel.map((k) => (
                <i key={k.id} data-an={verstanden(k) ? "" : undefined} data-halb={begonnen(k) ? "" : undefined} />
              ))}
            </span>
            <span className="tabular-nums">
              {anzahl} von {thema.kapitel.length} Kapiteln verstanden
            </span>
          </div>

          <ol className="fv-kapitel-liste staffel" data-testid="fv-kapitel-liste">
            {thema.kapitel.map((k) => (
              <li key={k.id}>
                <button type="button" className="fv-kap" data-stand={verstanden(k) ? "verstanden" : begonnen(k) ? "begonnen" : "offen"} data-jetzt={naechstes?.id === k.id ? "" : undefined} disabled={startet !== null} data-laedt={startet === k.id ? "" : undefined} onClick={() => void starten(k)} data-testid={`fv-kap-${k.id}`}>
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

          <button type="button" className="fv-knopf" data-zweit onClick={() => setPhase("zettel")} data-testid="fv-zettel">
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
    <button type="button" className="fv-rund treffer" onClick={() => void verlassen()} aria-label="Zur Übersicht" data-testid="fv-zur-uebersicht">
      <ArrowLeft size={22} aria-hidden />
    </button>
  );

  // ---------- Lernzettel ----------
  if (phase === "zettel") {
    return (
      <div className="fv" role="dialog" aria-modal="true" aria-label="Lernzettel">
        <header className="fv-kopf">
          {kopfZurueck}
          <span className="fv-kopf-titel">{thema.titel}</span>
          {tonKnopf}
        </header>
        <main className="fv-seite" data-testid="fv-zettel-seite">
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
      <div className="fv" role="dialog" aria-modal="true" aria-label="Kapitel verstanden">
        <header className="fv-kopf">
          {kopfZurueck}
          <span className="fv-kopf-titel">{thema.titel}</span>
          {tonKnopf}
        </header>
        <main className="fv-seite fv-ende" data-testid="fv-ende">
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
              <button type="button" className="fv-knopf" disabled={startet !== null} onClick={() => void starten(danach)} data-testid="fv-naechstes">
                Kapitel {danach.nr}: {danach.titel} <ArrowRight size={18} aria-hidden />
              </button>
            )}
            <button type="button" className="fv-knopf" data-zweit onClick={() => setPhase("thema")} data-testid="fv-uebersicht">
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
  if (geschafft && zaehlt(schritt)) bild = { ...bild, griffe: schritt.nachBild?.griffe ?? [], regler: schritt.nachBild?.regler ?? [] };
  const letzter = idx + 1 >= schritte.length;
  const danach = typeof schritt.danach === "function" ? schritt.danach(figur) : schritt.danach;
  const frage = zaehlt(schritt);

  return (
    <div className="fv" role="dialog" aria-modal="true" aria-label={kapitel.titel}>
      <header className="fv-kopf">
        {kopfZurueck}
        <span className="fv-kopf-mitte">
          <span className="fv-kopf-titel">
            <span className="tabular-nums">{kapitel.nr}</span> · {kapitel.titel}
          </span>
          <span className="fv-punkte" aria-label={`Schritt ${idx + 1} von ${schritte.length}`} data-testid="fv-fortschritt">
            {schritte.map((s, i) => (
              <i key={s.id} data-fertig={i < idx || (i === idx && geschafft) ? "" : undefined} data-jetzt={i === idx ? "" : undefined} />
            ))}
          </span>
        </span>
        {tonKnopf}
      </header>
      <main className="fv-buehne" data-testid="fv-kapitel" data-schritt={schritt.id} data-art={schritt.art}>
        <section className="fv-auftrag" key={schritt.id} data-frage={frage ? "" : undefined} data-testid="fv-auftrag">
          <span className="fv-auftrag-icon" title={frage ? "Verstanden?" : "Probier aus"}>
            {frage ? <CircleHelp size={18} strokeWidth={2.4} aria-hidden /> : <Hand size={18} strokeWidth={2.4} aria-hidden />}
            <span className="sr-only">{frage ? "Verstanden?" : "Probier aus:"}</span>
          </span>
          <p>
            <Mathe text={schritt.text} />
          </p>
        </section>

        <div className="fv-figur">
          <div className="fv-figur-kopf">
            <TermLeiste bild={bild} stand={figur} />
            {bild.maschine && <Maschine g={bild.festTerm ?? figur} x={figur.x} />}
          </div>
          <div className="fv-ebene-karte">
            <Ebene bild={bild} stand={figur} spur={kapitel.bild.tabelle === "spur" ? spur : []} geist={loesung && schritt.art === "einstellen" ? schritt.ziel : null} falsch={falsch} onGriff={stelle} beschriftung={`Koordinatensystem${bild.gerade ? `, Gerade ${termText(figur.k, figur.d)}` : ""}`} />
          </div>
        </div>

        {(bild.tabelle !== "aus" || bild.regler.length > 0) && (
          <div className="fv-unter">
            <Tabelle bild={bild} stand={figur} spur={spur} />
            {bild.regler.length > 0 && (
              <div className="fv-regler-reihe">
                {bild.regler.map((g) => (
                  <Regler key={g} g={g} stand={figur} bild={bild} onWert={(w) => stelle(g, w, true)} />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="fv-antwort">
          {schritt.art === "wahl" && <Wahl key={schritt.id} optionen={schritt.optionen} richtig={schritt.richtig} tipp={schritt.tipp} tipps={schritt.tipps} onRichtig={() => fertig(schritt)} onFalsch={() => daneben.current.add(schritt.id)} />}
          {schritt.art === "einstellen" && !geschafft && (
            <>
              {tipp && (
                <Hinweis art="tipp" testid="fv-tipp">
                  <Mathe text={tipp} />
                </Hinweis>
              )}
              <div className="fv-knopf-reihe">
                <button type="button" className="fv-knopf" onClick={pruefen} data-testid="fv-pruefen">
                  Prüfen
                </button>
                {versuche >= 2 && !loesung && (
                  <button type="button" className="fv-knopf" data-zweit onClick={() => setLoesung(true)} data-testid="fv-loesung">
                    Lösung zeigen
                  </button>
                )}
              </div>
            </>
          )}
          {geschafft && (
            <div className="fv-danach" data-testid="fv-danach">
              <Hinweis art="gut">
                <Mathe text={danach} />
              </Hinweis>
              <button type="button" ref={weiterRef} className="fv-knopf" onClick={() => void weiter()} disabled={phase === "laden"} data-testid="fv-weiter">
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

/** Das Bild auf der Themenseite: eine Gerade mit ihrem Steigungsdreieck (k) und dem Abschnitt (d), in den Farben der Figur. */
function HeldBild() {
  const linien = [20, 44, 68, 92, 116, 140];
  return (
    <svg viewBox="0 0 160 160" className="fv-held-bild" aria-hidden>
      <rect x="1" y="1" width="158" height="158" rx="22" className="fv-held-papier" />
      <g className="fv-gitter">
        {linien.map((p) => (
          <line key={`x${p}`} x1={p} y1="12" x2={p} y2="148" />
        ))}
        {linien.map((p) => (
          <line key={`y${p}`} x1="12" y1={p} x2="148" y2={p} />
        ))}
      </g>
      <g className="fv-achse">
        <line x1="10" y1="116" x2="150" y2="116" />
        <line x1="44" y1="150" x2="44" y2="10" />
      </g>
      <line x1="44" y1="116" x2="44" y2="92" className="fv-dmarke" />
      <path d="M68 68 L92 68 L92 20 Z" className="fv-dreieck-flaeche" />
      <line x1="68" y1="68" x2="92" y2="68" className="fv-dreieck-laenge" />
      <line x1="92" y1="68" x2="92" y2="20" className="fv-dreieck-hoehe" />
      <line x1="14" y1="152" x2="112" y2="-20" className="fv-linie fv-linie-schatten" pathLength={1} />
      <line x1="14" y1="152" x2="112" y2="-20" className="fv-linie fv-linie-haupt" pathLength={1} />
      <text x="100" y="48" className="fv-mass fv-mass-k">
        k
      </text>
      <text x="26" y="108" className="fv-mass fv-mass-d">
        d
      </text>
      <circle cx="44" cy="92" r="6.5" className="fv-held-knopf" data-g="d" />
      <circle cx="68" cy="68" r="4" className="fv-held-punkt" />
    </svg>
  );
}
