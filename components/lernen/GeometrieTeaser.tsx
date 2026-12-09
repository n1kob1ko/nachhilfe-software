import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { geometrieStand, geometrieWahl, GV_KAPITEL } from "@/lib/lernspiele";
import { wienerDatum } from "@/lib/planung/zeit";
import type { Student } from "@/lib/repo";
import "./spiele.css";

/**
 * Auf dem Start der Schüler-App: „Höhensatz und Kathetensatz“ (lib/geometrie.ts), solange es einen Grund gibt
 * (steht im Stoff, oder 4. Klasse und noch nicht alle Kapitel verstanden). Sonst steht hier nichts; die Kachel
 * im Tab „Spiele“ bleibt.
 */
export function GeometrieTeaser({ student, token }: { student: Student; token: string }) {
  const wahl = geometrieWahl(student, wienerDatum());
  if (!wahl?.grund) return null;
  const verstanden = geometrieStand(student.id).verstanden.length;
  return (
    <Link href={`/lernen/${token}/spiel?modus=geometrie&von=start`} className="panel mt-8 flex items-center gap-4 px-5 py-4 transition-colors hover:border-accent" data-testid="geometrie-teaser">
      <span className="sp-bio-bild sp-fv-bild sp-gv-bild shrink-0" aria-hidden>
        <svg viewBox="0 0 58 64">
          <rect x="22" y="13.5" width="18" height="18" className="sp-gv-quadrat" />
          <rect x="9" y="31.5" width="13" height="26" className="sp-gv-quadrat" />
          <path d="M9 31.5L22 13.5L48 31.5Z" className="sp-gv-dreieck" />
          <path d="M22 31.5V13.5" className="sp-gv-h" />
          <path d="M9 31.5L22 13.5M9 31.5H22" className="sp-gv-b" />
          <path d="M48 31.5L22 13.5M22 31.5H48" className="sp-gv-a" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Zum Verstehen</span>
        <span className="block text-[17px] font-semibold">Höhensatz und Kathetensatz</span>
        <span className="mt-0.5 block text-[14px] text-ink-2">
          {wahl.grund}
          {verstanden > 0 ? ` · ${verstanden} von ${GV_KAPITEL} Kapiteln verstanden` : ""}
        </span>
      </span>
      {/* am Handy braucht der lange Titel den Platz: dort nur der Pfeil */}
      <span className="hidden shrink-0 sm:block">
        <span className="btn btn-primary">
          {verstanden > 0 ? "Weiter" : "Ansehen"} <ChevronRight size={16} aria-hidden />
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3 sm:hidden" aria-hidden />
    </Link>
  );
}
