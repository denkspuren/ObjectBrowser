// Ein gerichteter Graph mit gemeinsam genutzten Zielknoten.
// @viz Vertex label=name shape=circle color=#438266 arrays=implicit
class Vertex {
    String name;
    Vertex[] neighbors;

    Vertex(String name, int degree) {
        this.name = name;
        neighbors = new Vertex[degree];
    }
}

void main() {
    Vertex a = new Vertex("A", 2); // @viz a center
    Vertex b = new Vertex("B", 1); // @viz b NE of a
    Vertex c = new Vertex("C", 1); // @viz c SE of a
    Vertex d = new Vertex("D", 1); // @viz d E of b
    a.neighbors[0] = b;
    a.neighbors[1] = c;
    b.neighbors[0] = d;
    c.neighbors[0] = d;
    d.neighbors[0] = a;
}
