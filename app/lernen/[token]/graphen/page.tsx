import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, ChevronLeft, ChevronRight, PenLine } from "lucide-react";
import { GraphBild } from "@/components/lernen/graphen/GraphBild";
import { graphenStand, graphenWahl } from "@/lib/lernspiele";
import { wienerDatum } from "@/lib/planung/zeit";
import * as repo from "@/lib/repo";
import type { Zeichnen } from "@/lib/zeichnen";

/**
 * Funktionen zeichnen (lib/graphen.ts): der Eingang mit zwei Teilen, erst die Erklärung, dann die Übungen. niko 2026-12-12:
 * „Ein Erklärungs pdf wo er lernt was das ist und dann die Übungen halt die er dort machen kann“.
 */
export default async function GraphenSeite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const student = repo.getStudentByToken(token);
  if (!student) notFound();
  const wahl = graphenWahl(student, wienerDatum());
  if (!wahl) notFound();
  const stand = graphenStand(student.id);
  const base = `/lernen/${token}`;
  return (
    <>
      <Link href={`${base}/spiele`} className="inline-flex min-h-[44px] items-center gap-1 text-[15px] font-medium text-accent">
        <ChevronLeft size={18} aria-hidden /> Spiele
      </Link>
      <p className="mt-2 text-[14px] font-semibold tracking-wide text-ink-3 uppercase">Mathematik{wahl.grund ? ` · ${wahl.grund}` : ""}</p>
      <h1 className="display mt-1 text-[28px] font-semibold">Funktionen zeichnen</h1>
      <p className="mt-2 max-w-[60ch] text-ink-2">Parabel, Hyperbel oder Wurzelfunktion: Wertetabelle ausfüllen, Graph zeichnen und am Term erkennen, welche Kurve es ist.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link href={`${base}/graphen/erklaerung`} className="panel flex flex-col px-5 py-5 transition-colors hover:border-accent" data-testid="graphen-zur-erklaerung">
          <span className="flex items-center gap-2 text-[14px] font-semibold text-accent">
            <BookOpen size={18} aria-hidden /> Schritt 1
          </span>
          <span className="mt-1 text-[20px] font-semibold">Erklärung lesen</span>
          <span className="mt-1 text-[15px] text-ink-2">Wie man einen Graphen zeichnet und woran man Gerade, Parabel, Hyperbel und Wurzelfunktion erkennt. Auch als PDF.</span>
          <span className="mt-4 rounded-xl border border-line">
            <GraphBild z={VORSCHAU} kurven={[true, { art: "hyperbel", a: 2, c: 0 }]} titel="Parabel und Hyperbel" />
          </span>
          <span className="mt-4 inline-flex items-center gap-1 font-semibold text-accent">
            Lesen <ChevronRight size={18} aria-hidden />
          </span>
        </Link>
        <Link href={`${base}/graphen/ueben`} className="panel flex flex-col px-5 py-5 transition-colors hover:border-accent" data-testid="graphen-zum-ueben">
          <span className="flex items-center gap-2 text-[14px] font-semibold text-accent">
            <PenLine size={18} aria-hidden /> Schritt 2
          </span>
          <span className="mt-1 text-[20px] font-semibold">Üben</span>
          <span className="mt-1 text-[15px] text-ink-2">Fünf Funktionen je Runde: Tabelle ausfüllen, mit Finger oder Stift zeichnen, Art erkennen. Du siehst sofort, ob es stimmt.</span>
          <span className="mt-4 text-[15px] text-ink-2" data-testid="graphen-stand">
            {stand.gezeichnet === 0 ? "Noch nicht geübt." : `${stand.gezeichnet} ${stand.gezeichnet === 1 ? "Funktion" : "Funktionen"} gezeichnet, ${stand.richtig} davon beim ersten Mal ganz richtig.`}
          </span>
          <span className="mt-auto inline-flex items-center gap-1 pt-4 font-semibold text-accent">
            {stand.gezeichnet ? "Weiter üben" : "Los geht's"} <ChevronRight size={18} aria-hidden />
          </span>
        </Link>
      </div>
    </>
  );
}

const VORSCHAU: Zeichnen = { f: { art: "parabel", a: 1, b: 0, c: -3 }, xs: [-2, -1, 0, 1, 2], x: [-4, 4], y: [-4, 4] };
