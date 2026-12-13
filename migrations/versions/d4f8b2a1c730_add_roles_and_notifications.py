"""add frontend roles and notifications

Revision ID: d4f8b2a1c730
Revises: ef31a6c45b20
Create Date: 2026-12-12
"""

from alembic import op
import sqlalchemy as sa


revision = "d4f8b2a1c730"
down_revision = "c1a8f4d2e760"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("ck_users_role", "users", type_="check")
    op.create_check_constraint(
        "ck_users_role",
        "users",
        "role IN ('faculty', 'hod', 'dean', 'student', 'super_admin')",
    )
    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("message", sa.String(length=500), nullable=False),
        sa.Column("type", sa.String(length=40), nullable=False),
        sa.Column("link", sa.String(length=255), nullable=True),
        sa.Column("is_read", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_notifications_user_created", "notifications", ["user_id", "created_at"])
    op.create_index(op.f("ix_notifications_user_id"), "notifications", ["user_id"])
    op.drop_constraint("ck_substitutions_status", "substitutions", type_="check")
    op.create_check_constraint(
        "ck_substitutions_status",
        "substitutions",
        "status IN ('pending', 'accepted', 'approved', 'declined', 'rejected', 'expired')",
    )


def downgrade() -> None:
    op.drop_constraint("ck_substitutions_status", "substitutions", type_="check")
    op.create_check_constraint(
        "ck_substitutions_status",
        "substitutions",
        "status IN ('pending', 'accepted', 'declined', 'expired')",
    )
    op.drop_index(op.f("ix_notifications_user_id"), table_name="notifications")
    op.drop_index("ix_notifications_user_created", table_name="notifications")
    op.drop_table("notifications")
    op.drop_constraint("ck_users_role", "users", type_="check")
    op.create_check_constraint(
        "ck_users_role",
        "users",
        "role IN ('faculty', 'hod', 'super_admin')",
    )
