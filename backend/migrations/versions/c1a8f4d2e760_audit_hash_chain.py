
"""add append-only hash chain to audit log

Revision ID: c1a8f4d2e760
Revises: ef31a6c45b20
Create Date: 2026-11-25
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from backend.app.core.audit import audit_digest, GENESIS_HASH


revision: str = "c1a8f4d2e760"
down_revision: Union[str, None] = "ef31a6c45b20"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "audit_log",
        sa.Column("previous_hash", sa.String(length=64), nullable=True),
    )
    op.add_column(
        "audit_log",
        sa.Column("entry_hash", sa.String(length=64), nullable=True),
    )

    connection = op.get_bind()

    records = connection.execute(
        sa.text(
            "SELECT id, user_id, acting_as, action, target, created_at "
            "FROM audit_log ORDER BY id"
        )
    ).mappings()

    previous_hash = GENESIS_HASH

    for record in records:
        entry_hash = audit_digest(
            previous_hash,
            record["user_id"],
            record["acting_as"],
            record["action"],
            record["target"],
            record["created_at"],
        )

        connection.execute(
            sa.text(
                "UPDATE audit_log "
                "SET previous_hash = :previous_hash, entry_hash = :entry_hash "
                "WHERE id = :id"
            ),
            {
                "previous_hash": previous_hash,
                "entry_hash": entry_hash,
                "id": record["id"],
            },
        )

        previous_hash = entry_hash

    # Batch mode supports SQLite table recreation and PostgreSQL ALTER TABLE.
    with op.batch_alter_table("audit_log", recreate="auto") as batch_op:
        batch_op.alter_column(
            "previous_hash",
            existing_type=sa.String(length=64),
            nullable=False,
        )
        batch_op.alter_column(
            "entry_hash",
            existing_type=sa.String(length=64),
            nullable=False,
        )
        batch_op.create_unique_constraint(
            "uq_audit_log_entry_hash",
            ["entry_hash"],
        )

    dialect = connection.dialect.name

    if dialect == "postgresql":
        op.execute(
            """
            CREATE FUNCTION prevent_audit_log_mutation()
            RETURNS trigger
            LANGUAGE plpgsql
            AS $$
            BEGIN
                RAISE EXCEPTION 'audit_log is append-only';
            END;
            $$;
            """
        )

        op.execute(
            """
            CREATE TRIGGER audit_log_append_only
            BEFORE UPDATE OR DELETE ON audit_log
            FOR EACH ROW
            EXECUTE FUNCTION prevent_audit_log_mutation();
            """
        )

    elif dialect == "sqlite":
        op.execute(
            """
            CREATE TRIGGER audit_log_prevent_update
            BEFORE UPDATE ON audit_log
            BEGIN
                SELECT RAISE(ABORT, 'audit_log is append-only');
            END;
            """
        )

        op.execute(
            """
            CREATE TRIGGER audit_log_prevent_delete
            BEFORE DELETE ON audit_log
            BEGIN
                SELECT RAISE(ABORT, 'audit_log is append-only');
            END;
            """
        )

    else:
        raise RuntimeError(
            f"Unsupported database dialect for audit protection: {dialect}"
        )


def downgrade() -> None:
    connection = op.get_bind()
    dialect = connection.dialect.name

    if dialect == "postgresql":
        op.execute("DROP TRIGGER audit_log_append_only ON audit_log")
        op.execute("DROP FUNCTION prevent_audit_log_mutation()")

    elif dialect == "sqlite":
        op.execute("DROP TRIGGER audit_log_prevent_update")
        op.execute("DROP TRIGGER audit_log_prevent_delete")

    with op.batch_alter_table("audit_log", recreate="auto") as batch_op:
        batch_op.drop_constraint(
            "uq_audit_log_entry_hash",
            type_="unique",
        )
        batch_op.drop_column("entry_hash")
        batch_op.drop_column("previous_hash")
