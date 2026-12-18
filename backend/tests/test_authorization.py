from sqlalchemy import select

from app.core.security import create_access_token
from app.database.models import Role, RoleName, StudentSubject, User
from app.services.auth_service import ensure_roles, register_user


def auth_headers(user):
    token = create_access_token(str(user.id), user.primary_role().value)
    return {"Authorization": f"Bearer {token}"}


def test_role_restrictions(client, db):
    ensure_roles(db)
    student = register_user(db, "Student", "student@campusiq.test", "StrongPassword123!", RoleName.STUDENT)
    response = client.get("/api/v1/admin/dashboard", headers=auth_headers(student))
    assert response.status_code == 403

    student_attendance = client.get("/api/v1/attendance/me", headers=auth_headers(student))
    assert student_attendance.status_code == 200
    assert student_attendance.json() == []


def test_admin_dashboard_access(client, db):
    ensure_roles(db)
    admin_role = db.scalar(select(Role).where(Role.name == RoleName.ADMIN))
    admin = User(
        name="Admin",
        email="admin@campusiq.test",
        password_hash="unused",
        is_active=True,
        roles=[admin_role],
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)

    response = client.get("/api/v1/admin/dashboard", headers=auth_headers(admin))
    assert response.status_code == 200


def test_attendance_duplicate_is_rejected(client, db):
    ensure_roles(db)
    student = register_user(
        db,
        "Attendance Student",
        "attendance-student@campusiq.test",
        "StrongPassword123!",
        RoleName.STUDENT,
    )
    faculty = register_user(
        db,
        "Attendance Faculty",
        "attendance-faculty@campusiq.test",
        "StrongPassword123!",
        RoleName.FACULTY,
    )

    department = __import__(
        "app.database.models", fromlist=["Department"]
    ).Department(code="CSE", name="Computer Science")
    semester = __import__(
        "app.database.models", fromlist=["Semester"]
    ).Semester(number=1, name="Semester 1")
    db.add_all([department, semester])
    db.flush()
    subject = __import__(
        "app.database.models", fromlist=["Subject"]
    ).Subject(
        code="CSE101",
        name="Programming",
        credits=3,
        subject_type="Theory",
        department_id=department.id,
        semester_id=semester.id,
    )
    db.add(subject)
    db.flush()
    db.add(
        StudentSubject(
            student_id=student.student_profile.id,
            subject_id=subject.id,
        )
    )
    faculty.faculty_profile.subjects.append(
        __import__("app.database.models", fromlist=["FacultySubject"]).FacultySubject(
            faculty_id=faculty.faculty_profile.id,
            subject_id=subject.id,
            class_id="CSE-1A",
        )
    )
    db.commit()

    session_response = client.post(
        "/api/v1/attendance/sessions",
        headers=auth_headers(faculty),
        json={
            "subject_id": str(subject.id),
            "class_id": "CSE-1A",
            "session_date": "2026-12-17",
        },
    )
    assert session_response.status_code == 200
    session_id = session_response.json()["id"]

    payload = [
        {
            "student_id": str(student.student_profile.id),
            "present": True,
            "remarks": None,
        }
    ]
    first = client.post(
        f"/api/v1/attendance/sessions/{session_id}/records",
        headers=auth_headers(faculty),
        json=payload,
    )
    assert first.status_code == 200

    duplicate = client.post(
        f"/api/v1/attendance/sessions/{session_id}/records",
        headers=auth_headers(faculty),
        json=payload,
    )
    assert duplicate.status_code == 409


def test_student_career_assessment_is_saved(client, db):
    ensure_roles(db)
    student = register_user(
        db,
        "Career Student",
        "career.student@campusiq.test",
        "StrongPassword123!",
        RoleName.STUDENT,
    )
    response = client.post(
        "/api/v1/career/assessments",
        headers=auth_headers(student),
        json={
            "answers": [
                {"career": "AI / ML Engineer", "points": "5"},
                {"career": "Full Stack Developer", "points": "3"},
            ]
        },
    )
    assert response.status_code == 200
    assert response.json()["career_result_count"] == 6

    results = client.get(
        "/api/v1/career/results/me",
        headers=auth_headers(student),
    )
    assert results.status_code == 200
    assert len(results.json()) == 6
