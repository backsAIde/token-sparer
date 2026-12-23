// What Claude Code always reads at session start: personal and project CLAUDE.md files with
// their @imports, and the loaded part of the auto memory index (MEMORY.md).
// Block HTML comments are stripped by Claude Code before loading, so they are not counted.
// Measured 23.12.2026: comment lines count neither toward the 200-line nor the 25 KB limit.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { homedir } from "node:os";
import { CLAUDE_MD, PROJECTS, SETTINGS, leseJson } from "./daten.ts";
import { L, zahl } from "./sprache.ts";

export const MEMORY_ZEILEN = 200;
export const MEMORY_BYTES = 25 * 1024;
const IMPORT_TIEFE = 5;

export interface Zeile { nummer: number; text: string; }

// Visible lines after Claude Code strips block HTML comments. Lines that consisted only of a
// comment disappear completely; comments inside fenced code blocks stay.
export function sichtbareZeilen(text: string): Zeile[] {
  const zeilen = text.split(/\r?\n/);
  const aus: Zeile[] = [];
  let imCode = false;
  let imKommentar = false;
  zeilen.forEach((roh, i) => {
    if (!imKommentar && roh.trimStart().startsWith("```")) { imCode = !imCode; aus.push({ nummer: i + 1, text: roh }); return; }
    if (imCode) { aus.push({ nummer: i + 1, text: roh }); return; }
    let rest = roh;
    let sichtbar = "";
    let hatteKommentar = imKommentar;
    while (rest.length) {
      if (imKommentar) {
        const ende = rest.indexOf("-->");
        if (ende < 0) break;
        rest = rest.slice(ende + 3);
        imKommentar = false;
      } else {
        const start = rest.indexOf("<!--");
        if (start < 0) { sichtbar += rest; break; }
        sichtbar += rest.slice(0, start);
        rest = rest.slice(start + 4);
        imKommentar = true;
        hatteKommentar = true;
      }
    }
    if (hatteKommentar && sichtbar.trim() === "") return;
    aus.push({ nummer: i + 1, text: sichtbar });
  });
  // The last element of split() after a trailing newline is not a line.
  if (aus.length && aus[aus.length - 1].text === "" && aus[aus.length - 1].nummer === zeilen.length) aus.pop();
  return aus;
}

const bytes = (s: string): number => Buffer.byteLength(s, "utf8");
const zeichenVon = (z: Zeile[]): number => z.reduce((s, x) => s + x.text.length + 1, 0);

export interface Geladen { geladen: Zeile[]; nichtGeladen: Zeile[]; bytes: number; grund?: "zeilen" | "bytes"; }

// The part of MEMORY.md that is loaded: the first 200 visible lines or 25 KB, whichever comes first.
export function geladenerTeil(text: string): Geladen {
  const sichtbar = sichtbareZeilen(text);
  let summe = 0;
  for (let i = 0; i < sichtbar.length; i++) {
    const neu = summe + bytes(sichtbar[i].text) + 1;
    if (i >= MEMORY_ZEILEN) return { geladen: sichtbar.slice(0, i), nichtGeladen: sichtbar.slice(i), bytes: summe, grund: "zeilen" };
    if (neu > MEMORY_BYTES) return { geladen: sichtbar.slice(0, i), nichtGeladen: sichtbar.slice(i), bytes: summe, grund: "bytes" };
    summe = neu;
  }
  return { geladen: sichtbar, nichtGeladen: [], bytes: summe };
}

// Claude Code names a project's folder under ~/.claude/projects after its path, with every
// character other than a letter or digit replaced by "-". Inside a git repository the
// repository root is used.
export function projektName(ordner: string): string {
  return ordner.replace(/[^A-Za-z0-9]/g, "-");
}

function gitWurzel(ordner: string): string {
  let d = resolve(ordner);
  for (;;) {
    if (existsSync(join(d, ".git"))) return d;
    const hoch = dirname(d);
    if (hoch === d) return resolve(ordner);
    d = hoch;
  }
}

function eigenerGedaechtnisOrdner(): string | undefined {
  const eigen = leseJson<Record<string, unknown>>(SETTINGS, {}).autoMemoryDirectory;
  if (typeof eigen !== "string" || !eigen) return undefined;
  const pfad = eigen.startsWith("~/") ? join(homedir(), eigen.slice(2)) : eigen;
  return isAbsolute(pfad) ? pfad : undefined;
}

export function gedaechtnisOrdner(ordner: string): string {
  return eigenerGedaechtnisOrdner() ?? join(PROJECTS, projektName(gitWurzel(ordner)), "memory");
}

// All MEMORY.md files Claude Code keeps, keyed by the project folder name.
// A memory folder set with autoMemoryDirectory is listed under the key "eigenes".
export function alleGedaechtnisse(): { schluessel: string; pfad: string }[] {
  const liste = existsSync(PROJECTS)
    ? readdirSync(PROJECTS).map((s) => ({ schluessel: s, pfad: join(PROJECTS, s, "memory", "MEMORY.md") }))
    : [];
  const eigen = eigenerGedaechtnisOrdner();
  if (eigen) liste.push({ schluessel: "eigenes", pfad: join(eigen, "MEMORY.md") });
  return liste
    .filter((g) => existsSync(g.pfad) && statSync(g.pfad).isFile())
    .sort((a, b) => a.schluessel.localeCompare(b.schluessel));
}

// Drops trailing punctuation such as "),.;:" (a loop instead of a backtracking regex).
function ohneSatzzeichen(wort: string): string {
  let ende = wort.length;
  while (ende > 0 && "),.;:".includes(wort[ende - 1])) ende--;
  return wort.slice(0, ende);
}

// @path imports outside code: "@~/x.md", "@./x.md", "@/abs/x.md", "@C:/x.md" or "@x.md".
function importe(zeilen: Zeile[], basis: string): string[] {
  const treffer: string[] = [];
  let imCode = false;
  for (const z of zeilen) {
    if (z.text.trimStart().startsWith("```")) { imCode = !imCode; continue; }
    if (imCode) continue;
    for (const wort of z.text.split(/\s+/)) {
      if (!wort.startsWith("@") || wort.length < 2 || wort.includes("`")) continue;
      const roh = ohneSatzzeichen(wort.slice(1));
      const pfad = roh.startsWith("~/") ? join(homedir(), roh.slice(2)) : isAbsolute(roh) ? roh : resolve(basis, roh);
      if (existsSync(pfad) && statSync(pfad).isFile()) treffer.push(pfad);
    }
  }
  return treffer;
}

// Lines that only hold a comment: all lines minus the visible ones (a final newline adds no line).
export function kommentarZeilen(text: string, sichtbar = sichtbareZeilen(text)): number {
  return Math.max(0, text.split(/\r?\n/).length - sichtbar.length - (text.endsWith("\n") ? 1 : 0));
}

export interface Quelle { pfad: string; art: string; zeilen: number; zeichen: number; kommentarZeilen: number; }

function mitImporten(pfad: string, art: string, liste: Quelle[], gesehen: Set<string>, tiefe = 0): void {
  const schluessel = resolve(pfad).toLowerCase();
  if (gesehen.has(schluessel) || !existsSync(pfad)) return;
  gesehen.add(schluessel);
  const text = readFileSync(pfad, "utf8");
  const sichtbar = sichtbareZeilen(text);
  liste.push({ pfad, art, zeilen: sichtbar.length, zeichen: zeichenVon(sichtbar), kommentarZeilen: kommentarZeilen(text, sichtbar) });
  if (tiefe >= IMPORT_TIEFE) return;
  for (const i of importe(sichtbar, dirname(pfad))) mitImporten(i, L("Import aus ", "import from ") + pfad, liste, gesehen, tiefe + 1);
}

// CLAUDE.md files that load at start: personal, then every folder from the root down to `ordner`.
export function claudeMdQuellen(ordner: string): Quelle[] {
  const liste: Quelle[] = [];
  const gesehen = new Set<string>();
  mitImporten(CLAUDE_MD, L("persönlich", "personal"), liste, gesehen);
  // The personal file also sits in an ancestor folder (the home folder): count it only once.
  gesehen.add(resolve(homedir(), ".claude", "CLAUDE.md").toLowerCase());
  const ketten: string[] = [];
  let d = resolve(ordner);
  for (;;) { ketten.unshift(d); const hoch = dirname(d); if (hoch === d) break; d = hoch; }
  for (const k of ketten) {
    for (const name of ["CLAUDE.md", join(".claude", "CLAUDE.md"), "CLAUDE.local.md"]) {
      mitImporten(join(k, name), L("Projekt", "project"), liste, gesehen);
    }
  }
  return liste;
}

export const grenzeText = (grund: string | undefined): string =>
  grund === "zeilen" ? L(`${MEMORY_ZEILEN} Zeilen`, `${MEMORY_ZEILEN}-line`) : `${MEMORY_BYTES / 1024} KB`;

export function einlesenBericht(ordner: string): string {
  const quellen = claudeMdQuellen(ordner);
  let md = L(`# Was Claude immer einliest\n\nOrdner: ${ordner}\n\n## Anweisungen (CLAUDE.md)\n\n`, `# What Claude always reads\n\nFolder: ${ordner}\n\n## Instructions (CLAUDE.md)\n\n`);
  if (!quellen.length) md += L("- keine CLAUDE.md gefunden\n", "- no CLAUDE.md found\n");
  for (const q of quellen) {
    md += `- ${q.pfad} (${q.art}): ${zahl(q.zeilen)} ${L("Zeilen", "lines")}, ${zahl(q.zeichen)} ${L("Zeichen", "characters")}`
      + (q.kommentarZeilen ? L(`, dazu ${zahl(q.kommentarZeilen)} Kommentarzeilen, die nicht eingelesen werden`, `, plus ${zahl(q.kommentarZeilen)} comment lines that are not read`) : "") + "\n";
  }
  const summe = quellen.reduce((s, q) => s + q.zeichen, 0);
  md += L(`\nZusammen ${zahl(summe)} Zeichen, bei jedem Schritt.\n`, `\nTogether ${zahl(summe)} characters, on every step.\n`);
  md += L("\n## Gedächtnis (MEMORY.md)\n\n", "\n## Memory (MEMORY.md)\n\n");
  const pfad = join(gedaechtnisOrdner(ordner), "MEMORY.md");
  if (!existsSync(pfad)) md += L("- für diesen Ordner kein Gedächtnis vorhanden\n", "- no memory for this folder\n");
  else {
    const g = geladenerTeil(readFileSync(pfad, "utf8"));
    md += L(
      `- ${pfad}: ${zahl(g.geladen.length)} Zeilen und ${zahl(g.bytes)} Bytes werden eingelesen (Grenze ${MEMORY_ZEILEN} Zeilen oder ${MEMORY_BYTES / 1024} KB).\n`,
      `- ${pfad}: ${zahl(g.geladen.length)} lines and ${zahl(g.bytes)} bytes are read (limit ${MEMORY_ZEILEN} lines or ${MEMORY_BYTES / 1024} KB).\n`,
    );
    if (g.nichtGeladen.length) md += L(
      `- **${zahl(g.nichtGeladen.length)} Einträge ab Zeile ${g.nichtGeladen[0].nummer} werden nicht eingelesen** (Grenze ${grenzeText(g.grund)} erreicht). Claude sieht sie nur, wenn es gezielt in der Datei sucht.\n`,
      `- **${zahl(g.nichtGeladen.length)} entries from line ${g.nichtGeladen[0].nummer} on are not read** (${grenzeText(g.grund)} limit reached). Claude only sees them when it searches the file on purpose.\n`,
    );
    else md += L(`- Noch frei: ${zahl(MEMORY_ZEILEN - g.geladen.length)} Zeilen.\n`, `- Still free: ${zahl(MEMORY_ZEILEN - g.geladen.length)} lines.\n`);
  }
  const weitere = alleGedaechtnisse().length;
  if (weitere > 1) md += L(`- Insgesamt gibt es ${weitere} Gedächtnisse (eines je Projektordner); geladen wird nur das des Ordners, in dem die Sitzung läuft.\n`, `- There are ${weitere} memories in total (one per project folder); only the one of the session's folder is loaded.\n`);
  md += L(
    "\nKommentare (`<!-- … -->`) liest Claude Code nicht ein; sie kosten nichts. Die genaue Token-Zahl aller Teile zusammen misst das Werkzeug **grundlast**.\n",
    "\nClaude Code does not read comments (`<!-- … -->`); they cost nothing. The tool **grundlast** measures the exact token count of everything together.\n",
  );
  return md;
}
