"""Persist faculty attendance email delivery history."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "20261218_0005"
down_revision: Union[str, None] = "20261218_0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    if "faculty_attendance_emails" in sa.inspect(op.get_bind()).get_table_names():
        return

    uuid_type = postgresql.UUID(as_uuid=True)
    op.create_table(
        "faculty_attendance_emails",
        sa.Column("id", uuid_type, primary_key=True, nullable=False),
        sa.Column("sender_user_id", uuid_type, nullable=False),
        sa.Column("student_id", uuid_type, nullable=False),
        sa.Column("subject_id", uuid_type, nullable=False),
        sa.Column("class_id", sa.String(50), nullable=False),
        sa.Column("recipient_email", sa.String(255), nullable=False),
        sa.Column("delivery_recipient", sa.String(255), nullable=True),
        sa.Column("subject_line", sa.String(255), nullable=False),
        sa.Column("body_text", sa.Text(), nullable=False),
        sa.Column("body_html", sa.Text(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="PENDING"),
        sa.Column("attempted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint(
            "status IN ('PENDING', 'SENDING', 'SENT', 'FAILED', 'SUPPRESSED')",
            name="ck_faculty_attendance_email_status",
        ),
        sa.ForeignKeyConstraint(["sender_user_id"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["student_id"], ["student_profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["subject_id"], ["subjects.id"], ondelete="RESTRICT"),
    )
    op.create_index(
        "ix_faculty_attendance_emails_sender_user_id",
        "faculty_attendance_emails",
        ["sender_user_id"],
    )
    op.create_index(
        "ix_faculty_attendance_emails_student_id",
        "faculty_attendance_emails",
        ["student_id"],
    )
    op.create_index(
        "ix_faculty_attendance_emails_subject_id",
        "faculty_attendance_emails",
        ["subject_id"],
    )
    op.create_index(
        "ix_faculty_attendance_emails_class_id",
        "faculty_attendance_emails",
        ["class_id"],
    )
    op.create_index(
        "ix_faculty_attendance_emails_status",
        "faculty_attendance_emails",
        ["status"],
    )


def downgrade() -> None:
    if "faculty_attendance_emails" in sa.inspect(op.get_bind()).get_table_names():
        op.drop_table("faculty_attendance_emails")
