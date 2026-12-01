// Einfügen in einen binären Suchbaum.
// @viz Branch fields=key,left,right color=#438266
class Branch {
    int key;
    Branch left;
    Branch right;

    Branch(int key) {
        this.key = key;
    }
}

void insert(Branch root, int key) {
    Branch current = root;
    while (true) {
        if (key < current.key) {
            if (current.left == null) {
                current.left = new Branch(key);
                return;
            }
            current = current.left;
        } else {
            if (current.right == null) {
                current.right = new Branch(key);
                return;
            }
            current = current.right;
        }
    }
}

void main() {
    Branch root = new Branch(8);
    insert(root, 3);
    insert(root, 12);
    insert(root, 1);
    insert(root, 5);
    insert(root, 10);
    insert(root, 14);
}
