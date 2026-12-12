
"""allow project subjects and department-scoped subject names

Revision ID: a82c6e91d4f0
Revises: f1dd0af109c0
Create Date: 2026-12-12
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a82c6e91d4f0"
down_revision: Union[str, None] = "f1dd0af109c0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()

    if bind.dialect.name == "sqlite":
        with op.batch_alter_table("subjects", recreate="always") as batch_op:
            batch_op.drop_constraint("ck_subjects_kind", type_="check")
            batch_op.create_check_constraint(
                "ck_subjects_kind",
                "kind IN ('theory', 'lab', 'project')",
            )
            batch_op.drop_constraint("subjects_name_key", type_="unique")
            batch_op.create_unique_constraint(
                "uq_subjects_name_department",
                ["name", "department"],
            )
        return

    op.drop_constraint("ck_subjects_kind", "subjects", type_="check")
    op.create_check_constraint(
        "ck_subjects_kind",
        "subjects",
        "kind IN ('theory', 'lab', 'project')",
    )

    op.drop_constraint("subjects_name_key", "subjects", type_="unique")
    op.create_unique_constraint(
        "uq_subjects_name_department",
        "subjects",
        ["name", "department"],
    )


def downgrade() -> None:
    bind = op.get_bind()

    if bind.dialect.name == "sqlite":
        with op.batch_alter_table("subjects", recreate="always") as batch_op:
            batch_op.drop_constraint(
                "uq_subjects_name_department",
                type_="unique",
            )
            batch_op.create_unique_constraint(
                "subjects_name_key",
                ["name"],
            )
            batch_op.drop_constraint("ck_subjects_kind", type_="check")
            batch_op.create_check_constraint(
                "ck_subjects_kind",
                "kind IN ('theory', 'lab')",
            )
        return

    op.drop_constraint(
        "uq_subjects_name_department",
        "subjects",
        type_="unique",
    )
    op.create_unique_constraint(
        "subjects_name_key",
        "subjects",
        ["name"],
    )

    op.drop_constraint("ck_subjects_kind", "subjects", type_="check")
    op.create_check_constraint(
        "ck_subjects_kind",
        "subjects",
        "kind IN ('theory', 'lab')",
    )
