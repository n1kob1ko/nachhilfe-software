import { Lightbulb, Target } from "lucide-react";
import { fettStuecke, type ZettelTeil } from "@/lib/spielkarten-lernzettel";

function Text({ text }: { text: string }) {
  return (
    <>
      {fettStuecke(text).map((s, i) =>
        s.fett ? (
          <b key={i} className="font-semibold">
            {s.text}
          </b>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

/**
 * Der Lernzettel eines Satzes Spielkarten (lib/spielkarten-lernzettel.ts): in der Schüler-App vor dem Quiz und als
 * Vorschau im Editor der Lehrkraft. Bilder auf weißem Grund, damit die Zeichnungen auch im Dunkelmodus lesbar sind.
 */
export function KartenLernzettel({ teile }: { teile: ZettelTeil[] }) {
  return (
    <div className="grid gap-3 leading-relaxed [overflow-wrap:anywhere]" data-testid="karten-lernzettel">
      {teile.map((t, i) => {
        switch (t.art) {
          case "titel":
            return (
              <h2 key={i} className="mt-6 text-[1.35em] font-bold leading-tight text-accent first:mt-0">
                <Text text={t.text} />
              </h2>
            );
          case "ueberschrift":
            return (
              <h3 key={i} className="mt-4 border-t border-line pt-4 text-[1.1em] font-semibold first:mt-0 first:border-0 first:pt-0">
                <Text text={t.text} />
              </h3>
            );
          case "absatz":
            return (
              <p key={i}>
                <Text text={t.text} />
              </p>
            );
          case "liste": {
            const Tag = t.nummeriert ? "ol" : "ul";
            return (
              <Tag key={i} className={`grid gap-1 pl-6 ${t.nummeriert ? "list-decimal" : "list-disc"}`}>
                {t.punkte.map((p, k) => (
                  <li key={k} className={p.tief ? "ml-5 list-[circle]" : undefined}>
                    <Text text={p.text} />
                  </li>
                ))}
              </Tag>
            );
          }
          case "kasten":
            return (
              <p key={i} className={`flex items-start gap-2 rounded-lg px-3 py-2 ${t.ton === "merke" ? "bg-amber-wash" : "bg-green-wash"}`}>
                {t.ton === "merke" ? <Lightbulb size={18} className="mt-1 shrink-0 text-amber" aria-hidden /> : <Target size={18} className="mt-1 shrink-0 text-green" aria-hidden />}
                <span>
                  <b className="font-semibold">{t.titel}: </b>
                  <Text text={t.text} />
                </span>
              </p>
            );
          case "bild":
            return (
              <figure key={i} className="grid gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element -- Bilder aus public/spiele, Größe unbekannt */}
                <img src={t.src} alt={t.text || "Abbildung"} className="w-full rounded-lg border border-line bg-white p-2" loading="lazy" />
                {t.text && <figcaption className="text-[0.9em] text-ink-2">{t.text}</figcaption>}
              </figure>
            );
        }
      })}
    </div>
  );
}
