// Eine Instanz der Unterklasse besitzt auch die geerbten Instanzfelder.
// @viz Person color=#438266
class Person {
    private String name;
    int age;

    Person(String name, int age) {
        this.name = name;
        this.age = age;
    }
}

// @viz Student color=#4676b2
// @viz Student.partner color=#4676b2 line=dashed
class Student extends Person {
    int semester;
    Person partner;

    Student(String name, int age, int semester) {
        super(name, age);
        this.semester = semester;
    }
}

// @viz Tutor color=#a06b2e
// @viz Tutor.mentee color=#a06b2e line=dashed
class Tutor extends Student {
    Student mentee;
    int hours;

    Tutor(String name, int age, int semester, int hours) {
        super(name, age, semester);
        this.hours = hours;
    }
}

void main() {
    Person person = new Person("Ada", 36); // @viz person center
    Student student = new Student("Kim", 20, 1); // @viz student E of person
    Tutor tutor = new Tutor("Alex", 24, 5, 4); // @viz tutor E of student
    student.partner = tutor;
    tutor.mentee = student;

    // Eine Variable des Oberklassentyps kann eine Unterklasseninstanz referenzieren.
    Person alias = tutor;
    Person[] people = {person, student, tutor}; // @viz people S of student direction=E
    alias.age = 25;
    System.out.println("alias und tutor referenzieren dasselbe Objekt.");
}
