# Archiv – historische Prototypen und Sicherungskopien

Die hier abgelegten Dateien wurden aus den aktiven Verzeichnissen entfernt. Sie sind keine Produktionsseiten und keine freigegebenen Inhaltsquellen.

Der Ordner beginnt absichtlich mit einem Unterstrich: GitHub Pages/Jekyll nimmt ihn dadurch nicht in die veröffentlichte Website auf. Die Dateien bleiben im Repository zur Nachvollziehbarkeit und können bei Bedarf eingesehen werden.

## Archivbestand

### Heiler

- `charaktere/heiler_bak.html` und `content/heiler_bak.md`: ältere Sicherungskopien. Die produktiven Dateien sind `../charaktere/heiler.html` und `../content/heiler.md`.
- `charaktere/heiler-komponenten-test.html` und `content/heiler-komponenten-test.md`: frühere Komponentenstandard-Testseite mit separater Testfassung der Geschichte. Nicht Teil der aktuellen Produktionsnavigation.

### Zauberer

- `charaktere/zauberer-json-test.html` und `content/zauberer.json`: älterer Prototyp mit Schema v1. Die JSON-Datei ist keine Produktionsquelle.
- `charaktere/zauberer-rohdaten-test.html`: frühere Schema-v2-Rohdaten-Testseite. Die eigentlichen Produktionsdaten bleiben unter `../content/character-data-v2/zauberer.json`.

## Warum einige Testdateien bleiben

Der Workflow `.github/workflows/pr-browser-preview.yml` prüft weiterhin gezielt den alten Schema-v1-Prototyp und die Schema-v2-Rohdaten-Testseite als Regressionstests. Er greift dafür direkt auf die Dateien in diesem Archiv zu. Sie liegen damit nicht mehr im aktiven Seitenbereich, bleiben aber als technische Prüffälle erhalten.

Diese Archivdateien dürfen nicht als aktuelle Charakterwerte, Hintergrundgeschichten oder Freigabequellen verwendet werden. Für die Veröffentlichung sind ausschließlich die aktiven Produktionsseiten und Daten unter `charaktere/` und `content/character-data-v2/` sowie die freigegebenen Hintergrunddateien maßgeblich.
