// Flache Kopie versus tiefe Kopie.
class Point {
    int x;
    int y;

    Point(int x, int y) {
        this.x = x;
        this.y = y;
    }
}

class Segment {
    Point start;
    Point end;

    Segment(Point start, Point end) {
        this.start = start;
        this.end = end;
    }
}

void main() {
    Segment original = new Segment(new Point(1, 2), new Point(3, 4));
    Segment shallow = new Segment(original.start, original.end);
    Segment deep = new Segment(new Point(original.start.x, original.start.y),
            new Point(original.end.x, original.end.y));
    shallow.start.x = 99;
    deep.end.y = 42;
    System.out.println(original.start.x);
}
