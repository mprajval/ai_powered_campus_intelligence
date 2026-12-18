from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class SemesterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    number: int
    name: str


class SubjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    code: str
    name: str
    credits: int
    subject_type: str
    is_demo: bool


class MarkPayload(BaseModel):
    component: str = Field(min_length=1, max_length=50)
    marks_obtained: float = Field(ge=0)
    maximum_marks: float = Field(gt=0)


class AcademicRecordCreate(BaseModel):
    student_id: UUID
    subject_id: UUID
    record_type: str = "RESULT"
    status: str = "DRAFT"
    marks: list[MarkPayload] = []


class AcademicRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    student_id: UUID
    subject_id: UUID
    record_type: str
    status: str
    is_demo: bool
