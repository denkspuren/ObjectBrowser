// @viz Person color=#438266
// @viz Person.friend color=#537eb7 line=dashed label="friend"
class Person {
    String name;
    int age;
    Person friend;
    Person(String name, int age) {
        this.name = name;
        this.age = age;
    }
}
void main() {
    Person a = new Person("Anna", 21); // @viz a center
    Person b = new Person("Ben", 23); // @viz b E of a
    a.friend = b;
    b.friend = a;
    Person c = a;
    int[] numbers = {3, 5, 8, 13}; // @viz numbers S of a direction=E
    Person[] people = {a, b, null}; // @viz people S of b direction=E
    a = b;
    System.out.println("@viz c color=orange");
}
