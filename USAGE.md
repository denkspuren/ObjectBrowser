# Benutzungsanleitung – ObjectBrowser 0.3

## 1. Start und Oberfläche

Siehe [README.md](README.md) für Installation und Start. Der erste Parameter ist der Pfad zur untersuchten Java-Datei, optional folgt ein Port. Der Dateiname ist grundsätzlich frei; die Java-Regeln für Klassen- und Dateinamen gelten. Die Datei enthält ein eigenständiges Experiment mit einer eindeutigen main-Methode. Java 25 ermöglicht frei stehende `void main()`; klassische `public static void main(String[] args)` funktioniert ebenfalls.

Links befinden sich der Java-Editor mit Syntaxhervorhebung und die Programmausgabe/Diagnose. Rechts befinden sich die Zeitachse, Layoutsteuerung, SVG-Grafik und Werkzeuge für Layoutvorschläge. Änderungen werden bei aktiviertem Auto-Speichern nach kurzer Schreibpause in der Datei gespeichert. Alternativ Speichern & ausführen oder Ctrl/Cmd+S. Externe Änderungen werden ebenfalls erkannt. Nicht gleichzeitig in zwei Editoren an derselben Datei arbeiten; Konfliktbehandlung ist noch begrenzt.

Die Ziel-JVM wird bei jeder Änderung neu gestartet. Nach Abschluss erscheint der letzte Snapshot. Die Pfeiltasten-Schaltflächen springen vor/zurück, Abspielschaltflächen spielen vorwärts/rückwärts, die Zeitachse springt direkt zu einem Zustand. Zurückblättern verändert keine JVM. Die Zeilenanzeige bezeichnet gewöhnlich die nächste auszuführende Zeile, bei `@viz`-Ausgaben die Aufrufposition. Der Endzustand wird vor dem Verlassen von main erfasst, soweit lokale Variablen verfügbar sind. Die betreffende Zeile wird im Editor gelb markiert und bei der Navigation in den sichtbaren Bereich gescrollt, sofern der Editor nicht den Fokus hat. Beim Editieren verschwindet die Markierung; sie erscheint wieder für die passende neue Aufzeichnung. Windows-Zeilenenden (CRLF) werden für die Browseranzeige normalisiert.

Mit **Änderungen** lassen sich Unterschiede zum vorherigen Snapshot anzeigen: neu erreichbare Objekte werden grün hervorgehoben, nicht mehr erreichbare Objekte als rote, gestrichelte Markierungen ergänzt. Pfeile verbinden die ausführende Quellzeile mit den betroffenen Grafikobjekten. Ihre Farbe lässt sich mit **Codepfeilfarbe** einstellen. Bei mehreren Änderungen im selben Schritt zeigt die Liste unter der Zeilenanzeige die betroffenen IDs, Typen oder Variablennamen. Der erste Snapshot hat keinen Vergleichszustand. „Nicht mehr erreichbar“ bedeutet, dass ein Objekt von den erfassten lokalen Variablen aus nicht mehr erreichbar ist; daraus lässt sich nicht ableiten, ob die JVM es bereits durch Garbage Collection gelöscht hat. Ausführungen, die vollständig zwischen zwei erfassten Snapshots liegen, sind nicht sichtbar. Alle aktuell sichtbaren lokalen Variablen werden ebenfalls als Wurzeln angezeigt, einschließlich einer Zählvariable aus dem `for`-Kopf innerhalb der Schleife. Verlässt eine lokale Variable ihren Scope, wird ihr Kasten im Übergangssnapshot einmal durchgestrichen mit „Scope beendet“ gezeigt und verschwindet im folgenden Snapshot.

Der Modus **Automatisch (dot)** ignoriert individuelle Positionen, nutzt aber die Stile und die gewählte globale Wachstumsrichtung. **Relativ + automatisch** nutzt Platzierungsvorgaben und das gemessene dot-Layout. Tatsächliche Referenzen bestimmen die bevorzugte Nachbarschaft nicht annotierter Objekte; explizite Arrays zwischen Eltern und Nachfolgern erhalten vorab Platz. Ohne relative Vorgaben bleibt das unveränderte dot-Layout erhalten. TB/LR/BT/RL entsprechen unten/rechts/oben/links. Plus/Minus, Einpassen und Ctrl/Cmd+Mausrad verändern den Zoom; Scrollleisten erlauben die Navigation. DOT kopieren exportiert den letzten Graphviz-Quelltext (Zwischenablage muss im Browser verfügbar sein). Unter Renderer wählt man Auto, Nativ oder das mitgelieferte Viz.js (WASM); Installationshinweise siehe README.md.

Grüne Objektköpfe, graue Arrays, blaue lokale Variablen sind die Standardfarben. Lokale Variablen erscheinen als kompakte Kästen mit ihrem deklarierten Typ; die Objektüberschrift nennt den tatsächlichen Laufzeittyp. Ein Punkt in einem Feld steht für eine Referenz; `null` ist keine Referenz auf ein Objekt. Strings werden als Werte angezeigt. Die Checkbox Arrays abstrahieren reduziert ausschließlich ungeteilte, referenzhaltige Feld-Arrays, sofern dies ohne vorgetäuschte zusätzliche Objekte möglich ist. Primitive Arrays und gemeinsam genutzte Arrays bleiben explizit. Klassenregeln können auch bei deaktivierter Checkbox implizite Darstellung verlangen. Ein explizit positioniertes Array bleibt als Objekt sichtbar. Mit **Feldnamen an Pfeilen** lassen sich die bei Feldtabellen sonst unterdrückten redundanten Pfeillabels zuschalten. Explizite Pfeilbeschriftungen und Feldnamen bei kompakten Objekten bleiben erhalten.

## 2. Einstieg ohne Direktiven

```java
class Person {
    String name;
    Person friend;
    Person(String name) {
        this.name = name;
    }
}
void main() {
    Person a = new Person("Anna");
    Person b = new Person("Ben");
    a.friend = b;
    b.friend = a;
}
```

Es werden automatisch beide Instanzen, die Referenzvariablen und die gegenseitigen Verweise angezeigt. Keine Kenntnis der Klasse Person ist im Visualisierer notwendig.

## 3. Kleine Layoutsprache

Alle Direktiven beginnen mit `@viz`. Die folgende Syntax ist in Version 0.3 implementiert, soweit die angegebenen Einschränkungen eingehalten werden. Bezeichner sind lokale Variablen, einfache Feldpfade oder Array-Indizes (keine Java-Methodenaufrufe und keine allgemeinen Java-Ausdrücke). Klassennamen beginnen konventionsgemäß groß. Zielobjekte werden beim Ausführen zu JDI-Identitäten aufgelöst. Regeln gelten für das Objekt bis zur nächsten Änderung der entsprechenden Eigenschaft; Klassenregeln sind Voreinstellungen.

### Einzelobjekte und Gruppen

```java
Node a = new Node("A", 2); // @viz a center
Node b = new Node("B", 0); // @viz b SW of a
Node c = new Node("C", 0); // @viz c 30° of a gap=2
```

| Anweisung | Bedeutung |
| --- | --- |
| `a center` | Zentraler Bezugspunkt |
| `b E of a` | Rechts neben dem Objekt a |
| `b -30° of a` | 30° im Uhrzeigersinn von Osten |
| `b 30 of a gap=2` | Winkel ohne Gradzeichen ist auch erlaubt; größerer Mindestabstand |
| `a.links S of a` | Array selbst südlich des Objekts |
| `a.links[0] SW of a` | Das vom Arrayelement referenzierte Objekt |
| `a.links[*] S of a direction=E` | Referenzierte Objekte als geordnete Gruppe unterhalb von a |

Himmelsrichtungen: E=0°, NE=45°, N=90°, NW=135°, W=180°, SW=-135°, S=-90°, SE=-45°. Dezimalzahlen mit Punkt sind zulässig. Positive Winkel laufen gegen den Uhrzeigersinn. Die Position beschreibt keine Java-Referenz und zeichnet keinen zusätzlichen Pfeil. `gap` ist eine relative Mindestabstandsangabe (intern auf 1 bis 20 begrenzt). Gruppen ignorieren null und zeigen mehrfach referenzierte Objekte nur einmal. Gruppenrichtung sollte quer zur Platzierungsrichtung verlaufen (beispielsweise S und E).

### Klassen und Eigenschaften

```java
// @viz Person color=#438266 fields=name,friend
// @viz Person.friend color=blue line=dashed label="kennt"
class Person {
    String name;
    int age;
    Person friend;
}
```

| Anweisung | Bedeutung |
| --- | --- |
| `Person color=green` | Rahmen/Kopf einfärben (Graphviz-Farbname oder #RRGGBB) |
| `Person shape=box` | Objekt als Feldtabelle (Standard) |
| `Person shape=rounded` | Abgerundete Feldtabelle |
| `Person shape=circle` oder `ellipse` | Kompakte Form; Feldports werden dabei nicht beibehalten |
| `Person fields=name,friend` | Nur diese Felder anzeigen |
| `Person label=name` | Kompakte Beschriftung mit Feldwert statt voller Feldtabelle |
| `Person hide` | Klasse ausblenden |
| `a hide` / `a show` | Konkretes Objekt aus-/einblenden |
| `a color=orange` | Nur die konkrete Instanz gestalten |
| `Person.friend color=blue line=dashed` | Referenzstil für ein Klassenfeld |
| `edge a.friend color=red line=dotted label="next"` | Individueller Pfeil am Objektfeld |
| `numbers direction=E` | Array von links nach rechts; W umgekehrt, S/N vertikal |
| `Node arrays=implicit` | Ungeteilte Referenzarrays bei dieser Klasse abstrahieren |

Klassennamen sind hier einfache Namen, nicht vollqualifizierte Java-Typnamen. Regeln beziehen sich auf den tatsächlichen Laufzeittyp; sie werden nicht automatisch entlang einer Java-Vererbungshierarchie übernommen. Geerbte und private Instanzfelder werden hingegen durch JDI erfasst. Bei gleichnamigen verdeckten Feldern sind die Pfad- und Stilselektoren derzeit nicht eindeutig. Klassenkommentare stehen auf eigenen Zeilen; individuelle Layoutkommentare nennen das Ziel ausdrücklich. Ein Kommentarblock unmittelbar vor einer Klasse darf alternativ Eigenschaften ohne Klassennamen enthalten (`// @viz color=green`). Die Stile können in mehreren Anweisungen verteilt sein. Linienstile: solid, dashed, dotted. Beschriftungen mit Leerzeichen in doppelten Anführungszeichen. Ein benutzerdefiniertes Pfeillabel kann Feldnamen optisch ersetzen, nicht die tatsächliche Referenz ändern. Ausgeblendete oder limitbedingt fehlende Zielobjekte werden als solche markiert.

### Wann Kommentare wirksam werden

Ein Kommentar hinter einer ausgeführten Java-Anweisung wirkt nach dieser Quellcodezeile. Eine eigene Kommentarzeile mit einer expliziten Objektanweisung vor einer ausführbaren Zeile wird vor jener Zeile ausgewertet; ihr Ziel muss dann bereits existieren. Klassenkommentare gelten statisch. Die zeilenbasierte Erfassung unterstützt nicht jede denkbare Java-Formatierung: eine Anweisung pro Zeile, möglichst keine mehrzeiligen Anweisungen, keine Textblöcke mit `@viz` und keine eigenständigen Direktiven an nicht ausführbaren Stellen. Für garantierte dynamische Zeitpunkte lieber println verwenden. Die letzte Anweisung und lokale Variablensichtbarkeit am Methodenende hängen von den Debug-Informationen ab.

## 4. Dynamische Anweisungen

```java
Node a = new Node("A", 8); // @viz a center
for (int i = 0; i < a.links.length; i++) {
    a.links[i] = new Node("" + i, 0);
    double angle = 360.0 * i / a.links.length;
    System.out.println("@viz a.links[" + i + "] " + angle + "° of a");
}
```

`System.out.println(String)` wird mit einem JDI-Methodeneintritt abgefangen, bevor die Methode die Ausgabe schreibt. Die Ziel-JVM ist suspendiert; der Recorder löst die Namen im Aufrufer auf und speichert eine Layoutdirektive und einen Snapshot. Auf der Zielplattform Java 25 ist zusätzlich `IO.println` vorgesehen, aber noch nicht praktisch geprüft. Kein Auswerten von beliebigen Java-Ausdrücken durch den Debugger. Bei println kann Java selbst den String berechnen. Erfasst werden String-Ausgaben auf dem Hauptthread aus dem main-Kontext; nicht beliebig zusammengesetzte `print`-Fragmente oder printf-Ausgaben.

Alle tatsächlichen Ausgaben bleiben im Ausgabefeld sichtbar (STDOUT und STDERR zusammen, bis 64 KiB). Das aufklappbare @viz-Protokoll zeigt dynamisch erkannte Anweisungen bis zur aktuellen Position der Zeitachse. Layoutwarnungen erscheinen oberhalb der Grafik. Die gewöhnliche Ausgabe ist in 0.3 noch nicht pro Snapshot aufgeteilt.

## 5. Maus und Vorschläge

Objekte lassen sich anklicken und ziehen. Beim Loslassen wird aus der Position relativ zum nächsten benennbaren Objekt ein Winkelkommentar erzeugt. Die Grafik kehrt bis zur Übernahme zur ursprünglichen Position zurück. Die Schaltflächen erlauben Kopieren und bewusstes Einfügen in den Editor. Bei einem ausgewählten Objekt kann über Farbe und Form ebenfalls ein Stilkommentar erzeugt werden. Der Vorschlag ist auf den ausgewählten Snapshot bezogen. Prüfe, ob beide Pfade an der Einfügeposition sichtbar sind; bei Schleifen und Aliasnamen kann eine andere Formulierung geeigneter sein. Keine automatische Ableitung allgemeiner Schleifenregeln. Die Mausoberfläche ist experimentell.

## 6. Grenzen und Fehlersuche

- Compilerfehler erscheinen im Objektfenster und in der Ausgabe. Bei `dot`/`neato` nicht gefunden Graphviz installieren und PATH bzw. OBJECTBROWSER_GRAPHVIZ_DIR prüfen. Alternativ das optionale Viz.js-Modul installieren; bei einem WASM-Fehler Nativ wählen.
- Aufzeichnung über main-Zeilen, kein vollständiger Heap, kein detailliertes Step Into in Methoden, keine allgemeine Aufrufstapelvisualisierung. Nur von lokalen Variablen aus erreichbare Objekte. JDK-Implementierungsklassen werden als opaque Objekte ohne interne Felder angezeigt; Strings als Werte. Statische und synthetische Felder werden nicht erfasst.
- Limits in Recorder.java: 1500 Schritte, 200 Objekte und 200 Elemente pro Array, 15 Sekunden Laufzeit. Diese begrenzen das Lehrwerkzeug, nicht alle denkbaren Ressourcenverbräuche.
- Automatische Speziallayouts wie Baum/List/Map mit individuellen Klassenrichtungen sind noch nicht vollständig implementiert. Die relative Platzierung kann bei Konflikten Abstand vergrößern. Kollisionen und Kreuzungen von Kanten und Labels sind nicht allgemein ausgeschlossen. Die Platzierung der Objektkästen ist in den getesteten Fällen überlappungsfrei; weitere Konflikte können bei komplexen oder widersprüchlichen Vorgaben auftreten. Absolute Positionen zwischen Snapshots können sich verändern.
- Bei nicht eindeutigen oder zyklischen Layoutabhängigkeiten wird eine Warnung ausgegeben und automatisch positioniert. Keine Garantie für beliebig viele oder widersprüchliche Regeln.
- Siehe DESIGN.md und TESTING.md für aktuelle Implementierungs- und Testgrenzen.

## Fenstertrennung und Dateiexplorer

- Ziehe die Trennleiste zwischen Editor und Objektgrafik mit der Maus oder per Touch. Bei schmalen Fenstern liegen beide Bereiche übereinander. Mit Fokus auf der Leiste ändern Pfeiltasten den Anteil in 5-Prozent-Schritten; Doppelklick setzt auf 40 Prozent zurück.
- **Datei öffnen …** öffnet den Explorer. Wähle Projektverzeichnis oder Verzeichnis der Startdatei, navigiere in Ordner und klicke auf eine `.java`-Datei. Die Aufzeichnung startet automatisch. Der Server bleibt dabei derselbe.
- Ungespeicherte Änderungen müssen vor dem Wechsel ausdrücklich verworfen werden oder können durch Schließen des Dialogs und Speichern erhalten werden. Ein laufender Speichervorgang muss beendet sein. Eine vorherige Aufzeichnung kann noch kurz laufen, wird aber nach einem Wechsel nicht mehr veröffentlicht.
- Der Server verwaltet eine gemeinsame aktive Datei; mehrere Browser-Tabs sind keine unabhängigen Sitzungen. Bei einem Wechsel in einem anderen Tab werden veraltete Speicheranforderungen abgelehnt.
- Bei gleichnamigen Instanzfeldern aus verschiedenen Klassen werden die deklarierenden Klassen als Präfix angezeigt (z. B. `Base.value` und `Derived.value`). Die @viz-Pfadauflösung für verdeckte Felder bleibt eingeschränkt; die Anzeige allein ändert Java nicht.
