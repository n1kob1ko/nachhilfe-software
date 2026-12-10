import { Check, CircleDashed, TriangleAlert, X } from "lucide-react";
import { FARBE_WORT, naechsterSchritt, zuWenige, type Ampel, type Farbe } from "@/lib/testpaket";

const TON: Record<Farbe, string> = {
  sicher: "bg-green-wash text-green",
  wackelt: "bg-amber-wash text-amber",
  fehlt: "bg-red-wash text-red",
  offen: "bg-panel text-ink-2",
};
const BALKEN: Record<Farbe, string> = { sicher: "bg-green", wackelt: "bg-amber", fehlt: "bg-red", offen: "bg-line" };

function Zeichen({ farbe }: { farbe: Farbe }) {
  const p = { size: 14, "aria-hidden": true } as const;
  return farbe === "sicher" ? <Check {...p} /> : farbe === "wackelt" ? <TriangleAlert {...p} /> : farbe === "fehlt" ? <X {...p} /> : <CircleDashed {...p} />;
}

/** Die Farbe eines Themas als Wort mit Zeichen (nie Farbe allein). */
export function AmpelMarke({ farbe }: { farbe: Farbe }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${TON[farbe]}`} data-farbe={farbe}>
      <Zeichen farbe={farbe} /> {FARBE_WORT[farbe]}
    </span>
  );
}

const minuten = (ms: number) => (ms < 60_000 ? "unter 1 Min." : `${Math.round(ms / 60_000)} Min.`);

/**
 * Die Ampel je Thema eines Test-Pakets (lib/testpaket.ts): je Thema Wort und Zeichen, wie viele der letzten Aufgaben richtig
 * waren, und darunter in einem Satz, was als Nächstes dran ist. `kurz` zeigt nur die Marken in einer Zeile (für Listen).
 * `ohneSchritt`: der Satz entfällt, weil daneben der Test-Fahrplan den nächsten Schritt schon zeigt.
 */
export function TestAmpel({ ampel, kurz, ohneSchritt }: { ampel: Ampel; kurz?: boolean; ohneSchritt?: boolean }) {
  if (kurz) {
    return (
      <ul className="flex flex-wrap gap-1.5" aria-label="Ampel je Thema" data-testid="test-ampel-kurz">
        {ampel.themen.map((t) => (
          <li key={t.thema} className={`inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${TON[t.farbe]}`} title={`${t.thema}: ${FARBE_WORT[t.farbe]}`}>
            <Zeichen farbe={t.farbe} /> <span className="truncate">{t.thema}</span>
            <span className="sr-only">: {FARBE_WORT[t.farbe]}</span>
          </li>
        ))}
      </ul>
    );
  }
  const schritt = ohneSchritt ? "" : naechsterSchritt(ampel);
  return (
    <div className="grid gap-3" data-testid="test-ampel">
      <ul className="grid gap-2">
        {ampel.themen.map((t) => (
          <li key={t.thema} className="grid gap-1.5 rounded-xl border border-line px-3.5 py-2.5" data-testid="test-ampel-thema">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="min-w-0 flex-1 text-[15px] font-medium">{t.thema}</span>
              {t.muendlich && <span className="text-[12.5px] text-ink-3">mündlich eingeschätzt</span>}
              <AmpelMarke farbe={t.farbe} />
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-panel" aria-hidden>
              <div className={`h-full rounded-full ${BALKEN[t.farbe]}`} style={{ width: `${t.gezaehlt ? Math.max(6, Math.round((t.richtig / t.gezaehlt) * 100)) : 0}%` }} />
            </div>
            <p className="num text-[13px] text-ink-2">
              {t.gezaehlt
                ? `${t.richtig} von ${t.gezaehlt} richtig${t.bearbeitet > t.gezaehlt ? ` (die letzten ${t.gezaehlt} von ${t.bearbeitet})` : ""} · ${minuten(t.ms)}${t.hilfen ? ` · ${t.hilfen} ${t.hilfen === 1 ? "Hilfe" : "Hilfen"}` : ""}${t.weissNicht ? ` · ${t.weissNicht}× „Weiß ich nicht“` : ""} · ${t.aufgaben - t.bearbeitet} noch offen${t.probetest ? ` · im Probetest ${t.probetest.richtig} von ${t.probetest.bearbeitet} richtig` : ""}${zuWenige(t) ? " · noch zu wenige Aufgaben für sicher" : ""}`
                : t.aufgaben
                  ? `${t.aufgaben} Aufgaben, noch keine beantwortet`
                  : "dazu gibt es in diesem Paket keine Aufgabe"}
            </p>
          </li>
        ))}
      </ul>
      {schritt && (
        <p className="text-[14.5px] font-medium" data-testid="test-ampel-schritt">
          {schritt}
        </p>
      )}
    </div>
  );
}
