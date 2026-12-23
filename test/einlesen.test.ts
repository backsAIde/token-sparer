// Tests run against a throw-away home directory, never against the real Claude Code files.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const basis = realpathSync.native(mkdtempSync(join(tmpdir(), "tokenspaire-einlesen-")));
const claudeDir = join(basis, ".claude");
mkdirSync(claudeDir, { recursive: true });
process.env.TOKENSPAIRE_CLAUDE_DIR = claudeDir;
process.env.TOKENSPAIRE_CLAUDE_JSON = join(basis, ".claude.json");
process.env.TOKENSPAIRE_HOME = join(basis, ".tokenspaire");
process.env.TOKENSPAIRE_LANG = "de";

const e = await import("../src/einlesen.ts");

test("einlesen zählt CLAUDE.md mit Importen ohne Kommentare und das Gedächtnis", () => {
  const projekt = join(basis, "Projekt");
  mkdirSync(join(projekt, ".git"), { recursive: true });
  writeFileSync(join(claudeDir, "regel.md"), "- importierte Regel\n");
  writeFileSync(join(claudeDir, "CLAUDE.md"), "# Regeln\n- eins\n<!-- deutsch -->\n(siehe @regel.md).\n");
  writeFileSync(join(projekt, "CLAUDE.md"), "- Projektregel\n");
  const mem = join(claudeDir, "projects", e.projektName(projekt), "memory");
  mkdirSync(mem, { recursive: true });
  writeFileSync(join(mem, "MEMORY.md"), Array.from({ length: 205 }, (_, i) => `- [e${i}](e${i}.md) — x`).join("\n") + "\n");
  const q = e.claudeMdQuellen(projekt);
  assert.equal(q.length, 3, "persönlich, Import, Projekt");
  assert.equal(q[0].zeilen, 3);
  assert.equal(q[0].kommentarZeilen, 1);
  assert.match(q[1].art, /Import/);
  const bericht = e.einlesenBericht(projekt);
  assert.match(bericht, /5 Einträge ab Zeile 201 werden nicht eingelesen/);
  assert.equal(e.gedaechtnisOrdner(join(projekt, "unterordner")), mem, "Git-Wurzel bestimmt das Gedächtnis");
});
