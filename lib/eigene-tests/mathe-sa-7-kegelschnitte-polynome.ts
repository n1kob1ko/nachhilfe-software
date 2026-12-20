/**
 * „Probe-Schularbeit Mathematik 7. Klasse“ (niko 2026-12-20: Stoffzettel der 2. Mathe-SA, „wie kann ich ihr dabei helfen“; der
 * Lehrer gibt viele Ankreuzaufgaben mit 1 bis 3 Punkten, die letzte SA hatte 14 davon). Kegelschnitte (Kreis, Ellipse, Hyperbel,
 * Parabel, Lage Punkt/Gerade/zweier Kreise, Tangenten) und Polynomfunktionen (Ableiten, Monotonie, Krümmung, Grad, Extrem-,
 * Wende- und Sattelpunkte, Anwendungen, Funktion aus Bedingungen). Nur Ankreuzen und Zuordnen, damit die App alles selbst
 * bewertet. Gleiche Aufgaben wie im PDF probe-sa-mathe-7-angaben.pdf (Projektdateien mathe-tiffany/), erzeugt aus
 * quelle/probe.py; Zahlen mit sympy nachgerechnet.
 */
import type { EigenerTest } from "../eigene-tests";

export const MATHE_SA_7_KEGELSCHNITTE: EigenerTest = {
  "key": "mathe-sa-7-kegelschnitte-polynome",
  "titel": "Probe-Schularbeit Mathematik 7. Klasse",
  "untertitel": "Kegelschnitte · Kreistangenten · Lage von Kreisen · Ableiten · Kurvendiskussion · Anwendungen · Funktion aufstellen",
  "fach": "Mathematik",
  "sprache": "de",
  "minuten": 50,
  "notenschluessel": [
    36.5,
    31.5,
    26.0,
    20.5
  ],
  "bild": {
    "src": "/spiele/tests/mathe-sa-7/fstrich.svg",
    "alt": "Graph der Ableitungsfunktion f′: nach oben offene Parabel mit Nullstellen bei x = −1 und x = 3 und dem tiefsten Punkt (1|−12)",
    "breite": 640,
    "hoehe": 440
  },
  "teile": [
    {
      "id": "A",
      "titel": "A – Kegelschnitte",
      "fragen": [
        {
          "id": "A1",
          "art": "mc",
          "titel": "Gegeben ist der Kreis k: (x + 3)² + (y − 2)² = 16. Kreuzen Sie den richtigen Mittelpunkt und Radius an.",
          "optionen": [
            "M(−3|2), r = 16",
            "M(−3|−2), r = 4",
            "M(3|−2), r = 4",
            "M(2|−3), r = 4",
            "M(−3|2), r = 4",
            "M(3|−2), r = 16"
          ],
          "richtig": 4
        },
        {
          "id": "A2",
          "art": "mc",
          "titel": "Ein Kreis hat den Mittelpunkt M(1|−2) und geht durch P(4|2). Welche Gleichung hat er?",
          "optionen": [
            "(x − 1)² + (y + 2)² = 5",
            "(x − 4)² + (y − 2)² = 25",
            "(x − 1)² + (y − 2)² = 25",
            "(x + 1)² + (y − 2)² = 25",
            "(x − 1)² + (y + 2)² = 25"
          ],
          "richtig": 4
        },
        {
          "id": "A3",
          "art": "mc",
          "titel": "Die Gleichung x² + y² − 8x + 2y + 8 = 0 beschreibt einen Kreis. Kreuzen Sie Mittelpunkt und Radius an.",
          "optionen": [
            "M(−4|1), r = 3",
            "M(4|−1), r = 9",
            "M(4|−1), r = 3",
            "M(8|−2), r = 3",
            "M(−4|1), r = 9",
            "M(4|−1), r = √8"
          ],
          "richtig": 2
        },
        {
          "id": "A4",
          "art": "auswahl",
          "titel": "Gegeben ist k: (x − 1)² + (y + 2)² = 25. Ordnen Sie jedem Punkt seine Lage zu.",
          "optionen": [
            "liegt innerhalb von k",
            "liegt auf k",
            "liegt außerhalb von k"
          ],
          "items": [
            [
              "P₁(4|2)",
              "liegt auf k"
            ],
            [
              "P₂(3|1)",
              "liegt innerhalb von k"
            ],
            [
              "P₃(−4|1)",
              "liegt außerhalb von k"
            ],
            [
              "P₄(6|−2)",
              "liegt auf k"
            ]
          ],
          "punkte": 2
        },
        {
          "id": "A5",
          "art": "mehrfach",
          "titel": "Gegeben ist die Ellipse ell: 16x² + 25y² = 400. Kreuzen Sie die zwei zutreffenden Aussagen an.",
          "optionen": [
            "Ein Brennpunkt ist F(3|0).",
            "Ein Nebenscheitel ist C(0|5).",
            "Die kleine Halbachse ist b = 16.",
            "Die große Halbachse ist a = 5.",
            "Die lineare Exzentrizität ist e = √41."
          ],
          "richtige": [
            0,
            3
          ]
        },
        {
          "id": "A6",
          "art": "mc",
          "titel": "Eine Ellipse in Hauptlage geht durch P(6|2) und Q(3|4). Welche Gleichung hat sie?",
          "optionen": [
            "4x² + 9y² = 180",
            "9x² + 4y² = 180",
            "x² + 4y² = 52",
            "4x² + 9y² = 72",
            "2x² + 3y² = 84"
          ],
          "richtig": 0,
          "punkte": 2
        },
        {
          "id": "A7",
          "art": "mehrfach",
          "titel": "Gegeben ist die Hyperbel hyp: 9x² − 16y² = 144. Kreuzen Sie die zwei zutreffenden Aussagen an.",
          "optionen": [
            "Der Punkt P(5|2) liegt auf hyp.",
            "Die Asymptoten sind y = ¾x und y = −¾x.",
            "Die Hauptscheitel sind A(±3|0).",
            "Die lineare Exzentrizität ist e = 5.",
            "Die lineare Exzentrizität ist e = √7."
          ],
          "richtige": [
            1,
            3
          ]
        },
        {
          "id": "A8",
          "art": "mc",
          "titel": "Die Parabel par: y² = 2px geht durch den Punkt P(3|6). Wo liegt ihr Brennpunkt?",
          "optionen": [
            "F(12|0)",
            "F(−3|0)",
            "F(1,5|0)",
            "F(6|0)",
            "F(0|3)",
            "F(3|0)"
          ],
          "richtig": 5
        },
        {
          "id": "A9",
          "art": "mc",
          "titel": "Welche Lage haben der Kreis k: x² + y² = 25 und die Gerade g: y = x + 1?",
          "optionen": [
            "Passante, kein gemeinsamer Punkt",
            "Sekante mit S₁(3|4) und S₂(−4|−3)",
            "Tangente mit Berührpunkt T(3|4)",
            "Sekante mit S₁(3|4) und S₂(4|3)",
            "Sekante mit S₁(−3|−2) und S₂(4|5)"
          ],
          "richtig": 1,
          "punkte": 2
        },
        {
          "id": "A10",
          "art": "mc",
          "titel": "Der Punkt T(4|2) liegt auf k: (x − 1)² + (y + 2)² = 25. Welche Gleichung hat die Tangente in T?",
          "optionen": [
            "4x + 3y = 22",
            "3x − 4y = 4",
            "x + y = 6",
            "3x + 4y = 20",
            "3x + 4y = 25"
          ],
          "richtig": 3,
          "punkte": 2
        },
        {
          "id": "A11",
          "art": "mehrfach",
          "titel": "Vom Punkt P(4|2) werden die Tangenten an den Kreis k: x² + y² = 10 gelegt. Kreuzen Sie die zwei zutreffenden Aussagen an.",
          "optionen": [
            "P liegt innerhalb des Kreises.",
            "T(1|3) ist ein Berührpunkt.",
            "Die Polare ist 2x + y = 10.",
            "t: 3x − y = 10 ist eine der beiden Tangenten.",
            "t: x + 3y = 4 ist eine der beiden Tangenten."
          ],
          "richtige": [
            1,
            3
          ]
        },
        {
          "id": "A12",
          "art": "auswahl",
          "titel": "Ordnen Sie jedem Kreispaar die richtige Lage zu.",
          "optionen": [
            "schneiden einander",
            "berühren einander von außen",
            "berühren einander von innen",
            "liegen außerhalb voneinander",
            "liegen ineinander (ohne Berührung)"
          ],
          "items": [
            [
              "x² + y² = 25 und (x − 6)² + (y − 8)² = 25",
              "berühren einander von außen"
            ],
            [
              "x² + y² = 25 und (x − 4)² + y² = 4",
              "schneiden einander"
            ],
            [
              "x² + y² = 25 und (x − 3)² + y² = 4",
              "berühren einander von innen"
            ],
            [
              "x² + y² = 4 und (x − 5)² + (y − 5)² = 9",
              "liegen außerhalb voneinander"
            ]
          ],
          "punkte": 2
        }
      ]
    },
    {
      "id": "B",
      "titel": "B – Polynomfunktionen",
      "fragen": [
        {
          "id": "B13",
          "art": "mc",
          "titel": "Gegeben ist f(x) = 2x⁴ − 3x² + 5x − 7. Kreuzen Sie f′(x) an.",
          "optionen": [
            "f′(x) = 8x³ − 3x + 5",
            "f′(x) = 8x³ − 6x + 5",
            "f′(x) = 8x⁴ − 6x² + 5x",
            "f′(x) = 6x³ − 6x + 5",
            "f′(x) = 8x³ − 6x + 5 − 7",
            "f′(x) = 2x³ − 3x + 5"
          ],
          "richtig": 1
        },
        {
          "id": "B14",
          "art": "mehrfach",
          "titel": "Kreuzen Sie die zwei richtigen Ableitungen an.",
          "optionen": [
            "f(x) = √x → f′(x) = 1/(2√x)",
            "f(x) = 1/x → f′(x) = −1/x²",
            "f(x) = 5x → f′(x) = 5x",
            "f(x) = 3/x² → f′(x) = 6/x³",
            "f(x) = x⁻³ → f′(x) = −3x⁻²"
          ],
          "richtige": [
            0,
            1
          ]
        },
        {
          "id": "B15",
          "art": "mehrfach",
          "titel": "f ist eine Polynomfunktion 3. Grades. Kreuzen Sie die zwei Aussagen an, die für jede solche Funktion stimmen.",
          "optionen": [
            "f hat immer zwei Extremstellen.",
            "f hat genau eine Wendestelle.",
            "f kann vier Nullstellen haben.",
            "f hat mindestens eine Nullstelle.",
            "f hat mindestens eine Extremstelle."
          ],
          "richtige": [
            1,
            3
          ]
        },
        {
          "id": "B16",
          "art": "auswahl",
          "titel": "Ordnen Sie zu, wie der Graph von f an der Stelle x₀ aussieht.",
          "optionen": [
            "steigend und linksgekrümmt",
            "steigend und rechtsgekrümmt",
            "fallend und linksgekrümmt",
            "fallend und rechtsgekrümmt"
          ],
          "items": [
            [
              "f′(x₀) < 0 und f″(x₀) > 0",
              "fallend und linksgekrümmt"
            ],
            [
              "f′(x₀) > 0 und f″(x₀) < 0",
              "steigend und rechtsgekrümmt"
            ],
            [
              "f′(x₀) < 0 und f″(x₀) < 0",
              "fallend und rechtsgekrümmt"
            ],
            [
              "f′(x₀) > 0 und f″(x₀) > 0",
              "steigend und linksgekrümmt"
            ]
          ],
          "punkte": 2
        },
        {
          "id": "B17",
          "art": "mehrfach",
          "titel": "Die Abbildung zeigt den Graphen der Ableitungsfunktion f′ (nicht f!). Kreuzen Sie die zwei zutreffenden Aussagen über f an.",
          "optionen": [
            "f hat an der Stelle x = −1 einen Hochpunkt.",
            "f ist im Intervall [−1; 3] streng monoton fallend.",
            "f ist für x > 1 rechtsgekrümmt.",
            "f hat an der Stelle x = 1 eine Wendestelle mit waagrechter Tangente.",
            "f hat an der Stelle x = 3 einen Hochpunkt."
          ],
          "richtige": [
            0,
            1
          ],
          "bild": true
        },
        {
          "id": "B18",
          "art": "mc",
          "titel": "Gegeben ist f(x) = x³ − 3x² − 9x + 2. Kreuzen Sie die richtigen Extrempunkte an.",
          "optionen": [
            "H(3|−25) und T(−1|7)",
            "H(−1|0) und T(3|0)",
            "H(−1|7) und T(3|−25)",
            "H(1|−9) und T(−3|−25)",
            "H(−1|−12) und T(3|12)"
          ],
          "richtig": 2,
          "punkte": 2
        },
        {
          "id": "B19",
          "art": "mc",
          "titel": "Wo hat f(x) = x³ − 3x² − 9x + 2 seinen Wendepunkt?",
          "optionen": [
            "W(1|−12)",
            "W(1|−9)",
            "W(−1|7)",
            "W(2|−20)",
            "W(1|0)"
          ],
          "richtig": 1
        },
        {
          "id": "B20",
          "art": "mehrfach",
          "titel": "Gegeben ist f(x) = x³ − 3x² + 3x + 1. Kreuzen Sie die zwei zutreffenden Aussagen an.",
          "optionen": [
            "Der Sattelpunkt ist S(1|2).",
            "f hat zwei Extremstellen.",
            "Es gilt f″(1) ≠ 0.",
            "f hat an der Stelle x = 1 einen Tiefpunkt.",
            "f hat an der Stelle x = 1 einen Sattelpunkt."
          ],
          "richtige": [
            0,
            4
          ]
        },
        {
          "id": "B21",
          "art": "mehrfach",
          "titel": "Die Temperatur an einem Frühlingstag wird durch T(t) = −0,5t³ + 3t² + 2 beschrieben (t in Stunden nach 6 Uhr, 0 ≤ t ≤ 6, T in °C). Kreuzen Sie die zwei zutreffenden Aussagen an.",
          "optionen": [
            "Die höchste Temperatur beträgt 26 °C.",
            "T′(2) = 6 bedeutet: Um 8 Uhr hat es 6 °C.",
            "Um 8 Uhr steigt die Temperatur am stärksten.",
            "Zwischen 6 und 10 Uhr wird es kälter.",
            "Um 10 Uhr ist es am wärmsten."
          ],
          "richtige": [
            2,
            4
          ]
        },
        {
          "id": "B22",
          "art": "mc",
          "titel": "s(t) beschreibt den zurückgelegten Weg eines Radfahrers (t in Sekunden, s in Metern). Was gibt s″(5) an?",
          "optionen": [
            "die mittlere Geschwindigkeit in den ersten 5 Sekunden",
            "die Beschleunigung nach 5 Sekunden",
            "den zurückgelegten Weg nach 5 Sekunden",
            "die Geschwindigkeit nach 5 Sekunden",
            "die Zeit, nach der 5 Meter zurückgelegt sind"
          ],
          "richtig": 1
        },
        {
          "id": "B23",
          "art": "mehrfach",
          "titel": "Eine Polynomfunktion 3. Grades hat den Hochpunkt H(2|5). Welche zwei Gleichungen folgen daraus?",
          "optionen": [
            "f(2) = 5",
            "f(5) = 2",
            "f″(2) = 0",
            "f′(5) = 2",
            "f′(2) = 0"
          ],
          "richtige": [
            0,
            4
          ]
        },
        {
          "id": "B24",
          "art": "mc",
          "titel": "f ist eine Polynomfunktion 3. Grades, ihr Graph ist symmetrisch zum Ursprung und hat den Tiefpunkt T(2|−16). Welche Funktion ist es?",
          "optionen": [
            "f(x) = −x³ + 12x",
            "f(x) = x³ − 12x",
            "f(x) = x³ − 4x",
            "f(x) = x³ − 12x − 16",
            "f(x) = 2x³ − 12x"
          ],
          "richtig": 1,
          "punkte": 2
        }
      ]
    }
  ]
};
