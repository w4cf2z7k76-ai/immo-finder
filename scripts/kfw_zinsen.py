"""Holt einmal am Tag die Zinsen der KfW-Programme 124, 300 und 308 und schreibt sie in kfw.json.
Bei unplausiblen Daten bleibt die alte Datei unverändert und der Lauf schlägt fehl."""
import datetime, html, json, pathlib, re, sys, time, urllib.request

URL = ('https://www.kfw-formularsammlung.de/KonditionenanzeigerINet/KonditionenAnzeiger'
       '?Bankengruppe=1392435951&ProgrammNameNr=')
ZIEL = pathlib.Path(__file__).resolve().parent.parent / 'kfw.json'
ZEILE = re.compile(r'(\d+)/ ?(\d+)/ ?(\d+) (124|300|308)\b(?:(?!\d+/ ?\d+/).){0,300}?'
                   r'(\d+,\d+) \((\d+,\d+)\) \d+ (\d\d)\.(\d\d)\.(\d{4})')


def lesen(quelltext, nr):
    t = re.sub(r'(?is)<(script|style).*?</\1>|<!--.*?-->', ' ', quelltext)
    t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t)).replace('\xa0', ' '))
    stand = re.search(r'Stand: ?(\d\d)\.(\d\d)\.(\d{4})', t)
    zeilen = [dict(lz=int(m[1]), tf=int(m[2]), zb=int(m[3]), soll=float(m[5].replace(',', '.')),
                   ab=f'{m[9]}-{m[8]}-{m[7]}') for m in ZEILE.finditer(t) if m[4] == nr]
    if not stand or not all(0 <= z['soll'] <= 12 for z in zeilen):
        raise ValueError(f'Programm {nr}: Seite nicht lesbar')
    for lz in (25, 35):
        if not any(z['lz'] == lz and z['zb'] == 10 for z in zeilen):
            raise ValueError(f'Programm {nr}: Zins für {lz} Jahre fehlt')
    return f'{stand[3]}-{stand[2]}-{stand[1]}', zeilen


def main():
    alt = json.loads(ZIEL.read_text('utf-8'))
    heute = datetime.date.today()
    stand, programme = '', {}
    for nr in ('124', '300', '308'):
        r = urllib.request.Request(URL + nr, headers={'User-Agent': 'immo-finder (privat, 1x taeglich)'})
        with urllib.request.urlopen(r, timeout=40) as a:
            s, programme[nr] = lesen(a.read().decode(a.headers.get_content_charset() or 'utf-8', 'replace'), nr)
        stand = max(stand, s)
        time.sleep(3)
    # Ohne neue Zinsen nur alle 5 Tage speichern, damit nicht täglich ein Eintrag entsteht
    if programme == alt['programme'] and (heute - datetime.date.fromisoformat(alt['geprueft'])).days < 5:
        return print('Unverändert')
    ZIEL.write_text(json.dumps(dict(quelle=alt['quelle'], stand=stand, geprueft=str(heute), programme=programme),
                               ensure_ascii=False, indent=1) + '\n', 'utf-8')
    print('Gespeichert, Stand', stand)


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        sys.exit(f'Fehler: {e}')
