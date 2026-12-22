# Chapters of the tokenspAIre handbook in German and English. kapitel(sprache) -> [(title, html), ...]
# Example outputs use invented folders and connector names; the format follows src/auswertung.ts.


def _term(kopf, text):
    return f'<div class="term"><div class="term-kopf">{kopf}</div><pre>{text}</pre></div>'


def _bild(datei, unterschrift):
    return f'<figure class="bild"><img src="bilder/{datei}" alt=""><figcaption>{unterschrift}</figcaption></figure>'


def _balken(vorher, nachher, l):
    """Horizontal bar chart: baseline before and after (measured on the author's machine)."""
    return f'''<figure class="bild"><svg class="grafik" viewBox="0 0 640 190" xmlns="http://www.w3.org/2000/svg">
  <text x="0" y="22" font-size="15" font-weight="700" fill="#1f3d8a">{l["titel"]}</text>
  <text x="0" y="70" font-size="13" fill="#1d2433">{l["vorher"]}</text>
  <rect x="110" y="50" width="480" height="30" rx="4" fill="#9aa7bd"/>
  <text x="580" y="71" font-size="13" font-weight="700" fill="#fff" text-anchor="end">{vorher}</text>
  <text x="0" y="125" font-size="13" fill="#1d2433">{l["nachher"]}</text>
  <rect x="110" y="105" width="320" height="30" rx="4" fill="#3b6fd8"/>
  <text x="420" y="126" font-size="13" font-weight="700" fill="#fff" text-anchor="end">{nachher}</text>
  <text x="440" y="126" font-size="14" font-weight="700" fill="#2e8b57">−33 %</text>
  <text x="0" y="175" font-size="11" fill="#555">{l["fuss"]}</text>
</svg><figcaption>{l["unterschrift"]}</figcaption></figure>'''


def _ablauf(l):
    """Flow of a savings run, with the undo path."""
    kaesten = ''
    for i, (titel, zeile) in enumerate(l['schritte']):
        x = 4 + i * 128
        farbe = '#e8f6ec' if i == 0 else '#e8effd'
        rand = '#2e8b57' if i == 0 else '#3b6fd8'
        kaesten += f'''<rect x="{x}" y="30" width="112" height="70" rx="8" fill="{farbe}" stroke="{rand}" stroke-width="1.5"/>
  <text x="{x + 56}" y="58" font-size="12.5" font-weight="700" fill="#1f3d8a" text-anchor="middle">{titel}</text>
  <text x="{x + 56}" y="78" font-size="10.5" fill="#444" text-anchor="middle">{zeile}</text>'''
        if i < len(l['schritte']) - 1:
            kaesten += f'<path d="M{x + 114} 65 L{x + 126} 65" stroke="#3b6fd8" stroke-width="2" marker-end="url(#pf)"/>'
    return f'''<figure class="bild"><svg class="grafik" viewBox="0 0 640 175" xmlns="http://www.w3.org/2000/svg">
  <defs><marker id="pf" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b6fd8"/></marker>
  <marker id="pr" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#d33"/></marker></defs>
  <text x="0" y="18" font-size="14" font-weight="700" fill="#1f3d8a">{l["titel"]}</text>
  {kaesten}
  <path d="M316 102 L316 135 L188 135 L188 106" fill="none" stroke="#d33" stroke-width="2" stroke-dasharray="5 4" marker-end="url(#pr)"/>
  <text x="330" y="140" font-size="11" fill="#b02525">{l["zurueck"]}</text>
  <text x="0" y="168" font-size="10.5" fill="#555">{l["fuss"]}</text>
</svg><figcaption>{l["unterschrift"]}</figcaption></figure>'''


def kapitel(sprache):
    return DE() if sprache == 'de' else EN()


def DE():
    return [
        ('Überblick', f'''
<p><b>tokenspAIre</b> ist ein kleines Zusatzprogramm (ein MCP-Server) für Claude Code. Er beantwortet drei Fragen:</p>
<ul>
<li><b>Wie viel kostet jeder Schritt schon, bevor du etwas fragst?</b> Das ist die <i>Grundlast</i>: Anweisungen, Werkzeuglisten, Skills und Regeln, die Claude Code bei jedem Werkzeugaufruf erneut liest.</li>
<li><b>Was lässt sich davon sparen, ohne etwas zu löschen?</b> Vier Sparhebel, jeder einzeln wählbar.</li>
<li><b>Hat es etwas gebracht?</b> Ein Vorher-nachher-Vergleich aus deinen eigenen Sitzungen.</li>
</ul>
{_balken("88.582", "58.964", {"titel": "Grundlast je Schritt (Tokens)", "vorher": "vorher", "nachher": "nachher", "fuss": "Exakt gemessen am Arbeitsplatz des Autors, Dezember 2026. Bei dir misst tokenspAIre selbst.", "unterschrift": "Bild 1: Die Grundlast sank um ein Drittel."})}
<div class="box wichtig"><b>Grundsatz:</b> Es wird nichts gelöscht. Vor jeder Änderung macht tokenspAIre eine Bestandsaufnahme und eine Sicherung, jede Änderung wird protokolliert und lässt sich zurücknehmen.</div>
<h2>Die sechs Werkzeuge</h2>
<table class="tab"><tr><th>Werkzeug</th><th>Was es tut</th><th>Ändert etwas?</th></tr>
<tr><td><code>analyse</code></td><td>misst die Grundlast, findet nie benutzte Konnektoren, macht Vorschläge</td><td>nein</td></tr>
<tr><td><code>sparen</code></td><td>setzt Vorschläge um, mit Bestandsaufnahme, Sicherung und Messung danach</td><td>ja, rücknehmbar</td></tr>
<tr><td><code>rueckgaengig</code></td><td>nimmt einen Spar-Vorgang ganz oder hebelweise zurück</td><td>stellt wieder her</td></tr>
<tr><td><code>vergleich</code></td><td>stellt den Verbrauch vor und nach dem Vergleichspunkt gegenüber</td><td>nein (speichert Bericht)</td></tr>
<tr><td><code>stichtag</code></td><td>setzt den Vergleichspunkt auf jetzt</td><td>nur eigene Daten</td></tr>
<tr><td><code>grundlast</code></td><td>misst nur die Grundlast</td><td>nein</td></tr></table>
'''),
        ('Voraussetzungen', '''
<ul>
<li><b>Claude Code 2.1.271 oder neuer</b> (für die Installation als Plugin). Version prüfen: <code>claude --version</code>, aktualisieren: <code>claude update</code>.</li>
<li><b>Node.js 20 oder neuer.</b> Prüfen: <code>node --version</code>. Fehlt es, die aktuelle LTS-Version von nodejs.org installieren.</li>
<li>Windows, macOS oder Linux. Die Tests laufen bei jeder Änderung automatisch auf allen drei.</li>
</ul>
<div class="box tipp"><b>Tipp:</b> Du musst nichts von Hand prüfen. Der Weg „Von Claude einrichten lassen“ (nächstes Kapitel) prüft die Versionen selbst und sagt dir, was fehlt.</div>
<div class="box merke"><b>Kosten:</b> tokenspAIre selbst ist kostenlos. Jede Grundlast-Messung ist ein echter kurzer Lauf von Claude Code und verbraucht etwa 60.000 Tokens deines Kontingents. Die Analyse misst einmal, Sparen misst vorher und nachher.</div>
'''),
        ('Installation', f'''
<p>Es gibt drei Wege. Nimm den ersten, wenn nichts dagegen spricht.</p>
<h2>Weg 1: als Plugin (empfohlen)</h2>
<ol class="schritte">
<li>Ein Terminal öffnen (Windows: PowerShell oder Eingabeaufforderung).</li>
<li>Den Marktplatz hinzufügen:{_term("Terminal", "claude plugin marketplace add backsAIde/tokenspAIre")}</li>
<li>Das Plugin installieren:{_term("Terminal", "claude plugin install tokenspaire@tokenspaire")}Beide Befehle melden „Successfully …“ (erfolgreich). Der Hinweis, die Option <code>language</code> sei noch nicht gesetzt, ist in Ordnung: Ohne Einstellung folgt die Sprache deinem System.</li>
<li>Claude Code neu starten (neue Sitzung).</li>
</ol>
<p>In Claude Code selbst geht es auch in einem Schritt: <code>/plugin install tokenspaire --marketplace backsAIde/tokenspAIre</code>.</p>
{_bild("github-install-de.png", "Bild 2: Der Installationsteil auf der Projektseite github.com/backsAIde/tokenspAIre.")}
<h2>Weg 2: von Claude einrichten lassen</h2>
<p>Schreib in Claude Code:</p>
{_term("Claude Code", "Richte tokenspAIre nach https://github.com/backsAIde/tokenspAIre/blob/main/SETUP.md ein.")}
<p>Die Datei <code>SETUP.md</code> ist eine Anleitung für Claude. Claude prüft die Versionen, schaut, ob tokenspAIre schon da ist (doppelt installiert würde er doppelt Tokens kosten), installiert ihn, prüft die Verbindung und meldet dir das Ergebnis. Sparen startet Claude dabei <b>nicht</b>: Das entscheidest du nach der Analyse.</p>
<h2>Weg 3: von Hand</h2>
{_term("Terminal", "git clone https://github.com/backsAIde/tokenspAIre.git tokenspAIre<br>claude mcp add --scope user tokenspaire -- node C:/Pfad/zu/tokenspAIre/dist/server.mjs")}
<p>Den Pfad vollständig und mit Schrägstrichen <code>/</code> schreiben, auch unter Windows. Ein <code>npm install</code> ist nicht nötig: <code>dist/server.mjs</code> enthält alles.</p>
<h2>Prüfen, ob es läuft</h2>
<p>In Claude Code <code>/mcp</code> eingeben. Dort steht <code>plugin:tokenspaire:tokenspaire</code> (Weg 1 und 2) oder <code>tokenspaire</code> (Weg 3) mit dem Zustand „connected“ (verbunden).</p>
<h2>Umstieg von Token-Sparer</h2>
<p>Bis Version 1.1.0 hieß tokenspAIre „Token-Sparer“. Wer die alte Fassung hat, entfernt sie und installiert die neue wie in Weg 1:</p>
{_term("Terminal", "claude plugin uninstall token-sparer@token-sparer<br>claude plugin marketplace remove token-sparer")}
<p>Sicherungen und Spar-Vorgänge bleiben im bisherigen Ordner <code>~/.token-sparer/</code>. tokenspAIre benutzt ihn weiter, frühere Vorgänge lassen sich also wie gewohnt zurücknehmen.</p>
'''),
        ('Die erste Analyse', f'''
<p>Starte eine <b>neue</b> Sitzung in dem Ordner, in dem du meistens arbeitest, und schreib einfach:</p>
{_term("Claude Code", "tokenspAIre: analyse")}
<p>Alternativ als Befehl: <code>/</code> tippen und „analyse“ eingeben, Claude Code schlägt den Befehl vor. Die Analyse <b>ändert nichts</b>. Sie dauert etwa eine Minute, weil sie die Grundlast mit einem echten kurzen Lauf misst.</p>
{_term("Ausgabe (Beispiel, gekürzt)", """<b># Token-Analyse (21.12.26, 10:30)</b>

Ordner: C:/Projekte/Beispiel

<b>Grundlast: 88.582 Tokens bei jedem Schritt</b>, exakt gemessen.

<b>## Sparvorschläge</b> (nichts wird gelöscht, alles lässt sich zurücknehmen)
- konnektoren: 3 Konnektoren wurden in 30 Tagen nie benutzt,
  ca. 2.900 Tokens je Schritt (geschätzt). Ausgeschaltet wird nur
  in diesem Ordner: Kalender (12 Werkzeuge), Zeichenbrett (31 Werkzeuge), …
- skill_budget: Skill-Liste kürzen (… 0.0025, jetzt Standard 0,01)
- zusammenfassen: früher zusammenfassen (… 250.000, jetzt Standard)
- sparregel: kurze Arbeitsregel in die persönliche CLAUDE.md

Umsetzen: Werkzeug sparen (alle Vorschläge oder einzelne Hebel).

<b>## Letzte 14 Tage</b>
| Kennzahl                    | Wert    |
| Kosten je Aufruf (Einheiten)| 33.657  |
| Start-Kontext (Median)      | 107.415 |
…""")}
<p>Lies die Vorschläge in Ruhe. Jeder Hebel ist im Kapitel „Die Sparhebel“ genau erklärt. Die Tabelle „Letzte 14 Tage“ zeigt, wie du bisher gearbeitet hast; sie wird später zum Vergleich gebraucht.</p>
<div class="box tipp"><b>Ordner:</b> Ohne Angabe nimmt die Analyse den Ordner der Sitzung. Für einen anderen Ordner sag es einfach dazu, z. B. „tokenspAIre: analyse für C:/Projekte/Web“. Claude Code muss den Ordner schon kennen, also dort einmal eine Sitzung geöffnet haben.</div>
'''),
        ('Sparen', f'''
<p>Wenn dir die Vorschläge passen, schreib:</p>
{_term("Claude Code", "tokenspAIre: sparen")}
<p>Für einzelne Hebel nenn sie dazu, z. B. „tokenspAIre: sparen, nur skill_budget und zusammenfassen“.</p>
{_ablauf({"titel": "Was bei „sparen“ passiert", "schritte": [("Messung", "Grundlast vorher"), ("Bestand", "Prüfsumme, Kopie"), ("Änderung", "erst protokolliert"), ("Messung", "Grundlast nachher"), ("Vergleich", "Punkt gesetzt")], "zurueck": "rueckgaengig: genau die protokollierten Werte zurück", "fuss": "Jede Änderung steht im Protokoll, bevor sie geschrieben wird. Ein Abbruch hinterlässt nie eine unprotokollierte Änderung.", "unterschrift": "Bild 3: Ablauf eines Spar-Vorgangs."})}
{_term("Ausgabe (Beispiel)", """<b># Gespart (21.12.26, 10:42)</b>

- konnektoren: ausgeschaltet in diesem Ordner: Kalender, Zeichenbrett, Wetter
- skill_budget: skillListingBudgetFraction Standard → 0.0025
- zusammenfassen: autoCompactWindow Standard → 250000
- sparregel: Regelblock in die CLAUDE.md eingefügt

<b>Grundlast: 88.582 → 58.964 Tokens je Schritt (−33,4 %)</b>, exakt gemessen.

Wirkt ab der nächsten Sitzung (laufende Sitzungen bitte neu starten).
Vorgang: 2026-12-21T09-42-13-512Z. Zurücknehmen mit dem Werkzeug rueckgaengig.""")}
<div class="box achtung"><b>Wichtig:</b> Die Änderungen wirken erst in einer <b>neuen</b> Sitzung. Laufende Sitzungen bitte beenden und neu starten.</div>
<p>Werte, die du selbst schon strenger eingestellt hast, lockert tokenspAIre nie. Steht z. B. dein <code>autoCompactWindow</code> schon auf 200.000, bleibt es dabei.</p>
'''),
        ('Vergleichen', f'''
<p>Nach ein paar Tagen normaler Arbeit zeigt <code>vergleich</code>, was sich wirklich geändert hat:</p>
{_term("Claude Code", "tokenspAIre: vergleich")}
<p>Verglichen werden die 14 Tage vor dem Vergleichspunkt mit der Zeit danach. Jede Sitzung zählt nach ihrem Start, jeder Aufruf nur einmal. Die wichtigste Zahl ist <b>Kosten je Aufruf</b>: Sie gewichtet nach dem Verhältnis der API-Listenpreise (Eingang 1, Cache lesen 0,1, Cache schreiben 1,25 bzw. 2, Ausgabe 5).</p>
{_term("Ausgabe (Beispiel, gekürzt)", """| Kennzahl                     | vorher  | nachher | Änderung |
| Kosten je Aufruf (Einheiten) | 33.657  | 22.410  | −33,4 %  |
| Start-Kontext (Median)       | 107.415 | 74.020  | −31,1 %  |
| Sitzungen über 300.000 Tokens| 35,3 %  | 18,0 %  |          |

Bericht gespeichert: ~/.tokenspaire/berichte/vergleich-2026-12-28.md""")}
<div class="box merke"><b>Aussagekraft:</b> Unter 500 Aufrufen seit dem Vergleichspunkt meldet tokenspAIre, dass der Vergleich noch nicht belastbar ist. Dann einfach weiterarbeiten und später erneut vergleichen.</div>
<h2>Vergleichspunkt selbst setzen</h2>
<p><code>sparen</code> setzt den Vergleichspunkt automatisch. Willst du etwas anderes messen, z. B. eine eigene Änderung an deinen Regeln, setz ihn mit <code>stichtag</code> auf jetzt.</p>
'''),
        ('Zurücknehmen', f'''
<p>Jeder Spar-Vorgang lässt sich ganz oder hebelweise zurücknehmen.</p>
<ol class="schritte">
<li>Vorgänge anzeigen:{_term("Claude Code", "tokenspAIre: rueckgaengig")}Ohne weitere Angabe kommt eine Liste mit Vorgangs-ID, Datum, Ordner und Hebeln.</li>
<li>Den letzten Vorgang ganz zurücknehmen:{_term("Claude Code", "tokenspAIre: rueckgaengig letzter")}</li>
<li>Oder nur einen Hebel:{_term("Claude Code", "tokenspAIre: rueckgaengig 2026-12-21T09-42-13-512Z, nur zusammenfassen")}</li>
<li>Eine neue Sitzung starten.</li>
</ol>
<p>Zurückgesetzt werden genau die protokollierten Werte. Hast du einen Wert inzwischen selbst geändert, lässt tokenspAIre ihn in Ruhe und sagt dir das („nicht angefasst“). Am Ende prüft er per Prüfsumme, ob die Dateien wieder genau wie vorher sind.</p>
<div class="box tipp"><b>Notfall von Hand:</b> Alle Sicherungen liegen in <code>~/.tokenspaire/sicherungen/</code> (die letzten zehn). Darin sind Kopien von <code>settings.json</code>, <code>.claude.json</code> und <code>CLAUDE.md</code> von vor der Änderung.</div>
'''),
        ('Die Sparhebel', '''
<h2>konnektoren</h2>
<p>Konnektoren (MCP-Server) bringen Werkzeuge mit, und deren Namen stehen in jedem Schritt im Kontext. tokenspAIre schaut in deinen Protokollen nach, welche Konnektoren du in 30 Tagen <b>nie</b> benutzt hast, und schaltet nur diese aus, und zwar <b>nur für den gewählten Ordner</b>. Andere Ordner und der Konnektor selbst bleiben unberührt. Technisch: Eintrag in <code>disabledMcpServers</code> des Ordners in <code>~/.claude.json</code>.</p>
<h2>skill_budget</h2>
<p>Claude Code legt eine Liste aller Skills in den Kontext. <code>skillListingBudgetFraction: 0.0025</code> kürzt deren Beschreibungen. Gemessen: bis zu 7.100 Tokens weniger je Schritt; im Test fand Claude die passenden Skills gleich oft.</p>
<h2>zusammenfassen</h2>
<p><code>autoCompactWindow: 250000</code> lässt Claude Code lange Sitzungen früher zusammenfassen. Geschätzt 6 bis 11 % weniger Kosten. Nachteil: Details früherer Schritte gehen eher verloren. Wer sehr lange Sitzungen mit vielen Einzelheiten braucht, lässt diesen Hebel weg.</p>
<h2>sparregel</h2>
<p>Ein kurzer, markierter Regelblock in deiner persönlichen <code>~/.claude/CLAUDE.md</code>: neue Sitzung bei neuem Thema, unabhängige Aufrufe bündeln, lange Ausgaben filtern, Bilder nur als Ausschnitt. Steht schon eine eigene Regel dieser Art drin (Überschrift „Token-Sparen“ oder „Token saving“), wird nichts doppelt eingetragen.</p>
<div class="box wichtig"><b>Was tokenspAIre nie tut:</b> Er löscht keine Skills, Konnektoren, Regeln oder Notizen. Er ändert keine Projektdateien. Er schaltet nichts global ab.</div>
'''),
        ('Sicherheit und Datenschutz', '''
<ul>
<li><b>Nur lokal.</b> tokenspAIre läuft auf deinem Rechner über die Standard-Ein- und Ausgabe (stdio). Er öffnet keine Netzwerkverbindung und sendet keine Telemetrie.</li>
<li><b>Keine Inhalte.</b> Aus den Sitzungsprotokollen von Claude Code liest er nur Verbrauchszahlen, Zeitstempel und Werkzeugnamen, nie den Text deiner Gespräche.</li>
<li><b>Eigene Daten</b> liegen in <code>~/.tokenspaire/</code>: Protokoll der Vorgänge, Vergleichspunkt, Messverlauf, Berichte, Sicherungen.</li>
<li><b>Sichere Änderungen.</b> Dateien werden atomar geschrieben (erst neue Datei, dann umbenennen). Ändert Claude Code <code>.claude.json</code> gleichzeitig, wird nichts überschrieben, sondern neu versucht. Mehrere Läufe zugleich sperren sich gegenseitig.</li>
<li><b>Ordnerprüfung.</b> Nur Ordner, die Claude Code schon kennt, werden angenommen; keine Laufwerks- oder Wurzelordner.</li>
<li><b>Geprüft</b> mit eigenen Tests (in Wegwerf-Ordnern, nie an echten Dateien) auf Windows, macOS und Linux, einer unabhängigen Code-Durchsicht und SonarCloud.</li>
</ul>
<div class="box merke"><b>Messläufe:</b> Die Grundlast-Messung startet Claude Code kurz ohne Sitzungsspeicher (<code>--no-session-persistence</code>) mit der Frage „Antworte nur mit: OK“. Das erscheint nicht in deinem Verlauf.</div>
'''),
        ('Sprache einstellen', f'''
<p>Alle Ausgaben gibt es auf Deutsch und Englisch. Ohne Einstellung folgt tokenspAIre der Sprache deines Systems.</p>
<ul>
<li><b>Plugin:</b> In Claude Code <code>/plugin configure tokenspaire@tokenspaire</code> und bei „Language / Sprache“ <code>de</code>, <code>en</code> oder <code>auto</code> wählen. Oder beim Installieren: <code>--config language=de</code>.</li>
<li><b>Von Hand installiert:</b> Umgebungsvariable mitgeben:{_term("Terminal", "claude mcp add --scope user -e TOKENSPAIRE_LANG=de tokenspaire -- node C:/Pfad/zu/tokenspAIre/dist/server.mjs")}</li>
</ul>
<p>Die Namen der Werkzeuge und Hebel bleiben in beiden Sprachen gleich (<code>sparen</code>, <code>rueckgaengig</code> …), damit Befehle und Anleitungen überall passen.</p>
'''),
        ('Häufige Fragen', '''
<dl class="faq">
<dt>Die Analyse meldet „Diesen Ordner kennt Claude Code noch nicht“.</dt>
<dd>Öffne in diesem Ordner einmal eine Claude-Code-Sitzung (<code>cd</code> in den Ordner, dann <code>claude</code>). Danach klappt die Analyse. Pfade immer vollständig angeben.</dd>
<dt>„Claude Code (Programm „claude“) wurde nicht gefunden.“</dt>
<dd>tokenspAIre startet für die Messung <code>claude</code> selbst. Prüfe im Terminal <code>claude --version</code>. Klappt das nicht, Claude Code neu installieren oder den Ordner von <code>claude</code> in den Suchpfad (PATH) aufnehmen, dann Claude Code neu starten.</dd>
<dt>In <code>/mcp</code> steht „failed“.</dt>
<dd>Meist ist Node.js zu alt. <code>node --version</code> muss 20 oder höher zeigen. Danach Claude Code neu starten. Zur Gegenprobe <code>node &lt;Pfad&gt;/dist/server.mjs</code> im Terminal starten: Es wartet still auf Eingaben (Beenden mit Strg+C). Eine Fehlermeldung dort nennt die Ursache.</dd>
<dt>Nach dem Sparen merke ich nichts.</dt>
<dd>Die Änderungen wirken erst in neuen Sitzungen. Alle laufenden Sitzungen beenden und neu starten. Die Wirkung zeigt <code>vergleich</code> nach einigen Tagen.</dd>
<dt>Ich brauche einen ausgeschalteten Konnektor doch.</dt>
<dd><code>rueckgaengig</code> mit dem Vorgang und „nur konnektoren“. Oder in Claude Code mit <code>/mcp</code> den Konnektor für diesen Ordner wieder einschalten; tokenspAIre respektiert das bei einer späteren Rücknahme.</dd>
<dt>„Ein anderer tokenspAIre-Lauf arbeitet gerade.“</dt>
<dd>Zwei Sitzungen haben gleichzeitig gespart. Kurz warten und noch einmal versuchen. Eine hängengebliebene Sperre gibt tokenspAIre nach 30 Sekunden selbst frei.</dd>
<dt>„… ist kein gültiges JSON. Nichts geändert.“</dt>
<dd>Eine Einstellungsdatei ist beschädigt, oft nach einer Bearbeitung von Hand. Die genannte Datei in einem Editor öffnen und reparieren oder eine Sicherung aus <code>~/.tokenspaire/sicherungen/</code> zurückkopieren. tokenspAIre hat dabei nichts verändert.</dd>
<dt>Ist das Werbung für backsAIde?</dt>
<dd>Nein. tokenspAIre ist ein eigenständiges, freies Projekt unter der MIT-Lizenz und läuft ohne backsAIde.</dd>
</dl>
'''),
        ('Entfernen', f'''
<ol class="schritte">
<li>Zuerst alle Spar-Vorgänge zurücknehmen: <code>rueckgaengig</code> zeigt die Liste, dann je Vorgang <code>rueckgaengig &lt;ID&gt;</code>.</li>
<li>Plugin entfernen:{_term("Terminal", "claude plugin uninstall tokenspaire@tokenspaire<br>claude plugin marketplace remove tokenspaire")}Von Hand installiert: <code>claude mcp remove --scope user tokenspaire</code>.</li>
<li>Optional die eigenen Daten löschen: den Ordner <code>~/.tokenspaire/</code>. Darin liegen auch die Sicherungen, also erst nach Schritt 1.</li>
</ol>
{_bild("github-repo.png", "Bild 4: Projektseite mit Quellcode, Lizenz und Releases: github.com/backsAIde/tokenspAIre.")}
<p>Fragen und Fehlerberichte: über „Issues“ auf der Projektseite oder an info@backsaide.de.</p>
'''),
    ]


def EN():
    return [
        ('Overview', f'''
<p><b>tokenspAIre</b> is a small add-on (an MCP server) for Claude Code. It answers three questions:</p>
<ul>
<li><b>How much does every step cost before you even ask anything?</b> That is the <i>baseline</i>: instructions, tool lists, skills and rules Claude Code reads again with every tool call.</li>
<li><b>What can be saved without deleting anything?</b> Four levers, each one optional.</li>
<li><b>Did it help?</b> A before/after comparison from your own sessions.</li>
</ul>
{_balken("88,582", "58,964", {"titel": "Baseline per step (tokens)", "vorher": "before", "nachher": "after", "fuss": "Measured exactly on the author's machine, December 2026. On yours, tokenspAIre measures it itself.", "unterschrift": "Figure 1: The baseline dropped by a third."})}
<div class="box wichtig"><b>Principle:</b> nothing is deleted. Before every change tokenspAIre takes an inventory and a backup; every change is logged and can be undone.</div>
<h2>The six tools</h2>
<p>The tool names are German and the same in both languages.</p>
<table class="tab"><tr><th>Tool</th><th>What it does</th><th>Changes anything?</th></tr>
<tr><td><code>analyse</code></td><td>measures the baseline, finds never-used connectors, makes proposals</td><td>no</td></tr>
<tr><td><code>sparen</code> (save)</td><td>applies proposals, with inventory, backup and a measurement afterwards</td><td>yes, undoable</td></tr>
<tr><td><code>rueckgaengig</code> (undo)</td><td>reverts a savings run, fully or lever by lever</td><td>restores</td></tr>
<tr><td><code>vergleich</code> (compare)</td><td>compares usage before and after the comparison point</td><td>no (saves a report)</td></tr>
<tr><td><code>stichtag</code> (cut-off)</td><td>sets the comparison point to now</td><td>own data only</td></tr>
<tr><td><code>grundlast</code> (baseline)</td><td>measures the baseline only</td><td>no</td></tr></table>
'''),
        ('Requirements', '''
<ul>
<li><b>Claude Code 2.1.271 or newer</b> (for the plugin install). Check: <code>claude --version</code>, update: <code>claude update</code>.</li>
<li><b>Node.js 20 or newer.</b> Check: <code>node --version</code>. If it is missing, install the current LTS from nodejs.org.</li>
<li>Windows, macOS or Linux. The tests run automatically on all three with every change.</li>
</ul>
<div class="box tipp"><b>Tip:</b> you do not have to check anything by hand. The route "Let Claude set it up" (next chapter) checks the versions itself and tells you what is missing.</div>
<div class="box merke"><b>Cost:</b> tokenspAIre itself is free. Every baseline measurement is a real short Claude Code run and uses about 60,000 tokens of your quota. The analysis measures once, saving measures before and after.</div>
'''),
        ('Installation', f'''
<p>There are three routes. Take the first one unless something speaks against it.</p>
<h2>Route 1: as a plugin (recommended)</h2>
<ol class="schritte">
<li>Open a terminal (Windows: PowerShell or Command Prompt).</li>
<li>Add the marketplace:{_term("Terminal", "claude plugin marketplace add backsAIde/tokenspAIre")}</li>
<li>Install the plugin:{_term("Terminal", "claude plugin install tokenspaire@tokenspaire")}Both commands report "Successfully …". The note that the option <code>language</code> is not set yet is fine: without a setting the language follows your system.</li>
<li>Restart Claude Code (new session).</li>
</ol>
<p>Inside Claude Code it also works in one step: <code>/plugin install tokenspaire --marketplace backsAIde/tokenspAIre</code>.</p>
{_bild("github-install-en.png", "Figure 2: The install section on the project page github.com/backsAIde/tokenspAIre.")}
<h2>Route 2: let Claude set it up</h2>
<p>Write in Claude Code:</p>
{_term("Claude Code", "Set up tokenspAIre following https://github.com/backsAIde/tokenspAIre/blob/main/SETUP.md")}
<p><code>SETUP.md</code> is a guide written for Claude. Claude checks the versions, looks whether tokenspAIre is already there (installed twice it would cost tokens twice), installs it, checks the connection and reports the result. Claude does <b>not</b> start saving: you decide that after the analysis.</p>
<h2>Route 3: by hand</h2>
{_term("Terminal", "git clone https://github.com/backsAIde/tokenspAIre.git tokenspAIre<br>claude mcp add --scope user tokenspaire -- node /path/to/tokenspAIre/dist/server.mjs")}
<p>Write the full path with forward slashes <code>/</code>, also on Windows. No <code>npm install</code> is needed: <code>dist/server.mjs</code> contains everything.</p>
<h2>Check that it runs</h2>
<p>Type <code>/mcp</code> in Claude Code. It lists <code>plugin:tokenspaire:tokenspaire</code> (routes 1 and 2) or <code>tokenspaire</code> (route 3) as "connected".</p>
<h2>Moving from Token-Sparer</h2>
<p>Up to version 1.1.0 tokenspAIre was called "Token-Sparer". If you have the old version, remove it and install the new one as in route 1:</p>
{_term("Terminal", "claude plugin uninstall token-sparer@token-sparer<br>claude plugin marketplace remove token-sparer")}
<p>Backups and savings runs stay in the old folder <code>~/.token-sparer/</code>. tokenspAIre keeps using it, so earlier runs can be undone as usual.</p>
'''),
        ('The first analysis', f'''
<p>Start a <b>new</b> session in the folder you work in most and simply write:</p>
{_term("Claude Code", "tokenspAIre: analyse")}
<p>Or as a command: type <code>/</code> and "analyse", Claude Code suggests it. The analysis <b>changes nothing</b>. It takes about a minute because it measures the baseline with a real short run.</p>
{_term("Output (example, shortened)", """<b># Token analysis (21/12/2026, 10:30)</b>

Folder: /home/alex/projects/example

<b>Baseline: 88,582 tokens on every step</b>, measured exactly.

<b>## Proposals</b> (nothing is deleted, everything can be undone)
- konnektoren: 3 connectors were never used in 30 days,
  about 2,900 tokens per step (estimate). Switched off in this
  folder only: Calendar (12 tools), Sketchboard (31 tools), …
- skill_budget: shorten the skill listing (… 0.0025, now default 0.01)
- zusammenfassen: compact earlier (… 250,000, now default)
- sparregel: a short working rule in your personal CLAUDE.md

Apply: tool sparen (all proposals or single levers).

<b>## Last 14 days</b>
| Metric                      | value   |
| Cost per call (units)       | 33,657  |
| Start context (median)      | 107,415 |
…""")}
<p>Read the proposals calmly. Each lever is explained in the chapter "The levers". The table "Last 14 days" shows how you have worked so far; it is used for the comparison later.</p>
<div class="box tipp"><b>Folder:</b> without one, the analysis uses the session's folder. For another folder just say so, e.g. "tokenspAIre: analyse for /home/alex/projects/web". Claude Code must already know the folder, so open a session there once.</div>
'''),
        ('Saving', f'''
<p>If the proposals suit you, write:</p>
{_term("Claude Code", "tokenspAIre: sparen")}
<p>For single levers name them, e.g. "tokenspAIre: sparen, only skill_budget and zusammenfassen".</p>
{_ablauf({"titel": "What happens on “sparen”", "schritte": [("Measure", "baseline before"), ("Inventory", "checksums, backup"), ("Change", "logged first"), ("Measure", "baseline after"), ("Compare", "point is set")], "zurueck": "rueckgaengig: exactly the logged values back", "fuss": "Every change is in the log before it is written. An abort never leaves an unlogged change behind.", "unterschrift": "Figure 3: Flow of a savings run."})}
{_term("Output (example)", """<b># Saved (21/12/2026, 10:42)</b>

- konnektoren: switched off in this folder: Calendar, Sketchboard, Weather
- skill_budget: skillListingBudgetFraction default → 0.0025
- zusammenfassen: autoCompactWindow default → 250000
- sparregel: rule block added to CLAUDE.md

<b>Baseline: 88,582 → 58,964 tokens per step (−33.4 %)</b>, measured exactly.

Takes effect from the next session (please restart running sessions).
Run: 2026-12-21T09-42-13-512Z. Undo with the tool rueckgaengig.""")}
<div class="box achtung"><b>Important:</b> the changes take effect in a <b>new</b> session only. Please end running sessions and start them again.</div>
<p>Values you have already set stricter yourself are never loosened. If your <code>autoCompactWindow</code> is already 200,000, it stays that way.</p>
'''),
        ('Comparing', f'''
<p>After a few days of normal work, <code>vergleich</code> shows what really changed:</p>
{_term("Claude Code", "tokenspAIre: vergleich")}
<p>It compares the 14 days before the comparison point with the time after it. Each session counts by its start, each call only once. The key figure is <b>cost per call</b>: it weighs by the ratio of API list prices (input 1, cache read 0.1, cache write 1.25 or 2, output 5).</p>
{_term("Output (example, shortened)", """| Metric                       | before  | after   | change  |
| Cost per call (units)        | 33,657  | 22,410  | −33.4 % |
| Start context (median)       | 107,415 | 74,020  | −31.1 % |
| Sessions over 300,000 tokens | 35.3 %  | 18.0 %  |         |

Report saved: ~/.tokenspaire/berichte/vergleich-2026-12-28.md""")}
<div class="box merke"><b>Reliability:</b> with fewer than 500 calls since the comparison point, tokenspAIre says the comparison is not reliable yet. Just keep working and compare again later.</div>
<h2>Set the comparison point yourself</h2>
<p><code>sparen</code> sets the comparison point automatically. To measure something else, e.g. a change to your own rules, set it to now with <code>stichtag</code>.</p>
'''),
        ('Undo', f'''
<p>Every savings run can be undone, fully or lever by lever.</p>
<ol class="schritte">
<li>List the runs:{_term("Claude Code", "tokenspAIre: rueckgaengig")}Without anything else you get a list with run id, date, folder and levers.</li>
<li>Undo the latest run completely:{_term("Claude Code", "tokenspAIre: rueckgaengig latest")}</li>
<li>Or a single lever:{_term("Claude Code", "tokenspAIre: rueckgaengig 2026-12-21T09-42-13-512Z, only zusammenfassen")}</li>
<li>Start a new session.</li>
</ol>
<p>Exactly the logged values are restored. If you have changed a value yourself in the meantime, tokenspAIre leaves it alone and tells you ("left alone"). At the end it checks with checksums whether the files are exactly as before.</p>
<div class="box tipp"><b>Emergency by hand:</b> all backups are in <code>~/.tokenspaire/sicherungen/</code> (the last ten), with copies of <code>settings.json</code>, <code>.claude.json</code> and <code>CLAUDE.md</code> from before the change.</div>
'''),
        ('The levers', '''
<h2>konnektoren (connectors)</h2>
<p>Connectors (MCP servers) bring tools, and their names are in the context on every step. tokenspAIre looks in your logs for connectors you have <b>never</b> used in 30 days and switches only those off, and <b>only for the chosen folder</b>. Other folders and the connector itself stay untouched. Technically: an entry in the folder's <code>disabledMcpServers</code> in <code>~/.claude.json</code>.</p>
<h2>skill_budget</h2>
<p>Claude Code puts a list of all skills into the context. <code>skillListingBudgetFraction: 0.0025</code> shortens their descriptions. Measured: up to 7,100 tokens less per step; in tests Claude found the right skills just as often.</p>
<h2>zusammenfassen (compact)</h2>
<p><code>autoCompactWindow: 250000</code> lets Claude Code compact long sessions earlier. Estimated 6 to 11 % lower cost. Downside: details of earlier steps are lost sooner. If you need very long sessions with many details, leave this lever out.</p>
<h2>sparregel (rule)</h2>
<p>A short, marked rule block in your personal <code>~/.claude/CLAUDE.md</code>: new session for a new topic, bundle independent calls, filter long output, crop images. If a rule of this kind is already there (heading "Token-Sparen" or "Token saving"), nothing is added twice.</p>
<div class="box wichtig"><b>What tokenspAIre never does:</b> it deletes no skills, connectors, rules or notes. It changes no project files. It switches nothing off globally.</div>
'''),
        ('Security and privacy', '''
<ul>
<li><b>Local only.</b> tokenspAIre runs on your machine over standard input and output (stdio). It opens no network connection and sends no telemetry.</li>
<li><b>No content.</b> From Claude Code's session logs it reads usage numbers, timestamps and tool names only, never the text of your conversations.</li>
<li><b>Own data</b> lives in <code>~/.tokenspaire/</code>: log of runs, comparison point, measurement history, reports, backups.</li>
<li><b>Safe changes.</b> Files are written atomically (new file first, then rename). If Claude Code changes <code>.claude.json</code> at the same time, nothing is overwritten; it retries. Several runs at once lock each other out.</li>
<li><b>Folder check.</b> Only folders Claude Code already knows are accepted; no drive or root folders.</li>
<li><b>Checked</b> with its own tests (in throw-away folders, never on real files) on Windows, macOS and Linux, an independent code review and SonarCloud.</li>
</ul>
<div class="box merke"><b>Measurement runs:</b> the baseline measurement starts Claude Code briefly without session storage (<code>--no-session-persistence</code>) with the prompt "Antworte nur mit: OK" (reply only with: OK). It does not show up in your history.</div>
'''),
        ('Setting the language', f'''
<p>All output exists in German and English. Without a setting, tokenspAIre follows your system language.</p>
<ul>
<li><b>Plugin:</b> in Claude Code run <code>/plugin configure tokenspaire@tokenspaire</code> and pick <code>en</code>, <code>de</code> or <code>auto</code> for "Language / Sprache". Or when installing: <code>--config language=en</code>.</li>
<li><b>Installed by hand:</b> pass an environment variable:{_term("Terminal", "claude mcp add --scope user -e TOKENSPAIRE_LANG=en tokenspaire -- node /path/to/tokenspAIre/dist/server.mjs")}</li>
</ul>
<p>Tool and lever names stay the same in both languages (<code>sparen</code>, <code>rueckgaengig</code> …), so commands and guides fit everywhere.</p>
'''),
        ('Frequent questions', '''
<dl class="faq">
<dt>The analysis says "Claude Code does not know this folder yet".</dt>
<dd>Open a Claude Code session in that folder once (<code>cd</code> into it, then <code>claude</code>). Then the analysis works. Always give full paths.</dd>
<dt>"Claude Code (program "claude") was not found."</dt>
<dd>tokenspAIre starts <code>claude</code> itself for the measurement. Check <code>claude --version</code> in a terminal. If that fails, reinstall Claude Code or add the folder of <code>claude</code> to your PATH, then restart Claude Code.</dd>
<dt><code>/mcp</code> shows "failed".</dt>
<dd>Usually Node.js is too old. <code>node --version</code> must show 20 or higher. Then restart Claude Code. To double-check, run <code>node &lt;path&gt;/dist/server.mjs</code> in a terminal: it waits silently for input (stop with Ctrl+C). An error there names the cause.</dd>
<dt>I notice nothing after saving.</dt>
<dd>The changes take effect in new sessions only. End all running sessions and start again. <code>vergleich</code> shows the effect after a few days.</dd>
<dt>I need a switched-off connector after all.</dt>
<dd><code>rueckgaengig</code> with the run and "only konnektoren". Or switch the connector back on for this folder with <code>/mcp</code> in Claude Code; tokenspAIre respects that in a later undo.</dd>
<dt>"Another tokenspAIre run is busy."</dt>
<dd>Two sessions saved at the same time. Wait a moment and try again. A stuck lock is released by tokenspAIre itself after 30 seconds.</dd>
<dt>"… is not valid JSON. Nothing changed."</dt>
<dd>A settings file is damaged, often after editing it by hand. Open the named file in an editor and fix it, or copy a backup back from <code>~/.tokenspaire/sicherungen/</code>. tokenspAIre changed nothing.</dd>
<dt>Do I need backsAIde?</dt>
<dd>No. tokenspAIre is an independent free project under the MIT licence and runs without backsAIde.</dd>
</dl>
'''),
        ('Uninstall', f'''
<ol class="schritte">
<li>First undo all savings runs: <code>rueckgaengig</code> shows the list, then <code>rueckgaengig &lt;id&gt;</code> for each run.</li>
<li>Remove the plugin:{_term("Terminal", "claude plugin uninstall tokenspaire@tokenspaire<br>claude plugin marketplace remove tokenspaire")}Installed by hand: <code>claude mcp remove --scope user tokenspaire</code>.</li>
<li>Optionally delete the own data: the folder <code>~/.tokenspaire/</code>. It also holds the backups, so only after step 1.</li>
</ol>
{_bild("github-repo.png", "Figure 4: Project page with source code, licence and releases: github.com/backsAIde/tokenspAIre.")}
<p>Questions and bug reports: via "Issues" on the project page or to info@backsaide.de.</p>
'''),
    ]
