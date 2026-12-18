import html
import logging
import smtplib
from datetime import datetime, timezone
from email_validator import EmailNotValidError, validate_email
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.database.models import (
    AttendanceSession,
    FacultyAttendanceEmail,
    RoleName,
    StudentProfile,
    StudentSubject,
    Subject,
    User,
)
from app.services.attendance_alert_service import _send_email, attendance_summary

logger = logging.getLogger(__name__)


def send_attendance_email(
    db: Session,
    sender: User,
    student_id,
    subject_id,
    class_id: str,
    recipient_email: str,
) -> FacultyAttendanceEmail:
    roles = {role.name for role in sender.roles}
    subject = db.get(Subject, subject_id)
    if subject is None:
        raise ValueError("Subject not found")
    student = db.scalar(
        select(StudentProfile)
        .options(
            joinedload(StudentProfile.user),
            joinedload(StudentProfile.department),
            joinedload(StudentProfile.semester),
        )
        .where(StudentProfile.id == student_id)
    )
    if student is None:
        raise ValueError("Student not found")

    if RoleName.FACULTY in roles:
        if sender.faculty_profile is None or not any(
            item.class_id == class_id and item.subject_id == subject_id
            for item in sender.faculty_profile.subjects
        ):
            raise PermissionError("You are not assigned to this subject and class")
    elif RoleName.ADMIN not in roles:
        raise PermissionError("Only faculty or administrators may send attendance email")

    enrolled = db.scalar(
        select(StudentSubject.id).where(
            StudentSubject.student_id == student_id,
            StudentSubject.subject_id == subject_id,
        )
    )
    if enrolled is None:
        raise PermissionError("Student is not enrolled in this subject")

    sessions = db.scalars(
        select(AttendanceSession.id).where(
            AttendanceSession.class_id == class_id,
            AttendanceSession.subject_id == subject_id,
        )
    ).all()
    if not sessions:
        raise ValueError("No attendance sessions exist for this class and subject")
    summary = attendance_summary(db, student, sessions)
    subject_summary = next(
        (
            item
            for item in summary["subjects"]
            if item["subject_id"] == subject_id
        ),
        None,
    )
    if subject_summary is None:
        raise ValueError("No attendance records exist for this student in this subject")

    student_name = student.user.name
    subject_name = subject.name
    percentage = subject_summary["attendance_percentage"]
    required = subject_summary["required_percentage"]
    current_date = datetime.now(timezone.utc).date().isoformat()
    department_name = student.department.name if student.department else "Not specified"
    semester_name = student.semester.name if student.semester else "Not specified"
    subject_line = f"CampusIQ attendance update: {subject_name}"
    text = (
        f"Dear Parent/Guardian,\n\n"
        f"This is an attendance update for {student_name} (USN: {student.usn}).\n"
        f"Department: {department_name}\nSemester: {semester_name}\n"
        f"Class: {class_id}\nSubject: {subject_name}\n"
        f"Attendance: {percentage:.2f}%\nRequired attendance: {required:.2f}%\n"
        f"Date: {current_date}\n\n"
        "Please contact the institution if you have questions.\nCampusIQ"
    )
    values = {
        "student": html.escape(student_name),
        "usn": html.escape(student.usn),
        "department": html.escape(department_name),
        "semester": html.escape(semester_name),
        "class_id": html.escape(class_id),
        "subject": html.escape(subject_name),
        "percentage": f"{percentage:.2f}%",
        "required": f"{required:.2f}%",
        "date": current_date,
    }
    html_body = (
        "<div style=\"font-family:Arial,sans-serif;background:#f4f6fb;padding:32px;color:#1f2937\">"
        "<div style=\"max-width:620px;margin:auto;background:#fff;border-radius:12px;padding:32px\">"
        "<h1 style=\"color:#57308f;margin-top:0\">CampusIQ</h1>"
        "<p>Dear Parent/Guardian,</p><p>Attendance update for <strong>{student}</strong> "
        "(USN: {usn}).</p><table style=\"border-collapse:collapse;width:100%\">"
        "<tr><td style=\"padding:8px;border-bottom:1px solid #eee\">Department</td><td>{department}</td></tr>"
        "<tr><td style=\"padding:8px;border-bottom:1px solid #eee\">Semester</td><td>{semester}</td></tr>"
        "<tr><td style=\"padding:8px;border-bottom:1px solid #eee\">Class</td><td>{class_id}</td></tr>"
        "<tr><td style=\"padding:8px;border-bottom:1px solid #eee\">Subject</td><td>{subject}</td></tr>"
        "<tr><td style=\"padding:8px;border-bottom:1px solid #eee\">Attendance</td><td>{percentage}</td></tr>"
        "<tr><td style=\"padding:8px;border-bottom:1px solid #eee\">Required</td><td>{required}</td></tr>"
        "<tr><td style=\"padding:8px\">Date</td><td>{date}</td></tr></table>"
        "<p>Please contact the institution if you have questions.</p><p>CampusIQ</p></div></div>"
    ).format(**values)

    record = FacultyAttendanceEmail(
        sender_user_id=sender.id,
        student_id=student.id,
        subject_id=subject.id,
        class_id=class_id,
        recipient_email=recipient_email,
        subject_line=subject_line,
        body_text=text,
        body_html=html_body,
        status="PENDING",
        is_demo=bool(sender.is_demo or student.is_demo),
    )
    db.add(record)
    db.flush()

    settings = get_settings()
    test_inbox = (
        settings.faculty_attendance_email_test_recipient.strip()
        or settings.attendance_alert_test_recipient.strip()
    )
    reserved_demo_domain = recipient_email.lower().endswith("@example.com")
    if reserved_demo_domain:
        target = test_inbox or None
        suppression_reason = "Demo-domain recipients require a configured test inbox"
    elif (
        settings.faculty_attendance_email_live_delivery
        and settings.faculty_attendance_email_policy_confirmed
    ):
        target = recipient_email
        suppression_reason = "Live delivery is not enabled"
    else:
        target = test_inbox or None
        suppression_reason = "Live delivery is disabled and no test inbox is configured"

    if target:
        try:
            target = validate_email(
                target, check_deliverability=False
            ).normalized
        except EmailNotValidError:
            target = None
            suppression_reason = "Configured test inbox is invalid"

    if not target:
        record.status = "SUPPRESSED"
        record.last_error = suppression_reason
        db.commit()
        db.refresh(record)
        return record

    if not settings.smtp_host or not settings.smtp_from_email:
        record.status = "SUPPRESSED"
        record.last_error = "SMTP provider is not configured"
        db.commit()
        db.refresh(record)
        return record

    record.delivery_recipient = target
    record.status = "SENDING"
    record.attempted_at = datetime.now(timezone.utc)
    db.commit()
    try:
        _send_email(target, subject_line, text, html_body)
    except (smtplib.SMTPException, OSError, TimeoutError) as exc:
        record.status = "FAILED"
        record.last_error = str(exc)[:1000]
        logger.warning("Faculty attendance email %s delivery failed: %s", record.id, exc)
    else:
        record.status = "SENT"
        record.sent_at = datetime.now(timezone.utc)
        record.last_error = None
    db.commit()
    db.refresh(record)
    return record
