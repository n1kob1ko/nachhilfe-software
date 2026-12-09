# Betrieb: DreamStudy dauerhaft online

DreamStudy speichert alles in einer SQLite-Datei und hochgeladenes Material in einem Ordner daneben.
Whiteboard und Tablet-Livestatus laufen über den Serverprozess selbst. Deshalb braucht die App:

- **einen dauerhaft laufenden Server** (genau eine Instanz, nicht mehrere parallel),
- **einen festen Speicher** (Volume), der Neustarts und neue Versionen übersteht.

Vercel passt dafür nicht: Das Dateisystem ist dort schreibgeschützt bzw. wird bei jedem Neustart
geleert, und Anfragen laufen auf wechselnden Instanzen. Ohne `DATABASE_PATH` startet die App auf
Vercel bewusst mit einer klaren Fehlermeldung statt still Daten zu verlieren.

## Mit Docker (empfohlen)

Das `Dockerfile` baut die App und startet sie auf Port 3000 (oder `PORT`). Datenbank und Uploads
liegen im Volume `/data` (`/data/nachhilfe.db`, `/data/uploads`).

```sh
docker build -t lernheft .
docker run -d --name lernheft -p 3000:3000 -v lernheft-daten:/data \
  -e ANTHROPIC_API_KEY=... lernheft
```

### Railway

1. New Project → Deploy from GitHub repo → `nachhilfe-software`. Railway erkennt das `Dockerfile`.
2. Im Dienst: Volume hinzufügen, Mount-Pfad `/data`.
3. Variablen: `RAILWAY_RUN_UID=0` (Railway hängt Volumes als root ein, das Image läuft sonst als Benutzer `node` und dürfte nicht schreiben), optional `ANTHROPIC_API_KEY`, optional `BIKO_TOKEN` für Biko-Chef (docs/biko.md).
4. Settings → Networking → Domain erzeugen. Replicas auf 1 lassen, Region am besten in Europa (z. B. Amsterdam).

### Updates ohne Unterbrechung im Unterricht

Ein Update startet den Server neu; gut eine Minute antwortet die Seite dann nicht (502), und offene Seiten haben noch
die alte Version. Zwei Dinge fangen das ab:

- **Warten auf die Pause.** Auf Railway steht als Pre-Deploy-Befehl `node scripts/warte-auf-pause.mjs` (Timeout
  3600 s). Er fragt den laufenden Server unter `/health/pause` (nur `{"pause": true|false}`) und wartet, solange eine
  Einheit läuft, in der in den letzten 20 Minuten etwas passiert ist, höchstens 50 Minuten (`DEPLOY_WARTEN_MAX_MIN`).
  Der alte Server läuft so lange weiter. Sofort live: `[sofort]` in der Commit-Nachricht (beim Squash-Merge im Titel)
  oder die Variable `DEPLOY_SOFORT=1`. Im Railway-Protokoll stehen die Zeilen mit `[Update]`.
- **Neu laden nach dem Update.** `/health` meldet die Build-Version (`version`), jede Seite vergleicht sie jede
  Minute mit ihrer eigenen (`components/NeueVersion.tsx`). Ist sie neu, laden Links ganz neu; Schülerseiten (Tablet,
  Schüler-App, Laptop) laden nach 30 s ohne Tippen selbst neu, Lehrerseiten beim Zurückkommen zum Tab oder über
  „Neu laden“. Scheitert ein Klick an einer alten Server Action, lädt die Seite gleich neu. Wer gerade schreibt,
  wird nie neu geladen.

### Adresse für das Schüler-Tablet (QR-Code)

Mehr › Schülergeräte zeigt beim Verbinden einen QR-Code auf `<Adresse>/geraet`. Die Adresse kommt aus:

1. `PUBLIC_URL`, wenn gesetzt (z. B. `https://lernheft.example.at` oder `http://192.168.1.20:3000`),
2. sonst `RAILWAY_PUBLIC_DOMAIN` (setzt Railway selbst, sobald eine Domain erzeugt ist),
3. sonst die Adresse, mit der die Seite gerade geöffnet ist. Steht dort `localhost`, nimmt die App die
   Netzwerk-Adresse dieses Computers (z. B. `192.168.1.20`), denn `localhost` wäre am Tablet das Tablet selbst.

Lokal im Netzwerk mit `npm run dev` braucht es nichts weiter. Mit `npm start` oder Docker über `http://`
zusätzlich `INSECURE_COOKIES=1`, sonst kann das Tablet sein Verbindungs-Cookie nicht speichern. In Docker
`PUBLIC_URL` setzen, weil der Container seine eigene interne Adresse sieht.

### Fly.io

```sh
fly launch --no-deploy          # erkennt das Dockerfile, interne Port 3000
fly volumes create daten --size 1
# in fly.toml: [mounts] source = "daten", destination = "/data"
fly secrets set ANTHROPIC_API_KEY=...
fly deploy
fly scale count 1
```

### Render

Neuer Web Service aus dem Repo (Runtime Docker), Disk mit Mount-Pfad `/data` anlegen, eine Instanz.

## Nach dem ersten Start

- Das Demo-Startpasswort `lernheft` steht öffentlich in dieser Doku. Auf dem Server
  (`NODE_ENV=production`) gilt es deshalb immer als falsch.
- Vor dem ersten Start in Railway unter Variables `INITIAL_TEACHER_PASSWORD` setzen (ein langes,
  eigenes Passwort, nirgends sonst verwendet). Damit melden sich `niko` und `thomas` das erste Mal
  an; die App verlangt sofort ein eigenes Passwort. Konten, die noch auf `lernheft` stehen, bekommen
  beim nächsten Start dieses Passwort. Bereits geänderte Passwörter bleiben unberührt.
- Neue Lehrer und „Passwort zurücksetzen“ unter Mehr › Lehrer bekommen ein zufälliges Startpasswort,
  das nur einmal angezeigt wird. Das ist der normale Weg, wenn ein Kollege sein Passwort vergessen hat.
- Hängt noch ein Konto am öffentlichen Startpasswort, steht beim Start eine Warnung im Log (nur die
  Benutzernamen, nie ein Passwort).
- Die Seite läuft über HTTPS, die Anmelde-Cookies sind deshalb nur über HTTPS gültig.
  `INSECURE_COOKIES=1` nur für lokale Tests ohne HTTPS setzen.

## Sicherheit

- Passwörter: scrypt mit zufälligem Salz, Vergleich in konstanter Zeit. Nach dem Ändern melden sich
  alle anderen Geräte des Lehrers ab, das alte Passwort funktioniert nicht mehr.
- Sitzungs-Cookie `lernheft_session`: `HttpOnly`, `Secure`, `SameSite=Lax`, 30 Tage. Tablet-Cookie
  `lernheft_geraet`: `HttpOnly`, `Secure`, `SameSite=Lax`, nur für `/geraet`.
- Anmeldesperre (im Speicher, ein Neustart setzt sie zurück): 5 falsche Passwörter sperren einen
  Benutzernamen 10 Minuten, egal ob es ihn gibt; 20 Fehlversuche einer Adresse innerhalb von
  15 Minuten sperren die Adresse 15 Minuten. Die Fehlermeldung ist immer dieselbe.
  Die Adresse kommt aus `X-Real-IP`, das der Railway-Proxy setzt.
- Pairing-Codes für Tablets: 6 Ziffern, 10 Minuten gültig, einmal verwendbar, 8 Fehlversuche pro
  Adresse in 10 Minuten.
- `ANTHROPIC_API_KEY` und die Schlüssel der anderen KI-Anbieter werden nur auf dem Server gelesen und gehen nie an den Browser oder ins KI-Log.
- `/health` prüft Datenbank und Schreibrecht und antwortet nur `{"ok":true}` oder 503. In Railway
  unter Settings › Deploy › Healthcheck Path `/health` eintragen.
- Live-Verbindungen (Whiteboard, Tablet) schließt der Server nach 10 Minuten selbst, der Browser
  verbindet sich nach 2 Sekunden neu. Railway beendet sonst jede Anfrage nach 15 Minuten.

## Was nach einem Neustart erhalten bleibt

| Was | Wo | Nach Neustart |
| --- | --- | --- |
| Datenbank | `/data/nachhilfe.db` (+ `-wal`, `-shm`) | bleibt |
| Material | `/data/uploads` | bleibt |
| Bilder von Bildgeschichten | `/data/uploads/bildgeschichten` | bleiben, in der Sicherung enthalten |
| Präsentationen | `/data/uploads/praesentationen` | bleiben, in der Sicherung enthalten |
| Anmeldungen | Tabelle `teacher_sessions` | bleiben, niemand muss sich neu anmelden |
| Tablets | Tabelle `student_devices`, Cookie am Tablet | bleiben verbunden |
| Was das Tablet zeigt | `units.device_view` | bleibt |
| Whiteboard | Tabelle `whiteboard_pages`, gespeichert 0,4 s nach dem Zeichnen | bleibt bis auf die letzten Striche vor dem Neustart |
| Anmeldesperren, Pairing-Fehlversuche | Speicher | werden zurückgesetzt |
| Live-Verbindungen | Speicher | Browser verbinden sich selbst neu |

## Sicherung

Drei Ebenen, alle drei nutzen:

1. **Railway Volume-Backups** (gegen Fehler am Server, ganzer Speicher): im Dienst
   `nachhilfe-software` › Backups-Tab die Zeitpläne **Daily** (6 Tage aufbewahrt) und **Weekly**
   (27 Tage) einschalten, optional **Monthly** (89 Tage). Vor riskanten Änderungen dort zusätzlich
   „Backup now“. Wiederherstellen: beim gewünschten Backup „Restore“, Railway hängt eine Kopie als
   neues Volume an `/data` und legt das als Staged Change an; über „Details“ prüfen und „Deploy“.
   Das alte Volume bleibt abgehängt im Projekt. Achtung: Wird das Volume gelöscht, sind auch diese
   Backups weg.
2. **App-Sicherungen** (gegen versehentlich gelöschte Daten): die App sichert einmal am Tag
   Datenbank und Material nach `/data/backups/sicherung-<Zeit>/` (konsistente Kopie per
   `VACUUM INTO`, gzip-komprimiert als `nachhilfe.db.gz`, Material als Hardlinks, `manifest.json` mit
   Prüfsumme und Anzahlen). Die letzten 14 bleiben (`BACKUP_KEEP`). Vor jeder Sicherung werden alte,
   unkomprimierte Sicherungen komprimiert; ist danach weniger frei als zweimal die Datenbank plus
   100 MB (`BACKUP_RESERVE_MB`), fallen die ältesten weg, die neuesten 3 (`BACKUP_MIN_KEEP`) bleiben
   immer. Mehr › Datenexport zeigt die Liste, den freien Speicher und hat „Jetzt sichern“.
3. **Kopie außerhalb von Railway**: ab und zu unter Mehr › Datenexport die JSON-Sicherung
   herunterladen (alle Daten ohne Passwörter, ohne Material-Dateien).

### App-Sicherung wiederherstellen

1. Mehr › Datenexport › bei der gewünschten Sicherung „Wiederherstellen“ › „Diese Sicherung
   wiederherstellen“. Die App prüft die Prüfsumme und legt die Kopie nach `/data/restore-pending`.
2. In Railway den Dienst neu starten (Deployments › ⋮ › Restart).
3. Beim Start prüft die App die Kopie (`PRAGMA integrity_check`), verschiebt den bisherigen Stand nach
   `/data/vor-wiederherstellung-<Zeit>/` und setzt die Sicherung ein. Im Log steht
   „Sicherung … wiederhergestellt“. Ist die Kopie beschädigt, bleibt alles wie es war und die Kopie
   landet in `/data/restore-fehlgeschlagen-<Zeit>`. Anmeldungen, die jünger als die Sicherung sind,
   gibt es danach nicht mehr: einfach neu anmelden (mit dem Passwort, das zur Zeit der Sicherung galt).
4. Rückgängig machen: genauso, nur mit dem Ordner `vor-wiederherstellung-…` (per `railway ssh`:
   `mkdir /data/restore-pending && cp -a /data/vor-wiederherstellung-<Zeit>/. /data/restore-pending/ &&
   echo zurueck > /data/restore-pending/quelle.txt`, danach Restart).

Ohne Admin-Zugang geht Schritt 1 auch per `railway ssh`:
`cp -a /data/backups/sicherung-<Zeit> /data/restore-pending && echo sicherung-<Zeit> > /data/restore-pending/quelle.txt`.

## Umgebungsvariablen

| Variable | Bedeutung |
| --- | --- |
| `DATABASE_PATH` | Datenbankdatei, im Docker-Image `/data/nachhilfe.db` |
| `UPLOADS_PATH` | Ordner für Material, sonst `uploads/` neben der Datenbank |
| `PRESENTATION_ORIGIN` | Adresse, unter der hochgeladene Präsentationen laufen, z. B. `https://folien.example.at`: ein anderer Rechnername als die App, die auf denselben Dienst zeigt. Ohne sie gehen Hochladen und Liste, Abspielen nicht. Siehe [praesentation-format.md](praesentation-format.md) |
| `TZ` | im Docker-Image `Europe/Vienna`. Die App setzt beim Start ohnehin Wiener Zeit (`instrumentation.ts`): „heute“ auf der Startseite und die Uhrzeiten der Dokumentation sind Wiener Zeit, auch wenn der Server in UTC läuft |
| `ANTHROPIC_API_KEY` | optional: Schlüssel für Anthropic (Standard-Anbieter) für neue Aufgaben, Echtzeit-Hinweise, Material-Erkennung, formulierte Notizen |
| `OPENROUTER_API_KEY` | optional: Schlüssel für OpenRouter (`OPENROUTER_BASE_URL` nur bei abweichender Adresse). Ist nur dieser Schlüssel gesetzt, laufen alle Bereiche über OpenRouter mit den Standardmodellen (siehe [ki-modelle.md](ki-modelle.md)) |
| `DEEPSEEK_API_KEY` | optional: Schlüssel für DeepSeek direkt (`DEEPSEEK_BASE_URL` nur bei abweichender Adresse); liest keine Bilder oder PDFs |
| `AI_COMPATIBLE_BASE_URL`, `AI_COMPATIBLE_API_KEY` | optional: eine weitere OpenAI-kompatible API, z. B. `https://api.example.com/v1`. `AI_COMPATIBLE_JSON_SCHEMA=0`, wenn sie kein JSON-Schema als Antwortformat kennt |
| `OLLAMA_BASE_URL` | optional: lokale Modelle über Ollama, z. B. `http://127.0.0.1:11434/v1`. Braucht keinen Schlüssel, kostet nichts und zählt nicht gegen das Budget; dazu `AI_PROVIDER=compatible` und ein Modellname (`AI_MODEL_FAST` …) setzen. Siehe [ki-modelle.md](ki-modelle.md) |
| `AI_PROVIDER` | Anbieter für alle Bereiche ohne eigenen Eintrag: `anthropic`, `openrouter`, `deepseek`, `compatible`. Ohne Eintrag: der Anbieter, dessen Schlüssel gesetzt ist (Anthropic vor OpenRouter) |
| `AI_<BEREICH>_PROVIDER`, `AI_<BEREICH>_MODEL` | Anbieter und Modell je Bereich. Bereiche: `REALTIME` (Echtzeit-Analyse), `EXERCISE` (Aufgaben erstellen, neue Aufgabe in der Einheit), `ANALYSIS` (Freitext, Blockauswertung, Zusammenfassung, Schüler-Einschätzung, Notiz), `DEEP` (Tiefenanalyse), `MATERIAL` (Material erkennen, Stundenplan-Foto lesen, Stoffzettel lesen), `TEXT` (KI-Textkorrektur, nur auf Klick mit Freigabe, siehe [textkorrektur.md](textkorrektur.md)). Beispiel: `AI_REALTIME_PROVIDER=openrouter`, `AI_REALTIME_MODEL=deepseek/...`. Außer bei Anthropic und OpenRouter muss das Modell gesetzt sein, sonst bleibt der Bereich ohne KI |
| `AI_MODEL_FAST` | Modell für die Echtzeit-Analyse, wenn `AI_REALTIME_MODEL` fehlt, Standard `claude-haiku-4-5` |
| `AI_MODEL_STANDARD` | Modell für Aufgaben, Auswertungen und Material, wenn kein Bereichsmodell gesetzt ist, Standard `claude-sonnet-5-5` |
| `AI_MODEL_DEEP` | Modell für die Tiefenanalyse (nur auf Klick), wenn `AI_DEEP_MODEL` fehlt, Standard `claude-opus-5-5` |
| `AI_TOTAL_BUDGET_EUR` | Monatsbudget für alle KI-Aufrufe zusammen in Euro, Standard 200 (niko, 9.12.2026). Ab 100 % läuft kein kostenpflichtiger KI-Aufruf mehr, die App arbeitet ohne KI weiter. Nur die Obergrenze der App: beim Anbieter muss genug Guthaben liegen |
| `ANTHROPIC_MONTHLY_BUDGET_USD` | nur wenn gesetzt: ein kleineres eigenes Monatsbudget für Anthropic in US-Dollar, zusätzlich zum Budget für alle |
| `AI_MONTHLY_BUDGET_EUR` | nur wenn gesetzt: ein kleineres eigenes Monatsbudget für OpenRouter und die anderen Anbieter in Euro, zusätzlich zum Budget für alle |
| `AI_STUDENT_WARN_EUR`, `AI_STUDENT_LIMIT_EUR` | Grenze je Schüler und Monat (Hinweis, Stopp) in Euro. Standard 0 = aus: seit 9.12.2026 gibt es keine Grenze je Schüler mehr |
| `AI_USD_PER_EUR` | Kurs für die Umrechnung (die Anbieter rechnen in US-Dollar ab), Standard 1.12 |
| `AI_MONTHLY_BUDGET_USD` | älter: das eigene Budget der anderen Anbieter in US-Dollar; wenn gesetzt, gilt es statt `AI_MONTHLY_BUDGET_EUR` |
| `AI_BUDGET_WARN` | Warnschwelle als Anteil, Standard 0.8 |
| `AI_REALTIME_MAX_PER_HOUR` | höchstens so viele Echtzeit-Analysen pro Einheit und Stunde, Standard 40 |
| `AI_PRICES_JSON` | Preise je Modell (Anfang des Namens) setzen oder überschreiben, z. B. `{"deepseek-chat":{"in":0.3,"out":1.2}}` (US-Dollar je 1 Mio. Tokens). OpenRouter meldet seinen Preis selbst, ohne Eintrag wird für andere Modelle mit dem Anthropic-Preis der Stufe geschätzt |
| `AI_DISABLED` | `1` schaltet alle KI-Aufrufe ab, die App läuft ohne KI weiter |
| `AI_IMAGE_MODEL` | Bilder für Bildgeschichten („Bilder erstellen lassen“): OpenRouter-Modell, Standard `google/gemini-3.1-flash-lite-image` (etwa 3,9 US-Cent je Bild). Läuft immer über `OPENROUTER_API_KEY` und zählt zu `AI_MONTHLY_BUDGET_EUR`; ohne diesen Schlüssel steht im Formular „Bilder erstellen ist nicht eingerichtet“ |
| `AI_IMAGE_PRICE_USD` | Preis je Bild in US-Dollar für die Schätzung vor dem Klick (und falls OpenRouter keinen Preis meldet); ohne Eintrag gilt die Liste in `lib/ai/config.ts` |
| `PORT` | Port des Servers, Standard 3000 |
| `INSECURE_COOKIES` | `1` erlaubt Anmeldung ohne HTTPS (nur lokal) |
| `INITIAL_TEACHER_PASSWORD` | Startpasswort für die ersten Konten auf dem Server (geheim halten) |
| `ALLOW_DEFAULT_PASSWORD` | `1` erlaubt `lernheft` auch mit `NODE_ENV=production` (nur lokale Tests) |
| `BACKUP_PATH` | Ordner der App-Sicherungen, sonst `backups/` neben der Datenbank |
| `BACKUP_KEEP` | Anzahl App-Sicherungen, die bleiben, Standard 14 |
| `BACKUP_MIN_KEEP` | so viele neueste Sicherungen bleiben auch bei vollem Speicher, Standard 3 |
| `BACKUP_RESERVE_MB` | so viel bleibt nach einer Sicherung mindestens frei (zusätzlich zu Platz für eine Datenbank-Kopie), Standard 100 |
| `BACKUP_INTERVAL_HOURS` | Abstand der App-Sicherungen, Standard 24 |
| `BACKUP_DISABLED` | `1` schaltet die automatische App-Sicherung ab |
