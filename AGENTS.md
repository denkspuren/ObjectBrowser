# AGENTS.md – Leitlinien für die Weiterentwicklung

## Auftrag

ObjectBrowser ist ein lokales Lehr- und Experimentierwerkzeug für Programmieren 1 im Bachelor Informatik. Es zeichnet tatsächliche Java-Objekte, Felder, Referenzen, lokale Variablen und Arrays mit JDI auf und macht ihre zeitliche Entwicklung sichtbar. Die Studierenden gestalten die Darstellung selbst, um ihre Vorstellung von Datenstrukturen mit der realen Objektwelt abzugleichen.

## Nicht verhandelbare Prinzipien

- JDI ist die Quelle der Laufzeitfakten. Keine Rekonstruktion aus dem Quellcode, keine Ausführung von Methoden der untersuchten Objekte, keine Instrumentierung des untersuchten Programms.
- Objektidentität und Referenzsemantik erhalten. Ein Objekt mit mehreren Referenzen bleibt ein Objekt; Zyklen sind zulässig. Keine erfundenen Kanten oder Zustände. Strings sind bewusst als Werte abstrahiert.
- Darstellung und Objektwelt getrennt halten. `@viz` ändert nur die Darstellung, nicht den Java-Zustand. Die Nutzung ohne Direktiven bleibt möglich.
- Eine kleine, konsistente, deklarative Sprache bevorzugen. Kommentare und synchron erkannte Ausgaben verwenden dieselbe Grundsyntax. Java stellt die Schleifen, Berechnungen und Bedingungen bereit.
- Relative Platzierung gehört zum Objekt (JDI-ID innerhalb eines Laufs), nicht dauerhaft zum Variablennamen. Winkel: 0° Osten, positive gegen den Uhrzeigersinn. Abstände und Platzbedarf möglichst automatisch bestimmen. Keine Überlappungen anstreben; Pfeilkreuzungen sind nicht allgemein vermeidbar.
- Arrays explizit von gewöhnlichen Objekten unterscheiden. Implizite Darstellungen dürfen keine Identitäts- oder Referenzinformationen vortäuschen. Gemeinsam genutzte Arrays nicht einfach wegabstrahieren.
- Ausgereifte Grafikbibliotheken bevorzugen. DOT-Generator, Layout und Renderer getrennt halten. Ab Version 0.3 wird die vom Anwender getestete Viz.js-Standalone-Bibliothek samt Lizenz mitgeliefert; der native Adapter bleibt als Alternative. Keine ungetestete externe Laufzeitabhängigkeit erzwingen.
- Browsereditor, Zeitachse, vorwärts/rückwärts, Zoom und vollständige Diagnosen erhalten. Änderungen an der Quelldatei transparent behandeln; vorgeschlagene Layoutkommentare nur nach Nutzeraktion übernehmen.
- Java 25 ist das Zielsystem; Kompatibilitätstests auf Java 21 mit Preview sind sinnvoll, ersetzen aber keinen Java-25-Test. Mehrere Quelldateien sind ausdrücklich erwünscht. Keine unnötigen Frameworks. Windows/macOS/Linux berücksichtigen; keine unnötigen Betriebssystembefehle oder fest verdrahteten Installationspfade.
- Lokales Werkzeug für kleine, vertrauenswürdige Experimente; keine Sandbox, kein öffentlich erreichbarer Dienst. Limits und Fehler transparent anzeigen.

## Quellcode als Lehrmaterial

- Java, JavaScript, HTML und CSS lesbar und unminifiziert halten: vier Leerzeichen, konsistente Formatierung, klare Namen, kurze zusammenhängende Abschnitte, sinnvolle Kommentare. `.editorconfig` und CONTRIBUTING.md beachten.
- Für die Studierenden soll die Architektur im Code nachvollziehbar sein: Dateiüberwachung/HTTP, JDI, Darstellungsmodell, Layout, Rendering und UI voneinander trennen. Keine Quellcodezeilen mit vielen unabhängigen Anweisungen.
- Beispiele sind ebenso Lehrmaterial. Eine Anweisung pro Zeile ist insbesondere bei `@viz`-Inline-Kommentaren semantisch wichtig. Nicht automatisch so umformatieren, dass die Zuordnung zum Ausführungsschritt verloren geht.
- Drittbibliotheken getrennt von eigenen Quellen halten. Lizenzhinweise erhalten. Eine Projektlizenz ist eine Entscheidung des Projektinhabers.

## Vorgehen bei Änderungen

1. `README.md`, `USAGE.md`, `DESIGN.md` und `CHANGELOG.md` lesen. Änderungen an Modell, Protokoll und Syntax erst in DESIGN begründen.
2. Implementieren und möglichst echte JDI- sowie Graphviz-/Browser-Tests durchführen. Testfälle: Compact Source File, klassische main, Aliasing, Zyklen, null, primitive und Referenzarrays, geschachtelte Klassen, Schleifen mit @viz, Compilerfehler, relative Positionen.
3. Nutzungsanleitung und Beispiele anpassen. Nicht getestete Funktionen als solche kennzeichnen. Keine angeblichen Tests dokumentieren.
4. In `DESIGN.md` Entscheidungen, Alternativen und offene Fragen fortschreiben; historische Entscheidungen nicht stillschweigend löschen. `CHANGELOG.md` und `TESTING.md` aktualisieren.
5. Quellcode, Doku und Tests gemeinsam ausliefern; keine Klassen- oder temporären Dateien einchecken. Versionsnummer in Oberfläche und Doku synchron halten.

## Aktuelle Prioritäten

Generische Erfassung, zuverlässig aufgelöste Laufzeitdirektiven, übersichtliche Grafiken, stabilere Layouts über die Zeit, feldgenaue Pfeile. Erst danach weitere automatische Speziallayouts, Regressionsprüfung beider Rendering-Backends, komfortable Maus-/Eigenschafteneditoren und komplexere Gruppierung.

Dateiwechsel müssen die Zuordnung von Editorinhalt, aktiver Datei und Aufzeichnung sichern. Explorer auf ausdrücklich gewählte Arbeitsbereiche begrenzen; keine beliebigen lokalen Dateien über HTTP bereitstellen. Aufrufbäume und Objektgraphen bleiben getrennte Konzepte.
