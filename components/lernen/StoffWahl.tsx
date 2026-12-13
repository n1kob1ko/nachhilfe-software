"use client";

import { BookOpen, ChevronRight, FileText } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type CSSProperties } from "react";
import { stoffWahlAction } from "@/app/lernspiel-actions";
import "./blockwerk.css";

export type StoffSatz = { id: number; titel: string; fach: string; lesen?: boolean };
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

/**
 * „Lernzettel lesen“ am Anfang von „Dein Stoff“ (lib/spielkarten-lernzettel.ts): erst lesen, dann die Fragen. Ein Link je
 * Satz mit Lernzettel, der gerade gespielt wird (der gewählte oder bei „Alle gemischt“ alle). Nur in der Schüler-App:
 * am Tablet (`token` leer) gibt es die Seite nicht.
 */
export function StoffLesen({ token, saetze, n = 3 }: { token: string; saetze: StoffSaetze; n?: number }) {
  if (!token) return null;
  const dran = saetze.liste.filter((s) => s.lesen && (saetze.wahl === "alle" || saetze.wahl === s.id));
  if (!dran.length) return null;
  return (
    <div className="mt-4 grid gap-2" style={{ "--n": n } as CSSProperties} data-testid="stoff-lesen">
      {dran.map((s) => (
        <Link key={s.id} href={`/lernen/${token}/stoff/${s.id}?von=spiel`} className="ls-lesen treffer">
          <FileText size={20} aria-hidden />
          <span>
            <b>Zuerst lesen</b>
            <small>Lernzettel{dran.length > 1 || saetze.liste.length > 1 ? `: ${s.titel}` : ""}</small>
          </span>
          <ChevronRight size={18} aria-hidden />
        </Link>
      ))}
    </div>
  );
}
