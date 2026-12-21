// Language selection: English output when asked for, German markers still recognised.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const basis = mkdtempSync(join(tmpdir(), "token-sparer-en-"));
mkdirSync(join(basis, ".claude"), { recursive: true });
process.env.TOKEN_SPARER_CLAUDE_DIR = join(basis, ".claude");
process.env.TOKEN_SPARER_CLAUDE_JSON = join(basis, ".claude.json");
process.env.TOKEN_SPARER_HOME = join(basis, ".token-sparer");
process.env.TOKEN_SPARER_LANG = "en";

const sprache = await import("../src/sprache.ts");
const hebel = await import("../src/hebel.ts");
const daten = await import("../src/daten.ts");

test("TOKEN_SPARER_LANG=en switches all output to English", () => {
  assert.equal(sprache.SPRACHE, "en");
  assert.equal(sprache.L("Hallo", "Hello"), "Hello");
  assert.equal(sprache.zahl(58964), "58,964");
  assert.equal(sprache.prozent(20.84), "20.8 %");
  assert.match(hebel.SPARREGEL, /## Token saving \(set up by Token-Sparer\)/);
  assert.throws(() => daten.projektOrdner("relativ", []), /full folder path/);
});

test("an English or German rule block counts as already present", () => {
  const md = join(basis, ".claude", "CLAUDE.md");
  const fall = (text: string): boolean => { writeFileSync(md, text); return hebel.sparregelVorhanden(); };
  assert.equal(fall("## Token saving\n- x\n"), true);
  assert.equal(fall("- **Token-Sparen:** kurz\n"), true);
  assert.equal(fall("We talk about token saving here.\n"), false);
});
