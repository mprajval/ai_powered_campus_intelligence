from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class ParentContactUpdate(BaseModel):
    parent_name: str | None = Field(min_length=1, max_length=255)
    parent_email: EmailStr | None

    @model_validator(mode="after")
    def contact_fields_must_match(self):
        if (self.parent_name is None) != (self.parent_email is None):
            raise ValueError("Parent name and email must both be provided or both be cleared")
        if self.parent_name is not None:
            self.parent_name = self.parent_name.strip()
            if not self.parent_name:
                raise ValueError("Parent name cannot be blank")
        return self


class ParentContactResponse(BaseModel):
    parent_name: str | None
    parent_email: EmailStr | None


class AttendanceSubjectSummary(BaseModel):
    subject_id: UUID
    subject_code: str
    subject_name: str
    attended_count: int
    total_count: int
    attendance_percentage: float
    required_percentage: float
    below_threshold: bool


class AttendanceSummaryResponse(BaseModel):
    attended_count: int
    total_count: int
    attendance_percentage: float
    required_percentage: float
    below_threshold: bool
    subjects: list[AttendanceSubjectSummary]


class StudentAttendanceSummaryResponse(AttendanceSummaryResponse):
    student_id: UUID
    student_name: str
    usn: str


class AttendanceAlertConfigUpdate(BaseModel):
    subject_id: UUID | None = None
    required_percentage: Decimal = Field(
        ge=0,
        le=100,
        max_digits=5,
        decimal_places=2,
    )
    enabled: bool = True


class AttendanceAlertConfigResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    scope_key: str
    subject_id: UUID | None
    required_percentage: float
    enabled: bool


class StudentAttendanceAlertResponse(BaseModel):
    id: UUID
    scope: str
    subject_name: str | None
    attendance_percentage: float
    required_percentage: float
    status: str
    is_demo: bool
    attempt_count: int
    created_at: datetime
    sent_at: datetime | None
    cleared_at: datetime | None


class AdminAttendanceAlertResponse(StudentAttendanceAlertResponse):
    student_id: UUID
    student_name: str
    usn: str
    recipient_name: str | None
    recipient_email: EmailStr | None
    delivery_recipient: EmailStr | None
    last_attempt_at: datetime | None
    next_retry_at: datetime | None
    last_error: str | None
