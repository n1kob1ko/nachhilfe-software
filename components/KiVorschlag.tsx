"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

// what this tab has already asked for: a list that refreshes itself (or shows twice on a page) asks once per answer
const gefragt = new Set<number>();

async function hole(ids: number[], neu = false): Promise<boolean> {
  try {
    const r = await fetch("/api/antwort-vorschlag", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, neu }) });
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * Holt die KI-Vorschläge, die in „Zu bewerten“ noch fehlen (lib/antwort-vorschlag.ts), und lädt die Liste neu, sobald sie da
 * sind. Zeigt selbst nichts: die Zeilen sagen „KI sieht sich die Antwort an“. Bewerten geht währenddessen wie immer.
 */
export function VorschlagLader({ ids }: { ids: number[] }) {
  const router = useRouter();
  const key = ids.join(",");
  useEffect(() => {
    const neu = key ? key.split(",").map(Number).filter((id) => !gefragt.has(id)) : [];
    if (!neu.length) return;
    neu.forEach((id) => gefragt.add(id));
    let weg = false;
    void hole(neu).then((ok) => {
      // not reached (offline, a deploy): the next visit of the list asks again
      if (!ok) neu.forEach((id) => gefragt.delete(id));
      if (ok && !weg) router.refresh();
    });
    return () => {
      weg = true;
    };
  }, [key, router]);
  return null;
}

/** „Noch einmal“ neben „Kein KI-Vorschlag“: fragt die KI für diese eine Antwort erneut. */
export function VorschlagNochmal({ attemptId }: { attemptId: number }) {
  const router = useRouter();
  const [laeuft, setLaeuft] = useState(false);
  return (
    <button
      type="button"
      disabled={laeuft}
      onClick={async () => {
        setLaeuft(true);
        await hole([attemptId], true);
        router.refresh();
        setLaeuft(false);
      }}
      className="inline-flex min-h-[32px] items-center gap-1 font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline pointer-coarse:min-h-[44px]"
    >
      <RefreshCw size={13} className={laeuft ? "animate-spin" : ""} aria-hidden />
      {laeuft ? "KI wird gefragt …" : "Noch einmal"}
    </button>
  );
}
