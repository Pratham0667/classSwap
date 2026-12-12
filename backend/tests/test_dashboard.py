
from collections.abc import Iterator
from datetime import date

import pytest
import pyotp
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from backend.app.core.dependencies import get_current_user
from backend.tests.conftest import configure_csrf_client
from backend.app.config import settings
from backend.app.core.totp import encrypt_totp_secret
from backend.app.database import Base, get_db
from backend.app.main import app
from backend.app.models import Absence, Substitution, Timetable, User
from backend.app.services.suggestion import suggest_candidates
from backend.scripts.seed import load_seed


@pytest.fixture
def dashboard_context() -> Iterator[tuple[TestClient, Engine, User]]:
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(test_engine)

    with Session(test_engine) as session:
        with session.begin():
            load_seed(session)

        seeded_user = session.scalar(
            select(User).where(User.email == "ravi.kulal@demo.edu")
        )
        assert seeded_user is not None

        current_user = User(
            id=seeded_user.id,
            name=seeded_user.name,
            email=seeded_user.email,
            password_hash=seeded_user.password_hash,
            role=seeded_user.role,
            department=seeded_user.department,
            teaches=seeded_user.teaches,
        )

    def override_get_db() -> Iterator[Session]:
        with Session(test_engine) as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: current_user

    with TestClient(app, base_url="https://testserver") as client:
        configure_csrf_client(client)
        yield client, test_engine, current_user

    app.dependency_overrides.clear()
    test_engine.dispose()


def _act_as_hod(
    client: TestClient,
    test_engine: Engine,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    with Session(test_engine) as session:
        hod = session.scalar(select(User).where(User.role == "hod"))
        assert hod is not None

        secret = pyotp.random_base32()

        monkeypatch.setattr(
            settings,
            "totp_encryption_key",
            Fernet.generate_key().decode("ascii"),
        )

        current_user = User(
            id=hod.id,
            name=hod.name,
            email=hod.email,
            password_hash=hod.password_hash,
            role=hod.role,
            department=hod.department,
            teaches=hod.teaches,
            totp_secret_encrypted=encrypt_totp_secret(secret),
            totp_enabled=True,
        )

    app.dependency_overrides[get_current_user] = lambda: current_user
    client.headers["X-TOTP-Code"] = pyotp.TOTP(secret).now()


def test_dashboard_endpoints_return_stored_absence_data(
    dashboard_context: tuple[TestClient, Engine, User],
) -> None:
    client, test_engine, faculty = dashboard_context
    target_date = date(2026, 11, 23)

    with Session(test_engine) as session:
        scheduled_class = session.scalar(
            select(Timetable).where(
                Timetable.day_of_week == target_date.weekday(),
                Timetable.period_no == 1,
            ).limit(1)
        )
        assert scheduled_class is not None

        faculty = session.get(User, scheduled_class.faculty_id)
        assert faculty is not None

        absence = Absence(
            timetable_id=scheduled_class.id,
            faculty_id=faculty.id,
            date=target_date,
            period_no=scheduled_class.period_no,
            reason="Medical leave",
        )
        session.add(absence)
        session.commit()

    response = client.get(
        "/stats/dashboard",
        params={"date": target_date.isoformat()},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["absence_count"] == 1
    assert data["today_absences"][0]["reason"] == "Medical leave"
    assert data["today_absences"][0]["status"] == "unrequested"

    compatibility = client.get(
        "/dashboard",
        params={"date": target_date.isoformat()},
    )

    assert compatibility.status_code == 200
    assert compatibility.headers["content-type"].startswith(
        "application/json"
    )
    assert (
        compatibility.json()["today_absences"][0]["reason"]
        == "Medical leave"
    )


def test_dashboard_returns_json_without_rendering_stored_user_content(
    dashboard_context: tuple[TestClient, Engine, User],
) -> None:
    client, test_engine, current_user = dashboard_context
    current_user.name = '<img src=x onerror="alert(1)">'

    with Session(test_engine) as session:
        timetable = session.scalar(
            select(Timetable).where(
                Timetable.faculty_id == current_user.id,
                Timetable.day_of_week == 0,
                Timetable.period_no == 3,
            )
        )
        assert timetable is not None

        session.add(
            Absence(
                timetable_id=timetable.id,
                faculty_id=current_user.id,
                date=date(2026, 11, 30),
                period_no=3,
                reason='<script>alert("stored")</script>',
            )
        )
        session.commit()

    response = client.get(
        "/dashboard",
        params={"date": "2026-11-30"},
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/json")
    assert (
        response.json()["today_absences"][0]["reason"]
        == '<script>alert("stored")</script>'
    )


def test_monthly_report_csv_contains_seeded_rows_and_statuses(
    dashboard_context: tuple[TestClient, Engine, User],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, test_engine, _ = dashboard_context

    assert client.get("/reports").status_code == 403

    _act_as_hod(client, test_engine, monkeypatch)

    response = client.get(
        "/reports/monthly",
        params={"month": "2026-11"},
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert "attachment;" in response.headers["content-disposition"]

    lines = response.text.splitlines()
    assert lines[0].startswith(
        "absence_id,date,department,section,semester,subject"
    )
    assert len(lines) == 9
    assert ",accepted," in response.text

    report = client.get(
        "/reports",
        params={"month": "2026-11"},
    )

    assert report.status_code == 200
    assert report.headers["content-type"].startswith("application/json")
    assert report.json()["rows"][0]["date"] == "2026-11-02"


def test_unenrolled_hod_receives_an_api_mfa_error_before_viewing_reports(
    dashboard_context: tuple[TestClient, Engine, User],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, test_engine, _ = dashboard_context

    with Session(test_engine) as session:
        hod = session.scalar(select(User).where(User.role == "hod"))
        assert hod is not None

        current_user = User(
            id=hod.id,
            name=hod.name,
            email=hod.email,
            password_hash=hod.password_hash,
            role=hod.role,
            department=hod.department,
            teaches=hod.teaches,
            token_version=hod.token_version,
        )

    app.dependency_overrides[get_current_user] = lambda: current_user

    response = client.get("/reports")

    assert response.status_code == 403
    assert response.json()["detail"] == (
        "Set up two-factor authentication before using admin features."
    )

    secret = pyotp.random_base32()

    monkeypatch.setattr(
        settings,
        "totp_encryption_key",
        Fernet.generate_key().decode("ascii"),
    )

    current_user.totp_secret_encrypted = encrypt_totp_secret(secret)
    current_user.totp_enabled = True

    verification = client.post(
        "/auth/totp/verify",
        json={"code": pyotp.TOTP(secret).now()},
    )

    assert verification.status_code == 200
    assert client.cookies.get("__Host-classswap_mfa")

    report = client.get("/reports")

    assert report.status_code == 200
    assert report.headers["content-type"].startswith("application/json")


@pytest.mark.parametrize(
    "month",
    ["2026-13", "November 2026", "2026-2"],
)
def test_monthly_report_rejects_invalid_month(
    dashboard_context: tuple[TestClient, Engine, User],
    month: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, test_engine, _ = dashboard_context
    _act_as_hod(client, test_engine, monkeypatch)

    response = client.get(
        "/reports/monthly",
        params={"month": month},
    )

    assert response.status_code == 422


def test_dean_can_read_college_reports_after_mfa(
    dashboard_context: tuple[TestClient, Engine, User],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, _, _ = dashboard_context

    secret = pyotp.random_base32()

    monkeypatch.setattr(
        settings,
        "totp_encryption_key",
        Fernet.generate_key().decode("ascii"),
    )

    dean = User(
        id=998,
        name="Dean",
        email="dean@example.edu",
        password_hash="",
        role="dean",
        department="Administration",
        teaches=False,
        totp_secret_encrypted=encrypt_totp_secret(secret),
        totp_enabled=True,
    )

    app.dependency_overrides[get_current_user] = lambda: dean

    # Reports must be denied until the Dean completes MFA.
    report_without_mfa = client.get(
        "/reports",
        params={"month": "2026-11"},
    )

    assert report_without_mfa.status_code == 403

    # A valid TOTP code grants institution-wide report access.
    client.headers["X-TOTP-Code"] = pyotp.TOTP(secret).now()

    report = client.get(
        "/reports",
        params={"month": "2026-11"},
    )
    dashboard = client.get("/stats/dashboard")

    assert report.status_code == 200
    assert report.json()["department"] is None
    assert dashboard.status_code == 200


def test_legacy_html_routes_are_not_served_and_api_routes_return_json(
    dashboard_context: tuple[TestClient, Engine, User],
) -> None:
    client, _, _ = dashboard_context

    login = client.get("/login")
    absence = client.get("/absence/new")
    inbox = client.get("/requests")
    timetable = client.get("/timetable")

    assert all(
        response.status_code == 404
        for response in (login, absence, inbox)
    )
    assert timetable.status_code == 200
    assert timetable.headers["content-type"].startswith("application/json")


@pytest.mark.skip(reason="Superseded by the JSON 404 contract test below.")
def test_custom_error_page_and_favicon(
    dashboard_context: tuple[TestClient, Engine, User],
) -> None:
    client, _, _ = dashboard_context

    missing = client.get("/this-page-does-not-exist")
    favicon = client.get("/static/favicon.svg")

    assert missing.status_code == 404
    assert "We couldn’t find that page" in missing.text
    assert favicon.status_code == 200
    assert "image/svg+xml" in favicon.headers["content-type"]


def test_missing_routes_and_static_assets_return_json_404(
    dashboard_context: tuple[TestClient, Engine, User],
) -> None:
    client, _, _ = dashboard_context

    missing = client.get("/this-page-does-not-exist")
    favicon = client.get("/static/favicon.svg")

    assert missing.status_code == favicon.status_code == 404
    assert missing.json()["detail"] == "Not Found"
    assert favicon.json()["detail"] == "Not Found"


def test_inbox_and_response_use_json_api(
    dashboard_context: tuple[TestClient, Engine, User],
) -> None:
    client, test_engine, faculty = dashboard_context
    target_date = date(2026, 11, 23)

    with Session(test_engine) as session:
        scheduled_class = session.scalar(
            select(Timetable).where(
                Timetable.day_of_week == target_date.weekday(),
                Timetable.period_no == 3,
                Timetable.faculty_id == faculty.id,
            )
        )
        assert scheduled_class is not None

        absence = Absence(
            timetable_id=scheduled_class.id,
            faculty_id=scheduled_class.faculty_id,
            date=target_date,
            period_no=scheduled_class.period_no,
            reason="Conference",
        )
        session.add(absence)
        session.flush()

        suggestion = suggest_candidates(session, absence.id)[0]

        substitution = Substitution(
            absence_id=absence.id,
            substitute_id=suggestion.faculty_id,
            room_id=scheduled_class.room_id,
            date=target_date,
            period_no=scheduled_class.period_no,
            status="pending",
        )
        session.add(substitution)
        session.flush()

        substitution_id = substitution.id

        candidate_row = session.get(User, suggestion.faculty_id)
        assert candidate_row is not None

        candidate = User(
            id=candidate_row.id,
            name=candidate_row.name,
            email=candidate_row.email,
            password_hash=candidate_row.password_hash,
            role=candidate_row.role,
            department=candidate_row.department,
            teaches=candidate_row.teaches,
        )

        session.commit()

    app.dependency_overrides[get_current_user] = lambda: candidate

    inbox = client.get("/substitutions/inbox")
    response = client.patch(
        "/substitutions/%d" % substitution_id,
        json={"status": "accepted"},
    )

    assert inbox.status_code == 200
    assert any(
        item["substitution"]["id"] == substitution_id
        for item in inbox.json()
    )
    assert response.status_code == 200
    assert response.json()["substitution"]["status"] == "accepted"
