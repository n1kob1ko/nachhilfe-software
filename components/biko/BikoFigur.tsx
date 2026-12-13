"use client";

import { useEffect, useRef, useState } from "react";

export type BikoLage = "hoert-zu" | "denkt" | "spricht";

const LAGEN: BikoLage[] = ["hoert-zu", "denkt", "spricht"];
const TEXT: Record<BikoLage, string> = { "hoert-zu": "Biko hört zu", denkt: "Biko denkt nach", spricht: "Biko spricht" };

/** So lange „spricht“ Biko nach einer neuen Meldung: grob so lange, wie man zum Lesen braucht (wie auf /chef im Biko-Bot). */
export const sprechDauerMs = (text: string) => Math.min(8000, Math.max(3000, text.length * 45));

/**
 * Biko im Anzug (niko, 12.12.2026: das Aussehen aus dem Biko-Bot, „es sollen Animationen da sein“). Die Bilder liegen in
 * public/brand/biko/ und sind die verkleinerten Kopien von /chef im Biko-Bot (Originale dort unter bilder/biko/chef/): ein
 * Standbild und drei stumme Schleifen von 3 Sekunden.
 *
 * - `lage`: was Biko gerade tut. „hoert-zu“ = wartet (auf das Kind oder auf dich), „denkt“ = arbeitet (die KI läuft).
 * - `sagt`: Bikos neueste Meldung. Kommt eine neue dazu, „spricht“ Biko ein paar Sekunden und kehrt dann zu `lage` zurück.
 *   Beim Öffnen der Seite spricht Biko nur, wenn die Meldung eben erst kam.
 * - Bei „weniger Bewegung“ (Einstellung des Geräts) bleibt das Standbild.
 *
 * Nur auf Seiten der Lehrkraft. Am Schüler-Tablet gibt es Biko nicht.
 */
export function BikoFigur({ lage = "hoert-zu", sagt = null, groesse = 72, className = "" }: { lage?: Exclude<BikoLage, "spricht">; sagt?: { id: number; text: string; at: string } | null; groesse?: number; className?: string }) {
  const figur = useRef<HTMLSpanElement>(null);
  const zuletzt = useRef<number | null>(null);
  const [sprichtBis, setSprichtBis] = useState(0);
  const [ruhig, setRuhig] = useState(false);

  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const lies = () => setRuhig(m.matches);
    lies();
    m.addEventListener("change", lies);
    return () => m.removeEventListener("change", lies);
  }, []);

  // eine neue Meldung: sprechen. Beim ersten Mal nur, wenn sie jünger ist als ihre Sprechdauer.
  useEffect(() => {
    if (!sagt) return;
    const erste = zuletzt.current === null;
    if (zuletzt.current === sagt.id) return;
    zuletzt.current = sagt.id;
    const dauer = sprechDauerMs(sagt.text);
    const rest = erste ? Date.parse(sagt.at) + dauer - Date.now() : dauer;
    if (!(rest > 500)) return;
    setSprichtBis(Date.now() + Math.min(rest, dauer));
  }, [sagt]);

  useEffect(() => {
    if (!sprichtBis) return;
    const t = setTimeout(() => setSprichtBis(0), Math.max(0, sprichtBis - Date.now()));
    return () => clearTimeout(t);
  }, [sprichtBis]);

  const zeigt: BikoLage = sprichtBis ? "spricht" : lage;

  // nur die Schleife, die zu sehen ist, läuft
  useEffect(() => {
    const el = figur.current;
    if (!el) return;
    const spiele = () => {
      el.querySelectorAll("video").forEach((v) => {
        if (v.dataset.art === zeigt && !ruhig) void v.play().catch(() => undefined);
        else v.pause();
      });
    };
    spiele();
    // iPhones starten stumme Videos manchmal erst nach der ersten Berührung
    document.addEventListener("pointerdown", spiele, { once: true });
    return () => document.removeEventListener("pointerdown", spiele);
  }, [zeigt, ruhig]);

  return (
    <span ref={figur} className={`biko-figur ${className}`} style={{ width: groesse, height: groesse }} data-zeigt={ruhig ? "still" : zeigt} data-testid="biko-figur" role="img" aria-label={TEXT[zeigt]}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/biko/biko-chef.jpg" alt="" width={360} height={360} draggable={false} />
      {!ruhig && LAGEN.map((art) => <video key={art} data-art={art} src={`/brand/biko/${art}.mp4`} muted loop playsInline preload={art === zeigt ? "auto" : "metadata"} tabIndex={-1} aria-hidden />)}
    </span>
  );
}
