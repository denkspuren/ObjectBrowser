# Experimente für Programmieren 1

Jede Datei ist ein eigenständiges Experiment. Aus dem Projektverzeichnis etwa `java ObjectBrowser examples/DoublyLinkedList.java` starten (nach Kompilierung des Browsers). Die Programme funktionieren auch ohne ObjectBrowser; @viz-Kommentare sind gewöhnliche Java-Kommentare, dynamische @viz-Anweisungen gewöhnliche Textausgaben.

Die folgenden Aufgaben können ohne Vorwissen über Graphviz bearbeitet werden. Vor dem Ausführen den erwarteten Objektgraphen skizzieren, dann auf der Zeitachse überprüfen.

## Radial.java – Winkel und Abstraktion

- Ändere die Anzahl der Nachfolger von 8 auf 12. Warum muss die Winkelberechnung nicht angepasst werden?
- Schalte Arrays abstrahieren ein und aus. Welche tatsächlichen Objekte erscheinen nur in der expliziten Sicht? Welche Referenzen werden in der vereinfachten Ansicht zusammengefasst?
- Ergänze `// @viz Node label=value shape=circle` oberhalb der Klasse. Vergleiche die kompakte mit der vollständigen Objektansicht. Eine Änderung der Darstellung verändert kein Java-Objekt.

## Group.java – geordnete Folgen

- Variiere `direction=E` zu `direction=W`. Welche Arrayindizes stehen jetzt links?
- Ersetze die Platzierungsrichtung S durch E und die Folgenrichtung E durch S. Warum sind Platzierung und Orientierung verschiedene Eigenschaften?
- Entferne `arrays=implicit` aus dem Klassenkommentar und deaktiviere die globale Array-Abstraktion. Vergleiche die tatsächliche Arraystruktur mit der vereinfachten Gruppe.

## Tree.java – Baum und Cursor

- Verfolge die drei Cursor-Instanzen. Welche zeigen auf Nodes, welche auf andere Cursor?
- Ändere `root W of a` in `root E of a`. Bleiben die Java-Referenzen unverändert?
- Lass zwei lokale Variablen auf denselben Cursor zeigen und verfolge, wie die Referenzpfeile zusammenlaufen.

## Aliasing.java – Identität und Zyklen

- Betrachte die Zuweisung `a = b`. Warum entsteht kein drittes Person-Objekt?
- Ändere einen Feldwert über eine Aliasvariable und prüfe, welche anderen Variablen diese Änderung ebenfalls sehen.

## DoublyLinkedList.java – doppelt verkettete Liste

- Gehe bis zur Ausgabe „Drei Elemente, in beide Richtungen verkettet.“. Benenne die vier Referenzverbindungen und die beiden null-Felder an den Enden.
- Entferne gedanklich ein Element, bevor Du die folgenden Zuweisungen abspielst. Warum müssen sowohl `next` als auch `prev` aktualisiert werden?
- Beobachte das orange markierte `removed`-Objekt. Warum ist es nach dem Entfernen aus der Liste noch sichtbar? Wann ist es aus den gezeigten lokalen Variablen nicht mehr erreichbar?
- Lass testweise eine Rückverweis-Zuweisung weg. Kannst Du den Fehler am Objektgraphen erkennen?

## Inheritance.java – Vererbung und Polymorphie

- Vergleiche die Felder von Person, Student und Tutor. Welche stammen aus Oberklassen? Auch das private Feld `name` ist Bestandteil der Instanz.
- Die Variable `Person alias` verweist auf ein Tutor-Objekt. Gibt es ein zusätzliches Person-Objekt innerhalb des Tutors? Was geschieht mit der Objektidentität beim Zuweisen?
- Verfolge die Änderung von `alias.age`: Welche Instanz wird tatsächlich verändert? Warum ist der deklarierte Typ der Variablen nicht unbedingt der Laufzeittyp des Objekts?
- Ergänze ein Feld in Person und beobachte die Instanzen aller drei Klassen. Die @viz-Farbregeln sind dagegen derzeit an den tatsächlichen Klassennamen gebunden und werden nicht automatisch vererbt.

## SharedArrays.java – mehrdimensionale Arrays und Referenzen

- Untersuche das zweidimensionale Array. Welche seiner Elemente referenzieren zunächst dasselbe Array?
- Erkläre die Wirkung von `alias[1] = 99` auf die beiden Arrayreferenzen.
- Nach dem Ersetzen von `matrix[2]` zeigt alias weiterhin auf das ursprüngliche Array. Warum?
- Die Zeilen haben unterschiedliche Längen: Warum ist ein Java-Array von Arrays nicht zwingend eine rechteckige Matrix?

## Stack.java – LIFO und Erreichbarkeit

- Welche Referenz ändert sich beim Pop? Warum bleibt das entnommene Element zunächst sichtbar?
- Skizziere den Objektgraphen vor dem Ausführen und prüfe die Änderungen auf der Zeitachse.

## Queue.java – FIFO und Endreferenzen

- Warum braucht man first und last? Welche Zuweisung trennt das entfernte Element von der Queue?
- Skizziere den Objektgraphen vor dem Ausführen und prüfe die Änderungen auf der Zeitachse.

## Ring.java – Zyklische Liste und dynamische Farben

- Warum wird nach drei Schritten wieder der erste Knoten besucht? Verfolge die Farbänderungen.
- Skizziere den Objektgraphen vor dem Ausführen und prüfe die Änderungen auf der Zeitachse.

## BinarySearchTree.java – Suchbaum und Einfügen

- Warum steht 5 im linken Teilbaum von 8, aber rechts von 3? Einfügemethoden erscheinen beim Step Over als Gesamteffekt.
- Skizziere den Objektgraphen vor dem Ausführen und prüfe die Änderungen auf der Zeitachse.

## Copying.java – Flache und tiefe Kopie

- Welche Point-Objekte teilen original und shallow? Warum ändert sich deep unabhängig davon?
- Skizziere den Objektgraphen vor dem Ausführen und prüfe die Änderungen auf der Zeitachse.

## AdjacencyGraph.java – Graph und gemeinsame Nachfolger

- Welche zwei Knoten verweisen auf D? Warum ist der Graph kein Baum? Vergleiche Arrayansichten.
- Skizziere den Objektgraphen vor dem Ausführen und prüfe die Änderungen auf der Zeitachse.

## Association.java – n:m-Zuordnung

- Warum existieren Enrollment-Objekte? Wie lässt sich eine weitere Zuordnung ergänzen, ohne einen Student zu kopieren?
- Skizziere den Objektgraphen vor dem Ausführen und prüfe die Änderungen auf der Zeitachse.

## ArrayBuffer.java – Wachstum eines Arrays

- Warum ändert sich die Identität des Speicherarrays? Was passiert bei Änderung von oldStorage?
- Skizziere den Objektgraphen vor dem Ausführen und prüfe die Änderungen auf der Zeitachse.

## FieldHiding.java – Feldverdeckung

- Warum enthält das eine Derived-Objekt zwei value-Felder? Wie unterscheiden sich die Zugriffe über base und derived?
- Skizziere den Objektgraphen vor dem Ausführen und prüfe die Änderungen auf der Zeitachse.

## HashBuckets.java – Hashing und Kollisionen

- Warum landen die Schlüssel 1, 4 und 7 im selben Bucket? Was passiert beim Entfernen des Kopfes?
- Skizziere den Objektgraphen vor dem Ausführen und prüfe die Änderungen auf der Zeitachse.
