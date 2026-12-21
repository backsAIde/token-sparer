#!/usr/bin/env node
// Token-Sparer MCP server (stdio, local only): analyse, save, undo and compare Claude Code token usage.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { analyse, sparen, vergleich, stichtagSetzen, vorgangsListe, EIGENER_NAME } from "./auswertung.ts";
import { grundlastMessen } from "./messen.ts";
import { HEBEL, zuruecknehmen, vorgaenge, bekannteOrdner, type Hebel } from "./hebel.ts";
import { projektOrdner } from "./daten.ts";

const VERSION = "1.0.0";
const server = new McpServer(
  { name: EIGENER_NAME, version: VERSION },
  { instructions: "Token-Sparer: misst und senkt den Token-Verbrauch von Claude Code. Werkzeuge nur auf Wunsch des Nutzers aufrufen." },
);

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fehler = (t: string) => ({ content: [{ type: "text" as const, text: t }], isError: true });

// Exact folder key from ~/.claude.json; refuses relative, root and unknown (untrusted) folders.
function pruefeOrdner(ordner: string | undefined): string {
  return projektOrdner(ordner ?? process.cwd(), bekannteOrdner());
}

async function sicher(f: () => Promise<string> | string) {
  try { return text(await f()); } catch (e) { return fehler(e instanceof Error ? e.message : String(e)); }
}

const ordnerFeld = z.string().optional().describe("Projektordner, Standard: aktueller Ordner");

server.registerTool("analyse", {
  description: "Grundlast messen (kurzer Claude-Lauf), ungenutzte Konnektoren finden, Sparvorschläge zeigen. Ändert keine Einstellungen.",
  inputSchema: { ordner: ordnerFeld },
  annotations: { readOnlyHint: false, destructiveHint: false },
},({ ordner }) => sicher(() => analyse(pruefeOrdner(ordner))));

server.registerTool("sparen", {
  description: "Sparvorschläge umsetzen, mit Bestandsaufnahme und Sicherung vorher, Messung danach.",
  inputSchema: { ordner: ordnerFeld, hebel: z.array(z.enum(HEBEL)).optional().describe("Nur diese Hebel; leer = alle Vorschläge") },
  annotations: { destructiveHint: true, idempotentHint: true },
}, ({ ordner, hebel }) => sicher(() => sparen(pruefeOrdner(ordner), hebel as Hebel[] | undefined)));

server.registerTool("rueckgaengig", {
  description: "Spar-Vorgang zurücknehmen (alles oder einzelne Hebel). Ohne Angabe: Liste der Vorgänge.",
  inputSchema: { vorgang: z.string().max(80).optional().describe("Vorgangs-ID oder 'letzter'"), hebel: z.array(z.enum(HEBEL)).optional() },
  annotations: { destructiveHint: true },
},({ vorgang, hebel }) => sicher(async () => {
  if (!vorgang) return "Vorgänge:\n" + vorgangsListe();
  const id = vorgang === "letzter" ? vorgaenge().at(-1)?.id : vorgang;
  if (!id) return "Noch keine Spar-Vorgänge.";
  const r = await zuruecknehmen(id, hebel as Hebel[] | undefined);
  return `# Zurückgenommen (${id})\n\n` + r.ergebnisse.map((e) => `- **${e.hebel}:** ${e.ergebnis}`).join("\n") + (r.pruefung.length ? "\n\nPrüfung:\n" + r.pruefung.map((p) => "- " + p).join("\n") : "") + "\n\nWirkt ab der nächsten Sitzung.";
}));

server.registerTool("vergleich", {
  description: "Verbrauch vor und nach dem Vergleichspunkt gegenüberstellen und als Bericht speichern.",
  inputSchema: { tage: z.number().int().min(1).max(90).optional().describe("Tage vor dem Vergleichspunkt, Standard 14") },
  annotations: { readOnlyHint: true },
}, ({ tage }) => sicher(() => vergleich(tage)));

server.registerTool("stichtag", {
  description: "Vergleichspunkt auf jetzt setzen (z. B. nach eigener Umstellung).",
  inputSchema: { anlass: z.string().max(120).optional() },
}, ({ anlass }) => sicher(() => {
  const s = stichtagSetzen(anlass ?? "von Hand gesetzt");
  return `Vergleichspunkt gesetzt: ${new Date(s.zeit).toLocaleString("de-DE").slice(0, -3)} (${s.anlass}).`;
}));

server.registerTool("grundlast", {
  description: "Grundlast exakt messen (kurzer Claude-Lauf) und im Verlauf speichern.",
  inputSchema: { ordner: ordnerFeld },
  annotations: { readOnlyHint: false, destructiveHint: false },
}, ({ ordner }) => sicher(async () => {
  const m = await grundlastMessen(pruefeOrdner(ordner), "von Hand");
  return m.fehler ? "Messung fehlgeschlagen: " + m.fehler : `Grundlast: ${m.grundlast.toLocaleString("de-DE")} Tokens je Schritt.`;
}));

const prompt = (name: string, beschreibung: string, auftrag: string) =>
  server.registerPrompt(name, { description: beschreibung }, () => ({
    messages: [{ role: "user" as const, content: { type: "text" as const, text: auftrag } }],
  }));
prompt("analyse", "Token-Verbrauch analysieren", "Rufe das Werkzeug analyse des Token-Sparers für den aktuellen Ordner auf und gib das Ergebnis kurz auf Deutsch wieder.");
prompt("sparen", "Sparvorschläge umsetzen", "Rufe das Werkzeug analyse des Token-Sparers auf, zeig mir die Vorschläge und setze sie nach meiner Bestätigung mit dem Werkzeug sparen um.");
prompt("vergleich", "Vorher/nachher vergleichen", "Rufe das Werkzeug vergleich des Token-Sparers auf und fasse das Ergebnis kurz auf Deutsch zusammen.");
prompt("rueckgaengig", "Sparen zurücknehmen", "Rufe das Werkzeug rueckgaengig des Token-Sparers ohne Angaben auf, zeig mir die Vorgänge und nimm den gewählten nach meiner Bestätigung zurück.");

await server.connect(new StdioServerTransport());
