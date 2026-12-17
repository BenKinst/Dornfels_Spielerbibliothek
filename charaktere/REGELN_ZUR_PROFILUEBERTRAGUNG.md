# Regelung zur Übertragung von Heldenprofilen

## 1. Maßgebliche Gestaltungsgrundlage

Der verbindliche Aufbau, die Gestaltung, die Bedienung und die Qualitätsprüfung aller Charakterseiten richten sich nach dem **Standard für Charakterseiten der Spielerbibliothek** im Abenteuer-Repository unter `03_Entscheidungen/06_Standard_fuer_Charakterseiten.md`.

Die Datei `charaktere/musterseite.html` bleibt eine technische und inhaltliche Musterseite. Sie ist nicht länger eine abschließende Positivliste und darf den verbindlichen Charakterseitenstandard nicht einschränken.

## 2. Maßgebliche Inhaltsquellen

- Charakterwerte, Fertigkeiten, Zauber, Ausrüstung und Hintergrundangaben werden ausschließlich aus den jeweils freigegebenen Projektquellen übernommen.
- Die Musterseite und vorhandene Charakterseiten dienen als Orientierung für bereits etablierte Feldbezeichnungen und Darstellungsformen, soweit sie dem verbindlichen Standard entsprechen.
- Fehlende, unklare oder nicht belegte Angaben werden nicht ergänzt oder geraten.
- Nicht zutreffende Inhaltsbereiche dürfen gemäß dem Charakterseitenstandard entfallen.

## 3. Übertragung und Darstellung

- Angaben aus einer Helden-Datei werden in den jeweils passenden Bereichen des verbindlichen Standards dargestellt.
- Die Bezeichnung eines Wertes darf verständlich erläutert werden; seine regeltechnische Bedeutung und sein Inhalt dürfen dadurch nicht verändert werden.
- Wiederholbare Inhalte wie Fertigkeiten, Zauber, Waffen und Ausrüstungsgegenstände werden vollständig und in einer zum Datentyp passenden Form dargestellt.
- Zusätzliche, durch den Charakterseitenstandard vorgesehene Unterbereiche oder Tabellen dürfen verwendet werden, auch wenn sie in einer älteren Musterseite noch nicht enthalten sind.
- Hintergrundgeschichten werden inhaltlich unverändert aus freigegebenen Quellen übernommen. Eine Gliederung mit Absätzen und Zwischenüberschriften ist zulässig; biografische Inhalte dürfen nicht eigenständig ergänzt, umgedeutet oder gekürzt werden.

## 4. Datenstruktur und technische Umsetzung

- Strukturierte Charakterdaten werden pro Charakter in einer eigenständigen JSON-Datei gepflegt. Die Hintergrundgeschichte liegt separat in einer eindeutig zugeordneten Markdown-Datei.
- Die JSON-Datei folgt der im Charakterseitenstandard festgelegten versionierten Datenstruktur. Nicht vorhandene Angaben und nicht zutreffende Bereiche werden ausgelassen; es werden keine Platzhalter oder künstlichen Nullwerte angelegt.
- Jeder regelrelevante Wert enthält direkt an seinem Datensatz eine konkrete Quellenangabe mit Quelldokument und möglichst genauer Fundstelle.
- Die vollständigen Parser-Rohdaten werden in Schema v2 unter `sourceData` gespeichert. Der Parser übernimmt Zellinhalte unverändert und erfindet keine feldbezogenen Statusangaben. Insbesondere werden `confirmed` oder `provisional` nicht aus dem Profilmarker abgeleitet. Falls künftig zusätzlich normalisierte Darstellungswerte gepflegt werden, müssen deren Status und Quellenbelege gesondert nachgewiesen und gemäß dem verbindlichen Charakterseitenstandard dargestellt werden.
- Ein gemeinsamer Profilrenderer lädt und validiert die JSON-Daten und die Hintergrund-Markdown-Datei und erzeugt die vorhandenen Profilbereiche. Das Rendern der Daten bleibt von den allgemeinen CSS- und Interaktionskomponenten getrennt.
- Zauberwirkungen werden ausschließlich in `content/zauberlexikon.json` gepflegt. Jeder Eintrag unter `spells` enthält ausschließlich `id` und – sofern bereits gepflegt – `effect`. Zaubernamen, Legacy-IDs und sonstige Zusatzfelder werden nicht im Lexikon gespeichert; der Zaubername bleibt in den Charakterdaten bzw. Parser-Rohdaten erhalten.
- Bei Schema-v1-Profilen enthält jeder Zauber die explizite `lexiconId` als Referenz auf die `id` des zentralen Lexikons. Ein `effect`-Feld im Charakterprofil ist unzulässig.
- Bei Schema-v2-Profilen wird die Lexikon-ID eindeutig aus Spruchlistenname und Spruchstufe gebildet. Der Profilrenderer leitet dieselbe ID aus den unveränderten Parser-Rohdaten unter `sourceData.tables` ab und löst damit den Lexikoneintrag auf. Die abgeleitete ID wird nicht zusätzlich in die Rohdaten geschrieben.
- Der Profilrenderer lädt das zentrale Zauberlexikon und liest die Wirkungsbeschreibung ausschließlich aus `effect`. Wirkungsbeschreibungen werden nicht aus Charakterprofilen übernommen oder in ihnen gespeichert.
- Das Synchronisierungsskript darf fehlende Lexikoneinträge als wirkungsfreie Stubs mit ausschließlich `id` anlegen und vorhandene Einträge anhand ihrer ID abgleichen. Es darf Wirkungsbeschreibungen weder aus Profilen ins Lexikon kopieren noch automatisch erzeugen oder verändern.
- Schema v2 bewahrt die vollständigen Parser-Tabellen als Rohdaten in `sourceData`; die Tabellen, Spalten, Zeilen und Zellwerte bleiben in ihrer Quellreihenfolge erhalten. Diese verlustfreie Rohdatenhaltung ist von einer späteren fachlich normalisierten Darstellung zu unterscheiden.
- Der Renderer stellt die gelieferten Werte dar, berechnet aber keine Charakterwerte und ersetzt keine Prüfung anhand der Regelwerks- und Charakterquellen.
- Der Profilmarker bestätigt ausschließlich, dass die vollständigen Profildaten dem gesicherten Parser-Rohdatenbestand entsprechen. Er ist keine Bestätigung der fachlichen Richtigkeit einzelner Regelwerte.
- Charakterindividuelle Daten gehören in die Inhaltsdateien, nicht in den Renderer oder in allgemeine Interaktionsskripte.

## 5. Datenqualität und offene Punkte

- Jeder angezeigte regelrelevante Wert muss einer konkreten Projektquelle und einer prüfbaren Fundstelle zugeordnet werden können.
- Endwerte und Rechenwege müssen mit den maßgeblichen Regelwerks- und Charakterquellen übereinstimmen.
- Vorläufige Werte, offene Entscheidungen und bestätigte Festlegungen müssen unterscheidbar bleiben.
- Nicht vorhandene Angaben und nicht zutreffende Bereiche werden ausgelassen. Fehlende Daten werden nicht als „keine Angabe“ oder durch leere Felder ausgegeben.
- Nicht zuordenbare oder widersprüchliche Angaben werden vor Veröffentlichung außerhalb des Profils zur Klärung festgehalten.

## 6. Abschlussprüfung

Vor Veröffentlichung wird jedes Profil gegen den verbindlichen Charakterseitenstandard und seine Quellen geprüft:

1. Aufbau, Reihenfolge, Gestaltung und Bedienung entsprechen dem Standard.
2. Alle dargestellten Inhalte sind durch die jeweils maßgeblichen Projektquellen gedeckt; HGG-Texte müssen ausdrücklich freigegeben sein. Der Profilmarker bestätigt die technische Vollständigkeit der Parserübernahme, nicht die fachliche Richtigkeit.
3. Jeder regelrelevante Wert besitzt eine konkrete Quellenangabe mit prüfbarer Fundstelle.
4. Vorläufige Werte sind sichtbar gekennzeichnet; fehlende Angaben und nicht zutreffende Bereiche werden ausgelassen.
5. JSON-Datei und Hintergrund-Markdown sind korrekt zugeordnet, geladen und verarbeitet.
6. Tabellen, Wertfelder, Tooltips und Akkordeons sind auf Desktop und Mobilgeräten bedienbar.
7. Die Hintergrundgeschichte entspricht der freigegebenen Quelldatei.
8. Die Seite enthält keine unbeabsichtigten Testhinweise oder Verweise auf isolierte Testdateien.
## 7. Getrennte HGG-Freigabe und automatische Profilfreigabe

Eine veröffentlichte Charakterseite benötigt zwei voneinander unabhängige Marker. Sie beziehen sich auf unterschiedliche Inhalte und haben unterschiedliche Voraussetzungen:

- **Hintergrundgeschichte:** Die öffentliche Hintergrund-Markdown-Datei beginnt mit `<!-- dornfels-story: freigegeben -->`. Der private HGG-Exporter ergänzt diesen Marker ausschließlich für Spielerfassungen, die in `freigaben.json` ausdrücklich freigegeben und durch den passenden SHA-256-Wert an den konkreten Textstand gebunden sind. Neue HGGs werden nicht automatisch freigegeben.
- **Charakterprofil:** Das JSON-Profil enthält auf oberster Ebene `publicationMarker`. Der Exporter setzt `dornfels-profile: freigegeben` automatisch, wenn jedes Profil vollständig mit dem gesicherten Parser-Rohdatenbestand übereinstimmt und der gesamte erwartete Profilbestand vorhanden ist. Bei fehlenden, doppelten oder abweichenden Daten wird der Marker nicht gesetzt und der Export bricht ab.
- **Keine manuelle Profilfreigabe:** Es gibt kein separates Profilfreigabemanifest und keine zusätzliche manuelle Freigabeentscheidung für den Profilmarker. Der Marker bestätigt ausschließlich die vollständige, verlustfreie Parserübernahme.
- **Unabhängige Prüfung:** Startseite und Produktionsseiten-Renderer prüfen beide Marker sowie die Zuordnung der Profil-ID. Fehlt einer der Marker oder kann die Zuordnung nicht geprüft werden, bleibt die Charakterseite gesperrt.
- **Keine gegenseitige Übertragung:** Eine HGG-Freigabe setzt oder verändert niemals den Profilmarker. Die automatische Profilfreigabe setzt oder verändert niemals die HGG-Freigabe.

Die Marker sind eine Anzeige- und Veröffentlichungslogik innerhalb der öffentlichen Spielerbibliothek, kein technischer Zugriffsschutz für öffentlich abrufbare Dateien.
