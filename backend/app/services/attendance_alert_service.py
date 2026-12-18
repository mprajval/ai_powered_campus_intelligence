import html
import logging
import smtplib
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email_validator import EmailNotValidError, validate_email
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.database.models import (
    AttendanceAlert,
    AttendanceAlertConfig,
    AttendanceRecord,
    AttendanceSession,
    StudentProfile,
    Subject,
)
from app.database.session import SessionLocal

logger = logging.getLogger(__name__)
DEFAULT_REQUIRED_PERCENTAGE = 75.0
GLOBAL_SCOPE = "GLOBAL"


def subject_scope_key(subject_id) -> str:
    return f"SUBJECT:{subject_id}"


def _get_config(db: Session, scope_key: str) -> AttendanceAlertConfig | None:
    return db.scalar(
        select(AttendanceAlertConfig).where(AttendanceAlertConfig.scope_key == scope_key)
    )


def attendance_summary(
    db: Session,
    student: StudentProfile,
    session_ids: list | None = None,
) -> dict:
    statement = (
        select(
            AttendanceRecord.present,
            AttendanceSession.subject_id,
            Subject.code,
            Subject.name,
        )
        .join(AttendanceSession, AttendanceSession.id == AttendanceRecord.session_id)
        .join(Subject, Subject.id == AttendanceSession.subject_id)
        .where(AttendanceRecord.student_id == student.id)
    )
    if session_ids is not None:
        statement = statement.where(AttendanceSession.id.in_(session_ids))
    rows = db.execute(statement).all()
    grouped: dict = defaultdict(lambda: {"present": 0, "total": 0, "code": "", "name": ""})
    for present, subject_id, code, name in rows:
        group = grouped[subject_id]
        group["present"] += int(present)
        group["total"] += 1
        group["code"] = code
        group["name"] = name

    total = sum(group["total"] for group in grouped.values())
    attended = sum(group["present"] for group in grouped.values())
    global_config = _get_config(db, GLOBAL_SCOPE)
    required = float(global_config.required_percentage) if global_config else DEFAULT_REQUIRED_PERCENTAGE
    subjects = []
    for subject_id, group in grouped.items():
        config = _get_config(db, subject_scope_key(subject_id))
        subject_required = (
            float(config.required_percentage)
            if config
            else required
        )
        raw_percentage = group["present"] / group["total"] * 100
        percentage = round(raw_percentage, 2)
        subjects.append(
            {
                "subject_id": subject_id,
                "subject_code": group["code"],
                "subject_name": group["name"],
                "attended_count": group["present"],
                "total_count": group["total"],
                "attendance_percentage": percentage,
                "required_percentage": subject_required,
                "below_threshold": raw_percentage < subject_required,
            }
        )
    raw_percentage = attended / total * 100 if total else 0.0
    percentage = round(raw_percentage, 2)
    return {
        "attended_count": attended,
        "total_count": total,
        "attendance_percentage": percentage,
        "required_percentage": required,
        "below_threshold": bool(total and raw_percentage < required),
        "subjects": sorted(subjects, key=lambda item: item["subject_code"]),
    }


def evaluate_attendance_alerts(db: Session, student_ids: set | None = None) -> int:
    statement = (
        select(
            AttendanceRecord,
            AttendanceSession.subject_id,
            AttendanceSession.session_date,
            Subject.name,
        )
        .join(AttendanceSession, AttendanceSession.id == AttendanceRecord.session_id)
        .join(Subject, Subject.id == AttendanceSession.subject_id)
        .order_by(AttendanceSession.session_date, AttendanceRecord.id)
    )
    if student_ids is not None:
        if not student_ids:
            return 0
        statement = statement.where(AttendanceRecord.student_id.in_(student_ids))
    rows = db.execute(statement).all()
    records_by_student: dict = defaultdict(list)
    for record, subject_id, session_date, subject_name in rows:
        records_by_student[record.student_id].append(
            (record, subject_id, session_date, subject_name)
        )
    if not records_by_student:
        return 0

    profiles = {
        profile.id: profile
        for profile in db.scalars(
            select(StudentProfile)
            .options(joinedload(StudentProfile.user))
            .where(StudentProfile.id.in_(records_by_student))
        ).all()
    }
    active_alerts = db.scalars(
        select(AttendanceAlert).where(
            AttendanceAlert.student_id.in_(records_by_student),
            AttendanceAlert.cleared_at.is_(None),
        )
    ).all()
    active_by_scope = {
        (alert.student_id, alert.subject_id): alert for alert in active_alerts
    }
    episode_counts: dict = defaultdict(int)
    counts = db.execute(
        select(
            AttendanceAlert.student_id,
            AttendanceAlert.subject_id,
            func.count(AttendanceAlert.id),
        )
        .where(AttendanceAlert.student_id.in_(records_by_student))
        .group_by(AttendanceAlert.student_id, AttendanceAlert.subject_id)
    ).all()
    for student_id, subject_id, count in counts:
        episode_counts[(student_id, subject_id)] = count
    global_config = _get_config(db, GLOBAL_SCOPE)
    global_required = (
        float(global_config.required_percentage)
        if global_config
        else DEFAULT_REQUIRED_PERCENTAGE
    )
    global_enabled = global_config.enabled if global_config else True
    aggregates: dict = defaultdict(lambda: {"present": 0, "total": 0, "latest": None, "name": ""})

    for student_id, records in records_by_student.items():
        for record, subject_id, session_date, subject_name in records:
            aggregate = aggregates[(student_id, subject_id)]
            aggregate["present"] += int(record.present)
            aggregate["total"] += 1
            aggregate["latest"] = (record.id, session_date)
            aggregate["name"] = subject_name
            overall = aggregates[(student_id, None)]
            overall["present"] += int(record.present)
            overall["total"] += 1
            overall["latest"] = (record.id, session_date)

    created = 0
    for (student_id, subject_id), aggregate in aggregates.items():
        scope_key = subject_scope_key(subject_id) if subject_id is not None else GLOBAL_SCOPE
        config = _get_config(db, scope_key) if subject_id is not None else global_config
        required = float(config.required_percentage) if config else global_required
        enabled = global_enabled and (config.enabled if config else True)
        raw_percentage = aggregate["present"] / aggregate["total"] * 100
        percentage = round(raw_percentage, 2)
        active = active_by_scope.get((student_id, subject_id))
        if not enabled or raw_percentage >= required:
            if active is not None:
                active.cleared_at = datetime.now(timezone.utc)
            continue
        if active is not None:
            profile = profiles.get(student_id)
            if (
                active.status in {"PENDING", "SUPPRESSED", "FAILED"}
                and profile is not None
                and (
                    active.recipient_name != profile.parent_name
                    or active.recipient_email != profile.parent_email
                )
            ):
                active.recipient_name = profile.parent_name
                active.recipient_email = profile.parent_email
                active.status = "PENDING"
                active.last_error = None
                active.next_retry_at = None
            continue

        profile = profiles.get(student_id)
        if profile is None:
            continue
        latest_record_id, _ = aggregate["latest"]
        episode_counts[(student_id, subject_id)] += 1
        alert = AttendanceAlert(
            dedupe_key=(
                f"{student_id}:{scope_key}:{latest_record_id}:"
                f"{episode_counts[(student_id, subject_id)]}"
            ),
            student_id=student_id,
            subject_id=subject_id,
            attendance_percentage=percentage,
            required_percentage=required,
            attended_count=aggregate["present"],
            total_count=aggregate["total"],
            recipient_name=profile.parent_name,
            recipient_email=profile.parent_email,
            status="PENDING",
        )
        try:
            with db.begin_nested():
                db.add(alert)
                db.flush()
            created += 1
            active_by_scope[(student_id, subject_id)] = alert
        except IntegrityError:
            logger.info("Skipped duplicate attendance alert %s", alert.dedupe_key)

    db.commit()
    return created


def _render_email(alert: AttendanceAlert, student_name: str, usn: str, subject_name: str) -> tuple[str, str, str]:
    displayed_subject = subject_name or "Overall attendance"
    subject = f"CampusIQ attendance alert: {displayed_subject}"
    date_text = datetime.now(timezone.utc).date().isoformat()
    values = {
        "parent": html.escape(alert.recipient_name or "Parent/Guardian"),
        "student": html.escape(student_name),
        "usn": html.escape(usn),
        "subject": html.escape(displayed_subject),
        "percentage": f"{float(alert.attendance_percentage):.2f}%",
        "required": f"{float(alert.required_percentage):.2f}%",
        "date": date_text,
    }
    text = (
        f"Dear {values['parent']},\n\n"
        f"CampusIQ attendance notice for {values['student']} (USN: {values['usn']}).\n"
        f"Subject: {values['subject']}\nAttendance: {values['percentage']}\n"
        f"Required attendance: {values['required']}\nDate: {values['date']}\n\n"
        "Please contact the institution if you have questions.\nCampusIQ"
    )
    body = (
        "<div style=\"font-family:Arial,sans-serif;background:#f4f6fb;padding:32px;color:#1f2937\">"
        "<div style=\"max-width:600px;margin:auto;background:#fff;border-radius:12px;padding:32px\">"
        "<h1 style=\"color:#57308f;margin-top:0\">CampusIQ</h1>"
        "<p>Dear {parent},</p><p>This is an attendance notice for <strong>{student}</strong> "
        "(USN: {usn}).</p><table style=\"border-collapse:collapse;width:100%\">"
        "<tr><td style=\"padding:8px;border-bottom:1px solid #eee\">Subject</td><td>{subject}</td></tr>"
        "<tr><td style=\"padding:8px;border-bottom:1px solid #eee\">Attendance</td><td>{percentage}</td></tr>"
        "<tr><td style=\"padding:8px;border-bottom:1px solid #eee\">Required percentage</td><td>{required}</td></tr>"
        "<tr><td style=\"padding:8px\">Date</td><td>{date}</td></tr></table>"
        "<p>Please contact the institution if you have questions.</p><p>CampusIQ</p></div></div>"
    ).format(**values)
    return subject, text, body


def _send_email(recipient: str, subject: str, text: str, html_body: str) -> None:
    settings = get_settings()
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.smtp_from_email
    message["To"] = recipient
    message.set_content(text)
    message.add_alternative(html_body, subtype="html")

    with smtplib.SMTP(
        settings.smtp_host,
        settings.smtp_port,
        timeout=settings.smtp_timeout_seconds,
    ) as server:
        if settings.smtp_use_tls:
            server.starttls()
        if settings.smtp_username:
            server.login(settings.smtp_username, settings.smtp_password)
        refused = server.send_message(message)
        if refused:
            raise smtplib.SMTPRecipientsRefused(refused)


def _delivery_target(alert: AttendanceAlert) -> tuple[str | None, str | None]:
    settings = get_settings()
    parent_email = alert.recipient_email
    reserved_demo_domain = bool(
        parent_email and parent_email.lower().endswith("@example.com")
    )
    if reserved_demo_domain:
        recipient = settings.attendance_alert_test_recipient.strip() or None
        if not recipient:
            return None, "Reserved demo-domain recipients require a configured test inbox"
    elif (
        settings.attendance_alert_live_delivery
        and settings.attendance_alert_policy_confirmed
    ):
        recipient = parent_email
    else:
        recipient = settings.attendance_alert_test_recipient.strip() or None
    if not recipient:
        if settings.attendance_alert_live_delivery and not settings.attendance_alert_policy_confirmed:
            return None, "Institutional policy confirmation is required for live delivery"
        if settings.attendance_alert_live_delivery:
            return None, "No parent/guardian email is registered"
        return None, "Live delivery is disabled and no test recipient is configured"
    try:
        return validate_email(recipient, check_deliverability=False).normalized, None
    except EmailNotValidError:
        return None, "Configured email recipient is invalid"


def deliver_due_alerts(db: Session) -> int:
    now = datetime.now(timezone.utc)
    settings = get_settings()
    stale_before = now - timedelta(
        seconds=max(900, settings.smtp_timeout_seconds * 2)
    )
    interrupted = db.execute(
        update(AttendanceAlert)
        .where(
            AttendanceAlert.status == "SENDING",
            AttendanceAlert.last_attempt_at <= stale_before,
            AttendanceAlert.attempt_count >= settings.attendance_alert_max_attempts,
        )
        .values(
            status="FAILED",
            next_retry_at=None,
            last_error="Delivery interrupted after the retry limit was reached",
        )
        .execution_options(synchronize_session=False)
    )
    if interrupted.rowcount:
        db.commit()
    alerts = db.scalars(
        select(AttendanceAlert)
        .options(
            joinedload(AttendanceAlert.student).joinedload(StudentProfile.user),
            joinedload(AttendanceAlert.subject),
        )
        .where(
            (AttendanceAlert.status == "PENDING")
            | (AttendanceAlert.status == "SUPPRESSED")
            | (
                (AttendanceAlert.status == "FAILED")
                & (AttendanceAlert.next_retry_at <= now)
            )
            | (
                (AttendanceAlert.status == "SENDING")
                & (AttendanceAlert.last_attempt_at <= stale_before)
                & (
                    AttendanceAlert.attempt_count
                    < settings.attendance_alert_max_attempts
                )
            )
        )
        .order_by(AttendanceAlert.created_at)
    ).all()
    attempted = 0
    provider_ready = bool(settings.smtp_host and settings.smtp_from_email)
    for alert in alerts:
        target, target_error = _delivery_target(alert)
        if target is None:
            alert.status = "SUPPRESSED"
            alert.last_error = target_error
            alert.next_retry_at = None
            db.commit()
            continue
        if not provider_ready:
            alert.status = "SUPPRESSED"
            alert.last_error = "SMTP provider is not configured"
            alert.next_retry_at = None
            db.commit()
            continue
        subject_name = alert.subject.name if alert.subject else "Overall attendance"
        subject, text, body = _render_email(
            alert,
            alert.student.user.name,
            alert.student.usn,
            subject_name,
        )
        alert_id = alert.id
        attempt_number = alert.attempt_count + 1
        claim = db.execute(
            update(AttendanceAlert)
            .where(
                AttendanceAlert.id == alert_id,
                (
                    AttendanceAlert.status.in_(("PENDING", "SUPPRESSED"))
                    | (
                        (AttendanceAlert.status == "FAILED")
                        & (AttendanceAlert.next_retry_at <= now)
                    )
                    | (
                        (AttendanceAlert.status == "SENDING")
                        & (AttendanceAlert.last_attempt_at <= stale_before)
                        & (
                            AttendanceAlert.attempt_count
                            < settings.attendance_alert_max_attempts
                        )
                    )
                ),
            )
            .values(
                status="SENDING",
                attempt_count=AttendanceAlert.attempt_count + 1,
                last_attempt_at=now,
                delivery_recipient=target,
            )
            .execution_options(synchronize_session=False)
        )
        db.commit()
        if claim.rowcount != 1:
            continue
        attempted += 1
        try:
            _send_email(target, subject, text, body)
        except (smtplib.SMTPException, OSError, TimeoutError) as exc:
            alert = db.get(AttendanceAlert, alert_id)
            if alert is None:
                continue
            alert.status = "FAILED"
            alert.last_error = str(exc)[:1000]
            if attempt_number < settings.attendance_alert_max_attempts:
                retry_minutes = min(5 * (2 ** (attempt_number - 1)), 1440)
                alert.next_retry_at = now + timedelta(minutes=retry_minutes)
            else:
                alert.next_retry_at = None
            logger.warning("Attendance alert %s delivery failed: %s", alert.id, exc)
            db.commit()
        else:
            alert = db.get(AttendanceAlert, alert_id)
            if alert is None:
                continue
            alert.status = "SENT"
            alert.sent_at = now
            alert.last_error = None
            alert.next_retry_at = None
            db.commit()
    return attempted


def check_attendance_alerts(student_ids: set | None = None) -> dict:
    db = SessionLocal()
    try:
        created = evaluate_attendance_alerts(db, student_ids)
        attempted = deliver_due_alerts(db)
        return {
            "checked_at": datetime.now(timezone.utc),
            "students_checked": len(student_ids) if student_ids is not None else None,
            "alerts_created": created,
            "messages_attempted": attempted,
        }
    finally:
        db.close()
