import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { PrintButton } from "@/components/PrintButton";
import { bildPfad, bildPunkte, BILD_STIFT } from "@/lib/heft-bild";
import type { Strich } from "@/lib/heft";
import { lehrerSeitenUrl, seitenHoehe, type PdfHeftInfo } from "@/lib/pdf-heft-info";

/** Wie am Tablet (components/device/Heft.tsx): Heft-Einheiten 1000 breit, Schrift auf dem PDF in Blau. */
const BREITE = 1000;
const TINTE = "#1f4fd1";
/** die Verbesserung (lib/heft.ts `starteVerbesserung`) in Grün, die Korrektur in Rot */
const TINTE_NEU = "#0b8a3e";
const ROT = "#d21f2a";

type Feld = { hoehe: number; striche: Strich[]; alt?: number };

function Schrift({ striche, y, hoehe, alt }: { striche: Strich[]; y: number; hoehe: number; alt?: number }) {
  const teile = alt != null ? [{ s: striche.slice(0, alt), t: TINTE }, { s: striche.slice(alt), t: TINTE_NEU }] : [{ s: striche, t: TINTE }];
  return (
    <svg className="ab-pdf-schrift" viewBox={`0 ${y} ${BREITE} ${hoehe}`} preserveAspectRatio="none" aria-hidden>
      {teile.map(({ s, t }, n) => (
        <g key={n}>
          <path d={bildPfad(s)} fill="none" stroke={t} strokeWidth={BILD_STIFT} strokeLinecap="round" strokeLinejoin="round" />
          {bildPunkte(s).map((p, k) => (
            <circle key={k} cx={p.x} cy={p.y} r={BILD_STIFT / 2} fill={t} />
          ))}
        </g>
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
  /** nach dem Prüfen: die rote Korrektur am Rand je Aufgabe (Seite 0 = erste, y in Heft-Einheiten) und die Punkte oben */
  marken?: { seite: number; y: number; text: string }[];
  summe?: string;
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
          {p.marken?.length ? " In Rot die Korrektur." : ""}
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
            <section className="ab-pdf-seite" aria-label={`Seite ${i + 1}`} data-testid="pdf-seite" style={{ aspectRatio: `${BREITE} / ${h}`, position: "relative" }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- die Seite ist schon ein fertiges Bild */}
              <img src={lehrerSeitenUrl(p.worksheetId, i)} alt={`Seite ${i + 1}`} />
              {f && f.striche.length > 0 && <Schrift striche={f.striche} y={0} hoehe={h} alt={f.alt} />}
              {i === 0 && p.summe && (
                <span style={{ position: "absolute", top: "1.2%", right: "3%", color: ROT, fontWeight: 700, fontSize: "15pt", fontFamily: "'Comic Sans MS', 'Segoe Print', cursive" }} data-testid="pdf-summe">
                  {p.summe}
                </span>
              )}
              {(p.marken ?? [])
                .filter((m) => m.seite === i && m.y < h)
                .map((m, k) => (
                  <span
                    key={k}
                    style={{ position: "absolute", top: `${(m.y / h) * 100}%`, right: "2.5%", color: ROT, fontWeight: 700, fontSize: "13pt", whiteSpace: "nowrap", fontFamily: "'Comic Sans MS', 'Segoe Print', cursive" }}
                    data-testid="pdf-marke"
                  >
                    {m.text}
                  </span>
                ))}
            </section>
            {f && weiter > 0 && (
              <section className="ab-pdf-seite ab-pdf-weiter" aria-label={`Unter Seite ${i + 1}`} style={{ aspectRatio: `${BREITE} / ${weiter}` }}>
                <p className="ab-pdf-weiter-titel">Weiter unter Seite {i + 1}</p>
                <Schrift striche={f.striche} y={h} hoehe={weiter} alt={f.alt} />
              </section>
            )}
          </div>
        ))}
      </main>
    </div>
  );
}
