/**
 * „Physik-Schularbeit 7. Klasse · Übungsfragen“ (niko 2026-11-30: Stoffzettel, Heft und Buch S. 5–22 für Tiffany, „erstelle
 * Fragen extra“): Elektrodynamik (Induktion, Lenzsche Regel, Wechsel-/Gleichstromgenerator, Drehstrom) und Versorgung mit
 * elektrischer Energie (Verlustleistung, Transformator, Verbundnetz, Pumpspeicher). Passt zur Präsentation
 * „Elektrodynamik und elektrische Energie“ (ZIP in den Projektdateien). Eigene Fragen und eigene Zahlen, nichts wörtlich
 * aus dem Buch; Rechenaufgaben prüft die App (Komma oder Punkt, mit oder ohne Einheit), Erklärfragen bewertet der Schüler
 * mit der Musterlösung selbst. Teil G: neue Situationen statt Standardfragen (niko: „die Lehrerin ist bekannt keine Standardfragen
 * zu geben“). Verlustleistung wie im Buch S. 19: P_V = I²·R bzw. P_V/P = R·P/U².
 */
import type { EigenerTest } from "../eigene-tests";

/** Erlaubte Schreibweisen einer Zahl: mit Komma oder Punkt, ohne oder mit Einheit (Leerzeichen zählen nicht). */
function zahl(werte: string | string[], ...einheiten: string[]): string[] {
  const liste = Array.isArray(werte) ? werte : [werte];
  const formen = liste.flatMap((w) => [w, w.replace(",", ".")]);
  return [...new Set([...formen, ...formen.flatMap((f) => einheiten.map((e) => `${f} ${e}`))])];
}

export const PHYSIK_SA_7: EigenerTest = {
  key: "physik-sa-7-elektrodynamik",
  titel: "Physik-Schularbeit 7. Klasse · Übungsfragen",
  untertitel: "Induktion · Generatoren · Drehstrom · Verlustleistung · Transformator · Verbundnetz · Verstehen und Übertragen",
  fach: "Physik",
  sprache: "de",
  minuten: 100,
  teile: [
    {
      id: "A",
      titel: "A – Elektromagnetische Induktion",
      fragen: [
        {
          id: "A1",
          art: "rf",
          titel: "Richtig oder falsch?",
          items: [
            ["Ein Magnet, der ruhig in einer Spule liegt, erzeugt dort eine Induktionsspannung.", false],
            ["Es ist egal, ob der Magnet oder die Spule bewegt wird.", true],
            ["Zieht man den Magneten heraus, schlägt das Messgerät in die andere Richtung aus als beim Hineinschieben.", true],
            ["Je langsamer man den Magneten bewegt, desto größer ist die Spannung.", false],
            ["Michael Faraday gilt als Entdecker der elektromagnetischen Induktion.", true],
          ],
        },
        {
          id: "A2",
          art: "mc",
          titel: "Es gilt U_ind ~ N · v · B. Eine Spule hat doppelt so viele Windungen, der Magnet wird aber nur halb so schnell bewegt. Was passiert mit U_ind?",
          optionen: ["Sie wird doppelt so groß.", "Sie bleibt gleich.", "Sie wird halb so groß.", "Sie wird viermal so groß."],
          richtig: 1,
        },
        {
          id: "A3",
          art: "mc",
          titel: "Wofür steht Φ in der Formel Φ = B · A · cos φ?",
          optionen: ["für die Stromstärke in der Spule", "für den magnetischen Fluss durch die Fläche", "für die Frequenz", "für die Windungszahl"],
          richtig: 1,
        },
        {
          id: "A4",
          art: "auswahl",
          titel: "Wie groß ist der magnetische Fluss durch eine Leiterschleife?",
          optionen: ["maximal", "dazwischen", "null"],
          items: [
            ["Die Fläche der Schleife steht quer zu den Feldlinien.", "maximal"],
            ["Die Fläche steht schräg zu den Feldlinien.", "dazwischen"],
            ["Die Fläche liegt parallel zu den Feldlinien.", "null"],
          ],
        },
        {
          id: "A5",
          art: "mc",
          titel: "Der magnetische Fluss ändert sich jetzt in 0,1 s um gleich viel wie vorher in 0,2 s. Was passiert mit der Induktionsspannung (U_ind = −N · ΔΦ/Δt)?",
          optionen: ["Sie halbiert sich.", "Sie bleibt gleich.", "Sie verdoppelt sich.", "Sie wird null."],
          richtig: 2,
        },
        {
          id: "A6",
          art: "offen",
          punkte: 3,
          titel: "Beschreibe einen Versuch zur elektromagnetischen Induktion: Aufbau, Durchführung und Beobachtung.",
          muster:
            "**Aufbau:** Spule (mit vielen Windungen), mit Kabeln an ein **Spannungsmessgerät** angeschlossen, dazu ein **Stabmagnet**. **Durchführung:** Magnet in die Spule schieben, ruhig halten, wieder herausziehen, das Ganze schneller wiederholen. **Beobachtung:** Beim Hineinschieben schlägt das Messgerät aus, **in Ruhe zeigt es 0**, beim Herausziehen schlägt es in die **andere Richtung** aus; je **schneller** die Bewegung, desto größer der Ausschlag. **Erklärung:** Nur ein sich **änderndes Magnetfeld** induziert eine Spannung.",
        },
        {
          id: "A7",
          art: "offen",
          punkte: 2,
          titel: "Formuliere die Lenzsche Regel.",
          muster: "Der Induktionsstrom ist stets so gerichtet, dass seine Wirkung der **Ursache** des Induktionsstroms **entgegenwirkt**.",
        },
        {
          id: "A8",
          art: "offen",
          punkte: 3,
          titel: "Erkläre, warum die Lenzsche Regel aus dem Energieerhaltungssatz folgt.",
          muster:
            "Energie kann **nicht erzeugt oder vernichtet**, nur **umgewandelt** werden. Würde der Induktionsstrom den Magneten zusätzlich anziehen, würde er von selbst immer schneller und es entstünde **Energie aus dem Nichts**. Darum muss der Induktionsstrom die Bewegung **bremsen**: Man muss **Arbeit verrichten**, und genau diese mechanische Energie wird in elektrische Energie umgewandelt.",
        },
        {
          id: "A9",
          art: "mehrfach",
          titel: "Welche Geräte nutzen die elektromagnetische Induktion? (Kreuze alle richtigen an.)",
          optionen: ["Fahrraddynamo", "Induktionsherd", "Batterie", "Transformator", "Ladestation der elektrischen Zahnbürste", "Bügeleisen"],
          richtige: [0, 1, 3, 4],
        },
      ],
    },
    {
      id: "B",
      titel: "B – Wechselstrom- und Gleichstromgenerator",
      fragen: [
        {
          id: "B1",
          art: "auswahl",
          titel: "Ordne jedem Bauteil eines Generators seine Aufgabe zu.",
          optionen: [
            "erzeugt das Magnetfeld",
            "dreht sich, in ihr wird Spannung induziert",
            "drehen mit, je ein Ende der Schleife ist mit einem verbunden",
            "leiten die Spannung nach außen zum Verbraucher",
            "vertauscht nach jeder halben Umdrehung die Anschlüsse",
          ],
          items: [
            ["Magnet", "erzeugt das Magnetfeld"],
            ["Leiterschleife (Spule)", "dreht sich, in ihr wird Spannung induziert"],
            ["Schleifringe", "drehen mit, je ein Ende der Schleife ist mit einem verbunden"],
            ["Bürsten", "leiten die Spannung nach außen zum Verbraucher"],
            ["Kommutator (Polwender)", "vertauscht nach jeder halben Umdrehung die Anschlüsse"],
          ],
        },
        {
          id: "B2",
          art: "mc",
          titel: "Bei welcher Stellung der Leiterschleife ist die induzierte Spannung null?",
          optionen: [
            "Die Fläche steht quer zu den Feldlinien (Fluss maximal).",
            "Die Fläche liegt parallel zu den Feldlinien (Fluss null).",
            "Bei jeder Stellung gleich groß.",
            "Nur wenn sich die Schleife sehr schnell dreht.",
          ],
          richtig: 0,
        },
        {
          id: "B3",
          art: "offen",
          punkte: 2,
          titel: "Begründe: Bei 0° ist der magnetische Fluss durch die Schleife am größten, die Spannung aber null.",
          muster:
            "Die Spannung hängt nicht von der Größe des Flusses ab, sondern davon, wie **schnell er sich ändert** (U = −N · ΔΦ/Δt). Bei 0° ist der Fluss maximal und **ändert sich in diesem Moment kaum** → Spannung 0. Bei 90° ändert er sich am schnellsten → Spannung maximal.",
        },
        {
          id: "B4",
          art: "luecken",
          titel: "Rechne: Eine Spule mit N = 100 Windungen und A = 0,02 m² dreht sich mit f = 50 Hz in einem Magnetfeld mit B = 0,4 T. (ω auf ganze Zahlen runden)",
          text: "ω = 2π · f = {0} s⁻¹ · Scheitelspannung U_m = N · B · A · ω = {1} V",
          luecken: [zahl(["314", "314,2", "314,16"]), zahl(["251", "251,2", "251,3", "251,33"], "V")],
        },
        {
          id: "B5",
          art: "mc",
          titel: "Der Generator dreht sich doppelt so schnell. Was passiert?",
          optionen: ["U_m wird doppelt so groß, die Frequenz bleibt gleich.", "U_m bleibt gleich, die Frequenz wird doppelt so groß.", "U_m und Frequenz werden doppelt so groß.", "U_m wird viermal so groß."],
          richtig: 2,
        },
        {
          id: "B6",
          art: "auswahl",
          titel: "Welche Stromart zeigt das Spannungsdiagramm?",
          optionen: ["Wechselstrom", "pulsierender Gleichstrom", "geglätteter Gleichstrom"],
          items: [
            ["Sinuskurve, die Spannung wechselt zwischen positiv und negativ", "Wechselstrom"],
            ["lauter Halbbögen, immer auf einer Seite der Nulllinie, gehen immer wieder auf 0", "pulsierender Gleichstrom"],
            ["fast waagrechte Linie mit kleinen Wellen", "geglätteter Gleichstrom"],
          ],
        },
        {
          id: "B7",
          art: "rf",
          titel: "Richtig oder falsch?",
          items: [
            ["Ein Fahrraddynamo liefert Gleichspannung.", false],
            ["Ein Gleichstromgenerator hat statt zwei Schleifringen einen Kommutator.", true],
            ["In der Leiterschleife eines Gleichstromgenerators ändert sich die Stromrichtung nach jeder halben Umdrehung.", true],
            ["Ein Generator ist schwerer zu drehen, wenn Strom entnommen wird.", true],
            ["Echte Generatoren wandeln 100 % der mechanischen Energie in elektrische Energie um.", false],
          ],
        },
        {
          id: "B8",
          art: "offen",
          punkte: 3,
          titel: "Erkläre, wie ein Gleichstromgenerator funktioniert.",
          muster:
            "1. Eine **Leiterschleife dreht sich im Magnetfeld**. 2. Dadurch wird eine **Spannung induziert**. 3. Nach jeder **halben Umdrehung** ändert sich die Stromrichtung **in der Schleife**. 4. Der **Kommutator** vertauscht genau dann die Anschlüsse zu den Bürsten. 5. Im äußeren Stromkreis fließt der Strom deshalb **immer in dieselbe Richtung** (pulsierender Gleichstrom).",
        },
      ],
    },
    {
      id: "C",
      titel: "C – Drehstrom",
      fragen: [
        {
          id: "C1",
          art: "luecken",
          titel: "Ergänze.",
          text: "Beim Drehstrom sind {0} Induktionsspulen um {1}° gegeneinander versetzt. Die Leitungen heißen Außenleiter oder Phasen L1, L2, L3, die gemeinsame Rückleitung heißt {2}.",
          luecken: [["3", "drei"], ["120"], ["Neutralleiter", "Nullleiter", "N"]],
        },
        {
          id: "C2",
          art: "rf",
          titel: "Richtig oder falsch?",
          items: [
            ["Die Summe der drei Spannungen der Außenleiter ist in jedem Augenblick null.", true],
            ["Im Kraftwerksgenerator drehen sich die Induktionsspulen, der Magnet steht still.", false],
            ["Zwischen zwei Außenleitern liegt eine höhere Spannung als zwischen Außenleiter und Neutralleiter.", true],
            ["Bei der Sternschaltung sind die drei Verbraucher im Sternpunkt verbunden.", true],
          ],
        },
        {
          id: "C3",
          art: "auswahl",
          titel: "Ordne zu (Generator im Kraftwerk).",
          optionen: ["dreht sich und trägt die felderzeugenden Spulen", "steht fest und enthält die Induktionsspulen", "kleiner Generator auf derselben Welle, versorgt den Rotor mit Strom"],
          items: [
            ["Rotor", "dreht sich und trägt die felderzeugenden Spulen"],
            ["Stator", "steht fest und enthält die Induktionsspulen"],
            ["Hilfserreger", "kleiner Generator auf derselben Welle, versorgt den Rotor mit Strom"],
          ],
        },
        {
          id: "C4",
          art: "offen",
          punkte: 2,
          titel: "Warum greift man die Spannung im Kraftwerk nicht über Schleifringe ab?",
          muster:
            "Kraftwerke erzeugen **mehrere Kilovolt** und sehr große Ströme. An Schleifringen würden **Funken** entstehen, die die Ringe **verschmoren**. Darum stehen die Induktionsspulen fest (**Stator**) und der Magnet (Rotor) dreht sich.",
        },
      ],
    },
    {
      id: "D",
      titel: "D – Vom Kraftwerk zum Verbraucher",
      fragen: [
        {
          id: "D1",
          art: "mc",
          titel: "Mit welcher Spannung arbeiten die großen Fernleitungen in Österreich?",
          optionen: ["230 V", "20 kV", "220 kV und 380 kV", "1000 kV"],
          richtig: 2,
        },
        {
          id: "D2",
          art: "mc",
          titel: "Mit welcher Formel berechnet man die Verlustleistung in einer Leitung mit dem Widerstand R?",
          optionen: ["P_V = U · I", "P_V = I² · R", "P_V = R / I", "P_V = m · g · h"],
          richtig: 1,
        },
        {
          id: "D3",
          art: "mc",
          titel: "Ein Kraftwerk überträgt dieselbe Leistung mit zehnmal so hoher Spannung. Was passiert mit der Verlustleistung?",
          optionen: ["Sie wird zehnmal kleiner.", "Sie wird hundertmal kleiner.", "Sie bleibt gleich.", "Sie wird zehnmal größer."],
          richtig: 1,
        },
        {
          id: "D4",
          art: "luecken",
          titel: "Rechne: Ein Kraftwerk liefert P = 20 MW über eine Leitung mit R = 4 Ω bei U = 100 kV.",
          text: "Stromstärke I = P / U = {0} A · Verlustleistung P_V = I² · R = {1} W · Anteil P_V / P = {2} %",
          luecken: [zahl("200", "A"), zahl(["160000", "160 000"], "W").concat(["160 kW", "0,16 MW", "0.16 MW"]), zahl("0,8", "%")],
        },
        {
          id: "D5",
          art: "luecken",
          titel: "Dasselbe Kraftwerk (20 MW, R = 4 Ω) transportiert jetzt mit U = 400 kV.",
          text: "I = {0} A · P_V = {1} W · Anteil = {2} %",
          luecken: [zahl("50", "A"), zahl(["10000", "10 000"], "W").concat(["10 kW"]), zahl("0,05", "%")],
        },
        {
          id: "D6",
          art: "offen",
          punkte: 3,
          titel: "Warum wird elektrische Energie mit Hochspannung transportiert, und warum braucht man trotzdem unterschiedliche Spannungen?",
          muster:
            "In jeder Leitung wird ein Teil der Energie zu **Wärme**: P_V = **I² · R**. Bei gleicher Leistung P = U · I bedeutet **hohe Spannung kleine Stromstärke** und damit sehr viel **weniger Verlust** (P_V/P = R·P/U²). Die Geräte beim Verbraucher brauchen aber **niedrige Spannung** (230/400 V), darum wird mit **Transformatoren** in Umspannwerken wieder heruntertransformiert.",
        },
        {
          id: "D7",
          art: "offen",
          punkte: 2,
          titel: "Warum transformiert man nicht auf eine noch höhere Spannung als 380 kV?",
          muster:
            "Je höher die Spannung, desto bessere **Isolation**, größere **Abstände** und höhere, teurere **Masten** braucht man; es kommt zu **Überschlägen/Entladungen** an der Luft, die selbst wieder Verluste bringen. Ab einem Punkt **kostet** das mehr, als man an Verlust spart.",
        },
      ],
    },
    {
      id: "E",
      titel: "E – Der Transformator",
      fragen: [
        {
          id: "E1",
          art: "auswahl",
          titel: "Ordne die Teile des Transformators zu.",
          optionen: ["Eingang: hier wird die Wechselspannung angelegt", "Ausgang: hier wird die Spannung induziert", "leitet das Magnetfeld von einer Spule zur anderen"],
          items: [
            ["Primärspule", "Eingang: hier wird die Wechselspannung angelegt"],
            ["Sekundärspule", "Ausgang: hier wird die Spannung induziert"],
            ["geschlossener Weicheisenkern", "leitet das Magnetfeld von einer Spule zur anderen"],
          ],
        },
        {
          id: "E2",
          art: "offen",
          punkte: 3,
          titel: "Beschreibe die Funktionsweise eines Transformators.",
          muster:
            "An die Primärspule wird eine **Wechselspannung** angelegt → es fließt **Wechselstrom**. Dieser erzeugt ein **Magnetfeld, das sich im Takt des Wechselstroms ändert**. Der **Eisenkern** leitet das Feld durch die **Sekundärspule**. Dort ändert sich das Magnetfeld → durch **Induktion** entsteht die Spannung U₂, größer oder kleiner als U₁ (je nach Windungszahl); die **Frequenz bleibt gleich**.",
        },
        {
          id: "E3",
          art: "mc",
          titel: "Was passiert, wenn man an die Primärspule eine Gleichspannung anlegt?",
          optionen: [
            "An der Sekundärspule entsteht eine konstante Spannung.",
            "An der Sekundärspule entsteht keine Spannung (nur kurz beim Ein- und Ausschalten).",
            "Die Spannung wird verdoppelt.",
            "Der Transformator macht daraus Wechselspannung.",
          ],
          richtig: 1,
        },
        {
          id: "E4",
          art: "luecken",
          titel: "Unbelasteter Trafo: U₁ = 230 V, N₁ = 920, N₂ = 48.",
          text: "U₂ = U₁ · N₂ / N₁ = {0} V",
          luecken: [zahl("12", "V")],
        },
        {
          id: "E5",
          art: "luecken",
          titel: "Ein Trafo im Umspannwerk soll 20 kV auf 380 kV hinauftransformieren. Die Primärspule hat 500 Windungen.",
          text: "Die Sekundärspule braucht N₂ = {0} Windungen.",
          luecken: [["9500", "9 500"]],
        },
        {
          id: "E6",
          art: "luecken",
          titel: "Eine Türklingel braucht 8 V. Die Sekundärspule ihres Trafos hat 40 Windungen, das Netz hat 230 V.",
          text: "Die Primärspule hat N₁ = {0} Windungen.",
          luecken: [["1150", "1 150"]],
        },
        {
          id: "E7",
          art: "luecken",
          titel: "Belasteter Trafo: Ein Laptop-Netzteil macht aus 230 V eine Spannung von 20 V. N₁ = 1150. Der Laptop braucht I₂ = 3 A.",
          text: "a) N₂ = {0} Windungen · b) P₂ = U₂ · I₂ = {1} W · c) I₁ = I₂ · N₂ / N₁ ≈ {2} A (auf zwei Kommastellen)",
          luecken: [["100"], zahl("60", "W"), zahl(["0,26", "0,261", "0,2609"], "A").concat(["261 mA", "260 mA"])],
        },
        {
          id: "E8",
          art: "luecken",
          titel: "Ein Schweißtrafo liefert U₂ = 25 V und I₂ = 120 A, Wirkungsgrad η = 90 %. Das Netz hat 230 V und ist mit 16 A abgesichert.",
          text: "P₂ = {0} W · P₁ = P₂ / η = {1} W · I₁ = P₁ / U₁ = {2} A · Hält die Sicherung (ja/nein)? {3}",
          luecken: [zahl("3000", "W"), zahl(["3333", "3333,3", "3333,33", "3330", "3 333"], "W"), zahl(["14,5", "14,49", "14,4928"], "A"), ["ja"]],
        },
        {
          id: "E9",
          art: "auswahl",
          titel: "Unbelasteter oder belasteter Transformator?",
          optionen: ["unbelastet", "belastet"],
          items: [
            ["An der Sekundärspule ist kein Verbraucher angeschlossen.", "unbelastet"],
            ["An der Sekundärspule leuchtet eine Lampe.", "belastet"],
            ["Der Strom in der Primärspule steigt, weil Energie entnommen wird.", "belastet"],
            ["Im Idealfall nimmt er keine Leistung auf.", "unbelastet"],
          ],
        },
        {
          id: "E10",
          art: "mc",
          titel: "Für den belasteten (idealen) Transformator gilt:",
          optionen: ["I₁ / I₂ = N₁ / N₂", "I₁ / I₂ = N₂ / N₁", "I₁ = I₂", "I₁ · N₂ = I₂ · N₂"],
          richtig: 1,
        },
        {
          id: "E11",
          art: "rf",
          titel: "Richtig oder falsch?",
          items: [
            ["Der Kern besteht aus dünnen, isolierten Blechen, damit Wirbelströme klein bleiben.", true],
            ["Der Kern ist geschlossen, damit das Magnetfeld fast vollständig durch die Sekundärspule geht.", true],
            ["Der Kern ist aus Kupfer.", false],
            ["Ein Transformator ändert die Frequenz des Wechselstroms.", false],
            ["Große Transformatoren erreichen einen Wirkungsgrad von etwa 99 %.", true],
          ],
        },
        {
          id: "E12",
          art: "offen",
          punkte: 2,
          titel: "Warum wird das angesteckte Netzteil eines Laptops warm, auch wenn der Laptop ausgeschaltet ist?",
          muster:
            "Der Trafo ist dann **unbelastet**, hat aber trotzdem **Verluste**: durch den **Ohm'schen Widerstand** der Primärspule, durch **Wirbelströme** im Eisenkern und durch das ständige **Ummagnetisieren** des Kerns. Diese Energie wird zu **Wärme**.",
        },
        {
          id: "E13",
          art: "mehrfach",
          titel: "In welchen Geräten steckt ein Transformator? (Kreuze alle richtigen an.)",
          optionen: ["Handy-Ladegerät", "Türklingel", "Schweißgerät", "Taschenlampe mit Batterie", "Ortstransformator", "Fahrrad-Rücklicht mit Akku"],
          richtige: [0, 1, 2, 4],
        },
      ],
    },
    {
      id: "F",
      titel: "F – Das Verbundnetz",
      fragen: [
        {
          id: "F1",
          art: "rf",
          titel: "Aufgaben des Verbundnetzes: richtig oder falsch?",
          items: [
            ["Ausgleich regionaler und zeitlicher Schwankungen", true],
            ["Erhöhung der Versorgungssicherheit", true],
            ["Stützung der Netzfrequenz von 50 Hz", true],
            ["große Mengen Strom in den Leitungen speichern", false],
          ],
        },
        {
          id: "F2",
          art: "auswahl",
          titel: "Lies die typische Tageslastkurve.",
          optionen: ["niedrigster Bedarf", "Bedarf steigt stark", "Spitzen im Bedarf"],
          items: [
            ["in der Nacht (ca. 0 bis 5 Uhr)", "niedrigster Bedarf"],
            ["ab ca. 6 bis 7 Uhr in der Früh", "Bedarf steigt stark"],
            ["zu Mittag und am Abend", "Spitzen im Bedarf"],
          ],
        },
        {
          id: "F3",
          art: "auswahl",
          titel: "Welche Kraftwerke decken welche Last? (wie im Heft)",
          optionen: ["Laufkraftwerke, Wärmekraftwerke", "Solar-, Wind- und Wasserkraftwerke", "Speicher- und Pumpspeicherkraftwerke, Gasturbinen"],
          items: [
            ["Grundlast", "Laufkraftwerke, Wärmekraftwerke"],
            ["Trapezlast", "Solar-, Wind- und Wasserkraftwerke"],
            ["Spitzenlast", "Speicher- und Pumpspeicherkraftwerke, Gasturbinen"],
          ],
        },
        {
          id: "F4",
          art: "offen",
          punkte: 3,
          titel: "Beschreibe Aufgabe und Funktionsweise eines Pumpspeicherkraftwerks. Warum eignet es sich für die Spitzenlast?",
          muster:
            "Zwei Becken auf **verschiedener Höhe**. Bei **Überschuss** im Netz wird Wasser mit elektrischer Energie ins **Oberbecken gepumpt** (elektrische Energie → Lageenergie). Bei **Bedarf** fließt das Wasser durch die **Turbine** ins Unterbecken, der Generator erzeugt Strom (Lageenergie → elektrische Energie). Es **speichert** also Energie wie eine Batterie. Für die Spitzenlast geeignet, weil es **in wenigen Minuten** volle Leistung liefern kann.",
        },
        {
          id: "F5",
          art: "luecken",
          titel: "Rechne: Ein Oberbecken liegt h = 300 m über dem Unterbecken und fasst V = 2 · 10⁶ m³ Wasser (ρ = 1000 kg/m³, g = 9,81 m/s², 1 MWh = 3,6 · 10⁹ J).",
          text: "m = ρ · V = {0} · 10⁹ kg · E_pot = m · g · h = {1} · 10¹² J · E_pot = {2} MWh",
          luecken: [["2"], zahl(["5,886", "5,89", "5,9"]), zahl(["1635", "1 635", "1635,0"], "MWh")],
        },
        {
          id: "F6",
          art: "luecken",
          titel: "Dasselbe Kraftwerk (E_pot = 1635 MWh): Die Pumpe hat einen Wirkungsgrad von 85 %, die Turbine von 90 %.",
          text: "Gesamtwirkungsgrad η = {0} % · Beim Entleeren gewonnene elektrische Energie: {1} MWh · Zum Hochpumpen nötige elektrische Energie: {2} MWh",
          luecken: [zahl("76,5", "%"), zahl(["1471,5", "1471", "1472", "1470"], "MWh"), zahl(["1923,5", "1923", "1924", "1920"], "MWh")],
        },
        {
          id: "F7",
          art: "mc",
          titel: "Zwei Wirkungsgrade hintereinander (Pumpe, dann Turbine): Wie bekommt man den Gesamtwirkungsgrad?",
          optionen: ["addieren", "voneinander abziehen", "multiplizieren", "den Mittelwert nehmen"],
          richtig: 2,
        },
        {
          id: "F8",
          art: "rf",
          titel: "Stromversorgung in Österreich: richtig oder falsch?",
          items: [
            ["Wasserkraft ist die wichtigste Quelle für Strom.", true],
            ["In Österreich ist ein Atomkraftwerk in Betrieb.", false],
            ["Windkraftwerke stehen vor allem im flachen Osten (z. B. Burgenland).", true],
            ["Im Winter erzeugen die Laufkraftwerke mehr Strom als im Sommer.", false],
            ["Im Westen (Alpen) gibt es viele Speicher- und Pumpspeicherkraftwerke.", true],
          ],
        },
        {
          id: "F9",
          art: "auswahl",
          titel: "ENTSO-E und APG: ordne zu.",
          optionen: ["Verband der europäischen Übertragungsnetzbetreiber, regelt den grenzüberschreitenden Stromaustausch", "betreibt das österreichische Übertragungsnetz (380/220 kV)"],
          items: [
            ["ENTSO-E", "Verband der europäischen Übertragungsnetzbetreiber, regelt den grenzüberschreitenden Stromaustausch"],
            ["APG (Austrian Power Grid)", "betreibt das österreichische Übertragungsnetz (380/220 kV)"],
          ],
        },
        {
          id: "F10",
          art: "auswahl",
          titel: "Was passiert mit der Netzfrequenz?",
          optionen: ["sinkt unter 50 Hz", "steigt über 50 Hz", "bleibt bei 50 Hz"],
          items: [
            ["Der Verbrauch ist größer als die Erzeugung (Mangel).", "sinkt unter 50 Hz"],
            ["Die Erzeugung ist größer als der Verbrauch (Überschuss).", "steigt über 50 Hz"],
            ["Erzeugung und Verbrauch sind gleich.", "bleibt bei 50 Hz"],
          ],
        },
        {
          id: "F11",
          art: "offen",
          punkte: 3,
          titel: "Um 7 Uhr früh schalten viele Menschen gleichzeitig Kaffeemaschinen und Licht ein. Erkläre, was im Stromnetz passiert und wie das Gleichgewicht gehalten wird.",
          muster:
            "Der **Verbrauch steigt** plötzlich. Erzeugung und Verbrauch müssen **in jedem Moment gleich** sein, weil man Strom im Netz kaum speichern kann. Ist der Verbrauch größer, werden die Generatoren stärker gebremst und die **Frequenz sinkt unter 50 Hz**. Darum fahren **Regelkraftwerke** hoch, **Speicher- und Pumpspeicherkraftwerke** liefern schnell zusätzlich (Spitzenlast), und über das **Verbundnetz** kommt Strom aus anderen Regionen. Weicht die Frequenz zu stark ab, droht ein **Stromausfall**.",
        },
        {
          id: "F12",
          art: "offen",
          punkte: 3,
          titel: "Beschreibe die saisonalen Schwankungen und das Ost-West-Gefälle der Stromversorgung in Österreich.",
          muster:
            "**Sommer:** Schneeschmelze, die Flüsse führen viel Wasser, viel Sonne → **Überschuss**, Export, Pumpspeicher werden gefüllt. **Winter:** mehr Bedarf (Licht, Heizen), wenig Wasser in den Flüssen, wenig Sonne → **Mangel**, Import und Gaskraftwerke nötig. **Ost-West:** Im **Westen** (Alpen) viel Wasserkraft und Speicher, im **Osten** Windkraft und die meisten **Verbraucher** (Wien, Industrie) → starke Leitungen von West nach Ost nötig.",
        },
      ],
    },
    {
      id: "G",
      titel: "G – Verstehen und Übertragen (neue Situationen, Alltagsfragen)",
      fragen: [
        {
          id: "G1",
          art: "offen",
          punkte: 3,
          titel: "Ein starker Magnet fällt durch ein senkrechtes Kupferrohr viel langsamer als durch ein gleich großes Plastikrohr. Erkläre.",
          muster:
            "Der fallende Magnet **ändert das Magnetfeld** im Kupferrohr → im Kupfer (Leiter) werden **Ströme induziert** (Wirbelströme). Nach der **Lenzschen Regel** wirken sie ihrer Ursache, der Bewegung des Magneten, **entgegen** → sie **bremsen** den Fall. Plastik **leitet nicht**, dort fließt kein Induktionsstrom, nichts bremst.",
        },
        {
          id: "G2",
          art: "offen",
          punkte: 3,
          titel: "Ein Aluminiumring liegt auf einer Spule mit Eisenkern. Schaltet man den Strom ein, springt der Ring hoch. Ein aufgeschnittener Ring bleibt liegen. Erkläre beides.",
          muster:
            "Beim Einschalten **ändert sich das Magnetfeld** schnell → im Ring wird ein **Strom induziert**. Dieser macht den Ring zu einem Magneten, der nach **Lenz** dem Anwachsen des Feldes entgegenwirkt → **Abstoßung**, der Ring springt. Im **aufgeschnittenen** Ring wird zwar eine Spannung induziert, aber der Stromkreis ist **nicht geschlossen** → **kein Strom**, keine Kraft.",
        },
        {
          id: "G3",
          art: "mc",
          titel: "Eine Leiterschleife dreht sich um eine Achse, die genau parallel zu den Feldlinien liegt. Was zeigt das Messgerät?",
          optionen: [
            "eine Wechselspannung wie beim Generator",
            "keine Spannung, weil sich der magnetische Fluss durch die Schleife nicht ändert",
            "eine konstante Gleichspannung",
            "eine doppelt so große Spannung wie beim Generator",
          ],
          richtig: 1,
        },
        {
          id: "G4",
          art: "mc",
          titel: "Ein Generator bekommt eine Spule mit doppelt so vielen Windungen, dreht sich aber gleich schnell. Wie ändert sich sein u-t-Diagramm?",
          optionen: [
            "Die Kurve wird doppelt so hoch, die Periode bleibt gleich.",
            "Die Kurve wird doppelt so hoch und doppelt so schmal.",
            "Die Kurve bleibt gleich hoch, wird aber schmäler.",
            "Die Kurve wird zu einer geraden Linie.",
          ],
          richtig: 0,
        },
        {
          id: "G5",
          art: "offen",
          punkte: 2,
          titel: "Bei langsamer Fahrt wird das Licht eines Fahrraddynamos dunkler und flackert. Begründe mit der Formel für die Induktionsspannung.",
          muster:
            "Langsamer → die **Flussänderung pro Zeit** ist kleiner (kleineres ω) → nach U_m = N·B·A·**ω** eine **kleinere Spannung**, die Lampe ist dunkler. Gleichzeitig sinkt die **Frequenz**: Die Wechselspannung wechselt so langsam, dass man das Auf und Ab als **Flackern** sieht.",
        },
        {
          id: "G6",
          art: "mc",
          titel: "Bei einem Transformator wird der Eisenkern herausgenommen, die Spulen bleiben gleich (230 V Wechselspannung). Was passiert?",
          optionen: [
            "U₂ bleibt gleich, der Kern ist nur zur Stabilität da.",
            "U₂ wird viel kleiner, weil nur noch wenig vom Magnetfeld durch die Sekundärspule geht.",
            "U₂ wird größer, weil das Eisen nicht mehr bremst.",
            "Der Transformator liefert jetzt Gleichspannung.",
          ],
          richtig: 1,
        },
        {
          id: "G7",
          art: "offen",
          punkte: 2,
          titel: "Ein Mitschüler sagt: „Ein Transformator macht aus 230 V 2300 V. Also bekommt man zehnmal so viel Energie heraus.“ Finde den Fehler.",
          muster:
            "Ein Trafo kann **keine Energie erzeugen** (Energieerhaltung). Im Idealfall gilt **P₁ = P₂**, in Wirklichkeit ist P₂ sogar etwas kleiner (Wirkungsgrad). Wird die Spannung zehnmal so groß, wird die **Stromstärke zehnmal kleiner** (I₁/I₂ = N₂/N₁).",
        },
        {
          id: "G8",
          art: "offen",
          punkte: 2,
          titel: "Ein Schüler rechnet: N₁ = 1000, N₂ = 50, I₂ = 4 A → „I₁ = I₂ · N₁ / N₂ = 80 A“. Was ist falsch, und was ist richtig?",
          muster:
            "Er hat den Strom **wie die Spannung** übersetzt. Beim Strom ist es **umgekehrt**: I₁/I₂ = **N₂/N₁** → I₁ = 4 · 50 / 1000 = **0,2 A**. Probe mit Hausverstand: Die Primärseite hat die **hohe Spannung**, also muss dort der **kleine Strom** fließen.",
        },
        {
          id: "G9",
          art: "luecken",
          titel: "Gleiche Leistung, gleiche Leitung: Ein Land transportiert mit 110 kV statt mit 380 kV. Wie viel Mal so groß ist die Verlustleistung? (Tipp: P_V/P = R·P/U²)",
          text: "Die Verlustleistung ist ungefähr {0}-mal so groß.",
          luecken: [zahl(["11,9", "11,93", "12"])],
        },
        {
          id: "G10",
          art: "mc",
          titel: "Sonntag, 13 Uhr: Die Sonne scheint stark, viele Betriebe sind zu. Was passiert ohne Gegenmaßnahme, und was hilft?",
          optionen: [
            "Die Frequenz sinkt; Pumpspeicher lassen Wasser durch die Turbinen.",
            "Die Frequenz steigt; Pumpspeicher pumpen Wasser hinauf, Strom wird ins Ausland abgegeben.",
            "Die Frequenz steigt; man schaltet zusätzliche Gaskraftwerke ein.",
            "Nichts, der Strom wird in den Leitungen gespeichert.",
          ],
          richtig: 1,
        },
        {
          id: "G11",
          art: "offen",
          punkte: 3,
          titel: "In Europa fällt plötzlich ein großes Kraftwerk aus. Beschreibe, was im Netz passiert und wie das Verbundnetz hilft.",
          muster:
            "Es wird plötzlich **weniger erzeugt als verbraucht** → die Generatoren werden stärker gebremst → die **Frequenz sinkt** unter 50 Hz. Über das **Verbundnetz** liefern sofort **andere Kraftwerke** in ganz Europa etwas mehr (Regelleistung), **Speicher- und Pumpspeicherkraftwerke** fahren hoch. So bleibt die Versorgung gesichert. Ohne Verbund (oder bei zu großem Ausfall) müssten Verbraucher abgeschaltet werden, im schlimmsten Fall **Stromausfall (Blackout)**.",
        },
        {
          id: "G12",
          art: "offen",
          punkte: 2,
          titel: "Ein Pumpspeicherkraftwerk verliert fast ein Viertel der Energie. Warum baut man es trotzdem?",
          muster:
            "Es **speichert Überschuss** (z. B. viel Wind- oder Sonnenstrom, nachts), der sonst nicht genutzt werden könnte, und liefert ihn **bei Bedarf schnell** (Spitzenlast, in Minuten). Damit hält es **Erzeugung und Verbrauch im Gleichgewicht** und stützt die 50 Hz. Strom lässt sich im Netz sonst kaum speichern.",
        },
        {
          id: "G13",
          art: "offen",
          punkte: 2,
          titel: "Am Induktionsherd wird ein Glastopf nicht warm, ein Eisentopf schon. Warum?",
          muster:
            "Die Herdplatte erzeugt ein **wechselndes Magnetfeld**. Nur in einem **leitenden, ferromagnetischen** Topfboden (Eisen) werden **Wirbelströme induziert**, die ihn erwärmen. Glas **leitet keinen Strom** → kein Induktionsstrom → keine Wärme.",
        },
        {
          id: "G14",
          art: "offen",
          punkte: 2,
          titel: "Für drei Stromkreise bräuchte man sechs Leitungen. Warum reichen beim Drehstrom drei Außenleiter und ein Neutralleiter?",
          muster:
            "Die drei Ströme sind um **120° verschoben**, ihre **Summe ist (bei gleicher Belastung) null**. Darum können alle drei eine **gemeinsame Rückleitung (Neutralleiter)** nutzen, in der fast kein Strom fließt. Das spart Leitungen und Material.",
        },
        {
          id: "G15",
          art: "offen",
          punkte: 3,
          titel: "Stell dir vor, es gäbe keine starken Leitungen zwischen West- und Ostösterreich. Welche Probleme gäbe es?",
          muster:
            "Im **Osten** sind die meisten **Verbraucher** (Wien) und viel **Windkraft**, im **Westen** die **Speicher- und Pumpspeicherkraftwerke**. Ohne Leitungen könnte bei **Windflaute** der Osten nicht aus den Speichern versorgt werden, und **überschüssiger Windstrom** könnte nicht zum **Hochpumpen** in den Westen geschickt werden. **Schwankungen** ließen sich schlechter ausgleichen → Gefahr für die **Netzstabilität** (50 Hz), mehr Import oder Gaskraftwerke nötig.",
        },
        {
          id: "G16",
          art: "offen",
          punkte: 3,
          titel: "Warum kann ein Vogel ohne Schaden auf einer Hochspannungsleitung sitzen? Wann wird es für ihn gefährlich?",
          muster:
            "Er sitzt mit **beiden Füßen auf demselben Leiter**. Zwischen seinen Füßen liegt praktisch **keine Spannung** (nur ein winziger Spannungsabfall auf ein paar Zentimetern Leitung) → durch den Vogel fließt **kein nennenswerter Strom**. Gefährlich wird es, wenn er **gleichzeitig zwei Leiter** oder **Leiter und Mast (Erde)** berührt, z. B. mit den Flügeln: Dann liegt die **volle Spannung** an ihm und der **Stromkreis ist geschlossen**.",
        },
        {
          id: "G17",
          art: "offen",
          punkte: 2,
          titel: "Neben einem Umspannwerk oder einem großen Transformator hört man ein tiefes Brummen. Woher kommt es?",
          muster:
            "Der Trafo arbeitet mit **Wechselstrom (50 Hz)**: Das Magnetfeld im **Eisenkern** ändert ständig seine Richtung, der Kern wird **ständig ummagnetisiert**. Dabei bewegen sich die **Eisenbleche** ganz leicht (sie ziehen sich zusammen und dehnen sich) und **schwingen** → man hört ein Brummen (mit 100 Hz, weil das Feld pro Periode zweimal stark wird).",
        },
        {
          id: "G18",
          art: "offen",
          punkte: 2,
          titel: "Strom ist in der Nacht oft billiger als am frühen Abend. Erkläre mit der Tageslastkurve.",
          muster:
            "In der Nacht ist der **Verbrauch am kleinsten**, die **Grundlast-Kraftwerke** (Lauf- und Wärmekraftwerke) laufen aber weiter → es gibt **Überschuss**, Strom ist billig (Pumpspeicher **pumpen** dann). Am Abend gibt es eine **Spitze**: Dann müssen teure, schnell regelbare **Spitzenlast-Kraftwerke** (Speicher, Gasturbinen) liefern → Strom ist teurer.",
        },
        {
          id: "G19",
          art: "offen",
          punkte: 2,
          titel: "Ein Handy lädt auf der kabellosen Ladestation nur, wenn es genau richtig darauf liegt. Warum?",
          muster:
            "In der Ladestation ist eine Spule mit **Wechselstrom** (wie eine **Primärspule**), im Handy eine zweite Spule (**Sekundärspule**). Nur wenn das **wechselnde Magnetfeld** durch die Handyspule geht, wird dort eine **Spannung induziert**. Liegt das Handy daneben oder zu weit weg, geht kaum Fluss durch seine Spule → **kaum Induktion**. Es gibt **keinen Eisenkern**, der das Feld führt.",
        },
        {
          id: "G20",
          art: "offen",
          punkte: 2,
          titel: "An einem sonnigen, windigen Feiertag werden manche Windräder abgeschaltet, obwohl genug Wind weht. Warum?",
          muster:
            "Es wird **mehr erzeugt als verbraucht** (Feiertag: wenig Verbrauch, viel Sonne und Wind). Ein Überschuss lässt die **Frequenz über 50 Hz steigen** und gefährdet die **Netzstabilität**; auch die **Leitungen** und **Speicher** (Pumpspeicher) können nicht beliebig viel aufnehmen. Darum werden Kraftwerke, auch Windräder, **abgeregelt**.",
        },
      ],
    },
  ],
};
