import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { PrintButton } from "@/components/PrintButton";
import { bildPfad, bildPunkte, BILD_STIFT } from "@/lib/heft-bild";
import type { Strich } from "@/lib/heft";
import { lehrerSeitenUrl, seitenHoehe, type PdfHeftInfo } from "@/lib/pdf-heft-info";

/** Wie am Tablet (components/device/Heft.tsx): Heft-Einheiten 1000 breit, Schrift auf dem PDF in Blau. */
const BREITE = 1000;
const TINTE = "#1f4fd1";

type Feld = { hoehe: number; striche: Strich[] };

function Schrift({ striche, y, hoehe }: { striche: Strich[]; y: number; hoehe: number }) {
  const punkte = bildPunkte(striche);
  return (
    <svg className="ab-pdf-schrift" viewBox={`0 ${y} ${BREITE} ${hoehe}`} preserveAspectRatio="none" aria-hidden>
      <path d={bildPfad(striche)} fill="none" stroke={TINTE} strokeWidth={BILD_STIFT} strokeLinecap="round" strokeLinejoin="round" />
      {punkte.map((p, k) => (
        <circle key={k} cx={p.x} cy={p.y} r={BILD_STIFT / 2} fill={TINTE} />
      ))}
    </svg>
  );
}

/**
 * Ein eigenes PDF als Heft (lib/pdf-heft.ts) zum Drucken: die echten Seiten, 1:1 wie am Tablet, nicht die aus dem Text
 * gelesenen Aufgaben. Mit `felder` (je Seite das Feld des Hefts) steht darauf, was der Schüler geschrieben hat; was er unter
 * eine Seite geschrieben hat („Mehr Platz“), kommt als eigenes Blatt dahinter.
 */
export function PdfSeiten(p: {
  worksheetId: number;
  info: PdfHeftInfo;
  titel: string;
  back: { href: string; label: string };
  felder?: (Feld | null)[];
  ueberschrift?: string;
}) {
  const seiten = p.info.seiten.map((s, i) => {
    const h = seitenHoehe(s);
    const f = p.felder?.[i] ?? null;
    const unten = f ? f.striche.filter((st) => st.some((v, k) => k % 2 === 1 && v > h)) : [];
    const weiter = f && unten.length ? Math.max(0, f.hoehe - h) : 0;
    return { i, h, f, weiter };
  });
  return (
    <div className="ab-screen">
      <style>{`@page { size: A4 portrait; margin: 0; }`}</style>
      <aside className="ab-controls no-print" data-testid="pdf-seiten-leiste">
        <Link href={p.back.href} className="mb-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent">
          <ArrowLeft size={15} aria-hidden /> {p.back.label}
        </Link>
        <h1 className="text-[19px] font-semibold leading-snug">{p.ueberschrift ?? "Dein PDF drucken"}</h1>
        <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">
          {p.titel}: {p.info.seiten.length} {p.info.seiten.length === 1 ? "Seite" : "Seiten"}, genau wie am Tablet.
          {p.felder ? " Darauf in Blau, was geschrieben wurde." : ""}
        </p>
        <div className="mt-4 grid gap-2">
          <PrintButton label="Drucken / PDF" />
          <a href={`/material/${p.info.datei}/datei`} target="_blank" rel="noopener" className="btn btn-ghost justify-start" data-testid="pdf-seiten-original">
            <FileText size={15} aria-hidden /> Original-PDF öffnen{p.info.loesungAb ? " (mit Lösungen)" : ""}
          </a>
        </div>
      </aside>
      <main className="ab-preview">
        {seiten.map(({ i, h, f, weiter }) => (
          <div key={i} className="contents">
            <section className="ab-pdf-seite" aria-label={`Seite ${i + 1}`} data-testid="pdf-seite" style={{ aspectRatio: `${BREITE} / ${h}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- die Seite ist schon ein fertiges Bild */}
              <img src={lehrerSeitenUrl(p.worksheetId, i)} alt={`Seite ${i + 1}`} />
              {f && f.striche.length > 0 && <Schrift striche={f.striche} y={0} hoehe={h} />}
            </section>
            {f && weiter > 0 && (
              <section className="ab-pdf-seite ab-pdf-weiter" aria-label={`Unter Seite ${i + 1}`} style={{ aspectRatio: `${BREITE} / ${weiter}` }}>
                <p className="ab-pdf-weiter-titel">Weiter unter Seite {i + 1}</p>
                <Schrift striche={f.striche} y={h} hoehe={weiter} />
              </section>
            )}
          </div>
        ))}
      </main>
    </div>
  );
}
