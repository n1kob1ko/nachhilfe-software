"use client";

import "../funktionen/funktionen.css";
import "./reported.css";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, CircleHelp, Hand, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { reportedStartenAction, spielBeendenAction, tabletReportedStartenAction, tabletSpielBeendenAction } from "@/app/lernspiel-actions";
import { baueKapitel, GLEICH, KAPITEL, rsKey, SPAETER, teile, zaehlt, type Kapitel, type RsStand, type Schritt } from "@/lib/reported";
import { aufTon, klang, setzeTon, tonAn } from "../klang";
import { BaueFeld, Beispiel, FindeFeld, Hinweis, SchreibFeld, WahlFeld, WerFeld, ZeitFeld, Zeile } from "./teile";

/**
 * „Reported Speech“ (lib/reported.ts, docs/lernspiele.md). niko 2026-12-09: „sie müssen auch reported speech lernen,
 * mach dazu auch ein Spiel“, am selben Tag wie „Funktionen verstehen“ und mit demselben Anspruch (hochwertig, für
 * Jahre). Darum derselbe ruhige Rahmen (funktionen.css): acht Kapitel, in jedem zuerst ausprobieren (die Hand), dann
 * „Verstanden?“ (das Fragezeichen), am Ende die Merksätze. Die Bühne ist hier ein Gespräch: links, was jemand sagt,
 * rechts, was du später darüber erzählst.
 */

type Phase = "thema" | "laden" | "kapitel" | "ende" | "zettel";

const wenigerBewegung = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const HELD_DIREKT = teile("{p|I} {z|am} tired {w|today}.");
const HELD_BERICHT = teile("She said that {p|she} {z|was} tired {w|that day}.");
/** Ein Beispiel je Kapitel für den Lernzettel */
const ZETTEL: Record<string, [string, string]> = {
  idee: ["I am hungry.", "Emma {b|said that} she was hungry."],
  person: ["{p|I} love {p|my} dog.", "Tom said that {p|he} loved {p|his} dog."],
  zurueck: ["I {z|am reading} a book.", "Mia said that she {z|was reading} a book."],
  weiter: ["I {z|lost} my keys.", "Ben said that he {z|had lost} his keys."],
  wann: ["I will call you {w|tomorrow}.", "Lily said that she would call me {w|the next day}."],
  fragen: ["Where {x|do} you {z|live}?", "Jack asked me where I {z|lived}."],
  befehle: ["{x|Don't} be late!", "Sarah told me {b|not to} be late."],
  alles: ["{p|I} {z|was} {w|here} {w|yesterday}.", "Noah said that {p|he} {z|had been} {w|there} {w|the day before}."],
};

export function Reported({ token, amTablet, stand: standAnfang, grund, zurueck: zurueckZiel }: { token: string; /** am Schüler-Tablet in der Einheit: gespielt wird für den Schüler der Einheit, ohne Link */ amTablet?: boolean; stand: RsStand; grund?: string; zurueck?: string }) {
  const zurueck = zurueckZiel ?? `/lernen/${token}/spiele`;
  // am Tablet schaltet der Weg zurück die Ansicht um (app/geraet/ansicht): ein echter Seitenwechsel, kein Link von Next
  const ZuLink = amTablet ? "a" : Link;
  const [phase, setPhase] = useState<Phase>("thema");
  const [fehler, setFehler] = useState<string | null>(null);
  /** ein Kapitel wird gerade geholt: die Seite bleibt stehen, bis es da ist */
  const [startet, setStartet] = useState<string | null>(null);
  const [ton, setTon] = useState(true);
  const [fortschritt, setFortschritt] = useState<RsStand>(standAnfang);
  const [kapitel, setKapitel] = useState<Kapitel>(KAPITEL[0]);
  const [schritte, setSchritte] = useState<Schritt[]>([]);
  const [idx, setIdx] = useState(0);
  const [geschafft, setGeschafft] = useState(false);
  const [ergebnis, setErgebnis] = useState<Map<string, string>>(new Map());
  const [rundeId, setRundeId] = useState<number | null>(null);
  const daneben = useRef(new Set<string>());
  const weiterRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setTon(tonAn());
    return aufTon(setTon);
  }, []);

  const schritt = schritte[Math.min(idx, schritte.length - 1)] as Schritt | undefined;
  const verstanden = (k: Kapitel) => fortschritt.verstanden.includes(k.id);
  const begonnen = (k: Kapitel) => fortschritt.begonnen.includes(k.id);
  const naechstes = KAPITEL.find((k) => !verstanden(k)) ?? null;
  const anzahl = KAPITEL.filter(verstanden).length;

  const starten = async (k: Kapitel) => {
    if (startet) return;
    setStartet(k.id);
    setFehler(null);
    const r = await (amTablet ? tabletReportedStartenAction(k.id) : reportedStartenAction(token, k.id)).catch(() => ({ fehler: "Keine Verbindung. Versuch es noch einmal." }));
    setStartet(null);
    if ("fehler" in r) {
      setFehler(r.fehler);
      setPhase("thema");
      return;
    }
    daneben.current = new Set();
    setKapitel(k);
    setSchritte(baueKapitel(k, Math.random));
    setIdx(0);
    setGeschafft(false);
    setErgebnis(new Map());
    setRundeId(r.rundeId);
    setPhase("kapitel");
  };

  /** `false`: keine Verbindung, nichts gespeichert. */
  const speichern = async (e: Map<string, string>) => {
    if (rundeId === null || !e.size) return true;
    try {
      const antworten = [...e.entries()].map(([key, wahl]) => ({ key, wahl }));
      const r = await (amTablet ? tabletSpielBeendenAction(rundeId, antworten) : spielBeendenAction(token, rundeId, antworten));
      if (!("fehler" in r) && r.reported) setFortschritt(r.reported);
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

  /** Ein Schritt ist geschafft: die Erklärung erscheint, der Bericht steht fertig da. */
  const fertig = (s: Schritt) => {
    if (zaehlt(s)) setErgebnis((e) => new Map(e).set(rsKey(kapitel.id, s.id), daneben.current.has(s.id) ? SPAETER : GLEICH));
    setGeschafft(true);
    zeigWeiter();
  };

  const weiter = async () => {
    if (idx + 1 < schritte.length) {
      setGeschafft(false);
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

  // ---------- Die Übersicht: Kapitel wählen ----------
  if (phase === "thema" || (!schritt && phase !== "zettel")) {
    return (
      <div className="fv rs" role="dialog" aria-modal="true" aria-label="Reported Speech">
        <header className="fv-kopf">
          <ZuLink href={zurueck} className="fv-rund treffer" aria-label="Schließen" data-testid="rs-schliessen">
            <X size={22} aria-hidden />
          </ZuLink>
          <span className="fv-kopf-titel">Englisch</span>
          {tonKnopf}
        </header>
        <main className="fv-seite" data-testid="rs-thema">
          <section className="rs-held">
            <div>
              <h1 className="fv-h1">Reported Speech</h1>
              <p className="fv-held-kurz">Erzähl weiter, was jemand gesagt hat. Dabei ändern sich drei Dinge:</p>
              <ul className="rs-legende rs-legende-gross">
                <li data-k="p">die Person</li>
                <li data-k="z">die Zeit</li>
                <li data-k="w">wann und wo</li>
              </ul>
              {grund && (
                <p className="fv-grund" data-testid="rs-grund">
                  <BookOpen size={15} aria-hidden /> {grund}
                </p>
              )}
            </div>
            <HeldBild />
          </section>

          <div className="fv-stand" data-testid="rs-stand">
            <span className="fv-stand-balken" aria-hidden>
              {KAPITEL.map((k) => (
                <i key={k.id} data-an={verstanden(k) ? "" : undefined} data-halb={begonnen(k) ? "" : undefined} />
              ))}
            </span>
            <span className="tabular-nums">
              {anzahl} von {KAPITEL.length} Kapiteln verstanden
            </span>
          </div>

          <ol className="fv-kapitel-liste staffel" data-testid="rs-kapitel-liste">
            {KAPITEL.map((k) => (
              <li key={k.id}>
                <button type="button" className="fv-kap" data-stand={verstanden(k) ? "verstanden" : begonnen(k) ? "begonnen" : "offen"} data-jetzt={naechstes?.id === k.id ? "" : undefined} disabled={startet !== null} data-laedt={startet === k.id ? "" : undefined} onClick={() => void starten(k)} data-testid={`rs-kap-${k.id}`}>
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

          <button type="button" className="fv-knopf" data-zweit onClick={() => setPhase("zettel")} data-testid="rs-zettel">
            <BookOpen size={18} aria-hidden /> Lernzettel: alle Regeln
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
    <button type="button" className="fv-rund treffer" onClick={() => void verlassen()} aria-label="Zur Übersicht" data-testid="rs-zur-uebersicht">
      <ArrowLeft size={22} aria-hidden />
    </button>
  );

  // ---------- Lernzettel ----------
  if (phase === "zettel") {
    return (
      <div className="fv rs" role="dialog" aria-modal="true" aria-label="Lernzettel">
        <header className="fv-kopf">
          {kopfZurueck}
          <span className="fv-kopf-titel">Reported Speech</span>
          {tonKnopf}
        </header>
        <main className="fv-seite" data-testid="rs-zettel-seite">
          <h1 className="fv-h1">Lernzettel</h1>
          <div className="fv-zettel staffel">
            {KAPITEL.map((k) => (
              <section key={k.id} className="fv-merke">
                <h2>
                  <span className="tabular-nums">{k.nr}</span> {k.titel}
                </h2>
                <Beispiel direkt={teile(ZETTEL[k.id][0])} bericht={teile(ZETTEL[k.id][1])} />
                <ul lang="de">
                  {k.merke.map((m) => (
                    <li key={m}>{m}</li>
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
    const danach = KAPITEL.find((k) => k.nr === kapitel.nr + 1);
    return (
      <div className="fv rs" role="dialog" aria-modal="true" aria-label="Kapitel verstanden">
        <header className="fv-kopf">
          {kopfZurueck}
          <span className="fv-kopf-titel">Reported Speech</span>
          {tonKnopf}
        </header>
        <main className="fv-seite fv-ende" data-testid="rs-ende">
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
                <li key={m}>{m}</li>
              ))}
            </ul>
          </section>
          <div className="fv-ende-knoepfe">
            {danach && (
              <button type="button" className="fv-knopf" disabled={startet !== null} onClick={() => void starten(danach)} data-testid="rs-naechstes">
                Kapitel {danach.nr}: {danach.titel} <ArrowRight size={18} aria-hidden />
              </button>
            )}
            <button type="button" className="fv-knopf" data-zweit onClick={() => setPhase("thema")} data-testid="rs-uebersicht">
              Zur Übersicht
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ---------- Im Kapitel ----------
  if (!schritt) return null;
  const letzter = idx + 1 >= schritte.length;
  const frage = zaehlt(schritt);
  const feld = {
    geschafft,
    onFertig: () => fertig(schritt),
    onFalsch: () => void daneben.current.add(schritt.id),
    danach: (
      <div className="fv-danach" data-testid="rs-danach">
        <Hinweis art="gut">{schritt.danach}</Hinweis>
        <button type="button" ref={weiterRef} className="fv-knopf" onClick={() => void weiter()} disabled={phase === "laden"} data-testid="rs-weiter">
          {letzter ? "Kapitel abschließen" : "Weiter"} <ArrowRight size={18} aria-hidden />
        </button>
        {fehler && (
          <p className="fv-fehler" role="alert">
            {fehler}
          </p>
        )}
      </div>
    ),
  };

  return (
    <div className="fv rs" role="dialog" aria-modal="true" aria-label={kapitel.titel}>
      <header className="fv-kopf">
        {kopfZurueck}
        <span className="fv-kopf-mitte">
          <span className="fv-kopf-titel">
            <span className="tabular-nums">{kapitel.nr}</span> · {kapitel.titel}
          </span>
          <span className="fv-punkte" aria-label={`Schritt ${idx + 1} von ${schritte.length}`} data-testid="rs-fortschritt">
            {schritte.map((s, i) => (
              <i key={s.id} data-fertig={i < idx || (i === idx && geschafft) ? "" : undefined} data-jetzt={i === idx ? "" : undefined} />
            ))}
          </span>
        </span>
        {tonKnopf}
      </header>
      <main className="fv-buehne rs-kapitel" data-testid="rs-kapitel" data-schritt={schritt.id} data-art={schritt.art} data-ohne-figur={schritt.art === "wahl" && !schritt.satz && !schritt.zeile ? "" : undefined}>
        <section className="fv-auftrag" key={`a-${schritt.id}`} data-frage={frage ? "" : undefined} data-testid="rs-auftrag">
          <span className="fv-auftrag-icon" title={frage ? "Verstanden?" : "Probier aus"}>
            {frage ? <CircleHelp size={18} strokeWidth={2.4} aria-hidden /> : <Hand size={18} strokeWidth={2.4} aria-hidden />}
            <span className="sr-only">{frage ? "Verstanden?" : "Probier aus:"}</span>
          </span>
          <p>{schritt.text}</p>
        </section>
        {schritt.art === "zeit" && <ZeitFeld key={`f-${schritt.id}`} schritt={schritt} {...feld} />}
        {schritt.art === "wer" && <WerFeld key={`f-${schritt.id}`} schritt={schritt} {...feld} />}
        {schritt.art === "wahl" && <WahlFeld key={`f-${schritt.id}`} schritt={schritt} {...feld} />}
        {schritt.art === "finde" && <FindeFeld key={`f-${schritt.id}`} schritt={schritt} {...feld} />}
        {schritt.art === "baue" && <BaueFeld key={`f-${schritt.id}`} schritt={schritt} {...feld} />}
        {schritt.art === "schreibe" && <SchreibFeld key={`f-${schritt.id}`} schritt={schritt} {...feld} />}
      </main>
    </div>
  );
}

/** Das Bild auf der Übersicht: ein Satz als Sprechblase, darunter derselbe Satz als Bericht, in den Farben der Bühne. */
function HeldBild() {
  return (
    <div className="rs-held-bild" aria-hidden>
      <div className="rs-reihe">
        <span className="rs-kopf">E</span>
        <div className="rs-blase">
          <p className="rs-satz" lang="en">
            <span className="rs-zeichen">“</span>
            <Zeile teile={HELD_DIREKT} />
            <span className="rs-zeichen">”</span>
          </p>
        </div>
      </div>
      <div className="rs-reihe rs-reihe-du">
        <div className="rs-blase rs-blase-du">
          <p className="rs-satz" lang="en">
            <Zeile teile={HELD_BERICHT} />
          </p>
        </div>
        <span className="rs-kopf" data-du="">
          Du
        </span>
      </div>
    </div>
  );
}
