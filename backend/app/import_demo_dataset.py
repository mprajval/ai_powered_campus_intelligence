import argparse
import csv
import hashlib
import json
import random
import secrets
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

from sqlalchemy import func, insert, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.database.models import (
    AcademicRecord,
    AttendanceAlert,
    AttendanceAlertConfig,
    AttendanceRecord,
    AttendanceSession,
    AuditLog,
    Department,
    FacultyProfile,
    FacultySubject,
    Mark,
    Role,
    RoleName,
    Semester,
    StudentProfile,
    StudentSubject,
    Subject,
    User,
)
from app.database.session import SessionLocal, engine
from app.services.attendance_alert_service import GLOBAL_SCOPE, subject_scope_key

DEFAULT_DATASET = (
    Path.home() / "Downloads" / "CampusIQ_Demo_Student_Faculty_Dataset"
)
EXPECTED_FILES = {
    "departments.csv": ("department_code", "department_name"),
    "subjects.csv": (
        "subject_code",
        "subject_name",
        "department_code",
        "semester",
        "credits",
        "record_type",
    ),
    "students_1000.csv": (
        "student_id",
        "usn",
        "full_name",
        "college_email",
        "department_code",
        "department_name",
        "semester",
        "section",
        "parent_guardian_name",
        "parent_guardian_email",
        "record_type",
    ),
    "faculty_100.csv": (
        "faculty_id",
        "employee_code",
        "full_name",
        "email",
        "department_code",
        "department_name",
        "designation",
        "record_type",
    ),
}
DEMO_RECORD_TYPE = "SYNTHETIC_DEMO_DATA"
ATTENDANCE_DAYS = 30
BATCH_SIZE = 2000


def _read_csv(directory: Path, filename: str) -> list[dict[str, str]]:
    path = directory / filename
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        expected = EXPECTED_FILES[filename]
        if reader.fieldnames is None or tuple(reader.fieldnames) != expected:
            raise ValueError(f"{filename} has unexpected columns")
        rows = list(reader)
    if any(not all((value or "").strip() for value in row.values()) for row in rows):
        raise ValueError(f"{filename} contains blank required fields")
    return rows


def _validate_dataset(dataset: dict[str, list[dict[str, str]]]) -> None:
    departments = dataset["departments.csv"]
    subjects = dataset["subjects.csv"]
    students = dataset["students_1000.csv"]
    faculty = dataset["faculty_100.csv"]
    if (len(departments), len(subjects), len(students), len(faculty)) != (
        5,
        400,
        1000,
        100,
    ):
        raise ValueError("Dataset row counts do not match the supplied demo dataset")

    department_codes = {row["department_code"] for row in departments}
    department_names = {
        row["department_code"]: row["department_name"] for row in departments
    }
    if len(department_codes) != len(departments):
        raise ValueError("Department codes are not unique")
    for filename, rows, key in (
        ("subjects.csv", subjects, "subject_code"),
        ("students_1000.csv", students, "usn"),
        ("faculty_100.csv", faculty, "employee_code"),
    ):
        if len({row[key] for row in rows}) != len(rows):
            raise ValueError(f"{filename} contains duplicate {key} values")

    for row in students:
        if row["record_type"] != DEMO_RECORD_TYPE:
            raise ValueError("Student CSV contains a non-demo record")
        if row["department_code"] not in department_codes:
            raise ValueError(f"Unknown student department {row['department_code']}")
        if row["department_name"] != department_names[row["department_code"]]:
            raise ValueError(f"Student department name mismatch for {row['usn']}")
        if not row["college_email"].lower().endswith("@example.com"):
            raise ValueError("Student email is not in the reserved example.com domain")
        if not row["parent_guardian_email"].lower().endswith("@example.com"):
            raise ValueError("Parent email is not in the reserved example.com domain")
        if not 1 <= int(row["semester"]) <= 8:
            raise ValueError(f"Invalid student semester for {row['usn']}")

    for row in faculty:
        if row["record_type"] != DEMO_RECORD_TYPE:
            raise ValueError("Faculty CSV contains a non-demo record")
        if row["department_code"] not in department_codes:
            raise ValueError(f"Unknown faculty department {row['department_code']}")
        if row["department_name"] != department_names[row["department_code"]]:
            raise ValueError(
                f"Faculty department name mismatch for {row['employee_code']}"
            )
        if not row["email"].lower().endswith("@example.com"):
            raise ValueError("Faculty email is not in the reserved example.com domain")

    for row in subjects:
        if row["record_type"] != DEMO_RECORD_TYPE:
            raise ValueError("Subject CSV contains a non-demo record")
        if row["department_code"] not in department_codes:
            raise ValueError(f"Unknown subject department {row['department_code']}")
        if not 1 <= int(row["semester"]) <= 8:
            raise ValueError(f"Invalid subject semester for {row['subject_code']}")
        if not 1 <= int(row["credits"]) <= 12:
            raise ValueError(f"Invalid credits for {row['subject_code']}")


def _chunks(items: list, size: int = BATCH_SIZE):
    for start in range(0, len(items), size):
        yield items[start : start + size]


def _stable_seed(value: str) -> int:
    return int.from_bytes(hashlib.sha256(value.encode("utf-8")).digest()[:8], "big")


def _attendance_pattern(usn: str, subject_code: str) -> list[bool]:
    student_seed = _stable_seed(usn)
    subject_seed = _stable_seed(f"{usn}:{subject_code}")
    if student_seed % 100 < 15:
        attendance_rate = 55 + subject_seed % 20
    else:
        attendance_rate = 64 + subject_seed % 37
    attended = round(ATTENDANCE_DAYS * attendance_rate / 100)
    day_order = list(range(ATTENDANCE_DAYS))
    random.Random(subject_seed).shuffle(day_order)
    present_days = set(day_order[:attended])
    return [day in present_days for day in range(ATTENDANCE_DAYS)]


def _count_demo(db: Session, model) -> int:
    return db.scalar(
        select(func.count()).select_from(model).where(model.is_demo.is_(True))
    ) or 0


def import_dataset(db: Session, dataset_directory: Path) -> dict:
    if engine.dialect.name != "sqlite":
        raise RuntimeError("The demo importer only runs against the configured SQLite database")
    database_path = Path(engine.url.database or "").resolve()
    if database_path.name.lower() != "campusiq.db":
        raise RuntimeError(
            f"Refusing to import into {database_path}; expected the local campusiq.db file"
        )
    if not dataset_directory.is_dir():
        raise FileNotFoundError(f"Dataset directory not found: {dataset_directory}")

    dataset = {
        filename: _read_csv(dataset_directory, filename)
        for filename in EXPECTED_FILES
    }
    _validate_dataset(dataset)
    report = {
        "database": str(database_path),
        "dataset": dataset_directory.name,
        "created": defaultdict(int),
        "reused": defaultdict(int),
        "failed_rows": [],
    }

    department_by_code: dict[str, Department] = {}
    for row in dataset["departments.csv"]:
        department = db.scalar(
            select(Department).where(Department.code == row["department_code"])
        )
        if department is None:
            department = Department(
                code=row["department_code"],
                name=row["department_name"],
                is_demo=True,
            )
            db.add(department)
            db.flush()
            report["created"]["departments"] += 1
        elif department.name != row["department_name"]:
            report["failed_rows"].append(
                f"department {row['department_code']}: existing name conflicts with CSV"
            )
            continue
        else:
            report["reused"]["departments"] += 1
        department_by_code[row["department_code"]] = department

    semester_by_number: dict[int, Semester] = {}
    for number in sorted(
        {int(row["semester"]) for row in dataset["students_1000.csv"]}
        | {int(row["semester"]) for row in dataset["subjects.csv"]}
    ):
        semester = db.scalar(select(Semester).where(Semester.number == number))
        if semester is None:
            semester = Semester(number=number, name=f"Semester {number}")
            db.add(semester)
            db.flush()
            report["created"]["semesters"] += 1
        else:
            report["reused"]["semesters"] += 1
        semester_by_number[number] = semester

    subject_by_code: dict[str, Subject] = {}
    for row in dataset["subjects.csv"]:
        department = department_by_code.get(row["department_code"])
        if department is None:
            report["failed_rows"].append(
                f"subject {row['subject_code']}: department unavailable"
            )
            continue
        semester_number = int(row["semester"])
        subject = db.scalar(
            select(Subject).where(Subject.code == row["subject_code"])
        )
        if subject is None:
            subject = Subject(
                code=row["subject_code"],
                name=row["subject_name"],
                credits=int(row["credits"]),
                subject_type="DEMO",
                department_id=department.id,
                semester_id=semester_by_number[semester_number].id,
                is_demo=True,
            )
            db.add(subject)
            db.flush()
            report["created"]["subjects"] += 1
        elif (
            subject.name != row["subject_name"]
            or subject.credits != int(row["credits"])
            or subject.department_id != department.id
            or subject.semester_id != semester_by_number[semester_number].id
            or not subject.is_demo
        ):
            report["failed_rows"].append(
                f"subject {row['subject_code']}: existing subject conflicts with CSV"
            )
            continue
        else:
            report["reused"]["subjects"] += 1
        subject_by_code[row["subject_code"]] = subject

    subjects_by_department_semester: dict[tuple[str, int], list[tuple[dict, Subject]]] = defaultdict(list)
    for row in dataset["subjects.csv"]:
        subject = subject_by_code.get(row["subject_code"])
        if subject is not None:
            subjects_by_department_semester[
                (row["department_code"], int(row["semester"]))
            ].append((row, subject))
    for key in subjects_by_department_semester:
        subjects_by_department_semester[key].sort(key=lambda item: item[0]["subject_code"])

    role_by_name: dict[RoleName, Role] = {}
    for role_name in (RoleName.STUDENT, RoleName.FACULTY):
        role = db.scalar(select(Role).where(Role.name == role_name))
        if role is None:
            role = Role(name=role_name)
            db.add(role)
            db.flush()
        role_by_name[role_name] = role

    student_entries: list[dict] = []
    student_subject_rows: list[tuple[StudentProfile, Subject, str]] = []
    for row in dataset["students_1000.csv"]:
        department = department_by_code.get(row["department_code"])
        semester = semester_by_number.get(int(row["semester"]))
        if department is None or semester is None:
            report["failed_rows"].append(f"student {row['usn']}: department or semester unavailable")
            continue
        email = row["college_email"].strip().lower()
        user = db.scalar(select(User).where(User.email == email))
        profile_by_usn = db.scalar(
            select(StudentProfile).where(StudentProfile.usn == row["usn"])
        )
        if user is not None:
            if (
                RoleName.STUDENT not in {role.name for role in user.roles}
                or user.name != row["full_name"]
            ):
                report["failed_rows"].append(f"student {row['usn']}: existing account conflicts")
                continue
            profile = user.student_profile
            if profile is not None and profile.usn != row["usn"]:
                report["failed_rows"].append(f"student {row['usn']}: account has another profile")
                continue
            if profile_by_usn is not None and profile_by_usn.user_id != user.id:
                report["failed_rows"].append(f"student {row['usn']}: USN belongs to another account")
                continue
            report["reused"]["student_users"] += 1
        elif profile_by_usn is not None:
            report["failed_rows"].append(f"student {row['usn']}: USN already belongs to another account")
            continue
        else:
            user = User(
                email=email,
                name=row["full_name"],
                password_hash=hash_password(secrets.token_urlsafe(48)),
                is_active=True,
                is_demo=True,
                roles=[role_by_name[RoleName.STUDENT]],
            )
            db.add(user)
            db.flush()
            profile = None
            report["created"]["student_users"] += 1

        if profile is None:
            profile = StudentProfile(
                user_id=user.id,
                usn=row["usn"],
                department_id=department.id,
                semester_id=semester.id,
                parent_name=row["parent_guardian_name"],
                parent_email=email_address(row["parent_guardian_email"]),
                is_demo=True,
            )
            db.add(profile)
            db.flush()
            report["created"]["student_profiles"] += 1
        else:
            if (
                profile.department_id not in (None, department.id)
                or profile.semester_id not in (None, semester.id)
                or profile.parent_name not in (None, row["parent_guardian_name"])
                or profile.parent_email not in (None, row["parent_guardian_email"])
            ):
                report["failed_rows"].append(f"student {row['usn']}: existing profile conflicts")
                continue
            profile.department_id = profile.department_id or department.id
            profile.semester_id = profile.semester_id or semester.id
            profile.parent_name = profile.parent_name or row["parent_guardian_name"]
            profile.parent_email = profile.parent_email or row["parent_guardian_email"]
            user.is_demo = True
            profile.is_demo = True
            report["reused"]["student_profiles"] += 1

        student_entry = {
            "row": row,
            "user": user,
            "profile": profile,
            "department_code": row["department_code"],
            "semester": int(row["semester"]),
            "section": row["section"],
        }
        student_entries.append(student_entry)
        for _, subject in subjects_by_department_semester.get(
            (row["department_code"], int(row["semester"])), []
        ):
            student_subject_rows.append((profile, subject, row["usn"]))

    faculty_entries: list[dict] = []
    faculty_by_department: dict[str, list[FacultyProfile]] = defaultdict(list)
    for row in dataset["faculty_100.csv"]:
        department = department_by_code.get(row["department_code"])
        if department is None:
            report["failed_rows"].append(
                f"faculty {row['employee_code']}: department unavailable"
            )
            continue
        email = row["email"].strip().lower()
        user = db.scalar(select(User).where(User.email == email))
        profile_by_code = db.scalar(
            select(FacultyProfile).where(
                FacultyProfile.employee_code == row["employee_code"]
            )
        )
        if user is not None:
            if (
                RoleName.FACULTY not in {role.name for role in user.roles}
                or user.name != row["full_name"]
            ):
                report["failed_rows"].append(
                    f"faculty {row['employee_code']}: existing account conflicts"
                )
                continue
            profile = user.faculty_profile
            if profile is not None and profile.employee_code != row["employee_code"]:
                report["failed_rows"].append(
                    f"faculty {row['employee_code']}: account has another profile"
                )
                continue
            if profile_by_code is not None and profile_by_code.user_id != user.id:
                report["failed_rows"].append(
                    f"faculty {row['employee_code']}: employee code belongs to another account"
                )
                continue
            report["reused"]["faculty_users"] += 1
        elif profile_by_code is not None:
            report["failed_rows"].append(
                f"faculty {row['employee_code']}: employee code already belongs to another account"
            )
            continue
        else:
            user = User(
                email=email,
                name=row["full_name"],
                password_hash=hash_password(secrets.token_urlsafe(48)),
                is_active=True,
                is_demo=True,
                roles=[role_by_name[RoleName.FACULTY]],
            )
            db.add(user)
            db.flush()
            profile = None
            report["created"]["faculty_users"] += 1

        if profile is None:
            profile = FacultyProfile(
                user_id=user.id,
                department_id=department.id,
                employee_code=row["employee_code"],
                designation=f"DEMO | {row['designation']}",
                is_demo=True,
            )
            db.add(profile)
            db.flush()
            report["created"]["faculty_profiles"] += 1
        else:
            if profile.department_id not in (None, department.id):
                report["failed_rows"].append(
                    f"faculty {row['employee_code']}: existing profile conflicts"
                )
                continue
            profile.department_id = profile.department_id or department.id
            profile.designation = profile.designation or f"DEMO | {row['designation']}"
            profile.is_demo = True
            user.is_demo = True
            report["reused"]["faculty_profiles"] += 1

        faculty_entries.append(
            {"row": row, "user": user, "profile": profile}
        )
        faculty_by_department[row["department_code"]].append(profile)

    if report["failed_rows"]:
        report["failed_rows"] = sorted(set(report["failed_rows"]))

    cohorts: dict[tuple[str, int, str], list[dict]] = defaultdict(list)
    for entry in student_entries:
        cohorts[
            (
                entry["department_code"],
                entry["semester"],
                entry["section"],
            )
        ].append(entry)
    for cohort in cohorts.values():
        cohort.sort(key=lambda entry: entry["row"]["usn"])

    for key, entries in cohorts.items():
        if not faculty_by_department.get(key[0]):
            report["failed_rows"].append(
                f"class {key}: no imported faculty is available"
            )
            continue

    existing_student_subjects: set[tuple] = set()
    profile_ids = [entry["profile"].id for entry in student_entries]
    for chunk in _chunks(profile_ids, 300):
        existing_student_subjects.update(
            db.execute(
                select(StudentSubject.student_id, StudentSubject.subject_id).where(
                    StudentSubject.student_id.in_(chunk)
                )
            ).all()
        )
    for profile, subject, _usn in student_subject_rows:
        key = (profile.id, subject.id)
        if key not in existing_student_subjects:
            db.add(
                StudentSubject(
                    student_id=profile.id,
                    subject_id=subject.id,
                    is_demo=True,
                )
            )
            existing_student_subjects.add(key)
            report["created"]["student_subjects"] += 1
        else:
            report["reused"]["student_subjects"] += 1
    db.flush()

    existing_assignments: dict[tuple, FacultySubject] = {}
    imported_subject_ids = [subject.id for subject in subject_by_code.values()]
    for chunk in _chunks(imported_subject_ids, 300):
        for assignment in db.scalars(
            select(FacultySubject).where(FacultySubject.subject_id.in_(chunk))
        ).all():
            existing_assignments[(assignment.faculty_id, assignment.subject_id)] = assignment

    cohort_class_ids = {
        key: f"DEMO-{key[0]}-{key[1]:02d}-{key[2]}"
        for key in cohorts
    }
    faculty_for_class_subject: dict[tuple[str, object], FacultyProfile] = {}
    for (department_code, semester_number, section), entries in cohorts.items():
        candidates = sorted(
            faculty_by_department.get(department_code, []),
            key=lambda profile: profile.employee_code,
        )
        if not candidates:
            continue
        class_id = cohort_class_ids[(department_code, semester_number, section)]
        semester_subjects = subjects_by_department_semester.get(
            (department_code, semester_number), []
        )
        section_index = sorted(
            cohort[2]
            for cohort in cohorts
            if cohort[0] == department_code and cohort[1] == semester_number
        ).index(section)
        for subject_index, (_row, subject) in enumerate(semester_subjects):
            selected = None
            for offset in range(len(candidates)):
                candidate = candidates[
                    (subject_index + section_index + offset) % len(candidates)
                ]
                existing = existing_assignments.get((candidate.id, subject.id))
                if existing is None or existing.class_id == class_id:
                    selected = candidate
                    if existing is None:
                        assignment = FacultySubject(
                            faculty_id=candidate.id,
                            subject_id=subject.id,
                            class_id=class_id,
                            is_demo=True,
                        )
                        db.add(assignment)
                        db.flush()
                        existing_assignments[(candidate.id, subject.id)] = assignment
                        report["created"]["faculty_subjects"] += 1
                    else:
                        report["reused"]["faculty_subjects"] += 1
                    break
            if selected is None:
                report["failed_rows"].append(
                    f"faculty assignment {class_id}/{subject.code}: no free faculty assignment"
                )
            else:
                faculty_for_class_subject[(class_id, subject.id)] = selected

    class_ids = list(cohort_class_ids.values())
    subject_ids = list(subject_by_code.values())
    first_date: date
    last_date: date
    existing_sessions: dict[tuple, AttendanceSession] = {}
    if class_ids and subject_ids:
        sessions = db.scalars(
            select(AttendanceSession).where(
                AttendanceSession.class_id.in_(class_ids),
                AttendanceSession.subject_id.in_([subject.id for subject in subject_ids]),
                AttendanceSession.is_demo.is_(True),
            )
        ).all()
        for attendance_session in sessions:
            existing_sessions[
                (
                    attendance_session.class_id,
                    attendance_session.subject_id,
                    attendance_session.session_date,
                )
            ] = attendance_session
    last_date = (
        max((key[2] for key in existing_sessions), default=date.today())
    )
    first_date = last_date - timedelta(days=ATTENDANCE_DAYS - 1)
    attendance_dates = [
        first_date + timedelta(days=offset)
        for offset in range(ATTENDANCE_DAYS)
    ]

    all_session_keys = []
    for cohort_key, entries in cohorts.items():
        class_id = cohort_class_ids[cohort_key]
        for _row, subject in subjects_by_department_semester.get(
            (cohort_key[0], cohort_key[1]), []
        ):
            if (class_id, subject.id) not in faculty_for_class_subject:
                continue
            all_session_keys.extend(
                (class_id, subject, session_date)
                for session_date in attendance_dates
            )
    for chunk in _chunks(all_session_keys):
        new_sessions = []
        for class_id, subject, session_date in chunk:
            key = (class_id, subject.id, session_date)
            if key in existing_sessions:
                report["reused"]["attendance_sessions"] += 1
            else:
                faculty = faculty_for_class_subject[(class_id, subject.id)]
                attendance_session = AttendanceSession(
                    faculty_id=faculty.id,
                    subject_id=subject.id,
                    class_id=class_id,
                    session_date=session_date,
                    status="CLOSED",
                    is_demo=True,
                )
                db.add(attendance_session)
                new_sessions.append((key, attendance_session))
        if new_sessions:
            db.flush()
            for key, attendance_session in new_sessions:
                existing_sessions[key] = attendance_session
                report["created"]["attendance_sessions"] += 1
    db.flush()

    session_ids = [attendance_session.id for attendance_session in existing_sessions.values()]
    existing_attendance: set[tuple] = set()
    for chunk in _chunks(session_ids, 300):
        existing_attendance.update(
            db.execute(
                select(AttendanceRecord.session_id, AttendanceRecord.student_id).where(
                    AttendanceRecord.session_id.in_(chunk)
                )
            ).all()
        )

    marks_by_student_subject: dict[tuple, list[bool]] = {}
    for entry in student_entries:
        row = entry["row"]
        profile = entry["profile"]
        for subject_row, subject in subjects_by_department_semester.get(
            (entry["department_code"], entry["semester"]), []
        ):
            marks_by_student_subject[(profile.id, subject.id)] = _attendance_pattern(
                row["usn"], subject_row["subject_code"]
            )

    records_batch = []
    for cohort_key, entries in cohorts.items():
        class_id = cohort_class_ids[cohort_key]
        semester_subjects = subjects_by_department_semester.get(
            (cohort_key[0], cohort_key[1]), []
        )
        for _subject_row, subject in semester_subjects:
            if (class_id, subject.id) not in faculty_for_class_subject:
                continue
            for day_index, session_date in enumerate(attendance_dates):
                attendance_session = existing_sessions[
                    (class_id, subject.id, session_date)
                ]
                for entry in entries:
                    profile = entry["profile"]
                    key = (attendance_session.id, profile.id)
                    if key in existing_attendance:
                        report["reused"]["attendance_records"] += 1
                        continue
                    present = marks_by_student_subject[(profile.id, subject.id)][day_index]
                    records_batch.append(
                        {
                            "id": uuid4(),
                            "session_id": attendance_session.id,
                            "student_id": profile.id,
                            "present": present,
                            "remarks": (
                                "DEMO_DATA | PRESENT"
                                if present
                                else "DEMO_DATA | ABSENT"
                            ),
                            "is_demo": True,
                        }
                    )
                    existing_attendance.add(key)
                    if len(records_batch) >= BATCH_SIZE:
                        db.execute(insert(AttendanceRecord), records_batch)
                        report["created"]["attendance_records"] += len(records_batch)
                        records_batch.clear()
    if records_batch:
        db.execute(insert(AttendanceRecord), records_batch)
        report["created"]["attendance_records"] += len(records_batch)
    db.flush()

    existing_academic: dict[tuple, AcademicRecord] = {}
    for chunk in _chunks(profile_ids, 300):
        for record in db.scalars(
            select(AcademicRecord).where(
                AcademicRecord.student_id.in_(chunk),
                AcademicRecord.is_demo.is_(True),
            )
        ).all():
            existing_academic[(record.student_id, record.subject_id)] = record
    existing_marks: set[tuple] = set()
    academic_ids = [record.id for record in existing_academic.values()]
    for chunk in _chunks(academic_ids, 300):
        existing_marks.update(
            db.execute(
                select(Mark.academic_record_id, Mark.component).where(
                    Mark.academic_record_id.in_(chunk)
                )
            ).all()
        )
    for entry in student_entries:
        row = entry["row"]
        profile = entry["profile"]
        for subject_row, subject in subjects_by_department_semester.get(
            (entry["department_code"], entry["semester"]), []
        ):
            key = (profile.id, subject.id)
            record = existing_academic.get(key)
            if record is None:
                record = AcademicRecord(
                    student_id=profile.id,
                    subject_id=subject.id,
                    record_type="DEMO",
                    status="PUBLISHED",
                    is_demo=True,
                )
                db.add(record)
                db.flush()
                existing_academic[key] = record
                report["created"]["academic_records"] += 1
            else:
                report["reused"]["academic_records"] += 1
            rng = random.Random(_stable_seed(f"marks:{row['usn']}:{subject_row['subject_code']}"))
            components = (
                ("DEMO_INTERNAL", rng.randint(16, 30), 30.0),
                ("DEMO_FINAL", rng.randint(35, 70), 70.0),
            )
            for component, score, maximum in components:
                mark_key = (record.id, component)
                if mark_key not in existing_marks:
                    db.add(
                        Mark(
                            academic_record_id=record.id,
                            component=component,
                            marks_obtained=score,
                            maximum_marks=maximum,
                            is_demo=True,
                        )
                    )
                    existing_marks.add(mark_key)
                    report["created"]["marks"] += 1
                else:
                    report["reused"]["marks"] += 1
    db.flush()

    global_config = db.scalar(
        select(AttendanceAlertConfig).where(
            AttendanceAlertConfig.scope_key == GLOBAL_SCOPE
        )
    )
    required_percentage = (
        float(global_config.required_percentage)
        if global_config is not None
        else 75.0
    )
    if global_config is None:
        global_config = AttendanceAlertConfig(
            scope_key=GLOBAL_SCOPE,
            required_percentage=required_percentage,
            enabled=True,
        )
        db.add(global_config)
        db.flush()
        report["created"]["attendance_alert_config"] += 1
    else:
        report["reused"]["attendance_alert_config"] += 1

    existing_alert_keys = set(
        db.scalars(
            select(AttendanceAlert.dedupe_key).where(
                AttendanceAlert.is_demo.is_(True)
            )
        ).all()
    )
    for entry in student_entries:
        profile = entry["profile"]
        counts = defaultdict(lambda: {"present": 0, "total": 0})
        for subject_row, subject in subjects_by_department_semester.get(
            (entry["department_code"], entry["semester"]), []
        ):
            subject_pattern = marks_by_student_subject[(profile.id, subject.id)]
            counts[subject.id]["present"] = sum(subject_pattern)
            counts[subject.id]["total"] = len(subject_pattern)
            counts[None]["present"] += sum(subject_pattern)
            counts[None]["total"] += len(subject_pattern)
        for subject_id, aggregate in counts.items():
            if not aggregate["total"]:
                continue
            scope_key = (
                GLOBAL_SCOPE if subject_id is None else subject_scope_key(subject_id)
            )
            subject_config = (
                db.scalar(
                    select(AttendanceAlertConfig).where(
                        AttendanceAlertConfig.scope_key == scope_key
                    )
                )
                if subject_id is not None
                else global_config
            )
            threshold = (
                float(subject_config.required_percentage)
                if subject_config is not None
                else required_percentage
            )
            percentage = aggregate["present"] / aggregate["total"] * 100
            if percentage >= threshold:
                continue
            dedupe_key = f"DEMO-IMPORT:{profile.id}:{scope_key}"
            if dedupe_key in existing_alert_keys:
                report["reused"]["attendance_alerts"] += 1
                continue
            subject = (
                db.get(Subject, subject_id) if subject_id is not None else None
            )
            db.add(
                AttendanceAlert(
                    dedupe_key=dedupe_key,
                    student_id=profile.id,
                    subject_id=subject_id,
                    attendance_percentage=round(percentage, 2),
                    required_percentage=threshold,
                    attended_count=aggregate["present"],
                    total_count=aggregate["total"],
                    recipient_name=profile.parent_name,
                    recipient_email=profile.parent_email,
                    status="SUPPRESSED",
                    last_error="DEMO dataset import; email delivery intentionally disabled",
                    is_demo=True,
                )
            )
            existing_alert_keys.add(dedupe_key)
            report["created"]["attendance_alerts"] += 1

    import_log = db.scalar(
        select(AuditLog).where(
            AuditLog.action == "DEMO_DATASET_IMPORT",
            AuditLog.resource_type == "DEMO_DATASET",
            AuditLog.resource_id == "CampusIQ_Demo_Student_Faculty_Dataset",
        )
    )
    if import_log is None:
        db.add(
            AuditLog(
                action="DEMO_DATASET_IMPORT",
                resource_type="DEMO_DATASET",
                resource_id="CampusIQ_Demo_Student_Faculty_Dataset",
                created_at=datetime.now(timezone.utc),
                details=json.dumps(
                    {
                        "record_type": DEMO_RECORD_TYPE,
                        "email_domain": "example.com",
                        "email_delivery": "disabled",
                    },
                    sort_keys=True,
                ),
            )
        )

    return report


def _serialize_report(report: dict, db: Session) -> dict:
    counts = {
        "demo_users": _count_demo(db, User),
        "demo_student_profiles": _count_demo(db, StudentProfile),
        "demo_faculty_profiles": _count_demo(db, FacultyProfile),
        "demo_departments": _count_demo(db, Department),
        "demo_subjects": _count_demo(db, Subject),
        "demo_student_subject_enrollments": _count_demo(db, StudentSubject),
        "demo_faculty_subject_assignments": _count_demo(db, FacultySubject),
        "demo_academic_records": _count_demo(db, AcademicRecord),
        "demo_marks": _count_demo(db, Mark),
        "demo_attendance_sessions": _count_demo(db, AttendanceSession),
        "demo_attendance_records": _count_demo(db, AttendanceRecord),
        "demo_attendance_alerts": _count_demo(db, AttendanceAlert),
    }
    return {
        "database": report["database"],
        "dataset": report["dataset"],
        "created": dict(report["created"]),
        "reused": dict(report["reused"]),
        "failed_row_count": len(report["failed_rows"]),
        "failed_rows": report["failed_rows"][:25],
        "final_demo_counts": counts,
        "email_delivery": "disabled; no email was sent",
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Idempotently import the synthetic CampusIQ demo CSV dataset."
    )
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    db: Session = SessionLocal()
    try:
        report = import_dataset(db, args.dataset.resolve())
        if args.dry_run:
            db.rollback()
            report["created"] = {}
            report["reused"] = {}
            report["failed_rows"].append("Dry run: database transaction rolled back")
            print(json.dumps(report, indent=2, default=str))
            return 0
        db.commit()
        result = _serialize_report(report, db)
        print(json.dumps(result, indent=2, default=str))
        return 2 if report["failed_rows"] else 0
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def email_address(value: str) -> str:
    return value.strip().lower()


if __name__ == "__main__":
    raise SystemExit(main())
