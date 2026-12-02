# Änderungsprotokoll

## 0.3 – Fenster, Dateien und zusätzliche Experimente

- Verschiebbare, per Tastatur bedienbare Fenstertrennung; bei schmalen Fenstern vertikal gestapelt.
- Lokaler Dateiexplorer mit zwei Arbeitsbereichen; Dateiauswahl startet eine neue Aufzeichnung. Alte Aufzeichnungen und veraltete Speicheranforderungen werden gegen einen Auswahlzähler geprüft.
- Viz.js-Standalone und MIT-Lizenz aus der Anwenderlieferung integriert; keine npm- oder Graphviz-Installation für den Browsermodus.
- Zehn neue Beispiele: Stack, Queue, Ring, BinarySearchTree, Copying, AdjacencyGraph, Association, ArrayBuffer, FieldHiding, HashBuckets.
- Gleichnamige geerbte Felder werden für die Anzeige qualifiziert.
- Optionale Objektänderungsanzeige: neu sichtbare und nicht mehr erreichbare Objekte werden markiert, mit Pfeilen zur auslösenden Quellzeile.
- Farbe der Codepfeile einstellbar; lokale Variablen werden beim Verlassen ihres Scopes für einen Snapshot durchgestrichen angezeigt.
- Relatives Layout bewusst unverändert; weitere Layoutarbeit und Nim-Aufrufbaum zurückgestellt.


## 0.2 – 2026-12-01

- Gelbe Markierung der zum Snapshot gehörenden Codezeile, unabhängige Hintergrundebene, Ausblenden beim Editieren und CRLF-Normalisierung.
- Überarbeitete relative Layoutberechnung: echte Nachbarschaften, Platzreservierung für explizite Feldarrays, geeignete Feldports, kompaktere lokale Variablen. Unverändertes dot-Layout ohne relative Vorgaben; redundante Feldnamen an Pfeilen zuschaltbar.
- Lesbar formatierte Java-, JavaScript-, HTML- und CSS-Quellen; Browserlogik, DOT-Modell, Layout und Renderer getrennt. `.editorconfig` und CONTRIBUTING.md ergänzt.
- Deklarierte lokale Variablentypen sowie Beispiele für doppelt verkettete Listen, Vererbung und geteilte mehrdimensionale Arrays. Aufgaben zu allen sieben Experimenten.
- Windows-Installationshinweise, optionale native Graphviz-Pfade und auswählbarer Viz.js-/WASM-Adapter. Der optionale npm-Download war in der Testumgebung nicht möglich; native Darstellung geprüft, Browser-Backend noch experimentell.
- Erweiterte Browser- und Geometrietests, aktuelle Screenshots, fortgeschriebene Dokumentation.

## 0.1 – 2026-12-01

Erster generischer ObjectBrowser, unabhängig vom früheren Node-/Cursor-Visualizer.

- JDI-Erfassung beliebiger benutzereigener Klassen, primitive Felder, Referenzen, Arrays, Aliasbeziehungen, Zyklen und lokale Variablen.
- Snapshots mit Layoutregeln, Dateibeobachtung, Browsereditor, Compilerdiagnosen und Programmausgabe, Zeitachse und Wiedergabe.
- Graphviz-Rendering mit Tabellen und Ports, expliziten/abstrahierten Arrays, automatischem Layout und gemessenen Knotengrößen für relative Positionen.
- @viz-Klassen-/Anweisungskommentare, dynamische println-Kommandos, Farben, Formen, Feldwahl, Referenzstile, Winkel und Gruppen.
- Experimentelle Maus- und Stilvorschläge, DOT-Export.
- Mehrere Java- und Web-Quelldateien, Beispiele, Smoke-Test und begleitende Dokumentation.

Abweichung vom Entwurf: natives Graphviz statt Viz.js (Netzwerkzugriff auf npm fehlgeschlagen); keine fertig implementierten Speziallayouts, begrenzte Kommentar-/Ausgabesemantik. Zielplattform Java 25; lokal auf Java 21 Preview geprüft. Weitere Details siehe DESIGN.md und TESTING.md.
