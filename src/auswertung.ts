// Analysis, savings run and before/after comparison, rendered as short Markdown in German or English.
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { SETTINGS, datei, leseJson, schreibeAtomar, jetztLokal, DATA_DIR } from "./daten.ts";
// Callers pass `ordner` already validated by projektOrdner() (exact key from ~/.claude.json).
import { leseProtokolle, kennzahlen, imZeitraum, aufrufeVonServer, type Kennzahlen } from "./protokolle.ts";
import { messlauf, grundlastMessen, verlauf, type Messung } from "./messen.ts";
import { HEBEL, ZIEL_SKILL_BUDGET, ZIEL_ZUSAMMENFASSEN, anwenden, bestandsaufnahme, vorgangSpeichern, vorgaenge, sparregelVorhanden, type Hebel, type Vorgang } from "./hebel.ts";
import { L, zahl as fmt, prozent as pct, zeitpunkt } from "./sprache.ts";

export const EIGENER_NAME = "tokenspaire";
// Our own server under its new and its pre-2.0.0 name is never proposed for switching off.
const EIGENE_NAMEN = [EIGENER_NAME, "token-sparer"];
const istEigener = (name: string): boolean => EIGENE_NAMEN.some((n) => name === n || name.endsWith(":" + n));
const TAG = 864e5;
// Measured 21.12.2026: about 31 tokens of baseline per deferred tool name.
const TOKENS_JE_WERKZEUGNAME = 31;

const aend = (a: number, b: number): string => {
  if (!a || !b) return "–";
  const d = (b - a) / a;
  return (d >= 0 ? "+" : "") + pct(d * 100).replace(" %", "") + " %";
};
const anteil = (n: number): string => pct(n * 100);

interface Stichtag { zeit: number; anlass: string; }
export function stichtagLesen(): Stichtag | undefined {
  try { return leseJson<Stichtag | undefined>(datei("stichtag.json"), undefined); } catch { return undefined; }
}
export function stichtagSetzen(anlass: string, zeit = Date.now()): Stichtag {
  const s = { zeit, anlass };
  schreibeAtomar(datei("stichtag.json"), JSON.stringify(s, null, 2));
  return s;
}

export interface Vorschlag { konnektoren: { name: string; werkzeuge: number }[]; hebel: Hebel[]; grund: string[]; }

// Connected connectors that were never called in the last `tage` days, in any folder.
function vorschlagen(m: Messung, tage: number): Vorschlag {
  const p = leseProtokolle(Date.now() - tage * TAG);
  const haupt = p.sitzungen.filter((s) => !s.helfer);
  const erster = haupt.reduce((min, s) => Math.min(min, s.aufrufe[0].t), Date.now());
  const genugVerlauf = haupt.length >= 10 && Date.now() - erster >= 7 * TAG;
  const grund: string[] = [];
  let konnektoren: { name: string; werkzeuge: number }[] = [];
  if (genugVerlauf) {
    konnektoren = m.server
      .filter((s) => s.status === "connected" && !istEigener(s.name) && aufrufeVonServer(p, s.name) === 0)
      .map((s) => ({ name: s.name, werkzeuge: s.werkzeuge }))
      .sort((a, b) => b.werkzeuge - a.werkzeuge);
  } else {
    grund.push(L(
      "Für Konnektor-Vorschläge fehlt noch Verlauf (mindestens 10 Sitzungen über 7 Tage). Kein Konnektor wird abgeschaltet.",
      "Not enough history yet for connector proposals (at least 10 sessions over 7 days). No connector will be switched off.",
    ));
  }
  const einst = leseJson<Record<string, unknown>>(SETTINGS, {});
  const hebel: Hebel[] = [];
  if (konnektoren.length) hebel.push("konnektoren");
  const sb = einst.skillListingBudgetFraction;
  if (!(typeof sb === "number" && sb <= ZIEL_SKILL_BUDGET)) hebel.push("skill_budget");
  const ac = einst.autoCompactWindow;
  if (!(typeof ac === "number" && ac <= ZIEL_ZUSAMMENFASSEN)) hebel.push("zusammenfassen");
  if (!sparregelVorhanden()) hebel.push("sparregel");
  return { konnektoren, hebel, grund };
}

function kennzahlTabelle(vorher: Kennzahlen, nachher?: Kennzahlen): string {
  const zeilen: [string, number, number | undefined, boolean][] = [
    [L("Haupt-Sitzungen", "Main sessions"), vorher.sitzungen, nachher?.sitzungen, false],
    [L("API-Aufrufe", "API calls"), vorher.aufrufe, nachher?.aufrufe, false],
    [L("**Kosten je Aufruf (Einheiten)**", "**Cost per call (units)**"), vorher.kostenJeAufruf, nachher?.kostenJeAufruf, false],
    [L("Mittlerer Kontext je Aufruf", "Mean context per call"), vorher.kontextMittel, nachher?.kontextMittel, false],
    [L("Start-Kontext (Median)", "Start context (median)"), vorher.startMedian, nachher?.startMedian, false],
    [L("Anteil Helfer an Kosten", "Share of subagents in cost"), vorher.helferAnteil, nachher?.helferAnteil, true],
    [L("Antworten mit mehreren Werkzeugen", "Replies with several tools"), vorher.mehrfachAnteil, nachher?.mehrfachAnteil, true],
    [L("Sitzungen über 300.000 Tokens", "Sessions over 300,000 tokens"), vorher.langeSitzungenAnteil, nachher?.langeSitzungenAnteil, true],
    [L("Zusammenfassungen", "Compactions"), vorher.zusammenfassungen, nachher?.zusammenfassungen, false],
    [L("Cache-Brüche", "Cache breaks"), vorher.brueche, nachher?.brueche, false],
  ];
  let md = nachher
    ? L("| Kennzahl | vorher | nachher | Änderung |", "| Metric | before | after | change |") + "\n|---|---|---|---|\n"
    : L("| Kennzahl | Wert |", "| Metric | value |") + "\n|---|---|\n";
  for (const [n, a, b, istAnteil] of zeilen) {
    const f = istAnteil ? anteil : fmt;
    md += nachher ? `| ${n} | ${f(a)} | ${f(b ?? 0)} | ${istAnteil ? "" : aend(a, b ?? 0)} |\n` : `| ${n} | ${f(a)} |\n`;
  }
  return md;
}

export async function analyse(ordner: string, tage = 30): Promise<string> {
  const m = await grundlastMessen(ordner, L("Analyse", "analysis"));
  if (m.fehler) return L("Messung fehlgeschlagen: ", "Measurement failed: ") + m.fehler;
  const v = vorschlagen(m, tage);
  const p = leseProtokolle(Date.now() - 14 * TAG);
  const k = kennzahlen(imZeitraum(p, Date.now() - 14 * TAG, Date.now()));
  const einst = leseJson<Record<string, unknown>>(SETTINGS, {});
  let md = L(`# Token-Analyse (${jetztLokal()})\n\nOrdner: ${ordner}\n\n`, `# Token analysis (${jetztLokal()})\n\nFolder: ${ordner}\n\n`);
  md += L(
    `**Grundlast: ${fmt(m.grundlast)} Tokens bei jedem Schritt**, exakt gemessen. Sie wird bei jedem Werkzeugaufruf erneut gelesen.\n\n`,
    `**Baseline: ${fmt(m.grundlast)} tokens on every step**, measured exactly. It is read again with every tool call.\n\n`,
  );
  md += L("## Sparvorschläge (nichts wird gelöscht, alles lässt sich zurücknehmen)\n\n", "## Proposals (nothing is deleted, everything can be undone)\n\n");
  if (v.konnektoren.length) {
    const summe = v.konnektoren.reduce((s, x) => s + x.werkzeuge * TOKENS_JE_WERKZEUGNAME, 0);
    const n = v.konnektoren.length;
    const liste = v.konnektoren.map((x) => `${x.name} (${x.werkzeuge} ${x.werkzeuge === 1 ? L("Werkzeug", "tool") : L("Werkzeuge", "tools")})`).join(", ");
    md += L(
      `- **konnektoren:** ${n} ${n === 1 ? "Konnektor wurde" : "Konnektoren wurden"} in ${tage} Tagen nie benutzt, ca. ${fmt(summe)} Tokens je Schritt (geschätzt). Ausgeschaltet wird nur in diesem Ordner: ${liste}.\n`,
      `- **konnektoren:** ${n} ${n === 1 ? "connector was" : "connectors were"} never used in ${tage} days, about ${fmt(summe)} tokens per step (estimate). Switched off in this folder only: ${liste}.\n`,
    );
  }
  const sbJetzt = String(einst.skillListingBudgetFraction ?? L("Standard 0,01", "default 0.01"));
  const acJetzt = String(einst.autoCompactWindow ?? L("Standard", "default"));
  if (v.hebel.includes("skill_budget")) md += L(
    `- **skill_budget:** Skill-Liste kürzen (skillListingBudgetFraction ${ZIEL_SKILL_BUDGET}, jetzt ${sbJetzt}). Gemessen bis −7.100 Tokens je Schritt; die Trefferquote beim Laden von Skills blieb im Test gleich.\n`,
    `- **skill_budget:** shorten the skill listing (skillListingBudgetFraction ${ZIEL_SKILL_BUDGET}, now ${sbJetzt}). Measured up to −7,100 tokens per step; skill hit rate stayed the same in tests.\n`,
  );
  if (v.hebel.includes("zusammenfassen")) md += L(
    `- **zusammenfassen:** früher zusammenfassen (autoCompactWindow ${fmt(ZIEL_ZUSAMMENFASSEN)}, jetzt ${acJetzt}). Geschätzt −6 bis −11 % Kosten; Nachteil: Details früherer Schritte gehen eher verloren.\n`,
    `- **zusammenfassen:** compact earlier (autoCompactWindow ${fmt(ZIEL_ZUSAMMENFASSEN)}, now ${acJetzt}). Estimated −6 to −11 % cost; downside: details of earlier steps are lost sooner.\n`,
  );
  if (v.hebel.includes("sparregel")) md += L(
    `- **sparregel:** kurze Arbeitsregel in die persönliche CLAUDE.md (neue Sitzung bei neuem Thema, Aufrufe bündeln, Ausgaben filtern, Bildausschnitte).\n`,
    `- **sparregel:** a short working rule in your personal CLAUDE.md (new session for a new topic, batch calls, filter output, crop images).\n`,
  );
  for (const g of v.grund) md += L("- Hinweis: ", "- Note: ") + g + "\n";
  if (!v.hebel.length) md += L("- Alle Hebel sind schon umgesetzt.\n", "- All levers are already in place.\n");
  md += L("\nUmsetzen: Werkzeug **sparen** (alle Vorschläge oder einzelne Hebel).\n\n## Letzte 14 Tage\n\n", "\nApply: tool **sparen** (all proposals or single levers).\n\n## Last 14 days\n\n") + kennzahlTabelle(k);
  if (k.langeSitzungenAnteil > 0.2) md += L("\nViele Sitzungen werden sehr lang. Ein Thema je Sitzung spart am meisten.\n", "\nMany sessions get very long. One topic per session saves the most.\n");
  return md;
}

function aenderungsText(a: Vorgang["aenderungen"][number]): string {
  if (a.hinzugefuegt) return L("ausgeschaltet in diesem Ordner: ", "switched off in this folder: ") + a.hinzugefuegt.join(", ");
  if (a.hebel === "sparregel") return L("Regelblock in die CLAUDE.md eingefügt", "rule block added to CLAUDE.md");
  return `${a.schluessel} ${String(a.vorher ?? L("Standard", "default"))} → ${String(a.nachher)}`;
}

export async function sparen(ordner: string, gewaehlt?: Hebel[]): Promise<string> {
  const vor = await messlauf(ordner);
  if (vor.fehler) return L("Messung vor dem Sparen fehlgeschlagen: ", "Measurement before saving failed: ") + vor.fehler + L(" Nichts geändert.", " Nothing changed.");
  const v = vorschlagen(vor, 30);
  const hebel = (gewaehlt?.length ? gewaehlt : v.hebel).filter((h) => HEBEL.includes(h));
  if (hebel.includes("konnektoren") && !v.konnektoren.length) hebel.splice(hebel.indexOf("konnektoren"), 1);
  if (!hebel.length) {
    return L("Nichts zu tun: Die gewählten Hebel sind schon umgesetzt oder es gibt keine Vorschläge.", "Nothing to do: the chosen levers are already in place or there are no proposals.")
      + (v.grund.length ? " " + v.grund.join(" ") : "");
  }
  const id = new Date().toISOString().replace(/[:.]/g, "-");
  const bestand = bestandsaufnahme(id);
  const vorgang: Vorgang = {
    id, datum: jetztLokal(), ordner, sicherung: bestand.ordner,
    pruefsummenVorher: bestand.pruefsummen, aenderungen: [], grundlastVorher: vor.grundlast,
  };
  // Every change is logged before it is written (see anwenden), so undo always works.
  const aenderungen = await anwenden(hebel, ordner, v.konnektoren.map((k) => k.name), (a) => {
    vorgang.aenderungen.push(a);
    vorgangSpeichern(vorgang);
  });
  if (!aenderungen.length) return L("Nichts zu tun: Die gewählten Hebel sind schon umgesetzt. Vergleichspunkt bleibt unverändert.", "Nothing to do: the chosen levers are already in place. The comparison point stays as it is.");
  const nach = await grundlastMessen(ordner, L("nach Sparen", "after saving"));
  vorgang.grundlastNachher = nach.grundlast;
  vorgangSpeichern(vorgang);
  stichtagSetzen(L("Sparen ", "Saving ") + vorgang.datum);
  let md = L(`# Gespart (${vorgang.datum})\n\n`, `# Saved (${vorgang.datum})\n\n`);
  md += aenderungen.map((a) => `- **${a.hebel}:** ${aenderungsText(a)}`).join("\n") + "\n";
  if (nach.grundlast) md += L(
    `\n**Grundlast: ${fmt(vor.grundlast)} → ${fmt(nach.grundlast)} Tokens je Schritt (${aend(vor.grundlast, nach.grundlast)})**, exakt gemessen.\n`,
    `\n**Baseline: ${fmt(vor.grundlast)} → ${fmt(nach.grundlast)} tokens per step (${aend(vor.grundlast, nach.grundlast)})**, measured exactly.\n`,
  );
  md += L(
    `\nWirkt ab der nächsten Sitzung (laufende Sitzungen bitte neu starten). Bestandsaufnahme und Sicherung: ${bestand.ordner}\nVorgang: ${id}. Zurücknehmen mit dem Werkzeug **rueckgaengig**. Der Vergleichspunkt für **vergleich** ist jetzt gesetzt.\n`,
    `\nTakes effect from the next session (please restart running sessions). Inventory and backup: ${bestand.ordner}\nRun: ${id}. Undo with the tool **rueckgaengig**. The comparison point for **vergleich** is now set.\n`,
  );
  return md;
}

export function vergleich(tage = 14): string {
  const s = stichtagLesen();
  if (!s) return L("Noch kein Vergleichspunkt gesetzt. Erst **sparen** ausführen oder mit **stichtag** einen Vergleichspunkt setzen.", "No comparison point yet. Run **sparen** first or set one with **stichtag**.");
  const p = leseProtokolle(s.zeit - tage * TAG);
  const vorher = kennzahlen(imZeitraum(p, s.zeit - tage * TAG, s.zeit));
  const nachher = kennzahlen(imZeitraum(p, s.zeit, Date.now()));
  let md = L(
    `# Token-Vergleich (${jetztLokal()})\n\nVergleichspunkt: ${zeitpunkt(new Date(s.zeit))} (${s.anlass}). Vorher: ${tage} Tage davor. Jede Sitzung zählt nach ihrem Beginn, jeder Aufruf nur einmal.\n\n`,
    `# Token comparison (${jetztLokal()})\n\nComparison point: ${zeitpunkt(new Date(s.zeit))} (${s.anlass}). Before: the ${tage} days prior. Each session counts by its start, each call only once.\n\n`,
  );
  md += kennzahlTabelle(vorher, nachher);
  const v = verlauf().slice(-8);
  if (v.length) {
    md += L("\n## Grundlast (exakt gemessen)\n\n| Datum | Ordner | Tokens je Schritt | Anlass |\n", "\n## Baseline (measured exactly)\n\n| Date | Folder | Tokens per step | Reason |\n")
      + "|---|---|---|---|\n" + v.map((e) => `| ${e.datum} | ${e.ordner} | ${fmt(e.grundlast)} | ${e.anlass} |`).join("\n") + "\n";
  }
  md += L(
    "\nWichtigste Zahl: Kosten je Aufruf. Einheiten nach Verhältnis der API-Listenpreise (Eingang 1, Cache lesen 0,1, Cache schreiben 1,25 bzw. 2, Ausgabe 5).\n",
    "\nKey figure: cost per call. Units follow the ratio of API list prices (input 1, cache read 0.1, cache write 1.25 or 2, output 5).\n",
  );
  if (nachher.aufrufe < 500) md += L(
    `Noch nicht belastbar: seit dem Vergleichspunkt erst ${fmt(nachher.aufrufe)} Aufrufe (empfohlen ab 500).\n`,
    `Not reliable yet: only ${fmt(nachher.aufrufe)} calls since the comparison point (500 recommended).\n`,
  );
  const ordner = join(DATA_DIR, "berichte");
  if (!existsSync(ordner)) mkdirSync(ordner, { recursive: true });
  const pfad = join(ordner, `vergleich-${new Date().toISOString().slice(0, 10)}.md`);
  schreibeAtomar(pfad, md);
  return md + L("\nBericht gespeichert: ", "\nReport saved: ") + pfad + "\n" + sternHinweis(vorher, nachher);
}

// Shown once only, after the first reliable comparison that shows a saving. Only a link: the
// user decides whether to star; tokenspAIre never touches a GitHub account.
const REPO_URL = "https://github.com/backsAIde/tokenspAIre";
export function sternHinweis(vorher: Kennzahlen, nachher: Kennzahlen): string {
  if (nachher.aufrufe < 500 || !vorher.kostenJeAufruf || !(nachher.kostenJeAufruf < vorher.kostenJeAufruf)) return "";
  const merker = datei("stern-hinweis.json");
  if (existsSync(merker)) return "";
  schreibeAtomar(merker, JSON.stringify({ gezeigt: jetztLokal() }));
  return L(
    `\ntokenspAIre hat dir geholfen? Ein Stern auf GitHub hilft anderen, es zu finden: ${REPO_URL} (dieser Hinweis kommt nur einmal)\n`,
    `\nDid tokenspAIre help you? A star on GitHub helps others find it: ${REPO_URL} (this note appears only once)\n`,
  );
}

export function vorgangsListe(): string {
  const alle = vorgaenge();
  if (!alle.length) return L("Noch keine Spar-Vorgänge.", "No savings runs yet.");
  return alle.map((v) => `- ${v.id} (${v.datum}, ${v.ordner}): ${v.aenderungen.map((a) => a.hebel).join(", ") || L("keine Änderung", "no change")}${v.zurueckgenommen?.length ? L(", zurückgenommen: ", ", undone: ") + v.zurueckgenommen.flatMap((z) => z.hebel).join(", ") : ""}`).join("\n");
}
