/* Federwacht in DreamStudy: die Brücke zur Schüler-App (components/lernen/FederWacht.tsx).
 *
 * Das Spiel läuft in einem Rahmen der App. Die App legt im Fenster darüber `window.__federwacht` ab:
 *   { schluessel, stand, geloescht, merken(wert, sofort), schliessen() }
 * - schluessel: je Schüler ein eigener Speicher am Gerät (mehrere Kinder teilen sich ein Tablet)
 * - stand: der Spielstand vom Server ({ meta, run, t }) oder null; der neuere von Gerät und Server gilt
 * - geloescht: wann der Stand am Server gelöscht wurde (ms, sonst 0); eine ältere Kopie am Gerät wird weggeworfen
 * - merken: den Spielstand an den Server schicken; schliessen: zurück zu den Spielen
 *
 * Ohne die App (die Datei direkt geöffnet) läuft das Spiel für sich, mit dem Speicher des Geräts.
 */
(function () {
  "use strict";
  let B = null;
  try { B = window.parent !== window ? window.parent.__federwacht || null : null; } catch (e) { B = null; }
  if (!B || !B.schluessel) return;

  const pre = "fw:" + B.schluessel + ":";
  // ohne Speicher am Gerät (privates Fenster): nur im Arbeitsspeicher, der Server hält den Stand
  const mem = {};
  let echt = true;
  try { localStorage.setItem(pre + "ok", "1"); localStorage.removeItem(pre + "ok"); } catch (e) { echt = false; }
  const speicher = {
    getItem(k) { if (echt) { try { return localStorage.getItem(pre + k); } catch (e) { /* unten */ } } return k in mem ? mem[k] : null; },
    setItem(k, v) { mem[k] = String(v); if (echt) localStorage.setItem(pre + k, String(v)); },
    removeItem(k) { delete mem[k]; if (echt) { try { localStorage.removeItem(pre + k); } catch (e) { /* egal */ } } },
  };

  // der Stand vom Server ist neuer als der am Gerät: übernehmen, bevor das Spiel lädt
  const s = B.stand;
  if (+B.geloescht && +B.geloescht >= (+speicher.getItem("fw_t") || 0)) ["fw_meta", "fw_run", "fw_t"].forEach((k) => speicher.removeItem(k));
  const lokalT = +speicher.getItem("fw_t") || 0;
  let lokalNeuer = false;
  try {
    if (s && s.meta && (+s.t || 0) > lokalT) {
      speicher.setItem("fw_meta", JSON.stringify(s.meta));
      if (s.run) speicher.setItem("fw_run", JSON.stringify(s.run)); else speicher.removeItem("fw_run");
      speicher.setItem("fw_t", +s.t);
    } else if (lokalT > ((s && +s.t) || 0) && speicher.getItem("fw_meta")) lokalNeuer = true;
  } catch (e) { /* voller Speicher: das Spiel beginnt mit dem, was da ist */ }

  window.FWHost = {
    speicher,
    lokalNeuer,
    merken(wert, sofort) { try { B.merken(wert, !!sofort); } catch (e) { /* die App ist weg */ } },
    schliessen() { try { B.schliessen(); } catch (e) { /* die App ist weg */ } },
  };
})();
