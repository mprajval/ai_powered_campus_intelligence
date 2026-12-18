"""Add parent contacts and attendance alert records.

Revision ID: 20261218_0003
Revises: 20261217_0002
Create Date: 2026-12-18
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "20261218_0003"
down_revision: Union[str, None] = "20261217_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "parent_name" not in {column["name"] for column in inspector.get_columns("student_profiles")}:
        op.add_column("student_profiles", sa.Column("parent_name", sa.String(255), nullable=True))
    if "parent_email" not in {column["name"] for column in inspector.get_columns("student_profiles")}:
        op.add_column("student_profiles", sa.Column("parent_email", sa.String(255), nullable=True))

    tables = set(sa.inspect(bind).get_table_names())
    uuid_type = postgresql.UUID(as_uuid=True)
    if "attendance_alert_configs" not in tables:
        op.create_table(
            "attendance_alert_configs",
            sa.Column("id", uuid_type, primary_key=True, nullable=False),
            sa.Column("scope_key", sa.String(80), nullable=False),
            sa.Column("subject_id", uuid_type, nullable=True),
            sa.Column("required_percentage", sa.Numeric(5, 2), nullable=False),
            sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.ForeignKeyConstraint(["subject_id"], ["subjects.id"], ondelete="CASCADE"),
            sa.UniqueConstraint("scope_key", name="uq_attendance_alert_configs_scope_key"),
        )
        op.create_index("ix_attendance_alert_configs_scope_key", "attendance_alert_configs", ["scope_key"])

    tables = set(sa.inspect(bind).get_table_names())
    if "attendance_alerts" not in tables:
        op.create_table(
            "attendance_alerts",
            sa.Column("id", uuid_type, primary_key=True, nullable=False),
            sa.Column("dedupe_key", sa.String(150), nullable=False),
            sa.Column("student_id", uuid_type, nullable=False),
            sa.Column("subject_id", uuid_type, nullable=True),
            sa.Column("attendance_percentage", sa.Numeric(5, 2), nullable=False),
            sa.Column("required_percentage", sa.Numeric(5, 2), nullable=False),
            sa.Column("attended_count", sa.Integer(), nullable=False),
            sa.Column("total_count", sa.Integer(), nullable=False),
            sa.Column("recipient_name", sa.String(255), nullable=True),
            sa.Column("recipient_email", sa.String(255), nullable=True),
            sa.Column("delivery_recipient", sa.String(255), nullable=True),
            sa.Column("status", sa.String(20), nullable=False, server_default="PENDING"),
            sa.Column("attempt_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("next_retry_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("last_attempt_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("cleared_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("last_error", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.CheckConstraint(
                "attendance_percentage >= 0 AND attendance_percentage <= 100",
                name="ck_alert_attendance_percentage",
            ),
            sa.CheckConstraint(
                "required_percentage >= 0 AND required_percentage <= 100",
                name="ck_alert_required_percentage",
            ),
            sa.ForeignKeyConstraint(["student_id"], ["student_profiles.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["subject_id"], ["subjects.id"], ondelete="SET NULL"),
            sa.UniqueConstraint("dedupe_key", name="uq_attendance_alert_dedupe_key"),
        )
        op.create_index("ix_attendance_alerts_student_id", "attendance_alerts", ["student_id"])
        op.create_index("ix_attendance_alerts_subject_id", "attendance_alerts", ["subject_id"])
        op.create_index("ix_attendance_alerts_status", "attendance_alerts", ["status"])
        op.create_index("ix_attendance_alerts_next_retry_at", "attendance_alerts", ["next_retry_at"])


def downgrade() -> None:
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())
    if "attendance_alerts" in tables:
        op.drop_table("attendance_alerts")
    if "attendance_alert_configs" in tables:
        op.drop_table("attendance_alert_configs")
    columns = {column["name"] for column in sa.inspect(bind).get_columns("student_profiles")}
    if "parent_email" in columns:
        op.drop_column("student_profiles", "parent_email")
    if "parent_name" in columns:
        op.drop_column("student_profiles", "parent_name")
