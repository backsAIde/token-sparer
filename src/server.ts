#!/usr/bin/env node
// tokenspAIre MCP server (stdio, local only): analyse, save, undo and compare Claude Code token usage.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { analyse, sparen, vergleich, stichtagSetzen, vorgangsListe, EIGENER_NAME } from "./auswertung.ts";
import { grundlastMessen } from "./messen.ts";
import { HEBEL, zuruecknehmen, vorgaenge, bekannteOrdner, type Hebel } from "./hebel.ts";
import { projektOrdner } from "./daten.ts";
import { L, zahl, zeitpunkt } from "./sprache.ts";
import { einlesenBericht } from "./einlesen.ts";
import { AUSGABE, HINWEISE, erweitern } from "./erweiterung.ts";
import { sicher } from "./antwort.ts";

export const VERSION = "2.1.0";
const server = new McpServer(
  { name: EIGENER_NAME, version: VERSION },
  { instructions: L(
    "tokenspAIre: misst und senkt den Token-Verbrauch von Claude Code. Werkzeuge nur auf Wunsch des Nutzers aufrufen.",
    "tokenspAIre: measures and lowers Claude Code token usage. Call its tools only when the user asks.",
  ) + HINWEISE },
);


// Exact folder key from ~/.claude.json; refuses relative, root and unknown (untrusted) folders.
function pruefeOrdner(ordner: string | undefined): string {
  return projektOrdner(ordner ?? process.env.CLAUDE_PROJECT_DIR ?? process.cwd(), bekannteOrdner());
}


const ordnerFeld = z.string().optional().describe(L("Projektordner, Standard: aktueller Ordner", "Project folder, default: current folder"));

server.registerTool("analyse", {
  description: L(
    "Grundlast messen (kurzer Claude-Lauf), ungenutzte Konnektoren finden, Sparvorschläge zeigen. Ändert keine Einstellungen.",
    "Measure the baseline (short Claude run), find unused connectors, show proposals. Changes no settings.",
  ),
  inputSchema: { ordner: ordnerFeld },
  annotations: { readOnlyHint: false, destructiveHint: false },
}, ({ ordner }) => sicher(() => analyse(pruefeOrdner(ordner))));

server.registerTool("sparen", {
  description: L(
    "Sparvorschläge umsetzen, mit Bestandsaufnahme und Sicherung vorher, Messung danach.",
    "Apply the proposals, with inventory and backup first and a measurement after.",
  ),
  inputSchema: { ordner: ordnerFeld, hebel: z.array(z.enum(HEBEL)).optional().describe(L("Nur diese Hebel; leer = alle Vorschläge", "Only these levers; empty = all proposals")) },
  annotations: { destructiveHint: true, idempotentHint: true },
}, ({ ordner, hebel }) => sicher(() => sparen(pruefeOrdner(ordner), hebel as Hebel[] | undefined)));

server.registerTool("rueckgaengig", {
  description: L(
    "Spar-Vorgang zurücknehmen (alles oder einzelne Hebel). Ohne Angabe: Liste der Vorgänge.",
    "Undo a savings run (all or single levers). Without arguments: list of runs.",
  ),
  inputSchema: { vorgang: z.string().max(80).optional().describe(L("Vorgangs-ID oder 'letzter'", "Run id or 'letzter' (latest)")), hebel: z.array(z.enum(HEBEL)).optional() },
  annotations: { destructiveHint: true },
}, ({ vorgang, hebel }) => sicher(async () => {
  if (!vorgang) return L("Vorgänge:\n", "Runs:\n") + vorgangsListe();
  const id = vorgang === "letzter" || vorgang === "latest" ? vorgaenge().at(-1)?.id : vorgang;
  if (!id) return L("Noch keine Spar-Vorgänge.", "No savings runs yet.");
  const r = await zuruecknehmen(id, hebel as Hebel[] | undefined);
  return L(`# Zurückgenommen (${id})\n\n`, `# Undone (${id})\n\n`)
    + r.ergebnisse.map((e) => `- **${e.hebel}:** ${e.ergebnis}`).join("\n")
    + (r.pruefung.length ? L("\n\nPrüfung:\n", "\n\nCheck:\n") + r.pruefung.map((p) => "- " + p).join("\n") : "")
    + L("\n\nWirkt ab der nächsten Sitzung.", "\n\nTakes effect from the next session.");
}));

server.registerTool("vergleich", {
  description: L(
    "Verbrauch vor und nach dem Vergleichspunkt gegenüberstellen und als Bericht speichern.",
    "Compare usage before and after the comparison point and save it as a report.",
  ),
  inputSchema: { tage: z.number().int().min(1).max(90).optional().describe(L("Tage vor dem Vergleichspunkt, Standard 14", "Days before the comparison point, default 14")) },
  annotations: { readOnlyHint: true },
}, ({ tage }) => sicher(() => vergleich(tage)));

server.registerTool("stichtag", {
  description: L("Vergleichspunkt auf jetzt setzen (z. B. nach eigener Umstellung).", "Set the comparison point to now (e.g. after your own changes)."),
  inputSchema: { anlass: z.string().max(120).optional() },
}, ({ anlass }) => sicher(() => {
  const s = stichtagSetzen(anlass ?? L("von Hand gesetzt", "set by hand"));
  return L("Vergleichspunkt gesetzt: ", "Comparison point set: ") + `${zeitpunkt(new Date(s.zeit))} (${s.anlass}).`;
}));

server.registerTool("grundlast", {
  description: L("Grundlast exakt messen (kurzer Claude-Lauf) und im Verlauf speichern.", "Measure the baseline exactly (short Claude run) and keep it in the history."),
  inputSchema: { ordner: ordnerFeld },
  annotations: { readOnlyHint: false, destructiveHint: false },
}, ({ ordner }) => sicher(async () => {
  const m = await grundlastMessen(pruefeOrdner(ordner), L("von Hand", "by hand"));
  return m.fehler ? L("Messung fehlgeschlagen: ", "Measurement failed: ") + m.fehler : L(`Grundlast: ${zahl(m.grundlast)} Tokens je Schritt.`, `Baseline: ${zahl(m.grundlast)} tokens per step.`);
}));

server.registerTool("einlesen", {
  description: L(
    "Zeigt, was Claude bei jedem Sitzungsstart einliest: CLAUDE.md-Dateien mit Importen und den geladenen Teil des Gedächtnisses (MEMORY.md, Grenze 200 Zeilen oder 25 KB). Nur lesen, kein Claude-Lauf. Gibt außerdem die Version aus.",
    "Shows what Claude reads at every session start: CLAUDE.md files with imports and the loaded part of the memory (MEMORY.md, limit 200 lines or 25 KB). Read only, no Claude run. Also prints the version.",
  ),
  inputSchema: { ordner: ordnerFeld },
  annotations: { readOnlyHint: true },
}, ({ ordner }) => sicher(() => einlesenBericht(pruefeOrdner(ordner)) + `\ntokenspAIre ${VERSION}${AUSGABE}\n`));

erweitern(server);

const prompt = (name: string, beschreibung: string, auftrag: string) =>
  server.registerPrompt(name, { description: beschreibung }, () => ({
    messages: [{ role: "user" as const, content: { type: "text" as const, text: auftrag } }],
  }));
prompt("analyse", L("Token-Verbrauch analysieren", "Analyse token usage"),
  L("Rufe das Werkzeug analyse von tokenspAIre für den aktuellen Ordner auf und gib das Ergebnis kurz auf Deutsch wieder.", "Call the tokenspAIre tool analyse for the current folder and summarise the result briefly."));
prompt("sparen", L("Sparvorschläge umsetzen", "Apply proposals"),
  L("Rufe das Werkzeug analyse von tokenspAIre auf, zeig mir die Vorschläge und setze sie nach meiner Bestätigung mit dem Werkzeug sparen um.", "Call the tokenspAIre tool analyse, show me the proposals and apply them with the tool sparen after I confirm."));
prompt("vergleich", L("Vorher/nachher vergleichen", "Compare before/after"),
  L("Rufe das Werkzeug vergleich von tokenspAIre auf und fasse das Ergebnis kurz auf Deutsch zusammen.", "Call the tokenspAIre tool vergleich and summarise the result briefly."));
prompt("rueckgaengig", L("Sparen zurücknehmen", "Undo savings"),
  L("Rufe das Werkzeug rueckgaengig von tokenspAIre ohne Angaben auf, zeig mir die Vorgänge und nimm den gewählten nach meiner Bestätigung zurück.", "Call the tokenspAIre tool rueckgaengig without arguments, show me the runs and undo the chosen one after I confirm."));

await server.connect(new StdioServerTransport());
