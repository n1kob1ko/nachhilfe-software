/**
 * Torlauf (niko 2026-11-17 auf der Karte „Welches Spiel als Nächstes?“: „Läufer mit Antwort-Toren“): ein Läufer rennt
 * von selbst auf drei Spuren, wird mit der Strecke immer schneller und weicht Kisten aus oder springt über Hürden.
 * Immer wieder kommt eine Reihe Tore, auf jedem steht eine Antwort; die Frage dazu steht schon oben, sobald das letzte Tor
 * vorbei ist. Wer durch das richtige Tor läuft, bekommt Punkte und Fieber, wer durch das falsche läuft oder gegen eine
 * Kiste, verliert ein Herz. Eigener Name, eigene Figur und eigener Look, kein Nachbau eines bekannten Spiels
 * (components/lernen/TorLauf.tsx, docs/lernspiele.md „Torlauf“).
 *
 * Hier steht nur die Spiellogik ohne React und ohne Datenbank (lib/torlauf.test.ts): Tempo, Abstände, die Reihen der
 * Hindernisse, Treffer und Punkte. Längen sind in Metern entlang der Strecke, Zeiten in Sekunden.
 */
import type { SpielKarte } from "./lernspiele-typen";

export const SPUREN = 3;
export const TOR_HERZEN = 3;
/** So viele richtige Antworten am Stück bringen ein verlorenes Herz zurück (Lernen rettet den Lauf). */
export const HERZ_ZURUECK_AB = 3;
/** Nach so vielen Toren beginnt eine neue Strecke (anderer Himmel, mehr Hindernisse). */
export const TORE_JE_STRECKE = 5;

/** So weit sieht man nach vorn (dort ist der Horizont). */
export const SICHT = 60;

// ---------- Tempo ----------

export const TEMPO_START = 9;
export const TEMPO_MAX = 19;

/** Das Tempo nach so vielen Metern: langsam schneller, bis TEMPO_MAX. */
export const tempo = (meter: number) => Math.min(TEMPO_MAX, TEMPO_START + Math.max(0, meter) / 230);

/** Die wievielte Strecke (ab 1) nach so vielen Toren. */
export const streckeNach = (tore: number) => 1 + Math.floor(Math.max(0, tore) / TORE_JE_STRECKE);

/** Mindestens so lange steht die Frage da, bevor die Tore kommen (s); später etwas kürzer. */
export const lesezeit = (strecke: number) => Math.max(4.5, 6.5 - (strecke - 1) * 0.5);

/** Vor und hinter einer Torreihe bleibt die Strecke frei (m). */
export const FREI_VOR_TOR = 18;
export const FREI_NACH_TOR = 14;

/**
 * Wo die nächste Torreihe steht: so weit vorn, dass die Frage `lesezeit` lang zu lesen ist, mindestens hinter allem,
 * was schon geplant ist (`front`), mit freiem Platz davor.
 */
export function torStelle(spieler: number, front: number, strecke: number): number {
  return Math.max(front + FREI_VOR_TOR, spieler + tempo(spieler) * lesezeit(strecke), spieler + SICHT + 4);
}

// ---------- Tore ----------

/**
 * Die Antworten auf den Toren: die richtige und höchstens zwei falsche (in der Reihenfolge der Karte). Die richtige
 * steht je nach Karte an einer anderen, aber festen Stelle. Leer, wenn die Karte keine Antworten zum Wählen hat
 * (Satzbau, Zahlenstrahl).
 */
export function torOptionen(karte: Pick<SpielKarte, "faecher" | "richtig" | "key">): string[] {
  const f = [...new Set(karte.faecher)];
  if (f.length < 2 || !f.includes(karte.richtig)) return [];
  const falsche = f.filter((x) => x !== karte.richtig).slice(0, SPUREN - 1);
  const n = falsche.length + 1;
  const stelle = [...karte.key].reduce((a, c) => a + c.charCodeAt(0), 0) % n;
  return [...falsche.slice(0, stelle), karte.richtig, ...falsche.slice(stelle)];
}

/** Auf welchen Spuren die Tore stehen: drei Antworten auf allen, zwei außen (in der Mitte steht dann eine Wand). */
export const torSpuren = (anzahl: number): number[] => (anzahl >= 3 ? [0, 1, 2] : [0, 2]);

/** Welche Antwort auf dieser Spur steht (−1: keine, dort ist die Wand). */
export function antwortAufSpur(anzahl: number, spur: number): number {
  return torSpuren(anzahl).indexOf(spur);
}

// ---------- Hindernisse ----------

/**
 * Kiste: hoch, nur ausweichen. Hürde: niedrig, ausweichen oder darüber springen. Stern: einsammeln.
 * Magnet und Schild (niko 2026-11-29 „was noch um das spiel zu verbessern?“): selten, einsammeln wie einen Stern.
 * Balken (niko 2026-11-29 „ducken?“): hängt auf Kopfhöhe, ausweichen oder darunter durchrutschen (nach unten wischen).
 */
export type DingArt = "kiste" | "huerde" | "balken" | "stern" | PowerArt;
export type PowerArt = "magnet" | "schild";
export type Ding = { s: number; spur: number; art: DingArt };
export const istPower = (art: DingArt): art is PowerArt => art === "magnet" || art === "schild";
/** Was ein Herz kostet, wenn man hineinläuft. */
export const istHindernis = (art: DingArt) => art === "kiste" || art === "huerde" || art === "balken";

/** Abstand zwischen zwei Reihen Hindernisse (m); auf späteren Strecken dichter. */
export const reihenAbstand = (strecke: number, rng: () => number) => Math.max(9, 15 - strecke) + rng() * 5;

/**
 * Eine Reihe Hindernisse an der Stelle `s`. Nie sind alle drei Spuren mit Kisten zu: es gibt immer eine freie Spur
 * oder eine, über die man springen oder unter der man durchrutschen kann. Auf der ersten Strecke höchstens ein
 * Hindernis je Reihe; ein Balken über alle drei Spuren (ducken!) kommt erst ab der zweiten.
 */
export function reiheBei(s: number, strecke: number, rng: () => number): Ding[] {
  const spur = Math.floor(rng() * SPUREN);
  const r = rng();
  const andere = (spur + 1 + Math.floor(rng() * 2)) % SPUREN;
  // eine Linie Sterne auf einer Spur ohne Hindernis
  const sterne = (frei: number): Ding[] => (rng() < 0.55 ? Array.from({ length: 5 }, (_, i) => ({ s: s + 2.5 + i * 1.6, spur: frei, art: "stern" as const })) : []);
  const freieSpur = (belegt: number[]) => [0, 1, 2].filter((x) => !belegt.includes(x))[Math.floor(rng() * (SPUREN - belegt.length))];
  if (strecke <= 1 || r < 0.35) {
    const a = rng();
    const art: DingArt = a < 0.5 ? "kiste" : a < 0.78 ? "huerde" : "balken";
    return [{ s, spur, art }, ...sterne(freieSpur([spur]))];
  }
  if (r < 0.5) {
    // eine Hürde über alle drei Spuren: springen
    return [0, 1, 2].map((x) => ({ s, spur: x, art: "huerde" as const }));
  }
  if (r < 0.62) {
    // ein Balken über alle drei Spuren: ducken
    return [0, 1, 2].map((x) => ({ s, spur: x, art: "balken" as const }));
  }
  if (r < 0.82 || strecke < 3) {
    // zwei Kisten, eine Spur bleibt frei
    return [{ s, spur, art: "kiste" }, { s, spur: andere, art: "kiste" }, ...sterne(freieSpur([spur, andere]))];
  }
  // Kiste und Hürde oder Balken: ausweichen, springen oder ducken
  return [{ s, spur, art: "kiste" }, { s, spur: andere, art: rng() < 0.5 ? "huerde" : "balken" }, ...sterne(freieSpur([spur, andere]))];
}

// ---------- Power-ups ----------

/** So oft liegt nach einer Reihe ein Power-up auf einer freien Spur. */
export const POWER_CHANCE = 0.09;
/** So lange zieht der Magnet alle Sterne an (s). */
export const MAGNET_DAUER = 8;

/**
 * Vielleicht ein Power-up hinter der Reihe `reihe` (an der Stelle `s`): auf einer Spur ohne Kiste und Hürde, ein Stück
 * dahinter, damit man nach dem Ausweichen hinlaufen kann. Nur eines zugleich auf der Strecke (`schonDa`). Ein Schild
 * kommt nur, wenn man keines hat.
 */
export function powerUpNach(reihe: Ding[], s: number, rng: () => number, o: { schonDa: boolean; hatSchild: boolean }): Ding | null {
  if (o.schonDa || rng() >= POWER_CHANCE) return null;
  const frei = [0, 1, 2].filter((sp) => !reihe.some((d) => d.spur === sp && istHindernis(d.art)));
  if (!frei.length) return null;
  const spur = frei[Math.floor(rng() * frei.length)];
  const art: PowerArt = o.hatSchild || rng() < 0.5 ? "magnet" : "schild";
  return { s: s + 5, spur, art };
}

// ---------- Knapp vorbei, Goldtor, Tagesziel ----------

/**
 * Knapp vorbei: eine Kiste zieht am Läufer vorbei, während er gerade noch die Spur wechselt (näher als eine Spur, aber
 * nicht so nah, dass sie trifft). Wer erst im letzten Moment ausweicht, bekommt einen kleinen Bonus.
 */
export const KNAPP_PUNKTE = 25;
export const knappVorbei = (d: Ding, spur: number) => d.art === "kiste" && Math.abs(d.spur - spur) > 0.42 && Math.abs(d.spur - spur) < 0.9;

/**
 * Das letzte Tor jeder Strecke ist ein Goldtor: doppelte Punkte (mal Fieber). Eine Frage, die man im Lauf falsch hatte,
 * kommt ein paar Tore später wieder (Lernspiel.tsx `reihePruefe`) und steht dann auch auf einem Goldtor: die zweite
 * Chance bringt doppelt (niko 2026-11-29, „Ducken und Fehler-Goldtor“).
 */
export const istGoldtor = (toreBisher: number, wiederholung = false) => wiederholung || toreBisher % TORE_JE_STRECKE === TORE_JE_STRECKE - 1;
export const GOLD_FAKTOR = 2;

/** So viele richtige Tore am Tag sind das Tagesziel. */
export const TAGESZIEL = 10;

/** Kann man an dieser Reihe vorbei? Mindestens eine Spur ohne Kiste. */
export const passierbar = (reihe: Ding[]) => [0, 1, 2].some((spur) => !reihe.some((d) => d.spur === spur && d.art === "kiste"));

// ---------- Springen und Treffer ----------

export const SPRUNG_DAUER = 0.62;
export const SPRUNG_HOEHE = 1.3;
/** Wie hoch der Läufer `t` Sekunden nach dem Absprung ist (eine Parabel; 0 am Boden). */
export const sprungHoehe = (t: number) => (t <= 0 || t >= SPRUNG_DAUER ? 0 : 4 * SPRUNG_HOEHE * (t / SPRUNG_DAUER) * (1 - t / SPRUNG_DAUER));
/** So hoch muss der Läufer über einer Hürde sein. */
export const HUERDE_HOEHE = 0.45;
/** So nah (m) ist ein Ding am Läufer, wenn es trifft. */
export const NAEHE = 0.7;

/**
 * Ducken (niko 2026-11-29 „ducken?“): so lange rutscht der Läufer flach über den Boden (s). Ein Wisch nach unten im
 * Sprung bricht den Sprung ab und rutscht gleich (man landet schnell), ein Wisch nach oben beim Rutschen springt.
 */
export const RUTSCH_DAUER = 0.7;

// ---------- Steuern (niko 2026-11-29: „steuerung smoother, gerade sehr sensibel“) ----------

/**
 * Wie schnell der Läufer auf die neue Spur gleitet: eine kritisch gedämpfte Feder. Sie fährt weich an, bremst weich ab
 * und schießt nie über die Spur hinaus (vorher sprang er mit voller Geschwindigkeit los). Bei 20 ist er nach gut 0,2 s
 * auf der neuen Spur.
 */
export const SPUR_FEDER = 20;
/** Die Kamera folgt dem Läufer noch weicher (die Welt schiebt sich ruhig mit, statt zu rucken). */
export const KAMERA_FEDER = 7;

/**
 * Ein Schritt der Feder: von `x` mit der Geschwindigkeit `v` Richtung `ziel`, `dt` Sekunden lang. In kleinen
 * Teilschritten gerechnet, damit sie auch bei ruckelnden Frames ruhig bleibt.
 */
export function feder(x: number, v: number, ziel: number, dt: number, staerke = SPUR_FEDER): { x: number; v: number } {
  const n = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const a = staerke * staerke * (ziel - x) - 2 * staerke * v;
    v += a * h;
    x += v * h;
  }
  if (Math.abs(ziel - x) < 0.002 && Math.abs(v) < 0.02) return { x: ziel, v: 0 };
  return { x, v };
}

/**
 * Wie weit (px) man wischen muss, bis die Spur wechselt: auf großen Bildschirmen (Tablet) etwas weiter, damit ein
 * zufälliges Verrutschen des Fingers nicht schon lenkt. Vorher waren es überall 26 px.
 */
export const wischSchwelle = (breite: number) => Math.round(Math.min(64, Math.max(34, breite * 0.09)));
/** So wenig (px) darf sich ein Finger bewegen, damit es noch ein Antippen ist. */
export const TIPP_WEG = 12;
/** So kurz (ms) ist ein Antippen. */
export const TIPP_ZEIT = 280;

/**
 * Was ein Wisch bedeutet. Je Wisch höchstens EIN Spurwechsel (vorher ging ein langer Wisch über zwei Spuren, und ein
 * leicht schräger Wisch nach oben wechselte oft die Spur statt zu springen). Springen und Ducken brauchen einen klar
 * senkrechten Wisch.
 */
export function wischRichtung(dx: number, dy: number, schwelle: number): "links" | "rechts" | "hoch" | "runter" | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax >= schwelle && ax > ay * 1.2) return dx > 0 ? "rechts" : "links";
  if (ay >= schwelle && ay > ax * 1.4) return dy < 0 ? "hoch" : "runter";
  return null;
}

/**
 * Durch welche Spur der Läufer an einem Tor läuft. Ist er gerade beim Wechseln und schon fast drüben, zählt die Spur,
 * auf die er will (die Absicht zählt, nicht ein paar Zentimeter).
 */
export function torSpurBeim(spur: number, ziel: number): number {
  return Math.abs(ziel - spur) <= 0.6 ? ziel : Math.round(spur);
}

/**
 * Trifft der Läufer dieses Ding? `spur` ist die Stelle des Läufers zwischen 0 und 2 (beim Wechseln dazwischen),
 * `hoehe` die Sprunghöhe, `rutscht`: er duckt sich gerade. Ein Stern „trifft“ auch, er wird eingesammelt.
 */
export function trifft(d: Ding, spieler: number, spur: number, hoehe: number, magnet = false, rutscht = false): boolean {
  if (Math.abs(d.s - spieler) > NAEHE) return false;
  // der Magnet holt Sterne von allen Spuren, auch im Sprung
  if (magnet && d.art === "stern") return true;
  if (istPower(d.art)) return Math.abs(d.spur - spur) <= 0.6 && hoehe < 1.1;
  // Kisten und Hürden treffen erst, wenn der Läufer schon fast auf ihrer Spur ist (beim Ausweichen streift man sie nicht)
  if (Math.abs(d.spur - spur) > (d.art === "stern" ? 0.6 : 0.42)) return false;
  if (d.art === "huerde") return hoehe < HUERDE_HOEHE;
  // unter einem Balken kommt man nur geduckt durch (auch im Sprung stößt man sich den Kopf)
  if (d.art === "balken") return !rutscht;
  if (d.art === "stern") return hoehe < 1.1;
  return true;
}

// ---------- Punkte ----------

export const TOR_PUNKTE = { meter: 1, stern: 10, tor: 100 } as const;
/** Fieber: drei richtige am Stück zählen doppelt, sechs dreifach (wie in Blockwerk). */
export const TOR_FIEBER_AB = 3;
export const torFaktor = (serie: number) => (serie >= TOR_FIEBER_AB * 2 ? 3 : serie >= TOR_FIEBER_AB ? 2 : 1);

/** Höchstens so viele Punkte nimmt der Server an. */
export const TOR_PUNKTE_MAX = 5_000_000;
export const gueltigeTorPunkte = (p: unknown) => (typeof p === "number" && Number.isFinite(p) ? Math.min(TOR_PUNKTE_MAX, Math.max(0, Math.round(p))) : 0);
