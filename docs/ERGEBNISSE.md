# Wo Claude Code Tokens verbraucht und wie man spart, ohne etwas zu streichen

Eigene Messungen, Dezember 2026. Claude Code 2.1.353, Modell Opus 5.5, Windows 11, Abo-Nutzung.
Ziel: echtes Sparpotenzial finden, ohne Skills, Konnektoren oder Regeln zu löschen.

## Kurzfassung

- Bei **jedem einzelnen Schritt** (jeder Werkzeugaufruf ist ein neuer API-Aufruf) wird das ganze Arbeitsgedächtnis neu gelesen. Das passiert meist aus dem Zwischenspeicher (Cache), aber nicht kostenlos. Das Cache-Lesen macht ~71 % der Kosten aus, das Cache-Schreiben ~20 %.
- Schon vor dem ersten Wort lagen in meiner Einrichtung **88.582 Tokens** Grundlast im Gedächtnis. Fast die Hälfte davon kommt von den claude.ai-Konnektoren.
- Die größten Hebel sind: weniger Konnektoren je Projekt, kürzere Sitzungen (ein Thema je Sitzung), früheres Zusammenfassen und mehr Werkzeugaufrufe pro Schritt bündeln. Skills spielen eine kleinere Rolle als gedacht.
- Einzelne Skills auf „nur Name“ zu stellen **spart nichts**.

## Methode

1. **Kontrollierte Messläufe:** `claude -p "…" --output-format json --no-session-persistence --max-turns 1`. Je Lauf wird genau ein Baustein verändert, die echten Einstellungen bleiben unberührt. Die Zahl im Feld `usage` ist exakt.
2. **Protokollauswertung:** 30 Tage Sitzungsprotokolle (`~/.claude/projects/**/*.jsonl`). Ausgewertet wurden nur die Verbrauchszahlen, keine Inhalte. Das sind 29.075 echte API-Aufrufe.
3. **Kosteneinheiten** zum Vergleichen (Verhältnis der API-Listenpreise): Eingang 1, Cache-Lesen 0,1, Cache-Schreiben 1,25 (5 Min.) bzw. 2 (1 Std.), Ausgabe 5.
4. **Unabhängige Gegenkontrolle:** Ein zweiter Durchgang hat Skripte und Rechnung geprüft. Er fand einen großen Zählfehler (siehe „Fallstricke“), der korrigiert ist.

## 1. Grundlast beim Start (gemessen)

| Baustein | Tokens je Schritt | Wie gemessen |
|---|---|---|
| claude.ai-Konnektoren (Werkzeugnamen ~26.000, Gebrauchsanweisungen ~16.000) | ~42.600 | mit/ohne `ENABLE_CLAUDEAI_MCP_SERVERS=false` |
| Skills-Liste (eigene + Plugins) | ~11.700 | mit/ohne `--disable-slash-commands` |
| Automatisches Gedächtnis (MEMORY.md ~14.700 Zeichen + Anweisungen) | ~8.400 | mit/ohne `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` |
| Lokale MCP-Server | ~2.100 | `--strict-mcp-config --mcp-config leer.json` |
| Systemanweisungen, Grundwerkzeuge, CLAUDE.md, Umgebung | ~23.800 | Rest |
| **Summe** | **88.582** | |

Werkzeugsuche (Tool Search) ist eingeschaltet. Die Schemata der Konnektoren werden also erst bei Bedarf geladen, die **Namen** aller Werkzeuge stehen aber trotzdem in jedem Schritt im Gedächtnis. Bei Konnektoren mit Hunderten Werkzeugen ist das teuer.

## 2. Messläufe mit Einstellungen (exakt)

**Konnektor-Anleitungen kürzen** (`CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH`, Standard 4096 Zeichen):

| Wert | Tokens | Ersparnis |
|---|---|---|
| Standard | 88.582 | – |
| 1500 | 83.412 | −5.200 |
| 600 | 76.917 | −11.700 |
| 100 | 72.893 | −15.700 |
| 0 | unverändert | 0 bedeutet nicht „aus“ |

**Skill-Listen-Budget** (`skillListingBudgetFraction`, Standard 1 % des Kontextfensters):

| Wert | Ersparnis |
|---|---|
| 0,005 | −5.100 |
| 0,0025 | −7.100 |

Die Namen bleiben sichtbar. Gekürzt werden zuerst die Beschreibungen der am seltensten genutzten Skills.

**Überraschung:** 37 Skills über `skillOverrides` auf „name-only“ zu stellen ergab 46.452 statt 46.005 Tokens, also sogar etwas mehr. Das Budget wird sofort mit Beschreibungen anderer Skills aufgefüllt. Sparen geht nur über das Budget selbst.

**Hooks**, die nichts ausgeben (z. B. Sprachausgabe, Export), kosten praktisch nichts.

## 3. Was die Protokolle zeigen

- **Kontext je Schritt** (Stand seit Mitte Dezember): im Schnitt ~251.000 Tokens. Davon sind ~112.000 Grundlast (45 %), der Rest ist Gesprächsinhalt.
- **Zusammenfassen (Auto-Compact):** Bis Ende November liefen Sitzungen bis ~960.000 Tokens. Seit Anfang Dezember fasst Claude Code bei ~370.000 zusammen.
- **Mitlesen:** Alles, was einmal im Gedächtnis ist, wird bis zur nächsten Zusammenfassung ~65–75-mal mitgelesen. 1.000 Tokens Befehlsausgabe kosten so über die Sitzung ~7.000 Einheiten Lesen plus ~2.000 Schreiben.
- **Ungleich verteilt:** Die teuersten 20 % der Sitzungen verursachen ~85 % der Kosten. Teuer sind lange Sitzungen mit vielen Themen. Eine typische Sitzung erreicht nur ~151.000 Tokens.
- **Einzelaufrufe:** 80 % meiner Antworten mit Werkzeugen rufen nur **ein** Werkzeug auf. Jeder zusätzliche Schritt liest das ganze Gedächtnis neu.
- **Helfer (Subagents):** in 30 Tagen ~31 % der Kosten, in den letzten Wochen 7–9 %.
- **Cache-Brüche:** ~157 echte Brüche in 30 Tagen (~40 Mio. Tokens neu geschrieben), meist nach mehr als 1 Stunde Pause; nur 10 durch Modellwechsel.
- **Bilder:** nur ~1,2 % der Kosten. Ein Bild kostet ca. Breite/28 × Höhe/28 Tokens (lange Kante höchstens 2576). Ein großes Bildschirmfoto liegt bei ~5.700 Tokens, in halber Größe bei ~1.900.
- **Große Werkzeugausgaben:** Websuchen lieferten im Schnitt 2.000–6.400 Tokens je Ergebnis.

## 4. Hebel ohne etwas zu streichen (Rangfolge)

Prozent = geschätzter Anteil an den aktuellen Kosten. Bei „gemessen“ ist die Token-Zahl exakt, der Prozentwert gerechnet.

| # | Hebel | Wirkung | Grundlage | Haken |
|---|---|---|---|---|
| 1 | Konnektoren nur in den Projektordnern laden, wo sie gebraucht werden (`disabledMcpServers` je Projekt bzw. `/mcp`) | bis ~13 % | gemessen (−42.600) | fehlt einer, muss man umschalten |
| 2 | Ein Thema je Sitzung (`/clear` oder neue Sitzung + kurze Übergabe) | vermutlich groß | aus der Verteilung abgeleitet | Wissen muss übergeben werden |
| 3 | Früher zusammenfassen (`autoCompactWindow`, z. B. 250.000) | −6 bis −11 % | simuliert | Details gehen verloren |
| 4 | Mehrere unabhängige Werkzeugaufrufe in einem Schritt bündeln | ~−7 % je 10 % weniger Schritte | gerechnet | viele Schritte hängen voneinander ab |
| 5 | Cache-Brüche meiden: vor langen Pausen neue Sitzung oder kleiner Kontext, kein Modellwechsel mittendrin | ~3–4 % | gemessen | – |
| 6 | Konnektor-Anleitungen kürzen (600 Zeichen) | ~3,5 % | gemessen (−11.700) | wichtige Hinweise fehlen → auf Abruf nachliefern |
| 7 | Befehls- und Suchausgaben knapp halten (filtern, nur Fehlerzeilen, Rest in Datei) | ~2,5 % | geschätzt | wichtige Zeile übersehen |
| 8 | Helfer schlank (Typ Explore lädt keine CLAUDE.md, `omitClaudeMd`, niedriger Effort für Recherche, enge Aufträge) | 2–10 %, je nach Helferanteil | geschätzt | Helfer kennen die eigenen Regeln nicht |
| 9 | Skill-Listen-Budget senken | ~1,5–2 % | gemessen | Beschreibungen seltener Skills fehlen |
| 10 | Gedächtnis-Übersicht (MEMORY.md) verdichten | ~0,6 % | gemessen | – |
| 11 | Bilder verkleinern oder Ausschnitte statt Vollbild | ≤ 0,5 % insgesamt, in Bildschirm-Sitzungen viel mehr | gerechnet | kleine Schrift |

Nicht empfohlen: die Denktiefe (Effort) im Hauptgespräch senken. Das spart, kostet aber Qualität.

Offen: Ob ein günstigeres Modell für Recherche-Helfer das Abo-Kontingent schont, ist nicht öffentlich dokumentiert.

## 4b. Praxistest Hebel 1: Konnektor-Profil je Ordner (gemessen)

- **Nutzung gezählt:** Welche Konnektoren wurden in 30 Tagen überhaupt aufgerufen? 12 der eingebundenen claude.ai-Konnektoren wurden **nie** benutzt. Der größte Brocken (Higgsfield, 235 Werkzeuge, ~31 % aller Werkzeugnamen) wurde in genau einer Sitzung gebraucht.
- **Anteil an den Werkzeugnamen** (geschätzt nach Zeichen): Higgsfield 31 %, Notion 9 %, Figma 7 %, DeepL 5 %, Canva 5 %, Supabase 4 %, der Rest jeweils unter 4 %.
- **So wird abgeschaltet:** In `~/.claude.json` unter `projects["<Ordner>"].disabledMcpServers`, Schreibweise `"claude.ai Notion"`. Dasselbe passiert, wenn man den Konnektor in `/mcp` im jeweiligen Ordner ausschaltet. Es gilt nur für diesen Ordner, in anderen Ordnern bleibt alles da. Über `--settings` geht es nicht (getestet).
- **Messung Testordner** mit 17 abgeschalteten Konnektoren: 80.765 → 55.714 Tokens je Schritt (**−25.051**). Die gebrauchten Konnektoren blieben verbunden (geprüft über die Startmeldung von `--output-format stream-json --verbose`).
- **Messung echter Arbeitsordner**, nur die 12 nie benutzten abgeschaltet: 88.582 → 73.145 Tokens je Schritt (**−15.437, −17 % Grundlast**).
- Zurücknehmen: Konnektor in `/mcp` wieder einschalten oder die Sicherung der `~/.claude.json` zurückspielen.

## 4c. Praxistest Skills: Findet Claude den richtigen Skill auch mit kürzerer Liste? (gemessen)

Aufbau: 12 Alltagsaufgaben, bei denen ein bestimmter Skill passt (z. B. „Prüf das rechtlich“, „Mein Playwright-Test ist flaky“, „Schreib eine Übergabe“). Jede Aufgabe lief ohne Oberfläche mit bis zu 4 Schritten, nur mit lesenden Werkzeugen. Gezählt wurde, ob der passende Skill geladen wurde.

| Variante | Treffer |
|---|---|
| Volle Skill-Liste (Standard) | 4/12 |
| Budget 0,0025 | 5/12 |
| Budget 0,0005 (praktisch nur Namen) | 4/12 |
| 0,0005 + eigenes MCP-Suchwerkzeug mit Anweisung „erst suchen“ | 5/12, das Werkzeug wurde aber **nie** aufgerufen |
| 0,0005 + Hook beim Absenden, der die 3 besten Skills als Hinweis anhängt | 4/12 |
| dasselbe mit deutlicher Formulierung („lade ihn JETZT“) | 5/12 |

Erkenntnisse:
- Wie oft Claude einen Skill lädt, hängt **nicht** an der Länge der Skill-Liste. Oft schaut Claude erst im Ordner nach oder fragt zurück, und manches erledigt es direkt ohne Skill.
- Damit lässt sich die Liste ohne messbaren Verlust kürzen. Bei 12 Aufgaben je Variante ist das Ergebnis allerdings noch grob.
- Anweisungen eines MCP-Servers werden beim Arbeiten weitgehend übergangen. Ein reines Such-Werkzeug per MCP verbessert die Skill-Nutzung nicht.
- Umgesetzt: `skillListingBudgetFraction: 0.0025` in `~/.claude/settings.json`.

**Gesamtergebnis der Umsetzung:** Konnektor-Profil plus Skill-Budget senken die Grundlast von **88.582 auf 66.040 Tokens je Schritt (−25 %)**, gemessen. Gelöscht wurde nichts.

## 4d. Endstand nach Umsetzung (gemessen)

- Higgsfield zusätzlich im Arbeitsordner abgeschaltet (allein −7.376 Tokens je Schritt).
- `autoCompactWindow: 250000`: Claude fasst bei 250.000 statt ~370.000 Tokens zusammen. Geschätzt −6 bis −11 %, nicht gemessen.
- Arbeitsregel in der persönlichen CLAUDE.md: bei Themenwechsel eine neue Sitzung mit Übergabe vorschlagen, unabhängige Werkzeugaufrufe bündeln, lange Ausgaben filtern, Bilder nur als Ausschnitt.
- **Grundlast am Ende: 58.907 statt 88.582 Tokens je Schritt (−33,5 %).** Dazu kommen die geschätzten Wirkungen von früherem Zusammenfassen und der Arbeitsregel.

## 4e. Daraus entstanden: TokenspAIre (bis 1.1.0 Token-Sparer)

Diese Untersuchung ist jetzt TokenspAIre (bis 1.1.0 Token-Sparer): https://github.com/backsAIde/tokenspaire (MIT-Lizenz, Installation als Plugin, Ausgaben auf Deutsch und Englisch, Handbuch als PDF am Release).

## 5. Idee: ein Spar-Werkzeug per MCP

Statt zu streichen, übernimmt ein eigener MCP-Server das Sparen:

- ~~Skill-Bibliothek auf Abruf~~: Die Suche selbst funktioniert gut (zweisprachige Stichwortsuche: 12 von 12 Fragen fanden den richtigen Skill unter den ersten 3). Im Praxistest (4c) wurde das Werkzeug aber nie aufgerufen. Verworfen; die Ersparnis bringt das Skill-Budget einfacher.
- **Konnektor-Anleitungen auf Abruf:** in Claude Code kurz halten, volle Anleitung bei Bedarf.
- **Konnektor-Profile je Projektordner:** zu- und abschalten, nichts löschen.
- **Verdichtete Befehlsausgabe:** Wiederholungen zusammenfassen, Anfang, Ende und Fehler zeigen, Rest in eine Datei.
- **PC-Fenster als Text statt Bildschirmfoto** (Windows UI Automation): ~270–450 statt ~3.550 Tokens je Blick, also 87–92 % weniger.
- **Messbericht:** zeigt Grundlast, Wachstum und Brüche vorher und nachher.
- **Pflicht:** Vor der Installation macht das Werkzeug eine automatische Bestandsaufnahme mit Prüfsummen und Sicherung. Die Deinstallation macht genau das Protokollierte rückgängig, Beweis per Prüfsummenvergleich.

## 6. Fallstricke beim Selbermessen

- **Doppelzählung:** Fortgesetzte Sitzungen kopieren den alten Verlauf samt Verbrauchszahlen in eine neue Datei. Wer pro Datei zählt, zählt bis zu 28 % der Kosten doppelt. Deshalb über **alle** Dateien hinweg nach `message.id` + `requestId` entdoppeln.
- **Eine Antwort, mehrere Zeilen:** Werkzeugaufrufe einer Antwort stehen in mehreren Protokollzeilen. Parallelität deshalb je `message.id` zählen, nicht je Zeile.
- **Bildgrößen:** nicht nur PNG auslesen; etwa die Hälfte der Bilder sind JPEG oder WebP.
- **Zusammenfassung ≠ Cache-Bruch:** Nach einer Zusammenfassung wird viel neu geschrieben. Das ist kein Fehler und darf nicht als Bruch gezählt werden.
- **`--mcp-config` frisst den Prompt:** Der Prompt muss **vor** dem Schalter stehen. Am besten die Konfiguration als Datei übergeben.
- **`--bare`** braucht einen API-Schlüssel und liefert im Abo 0. Für Messungen nicht brauchbar.
- **Wert 0** bei `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH` schaltet die Anleitungen nicht ab.

## 7. Grenzen

- Die Kosteneinheiten folgen den API-Listenpreisen. Wie das Abo-Kontingent genau zählt, ist nicht öffentlich. Die Rangfolge der Hebel gilt trotzdem.
- Der aktuelle Stand beruht nur auf rund 10 Sitzungen. Die 30-Tage-Zahlen stammen teils aus der Zeit vor der 370.000-Grenze.
- Wie sich der Gesprächsinhalt genau aufteilt (Ausgaben, Denken, Anhänge), ist unsicher, weil nicht belegt ist, welche Protokoll-Anhänge wirklich ins Modell gehen.
- Hebel 2, 3, 4, 7 und 8 sind Schätzungen. Gemessen sind die Grundlast und die Hebel 1, 5, 6, 9 und 10.
- Jede Einrichtung ist anders. Wer wenige Konnektoren hat, spart dort wenig.
