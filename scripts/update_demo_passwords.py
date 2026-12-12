
import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from sqlalchemy import select
from sqlalchemy.engine import make_url

from backend.app.config import settings
from backend.app.database import SessionLocal
from backend.app.models import User
from backend.app.core.security import hash_password, verify_password


PASSWORD = "ClassSwap@123"
EXPECTED_COUNT = 33


def main():
    print("Starting ClassSwap demo password update...")

    # Find users.csv
    candidates = [
        ROOT / "users.csv",
        ROOT / "seed_v2" / "users.csv",
    ]

    csv_path = next(
        (path for path in candidates if path.is_file()),
        None
    )

    if csv_path is None:
        raise FileNotFoundError("users.csv not found.")

    # Load all demo account emails
    with csv_path.open(
        newline="",
        encoding="utf-8-sig"
    ) as file:
        rows = list(csv.DictReader(file))

    emails = [
        (row.get("email") or "").strip().lower()
        for row in rows
    ]

    if len(emails) != EXPECTED_COUNT:
        raise ValueError(
            f"Expected 33 CSV accounts, found {len(emails)}."
        )

    if any(not email or "@" not in email for email in emails):
        raise ValueError("Invalid email found in users.csv.")

    if len(set(emails)) != EXPECTED_COUNT:
        raise ValueError("Duplicate emails found in users.csv.")

    print(f"Loaded {len(emails)} accounts from {csv_path}")

    # Confirm Supabase connection
    db_url = make_url(settings.database_url)
    host = db_url.host or ""

    if "supabase" not in host.lower():
        raise RuntimeError(
            "Database is not identified as Supabase. Aborting."
        )

    print(f"Supabase host: {host}")
    print(f"Accounts to update: {len(emails)}")

    confirmation = input(
        "\nType UPDATE 33 DEMO PASSWORDS to continue: "
    )

    if confirmation != "UPDATE 33 DEMO PASSWORDS":
        print("Cancelled. No changes made.")
        return

    with SessionLocal() as session:
        try:
            users = session.scalars(
                select(User).where(
                    User.email.in_(emails)
                )
            ).all()

            found = {
                user.email.strip().lower()
                for user in users
            }

            missing = set(emails) - found

            if missing or len(users) != EXPECTED_COUNT:
                raise RuntimeError(
                    f"Account mismatch. Found {len(users)} "
                    f"of {EXPECTED_COUNT}. Missing: {sorted(missing)}"
                )

            print("All 33 accounts found. Updating hashes...")

            for user in users:
                user.password_hash = hash_password(PASSWORD)

            session.flush()

            # Verify before committing
            for user in users:
                if not verify_password(
                    PASSWORD,
                    user.password_hash
                ):
                    raise RuntimeError(
                        f"Verification failed: {user.email}"
                    )

            session.commit()

            print("\nSUCCESS!")
            print("Updated accounts:", len(users))
            print("Password: ClassSwap@123")
            print("All password hashes verified.")
            print("No other user fields were changed.")

        except Exception:
            session.rollback()
            raise


if __name__ == "__main__":
    main()
