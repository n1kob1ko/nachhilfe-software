/**
 * Alle eigenen Tests der App (lib/eigene-tests.ts). Nur am Server: die Dateien enthalten die Lösungen. Ein neuer Test ist
 * eine Datei in lib/eigene-tests/ und eine Zeile hier.
 */
import type { EigenerTest } from "./eigene-tests";
import { CHEMIE_PROBETEST_5 } from "./eigene-tests/chemie-probetest-5";
import { EUROPE_GEOGRAPHY } from "./eigene-tests/europe-geography";
import { GWB_EUROPA_4 } from "./eigene-tests/gwb-europa-4";
import { PHYSIK_SA_7 } from "./eigene-tests/physik-sa-7";
import { PUP_SOZIALPSYCHOLOGIE_7 } from "./eigene-tests/pup-sozialpsychologie-7";

export const EIGENE_TESTS: EigenerTest[] = [EUROPE_GEOGRAPHY, CHEMIE_PROBETEST_5, GWB_EUROPA_4, PHYSIK_SA_7, PUP_SOZIALPSYCHOLOGIE_7];

export const eigenerTest = (key: string): EigenerTest | null => EIGENE_TESTS.find((t) => t.key === key) ?? null;
