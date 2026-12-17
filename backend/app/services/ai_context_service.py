from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.models import (
    AcademicRecord,
    Announcement,
    AttendanceRecord,
    AttendanceSession,
    Document,
    DocumentPermission,
    Mark,
    RoleName,
    StudentProfile,
    StudentSubject,
    Subject,
    User,
)


def _student_context(db: Session, user: User) -> str:
    profile = user.student_profile
    if profile is None:
        return "No verified student profile is available."

    records = db.scalars(
        select(AttendanceRecord).where(AttendanceRecord.student_id == profile.id)
    ).all()
    present = sum(1 for record in records if record.present)
    absent = len(records) - present
    percentage = round(present / len(records) * 100, 1) if records else None

    attendance_lines = []
    for record in records:
        session = db.get(AttendanceSession, record.session_id)
        if session is None:
            continue
        subject = db.get(Subject, session.subject_id)
        attendance_lines.append(
            f"- {subject.name if subject else 'Unknown subject'}: "
            f"{'Present' if record.present else 'Absent'} "
            f"on {session.session_date.isoformat()}."
        )

    enrolled = db.scalars(
        select(StudentSubject).where(StudentSubject.student_id == profile.id)
    ).all()
    subject_lines = []
    for enrollment in enrolled:
        subject = db.get(Subject, enrollment.subject_id)
        if subject:
            subject_lines.append(f"- {subject.name} ({subject.code}), {subject.credits} credits")

    academic_records = db.scalars(
        select(AcademicRecord).where(AcademicRecord.student_id == profile.id)
    ).all()
    mark_lines = []
    for record in academic_records:
        subject = db.get(Subject, record.subject_id)
        marks = db.scalars(select(Mark).where(Mark.academic_record_id == record.id)).all()
        for mark in marks:
            mark_lines.append(
                f"- {subject.name if subject else 'Unknown subject'} "
                f"{mark.component}: {mark.marks_obtained}/{mark.maximum_marks}"
            )

    announcements = db.scalars(
        select(Announcement).where(
            Announcement.published.is_(True),
            Announcement.audience.in_(["ALL", "STUDENT"]),
        ).order_by(Announcement.created_at.desc()).limit(5)
    ).all()
    announcement_lines = [
        f"- {item.title}: {item.body}" for item in announcements
    ]

    role_names = {role.name for role in user.roles}
    permitted_documents = db.scalars(
        select(Document).join(Document.permissions).where(
            DocumentPermission.role_name.in_(role_names),
            DocumentPermission.can_read.is_(True),
        )
    ).unique().all()
    document_lines = [f"- {item.title} ({item.file_name})" for item in permitted_documents]

    attendance_summary = (
        f"{percentage}% overall from {present} present and {absent} absent records"
        if percentage is not None
        else "No attendance records are currently available"
    )
    return (
        "Verified CampusIQ data for the authenticated student:\n"
        f"Attendance summary: {attendance_summary}\n"
        "Enrolled subjects:\n"
        + ("\n".join(subject_lines) if subject_lines else "- No enrolled subjects recorded")
        + "\nAttendance details:\n"
        + ("\n".join(attendance_lines) if attendance_lines else "- No attendance details recorded")
        + "\nMarks:\n"
        + ("\n".join(mark_lines) if mark_lines else "- No marks recorded")
        + "\nAnnouncements:\n"
        + ("\n".join(announcement_lines) if announcement_lines else "- No announcements available")
        + "\nPermitted documents:\n"
        + ("\n".join(document_lines) if document_lines else "- No permitted documents available")
    )


def _faculty_context(db: Session, user: User) -> str:
    profile = user.faculty_profile
    if profile is None:
        return "No verified faculty profile is available."
    assigned = profile.subjects
    lines = [
        f"- {item.subject.name if item.subject else 'Unknown subject'} "
        f"(class: {item.class_id or 'Not specified'})"
        for item in assigned
    ]
    return (
        "Verified CampusIQ data for the authenticated faculty user:\n"
        "Assigned subjects/classes:\n"
        + ("\n".join(lines) if lines else "- No assignments recorded")
    )


def _admin_context(db: Session, user: User) -> str:
    return (
        "Verified CampusIQ context for the authenticated administrator:\n"
        "- Institutional and role-protected administrative tools are available.\n"
        "- Do not disclose private records unless the user asks within their authorized scope."
    )


def build_personal_context(db: Session, user: User) -> str:
    role_names = {role.name for role in user.roles}
    if RoleName.STUDENT in role_names:
        return _student_context(db, user)
    if RoleName.FACULTY in role_names:
        return _faculty_context(db, user)
    if RoleName.ADMIN in role_names:
        return _admin_context(db, user)
    return "No verified role-specific CampusIQ data is available."
