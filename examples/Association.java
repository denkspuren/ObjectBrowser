// Eine n:m-Beziehung durch eigenständige Zuordnungsobjekte.
class Student {
    String name;

    Student(String name) {
        this.name = name;
    }
}

class Course {
    String title;

    Course(String title) {
        this.title = title;
    }
}

class Enrollment {
    Student student;
    Course course;
    int grade;

    Enrollment(Student student, Course course) {
        this.student = student;
        this.course = course;
    }
}

void main() {
    Student anna = new Student("Anna");
    Student ben = new Student("Ben");
    Course programming = new Course("Programmieren");
    Course math = new Course("Mathematik");
    Enrollment[] entries = {
        new Enrollment(anna, programming),
        new Enrollment(anna, math),
        new Enrollment(ben, programming)
    };
    entries[0].grade = 1;
    entries[2].grade = 2;
}
