// Ein Stack mit verketteten Elementen (LIFO).
// @viz Entry color=#438266 fields=value,next
class Entry {
    int value;
    Entry next;

    Entry(int value, Entry next) {
        this.value = value;
        this.next = next;
    }
}

void main() {
    Entry top = null;
    top = new Entry(10, top);
    top = new Entry(20, top);
    top = new Entry(30, top);
    Entry popped = top;
    top = top.next;
    System.out.println("Entnommen: " + popped.value);
    popped = null;
}
