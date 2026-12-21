// Transcript reading: dedup across copied files, session periods, tool prefix mapping.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { leseProtokolle, kennzahlen, imZeitraum, werkzeugPraefix, aufrufeVonServer, kosten } from "../src/protokolle.ts";

function zeile(id: string, zeit: string, ctx: number, werkzeug?: string): string {
  const content = werkzeug ? [{ type: "tool_use", name: werkzeug, id: "tu-" + id }] : [{ type: "text", text: "geheim" }];
  return JSON.stringify({ requestId: "r-" + id, timestamp: zeit, message: { id, content, usage: { input_tokens: 0, cache_read_input_tokens: ctx, cache_creation_input_tokens: 0, output_tokens: 10 } } });
}

test("kopierter Verlauf einer fortgesetzten Sitzung wird nur einmal gezählt", () => {
  const w = mkdtempSync(join(tmpdir(), "ts-prot-"));
  mkdirSync(join(w, "p"));
  const alt = join(w, "p", "a.jsonl");
  const neu = join(w, "p", "b.jsonl");
  writeFileSync(alt, [zeile("m1", "2026-12-20T10:00:00Z", 100000), zeile("m2", "2026-12-20T10:01:00Z", 110000, "mcp__claude_ai_Notion__suchen")].join("\n"));
  writeFileSync(neu, [zeile("m1", "2026-12-20T10:00:00Z", 100000), zeile("m2", "2026-12-20T10:01:00Z", 110000, "mcp__claude_ai_Notion__suchen"), zeile("m3", "2026-12-22T09:00:00Z", 60000, "Read")].join("\n"));
  utimesSync(alt, new Date("2026-12-20"), new Date("2026-12-20"));
  utimesSync(neu, new Date("2026-12-22"), new Date("2026-12-22"));
  const p = leseProtokolle(0, w);
  const aufrufe = p.sitzungen.reduce((s, x) => s + x.aufrufe.length, 0);
  assert.equal(aufrufe, 3);
  assert.equal(aufrufeVonServer(p, "claude.ai Notion"), 1);
  const stich = Date.parse("2026-12-21T00:00:00Z");
  assert.equal(kennzahlen(imZeitraum(p, 0, stich)).aufrufe, 2);
  assert.equal(kennzahlen(imZeitraum(p, stich, Date.parse("2027-01-01"))).aufrufe, 1, "fortgesetzte Sitzung zählt nach ihrem ersten eigenen Aufruf");
});

test("Werkzeugpräfix und Kosten", () => {
  assert.equal(werkzeugPraefix("claude.ai Google Drive"), "mcp__claude_ai_Google_Drive__");
  assert.equal(kosten({ input_tokens: 10, cache_read_input_tokens: 1000, cache_creation_input_tokens: 100, output_tokens: 2, cache_creation: { ephemeral_1h_input_tokens: 100 } }), 10 + 100 + 200 + 10);
});
