// Output language: TOKENSPAIRE_LANG (old name TOKEN_SPARER_LANG; de/en/auto), else the system locale; German systems get German, all others English.
export type Sprache = "de" | "en";

function ermitteln(): Sprache {
  // Plugin hooks receive the plugin's user option as CLAUDE_PLUGIN_OPTION_LANGUAGE.
  const wahl = (process.env.TOKENSPAIRE_LANG ?? process.env.TOKEN_SPARER_LANG ?? process.env.CLAUDE_PLUGIN_OPTION_LANGUAGE ?? "").trim().toLowerCase();
  if (wahl.startsWith("de")) return "de";
  if (wahl.startsWith("en")) return "en";
  const umgebung = process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || "";
  const gebiet = umgebung && umgebung !== "C" && umgebung !== "POSIX" ? umgebung : Intl.DateTimeFormat().resolvedOptions().locale;
  return gebiet.toLowerCase().startsWith("de") ? "de" : "en";
}

export const SPRACHE: Sprache = ermitteln();
const GEBIET = SPRACHE === "de" ? "de-DE" : "en-GB";

// Picks the text for the active language.
export const L = (de: string, en: string): string => (SPRACHE === "de" ? de : en);
export const zahl = (n: number): string => Math.round(n).toLocaleString(GEBIET);
export const prozent = (n: number, stellen = 1): string => {
  const t = n.toFixed(stellen);
  return (SPRACHE === "de" ? t.replace(".", ",") : t) + " %";
};
export const zeitpunkt = (d: Date): string => d.toLocaleString(GEBIET, { dateStyle: "short", timeStyle: "short" });
