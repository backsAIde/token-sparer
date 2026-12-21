// Manual end-to-end probe over the real MCP protocol (not part of `npm test`, it starts Claude Code).
// Usage: node test/mcp-probe.ts <folder>   (uses a throw-away data directory)
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ordner = process.argv[2] ?? process.cwd();
const daten = mkdtempSync(join(tmpdir(), "token-sparer-probe-"));
const transport = new StdioClientTransport({
  command: "node", args: [join(import.meta.dirname, "..", "src", "server.ts")],
  env: { ...process.env, TOKEN_SPARER_HOME: daten } as Record<string, string>,
});
const client = new Client({ name: "probe", version: "1" });
await client.connect(transport);
const tools = await client.listTools();
console.log("Werkzeuge:", tools.tools.map((t) => t.name).join(", "));
console.log("Prompts:", (await client.listPrompts()).prompts.map((p) => p.name).join(", "));
const textOf = (r: unknown): string => ((r as { content: { text: string }[] }).content ?? []).map((c) => c.text).join("\n");
console.log(textOf(await client.callTool({ name: "vergleich", arguments: {} })));
console.log(textOf(await client.callTool({ name: "stichtag", arguments: { anlass: "Probe" } })));
console.log(textOf(await client.callTool({ name: "rueckgaengig", arguments: {} })));
console.log(textOf(await client.callTool({ name: "analyse", arguments: { ordner } }, undefined, { timeout: 300000 })));
console.log(textOf(await client.callTool({ name: "vergleich", arguments: {} })));
await client.close();
