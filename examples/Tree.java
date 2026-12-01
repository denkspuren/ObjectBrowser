// @viz Node color=#438266 label=value arrays=implicit
class Node {
    String value;
    Node[] links;
    Node(String value, int n) {
        this.value = value;
        links = new Node[n];
    }
}
// @viz Cursor color=#b86b16
// @viz Cursor.node color=#b86b16 line=dashed
class Cursor {
    Cursor parent;
    Node node;
    int link;
    Cursor(Cursor parent, Node node, int link) {
        this.parent = parent;
        this.node = node;
        this.link = link;
    }
}
void main() {
    Node a = new Node("A", 2); // @viz a center
    Node b = new Node("B", 2); // @viz b SW of a
    Node c = new Node("C", 0); // @viz c SE of a
    a.links[0] = b;
    a.links[1] = c;
    b.links[0] = new Node("D", 0); // @viz b.links[0] S of b
    Cursor root = new Cursor(null, a, -1); // @viz root W of a
    Cursor current = new Cursor(root, b, 0); // @viz current S of root
    current = new Cursor(current, b.links[0], 0); // @viz current S of current.parent
}
