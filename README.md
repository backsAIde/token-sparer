<h1 align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/schriftzug-dunkel.svg"><img src="docs/schriftzug-hell.svg" alt="tokenspAIre" width="720"></picture></h1>

<p align="center"><b>Measure first, then save: lower the token usage of Claude Code.</b><br>Zuerst messen, dann sparen: weniger Token-Verbrauch in Claude Code.</p>

**Deutsch** · [English](#english)

Ein MCP-Server für Claude Code. Er misst, wofür Tokens draufgehen, setzt Sparhebel um und vergleicht den Verbrauch vorher und nachher. Gelöscht wird nichts. Vor jeder Änderung macht er eine Bestandsaufnahme, und alles lässt sich zurücknehmen.

Gemessen am eigenen Arbeitsplatz (Dezember 2026): Die Grundlast sank von **88.582 auf 66.040 Tokens je Schritt (−25 %, ein Viertel)**. Hintergrund und alle Messungen stehen in `docs/ERGEBNISSE.md`.

Der Name: „spare“ heißt auf Englisch einsparen, und das AI steht für die KI, die weniger verbrauchen soll. Bis Version 1.1.0 hieß das Projekt Token-Sparer.

## Was er kann

| Werkzeug | Was es tut |
|---|---|
| `analyse` | Misst die Grundlast exakt, findet Konnektoren, die nie benutzt wurden, und zeigt Sparvorschläge. Ändert nichts. |
| `sparen` | Setzt die Vorschläge um: vorher Bestandsaufnahme und Sicherung, danach eine neue Messung. |
| `rueckgaengig` | Nimmt einen Spar-Vorgang ganz oder einzelne Hebel zurück. |
| `vergleich` | Vergleicht den Verbrauch vor und nach dem Vergleichspunkt und speichert den Bericht. |
| `stichtag` | Setzt den Vergleichspunkt auf jetzt, z. B. nach eigenen Umstellungen. |
| `grundlast` | Misst die Grundlast per kurzem Testlauf und speichert sie im Verlauf. |
| `einlesen` | Zeigt, was Claude immer einliest: CLAUDE.md samt Importen und das Gedächtnis (MEMORY.md) mit der Grenze von 200 Zeilen bzw. 25 KB. Ändert nichts. |

Schrägstrich-Befehle: `/mcp__tokenspaire__analyse`, `…__sparen`, `…__vergleich`, `…__rueckgaengig`. Man kann auch einfach schreiben: „mach einen Token-Vergleich“.

## Die Sparhebel

- **konnektoren:** Konnektoren, die in 30 Tagen nie benutzt wurden, nur im aktuellen Ordner ausschalten (`~/.claude.json` → `projects[…].disabledMcpServers`). Voraussetzung ist ein Verlauf von mindestens 10 Sitzungen über 7 Tage.
- **skill_budget:** Skill-Liste kürzen (`skillListingBudgetFraction: 0.0025`). Im Test blieb die Trefferquote beim Laden von Skills gleich.
- **zusammenfassen:** Früher zusammenfassen (`autoCompactWindow: 250000`).
- **sparregel:** Kurzer Regelblock in der persönlichen `~/.claude/CLAUDE.md`. Er wird nicht eingefügt, wenn dort schon eine eigene Regel „Token-Sparen“ steht.

Strengere eigene Werte werden nie gelockert.

## Sicherheit und Datenschutz

- Läuft nur lokal (stdio), ohne Netzwerk und ohne Telemetrie.
- Aus den Sitzungsprotokollen liest er nur Verbrauchszahlen, Zeitstempel und Werkzeugnamen, nie Inhalte.
- Er ändert nur die oben genannten Einträge. Sicherungen bleiben lokal in `~/.tokenspaire/sicherungen/`; die Einstellungsdateien können Zugangsschlüssel enthalten, darum wird ihr Inhalt nie ausgegeben.
- Zurücknehmen setzt nur die protokollierten Werte zurück. Was der Nutzer später selbst geändert hat, bleibt unberührt.
- Jede Grundlast-Messung (`analyse`, `sparen`, `grundlast`) ist ein echter kurzer Claude-Code-Aufruf: Er verbraucht etwa so viele Tokens wie die Grundlast (rund 60.000) und schickt dasselbe an Anthropic wie jede normale Sitzung (Systemanweisungen samt CLAUDE.md, die Nachricht „Antworte nur mit: OK“). `vergleich`, `stichtag` und `rueckgaengig` laufen komplett lokal.
- tokenspAIre ist ein unabhängiges Projekt und steht in keiner Verbindung zu Anthropic. „Claude“ und „Claude Code“ sind Namen von Anthropic und werden hier nur beschreibend verwendet.

## Installation

Voraussetzungen: Claude Code 2.1.271 oder neuer, Node.js 20 oder neuer.

**Als Plugin (empfohlen), zwei Befehle im Terminal:**

```
claude plugin marketplace add backsAIde/tokenspAIre
claude plugin install tokenspaire@tokenspaire
```

Oder in Claude Code: `/plugin install tokenspaire --marketplace backsAIde/tokenspAIre`. Danach eine neue Sitzung starten und einfach schreiben: „tokenspAIre: analyse“. Als Befehl: `/` tippen und „analyse“ eingeben, Claude Code schlägt ihn vor (`/mcp__plugin_tokenspaire_tokenspaire__analyse`, bei Installation von Hand `/mcp__tokenspaire__analyse`).

**Von Claude einrichten lassen:** In Claude Code schreiben: „Richte tokenspAIre nach https://github.com/backsAIde/tokenspAIre/blob/main/SETUP.md ein.“ Die [SETUP.md](SETUP.md) ist eine Schritt-für-Schritt-Anleitung, der Claude selbst folgt, mit Prüfung am Ende.

**Von Hand:**

```
git clone https://github.com/backsAIde/tokenspAIre.git tokenspAIre
claude mcp add --scope user tokenspaire -- node /pfad/zu/tokenspAIre/dist/server.mjs
```

**Umstieg von Token-Sparer (bis 1.1.0):** Altes Plugin entfernen, neues installieren. Sicherungen und Spar-Vorgänge bleiben erhalten und lassen sich weiter zurücknehmen, tokenspAIre liest sie aus dem bisherigen Ordner `~/.token-sparer/`.

```
claude plugin uninstall token-sparer@token-sparer
claude plugin marketplace remove token-sparer
claude plugin marketplace add backsAIde/tokenspAIre
claude plugin install tokenspaire@tokenspaire
```

Sprache: Die Ausgaben sind Deutsch oder Englisch und folgen dem System. Fest einstellen mit der Plugin-Einstellung „Language / Sprache“ (`/plugin configure tokenspaire@tokenspaire`) oder der Umgebungsvariable `TOKENSPAIRE_LANG=de` bzw. `en` (der alte Name `TOKEN_SPARER_LANG` gilt weiter).

Handbuch (PDF, Deutsch und Englisch, mit Bildern): bei jedem [Release](https://github.com/backsAIde/tokenspAIre/releases) angehängt.

Entfernen: Erst `rueckgaengig` für alle Vorgänge, dann `claude plugin uninstall tokenspaire@tokenspaire` (bzw. `claude mcp remove --scope user tokenspaire`). Die Daten liegen in `~/.tokenspaire/` (bei Umstieg von Token-Sparer weiter in `~/.token-sparer/`).

## Kosteneinheiten

Die Vergleiche rechnen nach dem Verhältnis der API-Listenpreise: Eingang 1, Cache lesen 0,1, Cache schreiben 1,25 (5 Min.) bzw. 2 (1 Std.), Ausgabe 5. Wie ein Abo-Kontingent genau zählt, ist nicht öffentlich. Die Richtung der Ersparnis gilt trotzdem.

## Entwicklung

Node.js 23.6 oder neuer (läuft TypeScript direkt). `npm install` · `npm test` (Tests in einem Wegwerf-Ordner, nie an echten Dateien) · `npm run check` (Typprüfung) · `npm run build` (baut `plugin/dist/server.mjs` und die Lizenzhinweise der gebündelten Pakete; der Plugin-Ordner ist `plugin/`) · `node test/mcp-probe.ts <ordner>` (Probe über das echte MCP-Protokoll, startet Claude Code).

Geprüft mit eigenen Tests auf Windows, macOS und Linux (GitHub Actions), einer Codex-Durchsicht und SonarCloud (Quality Gate bestanden). Änderungen: [CHANGELOG.md](CHANGELOG.md).

## Lizenz

MIT, siehe [LICENSE](LICENSE). Frei nutzbar, veränderbar und weitergebbar, auch gewerblich. Ohne Gewähr. Ein Projekt aus dem Umfeld von [backsAIde](https://backsAIde.de).

**Hat dir tokenspAIre geholfen?** Ein ⭐ Stern oben rechts auf dieser Seite hilft anderen, es zu finden.

---

## English

tokenspAIre is a token saver for Claude Code: an MCP server that measures where tokens go, reduces the baseline context, applies savings levers and compares usage before and after. Nothing is deleted. It takes an inventory before every change, and everything can be undone.

Measured on the author's machine (December 2026): baseline dropped from **88,582 to 66,040 tokens per step (−25 %, one quarter)**.

The name: to *spare* tokens, with the *AI* that should use fewer of them. Up to version 1.1.0 the project was called Token-Sparer ("Sparer" is German for saver).

Tools:
- `analyse`: exact baseline, never-used connectors, proposals. Read-only.
- `sparen`: apply proposals with inventory and backup first, measurement after.
- `rueckgaengig`: undo a run, fully or per lever.
- `vergleich`: before/after report.
- `stichtag`: set the comparison point to now.
- `grundlast`: exact baseline measurement.
- `einlesen`: shows what Claude always reads in: CLAUDE.md with its imports and the memory (MEMORY.md) with its limit of 200 lines or 25 KB. Read-only.

Levers:
- **konnektoren:** connectors unused for 30 days, switched off for the current folder only.
- **skill_budget:** `skillListingBudgetFraction: 0.0025`.
- **zusammenfassen:** `autoCompactWindow: 250000`.
- **sparregel:** a short rule block in `~/.claude/CLAUDE.md`.

Stricter user values are never loosened.

Local only (stdio). No network, no telemetry. Transcripts are read for usage numbers, timestamps and tool names only, never content. Each baseline measurement is a real short Claude Code run (about 60,000 tokens of quota). Independent project, not affiliated with Anthropic.

Requirements: Claude Code 2.1.271 or newer, Node.js 20 or newer.

Install as a plugin (recommended):

```
claude plugin marketplace add backsAIde/tokenspAIre
claude plugin install tokenspaire@tokenspaire
```

Or inside Claude Code: `/plugin install tokenspaire --marketplace backsAIde/tokenspAIre`. Then start a new session and just write "tokenspAIre: analyse". As a command: type `/` and "analyse", Claude Code suggests it (`/mcp__plugin_tokenspaire_tokenspaire__analyse`, or `/mcp__tokenspaire__analyse` for a manual install).

Let Claude set it up: tell Claude Code "Set up tokenspAIre following https://github.com/backsAIde/tokenspAIre/blob/main/SETUP.md". [SETUP.md](SETUP.md) is a step-by-step guide Claude follows on its own, with a check at the end.

By hand: `git clone https://github.com/backsAIde/tokenspAIre.git tokenspAIre`, then `claude mcp add --scope user tokenspaire -- node /path/to/tokenspAIre/dist/server.mjs`.

Moving from Token-Sparer (up to 1.1.0): remove the old plugin, install the new one. Backups and savings runs are kept and can still be undone; tokenspAIre reads them from the old folder `~/.token-sparer/`.

```
claude plugin uninstall token-sparer@token-sparer
claude plugin marketplace remove token-sparer
claude plugin marketplace add backsAIde/tokenspAIre
claude plugin install tokenspaire@tokenspaire
```

Language: output is German or English and follows the system. Set it with the plugin option "Language / Sprache" or `TOKENSPAIRE_LANG=en` / `de` (the old name `TOKEN_SPARER_LANG` still works). Tool and lever names stay German (`sparen` = save, `rueckgaengig` = undo, `vergleich` = compare, `grundlast` = baseline).

Manual (PDF, English and German, with pictures): attached to every [release](https://github.com/backsAIde/tokenspAIre/releases).

Uninstall: first `rueckgaengig` for every run, then `claude plugin uninstall tokenspaire@tokenspaire` (or `claude mcp remove --scope user tokenspaire`). Data lives in `~/.tokenspaire/` (or in `~/.token-sparer/` after moving from Token-Sparer).

Checked with its own tests on Windows, macOS and Linux (GitHub Actions), a Codex review and SonarCloud (quality gate passed). Changes: [CHANGELOG.md](CHANGELOG.md).

License: MIT, see [LICENSE](LICENSE). Free to use, change and share, also commercially. No warranty. A project from the [backsAIde](https://backsAIde.de) family.

**Did tokenspAIre help you?** A ⭐ star at the top right of this page helps others find it.
