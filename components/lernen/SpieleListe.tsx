import "@/components/lernen/spiele.css";
import "@/components/lernen/torlauf.css";
import Link from "next/link";
import { Atom, Brain, CalendarDays, ChevronRight, Flame, MapPinned, Star } from "lucide-react";
import type { CSSProperties } from "react";
import { TAGESZIEL } from "@/lib/torlauf";
import { serie, skillFuerSpiel, spielWoher } from "@/lib/lernspiele";
import { hatEndlos, istNeuesSpiel, torTauglich, type BestenZeile, SPIEL_ARTEN, SPIEL_DEKO, SPIEL_FACH, SPIEL_KURZ, SPIEL_TITEL, type SpielArt, type SpielVorschlag } from "@/lib/lernspiele-typen";
import { Aufklappen } from "@/components/ui";
import type * as repo from "@/lib/repo";
import { SteinBild } from "./FunkelSteine";
import { PhantomGesicht } from "./PhantomGesicht";

/**
 * So viele Spiele stehen offen da (niko, 9.12.2026: „zu viele Spiele“, „sehr unübersichtlich“): „Für dich“, die Spiele mit einem
 * Anlass (Test, Stoff der letzten Einheit) und dann die passendsten bis zu dieser Zahl. Alles andere liegt hinter „Mehr Spiele“.
 */
const OFFEN = 5;

/** Warum ein Spiel gerade passt, kurz für das Schild auf der Kachel. */
const SCHILD: Partial<Record<SpielVorschlag["quelle"], string>> = { pruefung: "Schularbeit", stoff: "Dein Stoff", einheit: "Letzte Einheit", lernstand: "Üben lohnt sich" };

/**
 * Die Spiele eines Schülers: oben „Für dich“ das Spiel, das gerade zum Stoff passt, darunter alle Spiele als Kacheln
 * nach Fach. Im Tab „Spiele“ der Schüler-App und am Schüler-Tablet in der Einheit (app/geraet/page.tsx); `href` sagt,
 * wohin eine Kachel führt. `vorschlaege` darf nicht leer sein.
 */
export function SpieleListe({
  student,
  heute,
  lernstand,
  vorschlaege,
  href,
  bloecke,
  blockPlatz,
  funkel,
  funkelPlatz,
  tor,
  torPlatz,
  torHeute = 0,
  glas,
  wort,
  phantom,
  blatt,
  bio,
  biotest,
  oesterreich,
  physik,
  funktionen,
  geometrie,
  graphen,
  reported,
  europa,
  feder,
}: {
  student: repo.Student;
  heute: string;
  lernstand: Map<string, number | null>;
  vorschlaege: SpielVorschlag[];
  href: (art: SpielArt) => string;
  /** Blockwerk mit den Karten eines Spiels; ohne Angabe keine Kachel */
  bloecke?: (art: SpielArt) => string;
  /** Blockwerk: der eigene Platz in der Bestenliste (steht dann auf der Kachel) */
  blockPlatz?: BestenZeile | null;
  /** Funkelfeld: wie `bloecke` (lib/funkelfeld.ts); ohne Angabe keine Kachel */
  funkel?: (art: SpielArt) => string;
  funkelPlatz?: BestenZeile | null;
  /** Torlauf: wie `bloecke` (lib/torlauf.ts), mit einem Spiel, das Antworten zum Wählen hat; ohne Angabe keine Kachel */
  tor?: (art: SpielArt) => string;
  torPlatz?: BestenZeile | null;
  /** Torlauf: so viele Tore heute richtig (Tagesziel, lib/torlauf.ts `TAGESZIEL`) */
  torHeute?: number;
  /** Glasklar (lib/glasklar.ts): wohin die Kachel führt, das passendste Thema und der eigene Platz; ohne Angabe keine Kachel */
  glas?: { href: string; thema: string; platz?: BestenZeile | null };
  /** Wortschloss (lib/wortschloss.ts): wie `glas` */
  wort?: { href: string; thema: string; platz?: BestenZeile | null };
  /** Phantombild (lib/phantombild.ts): wohin die Kachel führt, warum gerade (dann steht sie ganz oben) und der eigene Platz */
  phantom?: { href: string; grund?: string; platz?: BestenZeile | null };
  /** Blätter bestimmen (lib/blaetter.ts): wohin die Kachel führt und warum gerade (dann steht sie ganz oben) */
  blatt?: { href: string; grund?: string };
  /** Biolabor (lib/biolabor.ts): wohin die Kachel führt, warum gerade (dann ganz oben) und wie viele Aufgaben sicher sind */
  bio?: { href: string; grund?: string; sicher: number };
  /** Bio Test 4.Klasse Vorbereitung De La Salle (lib/biotest.ts): wohin, warum gerade (dann ganz oben), wie viele Felder sicher sind */
  biotest?: { href: string; grund?: string; sicher: number };
  /** Österreich erobern (lib/oesterreich.ts): wohin, warum gerade (dann ganz oben), wie viele Bundesländer erobert sind */
  oesterreich?: { href: string; grund?: string; erobert: number };
  /** Physik-Labor (lib/physik.ts): wohin, warum gerade (dann ganz oben), wie viele Stationen geschafft sind */
  physik?: { href: string; grund?: string; stationen: number };
  /** Funktionen verstehen (lib/funktionen.ts): wohin, warum gerade (dann ganz oben), wie viele Kapitel verstanden sind */
  funktionen?: { href: string; grund?: string; verstanden: number; von: number };
  /** Geometrie verstehen (lib/geometrie.ts): wohin, warum gerade (dann ganz oben), wie viele Kapitel verstanden sind */
  geometrie?: { href: string; grund?: string; verstanden: number; von: number };
  /** Funktionen zeichnen (lib/graphen.ts): wohin, warum gerade (dann ganz oben), wie viele gezeichnet und davon ganz richtig */
  graphen?: { href: string; grund?: string; gezeichnet: number; richtig: number };
  /** Reported Speech (lib/reported.ts): wohin, warum gerade (dann ganz oben), wie viele Kapitel verstanden sind */
  reported?: { href: string; grund?: string; verstanden: number; von: number };
  /** Europa (lib/europa.ts): wohin die Kachel führt, warum gerade (dann ganz oben) und wie viele Länder erobert sind */
  europa?: { href: string; grund?: string; erobert: number };
  /** Federwacht (lib/federwacht.ts): nikos Vogel-Spiel, nur zum Spielen; steht unter den Lernspielen, nie darüber */
  feder?: { href: string; rekord: number; weiter: number | null };
}) {
  const erstes = vorschlaege[0];
  const tage = serie(student.id, heute);
  const grundVon = new Map(vorschlaege.map((v) => [v.art, v]));
  // Blockwerk: die Fragen kommen aus dem Spiel, das am besten passt (nur Spiele mit einzelnen Karten)
  const blockArt = vorschlaege.find((v) => hatEndlos(v.art))?.art;
  const torArt = vorschlaege.find((v) => torTauglich(v.art))?.art;
  const faecher = [...new Set(SPIEL_ARTEN.map((a) => SPIEL_FACH[a]))]
    .map((fach) => ({ fach, spiele: [...new Set(vorschlaege.map((v) => v.art))].filter((a) => SPIEL_FACH[a] === fach) }))
    .filter((f) => f.spiele.length > 0);
  const phantomKachel = phantom && (
    <Link href={phantom.href} className={`sp-block panel ${phantom.grund ? "mt-3" : ""}`} data-testid="spiele-phantombild">
      <span className="sp-phantom-bild" aria-hidden>
        <PhantomGesicht bau={KACHEL_GESICHT} ausschnitt="kopf" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="sp-titel">Phantombild</span>
          {(phantom.grund || istNeuesSpiel("phantom", heute)) && <span className="sp-schild">{phantom.grund ? "Dein Stoff" : "Neu"}</span>}
        </span>
        <span className="sp-kurz">Personenbeschreibung: lies die Zeugenaussage, bau die Person und lern deinen Text auswendig.</span>
        {phantom.grund && <span className="mt-1 block text-[13px] font-semibold text-ink-2">{phantom.grund}</span>}
        {phantom.platz && (
          <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-phantombild-platz">
            Platz {phantom.platz.platz} · Rekord {phantom.platz.punkte.toLocaleString("de-AT")}
          </span>
        )}
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
  const blattKachel = blatt && (
    <Link href={blatt.href} className="sp-block panel mt-3" data-testid="spiele-blaetter">
      <span className="sp-blatt-bild" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/spiele/blaetter/blatt-22.webp" alt="" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="sp-titel">Blätter bestimmen</span>
          <span className="sp-schild">{blatt.grund ? "Test" : "Biologie"}</span>
        </span>
        <span className="sp-kurz">Schau das Blatt an: welche Pflanze, welche Familie? Mit allen 26 Blättern deiner Sammlung.</span>
        {blatt.grund && <span className="mt-1 block text-[13px] font-semibold text-ink-2">{blatt.grund}</span>}
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
  const europaKachel = europa && (
    <Link href={europa.href} className="sp-block panel mt-3" data-testid="spiele-europa">
      <EuropaKachelBild />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="sp-titel">Europa</span>
          <span className="sp-schild">{europa.grund ? "Test" : "Geografie"}</span>
        </span>
        <span className="sp-kurz">Länder, Hauptstädte und Flaggen auf der Karte. Erobere ganz Europa.</span>
        <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-europa-stand">
          {europa.grund ?? (europa.erobert > 0 ? `${europa.erobert} von 47 Ländern erobert` : "Neu")}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
  const kachel = (art: SpielArt, fach: string) => {
    const stand = lernstand.get(skillFuerSpiel(student, art, heute)) ?? null;
    const schild = SCHILD[grundVon.get(art)!.quelle];
    return (
      <li key={art}>
        <Link href={href(art)} className="sp-kachel panel" data-fach={fach}>
          <Kaertchen art={art} />
          <span className="sp-titel">{SPIEL_TITEL[art]}</span>
          <span className="sp-kurz">{spielWoher(student, art, heute) ?? SPIEL_KURZ[art]}</span>
          <span className="sp-fuss">
            {schild ? <span className="sp-schild">{schild}</span> : <span />}
            {stand === null ? (
              <span className="text-ink-3">Neu</span>
            ) : (
              <span className="sp-stand" aria-label={`Dein Stand: ${Math.round(stand * 100)} Prozent`}>
                {!schild && (
                  <span className="sp-balken" aria-hidden>
                    <i style={{ width: `${Math.max(4, Math.round(stand * 100))}%` }} />
                  </span>
                )}
                <span className="num">{Math.round(stand * 100)} %</span>
              </span>
            )}
          </span>
        </Link>
      </li>
    );
  };
  // offen: „Für dich“, die Spiele mit Anlass, dann die passendsten Spiele bis OFFEN; der Rest hinter „Mehr Spiele“
  const mitAnlass = [graphen?.grund, geometrie?.grund, reported?.grund, funktionen?.grund, physik?.grund, oesterreich?.grund, biotest?.grund, bio?.grund, blatt?.grund, europa?.grund, phantom?.grund].filter(Boolean).length;
  const alle = [...new Set(vorschlaege.map((v) => v.art))];
  const oben = alle.filter((a) => a !== erstes.art).slice(0, Math.max(0, OFFEN - 1 - mitAnlass));
  const nichtOffen = new Set<SpielArt>([erstes.art, ...oben]);
  const rest = faecher.map((f) => ({ fach: f.fach, spiele: f.spiele.filter((a) => !nichtOffen.has(a)) })).filter((f) => f.spiele.length > 0);
  // Spielhalle: die Spiele mit Punkten in einer Reihe zum Wischen; Test- und Themenspiele ohne Anlass darunter
  const halle = [bloecke && blockArt, tor && torArt, funkel && blockArt, glas, wort, phantom && !phantom.grund].filter(Boolean).length;
  const weitere = [graphen && !graphen.grund, biotest && !biotest.grund, bio && !bio.grund, blatt && !blatt.grund, oesterreich && !oesterreich.grund, physik && !physik.grund, funktionen && !funktionen.grund, geometrie && !geometrie.grund, reported && !reported.grund, europa && !europa.grund].filter(Boolean).length;
  const mehr = halle + rest.reduce((n, f) => n + f.spiele.length, 0) + weitere;
  return (
    <>
      {/* das Spiel, das gerade am besten passt */}
      <section className="buehne mt-6 px-6 py-6" aria-label="Für dich" data-testid="spiele-fuer-dich">
        <div className="relative z-10">
          <p className="buehne-meta flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold tracking-wide uppercase">
            <span>Für dich</span>
            {tage > 0 && (
              <span className="inline-flex items-center gap-1 normal-case text-[#ffd34d]">
                <Flame size={15} fill="currentColor" aria-hidden />
                {tage === 1 ? "1 Tag in Folge" : `${tage} Tage in Folge`}
              </span>
            )}
          </p>
          <h2 className="display mt-1 text-[28px] leading-tight font-extrabold tracking-[-0.02em]">{SPIEL_TITEL[erstes.art]}</h2>
          <p className="buehne-meta mt-1 flex items-center gap-1.5 text-[15px]">
            {erstes.quelle === "pruefung" && <CalendarDays size={15} aria-hidden />}
            {erstes.quelle === "fach" ? SPIEL_KURZ[erstes.art] : erstes.grund}
          </p>
          <Link href={href(erstes.art)} className="btn btn-primary btn-lg mt-5">
            Spielen <ChevronRight size={18} aria-hidden />
          </Link>
        </div>
        <Kaertchen art={erstes.art} gross />
      </section>

      {graphen?.grund && <GraphenKachel {...graphen} className="mt-3" />}
      {geometrie?.grund && <GeometrieKachel {...geometrie} className="mt-3" />}
      {reported?.grund && <ReportedKachel {...reported} className="mt-3" />}
      {funktionen?.grund && <FunktionenKachel {...funktionen} className="mt-3" />}
      {physik?.grund && <PhysikKachel {...physik} className="mt-3" />}
      {oesterreich?.grund && <OesterreichKachel {...oesterreich} className="mt-3" />}
      {biotest?.grund && <BioTestKachel {...biotest} className="mt-3" />}
      {bio?.grund && <BioKachel {...bio} className="mt-3" />}
      {blatt?.grund && blattKachel}
      {europa?.grund && europaKachel}
      {phantom?.grund && phantomKachel}

      {oben.length > 0 && (
        <ul className="staffel mt-3 grid grid-cols-2 gap-3 md:grid-cols-3" data-testid="spiele-oben">
          {oben.map((art) => kachel(art, SPIEL_FACH[art]))}
        </ul>
      )}

      {feder && <FederKachel {...feder} heute={heute} className="mt-3" />}

      {mehr > 0 && (
        <section className="mt-9" data-testid="spiele-mehr">
          <Aufklappen label={`Mehr Spiele (${mehr})`}>
            <div className="grid gap-7">
      {halle > 0 && (
        <section className="min-w-0" aria-labelledby="spiele-halle" data-testid="spiele-halle">
          <h2 id="spiele-halle" className="mb-3 flex items-baseline gap-2 text-[18px] font-semibold">
            Spielhalle
            <span className="text-[14px] font-normal text-ink-3">{halle} Spiele mit Punkten{halle > 1 ? " · wischen" : ""}</span>
          </h2>
          <div className="sp-halle">
      {bloecke && blockArt && (
        <Link href={bloecke(blockArt)} className="sp-block panel" data-testid="spiele-blockwerk">
          <span className="sp-block-bild" aria-hidden>
            {[0, 0, 3, 1, 1, 1, 2, 4, 2].map((f, i) => (
              <i key={i} data-f={f} data-leer={[2, 6].includes(i) ? "" : undefined} />
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="sp-titel">Blockwerk</span>
              {istNeuesSpiel("bloecke", heute) && <span className="sp-schild">Neu</span>}
            </span>
            <span className="sp-kurz">Teile legen, Reihen räumen. Neue Teile gibt es für Fragen aus {SPIEL_TITEL[blockArt]}.</span>
            {blockPlatz && (
              <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-blockwerk-platz">
                Platz {blockPlatz.platz} · Rekord {blockPlatz.punkte.toLocaleString("de-AT")}
              </span>
            )}
          </span>
          <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
        </Link>
      )}

      {tor && torArt && (
        <Link href={tor(torArt)} className="sp-block panel" data-testid="spiele-torlauf">
          <span className="sp-tor-bild" aria-hidden>
            <span className="tl-mini">
              <i />
              <i />
              <i />
              <b />
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="sp-titel">Torlauf</span>
              {istNeuesSpiel("tor", heute) && <span className="sp-schild">Neu</span>}
            </span>
            <span className="sp-kurz">Lauf durch das Tor mit der richtigen Antwort. Fragen aus {SPIEL_TITEL[torArt]}.</span>
            <span className={torHeute >= TAGESZIEL ? "sp-tagesziel" : "sp-tagesziel text-ink-2"} data-geschafft={torHeute >= TAGESZIEL ? "" : undefined} data-testid="spiele-torlauf-tagesziel">
              {torHeute >= TAGESZIEL ? (
                <>
                  <Star size={13} fill="currentColor" aria-hidden /> Tagesziel geschafft
                </>
              ) : (
                <>
                  <span className="whitespace-nowrap">
                    Tagesziel {torHeute} von {TAGESZIEL}
                  </span>
                  <i style={{ "--anteil": `${(torHeute / TAGESZIEL) * 100}%` } as CSSProperties} aria-hidden />
                </>
              )}
            </span>
            {torPlatz && (
              <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-torlauf-platz">
                Platz {torPlatz.platz} · Rekord {torPlatz.punkte.toLocaleString("de-AT")}
              </span>
            )}
          </span>
          <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
        </Link>
      )}

      {funkel && blockArt && (
        <Link href={funkel(blockArt)} className="sp-block panel" data-testid="spiele-funkelfeld">
          <span className="sp-funkel-bild" aria-hidden>
            {[0, 1, 0, 2, 2, 2, 3, 4, 1].map((f, i) => (
              <span key={i} className="ff-mini-stein" data-f={f} data-an={i >= 3 && i <= 5 ? "" : undefined}>
                <SteinBild f={f} />
              </span>
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="sp-titel">Funkelfeld</span>
              {istNeuesSpiel("funkel", heute) && <span className="sp-schild">Neu</span>}
            </span>
            <span className="sp-kurz">Drei gleiche Steine in eine Linie. Neue Züge gibt es für Fragen aus {SPIEL_TITEL[blockArt]}.</span>
            {funkelPlatz && (
              <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-funkelfeld-platz">
                Platz {funkelPlatz.platz} · Rekord {funkelPlatz.punkte.toLocaleString("de-AT")}
              </span>
            )}
          </span>
          <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
        </Link>
      )}

      {glas && (
        <Link href={glas.href} className="sp-block panel" data-testid="spiele-glasklar">
          <span className="sp-glas-bild" aria-hidden>
            {[
              [0, 1, 0],
              [1, 0, 1],
              [2, 2, 2],
            ].map((r, i) => (
              <span key={i} data-zu={i === 2 ? "" : undefined}>
                {r.map((f, j) => (
                  <i key={j} data-f={f} />
                ))}
              </span>
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="sp-titel">Glasklar</span>
              {istNeuesSpiel("glas", heute) && <span className="sp-schild">Neu</span>}
            </span>
            <span className="sp-kurz">Sortier die Begriffe in die richtigen Gläser: {glas.thema}.</span>
            {glas.platz && (
              <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-glasklar-platz">
                Platz {glas.platz.platz} · Rekord {glas.platz.punkte.toLocaleString("de-AT")}
              </span>
            )}
          </span>
          <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
        </Link>
      )}

      {wort && (
        <Link href={wort.href} className="sp-block panel" data-testid="spiele-wortschloss">
          <span className="sp-wort-bild" aria-hidden>
            {(["ja", "nein", "fast", "ja"] as const).map((f, i) => (
              <i key={i} data-f={f}>
                {"WORT"[i]}
              </i>
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="sp-titel">Wortschloss</span>
              {istNeuesSpiel("wort", heute) && <span className="sp-schild">Neu</span>}
            </span>
            <span className="sp-kurz">Errate das Wort zum Hinweis in sechs Versuchen: {wort.thema}.</span>
            {wort.platz && (
              <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-wortschloss-platz">
                Platz {wort.platz.platz} · Rekord {wort.platz.punkte.toLocaleString("de-AT")}
              </span>
            )}
          </span>
          <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
        </Link>
      )}

      {phantom && !phantom.grund && phantomKachel}
          </div>
        </section>
      )}

      {rest.map(({ fach, spiele }) => (
        <section key={fach} className="min-w-0" aria-labelledby={`spiele-${fach}`}>
          <h2 id={`spiele-${fach}`} className="mb-3 flex items-baseline gap-2 text-[18px] font-semibold">
            {fach}
            <span className="text-[14px] font-normal text-ink-3">{spiele.length === 1 ? "1 Spiel" : `${spiele.length} Spiele`}</span>
          </h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3" data-testid={`spiele-${fach.toLowerCase()}`}>
            {spiele.map((art) => kachel(art, fach))}
          </ul>
        </section>
      ))}

      {weitere > 0 && (
        <section className="min-w-0" aria-labelledby="spiele-weitere" data-testid="spiele-weitere">
          <h2 id="spiele-weitere" className="mb-3 text-[18px] font-semibold">
            Zu einem Thema
          </h2>
            <div className="space-y-3">
              {biotest && !biotest.grund && <BioTestKachel {...biotest} />}
              {bio && !bio.grund && <BioKachel {...bio} />}
              {blatt && !blatt.grund && blattKachel}
              {oesterreich && !oesterreich.grund && <OesterreichKachel {...oesterreich} />}
              {graphen && !graphen.grund && <GraphenKachel {...graphen} />}
              {geometrie && !geometrie.grund && <GeometrieKachel {...geometrie} />}
              {funktionen && !funktionen.grund && <FunktionenKachel {...funktionen} />}
              {reported && !reported.grund && <ReportedKachel {...reported} />}
              {physik && !physik.grund && <PhysikKachel {...physik} />}
              {europa && !europa.grund && europaKachel}
            </div>
        </section>
      )}
            </div>
          </Aufklappen>
        </section>
      )}
    </>
  );
}

/** Zwei, drei schräge Kärtchen mit Wörtern aus dem Spiel: jedes Spiel sieht auf einen Blick anders aus. */
function Kaertchen({ art, gross }: { art: SpielArt; gross?: boolean }) {
  return (
    <span className="sp-kaertchen" data-gross={gross ? "" : undefined} aria-hidden>
      {SPIEL_DEKO[art].slice(0, 3).map((w, i) => (
        <i key={w} data-i={i}>
          {w}
        </i>
      ))}
    </span>
  );
}

/** Das Gesicht auf der Kachel von Phantombild. */
const KACHEL_GESICHT = { person: "frau", koerperbau: "schlank", haut: "gebraeunt", gesicht: "oval", augen: "braun", nase: "klein", mund: "voll", frisur: "langlocken", haarfarbe: "schwarz", bart: "kein", oberteil: "jacke", farbe: "rot", brille: "eckig", schmuck: "ohrringe", besonderes: "nichts" } as const;

/** Drei kleine Flaggen übereinander als Bild der Kachel „Europa“. */
export function EuropaKachelBild() {
  return (
    <span className="sp-europa-bild" aria-hidden>
      {["at", "fr", "it"].map((c, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={c} src={`/spiele/europa/flaggen/${c}.svg`} alt="" data-i={i} />
      ))}
    </span>
  );
}

/** Die Kachel „Biolabor“ (lib/biolabor.ts): die Erbse aus dem Labor mit der DNA. */
export function BioKachel({ href, grund, sicher, className = "" }: { href: string; grund?: string; sicher: number; className?: string }) {
  return (
    <Link href={href} className={`sp-block panel ${className}`} data-testid="spiele-bio">
      <span className="sp-bio-bild" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/spiele/biolabor/dna.webp" alt="" className="sp-bio-dna" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/spiele/biolabor/maskottchen-ruhig.webp" alt="" className="sp-bio-erbsi" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="sp-titel">Biolabor</span>
          <span className="sp-schild">{grund ? "Test" : "Biologie"}</span>
        </span>
        <span className="sp-kurz">Genetik, Kreuzungsschemata, Blutgruppen, Nervensystem und Hormone.</span>
        <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-bio-stand">
          {grund ?? (sicher > 0 ? `${sicher} Aufgaben sicher` : "Neu")}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}

/** Die Kachel „Bio Test 4.Klasse Vorbereitung De La Salle“ (lib/biotest.ts): die Übungen der Lehrkraft. */
export function BioTestKachel({ href, grund, sicher, className = "" }: { href: string; grund?: string; sicher: number; className?: string }) {
  return (
    <Link href={href} className={`sp-block panel ${className}`} data-testid="spiele-biotest">
      <span className="sp-bio-bild sp-biotest-bild" aria-hidden>
        <Brain size={30} strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="sp-titel">Bio Test 4.Klasse Vorbereitung De La Salle</span>
        </span>
        <span className="sp-kurz">Die Übungen deiner Lehrkraft: Evolution des Menschen und Nervensystem.</span>
        <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-biotest-stand">
          {grund ?? (sicher > 0 ? `${sicher} Felder sicher` : "Neu")}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}

/** Die Kachel „Österreich erobern“ (lib/oesterreich.ts): Bundesländer, Hauptstädte und Bevölkerung für den GWB-Test. */
export function OesterreichKachel({ href, grund, erobert, className = "" }: { href: string; grund?: string; erobert: number; className?: string }) {
  return (
    <Link href={href} className={`sp-block panel ${className}`} data-testid="spiele-oesterreich">
      <span className="sp-bio-bild sp-oe-bild" aria-hidden>
        <MapPinned size={30} strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="sp-titel">Österreich erobern</span>
        <span className="sp-kurz">Bundesländer, Hauptstädte, Einwohner, Altersaufbau und Begriffe für deinen Geo-Test.</span>
        <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-oesterreich-stand">
          {grund ?? (erobert > 0 ? `${erobert} von 9 Bundesländern erobert` : "Neu")}
          {grund && erobert > 0 ? ` · ${erobert} von 9 erobert` : ""}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}

/** Die Kachel „Funktionen verstehen“ (lib/funktionen.ts): kein Spiel mit Punkten, Kapitel zum Begreifen. */
export function FunktionenKachel({ href, grund, verstanden, von, className = "" }: { href: string; grund?: string; verstanden: number; von: number; className?: string }) {
  return (
    <Link href={href} className={`sp-block panel ${className}`} data-testid="spiele-funktionen">
      <span className="sp-bio-bild sp-fv-bild" aria-hidden>
        <svg viewBox="0 0 58 64">
          <path d="M9 12h40M9 22h40M9 32h40M9 42h40M9 52h40M9 8v48M19 8v48M29 8v48M39 8v48M49 8v48" className="sp-fv-gitter" />
          <path d="M5 42h48M19 4v56" className="sp-fv-achse" />
          <path d="M9 58L45 8" className="sp-fv-linie" />
          <circle cx="19" cy="44" r="4" className="sp-fv-d" />
          <circle cx="33.4" cy="24" r="4" className="sp-fv-k" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="sp-titel">Funktionen verstehen</span>
        <span className="sp-kurz">Lineare Funktion: an der Geraden ziehen und sehen, was k und d machen. Ohne Punkte, ohne Zeit.</span>
        <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-funktionen-stand">
          {grund ?? (verstanden > 0 ? `${verstanden} von ${von} Kapiteln verstanden` : "Neu")}
          {grund && verstanden > 0 ? ` · ${verstanden} von ${von} verstanden` : ""}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}

/** Die Kachel „Funktionen zeichnen“ (lib/graphen.ts): Erklärung und Übungen zu Parabel, Hyperbel und Wurzelfunktion. */
export function GraphenKachel({ href, grund, gezeichnet, richtig, className = "" }: { href: string; grund?: string; gezeichnet: number; richtig: number; className?: string }) {
  return (
    <Link href={href} className={`sp-block panel ${className}`} data-testid="spiele-graphen">
      <span className="sp-bio-bild sp-fv-bild" aria-hidden>
        <svg viewBox="0 0 58 64">
          <path d="M9 12h40M9 22h40M9 32h40M9 42h40M9 52h40M9 8v48M19 8v48M29 8v48M39 8v48M49 8v48" className="sp-fv-gitter" />
          <path d="M5 42h48M29 4v56" className="sp-fv-achse" />
          <path d="M13 10Q29 74 45 10" className="sp-fv-linie" />
          <path d="M33 10Q35 35 52 37" className="sp-fv-linie" style={{ stroke: "#ee7a1e" }} />
          <path d="M25 58Q23 47 6 46" className="sp-fv-linie" style={{ stroke: "#ee7a1e" }} />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="sp-titel">Funktionen zeichnen</span>
        <span className="sp-kurz">Parabel, Hyperbel, Wurzelfunktion: Erklärung lesen, dann Wertetabelle ausfüllen, Graph zeichnen und erkennen.</span>
        <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-graphen-stand">
          {grund ?? (gezeichnet > 0 ? `${gezeichnet} gezeichnet, ${richtig} ganz richtig` : "Neu")}
          {grund && gezeichnet > 0 ? ` · ${gezeichnet} gezeichnet, ${richtig} ganz richtig` : ""}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}

/** Die Kachel „Geometrie verstehen“ (lib/geometrie.ts): Höhensatz und Kathetensatz, Kapitel zum Begreifen. */
export function GeometrieKachel({ href, grund, verstanden, von, className = "" }: { href: string; grund?: string; verstanden: number; von: number; className?: string }) {
  return (
    <Link href={href} className={`sp-block panel ${className}`} data-testid="spiele-geometrie">
      <span className="sp-bio-bild sp-fv-bild sp-gv-bild" aria-hidden>
        <svg viewBox="0 0 58 64">
          <rect x="22" y="13.5" width="18" height="18" className="sp-gv-quadrat" />
          <rect x="9" y="31.5" width="13" height="26" className="sp-gv-quadrat" />
          <path d="M9 31.5L22 13.5L48 31.5Z" className="sp-gv-dreieck" />
          <path d="M22 31.5V13.5" className="sp-gv-h" />
          <path d="M9 31.5L22 13.5M9 31.5H22" className="sp-gv-b" />
          <path d="M48 31.5L22 13.5M22 31.5H48" className="sp-gv-a" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="sp-titel">Höhensatz und Kathetensatz</span>
        <span className="sp-kurz">Am Dreieck ziehen und sehen, wie aus einem Quadrat ein gleich großes Rechteck wird. Dann rechnen wie im Heft. Ohne Punkte, ohne Zeit.</span>
        <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-geometrie-stand">
          {grund ?? (verstanden > 0 ? `${verstanden} von ${von} Kapiteln verstanden` : "Neu")}
          {grund && verstanden > 0 ? ` · ${verstanden} von ${von} verstanden` : ""}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}

/** Die Kachel „Reported Speech“ (lib/reported.ts): Kapitel zum Begreifen und Üben, ohne Punkte. */
export function ReportedKachel({ href, grund, verstanden, von, className = "" }: { href: string; grund?: string; verstanden: number; von: number; className?: string }) {
  return (
    <Link href={href} className={`sp-block panel ${className}`} data-testid="spiele-reported">
      <span className="sp-bio-bild sp-rs-bild" aria-hidden>
        <svg viewBox="0 0 58 64">
          <path d="M14 8h21a7 7 0 0 1 7 7v7a7 7 0 0 1-7 7H18l-7 5v-5.7A7 7 0 0 1 7 22v-7a7 7 0 0 1 7-7z" className="sp-rs-blase" />
          <path d="M13.5 15.5h6" className="sp-rs-p" />
          <path d="M24 15.5h9" className="sp-rs-z" />
          <path d="M13.5 22h13" className="sp-rs-w" />
          <path d="M23 34h21a7 7 0 0 1 7 7v7a7 7 0 0 1-4 6.3V60l-7-5H23a7 7 0 0 1-7-7v-7a7 7 0 0 1 7-7z" className="sp-rs-blase" />
          <path d="M22.5 41.5h7" className="sp-rs-p" />
          <path d="M34 41.5h11" className="sp-rs-z" />
          <path d="M22.5 48h17" className="sp-rs-w" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="sp-titel">Reported Speech</span>
        <span className="sp-kurz">Erzählen, was jemand gesagt hat: Person, Zeit, Zeitwörter, Fragen und Befehle. Ohne Punkte, ohne Zeit.</span>
        <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-reported-stand">
          {grund ?? (verstanden > 0 ? `${verstanden} von ${von} Kapiteln verstanden` : "Neu")}
          {grund && verstanden > 0 ? ` · ${verstanden} von ${von} verstanden` : ""}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}

/**
 * Die Kachel „Federwacht“ (lib/federwacht.ts; niko 2026-12-11, „Nur das Spiel“): das einzige Spiel ohne Stoff. Es steht
 * offen da, aber unter den Lernspielen.
 */
export function FederKachel({ href, rekord, weiter, heute, className = "" }: { href: string; rekord: number; weiter: number | null; heute: string; className?: string }) {
  return (
    <Link href={href} className={`sp-block panel ${className}`} data-testid="spiele-federwacht">
      <span className="sp-feder-bild" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/spiele/federwacht/icons/icon-192.png" alt="" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="sp-titel">Federwacht</span>
          {istNeuesSpiel("feder", heute) && <span className="sp-schild">Neu</span>}
        </span>
        <span className="sp-kurz">Vögel verschmelzen und das Nest verteidigen. Ohne Fragen, nur zum Spielen.</span>
        {(weiter || rekord > 0) && (
          <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-federwacht-stand">
            {weiter ? `Weiter bei Welle ${weiter}` : `Rekord: Welle ${rekord}`}
            {weiter && rekord > 0 ? ` · Rekord: Welle ${rekord}` : ""}
          </span>
        )}
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}

/** Die Kachel „Physik-Labor“ (lib/physik.ts): Experimente zu Bewegung und Kräften. */
export function PhysikKachel({ href, grund, stationen, className = "" }: { href: string; grund?: string; stationen: number; className?: string }) {
  return (
    <Link href={href} className={`sp-block panel ${className}`} data-testid="spiele-physik">
      <span className="sp-bio-bild sp-ph-bild" aria-hidden>
        <Atom size={32} strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="sp-titel">Physik-Labor</span>
        <span className="sp-kurz">Bewegung und Kräfte zum Ausprobieren: Auto, Schlitten, Bus, Magnete, Kraftpfeile.</span>
        <span className="mt-1 block text-[13px] font-semibold text-ink-2" data-testid="spiele-physik-stand">
          {grund ?? (stationen > 0 ? `${stationen} von 9 Stationen geschafft` : "Neu")}
          {grund && stationen > 0 ? ` · ${stationen} von 9 geschafft` : ""}
        </span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}
