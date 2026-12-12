
from collections.abc import Iterator
from datetime import date
from pathlib import Path

import pytest
import pyotp
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from backend.app.core.dependencies import get_current_user
from backend.app.config import settings
from backend.app.core.totp import encrypt_totp_secret
from backend.app.database import Base, get_db
from backend.app.main import app
from backend.app.models import Leave, Room, Section, Timetable, User
from backend.scripts.seed import load_seed
from backend.app.services.timetable import MAX_UPLOAD_BYTES
from backend.tests.conftest import configure_csrf_client


@pytest.fixture
def timetable_context(
    monkeypatch: pytest.MonkeyPatch,
) -> Iterator[tuple[TestClient, Engine]]:
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(test_engine)
    with Session(test_engine) as session:
        with session.begin():
            load_seed(session)

    def override_get_db() -> Iterator[Session]:
        with Session(test_engine) as session:
            yield session

    secret = pyotp.random_base32()
    monkeypatch.setattr(
        settings,
        "totp_encryption_key",
        Fernet.generate_key().decode("ascii"),
    )
    with Session(test_engine) as session:
        admin_row = session.scalar(
            select(User).where(User.role == "super_admin")
        )
        assert admin_row is not None
        admin_row.totp_secret_encrypted = encrypt_totp_secret(secret)
        admin_row.totp_enabled = True
        admin = User(
            id=admin_row.id,
            name=admin_row.name,
            email=admin_row.email,
            password_hash=admin_row.password_hash,
            role=admin_row.role,
            department=admin_row.department,
            teaches=admin_row.teaches,
            totp_secret_encrypted=admin_row.totp_secret_encrypted,
            totp_enabled=True,
        )
        session.commit()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: admin

    with TestClient(app, base_url="https://testserver") as client:
        configure_csrf_client(client)
        client.headers["X-TOTP-Code"] = pyotp.TOTP(secret).now()
        yield client, test_engine

    app.dependency_overrides.clear()
    test_engine.dispose()


def test_invalid_csv_reports_row_and_imports_nothing(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, test_engine = timetable_context
    csv_path = Path(__file__).resolve().parents[2] / "seed" / "timetable.csv"
    content = csv_path.read_bytes() + (
        b"Missing,Mon,1,Data Structures and Algorithms,"
        b"arjun.kulkarni@demo.edu,CSD-3A\n"
    )

    response = client.post(
        "/timetable/import",
        files={"file": ("bad.csv", content, "text/csv")},
    )

    assert response.status_code == 422
    errors = response.json()["detail"]["errors"]
    assert any(
        error["row"] == 121 and "Unknown section" in error["message"]
        for error in errors
    )
    with Session(test_engine) as session:
        assert session.scalar(
            select(func.count()).select_from(Timetable)
        ) == 119


def test_import_rejects_oversized_csv_without_importing_rows(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, test_engine = timetable_context

    response = client.post(
        "/timetable/import",
        files={
            "file": (
                "large.csv",
                b"x" * (MAX_UPLOAD_BYTES + 1),
                "text/csv",
            )
        },
    )

    assert response.status_code == 413
    with Session(test_engine) as session:
        assert session.scalar(
            select(func.count()).select_from(Timetable)
        ) == 119


def test_import_rejects_more_than_5000_rows_without_importing(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, test_engine = timetable_context
    content = (
        b"section,day,period,subject,faculty_email,room\n"
        + b"Missing,Mon,1,Subject,teacher@example.edu,Room\n" * 5001
    )

    response = client.post(
        "/timetable/import",
        files={"file": ("large.csv", content, "text/csv")},
    )

    assert response.status_code == 422
    assert "5,000 rows" in response.json()["detail"]["errors"][0]["message"]
    with Session(test_engine) as session:
        assert session.scalar(
            select(func.count()).select_from(Timetable)
        ) == 119


def test_import_requires_csv_filename_and_content_type(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, _ = timetable_context

    bad_extension = client.post(
        "/timetable/import",
        files={"file": ("timetable.txt", b"data", "text/csv")},
    )
    bad_content_type = client.post(
        "/timetable/import",
        files={
            "file": (
                "timetable.csv",
                b"data",
                "application/octet-stream",
            )
        },
    )

    assert bad_extension.status_code == 415
    assert bad_content_type.status_code == 415


def test_import_rejects_non_utf8_csv_without_importing_rows(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, test_engine = timetable_context

    response = client.post(
        "/timetable/import",
        files={"file": ("invalid.csv", b"\xff\xfe\x00", "text/csv")},
    )

    assert response.status_code == 422
    assert "UTF-8" in response.json()["detail"]["errors"][0]["message"]
    with Session(test_engine) as session:
        assert session.scalar(
            select(func.count()).select_from(Timetable)
        ) == 119


def test_valid_csv_import_preserves_absence_history(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, test_engine = timetable_context
    csv_path = Path(__file__).resolve().parents[2] / "seed" / "timetable.csv"
    app.dependency_overrides.pop(get_current_user)

    login_response = client.post(
        "/auth/login",
        json={
            "email": "principal.demo@demo.edu",
            "password": "demo123",
        },
    )
    assert login_response.status_code == 200

    response = client.post(
        "/timetable/import",
        files={
            "file": (
                "timetable.csv",
                csv_path.read_bytes(),
                "text/csv",
            )
        },
    )

    assert response.status_code == 200
    assert response.json() == {"imported_rows": 119}
    with Session(test_engine) as session:
        assert session.scalar(
            select(func.count()).select_from(Timetable)
        ) == 119


def test_import_rejects_changes_to_absence_referenced_slots(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, test_engine = timetable_context
    csv_path = Path(__file__).resolve().parents[2] / "seed" / "timetable.csv"

    original = (
        "3A,Mon,1,Computer Organization and Architecture,"
        "kavya.menon@demo.edu,CSD-3A"
    )
    changed = original[:-len("CSD-3A")] + "Seminar-201"
    content = (
        csv_path.read_text(encoding="utf-8")
        .replace(original, changed, 1)
        .encode("utf-8")
    )

    response = client.post(
        "/timetable/import",
        files={"file": ("changed.csv", content, "text/csv")},
    )

    assert response.status_code == 409
    assert response.json()["detail"]["errors"][0]["row"] == 2
    with Session(test_engine) as session:
        timetable_row = session.scalar(
            select(Timetable)
            .join(Section, Timetable.section_id == Section.id)
            .where(
                Section.name == "3A",
                Timetable.day_of_week == 0,
                Timetable.period_no == 1,
            )
        )
        assert timetable_row is not None
        assert session.get(Room, timetable_row.room_id).name == "CSD-3A"


def test_weekly_grid_filters_and_marks_accepted_cover(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, _ = timetable_context

    response = client.get("/timetable?section=3A&date=2026-10-19")

    assert response.status_code == 200
    payload = response.json()
    assert payload["selected_section"] == "3A"

    entries = [
        entry
        for day in payload["days"]
        for period in day["periods"]
        for entry in period["entries"]
    ]

    assert entries and all(
        entry["section"] == "3A" for entry in entries
    )
    assert any(entry["substituted"] for entry in entries)


def test_student_timetable_is_limited_to_assigned_section(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, test_engine = timetable_context

    with Session(test_engine) as session:
        assigned_section = session.scalar(
            select(Section).where(Section.name == "3A")
        )
        assert assigned_section is not None

        expected_faculty_ids = set(
            session.scalars(
                select(User.id)
                .join(Timetable, Timetable.faculty_id == User.id)
                .where(
                    Timetable.section_id == assigned_section.id,
                    User.teaches.is_(True),
                )
                .distinct()
            )
        )

    student = User(
        id=999,
        name="Student",
        email="student@example.edu",
        password_hash="",
        role="student",
        department="Computer Science and Design",
        teaches=False,
        section_id=assigned_section.id,
    )

    app.dependency_overrides[get_current_user] = lambda: student

    own = client.get("/timetable")
    other = client.get("/timetable", params={"section": "3B"})
    dashboard = client.get("/stats/dashboard")

    assert own.status_code == 200
    payload = own.json()

    assert payload["selected_section"] == "3A"

    # A student must only receive faculty assigned to their own section.
    returned_faculty_ids = {
        item["id"] for item in payload["filters"]["faculty"]
    }
    assert returned_faculty_ids == expected_faculty_ids

    # Students must not receive filters for other sections.
    returned_section_ids = {
        item["id"] for item in payload["filters"]["sections"]
    }
    assert returned_section_ids == {assigned_section.id}

    assert other.status_code == 403
    assert dashboard.status_code == 403


def test_faculty_cannot_import_timetable(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, _ = timetable_context

    app.dependency_overrides[get_current_user] = lambda: User(
        id=2,
        name="Demo Faculty",
        email="ravi.kulal@demo.edu",
        password_hash="",
        role="faculty",
        department="Computer Science and Design",
        teaches=True,
    )

    csv_path = Path(__file__).resolve().parents[2] / "seed" / "timetable.csv"

    response = client.post(
        "/timetable/import",
        files={
            "file": (
                "timetable.csv",
                csv_path.read_bytes(),
                "text/csv",
            )
        },
    )

    assert response.status_code == 403


def test_stand_in_admin_cannot_import_timetable(
    timetable_context: tuple[TestClient, Engine],
) -> None:
    client, test_engine = timetable_context

    with Session(test_engine) as session:
        hod = session.scalar(
            select(User).where(User.email == "meera.shenoy@demo.edu")
        )
        stand_in = session.scalar(
            select(User).where(User.email == "arjun.kulkarni@demo.edu")
        )
        assert hod is not None and stand_in is not None

        session.add(Leave(user_id=hod.id, date=date.today()))

        acting_user = User(
            id=stand_in.id,
            name=stand_in.name,
            email=stand_in.email,
            password_hash=stand_in.password_hash,
            role=stand_in.role,
            department=stand_in.department,
            teaches=stand_in.teaches,
        )
        session.commit()

    app.dependency_overrides[get_current_user] = lambda: acting_user

    csv_path = Path(__file__).resolve().parents[2] / "seed" / "timetable.csv"

    response = client.post(
        "/timetable/import",
        files={
            "file": (
                "timetable.csv",
                csv_path.read_bytes(),
                "text/csv",
            )
        },
    )

    assert response.status_code == 403
