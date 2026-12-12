
from datetime import date
from collections.abc import Iterator

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from backend.app.database import Base
from backend.app.models import AdminChain, User
from backend.app.services.admin import (
    AdminConflict,
    anonymize_user,
    create_whole_day_leave,
    get_acting_admin,
    replace_admin_chain,
)


@pytest.fixture
def admin_session() -> Iterator[Session]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)

    with Session(engine) as session:
        yield session

    engine.dispose()


def make_user(
    session: Session,
    name: str,
    email: str,
    role: str,
    department: str,
) -> User:
    user = User(
        name=name,
        email=email,
        password_hash="test-password-hash",
        role=role,
        department=department,
        teaches=role in {"faculty", "hod"},
    )
    session.add(user)
    session.flush()
    return user


def test_dean_can_edit_admin_chain_for_another_department(
    admin_session: Session,
) -> None:
    dean = make_user(
        admin_session,
        "Dean",
        "dean@test.edu",
        "dean",
        "Computer Science",
    )
    faculty = make_user(
        admin_session,
        "Faculty",
        "faculty@test.edu",
        "faculty",
        "Electronics",
    )
    admin_session.commit()

    entries = replace_admin_chain(
        admin_session,
        dean,
        "Electronics",
        [("HOD", faculty.email)],
    )

    assert len(entries) == 1
    assert entries[0][1].email == faculty.email
    assert entries[0][0].department == "Electronics"


def test_dean_can_be_added_to_another_department_admin_chain(
    admin_session: Session,
) -> None:
    dean = make_user(
        admin_session,
        "Dean",
        "dean@test.edu",
        "dean",
        "Computer Science",
    )
    admin_session.commit()

    entries = replace_admin_chain(
        admin_session,
        dean,
        "Electronics",
        [("Principal", dean.email)],
    )

    assert len(entries) == 1
    assert entries[0][1].role == "dean"


def test_faculty_cannot_edit_another_department_admin_chain(
    admin_session: Session,
) -> None:
    faculty = make_user(
        admin_session,
        "Faculty",
        "faculty@test.edu",
        "faculty",
        "Computer Science",
    )
    admin_session.commit()

    with pytest.raises(AdminConflict):
        replace_admin_chain(
            admin_session,
            faculty,
            "Electronics",
            [],
        )


def test_dean_can_create_past_leave(
    admin_session: Session,
) -> None:
    dean = make_user(
        admin_session,
        "Dean",
        "dean@test.edu",
        "dean",
        "Computer Science",
    )
    admin_session.commit()

    past_date = date(2020, 1, 1)

    leave, absence_count = create_whole_day_leave(
        admin_session,
        dean,
        past_date,
        "Administrative leave",
    )

    assert leave.user_id == dean.id
    assert leave.date == past_date
    assert absence_count == 0


def test_faculty_cannot_create_past_leave(
    admin_session: Session,
) -> None:
    faculty = make_user(
        admin_session,
        "Faculty",
        "faculty@test.edu",
        "faculty",
        "Computer Science",
    )
    admin_session.commit()

    with pytest.raises(AdminConflict, match="Past leave"):
        create_whole_day_leave(
            admin_session,
            faculty,
            date(2020, 1, 1),
            "Past leave",
        )


def test_dean_can_anonymize_another_college_administrator(
    admin_session: Session,
) -> None:
    dean = make_user(
        admin_session,
        "Dean",
        "dean@test.edu",
        "dean",
        "Computer Science",
    )
    target = make_user(
        admin_session,
        "Other Dean",
        "otherdean@test.edu",
        "dean",
        "Electronics",
    )
    make_user(
        admin_session,
        "Super Admin",
        "superadmin@test.edu",
        "super_admin",
        "College",
    )
    admin_session.commit()

    anonymized = anonymize_user(
        admin_session,
        dean,
        target.id,
    )

    assert anonymized.id == target.id
    assert anonymized.role == "faculty"
    assert anonymized.name.startswith("Deleted user")
    assert anonymized.email.endswith("@invalid.example")
    assert anonymized.totp_enabled is False


def test_last_college_administrator_cannot_be_anonymized(
    admin_session: Session,
) -> None:
    faculty = make_user(
        admin_session,
        "Faculty",
        "faculty@test.edu",
        "faculty",
        "Computer Science",
    )
    dean = make_user(
        admin_session,
        "Dean",
        "dean@test.edu",
        "dean",
        "Computer Science",
    )
    admin_session.commit()

    with pytest.raises(
        AdminConflict,
        match="last college administrator",
    ):
        anonymize_user(
            admin_session,
            faculty,
            dean.id,
        )


def test_dean_is_selected_as_acting_admin_fallback(
    admin_session: Session,
) -> None:
    dean = make_user(
        admin_session,
        "Dean",
        "dean@test.edu",
        "dean",
        "Computer Science",
    )
    admin_session.commit()

    acting_user, position = get_acting_admin(
        admin_session,
        "Electronics",
        date.today(),
    )

    assert acting_user.id == dean.id
    assert position == "College admin fallback"


def test_admin_chain_replacement_preserves_other_departments(
    admin_session: Session,
) -> None:
    dean = make_user(
        admin_session,
        "Dean",
        "dean@test.edu",
        "dean",
        "Computer Science",
    )
    faculty_cs = make_user(
        admin_session,
        "CS Faculty",
        "cs@test.edu",
        "faculty",
        "Computer Science",
    )
    faculty_ec = make_user(
        admin_session,
        "EC Faculty",
        "ec@test.edu",
        "faculty",
        "Electronics",
    )

    admin_session.add(
        AdminChain(
            department="Computer Science",
            position="HOD",
            user_id=faculty_cs.id,
        )
    )
    admin_session.add(
        AdminChain(
            department="Electronics",
            position="HOD",
            user_id=faculty_ec.id,
        )
    )
    admin_session.commit()

    replace_admin_chain(
        admin_session,
        dean,
        "Computer Science",
        [("HOD", dean.email)],
    )

    electronics_entry = admin_session.scalar(
        select(AdminChain).where(
            AdminChain.department == "Electronics"
        )
    )

    assert electronics_entry is not None
    assert electronics_entry.user_id == faculty_ec.id
