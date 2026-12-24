# Immo Finder

App für den iPhone-Home-Bildschirm: Kaufangebote in Deutschland nach Bundesland und Stadt suchen, Kaufnebenkosten, Kreditrate und Cashflow sofort berechnen.

- Angebote kommen über die Schnittstelle von Somantic. Jeder Nutzer trägt in der App seinen eigenen Schlüssel ein.
- **Schlüssel und Angebote gehören nie in dieses Repository.** Beides bleibt nur im Speicher des Geräts.
- Für den privaten Gebrauch. Die öffentliche Anzeige von Inseraten ist nach den AGB von Somantic (Ziffer 15.5) nur unter Bedingungen erlaubt.

Dateien: `index.html` (Oberfläche), `app.js` (Suche und Bedienung), `rechnen.js` (Berechnung), `sw.js` (offline öffnen).

`kfw.js` enthält die Förderregeln, `kfw.json` die KfW-Zinsen. Der Ablauf `KfW-Zinsen aktualisieren` prüft die Zinsen täglich beim KfW-Konditionenanzeiger.
