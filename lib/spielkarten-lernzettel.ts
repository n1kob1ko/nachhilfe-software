/**
 * Der Lernzettel zu einem Satz Spielkarten (lib/spielkarten.ts): was der Schüler liest, bevor er die Fragen beantwortet
 * (niko 2026-12-13, Bio-Test mit Fragenkatalog: „damit er das lernen kann und dann selbst die fragen beantworten
 * muss“). Die Lehrkraft schreibt ihn als einfachen Text unter die Karten; die Schüler-App zeigt ihn unter „Lernzettel
 * lesen“ am Anfang von „Dein Stoff“ und bei „Deine Unterlagen“.
 *
 * So wird der Text gelesen, Zeile für Zeile:
 * - `## Überschrift` beginnt einen Abschnitt (`# …` ist eine Überschrift über allem).
 * - `- Punkt` oder `* Punkt` ist ein Listenpunkt, `1. Punkt` ein nummerierter; zwei Leerzeichen davor rücken ihn ein.
 * - `Merke: …`, `Tipp: …` und `Test-Tipp: …` stehen als Kasten da.
 * - `Bild: /spiele/… | Beschriftung` zeigt ein Bild, nur aus `public/spiele/` (die Schüler-App lädt es ohne Anmeldung).
 * - `**fett**` ist fett. Eine leere Zeile beginnt einen neuen Absatz.
 *
 * Rein (keine Datenbank): auch der Editor der Lehrkraft zeigt damit gleich die Vorschau.
 */

export type ZettelTeil =
  | { art: "titel"; text: string }
  | { art: "ueberschrift"; text: string }
  | { art: "absatz"; text: string }
  | { art: "liste"; nummeriert: boolean; punkte: { text: string; tief: boolean }[] }
  | { art: "kasten"; ton: "merke" | "tipp"; titel: string; text: string }
  | { art: "bild"; src: string; text: string };

/** So lang darf ein Lernzettel sein (Zeichen). */
export const LERNZETTEL_MAX = 40_000;

/** Bilder nur aus dem Ordner der Spielbilder: die Schüler-App lädt sie ohne Anmeldung (proxy.ts), andere nie. */
export const BILD_ERLAUBT = /^\/spiele\/[\w\-./]+\.(png|jpe?g|webp|svg)$/i;

const sauber = (s: string) => s.replace(/\s+/g, " ").trim();

/** Liest den Text in Teile. Was nicht passt (ein Bild von anderswo), steht in `fehler`. */
export function leseLernzettel(text: string): { teile: ZettelTeil[]; fehler: string[] } {
  const teile: ZettelTeil[] = [];
  const fehler: string[] = [];
  let absatz: string[] = [];
  let liste: Extract<ZettelTeil, { art: "liste" }> | null = null;
  const schliesse = () => {
    if (absatz.length) teile.push({ art: "absatz", text: sauber(absatz.join(" ")) });
    absatz = [];
    liste = null;
  };
  text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .forEach((roh, i) => {
      const zeile = i + 1;
      const z = roh.trim();
      if (!z) return schliesse();
      const ueber = z.match(/^(#{1,3})\s+(.+)$/);
      if (ueber) {
        schliesse();
        teile.push({ art: ueber[1].length === 1 ? "titel" : "ueberschrift", text: sauber(ueber[2]) });
        return;
      }
      const bild = z.match(/^bild\s*:\s*(\S+)\s*(?:\|\s*(.*))?$/i);
      if (bild) {
        schliesse();
        if (!BILD_ERLAUBT.test(bild[1]) || bild[1].includes("..")) fehler.push(`Zeile ${zeile}: Bilder nur aus /spiele/ (z. B. /spiele/lernzettel/zelle.png).`);
        else teile.push({ art: "bild", src: bild[1], text: sauber(bild[2] ?? "") });
        return;
      }
      const kasten = z.match(/^(merke|tipp|test-tipp)\s*:\s*(.*)$/i);
      if (kasten) {
        schliesse();
        const titel = kasten[1].toLowerCase() === "test-tipp" ? "Test-Tipp" : kasten[1].toLowerCase() === "tipp" ? "Tipp" : "Merke";
        teile.push({ art: "kasten", ton: titel === "Merke" ? "merke" : "tipp", titel, text: sauber(kasten[2]) });
        return;
      }
      const punkt = roh.match(/^(\s*)(?:[-*•]|(\d{1,2})[.)])\s+(.+)$/);
      if (punkt) {
        if (absatz.length) {
          teile.push({ art: "absatz", text: sauber(absatz.join(" ")) });
          absatz = [];
        }
        const nummeriert = punkt[2] !== undefined;
        const tief = punkt[1].replace(/\t/g, "  ").length >= 2;
        if (!liste || (!tief && liste.nummeriert !== nummeriert)) {
          liste = { art: "liste", nummeriert, punkte: [] };
          teile.push(liste);
        }
        liste.punkte.push({ text: sauber(punkt[3]), tief });
        return;
      }
      // eine Zeile ohne Zeichen davor: setzt den letzten Listenpunkt fort, sonst den Absatz
      const offen: Extract<ZettelTeil, { art: "liste" }> | null = liste;
      if (offen && /^\s/.test(roh)) {
        const letzter = offen.punkte[offen.punkte.length - 1];
        letzter.text = sauber(`${letzter.text} ${z}`);
        return;
      }
      liste = null;
      absatz.push(z);
    });
  schliesse();
  if (text.length > LERNZETTEL_MAX) fehler.push(`Der Lernzettel ist zu lang (höchstens ${LERNZETTEL_MAX.toLocaleString("de-AT")} Zeichen).`);
  return { teile, fehler };
}

/** Text mit `**fett**` in Stücke: gerade Stellen normal, ungerade fett. */
export function fettStuecke(text: string): { text: string; fett: boolean }[] {
  return text
    .split(/\*\*(.+?)\*\*/g)
    .map((t, i) => ({ text: t, fett: i % 2 === 1 }))
    .filter((t) => t.text);
}

/** Die Überschriften (für die Übersicht oben und die Anzahl in der Liste). */
export const zettelAbschnitte = (teile: ZettelTeil[]) => teile.filter((t) => t.art === "ueberschrift").map((t) => t.text);
