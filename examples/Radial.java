// @viz Node fields=value,links color=#438266
// @viz Node.links color=#537eb7 line=dashed
class Node {
    String value;
    Node[] links;
    Node(String value, int n) {
        this.value = value;
        links = new Node[n];
    }
}
void main() {
    Node a = new Node("A", 8); // @viz a center
    for (int i = 0; i < a.links.length; i++) {
        a.links[i] = new Node("" + i, 0);
        double angle = 360.0 * i / a.links.length;
        System.out.println("@viz a.links[" + i + "] " + angle + "° of a");
    }
    System.out.println("Fertig!");
}
