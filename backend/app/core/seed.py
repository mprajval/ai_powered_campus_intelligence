from sqlalchemy import select

from app.database.models import Department, Role, RoleName, Semester, Subject
from app.database.session import SessionLocal


def seed_academic_data() -> None:
    db = SessionLocal()
    try:
        for role_name in RoleName:
            if db.scalar(select(Role).where(Role.name == role_name)) is None:
                db.add(Role(name=role_name))
        db.flush()

        department = db.scalar(select(Department).where(Department.code == "CSE"))
        if department is None:
            department = Department(code="CSE", name="Computer Science and Engineering")
            db.add(department)
            db.flush()

        semesters: dict[int, Semester] = {}
        for number in range(1, 9):
            semester = db.scalar(select(Semester).where(Semester.number == number))
            if semester is None:
                semester = Semester(number=number, name=f"Semester {number}")
                db.add(semester)
                db.flush()
            semesters[number] = semester

        subject_names = [
            "Engineering Mathematics",
            "Programming Fundamentals",
            "Database Management",
            "Computer Networks",
            "Artificial Intelligence",
            "Software Engineering",
            "Web Technology",
            "Mini Project",
        ]
        for index, name in enumerate(subject_names, start=1):
            code = f"CSE{index:03}"
            if db.scalar(select(Subject).where(Subject.code == code)) is None:
                db.add(
                    Subject(
                        code=code,
                        name=name,
                        credits=3 if index < 8 else 2,
                        subject_type="Project" if index == 8 else "Theory",
                        department_id=department.id,
                        semester_id=semesters[min(index, 8)].id,
                    )
                )
        db.commit()
        print("Roles and basic academic seed data are ready.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_academic_data()
