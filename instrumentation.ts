/**
 * Runs once when the server starts. First it sets the time zone to Vienna: „heute“, the times of
 * lessons and every date the server writes or shows are Vienna time, also when the host runs in UTC
 * (Railway does; the Dockerfile sets TZ as well). Then it ends forgotten units in the background, so this does not
 * depend on a teacher or student opening the app (pages and answers also check on every request).
 * On the production server it also warns about accounts on the public start password and starts
 * the daily backup.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  process.env.TZ = (await import("./lib/planung/zeit")).ZEITZONE;
  if (process.env.DATABASE_PATH === ":memory:") return;
  const { sweepIdleUnits } = await import("./lib/learning");
  const sweep = () => {
    try {
      sweepIdleUnits();
    } catch (e) {
      console.error("Automatisches Beenden von Einheiten fehlgeschlagen:", e);
    }
  };
  sweep();
  setInterval(sweep, 5 * 60_000).unref();

  // Lernkarten-Archiv (lib/lernkarten-archiv.ts, niko 2026-12-21): Spielkarten und Vokabellisten, die seit einem Monat nicht
  // geändert wurden, ins Archiv. Stündlich, damit es auch nach Mitternacht ohne Neustart passiert; die Abfrage ist klein.
  const { archivLauf } = await import("./lib/lernkarten-archiv");
  const archiv = () => {
    try {
      const r = archivLauf();
      const n = r.spielkarten.length + r.vokabeln.length;
      if (n) console.log(`Lernkarten-Archiv: ${r.spielkarten.length} Spielkarten-Sätze und ${r.vokabeln.length} Vokabellisten ins Archiv gelegt.`);
    } catch (e) {
      console.error("Lernkarten-Archiv fehlgeschlagen:", e);
    }
  };
  archiv();
  setInterval(archiv, 60 * 60_000).unref();

  // „Biko unterrichtet“ (lib/biko-unterricht.ts): Einheiten, in denen Biko gerade führt, alle paar Sekunden einen Takt weiter
  // (Stoff fertig, Übung fertig, Zeit um), auch wenn gerade niemand eine Seite offen hat. Ohne solche Einheit: eine Abfrage.
  const { bikoTick } = await import("./lib/biko-unterricht");
  let bikoLaeuft = false;
  setInterval(() => {
    if (bikoLaeuft) return;
    bikoLaeuft = true;
    bikoTick()
      .catch((e) => console.error("Biko unterrichtet, Takt fehlgeschlagen:", e))
      .finally(() => (bikoLaeuft = false));
  }, 5_000).unref();

  if (process.env.NODE_ENV !== "production") return;
  const { accountsOnPublicDefault } = await import("./lib/db");
  const { defaultPasswordBlocked } = await import("./lib/password");
  const waiting = accountsOnPublicDefault();
  if (waiting.length && defaultPasswordBlocked())
    console.warn(
      `${waiting.length} Lehrer-Konto(en) haben noch das öffentliche Startpasswort und können sich nicht anmelden (${waiting.map((t) => t.username).join(", ")}). ` +
        "Unter Mehr › Lehrer ein neues Startpasswort vergeben oder INITIAL_TEACHER_PASSWORD setzen (siehe docs/betrieb.md).",
    );
  if (process.env.BACKUP_DISABLED !== "1") (await import("./lib/sicherungen-app")).scheduleBackups();
}
