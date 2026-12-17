from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_roles
from app.database.models import (
    AttendanceRecord,
    AttendanceSession,
    RoleName,
    StudentProfile,
    User,
)
from app.database.session import get_db
from app.schemas.attendance import (
    AttendanceRecordPayload,
    AttendanceRecordResponse,
    AttendanceSessionCreate,
    AttendanceSessionResponse,
)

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


@router.get("/class/{class_id}", response_model=list[AttendanceRecordResponse])
def class_attendance(
    class_id: str,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    session_ids = db.scalars(
        select(AttendanceSession.id).where(AttendanceSession.class_id == class_id)
    ).all()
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
            for item in user.faculty_profile.subjects
        )
        if not assigned:
            raise HTTPException(403, "You are not assigned to this subject")
        faculty_id = user.faculty_profile.id
    else:
        if not user.admin_profile:
            raise HTTPException(403, "Admin profile not found")
        if payload.faculty_id is None:
            raise HTTPException(422, "faculty_id is required for administrator-created sessions")
        faculty_id = payload.faculty_id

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
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    session = db.get(AttendanceSession, UUID(session_id))
    if session is None:
        raise HTTPException(404, "Attendance session not found")
    if RoleName.FACULTY in {role.name for role in user.roles}:
        if user.faculty_profile is None or session.faculty_id != user.faculty_profile.id:
            raise HTTPException(403, "You cannot modify this attendance session")

    created: list[AttendanceRecord] = []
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
    return db.scalars(
        select(AttendanceRecord).where(AttendanceRecord.session_id == session.id)
    ).all()


@router.get("/reports")
def attendance_reports(
    user: User = Depends(require_roles(RoleName.ADMIN, RoleName.FACULTY)),
    db: Session = Depends(get_db),
):
    sessions = db.scalars(select(AttendanceSession)).all()
    records = db.scalars(select(AttendanceRecord)).all()
    present = sum(1 for record in records if record.present)
    return {
        "session_count": len(sessions),
        "record_count": len(records),
        "present_count": present,
        "attendance_percentage": round(present / len(records) * 100, 2) if records else 0,
    }
