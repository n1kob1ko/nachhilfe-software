"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { CalendarClock, CalendarPlus, X } from "lucide-react";
import { toast } from "sonner";
import { cancelExamAction, schnellPruefungAction, setExamResultAction, verschiebePruefungAction } from "@/app/curriculum-actions";
import { sofort, spaeter } from "@/components/Meldung";
import { datumLabel } from "@/lib/planung/zeit";
import { PRUEFUNGSARTEN } from "@/lib/pruefungsarten";
import type { NoteFehlt, SchnellSchueler } from "@/lib/pruefung-schnell";

const firstName = (n: string) => n.split(" ")[0];
const NOTEN = [1, 2, 3, 4, 5] as const;

/**
 * „Prüfung eintragen“ auf Heute (lib/pruefung-schnell.ts): ein Knopf, ein Fenster, ein Schritt. Oben „Kommt noch“ oder
 * „Schon geschrieben“, dann Schüler, Art, Fach und Tag; bei „Kommt noch“ der Stoff, bei „Schon geschrieben“ die Note zum
 * Antippen und die Punkte. Stoffzettel, Fotos und das Zuordnen der Fähigkeiten bleiben im Profil (der Link in der Meldung
 * führt hin). `schuelerId` wählt einen Schüler vor.
 */
export function PruefungEintragen({ schueler, faecher, heute, schuelerId, klein = false }: { schueler: SchnellSchueler[]; faecher: string[]; heute: string; schuelerId?: number; klein?: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const titel = useId();
  const [wann, setWann] = useState<"kommt" | "geschrieben">("kommt");
  const [sid, setSid] = useState<number | "">(schuelerId ?? "");
  const [fach, setFach] = useState("");
  const [datum, setDatum] = useState("");
  const [note, setNote] = useState<number | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const wer = schueler.find((s) => s.id === sid);
  const eigeneFaecher = wer?.faecher ?? [];
  const weitere = faecher.filter((f) => !eigeneFaecher.includes(f));
  const eigene = schueler.filter((s) => s.eigen);
  const andere = schueler.filter((s) => !s.eigen);

  const waehleSchueler = (id: number | "") => {
    setSid(id);
    const s = schueler.find((x) => x.id === id);
    // das erste Fach des Schülers, außer das gewählte passt schon
    if (s && !s.faecher.includes(fach)) setFach(s.faecher[0] ?? faecher[0] ?? "");
  };
  const waehleWann = (w: "kommt" | "geschrieben") => {
    setWann(w);
    setFehler(null);
    // ein Datum, das nicht mehr passt, wird geleert; „Schon geschrieben“ ist meistens heute
    if (w === "geschrieben" && (!datum || datum > heute)) setDatum(heute);
    if (w === "kommt" && datum && datum < heute) setDatum("");
  };
  const oeffnen = () => {
    setFehler(null);
    if (schuelerId) waehleSchueler(schuelerId);
    dialog.current?.showModal();
  };
  const zuruecksetzen = () => {
    setWann("kommt");
    setSid(schuelerId ?? "");
    setFach("");
    setDatum("");
    setNote(null);
    setFehler(null);
  };

  return (
    <>
      <button type="button" className={`btn ${klein ? "btn-secondary btn-sm" : "btn-primary btn-sm"}`} onClick={oeffnen} data-testid="pruefung-schnell-oeffnen">
        <CalendarPlus size={15} aria-hidden /> Prüfung eintragen
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(94vw,540px)] rounded-[24px] bg-surface p-0 text-ink backdrop:bg-black/50"
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        aria-labelledby={titel}
        data-testid="pruefung-schnell"
      >
        <form
          className="dialog-karte flex flex-col gap-4 px-5 pt-4 pb-5 sm:px-6"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            fd.set("wann", wann);
            if (wann === "geschrieben" && note !== null) fd.set("grade", String(note));
            setFehler(null);
            start(async () => {
              try {
                const r = await schnellPruefungAction(fd);
                if (!r.ok) return setFehler(r.error);
                dialog.current?.close();
                zuruecksetzen();
                const ziel = wann === "kommt" && !r.vorhanden ? `/schueler/${r.studentId}/pruefung/${r.testId}` : `/schueler/${r.studentId}?tab=schule`;
                toast.success(r.text, { action: { label: wann === "kommt" ? "Vorbereiten" : "Ansehen", onClick: () => router.push(ziel) } });
                router.refresh();
              } catch {
                setFehler("Das hat nicht geklappt. Bitte noch einmal versuchen.");
              }
            });
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id={titel} className="text-[18px] font-semibold">
              Prüfung eintragen
            </h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => dialog.current?.close()}>
              <X size={14} aria-hidden /> Schließen
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-full bg-panel p-1" role="radiogroup" aria-label="Wann">
            {(
              [
                ["kommt", "Kommt noch"],
                ["geschrieben", "Schon geschrieben"],
              ] as const
            ).map(([w, label]) => (
              <label
                key={w}
                className="flex min-h-[44px] cursor-pointer items-center justify-center rounded-full px-2 text-[14.5px] font-medium whitespace-nowrap sm:text-[15px] text-ink-2 has-checked:bg-surface has-checked:text-ink has-checked:shadow-[var(--shadow-card)]"
              >
                <input type="radio" name="wann_wahl" value={w} checked={wann === w} onChange={() => waehleWann(w)} className="sr-only" data-testid={`pruefung-schnell-${w}`} />
                {label}
              </label>
            ))}
          </div>

          <label className="grid gap-1.5">
            <span className="text-[14px] font-medium">Schüler</span>
            <select className="input" name="student_id" required value={sid} onChange={(e) => waehleSchueler(e.target.value ? Number(e.target.value) : "")} data-testid="pruefung-schnell-schueler">
              <option value="">Bitte wählen</option>
              {eigene.length > 0 && andere.length > 0 ? (
                <>
                  <optgroup label="Deine Schüler">
                    {eigene.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Weitere Schüler">
                    {andere.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                </>
              ) : (
                schueler.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="grid gap-1.5">
              <span className="text-[14px] font-medium">Art</span>
              <select className="input" name="kind" defaultValue={PRUEFUNGSARTEN[0]} data-testid="pruefung-schnell-art">
                {PRUEFUNGSARTEN.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5">
              <span className="text-[14px] font-medium">Fach</span>
              <select className="input" name="subject" required value={fach} onChange={(e) => setFach(e.target.value)} data-testid="pruefung-schnell-fach">
                {!fach && <option value="">Bitte wählen</option>}
                {eigeneFaecher.map((f) => (
                  <option key={f}>{f}</option>
                ))}
                {weitere.length > 0 &&
                  (eigeneFaecher.length > 0 ? (
                    <optgroup label="Weitere Fächer">
                      {weitere.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </optgroup>
                  ) : (
                    weitere.map((f) => <option key={f}>{f}</option>)
                  ))}
              </select>
            </label>
            <label className="col-span-2 grid gap-1.5 sm:col-span-1">
              <span className="text-[14px] font-medium">{wann === "kommt" ? "Am" : "Geschrieben am"}</span>
              <input
                className="input"
                type="date"
                name="date"
                required
                value={datum}
                onChange={(e) => setDatum(e.target.value)}
                min={wann === "kommt" ? heute : undefined}
                max={wann === "geschrieben" ? heute : undefined}
                data-testid="pruefung-schnell-datum"
              />
            </label>
          </div>

          {wann === "kommt" ? (
            <label className="grid gap-1.5">
              <span className="text-[14px] font-medium">
                Stoff <span className="font-normal text-ink-3">(kann auch später)</span>
              </span>
              <input className="input" name="topics" placeholder="z. B. Brüche, Prozent, Sachaufgaben" autoComplete="off" data-testid="pruefung-schnell-stoff" />
            </label>
          ) : (
            <div className="grid gap-3">
              <div className="grid gap-1.5">
                <span className="text-[14px] font-medium" id={`${titel}-note`}>
                  Note
                </span>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`${titel}-note`}>
                  {NOTEN.map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={note === n}
                      onClick={() => setNote(note === n ? null : n)}
                      className={`num drueck flex h-11 w-11 items-center justify-center rounded-full border text-[17px] font-semibold transition-colors ${note === n ? "border-accent bg-accent text-on-fill" : "border-line bg-surface hover:border-line-strong"}`}
                      data-testid={`pruefung-schnell-note-${n}`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1.5">
                  <span className="text-[14px] font-medium">
                    Punkte <span className="font-normal text-ink-3">(wenn bekannt)</span>
                  </span>
                  <input className="input num" name="points" inputMode="decimal" autoComplete="off" data-testid="pruefung-schnell-punkte" />
                </label>
                <label className="grid gap-1.5">
                  <span className="text-[14px] font-medium">von</span>
                  <input className="input num" name="max_points" inputMode="decimal" autoComplete="off" data-testid="pruefung-schnell-von" />
                </label>
              </div>
              <p className="text-[13px] text-ink-3">Note noch nicht da? Einfach eintragen. Auf Heute steht sie dann unter „Note fehlt“.</p>
            </div>
          )}

          {fehler && (
            <p className="rounded-lg bg-red-wash px-3 py-2 text-[14px] text-red" role="alert" data-testid="pruefung-schnell-fehler">
              {fehler}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-[12.5px] text-ink-3">Stoffzettel und Fotos: danach im Profil.</p>
            <button type="submit" className="btn btn-primary ml-auto" disabled={pending} data-testid="pruefung-schnell-senden">
              {pending ? "Wird eingetragen …" : "Eintragen"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/**
 * „Note fehlt“ auf Heute: Prüfungen, deren Tag vorbei ist und die noch kein Ergebnis haben. Eine Note antippen trägt sie
 * ein und die Zeile ist weg. Darunter leise: Punkte, Verschoben, Fand nicht statt (mit Rückgängig).
 */
export function NoteFehltListe({ punkte, heute }: { punkte: NoteFehlt[]; heute: string }) {
  return (
    <ul className="grid gap-2" data-testid="note-fehlt">
      {punkte.map((p) => (
        <NoteFehltZeile key={p.id} p={p} heute={heute} />
      ))}
    </ul>
  );
}

function NoteFehltZeile({ p, heute }: { p: NoteFehlt; heute: string }) {
  const [mehr, setMehr] = useState<null | "punkte" | "verschoben">(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const zeile = `note-fehlt-${p.id}`;
  const was = p.title || `${p.kind} ${p.subject}`;
  const ergebnis = (fd: FormData, text: string) =>
    sofort({
      zeile,
      aktion: async () => {
        await setExamResultAction(p.id, fd);
        toast.success(text);
      },
    });
  const note = (n: number) => {
    const fd = new FormData();
    fd.set("grade", String(n));
    ergebnis(fd, `${firstName(p.name)}: Note ${n} eingetragen.`);
  };

  return (
    <li data-zeile={zeile} className="rounded-2xl border border-line bg-paper/60 px-3.5 py-3" data-testid="note-fehlt-zeile">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 text-[15.5px] font-semibold">
            <CalendarClock size={16} className="shrink-0 text-amber" aria-hidden />
            {firstName(p.name)} <span className="font-normal text-ink-2">· {was}</span>
          </p>
          <p className="num mt-0.5 text-[13.5px] text-ink-2">
            war am {datumLabel(p.date)} · {p.tageHer === 1 ? "gestern" : `vor ${p.tageHer} Tagen`}
          </p>
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label={`Note für ${was} von ${firstName(p.name)}`}>
          <span className="mr-1 text-[13px] text-ink-3">Note</span>
          {NOTEN.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => note(n)}
              className="num drueck flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-[16px] font-semibold transition-colors hover:border-accent hover:text-accent"
              aria-label={`Note ${n}`}
              data-testid={`note-fehlt-${n}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1.5 -ml-2 flex flex-wrap items-center text-[13.5px]">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMehr(mehr === "punkte" ? null : "punkte")} aria-expanded={mehr === "punkte"}>
          Punkte
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMehr(mehr === "verschoben" ? null : "verschoben")} aria-expanded={mehr === "verschoben"} data-testid="note-fehlt-verschoben">
          Verschoben
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => spaeter({ zeile, text: `${was} von ${firstName(p.name)}: fand nicht statt`, aktion: () => cancelExamAction(p.id) })}
          data-testid="note-fehlt-abgesagt"
        >
          Fand nicht statt
        </button>
      </div>
      {mehr === "punkte" && (
        <form
          className="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            if (!String(fd.get("points") ?? "").trim()) return setFehler("Bitte die Punkte eintragen.");
            ergebnis(fd, `${firstName(p.name)}: Ergebnis eingetragen.`);
          }}
        >
          <input className="input num w-[92px]" name="points" inputMode="decimal" placeholder="Punkte" aria-label="Punkte" autoComplete="off" />
          <input className="input num w-[92px]" name="max_points" inputMode="decimal" placeholder="von" aria-label="Höchstpunkte" autoComplete="off" />
          <select className="input w-[104px]" name="grade" aria-label="Note" defaultValue="">
            <option value="">Note</option>
            {NOTEN.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <button className="btn btn-secondary btn-sm">Speichern</button>
        </form>
      )}
      {mehr === "verschoben" && (
        <form
          className="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setFehler(null);
            start(async () => {
              const r = await verschiebePruefungAction(p.id, fd);
              if (!r.ok) return setFehler(r.error);
              toast.success(`${was} von ${firstName(p.name)} verschoben auf ${datumLabel(String(fd.get("date")))}`);
            });
          }}
        >
          <input className="input w-[170px]" type="date" name="date" required min={heute} aria-label="Neues Datum" data-testid="note-fehlt-datum" />
          <button className="btn btn-secondary btn-sm" disabled={pending}>
            {pending ? "Speichert …" : "Verschieben"}
          </button>
        </form>
      )}
      {fehler && (
        <p className="mt-2 rounded-lg bg-red-wash px-3 py-2 text-[13.5px] text-red" role="alert">
          {fehler}
        </p>
      )}
    </li>
  );
}
