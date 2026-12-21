# TokenspAIre setup guide for Claude Code

*Deutsch: Diese Datei ist eine Anleitung für Claude. Sag in Claude Code: „Richte TokenspAIre nach dieser SETUP.md ein.“ Claude erledigt die Schritte selbst und prüft am Ende, ob alles läuft.*

This file is written for Claude Code. When a user asks you to set up TokenspAIre, follow these steps in order. Run every command yourself, check each result, and report to the user in their language at the end. Do not change anything beyond what a step says.

## 1. Check the requirements

Run both and note the versions:

```
claude --version
node --version
```

- Claude Code must be **2.1.271 or newer** for the plugin route. If it is older, tell the user to update (`claude update`) and continue with the manual route in step 3 if they prefer not to.
- Node.js must be **20 or newer**. If `node` is missing or older, tell the user to install the current LTS from https://nodejs.org and stop until it is installed. Do not install Node yourself without the user's consent.

## 2. Check for an existing installation

```
claude mcp list
claude plugin list
```

If a server or plugin named `tokenspaire` already exists and shows as connected, tell the user it is already installed and go to step 4. Never install it twice: two copies load the same tools twice and cost tokens.

If the old version named `token-sparer` (up to 1.1.0) is installed, remove it first, then continue with step 3. Its backups and runs in `~/.token-sparer/` stay where they are, and TokenspAIre keeps using that folder, so earlier runs can still be undone:

```
claude plugin uninstall token-sparer@token-sparer
claude plugin marketplace remove token-sparer
```

For a manual install of the old version use `claude mcp remove --scope user token-sparer` instead.

## 3. Install

**Plugin route (preferred):**

```
claude plugin marketplace add backsAIde/tokenspaire
claude plugin install tokenspaire@tokenspaire
```

Both commands must print a success line. The installer may say that the option `language` is not set; that is fine, the default `auto` follows the system language. If the user wants a fixed language, add `--config language=de` or `--config language=en` to the install command, or let them run `/plugin configure tokenspaire@tokenspaire` later.

**Manual route (only if the plugin route is not possible):**

```
git clone https://github.com/backsAIde/tokenspaire.git <folder>
claude mcp add --scope user tokenspaire -- node <absolute folder>/dist/server.mjs
```

Use an absolute path with forward slashes, also on Windows (for example `C:/Users/name/TokenspAIre/dist/server.mjs`). No `npm install` is needed: `dist/server.mjs` contains everything.

## 4. Verify

Run this from a folder the user has opened in Claude Code before (for example their home folder or a project folder). It is a short headless run and costs a few thousand tokens:

```
claude -p "Reply only with: OK" --output-format stream-json --verbose --no-session-persistence --max-turns 1
```

In the first JSON line (`"subtype":"init"`), look at `mcp_servers`: the entry `plugin:tokenspaire:tokenspaire` (plugin route) or `tokenspaire` (manual route) must have `"status":"connected"`, and `tools` must list six tools ending in `analyse`, `sparen`, `rueckgaengig`, `vergleich`, `stichtag` and `grundlast`.

If the status is `failed`: run `node <path to dist/server.mjs>` directly. It should wait silently for input (stop it with Ctrl+C). An error message there names the cause, usually a Node.js version below 20.

## 5. Tell the user what to do next

Report in the user's language, short:

- TokenspAIre is installed and connected (name the route and the version from `claude plugin list` or the README).
- Next step for them: start a **new** session and write "TokenspAIre: analyse". The analysis only reads; it changes nothing. It measures the baseline once, which is a real short Claude Code run (about 60,000 tokens of quota).
- Savings are applied only with `sparen`, after they have seen the proposals. Before every change TokenspAIre takes an inventory and a backup, and `rueckgaengig` undoes everything.

Do **not** run `sparen` yourself as part of the setup. Changing settings is the user's decision after seeing the analysis.

## Uninstall

First undo all runs: call the tool `rueckgaengig` without arguments to list the runs with their ids, then call it once per run that is not yet undone, with `vorgang: "<id>"`. Then:

```
claude plugin uninstall tokenspaire@tokenspaire
claude plugin marketplace remove tokenspaire
```

or, for the manual route, `claude mcp remove --scope user tokenspaire`. TokenspAIre keeps its logs and backups in `~/.tokenspaire/` (or `~/.token-sparer/` after moving from the old version); delete that folder only if the user asks for it.
