// Eine Ringliste hat kein null am Ende.
// @viz Entry label=value shape=circle color=#438266
class Entry {
    int value;
    Entry next;

    Entry(int value) {
        this.value = value;
    }
}

void main() {
    Entry a = new Entry(1); // @viz a center
    Entry b = new Entry(2); // @viz b E of a
    Entry c = new Entry(3); // @viz c SE of a
    a.next = b;
    b.next = c;
    c.next = a;
    Entry current = a;
    for (int i = 0; i < 5; i++) {
        System.out.println("@viz current color=orange");
        System.out.println(current.value);
        System.out.println("@viz current color=#438266");
        current = current.next;
    }
}
