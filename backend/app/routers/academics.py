from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_roles
from app.database.models import (
    AcademicRecord,
    Mark,
    RoleName,
    Semester,
    Subject,
    User,
)
from app.database.session import get_db
from app.schemas.academic import (
    AcademicRecordCreate,
    AcademicRecordResponse,
    SemesterResponse,
    SubjectResponse,
)

router = APIRouter(prefix="/academics", tags=["Academics"])


@router.get("/semesters", response_model=list[SemesterResponse])
def semesters(db: Session = Depends(get_db)):
    return db.scalars(select(Semester).order_by(Semester.number)).all()


@router.get("/subjects", response_model=list[SubjectResponse])
def subjects(db: Session = Depends(get_db)):
    return db.scalars(select(Subject).order_by(Subject.code)).all()


@router.get("/records", response_model=list[AcademicRecordResponse])
def records(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    role_names = {role.name for role in user.roles}
    if RoleName.STUDENT in role_names:
        if user.student_profile is None:
            raise HTTPException(404, "Student profile not found")
        statement = select(AcademicRecord).where(
            AcademicRecord.student_id == user.student_profile.id
        )
    elif RoleName.FACULTY in role_names:
        if user.faculty_profile is None:
            raise HTTPException(404, "Faculty profile not found")
        assigned_subject_ids = [
            item.subject_id for item in user.faculty_profile.subjects
        ]
        statement = select(AcademicRecord).where(
            AcademicRecord.subject_id.in_(assigned_subject_ids)
        )
    else:
        statement = select(AcademicRecord)
    return db.scalars(statement.order_by(AcademicRecord.created_at.desc())).all()


@router.post("/records", response_model=AcademicRecordResponse)
def create_record(
    payload: AcademicRecordCreate,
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

    record = AcademicRecord(
        student_id=payload.student_id,
        subject_id=payload.subject_id,
        record_type=payload.record_type,
        status=payload.status,
    )
    db.add(record)
    db.flush()
    for mark in payload.marks:
        db.add(
            Mark(
                academic_record_id=record.id,
                component=mark.component,
                marks_obtained=mark.marks_obtained,
                maximum_marks=mark.maximum_marks,
            )
        )
    db.commit()
    db.refresh(record)
    return record


@router.put("/records/{record_id}", response_model=AcademicRecordResponse)
def update_record(
    record_id: str,
    payload: AcademicRecordCreate,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    record = db.get(AcademicRecord, UUID(record_id))
    if record is None:
        raise HTTPException(404, "Academic record not found")
    record.record_type = payload.record_type
    record.status = payload.status
    db.commit()
    db.refresh(record)
    return record
