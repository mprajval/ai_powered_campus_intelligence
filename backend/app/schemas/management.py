from uuid import UUID
from pydantic import BaseModel, EmailStr, Field
from app.database.models import RoleName


class UserCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)
    role: RoleName


class UserUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=255)
    is_active: bool | None = None


class DocumentCategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class CareerAssessmentCreate(BaseModel):
    answers: list[dict[str, str]]


class DepartmentCreate(BaseModel):
    code: str = Field(min_length=1, max_length=20)
    name: str = Field(min_length=1, max_length=150)


class SemesterCreate(BaseModel):
    number: int = Field(ge=1, le=12)
    name: str = Field(min_length=1, max_length=100)


class SubjectCreate(BaseModel):
    code: str = Field(min_length=1, max_length=20)
    name: str = Field(min_length=1, max_length=200)
    credits: int = Field(ge=1, le=12)
    subject_type: str = Field(min_length=1, max_length=20)
    department_id: UUID
    semester_id: UUID
