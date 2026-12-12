"use client";

import { FileDown } from "lucide-react";

/** „Als PDF speichern“: öffnet das Druckfenster; dort „Als PDF speichern“ wählen (am iPad: Teilen › Drucken › mit zwei Fingern aufziehen). */
export function DruckKnopf() {
  return (
    <button type="button" className="btn btn-secondary no-print" onClick={() => window.print()} data-testid="graphen-pdf">
      <FileDown size={16} aria-hidden /> Als PDF speichern
    </button>
  );
}
