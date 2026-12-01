// @viz Node label=value color=#438266 arrays=implicit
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
    }
    System.out.println("@viz a.links[*] S of a direction=E");
    System.out.println("Acht Nachfolger als Gruppe");
}
