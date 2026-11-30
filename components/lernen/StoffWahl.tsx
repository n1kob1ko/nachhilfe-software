"use client";

import { BookOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type CSSProperties } from "react";
import { stoffWahlAction } from "@/app/lernspiel-actions";
import "./blockwerk.css";

export type StoffSatz = { id: number; titel: string; fach: string };
export type StoffSaetze = { liste: StoffSatz[]; wahl: number | "alle" };

/**
 * „Dein Stoff“ mit mehreren Sätzen Spielkarten (lib/spielkarten.ts, niko 2026-11-30): der Schüler wählt einen Satz oder
 * „Alle gemischt“. Die Wahl merkt sich der Server; sie gilt für die nächste Runde in allen Spielen mit seinen Karten.
 * `token` leer: am Tablet.
 */
export function StoffWahl({ token, saetze, n = 3 }: { token: string; saetze: StoffSaetze; n?: number }) {
  const router = useRouter();
  const [wahl, setWahl] = useState(saetze.wahl);
  const [laeuft, starte] = useTransition();
  const waehle = (w: number | "alle") => {
    if (w === wahl) return;
    setWahl(w);
    starte(async () => {
      await stoffWahlAction(token, w);
      router.refresh();
    });
  };
  const knopf = (w: number | "alle", text: string) => (
    <button key={String(w)} type="button" aria-pressed={wahl === w} disabled={laeuft} onClick={() => waehle(w)} data-testid={`stoff-wahl-${w}`}>
      {text}
    </button>
  );
  return (
    <div className="mt-4" style={{ "--n": n } as CSSProperties}>
      <p className="ls-klein flex items-center gap-1.5">
        <BookOpen size={15} aria-hidden /> Welcher Stoff?
      </p>
      <div className="bw-fragen-aus mt-2" role="group" aria-label="Welcher Stoff?" data-testid="stoff-wahl">
        {knopf("alle", "Alle gemischt")}
        {saetze.liste.map((s) => knopf(s.id, s.titel))}
      </div>
    </div>
  );
}
