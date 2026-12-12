"use client";

import { useState } from "react";
import { LESEFRAGEN, LESEMETHODE } from "@/lib/kurzgeschichten";

/**
 * Erst verstehen, dann schreiben (lib/kurzgeschichten.ts): neben jedem Text zur Interpretation die Lesemethode in vier
 * Schritten und die vier Lesefragen zum mündlichen Beantworten (niko, 12.12.2026: das Textverständnis kommt vor dem
 * Schreiben). Eine Geschichte aus der Sammlung bringt ihre eigenen Verständnisfragen mit; die Lehrkraft bekommt deren
 * Musterantworten (hinter „Musterantworten zeigen“), das Gerät des Schülers nur die Fragen.
 */
export function Verstaendnis({ fragen }: { fragen: { frage: string; antwort?: string }[] }) {
  const [zeigen, setZeigen] = useState(false);
  const mitAntworten = fragen.some((f) => f.antwort);
  return (
    <details className="ti-box mt-4" data-testid="verstaendnis">
      <summary className="ti-summary">Erst verstehen: Lesemethode und {LESEFRAGEN.length + fragen.length} Fragen</summary>
      <ol className="mt-2 grid list-decimal gap-1 pl-5 text-[14px] text-ink-2">
        {LESEMETHODE.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className="mt-3 text-[14px] font-semibold">Beantworte die Fragen zuerst mündlich, dann schreib.</p>
      <ol className="mt-2 grid list-decimal gap-1 pl-5 text-[14.5px]" data-testid="lesefragen">
        {LESEFRAGEN.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ol>
      {fragen.length > 0 && <p className="mt-3 text-[14px] font-semibold">Zu diesem Text</p>}
      {mitAntworten && (
        <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setZeigen((z) => !z)} aria-pressed={zeigen} data-testid="musterantworten">
          {zeigen ? "Musterantworten ausblenden" : "Musterantworten zeigen"}
        </button>
      )}
      {fragen.length > 0 && (
        <ol className="mt-2 grid list-decimal gap-2 pl-5 text-[14.5px]">
          {fragen.map((f) => (
            <li key={f.frage}>
              {f.frage}
              {zeigen && f.antwort && <p className="mt-0.5 text-[13.5px] text-ink-2">{f.antwort}</p>}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
