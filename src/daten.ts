// Paths and small file helpers. All state of Token-Sparer lives in ~/.token-sparer.
// Test runs can redirect every path through environment variables.
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, realpathSync, statSync, chmodSync, unlinkSync } from "node:fs";
import { join, resolve, isAbsolute, parse } from "node:path";
import { homedir } from "node:os";
import { createHash, randomBytes } from "node:crypto";

const home = homedir();
export const CLAUDE_DIR = process.env.TOKEN_SPARER_CLAUDE_DIR ?? join(home, ".claude");
export const CLAUDE_JSON = process.env.TOKEN_SPARER_CLAUDE_JSON ?? join(home, ".claude.json");
export const SETTINGS = join(CLAUDE_DIR, "settings.json");
export const CLAUDE_MD = join(CLAUDE_DIR, "CLAUDE.md");
export const PROJECTS = join(CLAUDE_DIR, "projects");
export const DATA_DIR = process.env.TOKEN_SPARER_HOME ?? join(home, ".token-sparer");

const BOM = String.fromCharCode(0xfeff);
const VERBOTENE_SCHLUESSEL = new Set(["__proto__", "constructor", "prototype"]);

export function datei(name: string): string {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  return join(DATA_DIR, name);
}

// Never pass parser messages on: they can contain fragments of secrets from config files.
export function leseJson<T>(pfad: string, standard: T): T {
  if (!existsSync(pfad)) return standard;
  let text = readFileSync(pfad, "utf8");
  if (text.startsWith(BOM)) text = text.slice(1);
  try { return JSON.parse(text) as T; } catch { throw new Error(pfad + " ist kein gültiges JSON. Nichts geändert."); }
}

// Atomic write to the real target of a symlink, keeping the file mode; retries on Windows locks.
export function schreibeAtomar(pfad: string, inhalt: string): void {
  const ziel = existsSync(pfad) ? realpathSync(pfad) : pfad;
  const modus = existsSync(ziel) ? statSync(ziel).mode & 0o777 : undefined;
  const tmp = ziel + "." + randomBytes(4).toString("hex") + ".token-sparer.tmp";
  writeFileSync(tmp, inhalt, { mode: modus ?? 0o600 });
  if (modus !== undefined) chmodSync(tmp, modus);
  for (let versuch = 0; ; versuch++) {
    try { renameSync(tmp, ziel); return; } catch (e) {
      const code = (e as { code?: string }).code;
      if (versuch < 5 && (code === "EPERM" || code === "EBUSY" || code === "EACCES")) {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
        continue;
      }
      try { unlinkSync(tmp); } catch { /* temp file already gone */ }
      throw e;
    }
  }
}

// Keep line endings, a leading BOM and the trailing newline style of an existing JSON file.
export function schreibeJsonWieVorher(pfad: string, wert: unknown): void {
  const alt = existsSync(pfad) ? readFileSync(pfad, "utf8") : "";
  const nl = alt.includes("\r\n") ? "\r\n" : "\n";
  const bom = alt.startsWith(BOM) ? BOM : "";
  const text = bom + JSON.stringify(wert, null, 2).replace(/\n/g, nl) + (alt === "" || alt.endsWith(nl) ? nl : "");
  schreibeAtomar(pfad, text);
}

export function pruefsumme(pfad: string): string {
  if (!existsSync(pfad)) return "fehlt";
  return createHash("sha256").update(readFileSync(pfad)).digest("hex");
}

export function jetztLokal(): string {
  return new Date().toLocaleString("de-DE").slice(0, -3);
}

export function sichererSchluessel(k: string): boolean {
  return k !== "" && !VERBOTENE_SCHLUESSEL.has(k);
}

// Turns a folder input into the exact key Claude Code uses in ~/.claude.json (projects).
// Only absolute, existing, non-root folders that Claude Code already knows are accepted:
// measurement runs Claude Code in that folder, and unknown folders may carry untrusted hooks.
export function projektOrdner(eingabe: string, bekannteSchluessel: string[]): string {
  if (!isAbsolute(eingabe)) throw new Error("Bitte einen vollständigen Ordnerpfad angeben: " + eingabe);
  let echt: string;
  try { echt = realpathSync.native(resolve(eingabe)); } catch { throw new Error("Ordner nicht gefunden: " + eingabe); }
  if (!statSync(echt).isDirectory()) throw new Error("Kein Ordner: " + eingabe);
  if (parse(echt).root === echt || echt.replace(/[\\/]+$/, "") === parse(echt).root.replace(/[\\/]+$/, "")) throw new Error("Ein Laufwerks- oder Wurzelordner wird nicht unterstützt.");
  const schluessel = echt.replace(/\\/g, "/").replace(/\/+$/, "");
  const windows = process.platform === "win32";
  const treffer = bekannteSchluessel.find((k) => (windows ? k.toLowerCase() === schluessel.toLowerCase() : k === schluessel));
  if (!treffer || !sichererSchluessel(treffer)) throw new Error("Diesen Ordner kennt Claude Code noch nicht. Bitte erst einmal eine Claude-Code-Sitzung darin öffnen: " + eingabe);
  return treffer;
}
