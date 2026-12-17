"""Initial CampusIQ schema

Revision ID: 20261217_0001
Revises:
Create Date: 2026-12-17
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.database.base import Base
from app.database import models as _models

revision: str = "20261217_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind)
    # Keep AI conversation tables owned by revision 0002.
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())
    if "ai_messages" in existing_tables:
        op.drop_table("ai_messages")
    if "ai_conversations" in existing_tables:
        op.drop_table("ai_conversations")


def downgrade() -> None:
    bind = op.get_bind()
    Base.metadata.drop_all(bind)
