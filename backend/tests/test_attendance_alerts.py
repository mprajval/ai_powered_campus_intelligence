from datetime import date, datetime, timedelta, timezone
import smtplib
from types import SimpleNamespace

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.security import create_access_token
from app.database.models import (
    AttendanceAlert,
    AttendanceAlertConfig,
    AttendanceRecord,
    AttendanceSession,
    Department,
    FacultySubject,
    FacultyProfile,
    Role,
    RoleName,
    Semester,
    Subject,
    StudentSubject,
    User,
)
from app.services import attendance_alert_service as alert_service
from app.services import faculty_attendance_service
from app.services.auth_service import ensure_roles, register_user


def headers(user):
    token = create_access_token(str(user.id), user.primary_role().value)
    return {"Authorization": f"Bearer {token}"}


def create_attendance(db, marks_by_subject, parent_email=None):
    ensure_roles(db)
    student = register_user(
        db, "Attendance Student", "attend.student@campusiq.test",
        "StrongPassword123!", RoleName.STUDENT,
    )
    faculty = register_user(
        db, "Attendance Faculty", "attend.faculty@campusiq.test",
        "StrongPassword123!", RoleName.FACULTY,
    )
    department = Department(code="CSE", name="Computer Science")
    semester = Semester(number=1, name="Semester 1")
    db.add_all([department, semester])
    db.flush()
    subjects = []
    for index in range(len(marks_by_subject)):
        subject = Subject(
            code=f"CSE{index + 101}",
            name=f"Subject {index + 1}",
            credits=3,
            subject_type="Theory",
            department_id=department.id,
            semester_id=semester.id,
        )
        db.add(subject)
        subjects.append(subject)
    db.flush()
    profile = student.student_profile
    profile.department_id = department.id
    profile.semester_id = semester.id
    profile.parent_name = "Guardian"
    profile.parent_email = parent_email
    for subject in subjects:
        db.add(
            StudentSubject(
                student_id=profile.id,
                subject_id=subject.id,
            )
        )
        db.add(
            FacultySubject(
                faculty_id=faculty.faculty_profile.id,
                subject_id=subject.id,
                class_id="CSE-1A",
            )
        )
    for subject_index, marks in enumerate(marks_by_subject):
        for day_index, present in enumerate(marks):
            session = AttendanceSession(
                faculty_id=faculty.faculty_profile.id,
                subject_id=subjects[subject_index].id,
                class_id="CSE-1A",
                session_date=date(2026, 12, day_index + 1),
            )
            db.add(session)
            db.flush()
            db.add(
                AttendanceRecord(
                    session_id=session.id,
                    student_id=profile.id,
                    present=present,
                )
            )
    db.commit()
    return student, faculty, profile, subjects


def create_admin(db):
    ensure_roles(db)
    role = db.scalar(select(Role).where(Role.name == RoleName.ADMIN))
    admin = User(
        name="Admin",
        email="alerts.admin@campusiq.test",
        password_hash="unused",
        is_active=True,
        roles=[role],
    )
    db.add(admin)
    db.commit()
    return admin


def email_settings(**overrides):
    settings = {
        "attendance_alert_live_delivery": False,
        "attendance_alert_policy_confirmed": False,
        "attendance_alert_test_recipient": "test-inbox@campusiq.org",
        "smtp_host": "smtp.campusiq.test",
        "smtp_port": 587,
        "smtp_username": "",
        "smtp_password": "",
        "smtp_from_email": "alerts@campusiq.org",
        "smtp_use_tls": True,
        "smtp_timeout_seconds": 5,
        "attendance_alert_max_attempts": 3,
        "faculty_attendance_email_live_delivery": False,
        "faculty_attendance_email_policy_confirmed": False,
        "faculty_attendance_email_test_recipient": "test-inbox@campusiq.org",
    }
    settings.update(overrides)
    return SimpleNamespace(**settings)


def test_backend_summary_uses_records_and_reports_subject_thresholds(client, db):
    student, _, _, _ = create_attendance(db, [[True, True, True, False], [True, False], [True]])

    response = client.get("/api/v1/attendance/me/summary", headers=headers(student))

    assert response.status_code == 200
    summary = response.json()
    assert summary["attended_count"] == 5
    assert summary["total_count"] == 7
    assert summary["attendance_percentage"] == 71.43
    assert summary["below_threshold"] is True
    subjects = {item["subject_code"]: item for item in summary["subjects"]}
    assert subjects["CSE101"]["attendance_percentage"] == 75
    assert subjects["CSE101"]["below_threshold"] is False
    assert subjects["CSE102"]["attendance_percentage"] == 50
    assert subjects["CSE102"]["below_threshold"] is True
    assert subjects["CSE103"]["attendance_percentage"] == 100
    assert subjects["CSE103"]["below_threshold"] is False


def test_admin_configures_threshold_and_student_contact_validation(client, db):
    student, _, _, _ = create_attendance(db, [[True, False]])
    admin = create_admin(db)
    config = client.put(
        "/api/v1/admin/attendance-alerts/config",
        headers=headers(admin),
        json={"required_percentage": 60, "enabled": True},
    )
    assert config.status_code == 200
    assert config.json()["required_percentage"] == 60
    config_list = client.get(
        "/api/v1/admin/attendance-alerts/config",
        headers=headers(admin),
    )
    assert config_list.status_code == 200
    assert config_list.json()[0]["required_percentage"] == 60

    invalid = client.put(
        "/api/v1/students/me/parent-contact",
        headers=headers(student),
        json={"parent_name": "Guardian", "parent_email": "not-an-email"},
    )
    assert invalid.status_code == 422
    valid = client.put(
        "/api/v1/students/me/parent-contact",
        headers=headers(student),
        json={"parent_name": "Guardian", "parent_email": "parent@campusiq.org"},
    )
    assert valid.status_code == 200
    assert valid.json()["parent_email"] == "parent@campusiq.org"


def test_parent_contact_and_alert_history_are_role_scoped(client, db):
    first, _, _, _ = create_attendance(db, [[False]], "guardian@campusiq.org")
    second = register_user(
        db, "Second Student", "second.student@campusiq.test",
        "StrongPassword123!", RoleName.STUDENT,
    )
    admin = create_admin(db)
    alert_service.evaluate_attendance_alerts(db)

    own = client.get("/api/v1/students/me/parent-contact", headers=headers(first))
    hidden = client.get(
        f"/api/v1/admin/students/{first.id}/parent-contact", headers=headers(second)
    )
    admin_view = client.get(
        f"/api/v1/admin/students/{first.id}/parent-contact", headers=headers(admin)
    )
    admin_history = client.get("/api/v1/admin/attendance-alerts", headers=headers(admin))
    own_alerts = client.get("/api/v1/attendance/alerts/me", headers=headers(first))
    second_alerts = client.get("/api/v1/attendance/alerts/me", headers=headers(second))
    student_admin_history = client.get(
        "/api/v1/admin/attendance-alerts", headers=headers(first)
    )

    assert own.status_code == 200
    assert own.json()["parent_email"] == "guardian@campusiq.org"
    assert hidden.status_code == 403
    assert admin_view.status_code == 200
    assert admin_history.status_code == 200
    assert len(admin_history.json()) == 2
    assert admin_history.json()[0]["recipient_email"] == "guardian@campusiq.org"
    assert own_alerts.status_code == 200
    assert all("recipient_email" not in alert for alert in own_alerts.json())
    assert second_alerts.json() == []
    assert student_admin_history.status_code == 403


def test_attendance_write_triggers_alert_and_faculty_scope_is_enforced(client, db):
    student, faculty, profile, subjects = create_attendance(db, [[True, False]])
    next_session = AttendanceSession(
        faculty_id=faculty.faculty_profile.id,
        subject_id=subjects[0].id,
        class_id="CSE-1A",
        session_date=date(2026, 12, 10),
    )
    db.add(next_session)
    db.commit()
    response = client.post(
        f"/api/v1/attendance/sessions/{next_session.id}/records",
        headers=headers(faculty),
        json=[
            {
                "student_id": str(profile.id),
                "present": False,
            }
        ],
    )
    assert response.status_code == 200
    assert db.scalar(select(func.count()).select_from(AttendanceAlert)) == 2

    other_faculty = register_user(
        db, "Other Faculty", "other.faculty@campusiq.test",
        "StrongPassword123!", RoleName.FACULTY,
    )
    forbidden = client.get(
        "/api/v1/attendance/class/CSE-1A",
        headers=headers(other_faculty),
    )
    assert forbidden.status_code == 403


def test_faculty_class_students_are_limited_to_enrolled_students(client, db):
    _, faculty, profile, _ = create_attendance(db, [[True]])
    unassigned = register_user(
        db, "Unassigned Student", "unassigned.student@campusiq.test",
        "StrongPassword123!", RoleName.STUDENT,
    )

    response = client.get(
        "/api/v1/faculty/classes/CSE-1A/students",
        headers=headers(faculty),
    )

    assert response.status_code == 200
    assert [item["id"] for item in response.json()] == [str(profile.id)]
    assert str(unassigned.student_profile.id) not in {
        item["id"] for item in response.json()
    }


def test_faculty_attendance_email_uses_test_inbox_and_records_delivery(client, db, monkeypatch):
    student, faculty, profile, subjects = create_attendance(db, [[True, False]])
    monkeypatch.setattr(
        faculty_attendance_service,
        "get_settings",
        lambda: email_settings(),
    )
    delivered = []
    monkeypatch.setattr(
        faculty_attendance_service,
        "_send_email",
        lambda *args: delivered.append(args),
    )

    response = client.post(
        "/api/v1/attendance/class/CSE-1A/emails",
        headers=headers(faculty),
        json={
            "student_id": str(profile.id),
            "subject_id": str(subjects[0].id),
            "recipient_email": "guardian@campusiq.org",
        },
    )

    assert response.status_code == 200
    assert response.json()["status"] == "SENT"
    assert response.json()["delivery_recipient"] == "test-inbox@campusiq.org"
    assert response.json()["recipient_email"] == "guardian@campusiq.org"
    assert len(delivered) == 1
    assert "USN" in delivered[0][2]

    own_history = client.get(
        "/api/v1/attendance/emails/me",
        headers=headers(student),
    )
    faculty_history = client.get(
        "/api/v1/attendance/class/CSE-1A/emails",
        headers=headers(faculty),
    )
    admin = create_admin(db)
    admin_history = client.get(
        "/api/v1/admin/attendance-emails",
        headers=headers(admin),
    )
    forbidden_admin_history = client.get(
        "/api/v1/admin/attendance-emails",
        headers=headers(student),
    )
    assert own_history.status_code == 200
    assert own_history.json()[0]["status"] == "SENT"
    assert faculty_history.status_code == 200
    assert faculty_history.json()[0]["student_name"] == "Attendance Student"
    assert admin_history.status_code == 200
    assert len(admin_history.json()) == 1
    assert forbidden_admin_history.status_code == 403


def test_faculty_attendance_email_is_suppressed_without_test_inbox(client, db, monkeypatch):
    _, faculty, profile, subjects = create_attendance(db, [[True, False]])
    monkeypatch.setattr(
        faculty_attendance_service,
        "get_settings",
        lambda: email_settings(
            faculty_attendance_email_test_recipient="",
            attendance_alert_test_recipient="",
        ),
    )
    delivered = []
    monkeypatch.setattr(
        faculty_attendance_service,
        "_send_email",
        lambda *args: delivered.append(args),
    )

    response = client.post(
        "/api/v1/attendance/class/CSE-1A/emails",
        headers=headers(faculty),
        json={
            "student_id": str(profile.id),
            "subject_id": str(subjects[0].id),
            "recipient_email": "guardian@campusiq.org",
        },
    )

    assert response.status_code == 200
    assert response.json()["status"] == "SUPPRESSED"
    assert response.json()["sent_at"] is None
    assert delivered == []


def test_faculty_attendance_email_provider_failure_is_not_reported_as_sent(client, db, monkeypatch):
    _, faculty, profile, subjects = create_attendance(db, [[True, False]])
    monkeypatch.setattr(
        faculty_attendance_service,
        "get_settings",
        lambda: email_settings(),
    )
    monkeypatch.setattr(
        faculty_attendance_service,
        "_send_email",
        lambda *args: (_ for _ in ()).throw(smtplib.SMTPException("temporary failure")),
    )

    response = client.post(
        "/api/v1/attendance/class/CSE-1A/emails",
        headers=headers(faculty),
        json={
            "student_id": str(profile.id),
            "subject_id": str(subjects[0].id),
            "recipient_email": "guardian@campusiq.org",
        },
    )

    assert response.status_code == 200
    assert response.json()["status"] == "FAILED"
    assert response.json()["sent_at"] is None
    assert "temporary failure" in response.json()["last_error"]


def test_faculty_attendance_email_scope_and_recipient_validation(client, db):
    _, faculty, profile, subjects = create_attendance(db, [[True, False]])
    other_faculty = register_user(
        db, "Other Faculty", "another.faculty@campusiq.test",
        "StrongPassword123!", RoleName.FACULTY,
    )

    invalid_email = client.post(
        "/api/v1/attendance/class/CSE-1A/emails",
        headers=headers(faculty),
        json={
            "student_id": str(profile.id),
            "subject_id": str(subjects[0].id),
            "recipient_email": "not-an-email",
        },
    )
    unauthorized = client.post(
        "/api/v1/attendance/class/CSE-1A/emails",
        headers=headers(other_faculty),
        json={
            "student_id": str(profile.id),
            "subject_id": str(subjects[0].id),
            "recipient_email": "guardian@campusiq.org",
        },
    )

    assert invalid_email.status_code == 422
    assert unauthorized.status_code == 403


def test_faculty_attendance_session_is_idempotent_and_updates_records(client, db):
    _, faculty, profile, subjects = create_attendance(db, [[True, False]])
    payload = {
        "subject_id": str(subjects[0].id),
        "class_id": "CSE-1A",
        "session_date": "2026-12-20",
    }

    created = client.post(
        "/api/v1/attendance/sessions",
        headers=headers(faculty),
        json=payload,
    )
    duplicate = client.post(
        "/api/v1/attendance/sessions",
        headers=headers(faculty),
        json=payload,
    )
    saved = client.put(
        f"/api/v1/attendance/sessions/{created.json()['id']}/records",
        headers=headers(faculty),
        json=[{"student_id": str(profile.id), "present": False}],
    )
    updated = client.put(
        f"/api/v1/attendance/sessions/{created.json()['id']}/records",
        headers=headers(faculty),
        json=[{"student_id": str(profile.id), "present": True}],
    )

    assert created.status_code == 200
    assert duplicate.json()["id"] == created.json()["id"]
    assert saved.status_code == 200
    assert updated.status_code == 200
    assert updated.json()[0]["present"] is True
    assert db.scalar(select(func.count()).select_from(AttendanceRecord)) == 3


def test_admin_attendance_analytics_uses_recorded_data_and_is_protected(client, db):
    student, faculty, _, _ = create_attendance(db, [[True, False]])
    admin = create_admin(db)
    alert_service.evaluate_attendance_alerts(db)

    response = client.get(
        "/api/v1/admin/attendance-summary",
        headers=headers(admin),
    )
    forbidden = client.get(
        "/api/v1/admin/attendance-summary",
        headers=headers(faculty),
    )

    assert response.status_code == 200
    assert response.json()["student_count"] == 1
    assert response.json()["record_count"] == 2
    assert response.json()["present_count"] == 1
    assert response.json()["attendance_percentage"] == 50
    assert response.json()["shortage_student_count"] == 1
    assert forbidden.status_code == 403


def test_duplicate_alert_prevention_and_realert_after_recovery(db):
    _, _, profile, _ = create_attendance(db, [[False]], "guardian@campusiq.org")

    assert alert_service.evaluate_attendance_alerts(db) == 2
    assert alert_service.evaluate_attendance_alerts(db) == 0
    assert db.scalar(select(func.count()).select_from(AttendanceAlert)) == 2

    subject_id = db.scalar(select(AttendanceSession.subject_id))
    for day_index in range(2, 5):
        session = AttendanceSession(
            faculty_id=db.scalar(select(FacultyProfile.id)),
            subject_id=subject_id,
            class_id="CSE-1A",
            session_date=date(2026, 12, day_index),
        )
        db.add(session)
        db.flush()
        db.add(
            AttendanceRecord(
                session_id=session.id,
                student_id=profile.id,
                present=True,
            )
        )
    db.commit()
    assert alert_service.evaluate_attendance_alerts(db) == 0
    cleared = db.scalars(select(AttendanceAlert)).all()
    assert all(alert.cleared_at is not None for alert in cleared)

    session = AttendanceSession(
        faculty_id=db.scalar(select(FacultyProfile.id)),
        subject_id=subject_id,
        class_id="CSE-1A",
        session_date=date(2026, 12, 5),
    )
    db.add(session)
    db.flush()
    db.add(
        AttendanceRecord(
            session_id=session.id,
            student_id=profile.id,
            present=False,
        )
    )
    db.commit()
    assert alert_service.evaluate_attendance_alerts(db) == 2
    assert db.scalar(select(func.count()).select_from(AttendanceAlert)) == 4


def test_alert_can_start_new_episode_after_admin_reenables_configuration(db):
    create_attendance(db, [[False]], "guardian@campusiq.org")
    config = AttendanceAlertConfig(
        scope_key="GLOBAL",
        required_percentage=75,
        enabled=True,
    )
    db.add(config)
    db.commit()
    assert alert_service.evaluate_attendance_alerts(db) == 2

    config.enabled = False
    db.commit()
    assert alert_service.evaluate_attendance_alerts(db) == 0

    config.enabled = True
    db.commit()
    assert alert_service.evaluate_attendance_alerts(db) == 2
    assert db.scalar(select(func.count()).select_from(AttendanceAlert)) == 4


def test_parent_contact_added_after_shortage_refreshes_suppressed_alert(db):
    _, _, profile, _ = create_attendance(db, [[False]])
    alert_service.evaluate_attendance_alerts(db)
    alert_service.deliver_due_alerts(db)
    assert all(
        alert.status == "SUPPRESSED"
        for alert in db.scalars(select(AttendanceAlert)).all()
    )

    profile.parent_name = "New Guardian"
    profile.parent_email = "new.guardian@campusiq.org"
    db.commit()
    alert_service.evaluate_attendance_alerts(db)
    alerts = db.scalars(select(AttendanceAlert)).all()
    assert all(alert.status == "PENDING" for alert in alerts)
    assert all(alert.recipient_email == "new.guardian@campusiq.org" for alert in alerts)


def test_smtp_failure_is_recorded_and_retried_safely(db, monkeypatch):
    create_attendance(db, [[False]], "guardian@campusiq.org")
    monkeypatch.setattr(alert_service, "get_settings", lambda: email_settings())
    alert_service.evaluate_attendance_alerts(db)

    monkeypatch.setattr(
        alert_service,
        "_send_email",
        lambda *args: (_ for _ in ()).throw(smtplib.SMTPException("temporary failure")),
    )
    attempted = alert_service.deliver_due_alerts(db)
    failed = db.scalars(select(AttendanceAlert)).all()
    assert attempted == 2
    assert all(alert.status == "FAILED" for alert in failed)
    assert all(alert.attempt_count == 1 for alert in failed)
    assert all(alert.next_retry_at is not None for alert in failed)

    for alert in failed:
        alert.next_retry_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()
    delivered = []
    monkeypatch.setattr(alert_service, "_send_email", lambda *args: delivered.append(args[0]))
    assert alert_service.deliver_due_alerts(db) == 2
    sent = db.scalars(select(AttendanceAlert)).all()
    assert len(delivered) == 2
    assert all(alert.status == "SENT" for alert in sent)
    assert all(alert.attempt_count == 2 for alert in sent)
    assert all(alert.delivery_recipient == "test-inbox@campusiq.org" for alert in sent)


def test_live_delivery_remains_disabled_without_test_recipient(db, monkeypatch):
    create_attendance(db, [[False]], "guardian@campusiq.org")
    monkeypatch.setattr(
        alert_service,
        "get_settings",
        lambda: email_settings(
            attendance_alert_test_recipient="",
            attendance_alert_live_delivery=False,
        ),
    )
    alert_service.evaluate_attendance_alerts(db)
    assert alert_service.deliver_due_alerts(db) == 0
    alerts = db.scalars(select(AttendanceAlert)).all()
    assert all(alert.status == "SUPPRESSED" for alert in alerts)
    assert all(alert.attempt_count == 0 for alert in alerts)


def test_live_delivery_requires_institutional_policy_confirmation(db, monkeypatch):
    create_attendance(db, [[False]], "guardian@campusiq.org")
    alert_service.evaluate_attendance_alerts(db)
    alert = db.scalar(select(AttendanceAlert))
    monkeypatch.setattr(
        alert_service,
        "get_settings",
        lambda: email_settings(
            attendance_alert_live_delivery=True,
            attendance_alert_policy_confirmed=False,
            attendance_alert_test_recipient="",
        ),
    )

    recipient, reason = alert_service._delivery_target(alert)

    assert recipient is None
    assert "policy confirmation" in reason


def test_reserved_example_domain_never_receives_live_delivery(db, monkeypatch):
    create_attendance(db, [[False]], "guardian@example.com")
    alert_service.evaluate_attendance_alerts(db)
    alert = db.scalar(select(AttendanceAlert))
    monkeypatch.setattr(
        alert_service,
        "get_settings",
        lambda: email_settings(
            attendance_alert_live_delivery=True,
            attendance_alert_policy_confirmed=True,
            attendance_alert_test_recipient="sandbox@campusiq.org",
        ),
    )

    recipient, reason = alert_service._delivery_target(alert)

    assert recipient == "sandbox@campusiq.org"
    assert reason is None


def test_scheduled_job_runs_attendance_checks(client, db, monkeypatch):
    import app.main as main_module

    student, _, _, _ = create_attendance(db, [[False]])
    job = {}

    class FakeScheduler:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

        def add_job(self, function, trigger, **kwargs):
            job.update(function=function, trigger=trigger, **kwargs)

        def start(self):
            pass

        def shutdown(self, wait=False):
            pass

    monkeypatch.setattr(main_module, "BackgroundScheduler", FakeScheduler)
    monkeypatch.setattr(main_module, "SQLAlchemyJobStore", lambda **kwargs: object())
    monkeypatch.setattr(
        main_module,
        "settings",
        SimpleNamespace(
            attendance_alert_scheduler_enabled=True,
            database_url="sqlite+pysqlite://",
            attendance_alert_schedule_minutes=60,
            api_v1_prefix="/api/v1",
            app_name="CampusIQ API",
        ),
    )
    with TestClient(main_module.app):
        pass

    assert job["trigger"] == "interval"
    assert job["minutes"] == 60
    assert job["id"] == "campusiq-attendance-alert-check"
    job["function"]()
    alerts = db.scalars(select(AttendanceAlert)).all()
    assert len(alerts) == 2
    assert {alert.student_id for alert in alerts} == {student.student_profile.id}
