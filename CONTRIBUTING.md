# Mitarbeit und Quellcodequalität

ObjectBrowser ist auch als Beteiligungsprojekt für Studierende gedacht. Der Quellcode ist deshalb nicht nur ein technisches Mittel zum Zweck, sondern Teil des Lehrmaterials.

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

