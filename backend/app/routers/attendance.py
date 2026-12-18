from datetime import date
from uuid import UUID
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy import and_, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.dependencies import require_roles
from app.database.models import (
    AttendanceRecord,
    AttendanceSession,
    FacultyAttendanceEmail,
    FacultyProfile,
    RoleName,
    StudentProfile,
    StudentSubject,
    Subject,
    User,
)
from app.database.session import get_db
from app.schemas.attendance import (
    AttendanceRecordPayload,
    AttendanceRecordResponse,
    AttendanceSessionCreate,
    AttendanceSessionResponse,
)
from app.schemas.faculty_attendance import (
    AttendanceBulkRecordPayload,
    AttendanceSessionDetail,
    FacultyAttendanceEmailCreate,
    FacultyAttendanceEmailHistoryItem,
    FacultyAttendanceEmailResponse,
    StudentAttendanceHistoryItem,
)
from app.services.attendance_alert_service import check_attendance_alerts
from app.services.faculty_attendance_service import send_attendance_email

router = APIRouter(prefix="/attendance", tags=["Attendance"])


@router.get("/me", response_model=list[AttendanceRecordResponse])
def my_attendance(
    user: User = Depends(require_roles(RoleName.STUDENT)),
    db: Session = Depends(get_db),
):
    if user.student_profile is None:
        raise HTTPException(404, "Student profile not found")
    return db.scalars(
        select(AttendanceRecord).where(
            AttendanceRecord.student_id == user.student_profile.id
        ).order_by(AttendanceRecord.created_at.desc())
    ).all()


@router.get("/me/history", response_model=list[StudentAttendanceHistoryItem])
def my_attendance_history(
    user: User = Depends(require_roles(RoleName.STUDENT)),
    db: Session = Depends(get_db),
):
    if user.student_profile is None:
        raise HTTPException(404, "Student profile not found")
    rows = db.execute(
        select(AttendanceRecord, AttendanceSession, Subject)
        .join(AttendanceSession, AttendanceSession.id == AttendanceRecord.session_id)
        .join(Subject, Subject.id == AttendanceSession.subject_id)
        .where(AttendanceRecord.student_id == user.student_profile.id)
        .order_by(AttendanceSession.session_date)
    ).all()
    return [
        StudentAttendanceHistoryItem(
            id=record.id,
            subject_code=subject.code,
            subject_name=subject.name,
            class_id=session.class_id,
            session_date=session.session_date,
            present=record.present,
        )
        for record, session, subject in rows
    ]


@router.get("/class/{class_id}", response_model=list[AttendanceRecordResponse])
def class_attendance(
    class_id: str,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    session_query = select(AttendanceSession.id).where(
        AttendanceSession.class_id == class_id
    )
    if RoleName.FACULTY in {role.name for role in user.roles}:
        if user.faculty_profile is None:
            raise HTTPException(404, "Faculty profile not found")
        assigned_subject_ids = {
            assignment.subject_id
            for assignment in user.faculty_profile.subjects
            if assignment.class_id == class_id
        }
        if not assigned_subject_ids:
            raise HTTPException(403, "You are not assigned to this class")
        session_query = session_query.where(
            AttendanceSession.subject_id.in_(assigned_subject_ids)
        )
    session_ids = db.scalars(session_query).all()
    return db.scalars(
        select(AttendanceRecord).where(AttendanceRecord.session_id.in_(session_ids))
    ).all()


@router.post("/sessions", response_model=AttendanceSessionResponse)
def create_session(
    payload: AttendanceSessionCreate,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    if RoleName.FACULTY in {role.name for role in user.roles}:
        if user.faculty_profile is None:
            raise HTTPException(404, "Faculty profile not found")
        assigned = any(
            item.subject_id == payload.subject_id
            and item.class_id == payload.class_id
            for item in user.faculty_profile.subjects
        )
        if not assigned:
            raise HTTPException(403, "You are not assigned to this subject and class")
        faculty_id = user.faculty_profile.id
    else:
        if not user.admin_profile:
            raise HTTPException(403, "Admin profile not found")
        if payload.faculty_id is None:
            raise HTTPException(422, "faculty_id is required for administrator-created sessions")
        faculty_id = payload.faculty_id
        faculty = db.get(FacultyProfile, faculty_id)
        if faculty is None or not any(
            item.subject_id == payload.subject_id
            and item.class_id == payload.class_id
            for item in faculty.subjects
        ):
            raise HTTPException(422, "The selected faculty member is not assigned to this class and subject")

    existing = db.scalar(
        select(AttendanceSession).where(
            AttendanceSession.faculty_id == faculty_id,
            AttendanceSession.subject_id == payload.subject_id,
            AttendanceSession.class_id == payload.class_id,
            AttendanceSession.session_date == payload.session_date,
        )
    )
    if existing is not None:
        return existing

    session = AttendanceSession(
        faculty_id=faculty_id,
        subject_id=payload.subject_id,
        class_id=payload.class_id,
        session_date=payload.session_date,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.post("/sessions/{session_id}/records", response_model=list[AttendanceRecordResponse])
def add_records(
    session_id: str,
    payload: list[AttendanceRecordPayload],
    background_tasks: BackgroundTasks,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    session = db.get(AttendanceSession, UUID(session_id))
    if session is None:
        raise HTTPException(404, "Attendance session not found")
    if RoleName.FACULTY in {role.name for role in user.roles}:
        if user.faculty_profile is None or session.faculty_id != user.faculty_profile.id:
            raise HTTPException(403, "You cannot modify this attendance session")

    student_ids = [item.student_id for item in payload]
    if len(student_ids) != len(set(student_ids)):
        raise HTTPException(422, "Attendance payload contains duplicate students")
    enrolled_ids = set(
        db.scalars(
            select(StudentSubject.student_id).where(
                StudentSubject.subject_id == session.subject_id,
                StudentSubject.student_id.in_(student_ids),
            )
        ).all()
    ) if student_ids else set()
    if enrolled_ids != set(student_ids):
        raise HTTPException(403, "Attendance may only be recorded for students enrolled in this subject")

    for item in payload:
        db.add(
            AttendanceRecord(
                session_id=session.id,
                student_id=item.student_id,
                present=item.present,
                remarks=item.remarks,
            )
        )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            409, "A duplicate attendance record already exists for this student and session"
        ) from exc
    student_ids = {item.student_id for item in payload}
    if student_ids:
        background_tasks.add_task(check_attendance_alerts, student_ids)
    return db.scalars(
        select(AttendanceRecord).where(AttendanceRecord.session_id == session.id)
    ).all()


@router.put(
    "/sessions/{session_id}/records",
    response_model=list[AttendanceRecordResponse],
)
def replace_session_records(
    session_id: UUID,
    payload: list[AttendanceBulkRecordPayload],
    background_tasks: BackgroundTasks,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    session = db.get(AttendanceSession, session_id)
    if session is None:
        raise HTTPException(404, "Attendance session not found")
    if RoleName.FACULTY in {role.name for role in user.roles}:
        if user.faculty_profile is None or session.faculty_id != user.faculty_profile.id:
            raise HTTPException(403, "You cannot modify this attendance session")

    submitted_ids = [item.student_id for item in payload]
    if len(submitted_ids) != len(set(submitted_ids)):
        raise HTTPException(422, "Attendance payload contains duplicate students")
    enrolled_ids = set(
        db.scalars(
            select(StudentSubject.student_id).where(
                StudentSubject.subject_id == session.subject_id
            )
        ).all()
    )
    if not enrolled_ids or set(submitted_ids) != enrolled_ids:
        raise HTTPException(
            422,
            "Attendance must include every student enrolled in this subject exactly once",
        )

    records = {
        record.student_id: record
        for record in db.scalars(
            select(AttendanceRecord).where(
                AttendanceRecord.session_id == session.id
            )
        ).all()
    }
    for item in payload:
        record = records.get(item.student_id)
        if record is None:
            record = AttendanceRecord(
                session_id=session.id,
                student_id=item.student_id,
                present=item.present,
                remarks=item.remarks,
                is_demo=session.is_demo,
            )
            db.add(record)
        else:
            record.present = item.present
            record.remarks = item.remarks
    db.commit()
    background_tasks.add_task(check_attendance_alerts, set(submitted_ids))
    return db.scalars(
        select(AttendanceRecord).where(AttendanceRecord.session_id == session.id)
    ).all()


@router.get(
    "/class/{class_id}/sessions",
    response_model=list[AttendanceSessionDetail],
)
def class_attendance_sessions(
    class_id: str,
    subject_id: UUID | None = None,
    session_date: date | None = None,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    roles = {role.name for role in user.roles}
    query = select(AttendanceSession).where(AttendanceSession.class_id == class_id)
    if RoleName.FACULTY in roles:
        if user.faculty_profile is None:
            raise HTTPException(404, "Faculty profile not found")
        assigned_subject_ids = {
            item.subject_id
            for item in user.faculty_profile.subjects
            if item.class_id == class_id
        }
        if not assigned_subject_ids:
            raise HTTPException(403, "You are not assigned to this class")
        if subject_id is not None and subject_id not in assigned_subject_ids:
            raise HTTPException(403, "You are not assigned to this subject and class")
        query = query.where(AttendanceSession.subject_id.in_(assigned_subject_ids))
    elif subject_id is not None:
        query = query.where(AttendanceSession.subject_id == subject_id)
    if session_date:
        query = query.where(AttendanceSession.session_date == session_date)
    sessions = db.scalars(
        query.options(
            joinedload(AttendanceSession.records)
            .joinedload(AttendanceRecord.student)
            .joinedload(StudentProfile.user),
            joinedload(AttendanceSession.records)
            .joinedload(AttendanceRecord.student),
        ).order_by(AttendanceSession.session_date.desc())
    ).unique().all()
    if subject_id is not None:
        student_subjects = db.scalars(
            select(StudentSubject)
            .options(
                joinedload(StudentSubject.student).joinedload(StudentProfile.user)
            )
            .where(StudentSubject.subject_id == subject_id)
        ).all()
    else:
        selected_subject_ids = {session.subject_id for session in sessions}
        student_subjects = db.scalars(
            select(StudentSubject)
            .options(
                joinedload(StudentSubject.student).joinedload(StudentProfile.user)
            )
            .where(StudentSubject.subject_id.in_(selected_subject_ids))
        ).all() if selected_subject_ids else []
    roster_by_subject: dict = {}
    for enrollment in student_subjects:
        roster_by_subject.setdefault(enrollment.subject_id, []).append(enrollment.student)

    result = []
    for session in sessions:
        subject = db.get(Subject, session.subject_id)
        records_by_student = {record.student_id: record for record in session.records}
        roster = roster_by_subject.get(session.subject_id, [])
        result.append(
            AttendanceSessionDetail(
                id=session.id,
                subject_id=session.subject_id,
                subject_code=subject.code,
                subject_name=subject.name,
                class_id=session.class_id,
                session_date=session.session_date,
                records=[
                    {
                        "record_id": records_by_student[profile.id].id
                        if profile.id in records_by_student
                        else None,
                        "student_id": profile.id,
                        "student_name": profile.user.name,
                        "usn": profile.usn,
                        "present": records_by_student[profile.id].present
                        if profile.id in records_by_student
                        else None,
                        "remarks": records_by_student[profile.id].remarks
                        if profile.id in records_by_student
                        else None,
                    }
                    for profile in roster
                ],
            )
        )
    return result


@router.post(
    "/class/{class_id}/emails",
    response_model=FacultyAttendanceEmailResponse,
)
def email_attendance_summary(
    class_id: str,
    payload: FacultyAttendanceEmailCreate,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    try:
        return send_attendance_email(
            db,
            user,
            payload.student_id,
            payload.subject_id,
            class_id,
            str(payload.recipient_email),
        )
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(403, str(exc)) from exc


@router.get(
    "/class/{class_id}/emails",
    response_model=list[FacultyAttendanceEmailHistoryItem],
)
def class_attendance_email_history(
    class_id: str,
    user: User = Depends(require_roles(RoleName.FACULTY)),
    db: Session = Depends(get_db),
):
    if user.faculty_profile is None:
        raise HTTPException(404, "Faculty profile not found")
    assigned_subject_ids = {
        item.subject_id
        for item in user.faculty_profile.subjects
        if item.class_id == class_id
    }
    if not assigned_subject_ids:
        raise HTTPException(403, "You are not assigned to this class")
    emails = db.scalars(
        select(FacultyAttendanceEmail)
        .options(
            joinedload(FacultyAttendanceEmail.student).joinedload(StudentProfile.user),
            joinedload(FacultyAttendanceEmail.subject),
        )
        .where(
            FacultyAttendanceEmail.class_id == class_id,
            FacultyAttendanceEmail.subject_id.in_(assigned_subject_ids),
        )
        .order_by(FacultyAttendanceEmail.created_at.desc())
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


@router.get(
    "/emails/me",
    response_model=list[FacultyAttendanceEmailResponse],
)
def my_attendance_email_history(
    user: User = Depends(require_roles(RoleName.STUDENT)),
    db: Session = Depends(get_db),
):
    if user.student_profile is None:
        raise HTTPException(404, "Student profile not found")
    return db.scalars(
        select(FacultyAttendanceEmail)
        .where(FacultyAttendanceEmail.student_id == user.student_profile.id)
        .order_by(FacultyAttendanceEmail.created_at.desc())
    ).all()


@router.get("/reports")
def attendance_reports(
    user: User = Depends(require_roles(RoleName.ADMIN, RoleName.FACULTY)),
    db: Session = Depends(get_db),
):
    session_query = select(AttendanceSession)
    if RoleName.FACULTY in {role.name for role in user.roles}:
        if user.faculty_profile is None:
            raise HTTPException(404, "Faculty profile not found")
        assigned_pairs = {
            (item.class_id, item.subject_id)
            for item in user.faculty_profile.subjects
        }
        if not assigned_pairs:
            return {
                "session_count": 0,
                "record_count": 0,
                "present_count": 0,
                "attendance_percentage": 0,
            }
        session_query = session_query.where(
            AttendanceSession.faculty_id == user.faculty_profile.id,
            or_(
                *(
                    and_(
                        AttendanceSession.class_id == class_id,
                        AttendanceSession.subject_id == subject_id,
                    )
                    for class_id, subject_id in assigned_pairs
                )
            ),
        )
    sessions = db.scalars(session_query).all()
    session_ids = [session.id for session in sessions]
    records = db.scalars(
        select(AttendanceRecord).where(AttendanceRecord.session_id.in_(session_ids))
    ).all()
    present = sum(1 for record in records if record.present)
    return {
        "session_count": len(sessions),
        "record_count": len(records),
        "present_count": present,
        "attendance_percentage": round(present / len(records) * 100, 2) if records else 0,
    }
