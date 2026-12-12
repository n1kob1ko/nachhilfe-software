import { GraphBild } from "./GraphBild";
import type { Zeichnen } from "@/lib/zeichnen";
import "./graphen.css";

/**
 * Die Erklärung zu „Funktionen zeichnen“ (lib/graphen.ts): zum Lesen in der Schüler-App und zum Speichern als PDF (Drucken).
 * Aufgebaut wie die Hefteinträge, die niko am 12.12.2026 geschickt hat: Wertetabelle, Scheitelform und allgemeine Form,
 * Hyperbel, Wurzelfunktion √(x − 2) − 1 mit Nullstelle 3. Alle Bilder werden aus den Termen gezeichnet (lib/zeichnen.ts).
 */
export function Erklaerung() {
  return (
    <article className="graphen-erklaerung text-[16px] leading-relaxed" data-testid="graphen-erklaerung">
      <p className="text-[14px] font-semibold tracking-wide text-ink-3 uppercase">Mathematik · Funktionen</p>
      <h1 className="display mt-1 text-[28px] leading-tight font-semibold">Funktionen zeichnen und erkennen</h1>
      <p className="mt-3 text-ink-2">
        Eine Funktion ordnet jedem <V>x</V> genau einen Wert <V>f</V>(<V>x</V>) zu. Mit einer <b>Wertetabelle</b> findest du Punkte, verbindest sie zum <b>Graphen</b> und
        erkennst schon am <b>Term</b>, welche Kurve herauskommt: Gerade, Parabel, Hyperbel oder Wurzelfunktion.
      </p>

      <Abschnitt nr={1} titel="In vier Schritten zum Graphen">
        <p>
          Beispiel: <Term>f(x) = x² − 4</Term>
        </p>
        <ol className="mt-3 space-y-2">
          <Schritt n={1}>
            <b>Wertetabelle anlegen.</b> Wähle x-Werte links und rechts von 0, zum Beispiel −3 bis 3.
          </Schritt>
          <Schritt n={2}>
            <b>Einsetzen und ausrechnen.</b> <Term>f(−3) = (−3)² − 4 = 9 − 4 = 5</Term>. Achtung: <Term>(−3)² = (−3) · (−3) = +9</Term>.
          </Schritt>
          <Schritt n={3}>
            <b>Punkte eintragen.</b> Jede Spalte ist ein Punkt: <Term>(−3 | 5)</Term>, <Term>(−2 | 0)</Term>, <Term>(−1 | −3)</Term> und so weiter. Zuerst nach rechts
            oder links (x), dann nach oben oder unten (y).
          </Schritt>
          <Schritt n={4}>
            <b>Verbinden.</b> Mit der Hand zu einer runden Kurve, nicht mit dem Lineal von Punkt zu Punkt. Eine Parabel ist unten rund, nicht spitz.
          </Schritt>
        </ol>
        <div className="mt-4 grid items-start gap-4 sm:grid-cols-[1fr_1fr]">
          <Tabelle xs={[-3, -2, -1, 0, 1, 2, 3]} ys={[5, 0, -3, -4, -3, 0, 5]} />
          <Figur titel="Der Graph von f(x) = x² − 4">
            <GraphBild z={BSP} kurven={[true]} punkte titel="Parabel f(x) = x² − 4 mit den Punkten der Wertetabelle" />
          </Figur>
        </div>
      </Abschnitt>

      <Abschnitt nr={2} titel="Am Term erkennen, welche Kurve es wird">
        <p>Schau zuerst, wo das x steht. Das verrät die Art der Funktion, noch bevor du zeichnest.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Art name="Gerade" term="f(x) = k · x + d" merkmal="x ohne Hochzahl" z={GERADE}>
            Eine gerade Linie. <V>k</V> ist die Steigung, bei <V>d</V> schneidet sie die y-Achse.
          </Art>
          <Art name="Parabel" term="f(x) = a · x² + b · x + c" merkmal="x zum Quadrat (x²)" z={PARABEL}>
            U-förmig und symmetrisch, mit dem Scheitel als tiefstem (oder höchstem) Punkt.
          </Art>
          <Art name="Hyperbel" term="f(x) = a / x" merkmal="x im Nenner" z={HYPERBEL}>
            Zwei getrennte Äste. Bei <V>x</V> = 0 gibt es keinen Wert, weil man nicht durch 0 teilen kann.
          </Art>
          <Art name="Wurzelfunktion" term="f(x) = √x" merkmal="x unter der Wurzel" z={WURZEL}>
            Beginnt in einem Punkt und steigt immer langsamer, wie eine liegende halbe Parabel.
          </Art>
        </div>
        <Merke>
          Hochzahl 2 bei x → <b>Parabel</b>. x im Nenner → <b>Hyperbel</b>. x unter der Wurzel → <b>Wurzelfunktion</b>. x nur ohne Hochzahl → <b>Gerade</b>. Diese Begründung
          schreibst du auch in der Schularbeit dazu.
        </Merke>
      </Abschnitt>

      <Abschnitt nr={3} titel="Die Parabel genauer">
        <h3 className="mt-1 font-semibold">Scheitelform</h3>
        <p>
          <Term>f(x) = a · (x − xₛ)² + yₛ</Term> hat den Scheitel <Term>S(xₛ | yₛ)</Term>. Vorsicht beim Vorzeichen: in der Klammer steht xₛ mit dem umgekehrten
          Vorzeichen.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-6">
          <li>
            <Term>(x − 2)² + 1</Term>: Scheitel <Term>S(2 | 1)</Term>
          </li>
          <li>
            <Term>(x + 2)² − 3</Term>: Scheitel <Term>S(−2 | −3)</Term>
          </li>
        </ul>
        <div className="mt-4 grid items-start gap-4 sm:grid-cols-2">
          <Figur titel="Die Normalparabel x² (blau) um 2 nach rechts und 1 nach oben verschoben: (x − 2)² + 1 (orange)">
            <GraphBild z={VERGLEICH} kurven={[{ art: "parabel", a: 1, b: 0, c: 0 }, { art: "parabel", a: 1, b: -4, c: 5 }]} beschriftung={["x²", "(x − 2)² + 1"]} titel="Normalparabel und verschobene Parabel" />
          </Figur>
          <Figur titel="Was a macht: x² (blau), 2x² (orange, schmaler), 0,5x² (grün, breiter), −x² (violett, nach unten offen)">
            <GraphBild
              z={VERGLEICH}
              kurven={[
                { art: "parabel", a: 1, b: 0, c: 0 },
                { art: "parabel", a: 2, b: 0, c: 0 },
                { art: "parabel", a: 0.5, b: 0, c: 0 },
                { art: "parabel", a: -1, b: 0, c: 0 },
              ]}
              titel="Parabeln mit verschiedenem a"
            />
          </Figur>
        </div>
        <p className="mt-3">
          <Term>a &gt; 0</Term>: nach oben offen, <Term>a &lt; 0</Term>: nach unten offen. Ist <V>a</V> größer als 1 (oder kleiner als −1), wird die Parabel schmaler;
          liegt <V>a</V> zwischen −1 und 1, wird sie breiter.
        </p>

        <h3 className="mt-5 font-semibold">Allgemeine Form</h3>
        <p>
          <Term>f(x) = a · x² + b · x + c</Term>. Aus der Scheitelform bekommst du sie, indem du die Klammer mit der binomischen Formel auflöst:
        </p>
        <Rechnung zeilen={["f(x) = (x − 2)² + 3", "= x² − 4x + 4 + 3", "= x² − 4x + 7"]} />
        <p className="mt-3">Umgekehrt findest du den Scheitel aus der allgemeinen Form so:</p>
        <Rechnung zeilen={["xₛ = −b / (2a) = −(−4) / (2 · 1) = 2", "yₛ = f(2) = 2² − 4 · 2 + 7 = 3", "S(2 | 3)"]} />
        <Merke>Für die Wertetabelle einer Parabel nimmst du am besten den Scheitel und je zwei x-Werte links und rechts davon: xₛ − 2 bis xₛ + 2. Die Werte sind dann symmetrisch.</Merke>
      </Abschnitt>

      <Abschnitt nr={4} titel="Die Hyperbel genauer">
        <p>
          <Term>f(x) = a / x</Term>: Für <Term>x = 0</Term> gibt es keinen Wert. Darum hat der Graph <b>zwei Äste</b>, einen links und einen rechts von der y-Achse.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-6">
          <li>
            <Term>a &gt; 0</Term>: die Äste liegen rechts oben und links unten.
          </li>
          <li>
            <Term>a &lt; 0</Term>: die Äste liegen links oben und rechts unten.
          </li>
          <li>Die Äste kommen den Achsen immer näher, berühren sie aber nie.</li>
          <li>Wertetabelle: zum Beispiel x = −4, −2, −1, 1, 2, 4, nie 0. Rechne zum Beispiel f(−2) = 4 / (−2) = −2.</li>
        </ul>
        <div className="mt-4 grid items-start gap-4 sm:grid-cols-2">
          <Figur titel="f(x) = 4/x mit den Punkten der Wertetabelle">
            <GraphBild z={HYPERBEL_GROSS} kurven={[true]} punkte titel="Hyperbel 4/x" />
          </Figur>
          <Figur titel="f(x) = −4/x: die Äste liegen links oben und rechts unten">
            <GraphBild z={{ ...HYPERBEL_GROSS, f: { art: "hyperbel", a: -4, c: 0 } }} kurven={[true]} punkte titel="Hyperbel −4/x" />
          </Figur>
        </div>
      </Abschnitt>

      <Abschnitt nr={5} titel="Die Wurzelfunktion genauer">
        <p>
          Beispiel: <Term>f(x) = √(x − 2) − 1</Term>
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-6">
          <li>
            Unter der Wurzel darf nichts Negatives stehen: <Term>x − 2 ≥ 0</Term>, also <Term>x ≥ 2</Term>. Links davon gibt es keinen Graphen.
          </li>
          <li>
            Der Graph beginnt im <b>Anfangspunkt</b> <Term>(2 | −1)</Term>: dort steht unter der Wurzel 0.
          </li>
          <li>Wertetabelle: wähle x so, dass unter der Wurzel eine Quadratzahl steht (0, 1, 4, 9). Hier x = 2, 3, 6, 11.</li>
        </ul>
        <div className="mt-4 grid items-start gap-4 sm:grid-cols-[1fr_1.4fr]">
          <div>
            <Tabelle xs={[2, 3, 6, 11]} ys={[-1, 0, 1, 2]} />
            <p className="mt-4 font-semibold">Nullstelle (f(x) = 0)</p>
            <Rechnung zeilen={["√(x − 2) − 1 = 0   | + 1", "√(x − 2) = 1   | quadrieren", "x − 2 = 1   | + 2", "x = 3"]} />
          </div>
          <Figur titel="f(x) = √(x − 2) − 1 beginnt im Punkt (2 | −1) und hat die Nullstelle 3">
            <GraphBild z={WURZEL_HEFT} kurven={[true]} punkte titel="Wurzelfunktion √(x − 2) − 1" />
          </Figur>
        </div>
      </Abschnitt>

      <Abschnitt nr={6} titel="Typische Fehler">
        <ul className="space-y-2">
          <Fehler>
            <Term>(−3)²</Term> als −9 gerechnet. Richtig: <Term>(−3)² = (−3) · (−3) = 9</Term>. Ohne Klammer im Taschenrechner kommt −9 heraus!
          </Fehler>
          <Fehler>Die Punkte mit dem Lineal zu einem Zickzack verbunden. Parabel, Hyperbel und Wurzelfunktion sind runde Kurven.</Fehler>
          <Fehler>Bei der Hyperbel nur einen Ast gezeichnet, oder die beiden Äste über die y-Achse verbunden.</Fehler>
          <Fehler>
            In der Scheitelform das Vorzeichen falsch abgelesen: <Term>(x − 2)²</Term> hat den Scheitel bei x = 2, nicht bei −2.
          </Fehler>
          <Fehler>Bei der Wurzelfunktion x-Werte links vom Anfangspunkt eingesetzt: dort steht unter der Wurzel etwas Negatives.</Fehler>
        </ul>
      </Abschnitt>
    </article>
  );
}

// ---------- Beispiele (alle gezeichnet aus den Termen) ----------

const BSP: Zeichnen = { f: { art: "parabel", a: 1, b: 0, c: -4 }, xs: [-3, -2, -1, 0, 1, 2, 3], x: [-4, 4], y: [-5, 6] };
const GERADE: Zeichnen = { f: { art: "gerade", k: 2, d: -1 }, xs: [-2, -1, 0, 1, 2], x: [-3, 3], y: [-4, 4] };
const PARABEL: Zeichnen = { f: { art: "parabel", a: 1, b: 0, c: 0 }, xs: [-2, -1, 0, 1, 2], x: [-3, 3], y: [-1, 6] };
const HYPERBEL: Zeichnen = { f: { art: "hyperbel", a: 2, c: 0 }, xs: [-2, -1, 1, 2], x: [-4, 4], y: [-4, 4] };
const WURZEL: Zeichnen = { f: { art: "wurzel", a: 1, u: 0, v: 0 }, xs: [0, 1, 4], x: [-1, 7], y: [-1, 3] };
const VERGLEICH: Zeichnen = { f: { art: "parabel", a: 1, b: 0, c: 0 }, xs: [-1, 0, 1], x: [-4, 5], y: [-5, 6] };
const HYPERBEL_GROSS: Zeichnen = { f: { art: "hyperbel", a: 4, c: 0 }, xs: [-4, -2, -1, 1, 2, 4], x: [-5, 5], y: [-5, 5] };
const WURZEL_HEFT: Zeichnen = { f: { art: "wurzel", a: 1, u: 2, v: -1 }, xs: [2, 3, 6, 11], x: [-1, 12], y: [-2, 3] };

// ---------- Bausteine ----------

/** Eine Variable kursiv mit Serifen, wie im Schulbuch. */
function V({ children }: { children: React.ReactNode }) {
  return <i className="graphen-mathe graphen-var">{children}</i>;
}

/** Ein Term oder eine kurze Rechnung im Text: Serifen, nicht umbrechen. */
function Term({ children }: { children: React.ReactNode }) {
  return <span className="graphen-mathe whitespace-nowrap">{children}</span>;
}

function Abschnitt({ nr, titel, children }: { nr: number; titel: string; children: React.ReactNode }) {
  return (
    <section className="graphen-abschnitt mt-10">
      <h2 className="flex items-baseline gap-3 text-[21px] font-semibold">
        <span className="num inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-wash text-[16px] text-accent">{nr}</span>
        {titel}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Schritt({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="num mt-0.5 shrink-0 font-semibold text-accent">{n}.</span>
      <span>{children}</span>
    </li>
  );
}

function Figur({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <figure className="graphen-figur">
      <div className="rounded-xl border border-line">{children}</div>
      <figcaption className="mt-1.5 text-[13px] text-ink-3">{titel}</figcaption>
    </figure>
  );
}

function Tabelle({ xs, ys }: { xs: number[]; ys: number[] }) {
  const z = (n: number) => (n < 0 ? "−" : "") + String(Math.abs(n)).replace(".", ",");
  return (
    <div className="overflow-x-auto">
      <table className="graphen-tabelle">
        <tbody>
          <tr>
            <th scope="row">
              <V>x</V>
            </th>
            {xs.map((x) => (
              <td key={x}>{z(x)}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">
              <V>f</V>(<V>x</V>)
            </th>
            {ys.map((y, i) => (
              <td key={i}>{z(y)}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Art({ name, term, merkmal, z, children }: { name: string; term: string; merkmal: string; z: Zeichnen; children: React.ReactNode }) {
  return (
    <div className="graphen-figur panel p-4">
      <p className="text-[18px] font-semibold">{name}</p>
      <p className="graphen-mathe mt-0.5 text-[17px]">{term}</p>
      <p className="mt-1 inline-block rounded-full bg-accent-wash px-2.5 py-0.5 text-[13px] font-semibold text-accent">{merkmal}</p>
      <div className="mt-3 rounded-xl border border-line">
        <GraphBild z={z} kurven={[true as const]} titel={`Beispiel: ${name}`} />
      </div>
      <p className="mt-2 text-[15px] text-ink-2">{children}</p>
    </div>
  );
}

function Merke({ children }: { children: React.ReactNode }) {
  return (
    <p className="graphen-merke mt-4 rounded-xl border-l-4 border-accent bg-accent-wash px-4 py-3 text-[15px]">
      <b>Merke: </b>
      {children}
    </p>
  );
}

function Rechnung({ zeilen }: { zeilen: string[] }) {
  return (
    <div className="graphen-mathe mt-2 space-y-0.5 overflow-x-auto rounded-xl bg-panel px-4 py-3 text-[17px] whitespace-pre">
      {zeilen.map((z) => (
        <p key={z}>{z}</p>
      ))}
    </div>
  );
}

function Fehler({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 shrink-0 font-semibold text-red" aria-hidden>
        ✗
      </span>
      <span>{children}</span>
    </li>
  );
}

