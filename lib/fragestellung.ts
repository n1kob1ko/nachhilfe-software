/**
 * Ob eine Angabe sagt, was zu tun ist (niko, 14.12.2026: im Heft stand „Eine quadratische Pyramide hat die Grundkante a = 16 cm
 * und die Höhe h = 15 cm.“ und sonst nichts). Eine Rechnung oder ein Rechenweg von der KI ohne Frage und ohne Auftrag wird nicht
 * verwendet. Kurze Angaben („3/4 + 1/2“, „2x + 3 = 7“) sind selbst die Aufgabe und gelten immer.
 */

/** Wörter, mit denen ein Auftrag oder eine Frage beginnt (Operatoren, Fragewörter), Deutsch und Englisch. */
const AUFTRAG =
  /(^|[^\p{L}])(berechne|berechnet|berechnen|bestimme|bestimmt|bestimmen|ermittle|ermittelt|ermitteln|gib|gebt|löse|löst|lösen|vereinfache|vereinfacht|kürze|kürzt|erweitere|zeichne|zeichnet|konstruiere|begründe|erkläre|zeige|prüfe|überprüfe|entscheide|finde|schreibe|schreib|notiere|wandle|rechne|rechnet|forme|faktorisiere|multipliziere|dividiere|addiere|subtrahiere|setze|ordne|vergleiche|runde|schätze|kreuze|ergänze|stelle|beschrifte|miss|trage|markiere|verbinde|beschreibe|nenne|fülle|wähle|fasse|klammere|hebe|vervollständige|verwandle|überlege|gesucht|wie|was|welche|welcher|welches|welchen|wieviel|wieviele|wo|wann|warum|wozu|calculate|find|work|solve|simplify|write|explain|show|how|what|which|determine)(?![\p{L}])/iu;

/** Ab so vielen Wörtern ist die Angabe ein Text, der eine Frage oder einen Auftrag braucht. */
const AB_WOERTERN = 6;

export function hatFragestellung(angabe: string): boolean {
  const s = angabe.trim();
  if (!s) return false;
  if (s.includes("?")) return true;
  const woerter = s.split(/\s+/).filter((w) => /\p{L}{2,}/u.test(w)).length;
  if (woerter < AB_WOERTERN) return true;
  return AUFTRAG.test(s);
}

/**
 * niko, 30.12.2026 (William, 4. Kl. VS, „Sätze schreiben“): am Tablet stand „Ergänze die Lücken so, dass vollständige Sätze
 * entstehen. Schreibe Satzzeichen, wo sie fehlen.“ und darunter nur ein leeres Antwortfeld. Die KI hatte den Auftrag eines
 * Lückentexts geschrieben, aber keinen Satz mit Lücken dazu; die Aufgabe wurde als Freitext gesendet.
 *
 * Wahr, wenn die Angabe von Lücken spricht, aber nirgends eine Lücke steht (in der Angabe, im Lesetext, im Text mit Fehlern
 * oder in den Antwortmöglichkeiten). Lücken zählen in jeder Schreibweise: ___, __, …, ..., [ ], ( ).
 */
const SPRICHT_VON_LUECKEN = /lücke|(?<![\p{L}])(?:gaps?|blanks?)(?![\p{L}])/iu;
const LUECKE = /_{2,}|\.{3,}|…|\[\s*\]|\(\s*\)/;

export function lueckenFehlen(angabe: string, ...weitere: (string | null | undefined)[]): boolean {
  if (!SPRICHT_VON_LUECKEN.test(angabe)) return false;
  return ![angabe, ...weitere].some((s) => s && LUECKE.test(s));
}
