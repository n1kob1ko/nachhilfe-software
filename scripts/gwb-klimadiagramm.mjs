// Klimadiagramm Berlin (gerundete Mittelwerte) mit Buchstaben A–F, für den GWB-Test Europa 4. Klasse.
import { writeFileSync } from "node:fs";
const T = [0.6, 1.4, 4.8, 9.4, 14.1, 17.4, 19.4, 18.9, 14.9, 9.9, 5.1, 1.8];
const N = [42, 33, 37, 28, 52, 56, 66, 59, 45, 37, 41, 41];
const mittel = (T.reduce((a, b) => a + b) / 12).toFixed(1).replace(".", ",");
const summe = N.reduce((a, b) => a + b);
const W = 760, H = 560;
const x0 = 150, x1 = 590, yTop = 130, yBot = 450; // Achse: -10 .. 40 °C
const tMin = -10, tMax = 40;
const yT = (t) => yBot - ((t - tMin) / (tMax - tMin)) * (yBot - yTop);
const yN = (n) => yT(n / 2); // 10 °C = 20 mm
const bw = (x1 - x0) / 12;
const xm = (i) => x0 + bw * (i + 0.5);
let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial, Helvetica, sans-serif">`;
s += `<rect width="${W}" height="${H}" fill="#ffffff"/>`;
s += `<text x="${x0}" y="58" font-size="24" font-weight="700" fill="#111">Berlin (Deutschland)</text>`;
s += `<text x="${x0}" y="88" font-size="18" fill="#333">51 m</text>`;
s += `<text x="${x1}" y="58" font-size="18" fill="#111" text-anchor="end">Ø ${mittel} °C</text>`;
s += `<text x="${x1}" y="88" font-size="18" fill="#111" text-anchor="end" id="a">${summe} mm</text>`;
// Gitter
for (let t = tMin; t <= tMax; t += 10) {
  const y = yT(t);
  s += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${t === 0 ? "#555" : "#ddd"}" stroke-width="${t === 0 ? 1.5 : 1}"/>`;
  s += `<text x="${x0 - 10}" y="${y + 6}" font-size="17" fill="#c0392b" text-anchor="end">${t}</text>`;
  if (t >= 0) s += `<text x="${x1 + 10}" y="${y + 6}" font-size="17" fill="#1f5fa8">${t * 2}</text>`;
}
s += `<text x="${x0 - 10}" y="${yTop - 18}" font-size="17" fill="#c0392b" text-anchor="end">°C</text>`;
s += `<text x="${x1 + 10}" y="${yTop - 18}" font-size="17" fill="#1f5fa8">mm</text>`;
// Säulen
N.forEach((n, i) => {
  s += `<rect x="${x0 + bw * i + 5}" y="${yN(n)}" width="${bw - 10}" height="${yN(0) - yN(n)}" fill="#5b9bd5"/>`;
});
// Temperaturkurve
s += `<polyline fill="none" stroke="#c0392b" stroke-width="4" stroke-linejoin="round" points="${T.map((t, i) => `${xm(i)},${yT(t)}`).join(" ")}"/>`;
T.forEach((t, i) => (s += `<circle cx="${xm(i)}" cy="${yT(t)}" r="4" fill="#c0392b"/>`));
// Monate
"JFMAMJJASOND".split("").forEach((m, i) => (s += `<text x="${xm(i)}" y="${yBot + 28}" font-size="17" text-anchor="middle" fill="#111">${m}</text>`));
s += `<rect x="${x0}" y="${yTop}" width="${x1 - x0}" height="${yBot - yTop}" fill="none" stroke="#555"/>`;
// Buchstaben mit Pfeil
const marke = (b, bx, by, zx, zy) => {
  s += `<line x1="${bx}" y1="${by}" x2="${zx}" y2="${zy}" stroke="#111" stroke-width="2"/>`;
  s += `<circle cx="${zx}" cy="${zy}" r="3.5" fill="#111"/>`;
  s += `<circle cx="${bx}" cy="${by}" r="19" fill="#ffd54f" stroke="#111" stroke-width="2"/>`;
  s += `<text x="${bx}" y="${by + 7}" font-size="21" font-weight="700" text-anchor="middle" fill="#111">${b}</text>`;
};
marke("A", 700, 80, x1 + 8, 82);
marke("B", 700, 210, xm(7) + 12, yT(18.9) + 4);
marke("C", 700, 340, x1 + 38, yN(40) - 6);
marke("D", 420, 530, xm(6), yBot + 34);
marke("E", 50, 300, x0 - 34, yT(10) - 6);
marke("F", 60, 470, xm(0), yN(12));
s += `</svg>`;
writeFileSync(process.argv[2], s);
console.log(mittel, summe);
