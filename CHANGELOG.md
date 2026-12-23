# Changelog

## 2.1.1 (2026-12-23)

**Deutsch**

- `einlesen` erkennt Importe mit Satzzeichen dahinter (etwa „(siehe @regel.md).“) jetzt ohne aufwendige Mustersuche. Das Ergebnis ist gleich, nur bei sehr langen Wörtern schneller (Hinweis aus der SonarCloud-Prüfung).
- Sonst keine Änderung. Vorhandene Sicherungen und Spar-Vorgänge bleiben unberührt.

**English**

- `einlesen` now trims punctuation after imports (such as "(siehe @regel.md).") without a backtracking pattern. Same result, only faster on very long words (finding from the SonarCloud check).
- No other change. Existing backups and savings runs are left untouched.

## 2.1.0 (2026-12-23)

**Deutsch**

- Neues Werkzeug `einlesen`: zeigt, was Claude bei jedem Schritt einliest. Das sind die CLAUDE.md-Dateien samt Importen (Zeilen, Zeichen, Kommentarzeilen, die nichts kosten) und das Gedächtnis MEMORY.md mit der Grenze von 200 Zeilen oder 25 KB. Einträge jenseits der Grenze werden einzeln genannt. Ändert nichts.
- Die Einrichtung fragt am Ende, ob Updates automatisch kommen sollen.
- Bestehende Installationen: `claude plugin marketplace update tokenspaire`, dann `claude plugin update tokenspaire@tokenspaire`. Automatisch geht es danach über `/plugin` → Marketplaces → tokenspaire → automatische Updates.
- An Messung, Sparen und Zurücknehmen ändert sich nichts. Vorhandene Sicherungen und Spar-Vorgänge bleiben unberührt.

**English**

- New tool `einlesen`: shows what Claude reads in at every step. That is the CLAUDE.md files with their imports (lines, characters, comment lines that cost nothing) and the memory MEMORY.md with its limit of 200 lines or 25 KB. Entries beyond the limit are listed one by one. Read-only.
- Setup now asks at the end whether updates should arrive automatically.
- Existing installs: `claude plugin marketplace update tokenspaire`, then `claude plugin update tokenspaire@tokenspaire`. To get them automatically: `/plugin` → Marketplaces → tokenspaire → auto-update.
- No change to measuring, saving or undoing. Existing backups and savings runs are left untouched.

## 2.0.2 (2026-12-22)

**Deutsch**

- Das Plugin liegt jetzt im eigenen Ordner `plugin/` (Server, README, Lizenz, Symbol). Beim Installieren lädt Claude Code dadurch keine Pakete mehr nach. Vorbereitung für das Claude-Verzeichnis.
- Einmaliger Hinweis mit Link zur GitHub-Seite, nach dem ersten belastbaren Vergleich, der eine Ersparnis zeigt. tokenspAIre greift dabei nie auf ein GitHub-Konto zu.
- Von Hand installiert: Der bisherige Pfad `dist/server.mjs` funktioniert weiter.
- An Messung, Sparen und Zurücknehmen ändert sich nichts. Vorhandene Sicherungen und Spar-Vorgänge bleiben unberührt.

**English**

- The plugin now lives in its own folder `plugin/` (server, README, licence, icon). Claude Code no longer installs packages when the plugin is installed. Preparation for the Claude directory.
- A one-time note with a link to the GitHub page, after the first reliable comparison that shows a saving. tokenspAIre never touches a GitHub account.
- Installed by hand: the old path `dist/server.mjs` keeps working.
- No change to measuring, saving or undoing. Existing backups and savings runs are left untouched.

## 2.0.1 (2026-12-22)

**Deutsch**

- Schreibweise überall „tokenspAIre“: klein, mit großem AI (Ausgaben, Handbuch, README, Plugin-Anzeige).
- Neuer Schriftzug im Strichstil von backsAIde, im Handbuch-Titel, in der README und auf der Webseite.
- Repository-Adresse jetzt `github.com/backsAIde/tokenspAIre`. Ergebnis der Messung in der README: ein Viertel weniger (−25 %).
- An der Funktion ändert sich nichts. Vorhandene Sicherungen, Spar-Vorgänge und Regelblöcke werden weiter erkannt.

**English**

- Name spelled "tokenspAIre" everywhere: lowercase with a capital AI (output, handbook, README, plugin display).
- New wordmark in backsAIde's stroke style, in the handbook title, the README and on the website.
- Repository address is now `github.com/backsAIde/tokenspAIre`. Measured result in the README: one quarter less (−25 %).
- No change in function. Existing backups, savings runs and rule blocks are still recognised.

## 2.0.0 (2026-12-21)

**Deutsch**

- Neuer Name: **TokenspAIre** (bisher Token-Sparer). Neues Repository `backsAIde/tokenspaire`, Plugin `tokenspaire@tokenspaire`, Werkzeuge `mcp__plugin_tokenspaire_tokenspaire__…`. Die alte GitHub-Adresse leitet weiter.
- Umstieg: altes Plugin `token-sparer` entfernen, `tokenspaire` installieren (Befehle in README und SETUP.md). Sicherungen und Spar-Vorgänge im bisherigen Ordner `~/.token-sparer/` werden weiter benutzt und lassen sich zurücknehmen; neue Installationen legen `~/.tokenspaire/` an.
- Umgebungsvariablen heißen jetzt `TOKENSPAIRE_…`; die alten Namen `TOKEN_SPARER_…` gelten weiter.
- Ein Regelblock, den eine frühere Version in die CLAUDE.md geschrieben hat, wird weiter erkannt und beim Zurücknehmen entfernt.
- Der eigene Server wird unter altem und neuem Namen nie zum Abschalten vorgeschlagen.
- Schriftzug mit hervorgehobenem AI in README, Handbuch und Video.

**English**

- New name: **TokenspAIre** (formerly Token-Sparer). New repository `backsAIde/tokenspaire`, plugin `tokenspaire@tokenspaire`, tools `mcp__plugin_tokenspaire_tokenspaire__…`. The old GitHub address redirects.
- Moving over: remove the old plugin `token-sparer`, install `tokenspaire` (commands in README and SETUP.md). Backups and savings runs in the old folder `~/.token-sparer/` keep being used and can still be undone; new installs create `~/.tokenspaire/`.
- Environment variables are now named `TOKENSPAIRE_…`; the old names `TOKEN_SPARER_…` still work.
- A rule block an earlier version wrote into CLAUDE.md is still recognised and removed on undo.
- The server itself is never proposed for switching off, under its old or new name.
- Wordmark with highlighted AI in README, manual and video.

## 1.1.0 (2026-12-21)

**Deutsch**

- Ausgaben auf Deutsch und Englisch, folgen der Systemsprache; fest einstellbar über die Plugin-Einstellung „Language / Sprache“ oder `TOKEN_SPARER_LANG`.
- Installation als Claude-Code-Plugin mit zwei Befehlen (`claude plugin marketplace add backsAIde/token-sparer`, `claude plugin install token-sparer@token-sparer`).
- Ein gebündeltes `dist/server.mjs`: läuft ab Node.js 20, ohne `npm install`. Lizenzhinweise der gebündelten Pakete in `dist/THIRD-PARTY-NOTICES.txt`.
- `SETUP.md`: Anleitung, mit der Claude den Token-Sparer selbst einrichtet und prüft.
- Handbuch als PDF, Deutsch und Englisch, mit Bildern (am Release).
- Tests laufen bei jedem Push auf Windows, macOS und Linux.
- Ohne Ordnerangabe nimmt die Analyse den Projektordner der Sitzung.
- Die Sparregel erkennt auch einen englischen Regelblock und wird nicht doppelt eingetragen.

**English**

- Output in German and English, following the system language; set it with the plugin option "Language / Sprache" or `TOKEN_SPARER_LANG`.
- Install as a Claude Code plugin with two commands.
- One bundled `dist/server.mjs`: runs on Node.js 20 or newer, no `npm install`. Licence notices of the bundled packages in `dist/THIRD-PARTY-NOTICES.txt`.
- `SETUP.md`: a guide Claude follows to set up and check Token-Sparer on its own.
- Manual as PDF, English and German, with pictures (attached to the release).
- Tests run on Windows, macOS and Linux on every push.
- Without a folder, the analysis uses the session's project folder.
- The rule block is also recognised in English and never added twice.

## 1.0.0 (2026-12-21)

First release: `analyse`, `sparen`, `rueckgaengig`, `vergleich`, `stichtag`, `grundlast`; four levers with inventory, backup and undo.
