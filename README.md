# ObjectBrowser 0.3 – Java-Objektwelten sichtbar machen

Ein lokales Lehr- und Experimentierwerkzeug für Programmieren 1. ObjectBrowser führt eine Java-Quelldatei unter JDI aus, zeichnet Objekte, Werte und Referenzen auf und visualisiert ihre Entwicklung mit Graphviz. Optionale `@viz`-Anweisungen gestalten das Layout, ohne die Java-Objektwelt zu verändern.

![Vererbung und Referenzen im ObjectBrowser](tests/Inheritance.png)

## Schnellstart

Voraussetzungen:

- Vollständiges **JDK 25** (nicht nur eine JRE) und ein moderner Browser.
- Viz.js ist im Release enthalten. Natives Graphviz mit `dot` und `neato` ist nur eine optionale Alternative.
- Keine Maven- oder Gradle-Installation. Node.js/npm wird nur benötigt, wenn Entwickler die mitgelieferte Bibliothek aktualisieren wollen.

Ein JDK ist beispielsweise bei [Eclipse Adoptium](https://adoptium.net/) erhältlich. Im Terminal `java -version` und `javac -version` prüfen. Beide sollten auf dasselbe JDK verweisen.

### Optional: natives Graphviz unter macOS

```sh
brew install graphviz
dot -V
neato -V
```

### Optional: natives Graphviz unter Windows 10/11

Graphviz gemäß der [offiziellen Downloadseite](https://graphviz.org/download/) installieren, beispielsweise in PowerShell:

```powershell
winget install --id Graphviz.Graphviz -e
```

Alternativ den Windows-Installer verwenden und den Graphviz-Ordner `bin` zum PATH hinzufügen. Danach ein **neues** Terminal öffnen:

```powershell
java -version
javac -version
dot -V
neato -V
Get-Command dot, neato
```

Falls die Programme nicht im PATH stehen, kann ObjectBrowser direkt auf deren Verzeichnis verwiesen werden (Pfad gegebenenfalls anpassen):

```powershell
$env:OBJECTBROWSER_GRAPHVIZ_DIR = 'C:\Program Files\Graphviz\bin'
```

### Optional: natives Graphviz unter Linux (Debian/Ubuntu)

```sh
sudo apt install graphviz
dot -V
neato -V
```

Auf anderen Distributionen das entsprechende Graphviz-Paket installieren. Unter macOS/Linux kann alternativ `OBJECTBROWSER_GRAPHVIZ_DIR` auf ein Verzeichnis mit `dot` und `neato` gesetzt werden.

### Plattformneutraler Renderer im Browser (mitgeliefert)

Das mitgelieferte [Viz.js](https://viz-js.com/api/) ist ein WebAssembly-Build von Graphviz. Nach einmaligem Download kann es lokal im Browser rendern; weder ein natives Graphviz noch Node.js sind dann beim Start des Servers erforderlich.

Nur zum Aktualisieren der Bibliothek (für normale Nutzung nicht nötig), im Projektverzeichnis ausführen:

```sh
npm install --ignore-scripts
```

Die optionale Abhängigkeit `@viz-js/viz` ist in `package.json` auf 3.9.0 festgelegt. Der Server bevorzugt das mitgelieferte `web/vendor/viz-standalone.mjs` und nutzt andernfalls `node_modules/@viz-js/viz/lib/viz-standalone.mjs`. Zum Aktualisieren das neue Standalone-Modul bewusst nach `web/vendor/` kopieren und die Lizenzhinweise prüfen. Keine CDN-Anfragen im laufenden Betrieb. Bei Weiterverteilung der Drittbibliothek deren Lizenzhinweise beibehalten.

Die Auswahl **Renderer: Auto** bevorzugt Viz.js, sofern es vorhanden und für das gewählte Layout geeignet ist. **Nativ** verwendet den Java-Adapter; **Viz.js (WASM)** erzwingt Browser-Rendering und meldet fehlende oder inkompatible Bibliotheken. Beim Laden wird die Unterstützung fester Koordinaten (`nop2`) geprüft. Wenn ein Browser-Renderer fehlschlägt, wechselt Auto für die *gesamte* Berechnung auf den nativen Adapter. Oben in der Anwendung steht, welcher Renderer tatsächlich verwendet wird. Nach Installation oder Austausch des Moduls die Browserseite neu laden.

**Teststatus:** Der Anwender hat die lokale Standalone-Version einschließlich relativer Layouts erfolgreich getestet. Die Bibliothek und ihre MIT-Lizenz befinden sich unverändert unter `web/vendor/`. Siehe [TESTING.md](TESTING.md).

### Server starten (alle Plattformen)

Im entpackten Projektverzeichnis ausführen, also dort, wo `ObjectBrowser.java` und `web/` liegen:

```sh
javac -encoding UTF-8 ObjectBrowser.java Recorder.java Graphviz.java
java ObjectBrowser examples/Radial.java
```

Unter Windows PowerShell kann derselbe Befehl mit `examples\Radial.java` geschrieben werden. Dateipfade mit Leerzeichen in Anführungszeichen setzen.

Anschließend <http://localhost:8080> öffnen. Der zweite Parameter erlaubt einen anderen Port:

```sh
java ObjectBrowser examples/Inheritance.java 9090
```

Ctrl+C beendet den Server. Unter JDK 25 sollte aus einem noch nicht kompilierten Projektverzeichnis auch der Multi-File-Source-Launcher `java ObjectBrowser.java examples/Radial.java` funktionieren; dieser Startweg ist noch nicht praktisch geprüft. Der explizite javac/java-Weg ist getestet. Java 21 wurde für Entwicklungstests mit der Compact-Source-File-Vorschau verwendet; die Zielversion bleibt Java 25.

## Beispiele

| Experiment | Lerngegenstand |
| --- | --- |
| `Radial.java` | Acht Nachfolger, Winkelberechnung und dynamische `@viz`-Anweisungen |
| `Group.java` | Geordnete Gruppe unterhalb eines Objekts |
| `Tree.java` | Baum, Cursor-Kette und Rückverweise |
| `Aliasing.java` | Objektidentität, Zyklen, Aliasing und Arrays |
| `DoublyLinkedList.java` | Vorwärts- und Rückwärtsverweise, Entfernen eines Listenelements |
| `Inheritance.java` | Geerbte und private Felder, deklarierter Typ und Laufzeittyp |
| `SharedArrays.java` | Mehrdimensionale Arrays, unterschiedliche Zeilenlängen, gemeinsam referenzierte Zeilen |

Zu jedem Experiment gibt es Beobachtungs- und Änderungsaufgaben in [examples/README.md](examples/README.md). Der Quellcode lässt sich direkt im Browser verändern. Gelb markiert ist die zum ausgewählten Snapshot gehörende Quellcodezeile; beim Editieren wird die Markierung ausgeblendet.

## Projektstruktur

```text
ObjectBrowser.java       HTTP-Server, Dateiüberwachung, JSON-Publikation
Recorder.java            Compiler, JDI-Recorder und Layoutdirektiven
Graphviz.java            Nativer Graphviz-Adapter
web/index.html           Browseroberfläche
web/style.css            Gestaltung und Editor-Metriken
web/app.js               Editor, Zeitachse und Interaktion
web/graph-model.js       Darstellungsmodell und DOT-Generator
web/layout.js            Relative Platzierung und Kollisionsheuristik
web/renderer.js          Austauschbare Rendering-Backends
examples/                Ausführbare Lehrexperimente
tests/                   Reproduzierbare Tests und echte Screenshots
```

## Dokumentation und Mitarbeit

- [USAGE.md](USAGE.md): Bedienung und `@viz`-Sprache.
- [DESIGN.md](DESIGN.md): Architektur und fortlaufende Entwurfsentscheidungen.
- [AGENTS.md](AGENTS.md): verbindliche Projektleitlinien für Menschen und Coding-Agenten.
- [CHANGELOG.md](CHANGELOG.md): Versionsgeschichte.
- [TESTING.md](TESTING.md): Tests, tatsächliche Testergebnisse und Testgrenzen.
- [CONTRIBUTING.md](CONTRIBUTING.md): Lesbarkeit, Entwicklungsablauf und Vorbereitung der GitHub-Veröffentlichung.

## Grenzen und Sicherheit

ObjectBrowser ist ein lokales Lehrwerkzeug, kein allgemeiner Heap-Debugger und keine Sandbox. Der Server lauscht nur lokal und führt das gewählte Experiment mit den Rechten des Benutzers aus. Nur eigenen oder vertrauenswürdigen Code starten. Nicht öffentlich zugänglich machen. JDK- und Graphviz-Versionen können Layout und Compilerdiagnosen beeinflussen. Die Dokumentation weist nicht geprüfte Funktionen und bekannte Grenzen ausdrücklich aus.

## Dateien wechseln und Fenster teilen (0.3)

Mit **Datei öffnen …** lassen sich vorhandene Java-Dateien im Projektverzeichnis (insbesondere `examples/`) und im Verzeichnis der beim Start angegebenen Datei einschließlich ihrer Unterordner öffnen. Die ausgewählte Datei wird automatisch aufgezeichnet und wie zuvor bei Änderungen neu ausgeführt. Außerhalb dieser beiden Arbeitsbereiche liegende Dateien erfordern einen neuen Serverstart mit entsprechendem Startpfad. Der Explorer erstellt keine Dateien. Die Trennleiste zwischen Editor und Grafik lässt sich ziehen, mit den Pfeiltasten verschieben oder per Doppelklick zurücksetzen.

## Weiterverteilung

Die mitgelieferte Viz.js-Lizenz ist die Lizenz der Drittbibliothek, nicht die Lizenz des ObjectBrowser. Vor einer öffentlichen Veröffentlichung auch die Lizenz- und Hinweispflichten der eingebetteten Graphviz-Komponenten überprüfen und eine eigene Projektlizenz festlegen.
