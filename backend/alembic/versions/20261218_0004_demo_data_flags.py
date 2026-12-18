"""Mark demo dataset records explicitly.

Revision ID: 20261218_0004
Revises: 20261218_0003
Create Date: 2026-12-18
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20261218_0004"
down_revision: Union[str, None] = "20261218_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None

TABLES = (
    "users",
    "student_profiles",
    "faculty_profiles",
    "departments",
    "subjects",
    "student_subjects",
    "faculty_subjects",
    "academic_records",
    "marks",
    "attendance_sessions",
    "attendance_records",
    "attendance_alerts",
)


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())
    for table in TABLES:
        if table not in existing_tables:
            continue
        columns = {column["name"] for column in inspector.get_columns(table)}
        if "is_demo" not in columns:
            op.add_column(
                table,
                sa.Column(
                    "is_demo",
                    sa.Boolean(),
                    nullable=False,
                    server_default=sa.false(),
                ),
            )
            inspector = sa.inspect(bind)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())
    for table in reversed(TABLES):
        if table in existing_tables:
            columns = {column["name"] for column in inspector.get_columns(table)}
            if "is_demo" in columns:
                op.drop_column(table, "is_demo")
                inspector = sa.inspect(bind)
