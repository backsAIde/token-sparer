// Tests run against a throw-away home directory, never against the real Claude Code files.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const basis = mkdtempSync(join(tmpdir(), "token-sparer-test-"));
const claudeDir = join(basis, ".claude");
mkdirSync(join(claudeDir, "skills", "beispiel"), { recursive: true });
process.env.TOKEN_SPARER_CLAUDE_DIR = claudeDir;
process.env.TOKEN_SPARER_CLAUDE_JSON = join(basis, ".claude.json");
process.env.TOKEN_SPARER_HOME = join(basis, ".token-sparer");
process.env.TOKEN_SPARER_LANG = "de";

const settings = join(claudeDir, "settings.json");
const claudeMd = join(claudeDir, "CLAUDE.md");
const claudeJson = join(basis, ".claude.json");
const projektDir = join(basis, "Projekt");
mkdirSync(projektDir);
// Claude Code stores the long, real path (temp folders can come back as 8.3 short names).
const ORDNER = realpathSync.native(projektDir).replace(/\\/g, "/");

function ausgangslage(): void {
  writeFileSync(settings, '{\r\n  "theme": "dark",\r\n  "autoCompactWindow": 500000\r\n}\r\n');
  writeFileSync(claudeMd, "# Meine Regeln\r\n\r\n- Antworte kurz.\r\n");
  writeFileSync(claudeJson, JSON.stringify({ projects: { [ORDNER]: { disabledMcpServers: ["alt"] } }, numStartups: 3 }, null, 2));
}

const hebel = await import("../src/hebel.ts");
const daten = await import("../src/daten.ts");

function vorgang(id: string, b: { ordner: string; pruefsummen: Record<string, string> }) {
  return { id, datum: "x", ordner: ORDNER, sicherung: b.ordner, pruefsummenVorher: b.pruefsummen, aenderungen: [] as import("../src/hebel.ts").Aenderung[] };
}
async function anwendenMitProtokoll(id: string, h: import("../src/hebel.ts").Hebel[], konnektoren: string[] = []) {
  const b = hebel.bestandsaufnahme(id);
  const v = vorgang(id, b);
  const aend = await hebel.anwenden(h, ORDNER, konnektoren, (a) => { v.aenderungen.push(a); hebel.vorgangSpeichern(v); });
  return { b, v, aend };
}

test("sparen und vollständig zurücknehmen stellt die Dateien exakt wieder her", async () => {
  ausgangslage();
  const vorherSettings = readFileSync(settings, "utf8");
  const vorherMd = readFileSync(claudeMd, "utf8");
  const { b, aend } = await anwendenMitProtokoll("t1", ["konnektoren", "skill_budget", "zusammenfassen", "sparregel"], ["claude.ai Notion", "alt"]);
  assert.ok(existsSync(join(b.ordner, "bestand.json")));
  assert.equal(aend.length, 4);
  assert.equal(hebel.vorgaenge().find((x) => x.id === "t1")?.aenderungen.length, 4, "jede Änderung protokolliert");
  const s = JSON.parse(readFileSync(settings, "utf8"));
  assert.equal(s.skillListingBudgetFraction, hebel.ZIEL_SKILL_BUDGET);
  assert.equal(s.autoCompactWindow, hebel.ZIEL_ZUSAMMENFASSEN);
  assert.ok(readFileSync(settings, "utf8").includes("\r\n"), "CRLF bleibt erhalten");
  assert.ok(hebel.sparregelVorhanden());
  const cj = JSON.parse(readFileSync(claudeJson, "utf8"));
  assert.deepEqual(cj.projects[ORDNER].disabledMcpServers, ["alt", "claude.ai Notion"]);
  assert.equal(cj.numStartups, 3, "fremde Einträge bleiben");

  const r = await hebel.zuruecknehmen("t1");
  assert.equal(readFileSync(settings, "utf8"), vorherSettings);
  assert.equal(readFileSync(claudeMd, "utf8"), vorherMd);
  assert.deepEqual(JSON.parse(readFileSync(claudeJson, "utf8")).projects[ORDNER].disabledMcpServers, ["alt"], "nur selbst hinzugefügte Einträge entfernt");
  assert.ok(r.pruefung.some((p) => p.includes("Prüfsumme gleich")));
});

test("strengere eigene Werte werden nicht gelockert", async () => {
  ausgangslage();
  writeFileSync(settings, JSON.stringify({ skillListingBudgetFraction: 0.001, autoCompactWindow: 200000 }, null, 2));
  const { aend } = await anwendenMitProtokoll("t-streng", ["skill_budget", "zusammenfassen"]);
  assert.equal(aend.length, 0);
  assert.equal(JSON.parse(readFileSync(settings, "utf8")).skillListingBudgetFraction, 0.001);
});

test("später geänderter Wert wird nicht überschrieben, und die Rücknahme bleibt wiederholbar", async () => {
  ausgangslage();
  await anwendenMitProtokoll("t2", ["skill_budget"]);
  const s = JSON.parse(readFileSync(settings, "utf8"));
  s.skillListingBudgetFraction = 0.004;
  writeFileSync(settings, JSON.stringify(s, null, 2));
  const r = await hebel.zuruecknehmen("t2");
  assert.match(r.ergebnisse[0].ergebnis, /nicht angefasst/);
  assert.equal(JSON.parse(readFileSync(settings, "utf8")).skillListingBudgetFraction, 0.004);
  s.skillListingBudgetFraction = hebel.ZIEL_SKILL_BUDGET;
  writeFileSync(settings, JSON.stringify(s, null, 2));
  const r2 = await hebel.zuruecknehmen("t2");
  assert.ok(r2.ergebnisse[0].erledigt, "übersprungene Rücknahme lässt sich später nachholen");
});

test("Sparregel nicht doppelt, eigene Regel wird erkannt, Handänderung sauber entfernt", async () => {
  ausgangslage();
  const a1 = await anwendenMitProtokoll("t3", ["sparregel"]);
  const a2 = await anwendenMitProtokoll("t3b", ["sparregel"]);
  assert.equal(a1.aend.length, 1);
  assert.equal(a2.aend.length, 0);
  writeFileSync(claudeMd, readFileSync(claudeMd, "utf8").replace("Bilder nur", "Bilder bitte nur") + "- Eigene Zeile danach\r\n");
  await hebel.zuruecknehmen("t3");
  const md = readFileSync(claudeMd, "utf8");
  assert.ok(!md.includes("token-sparer:sparregel"));
  assert.ok(md.includes("- Antworte kurz.") && md.includes("- Eigene Zeile danach"));
  writeFileSync(claudeMd, "# Regeln\n- **Token-Sparen (seit gestern):** eigene Regel\n");
  assert.ok(hebel.sparregelVorhanden());
  writeFileSync(claudeMd, "Ich schreibe über token-sparen im Fließtext.\n");
  assert.ok(!hebel.sparregelVorhanden());
});

test("Ordnerprüfung: nur bekannte, absolute Ordner; Schreibweise wie in Claude Code", () => {
  ausgangslage();
  const bekannt = hebel.bekannteOrdner();
  assert.equal(daten.projektOrdner(ORDNER, bekannt), ORDNER);
  assert.equal(daten.projektOrdner(ORDNER + "/", bekannt), ORDNER, "Schrägstrich am Ende egal");
  if (process.platform === "win32") {
    assert.equal(daten.projektOrdner(ORDNER.replaceAll("/", "\\").toUpperCase(), bekannt), ORDNER, "Groß-/Kleinschreibung und Backslash egal");
  }
  assert.throws(() => daten.projektOrdner(".", bekannt), /vollständigen Ordnerpfad/);
  assert.throws(() => daten.projektOrdner(basis, bekannt), /kennt Claude Code noch nicht/);
  assert.throws(() => daten.projektOrdner(ORDNER + "/../Projekt/../..", bekannt), /kennt Claude Code noch nicht/);
  assert.throws(() => daten.projektOrdner(ORDNER, [...bekannt, ORDNER + "-weg"].filter((k) => k !== ORDNER)), /kennt Claude Code noch nicht/);
  assert.throws(() => daten.projektOrdner(ORDNER + "-weg", [ORDNER + "-weg"]), /nicht gefunden/);
  writeFileSync(claudeMd, "# Regeln\n\n- **Token-Sparen (seit heute):** kurz.\n");
  assert.equal(hebel.sparregelVorhanden(), true, "eigene Regel als Listenpunkt erkannt");
  writeFileSync(claudeMd, "# Regeln\n\n### Token-Sparen\n");
  assert.equal(hebel.sparregelVorhanden(), true, "eigene Regel als Überschrift erkannt");
  writeFileSync(claudeMd, "# Regeln\n\nWir wollen Token-Sparen lernen.\n");
  assert.equal(hebel.sparregelVorhanden(), false, "Fließtext zählt nicht");
  assert.equal(daten.sichererSchluessel("__proto__"), false);
});

test("ungültiges JSON: kein Bruchstück im Fehlertext; Byte-Order-Mark wird gelesen und behalten", () => {
  writeFileSync(settings, '{"env": {"KEY": geheim123}}');
  assert.throws(() => daten.leseJson(settings, {}), (e: Error) => !e.message.includes("geheim") && /kein gültiges JSON/.test(e.message));
  writeFileSync(settings, String.fromCharCode(0xfeff) + '{"a": 1}\n');
  assert.deepEqual(daten.leseJson(settings, {}), { a: 1 });
  daten.schreibeJsonWieVorher(settings, { a: 2 });
  assert.equal(readFileSync(settings, "utf8").charCodeAt(0), 0xfeff);
});

test("es bleiben höchstens 10 Sicherungen", () => {
  ausgangslage();
  for (let i = 0; i < 12; i++) hebel.bestandsaufnahme("z-" + String(i).padStart(2, "0"));
  assert.ok(readdirSync(join(basis, ".token-sparer", "sicherungen")).length <= 10);
});

test("fremde Änderung zwischen Lesen und Schreiben wird nicht überschrieben", () => {
  ausgangslage();
  const stand = daten.pruefsumme(claudeJson);
  writeFileSync(claudeJson, JSON.stringify({ projects: {}, vonClaudeCode: true }, null, 2));
  const vorher = readFileSync(claudeJson, "utf8");
  assert.equal(daten.schreibeJsonWieVorher(claudeJson, { kaputt: true }, stand), false);
  assert.equal(readFileSync(claudeJson, "utf8"), vorher);
  assert.equal(readdirSync(basis).filter((f) => f.endsWith(".tmp")).length, 0);
});

test("zwei gleichzeitige Läufe verlieren keine Protokolleinträge", async () => {
  const { spawn } = await import("node:child_process");
  const helfer = join(import.meta.dirname, "helfer-protokoll.ts");
  const lauf = (p: string) => new Promise<number>((ok) => spawn(process.execPath, [helfer, p, "25"], { stdio: "ignore" }).on("exit", (c) => ok(c ?? 1)));
  const codes = await Promise.all([lauf("a"), lauf("b")]);
  assert.deepEqual(codes, [0, 0]);
  const ids = new Set(hebel.vorgaenge().map((v) => v.id));
  for (const p of ["a", "b"]) for (let i = 0; i < 25; i++) assert.ok(ids.has(p + "-" + i), "fehlt: " + p + "-" + i);
});

test("verwaiste Sperre wird übernommen", async () => {
  const { utimesSync } = await import("node:fs");
  const sperre = join(basis, ".token-sparer", "protokoll.lock");
  writeFileSync(sperre, "");
  const alt = new Date(Date.now() - 60000);
  utimesSync(sperre, alt, alt);
  hebel.vorgangSpeichern({ id: "nach-sperre", datum: "x", ordner: "x", sicherung: "x", pruefsummenVorher: {}, aenderungen: [] });
  assert.ok(hebel.vorgaenge().some((v) => v.id === "nach-sperre"));
  assert.equal(existsSync(sperre), false);
});
