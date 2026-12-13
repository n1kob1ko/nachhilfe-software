import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { graphenStand, graphenWahl } from "@/lib/lernspiele";
import { wienerDatum } from "@/lib/planung/zeit";
import type { Student } from "@/lib/repo";
import "./spiele.css";

/**
 * Auf dem Start der Schüler-App: „Funktionen zeichnen“ (lib/graphen.ts), solange es einen Grund gibt (steht im Stoff, oder
 * Mathematik ab der 9. Schulstufe und noch keine zehn Funktionen ganz richtig gezeichnet). Sonst steht es nur im Tab „Spiele“.
 */
export function GraphenTeaser({ student, token }: { student: Student; token: string }) {
  const wahl = graphenWahl(student, wienerDatum());
  if (!wahl?.start) return null;
  const stand = graphenStand(student.id);
  return (
    <Link href={`/lernen/${token}/graphen`} className="panel mt-8 flex items-center gap-4 px-5 py-4 transition-colors hover:border-accent" data-testid="graphen-teaser">
      <span className="sp-bio-bild sp-fv-bild shrink-0" aria-hidden>
        <svg viewBox="0 0 58 64">
          <path d="M9 12h40M9 22h40M9 32h40M9 42h40M9 52h40M9 8v48M19 8v48M29 8v48M39 8v48M49 8v48" className="sp-fv-gitter" />
          <path d="M5 42h48M29 4v56" className="sp-fv-achse" />
          <path d="M13 10Q29 74 45 10" className="sp-fv-linie" />
          <path d="M33 10Q35 35 52 37" className="sp-fv-linie" style={{ stroke: "#ee7a1e" }} />
          <path d="M25 58Q23 47 6 46" className="sp-fv-linie" style={{ stroke: "#ee7a1e" }} />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold tracking-wide text-ink-3 uppercase">Erklärung und Übungen</span>
        <span className="block text-[17px] font-semibold">Funktionen zeichnen</span>
        <span className="mt-0.5 block text-[14px] text-ink-2">
          {wahl.grund ?? "Parabel, Hyperbel, Wurzelfunktion"}
          {stand.gezeichnet > 0 ? ` · ${stand.richtig} von ${stand.gezeichnet} ganz richtig` : ""}
        </span>
      </span>
      <span className="hidden shrink-0 sm:block">
        <span className="btn btn-primary">
          {stand.gezeichnet > 0 ? "Weiter" : "Ansehen"} <ChevronRight size={16} aria-hidden />
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3 sm:hidden" aria-hidden />
    </Link>
  );
}
