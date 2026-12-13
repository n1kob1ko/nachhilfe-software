import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Play } from "lucide-react";
import { KartenLernzettel } from "@/components/KartenLernzettel";
import * as repo from "@/lib/repo";
import { kartenLernzettel } from "@/lib/spielkarten";
import { leseLernzettel } from "@/lib/spielkarten-lernzettel";

/**
 * Der Lernzettel zu einem Satz Spielkarten in der Schüler-App (lib/spielkarten-lernzettel.ts): erst lesen, dann die
 * Fragen in „Dein Stoff“ beantworten. Nur ein Satz dieses Schülers, der im Spiel ist; jede andere id ist 404.
 */
export default async function KartenZettel({ params, searchParams }: { params: Promise<{ token: string; id: string }>; searchParams: Promise<{ von?: string }> }) {
  const { token, id } = await params;
  const { von } = await searchParams;
  const student = repo.getStudentByToken(token);
  const nr = Number(id);
  if (!student || !Number.isInteger(nr)) notFound();
  const satz = kartenLernzettel(student.id, nr);
  if (!satz) notFound();
  const { teile } = leseLernzettel(satz.lernzettel);
  const zurueck = von === "spiel" ? `/lernen/${token}/spiel?art=stoff` : `/lernen/${token}/pruefungen`;
  const ueben = `/lernen/${token}/spiel?art=stoff&satz=${satz.id}`;
  return (
    <>
      <Link href={zurueck} className="inline-flex min-h-[44px] items-center gap-1 text-[15px] font-medium text-accent">
        <ChevronLeft size={18} aria-hidden /> Zurück
      </Link>
      <p className="mt-2 text-[14px] text-ink-2">{[satz.fach, "Lernzettel"].filter(Boolean).join(" · ")}</p>
      <h1 className="mt-1 text-[22px] font-bold leading-tight">{satz.titel}</h1>
      <article className="panel mt-4 px-5 py-5 text-[16px]">
        <KartenLernzettel teile={teile} />
      </article>
      <Link href={ueben} className="btn btn-primary mt-5 inline-flex min-h-[48px] items-center gap-2" data-testid="lernzettel-ueben">
        <Play size={18} aria-hidden /> Jetzt die Fragen beantworten
      </Link>
    </>
  );
}
