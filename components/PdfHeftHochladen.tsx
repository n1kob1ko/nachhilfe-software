"use client";

import { CheckCircle2, FileUp, Loader2, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Ergebnis = {
  worksheetId: number;
  titel: string;
  aufgaben: number;
  seiten: number;
  quelle: "text" | "ki" | "seiten";
  mitLoesung: boolean;
  hinweise: string[];
  gesendet: boolean;
  nichtGesendet: string;
  liste?: AufgabeKurz[];
  punkte?: number | null;
  schluessel?: [number, number, number, number] | null;
};
/** lib/pdf-heft.ts `PdfAufgabeKurz` */
export type AufgabeKurz = { nr: string; text: string; punkte: number | null; loesung: boolean; faehigkeit: string | null; aufSeite: boolean };

const zahl = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","));

/**
 * Die erkannten Teilaufgaben eines PDF-Hefts zum Prüfen (nach dem Hochladen und auf der Seite der Übung): Nummer, Anfang der
 * Angabe, Punkte, ob es eine Lösung gibt und welche Fähigkeit; dazu die Summe und der Notenschlüssel vom Blatt.
 */
export function ErkannteAufgaben({ liste, punkte, schluessel }: { liste: AufgabeKurz[]; punkte?: number | null; schluessel?: [number, number, number, number] | null }) {
  if (!liste.length) return null;
  const ohneLoesung = liste.filter((a) => !a.loesung).length;
  return (
    <div className="grid gap-2" data-testid="pdf-heft-aufgaben">
      <p className="text-[14.5px] font-semibold">
        Erkannt: {liste.length} {liste.length === 1 ? "Aufgabe" : "Aufgaben"}
        {punkte != null ? `, zusammen ${zahl(punkte)} Punkte` : ""}
        {schluessel ? ` · Notenschlüssel vom Blatt: Sehr gut ab ${zahl(schluessel[0])}, Gut ab ${zahl(schluessel[1])}, Befriedigend ab ${zahl(schluessel[2])}, Genügend ab ${zahl(schluessel[3])}` : ""}
      </p>
      <div className="max-h-[360px] overflow-auto rounded-xl border border-line">
        <table className="w-full text-[14px]">
          <thead className="sticky top-0 bg-panel text-left text-[12.5px] text-ink-3">
            <tr>
              <th className="px-3 py-1.5">Nr.</th>
              <th className="px-3 py-1.5">Angabe</th>
              <th className="px-3 py-1.5 text-right">Punkte</th>
              <th className="px-3 py-1.5">Lösung</th>
              <th className="px-3 py-1.5">Fähigkeit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {liste.map((a, i) => (
              <tr key={`${a.nr}-${i}`}>
                <td className="px-3 py-1.5 font-semibold whitespace-nowrap">{a.nr}</td>
                <td className="px-3 py-1.5 text-ink-2">{a.text}</td>
                <td className="num px-3 py-1.5 text-right">{a.punkte != null ? zahl(a.punkte) : "–"}</td>
                <td className="px-3 py-1.5">{a.loesung ? "ja" : "–"}</td>
                <td className="px-3 py-1.5 text-ink-2">{a.faehigkeit ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {ohneLoesung > 0 && ohneLoesung < liste.length && <p className="text-[13.5px] text-ink-3">{ohneLoesung} ohne Lösung: dort bewertet die KI selbst.</p>}
    </div>
  );
}

const MAX_MB = 20;

/**
 * Eigenes PDF als Heft hochladen (lib/pdf-heft.ts, app/material/pdf-heft/route.ts): Schüler (wenn nicht schon klar), Fach, das
 * PDF, auf Wunsch die Lösungen, „kein Name“. In der laufenden Einheit geht es gleich ans Tablet; sonst liegt es bereit.
 */
export function PdfHeftHochladen({
  schueler,
  schuelerListe,
  faecher,
  fach: startFach,
  einheit,
  pruefungen = [],
}: {
  /** der Schüler, wenn er feststeht (Profil oder Einheit) */
  schueler: { id: number; name: string } | null;
  /** zur Wahl, wenn er nicht feststeht */
  schuelerListe: { id: number; name: string; faecher: string[] }[];
  faecher: string[];
  fach: string;
  /** die laufende Einheit: dann gleich ans Tablet. `keinName`: schon bestätigt; `stiftGrund`: warum es gerade nicht ans Tablet kann */
  einheit: { id: number; keinName: boolean; stiftGrund: string | null } | null;
  /** Prüfungen des Schülers (Schularbeit, Test), zu denen das Heft gehören kann: dort steht dann sein Ergebnis */
  pruefungen?: { id: number; label: string }[];
}) {
  const router = useRouter();
  const [schuelerId, setSchuelerId] = useState<string>(schueler ? String(schueler.id) : "");
  const gewaehlt = schueler ?? schuelerListe.find((s) => String(s.id) === schuelerId) ?? null;
  const liste = schueler ? faecher : [...new Set([...(schuelerListe.find((s) => String(s.id) === schuelerId)?.faecher ?? []), ...faecher])];
  const [fach, setFach] = useState(startFach || liste[0] || "");
  const [titel, setTitel] = useState("");
  const [datei, setDatei] = useState<File | null>(null);
  const [loesung, setLoesung] = useState<File | null>(null);
  const [keinName, setKeinName] = useState(false);
  const [pruefung, setPruefung] = useState("");
  const [test, setTest] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [ergebnis, setErgebnis] = useState<Ergebnis | null>(null);
  const vorname = gewaehlt?.name.split(" ")[0] ?? "der Schüler";
  const senden = Boolean(einheit && !einheit.stiftGrund);
  const nameOk = keinName || Boolean(einheit?.keinName);

  const pruefe = (f: File | null): string | null => {
    if (!f) return null;
    if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) return "Bitte ein PDF wählen.";
    if (f.size > MAX_MB * 1024 * 1024) return `Das PDF ist zu groß (höchstens ${MAX_MB} MB).`;
    return null;
  };

  async function los(e: React.FormEvent) {
    e.preventDefault();
    setFehler(null);
    if (!gewaehlt) return setFehler("Bitte den Schüler wählen.");
    if (!datei) return setFehler("Bitte das PDF wählen.");
    const f = pruefe(datei) ?? pruefe(loesung);
    if (f) return setFehler(f);
    if (!nameOk) return setFehler("Bitte bestätigen, dass auf dem Blatt kein Name steht.");
    const form = new FormData();
    form.set("schueler", String(gewaehlt.id));
    if (einheit) form.set("einheit", String(einheit.id));
    if (senden) form.set("senden", "1");
    form.set("fach", fach);
    form.set("titel", titel);
    form.set("datei", datei);
    if (loesung) form.set("loesung", loesung);
    if (keinName) form.set("keine_namen", "1");
    if (pruefung) form.set("pruefung", pruefung);
    if (senden && test) form.set("test", "1");
    setLaeuft(true);
    try {
      const r = await fetch("/material/pdf-heft", { method: "POST", body: form });
      const j = (await r.json().catch(() => ({}))) as Partial<Ergebnis> & { error?: string };
      if (!r.ok) return setFehler(j.error ?? "Das hat nicht geklappt. Bitte noch einmal.");
      setErgebnis(j as Ergebnis);
      router.refresh();
    } catch {
      setFehler("Keine Verbindung. Bitte noch einmal.");
    } finally {
      setLaeuft(false);
    }
  }

  if (ergebnis) {
    const woher = ergebnis.quelle === "text" ? "aus dem Text des PDFs" : ergebnis.quelle === "ki" ? "von der KI gelesen" : "je Seite eine";
    return (
      <div className="panel grid gap-3 px-5 py-5" data-testid="pdf-heft-fertig" role="status">
        <p className="flex items-center gap-2 text-[18px] font-semibold text-green">
          <CheckCircle2 size={20} aria-hidden /> {ergebnis.gesendet ? `„${ergebnis.titel}“ ist am Tablet von ${vorname}` : `„${ergebnis.titel}“ liegt für ${vorname} bereit`}
        </p>
        <p className="text-[15.5px] text-ink-2">
          {ergebnis.seiten === 1 ? "1 Seite" : `${ergebnis.seiten} Seiten`} · {ergebnis.aufgaben === 1 ? "1 Aufgabe" : `${ergebnis.aufgaben} Aufgaben`} ({woher}) · {ergebnis.mitLoesung ? "mit deinen Lösungen" : "ohne Lösungen, die KI bewertet selbst"}
        </p>
        {ergebnis.gesendet ? (
          <p className="text-[15.5px]">{vorname} schreibt mit dem Stift direkt auf die Seiten. Beim „Fertig“ liest die KI alles und prüft es; Unsicheres landet bei dir unter „Zu bewerten“.</p>
        ) : (
          <p className="text-[15.5px]">
            {ergebnis.nichtGesendet ? `Noch nicht am Tablet: ${ergebnis.nichtGesendet} ` : ""}
            In der nächsten Einheit (innerhalb einer Woche) steht es unter „Üben“ ganz oben, und Biko schickt es von selbst.
          </p>
        )}
        {ergebnis.liste && <ErkannteAufgaben liste={ergebnis.liste} punkte={ergebnis.punkte} schluessel={ergebnis.schluessel} />}
        {ergebnis.hinweise.length > 0 && (
          <ul className="grid gap-1 text-[14.5px] text-ink-2">
            {ergebnis.hinweise.map((h) => (
              <li key={h}>· {h}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          {einheit ? (
            <Link href={`/einheiten/${einheit.id}`} className="btn btn-primary">
              Zurück zum Unterricht
            </Link>
          ) : gewaehlt ? (
            <Link href={`/schueler/${gewaehlt.id}`} className="btn btn-primary">
              Zu {vorname}
            </Link>
          ) : null}
          <Link href={`/uebungen/${ergebnis.worksheetId}`} className="btn btn-secondary">
            Aufgaben ansehen
          </Link>
          <button type="button" className="btn btn-ghost" onClick={() => (setErgebnis(null), setDatei(null), setLoesung(null), setTitel(""))}>
            Noch ein PDF
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={los} className="panel grid gap-4 px-5 py-5" data-testid="pdf-heft-form">
      {!schueler && (
        <label className="grid gap-1.5">
          <span className="text-[14px] font-semibold">Für wen?</span>
          <select className="input" value={schuelerId} onChange={(e) => setSchuelerId(e.target.value)} name="schueler" data-testid="pdf-heft-schueler">
            <option value="">Schüler wählen</option>
            {schuelerListe.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="grid gap-1.5">
        <span className="text-[14px] font-semibold">Das Blatt als PDF</span>
        <input type="file" accept="application/pdf,.pdf" className="input" onChange={(e) => setDatei(e.target.files?.[0] ?? null)} data-testid="pdf-heft-datei" />
        <span className="text-[13.5px] text-ink-3">Zum Beispiel eine Übung oder Probe-SA, die du in Claude gemacht hast. Stehen am Ende die Lösungen (Seite mit „Lösungen“ oben), bleiben sie bei dir.</span>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="text-[14px] font-semibold">Fach</span>
          <select className="input" value={fach} onChange={(e) => setFach(e.target.value)} data-testid="pdf-heft-fach">
            {[...new Set([fach, ...liste].filter(Boolean))].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5">
          <span className="text-[14px] font-semibold">Titel (wenn leer: aus dem PDF)</span>
          <input className="input" value={titel} onChange={(e) => setTitel(e.target.value)} maxLength={100} placeholder="z. B. Probe-SA Bruchterme" />
        </label>
      </div>
      {pruefungen.length > 0 && (
        <label className="grid gap-1.5">
          <span className="text-[14px] font-semibold">Gehört zu einer Prüfung? (dann steht das Ergebnis dort)</span>
          <select className="input" value={pruefung} onChange={(e) => setPruefung(e.target.value)} data-testid="pdf-heft-pruefung">
            <option value="">Nein</option>
            {pruefungen.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {senden && (
        <label className="flex cursor-pointer items-start gap-2.5 text-[15px]">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={test} onChange={(e) => setTest(e.target.checked)} data-testid="pdf-heft-test" />
          <span>Als Probe-Schularbeit: leere Aufgaben zählen 0 Punkte, keine Tipps, kein Verbessern.</span>
        </label>
      )}
      <details className="rounded-xl border border-line px-4 py-2">
        <summary className="cursor-pointer py-1.5 text-[14.5px] font-medium">Lösungen als eigenes PDF dazugeben (wenn du welche hast)</summary>
        <input type="file" accept="application/pdf,.pdf" className="input mt-2 mb-2" onChange={(e) => setLoesung(e.target.files?.[0] ?? null)} data-testid="pdf-heft-loesung" />
      </details>
      {einheit?.keinName ? (
        <p className="text-[14px] text-ink-3">Kein Name auf dem Blatt: für diese Einheit schon bestätigt.</p>
      ) : (
        <label className="flex cursor-pointer items-start gap-2.5 text-[15px]">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={keinName} onChange={(e) => setKeinName(e.target.checked)} data-testid="pdf-heft-kein-name" />
          <span>Auf dem Blatt steht kein Name. Die Seiten gehen beim Prüfen an die KI.</span>
        </label>
      )}
      {einheit?.stiftGrund && <p className="rounded-xl bg-[#fff1dc] px-4 py-2.5 text-[14.5px] text-[#8a4b00]">Gerade nicht ans Tablet: {einheit.stiftGrund} Das Heft liegt dann für später bereit.</p>}
      {fehler && (
        <p className="rounded-xl bg-red-wash px-4 py-2.5 text-[15px] font-semibold text-red" role="alert" data-testid="pdf-heft-fehler">
          {fehler}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-lg w-full sm:w-auto" disabled={laeuft} data-testid="pdf-heft-los">
        {laeuft ? <Loader2 size={19} className="animate-spin" aria-hidden /> : senden ? <Send size={19} aria-hidden /> : <FileUp size={19} aria-hidden />}
        {laeuft ? "Seiten werden vorbereitet …" : senden ? `Als Heft ans Tablet von ${vorname}` : "Als Heft bereitlegen"}
      </button>
    </form>
  );
}
