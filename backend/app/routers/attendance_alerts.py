from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy import case, distinct, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.dependencies import require_roles
from app.database.models import (
    AttendanceAlert,
    AttendanceAlertConfig,
    AttendanceRecord,
    AttendanceSession,
    Department,
    FacultyAttendanceEmail,
    StudentSubject,
    RoleName,
    StudentProfile,
    Subject,
    User,
)
from app.database.session import get_db
from app.schemas.attendance_alerts import (
    AdminAttendanceAlertResponse,
    AttendanceAlertConfigResponse,
    AttendanceAlertConfigUpdate,
    AttendanceSummaryResponse,
    ParentContactResponse,
    ParentContactUpdate,
    StudentAttendanceAlertResponse,
    StudentAttendanceSummaryResponse,
)
from app.schemas.faculty_attendance import FacultyAttendanceEmailHistoryItem
from app.services.attendance_alert_service import (
    GLOBAL_SCOPE,
    attendance_summary,
    check_attendance_alerts,
    subject_scope_key,
)

router = APIRouter(tags=["Attendance Alerts"])


@router.get(
    "/admin/attendance-emails",
    response_model=list[FacultyAttendanceEmailHistoryItem],
)
def admin_attendance_email_history(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    _: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    emails = db.scalars(
        select(FacultyAttendanceEmail)
        .options(
            joinedload(FacultyAttendanceEmail.student).joinedload(StudentProfile.user),
            joinedload(FacultyAttendanceEmail.subject),
        )
        .order_by(FacultyAttendanceEmail.created_at.desc())
        .offset(offset)
        .limit(limit)
    ).unique().all()
    return [
        FacultyAttendanceEmailHistoryItem(
            id=email.id,
            student_id=email.student_id,
            subject_id=email.subject_id,
            class_id=email.class_id,
            recipient_email=email.recipient_email,
            delivery_recipient=email.delivery_recipient,
            subject_line=email.subject_line,
            status=email.status,
            attempted_at=email.attempted_at,
            sent_at=email.sent_at,
            last_error=email.last_error,
            created_at=email.created_at,
            is_demo=email.is_demo,
            student_name=email.student.user.name,
            usn=email.student.usn,
            subject_name=email.subject.name,
        )
        for email in emails
    ]


def _student_alert_response(alert: AttendanceAlert) -> StudentAttendanceAlertResponse:
    return StudentAttendanceAlertResponse(
        id=alert.id,
        scope="overall" if alert.subject_id is None else "subject",
        subject_name=alert.subject.name if alert.subject else None,
        attendance_percentage=float(alert.attendance_percentage),
        required_percentage=float(alert.required_percentage),
        status=alert.status,
        is_demo=alert.is_demo,
        attempt_count=alert.attempt_count,
        created_at=alert.created_at,
        sent_at=alert.sent_at,
        cleared_at=alert.cleared_at,
    )


@router.get("/attendance/me/summary", response_model=AttendanceSummaryResponse)
def my_attendance_summary(
    user: User = Depends(require_roles(RoleName.STUDENT)),
    db: Session = Depends(get_db),
):
    if user.student_profile is None:
        raise HTTPException(404, "Student profile not found")
    return attendance_summary(db, user.student_profile)


@router.get("/admin/attendance-summary")
def admin_attendance_summary(
    _: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    department_rows = db.execute(
        select(
            Department.id,
            Department.code,
            Department.name,
            func.count(AttendanceRecord.id),
            func.coalesce(
                func.sum(case((AttendanceRecord.present.is_(True), 1), else_=0)),
                0,
            ),
            func.count(distinct(StudentProfile.id)),
        )
        .select_from(Department)
        .outerjoin(StudentProfile, StudentProfile.department_id == Department.id)
        .outerjoin(
            AttendanceRecord,
            AttendanceRecord.student_id == StudentProfile.id,
        )
        .group_by(Department.id, Department.code, Department.name)
        .order_by(Department.code)
    ).all()
    active_shortages = dict(
        db.execute(
            select(
                StudentProfile.department_id,
                func.count(distinct(AttendanceAlert.student_id)),
            )
            .join(AttendanceAlert, AttendanceAlert.student_id == StudentProfile.id)
            .where(AttendanceAlert.cleared_at.is_(None))
            .group_by(StudentProfile.department_id)
        ).all()
    )
    institution_student_count = db.scalar(
        select(func.count(StudentProfile.id))
    ) or 0
    institution_record_count, institution_present_count = db.execute(
        select(
            func.count(AttendanceRecord.id),
            func.coalesce(
                func.sum(case((AttendanceRecord.present.is_(True), 1), else_=0)),
                0,
            ),
        )
    ).one()
    institution_shortage_count = db.scalar(
        select(func.count(distinct(AttendanceAlert.student_id))).where(
            AttendanceAlert.cleared_at.is_(None)
        )
    ) or 0
    departments = [
        {
            "department_code": code,
            "department_name": name,
            "student_count": student_count,
            "record_count": record_count,
            "present_count": present_count,
            "attendance_percentage": round(present_count / record_count * 100, 2)
            if record_count
            else 0,
            "shortage_student_count": active_shortages.get(department_id, 0),
        }
        for (
            department_id,
            code,
            name,
            record_count,
            present_count,
            student_count,
        ) in department_rows
    ]
    return {
        "department_count": len(departments),
        "student_count": institution_student_count,
        "record_count": institution_record_count,
        "present_count": institution_present_count,
        "attendance_percentage": round(
            institution_present_count / institution_record_count * 100, 2
        )
        if institution_record_count
        else 0,
        "shortage_student_count": institution_shortage_count,
        "departments": departments,
    }


@router.get(
    "/attendance/alerts/me",
    response_model=list[StudentAttendanceAlertResponse],
)
def my_attendance_alerts(
    user: User = Depends(require_roles(RoleName.STUDENT)),
    db: Session = Depends(get_db),
):
    if user.student_profile is None:
        raise HTTPException(404, "Student profile not found")
    alerts = db.scalars(
        select(AttendanceAlert)
        .options(joinedload(AttendanceAlert.subject))
        .where(AttendanceAlert.student_id == user.student_profile.id)
        .order_by(AttendanceAlert.created_at.desc())
    ).all()
    return [_student_alert_response(alert) for alert in alerts]


@router.get(
    "/attendance/class/{class_id}/summary",
    response_model=list[StudentAttendanceSummaryResponse],
)
def class_attendance_summary(
    class_id: str,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    roles = {role.name for role in user.roles}
    if RoleName.FACULTY in roles:
        if user.faculty_profile is None:
            raise HTTPException(404, "Faculty profile not found")
        assigned_subject_ids = {
            assignment.subject_id
            for assignment in user.faculty_profile.subjects
            if assignment.class_id == class_id
        }
        if not assigned_subject_ids:
            raise HTTPException(403, "You are not assigned to this class")
        session_ids = db.scalars(
            select(AttendanceSession.id).where(
                AttendanceSession.class_id == class_id,
                AttendanceSession.subject_id.in_(assigned_subject_ids),
            )
        ).all()
    else:
        session_ids = db.scalars(
            select(AttendanceSession.id).where(AttendanceSession.class_id == class_id)
        ).all()

    student_ids = set(
        db.scalars(
            select(StudentSubject.student_id).where(
                StudentSubject.subject_id.in_(
                    {
                        session.subject_id
                        for session in db.scalars(
                            select(AttendanceSession).where(
                                AttendanceSession.id.in_(session_ids)
                            )
                        ).all()
                    }
                )
            )
        ).all()
    ) if session_ids else set()
    profiles = db.scalars(
        select(StudentProfile)
        .options(joinedload(StudentProfile.user))
        .where(StudentProfile.id.in_(student_ids))
        .order_by(StudentProfile.usn)
    ).all()
    summaries = []
    for profile in profiles:
        summary = attendance_summary(db, profile, session_ids)
        if RoleName.FACULTY in roles:
            class_total = sum(item["total_count"] for item in summary["subjects"])
            class_attended = sum(item["attended_count"] for item in summary["subjects"])
            summary["total_count"] = class_total
            summary["attended_count"] = class_attended
            class_percentage = (
                class_attended / class_total * 100 if class_total else 0.0
            )
            summary["attendance_percentage"] = (
                round(class_percentage, 2)
            )
            summary["below_threshold"] = bool(
                class_total and class_percentage < summary["required_percentage"]
            )
        summaries.append(
            StudentAttendanceSummaryResponse(
                student_id=profile.id,
                student_name=profile.user.name,
                usn=profile.usn,
                **summary,
            )
        )
    return summaries


@router.get(
    "/admin/attendance-alerts/config",
    response_model=list[AttendanceAlertConfigResponse],
)
def list_attendance_alert_configs(
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    global_config = db.scalar(
        select(AttendanceAlertConfig).where(AttendanceAlertConfig.scope_key == GLOBAL_SCOPE)
    )
    if global_config is None:
        global_config = AttendanceAlertConfig(
            scope_key=GLOBAL_SCOPE,
            required_percentage=75,
            enabled=True,
        )
        db.add(global_config)
        db.commit()
        db.refresh(global_config)
    return db.scalars(
        select(AttendanceAlertConfig)
        .options(joinedload(AttendanceAlertConfig.subject))
        .order_by(AttendanceAlertConfig.scope_key)
    ).all()


@router.put(
    "/admin/attendance-alerts/config",
    response_model=AttendanceAlertConfigResponse,
)
def update_attendance_alert_config(
    payload: AttendanceAlertConfigUpdate,
    background_tasks: BackgroundTasks,
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    if payload.subject_id is None:
        scope_key = GLOBAL_SCOPE
    else:
        subject = db.get(Subject, payload.subject_id)
        if subject is None:
            raise HTTPException(404, "Subject not found")
        scope_key = subject_scope_key(payload.subject_id)
    config = db.scalar(
        select(AttendanceAlertConfig).where(AttendanceAlertConfig.scope_key == scope_key)
    )
    if config is None:
        config = AttendanceAlertConfig(scope_key=scope_key)
        db.add(config)
    config.subject_id = payload.subject_id
    config.required_percentage = payload.required_percentage
    config.enabled = payload.enabled
    db.commit()
    db.refresh(config)
    background_tasks.add_task(check_attendance_alerts)
    return config


@router.get(
    "/admin/attendance-alerts",
    response_model=list[AdminAttendanceAlertResponse],
)
def attendance_alert_history(
    status: str | None = Query(default=None, pattern="^(PENDING|SENT|FAILED|SUPPRESSED)$"),
    student_id: UUID | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    query = (
        select(AttendanceAlert)
        .options(
            joinedload(AttendanceAlert.student).joinedload(StudentProfile.user),
            joinedload(AttendanceAlert.subject),
        )
        .order_by(AttendanceAlert.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    if status:
        query = query.where(AttendanceAlert.status == status)
    if student_id:
        query = query.where(AttendanceAlert.student_id == student_id)
    alerts = db.scalars(query).unique().all()
    return [
        AdminAttendanceAlertResponse(
            id=alert.id,
            scope="overall" if alert.subject_id is None else "subject",
            subject_name=alert.subject.name if alert.subject else None,
            attendance_percentage=float(alert.attendance_percentage),
            required_percentage=float(alert.required_percentage),
            status=alert.status,
            is_demo=alert.is_demo,
            attempt_count=alert.attempt_count,
            created_at=alert.created_at,
            sent_at=alert.sent_at,
            cleared_at=alert.cleared_at,
            student_id=alert.student_id,
            student_name=alert.student.user.name,
            usn=alert.student.usn,
            recipient_name=alert.recipient_name,
            recipient_email=alert.recipient_email,
            last_attempt_at=alert.last_attempt_at,
            next_retry_at=alert.next_retry_at,
            last_error=alert.last_error,
            delivery_recipient=alert.delivery_recipient,
        )
        for alert in alerts
    ]


@router.get(
    "/admin/students/{user_id}/parent-contact",
    response_model=ParentContactResponse,
)
def admin_student_parent_contact(
    user_id: UUID,
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    profile = db.scalar(select(StudentProfile).where(StudentProfile.user_id == user_id))
    if profile is None:
        raise HTTPException(404, "Student profile not found")
    return {"parent_name": profile.parent_name, "parent_email": profile.parent_email}


@router.put(
    "/admin/students/{user_id}/parent-contact",
    response_model=ParentContactResponse,
)
def admin_update_student_parent_contact(
    user_id: UUID,
    payload: ParentContactUpdate,
    background_tasks: BackgroundTasks,
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    profile = db.scalar(select(StudentProfile).where(StudentProfile.user_id == user_id))
    if profile is None:
        raise HTTPException(404, "Student profile not found")
    profile.parent_name = payload.parent_name
    profile.parent_email = (
        str(payload.parent_email) if payload.parent_email is not None else None
    )
    db.commit()
    background_tasks.add_task(check_attendance_alerts, {profile.id})
    return {"parent_name": profile.parent_name, "parent_email": profile.parent_email}
