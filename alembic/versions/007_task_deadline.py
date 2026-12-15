"""Add nullable task deadline

Revision ID: 007_task_deadline
Revises: 006_user_password_change_flag
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "007_task_deadline"
down_revision: Union[str, Sequence[str], None] = "006_password_change"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    columns = {column["name"] for column in sa.inspect(bind).get_columns("tasks")}
    if "deadline" not in columns:
        with op.batch_alter_table("tasks", schema=None) as batch_op:
            batch_op.add_column(
                sa.Column("deadline", sa.DateTime(timezone=True), nullable=True)
            )
            batch_op.create_index(
                batch_op.f("ix_tasks_deadline"), ["deadline"], unique=False
            )


def downgrade() -> None:
    with op.batch_alter_table("tasks", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_tasks_deadline"))
        batch_op.drop_column("deadline")
