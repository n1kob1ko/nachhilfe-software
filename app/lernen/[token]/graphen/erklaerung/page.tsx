import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DruckKnopf } from "@/components/lernen/graphen/DruckKnopf";
import { Erklaerung } from "@/components/lernen/graphen/Erklaerung";
import { graphenWahl } from "@/lib/lernspiele";
import { wienerDatum } from "@/lib/planung/zeit";
import * as repo from "@/lib/repo";

/** Die Erklärung zu „Funktionen zeichnen“ (components/lernen/graphen/Erklaerung.tsx), zum Lesen und als PDF. */
export default async function GraphenErklaerung({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const student = repo.getStudentByToken(token);
  if (!student || !graphenWahl(student, wienerDatum())) notFound();
  const base = `/lernen/${token}/graphen`;
  return (
    <>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={base} className="inline-flex min-h-[44px] items-center gap-1 text-[15px] font-medium text-accent">
          <ChevronLeft size={18} aria-hidden /> Funktionen zeichnen
        </Link>
        <DruckKnopf />
      </div>
      <div className="mt-4">
        <Erklaerung />
      </div>
      <div className="no-print mt-10 flex flex-wrap gap-3">
        <Link href={`${base}/ueben`} className="btn btn-primary btn-lg" data-testid="graphen-jetzt-ueben">
          Jetzt üben <ChevronRight size={18} aria-hidden />
        </Link>
        <DruckKnopf />
      </div>
    </>
  );
}
