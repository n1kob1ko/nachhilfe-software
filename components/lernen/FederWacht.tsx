"use client";

import "./federwacht.css";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { federwachtMerkenAction } from "@/app/lernspiel-actions";
import type { FederStand } from "@/lib/federwacht";

/**
 * Federwacht (lib/federwacht.ts; niko 2026-12-11, „Nur das Spiel“): nikos Vogel-Spiel, unverändert. Es läuft in einem
 * Rahmen über der ganzen Seite (public/spiele/federwacht/index.html), mit eigenem Menü, eigenen Tönen und eigener Pause;
 * die App gibt ihm nur drei Dinge (public/spiele/federwacht/host.js liest sie aus `window.__federwacht`):
 *
 * - `schluessel`: der Speicher am Gerät ist je Schüler ein eigener (mehrere Kinder teilen sich ein Tablet),
 * - `stand`: der Spielstand vom Server; das Spiel nimmt den neueren von Gerät und Server (`geloescht`: am Server
 *   gelöscht, die Kopie am Gerät gilt nicht mehr),
 * - `merken` und `schliessen`: Spielstand an den Server, und „Zurück“ im Menü des Spiels führt zu den Spielen.
 *
 * Keine Fragen, kein Lernstand, keine Bestenliste. Gespeichert wird hintereinander, immer der neueste Stand; schlägt es
 * fehl (kein Netz, Update), bleibt die Kopie am Gerät und geht beim nächsten Öffnen hoch.
 */

/** Ändert sich etwas an den Dateien des Spiels, lädt der Rahmen sie mit dieser Nummer frisch. */
const DATEIEN = "1";

type Bruecke = { schluessel: string; stand: FederStand | null; geloescht: number; merken: (wert: unknown, sofort?: boolean) => void; schliessen: () => void };
declare global {
  interface Window {
    __federwacht?: Bruecke;
  }
}

export function FederWacht({
  token,
  schluessel,
  stand,
  geloescht = 0,
  zurueck,
  amTablet = false,
}: {
  /** der geheime Link des Schülers; leer am Tablet */
  token: string;
  /** je Schüler ein eigener Speicher am Gerät */
  schluessel: string;
  stand: FederStand | null;
  /** wann der Spielstand am Server gelöscht wurde (ms): eine ältere Kopie am Gerät gilt dann nicht mehr */
  geloescht?: number;
  /** wohin „Zurück“ im Menü des Spiels führt */
  zurueck: string;
  amTablet?: boolean;
}) {
  const router = useRouter();
  const [bereit, setBereit] = useState(false);
  const rahmen = useRef<HTMLIFrameElement | null>(null);
  // der Stand vom Laden der Seite: ein späteres Neurechnen der Seite tauscht ihn dem laufenden Spiel nicht aus
  const anfang = useRef({ schluessel, stand, geloescht });

  useEffect(() => {
    let wartet: unknown;
    let laeuft: Promise<void> | null = null;
    const schicken = (): Promise<void> => {
      if (laeuft) return laeuft;
      laeuft = (async () => {
        while (wartet !== undefined) {
          const wert = wartet;
          wartet = undefined;
          try {
            await federwachtMerkenAction(token, schluessel, wert);
          } catch {
            // kein Netz oder ein Update: das Gerät hat den Stand, beim nächsten Öffnen geht er hoch
          }
        }
        laeuft = null;
      })();
      return laeuft;
    };
    const schliessen = () => {
      // erst speichern (höchstens kurz warten), dann zurück zu den Spielen
      void Promise.race([schicken(), new Promise((r) => setTimeout(r, 1500))]).then(() => {
        if (amTablet) window.location.assign(zurueck);
        else {
          router.push(zurueck);
          router.refresh();
        }
      });
    };
    window.__federwacht = {
      ...anfang.current,
      merken: (wert) => {
        wartet = wert;
        void schicken();
      },
      schliessen,
    };
    setBereit(true);
    // das Spiel liegt über der Seite: die Seite darunter rollt nicht mit
    const alt = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = alt;
      delete window.__federwacht;
    };
  }, [token, schluessel, zurueck, amTablet, router]);

  // Tippen im Spiel zählt als Tätigkeit der Seite: sonst lädt sie nach einem Update mitten in der Runde neu
  // (components/NeueVersion.tsx sieht nur, was außerhalb des Rahmens passiert)
  const geladen = () => {
    const dok = rahmen.current?.contentDocument;
    if (!dok) return;
    const aktiv = () => window.dispatchEvent(new Event("dreamstudy-aktiv"));
    dok.addEventListener("pointerdown", aktiv, true);
    dok.addEventListener("keydown", aktiv, true);
    rahmen.current?.focus();
  };

  return (
    <div className="fw-rahmen" role="dialog" aria-modal="true" aria-label="Spiel Federwacht" data-spiegel-nicht="" data-testid="federwacht">
      {bereit && <iframe ref={rahmen} src={`/spiele/federwacht/index.html?v=${DATEIEN}`} title="Federwacht" onLoad={geladen} allow="autoplay" data-testid="federwacht-rahmen" />}
    </div>
  );
}
