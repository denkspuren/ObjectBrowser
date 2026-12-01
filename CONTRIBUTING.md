# Mitarbeit und Quellcodequalität

ObjectBrowser ist auch als Vorzeigeprojekt für Studierende gedacht. Der Quellcode ist deshalb nicht nur ein technisches Mittel zum Zweck, sondern Teil des Lehrmaterials.

## Formatierung und Stil

- UTF-8, vier Leerzeichen pro Einrückung, konsistente Abstände und Leerzeilen; die mitgelieferte `.editorconfig` unterstützt geeignete Editoren.
- Java, JavaScript, HTML und CSS bleiben gut lesbar, sinnvoll gegliedert und **nicht minifiziert**. Keine generierten oder komprimierten Anwendungsquellen als Ersatz für den eigentlichen Quellcode.
- Aussagekräftige Bezeichner, überschaubare Methoden und klar getrennte Zuständigkeiten bevorzugen. Kommentare erklären insbesondere Gründe, Invarianten und die Grenzen von JDI und Layoutalgorithmen. Kleine, selbsterklärende Einzeiler sind erlaubt; lange Ketten unabhängiger Anweisungen auf einer Zeile nicht.
- Die Beispiele sind eigenständige Compact Source Files. Für zeilenbasierte @viz-Direktiven eine Java-Anweisung pro Zeile beibehalten. Inline-Kommentare nicht durch einen Formatter von ihrer Anweisung trennen.
- Externe Bibliotheken sind von den eigenen Quellen getrennt. Ihre Originalformatierung und Lizenzhinweise bleiben unverändert.

## Änderungen

1. Zunächst AGENTS.md und die aktuelle Nutzungs- und Entwurfsdokumentation lesen.
2. Änderungen mit einem konkreten Lehrexperiment und reproduzierbaren Tests überprüfen. Neue Syntax auch in USAGE.md beschreiben.
3. DESIGN.md fortschreiben (Entscheidungen und Alternativen), CHANGELOG.md und TESTING.md aktualisieren. Nicht getestete Plattformen und Abhängigkeiten ehrlich benennen.
4. Keine kompilierten `.class`-Dateien, npm-Installationsverzeichnisse oder lokalen temporären Dateien committen. Abhängigkeiten pinnen und bei erfolgreicher npm-Installation die Lockdatei ergänzen.

## Vor einer öffentlichen GitHub-Veröffentlichung

- Eine Projektlizenz durch den Projektinhaber festlegen und als `LICENSE` ergänzen. Version 0.3 trifft bewusst keine Lizenzentscheidung für das Projekt.
- Die Bedingungen und Lizenzhinweise eingebundener Drittbibliotheken prüfen, insbesondere für die ab 0.3 mitgelieferte Viz.js-Bibliothek und deren eingebettete Graphviz-Komponenten. Die vorhandene Drittbibliothekslizenz erhalten; sie ersetzt keine Projektlizenz.
- Java 25, Windows und macOS sowie den optionalen WASM-Renderer praktisch testen. Die lokale Sicherheitsgrenze im README beibehalten; eine öffentliche GitHub-Veröffentlichung bedeutet nicht, dass der Server als öffentlich zugänglicher Dienst geeignet ist.
