// Eine doppelt verkettete Liste: Vorwärts- und Rückwärtsverweise.
// @viz Link color=#438266 fields=value,next,prev shape=rounded
// @viz Link.next color=#376ca8 label="next"
// @viz Link.prev color=#c17b2c line=dashed label="prev"
class Link {
    int value;
    Link next;
    Link prev;

    Link(int value) {
        this.value = value;
    }
}

void main() {
    Link first = new Link(10); // @viz first center
    Link second = new Link(20); // @viz second E of first
    Link third = new Link(30); // @viz third E of second

    first.next = second;
    second.prev = first;
    second.next = third;
    third.prev = second;

    Link last = third;
    System.out.println("Drei Elemente, in beide Richtungen verkettet.");

    // Beim Entfernen müssen beide Richtungen umgehängt werden.
    Link removed = second;
    System.out.println("@viz removed color=#d97706");
    first.next = third;
    third.prev = first;
    removed.next = null;
    removed.prev = null;
    System.out.println("@viz third E of first");
    System.out.println("@viz removed S of first");

    // Das entfernte Objekt existiert weiterhin, solange es referenziert wird.
    second = null;
    System.out.println("Entfernt bedeutet nicht automatisch unerreichbar.");
    removed = null;
}
