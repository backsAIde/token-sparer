// Paths and small file helpers. All state of TokenspAIre lives in ~/.tokenspaire
// (or in ~/.token-sparer for installs from before the rename, see DATA_DIR).
// Test runs can redirect every path through environment variables.
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, realpathSync, statSync, chmodSync, unlinkSync, openSync, closeSync } from "node:fs";
import { join, resolve, isAbsolute, parse } from "node:path";
import { homedir } from "node:os";
import { createHash, randomBytes } from "node:crypto";
import { L, zeitpunkt } from "./sprache.ts";

const home = homedir();
// New variable name first, the pre-2.0.0 name still works.
export const umgebung = (name: string): string | undefined => process.env["TOKENSPAIRE_" + name] ?? process.env["TOKEN_SPARER_" + name];
export const CLAUDE_DIR = umgebung("CLAUDE_DIR") ?? join(home, ".claude");
export const CLAUDE_JSON = umgebung("CLAUDE_JSON") ?? join(home, ".claude.json");
export const SETTINGS = join(CLAUDE_DIR, "settings.json");
export const CLAUDE_MD = join(CLAUDE_DIR, "CLAUDE.md");
export const PROJECTS = join(CLAUDE_DIR, "projects");
const ALTER_DATA_DIR = join(home, ".token-sparer");
const NEUER_DATA_DIR = join(home, ".tokenspaire");
// Installs from before the rename keep their folder, so earlier backups and runs stay undoable.
export const DATA_DIR = umgebung("HOME") ?? (existsSync(ALTER_DATA_DIR) && !existsSync(NEUER_DATA_DIR) ? ALTER_DATA_DIR : NEUER_DATA_DIR);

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
  try { return JSON.parse(text) as T; } catch { throw new Error(pfad + L(" ist kein gültiges JSON. Nichts geändert.", " is not valid JSON. Nothing changed.")); }
}

export function warte(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// Atomic write to the real target of a symlink, keeping the file mode; retries on Windows locks.
// `vorUmbenennen` runs right before the rename: if it returns false, nothing is written.
export function schreibeAtomar(pfad: string, inhalt: string, vorUmbenennen?: () => boolean): boolean {
  const ziel = existsSync(pfad) ? realpathSync(pfad) : pfad;
  const modus = existsSync(ziel) ? statSync(ziel).mode & 0o777 : undefined;
  const tmp = ziel + "." + randomBytes(4).toString("hex") + ".tokenspaire.tmp";
  writeFileSync(tmp, inhalt, { mode: modus ?? 0o600 });
  if (modus !== undefined) chmodSync(tmp, modus);
  for (let versuch = 0; ; versuch++) {
    try {
      if (vorUmbenennen && !vorUmbenennen()) { unlinkSync(tmp); return false; }
      renameSync(tmp, ziel);
      return true;
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (versuch < 5 && (code === "EPERM" || code === "EBUSY" || code === "EACCES")) { warte(200); continue; }
      try { unlinkSync(tmp); } catch { /* temp file already gone */ }
      throw e;
    }
  }
}

// Keep line endings, a leading BOM and the trailing newline style of an existing JSON file.
// With `erwartet` (checksum of the file as it was read) the write is skipped and false is
// returned if someone else changed the file in the meantime.
export function schreibeJsonWieVorher(pfad: string, wert: unknown, erwartet?: string): boolean {
  const alt = existsSync(pfad) ? readFileSync(pfad, "utf8") : "";
  const nl = alt.includes("\r\n") ? "\r\n" : "\n";
  const bom = alt.startsWith(BOM) ? BOM : "";
  const text = bom + JSON.stringify(wert, null, 2).replace(/\n/g, nl) + (alt === "" || alt.endsWith(nl) ? nl : "");
  return schreibeAtomar(pfad, text, erwartet === undefined ? undefined : () => pruefsumme(pfad) === erwartet);
}

// Cross-process lock via an exclusive lock file; stale locks (older than 30 s) are taken over.
export function mitSperre<T>(name: string, fn: () => T): T {
  const sperre = datei(name + ".lock");
  const bis = Date.now() + 15000;
  let fd: number | undefined;
  while (fd === undefined) {
    try { fd = openSync(sperre, "wx", 0o600); } catch (e) {
      if ((e as { code?: string }).code !== "EEXIST") throw e;
      try { if (Date.now() - statSync(sperre).mtimeMs > 30000) { unlinkSync(sperre); continue; } } catch { continue; }
      if (Date.now() > bis) throw new Error(L("Ein anderer TokenspAIre-Lauf arbeitet gerade. Bitte kurz warten und erneut versuchen. Nichts geändert.", "Another TokenspAIre run is busy. Please wait a moment and try again. Nothing changed."));
      warte(100);
    }
  }
  try { return fn(); } finally {
    closeSync(fd);
    try { unlinkSync(sperre); } catch { /* already removed */ }
  }
}

export function pruefsumme(pfad: string): string {
  if (!existsSync(pfad)) return "fehlt";
  return createHash("sha256").update(readFileSync(pfad)).digest("hex");
}

export function jetztLokal(): string {
  return zeitpunkt(new Date());
}

export function sichererSchluessel(k: string): boolean {
  return k !== "" && !VERBOTENE_SCHLUESSEL.has(k);
}

// Turns a folder input into the exact key Claude Code uses in ~/.claude.json (projects).
// Only absolute, existing, non-root folders that Claude Code already knows are accepted:
// measurement runs Claude Code in that folder, and unknown folders may carry untrusted hooks.
// Removes trailing slashes and backslashes (a loop instead of a regex, no backtracking).
export function ohneSchraegstrichAmEnde(s: string): string {
  let ende = s.length;
  while (ende > 0 && (s[ende - 1] === "/" || s[ende - 1] === "\\")) ende--;
  return s.slice(0, ende);
}

// The input is only compared as a string with the folders Claude Code already knows; the file
// system is touched only with the matching known key, never with the raw input.
export function projektOrdner(eingabe: string, bekannteSchluessel: string[]): string {
  if (!isAbsolute(eingabe)) throw new Error(L("Bitte einen vollständigen Ordnerpfad angeben.", "Please give a full folder path."));
  const schluessel = ohneSchraegstrichAmEnde(resolve(eingabe).replaceAll("\\", "/"));
  const windows = process.platform === "win32";
  const treffer = bekannteSchluessel.find((k) => (windows ? k.toLowerCase() === schluessel.toLowerCase() : k === schluessel));
  if (!treffer || !sichererSchluessel(treffer)) throw new Error(L("Diesen Ordner kennt Claude Code noch nicht. Bitte erst einmal eine Claude-Code-Sitzung darin öffnen.", "Claude Code does not know this folder yet. Please open a Claude Code session in it once."));
  let echt: string;
  try { echt = realpathSync.native(treffer); } catch { throw new Error(L("Ordner nicht gefunden.", "Folder not found.")); }
  if (!statSync(echt).isDirectory()) throw new Error(L("Kein Ordner.", "Not a folder."));
  if (ohneSchraegstrichAmEnde(echt) === ohneSchraegstrichAmEnde(parse(echt).root)) throw new Error(L("Ein Laufwerks- oder Wurzelordner wird nicht unterstützt.", "A drive or root folder is not supported."));
  return treffer;
}
