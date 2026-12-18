from uuid import UUID
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_roles
from app.database.models import (
    Role,
    RoleName,
    StudentProfile,
    StudentSubject,
    User,
)
from app.database.session import get_db
from app.schemas.auth import UserResponse
from app.schemas.attendance_alerts import ParentContactResponse, ParentContactUpdate
from app.services.attendance_alert_service import check_attendance_alerts
from app.core.config import get_settings

router = APIRouter(tags=["Profiles"])


def user_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        is_active=user.is_active,
        is_demo=user.is_demo,
        roles=[role.name.value for role in user.roles],
        created_at=user.created_at,
    )


@router.get("/students", response_model=list[UserResponse])
def students(db: Session = Depends(get_db)):
    users = db.scalars(
        select(User).join(User.roles).where(Role.name == RoleName.STUDENT)
    ).unique().all()
    return [user_response(user) for user in users]


@router.get("/students/me", response_model=UserResponse)
def student_me(user: User = Depends(require_roles(RoleName.STUDENT))):
    return user_response(user)


@router.get("/students/me/parent-contact", response_model=ParentContactResponse)
def student_parent_contact(user: User = Depends(require_roles(RoleName.STUDENT))):
    if user.student_profile is None:
        raise HTTPException(404, "Student profile not found")
    return {
        "parent_name": user.student_profile.parent_name,
        "parent_email": user.student_profile.parent_email,
    }


@router.put("/students/me/parent-contact", response_model=ParentContactResponse)
def update_student_parent_contact(
    payload: ParentContactUpdate,
    background_tasks: BackgroundTasks,
    user: User = Depends(require_roles(RoleName.STUDENT)),
    db: Session = Depends(get_db),
):
    if not get_settings().attendance_alert_student_contact_updates_enabled:
        raise HTTPException(403, "Students cannot update parent contact information")
    if user.student_profile is None:
        raise HTTPException(404, "Student profile not found")
    user.student_profile.parent_name = payload.parent_name
    user.student_profile.parent_email = (
        str(payload.parent_email) if payload.parent_email is not None else None
    )
    db.commit()
    background_tasks.add_task(check_attendance_alerts, {user.student_profile.id})
    return {
        "parent_name": user.student_profile.parent_name,
        "parent_email": user.student_profile.parent_email,
    }


@router.get("/students/{student_id}", response_model=UserResponse)
def student_detail(
    student_id: str,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    student = db.get(User, UUID(student_id))
    if student is None or RoleName.STUDENT not in {role.name for role in student.roles}:
        raise HTTPException(404, "Student not found")
    return user_response(student)


@router.get("/faculty", response_model=list[UserResponse])
def faculty(db: Session = Depends(get_db)):
    users = db.scalars(select(User).join(User.roles)).all()
    return [
        user_response(user)
        for user in users
        if RoleName.FACULTY in {role.name for role in user.roles}
    ]


@router.get("/faculty/me", response_model=UserResponse)
def faculty_me(user: User = Depends(require_roles(RoleName.FACULTY))):
    return user_response(user)


@router.get("/faculty/me/classes")
def faculty_me_classes(
    user: User = Depends(require_roles(RoleName.FACULTY)),
):
    if user.faculty_profile is None:
        raise HTTPException(404, "Faculty profile not found")
    return [
        {
            "subject_id": str(item.subject_id),
            "class_id": item.class_id,
        }
        for item in user.faculty_profile.subjects
    ]


@router.get("/faculty/me/subjects")
def faculty_me_subjects(
    user: User = Depends(require_roles(RoleName.FACULTY)),
):
    if user.faculty_profile is None:
        raise HTTPException(404, "Faculty profile not found")
    subject_ids = [item.subject_id for item in user.faculty_profile.subjects]
    if not subject_ids:
        return []
    subjects = user.faculty_profile.subjects
    return [
        {
            "id": str(subject.subject.id),
            "code": subject.subject.code,
            "name": subject.subject.name,
            "credits": subject.subject.credits,
        }
        for subject in subjects
    ]


@router.get("/faculty/classes/{class_id}/students")
def faculty_class_students(
    class_id: str,
    subject_id: UUID | None = None,
    user: User = Depends(require_roles(RoleName.FACULTY)),
    db: Session = Depends(get_db),
):
    if user.faculty_profile is None:
        raise HTTPException(404, "Faculty profile not found")
    assignments = [
        item
        for item in user.faculty_profile.subjects
        if item.class_id == class_id
    ]
    assigned_subject_ids = {item.subject_id for item in assignments}
    if subject_id is not None and subject_id not in assigned_subject_ids:
        raise HTTPException(403, "You are not authorized for this class")
    if not assigned_subject_ids:
        raise HTTPException(403, "You are not authorized for this class")

    enrolled_subject_ids = (
        {subject_id} if subject_id is not None else assigned_subject_ids
    )
    profiles = db.scalars(
        select(StudentProfile)
        .join(StudentSubject, StudentSubject.student_id == StudentProfile.id)
        .where(StudentSubject.subject_id.in_(enrolled_subject_ids))
        .distinct()
        .order_by(StudentProfile.usn)
    ).all()
    return [
        {
            "id": str(profile.id),
            "usn": profile.usn,
            "name": profile.user.name,
            "email": profile.user.email,
        }
        for profile in profiles
    ]


@router.get("/faculty/{faculty_id}", response_model=UserResponse)
def faculty_detail(
    faculty_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    faculty_user = db.get(User, UUID(faculty_id))
    if faculty_user is None or RoleName.FACULTY not in {role.name for role in faculty_user.roles}:
        raise HTTPException(404, "Faculty not found")
    return user_response(faculty_user)
