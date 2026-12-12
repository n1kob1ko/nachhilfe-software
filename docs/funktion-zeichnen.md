# Funktion zeichnen und erkennen

niko, 12.12.2026, mitten in einer Einheit zu quadratischen Gleichungen: „er bekommt eine funktion und dann muss er die
zeichnen und erklären ob es eine parabel ist oder eine hyperbel“. Dazu Fotos seiner Hefteinträge (Scheitelform,
allgemeine Form, Wurzelfunktion mit Wertetabelle und Skizze).

| Bereich | Ort |
|---|---|
| Funktionen, Terme, Vorlage, Nachmessen, Aufgaben | `lib/zeichnen.ts` |
| Fähigkeit | `mathe.os.funktionen.zeichnen` in `lib/themen/mathe-oberstufe.ts` (Schulstufe 8–11), Quiz in `lib/quiz/mathe-oberstufe-algebra.ts` |
| Generator | `lib/generators.ts` (`istZeichnenSkill`, `ZEICHNEN_FOLGE`) |
| Heft am Tablet | `lib/heft.ts` (`vorlage` an der Aufgabe, `heftGraphen`, `zeileMitGraph`), `components/device/Heft.tsx` |
| Lehrkraft | `components/einheit/HeftLive.tsx` (mitlesen, richtige Kurve grün gestrichelt), Seite des Hefts |
| Tests | `lib/zeichnen.test.ts`, `lib/zeichnen-heft.test.ts` |

## Ablauf

1. Die Aufgabe trägt in `data.zeichnen` die Funktion (Gerade, Parabel in allgemeiner Form oder Scheitelform, Hyperbel
   a/x + c, Wurzelfunktion a · √(x − u) + v), die x-Werte der Wertetabelle und den Ausschnitt.
2. **Im Heft am Tablet** (Mathe mit Stift) steht unter der Angabe eine Vorlage: Wertetabelle mit leeren f(x)-Feldern,
   leeres Koordinatensystem (eine Einheit = zwei Kästchen), Schreibzeilen „Art der Funktion“, „Begründung“, bei der
   Parabel „Scheitel“ (und in Scheitelform „Allgemeine Form“), bei der Wurzelfunktion „Anfangspunkt“ und „Nullstelle“.
   Nichts davon verrät die Lösung.
3. **Prüfen:** die KI liest wie bei jedem Heft, was geschrieben ist (Tabelle, Name, Begründung, Zusatzzeilen); den
   Graphen bewertet sie nicht. Den misst die App aus den Strichen (`pruefeGraph`): ein Kästchen daneben zählt noch,
   verlangt sind 60 % der Kurve und dass der größere Teil des Gezeichneten auf ihr liegt. Kleine Zeichen (Kreuze an
   den Punkten) zählen als Punkte, nicht als Graph. Eigene Gründe: nur ein Ast der Hyperbel, Punkte nicht verbunden.
   Geschrieben richtig + Graph passt = richtig; eines von beiden = teilweise; unsicher gelesen = wartet auf die Lehrkraft.
4. **Zum Tippen** (ohne Stift) ist dieselbe Aufgabe ein Lückentext: y-Werte, Art, Scheitel bzw. Anfangspunkt und
   Nullstelle, in Scheitelform die Beiwerte der allgemeinen Form.

Wer im Editor den Term in der Angabe ändert, bekommt keine Vorlage mehr (`zeichnenDer` vergleicht den Term).
