// Gleichnamige Felder in Ober- und Unterklasse sind verschieden.
class Base {
    int value = 10;
}

class Derived extends Base {
    int value = 20;
}

void main() {
    Derived derived = new Derived();
    Base base = derived;
    base.value = 11;
    derived.value = 21;
    System.out.println("Base: " + base.value);
    System.out.println("Derived: " + derived.value);
}
