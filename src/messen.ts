// Exact baseline measurement: one short headless Claude Code run in a folder.
// Reads the start event (connected servers, tool names) and the exact usage of the reply.
import { spawn, spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { existsSync } from "node:fs";
import { datei, leseJson, schreibeAtomar, jetztLokal } from "./daten.ts";
import { werkzeugPraefix } from "./protokolle.ts";
import { L } from "./sprache.ts";

export interface ServerInfo { name: string; status: string; werkzeuge: number; }
export interface Messung { grundlast: number; server: ServerInfo[]; fehler?: string; }
export interface VerlaufEintrag { datum: string; ordner: string; grundlast: number; anlass: string; }

type Ereignis = {
  type?: string; subtype?: string;
  mcp_servers?: { name: string; status: string }[];
  tools?: string[];
  usage?: { input_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number };
};

// Never search the current folder for executables (a planted claude.cmd there must not run).
const SICHERE_UMGEBUNG = { ...process.env, NoDefaultCurrentDirectoryInExePath: "1" };
// System helpers by absolute path, never looked up through PATH.
const SYSTEM32 = join(process.env.SystemRoot ?? "C:\\Windows", "System32");
const WHERE = join(SYSTEM32, "where.exe");
const TASKKILL = join(SYSTEM32, "taskkill.exe");
const CMD = join(SYSTEM32, "cmd.exe");
const WHICH = existsSync("/usr/bin/which") ? "/usr/bin/which" : "/bin/which";
const ARGUMENTE = ["-p", "Antworte nur mit: OK", "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--max-turns", "1"];

let claudePfad: string | undefined;
// Absolute path of the claude executable, looked up from the home folder, never from the project folder.
export function findeClaude(): string {
  if (claudePfad) return claudePfad;
  const vorgabe = process.env.TOKENSPAIRE_CLAUDE ?? process.env.TOKEN_SPARER_CLAUDE;
  if (vorgabe && isAbsolute(vorgabe)) return (claudePfad = vorgabe);
  const suche = process.platform === "win32" ? spawnSync(WHERE, ["claude"], { cwd: homedir(), env: SICHERE_UMGEBUNG, encoding: "utf8" })
    : spawnSync(WHICH, ["claude"], { cwd: homedir(), encoding: "utf8" });
  const treffer = (suche.stdout ?? "").split(/\r?\n/).map((z) => z.trim()).filter((z) => z && isAbsolute(z));
  const bester = treffer.find((z) => /\.exe$/i.test(z)) ?? treffer[0];
  if (!bester) throw new Error(L("Claude Code (Programm „claude“) wurde nicht gefunden.", "Claude Code (program \"claude\") was not found."));
  return (claudePfad = bester);
}

export function messlauf(ordner: string, timeoutMs = 240000): Promise<Messung> {
  return new Promise((resolve) => {
    let programm: string;
    try { programm = findeClaude(); } catch (e) { resolve({ grundlast: 0, server: [], fehler: (e as Error).message }); return; }
    // npm installs claude as a .cmd wrapper, which needs cmd.exe; the path is absolute and the arguments are fixed.
    const viaCmd = /\.(cmd|bat)$/i.test(programm);
    const kind = viaCmd
      ? spawn(CMD, ["/d", "/s", "/c", `"${programm}" ${ARGUMENTE.map((a) => (a.includes(" ") ? `"${a}"` : a)).join(" ")}`], { cwd: ordner, env: SICHERE_UMGEBUNG, stdio: ["ignore", "pipe", "ignore"], windowsVerbatimArguments: true })
      : spawn(programm, ARGUMENTE, { cwd: ordner, env: SICHERE_UMGEBUNG, stdio: ["ignore", "pipe", "ignore"] });
    let aus = "";
    let abgelaufen = false;
    const timer = setTimeout(() => {
      abgelaufen = true;
      if (process.platform === "win32" && kind.pid) spawnSync(TASKKILL, ["/T", "/F", "/PID", String(kind.pid)]);
      else kind.kill("SIGKILL");
    }, timeoutMs);
    kind.stdout.on("data", (d: Buffer) => (aus += d.toString()));
    kind.on("error", (e) => { clearTimeout(timer); resolve({ grundlast: 0, server: [], fehler: String(e) }); });
    kind.on("close", () => {
      clearTimeout(timer);
      let grundlast = 0;
      let server: ServerInfo[] = [];
      for (const zeile of aus.split("\n")) {
        let o: Ereignis;
        try { o = JSON.parse(zeile) as Ereignis; } catch { continue; }
        if (o.type === "system" && o.subtype === "init") {
          const tools = o.tools ?? [];
          server = (o.mcp_servers ?? []).map((s) => ({
            name: s.name, status: s.status,
            werkzeuge: tools.filter((t) => t.startsWith(werkzeugPraefix(s.name))).length,
          }));
        }
        if (o.type === "result" && o.usage) {
          const u = o.usage;
          grundlast = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
        }
      }
      if (grundlast) resolve({ grundlast, server });
      else resolve({ grundlast: 0, server, fehler: abgelaufen ? "Messlauf nach " + timeoutMs / 1000 + " Sekunden abgebrochen." : "Messlauf lieferte keine Verbrauchszahl. Ist Claude Code angemeldet?" });
    });
  });
}

export function verlauf(): VerlaufEintrag[] {
  try { return leseJson<VerlaufEintrag[]>(datei("verlauf.json"), []); } catch { return []; }
}

// Recording the history is best effort: a broken history file must never fail a savings run.
export async function grundlastMessen(ordner: string, anlass: string): Promise<Messung> {
  const m = await messlauf(ordner);
  if (m.grundlast > 0) {
    try {
      const v = verlauf();
      v.push({ datum: jetztLokal(), ordner, grundlast: m.grundlast, anlass });
      schreibeAtomar(datei("verlauf.json"), JSON.stringify(v, null, 2));
    } catch { /* history is optional */ }
  }
  return m;
}
