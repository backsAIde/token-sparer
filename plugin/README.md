# tokenspAIre

Measures and lowers the token usage of Claude Code. tokenspAIre measures the exact baseline that every Claude Code step costs, finds connectors you never use, proposes savings and applies them only when you ask. Before every change it makes an inventory and a backup, and every change can be undone. A before/after comparison shows the effect after a few days.

Full documentation, source code and handbooks: https://github.com/backsAIde/tokenspAIre

## Tools

- **analyse**: measures the baseline and lists proposals. Changes nothing.
- **sparen**: applies the proposals you choose, with inventory and backup.
- **rueckgaengig**: undoes a savings run.
- **vergleich**: compares the time before and after saving.
- **grundlast**, **stichtag**: single measurement, set a comparison point.
- **einlesen**: shows what Claude always reads in (CLAUDE.md with imports, MEMORY.md up to 200 lines or 25 KB). Changes nothing.

## What it runs, reads and writes

- To measure, it starts your own `claude` command once for a short run ("reply only with: OK", about 60,000 tokens of quota, not kept in your history).
- It reads your Claude Code settings and session logs under `~/.claude` and `~/.claude.json` on your computer.
- When you run **sparen**, it changes only the Claude Code settings it lists (switching off unused connectors for one folder in `~/.claude.json`, up to two values in `~/.claude/settings.json`, a short rule block in `~/.claude/CLAUDE.md`) and keeps a backup in `~/.tokenspaire` (`~/.token-sparer` for installs from before 2.0.0).
- It sends nothing anywhere itself. It has no analytics, no telemetry and no network calls of its own.
- Once, after a comparison that shows a saving, it prints a link to its GitHub page. It never touches your GitHub account.

The server is `dist/server.mjs`, a single bundled file built from the TypeScript source in the repository; `dist/THIRD-PARTY-NOTICES.txt` lists the bundled packages and their licences.

## Deutsch

Misst und senkt den Token-Verbrauch von Claude Code: genaue Grundlast, Bestandsaufnahme und Sicherung vor jeder Änderung, Zurücknehmen, Vorher-nachher-Vergleich. Es schickt selbst nichts ins Netz. Anleitung und Handbuch: https://github.com/backsAIde/tokenspAIre

MIT License, Timo Kaepplinger.
