// Language selection: English output when asked for, German markers still recognised.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const basis = mkdtempSync(join(tmpdir(), "tokenspaire-en-"));
mkdirSync(join(basis, ".claude"), { recursive: true });
process.env.TOKENSPAIRE_CLAUDE_DIR = join(basis, ".claude");
process.env.TOKENSPAIRE_CLAUDE_JSON = join(basis, ".claude.json");
process.env.TOKENSPAIRE_HOME = join(basis, ".tokenspaire");
process.env.TOKENSPAIRE_LANG = "en";

const sprache = await import("../src/sprache.ts");
const hebel = await import("../src/hebel.ts");
const daten = await import("../src/daten.ts");

test("TOKENSPAIRE_LANG=en switches all output to English", () => {
  assert.equal(sprache.SPRACHE, "en");
  assert.equal(sprache.L("Hallo", "Hello"), "Hello");
  assert.equal(sprache.zahl(58964), "58,964");
  assert.equal(sprache.prozent(20.84), "20.8 %");
  assert.match(hebel.SPARREGEL, /## Token saving \(set up by tokenspAIre\)/);
  assert.throws(() => daten.projektOrdner("relativ", []), /full folder path/);
});

test("an English or German rule block counts as already present", () => {
  const md = join(basis, ".claude", "CLAUDE.md");
  const fall = (text: string): boolean => { writeFileSync(md, text); return hebel.sparregelVorhanden(); };
  assert.equal(fall("## Token saving\n- x\n"), true);
  assert.equal(fall("- **Token-Sparen:** kurz\n"), true);
  assert.equal(fall("We talk about token saving here.\n"), false);
});

test("environment variables from before the rename still work, the new name wins", () => {
  process.env.TOKEN_SPARER_PROBE = "alt";
  assert.equal(daten.umgebung("PROBE"), "alt");
  process.env.TOKENSPAIRE_PROBE = "neu";
  assert.equal(daten.umgebung("PROBE"), "neu");
  delete process.env.TOKEN_SPARER_PROBE;
  delete process.env.TOKENSPAIRE_PROBE;
});

test("a rule block written by a version before the rename is still found", () => {
  const md = join(basis, ".claude", "CLAUDE.md");
  writeFileSync(md, "<!-- token-sparer:sparregel:start -->\n## Token-Sparen (eingerichtet von Token-Sparer)\n<!-- token-sparer:sparregel:ende -->\n");
  assert.equal(hebel.sparregelVorhanden(), true);
});
