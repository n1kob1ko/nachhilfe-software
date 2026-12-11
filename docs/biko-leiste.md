# Biko-Leiste (Entwurf)

niko, 11.12.2026: „Biko sitzt in einer Seitenleiste (Chrome Side Panel), ich rede oder tippe, z. B. ‚trag für Max Montag
16 Uhr Mathe ein‘, und Biko erledigt es in der Software. Feste Werkzeuge statt freiem Klicken. Löschen, Senden oder
alles mit Geld nur nach meinem OK.“

Stand: Entwurf, liegt seit dem 11.12.2026 still. Niko will Biko inzwischen als eigenen Lehrer in der App („Biko
unterrichtet“); die Leiste wäre dann höchstens die Fernbedienung für Büroarbeit.

## Was es gibt

| Teil | Wo | Was |
|---|---|---|
| Sätze verstehen | `lib/biko-leiste/verstehen.ts` | Regeln, keine KI: Satz → Werkzeug und Angaben (Schüler, Tag, Uhrzeit, Monat). Was nicht passt, wird nicht geraten. Sätze mit schicken, schreiben, zahlen werden nie als etwas anderes gelesen. |
| Werkzeuge | `lib/biko-leiste/werkzeuge.ts` | `termine_zeigen`, `termin_anlegen`, `termin_verschieben`, `termin_loeschen`, `schueler_suchen`, `abrechnung_zeigen`, `seite_oeffnen`, `hilfe`. Geschrieben wird über `lib/planung/aktionen.ts`, also mit denselben Rechten und Prüfungen wie beim Klicken. |
| Tür | `app/api/biko/leiste/route.ts` | Sitzung der angemeldeten Lehrkraft (Cookie), Schreiben nur mit Kopf `X-Biko-Leiste: 1`. Hat mit Bikos Server (`/api/biko`, `BIKO_TOKEN`) nichts zu tun. |
| Erweiterung | `erweiterung/biko/` | Manifest V3, Seitenleiste mit Gespräch, Mikrofon (Spracherkennung von Chrome), Vorschläge zum Antippen. Öffnet das Ergebnis im DreamStudy-Tab, aber nie über eine laufende Einheit hinweg. |

## Das OK

- **Löschen** führt Biko nie selbst aus: `termin_loeschen` legt eine Zeile in `biko_bestaetigungen` an und fragt. Erst
  der Knopf „Ja, löschen“ schickt ihre Id zurück (`einloesen`). Ein getipptes „ja“ zählt nicht.
- **Anlegen und Verschieben** wirken sofort und lassen sich 15 Minuten lang zurücknehmen („Rückgängig“), auch ein
  bestätigtes Löschen.
- Ein OK gilt 15 Minuten, nur für die Lehrkraft, die gefragt wurde, und nur, wenn der Platz seither nicht geändert wurde.
- **Senden und Geld** kann Biko nicht. Die App kennt keine Rechnungen mit Beträgen: „Rechnung“ zeigt die Abrechnung
  (gehaltene Einheiten je Monat, CSV).

## Was fehlt

- Freies Gespräch: Sätze außerhalb der Regeln beantwortet Biko mit „Das kann ich noch nicht“ (`unbekannt: true`). Über
  das Claude-Abo ginge das nur mit Claude Code auf dem eigenen PC als Brücke; eine Erweiterung darf sich nicht selbst
  mit dem Abo anmelden.
- Ein Platz im Wochenplan hat kein Fach und Biko wählt keinen Raum.
- Die Spracherkennung von Chrome schickt den Ton an Google. Schülernamen gehen dabei mit.
- Nur am echten Gerät prüfbar: die Seitenleiste selbst und das Mikrofon. Getestet ist die Seite der Leiste als Tab.

## Ausprobieren

1. `chrome://extensions` öffnen, „Entwicklermodus“ an, „Entpackte Erweiterung laden“, Ordner `erweiterung/biko` wählen.
2. In DreamStudy anmelden, dann auf das Biko-Zeichen klicken (oder Alt+B).

Die Leiste spricht nur mit https://dreamstudy.at. Für eine Testkopie am eigenen Rechner: Zahnrad, Adresse
`http://localhost:3100`.
