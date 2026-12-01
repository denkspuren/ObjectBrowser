interface INode {
    INode getChild(int n);
    void setChild(int n, INode node);
    int getArity();
    String getValue();
    boolean isTerminal();
}

class Node implements INode {
    String value;
    INode[] links;
    Node(String value, int noOfLinks) {
        assert noOfLinks >= 0;
        this.value = value;
        links = new Node[noOfLinks];
    }
    Node(String value) {
        this(value, 0);
    }
    public INode getChild(int n) {
        if (n < 0 || n >= getArity()) throw new ArrayIndexOutOfBoundsException();
        return links[n];
    }
    public void setChild(int n, INode node) {
        if (n < 0 || n >= getArity()) throw new ArrayIndexOutOfBoundsException();
        links[n] = node;
    }
    public int getArity() {
        return links.length;
    }
    public String getValue() {
        return value;
    }
    public boolean isTerminal() {
        return getArity() == 0;
    }
    public String toString() {
        String s = "Node(" + value;
        if (!isTerminal())
            for(INode child : links) s += ", " + child;
        return s + ")";
    }
}

class Cursor {
    final Cursor parent; // points to cursor referencing parent node
    final INode node;    // current child node of parent.node.getChild(link)
    final int link;      // current link from parent node to child node; -1 if root

    Cursor(INode node) {     // root node might even be `null`
        this.parent = null; // root node has no parent node
        this.node = node;   
        this.link = -1;     // no parent: link is unused
    }

    private Cursor(Cursor parent, int link) {
        this.parent = parent;
        this.node = parent.node.getChild(link);
        this.link = link;
    }

    boolean atRoot() { return parent == null; }
    INode getNode() { return node; }
    Cursor down() { return node == null || node.isTerminal() ?
        this : new Cursor(this, 0); }
    Cursor up() { return !atRoot() ? parent : this; }

    Cursor shift(int n) {
        if (atRoot() || parent.node.getArity() <= 1) return this;
        n %= parent.node.getArity(); // normalize n
        n += parent.node.getArity(); // convert negative n into equivalent positive n
        return new Cursor(parent, (link + n) % parent.node.getArity());
    }

    Cursor right() { return shift(1); }
    Cursor left() { return shift(-1); }

    Cursor insert(Node node) {
        if (atRoot()) return new Cursor(node);
        parent.node.setChild(link, node);
        return new Cursor(parent, link);
    }

    Cursor delete() { return insert(null); }

    Cursor root() {
        Cursor temp = this;
        while (!temp.atRoot()) temp = temp.up();
        return temp;
    }

    public String toString() {
        return super.toString() + " -> " + (getNode() == null ? "null" : getNode());
    }
}

void main() {
    Node n = new Node("+",2);
    n.setChild(0, new Node("*", 2));
    n.setChild(1, new Node("~", 1));
    n.getChild(0).setChild(0, new Node("3"));
    n.getChild(0).setChild(1, new Node("4"));
    n.getChild(1).setChild(0, new Node("5"));
    Cursor c = new Cursor(n);
    c = c.down();
    c = c.down().right();
    c = c.insert(new Node("8"));
    c = c.delete();
}