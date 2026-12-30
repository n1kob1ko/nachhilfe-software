"use client";

import { Check, Eraser, Hand, Loader2, PenLine, Plus, Undo2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { HeftAbschnitt, HeftKontrolle, HeftVorweg } from "@/components/HeftAbschnitt";
import { MathText } from "@/components/MathText";
import type { HeftAufgabe, HeftFeld, HeftStatus, HeftUrteil, PdfHeftAnsicht, Strich } from "@/lib/heft";
import { strichPfad } from "@/lib/heft-bild";
import { maleVorlage, vorlageBild, type Vorlage } from "@/lib/zeichnen";

/** Wie lib/heft.ts (hier ohne Server-Import): Breite der Seite, Platz unter einer Aufgabe, „Mehr Platz“, höchstens. */
const BREITE = 1000;
const MEHR = 360;
const MAX_HOEHE = 2600;
/** Kästchen 5 mm, in Heft-Einheiten. */
const KAESTCHEN = 25;
/** Linien (Übungsheft in Deutsch, Englisch …): etwa 10 mm Abstand, in Heft-Einheiten. */
const LINIE = 48;
const STIFT = 2.8;
const TINTE = "#1c2740";
/** Im eigenen PDF (lib/pdf-heft.ts) schreibt der Stift blau wie eine Füllfeder: so trennt die KI Schrift und Druck. */
const TINTE_PDF = "#1f4fd1";
/** In der Verbesserung (lib/heft.ts `starteVerbesserung`) schreibt der Stift grün: so sieht die KI, was neu ist. */
const TINTE_NEU = "#0b8a3e";
/** Die Korrektur am Rand: rot wie der Rotstift der Lehrkraft. */
const ROT = "#d21f2a";
/** So breit gehen die Seiten eines PDF-Hefts beim „Fertig“ ab (wie gerendert, lib/pdf-heft-info.ts SEITE_PX). */
const PDF_SEITE_PX = 1240;
/**
 * Zoom im PDF-Heft (niko, 30.12.2026: „man sollte zoomen können“): so groß höchstens, und die Stufen der Knöpfe. Mehr als 200 %
 * nicht: die Zeichenflächen werden sonst so groß, dass ein iPad sie nicht mehr anlegt (leere Seite).
 */
const ZOOM_MAX = 2;
const ZOOM_STUFEN = [1, 1.5, 2];
/** So viele Pixel hat eine Zeichenfläche höchstens (ein iPad legt keine über ~16 Mio. an, und zehn Seiten brauchen Speicher). */
const MAX_PIXEL = 6_000_000;
/** So nah (in Heft-Einheiten) muss der Radierer an einen Strich, damit er ihn wegnimmt. */
const RADIUS = 14;

type Werkzeug = "stift" | "radierer";
/** Länger als das zählt eine Pause nicht zur Aufgabe: wer zwei Minuten nichts schreibt, macht gerade etwas anderes. */
const PAUSE_MS = 120_000;

const URTEIL: Record<HeftUrteil, { text: string; klasse: string }> = {
  richtig: { text: "Richtig", klasse: "bg-green-wash text-green" },
  teilweise: { text: "Teilweise", klasse: "bg-[#fff1dc] text-[#a35a00]" },
  falsch: { text: "Falsch", klasse: "bg-red-wash text-red" },
  offen: { text: "Wird noch angeschaut", klasse: "bg-panel text-ink-2" },
};

/**
 * **Heft am Tablet** (lib/heft.ts): eine karierte Seite, die Aufgaben untereinander, unter jeder Platz zum Rechnen. Der Stift
 * schreibt, der Finger blättert (oder schreibt, wenn „Mit Finger schreiben“ an ist). Gespeichert wird laufend; „Fertig“ macht aus
 * den Feldern Seiten (Bilder) und gibt sie ab, die KI prüft alles auf einmal.
 */
export function Heft({
  assignmentId,
  titel,
  status,
  aufgaben,
  felder: start,
  homeHref,
  linien = false,
  vorweg = "",
  kontrolle = [],
  pdf,
}: {
  assignmentId: number;
  titel: string;
  status: HeftStatus;
  aufgaben: HeftAufgabe[];
  felder: HeftFeld[];
  homeHref: string;
  linien?: boolean;
  vorweg?: string;
  kontrolle?: string[];
  /** eigenes PDF als Heft: je Feld eine Seite mit ihrem Bild */
  pdf?: PdfHeftAnsicht;
}) {
  const router = useRouter();
  const tinte = pdf ? TINTE_PDF : TINTE;
  const [felder, setFelder] = useState(start);
  const [verlauf, setVerlauf] = useState<{ i: number; striche: Strich[] }[]>([]);
  const [werkzeug, setWerkzeug] = useState<Werkzeug>("stift");
  const [finger, setFinger] = useState(false);
  const [speichern, setSpeichern] = useState<"" | "laeuft" | "ok" | "fehler">("");
  const [fragen, setFragen] = useState(false);
  const [abgeben, setAbgeben] = useState<"" | "laeuft" | string>("");
  const [basis, setBasis] = useState(0);
  // Zoom nur im PDF-Heft: die Seiten werden breiter, der Rahmen darum scrollt seitwärts
  const [zoom, setZoom] = useState(1);
  const breite = Math.round(basis * (pdf ? zoom : 1));
  const rahmen = useRef<HTMLDivElement>(null);
  const liste = useRef<HTMLDivElement>(null);
  // zwei Finger zoomen: während der Geste nur ein CSS-Zoom der Seiten (flüssig), beim Loslassen die neue Größe
  const finger2 = useRef(new Map<number, { x: number; y: number }>());
  const geste = useRef<{ pinch: { d0: number; z0: number; s: number; ox: number; oy: number; mx: number; my: number } | null }>({ pinch: null });
  const anker = useRef<{ ox: number; oy: number; f: number; mx: number; my: number } | null>(null);
  const geaendert = useRef(false);
  const offen = status === "schreibt" && abgeben !== "laeuft";

  useEffect(() => {
    try {
      setFinger(localStorage.getItem("heft-finger") === "1");
    } catch {}
  }, []);
  const fingerUmschalten = () =>
    setFinger((f) => {
      try {
        localStorage.setItem("heft-finger", f ? "0" : "1");
      } catch {}
      return !f;
    });

  useLayoutEffect(() => {
    const el = rahmen.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBasis(el.clientWidth));
    ro.observe(el);
    setBasis(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  /** Auf `z` zoomen; der Punkt (mx, my) am Bildschirm bleibt, wo er ist. */
  const zoomeAuf = useCallback(
    (z: number, mx: number, my: number) => {
      const neu = Math.min(ZOOM_MAX, Math.max(1, Math.round(z * 100) / 100));
      const el = liste.current;
      if (!el || neu === zoom) return;
      const r = el.getBoundingClientRect();
      anker.current = { ox: mx - r.left, oy: my - r.top, f: neu / zoom, mx, my };
      setZoom(neu);
    },
    [zoom],
  );
  const zoomKnopf = (richtung: 1 | -1) => {
    const r = rahmen.current?.getBoundingClientRect();
    const z = richtung > 0 ? (ZOOM_STUFEN.find((x) => x > zoom + 0.01) ?? ZOOM_MAX) : ([...ZOOM_STUFEN].reverse().find((x) => x < zoom - 0.01) ?? 1);
    zoomeAuf(z, r ? r.left + r.width / 2 : 0, window.innerHeight / 2);
  };
  useLayoutEffect(() => {
    const a = anker.current;
    const el = liste.current;
    if (!a || !el) return;
    anker.current = null;
    const r = el.getBoundingClientRect();
    if (rahmen.current) rahmen.current.scrollLeft += r.left + a.ox * a.f - a.mx;
    window.scrollBy(0, r.top + a.oy * a.f - a.my);
  }, [zoom]);

  // zwei Finger auf den Seiten (nur „Finger blättert“): auseinander = größer, zusammen = kleiner
  const abstand = () => {
    const [a, b] = [...finger2.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const gesteStart = (e: React.PointerEvent) => {
    if (!pdf || e.pointerType !== "touch" || finger) return;
    finger2.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (finger2.current.size !== 2 || !liste.current) return;
    const [a, b] = [...finger2.current.values()];
    const r = liste.current.getBoundingClientRect();
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    geste.current.pinch = { d0: Math.max(1, abstand()), z0: zoom, s: 1, ox: mx - r.left, oy: my - r.top, mx, my };
    liste.current.style.transformOrigin = `${mx - r.left}px ${my - r.top}px`;
  };
  const gesteZieht = (e: React.PointerEvent) => {
    if (!finger2.current.has(e.pointerId)) return;
    finger2.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = geste.current.pinch;
    if (!p || finger2.current.size < 2 || !liste.current) return;
    const z = Math.min(ZOOM_MAX, Math.max(1, (p.z0 * abstand()) / p.d0));
    p.s = z / p.z0;
    liste.current.style.transform = `scale(${p.s})`;
  };
  const gesteEnde = (e: React.PointerEvent) => {
    if (!finger2.current.delete(e.pointerId)) return;
    const p = geste.current.pinch;
    if (!p || finger2.current.size >= 2) return;
    geste.current.pinch = null;
    if (liste.current) {
      liste.current.style.transform = "";
      liste.current.style.transformOrigin = "";
    }
    const neu = Math.min(ZOOM_MAX, Math.max(1, Math.round(p.z0 * p.s * 100) / 100));
    if (neu !== zoom) {
      anker.current = { ox: p.ox, oy: p.oy, f: neu / zoom, mx: p.mx, my: p.my };
      setZoom(neu);
    }
  };
  // ein Finger blättert: rauf und runter mit der Seite, seitwärts im gezoomten Rahmen
  const blaettere = useCallback((dx: number, dy: number) => {
    window.scrollBy(0, dy);
    if (rahmen.current && dx) rahmen.current.scrollLeft += dx;
  }, []);

  const sichern = useCallback(
    async (f: HeftFeld[]) => {
      setSpeichern("laeuft");
      try {
        const r = await fetch(`/geraet/heft/${assignmentId}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ felder: f }) });
        setSpeichern(r.ok ? "ok" : "fehler");
      } catch {
        setSpeichern("fehler");
      }
    },
    [assignmentId],
  );

  // laufend speichern: kurz nach dem letzten Strich
  const ungesichert = useRef<HeftFeld[] | null>(null);
  useEffect(() => {
    if (!geaendert.current || !offen) return;
    ungesichert.current = felder;
    const t = setTimeout(() => {
      ungesichert.current = null;
      sichern(felder);
    }, 1200);
    return () => clearTimeout(t);
  }, [felder, offen, sichern]);

  // Das Tablet wird zugeklappt oder die Seite verlassen, bevor die 1,2 Sekunden um sind: die letzten Striche gehen trotzdem mit
  // (beim Durchspielen am 10.12.2026 waren sie sonst weg). keepalive lässt die Anfrage das Schließen der Seite überleben.
  useEffect(() => {
    const jetzt = () => {
      const f = ungesichert.current;
      if (!f) return;
      ungesichert.current = null;
      fetch(`/geraet/heft/${assignmentId}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ felder: f }), keepalive: true }).catch(() => {});
    };
    const versteckt = () => {
      if (document.visibilityState === "hidden") jetzt();
    };
    window.addEventListener("pagehide", jetzt);
    document.addEventListener("visibilitychange", versteckt);
    return () => {
      window.removeEventListener("pagehide", jetzt);
      document.removeEventListener("visibilitychange", versteckt);
    };
  }, [assignmentId]);

  // Zeit je Aufgabe (niko, 9.12.2026: „es sollte alles getracket werden“): was seit der letzten Bewegung im Heft vergangen ist, zählt
  // zu der Aufgabe, in der jetzt geschrieben wird (Lesen und Überlegen davor gehören dazu), höchstens PAUSE_MS je Strich.
  const zuletzt = useRef(0);
  useEffect(() => {
    zuletzt.current = Date.now();
  }, []);
  const aendere = (i: number, striche: Strich[], radiert = false) => {
    geaendert.current = true;
    const jetzt = Date.now();
    const dazu = Math.max(0, Math.min(PAUSE_MS, jetzt - (zuletzt.current || jetzt)));
    zuletzt.current = jetzt;
    setVerlauf((v) => [...v.slice(-80), { i, striche: felder[i].striche }]);
    setFelder((fs) => fs.map((f, j) => (j === i ? { ...f, striche, ms: (f.ms ?? 0) + dazu, ...(radiert ? { radiert: (f.radiert ?? 0) + 1 } : {}) } : f)));
  };
  const rueckgaengig = () => {
    const letzter = verlauf.at(-1);
    if (!letzter) return;
    geaendert.current = true;
    setVerlauf((v) => v.slice(0, -1));
    setFelder((fs) => fs.map((f, j) => (j === letzter.i ? { ...f, striche: letzter.striche } : f)));
  };
  const mehrPlatz = (i: number) => {
    geaendert.current = true;
    setFelder((fs) => fs.map((f, j) => (j === i ? { ...f, hoehe: Math.min(MAX_HOEHE, f.hoehe + MEHR) } : f)));
  };

  const gibAb = async () => {
    setAbgeben("laeuft");
    try {
      const seiten = pdf ? await pdfSeitenBilder(pdf.seiten, felder) : seitenBilder(titel, aufgaben, felder, linien);
      const r = await fetch(`/geraet/heft/${assignmentId}/abgeben`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ felder, seiten }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) return setAbgeben(j.error ?? "Das Abgeben hat nicht geklappt. Bitte noch einmal.");
      setAbgeben("");
      setFragen(false);
      router.refresh();
    } catch {
      setAbgeben("Keine Verbindung. Bitte noch einmal „Fertig“.");
    }
  };

  const bewertet = aufgaben.filter((a) => a.urteil);
  const richtig = bewertet.filter((a) => a.urteil === "richtig").length;
  const [verbessern, setVerbessern] = useState<"" | "laeuft" | string>("");
  const starteVerbessern = async () => {
    setVerbessern("laeuft");
    try {
      const r = await fetch(`/geraet/heft/${assignmentId}/verbessern`, { method: "POST" });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) return setVerbessern(j.error ?? "Das hat nicht geklappt. Bitte noch einmal.");
      setVerbessern("");
      router.refresh();
    } catch {
      setVerbessern("Keine Verbindung. Bitte noch einmal.");
    }
  };
  // in der Verbesserung: welche Aufgaben noch einmal dran sind
  const nochmal = pdf?.runde && pdf.runde >= 2 && status === "schreibt" ? aufgaben.filter((a) => !a.urteil).map((a) => a.nr) : [];

  return (
    <div className="grid gap-4" data-testid="heft">
      <a href={homeHref} className="inline-flex min-h-[44px] w-fit items-center text-[15px] font-medium text-ink-2">
        ← Alle Aufgaben
      </a>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.01em]">{titel}</h1>
        {offen && <span className="text-[13px] text-ink-3">{speichern === "laeuft" ? "Speichert …" : speichern === "ok" ? "Gespeichert" : speichern === "fehler" ? "Nicht gespeichert, keine Verbindung" : ""}</span>}
      </div>

      {status === "pruefen" || abgeben === "laeuft" ? (
        <p className="panel flex items-center gap-3 px-5 py-4 text-[17px] font-semibold" data-testid="heft-prueft">
          <Loader2 size={20} className="animate-spin text-accent" aria-hidden /> Abgegeben. Dein Heft wird geprüft …
        </p>
      ) : status === "geprueft" ? (
        <div className="panel grid gap-3 px-5 py-4" data-testid="heft-ergebnis">
          <p className="text-[18px] font-semibold">
            {pdf?.ergebnis
              ? `Geprüft: ${zahl(pdf.ergebnis.erreicht)} von ${zahl(pdf.ergebnis.gesamt)} Punkten${pdf.ergebnis.note ? ` · ${pdf.ergebnis.note}` : ""}`
              : `Geprüft: ${richtig} von ${aufgaben.length} richtig`}
          </p>
          {pdf?.verbessern && (
            <>
              <p className="text-[15.5px] text-ink-2">Die rot markierten Aufgaben kannst du jetzt verbessern. Schreib die Verbesserung einfach dazu, sie erscheint grün.</p>
              <button type="button" className="btn btn-primary btn-lg w-full sm:w-fit" onClick={starteVerbessern} disabled={verbessern === "laeuft"} data-testid="heft-verbessern">
                <PenLine size={19} aria-hidden /> Verbessern
              </button>
              {verbessern && verbessern !== "laeuft" && <p className="text-[15px] font-semibold text-red">{verbessern}</p>}
            </>
          )}
        </div>
      ) : status === "fehler" ? (
        <p className="panel px-5 py-4 text-[16px] text-ink-2">Abgegeben. Deine Lehrerin oder dein Lehrer schaut es gleich an.</p>
      ) : (
        <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface/95 p-2 shadow-[var(--shadow-card)] backdrop-blur" role="toolbar" aria-label="Werkzeuge">
          <Knopf an={werkzeug === "stift"} onClick={() => setWerkzeug("stift")} testid="heft-stift">
            <PenLine size={19} aria-hidden /> Stift
          </Knopf>
          <Knopf an={werkzeug === "radierer"} onClick={() => setWerkzeug("radierer")} testid="heft-radierer">
            <Eraser size={19} aria-hidden /> Radierer
          </Knopf>
          <Knopf onClick={rueckgaengig} disabled={!verlauf.length} testid="heft-zurueck">
            <Undo2 size={19} aria-hidden /> Zurück
          </Knopf>
          <span className="flex-1" />
          {pdf && <ZoomKnoepfe zoom={zoom} knopf={zoomKnopf} />}
          <Knopf an={finger} onClick={fingerUmschalten} testid="heft-finger">
            <Hand size={19} aria-hidden /> {finger ? "Finger schreibt" : "Finger blättert"}
          </Knopf>
        </div>
      )}

      <HeftVorweg text={vorweg} />
      {nochmal.length > 0 && (
        <p className="panel px-5 py-3 text-[16px] leading-relaxed" data-testid="heft-verbesserung">
          <span className="font-semibold" style={{ color: TINTE_NEU }}>Verbesserung:</span> {nochmal.length === 1 ? "Aufgabe" : "Aufgaben"} {nochmal.join(", ")}. Dein
          neuer Stift schreibt grün, das Alte bleibt stehen.
        </p>
      )}
      {pdf && <PdfErgebnis aufgaben={aufgaben} />}
      {pdf && !offen && (
        <div className="flex justify-end">
          <ZoomKnoepfe zoom={zoom} knopf={zoomKnopf} />
        </div>
      )}
      <div
        ref={rahmen}
        className={pdf ? "overflow-x-auto" : undefined}
        onPointerDownCapture={gesteStart}
        onPointerMoveCapture={gesteZieht}
        onPointerUpCapture={gesteEnde}
        onPointerCancelCapture={gesteEnde}
        data-testid="heft-rahmen"
      >
      <div ref={liste} className="grid gap-5" style={pdf && basis ? { width: breite } : undefined} data-zoom={pdf ? zoom : undefined}>
        {pdf &&
          pdf.seiten.map((seite, i) => (
            <section key={seite.url} className="overflow-hidden rounded-2xl border border-line bg-white" aria-label={`Seite ${i + 1}`} data-testid="heft-pdf-seite">
              {breite > 0 && (
                <Feld
                  feld={felder[i]}
                  breite={breite}
                  werkzeug={werkzeug}
                  finger={finger}
                  offen={offen}
                  linien={false}
                  seite={seite}
                  tinte={tinte}
                  marken={aufgaben.flatMap((a) => (a.marke && a.marke.seite === i ? [{ y: a.marke.y, text: a.marke.text }] : []))}
                  blaettere={blaettere}
                  geste={geste}
                  aendere={(s, radiert) => aendere(i, s, radiert)}
                />
              )}
              {offen && felder[i].hoehe < MAX_HOEHE && (
                <button type="button" onClick={() => mehrPlatz(i)} className="treffer flex min-h-[44px] w-full items-center justify-center gap-1.5 border-t border-line text-[14.5px] font-medium text-accent">
                  <Plus size={16} aria-hidden /> Mehr Platz unter Seite {i + 1}
                </button>
              )}
            </section>
          ))}
        {!pdf && aufgaben.map((a, i) => (
          <Fragment key={a.taskId}>
          {a.abschnitt && <HeftAbschnitt a={a.abschnitt} />}
          <section className="overflow-hidden rounded-2xl border border-line bg-white" aria-label={`Aufgabe ${a.nr}`} data-testid="heft-aufgabe">
            <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-2 text-[#16213a]">
              <p className="text-[18px] leading-relaxed whitespace-pre-line">
                <span className="mr-2 font-semibold">{a.nr}.</span>
                <MathText text={a.text} />
              </p>
              {a.urteil && (
                <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[14px] font-semibold ${URTEIL[a.urteil].klasse}`}>
                  {a.urteil === "richtig" ? <Check size={15} aria-hidden /> : a.urteil === "falsch" ? <X size={15} aria-hidden /> : null}
                  {URTEIL[a.urteil].text}
                </span>
              )}
            </div>
            {/* auch solange die Lehrkraft noch bewertet („teilweise oder falsch?“): die Zeile mit dem Fehler steht fest, wenn sie klar lesbar war */}
            {a.weg?.falsch && (a.urteil === "falsch" || a.urteil === "teilweise" || (a.urteil === "offen" && !a.weg.unsicher)) && (
              <p className="mx-4 mb-2 rounded-xl bg-red-wash px-3.5 py-2.5 text-[16px] leading-relaxed text-[#16213a]" data-testid="heft-fehlerzeile">
                <span className="font-semibold">Schau dir Zeile {a.weg.falsch} an:</span> <MathText text={a.weg.zeilen[a.weg.falsch - 1]} />
                {a.weg.grund && <span className="block text-[15px] text-ink-2">{a.weg.grund}</span>}
              </p>
            )}
            {/* Funktion zeichnen: nach dem Prüfen, was am Graphen oder an der Antwort nicht gepasst hat; sonst ein Tipp, den die Lehrkraft freigegeben hat */}
            {a.hinweis && (
              <p className="mx-4 mb-2 rounded-xl bg-[#fff1dc] px-3.5 py-2.5 text-[16px] leading-relaxed text-[#16213a]" data-testid="heft-hinweis">
                {a.hinweis}
              </p>
            )}
            {breite > 0 && <Feld feld={felder[i]} breite={breite} werkzeug={werkzeug} finger={finger} offen={offen} linien={linien} vorlage={a.vorlage} tinte={tinte} aendere={(s, radiert) => aendere(i, s, radiert)} />}
            {offen && felder[i].hoehe < MAX_HOEHE && (
              <button type="button" onClick={() => mehrPlatz(i)} className="treffer flex min-h-[44px] w-full items-center justify-center gap-1.5 border-t border-line text-[14.5px] font-medium text-accent">
                <Plus size={16} aria-hidden /> Mehr Platz
              </button>
            )}
          </section>
          </Fragment>
        ))}
      </div>
      </div>
      <HeftKontrolle punkte={kontrolle} />

      {offen &&
        (fragen ? (
          <div className="panel grid gap-3 px-5 py-4 text-center" data-testid="heft-fragen">
            <p className="text-[18px] font-semibold">Alles fertig? Dann wird dein Heft geprüft.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" className="btn btn-secondary btn-lg" onClick={() => setFragen(false)}>
                Weiter schreiben
              </button>
              <button type="button" className="btn btn-primary btn-lg" onClick={gibAb} data-testid="heft-abgeben">
                <Check size={19} aria-hidden /> Ja, abgeben
              </button>
            </div>
            {abgeben && abgeben !== "laeuft" && <p className="text-[15px] font-semibold text-red">{abgeben}</p>}
          </div>
        ) : (
          <button type="button" className="btn btn-primary btn-lg w-full !text-[18px]" onClick={() => setFragen(true)} data-testid="heft-fertig">
            <Check size={20} aria-hidden /> Fertig
          </button>
        ))}
    </div>
  );
}

function Knopf({ an = false, onClick, disabled = false, testid, children }: { an?: boolean; onClick: () => void; disabled?: boolean; testid?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={an}
      data-testid={testid}
      className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 text-[15px] font-semibold disabled:opacity-40 ${an ? "bg-accent text-white" : "text-ink-2 hover:bg-panel"}`}
    >
      {children}
    </button>
  );
}

/** Kleiner, größer und wie groß gerade: nur im PDF-Heft. Zwei Finger zoomen auch. */
function ZoomKnoepfe({ zoom, knopf }: { zoom: number; knopf: (richtung: 1 | -1) => void }) {
  return (
    <span className="inline-flex items-center gap-0.5 rounded-xl bg-panel/60" role="group" aria-label="Zoom">
      <button type="button" onClick={() => knopf(-1)} disabled={zoom <= 1} className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-ink-2 hover:bg-panel disabled:opacity-35" aria-label="Kleiner" data-testid="heft-zoom-kleiner">
        <ZoomOut size={20} aria-hidden />
      </button>
      <span className="num min-w-[3.2em] text-center text-[14px] font-semibold text-ink-2" data-testid="heft-zoom-wert">
        {Math.round(zoom * 100)} %
      </span>
      <button type="button" onClick={() => knopf(1)} disabled={zoom >= ZOOM_MAX} className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-ink-2 hover:bg-panel disabled:opacity-35" aria-label="Größer" data-testid="heft-zoom-groesser">
        <ZoomIn size={20} aria-hidden />
      </button>
    </span>
  );
}

/** Ein Feld unter einer Aufgabe: karierter (Mathe) oder linierter Hintergrund, darauf die Striche. */
function Feld({
  feld,
  breite,
  werkzeug,
  finger,
  offen,
  linien,
  vorlage,
  seite,
  tinte,
  marken = [],
  blaettere,
  geste,
  aendere,
}: {
  feld: HeftFeld;
  breite: number;
  werkzeug: Werkzeug;
  finger: boolean;
  offen: boolean;
  linien: boolean;
  vorlage?: Vorlage;
  /** eigenes PDF: das Bild der Seite oben im Feld, darunter Kästchen für „Mehr Platz“ */
  seite?: { url: string; hoehe: number };
  tinte: string;
  /** PDF-Heft nach dem Prüfen: die rote Korrektur am rechten Rand, y in Heft-Einheiten */
  marken?: { y: number; text: string }[];
  /** PDF-Heft: ein Finger blättert auch seitwärts (gezoomt), und während zwei Finger zoomen, blättert keiner */
  blaettere?: (dx: number, dy: number) => void;
  geste?: React.RefObject<{ pinch: unknown }>;
  aendere: (s: Strich[], radiert?: boolean) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Funktion zeichnen (lib/zeichnen.ts): Wertetabelle und Koordinatensystem liegen als Bild unter den Strichen, auf den Kästchen
  const vorlageUrl = useMemo(() => (vorlage ? vorlageBild(vorlage) : null), [vorlage]);
  const massstab = breite / BREITE;
  const hoehe = feld.hoehe * massstab;
  const strich = useRef<number[] | null>(null);
  const blaettern = useRef<{ id: number; x: number; y: number } | null>(null);
  const radiert = useRef<Strich[] | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    // gezoomt wird die Fläche groß: höchstens MAX_PIXEL, sonst legt das iPad sie nicht an
    const dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_PIXEL / Math.max(1, breite * hoehe)));
    c.width = Math.round(breite * dpr);
    c.height = Math.round(hoehe * dpr);
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr * massstab, 0, 0, dpr * massstab, 0, 0);
    ctx.clearRect(0, 0, BREITE, feld.hoehe);
    zeichneFeld(ctx, feld.striche, feld.alt, tinte);
  }, [feld.striche, feld.alt, feld.hoehe, breite, hoehe, massstab, tinte]);
  // in der Verbesserung schreibt der Stift grün, und das schon Geprüfte bleibt
  const stiftTinte = feld.alt != null ? TINTE_NEU : tinte;
  const alt = feld.alt ?? 0;

  // der Maßstab aus der echten Breite der Fläche (der Rand der Seite nimmt ein paar Pixel): so landet der Strich genau unter dem Stift
  const echt = (r: DOMRect) => (r.width > 0 ? r.width / BREITE : massstab);
  const punkt = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const m = echt(r);
    return [Math.round(((e.clientX - r.left) / m) * 10) / 10, Math.round(((e.clientY - r.top) / m) * 10) / 10] as const;
  };
  const radiere = (x: number, y: number) => {
    const vorher = radiert.current ?? feld.striche;
    const bleibt = vorher.filter((s, k) => k < alt || !nahe(s, x, y));
    if (bleibt.length !== vorher.length) {
      radiert.current = bleibt;
      const ctx = ref.current!.getContext("2d")!;
      ctx.clearRect(0, 0, BREITE, feld.hoehe);
      zeichneFeld(ctx, bleibt, feld.alt, tinte);
    }
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!offen) return;
    if (e.pointerType === "touch" && !finger) {
      if (!geste?.current.pinch) blaettern.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      return;
    }
    if (strich.current || radiert.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = punkt(e);
    // Radierer, oder der Radier-Knopf am Stift
    if (werkzeug === "radierer" || e.buttons === 32) {
      radiert.current = feld.striche;
      radiere(x, y);
      return;
    }
    strich.current = [x, y];
    const ctx = ref.current!.getContext("2d")!;
    stil(ctx, stiftTinte);
    ctx.beginPath();
    ctx.arc(x, y, STIFT / 2, 0, Math.PI * 2);
    ctx.fillStyle = stiftTinte;
    ctx.fill();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const b = blaettern.current;
    if (b && b.id === e.pointerId) {
      // ein zweiter Finger ist dazugekommen: jetzt wird gezoomt, nicht geblättert
      if (geste?.current.pinch) {
        blaettern.current = null;
        return;
      }
      if (blaettere) blaettere(b.x - e.clientX, b.y - e.clientY);
      else window.scrollBy(0, b.y - e.clientY);
      b.x = e.clientX;
      b.y = e.clientY;
      return;
    }
    if (radiert.current) {
      const [x, y] = punkt(e);
      radiere(x, y);
      return;
    }
    const s = strich.current;
    if (!s) return;
    const ctx = ref.current!.getContext("2d")!;
    stil(ctx, stiftTinte);
    // auch die Zwischenpunkte, die der Browser zusammenfasst: die Schrift bleibt rund
    const events = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [e.nativeEvent];
    ctx.beginPath();
    ctx.moveTo(s[s.length - 2], s[s.length - 1]);
    const r = ref.current!.getBoundingClientRect();
    const m = echt(r);
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const x = Math.round(((ev.clientX - r.left) / m) * 10) / 10;
      const y = Math.round(((ev.clientY - r.top) / m) * 10) / 10;
      s.push(x, y);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  const up = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (blaettern.current?.id === e.pointerId) {
      blaettern.current = null;
      return;
    }
    if (radiert.current) {
      const bleibt = radiert.current;
      radiert.current = null;
      if (bleibt.length !== feld.striche.length) aendere(bleibt, true);
      return;
    }
    const s = strich.current;
    strich.current = null;
    if (s) aendere([...feld.striche, s]);
  };

  return (
    <div className="relative">
      <SpiegelSchicht striche={feld.striche} hoehe={feld.hoehe} tinte={tinte} alt={feld.alt} />
      {marken.map((m, k) => (
        <span
          key={k}
          className="pointer-events-none absolute right-2 z-10 rounded-md bg-white/85 px-1.5 text-[17px] leading-tight font-bold whitespace-nowrap"
          style={{ top: Math.max(0, m.y * massstab - 2), color: ROT, fontFamily: "'Comic Sans MS', 'Segoe Print', cursive" }}
          data-testid="heft-marke"
        >
          {m.text}
        </span>
      ))}
      <canvas
        ref={ref}
        className="block w-full"
        style={{
          height: hoehe,
          touchAction: "none",
          cursor: offen ? (werkzeug === "radierer" ? "cell" : "crosshair") : "default",
          backgroundColor: "#fff",
          ...(seite
            ? {
                backgroundImage: `url("${seite.url}"), linear-gradient(#dfe6f1 1px, transparent 1px), linear-gradient(90deg, #dfe6f1 1px, transparent 1px)`,
                backgroundSize: `${breite}px ${seite.hoehe * massstab}px, ${KAESTCHEN * massstab}px ${KAESTCHEN * massstab}px, ${KAESTCHEN * massstab}px ${KAESTCHEN * massstab}px`,
                backgroundRepeat: "no-repeat, repeat, repeat",
                backgroundPosition: "0 0, 0 0, 0 0",
              }
            : linien
            ? { backgroundImage: "linear-gradient(transparent calc(100% - 1px), #c9d3e3 calc(100% - 1px))", backgroundSize: `100% ${LINIE * massstab}px` }
            : vorlageUrl && vorlage
              ? {
                  backgroundImage: `url("${vorlageUrl}"), linear-gradient(#dfe6f1 1px, transparent 1px), linear-gradient(90deg, #dfe6f1 1px, transparent 1px)`,
                  backgroundSize: `${breite}px ${vorlage.hoehe * massstab}px, ${KAESTCHEN * massstab}px ${KAESTCHEN * massstab}px, ${KAESTCHEN * massstab}px ${KAESTCHEN * massstab}px`,
                  backgroundRepeat: "no-repeat, repeat, repeat",
                  backgroundPosition: "0 0, 0 0, 0 0",
                }
              : { backgroundImage: "linear-gradient(#dfe6f1 1px, transparent 1px), linear-gradient(90deg, #dfe6f1 1px, transparent 1px)", backgroundSize: `${KAESTCHEN * massstab}px ${KAESTCHEN * massstab}px` }),
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
        data-testid="heft-feld"
      />
    </div>
  );
}

/**
 * Die Striche noch einmal als SVG, nur für „Bildschirm von …“ der Lehrkraft (niko, 12.12.2026: „es soll rechts sichtbar sein,
 * was der Schüler schreibt“). Der Spiegel (components/device/SpiegelAufnahme.tsx) überträgt die Seite als Elemente, eine
 * Zeichenfläche bleibt dort leer. Am Tablet ist die Schicht unsichtbar (`.heft-spiegel` in globals.css), die Kopie der Lehrkraft
 * blendet sie ein (components/device/SchuelerBildschirm.tsx). Je Strich ein Element: beim Schreiben geht so nur der neue
 * Strich über die Leitung. Ein Strich erscheint, sobald der Stift abhebt.
 */
function SpiegelSchicht({ striche, hoehe, tinte, alt }: { striche: Strich[]; hoehe: number; tinte: string; alt?: number }) {
  const farbe = (k: number) => (alt != null && k >= alt ? TINTE_NEU : tinte);
  return (
    <svg className="heft-spiegel" viewBox={`0 0 ${BREITE} ${hoehe}`} preserveAspectRatio="none" aria-hidden data-testid="heft-spiegel">
      {striche.map((s, k) =>
        s.length === 2 ? <circle key={k} cx={s[0]} cy={s[1]} r={STIFT / 2} fill={farbe(k)} /> : <path key={k} d={strichPfad(s)} fill="none" stroke={farbe(k)} strokeWidth={STIFT} strokeLinecap="round" strokeLinejoin="round" />,
      )}
    </svg>
  );
}

/** Die Striche eines Felds: in der Verbesserung die geprüften in der alten Farbe, die neuen grün. */
function zeichneFeld(ctx: CanvasRenderingContext2D, striche: Strich[], alt: number | undefined, tinte: string) {
  if (alt == null) return zeichne(ctx, striche, tinte);
  zeichne(ctx, striche.slice(0, alt), tinte);
  zeichne(ctx, striche.slice(alt), TINTE_NEU);
}

const zahl = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","));

function stil(ctx: CanvasRenderingContext2D, tinte = TINTE) {
  ctx.strokeStyle = tinte;
  ctx.lineWidth = STIFT;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
}

function zeichne(ctx: CanvasRenderingContext2D, striche: Strich[], tinte = TINTE) {
  stil(ctx, tinte);
  ctx.fillStyle = tinte;
  for (const s of striche) {
    if (s.length === 2) {
      ctx.beginPath();
      ctx.arc(s[0], s[1], STIFT / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(s[0], s[1]);
    for (let i = 2; i + 1 < s.length; i += 2) ctx.lineTo(s[i], s[i + 1]);
    ctx.stroke();
  }
}

function nahe(s: Strich, x: number, y: number) {
  for (let i = 0; i + 1 < s.length; i += 2) if ((s[i] - x) ** 2 + (s[i + 1] - y) ** 2 <= RADIUS * RADIUS) return true;
  return false;
}

// ---------- Seiten zum Abgeben ----------

const SEITE_MAX = 1500;
const RAND = 36;
const SCHRIFT = 24;
const ZEILE = 32;

/** Zeilen umbrechen, damit der Text auf die Seite passt. */
function umbrechen(ctx: CanvasRenderingContext2D, text: string, breite: number): string[] {
  const out: string[] = [];
  for (const absatz of text.split("\n")) {
    let zeile = "";
    for (const wort of absatz.split(/\s+/)) {
      const neu = zeile ? `${zeile} ${wort}` : wort;
      if (ctx.measureText(neu).width > breite && zeile) {
        out.push(zeile);
        zeile = wort;
      } else zeile = neu;
    }
    out.push(zeile);
  }
  return out.slice(0, 14);
}

/**
 * Die Felder als Seiten (PNG, 1000 Pixel breit): oben der Titel, je Aufgabe die Nummer, die Angabe und darunter das Feld mit den
 * Strichen. Mehrere Aufgaben teilen sich eine Seite, bis sie etwa A4-hoch ist; kein Name steht darauf.
 */
export function seitenBilder(titel: string, aufgaben: Pick<HeftAufgabe, "nr" | "text" | "abschnitt" | "vorlage">[], felder: Pick<HeftFeld, "hoehe" | "striche">[], linien = false): string[] {
  const mess = document.createElement("canvas").getContext("2d")!;
  mess.font = `${SCHRIFT}px sans-serif`;
  const bloecke = aufgaben.map((a, i) => {
    // Übungsheft: die Anweisung der Übung steht über ihrer ersten Aufgabe, damit die KI beim Lesen weiß, was verlangt war
    const u = a.abschnitt?.uebung;
    const zeilen = [...(u ? umbrechen(mess, `Übung ${u.nr}: ${u.auftrag || u.titel}`, BREITE - 2 * RAND) : []), ...umbrechen(mess, `${a.nr}. ${a.text}`, BREITE - 2 * RAND)];
    const kopf = 18 + zeilen.length * ZEILE + 8;
    return { zeilen, kopf, feld: felder[i], vorlage: a.vorlage, hoehe: kopf + felder[i].hoehe + 24 };
  });
  const KOPF = 64;
  const seiten: (typeof bloecke)[] = [];
  let jetzt: typeof bloecke = [];
  let h = KOPF;
  for (const b of bloecke) {
    if (jetzt.length && h + b.hoehe > SEITE_MAX) {
      seiten.push(jetzt);
      jetzt = [];
      h = KOPF;
    }
    jetzt.push(b);
    h += b.hoehe;
  }
  if (jetzt.length) seiten.push(jetzt);
  return seiten.map((seite, n) => {
    const hoehe = KOPF + seite.reduce((s, b) => s + b.hoehe, 0);
    const c = document.createElement("canvas");
    c.width = BREITE;
    c.height = hoehe;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, BREITE, hoehe);
    ctx.fillStyle = "#111";
    ctx.font = `600 26px sans-serif`;
    ctx.fillText(seiten.length > 1 ? `${titel} (Seite ${n + 1} von ${seiten.length})` : titel, RAND, 42);
    let y = KOPF;
    for (const b of seite) {
      ctx.fillStyle = "#111";
      ctx.font = `${SCHRIFT}px sans-serif`;
      b.zeilen.forEach((z, i) => ctx.fillText(z, RAND, y + 18 + (i + 1) * ZEILE - 8));
      const oben = y + b.kopf;
      // Kästchen oder Linien, hell, damit die Schrift vorne bleibt
      ctx.strokeStyle = "#e6ebf3";
      ctx.lineWidth = 1;
      ctx.beginPath();
      const abstand = linien ? LINIE : KAESTCHEN;
      for (let gy = linien ? LINIE : 0; gy <= b.feld.hoehe; gy += abstand) {
        const yy = oben + gy + (linien ? -0.5 : 0.5);
        ctx.moveTo(0, yy);
        ctx.lineTo(BREITE, yy);
      }
      if (!linien)
        for (let gx = 0; gx <= BREITE; gx += KAESTCHEN) {
          ctx.moveTo(gx + 0.5, oben);
          ctx.lineTo(gx + 0.5, oben + b.feld.hoehe);
        }
      ctx.stroke();
      ctx.save();
      ctx.translate(0, oben);
      // Funktion zeichnen: Tabelle und Koordinatensystem unter den Strichen, damit die Lesung sieht, wohin geschrieben wurde
      if (b.vorlage) maleVorlage(ctx, b.vorlage);
      zeichne(ctx, b.feld.striche);
      ctx.restore();
      // eine Linie zwischen den Aufgaben
      ctx.strokeStyle = "#9aa6b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y + b.hoehe - 1);
      ctx.lineTo(BREITE, y + b.hoehe - 1);
      ctx.stroke();
      y += b.hoehe;
    }
    return c.toDataURL("image/png");
  });
}

/**
 * Eigenes PDF: nach dem Prüfen oben je Aufgabe ihre Nummer und wie sie ausgegangen ist, dazu der Hinweis oder die Zeile mit dem
 * Fehler (die Aufgaben selbst stehen auf den Seiten darunter).
 */
function PdfErgebnis({ aufgaben }: { aufgaben: HeftAufgabe[] }) {
  const mit = aufgaben.filter((a) => a.urteil || a.hinweis);
  if (!mit.length) return null;
  return (
    <ul className="panel grid divide-y divide-line px-4" data-testid="heft-pdf-ergebnis">
      {mit.map((a) => (
        <li key={a.taskId} className="grid gap-1.5 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[17px] font-semibold">
              {/^\d/.test(a.nr) ? `Aufgabe ${a.nr}` : a.nr}
              {a.punkte && a.punkte.erreicht != null && (
                <span className="ml-2 font-bold" style={{ color: ROT }}>
                  {zahl(a.punkte.erreicht)} von {zahl(a.punkte.max)} P
                </span>
              )}
            </span>
            {a.urteil && (
              <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[14px] font-semibold ${URTEIL[a.urteil].klasse}`}>
                {a.urteil === "richtig" ? <Check size={15} aria-hidden /> : a.urteil === "falsch" ? <X size={15} aria-hidden /> : null}
                {URTEIL[a.urteil].text}
              </span>
            )}
          </div>
          {a.weg?.falsch && (a.urteil === "falsch" || a.urteil === "teilweise") ? (
            <p className="rounded-xl bg-red-wash px-3.5 py-2 text-[15.5px] leading-relaxed text-[#16213a]">
              <span className="font-semibold">Schau dir Zeile {a.weg.falsch} an:</span> <MathText text={a.weg.zeilen[a.weg.falsch - 1]} />
              {a.weg.grund && <span className="block text-[14.5px] text-ink-2">{a.weg.grund}</span>}
            </p>
          ) : (
            // ein kurzer Hinweis, was nicht passt (ohne die Lösung): dann kann der Schüler selbst verbessern
            a.weg?.grund &&
            (a.urteil === "falsch" || a.urteil === "teilweise") && <p className="rounded-xl bg-red-wash px-3.5 py-2 text-[15.5px] leading-relaxed text-[#16213a]">{a.weg.grund}</p>
          )}
          {a.hinweis && <p className="rounded-xl bg-[#fff1dc] px-3.5 py-2 text-[15.5px] leading-relaxed text-[#16213a]">{a.hinweis}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Ein Bild laden (dieselbe Adresse wie am Bildschirm, also aus dem Speicher des Browsers). */
function ladeBild(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, nein) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => nein(new Error("Eine Seite ließ sich nicht laden."));
    img.src = url;
  });
}

/**
 * Eigenes PDF: je Seite ein Bild zum Abgeben (PNG, so breit wie gerendert): die gedruckte Seite, darunter die Kästchen von
 * „Mehr Platz“, darauf die Schrift in Blau. Kein Name steht darauf (das hat die Lehrkraft beim Hochladen bestätigt).
 */
export async function pdfSeitenBilder(seiten: { url: string; hoehe: number }[], felder: Pick<HeftFeld, "hoehe" | "striche" | "alt">[]): Promise<string[]> {
  const k = PDF_SEITE_PX / BREITE;
  const out: string[] = [];
  for (let i = 0; i < seiten.length; i++) {
    const f = felder[i];
    const c = document.createElement("canvas");
    c.width = PDF_SEITE_PX;
    c.height = Math.round(f.hoehe * k);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(k, k);
    // Kästchen nur unter der Seite
    if (f.hoehe > seiten[i].hoehe) {
      ctx.strokeStyle = "#e6ebf3";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let y = seiten[i].hoehe; y <= f.hoehe; y += KAESTCHEN) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(BREITE, y + 0.5);
      }
      for (let x = 0; x <= BREITE; x += KAESTCHEN) {
        ctx.moveTo(x + 0.5, seiten[i].hoehe);
        ctx.lineTo(x + 0.5, f.hoehe);
      }
      ctx.stroke();
    }
    ctx.drawImage(await ladeBild(seiten[i].url), 0, 0, BREITE, seiten[i].hoehe);
    zeichneFeld(ctx, f.striche, f.alt, TINTE_PDF);
    out.push(c.toDataURL("image/png"));
  }
  return out;
}
