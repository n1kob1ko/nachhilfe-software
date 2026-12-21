# Lernkarten-Archiv

niko, 21.12.2026: „Die Lernkarten, also wie Vokabeln und solche Sachen, sollen automatisch nach einem Monat gelöscht werden,
damit das nicht überfüllt wird … nicht komplett, irgendwo sollten die schon noch gespeichert werden, für mich.“

Gilt für **Spielkarten-Sätze** (Schüler › Übungen › Spielkarten) und **Vokabellisten** (Schüler › Übungen › Vokabellisten).
Code: `lib/lernkarten-archiv.ts`, Seiten `app/(tutor)/schueler/[id]/spielkarten` und `.../vokabeln`, Durchlauf in
`instrumentation.ts` (beim Start und dann stündlich).

## Regeln

- Ein Satz oder eine Liste kommt **30 Tage nach der letzten Änderung** ins Archiv. Als Änderung zählen Speichern,
  „Ins Spiel nehmen“ und „Wiederherstellen“.
- **Ein Test hält**: solange ein geplanter Test ansteht, der dazu gehört, bleibt er bis zum Tag nach dem Test. Dazu gehört
  der Test, aus dem die Karten kommen („Test steht an“ / „Stoff vorbereiten“), oder ein geplanter Test im selben Fach
  (Vokabellisten: Englisch; „Geo“, „GWB“ und „Geografie“ gelten als dasselbe Fach).
- **„Behalten“** (Knopf unter dem Satz bzw. der Liste): kommt nie automatisch ins Archiv, zum Beispiel Latein-Vokabeln für
  das ganze Jahr.
- **„Ins Archiv“** legt ihn sofort von Hand hinein.

## Was archiviert heißt

- Nicht mehr in der Schüler-App: nicht in „Dein Stoff“, Blockwerk und den anderen Spielen mit Spielkarten, nicht im
  Vokabeltrainer und bei den Lernzetteln. Die Wahl „Welcher Stoff?“ fällt auf „Alle gemischt“ zurück.
- Nicht in der Liste der Lehrkraft und nicht bei „Übung erstellen“ (eine Übung, die eine Liste ausdrücklich gewählt hat,
  nimmt sie weiter).
- Text, Lernzettel und was der Schüler geübt hat (Runden, Karteikasten) bleiben gespeichert.
- Das Archiv liegt unten auf der Seite Spielkarten bzw. Vokabellisten („Archiv (n)“), mit „Ansehen“ und
  „Wiederherstellen“. Speichern einer archivierten Liste holt sie auch zurück.
