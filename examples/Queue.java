// Eine Warteschlange: Einfügen hinten, Entfernen vorne (FIFO).
// @viz Entry fields=value,next color=#438266
class Entry {
    int value;
    Entry next;

    Entry(int value) {
        this.value = value;
    }
}

void main() {
    Entry first = new Entry(10); // @viz first center
    Entry last = first;
    for (int i = 20; i <= 40; i += 10) {
        Entry entry = new Entry(i); // @viz entry E of last
        last.next = entry;
        last = entry;
    }
    Entry removed = first;
    first = first.next;
    removed.next = null;
    System.out.println("Entnommen: " + removed.value);
    removed = null;
}
