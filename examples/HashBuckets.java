// Eine kleine Hashtabelle mit Verkettung bei Kollisionen.
class Entry {
    int key;
    String value;
    Entry next;

    Entry(int key, String value, Entry next) {
        this.key = key;
        this.value = value;
        this.next = next;
    }
}

void put(Entry[] buckets, int key, String value) {
    int index = Math.floorMod(key, buckets.length);
    buckets[index] = new Entry(key, value, buckets[index]);
}

void main() {
    Entry[] buckets = new Entry[3]; // @viz buckets direction=S
    put(buckets, 1, "A");
    put(buckets, 4, "B");
    put(buckets, 2, "C");
    put(buckets, 7, "D");
    Entry head = buckets[1];
    buckets[1] = head.next;
    head.next = null;
}
