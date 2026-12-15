# Dornfels – Spielerbibliothek

Öffentliche Spielerbibliothek zum Abenteuer **„Die letzten Schreie von Dornfels“**.

- [Spielerbibliothek öffnen](https://benkinst.github.io/Dornfels_Spielerbibliothek/)
- [Musterseite der Charakterprofile](https://benkinst.github.io/Dornfels_Spielerbibliothek/charaktere/musterseite.html)

## Aufbau

- `charaktere/`: öffentliche Charakterseiten und die verbindliche technische Regelung zur Profilübertragung.
- `content/character-data-v2/`: strukturierte Charakterprofile mit vollständigen Parser-Rohdaten.
- `content/`: Hintergrundgeschichten und weitere Inhaltsdaten.
- `assets/`: gemeinsamer Profilrenderer, Gestaltung und wiederverwendbare Interaktionen.
- `schemas/`: versionierte JSON-Schemata.
- `tests/`: automatisierte Schema-, Daten- und Produktionsseitenprüfungen.

## Freigabemarker

Eine Charakterseite wird nur angezeigt, wenn sowohl die Hintergrundgeschichte als auch das Charakterprofil den jeweils erforderlichen Marker tragen:

- Der HGG-Marker `dornfels-story: freigegeben` steht für eine ausdrücklich freigegebene Spielerfassung.
- Der Profilmarker `dornfels-profile: freigegeben` wird automatisch gesetzt, nachdem der vollständige Profilbestand mit den gesicherten Parser-Rohdaten abgeglichen wurde.

Die beiden Marker sind voneinander unabhängig. Der Profilmarker ist eine technische Vollständigkeitsbestätigung und keine fachliche Regelwerksfreigabe. Die Marker sind kein technischer Zugriffsschutz für öffentlich abrufbare Dateien.

Weitere technische Vorgaben stehen in [`charaktere/REGELN_ZUR_PROFILUEBERTRAGUNG.md`](charaktere/REGELN_ZUR_PROFILUEBERTRAGUNG.md).
