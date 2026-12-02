# ObjectBrowser – fortlaufendes Entwurfs- und Entscheidungsprotokoll

Stand: 2026-12-01, Version 0.1. Dieses Dokument unterscheidet implementierte Entscheidungen von Ideen. Bei weiteren Versionen neue Einträge ergänzen und den aktuellen Status pflegen.

## Ziel und Architektur

Ein lokaler Objektfilm für Programmieren 1, verbunden mit einer kleinen Sprache zur selbstbestimmten Darstellung. Lehrziel ist die Trennung von Java-Objektsemantik und geometrischem Layout. Studierende können Referenzidentität, Aliasing, Arrays, Wachstum und Algorithmen visualisieren, ohne eine Visualisierungsbibliothek in das untersuchte Java-Programm einzubinden.

```text
Experiment.java  ── Compiler (-g) ── Ziel-JVM
      │                                 │
      │                       JDI: suspend/read/resume
      │                                 ▼
      ├── Klassenkommentare       Recorder.java
      │                            Snapshots + Laufzeitregeln
      │                                 │
      └─────────────────── ObjectBrowser.java (HTTP)
                                        │ JSON
                                        ▼
                                  web/app.js
                            Modell / Regeln / DOT
                            Messung / Platzierung
                                        │ DOT
                                        ▼
                              Graphviz.java
                     dot -Tplain / dot -Tsvg / neato -n2
                                        │ SVG
                                        ▼
                                   Browser
                         Zeitachse / Editor / Layout
```

### E01: JDI als Faktenquelle (umgesetzt)

- Kein Quellcodeumbau; temporäre Kompilierung mit `-g` und eigener Ziel-JVM. Main-Klasse anhand kompilierter Klassenmetadata (`javap`) auswählen, nicht durch Laden des Programms im Server.
- STEP_LINE/STEP_OVER in main, zusätzliche MethodEntry-Ereignisse für Layoutausgaben, Snapshot am MethodExit. SUSPEND_ALL gewährleistet konsistente Inspektion eines Ereigniszeitpunkts. Keine Methodenaufrufe auf Zielobjekten.
- Lokale Variablen sind Wurzeln eines erreichbaren Objektgraphen. Instanzfelder über `ReferenceType.allFields()`, primitive Werte und Arrays über JDI. Keine statischen und synthetischen Felder; keine JDK-internen Felder. Strings werden als lesbare Werte behandelt. Identität via `ObjectReference.uniqueID()` als String im JSON (keine JS-Zahl, keine Vermischung verschiedener Runs).
- Snapshot ist eine unveränderliche Kopie der erfassten Werte, nicht eine Sammlung später auszuwertender JDI-Referenzen. Layoutregeln werden ebenfalls kopiert. Datenmodell kennt `Val(ref,text)`, `Entry(name,value)`, `Obj(id,type,array,length,fields)`, `Frame(line,note,roots,objects,truncated,rules)`.
- Begrenzung auf kleine Beispiele. Kein vollständiger Heap, kein Step Into, kein vollständiges Stack-/Threadmodell. Die erste Version verwendet Stringdarstellung primitiver Werte; Typen könnten später im Modell ergänzt werden. Vererbte gleichnamige Felder und synthetische Referenzen benötigen künftig genauere Behandlung.

### E02: Layout und Semantik getrennt (umgesetzt)

Die Fakten werden nicht durch @viz geändert. Klassenregeln setzen Voreinstellungen, konkrete Laufzeitregeln beziehen sich auf IDs. Relative Richtung, Winkel und Orientierung einer Gruppe sind getrennte Konzepte. Ohne @viz läuft die automatische dot-Anordnung. Ein Pfeil entsteht nur aus einer tatsächlich erfassten Referenz. Explizite Array-Objekte haben eigene IDs. Eine Abstraktion ungeteilter Referenzarrays ersetzt die zweistufige Darstellung durch indizierte Referenzen; mehrfach referenzierte Arrays bleiben sichtbar. Strings und opake JDK-Klassen sind didaktische Abstraktionen.

### E03: Kleine Syntax, zwei Eingabekanäle (teilweise umgesetzt)

- Einfache Pfade `a`, `a.field`, `a.arr[3]`, `a.arr[*]`, keine Auswertung beliebigen Java-Codes. Klassenregeln statisch, Inline-Kommentare nach ausgeführter Zeile, eigenständige Kommentare vor der folgenden ausführbaren Zeile.
- `System.out.println(String)` wird synchron mit MethodEntry und Argumentinspektion erkannt; bei @viz wird die Variable im main-Kontext aufgelöst. Java 25 IO.println ist im Recorder vorgesehen, aber nicht getestet. Gewöhnliche Ausgabe wird separat vollständig bis zum Ausgabegrenzwert gesammelt. Async STDOUT allein wäre für die genaue Objektzuordnung nicht ausreichend.
- Klassenkommentare werden im Browser mit einem einfachen Scanner gelesen, Laufzeitkommentare/Strings im Recorder. Das ist noch kein vollständiger Java-Lexer und kein gemeinsamer formaler Parser. Ziel für nächste Version: eindeutige Grammatik, strukturierte Fehlermeldungen, gemeinsame Validierung, sichere Vor-/Nach-Ausführungssyntax auch bei Schleifen und mehrzeiligen Anweisungen. Syntaxkonflikte mit Klassennamen/Großbuchstaben dokumentieren.
- Keine Turtle mit eigenem Stack: Java besitzt bereits Schleifen, Variablen und Berechnungen. Winkel sind ein Generalfall der Himmelsrichtungen (0° E, positiv CCW). `gap` ist relativ. Keine festen Pixelwerte im Quellcode.

### E04: Graphviz zuerst (umgesetzt, Backend-Entscheidung vorläufig)

Graphviz erzeugt SVG, farbige Objektkästen, HTML-like Label-Tabellen, Ports und Splines. `dot` für automatische hierarchische Darstellung. Für explizite Positionen wird zuerst `dot -Tplain` zur Messung tatsächlicher Knotenabmessungen verwendet; Einheiten werden von Zoll auf Punkte umgerechnet. Dann lösen wir relative Bedingungen und Kollisionsvermeidung in JS und übergeben feste Positionen an `neato -n2`. Graphviz übernimmt Kantenführung. [pos](https://graphviz.org/docs/attrs/pos/) dokumentiert die Einheiten; [Viz.js API](https://viz-js.com/api/) ist die geplante alternative Schnittstelle.

Der ursprünglich gewünschte moderne WebAssembly-Renderer `@viz-js/viz` war hier nicht installierbar (npm DNS/Netzwerkzugriff fehlgeschlagen). Deshalb liefert 0.1 einen tatsächlich getesteten nativen Graphviz-Adapter. Das ist eine bewusste Zwischenlösung; der Renderer ist getrennt, kein eigenes SVG-Kantenrouting. Später prüfen, ob Viz.js das feste Layout (`nop2`/Äquivalent zu `neato -n2`) unterstützt; bei Bedarf native Option beibehalten. Kein ungetesteter CDN-Import als Voraussetzung.

### E05: relative Layoutberechnung (Prototyp umgesetzt)

- Rechteckabmessungen aus Graphviz, Mindestabstand, feste Anker. Richtungsvektor `(cos θ, sin θ)` in nach Norden ansteigenden Graphviz-Koordinaten. SVG-Transformation übernimmt Graphviz.
- Mehrere radial angeordnete Geschwister mit gemeinsamem Anker werden möglichst auf gemeinsamem Radius platziert, der bei Kollisionen wächst. Gruppen nutzen geordnete, an Größen orientierte Abstände. Ankerabhängigkeiten iterativ auflösen, unaufgelöste Bedingungen melden; übrige Knoten von gemessenen dot-Positionen aus verschieben.
- IDs sind stabil, Koordinaten aber noch nicht garantiert stabil zwischen verschiedenen Snapshots; die Layoutberechnung ist pro Zustand deterministisch. Mögliche nächste Verbesserung: Reservieren maximaler Gruppengrößen innerhalb eines Runs, persistente Positionen und Regeln über Snapshotfolge, tatsächliche Kantenkreuzungen und Labelkollisionen messen. Es gibt keine allgemeine Garantie für kreuzungsfreie Graphen oder die Erfüllbarkeit widersprüchlicher Layoutbedingungen. Auch die beschränkte Kollisionssuche ist keine mathematische Garantie für beliebige Eingaben.
- Speziallayouts tree/list/cursor/map/sequence/graph pro Teilstruktur sind noch nicht umgesetzt; globale dot-Richtung, Arrayorientierung und Gruppen-/Einzelpositionen decken bereits viele Beispiele ab. Mögliche Erweiterung: automatische Strukturen nur anhand expliziter Felder (`children`, `next`, `parent`), nicht anhand unsicherer Namensheuristiken.

### E06: Interaktion und Browsereditor (umgesetzt, experimentell)

Separate HTML/CSS/JS-Dateien; syntaktische Hervorhebung über identisch formatierte pre/textarea-Ebenen. Polling der tatsächlichen Datei und JSON-Publikation; speichernder Browser schreibt dieselbe Datei. Keine ungefragte Quelltextänderung. Zeitachse, Wiedergabe, Zoom, Scrollen und DOT-Export. Mausziehen schlägt relative Winkelkommentare vor; Klick erlaubt Farbvorschlag/Objektform. Vor Übernahme zurück zur echten Grafik; noch keine dauerhafte freie Positionsbearbeitung und keine allgemeine Schleifenregel-Inferenz. Zukünftig Edge-Eigenschafteneditor, robuste Quelltext-Einfügepositionen und Editorbibliothek (z.B. CodeMirror) evaluieren.

### E07: Multi-Source und lokaler Betrieb (umgesetzt)

`ObjectBrowser.java` Server/Polling/Persistenz, `Recorder.java` JDI, `Graphviz.java` Adapter. Assets in `web/`, Experimente in `examples/`, Tests in `tests/`. Kein Maven/Gradle. JDK 25 Zielsystem, JDK 21 Preview für lokale Tests. Die untersuchte Datei bleibt Single/Compact Source File; der Visualisierer selbst hat mehrere Quellen. Expliziter javac/java-Start ist getestet; Java-25-Multi-File-Launcher nicht geprüft.

Sicherheitsgrenze: ausschließlich vertrauenswürdige lokale Programme und DOT-Daten. Keine Sandbox; der Server kann Dateien schreiben und Programme ausführen. Loopback-Bindung, keine CORS-Freigabe, POST nur mit application/octet-stream, Größen-/Zeitgrenzen. Kein Produktionsserver. Browser setzt keine Roh-HTML-Labels aus Benutzerdaten ein; DOT-Labels werden escaped und SVG vor Einbettung von aktiven Elementen bereinigt. Das ist keine umfassende Sicherheitsprüfung. Authentifizierung, Konflikterkennung und restriktivere Render-Endpunkte wären erforderlich, bevor andere Personen Zugriff erhalten.

## Änderungsjournal

| Datum | Entscheidung | Status |
| --- | --- | --- |
| 2026-12-02 | Änderungspfeile und lokale Variablen-Scopes aus benachbarten JDI-Snapshots | implementiert, Browserintegrationstest ergänzt |
| 2026-12-01 | Generischer Recorder statt Spezialfälle Node/Cursor | implementiert |
| 2026-12-01 | JDI-Snapshot-Modell und kleine @viz-Sprache | implementierter Kern |
| 2026-12-01 | Dynamische println-Direktiven synchron über JDI | System.out.println(String) getestet |
| 2026-12-01 | Graphviz native Zwischenlösung wegen fehlendem npm-Zugang | implementiert und getestet |
| 2026-12-01 | Winkel/Gruppe/Mausvorschläge | Prototyp, Testumfang siehe TESTING |
| 2026-12-01 | Mehrere Quelldateien und mitgeführte Doku | implementiert |

## Nächste Schritte (nicht als fertige Funktionen ausgeben)

1. Java 25 und IO.println praktisch prüfen, Tests auf macOS/Windows.
2. Formale gemeinsame @viz-Grammatik, komfortable Diagnose, zuverlässig ausgewählte Anweisungszeitpunkte; vollständigeres Datenmodell.
3. Modernes Viz.js-Backend evaluieren; Renderingadapter austauschbar halten.
4. Stabile Positionen über Zeit, explizite Gruppen, Teilstruktur-Layouts (tree/list/cursor/map), bessere Kanten- und Labelgestaltung; Panning und persistentes Mauslayout.
5. Ausgabeereignisse zeitgenau für alle üblichen println-Overloads, getrennte STDOUT/STDERR-Ansicht.
6. Verbesserter Editor, sichere Übernahme von Layoutkommentaren, optionale Feld-/Pfeil-Eigenschafteneditoren, Projekte mit mehreren untersuchten Dateien.


## Fortsetzung für Version 0.2 – 2026-12-01

### E08: Lesbarer Quellcode ist selbst Lehrmaterial (umgesetzt)

Java, JavaScript, HTML und CSS werden nicht als minifizierte oder dicht aneinandergereihte Implementierung ausgeliefert. Vier Leerzeichen, konsistente Formatierung, aussagekräftige Namen, kurze zusammengehörige Methoden und erklärende Kommentare. `.editorconfig`, AGENTS.md und CONTRIBUTING.md dokumentieren diese Regel verbindlich. Der Recorder trennt jetzt Kompilieren, JVM-Start, Event-Aufzeichnung, Snapshot-Erzeugung und Layout-Argumentinspektion klarer. Die Browserquellen sind in `graph-model.js`, `layout.js`, `renderer.js` und `app.js` gegliedert. Drittbibliotheken bleiben separat und unverändert. Formatierung der Experimente muss die zeilenbezogene Semantik von Inline-Kommentaren erhalten.

### E09: Relative Platzierung als Ergänzung zu dot, nicht als Ersatz (umgesetzt)

Die Schwäche von 0.1 lag insbesondere darin, dass nach dem Fixieren expliziter Objekte sämtliche übrigen Knoten von den ursprünglichen dot-Koordinaten aus bei Konflikten nach rechts geschoben wurden. Explizite Feldarrays und lokale Variablen standen dadurch häufig weit von ihren Besitzern entfernt, und auch bei kleinen Graphen entstanden lange, dichte Kantenverläufe. Ein `center` allein erzwang bereits einen zweiten Renderingdurchlauf, obwohl eine reine Translation keine relative Layoutänderung darstellt.

Entscheidung:

1. Ohne tatsächlich relative Bedingungen bleibt das originale automatische dot-Layout erhalten.
2. Graphviz liefert weiterhin reale Knotengrößen in Punkten. Explizite Winkel werden als Strahlen mit aus Rechteckabmessungen berechneten Mindestabständen umgesetzt. Geschlossene radiale Gruppen erhalten gegebenenfalls einen gemeinsamen Radius; gewöhnliche kleine Baumgruppen nicht zwangsweise. Eine geordnete Gruppe wird als Ganzes gemessen und platziert.
3. Ein nicht selbst positioniertes Array, das einen annotierten Elternknoten mit seinen Nachfolgern verbindet, erhält Platz, bevor diese Nachfolger platziert werden. In einer geordneten Gruppe bleibt zwischen Eltern und Kindern Raum für dieses Array. Bei radialen Layouts wird der Radius entsprechend größer. Blattarrays werden möglichst in der Nähe ihrer tatsächlichen Besitzer platziert.
4. Nicht annotierte Objekte werden entlang der tatsächlichen Referenzen um platzierte Objekte herum ergänzt. Kandidaten werden auf Kollisionen geprüft und nach Abstand, ungefährer Kantenlänge, Hindernissen, möglichen Kreuzungen und Abweichung vom dot-Layout bewertet. Lokale Variablen werden kompakter dargestellt und bevorzugt in Zielnähe angeordnet. Die Heuristik arbeitet deterministisch pro Snapshot; kein global optimaler Graphlayout-Solver.
5. In festen Layouts wählen Feldtabellen für seitlich gelegene Ziele den passenden äußeren Feldanschluss (linke oder rechte Zelle derselben Feldzeile). Das verkürzt viele Umwege bei Ports. Graphviz zeichnet die tatsächlichen Splines. Redundante Kantenlabels werden standardmäßig unterdrückt und sind zuschaltbar. Benutzerdefinierte Beschriftungen bleiben erhalten; bei festen Layouts werden sie als `xlabel` nach dem Layout platziert. Graphviz kann weiterhin Kanten kreuzen oder Labels ungünstig platzieren; das ist keine Garantie für optimale Kantenführung.

Alternativen: Vollständiges automatisches Layout mit `dot` bleibt ausdrücklich auswählbar. Ein umfangreicher Constraint-Solver oder ein zweiter allgemeiner Layoutalgorithmus würde zusätzliche Komplexität bringen; die aktuelle Heuristik ist bewusst auf kleine Lehrexperimente begrenzt. Die langfristige Layoutstabilität über aufeinanderfolgende Snapshots und benutzerdefinierte Teilstruktur-Layouts bleiben offene Aufgaben. Visuelle Regressionen und Geometrie werden in den Tests anhand echter SVG-Knoten überprüft; Screenshots dokumentieren die Ergebnisse.

### E10: Zeilenmarkierung ohne Änderung der Schriftmetriken (umgesetzt)

Eine unabhängige Hintergrundebene markiert die aktuelle Quellcodezeile. Position und Höhe werden aus `textarea`-Zeilenhöhe, Padding und Scrollposition berechnet. Dadurch verändern sich weder die Syntaxhervorhebungs-Ebene noch die Cursorposition. Beim Editieren wird die Markierung sofort ausgeblendet; bei der Navigation wird nur dann automatisch gescrollt, wenn der Editor nicht fokussiert ist. Die Browseranzeige normalisiert CRLF zu LF, um Windows-Dateien korrekt zuzuordnen. Eine vom angezeigten Quellcode abweichende Aufzeichnung wird nicht als aktuelle Zeile markiert.

### E11: Plattformneutralität und optionaler Browser-Renderer (teilweise geprüft)

`renderer.js` trennt das Messen und Rendern in zwei Adapter. Nativ wird weiterhin `dot` / `neato -n2` verwendet. Windows-Programme werden mit `.exe` benannt; `OBJECTBROWSER_GRAPHVIZ_DIR` erlaubt einen Installationspfad außerhalb des PATH. Alle Plattformen erhalten Installations- und Startanweisungen im README. Java/Graphviz-Prozesse verwenden Argumentlisten statt Shell-Kommandozeilen.

Der optionale Viz.js-Adapter lädt das Standalone-ES-Modul aus einem lokal installierten Paket (gepinnt in package.json) oder dem explizit benannten lokalen Vendor-Pfad. Keine CDN- oder sonstigen Netzaufrufe während des Betriebs. Graphviz `plain` liefert die Knotendimensionen, `svg` die Grafik; `nop2` ist der Browserkandidat für `neato -n2`. Vor festen Layouts wird ein Koordinaten-Selbsttest durchgeführt. Auto fällt bei Fehlern auf den nativen Adapter zurück, wobei Messung und SVG immer vom selben Backend stammen müssen. Die UI zeigt den tatsächlich genutzten Renderer. Der Renderer für reine dot-Layouts kann auch dann verwendet werden, wenn ein konkreter WASM-Build keine festen Koordinaten unterstützt.

Die Abhängigkeit konnte wegen DNS/Netzwerkbeschränkungen nicht installiert werden. Der WASM-Adapter ist deshalb noch experimentell, keine Behauptung einer geprüften vollständigen Plattformneutralität. Ein optionaler Smoke-Test für die echte lokale Bibliothek ist beigefügt. Offene Aufgabe: Windows/macOS, Java 25 und den Browser-Adapter in einer Umgebung mit Internetzugriff praktisch verifizieren. Quellen: [Viz.js API](https://viz-js.com/api/), [nop2](https://graphviz.org/docs/layouts/nop2/), [Graphviz Download](https://graphviz.org/download/).

### E12: Deklarierter Typ und Laufzeittyp (umgesetzt)

Der Recorder liest zusätzlich `LocalVariable.typeName()` aus und speichert ihn in `Entry.declaredType` der lokalen Variablen. Er erfindet keine Typhierarchie: Die Objektüberschrift verwendet weiterhin `ObjectReference.referenceType().name()`. `ReferenceType.allFields()` erfasst geerbte Instanzfelder einschließlich privater Felder. Statische und synthetische Felder bleiben bewusst ausgeschlossen. Klassenspezifische @viz-Stile gelten für den exakten einfachen Laufzeittyp, nicht automatisch für Unterklassen. Gleichnamige verdeckte Felder und die Visualisierung von Klassenhierarchien bleiben offene Themen. Die neuen Experimente DoublyLinkedList, Inheritance und SharedArrays und ihre Aufgaben ergänzen das Lehrmaterial.

### E13: Änderungen zwischen JDI-Snapshots (umgesetzt)

Die Checkbox **Objektänderungen** vergleicht den ausgewählten Snapshot mit seinem direkten Vorgänger. Neue Objekt-IDs werden in der Grafik hervorgehoben; Objekte, die aus dem aktuell von lokalen Variablen erreichbaren Graphen verschwinden, erscheinen als gestrichelte Hinweise ohne Felder oder Referenzkanten. Pfeile führen von der Quellzeile, die zwischen diesen beiden Erfassungen ausgeführt wurde, zu den sichtbaren Änderungsmarkierungen. Die Anzeige ist rein visuell und ändert weder JDI-Daten noch das untersuchte Programm.

Ein Snapshot kann nicht belegen, ob ein nicht mehr erreichbares Objekt tatsächlich durch Garbage Collection gelöscht wurde; deshalb lautet die Anzeige „nicht mehr erreichbar“. Der erste Snapshot hat keine Vergleichsbasis. Änderungen, die ohne dazwischenliegenden Erfassungsschritt auftreten, bleiben unsichtbar. Diese Lösung verwendet vorhandene Snapshots, statt zusätzliche JDI-Ereignisse oder eine Heap-/GC-Beobachtung vorzutäuschen.

Die aktuell sichtbaren lokalen Variablen stammen direkt aus `StackFrame.visibleVariables()`. Ein Vergleich der Wurzeln benachbarter Snapshots erkennt Variablen, die den Scope verlassen haben. Ihr letzter Wert wird nicht als aktiver Verweis weitergeführt: Für genau einen Übergangssnapshot zeigt ein durchgestrichener Kasten „Scope beendet“, danach ist er entfernt. Die Farbauswahl **Codepfeilfarbe** gestaltet nur die Pfeile zwischen Editorzeile und Objektänderungen; sie verändert weder Objektfarben noch JDI-Daten.

| Datum | Entscheidung | Status |
| --- | --- | --- |
| 2026-12-01 | Lesbarkeit und getrennte Browserkomponenten | umgesetzt |
| 2026-12-01 | Layout um tatsächliche Nachbarschaften und Arraybrücken | umgesetzt, getestete Beispiele |
| 2026-12-01 | Zeilenmarkierung und CRLF | umgesetzt |
| 2026-12-01 | Browser-Renderer lokal optional, native Rückfalloption | Adapter umgesetzt, WASM noch nicht verifiziert |
| 2026-12-01 | Geerbte Felder und deklarierter Variablentyp | umgesetzt, Beispiel getestet |


## 0.3 – Arbeitsbereich und Lehrbeispiele

**Entscheidung:** Die vom Anwender ergänzte Viz.js-Datei und ihre MIT-Lizenz werden unverändert mitgeliefert. Der native Adapter bleibt erhalten. Die Projektlizenz bleibt separat zu entscheiden. Der Java-Server erhält zwei Explorer-Wurzeln (Projekt und Ordner der Startdatei); die realen Pfade müssen innerhalb der jeweiligen Wurzel liegen. Versteckte Dateien, Symlinks und Bibliotheksordner werden nicht aufgelistet. Es werden nur vorhandene Java-Dateien geöffnet, kein beliebiger Datei-Upload. Die Auswahl ist serverweit; der Auswahlzähler schützt gegen verspätete Ergebnisse und Speichervorgänge einer früheren Datei. Eine laufende Aufzeichnung wird nicht aktiv abgebrochen, sondern ihr Ergebnis bei zwischenzeitlichem Wechsel verworfen.

**UI:** CSS Grid mit einer veränderlichen Prozentangabe und einem zugänglichen Separator erhält die bestehende Editor-Schichtung. Keine externe UI-Bibliothek.

**Layout:** Die manuelle Geometrie aus 0.2 bleibt unverändert. Ein überzeugender Vergleich zwischen automatischen Layouts, geometrischen Bedingungen und zeitlicher Stabilität benötigt eigene reproduzierbare Testfälle; nicht nebenbei ändern. Das automatische dot-Layout bleibt vollständig verfügbar.

**Feldverdeckung:** Gleichnamige Instanzfelder erhalten in der Darstellung den Namen der deklarierenden Klasse als Präfix. Die @viz-Pfadsprache wird hierfür noch nicht erweitert.

**Nim und Aufrufbäume (zurückgestellt):** Der Kurscode nutzt ein mutiertes und zurückgesetztes Board, Cache und rekursive negamax-Aufrufe; ein Spielbaum existiert nicht als Objektstruktur. Keine künstliche Baumstruktur als angebliches JDI-Ergebnis erzeugen. Eine spätere, eigenständige Aufrufbaumansicht könnte Methodenereignisse und Zustands-Snapshots verbinden, mit gesonderten Limits und Berücksichtigung von Cache-Treffern und vorzeitigem Abbruch.
