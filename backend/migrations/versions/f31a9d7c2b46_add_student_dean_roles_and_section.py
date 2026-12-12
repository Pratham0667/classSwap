
"""add dean/student roles and student section assignment

Revision ID: f31a9d7c2b46
Revises: ef31a6c45b20
Create Date: 2026-12-11
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f31a9d7c2b46"
down_revision: Union[str, None] = "ef31a6c45b20"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Batch mode supports SQLite table recreation and PostgreSQL constraint changes.
    with op.batch_alter_table("users", recreate="auto") as batch_op:
        batch_op.drop_constraint("ck_users_role", type_="check")
        batch_op.create_check_constraint(
            "ck_users_role",
            "role IN ('faculty', 'hod', 'super_admin', 'dean', 'student')",
        )
        batch_op.add_column(
            sa.Column("section_id", sa.Integer(), nullable=True)
        )
        batch_op.create_foreign_key(
            "fk_users_section_id_sections",
            "sections",
            ["section_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_index("ix_users_section_id", ["section_id"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("users", recreate="auto") as batch_op:
        batch_op.drop_index("ix_users_section_id")
        batch_op.drop_constraint(
            "fk_users_section_id_sections",
            type_="foreignkey",
        )
        batch_op.drop_column("section_id")
        batch_op.drop_constraint("ck_users_role", type_="check")
        batch_op.create_check_constraint(
            "ck_users_role",
            "role IN ('faculty', 'hod', 'super_admin')",
        )
