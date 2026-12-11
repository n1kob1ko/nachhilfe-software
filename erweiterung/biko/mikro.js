// Einmal nach dem Mikrofon fragen: die Seitenleiste selbst kann die Frage von Chrome nicht zeigen.
const hinweis = document.getElementById("hinweis");
const knopf = document.getElementById("erlauben");

async function frage() {
  try {
    const strom = await navigator.mediaDevices.getUserMedia({ audio: true });
    strom.getTracks().forEach((t) => t.stop());
    hinweis.textContent = "Danke. Du kannst diese Seite schließen und in der Leiste auf das Mikrofon tippen.";
    knopf.hidden = true;
  } catch {
    hinweis.textContent = "Das Mikrofon ist gesperrt. Klick links neben der Adresse auf das Schloss und erlaube es dort.";
  }
}
knopf.addEventListener("click", frage);
frage();
