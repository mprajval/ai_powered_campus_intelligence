from datetime import date
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


class AttendanceSessionCreate(BaseModel):
    subject_id: UUID
    faculty_id: UUID | None = None
    class_id: str = Field(min_length=1, max_length=50)
    session_date: date


class AttendanceSessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    faculty_id: UUID
    subject_id: UUID
    class_id: str
    session_date: date
    status: str
    is_demo: bool


class AttendanceRecordPayload(BaseModel):
    student_id: UUID
    present: bool
    remarks: str | None = Field(default=None, max_length=255)


class AttendanceRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    session_id: UUID
    student_id: UUID
    present: bool
    remarks: str | None
    is_demo: bool
