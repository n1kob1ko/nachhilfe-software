"use client";

import { ArrowRight, Check, CircleHelp, Lightbulb, Loader2, Send } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { bikoAntwortAction, bikoNichtVerstandenAction, bikoWeiterAction } from "@/app/biko-unterricht-actions";
import { SchuelerDeck } from "@/components/praesentation/SchuelerDeck";
import type { TabletSicht } from "@/lib/biko-unterricht";

/**
 * Was das Schüler-Tablet zeigt, solange „Biko unterrichtet“ an ist (lib/biko-unterricht.ts) und gerade keine Übung offen ist: der
 * Schritt der Erklärung (Folie und Text), die Frage dazu mit Antwortfeld, die Rückmeldung, ein Denkanstoß oder die Lösung.
 *
 * niko, 11.12.2026: „der schüler soll ja nichts von Biko mitbekommen“. Darum steht hier **nichts von Biko**: keine Figur, kein
 * Name, keine Stimme, kein „ich“. Die Seite sieht aus wie jede Seite der App („Erklärung“, „Frage“). Die erwartete Antwort kommt
 * erst nach dem Auflösen auf diese Seite.
 */
export function Lernschritt({ sicht, deck }: { sicht: TabletSicht; deck: { praesId: number; title: string; src: string; origin: string | null; folie: number } | null }) {
  const [pending, start] = useTransition();
  const [was, setWas] = useState<"weiter" | "antwort" | "nochmal" | null>(null);
  const [antwort, setAntwort] = useState("");
  const versuche = sicht.art === "schritt" ? sicht.versuche : [];

  // nach einer Antwort ist das Feld wieder leer
  useEffect(() => setAntwort(""), [versuche.length, sicht.art === "schritt" ? sicht.nr : 0]);

  const tu = (art: "weiter" | "antwort" | "nochmal", f: () => Promise<void>) => {
    if (pending) return;
    setWas(art);
    start(async () => {
      await f();
    });
  };

  if (sicht.art !== "schritt") {
    return (
      <section className="grid gap-5" data-testid={`schritt-${sicht.art}`}>
        <div className="panel px-6 py-6">
          {sicht.art === "uebung" ? (
            <p className="text-[21px] leading-relaxed">Deine {sicht.titel === "Kurztest" ? "Aufgaben vom Kurztest warten" : "Übung wartet"} auf dich.</p>
          ) : (
            <p className="text-[21px] leading-relaxed whitespace-pre-line" aria-live="polite">
              {sicht.text}
            </p>
          )}
          {sicht.art === "warten" && (
            <p className="mt-4 flex items-center gap-2 text-[15px] text-ink-2">
              <Loader2 size={17} className="animate-spin" aria-hidden /> Es geht von selbst weiter.
            </p>
          )}
        </div>
        {sicht.art === "pause" && (
          <button type="button" onClick={() => tu("weiter", bikoWeiterAction)} disabled={pending} className="btn btn-primary btn-lg min-h-[60px] w-full !text-[19px]" data-testid="schritt-weiter">
            {pending ? <Loader2 size={20} className="animate-spin" aria-hidden /> : <ArrowRight size={20} aria-hidden />} Weiter
          </button>
        )}
        {sicht.art === "uebung" && (
          <a href={`/geraet/ansicht?zu=aufgabe:${sicht.assignmentId}`} className="btn btn-primary btn-lg min-h-[60px] w-full !text-[19px]" data-testid="schritt-zur-uebung">
            <ArrowRight size={20} aria-hidden /> Zur Übung
          </a>
        )}
      </section>
    );
  }

  const offen = Boolean(sicht.frage) && !sicht.geloest;
  return (
    <section className="grid gap-5" aria-label="Erklärung" data-testid="schritt">
      <p className="flex items-center gap-2.5 text-[14.5px] text-ink-2" data-testid="schritt-nr">
        {sicht.von <= 12 ? (
          <span className="flex gap-1" aria-hidden>
            {Array.from({ length: sicht.von }, (_, i) => (
              <span key={i} className={`h-2 w-6 rounded-full ${i < sicht.nr ? "bg-accent" : "bg-line"}`} />
            ))}
          </span>
        ) : (
          // eine lange Präsentation (bis 60 Folien): ein Balken statt 60 Striche, die breiter wären als das Tablet
          <span className="h-2 w-44 shrink-0 overflow-hidden rounded-full bg-line" aria-hidden>
            <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.round((sicht.nr / sicht.von) * 100)}%` }} />
          </span>
        )}
        Schritt <span className="num">{sicht.nr}</span> von <span className="num">{sicht.von}</span>
      </p>
      {deck && <SchuelerDeck praesId={deck.praesId} title={deck.title} src={deck.src} deckOrigin={deck.origin} folie={deck.folie} alles />}
      <div className="panel px-6 py-6">
        <h2 className="text-[24px] leading-tight font-semibold tracking-[-0.01em]" data-testid="schritt-titel">
          {sicht.titel}
        </h2>
        {sicht.text && (
          <p className="mt-3 text-[20px] leading-relaxed whitespace-pre-line" data-testid="schritt-text">
            {sicht.text}
          </p>
        )}
        {sicht.nochmal.map((t, i) => (
          <div key={i} className="mt-4 rounded-xl bg-accent-wash px-4 py-3" data-testid="schritt-nochmal-text">
            <p className="text-[13.5px] font-semibold text-accent">Noch einmal, anders erklärt</p>
            <p className="mt-0.5 text-[19px] leading-relaxed whitespace-pre-line">{t}</p>
          </div>
        ))}
      </div>

      {sicht.frage && (
        <div className="panel grid gap-4 px-6 py-6" data-testid="schritt-frage">
          <div>
            <p className="text-[14px] font-semibold text-accent">Frage</p>
            <p className="mt-1 text-[22px] leading-snug font-semibold whitespace-pre-line">{sicht.frage}</p>
          </div>
          {versuche.map((v, i) => (
            <div key={i} className="grid gap-2" data-testid="schritt-versuch">
              <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-panel px-4 py-2.5 text-[18px]">{v.antwort}</p>
              <div
                className={`max-w-[92%] rounded-2xl rounded-bl-md px-4 py-3 text-[18px] leading-relaxed ${v.urteil === "richtig" ? "bg-green-wash" : v.urteil === "teilweise" ? "bg-amber-wash" : "bg-red-wash"}`}
                data-testid={`schritt-urteil-${v.urteil}`}
              >
                <p className={`flex items-center gap-1.5 text-[14px] font-semibold ${v.urteil === "richtig" ? "text-green" : v.urteil === "teilweise" ? "text-amber" : "text-red"}`}>
                  {v.urteil === "richtig" && <Check size={16} aria-hidden />}
                  {v.urteil === "richtig" ? "Richtig" : v.urteil === "teilweise" ? "Fast" : "Noch nicht"}
                </p>
                <p className="mt-0.5">{v.rueckmeldung}</p>
                {v.tipp && (
                  <p className="mt-2 flex gap-2 text-[17px]">
                    <Lightbulb size={19} className="mt-1 shrink-0 text-amber" aria-hidden /> {v.tipp}
                  </p>
                )}
              </div>
            </div>
          ))}
          {sicht.loesung && (
            <p className="rounded-xl border border-line px-4 py-3 text-[18px] leading-relaxed whitespace-pre-line" data-testid="schritt-loesung">
              <span className="font-semibold text-green">Die Antwort: </span>
              {sicht.loesung}
            </p>
          )}
          {offen && (
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const text = antwort.trim();
                if (text) tu("antwort", () => bikoAntwortAction(text));
              }}
            >
              <label className="sr-only" htmlFor="schritt-antwort">
                Deine Antwort
              </label>
              <textarea
                id="schritt-antwort"
                value={antwort}
                onChange={(e) => setAntwort(e.target.value)}
                rows={2}
                maxLength={1500}
                placeholder={versuche.length ? "Versuch es noch einmal …" : "Schreib hier deine Antwort …"}
                className="input min-h-[84px] w-full !text-[19px]"
                disabled={pending}
                data-testid="schritt-antwort"
              />
              <button className="btn btn-primary btn-lg min-h-[60px] w-full !text-[19px]" disabled={pending || !antwort.trim()} data-testid="schritt-senden">
                {pending && was === "antwort" ? <Loader2 size={20} className="animate-spin" aria-hidden /> : <Send size={20} aria-hidden />}
                {pending && was === "antwort" ? "Antwort wird geprüft …" : "Antwort senden"}
              </button>
            </form>
          )}
        </div>
      )}

      {!offen && (
        <button type="button" onClick={() => tu("weiter", bikoWeiterAction)} disabled={pending} className="btn btn-primary btn-lg min-h-[60px] w-full !text-[19px]" data-testid="schritt-weiter">
          {pending && was === "weiter" ? <Loader2 size={20} className="animate-spin" aria-hidden /> : <ArrowRight size={20} aria-hidden />}
          {sicht.letzter ? "Verstanden: zu den Übungen" : "Verstanden: weiter"}
        </button>
      )}
      {sicht.darfNochmal && (
        <button type="button" onClick={() => tu("nochmal", bikoNichtVerstandenAction)} disabled={pending} className="btn btn-ghost min-h-[52px] w-full !text-[17px]" data-testid="schritt-nicht-verstanden">
          {pending && was === "nochmal" ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <CircleHelp size={18} aria-hidden />}
          {pending && was === "nochmal" ? "Einen Moment …" : "Das habe ich nicht verstanden"}
        </button>
      )}
    </section>
  );
}
