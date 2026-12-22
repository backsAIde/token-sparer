# Builds the tokenspAIre handbook as PDF (German and English), same layout rules as the backsAIde handbooks:
# A4, title page with version line, table of contents with page numbers (second pass via pymupdf), footer.
# Usage: python docs/handbuch/build.py [de|en|beide]   (output: docs/handbuch/pdf/)
import base64
import json
import os
import re
import subprocess
import sys

import pymupdf

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
import inhalt  # noqa: E402

with open(os.path.join(HIER, '..', '..', 'package.json'), encoding='utf-8') as _f:
    _version = json.load(_f)['version']
if not re.fullmatch(r'\d+\.\d+\.\d+', _version):
    raise SystemExit(f'Unerwartete Version in package.json: {_version!r}')
VERSION = _version
STAND = '22.12.2026'
# Fixed output folder and fixed choices: no path or language is taken from the command line as is.
AUS = os.path.join(HIER, 'pdf')
WAHLEN = {'de': ('de',), 'en': ('en',), 'beide': ('de', 'en')}
_wahl = sys.argv[1] if len(sys.argv) > 1 else 'beide'
if _wahl not in WAHLEN:
    raise SystemExit('Aufruf: python docs/handbuch/build.py [de|en|beide]')
SPRACHEN = next(werte for name, werte in WAHLEN.items() if name == _wahl)
os.makedirs(AUS, exist_ok=True)
# Chrome prints into fixed work files; the finished PDF is then moved to its final name.
DRUCK_HTML = os.path.join(HIER, '_druck.html')
DRUCK_PDF = os.path.join(HIER, '_druck.pdf')
DRUCK_OPTS = os.path.join(HIER, '_druck.json')

# The title shows the wordmark (light version for white paper), the same file as the README.
with open(os.path.join(HIER, '..', 'schriftzug-hell.svg'), 'rb') as _f:
    LOGO = 'data:image/svg+xml;base64,' + base64.b64encode(_f.read()).decode('ascii')

T = {
    'de': {'html': 'de', 'hb': 'Handbuch', 'ver': 'Version', 'datei': 'Handbuch', 'stand': 'Stand', 'inhalt': 'Inhalt',
           'seite': 'Seite', 'von': 'von', 'kontakt': 'Kontakt',
           'unter': 'Misst, wo die Tokens von Claude Code hingehen, senkt die Grundlast und zeigt den Vorher-nachher-Vergleich. Schritt für Schritt: Installation, Analyse, Sparen, Zurücknehmen.',
           'frei': 'Freie Software unter der MIT-Lizenz: für alle kostenlos, auch für Firmen. Läuft nur auf deinem Rechner, keine Telemetrie.',
           'recht': 'Software und Handbuch stehen unter der MIT-Lizenz (Datei LICENSE). Ohne Gewährleistung, soweit gesetzlich zulässig; die gesetzliche Haftung für Vorsatz und grobe Fahrlässigkeit, für Schäden an Leben, Körper oder Gesundheit und nach dem Produkthaftungsgesetz bleibt unberührt. Unabhängiges Projekt, nicht mit Anthropic verbunden; Claude und Claude Code sind Marken von Anthropic.'},
    'en': {'html': 'en', 'hb': 'Handbook', 'ver': 'Version', 'datei': 'Handbook-EN', 'stand': 'As of', 'inhalt': 'Contents',
           'seite': 'Page', 'von': 'of', 'kontakt': 'Contact',
           'unter': 'Measures where the tokens of Claude Code go, lowers the baseline and shows the before/after comparison. Step by step: installation, analysis, saving, undo.',
           'frei': 'Free software under the MIT licence: free of charge for everyone, companies included. Runs on your machine only, no telemetry.',
           'recht': 'The software and this handbook are licensed under the MIT licence (file LICENSE). No warranty, to the extent permitted by law; statutory liability for intent and gross negligence, for injury to life, body or health and under product liability law remains unaffected. Independent project, not affiliated with Anthropic; Claude and Claude Code are trademarks of Anthropic.'},
}

CSS = """
@page { size: A4; margin: 18mm 17mm 20mm 17mm; }
* { box-sizing: border-box; }
body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11pt; line-height: 1.5; color: #1d2433; margin: 0; }
h1 { font-size: 22pt; color: #1f3d8a; margin: 0 0 10pt; padding-bottom: 6pt; border-bottom: 3px solid #3b6fd8; page-break-before: always; }
h1 .nr { color: #3b6fd8; margin-right: 8pt; }
h2 { font-size: 14pt; color: #1f3d8a; margin: 16pt 0 6pt; page-break-after: avoid; }
p { margin: 0 0 7pt; }
code { font-family: Consolas, 'Courier New', monospace; font-size: 9.5pt; background: #eef1f6; padding: 1pt 3pt; border-radius: 3pt; word-break: normal; overflow-wrap: anywhere; }
table.tab code { white-space: nowrap; }
pre { white-space: pre-wrap; word-break: break-all; margin: 0; }
.term { margin: 6pt 0 10pt; border-radius: 6pt; overflow: hidden; page-break-inside: avoid; border: 1px solid #222; }
.term-kopf { background: #2b2f3a; color: #cfd6e4; font-size: 8.5pt; padding: 3pt 8pt; }
.term pre { background: #12151c; color: #e8edf5; font-family: Consolas, monospace; font-size: 9pt; padding: 8pt 10pt; }
.term pre b { color: #8fb4ff; }
.box { border-radius: 6pt; padding: 7pt 10pt; margin: 8pt 0 10pt; page-break-inside: avoid; }
.tipp { background: #fff8db; border-left: 5pt solid #e0b400; }
.achtung { background: #fde8e8; border-left: 5pt solid #d33; }
.wichtig { background: #e8effd; border-left: 5pt solid #3b6fd8; }
.merke { background: #e8f6ec; border-left: 5pt solid #2e8b57; }
ol.schritte { counter-reset: s; list-style: none; padding-left: 0; margin: 4pt 0 10pt; }
ol.schritte > li { counter-increment: s; position: relative; padding-left: 30pt; margin-bottom: 6pt; min-height: 20pt; page-break-inside: avoid; }
ol.schritte > li::before { content: counter(s); position: absolute; left: 0; top: 0; width: 20pt; height: 20pt; border-radius: 50%; background: #3b6fd8; color: #fff; font-weight: 700; text-align: center; line-height: 20pt; font-size: 10pt; }
ul { margin: 4pt 0 10pt; padding-left: 16pt; } ul li { margin-bottom: 3pt; }
figure.bild { margin: 8pt auto 12pt; page-break-inside: avoid; text-align: center; }
figure.bild img { width: 100%; border: 1px solid #c8cfdb; border-radius: 6pt; box-shadow: 0 1pt 4pt rgba(0,0,0,.15); }
figure.bild svg.grafik { width: 100%; height: auto; font-family: 'Segoe UI', Arial, sans-serif; }
figcaption { font-size: 9pt; color: #555; margin-top: 4pt; font-style: italic; }
table.tab { width: 100%; border-collapse: collapse; font-size: 10pt; margin: 6pt 0 10pt; page-break-inside: avoid; }
table.tab th { background: #e8effd; color: #1f3d8a; text-align: left; padding: 4pt 6pt; }
table.tab td { border-bottom: 1px solid #d5dbe5; padding: 4pt 6pt; vertical-align: top; }
dl.faq dt { font-weight: 700; color: #1f3d8a; margin-top: 8pt; page-break-after: avoid; }
dl.faq dd { margin: 1pt 0 4pt 14pt; }
.titel { height: 255mm; display: flex; flex-direction: column; justify-content: space-between; padding: 12mm 5mm 5mm; }
.titel .logo { width: 130mm; height: auto; display: block; }
.titel .name { font-size: 30pt; font-weight: 700; color: #1f3d8a; margin-top: 8mm; }
.titel .name .ai { display: inline-block; font-weight: 800; background: linear-gradient(90deg, #818cf8, #a855f7 55%, #e046d9); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; }
.titel .ver { font-size: 9.5pt; color: #666; margin-top: 4pt; }
.titel .art { font-size: 26pt; font-weight: 700; margin-top: 12mm; color: #1d2433; }
.titel .unter { font-size: 13pt; color: #444; margin-top: 6pt; max-width: 150mm; }
.titel .frei { font-size: 13pt; font-weight: 700; color: #1e5b34; background: #eaf6ee; border-left: 4pt solid #2e8b57; padding: 8pt 12pt; margin-top: 14mm; max-width: 150mm; }
.titel .info { font-size: 10pt; color: #555; border-top: 1px solid #ccc; padding-top: 8pt; }
.toc table { width: 100%; border-collapse: collapse; font-size: 11.5pt; }
.toc td { padding: 4pt 0; border-bottom: 1px dotted #bbb; }
.toc td.nr { width: 12mm; color: #3b6fd8; font-weight: 700; }
.toc td.s { width: 14mm; text-align: right; }
"""

FOOT = ('<div style="font-family:Segoe UI,Arial,sans-serif;font-size:7.5pt;color:#666;width:100%;padding:0 17mm;display:flex;justify-content:space-between;">'
        '<span>{copy} · tokenspAIre {ver} · {hb}</span><span>{seite} <span class="pageNumber"></span> {von} <span class="totalPages"></span></span></div>')


def html(t, kaps, seiten):
    teile = [f'<!doctype html><html lang="{t["html"]}"><head><meta charset="utf-8"><title>tokenspAIre {VERSION} {t["hb"]}</title><style>{CSS}</style></head><body>']
    teile.append(f'''<section class="titel"><div><img class="logo" src="{LOGO}" alt="tokenspAIre">
      <div class="ver">{t["ver"]} {VERSION}</div><div class="art">{t["hb"]}</div><div class="unter">{t["unter"]}</div><div class="frei">{t["frei"]}</div></div>
      <div class="info">{t["stand"]} {STAND}<br>© 2026 Timo Kaepplinger<br>{t["recht"]}<br>{t["kontakt"]}: info@backsaide.de · github.com/backsAIde/tokenspAIre</div></section>''')
    zeilen = ''.join(f'<tr><td class="nr">{"" if i == 0 else i}</td><td>{titel}</td><td class="s">{seiten.get(titel, "")}</td></tr>'
                     for i, (titel, _) in enumerate(kaps))
    teile.append(f'<section class="toc"><h1>{t["inhalt"]}</h1><table>{zeilen}</table></section>')
    for i, (titel, body) in enumerate(kaps):
        nr = '' if i == 0 else f'<span class="nr">{i}</span>'
        teile.append(f'<section><h1>{nr}{titel}</h1>{body}</section>')
    teile.append('</body></html>')
    return ''.join(teile)


def bilder_pruefen(doc):
    """Stops the build when a chapter points to a picture that is missing (Chromium prints an empty frame)."""
    fehlen = sorted({b for b in re.findall(r'<img src="(bilder/[^"]+)"', doc) if not os.path.exists(os.path.join(HIER, b))})
    if fehlen:
        raise SystemExit('Bilder fehlen, erst mit tools/shots.mjs aufnehmen:\n  ' + '\n  '.join(fehlen))


def drucken(t):
    """Prints DRUCK_HTML to DRUCK_PDF; the command line holds only fixed paths, the options go through a file."""
    foot = FOOT.format(copy='© 2026 Timo Kaepplinger', ver=VERSION, hb=t['hb'], seite=t['seite'], von=t['von'])
    opts = {'paperWidth': 8.27, 'paperHeight': 11.69, 'marginTop': 0.71, 'marginBottom': 0.79, 'marginLeft': 0.67, 'marginRight': 0.67,
            'printBackground': True, 'displayHeaderFooter': True, 'headerTemplate': '<span></span>', 'footerTemplate': foot, 'preferCSSPageSize': True}
    with open(DRUCK_OPTS, 'w', encoding='utf-8') as f:
        json.dump(opts, f)
    befehl = ['node', os.path.join(HIER, 'tools', 'pdf.mjs'), DRUCK_HTML, DRUCK_PDF, DRUCK_OPTS]
    try:
        for _ in range(3):
            if os.path.exists(DRUCK_PDF):
                os.remove(DRUCK_PDF)
            try:
                r = subprocess.run(befehl, capture_output=True, text=True, timeout=120)
            except subprocess.TimeoutExpired:
                continue
            if r.returncode == 0 and os.path.exists(DRUCK_PDF):
                return
        raise SystemExit('PDF nicht erzeugt')
    finally:
        os.remove(DRUCK_OPTS)


def kapitelseiten(pdf_datei, kaps):
    doc = pymupdf.open(pdf_datei)
    seiten = {}
    for i, (titel, _) in enumerate(kaps):
        such = ((f'{i}' if i else '') + titel).replace(' ', '')
        for n in range(2, doc.page_count):
            if doc[n].get_text().replace('\n', '').replace(' ', '').startswith(such):
                seiten[titel] = n + 1
                break
    n = doc.page_count
    doc.close()
    return seiten, n


for sprache in SPRACHEN:
    t = T[sprache]
    kaps = inhalt.kapitel(sprache)
    name = os.path.basename(f'tokenspAIre-{VERSION}-{t["datei"]}')
    seiten = {}
    for _durchlauf in (1, 2):
        text = html(t, kaps, seiten)
        bilder_pruefen(text)
        with open(DRUCK_HTML, 'w', encoding='utf-8') as f:
            f.write(text)
        drucken(t)
        seiten, anzahl = kapitelseiten(DRUCK_PDF, kaps)
    fehlt = [titel for titel, _ in kaps if titel not in seiten]
    os.remove(DRUCK_HTML)
    os.replace(DRUCK_PDF, os.path.join(AUS, name + '.pdf'))
    print(f'{name}.pdf: {anzahl} Seiten' + (f', Kapitel ohne Seite: {fehlt}' if fehlt else ''))
