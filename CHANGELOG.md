# Changelog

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
