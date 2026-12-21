// Savings levers with inventory and undo.
// Before any change: inventory (checksums, backup copies). Every change is logged before it is
// written; undo reverts exactly the logged values and leaves later changes by the user alone.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  CLAUDE_JSON, CLAUDE_MD, CLAUDE_DIR, SETTINGS, DATA_DIR, datei, leseJson, schreibeAtomar,
  schreibeJsonWieVorher, pruefsumme, jetztLokal, sichererSchluessel, mitSperre,
} from "./daten.ts";
import { L, SPRACHE } from "./sprache.ts";

export const HEBEL = ["konnektoren", "skill_budget", "zusammenfassen", "sparregel"] as const;
export type Hebel = (typeof HEBEL)[number];

export const ZIEL_SKILL_BUDGET = 0.0025;
export const ZIEL_ZUSAMMENFASSEN = 250000;
const SICHERUNGEN_BEHALTEN = 10;
// Markers keep their pre-2.0.0 text, so rules set up by earlier versions are still found and removed.
const MARKE_START = "<!-- token-sparer:sparregel:start -->";
const MARKE_ENDE = "<!-- token-sparer:sparregel:ende -->";
const SPARREGEL_DE = [
  "## Token-Sparen (eingerichtet von TokenspAIre)",
  "",
  "- Wechselt das Thema grundlegend, sag: „Neues Thema, eine neue Sitzung mit Übergabe lohnt sich“ und schreib auf Wunsch die Übergabe.",
  "- Unabhängige Werkzeugaufrufe immer in einem Schritt bündeln.",
  "- Lange Ausgaben (Protokolle, Listen, Suchergebnisse) gezielt filtern statt ganz einlesen.",
  "- Bilder nur als Ausschnitt oder verkleinert einlesen.",
];
const SPARREGEL_EN = [
  "## Token saving (set up by TokenspAIre)",
  "",
  "- When the topic changes fundamentally, say: \"New topic, a new session with a handoff is worth it\" and write the handoff on request.",
  "- Always bundle independent tool calls into one step.",
  "- Filter long output (logs, lists, search results) instead of reading all of it.",
  "- Read images only as a crop or scaled down.",
];
export const SPARREGEL = [MARKE_START, ...(SPRACHE === "de" ? SPARREGEL_DE : SPARREGEL_EN), MARKE_ENDE].join("\n");

export interface Aenderung {
  hebel: Hebel; datei: string; schluessel: string;
  vorher?: unknown; nachher?: unknown; hinzugefuegt?: string[]; ordner?: string;
}
export interface Vorgang {
  id: string; datum: string; ordner: string; sicherung: string;
  pruefsummenVorher: Record<string, string>;
  aenderungen: Aenderung[]; grundlastVorher?: number; grundlastNachher?: number;
  zurueckgenommen?: { datum: string; hebel: Hebel[] }[];
}

type Einstellungen = Record<string, unknown>;
type Projekt = { disabledMcpServers?: string[] } & Record<string, unknown>;
type ClaudeJson = { projects?: Record<string, Projekt> } & Record<string, unknown>;

const BETROFFEN = [SETTINGS, CLAUDE_JSON, CLAUDE_MD];

// Own-property access only, so keys like "__proto__" can never reach Object.prototype.
function projekt(j: ClaudeJson, key: string): Projekt | undefined {
  return j.projects && Object.hasOwn(j.projects, key) ? j.projects[key] : undefined;
}

export function bekannteOrdner(): string[] {
  return Object.keys(leseJson<ClaudeJson>(CLAUDE_JSON, {}).projects ?? {});
}

export function vorgaenge(): Vorgang[] {
  return leseJson<Vorgang[]>(datei("protokoll.json"), []);
}
// Insert or replace one Vorgang (called after every single change, so nothing is ever unlogged).
// Read-modify-write under a lock, so parallel runs cannot drop each other's entries.
export function vorgangSpeichern(v: Vorgang): void {
  mitSperre("protokoll", () => {
    const alle = vorgaenge().filter((x) => x.id !== v.id);
    alle.push(v);
    schreibeAtomar(datei("protokoll.json"), JSON.stringify(alle, null, 2));
  });
}

// Read just the parts of CLAUDE.md that matter: our own block, or a heading/bold label "Token-Sparen".
export function sparregelVorhanden(): boolean {
  if (!existsSync(CLAUDE_MD)) return false;
  const t = readFileSync(CLAUDE_MD, "utf8");
  return t.includes(MARKE_START) || t.split("\n").some(istSparregelZeile);
}

// "## Token-Sparen" heading or "- **Token-Sparen" list label (plain string checks, no regex).
function istSparregelZeile(zeile: string): boolean {
  let z = zeile.trimStart().toLowerCase();
  if (z.startsWith("#")) {
    while (z.startsWith("#")) z = z.slice(1);
  } else if (z.startsWith("-") || z.startsWith("*")) {
    z = z.slice(1).trimStart();
    if (!z.startsWith("**")) return false;
    z = z.slice(2);
  } else return false;
  z = z.trimStart();
  return z.startsWith("token-sparen") || z.startsWith("token saving");
}

const alphabetisch = (a: string, b: string): number => a.localeCompare(b);

// Inventory: checksums and backup copies of every file that may change, plus a list of
// skills, MCP servers and plugins. Throws (nothing changed yet) if the inventory is incomplete.
export function bestandsaufnahme(id: string): { ordner: string; pruefsummen: Record<string, string> } {
  const wurzel = join(DATA_DIR, "sicherungen");
  const ziel = join(wurzel, id);
  mkdirSync(ziel, { recursive: true, mode: 0o700 });
  const pruefsummen: Record<string, string> = {};
  for (const f of BETROFFEN) {
    pruefsummen[f] = pruefsumme(f);
    if (!existsSync(f)) continue;
    const kopie = join(ziel, f.replace(/[:\\/]+/g, "_"));
    copyFileSync(f, kopie);
    if (pruefsumme(kopie) !== pruefsummen[f]) throw new Error(L("Bestandsaufnahme unvollständig: Sicherung von " + f + " stimmt nicht. Nichts geändert.", "Inventory incomplete: the backup of " + f + " does not match. Nothing changed."));
  }
  const skillsDir = join(CLAUDE_DIR, "skills");
  const einst = leseJson<Einstellungen>(SETTINGS, {});
  const cj = leseJson<ClaudeJson>(CLAUDE_JSON, {});
  const bestand = {
    datum: jetztLokal(),
    pruefsummen,
    skills: existsSync(skillsDir) ? readdirSync(skillsDir).sort(alphabetisch) : [],
    mcpServer: Object.keys((cj.mcpServers as Record<string, unknown> | undefined) ?? {}).sort(alphabetisch),
    abgeschalteteServerJeOrdner: Object.fromEntries(Object.entries(cj.projects ?? {}).map(([k, v]) => [k, v.disabledMcpServers ?? []])),
    plugins: einst.enabledPlugins ?? {},
  };
  schreibeAtomar(join(ziel, "bestand.json"), JSON.stringify(bestand, null, 2));
  // Backups contain secrets from the config files: keep only the newest ones.
  // Backup ids are ISO timestamps: plain code-unit order is chronological.
  const alle = readdirSync(wurzel).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const alt of alle.slice(0, Math.max(0, alle.length - SICHERUNGEN_BEHALTEN))) rmSync(join(wurzel, alt), { recursive: true, force: true });
  return { ordner: ziel, pruefsummen };
}

// ~/.claude.json is rewritten by Claude Code itself. We only write if the file is still exactly
// what we read (otherwise re-read and apply again, so Claude Code's own changes are never lost),
// then re-check that our change survived.
async function claudeJsonAendern(aendern: (j: ClaudeJson) => void, pruefen: (j: ClaudeJson) => boolean): Promise<void> {
  for (let versuch = 0; versuch < 8; versuch++) {
    const stand = pruefsumme(CLAUDE_JSON);
    const j = leseJson<ClaudeJson>(CLAUDE_JSON, {});
    if (pruefsumme(CLAUDE_JSON) !== stand) continue;
    aendern(j);
    if (!schreibeJsonWieVorher(CLAUDE_JSON, j, stand)) { await new Promise((r) => setTimeout(r, 300)); continue; }
    await new Promise((r) => setTimeout(r, 1500));
    if (pruefen(leseJson<ClaudeJson>(CLAUDE_JSON, {}))) return;
  }
  throw new Error(L("~/.claude.json wurde während der Änderung von Claude Code überschrieben. Bitte erneut versuchen; mit rueckgaengig lässt sich der Versuch zurücknehmen.", "Claude Code overwrote ~/.claude.json during the change. Please try again; rueckgaengig (undo) reverts the attempt."));
}

function setzeEinstellung(schluessel: string, wert: unknown): void {
  const j = leseJson<Einstellungen>(SETTINGS, {});
  if (wert === undefined) delete j[schluessel]; else j[schluessel] = wert;
  schreibeJsonWieVorher(SETTINGS, j);
}

// Applies the levers. `protokolliere` is called BEFORE each write, so a failure part-way never
// leaves an unlogged change behind.
export async function anwenden(hebel: Hebel[], key: string, konnektoren: string[], protokolliere: (a: Aenderung) => void): Promise<Aenderung[]> {
  if (!sichererSchluessel(key)) throw new Error(L("Ungültiger Ordner.", "Invalid folder."));
  const liste: Aenderung[] = [];
  const merke = (a: Aenderung): void => { liste.push(a); protokolliere(a); };
  for (const h of hebel) {
    if (h === "konnektoren") {
      const vorhanden = projekt(leseJson<ClaudeJson>(CLAUDE_JSON, {}), key)?.disabledMcpServers ?? [];
      const neu = konnektoren.filter((k) => !vorhanden.includes(k));
      if (!neu.length) continue;
      merke({ hebel: h, datei: CLAUDE_JSON, schluessel: "disabledMcpServers", ordner: key, hinzugefuegt: neu });
      await claudeJsonAendern(
        (j) => {
          const projekte = (j.projects = j.projects ?? {});
          const p = projekt(j, key) ?? (projekte[key] = {});
          p.disabledMcpServers = [...new Set([...(p.disabledMcpServers ?? []), ...neu])];
        },
        (j) => neu.every((k) => projekt(j, key)?.disabledMcpServers?.includes(k)),
      );
    } else if (h === "skill_budget" || h === "zusammenfassen") {
      const schluessel = h === "skill_budget" ? "skillListingBudgetFraction" : "autoCompactWindow";
      const ziel = h === "skill_budget" ? ZIEL_SKILL_BUDGET : ZIEL_ZUSAMMENFASSEN;
      const vorher = leseJson<Einstellungen>(SETTINGS, {})[schluessel];
      // Never loosen a value the user already set stricter.
      if (typeof vorher === "number" && vorher <= ziel) continue;
      merke({ hebel: h, datei: SETTINGS, schluessel, vorher, nachher: ziel });
      setzeEinstellung(schluessel, ziel);
    } else if (h === "sparregel") {
      if (sparregelVorhanden()) continue;
      const alt = existsSync(CLAUDE_MD) ? readFileSync(CLAUDE_MD, "utf8") : "";
      const nl = alt.includes("\r\n") ? "\r\n" : "\n";
      const trenner = alt === "" ? "" : alt.endsWith(nl) ? nl : nl + nl;
      const eingefuegt = trenner + SPARREGEL.replace(/\n/g, nl) + nl;
      merke({ hebel: h, datei: CLAUDE_MD, schluessel: "Block Token-Sparen", nachher: eingefuegt });
      schreibeAtomar(CLAUDE_MD, alt + eingefuegt);
    }
  }
  return liste;
}

export interface Ruecknahme { hebel: Hebel; ergebnis: string; erledigt: boolean; }

// Reverts the logged changes of one Vorgang (optionally only some levers).
export async function zuruecknehmen(id: string, nur?: Hebel[]): Promise<{ ergebnisse: Ruecknahme[]; pruefung: string[] }> {
  const v = vorgaenge().find((x) => x.id === id);
  if (!v) throw new Error(L("Vorgang " + id + " nicht gefunden.", "Run " + id + " not found."));
  const schonZurueck = new Set((v.zurueckgenommen ?? []).flatMap((z) => z.hebel));
  const ergebnisse: Ruecknahme[] = [];
  for (const a of v.aenderungen) {
    if (nur && !nur.includes(a.hebel)) continue;
    if (schonZurueck.has(a.hebel)) { ergebnisse.push({ hebel: a.hebel, ergebnis: L("war schon zurückgenommen", "already reverted"), erledigt: false }); continue; }
    if (a.hebel === "konnektoren") {
      const key = a.ordner ?? "";
      const weg = a.hinzugefuegt ?? [];
      if (!sichererSchluessel(key)) continue;
      await claudeJsonAendern(
        (j) => { const p = projekt(j, key); if (p?.disabledMcpServers) p.disabledMcpServers = p.disabledMcpServers.filter((k) => !weg.includes(k)); },
        (j) => !weg.some((k) => projekt(j, key)?.disabledMcpServers?.includes(k)),
      );
      ergebnisse.push({ hebel: a.hebel, ergebnis: L("wieder eingeschaltet: ", "switched on again: ") + weg.join(", "), erledigt: true });
    } else if (a.hebel === "skill_budget" || a.hebel === "zusammenfassen") {
      const jetzt = leseJson<Einstellungen>(SETTINGS, {})[a.schluessel];
      if (jetzt !== a.nachher) {
        const erledigt = jetzt === a.vorher;
        ergebnisse.push({ hebel: a.hebel, ergebnis: erledigt
          ? L(`${a.schluessel} steht schon auf dem alten Wert`, `${a.schluessel} already has the old value`)
          : L(`nicht angefasst: ${a.schluessel} wurde inzwischen auf ${String(jetzt)} geändert`, `left alone: ${a.schluessel} has since been changed to ${String(jetzt)}`), erledigt });
        continue;
      }
      setzeEinstellung(a.schluessel, a.vorher);
      ergebnisse.push({ hebel: a.hebel, ergebnis: L(`${a.schluessel} zurück auf `, `${a.schluessel} back to `) + (a.vorher === undefined ? L("Standard (nicht gesetzt)", "default (not set)") : String(a.vorher)), erledigt: true });
    } else if (a.hebel === "sparregel") {
      const text = existsSync(CLAUDE_MD) ? readFileSync(CLAUDE_MD, "utf8") : "";
      const eingefuegt = typeof a.nachher === "string" ? a.nachher : "";
      if (eingefuegt && text.includes(eingefuegt)) {
        schreibeAtomar(CLAUDE_MD, text.replace(eingefuegt, ""));
      } else {
        // The block was edited by hand: remove only the marked block itself.
        const start = text.indexOf(MARKE_START);
        const ende = text.indexOf(MARKE_ENDE);
        if (start < 0 || ende < start) { ergebnisse.push({ hebel: a.hebel, ergebnis: L("Block nicht mehr vorhanden", "block no longer present"), erledigt: true }); continue; }
        schreibeAtomar(CLAUDE_MD, text.slice(0, start) + text.slice(ende + MARKE_ENDE.length));
      }
      ergebnisse.push({ hebel: a.hebel, ergebnis: L("Block aus der CLAUDE.md entfernt", "block removed from CLAUDE.md"), erledigt: true });
    }
  }
  const erledigt = ergebnisse.filter((e) => e.erledigt).map((e) => e.hebel);
  if (erledigt.length) {
    v.zurueckgenommen = [...(v.zurueckgenommen ?? []), { datum: jetztLokal(), hebel: erledigt }];
    vorgangSpeichern(v);
  }
  // Proof: files that nobody else touched must match the inventory checksums again.
  const pruefung: string[] = [];
  const allesZurueck = v.aenderungen.every((a) => erledigt.includes(a.hebel) || schonZurueck.has(a.hebel));
  if (allesZurueck) {
    for (const f of [SETTINGS, CLAUDE_MD]) {
      if (!v.aenderungen.some((a) => a.datei === f)) continue;
      const gleich = pruefsumme(f) === v.pruefsummenVorher[f];
      pruefung.push(`${f}: ${gleich
        ? L("Prüfsumme gleich wie vor dem Sparen", "checksum same as before saving")
        : L("Werte zurückgesetzt; die Datei ist nicht byte-gleich (zwischendurch anders geändert oder anders eingerückt)", "values reverted; the file is not byte-identical (changed otherwise in between or indented differently)")}`);
    }
    if (v.aenderungen.some((a) => a.datei === CLAUDE_JSON)) pruefung.push(CLAUDE_JSON + L(": Einträge entfernt (Claude Code schreibt diese Datei laufend selbst, daher kein Prüfsummenvergleich)", ": entries removed (Claude Code writes this file itself all the time, so no checksum comparison)"));
  }
  return { ergebnisse, pruefung };
}
