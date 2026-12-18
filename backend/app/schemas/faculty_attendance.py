from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class AttendanceBulkRecordPayload(BaseModel):
    student_id: UUID
    present: bool
    remarks: str | None = Field(default=None, max_length=255)


class AttendanceSessionRecordDetail(BaseModel):
    record_id: UUID | None
    student_id: UUID
    student_name: str
    usn: str
    present: bool | None
    remarks: str | None


class AttendanceSessionDetail(BaseModel):
    id: UUID
    subject_id: UUID
    subject_code: str
    subject_name: str
    class_id: str
    session_date: date
    records: list[AttendanceSessionRecordDetail]


class StudentAttendanceHistoryItem(BaseModel):
    id: UUID
    subject_code: str
    subject_name: str
    class_id: str
    session_date: date
    present: bool


class FacultyAttendanceEmailCreate(BaseModel):
    student_id: UUID
    subject_id: UUID
    recipient_email: EmailStr


class FacultyAttendanceEmailResponse(BaseModel):
    id: UUID
    student_id: UUID
    subject_id: UUID
    class_id: str
    recipient_email: EmailStr
    delivery_recipient: EmailStr | None
    subject_line: str
    status: str
    attempted_at: datetime | None
    sent_at: datetime | None
    last_error: str | None
    created_at: datetime
    is_demo: bool


class FacultyAttendanceEmailHistoryItem(FacultyAttendanceEmailResponse):
    student_name: str
    usn: str
    subject_name: str
