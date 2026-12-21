// Analysis, savings run and before/after comparison, rendered as short German Markdown.
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { SETTINGS, datei, leseJson, schreibeAtomar, jetztLokal, DATA_DIR } from "./daten.ts";
// Callers pass `ordner` already validated by projektOrdner() (exact key from ~/.claude.json).
import { leseProtokolle, kennzahlen, imZeitraum, aufrufeVonServer, type Kennzahlen } from "./protokolle.ts";
import { messlauf, grundlastMessen, verlauf, type Messung } from "./messen.ts";
import { HEBEL, ZIEL_SKILL_BUDGET, ZIEL_ZUSAMMENFASSEN, anwenden, bestandsaufnahme, vorgangSpeichern, vorgaenge, sparregelVorhanden, type Hebel, type Vorgang } from "./hebel.ts";

export const EIGENER_NAME = "token-sparer";
const TAG = 864e5;
// Measured 21.12.2026: about 31 tokens of baseline per deferred tool name.
const TOKENS_JE_WERKZEUGNAME = 31;

const fmt = (n: number): string => Math.round(n).toLocaleString("de-DE");
const pct = (n: number): string => (n * 100).toFixed(1).replace(".", ",") + " %";
const aend = (a: number, b: number): string => {
  if (!a || !b) return "–";
  const d = ((b - a) / a) * 100;
  return (d >= 0 ? "+" : "") + d.toFixed(1).replace(".", ",") + " %";
};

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
      .filter((s) => s.status === "connected" && s.name !== EIGENER_NAME && aufrufeVonServer(p, s.name) === 0)
      .map((s) => ({ name: s.name, werkzeuge: s.werkzeuge }))
      .sort((a, b) => b.werkzeuge - a.werkzeuge);
  } else {
    grund.push("Für Konnektor-Vorschläge fehlt noch Verlauf (mindestens 10 Sitzungen über 7 Tage). Kein Konnektor wird abgeschaltet.");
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
    ["Haupt-Sitzungen", vorher.sitzungen, nachher?.sitzungen, false],
    ["API-Aufrufe", vorher.aufrufe, nachher?.aufrufe, false],
    ["**Kosten je Aufruf (Einheiten)**", vorher.kostenJeAufruf, nachher?.kostenJeAufruf, false],
    ["Mittlerer Kontext je Aufruf", vorher.kontextMittel, nachher?.kontextMittel, false],
    ["Start-Kontext (Median)", vorher.startMedian, nachher?.startMedian, false],
    ["Anteil Helfer an Kosten", vorher.helferAnteil, nachher?.helferAnteil, true],
    ["Antworten mit mehreren Werkzeugen", vorher.mehrfachAnteil, nachher?.mehrfachAnteil, true],
    ["Sitzungen über 300.000 Tokens", vorher.langeSitzungenAnteil, nachher?.langeSitzungenAnteil, true],
    ["Zusammenfassungen", vorher.zusammenfassungen, nachher?.zusammenfassungen, false],
    ["Cache-Brüche", vorher.brueche, nachher?.brueche, false],
  ];
  let md = nachher ? "| Kennzahl | vorher | nachher | Änderung |\n|---|---|---|---|\n" : "| Kennzahl | Wert |\n|---|---|\n";
  for (const [n, a, b, prozent] of zeilen) {
    const f = prozent ? pct : fmt;
    md += nachher ? `| ${n} | ${f(a)} | ${f(b ?? 0)} | ${prozent ? "" : aend(a, b ?? 0)} |\n` : `| ${n} | ${f(a)} |\n`;
  }
  return md;
}

export async function analyse(ordner: string, tage = 30): Promise<string> {
  const m = await grundlastMessen(ordner, "Analyse");
  if (m.fehler) return "Messung fehlgeschlagen: " + m.fehler;
  const v = vorschlagen(m, tage);
  const p = leseProtokolle(Date.now() - 14 * TAG);
  const k = kennzahlen(imZeitraum(p, Date.now() - 14 * TAG, Date.now()));
  const einst = leseJson<Record<string, unknown>>(SETTINGS, {});
  let md = `# Token-Analyse (${jetztLokal()})\n\nOrdner: ${ordner}\n\n`;
  md += `**Grundlast: ${fmt(m.grundlast)} Tokens bei jedem Schritt**, exakt gemessen. Sie wird bei jedem Werkzeugaufruf erneut gelesen.\n\n`;
  md += `## Sparvorschläge (nichts wird gelöscht, alles lässt sich zurücknehmen)\n\n`;
  if (v.konnektoren.length) {
    const summe = v.konnektoren.reduce((s, x) => s + x.werkzeuge * TOKENS_JE_WERKZEUGNAME, 0);
    const n = v.konnektoren.length;
    md += `- **konnektoren:** ${n} ${n === 1 ? "Konnektor wurde" : "Konnektoren wurden"} in ${tage} Tagen nie benutzt, ca. ${fmt(summe)} Tokens je Schritt (geschätzt). Ausgeschaltet wird nur in diesem Ordner: ${v.konnektoren.map((x) => `${x.name} (${x.werkzeuge} ${x.werkzeuge === 1 ? "Werkzeug" : "Werkzeuge"})`).join(", ")}.\n`;
  }
  if (v.hebel.includes("skill_budget")) md += `- **skill_budget:** Skill-Liste kürzen (skillListingBudgetFraction ${ZIEL_SKILL_BUDGET}, jetzt ${String(einst.skillListingBudgetFraction ?? "Standard 0,01")}). Gemessen bis −7.100 Tokens je Schritt; die Trefferquote beim Laden von Skills blieb im Test gleich.\n`;
  if (v.hebel.includes("zusammenfassen")) md += `- **zusammenfassen:** früher zusammenfassen (autoCompactWindow ${fmt(ZIEL_ZUSAMMENFASSEN)}, jetzt ${String(einst.autoCompactWindow ?? "Standard")}). Geschätzt −6 bis −11 % Kosten; Nachteil: Details früherer Schritte gehen eher verloren.\n`;
  if (v.hebel.includes("sparregel")) md += `- **sparregel:** kurze Arbeitsregel in die persönliche CLAUDE.md (neue Sitzung bei neuem Thema, Aufrufe bündeln, Ausgaben filtern, Bildausschnitte).\n`;
  for (const g of v.grund) md += `- Hinweis: ${g}\n`;
  if (!v.hebel.length) md += `- Alle Hebel sind schon umgesetzt.\n`;
  md += `\nUmsetzen: Werkzeug **sparen** (alle Vorschläge oder einzelne Hebel).\n\n## Letzte 14 Tage\n\n` + kennzahlTabelle(k);
  if (k.langeSitzungenAnteil > 0.2) md += `\nViele Sitzungen werden sehr lang. Ein Thema je Sitzung spart am meisten.\n`;
  return md;
}

export async function sparen(ordner: string, gewaehlt?: Hebel[]): Promise<string> {
  const vor = await messlauf(ordner);
  if (vor.fehler) return "Messung vor dem Sparen fehlgeschlagen: " + vor.fehler + " Nichts geändert.";
  const v = vorschlagen(vor, 30);
  const hebel = (gewaehlt?.length ? gewaehlt : v.hebel).filter((h) => HEBEL.includes(h));
  if (hebel.includes("konnektoren") && !v.konnektoren.length) hebel.splice(hebel.indexOf("konnektoren"), 1);
  if (!hebel.length) return "Nichts zu tun: Die gewählten Hebel sind schon umgesetzt oder es gibt keine Vorschläge." + (v.grund.length ? " " + v.grund.join(" ") : "");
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
  if (!aenderungen.length) return "Nichts zu tun: Die gewählten Hebel sind schon umgesetzt. Vergleichspunkt bleibt unverändert.";
  const nach = await grundlastMessen(ordner, "nach Sparen");
  vorgang.grundlastNachher = nach.grundlast;
  vorgangSpeichern(vorgang);
  stichtagSetzen("Sparen " + vorgang.datum);
  let md = `# Gespart (${vorgang.datum})\n\n`;
  md += aenderungen.map((a) => `- **${a.hebel}:** ${a.hinzugefuegt ? "ausgeschaltet in diesem Ordner: " + a.hinzugefuegt.join(", ") : a.hebel === "sparregel" ? "Regelblock in die CLAUDE.md eingefügt" : `${a.schluessel} ${String(a.vorher ?? "Standard")} → ${String(a.nachher)}`}`).join("\n") + "\n";
  if (nach.grundlast) md += `\n**Grundlast: ${fmt(vor.grundlast)} → ${fmt(nach.grundlast)} Tokens je Schritt (${aend(vor.grundlast, nach.grundlast)})**, exakt gemessen.\n`;
  md += `\nWirkt ab der nächsten Sitzung (laufende Sitzungen bitte neu starten). Bestandsaufnahme und Sicherung: ${bestand.ordner}\nVorgang: ${id}. Zurücknehmen mit dem Werkzeug **rueckgaengig**. Der Vergleichspunkt für **vergleich** ist jetzt gesetzt.\n`;
  return md;
}

export function vergleich(tage = 14): string {
  const s = stichtagLesen();
  if (!s) return "Noch kein Vergleichspunkt gesetzt. Erst **sparen** ausführen oder mit **stichtag** einen Vergleichspunkt setzen.";
  const p = leseProtokolle(s.zeit - tage * TAG);
  const vorher = kennzahlen(imZeitraum(p, s.zeit - tage * TAG, s.zeit));
  const nachher = kennzahlen(imZeitraum(p, s.zeit, Date.now()));
  let md = `# Token-Vergleich (${jetztLokal()})\n\nVergleichspunkt: ${new Date(s.zeit).toLocaleString("de-DE").slice(0, -3)} (${s.anlass}). Vorher: ${tage} Tage davor. Jede Sitzung zählt nach ihrem Beginn, jeder Aufruf nur einmal.\n\n`;
  md += kennzahlTabelle(vorher, nachher);
  const v = verlauf().slice(-8);
  if (v.length) md += `\n## Grundlast (exakt gemessen)\n\n| Datum | Ordner | Tokens je Schritt | Anlass |\n|---|---|---|---|\n` + v.map((e) => `| ${e.datum} | ${e.ordner} | ${fmt(e.grundlast)} | ${e.anlass} |`).join("\n") + "\n";
  md += `\nWichtigste Zahl: Kosten je Aufruf. Einheiten nach Verhältnis der API-Listenpreise (Eingang 1, Cache lesen 0,1, Cache schreiben 1,25 bzw. 2, Ausgabe 5).\n`;
  if (nachher.aufrufe < 500) md += `Noch nicht belastbar: seit dem Vergleichspunkt erst ${fmt(nachher.aufrufe)} Aufrufe (empfohlen ab 500).\n`;
  const ordner = join(DATA_DIR, "berichte");
  if (!existsSync(ordner)) mkdirSync(ordner, { recursive: true });
  const pfad = join(ordner, `vergleich-${new Date().toISOString().slice(0, 10)}.md`);
  schreibeAtomar(pfad, md);
  return md + `\nBericht gespeichert: ${pfad}\n`;
}

export function vorgangsListe(): string {
  const alle = vorgaenge();
  if (!alle.length) return "Noch keine Spar-Vorgänge.";
  return alle.map((v) => `- ${v.id} (${v.datum}, ${v.ordner}): ${v.aenderungen.map((a) => a.hebel).join(", ") || "keine Änderung"}${v.zurueckgenommen?.length ? ", zurückgenommen: " + v.zurueckgenommen.flatMap((z) => z.hebel).join(", ") : ""}`).join("\n");
}
