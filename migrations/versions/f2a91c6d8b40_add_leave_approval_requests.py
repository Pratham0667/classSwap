"""add leave approval requests

Revision ID: f2a91c6d8b40
Revises: d4f8b2a1c730
Create Date: 2026-12-12
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f2a91c6d8b40"
down_revision: Union[str, None] = "d4f8b2a1c730"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "leave_requests",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("requester_id", sa.Integer(), nullable=False),
        sa.Column("approver_id", sa.Integer(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("reason", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=12), nullable=False),
        sa.Column("decision_reason", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "status IN ('pending', 'approved', 'rejected', 'cancelled')",
            name="ck_leave_requests_status",
        ),
        sa.ForeignKeyConstraint(["requester_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["approver_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_leave_requests_approver_status",
        "leave_requests",
        ["approver_id", "status", "created_at"],
    )
    op.create_index(
        "ix_leave_requests_requester_created",
        "leave_requests",
        ["requester_id", "created_at"],
    )
    op.create_index(
        "uq_leave_requests_pending_requester_date",
        "leave_requests",
        ["requester_id", "date"],
        unique=True,
        postgresql_where=sa.text("status = 'pending'"),
        sqlite_where=sa.text("status = 'pending'"),
    )


def downgrade() -> None:
    op.drop_index("uq_leave_requests_pending_requester_date", table_name="leave_requests")
    op.drop_index("ix_leave_requests_requester_created", table_name="leave_requests")
    op.drop_index("ix_leave_requests_approver_status", table_name="leave_requests")
    op.drop_table("leave_requests")
