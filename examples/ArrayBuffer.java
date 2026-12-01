// Ein dynamisch wachsender Puffer mit einem Array als Speicher.
class Buffer {
    int[] elements = new int[2];
    int size;

    void add(int value) {
        if (size == elements.length) {
            int[] larger = new int[elements.length * 2];
            for (int i = 0; i < size; i++) {
                larger[i] = elements[i];
            }
            elements = larger;
        }
        elements[size++] = value;
    }
}

void main() {
    Buffer buffer = new Buffer();
    buffer.add(10);
    buffer.add(20);
    int[] oldStorage = buffer.elements;
    buffer.add(30);
    buffer.add(40);
    oldStorage[0] = 99;
    System.out.println(buffer.elements[0]);
    oldStorage = null;
}
