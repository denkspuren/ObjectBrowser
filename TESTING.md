# Tests und Testgrenzen

## Testumgebung am 2026-12-01

OpenJDK 21.0.12.1 (Compact Source Files als Preview), Graphviz 2.42.4, Chromium 144, Playwright Python 1.57. JavaScript-Syntax zusätzlich mit Node 22 überprüft.

### Durchgeführt

`javac -encoding UTF-8 ObjectBrowser.java Recorder.java Graphviz.java` und `node --check web/app.js` erfolgreich. Der Browser-Smoke-Test verwendet tatsächliche Java/JDI-Daten und echtes Graphviz. Chromium in dieser Umgebung blockiert direkte localhost-Navigation (`ERR_BLOCKED_BY_ADMINISTRATOR`), daher wird im Bridge-Modus nur der HTTP-Transport durch den Python-HTTP-Client vermittelt. UI-JavaScript, SVG und Server bleiben unverändert. Kein reines Modell oder Mock-Graph.

- Radial.java: 45 Snapshots, 9 Node-Objekte, 8 Winkelregeln mit korrekten Objekt-IDs, UTF-8-Programmausgabe. Endzustand mit expliziten Arrays: 19 SVG-Knoten und 18 Kanten.
- SVG-Rendering, Zeitachse Anfang/Ende, Einpassen, explizite/implizite Arrays.
- Externe Änderung auf Person/Aliasing-Beispiel, generische Erkennung von zwei Person-Objekten und zyklischen Referenzen, a/b referenzieren identisches Objekt nach Neuzuweisung.
- Browser-Speichern und nachfolgende vollständige Compilerfehleranzeige.
- Group.java: acht distinct JDI-Objekte in einer horizontal geordneten Gruppe, Abstände und gleiche Zeilenhöhe anhand tatsächlicher SVG-Bounding-Boxes geprüft; keine Layoutwarnung. Klick-/Stilvorschlag und Mausziehvorschlag erzeugen @viz-Kommentare.
- Keine beobachteten JavaScript-Laufzeitfehler in diesem Smoke-Test.

Screenshots befinden sich in `tests/` (`radial.png`, `radial-implicit.png`, `aliasing.png`, `group.png`).

### Reproduzieren

Der eigentliche ObjectBrowser hat keine Python-Abhängigkeiten. Nur der optionale Test benötigt Python/Playwright und Chromium:

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
```

Wenn die Testumgebung Chromium-Loopback blockiert, unter Unix optional `OBJECTBROWSER_HTTP_BRIDGE=1 python tests/browser_smoke.py`. Der Test verwendet Port 18766, temporäre Java-Dateien und einen temporären Compiler-Ausgabeordner. Die Beispielquellen werden nicht überschrieben.

### Nicht bzw. nicht vollständig geprüft

- JDK 25, IO.println, Multi-File-Source-Launcher, macOS/Windows.
- Übernahme der generierten Kommentare in den Quelltext, Cursor-Zeichenpositionen im neuen Editor, Clipboard in einem echten Browser mit localhost-Origin.
- Speziallayouts, umfassende Kollisions-/Kantenprüfung, stabile Positionen über Zeit, komplexe Gruppen jenseits der geprüften Reihe und widersprüchliche Layoutregeln. Ein einzelner Smoke-Test ist keine allgemeine Robustheitsgarantie.
- Kein Sicherheitstest für nicht vertrauenswürdigen Code. Keine Last-/Multithreading-Tests.
- Der Browser-Smoke-Test prüft zusätzlich die konfigurierbare Codepfeilfarbe und den Scope-Austritt der `for`-Schleifenvariable `i` einschließlich einmaligem Durchstreichen und anschließendem Entfernen.
- Windows-Lauf am 2026-12-02 mit JDK 27: Die neuen Pfeilfarben-/Scope-Prüfungen und die übrigen Grafikbeispiele liefen durch. Der Gesamttest endete anschließend mit einem Timeout bei der abschließenden Compilerfehler-Anzeige; daher ist der Lauf kein vollständiger PASS.

## Version 0.2 – Regressionstest

Erneut mit JDK 21 (Preview), nativem Graphviz und Chromium im oben beschriebenen HTTP-Bridge-Modus geprüft. Die Smoke-Tests verwenden echte JDI-Snapshots und SVG-Geometrie.

- Radial: 45 Snapshots, 19 SVG-Knoten und 18 Kanten; explizite und implizite Arrays.
- Group: acht verschiedene Objekte in Indexreihenfolge; Maus- und Stilvorschläge.
- Tree: 11 Snapshots; keine überlappenden Objektkästen im geprüften Endbild.
- DoublyLinkedList: 25 Snapshots; keine überlappenden Objektkästen im geprüften Endbild.
- Inheritance: 11 Snapshots; private geerbte Felder und Laufzeittypen; keine überlappenden Objektkästen im geprüften Endbild.
- SharedArrays: 11 Snapshots; gemeinsame Referenzen; keine überlappenden Objektkästen im geprüften Endbild.
- Zeilenmarkierung, Ausblenden beim Editieren, CRLF-Normalisierung, Speichern, Compilerfehler und externe Dateiänderungen geprüft.
- Java-Kompilierung und Syntaxprüfung aller JavaScript-Dateien erfolgreich.
- Fehlendes optionales Viz.js-Modul und nativer Rückfallpfad geprüft. Die tatsächliche WASM-Ausführung konnte wegen fehlender Netzwerkverbindung (npm: EAI_AGAIN) nicht geprüft werden. JDK 25, Windows und macOS weiterhin nicht praktisch geprüft.

Die Kollisionsprüfung bezieht sich auf die getesteten Grafiken, nicht auf beliebige Graphen oder kreuzungsfreie Kantenführung. Die neue relative Platzierung ist eine Heuristik. Die Screenshots in tests/ dokumentieren den nativen Renderer.

## 0.3 – Dateiwechsel, Fenstertrennung und mitgeliefertes WASM

- JDK 21 mit Preview für Compact Source Files: Alle 17 Beispiele vollständig aufgezeichnet; Java-Backend kompiliert und JavaScript-Syntax geprüft. JDK 25, Windows und macOS wurden hier nicht erneut getestet.
- `python tests/file_switch_smoke.py`: startet einen temporär kompilierten Server, prüft Explorer, Dateiwechsel, veraltete Speicheranforderungen (HTTP 409), Pfade außerhalb des Arbeitsbereichs (HTTP 400), qualifizierte verdeckte Felder und die vollständige Aufzeichnung aller Beispiele.
- Headless Chromium: echte mitgelieferte WASM-Bibliothek im erzwungenen Browsermodus, Radial mit festen Positionen, Dateiauswahl und Maus-Trennleiste geprüft. Wegen blockierter localhost-Navigation wurde der HTTP-Transport über Python und das Modul über eine Data-URL übergeben; keine Nachbildung der Graphviz-Berechnungen. `python tests/wasm_explorer_smoke.py` reproduziert diesen Test mit einem laufenden Server auf Port 18881. Alte Screenshots bleiben als historische Referenz. Keine vollständige visuelle Prüfung sämtlicher neuer Beispiele.
- Anwenderbericht: lokal installierte Standalone-Datei funktioniert einschließlich relativem Layout. Die Originaldatei und Lizenz wurden unverändert übernommen.
