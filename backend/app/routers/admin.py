from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import require_roles
from app.database.models import (
    AcademicRecord,
    AttendanceRecord,
    AttendanceSession,
    Department,
    RoleName,
    Semester,
    Subject,
    User,
)
from app.database.session import get_db
from app.schemas.auth import UserResponse
from app.schemas.management import (
    DepartmentCreate,
    SemesterCreate,
    SubjectCreate,
    UserCreateRequest,
    UserUpdateRequest,
)
from app.services.auth_service import register_user

router = APIRouter(prefix="/admin", tags=["Administration"])


def public_user(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        is_active=user.is_active,
        is_demo=user.is_demo,
        roles=[role.name.value for role in user.roles],
        created_at=user.created_at,
    )


@router.get("/dashboard")
def dashboard(
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    users = db.scalars(select(User)).all()
    return {
        "user_count": len(users),
        "student_count": sum(RoleName.STUDENT in {role.name for role in user.roles} for user in users),
        "faculty_count": sum(RoleName.FACULTY in {role.name for role in user.roles} for user in users),
        "attendance_session_count": len(db.scalars(select(AttendanceSession)).all()),
        "attendance_record_count": len(db.scalars(select(AttendanceRecord)).all()),
        "academic_record_count": len(db.scalars(select(AcademicRecord)).all()),
    }


@router.get("/users", response_model=list[UserResponse])
def users(
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    return [public_user(user) for user in db.scalars(select(User).order_by(User.created_at.desc())).all()]


@router.post("/users", response_model=UserResponse, status_code=201)
def create_user(
    payload: UserCreateRequest,
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    try:
        user = register_user(db, payload.name, payload.email, payload.password, payload.role)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    return public_user(user)


@router.put("/users/{user_id}", response_model=UserResponse)
def update_user(
    user_id: str,
    payload: UserUpdateRequest,
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    user = db.get(User, UUID(user_id))
    if user is None:
        raise HTTPException(404, "User not found")
    if payload.name is not None:
        user.name = payload.name
    if payload.is_active is not None:
        user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    return public_user(user)


@router.delete("/users/{user_id}", status_code=204)
def delete_user(
    user_id: str,
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    user = db.get(User, UUID(user_id))
    if user is None:
        raise HTTPException(404, "User not found")
    db.delete(user)
    db.commit()
    return None


@router.get("/reports")
def reports(
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    records = db.scalars(select(AttendanceRecord)).all()
    present = sum(record.present for record in records)
    return {
        "attendance": {
            "total": len(records),
            "present": present,
            "percentage": round(present / len(records) * 100, 2) if records else 0,
        },
        "academic_record_count": len(db.scalars(select(AcademicRecord)).all()),
    }


@router.post("/departments")
def create_department(
    payload: DepartmentCreate,
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    department = Department(code=payload.code.upper(), name=payload.name)
    db.add(department)
    db.commit()
    db.refresh(department)
    return {"id": str(department.id), "code": department.code, "name": department.name}


@router.post("/semesters")
def create_semester(
    payload: SemesterCreate,
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    semester = Semester(number=payload.number, name=payload.name)
    db.add(semester)
    db.commit()
    db.refresh(semester)
    return {"id": str(semester.id), "number": semester.number, "name": semester.name}


@router.post("/subjects")
def create_subject(
    payload: SubjectCreate,
    admin: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    subject = Subject(
        code=payload.code.upper(),
        name=payload.name,
        credits=payload.credits,
        subject_type=payload.subject_type,
        department_id=payload.department_id,
        semester_id=payload.semester_id,
    )
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return {
        "id": str(subject.id),
        "code": subject.code,
        "name": subject.name,
        "credits": subject.credits,
        "subject_type": subject.subject_type,
    }
