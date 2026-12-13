import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { GraphenUeben } from "@/components/lernen/graphen/GraphenUeben";
import { istGraphenStufe, istGraphenWahl } from "@/lib/graphen";
import { graphenWahl } from "@/lib/lernspiele";
import { wienerDatum } from "@/lib/planung/zeit";
import * as repo from "@/lib/repo";

/** Üben zu „Funktionen zeichnen“ (lib/graphen.ts); `?art=parabel&stufe=2` wählt vor. */
export default async function GraphenUebenSeite({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ art?: string; stufe?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const student = repo.getStudentByToken(token);
  if (!student || !graphenWahl(student, wienerDatum())) notFound();
  const stufe = Number(sp.stufe);
  return (
    <>
      <Link href={`/lernen/${token}/graphen`} className="inline-flex min-h-[44px] items-center gap-1 text-[15px] font-medium text-accent">
        <ChevronLeft size={18} aria-hidden /> Funktionen zeichnen
      </Link>
      <h1 className="display mt-2 mb-5 text-[26px] font-semibold">Üben</h1>
      <GraphenUeben token={token} startWahl={istGraphenWahl(sp.art) ? sp.art : "alle"} startStufe={istGraphenStufe(stufe) ? stufe : 2} />
    </>
  );
}
