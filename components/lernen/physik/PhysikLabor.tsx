"use client";

import "../lernspiel.css";
import "./physik.css";
import Link from "next/link";
import { ArrowLeft, BookOpen, Bus, Car, ChevronRight, FlaskConical, Gauge, Magnet, MoveUpRight, Snowflake, Star, TrainFront, Triangle, Users, Volume2, VolumeX, X, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { physikStartenAction, spielBeendenAction } from "@/app/lernspiel-actions";
import { GLEICH, phKey, SPAETER, STATIONEN, stationVon, type StationId } from "@/lib/physik";
import { aufTon, klang, setzeTon, tonAn } from "../klang";
import { Konfetti } from "../Lernspiel";
import type { StationProps } from "./teile";
import { Zug } from "./Zug";
import { Auto } from "./Auto";
import { Tempo } from "./Tempo";
import { Dreieck } from "./Dreieck";
import { Schlitten } from "./Schlitten";
import { BusStation } from "./Bus";
import { Rollbrett } from "./Rollbrett";
import { Pfeil } from "./Pfeil";
import { Kraefte } from "./Kraefte";

/**
 * Physik-Labor (lib/physik.ts, docs/lernspiele.md): neun Stationen mit Experimenten zu Bewegung und Kräften (3. Klasse).
 * niko 2026-11-29: „nicht wie die bestehenden Spiele, eher ein Physik-Spiel, damit er es versteht und lernt“. Jede
 * Station hat Aufträge: etwas einstellen und ausprobieren, vorhersagen und dann beobachten, eine Zahl ausrechnen. Nach
 * jedem Auftrag der Merksatz. Sterne je Station: alles beim ersten Versuch = 3.
 */

const STATION: Record<StationId, { icon: LucideIcon; farbe: string; teil: ComponentType<StationProps> }> = {
  zug: { icon: TrainFront, farbe: "#3b82f6", teil: Zug },
  auto: { icon: Car, farbe: "#ef6c3a", teil: Auto },
  tempo: { icon: Gauge, farbe: "#e2a11b", teil: Tempo },
  dreieck: { icon: Triangle, farbe: "#8b5cf6", teil: Dreieck },
  schieben: { icon: Snowflake, farbe: "#0ea5b7", teil: Schlitten },
  bus: { icon: Bus, farbe: "#22a35a", teil: BusStation },
  rollbrett: { icon: Users, farbe: "#e2557b", teil: Rollbrett },
  pfeil: { icon: MoveUpRight, farbe: "#d9480f", teil: Pfeil },
  kraefte: { icon: Magnet, farbe: "#5b6ee1", teil: Kraefte },
};

type Phase = "plan" | "laden" | "station" | "ende" | "zettel";

export function PhysikLabor({
  token,
  geschafft: geschafftAnfang,
  sterne: sterneAnfang,
  grund,
  zurueck: zurueckZiel,
}: {
  token: string;
  /** geschaffte Aufträge („ph:station:mission“) */
  geschafft: string[];
  /** die besten Sterne je Station */
  sterne: Record<string, number>;
  /** warum es gerade passt („Physik-Test in 5 Tagen“) */
  grund?: string;
  zurueck?: string;
}) {
  const zurueck = zurueckZiel ?? `/lernen/${token}/spiele`;
  const [phase, setPhase] = useState<Phase>("plan");
  const [fehler, setFehler] = useState<string | null>(null);
  const [ton, setTon] = useState(true);
  const [geschafft, setGeschafft] = useState<Set<string>>(new Set(geschafftAnfang));
  const [sterne, setSterne] = useState<Record<string, number>>(sterneAnfang);
  const [station, setStation] = useState<StationId>("zug");
  const [rundeId, setRundeId] = useState<number | null>(null);
  const [pos, setPos] = useState(0);
  const [fertig, setFertig] = useState(false);
  const [ergebnis, setErgebnis] = useState<Map<string, string>>(new Map());
  const daneben = useRef(new Set<string>());
  const weiterRef = useRef<HTMLButtonElement | null>(null);
  const rng = useMemo(() => Math.random, []);

  useEffect(() => {
    setTon(tonAn());
    return aufTon(setTon);
  }, []);

  const st = stationVon(station)!;
  const mission = st.missionen[Math.min(pos, st.missionen.length - 1)];

  const starten = async (id: StationId) => {
    setPhase("laden");
    setFehler(null);
    const r = await physikStartenAction(token, id);
    if ("fehler" in r) {
      setFehler(r.fehler);
      setPhase("plan");
      return;
    }
    daneben.current = new Set();
    setStation(id);
    setRundeId(r.rundeId);
    setPos(0);
    setFertig(false);
    setErgebnis(new Map());
    setPhase("station");
  };

  const speichern = async (e: Map<string, string>) => {
    if (rundeId === null || !e.size) return;
    const r = await spielBeendenAction(
      token,
      rundeId,
      [...e.entries()].map(([key, wahl]) => ({ key, wahl })),
    );
    if (!("fehler" in r) && r.physik) {
      setGeschafft(new Set(r.physik.geschafft));
      setSterne(r.physik.sterne);
    }
  };

  // Stationen melden auch aus der Animation heraus: immer den aktuellen Auftrag nehmen, nie zweimal
  const jetzt = useRef({ rundeId, station, mission: mission.id, pos, fertig });
  const gleicherAuftrag = jetzt.current.rundeId === rundeId && jetzt.current.pos === pos;
  jetzt.current = { rundeId, station, mission: mission.id, pos, fertig: fertig || (gleicherAuftrag && jetzt.current.fertig) };
  const missionGeschafft = () => {
    const j = jetzt.current;
    if (j.fertig) return;
    j.fertig = true;
    const key = phKey(j.station, j.mission);
    setErgebnis((e) => new Map(e).set(key, daneben.current.has(j.mission) ? SPAETER : GLEICH));
    setFertig(true);
    klang.stern(j.pos);
    // der Merksatz erscheint unten: hinscrollen
    setTimeout(() => weiterRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
  };
  const missionDaneben = () => {
    if (!jetzt.current.fertig) daneben.current.add(jetzt.current.mission);
  };

  const weiter = async () => {
    if (pos + 1 < st.missionen.length) {
      setPos(pos + 1);
      setFertig(false);
      return;
    }
    setPhase("laden");
    await speichern(ergebnis);
    setRundeId(null);
    setPhase("ende");
  };

  const verlassen = async () => {
    // was geschafft ist, zählt auch, wenn die Station nicht fertig ist
    if (phase === "station" && ergebnis.size) await speichern(ergebnis);
    setRundeId(null);
    setPhase("plan");
  };

  const zahl = Object.keys(sterne).length;
  const summe = STATIONEN.reduce((n, s) => n + (sterne[s.id] ?? 0), 0);
  const naechste = STATIONEN.find((s) => !sterne[s.id]) ?? null;

  const kopf = (
    <div className="ls-kopf">
      {phase === "station" || phase === "ende" || phase === "zettel" ? (
        <button type="button" className="ls-zu treffer" onClick={() => void verlassen()} aria-label="Zum Laborplan" data-testid="ph-zum-plan">
          <ArrowLeft size={24} aria-hidden />
        </button>
      ) : (
        <Link href={zurueck} className="ls-zu treffer" aria-label="Spiel schließen" data-testid="ph-schliessen">
          <X size={24} aria-hidden />
        </Link>
      )}
      {phase === "station" ? (
        <span className="ph-punkte" aria-label={`Auftrag ${pos + 1} von ${st.missionen.length}`} data-testid="ph-fortschritt">
          {st.missionen.map((m, i) => (
            <i key={m.id} data-fertig={i < pos || (i === pos && fertig) ? "" : undefined} data-jetzt={i === pos ? "" : undefined} />
          ))}
        </span>
      ) : (
        <span className="flex-1" />
      )}
      <button type="button" className="ls-zu treffer" onClick={() => setzeTon(!ton)} aria-pressed={!ton} aria-label={ton ? "Töne ausschalten" : "Töne einschalten"}>
        {ton ? <Volume2 size={22} aria-hidden /> : <VolumeX size={22} aria-hidden />}
      </button>
    </div>
  );

  // ---------- Laborplan: Station wählen ----------
  if (phase === "plan" || phase === "laden") {
    return (
      <div className="ls ph" role="dialog" aria-modal="true" aria-label="Physik-Labor">
        {kopf}
        <div className="ls-mitte ls-rollt" data-testid="ph-plan">
          <p className="ls-oberzeile">Physik · Bewegung und Kräfte</p>
          <h1 className="ls-titel">Physik-Labor</h1>
          <div className="ph-stand">
            <span className="ph-stand-zahl tabular-nums" data-testid="ph-stationen">
              <FlaskConical size={18} aria-hidden /> {zahl} von 9 Stationen
            </span>
            <span className="ph-stand-zahl tabular-nums" data-testid="ph-sterne">
              <Star size={18} fill="currentColor" aria-hidden /> {summe} von 27
            </span>
            {grund && (
              <span className="ls-grund" data-testid="ph-grund">
                <BookOpen size={16} aria-hidden />
                {grund}
              </span>
            )}
          </div>
          <p className="ph-sprech">Probier aus, schau genau hin, und finde heraus, wie Bewegung und Kräfte funktionieren.</p>
          <ol className="ph-plan" data-testid="ph-stationen-liste">
            {STATIONEN.map((s) => {
              const S = STATION[s.id];
              const n = sterne[s.id] ?? 0;
              const teils = s.missionen.filter((m) => geschafft.has(phKey(s.id, m.id))).length;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    className="ph-station"
                    style={{ ["--f" as string]: S.farbe }}
                    data-geschafft={n > 0 ? "" : undefined}
                    data-jetzt={naechste?.id === s.id ? "" : undefined}
                    disabled={phase === "laden"}
                    onClick={() => void starten(s.id)}
                    data-testid={`ph-station-${s.id}`}
                  >
                    <span className="ph-station-bild" aria-hidden>
                      <S.icon size={26} strokeWidth={2.2} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <small>Station {s.nr}</small>
                      <b>{s.titel}</b>
                      <span className="ph-station-kurz">{s.kurz}</span>
                    </span>
                    <span className="ph-station-stand">
                      <span className="ph-station-sterne" aria-label={`${n} von 3 Sternen`}>
                        {[0, 1, 2].map((i) => (
                          <Star key={i} size={16} fill={i < n ? "currentColor" : "none"} data-an={i < n ? "" : undefined} aria-hidden />
                        ))}
                      </span>
                      {n === 0 && teils > 0 && (
                        <small className="tabular-nums">
                          {teils}/{s.missionen.length}
                        </small>
                      )}
                    </span>
                    <ChevronRight size={20} className="shrink-0 opacity-60" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ol>
          <button type="button" className="ls-knopf ph-zettel-knopf" data-zweit onClick={() => setPhase("zettel")} data-testid="ph-zettel">
            <BookOpen size={18} aria-hidden /> Lernzettel: alle Merksätze
          </button>
          {fehler && (
            <p className="ls-fehler mt-6" role="alert">
              {fehler}
            </p>
          )}
        </div>
      </div>
    );
  }

  // ---------- Lernzettel ----------
  if (phase === "zettel") {
    return (
      <div className="ls ph" role="dialog" aria-modal="true" aria-label="Lernzettel">
        {kopf}
        <div className="ls-mitte ls-rollt" data-testid="ph-zettel-seite">
          <h1 className="ls-titel">Lernzettel</h1>
          {STATIONEN.map((s) => (
            <section key={s.id} className="ls-blatt ph-zettel">
              <h2>
                {s.nr}. {s.titel} <small>{s.kurz}</small>
              </h2>
              <ul>
                {s.zettel.map((z) => (
                  <li key={z}>{z}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    );
  }

  // ---------- Station fertig ----------
  if (phase === "ende") {
    const gleich = [...ergebnis.values()].filter((w) => w === GLEICH).length;
    const n = st.missionen.length;
    const s = gleich === n ? 3 : n - gleich <= 1 ? 2 : 1;
    const weiterSt = STATIONEN.find((x) => x.nr === st.nr + 1);
    return (
      <div className="ls ph" role="dialog" aria-modal="true" aria-label="Station geschafft">
        {kopf}
        {s === 3 && <Konfetti />}
        <div className="ls-mitte ls-rollt ls-staffel text-center" data-testid="ph-ende">
          <p className="ls-oberzeile mt-4">Station {st.nr} geschafft</p>
          <h1 className="ls-titel">{st.titel}</h1>
          <div className="ph-ende-sterne" aria-label={`${s} von 3 Sternen`} data-testid="ph-ende-sterne" data-sterne={s}>
            {[0, 1, 2].map((i) => (
              <Star key={i} size={44} fill={i < s ? "currentColor" : "none"} data-an={i < s ? "" : undefined} aria-hidden />
            ))}
          </div>
          <p className="ph-sprech">
            {gleich} von {n} Aufträgen beim ersten Versuch.
          </p>
          <section className="ls-blatt ph-zettel mt-4 text-left">
            <h2>Das hast du herausgefunden</h2>
            <ul>
              {st.zettel.map((z) => (
                <li key={z}>{z}</li>
              ))}
            </ul>
          </section>
          <div className="mt-5 flex flex-col gap-3">
            {weiterSt && (
              <button type="button" className="ls-knopf h-14 px-6 text-[18px]" onClick={() => void starten(weiterSt.id)} data-testid="ph-naechste">
                Weiter zu Station {weiterSt.nr}: {weiterSt.titel}
              </button>
            )}
            <button type="button" className="ls-knopf h-12 px-6" data-zweit onClick={() => setPhase("plan")}>
              Zum Laborplan
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- In der Station ----------
  const Teil = STATION[station].teil;
  return (
    <div className="ls ph" role="dialog" aria-modal="true" aria-label={st.titel}>
      {kopf}
      <div className="ls-mitte ls-rollt ph-in" data-testid="ph-station">
        <p className="ls-oberzeile">
          Station {st.nr} · {st.titel}
        </p>
        <div className="ph-auftrag" key={mission.id} data-testid="ph-auftrag" data-mission={mission.id}>
          <span className="ph-auftrag-nr">Auftrag {pos + 1}</span>
          <p>{mission.auftrag}</p>
        </div>
        <Teil key={rundeId ?? 0} mission={mission.id} geschafft={missionGeschafft} daneben={missionDaneben} rng={rng} />
        {fertig && (
          <div className="ph-merke" data-testid="ph-merke">
            <p>
              <b>Merke:</b> {mission.merke}
            </p>
            <button type="button" ref={weiterRef} className="ls-knopf h-13 w-full px-6 text-[18px]" onClick={() => void weiter()} data-testid="ph-weiter">
              {pos + 1 < st.missionen.length ? "Nächster Auftrag" : "Station abschließen"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
