// The GitHub star note appears once, and only after a reliable comparison that shows a saving.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.TOKENSPAIRE_HOME = join(mkdtempSync(join(tmpdir(), "tokenspaire-stern-")), ".tokenspaire");
process.env.TOKENSPAIRE_LANG = "de";
const { sternHinweis } = await import("../src/auswertung.ts");

const werte = (aufrufe: number, kostenJeAufruf: number) => ({
  sitzungen: 1, aufrufe, helferAnteil: 0, kostenJeAufruf, kontextMittel: 0, startMedian: 0,
  zusammenfassungen: 0, brueche: 0, mehrfachAnteil: 0, langeSitzungenAnteil: 0,
});

test("Stern-Hinweis nur bei belastbarer Ersparnis und nur einmal", () => {
  assert.equal(sternHinweis(werte(900, 100), werte(499, 50)), "", "unter 500 Aufrufen kein Hinweis");
  assert.equal(sternHinweis(werte(900, 100), werte(900, 100)), "", "ohne Ersparnis kein Hinweis");
  assert.equal(sternHinweis(werte(900, 0), werte(900, 50)), "", "ohne Vorher-Wert kein Hinweis");
  const erster = sternHinweis(werte(900, 100), werte(900, 70));
  assert.match(erster, /github\.com\/backsAIde\/tokenspAIre/);
  assert.equal(sternHinweis(werte(900, 100), werte(900, 70)), "", "zweites Mal kein Hinweis");
});
