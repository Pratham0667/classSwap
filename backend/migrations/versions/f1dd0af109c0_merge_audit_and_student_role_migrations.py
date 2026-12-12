
"""merge audit and student role migrations

Revision ID: f1dd0af109c0
Revises: c1a8f4d2e760, f31a9d7c2b46
Create Date: 2026-12-11 20:42:55.952823
"""

from typing import Sequence, Union


revision: str = "f1dd0af109c0"
down_revision: Union[str, None] = ("c1a8f4d2e760", "f31a9d7c2b46")
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
