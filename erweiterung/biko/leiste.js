/**
 * Biko-Leiste: das Gespräch. Verstehen und Ausführen macht DreamStudy selbst (/api/biko/leiste, docs/biko-leiste.md);
 * hier wird nur gezeigt, gefragt und die Seite im Tab geöffnet. Gelöscht wird erst nach dem Tipp auf „Ja, löschen“.
 */
const STANDARD = "https://dreamstudy.at";
const $ = (id) => document.getElementById(id);
const verlauf = $("verlauf");
const text = $("text");
const biko = $("biko");

let adresse = STANDARD;
/** Bikos letzte Rückfrage: geht mit der nächsten Antwort mit. */
let offen = null;
let beschaeftigt = false;

// ---------- Verbindung ----------

async function ladeAdresse() {
  const s = await chrome.storage.local.get("adresse");
  adresse = typeof s.adresse === "string" && s.adresse ? s.adresse : STANDARD;
  $("adresse").value = adresse;
}

async function ruf(body) {
  const antwort = await fetch(`${adresse}/api/biko/leiste`, {
    method: body ? "POST" : "GET",
    credentials: "include",
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json", "X-Biko-Leiste": "1" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (antwort.status === 401) return { anmelden: true };
  const typ = antwort.headers.get("content-type") ?? "";
  if (!antwort.ok || !typ.includes("json")) throw new Error(`Antwort ${antwort.status}`);
  return antwort.json();
}

// ---------- Tab steuern ----------

/** Seiten, von denen Biko nicht wegnavigiert: dort läuft gerade Unterricht. */
const NICHT_VERLASSEN = /^\/(einheiten\/\d+|tafel|unterricht\/)/;

async function oeffne(pfad) {
  const ziel = adresse + pfad;
  const [aktiv] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const istApp = (t) => typeof t?.url === "string" && t.url.startsWith(adresse);
  const frei = (t) => istApp(t) && !NICHT_VERLASSEN.test(new URL(t.url).pathname);
  if (frei(aktiv)) return chrome.tabs.update(aktiv.id, { url: ziel });
  const andere = (await chrome.tabs.query({ url: `${adresse}/*` })).find(frei);
  if (andere && !istApp(aktiv)) return chrome.tabs.update(andere.id, { url: ziel, active: true });
  return chrome.tabs.create({ url: ziel });
}

// ---------- Anzeige ----------

function el(tag, klasse, inhalt) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (inhalt !== undefined) e.textContent = inhalt;
  return e;
}

function nachUnten() {
  verlauf.scrollTop = verlauf.scrollHeight;
}

function sagIch(satz) {
  verlauf.append(el("div", "blase ich", satz));
  nachUnten();
}

function knopf(label, klasse, tun) {
  const k = el("button", `knopf ${klasse}`.trim(), label);
  k.type = "button";
  k.addEventListener("click", () => tun(k));
  return k;
}

/** Was Biko antwortet: Text, Liste, Vorschläge, die Frage vor dem Löschen, Rückgängig. */
function sagBiko(a, opts = {}) {
  const blase = el("div", `blase biko${opts.fehler ? " fehler" : ""}${a.ok ? " frage" : ""}`);
  blase.append(el("p", "", a.text));

  if (a.zeilen?.length) {
    const liste = el("ul", "zeilen");
    for (const z of a.zeilen) {
      const li = el("li");
      const zeile = el(z.link ? "button" : "div", "zeile");
      if (z.link) {
        zeile.type = "button";
        zeile.addEventListener("click", () => oeffne(z.link));
      }
      zeile.append(el("span", "titel", z.titel));
      if (z.text) zeile.append(el("span", "neben", z.text));
      li.append(zeile);
      liste.append(li);
    }
    blase.append(liste);
  }

  const knoepfe = el("div", "knoepfe");
  const sperre = () => knoepfe.querySelectorAll("button").forEach((b) => (b.disabled = true));
  for (const w of a.wahl ?? [])
    knoepfe.append(
      knopf(w.label, "", () => {
        sperre();
        sagIch(w.label);
        frage({ art: "aufruf", werkzeug: w.werkzeug, args: w.args });
      }),
    );
  if (a.ok) {
    knoepfe.append(
      knopf(a.ok.knopf, "gefahr", () => {
        sperre();
        sagIch(a.ok.knopf);
        frage({ art: "ok", id: a.ok.id });
      }),
      knopf("Nein", "", () => {
        sperre();
        sagIch("Nein");
        frage({ art: "nein", id: a.ok.id });
      }),
    );
  }
  if (a.rueckgaengig)
    knoepfe.append(
      knopf("Rückgängig", "leise", () => {
        sperre();
        sagIch("Rückgängig");
        frage({ art: "ok", id: a.rueckgaengig.id });
      }),
    );
  if (a.anmelden) knoepfe.append(knopf("DreamStudy öffnen", "haupt", () => chrome.tabs.create({ url: `${adresse}/login` })), knopf("Nochmal versuchen", "", () => start()));
  if (knoepfe.childElementCount) blase.append(knoepfe);

  verlauf.append(blase);
  nachUnten();
}

function wartet(an) {
  beschaeftigt = an;
  $("senden").disabled = an;
  biko.classList.toggle("denkt", an);
  verlauf.querySelector(".wartet")?.remove();
  if (an) {
    const w = el("div", "blase biko wartet");
    w.append(el("i"), el("i"), el("i"));
    w.setAttribute("aria-label", "Biko arbeitet");
    verlauf.append(w);
    nachUnten();
  }
}

// ---------- Gespräch ----------

async function frage(body) {
  if (beschaeftigt) return;
  wartet(true);
  try {
    const a = await ruf(body);
    wartet(false);
    if (a.anmelden) return sagBiko({ text: "Du bist in DreamStudy nicht angemeldet. Melde dich an, dann mache ich weiter.", anmelden: true });
    offen = a.offen ?? null;
    sagBiko(a);
    if (a.oeffnen) await oeffne(a.oeffnen);
  } catch {
    wartet(false);
    sagBiko({ text: "Ich erreiche DreamStudy gerade nicht. Es ist nichts passiert, versuch es gleich noch einmal." }, { fehler: true });
  }
}

function sende(satz) {
  const s = satz.trim();
  if (!s || beschaeftigt) return;
  text.value = "";
  hoehe();
  sagIch(s);
  frage({ art: "sagen", text: s, offen });
}

function vorschlaege(liste) {
  const v = $("vorschlaege");
  v.replaceChildren(...liste.map((b) => knopf(b, "", () => sende(b))));
}

async function start() {
  $("stand").textContent = "verbinde …";
  try {
    const s = await ruf(null);
    if (s.anmelden) {
      $("stand").textContent = "nicht angemeldet";
      vorschlaege([]);
      return sagBiko({ text: "Hallo, ich bin Biko. Melde dich zuerst in DreamStudy an, dann kann ich für dich arbeiten.", anmelden: true });
    }
    $("stand").textContent = `${new URL(adresse).host} · ${s.name}${s.verwaltung ? " · Verwaltung" : ""}`;
    vorschlaege(s.beispiele ?? []);
    biko.classList.add("hallo");
    if (!verlauf.querySelector(".blase.ich")) {
      verlauf.replaceChildren();
      sagBiko({ text: `Hallo ${s.name.split(" ")[0]}! Sag oder schreib mir, was ich in DreamStudy tun soll.` });
    }
    text.focus();
  } catch {
    $("stand").textContent = "keine Verbindung";
    sagBiko({ text: `Ich erreiche ${adresse} nicht.`, anmelden: true }, { fehler: true });
  }
}

// ---------- Eingabe ----------

function hoehe() {
  text.style.height = "auto";
  text.style.height = `${Math.min(text.scrollHeight + 2, 120)}px`;
}
text.addEventListener("input", hoehe);
text.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    sende(text.value);
  }
});
$("eingabe").addEventListener("submit", (e) => {
  e.preventDefault();
  sende(text.value);
});

// ---------- Sprechen ----------

const Erkennung = window.SpeechRecognition || window.webkitSpeechRecognition;
let hoert = null;

async function sprich() {
  const mikro = $("mikro");
  if (hoert) return hoert.stop();
  if (!Erkennung) return sagBiko({ text: "Dieser Browser kann hier keine Sprache erkennen. Schreib mir bitte." });
  // Die Leiste selbst darf nicht nach dem Mikrofon fragen: das geht einmal über eine eigene Seite.
  const recht = await navigator.permissions.query({ name: "microphone" }).catch(() => null);
  if (recht && recht.state !== "granted") {
    chrome.tabs.create({ url: chrome.runtime.getURL("mikro.html") });
    return sagBiko({ text: "Ich brauche einmal die Erlaubnis für das Mikrofon. Ich habe dafür eine Seite geöffnet, danach tipp noch einmal auf das Mikrofon." });
  }
  hoert = new Erkennung();
  hoert.lang = "de-AT";
  hoert.interimResults = true;
  hoert.continuous = false;
  const vorher = text.value;
  let fertig = "";
  hoert.onresult = (e) => {
    const gehoert = [...e.results].map((r) => r[0].transcript).join(" ");
    if (e.results[e.results.length - 1].isFinal) fertig = gehoert;
    text.value = `${vorher} ${gehoert}`.trim();
    hoehe();
  };
  hoert.onerror = (e) => {
    if (e.error === "not-allowed") sagBiko({ text: "Das Mikrofon ist für Biko gesperrt. Erlaube es in den Einstellungen von Chrome." });
  };
  hoert.onend = () => {
    hoert = null;
    mikro.setAttribute("aria-pressed", "false");
    // Gesprochenes geht gleich los: Biko fragt nach, wenn etwas fehlt, und löscht nie ohne Tipp
    if (fertig) sende(text.value);
  };
  mikro.setAttribute("aria-pressed", "true");
  hoert.start();
}
$("mikro").addEventListener("click", sprich);

// ---------- Einstellungen ----------

$("einstellungen-knopf").addEventListener("click", () => {
  const f = $("einstellungen");
  f.hidden = !f.hidden;
  $("einstellungen-knopf").setAttribute("aria-expanded", String(!f.hidden));
});
$("einstellungen").addEventListener("submit", async (e) => {
  e.preventDefault();
  let neu;
  try {
    neu = new URL($("adresse").value.trim() || STANDARD).origin;
  } catch {
    return sagBiko({ text: "Das ist keine Adresse." }, { fehler: true });
  }
  // andere Adressen (eine Testkopie auf diesem Rechner) brauchen eine eigene Erlaubnis
  if (neu !== STANDARD) {
    const darf = await chrome.permissions.request({ origins: [`${neu}/*`] }).catch(() => false);
    if (!darf) return sagBiko({ text: "Für diese Adresse habe ich keine Erlaubnis. Ich bleibe bei der alten." }, { fehler: true });
  }
  await chrome.storage.local.set({ adresse: neu });
  adresse = neu;
  $("adresse").value = neu;
  $("einstellungen").hidden = true;
  $("einstellungen-knopf").setAttribute("aria-expanded", "false");
  offen = null;
  verlauf.replaceChildren();
  start();
});

// Nach dem Anmelden im Tab zurück in die Leiste: neu verbinden, wenn noch nichts gesagt wurde.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && !verlauf.querySelector(".blase.ich")) start();
});
window.addEventListener("focus", () => {
  if ($("stand").textContent === "nicht angemeldet") {
    verlauf.replaceChildren();
    start();
  }
});

ladeAdresse().then(start);
