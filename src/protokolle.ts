// Reads Claude Code transcripts (~/.claude/projects/**/*.jsonl).
// Only usage numbers, timestamps and tool names are read, never message text.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { PROJECTS } from "./daten.ts";

interface Usage {
  input_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  output_tokens?: number;
  cache_creation?: { ephemeral_1h_input_tokens?: number };
}
export interface Aufruf { t: number; ctx: number; kosten: number; cw: number; cr: number; werkzeuge: number; }
export interface Sitzung { datei: string; helfer: boolean; aufrufe: Aufruf[]; }
export interface Protokolle { sitzungen: Sitzung[]; werkzeugNutzung: Map<string, number>; }

// Cost units relative to plain input (ratios of the API list prices).
export function kosten(u: Usage): number {
  const cw = u.cache_creation_input_tokens ?? 0;
  const w1h = Math.min(cw, u.cache_creation?.ephemeral_1h_input_tokens ?? 0);
  return (u.input_tokens ?? 0) + (cw - w1h) * 1.25 + w1h * 2 + (u.cache_read_input_tokens ?? 0) * 0.1 + (u.output_tokens ?? 0) * 5;
}

function dateien(dir: string, out: string[]): void {
  let eintraege;
  try { eintraege = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of eintraege) {
    const p = join(dir, e.name);
    if (e.isDirectory()) dateien(p, out);
    else if (e.name.endsWith(".jsonl")) out.push(p);
  }
}

type Zeile = {
  message?: { id?: string; usage?: Usage; content?: { type?: string; name?: string; id?: string }[] };
  requestId?: string;
  timestamp?: string;
};

// Oldest file first, and every API call counted once across all files:
// a resumed session copies the old history into a new file.
export function leseProtokolle(seitMs = 0, wurzel = PROJECTS): Protokolle {
  const liste: string[] = [];
  dateien(wurzel, liste);
  // Files may vanish (Claude Code cleanup) between listing and reading; very large files are skipped.
  const mtime = new Map<string, number>();
  for (const f of liste) {
    try { const s = statSync(f); if (s.size < 400 * 1024 * 1024) mtime.set(f, s.mtimeMs); } catch { /* file gone */ }
  }
  liste.splice(0, liste.length, ...liste.filter((f) => mtime.has(f)));
  liste.sort((a, b) => (mtime.get(a) ?? 0) - (mtime.get(b) ?? 0));
  const gesehen = new Set<string>();
  const werkzeugeGesehen = new Set<string>();
  const werkzeugNutzung = new Map<string, number>();
  const sitzungen: Sitzung[] = [];
  for (const f of liste) {
    if ((mtime.get(f) ?? 0) < seitMs) continue;
    const jeId = new Map<string, Aufruf>();
    let inhaltDatei: string;
    try { inhaltDatei = readFileSync(f, "utf8"); } catch { continue; }
    for (const zeile of inhaltDatei.split("\n")) {
      // Slash commands of MCP prompts count as use of that server (only the command name is read).
      if (zeile.includes("<command-name>/mcp__")) {
        for (const treffer of zeile.matchAll(/<command-name>\/(mcp__[A-Za-z0-9_-]+?__[A-Za-z0-9_-]+)/g)) {
          werkzeugNutzung.set(treffer[1], (werkzeugNutzung.get(treffer[1]) ?? 0) + 1);
        }
      }
      if (!zeile.includes('"usage"') && !zeile.includes('"tool_use"')) continue;
      let o: Zeile;
      try { o = JSON.parse(zeile) as Zeile; } catch { continue; }
      const m = o.message;
      if (!m?.id || !o.timestamp) continue;
      const inhalt = Array.isArray(m.content) ? m.content : [];
      for (const b of inhalt) {
        if (b.type === "tool_use" && b.name && b.id && !werkzeugeGesehen.has(b.id)) {
          werkzeugeGesehen.add(b.id);
          werkzeugNutzung.set(b.name, (werkzeugNutzung.get(b.name) ?? 0) + 1);
        }
      }
      if (!m.usage) continue;
      const schluessel = m.id + "|" + (o.requestId ?? "");
      const anzahl = inhalt.filter((b) => b.type === "tool_use").length;
      const bekannt = jeId.get(schluessel);
      if (bekannt) { bekannt.werkzeuge += anzahl; continue; }
      if (gesehen.has(schluessel)) continue;
      gesehen.add(schluessel);
      const u = m.usage;
      const cw = u.cache_creation_input_tokens ?? 0;
      const cr = u.cache_read_input_tokens ?? 0;
      jeId.set(schluessel, { t: Date.parse(o.timestamp), ctx: (u.input_tokens ?? 0) + cw + cr, kosten: kosten(u), cw, cr, werkzeuge: anzahl });
    }
    const aufrufe = [...jeId.values()].sort((a, b) => a.t - b.t);
    if (aufrufe.length) sitzungen.push({ datei: f, helfer: f.split(sep).includes("subagents"), aufrufe });
  }
  return { sitzungen, werkzeugNutzung };
}

export interface Kennzahlen {
  sitzungen: number; aufrufe: number; helferAnteil: number; kostenJeAufruf: number;
  kontextMittel: number; startMedian: number; zusammenfassungen: number; brueche: number;
  mehrfachAnteil: number; langeSitzungenAnteil: number;
}

const median = (a: number[]): number => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

// A session belongs to the period in which its first own API call happened.
export function imZeitraum(p: Protokolle, von: number, bis: number): Sitzung[] {
  return p.sitzungen.filter((s) => s.aufrufe[0].t >= von && s.aufrufe[0].t < bis);
}

export function kennzahlen(sitzungen: Sitzung[]): Kennzahlen {
  let aufrufe = 0, gesamt = 0, helfer = 0, ctxSumme = 0, zus = 0, br = 0, mitWerkzeug = 0, mehrfach = 0, lang = 0;
  const starts: number[] = [];
  for (const s of sitzungen) for (const a of s.aufrufe) { gesamt += a.kosten; if (s.helfer) helfer += a.kosten; }
  const haupt = sitzungen.filter((s) => !s.helfer);
  for (const s of haupt) {
    starts.push(s.aufrufe[0].ctx);
    if (s.aufrufe.some((a) => a.ctx > 300000)) lang++;
    let vorher = 0;
    for (const a of s.aufrufe) {
      aufrufe++; ctxSumme += a.ctx;
      if (a.werkzeuge > 0) { mitWerkzeug++; if (a.werkzeuge > 1) mehrfach++; }
      if (vorher > 0 && a.ctx < vorher * 0.6) zus++;
      else if (vorher > 50000 && a.cw > 20000 && a.cr < vorher * 0.5) br++;
      vorher = a.ctx;
    }
  }
  return {
    sitzungen: haupt.length, aufrufe, helferAnteil: gesamt ? helfer / gesamt : 0,
    kostenJeAufruf: aufrufe ? (gesamt - helfer) / aufrufe : 0, kontextMittel: aufrufe ? ctxSumme / aufrufe : 0,
    startMedian: median(starts), zusammenfassungen: zus, brueche: br,
    mehrfachAnteil: mitWerkzeug ? mehrfach / mitWerkzeug : 0, langeSitzungenAnteil: haupt.length ? lang / haupt.length : 0,
  };
}

// Claude Code turns a server name into the tool prefix mcp__<name>__ (non-alphanumerics become "_").
export function werkzeugPraefix(serverName: string): string {
  return "mcp__" + serverName.replace(/[^a-zA-Z0-9_-]/g, "_") + "__";
}

export function aufrufeVonServer(p: Protokolle, serverName: string): number {
  const praefix = werkzeugPraefix(serverName);
  let n = 0;
  for (const [name, z] of p.werkzeugNutzung) if (name.startsWith(praefix)) n += z;
  return n;
}
